/**
 * MechaBombers - Procedural 3D Entity Models Facade
 * Re-exports decoupled character, mount, bomb, hazard, flame, power-up,
 * block, and outline model builders while preserving the unified public API.
 */

export { getOutlineMaterial, attachInvertedHullOutline } from './outlineUtils';
export { createBombermanMesh, setRobotVisorExpression } from './characterRobotModels';
export {
  createMountMesh,
  animateMountMesh,
  getMountSeatConfig,
  type MountSeatConfig,
} from './mountModels';

export {
  createBombMesh,
  createVolcanoBombMesh,
  createSproutMineMesh,
  createShockBombMesh,
  createRubberBombMesh,
} from './models/bombModels';

export {
  createLavaHazardMesh,
  createShockHazardMesh,
  createLaserHazardMesh,
  createMeteorMesh,
  createVolcanoLavaShotMesh,
} from './models/hazardModels';

export {
  createPakupakuMissileMesh,
  createSolleonRoarMesh,
  createBorealisFrostMesh,
  createBazookaBeamMesh,
  createUmbraBlackHoleMesh,
  createIceEncaseMesh,
} from './models/mountVfxModels';

export { type FlameState, createFlameMesh } from './models/flameModels';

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
