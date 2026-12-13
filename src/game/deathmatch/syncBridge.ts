import { GameState } from '../engine/types';
import {
  DeathmatchInputPacket,
  DeathmatchSyncBridge,
  DeathmatchSyncSnapshot,
  OFFLINE_MAX_TEAM,
  OFFLINE_MAX_TOTAL,
  ONLINE_MAX_TEAM,
  ONLINE_MAX_TOTAL,
} from './types';

export function extractDeathmatchSnapshot(state: GameState, tick: number): DeathmatchSyncSnapshot | null {
  const dm = state.deathmatch;
  if (!dm) return null;

  return {
    tick,
    matchTimeRemaining: state.timeRemaining,
    roundState:
      state.roundState === 'match_over' || state.roundState === 'round_over'
        ? 'match_over'
        : state.roundState === 'starting'
        ? 'starting'
        : 'active',
    teamScores: {
      blue: dm.teamScores.blue,
      red: dm.teamScores.red,
    },
    winnerTeam: dm.winnerTeam,
    players: state.players.map((p) => ({
      id: p.id,
      team: p.team || 'blue',
      x: p.x,
      y: p.y,
      direction: p.direction,
      isAlive: p.isAlive,
      mount: p.mount,
      respawnTimer: p.respawnTimer ?? 0,
      spawnProtectionTimer: p.spawnProtectionTimer ?? 0,
      kills: dm.playerStats[p.id]?.kills ?? 0,
      deaths: dm.playerStats[p.id]?.deaths ?? 0,
    })),
    pendingSpawns: dm.pendingSpawns.map((s) => ({ ...s })),
    recentKills: dm.killFeed.slice(0, 6),
  };
}

export class LocalDeathmatchSyncBridge implements DeathmatchSyncBridge {
  public readonly maxPerTeam: number;
  public readonly maxTotal: number;
  private latestInputByPlayer = new Map<number, DeathmatchInputPacket>();
  private latestSnapshot: DeathmatchSyncSnapshot | null = null;

  constructor(connectivity: 'offline' | 'online' = 'offline') {
    if (connectivity === 'online') {
      this.maxPerTeam = ONLINE_MAX_TEAM;
      this.maxTotal = ONLINE_MAX_TOTAL;
    } else {
      this.maxPerTeam = OFFLINE_MAX_TEAM;
      this.maxTotal = OFFLINE_MAX_TOTAL;
    }
  }

  public pushLocalInput(packet: DeathmatchInputPacket): void {
    this.latestInputByPlayer.set(packet.playerId, packet);
  }

  public getLatestInput(playerId: number): DeathmatchInputPacket | undefined {
    return this.latestInputByPlayer.get(playerId);
  }

  public applyAuthoritativeSnapshot(snapshot: DeathmatchSyncSnapshot): void {
    this.latestSnapshot = snapshot;
  }

  public getLatestSnapshot(): DeathmatchSyncSnapshot | null {
    return this.latestSnapshot;
  }
}
