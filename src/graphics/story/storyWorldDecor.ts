/**
 * MechaBombers - Story Mode Open-World Interior Scenery Entry Point
 *
 * Uses the exact deterministic `computeStoryDecorPlan` placements so every
 * solid 3D tree, rock, column, monument, boiler, and pylon aligns 1:1 with its
 * gameplay collision tile footprint.
 */

import * as THREE from 'three';
import type { ArenaTheme } from '../../game/types';
import type { GameState } from '../../game/engine/types';
import { computeStoryDecorPlan } from '../../game/story/storyDecorLayout';
import {
  buildMeadowDecor,
  buildLavaDecor,
  buildDesertDecor,
  buildIceDecor,
  buildGraveyardDecor,
} from './storyWorldDecorNature';
import {
  buildCandyDecor,
  buildFactoryDecor,
  buildToxicDecor,
  buildCyberDecor,
  buildSpaceDecor,
} from './storyWorldDecorUrban';
import { buildStoryWorldInfrastructure } from './storyWorldInfrastructure3D';

export interface StoryWorldDecorResult {
  group: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}

export function buildStoryWorldDecor(params: {
  theme: ArenaTheme;
  state: GameState;
  cols: number;
  rows: number;
  shadowsEnabled: boolean;
}): StoryWorldDecorResult {
  const { theme, state, cols, rows, shadowsEnabled } = params;
  const group = new THREE.Group();
  group.name = `story_world_decor_${theme}`;
  const disposables: Array<{ dispose: () => void }> = [];

  const plan = computeStoryDecorPlan(theme, state, cols, rows);
  buildStoryWorldInfrastructure(plan.layout, group, disposables, shadowsEnabled);
  const slots = plan.slots;

  switch (theme) {
    case 'meadow':
      buildMeadowDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'lava':
      buildLavaDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'desert':
      buildDesertDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'ice_castle':
      buildIceDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'haunted_graveyard':
      buildGraveyardDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'candy_park':
      buildCandyDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'factory':
      buildFactoryDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'toxic_sewer':
      buildToxicDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'cyberpunk':
      buildCyberDecor(slots, group, disposables, shadowsEnabled);
      break;
    case 'space_station':
      buildSpaceDecor(slots, group, disposables, shadowsEnabled);
      break;
    default:
      break;
  }

  group.matrixAutoUpdate = false;
  group.updateMatrix();
  return { group, disposables };
}
