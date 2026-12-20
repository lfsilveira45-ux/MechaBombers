/**
 * MechaBombers - Procedural 3D Entity Models Facade
 * Re-exports decoupled character, mount, bomb, hazard, flame, power-up,
 * block, and outline model builders while preserving the unified public API.
 */

export { getOutlineMaterial, attachInvertedHullOutline } from './outlineUtils';
export { createBombermanMesh, setRobotVisorExpression, updateFuseLightningArcs } from './characterRobotModels';
export {
  animateCharacterWalk,
  animateCharacterIdleQuirks,
  resetCharacterWalkPosture,
  extractCharacterAnimParts,
  type CharacterAnimParts,
  type CharacterWalkOptions,
  type CharacterWalkMotionResult,
} from './characters/characterWalkAnimator';
export {
  createMountMesh,
  animateMountMesh,
  getMountSeatConfig,
  type MountSeatConfig,
  type MountAnimateOptions,
  type MountWalkMotion,
} from './mountModels';

export {
  createBombMesh,
  createVolcanoBombMesh,
  createSproutMineMesh,
  createShockBombMesh,
  createRubberBombMesh,
  createNovaMissileBombMesh,
} from './models/bombModels';

export {
  createLavaHazardMesh,
  getSharedLavaStepMaterials,
  createShockHazardMesh,
  createLaserHazardMesh,
  createConnectedLaserTrailMesh,
  getSharedLaserBeamMaterial,
  createMeteorMesh,
  getSharedMeteorOuterReticleMats,
  createVolcanoLavaShotMesh,
} from './models/hazardModels';

export {
  createPakupakuMissileMesh,
  createSolleonRoarMesh,
  createBorealisFrostMesh,
  createBazookaBeamMesh,
  createUmbraBlackHoleMesh,
  createIceEncaseMesh,
  createAegisBurstMesh,
} from './models/mountVfxModels';

export { type FlameState, createFlameMesh, getSharedFlameFadeMaterial } from './models/flameModels';

export { createPowerUpMesh } from './models/powerUpModels';

export {
  getSharedPillarMaterials,
  getSharedSoftBlockMaterial,
  getHighDefPillarGeometry,
  getHighDefSoftBlockGeometry,
  getHighDefPillarOutlineGeometry,
  getHighDefSoftBlockOutlineGeometry,
  createHardPillarMesh,
  createSoftBlockMesh,
} from './models/blockModels';

export {
  createDefenseTowerMesh,
  updateDefenseTowerVisuals,
} from './models/defenseTowerModel';

