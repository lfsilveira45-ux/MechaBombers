/**
 * MechaBombers - 3D Arena Background Scenery Router
 *
 * Delegates each arena theme to its dedicated module inside `./backgrounds/`.
 */

import * as THREE from 'three';
import type { ArenaTheme } from '../game/types';
import type { GameState } from '../game/logic';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './backgrounds/types';
import { setBackgroundTextureScope } from './backgrounds/backgroundTextureUtils';
import { createStylizedMaterial } from './stylizedLighting';

export type { ArenaBackgroundController, BackgroundBuildOptions } from './backgrounds/types';

export type ArenaBackgroundBuilder = (
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
) => ArenaBackgroundController;

const loadedBuilders = new Map<ArenaTheme, ArenaBackgroundBuilder>();
const pendingLoads = new Map<ArenaTheme, Promise<ArenaBackgroundBuilder | null>>();

function buildTestRoomController(
  group: THREE.Group,
  centerX: number,
  centerZ: number,
  shadowsEnabled: boolean
): ArenaBackgroundController {
  const studioFloorGeom = new THREE.PlaneGeometry(140, 140);
  const studioFloorMat = createStylizedMaterial('matte', {
    color: 0xf8fafc,
    roughness: 0.62,
    metalness: 0.02,
  });
  const studioFloor = new THREE.Mesh(studioFloorGeom, studioFloorMat);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.position.set(centerX, -0.025, centerZ);
  studioFloor.receiveShadow = shadowsEnabled;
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

/**
 * Dynamically imports ONLY the requested arena theme background module so all 10 heavy 3D worlds
 * stay split into lazy chunks instead of bloating the initial app bundle.
 */
export function loadArenaBackgroundModule(
  theme: ArenaTheme
): Promise<ArenaBackgroundBuilder | null> {
  if (theme === 'test_room') return Promise.resolve(null);
  const cached = loadedBuilders.get(theme);
  if (cached) return Promise.resolve(cached);

  const inFlight = pendingLoads.get(theme);
  if (inFlight) return inFlight;

  const loaderPromise: Promise<ArenaBackgroundBuilder | null> = (async () => {
    try {
      let builder: ArenaBackgroundBuilder;
      switch (theme) {
        case 'meadow': {
          const m = await import('./backgrounds/meadowBackground');
          builder = m.createMeadowBackground;
          break;
        }
        case 'lava': {
          const m = await import('./backgrounds/lavaBackground');
          builder = m.createLavaBackground;
          break;
        }
        case 'factory': {
          const m = await import('./backgrounds/factoryBackground');
          builder = m.createEnclosedFactoryBackground;
          break;
        }
        case 'desert': {
          const m = await import('./backgrounds/desertBackground');
          builder = m.createRuinsBackground;
          break;
        }
        case 'cyberpunk': {
          const m = await import('./backgrounds/cyberpunkBackground');
          builder = m.createNeoTokyoBackground;
          break;
        }
        case 'ice_castle': {
          const m = await import('./backgrounds/glacialBackground');
          builder = m.createGlacialBackground;
          break;
        }
        case 'space_station': {
          const m = await import('./backgrounds/spaceBackground');
          builder = m.createCosmosSpaceBackground;
          break;
        }
        case 'toxic_sewer': {
          const m = await import('./backgrounds/biotoxicBackground');
          builder = m.createBiotoxicBackground;
          break;
        }
        case 'candy_park': {
          const m = await import('./backgrounds/candyBackground');
          builder = m.createCandyBackground;
          break;
        }
        case 'haunted_graveyard': {
          const m = await import('./backgrounds/graveyardBackground');
          builder = m.createGraveyardBackground;
          break;
        }
        default: {
          const m = await import('./backgrounds/meadowBackground');
          builder = m.createMeadowBackground;
          break;
        }
      }
      loadedBuilders.set(theme, builder);
      return builder;
    } finally {
      pendingLoads.delete(theme);
    }
  })();

  pendingLoads.set(theme, loaderPromise);
  return loaderPromise;
}

export function isArenaBackgroundLoaded(theme: ArenaTheme): boolean {
  return theme === 'test_room' || loadedBuilders.has(theme);
}

/**
 * Asynchronous background scenery builder guaranteeing chunk availability before scene attach.
 */
export async function createArenaBackgroundAsync(
  theme: ArenaTheme,
  cols: number,
  rows: number,
  options?: BackgroundBuildOptions,
  shouldCancel?: () => boolean
): Promise<ArenaBackgroundController> {
  const group = new THREE.Group();
  group.name = `background_${theme}`;
  const centerX = (cols - 1) / 2;
  const centerZ = (rows - 1) / 2;
  const shadowsEnabled = options?.shadowsEnabled ?? true;

  if (theme === 'test_room') {
    return buildTestRoomController(group, centerX, centerZ, shadowsEnabled);
  }

  const builder = await loadArenaBackgroundModule(theme);
  if (shouldCancel?.()) {
    return {
      group,
      update: () => {},
      dispose: () => {},
    };
  }
  setBackgroundTextureScope(theme);
  if (builder) {
    return builder(group, cols, rows, centerX, centerZ, options);
  }
  return {
    group,
    update: () => {},
    dispose: () => {},
  };
}

/**
 * Synchronous background scenery controller builder.
 * Uses preloaded cached module immediately; if called before preloading completes,
 * returns a safe delegated controller that mounts seamlessly once its dynamic chunk resolves.
 */
export function createArenaBackground(
  theme: ArenaTheme,
  cols: number,
  rows: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  const group = new THREE.Group();
  group.name = `background_${theme}`;

  const centerX = (cols - 1) / 2;
  const centerZ = (rows - 1) / 2;
  const shadowsEnabled = options?.shadowsEnabled ?? true;

  if (theme === 'test_room') {
    return buildTestRoomController(group, centerX, centerZ, shadowsEnabled);
  }

  const cachedBuilder = loadedBuilders.get(theme);
  if (cachedBuilder) {
    setBackgroundTextureScope(theme);
    return cachedBuilder(group, cols, rows, centerX, centerZ, options);
  }

  // Fallback async hydration for synchronous callers that didn't await loadArenaBackgroundModule
  let resolvedCtrl: ArenaBackgroundController | null = null;
  let disposed = false;

  loadArenaBackgroundModule(theme)
    .then((builder) => {
      if (disposed || !builder) return;
      setBackgroundTextureScope(theme);
      resolvedCtrl = builder(group, cols, rows, centerX, centerZ, options);
    })
    .catch((err) => {
      console.warn(`Failed to lazy-load background module for ${theme}:`, err);
    });

  const controller: ArenaBackgroundController = {
    group,
    update: (dt: number, time: number, state?: GameState | null, camera?: THREE.Camera | null) => {
      if (resolvedCtrl) {
        if (!controller.blackHoleLensing && resolvedCtrl.blackHoleLensing) {
          controller.blackHoleLensing = resolvedCtrl.blackHoleLensing;
        }
        if (!controller.preRender && resolvedCtrl.preRender) {
          controller.preRender = resolvedCtrl.preRender;
        }
        resolvedCtrl.update(dt, time, state, camera);
      }
    },
    dispose: () => {
      disposed = true;
      resolvedCtrl?.dispose();
      resolvedCtrl = null;
    },
  };

  return controller;
}
