import { gameAudioEvents } from '../events/gameAudioEvents';
import {
  ArenaTheme,
  CharacterId,
  InputDevice,
  PlayerStats,
  PowerUpType,
  CellType,
} from '../types';
import { GameState, rebuildItemRegistry } from '../engine/types';
import type { PlayerInputSnapshot } from '../inputManager';

export interface OnlineParticipant {
  slotKey: string;
  ownerClientId: string;
  localIndex: number;
  assignedPlayerId?: number;
  name: string;
  team: 'blue' | 'red';
  character: CharacterId;
  inputDevice: InputDevice;
  ready: boolean;
}

export interface OnlineRoomConfig {
  mode: 'battle' | 'deathmatch' | 'defense';
  arenaTheme: ArenaTheme;
  arenaSize: 15 | 17 | 19 | 21;
  durationSec: number;
  roundsToWin: 1 | 3 | 5;
  botFillCount: number;
  bombsDestroyItems?: boolean;
}

export interface OnlineRoomState {
  code: string;
  hostClientId: string;
  status: 'lobby' | 'playing';
  config: OnlineRoomConfig;
  participants: OnlineParticipant[];
  connectedClientCount: number;
}

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  mode: 'battle' | 'deathmatch' | 'defense';
  arenaTheme: ArenaTheme;
  arenaSize: 15 | 17 | 19 | 21;
  durationSec: number;
  playerCount: number;
  maxCapacity: number;
  botFillCount: number;
}

export interface OnlineSessionSnapshot {
  connected: boolean;
  clientId: string | null;
  room: OnlineRoomState | null;
  publicRooms: PublicRoomSummary[];
  error: string | null;
  isHost: boolean;
  localPlayerIds: number[];
}

interface RemoteInputBuffer {
  snapshot: PlayerInputSnapshot;
  lastReceivedMs: number;
}

interface PendingGuestEdges {
  bombPressed: boolean;
  actionPressed: boolean;
  glovePressed: boolean;
  punchPressed: boolean;
  specialPressed: boolean;
  mountPressed: boolean;
}

function encodeCellType(t: CellType): string {
  switch (t) {
    case 'hard_block':
      return '#';
    case 'soft_block':
      return 'S';
    case 'conveyor_up':
      return 'U';
    case 'conveyor_down':
      return 'D';
    case 'conveyor_left':
      return 'L';
    case 'conveyor_right':
      return 'R';
    default:
      return '.';
  }
}

function decodeCellType(ch: string): CellType {
  switch (ch) {
    case '#':
      return 'hard_block';
    case 'S':
      return 'soft_block';
    case 'U':
      return 'conveyor_up';
    case 'D':
      return 'conveyor_down';
    case 'L':
      return 'conveyor_left';
    case 'R':
      return 'conveyor_right';
    default:
      return 'empty';
  }
}

class OnlineSessionManager {
  private ws: WebSocket | null = null;
  private clientId: string | null = null;
  private room: OnlineRoomState | null = null;
  private publicRooms: PublicRoomSummary[] = [];
  private error: string | null = null;
  private connected = false;
  private pendingOutbound: Array<{ type: string; payload: Record<string, unknown> }> = [];

  private activeOnlineMatch = false;
  private localPlayerIdSet = new Set<number>();
  private remoteInputs = new Map<number, RemoteInputBuffer>();
  private pendingGuestEdges = new Map<number, PendingGuestEdges>();
  private lastGuestInputSentMs = new Map<number, number>();
  private lastGuestInputKey = new Map<number, string>();
  private lastHostBroadcastMs = 0;

  // Smooth remote player position interpolation for Guest clients
  private guestTargetCoords = new Map<number, { x: number; y: number }>();
  private guestPlayerById = new Map<number, PlayerStats>();
  private gridEncodeBuf: string[] = [];
  private prevGuestBombIds = new Set<string>();
  private prevGuestFlameCount = 0;
  private prevGuestRoundState: string = 'starting';
  private prevGuestAudioSeq = 0;
  private prevGuestDefenseDestroyed = false;
  private prevGuestDefenseWinnerAnnounced = false;

  private listeners = new Set<(snap: OnlineSessionSnapshot) => void>();
  private gameStartedHandlers = new Set<
    (data: { room: OnlineRoomState; botFillCount: number }) => void
  >();
  private matchInitHandlers = new Set<(payload: { state: GameState }) => void>();
  private matchStateHandlers = new Set<(payload: any) => void>();
  private returnToLobbyHandlers = new Set<(room: OnlineRoomState) => void>();

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      this.error = null;
      const queued = this.pendingOutbound.splice(0, this.pendingOutbound.length);
      for (const item of queued) {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(item));
        }
      }
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'list_rooms', payload: {} }));
      }
      this.emit();
    };

    ws.onclose = () => {
      this.connected = false;
      this.emit();
    };

    ws.onerror = () => {
      this.connected = false;
      this.error = 'Falha na conexão em tempo real com o servidor.';
      this.emit();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        const { type, payload } = msg;

        switch (type) {
          case 'session_hello':
            this.clientId = payload.clientId;
            this.emit();
            break;

          case 'rooms_list':
            this.publicRooms = Array.isArray(payload?.rooms) ? payload.rooms : [];
            this.emit();
            break;

          case 'room_joined':
            this.clientId = payload.clientId;
            this.room = payload.room;
            this.error = null;
            this.syncLocalPlayerIdsFromRoom();
            this.emit();
            break;

          case 'room_update':
            this.room = payload;
            this.syncLocalPlayerIdsFromRoom();
            this.emit();
            break;

          case 'room_left':
            this.room = null;
            this.activeOnlineMatch = false;
            this.localPlayerIdSet.clear();
            this.emit();
            break;

          case 'host_migrated_to_lobby':
            this.room = payload;
            this.activeOnlineMatch = false;
            this.syncLocalPlayerIdsFromRoom();
            this.emit();
            this.returnToLobbyHandlers.forEach((cb) => cb(payload));
            break;

          case 'returned_to_lobby':
            this.room = payload;
            this.activeOnlineMatch = false;
            this.syncLocalPlayerIdsFromRoom();
            this.emit();
            this.returnToLobbyHandlers.forEach((cb) => cb(payload));
            break;

          case 'game_started':
            this.room = payload.room;
            this.activeOnlineMatch = true;
            this.syncLocalPlayerIdsFromRoom();
            this.remoteInputs.clear();
            this.pendingGuestEdges.clear();
            this.lastGuestInputKey.clear();
            this.guestTargetCoords.clear();
            this.prevGuestBombIds.clear();
            this.prevGuestFlameCount = 0;
            this.prevGuestRoundState = 'starting';
            this.prevGuestAudioSeq = 0;
            this.prevGuestDefenseDestroyed = false;
            this.prevGuestDefenseWinnerAnnounced = false;
            this.emit();
            this.gameStartedHandlers.forEach((cb) => cb(payload));
            break;

          case 'match_init':
            this.matchInitHandlers.forEach((cb) => cb(payload));
            break;

          case 'match_state':
            this.matchStateHandlers.forEach((cb) => cb(payload));
            break;

          case 'remote_player_input':
            this.ingestRemoteInput(payload);
            break;

          case 'error':
            this.error = payload.message || 'Erro no servidor online.';
            this.emit();
            break;
        }
      } catch (err) {
        console.warn('OnlineSession WS parse error:', err);
      }
    };
  }

  private syncLocalPlayerIdsFromRoom(): void {
    this.localPlayerIdSet.clear();
    if (!this.room || !this.clientId) return;
    for (const p of this.room.participants) {
      if (p.ownerClientId === this.clientId && typeof p.assignedPlayerId === 'number') {
        this.localPlayerIdSet.add(p.assignedPlayerId);
      }
    }
  }

  private send(type: string, payload: Record<string, unknown> = {}, queueIfConnecting = false): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      if (queueIfConnecting && this.ws && this.ws.readyState === WebSocket.CONNECTING) {
        this.pendingOutbound.push({ type, payload });
        return true;
      }
      this.error = 'Conectando ao servidor... aguarde um instante.';
      this.emit();
      return false;
    }
    this.ws.send(JSON.stringify({ type, payload }));
    return true;
  }

  public clearError(): void {
    this.error = null;
    this.emit();
  }

  public getSnapshot(): OnlineSessionSnapshot {
    return {
      connected: this.connected,
      clientId: this.clientId,
      room: this.room,
      publicRooms: this.publicRooms,
      error: this.error,
      isHost: Boolean(this.room && this.clientId && this.room.hostClientId === this.clientId),
      localPlayerIds: Array.from(this.localPlayerIdSet),
    };
  }

  public isHost(): boolean {
    return Boolean(this.room && this.clientId && this.room.hostClientId === this.clientId);
  }

  public isOnlineMatch(): boolean {
    return this.activeOnlineMatch && this.room !== null;
  }

  public isLocalPlayer(playerId: number): boolean {
    return this.localPlayerIdSet.has(playerId);
  }

  public getLocalParticipants(): OnlineParticipant[] {
    if (!this.room || !this.clientId) return [];
    return this.room.participants.filter((p) => p.ownerClientId === this.clientId);
  }

  public rebindLocalInputDevices(state: GameState): void {
    const locals = this.getLocalParticipants();
    const deviceById = new Map<number, InputDevice>();
    for (const lp of locals) {
      if (typeof lp.assignedPlayerId === 'number') {
        deviceById.set(lp.assignedPlayerId, lp.inputDevice);
      }
    }
    for (const p of state.players) {
      const localDev = deviceById.get(p.id);
      if (localDev) {
        p.inputDevice = localDev;
      } else if (!p.isAi) {
        // Remote human player: keep isAi=false, set placeholder inputDevice so local polling ignores it
        p.inputDevice = 'cpu';
      }
    }
  }

  public subscribe(cb: (snap: OnlineSessionSnapshot) => void): () => void {
    this.listeners.add(cb);
    cb(this.getSnapshot());
    return () => {
      this.listeners.delete(cb);
    };
  }

  public onGameStarted(
    cb: (data: { room: OnlineRoomState; botFillCount: number }) => void
  ): () => void {
    this.gameStartedHandlers.add(cb);
    return () => this.gameStartedHandlers.delete(cb);
  }

  public onMatchInit(cb: (payload: { state: GameState }) => void): () => void {
    this.matchInitHandlers.add(cb);
    return () => this.matchInitHandlers.delete(cb);
  }

  public onMatchState(cb: (payload: any) => void): () => void {
    this.matchStateHandlers.add(cb);
    return () => this.matchStateHandlers.delete(cb);
  }

  public onReturnToLobby(cb: (room: OnlineRoomState) => void): () => void {
    this.returnToLobbyHandlers.add(cb);
    return () => this.returnToLobbyHandlers.delete(cb);
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  public requestRoomsList() {
    this.connect();
    this.send('list_rooms', {}, true);
  }

  public createRoom(
    name: string,
    character: CharacterId,
    inputDevice: InputDevice = 'keyboard_1',
    options?: {
      team?: 'blue' | 'red';
      config?: Partial<OnlineRoomConfig>;
      extraParticipants?: Array<{
        name?: string;
        team?: 'blue' | 'red';
        character: CharacterId;
        inputDevice: InputDevice;
      }>;
    }
  ) {
    this.connect();
    this.send(
      'create_room',
      {
        name,
        character,
        inputDevice,
        ...(options?.team ? { team: options.team } : {}),
        ...(options?.config ? { config: options.config } : {}),
        ...(options?.extraParticipants ? { extraParticipants: options.extraParticipants } : {}),
      },
      true
    );
  }

  public joinRoom(
    code: string,
    name: string,
    character: CharacterId,
    inputDevice: InputDevice = 'keyboard_1'
  ) {
    this.connect();
    this.send('join_room', { code, name, character, inputDevice }, true);
  }

  public quickJoin(
    name: string,
    character: CharacterId,
    inputDevice: InputDevice = 'keyboard_1',
    preferredMode?: 'battle' | 'deathmatch' | 'defense'
  ) {
    this.connect();
    this.send(
      'quick_join',
      { name, character, inputDevice, ...(preferredMode ? { preferredMode } : {}) },
      true
    );
  }

  public leaveRoom() {
    this.activeOnlineMatch = false;
    this.send('leave_room', {});
    this.room = null;
    this.localPlayerIdSet.clear();
    this.emit();
  }

  public endOnlineMatchSession() {
    this.activeOnlineMatch = false;
    if (this.room) {
      this.send('leave_room', {});
      this.room = null;
      this.localPlayerIdSet.clear();
      this.emit();
    }
  }

  public addLocalPlayer(name?: string, character?: CharacterId) {
    this.send('add_local_player', { name, character });
  }

  public removeLocalPlayer(slotKey: string) {
    this.send('remove_local_player', { slotKey });
  }

  public updateLocalPlayer(
    slotKey: string,
    updates: {
      name?: string;
      team?: 'blue' | 'red';
      character?: CharacterId;
      inputDevice?: InputDevice;
      ready?: boolean;
    }
  ) {
    this.send('update_local_player', { slotKey, ...updates });
  }

  public updateRoomConfig(updates: Partial<OnlineRoomConfig>) {
    this.send('update_room_config', updates as Record<string, unknown>);
  }

  public startGame() {
    this.send('start_game', {});
  }

  public returnToLobby() {
    this.activeOnlineMatch = false;
    this.send('return_to_lobby', {});
  }

  public sendMatchInit(state: GameState) {
    if (!this.isHost() || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        type: 'match_init',
        payload: { state },
      })
    );
  }

  public sendMatchStateIfDue(state: GameState, force = false) {
    if (!this.isHost() || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (!force && now - this.lastHostBroadcastMs < 42) return; // ~24Hz authoritative sync
    this.lastHostBroadcastMs = now;

    const rows = state.grid.length;
    const cols = state.grid[0]?.length || 0;
    const totalCells = rows * cols;
    const buf = this.gridEncodeBuf;
    buf.length = totalCells;
    let cellIdx = 0;
    for (let y = 0; y < rows; y++) {
      const row = state.grid[y];
      for (let x = 0; x < cols; x++) {
        buf[cellIdx++] = encodeCellType(row[x].type);
      }
    }
    const gridTypes = buf.join('');

    const items: Array<[number, number, PowerUpType]> = [];
    if (state.activeItemKeys) {
      for (let i = 0; i < state.activeItemKeys.length; i++) {
        const cellKey: number = state.activeItemKeys[i];
        const x = cellKey & 255;
        const y = cellKey >> 8;
        const item = state.grid[y]?.[x]?.item;
        if (item) items.push([x, y, item]);
      }
    }

    const players = state.players.map((p) => ({
      id: p.id,
      x: Math.round(p.x * 1000) / 1000,
      y: Math.round(p.y * 1000) / 1000,
      direction: p.direction,
      isMoving: p.isMoving,
      isAlive: p.isAlive,
      deathTimer: p.deathTimer,
      wins: p.wins,
      mount: p.mount,
      maxBombs: p.maxBombs,
      activeBombs: p.activeBombs,
      fireRadius: p.fireRadius,
      speed: p.speed,
      hasKick: p.hasKick,
      hasThrow: p.hasThrow,
      hasPunch: p.hasPunch,
      hasHeart: p.hasHeart,
      hasRemote: p.hasRemote,
      hasPierce: p.hasPierce,
      hasRubber: p.hasRubber,
      heldBomb: p.heldBomb,
      heldPlayerId: p.heldPlayerId,
      isHeldByGlove: p.isHeldByGlove,
      stunTimer: p.stunTimer,
      heartSaved: p.heartSaved,
      heartEffectTimer: p.heartEffectTimer,
      curseEffect: p.curseEffect,
      curseTimer: p.curseTimer,
      isElevatedOnBlock: p.isElevatedOnBlock,
      isInvulnerable: p.isInvulnerable,
      invulnerableTimer: p.invulnerableTimer,
      abilityCooldown: p.abilityCooldown,
      punchAnimationTimer: p.punchAnimationTimer,
      punchedFlight: p.punchedFlight,
      specialCooldown: p.specialCooldown,
      specialMaxCooldown: p.specialMaxCooldown,
      specialActiveTimer: p.specialActiveTimer,
      specialPrepared: p.specialPrepared,
      mountCooldown: p.mountCooldown,
      mountMaxCooldown: p.mountMaxCooldown,
      mountAbilityAnimationTimer: p.mountAbilityAnimationTimer,
      mountAbilityAnimDuration: p.mountAbilityAnimDuration,
      pendingMountAttack: p.pendingMountAttack,
      mountJumpTimer: p.mountJumpTimer,
      mountJumpDuration: p.mountJumpDuration,
      mountJumpStartX: p.mountJumpStartX,
      mountJumpStartY: p.mountJumpStartY,
      mountJumpTargetX: p.mountJumpTargetX,
      mountJumpTargetY: p.mountJumpTargetY,
      mountJumpTargetElevated: p.mountJumpTargetElevated,
      isShieldedByAegis: p.isShieldedByAegis,
      isHopping: p.isHopping,
      hopperJumpTimer: p.hopperJumpTimer,
      hopperDuration: p.hopperDuration,
      hopperStartX: p.hopperStartX,
      hopperStartY: p.hopperStartY,
      hopperTargetX: p.hopperTargetX,
      hopperTargetY: p.hopperTargetY,
      vektorPrepTimer: p.vektorPrepTimer,
      vektorPrepDuration: p.vektorPrepDuration,
      vektorDashTimer: p.vektorDashTimer,
      vektorDashStartX: p.vektorDashStartX,
      vektorDashStartY: p.vektorDashStartY,
      specialAimAngle: p.specialAimAngle,
      clampHeldTarget: p.clampHeldTarget,
      clampGrabTimer: p.clampGrabTimer,
      clampThrowTimer: p.clampThrowTimer,
      isHeldByClamp: p.isHeldByClamp,
      umbraWarp: p.umbraWarp,
      frozenTimer: p.frozenTimer,
      spawnProtectionTimer: p.spawnProtectionTimer,
      respawnTimer: p.respawnTimer,
      respawnAnimTimer: p.respawnAnimTimer,
      respawnAnimDuration: p.respawnAnimDuration,
    }));

    const payload = {
      roundState: state.roundState,
      roundStateTimer: state.roundStateTimer,
      timeRemaining: state.timeRemaining,
      winnerPlayerId: state.winnerPlayerId,
      suddenDeathActive: state.suddenDeathActive,
      suddenDeathBannerTimer: state.suddenDeathBannerTimer,
      gridTypes,
      items,
      players,
      bombs: state.bombs,
      flames: state.flames,
      destroyedBlocks: state.destroyedBlocks,
      lavaHazards: state.lavaHazards,
      shockHazards: state.shockHazards,
      laserHazards: state.laserHazards,
      meteorStrikes: state.meteorStrikes,
      volcanoLavaShots: state.volcanoLavaShots,
      mountProjectiles: state.mountProjectiles,
      mountEffects: state.mountEffects,
      fallingPillars: state.fallingPillars,
      deathmatch: state.deathmatch
        ? {
            modeVariant: state.deathmatch.modeVariant,
            teamScores: state.deathmatch.teamScores,
            winnerTeam: state.deathmatch.winnerTeam,
            elapsedSec: state.deathmatch.elapsedSec,
            playerStats: state.deathmatch.playerStats,
            killFeed: state.deathmatch.killFeed.slice(0, 8),
            totalEventsCount: state.deathmatch.totalEventsCount,
            pendingSpawns: state.deathmatch.pendingSpawns,
            activeHudAlert: state.deathmatch.activeHudAlert,
            audioSeq: state.deathmatch.audioSeq,
            audioTriggers: state.deathmatch.audioTriggers,
            defense: state.deathmatch.defense
              ? {
                  ...state.deathmatch.defense,
                  towers: {
                    blue: {
                      ...state.deathmatch.defense.towers.blue,
                      hitSourceTimers: {},
                    },
                    red: {
                      ...state.deathmatch.defense.towers.red,
                      hitSourceTimers: {},
                    },
                  },
                }
              : undefined,
          }
        : undefined,
    };

    this.ws.send(JSON.stringify({ type: 'match_state', payload }));
  }

  public sendLocalInput(playerId: number, input: PlayerInputSnapshot) {
    if (this.isHost() || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    let edges = this.pendingGuestEdges.get(playerId);
    if (!edges) {
      edges = {
        bombPressed: false,
        actionPressed: false,
        glovePressed: false,
        punchPressed: false,
        specialPressed: false,
        mountPressed: false,
      };
      this.pendingGuestEdges.set(playerId, edges);
    }

    if (input.bombPressed) edges.bombPressed = true;
    if (input.actionPressed) edges.actionPressed = true;
    if (input.glovePressed) edges.glovePressed = true;
    if (input.punchPressed) edges.punchPressed = true;
    if (input.specialPressed) edges.specialPressed = true;
    if (input.mountPressed) edges.mountPressed = true;

    const hasEdge =
      edges.bombPressed ||
      edges.actionPressed ||
      edges.glovePressed ||
      edges.punchPressed ||
      edges.specialPressed ||
      edges.mountPressed;

    const key = `${input.direction}|${input.bombHeld ? 1 : 0}|${input.gloveHeld ? 1 : 0}|${Math.round(input.analogX * 10)}|${Math.round(input.analogY * 10)}`;
    const prevKey = this.lastGuestInputKey.get(playerId);
    const now = performance.now();
    const lastSent = this.lastGuestInputSentMs.get(playerId) || 0;

    if (!hasEdge && key === prevKey && now - lastSent < 80) return;

    this.lastGuestInputKey.set(playerId, key);
    this.lastGuestInputSentMs.set(playerId, now);

    this.ws.send(
      JSON.stringify({
        type: 'player_input',
        payload: {
          playerId,
          direction: input.direction,
          analogX: input.analogX,
          analogY: input.analogY,
          analogMagnitude: input.analogMagnitude,
          bombHeld: input.bombHeld,
          gloveHeld: input.gloveHeld,
          bombPressed: edges.bombPressed,
          actionPressed: edges.actionPressed,
          glovePressed: edges.glovePressed,
          punchPressed: edges.punchPressed,
          specialPressed: edges.specialPressed,
          mountPressed: edges.mountPressed,
        },
      })
    );

    edges.bombPressed = false;
    edges.actionPressed = false;
    edges.glovePressed = false;
    edges.punchPressed = false;
    edges.specialPressed = false;
    edges.mountPressed = false;
  }

  private ingestRemoteInput(payload: any) {
    const pid = typeof payload?.playerId === 'number' ? payload.playerId : -1;
    if (pid < 0) return;

    const existing = this.remoteInputs.get(pid);
    const prev = existing?.snapshot;

    const snapshot: PlayerInputSnapshot = {
      direction: payload.direction || 'none',
      analogX: Number(payload.analogX) || 0,
      analogY: Number(payload.analogY) || 0,
      analogMagnitude: Number(payload.analogMagnitude) || 1,
      bombHeld: Boolean(payload.bombHeld),
      actionHeld: Boolean(payload.actionHeld),
      gloveHeld: Boolean(payload.gloveHeld),
      bombPressed: Boolean(prev?.bombPressed || payload.bombPressed),
      actionPressed: Boolean(prev?.actionPressed || payload.actionPressed),
      glovePressed: Boolean(prev?.glovePressed || payload.glovePressed),
      punchPressed: Boolean(prev?.punchPressed || payload.punchPressed),
      specialPressed: Boolean(prev?.specialPressed || payload.specialPressed),
      mountPressed: Boolean(prev?.mountPressed || payload.mountPressed),
      pausePressed: false,
      cameraPressed: false,
    };

    this.remoteInputs.set(pid, { snapshot, lastReceivedMs: performance.now() });
  }

  public consumeRemoteInput(playerId: number): PlayerInputSnapshot | null {
    const entry = this.remoteInputs.get(playerId);
    if (!entry) return null;

    // Return a shallow copy of current edges, then clear latched edges so each press runs once
    const out: PlayerInputSnapshot = { ...entry.snapshot };
    entry.snapshot.bombPressed = false;
    entry.snapshot.actionPressed = false;
    entry.snapshot.glovePressed = false;
    entry.snapshot.punchPressed = false;
    entry.snapshot.specialPressed = false;
    entry.snapshot.mountPressed = false;
    return out;
  }

  public applyGuestSnapshot(state: GameState, snap: any) {
    if (!state || !snap) return;

    const prevRoundState = this.prevGuestRoundState;
    state.roundState = snap.roundState;
    state.roundStateTimer = snap.roundStateTimer;
    state.timeRemaining = snap.timeRemaining;
    state.winnerPlayerId = snap.winnerPlayerId;
    state.suddenDeathActive = Boolean(snap.suddenDeathActive);
    state.suddenDeathBannerTimer = snap.suddenDeathBannerTimer || 0;

    if (prevRoundState === 'starting' && snap.roundState === 'active') {
      gameAudioEvents.playWhistleStart();
      gameAudioEvents.startMusic('battle', state.deathmatch?.arenaId || state.settings.theme);
    } else if (
      prevRoundState === 'active' &&
      (snap.roundState === 'round_over' || snap.roundState === 'match_over')
    ) {
      gameAudioEvents.stopMusic();
      const isDefenseDestruction = Boolean(snap.deathmatch?.defense?.destroyedTowerTeam);
      if (!isDefenseDestruction) {
        if (snap.winnerPlayerId !== null || state.deathmatch?.winnerTeam) {
          gameAudioEvents.playVictoryFanfare();
        } else {
          gameAudioEvents.playPlayerDie();
        }
      }
    }
    this.prevGuestRoundState = snap.roundState;

    // Reconcile grid types
    if (typeof snap.gridTypes === 'string') {
      const rows = state.grid.length;
      const cols = state.grid[0]?.length || 0;
      if (snap.gridTypes.length === rows * cols) {
        let idx = 0;
        for (let y = 0; y < rows; y++) {
          const row = state.grid[y];
          for (let x = 0; x < cols; x++) {
            row[x].type = decodeCellType(snap.gridTypes[idx++]);
            row[x].item = null;
          }
        }
      }
    }

    // Reconcile items
    if (Array.isArray(snap.items)) {
      for (let i = 0; i < snap.items.length; i++) {
        const [ix, iy, itemType] = snap.items[i];
        if (state.grid[iy]?.[ix]) {
          state.grid[iy][ix].item = itemType;
        }
      }
    }
    rebuildItemRegistry(state);

    // Reconcile players + smooth target coords via preallocated lookup Map
    if (Array.isArray(snap.players)) {
      const byId = this.guestPlayerById;
      byId.clear();
      for (let i = 0; i < state.players.length; i++) {
        byId.set(state.players[i].id, state.players[i]);
      }

      for (let i = 0; i < snap.players.length; i++) {
        const sp = snap.players[i];
        const target = byId.get(sp.id);
        if (!target) continue;

        const wasAlive = target.isAlive;
        if (wasAlive && !sp.isAlive) {
          gameAudioEvents.playPlayerDie();
        }
        if (!wasAlive && sp.isAlive) {
          // Teleport cleanly on respawn
          target.x = sp.x;
          target.y = sp.y;
        }

        const prevX = target.x;
        const prevY = target.y;
        Object.assign(target, sp);

        const distSq = (sp.x - prevX) * (sp.x - prevX) + (sp.y - prevY) * (sp.y - prevY);
        if (distSq > 0.0001 && distSq < 4.84 && sp.isAlive && target.isAlive) {
          // Keep current visual position slightly damped toward authoritative coordinate
          target.x = prevX;
          target.y = prevY;
          this.guestTargetCoords.set(target.id, { x: sp.x, y: sp.y });
        } else {
          this.guestTargetCoords.set(target.id, { x: sp.x, y: sp.y });
        }
      }
    }

    // Bombs & explosion audio cues
    if (Array.isArray(snap.bombs)) {
      const nextIds = new Set<string>();
      let newBombSpawned = false;
      for (let i = 0; i < snap.bombs.length; i++) {
        const b = snap.bombs[i];
        nextIds.add(b.id);
        if (!this.prevGuestBombIds.has(b.id)) {
          newBombSpawned = true;
        }
      }
      if (newBombSpawned && this.prevGuestBombIds.size >= 0) {
        gameAudioEvents.playBombDrop();
      }
      this.prevGuestBombIds = nextIds;
      state.bombs = snap.bombs;
    }

    if (Array.isArray(snap.flames)) {
      if (snap.flames.length > this.prevGuestFlameCount) {
        gameAudioEvents.playExplosion();
      }
      this.prevGuestFlameCount = snap.flames.length;
      state.flames = snap.flames;
    }

    state.destroyedBlocks = snap.destroyedBlocks || [];
    state.lavaHazards = snap.lavaHazards || [];
    state.shockHazards = snap.shockHazards || [];
    state.laserHazards = snap.laserHazards || [];
    state.meteorStrikes = snap.meteorStrikes || [];
    state.volcanoLavaShots = snap.volcanoLavaShots || [];
    state.mountProjectiles = snap.mountProjectiles || [];
    state.mountEffects = snap.mountEffects || [];
    state.fallingPillars = snap.fallingPillars || [];

    if (snap.deathmatch && state.deathmatch) {
      if (snap.deathmatch.modeVariant) {
        state.deathmatch.modeVariant = snap.deathmatch.modeVariant;
      }
      state.deathmatch.teamScores = snap.deathmatch.teamScores;
      state.deathmatch.winnerTeam = snap.deathmatch.winnerTeam;
      state.deathmatch.elapsedSec = snap.deathmatch.elapsedSec;
      state.deathmatch.playerStats = snap.deathmatch.playerStats;
      state.deathmatch.killFeed = snap.deathmatch.killFeed;
      state.deathmatch.totalEventsCount = snap.deathmatch.totalEventsCount;
      state.deathmatch.pendingSpawns = snap.deathmatch.pendingSpawns;
      state.deathmatch.activeHudAlert = snap.deathmatch.activeHudAlert;
      if (snap.deathmatch.defense) {
        state.deathmatch.defense = snap.deathmatch.defense;
        const destroyedNow = Boolean(snap.deathmatch.defense.destroyedTowerTeam);
        const announcedNow = Boolean(snap.deathmatch.defense.winnerAnnounced);
        if (destroyedNow && !this.prevGuestDefenseDestroyed) {
          gameAudioEvents.playTowerCrystalOverload();
        }
        if (announcedNow && !this.prevGuestDefenseWinnerAnnounced) {
          gameAudioEvents.playVictoryFanfare();
        }
        this.prevGuestDefenseDestroyed = destroyedNow;
        this.prevGuestDefenseWinnerAnnounced = announcedNow;
      }

      if (snap.deathmatch.audioSeq > this.prevGuestAudioSeq) {
        this.prevGuestAudioSeq = snap.deathmatch.audioSeq;
        const triggers = snap.deathmatch.audioTriggers || [];
        const last = triggers[triggers.length - 1];
        if (last?.kind === 'egg_warning') {
          gameAudioEvents.playMountPickup();
        } else if (last?.kind === 'item_warning') {
          gameAudioEvents.playMenuSelect();
        }
      }
    }
  }

  public stepGuestDefenseDestruction(state: GameState, dt: number): void {
    const defense = state.deathmatch?.defense;
    if (!defense?.destroyedTowerTeam) return;
    const prevElapsed = defense.destructionElapsed;
    defense.destructionElapsed += dt;
    if (prevElapsed < 1.1 && defense.destructionElapsed >= 1.1) {
      gameAudioEvents.playTowerCrystalExplosion();
    }
  }

  public interpolateGuestPlayers(state: GameState, dt: number) {
    const alpha = Math.min(1, dt * 18);
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      const tgt = this.guestTargetCoords.get(p.id);
      if (!tgt) continue;
      p.x += (tgt.x - p.x) * alpha;
      p.y += (tgt.y - p.y) * alpha;
    }
  }
}

export const onlineSession = new OnlineSessionManager();
