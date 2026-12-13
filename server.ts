import express from 'express';
import type { Request, Response } from 'express';
import { createServer } from 'http';
import type { IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { WebSocketServer, WebSocket } from 'ws';
import type { RawData } from 'ws';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const VALID_CHARACTERS = new Set([
  'vektor',
  'bastion',
  'sprout',
  'prism',
  'fuse',
  'aegis',
  'hopper',
  'echo',
  'clamp',
  'nova',
]);

const VALID_THEMES = new Set([
  'meadow',
  'lava',
  'factory',
  'desert',
  'cyberpunk',
  'ice_castle',
  'space_station',
  'toxic_sewer',
  'candy_park',
  'haunted_graveyard',
]);

const VALID_DEVICES = new Set([
  'keyboard_1',
  'keyboard_2',
  'keyboard_3',
  'gamepad_0',
  'gamepad_1',
  'gamepad_2',
  'gamepad_3',
  'gamepad_4',
  'gamepad_5',
  'touch',
]);

const VALID_SIZES = new Set([15, 17, 19, 21]);
const VALID_ROUNDS = new Set([1, 3, 5]);
const MAX_LOCAL_PLAYERS_PER_CLIENT = 4;

interface OnlineParticipant {
  slotKey: string;
  ownerClientId: string;
  localIndex: number;
  assignedPlayerId?: number;
  name: string;
  team: 'blue' | 'red';
  character: string;
  inputDevice: string;
  ready: boolean;
}

interface RoomConfig {
  mode: 'battle' | 'deathmatch' | 'defense';
  arenaTheme: string;
  arenaSize: 15 | 17 | 19 | 21;
  durationSec: number;
  roundsToWin: 1 | 3 | 5;
  botFillCount: number;
  bombsDestroyItems?: boolean;
}

interface Room {
  code: string;
  hostClientId: string;
  status: 'lobby' | 'playing';
  config: RoomConfig;
  participants: OnlineParticipant[];
  clients: Map<string, WebSocket>;
  playerIdToOwner: Map<number, string>;
}

const rooms = new Map<string, Room>();
const clientContext = new Map<WebSocket, { clientId: string; roomCode: string | null }>();

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\r\n\t<>]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : fallback;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function getRoomMaxCapacity(mode: 'battle' | 'deathmatch' | 'defense'): number {
  return mode === 'deathmatch' || mode === 'defense' ? 10 : 6;
}

function getSuggestedTeam(participants: OnlineParticipant[]): 'blue' | 'red' {
  let blue = 0;
  let red = 0;
  for (const p of participants) {
    if (p.team === 'blue') blue++;
    else red++;
  }
  return blue <= red ? 'blue' : 'red';
}

function getNextAvailableDevice(
  participants: OnlineParticipant[],
  ownerClientId: string
): string {
  const used = new Set(
    participants
      .filter((p) => p.ownerClientId === ownerClientId)
      .map((p) => p.inputDevice)
  );
  const candidates = [
    'keyboard_1',
    'keyboard_2',
    'keyboard_3',
    'gamepad_0',
    'gamepad_1',
    'gamepad_2',
    'gamepad_3',
  ];
  for (const dev of candidates) {
    if (!used.has(dev)) return dev;
  }
  return 'keyboard_2';
}

function serializeRoom(room: Room) {
  return {
    code: room.code,
    hostClientId: room.hostClientId,
    status: room.status,
    config: room.config,
    participants: room.participants,
    connectedClientCount: room.clients.size,
  };
}

interface PublicRoomSummary {
  code: string;
  hostName: string;
  mode: 'battle' | 'deathmatch' | 'defense';
  arenaTheme: string;
  arenaSize: 15 | 17 | 19 | 21;
  durationSec: number;
  playerCount: number;
  maxCapacity: number;
  botFillCount: number;
}

function getPublicRoomsList(): PublicRoomSummary[] {
  const list: PublicRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.status !== 'lobby') continue;
    const maxCapacity = getRoomMaxCapacity(room.config.mode);
    if (room.participants.length >= maxCapacity) continue;
    const hostParticipant =
      room.participants.find((p) => p.ownerClientId === room.hostClientId) ||
      room.participants[0];
    list.push({
      code: room.code,
      hostName: hostParticipant?.name || 'Host',
      mode: room.config.mode,
      arenaTheme: room.config.arenaTheme,
      arenaSize: room.config.arenaSize,
      durationSec: room.config.durationSec,
      playerCount: room.participants.length,
      maxCapacity,
      botFillCount: room.config.botFillCount,
    });
  }
  return list;
}

function broadcastPublicRoomsList() {
  const encoded = JSON.stringify({
    type: 'rooms_list',
    payload: { rooms: getPublicRoomsList() },
  });
  for (const [ws, ctx] of clientContext.entries()) {
    if (!ctx.roomCode && ws.readyState === WebSocket.OPEN) {
      ws.send(encoded);
    }
  }
}

function applyRoomConfigUpdates(room: Room, rawConfig: Record<string, unknown>) {
  if (
    rawConfig.mode === 'battle' ||
    rawConfig.mode === 'deathmatch' ||
    rawConfig.mode === 'defense'
  ) {
    room.config.mode = rawConfig.mode;
    const maxCap = getRoomMaxCapacity(rawConfig.mode);
    if (room.participants.length > maxCap) {
      room.participants = room.participants.slice(0, maxCap);
    }
  }
  if (typeof rawConfig.arenaTheme === 'string' && VALID_THEMES.has(rawConfig.arenaTheme)) {
    room.config.arenaTheme = rawConfig.arenaTheme;
  }
  if (typeof rawConfig.arenaSize === 'number' && VALID_SIZES.has(rawConfig.arenaSize)) {
    room.config.arenaSize = rawConfig.arenaSize as 15 | 17 | 19 | 21;
  }
  if (typeof rawConfig.durationSec === 'number' && Number.isFinite(rawConfig.durationSec)) {
    room.config.durationSec = Math.max(60, Math.min(900, Math.round(rawConfig.durationSec)));
  }
  if (typeof rawConfig.roundsToWin === 'number' && VALID_ROUNDS.has(rawConfig.roundsToWin)) {
    room.config.roundsToWin = rawConfig.roundsToWin as 1 | 3 | 5;
  }
  if (typeof rawConfig.botFillCount === 'number' && Number.isFinite(rawConfig.botFillCount)) {
    room.config.botFillCount = Math.max(0, Math.min(8, Math.round(rawConfig.botFillCount)));
  }
  if (typeof rawConfig.bombsDestroyItems === 'boolean') {
    room.config.bombsDestroyItems = rawConfig.bombsDestroyItems;
  }
}

function sendToClient(ws: WebSocket, type: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function broadcastToRoom(room: Room, type: string, payload: unknown, excludeClientId?: string) {
  const encoded = JSON.stringify({ type, payload });
  for (const [cid, clientWs] of room.clients.entries()) {
    if (excludeClientId && cid === excludeClientId) continue;
    if (clientWs.readyState === WebSocket.OPEN) {
      clientWs.send(encoded);
    }
  }
}

function removeClientFromRoom(ws: WebSocket) {
  const ctx = clientContext.get(ws);
  if (!ctx || !ctx.roomCode) return;

  const room = rooms.get(ctx.roomCode);
  ctx.roomCode = null;
  if (!room) return;

  room.clients.delete(ctx.clientId);
  room.participants = room.participants.filter((p) => p.ownerClientId !== ctx.clientId);

  for (const [pid, ownerId] of room.playerIdToOwner.entries()) {
    if (ownerId === ctx.clientId) {
      room.playerIdToOwner.delete(pid);
    }
  }

  if (room.clients.size === 0) {
    rooms.delete(room.code);
    broadcastPublicRoomsList();
    return;
  }

  if (room.hostClientId === ctx.clientId) {
    const nextHost = room.clients.keys().next().value;
    if (nextHost) {
      room.hostClientId = nextHost;
      // If a match was active and host migrated, reset room cleanly to lobby so new host can relaunch
      if (room.status === 'playing') {
        room.status = 'lobby';
        broadcastToRoom(room, 'host_migrated_to_lobby', serializeRoom(room));
      }
    }
  }

  broadcastToRoom(room, 'room_update', serializeRoom(room));
  broadcastPublicRoomsList();
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 512 * 1024,
  });

  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  wss.on('connection', (ws: WebSocket) => {
    const clientId = crypto.randomBytes(6).toString('hex');
    clientContext.set(ws, { clientId, roomCode: null });

    sendToClient(ws, 'session_hello', { clientId });
    sendToClient(ws, 'rooms_list', { rooms: getPublicRoomsList() });

    ws.on('message', (rawData: RawData) => {
      const ctx = clientContext.get(ws);
      if (!ctx) return;

      let msg: { type?: unknown; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;
      const payload = (msg.payload && typeof msg.payload === 'object' ? msg.payload : {}) as Record<
        string,
        unknown
      >;

      switch (msg.type) {
        case 'list_rooms': {
          sendToClient(ws, 'rooms_list', { rooms: getPublicRoomsList() });
          break;
        }

        case 'create_room': {
          removeClientFromRoom(ws);
          const code = generateRoomCode();
          const char =
            typeof payload.character === 'string' && VALID_CHARACTERS.has(payload.character)
              ? payload.character
              : 'vektor';
          const device =
            typeof payload.inputDevice === 'string' && VALID_DEVICES.has(payload.inputDevice)
              ? payload.inputDevice
              : 'keyboard_1';
          const initialTeam: 'blue' | 'red' = payload.team === 'red' ? 'red' : 'blue';

          const initialParticipant: OnlineParticipant = {
            slotKey: `${clientId}_0`,
            ownerClientId: clientId,
            localIndex: 0,
            name: sanitizeName(payload.name, 'Player 1'),
            team: initialTeam,
            character: char,
            inputDevice: device,
            ready: true,
          };

          const room: Room = {
            code,
            hostClientId: clientId,
            status: 'lobby',
            config: {
              mode: 'deathmatch',
              arenaTheme: 'meadow',
              arenaSize: 15,
              durationSec: 180,
              roundsToWin: 3,
              botFillCount: 2,
              bombsDestroyItems: true,
            },
            participants: [initialParticipant],
            clients: new Map([[clientId, ws]]),
            playerIdToOwner: new Map(),
          };

          if (payload.config && typeof payload.config === 'object') {
            applyRoomConfigUpdates(room, payload.config as Record<string, unknown>);
          }

          if (Array.isArray(payload.extraParticipants)) {
            const maxCap = getRoomMaxCapacity(room.config.mode);
            const extras = payload.extraParticipants.slice(0, MAX_LOCAL_PLAYERS_PER_CLIENT - 1);
            for (let i = 0; i < extras.length; i++) {
              if (room.participants.length >= maxCap) break;
              const rawExtra = extras[i];
              if (!rawExtra || typeof rawExtra !== 'object') continue;
              const ex = rawExtra as Record<string, unknown>;
              const localIdx = i + 1;
              const exChar =
                typeof ex.character === 'string' && VALID_CHARACTERS.has(ex.character)
                  ? ex.character
                  : 'bastion';
              const exDevice =
                typeof ex.inputDevice === 'string' && VALID_DEVICES.has(ex.inputDevice)
                  ? ex.inputDevice
                  : getNextAvailableDevice(room.participants, clientId);
              room.participants.push({
                slotKey: `${clientId}_${localIdx}`,
                ownerClientId: clientId,
                localIndex: localIdx,
                name: sanitizeName(ex.name, `Local P${localIdx + 1}`),
                team: ex.team === 'red' ? 'red' : ex.team === 'blue' ? 'blue' : getSuggestedTeam(room.participants),
                character: exChar,
                inputDevice: exDevice,
                ready: true,
              });
            }
          }

          rooms.set(code, room);
          ctx.roomCode = code;

          sendToClient(ws, 'room_joined', {
            clientId,
            room: serializeRoom(room),
          });
          broadcastPublicRoomsList();
          break;
        }

        case 'quick_join': {
          const preferredMode =
            payload.preferredMode === 'battle' ||
            payload.preferredMode === 'deathmatch' ||
            payload.preferredMode === 'defense'
              ? payload.preferredMode
              : null;

          let targetRoom: Room | null = null;
          for (const candidate of rooms.values()) {
            if (candidate.status !== 'lobby') continue;
            if (candidate.participants.length >= getRoomMaxCapacity(candidate.config.mode)) continue;
            if (!preferredMode || candidate.config.mode === preferredMode) {
              targetRoom = candidate;
              break;
            }
          }
          if (!targetRoom && preferredMode) {
            for (const candidate of rooms.values()) {
              if (candidate.status !== 'lobby') continue;
              if (candidate.participants.length < getRoomMaxCapacity(candidate.config.mode)) {
                targetRoom = candidate;
                break;
              }
            }
          }

          removeClientFromRoom(ws);

          const char =
            typeof payload.character === 'string' && VALID_CHARACTERS.has(payload.character)
              ? payload.character
              : 'vektor';
          const device =
            typeof payload.inputDevice === 'string' && VALID_DEVICES.has(payload.inputDevice)
              ? payload.inputDevice
              : 'keyboard_1';

          if (targetRoom) {
            const participant: OnlineParticipant = {
              slotKey: `${clientId}_0`,
              ownerClientId: clientId,
              localIndex: 0,
              name: sanitizeName(payload.name, `Player ${targetRoom.participants.length + 1}`),
              team: getSuggestedTeam(targetRoom.participants),
              character: char,
              inputDevice: device,
              ready: true,
            };
            targetRoom.clients.set(clientId, ws);
            targetRoom.participants.push(participant);
            ctx.roomCode = targetRoom.code;

            sendToClient(ws, 'room_joined', {
              clientId,
              room: serializeRoom(targetRoom),
            });
            broadcastToRoom(targetRoom, 'room_update', serializeRoom(targetRoom), clientId);
            broadcastPublicRoomsList();
          } else {
            const code = generateRoomCode();
            const created: Room = {
              code,
              hostClientId: clientId,
              status: 'lobby',
              config: {
                mode: preferredMode || 'deathmatch',
                arenaTheme: 'meadow',
                arenaSize: 15,
                durationSec: 180,
                roundsToWin: 3,
                botFillCount: 2,
                bombsDestroyItems: true,
              },
              participants: [
                {
                  slotKey: `${clientId}_0`,
                  ownerClientId: clientId,
                  localIndex: 0,
                  name: sanitizeName(payload.name, 'Player 1'),
                  team: 'blue',
                  character: char,
                  inputDevice: device,
                  ready: true,
                },
              ],
              clients: new Map([[clientId, ws]]),
              playerIdToOwner: new Map(),
            };
            rooms.set(code, created);
            ctx.roomCode = code;
            sendToClient(ws, 'room_joined', {
              clientId,
              room: serializeRoom(created),
            });
            broadcastPublicRoomsList();
          }
          break;
        }

        case 'join_room': {
          const code =
            typeof payload.code === 'string' ? payload.code.trim().toUpperCase().slice(0, 6) : '';
          const room = rooms.get(code);
          if (!room) {
            sendToClient(ws, 'error', { message: 'Sala não encontrada. Verifique o código.' });
            return;
          }
          if (room.status !== 'lobby') {
            sendToClient(ws, 'error', { message: 'Esta partida já está em andamento.' });
            return;
          }
          const maxCap = getRoomMaxCapacity(room.config.mode);
          if (room.participants.length >= maxCap) {
            sendToClient(ws, 'error', { message: 'Esta sala já atingiu o limite máximo de jogadores.' });
            return;
          }

          removeClientFromRoom(ws);

          const char =
            typeof payload.character === 'string' && VALID_CHARACTERS.has(payload.character)
              ? payload.character
              : 'bastion';
          const device =
            typeof payload.inputDevice === 'string' && VALID_DEVICES.has(payload.inputDevice)
              ? payload.inputDevice
              : 'keyboard_1';

          const participant: OnlineParticipant = {
            slotKey: `${clientId}_0`,
            ownerClientId: clientId,
            localIndex: 0,
            name: sanitizeName(payload.name, `Player ${room.participants.length + 1}`),
            team: getSuggestedTeam(room.participants),
            character: char,
            inputDevice: device,
            ready: true,
          };

          room.clients.set(clientId, ws);
          room.participants.push(participant);
          ctx.roomCode = code;

          sendToClient(ws, 'room_joined', {
            clientId,
            room: serializeRoom(room),
          });
          broadcastToRoom(room, 'room_update', serializeRoom(room), clientId);
          broadcastPublicRoomsList();
          break;
        }

        case 'leave_room': {
          removeClientFromRoom(ws);
          sendToClient(ws, 'room_left', {});
          sendToClient(ws, 'rooms_list', { rooms: getPublicRoomsList() });
          break;
        }

        case 'add_local_player': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.status !== 'lobby') return;

          const owned = room.participants.filter((p) => p.ownerClientId === clientId);
          if (owned.length >= MAX_LOCAL_PLAYERS_PER_CLIENT) {
            sendToClient(ws, 'error', { message: 'Máximo de 4 jogadores locais por dispositivo.' });
            return;
          }
          const maxCap = getRoomMaxCapacity(room.config.mode);
          if (room.participants.length >= maxCap) {
            sendToClient(ws, 'error', { message: 'A sala atingiu o limite máximo de participantes.' });
            return;
          }

          let nextLocalIdx = 1;
          const usedIdx = new Set(owned.map((p) => p.localIndex));
          while (usedIdx.has(nextLocalIdx)) nextLocalIdx++;

          const charList = Array.from(VALID_CHARACTERS);
          const char =
            typeof payload.character === 'string' && VALID_CHARACTERS.has(payload.character)
              ? payload.character
              : charList[(room.participants.length + nextLocalIdx) % charList.length];

          const newParticipant: OnlineParticipant = {
            slotKey: `${clientId}_${nextLocalIdx}`,
            ownerClientId: clientId,
            localIndex: nextLocalIdx,
            name: sanitizeName(payload.name, `Local P${nextLocalIdx + 1}`),
            team: getSuggestedTeam(room.participants),
            character: char,
            inputDevice: getNextAvailableDevice(room.participants, clientId),
            ready: true,
          };

          room.participants.push(newParticipant);
          broadcastToRoom(room, 'room_update', serializeRoom(room));
          broadcastPublicRoomsList();
          break;
        }

        case 'remove_local_player': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.status !== 'lobby') return;
          const slotKey = typeof payload.slotKey === 'string' ? payload.slotKey : '';
          const owned = room.participants.filter((p) => p.ownerClientId === clientId);
          if (owned.length <= 1) return;

          const targetIdx = room.participants.findIndex(
            (p) => p.slotKey === slotKey && p.ownerClientId === clientId
          );
          if (targetIdx >= 0) {
            room.participants.splice(targetIdx, 1);
            broadcastToRoom(room, 'room_update', serializeRoom(room));
            broadcastPublicRoomsList();
          }
          break;
        }

        case 'update_local_player': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.status !== 'lobby') return;

          const slotKey =
            typeof payload.slotKey === 'string' ? payload.slotKey : `${clientId}_0`;
          const target = room.participants.find(
            (p) => p.slotKey === slotKey && p.ownerClientId === clientId
          );
          if (!target) return;

          if (payload.team === 'blue' || payload.team === 'red') {
            target.team = payload.team;
          }
          if (typeof payload.character === 'string' && VALID_CHARACTERS.has(payload.character)) {
            target.character = payload.character;
          }
          if (typeof payload.inputDevice === 'string' && VALID_DEVICES.has(payload.inputDevice)) {
            target.inputDevice = payload.inputDevice;
          }
          if (typeof payload.name === 'string') {
            target.name = sanitizeName(payload.name, target.name);
          }
          if (typeof payload.ready === 'boolean') {
            target.ready = payload.ready;
          }

          broadcastToRoom(room, 'room_update', serializeRoom(room));
          if (room.hostClientId === clientId && target.localIndex === 0) {
            broadcastPublicRoomsList();
          }
          break;
        }

        case 'update_room_config': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.status !== 'lobby' || room.hostClientId !== clientId) return;

          applyRoomConfigUpdates(room, payload);
          broadcastToRoom(room, 'room_update', serializeRoom(room));
          broadcastPublicRoomsList();
          break;
        }

        case 'start_game': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.hostClientId !== clientId) return;

          const maxCap = getRoomMaxCapacity(room.config.mode);
          const totalWithBots = room.participants.length + room.config.botFillCount;
          if (totalWithBots < 2) {
            sendToClient(ws, 'error', {
              message: 'São necessários pelo menos 2 combatentes (jogadores ou bots) para iniciar.',
            });
            return;
          }

          room.status = 'playing';
          room.playerIdToOwner.clear();

          room.participants.forEach((p, idx) => {
            const numericId = idx + 1;
            p.assignedPlayerId = numericId;
            room.playerIdToOwner.set(numericId, p.ownerClientId);
          });

          const effectiveBots = Math.min(
            room.config.botFillCount,
            Math.max(0, maxCap - room.participants.length)
          );

          broadcastToRoom(room, 'game_started', {
            room: serializeRoom(room),
            botFillCount: effectiveBots,
          });
          broadcastPublicRoomsList();
          break;
        }

        case 'match_init': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.hostClientId !== clientId) return;
          broadcastToRoom(room, 'match_init', payload, clientId);
          break;
        }

        case 'match_state': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.hostClientId !== clientId || room.status !== 'playing') return;
          broadcastToRoom(room, 'match_state', payload, clientId);
          break;
        }

        case 'player_input': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.status !== 'playing') return;

          const playerId = typeof payload.playerId === 'number' ? payload.playerId : -1;
          if (room.playerIdToOwner.get(playerId) !== clientId) return;

          const hostWs = room.clients.get(room.hostClientId);
          if (hostWs && hostWs !== ws) {
            sendToClient(hostWs, 'remote_player_input', payload);
          }
          break;
        }

        case 'return_to_lobby': {
          if (!ctx.roomCode) return;
          const room = rooms.get(ctx.roomCode);
          if (!room || room.hostClientId !== clientId) return;
          room.status = 'lobby';
          broadcastToRoom(room, 'returned_to_lobby', serializeRoom(room));
          broadcastPublicRoomsList();
          break;
        }
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(ws);
      clientContext.delete(ws);
    });
  });

  const distDir = path.join(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' || fs.existsSync(path.join(distDir, 'index.html')) && process.env.npm_lifecycle_event === 'start';

  if (isProd && fs.existsSync(path.join(distDir, 'index.html'))) {
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });

    server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
        return;
      }
      socket.destroy();
    });
  } else {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: hmrDisabled
        ? {
            middlewareMode: true,
            hmr: false,
            ws: false,
          }
        : {
            middlewareMode: true,
            ws: {
              server,
              path: '/__vite_hmr',
            },
          },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    app.use(vite.middlewares);

    const viteUpgradeListeners = hmrDisabled ? [] : server.listeners('upgrade').slice();
    server.removeAllListeners('upgrade');
    server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
      const pathname = new URL(req.url || '/', 'http://localhost').pathname;
      if (pathname === '/ws') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
        return;
      }
      if (viteUpgradeListeners.length === 0) {
        socket.destroy();
        return;
      }
      for (const listener of viteUpgradeListeners) {
        (listener as (req: IncomingMessage, socket: Duplex, head: Buffer) => void).call(
          server,
          req,
          socket,
          head
        );
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MechaBombers server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
