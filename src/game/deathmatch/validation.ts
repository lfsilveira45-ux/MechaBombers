import { MountType } from '../types';
import {
  DEATHMATCH_ALL_MOUNTS,
  DEATHMATCH_AUTO_RAIN_FACTOR,
  DEATHMATCH_ELIGIBLE_ITEMS,
  DEATHMATCH_MAX_DURATION_SEC,
  DEATHMATCH_MIN_DURATION_SEC,
  DeathmatchArenaId,
  DeathmatchConnectivity,
  DeathmatchEligibleItem,
  DeathmatchParticipantConfig,
  DeathmatchSettings,
  ItemRainConfig,
  MountEggConfig,
  OFFLINE_MAX_TEAM,
  OFFLINE_MAX_TOTAL,
  ONLINE_MAX_TEAM,
  ONLINE_MAX_TOTAL,
  TeamId,
} from './types';

export const DEATHMATCH_VALID_ARENA_IDS: readonly DeathmatchArenaId[] = [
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
];

export function isValidDeathmatchArenaId(value: unknown): value is DeathmatchArenaId {
  return typeof value === 'string' && (DEATHMATCH_VALID_ARENA_IDS as readonly string[]).includes(value);
}

export function sanitizeDeathmatchArenaId(value: unknown): DeathmatchArenaId {
  return isValidDeathmatchArenaId(value) ? value : 'meadow';
}

export function getConnectivityLimits(connectivity: DeathmatchConnectivity): {
  maxPerTeam: number;
  maxTotal: number;
} {
  if (connectivity === 'online') {
    return { maxPerTeam: ONLINE_MAX_TEAM, maxTotal: ONLINE_MAX_TOTAL };
  }
  return { maxPerTeam: OFFLINE_MAX_TEAM, maxTotal: OFFLINE_MAX_TOTAL };
}

export interface RosterValidationResult {
  valid: boolean;
  blueCount: number;
  redCount: number;
  totalCount: number;
  maxPerTeam: number;
  maxTotal: number;
  errorCode:
    | null
    | 'need_both_teams'
    | 'team_blue_overflow'
    | 'team_red_overflow'
    | 'total_overflow';
  messagePt: string | null;
  messageEn: string | null;
}

export function validateDeathmatchRoster(
  participants: readonly DeathmatchParticipantConfig[],
  connectivity: DeathmatchConnectivity
): RosterValidationResult {
  const { maxPerTeam, maxTotal } = getConnectivityLimits(connectivity);
  let blueCount = 0;
  let redCount = 0;
  for (let i = 0; i < participants.length; i++) {
    if (participants[i].team === 'blue') blueCount++;
    else redCount++;
  }
  const totalCount = blueCount + redCount;

  if (blueCount < 1 || redCount < 1) {
    return {
      valid: false,
      blueCount,
      redCount,
      totalCount,
      maxPerTeam,
      maxTotal,
      errorCode: 'need_both_teams',
      messagePt: 'Selecione ao menos 1 participante na Equipe Azul e 1 na Equipe Vermelha.',
      messageEn: 'Select at least 1 participant in Team Blue and 1 in Team Red.',
    };
  }
  if (blueCount > maxPerTeam) {
    return {
      valid: false,
      blueCount,
      redCount,
      totalCount,
      maxPerTeam,
      maxTotal,
      errorCode: 'team_blue_overflow',
      messagePt: `Equipe Azul excede o limite de ${maxPerTeam} jogadores no modo ${connectivity}.`,
      messageEn: `Team Blue exceeds ${maxPerTeam}-player cap in ${connectivity} mode.`,
    };
  }
  if (redCount > maxPerTeam) {
    return {
      valid: false,
      blueCount,
      redCount,
      totalCount,
      maxPerTeam,
      maxTotal,
      errorCode: 'team_red_overflow',
      messagePt: `Equipe Vermelha excede o limite de ${maxPerTeam} jogadores no modo ${connectivity}.`,
      messageEn: `Team Red exceeds ${maxPerTeam}-player cap in ${connectivity} mode.`,
    };
  }
  if (totalCount > maxTotal) {
    return {
      valid: false,
      blueCount,
      redCount,
      totalCount,
      maxPerTeam,
      maxTotal,
      errorCode: 'total_overflow',
      messagePt: `Total de participantes (${totalCount}) excede o limite máximo de ${maxTotal}.`,
      messageEn: `Total participants (${totalCount}) exceed max cap of ${maxTotal}.`,
    };
  }

  return {
    valid: true,
    blueCount,
    redCount,
    totalCount,
    maxPerTeam,
    maxTotal,
    errorCode: null,
    messagePt: null,
    messageEn: null,
  };
}

export function canAddParticipantToTeam(
  participants: readonly DeathmatchParticipantConfig[],
  team: TeamId,
  connectivity: DeathmatchConnectivity
): boolean {
  const { maxPerTeam, maxTotal } = getConnectivityLimits(connectivity);
  if (participants.length >= maxTotal) return false;
  let teamCount = 0;
  for (let i = 0; i < participants.length; i++) {
    if (participants[i].team === team) teamCount++;
  }
  return teamCount < maxPerTeam;
}

export function canMoveParticipantToTeam(
  participants: readonly DeathmatchParticipantConfig[],
  participantId: number,
  targetTeam: TeamId,
  connectivity: DeathmatchConnectivity
): boolean {
  const { maxPerTeam } = getConnectivityLimits(connectivity);
  const current = participants.find((p) => p.id === participantId);
  if (!current || current.team === targetTeam) return false;
  let targetCount = 0;
  for (let i = 0; i < participants.length; i++) {
    if (participants[i].team === targetTeam) targetCount++;
  }
  return targetCount < maxPerTeam;
}

export function clampDeathmatchDuration(durationSec: number): number {
  const rounded = Math.round(Number.isFinite(durationSec) ? durationSec : 300);
  return Math.max(DEATHMATCH_MIN_DURATION_SEC, Math.min(DEATHMATCH_MAX_DURATION_SEC, rounded));
}

export function clampDropsPerRain(drops: number): number {
  const rounded = Math.round(Number.isFinite(drops) ? drops : 6);
  return Math.max(1, Math.min(6, rounded));
}

export function computeItemRainInterval(
  durationSec: number,
  config: ItemRainConfig
): number {
  const safeDuration = clampDeathmatchDuration(durationSec);
  if (config.mode === 'auto') {
    return Math.max(8, Math.round(safeDuration * DEATHMATCH_AUTO_RAIN_FACTOR * 10) / 10);
  }
  return Math.max(5, Math.min(300, Math.round((config.customIntervalSec || 30) * 10) / 10));
}

export function getEnabledDeathmatchItems(config: ItemRainConfig): DeathmatchEligibleItem[] {
  return DEATHMATCH_ELIGIBLE_ITEMS.filter((item) => Boolean(config.enabledItems[item]));
}

export function getEnabledDeathmatchMounts(config: MountEggConfig): MountType[] {
  return DEATHMATCH_ALL_MOUNTS.filter((mount) => Boolean(config.enabledMounts[mount]));
}

export function createDefaultItemRainConfig(): ItemRainConfig {
  return {
    mode: 'auto',
    customIntervalSec: 45,
    dropsPerRain: 6,
    enabledItems: {
      bomb_up: true,
      fire_up: true,
      speed_up: true,
      full_fire: true,
      bomb_kick: true,
      bomb_throw: true,
      punch: true,
      heart: true,
      pierce_bomb: true,
      rubber_bomb: true,
      vest: true,
      skull: true,
    },
  };
}

export function createDefaultMountEggConfig(): MountEggConfig {
  return {
    enabled: true,
    intervalSec: 40,
    maxActiveEggs: 2,
    enabledMounts: {
      blue_raptor: true,
      green_turtle: true,
      pink_digger: true,
      red_flyer: true,
      golden_lion: true,
      frost_dragon: true,
      shadow_panther: true,
    },
  };
}

export function createDefaultDeathmatchSettings(): DeathmatchSettings {
  return {
    modeVariant: 'deathmatch',
    connectivity: 'offline',
    arenaId: 'meadow',
    sizePreset: 15,
    durationSec: 300,
    loseItemsOnDeath: true,
    bombsDestroyItems: true,
    itemRain: createDefaultItemRainConfig(),
    mountEggs: createDefaultMountEggConfig(),
    participants: [
      {
        id: 1,
        team: 'blue',
        character: 'vektor',
        isRandom: false,
        isAi: false,
        aiDifficulty: 'medium',
        inputDevice: 'keyboard_1',
      },
      {
        id: 2,
        team: 'blue',
        character: 'aegis',
        isRandom: false,
        isAi: true,
        aiDifficulty: 'medium',
        inputDevice: 'cpu',
      },
      {
        id: 3,
        team: 'red',
        character: 'bastion',
        isRandom: false,
        isAi: true,
        aiDifficulty: 'medium',
        inputDevice: 'cpu',
      },
      {
        id: 4,
        team: 'red',
        character: 'nova',
        isRandom: false,
        isAi: true,
        aiDifficulty: 'medium',
        inputDevice: 'cpu',
      },
    ],
  };
}

export function createDefaultDefenseSettings(): DeathmatchSettings {
  return {
    ...createDefaultDeathmatchSettings(),
    modeVariant: 'defense',
  };
}
