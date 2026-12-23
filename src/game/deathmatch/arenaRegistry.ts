import { ARENAS } from '../constants';
import { ArenaTheme } from '../types';
import { DeathmatchArenaId, DeathmatchSizePreset, TeamId } from './types';

export interface DeathmatchArenaBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface DeathmatchArenaDefinition {
  id: DeathmatchArenaId;
  theme: ArenaTheme;
  namePt: string;
  nameEn: string;
  subtitlePt: string;
  subtitleEn: string;
  supportedSizes: readonly DeathmatchSizePreset[];
  defaultSize: DeathmatchSizePreset;
  allowHardPillars: false;
  allowSoftBlocks: false;
  getBounds: (cols: number, rows: number) => DeathmatchArenaBounds;
  getTeamSpawnZone: (
    team: TeamId,
    cols: number,
    rows: number
  ) => { minX: number; maxX: number; minY: number; maxY: number };
}

export const DEATHMATCH_SIZE_PRESETS: readonly DeathmatchSizePreset[] = [15, 17, 19, 21];

export function getDeathmatchDimensions(sizePreset: DeathmatchSizePreset): {
  cols: number;
  rows: number;
} {
  return {
    cols: sizePreset * 2,
    rows: sizePreset,
  };
}

function createOpenDeathmatchBounds(cols: number, rows: number): DeathmatchArenaBounds {
  return {
    minX: -0.15,
    maxX: cols - 0.85,
    minY: -0.15,
    maxY: rows - 0.85,
  };
}

function createOpenDeathmatchSpawnZone(
  team: TeamId,
  cols: number,
  rows: number
): { minX: number; maxX: number; minY: number; maxY: number } {
  if (team === 'blue') {
    return {
      minX: 1.0,
      maxX: Math.max(3.5, cols * 0.28),
      minY: 1.0,
      maxY: Math.max(2.0, rows - 2.0),
    };
  }
  return {
    minX: Math.min(cols - 4.5, cols * 0.72),
    maxX: cols - 2.0,
    minY: 1.0,
    maxY: Math.max(2.0, rows - 2.0),
  };
}

function buildDeathmatchArenaDefinition(
  id: DeathmatchArenaId,
  subtitlePt: string,
  subtitleEn: string
): DeathmatchArenaDefinition {
  return {
    id,
    theme: id as ArenaTheme,
    namePt: ARENAS[id].namePt,
    nameEn: ARENAS[id].nameEn,
    subtitlePt,
    subtitleEn,
    supportedSizes: DEATHMATCH_SIZE_PRESETS,
    defaultSize: 15,
    allowHardPillars: false,
    allowSoftBlocks: false,
    getBounds: createOpenDeathmatchBounds,
    getTeamSpawnZone: createOpenDeathmatchSpawnZone,
  };
}

export const DEATHMATCH_ARENA_REGISTRY: Record<DeathmatchArenaId, DeathmatchArenaDefinition> = {
  meadow: buildDeathmatchArenaDefinition(
    'meadow',
    'Campo aberto pré-histórico sem pilares nem blocos — combate livre contínuo',
    'Open prehistoric meadow with zero pillars or blocks — free continuous combat'
  ),
  lava: buildDeathmatchArenaDefinition(
    'lava',
    'Planície infernal aberta sem pilares nem blocos — combate livre em terreno de magma',
    'Open infernal plain with zero pillars or blocks — free combat on magma stone'
  ),
  factory: buildDeathmatchArenaDefinition(
    'factory',
    'Fábrica mecanizada aberta sem pilares nem blocos — arena industrial livre',
    'Open mechanized factory with zero pillars or blocks — free industrial arena'
  ),
  desert: buildDeathmatchArenaDefinition(
    'desert',
    'Ruínas do deserto abertas sem pilares nem blocos — arena dourada livre',
    'Open desert ruins with zero pillars or blocks — free sandstone courtyard'
  ),
  cyberpunk: buildDeathmatchArenaDefinition(
    'cyberpunk',
    'Metrópole neon aberta sem pilares nem blocos — combate livre em Neo-Tokyo',
    'Open neon metropolis with zero pillars or blocks — free Neo-Tokyo combat'
  ),
  ice_castle: buildDeathmatchArenaDefinition(
    'ice_castle',
    'Cidadela glacial aberta sem pilares nem blocos — arena congelada livre',
    'Open glacial citadel with zero pillars or blocks — free frozen arena'
  ),
  space_station: buildDeathmatchArenaDefinition(
    'space_station',
    'Plataforma orbital aberta sem pilares nem blocos — combate livre no cosmos',
    'Open orbital deck with zero pillars or blocks — free deep-space combat'
  ),
  toxic_sewer: buildDeathmatchArenaDefinition(
    'toxic_sewer',
    'Setor biotóxico aberto sem pilares nem blocos — combate livre no laboratório',
    'Open biotoxic sector with zero pillars or blocks — free bio-lab combat'
  ),
  candy_park: buildDeathmatchArenaDefinition(
    'candy_park',
    'Reino doce aberto sem pilares nem blocos — arena açucarada livre',
    'Open candy kingdom with zero pillars or blocks — free sugar-glazed arena'
  ),
  haunted_graveyard: buildDeathmatchArenaDefinition(
    'haunted_graveyard',
    'Cemitério sombrio aberto sem pilares nem blocos — combate livre noturno',
    'Open haunted graveyard with zero pillars or blocks — free midnight combat'
  ),
};

export const DEATHMATCH_ARENA_IDS: readonly DeathmatchArenaId[] = [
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

export const AVAILABLE_DEATHMATCH_ARENAS: readonly DeathmatchArenaDefinition[] =
  DEATHMATCH_ARENA_IDS.map((id) => DEATHMATCH_ARENA_REGISTRY[id]);

export function getDeathmatchArenaDefinition(
  id: DeathmatchArenaId
): DeathmatchArenaDefinition {
  return DEATHMATCH_ARENA_REGISTRY[id] || DEATHMATCH_ARENA_REGISTRY.meadow;
}
