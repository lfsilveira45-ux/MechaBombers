/**
 * MechaBombers - Story Mode Strict Equivalent Item Trading System
 * Enforces N:N equivalence ONLY (never donations):
 * - Offering 1 item requires receiving 1 item in return.
 * - Offering 2 items requires receiving 2 items in return, etc.
 */

import { BASE_SPEED, MAX_SPEED, SPEED_STEP } from '../constants';
import { gameAudioEvents } from '../events/gameAudioEvents';
import type { GameState } from '../engine/types';
import type { MountType, PlayerStats } from '../types';
import { extractCarriedUpgrades, saveStoryCampaign } from './storyStorage';
import type { StoryCampaignSave } from './storyTypes';

export type TradableItemId =
  | 'bomb_up'
  | 'fire_up'
  | 'speed_up'
  | 'bomb_kick'
  | 'bomb_throw'
  | 'punch'
  | 'heart'
  | 'remote_bomb'
  | 'pierce_bomb'
  | 'rubber_bomb'
  | 'egg';

export interface TradableItemMeta {
  id: TradableItemId;
  labelPt: string;
  labelEn: string;
  unique: boolean;
  accent: string;
}

export const TRADABLE_ITEMS: ReadonlyArray<TradableItemMeta> = [
  { id: 'bomb_up', labelPt: 'Bomba +1', labelEn: 'Bomb +1', unique: false, accent: '#38bdf8' },
  { id: 'fire_up', labelPt: 'Fogo +1', labelEn: 'Fire +1', unique: false, accent: '#f97316' },
  { id: 'speed_up', labelPt: 'Velocidade +1', labelEn: 'Speed +1', unique: false, accent: '#facc15' },
  { id: 'bomb_kick', labelPt: 'Chute', labelEn: 'Kick', unique: true, accent: '#60a5fa' },
  { id: 'bomb_throw', labelPt: 'Luva', labelEn: 'Throw', unique: true, accent: '#f472b6' },
  { id: 'punch', labelPt: 'Soco', labelEn: 'Punch', unique: true, accent: '#fbbf24' },
  { id: 'heart', labelPt: 'Coração', labelEn: 'Heart', unique: true, accent: '#fb7185' },
  { id: 'remote_bomb', labelPt: 'Remoto', labelEn: 'Remote', unique: true, accent: '#a78bfa' },
  { id: 'pierce_bomb', labelPt: 'Perfurante', labelEn: 'Pierce', unique: true, accent: '#f87171' },
  { id: 'rubber_bomb', labelPt: 'Elástica', labelEn: 'Rubber', unique: true, accent: '#34d399' },
  { id: 'egg', labelPt: 'Montaria', labelEn: 'Mount', unique: true, accent: '#4ade80' },
];

export function getPlayerTradableCounts(player: PlayerStats): Record<TradableItemId, number> {
  const speedExtras = Math.max(0, Math.round((player.speed - BASE_SPEED) / SPEED_STEP));
  return {
    bomb_up: Math.max(0, player.maxBombs - 1),
    fire_up: Math.max(0, player.fireRadius - 1),
    speed_up: speedExtras,
    bomb_kick: player.hasKick ? 1 : 0,
    bomb_throw: player.hasThrow ? 1 : 0,
    punch: player.hasPunch ? 1 : 0,
    heart: player.hasHeart ? 1 : 0,
    remote_bomb: player.hasRemote ? 1 : 0,
    pierce_bomb: player.hasPierce ? 1 : 0,
    rubber_bomb: player.hasRubber ? 1 : 0,
    egg: player.mount ? 1 : 0,
  };
}

function countOffer(offer: TradableItemId[]): Record<TradableItemId, number> {
  const counts: Record<TradableItemId, number> = {
    bomb_up: 0,
    fire_up: 0,
    speed_up: 0,
    bomb_kick: 0,
    bomb_throw: 0,
    punch: 0,
    heart: 0,
    remote_bomb: 0,
    pierce_bomb: 0,
    rubber_bomb: 0,
    egg: 0,
  };
  for (const id of offer) {
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

export interface TradeResult {
  ok: boolean;
  errorPt?: string;
  errorEn?: string;
}

export function validateEquivalentTrade(
  playerA: PlayerStats,
  playerB: PlayerStats,
  offerA: TradableItemId[],
  offerB: TradableItemId[]
): TradeResult {
  if (playerA.id === playerB.id) {
    return {
      ok: false,
      errorPt: 'Selecione dois jogadores diferentes.',
      errorEn: 'Select two different players.',
    };
  }
  if (offerA.length === 0 && offerB.length === 0) {
    return {
      ok: false,
      errorPt: 'Cada jogador deve oferecer pelo menos 1 item.',
      errorEn: 'Each player must offer at least 1 item.',
    };
  }
  if (offerA.length !== offerB.length) {
    return {
      ok: false,
      errorPt: `Troca deve ser equivalente! (${offerA.length} x ${offerB.length}) — doações não são permitidas.`,
      errorEn: `Trade must be equivalent! (${offerA.length} x ${offerB.length}) — donations are not allowed.`,
    };
  }

  const invA = getPlayerTradableCounts(playerA);
  const invB = getPlayerTradableCounts(playerB);
  const cA = countOffer(offerA);
  const cB = countOffer(offerB);

  for (const meta of TRADABLE_ITEMS) {
    const id = meta.id;
    if (cA[id] > invA[id]) {
      return {
        ok: false,
        errorPt: `P${playerA.id} não possui "${meta.labelPt}" suficiente.`,
        errorEn: `P${playerA.id} does not own enough "${meta.labelEn}".`,
      };
    }
    if (cB[id] > invB[id]) {
      return {
        ok: false,
        errorPt: `P${playerB.id} não possui "${meta.labelPt}" suficiente.`,
        errorEn: `P${playerB.id} does not own enough "${meta.labelEn}".`,
      };
    }
    if (meta.unique) {
      // Prevent wasting a unique item when the receiver already holds it and isn't giving it away
      if (cA[id] > 0 && invB[id] - cB[id] > 0) {
        return {
          ok: false,
          errorPt: `P${playerB.id} já possui "${meta.labelPt}".`,
          errorEn: `P${playerB.id} already owns "${meta.labelEn}".`,
        };
      }
      if (cB[id] > 0 && invA[id] - cA[id] > 0) {
        return {
          ok: false,
          errorPt: `P${playerA.id} já possui "${meta.labelPt}".`,
          errorEn: `P${playerA.id} already owns "${meta.labelEn}".`,
        };
      }
    }
  }

  return { ok: true };
}

function applyDelta(
  player: PlayerStats,
  item: TradableItemId,
  delta: 1 | -1,
  mountOverride?: MountType | null
): void {
  switch (item) {
    case 'bomb_up':
      player.maxBombs = Math.max(1, Math.min(10, player.maxBombs + delta));
      break;
    case 'fire_up':
      player.fireRadius = Math.max(1, Math.min(15, player.fireRadius + delta));
      break;
    case 'speed_up':
      player.speed = Math.max(
        BASE_SPEED,
        Math.min(MAX_SPEED, Math.round((player.speed + delta * SPEED_STEP) * 100) / 100)
      );
      break;
    case 'bomb_kick':
      player.hasKick = delta > 0;
      break;
    case 'bomb_throw':
      player.hasThrow = delta > 0;
      break;
    case 'punch':
      player.hasPunch = delta > 0;
      break;
    case 'heart':
      player.hasHeart = delta > 0;
      break;
    case 'remote_bomb':
      player.hasRemote = delta > 0;
      break;
    case 'pierce_bomb':
      player.hasPierce = delta > 0;
      break;
    case 'rubber_bomb':
      player.hasRubber = delta > 0;
      break;
    case 'egg':
      player.mount = delta > 0 ? mountOverride ?? null : null;
      break;
  }
}

export function executeEquivalentTrade(
  state: GameState,
  playerAId: number,
  playerBId: number,
  offerA: TradableItemId[],
  offerB: TradableItemId[]
): TradeResult {
  const playerA = state.players.find((p) => p.id === playerAId && !p.isAi);
  const playerB = state.players.find((p) => p.id === playerBId && !p.isAi);
  if (!playerA || !playerB) {
    return {
      ok: false,
      errorPt: 'Jogadores não encontrados.',
      errorEn: 'Players not found.',
    };
  }

  const check = validateEquivalentTrade(playerA, playerB, offerA, offerB);
  if (!check.ok) return check;

  const mountFromA = playerA.mount;
  const mountFromB = playerB.mount;

  // Remove offered items atomically first
  for (const item of offerA) {
    applyDelta(playerA, item, -1);
  }
  for (const item of offerB) {
    applyDelta(playerB, item, -1);
  }
  // Grant received items atomically
  for (const item of offerB) {
    applyDelta(playerA, item, 1, item === 'egg' ? mountFromB : undefined);
  }
  for (const item of offerA) {
    applyDelta(playerB, item, 1, item === 'egg' ? mountFromA : undefined);
  }

  // Persist traded inventories if inside ship interior
  if (state.story?.isShipInterior && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem('mechabombers_story_campaign_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as StoryCampaignSave;
        const upgradesByPlayer = { ...(parsed.upgradesByPlayer || {}) };
        upgradesByPlayer[playerA.id] = extractCarriedUpgrades(playerA);
        upgradesByPlayer[playerB.id] = extractCarriedUpgrades(playerB);
        parsed.upgradesByPlayer = upgradesByPlayer;
        const p1 = state.players.find((p) => p.id === 1 && !p.isAi);
        if (p1) parsed.upgrades = extractCarriedUpgrades(p1);
        saveStoryCampaign(parsed);
      }
    } catch {
      // Ignore storage edge cases
    }
  }

  gameAudioEvents.playItemPickup();
  return { ok: true };
}
