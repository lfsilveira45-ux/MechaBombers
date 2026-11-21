/**
 * MechaBombers - 3D Arena Background Scenery Router
 *
 * Delegates each arena theme to its dedicated module inside `./backgrounds/`.
 */

import * as THREE from 'three';
import type { ArenaTheme } from '../game/types';
import type { ArenaBackgroundController } from './backgrounds/types';
import { createMeadowBackground } from './backgrounds/meadowBackground';
import { createLavaBackground } from './backgrounds/lavaBackground';
import { createEnclosedFactoryBackground } from './backgrounds/factoryBackground';
import { createRuinsBackground } from './backgrounds/desertBackground';
import { createNeoTokyoBackground } from './backgrounds/cyberpunkBackground';
import { createGlacialBackground } from './backgrounds/glacialBackground';
import { createCosmosSpaceBackground } from './backgrounds/spaceBackground';
import { createBiotoxicBackground } from './backgrounds/biotoxicBackground';
import { createCandyBackground } from './backgrounds/candyBackground';
import { createGraveyardBackground } from './backgrounds/graveyardBackground';

export type { ArenaBackgroundController } from './backgrounds/types';

/**
 * Creates and returns the background scenery controller for any arena theme
 */
export function createArenaBackground(
  theme: ArenaTheme,
  cols: number,
  rows: number
): ArenaBackgroundController {
  const group = new THREE.Group();
  group.name = `background_${theme}`;

  const centerX = (cols - 1) / 2;
  const centerZ = (rows - 1) / 2;

  switch (theme) {
    case 'meadow':
      return createMeadowBackground(group, cols, rows, centerX, centerZ);
    case 'lava':
      return createLavaBackground(group, cols, rows, centerX, centerZ);
    case 'factory':
      return createEnclosedFactoryBackground(group, cols, rows, centerX, centerZ);
    case 'desert':
      return createRuinsBackground(group, cols, rows, centerX, centerZ);
    case 'cyberpunk':
      return createNeoTokyoBackground(group, cols, rows, centerX, centerZ);
    case 'ice_castle':
      return createGlacialBackground(group, cols, rows, centerX, centerZ);
    case 'space_station':
      return createCosmosSpaceBackground(group, cols, rows, centerX, centerZ);
    case 'toxic_sewer':
      return createBiotoxicBackground(group, cols, rows, centerX, centerZ);
    case 'candy_park':
      return createCandyBackground(group, cols, rows, centerX, centerZ);
    case 'haunted_graveyard':
      return createGraveyardBackground(group, cols, rows, centerX, centerZ);
    case 'test_room': {
      const studioFloorGeom = new THREE.PlaneGeometry(140, 140);
      const studioFloorMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.62,
        metalness: 0.02,
      });
      const studioFloor = new THREE.Mesh(studioFloorGeom, studioFloorMat);
      studioFloor.rotation.x = -Math.PI / 2;
      studioFloor.position.set(centerX, -0.025, centerZ);
      studioFloor.receiveShadow = true;
      group.add(studioFloor);

      return {
        group,
        update: () => {},
        dispose: () => {
          studioFloorGeom.dispose();
          studioFloorMat.dispose();
        },
      };
    }
    default:
      return createMeadowBackground(group, cols, rows, centerX, centerZ);
  }
}
