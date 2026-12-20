import * as THREE from 'three';
import type { GameState } from '../../game/logic';
import type { GraphicsQualityPreset } from '../../game/types';
import type { OccluderBox } from '../occlusionCuller';
import type { BlackHoleLensingSource } from '../blackHoleLensingPass';

export interface BackgroundBuildOptions {
  graphicsPreset?: GraphicsQualityPreset;
  shadowsEnabled?: boolean;
  isMobile?: boolean;
  isDeathmatch?: boolean;
  isStoryOpenWorld?: boolean;
  isStoryInterior?: boolean;
}

export interface ArenaBackgroundController {
  group: THREE.Group;
  occluders?: OccluderBox[];
  blackHoleLensing?: BlackHoleLensingSource;
  update: (
    deltaTime: number,
    time: number,
    state?: GameState | null,
    camera?: THREE.Camera | null
  ) => void;
  preRender?: (
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    state?: GameState | null,
    time?: number
  ) => void;
  dispose: () => void;
}
