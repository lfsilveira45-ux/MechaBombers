import * as THREE from 'three';
import { MountType } from '../game/types';
import { attachInvertedHullOutline } from './outlineUtils';
import { buildAobaMount } from './mounts/aobaMount';
import { buildPakupakuMount } from './mounts/pakupakuMount';
import { buildMogumoguMount } from './mounts/mogumoguMount';
import { buildBazookaMount } from './mounts/bazookaMount';
import { buildSolleonMount } from './mounts/solleonMount';
import { buildBorealisMount } from './mounts/borealisMount';
import { buildUmbraMount } from './mounts/umbraMount';

export { getMountSeatConfig, type MountSeatConfig } from './mounts/mountSeatConfig';
export { animateMountMesh, type MountAnimateOptions } from './mounts/mountAnimator';

export function createMountMesh(mountType: MountType): THREE.Group {
  let root: THREE.Group;

  switch (mountType) {
    case 'blue_raptor':
      root = buildAobaMount();
      break;
    case 'green_turtle':
      root = buildPakupakuMount();
      break;
    case 'pink_digger':
      root = buildMogumoguMount();
      break;
    case 'red_flyer':
      root = buildBazookaMount();
      break;
    case 'golden_lion':
      root = buildSolleonMount();
      break;
    case 'frost_dragon':
      root = buildBorealisMount();
      break;
    case 'shadow_panther':
      root = buildUmbraMount();
      break;
    default:
      root = buildAobaMount();
      break;
  }

  root.rotation.y = Math.PI;
  root.scale.setScalar(1.98);

  const container = new THREE.Group();
  container.name = `mount_container_${mountType}`;
  container.add(root);

  attachInvertedHullOutline(root, 1.030, 0x05050b);
  container.scale.setScalar(1.06);

  const dynamicMountParts = new Set([
    'leftLeg', 'rightLeg', 'frontLeftLeg', 'frontRightLeg', 'backLeftLeg', 'backRightLeg',
    'leftArm', 'rightArm', 'leftWing', 'rightWing', 'tail', 'head', 'jaw',
    'internalCannon', 'drill', 'mane', 'cannon', 'cannonBarrel', 'leftTread', 'rightTread',
  ]);
  container.updateMatrixWorld(true);
  root.matrixAutoUpdate = false;
  root.updateMatrix();
  root.traverse((obj) => {
    if (obj !== root && !dynamicMountParts.has(obj.name) && !obj.name.startsWith('roadWheel_')) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return container;
}
