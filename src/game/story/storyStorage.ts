/**
 * MechaBombers - Story Mode Persistence (localStorage only)
 */

import { BASE_SPEED, MAX_SPEED } from '../constants';
import type { CharacterId, PlayerStats } from '../types';
import { STORY_SECTORS } from './storyData';
import { STORY_MAX_PLAYERS, type StoryCampaignSave, type StoryCarriedUpgrades, type StorySectorId } from './storyTypes';

const STORY_SAVE_KEY = 'mechabombers_story_campaign_v1';

export function createDefaultStoryUpgrades(): StoryCarriedUpgrades {
  return {
    maxBombs: 1,
    fireRadius: 1,
    speed: BASE_SPEED,
    hasKick: false,
    hasThrow: false,
    hasPunch: false,
    hasHeart: false,
    hasRemote: false,
    hasPierce: false,
    hasRubber: false,
    mount: null,
  };
}

export function createNewStorySave(
  pilotCharacter: CharacterId,
  partyCharacters?: CharacterId[]
): StoryCampaignSave {
  const party =
    partyCharacters && partyCharacters.length > 0
      ? partyCharacters.slice(0, STORY_MAX_PLAYERS)
      : [pilotCharacter];
  const upgradesByPlayer: Record<number, StoryCarriedUpgrades> = {};
  for (let i = 0; i < party.length; i++) {
    upgradesByPlayer[i + 1] = createDefaultStoryUpgrades();
  }
  return {
    version: 1,
    pilotCharacter: party[0],
    playerCount: party.length,
    partyCharacters: party,
    clearedSectors: [],
    currentSectorId: STORY_SECTORS[0].id,
    totalEnemiesDefeated: 0,
    totalBossesDefeated: 0,
    upgrades: createDefaultStoryUpgrades(),
    upgradesByPlayer,
    deadPlayerIds: [],
    campaignCompleted: false,
    updatedAt: Date.now(),
  };
}

function sanitizeUpgrades(u: Partial<StoryCarriedUpgrades> | undefined): StoryCarriedUpgrades {
  const defaults = createDefaultStoryUpgrades();
  const src = u || defaults;
  return {
    maxBombs: Math.max(1, Math.min(10, Number(src.maxBombs) || 1)),
    fireRadius: Math.max(1, Math.min(15, Number(src.fireRadius) || 1)),
    speed: Math.max(BASE_SPEED, Math.min(MAX_SPEED, Number(src.speed) || BASE_SPEED)),
    hasKick: Boolean(src.hasKick),
    hasThrow: Boolean(src.hasThrow),
    hasPunch: Boolean(src.hasPunch),
    hasHeart: Boolean(src.hasHeart),
    hasRemote: Boolean(src.hasRemote),
    hasPierce: Boolean(src.hasPierce),
    hasRubber: Boolean(src.hasRubber),
    mount: src.mount || null,
  };
}

export function loadStorySave(): StoryCampaignSave | null {
  try {
    const raw = window.localStorage.getItem(STORY_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoryCampaignSave> & { totalTowersDestroyed?: number };
    if (!parsed || parsed.version !== 1 || !parsed.pilotCharacter) {
      return null;
    }
    const validIds = new Set(STORY_SECTORS.map((s) => s.id));
    const clearedSectors = Array.isArray(parsed.clearedSectors)
      ? parsed.clearedSectors.filter((id): id is StorySectorId => validIds.has(id as StorySectorId))
      : [];
    const partyCharacters =
      Array.isArray(parsed.partyCharacters) && parsed.partyCharacters.length > 0
        ? parsed.partyCharacters.slice(0, STORY_MAX_PLAYERS)
        : [parsed.pilotCharacter];
    const primaryUpgrades = sanitizeUpgrades(parsed.upgrades);
    const upgradesByPlayer: Record<number, StoryCarriedUpgrades> = {};
    for (let i = 0; i < partyCharacters.length; i++) {
      const pid = i + 1;
      const stored = parsed.upgradesByPlayer?.[pid];
      upgradesByPlayer[pid] = stored ? sanitizeUpgrades(stored) : { ...primaryUpgrades };
    }
    const deadPlayerIds = Array.isArray(parsed.deadPlayerIds)
      ? parsed.deadPlayerIds.filter((id) => typeof id === 'number' && id >= 1 && id <= partyCharacters.length)
      : [];
    return {
      version: 1,
      pilotCharacter: partyCharacters[0],
      playerCount: partyCharacters.length,
      partyCharacters,
      clearedSectors,
      currentSectorId:
        parsed.currentSectorId && validIds.has(parsed.currentSectorId)
          ? parsed.currentSectorId
          : STORY_SECTORS[0].id,
      totalEnemiesDefeated: Math.max(0, Number(parsed.totalEnemiesDefeated) || 0),
      totalBossesDefeated: Math.max(
        0,
        Number(parsed.totalBossesDefeated ?? parsed.totalTowersDestroyed) || 0
      ),
      upgrades: primaryUpgrades,
      upgradesByPlayer,
      deadPlayerIds,
      campaignCompleted:
        Boolean(parsed.campaignCompleted) || clearedSectors.length >= STORY_SECTORS.length,
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveStoryCampaign(save: StoryCampaignSave): void {
  try {
    const next: StoryCampaignSave = {
      ...save,
      campaignCompleted: save.clearedSectors.length >= STORY_SECTORS.length,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(STORY_SAVE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearStorySave(): void {
  try {
    window.localStorage.removeItem(STORY_SAVE_KEY);
  } catch {
    // Ignore cleanly
  }
}

export function extractCarriedUpgrades(pilot: PlayerStats): StoryCarriedUpgrades {
  return {
    maxBombs: Math.max(1, Math.min(10, pilot.maxBombs)),
    fireRadius: Math.max(1, Math.min(15, pilot.fireRadius)),
    speed: Math.max(BASE_SPEED, Math.min(MAX_SPEED, pilot.speed)),
    hasKick: pilot.hasKick,
    hasThrow: pilot.hasThrow,
    hasPunch: pilot.hasPunch,
    hasHeart: pilot.hasHeart,
    hasRemote: pilot.hasRemote,
    hasPierce: pilot.hasPierce,
    hasRubber: pilot.hasRubber,
    mount: pilot.mount,
  };
}

export function applyCarriedUpgrades(pilot: PlayerStats, upgrades: StoryCarriedUpgrades): void {
  pilot.maxBombs = Math.max(1, upgrades.maxBombs);
  pilot.fireRadius = Math.max(1, upgrades.fireRadius);
  pilot.speed = Math.max(BASE_SPEED, Math.min(MAX_SPEED, upgrades.speed));
  pilot.hasKick = upgrades.hasKick;
  pilot.hasThrow = upgrades.hasThrow;
  pilot.hasPunch = upgrades.hasPunch;
  pilot.hasHeart = upgrades.hasHeart;
  pilot.hasRemote = upgrades.hasRemote;
  pilot.hasPierce = upgrades.hasPierce;
  pilot.hasRubber = upgrades.hasRubber;
  pilot.mount = upgrades.mount;
}
