import * as THREE from 'three';
import { MountType } from '../game/types';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from './outlineUtils';
import {
  bakeFakeLightsIntoGroup,
  cleanupMergedVertexClones,
  consolidateSolidMaterialsForBatching,
  type FakeColoredLight,
} from './stylizedLighting';
import { buildAobaMount } from './mounts/aobaMount';
import { buildPakupakuMount } from './mounts/pakupakuMount';
import { buildMogumoguMount } from './mounts/mogumoguMount';
import { buildBazookaMount } from './mounts/bazookaMount';
import { buildSolleonMount } from './mounts/solleonMount';
import { buildBorealisMount } from './mounts/borealisMount';
import { buildUmbraMount } from './mounts/umbraMount';

export { getMountSeatConfig, type MountSeatConfig } from './mounts/mountSeatConfig';
export { animateMountMesh, type MountAnimateOptions, type MountWalkMotion } from './mounts/mountAnimator';

const DYNAMIC_MOUNT_PART_NAMES = new Set([
  'torso', 'neck', 'neckSeg1', 'neckSeg2', 'shell', 'chassis',
  'leftLeg', 'rightLeg', 'frontLeftLeg', 'frontRightLeg', 'backLeftLeg', 'backRightLeg',
  'frontLeftLower', 'frontRightLower', 'backLeftLower', 'backRightLower',
  'frontLeftPaw', 'frontRightPaw', 'backLeftPaw', 'backRightPaw',
  'frontLeftFoot', 'frontRightFoot', 'backLeftFoot', 'backRightFoot',
  'leftArm', 'rightArm', 'leftWing', 'rightWing', 'leftWingOuter', 'rightWingOuter',
  'tail', 'tailSeg1', 'tailSeg2', 'tailSeg3', 'head', 'jaw', 'snout', 'whiskerLeft', 'whiskerRight',
  'eyeLeft', 'eyeRight', 'earLeft', 'earRight', 'internalCannon', 'bazookaCannonEnergy',
  'drill', 'drillEnergy', 'mane', 'chestCore', 'solleonSolarEnergy', 'borealisEnergy', 'umbraEnergy',
  'cannon', 'cannonBarrel', 'leftTread', 'rightTread',
]);

const MID_LEVEL_DYNAMIC_NAMES = new Set([
  'torso', 'neck', 'neckSeg1', 'neckSeg2', 'shell', 'chassis', 'head', 'snout', 'internalCannon',
  'leftWing', 'rightWing',
  'frontLeftLeg', 'frontRightLeg', 'backLeftLeg', 'backRightLeg',
  'frontLeftLower', 'frontRightLower', 'backLeftLower', 'backRightLower',
  'tail', 'tailSeg1', 'tailSeg2', 'leftTread', 'rightTread', 'cannon', 'drill',
]);

// Colored LED light bounce positions defined in mount builder local space (+Z = forward, +Y = up)
const MOUNT_LED_LIGHTS: Partial<Record<MountType, FakeColoredLight[]>> = {
  blue_raptor: [
    { x: 0, y: 0.30, z: 0.24, color: 0x00d9ff, radius: 0.34, intensity: 0.14 },
    { x: 0, y: 0.44, z: 0.34, color: 0x00d9ff, radius: 0.28, intensity: 0.12 },
    { x: -0.17, y: 0.22, z: -0.02, color: 0x00d9ff, radius: 0.24, intensity: 0.11 },
    { x: 0.17, y: 0.22, z: -0.02, color: 0x00d9ff, radius: 0.24, intensity: 0.11 },
  ],
  green_turtle: [
    { x: 0, y: 0.40, z: 0.16, color: 0x76ff03, radius: 0.34, intensity: 0.13 },
    { x: 0, y: 0.28, z: 0.0, color: 0x64dd17, radius: 0.42, intensity: 0.10 },
    { x: -0.22, y: 0.18, z: 0.16, color: 0x76ff03, radius: 0.22, intensity: 0.10 },
    { x: 0.22, y: 0.18, z: 0.16, color: 0x76ff03, radius: 0.22, intensity: 0.10 },
  ],
  pink_digger: [
    { x: 0, y: 0.28, z: 0.38, color: 0xff8c00, radius: 0.36, intensity: 0.16 },
    { x: 0, y: 0.20, z: 0.22, color: 0xff9800, radius: 0.28, intensity: 0.13 },
    { x: -0.22, y: 0.22, z: 0.10, color: 0xff8c00, radius: 0.24, intensity: 0.11 },
    { x: 0.22, y: 0.22, z: 0.10, color: 0xff8c00, radius: 0.24, intensity: 0.11 },
  ],
  red_flyer: [
    { x: 0, y: 0.24, z: 0.34, color: 0xc026d3, radius: 0.30, intensity: 0.14 },
    { x: -0.22, y: 0.18, z: 0.16, color: 0xc026d3, radius: 0.25, intensity: 0.12 },
    { x: 0.22, y: 0.18, z: 0.16, color: 0xc026d3, radius: 0.25, intensity: 0.12 },
    { x: -0.22, y: 0.18, z: -0.14, color: 0xc026d3, radius: 0.25, intensity: 0.12 },
    { x: 0.22, y: 0.18, z: -0.14, color: 0xc026d3, radius: 0.25, intensity: 0.12 },
  ],
  golden_lion: [
    { x: 0, y: 0.32, z: 0.28, color: 0xffa000, radius: 0.38, intensity: 0.15 },
    { x: 0, y: 0.48, z: 0.22, color: 0xffc400, radius: 0.36, intensity: 0.12 },
    { x: -0.20, y: 0.24, z: 0.12, color: 0xffab00, radius: 0.25, intensity: 0.10 },
    { x: 0.20, y: 0.24, z: 0.12, color: 0xffab00, radius: 0.25, intensity: 0.10 },
  ],
  frost_dragon: [
    { x: 0, y: 0.34, z: 0.28, color: 0x00d9ff, radius: 0.42, intensity: 0.14 },
    { x: -0.20, y: 0.30, z: 0.04, color: 0x00c8ff, radius: 0.32, intensity: 0.11 },
    { x: 0.20, y: 0.30, z: 0.04, color: 0x00c8ff, radius: 0.32, intensity: 0.11 },
    { x: 0, y: 0.44, z: -0.06, color: 0x00d9ff, radius: 0.36, intensity: 0.10 },
  ],
  shadow_panther: [
    { x: 0, y: 0.28, z: 0.22, color: 0xe329ff, radius: 0.34, intensity: 0.16 },
    { x: -0.18, y: 0.22, z: 0.14, color: 0xd946ef, radius: 0.26, intensity: 0.13 },
    { x: 0.18, y: 0.22, z: 0.14, color: 0xd946ef, radius: 0.26, intensity: 0.13 },
    { x: -0.18, y: 0.22, z: -0.14, color: 0xd946ef, radius: 0.26, intensity: 0.13 },
    { x: 0.18, y: 0.22, z: -0.14, color: 0xd946ef, radius: 0.26, intensity: 0.13 },
  ],
};

const _ledWorldVec = new THREE.Vector3();

const mountTemplateCache = new Map<MountType, THREE.Group>();

function buildMergedMountTemplate(mountType: MountType): THREE.Group {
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
  root.scale.setScalar(mountType === 'frost_dragon' ? 1.98 * 1.12 : 1.98);

  const container = new THREE.Group();
  container.name = `mount_container_${mountType}`;
  container.add(root);

  attachInvertedHullOutline(root, 1.030, 0x05050b);
  container.scale.setScalar(1.06);
  container.updateMatrixWorld(true);

  const localLedDefs = MOUNT_LED_LIGHTS[mountType];
  let worldLedLights: FakeColoredLight[] | undefined;
  if (localLedDefs && localLedDefs.length > 0) {
    const scaleFactor = container.scale.x * root.scale.x;
    worldLedLights = localLedDefs.map((l) => {
      _ledWorldVec.set(l.x, l.y, l.z).applyMatrix4(root.matrixWorld);
      return {
        x: _ledWorldVec.x,
        y: _ledWorldVec.y,
        z: _ledWorldVec.z,
        color: l.color,
        radius: l.radius * scaleFactor,
        intensity: l.intensity,
      };
    });
  }

  const dynamicObjs = new Set<THREE.Object3D>();
  const leafGroups: THREE.Group[] = [];
  const midGroups: THREE.Group[] = [];

  root.traverse((obj) => {
    if (obj === root) return;
    if (DYNAMIC_MOUNT_PART_NAMES.has(obj.name) || obj.name.startsWith('roadWheel_')) {
      dynamicObjs.add(obj);
      if (obj instanceof THREE.Group) {
        if (MID_LEVEL_DYNAMIC_NAMES.has(obj.name)) {
          midGroups.push(obj);
        } else {
          leafGroups.push(obj);
        }
      }
    }
  });

  const createdGeoms: THREE.BufferGeometry[] = [];
  const allClones: Array<{ mesh: THREE.Mesh; geom: THREE.BufferGeometry }> = [];

  // 1. Merge static sub-meshes inside leaf dynamic groups (e.g. legs, arms, wings, tail, roadWheel_*, jaw, etc.)
  for (let i = 0; i < leafGroups.length; i++) {
    const g = leafGroups[i];
    const subExclude = new Set<THREE.Object3D>();
    for (const d of dynamicObjs) {
      if (d !== g) subExclude.add(d);
    }
    allClones.push(...consolidateSolidMaterialsForBatching(g, subExclude));
    if (worldLedLights) bakeFakeLightsIntoGroup(g, worldLedLights, subExclude);
    mergeStaticGroupMeshes(g, subExclude, createdGeoms);
  }

  // 2. Merge static sub-meshes inside mid-level dynamic containers (head, treads, cannon) excluding nested pivots
  for (let i = 0; i < midGroups.length; i++) {
    const g = midGroups[i];
    const subExclude = new Set<THREE.Object3D>();
    for (const d of dynamicObjs) {
      if (d !== g) subExclude.add(d);
    }
    allClones.push(...consolidateSolidMaterialsForBatching(g, subExclude));
    if (worldLedLights) bakeFakeLightsIntoGroup(g, worldLedLights, subExclude);
    mergeStaticGroupMeshes(g, subExclude, createdGeoms);
  }

  // 3. Merge remaining static sub-meshes under mount root (torso, chassis, shell, neck, saddle, etc.)
  allClones.push(...consolidateSolidMaterialsForBatching(root, dynamicObjs));
  if (worldLedLights) bakeFakeLightsIntoGroup(root, worldLedLights, dynamicObjs);
  mergeStaticGroupMeshes(root, dynamicObjs, createdGeoms);
  cleanupMergedVertexClones(allClones);

  // Mark all template geometries & materials as shared so clones never get prematurely disposed
  for (let i = 0; i < createdGeoms.length; i++) {
    createdGeoms[i].userData.isSharedCache = true;
  }
  container.updateMatrixWorld(true);
  root.matrixAutoUpdate = false;
  root.updateMatrix();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.geometry) {
        mesh.geometry.userData.isSharedCache = true;
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        for (let mi = 0; mi < mat.length; mi++) {
          if (mat[mi]) mat[mi].userData.isSharedCache = true;
        }
      } else if (mat) {
        mat.userData.isSharedCache = true;
      }
    }
    if (obj !== root && !dynamicObjs.has(obj)) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return container;
}

const ALL_MOUNT_TYPES: MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

export function createMountMesh(mountType: MountType): THREE.Group {
  let template = mountTemplateCache.get(mountType);
  if (!template) {
    template = buildMergedMountTemplate(mountType);
    mountTemplateCache.set(mountType, template);
  }
  return template.clone();
}

export function preWarmAllMountTemplates(): THREE.Group[] {
  const warmed: THREE.Group[] = [];
  for (let i = 0; i < ALL_MOUNT_TYPES.length; i++) {
    const mt = ALL_MOUNT_TYPES[i];
    let template = mountTemplateCache.get(mt);
    if (!template) {
      template = buildMergedMountTemplate(mt);
      mountTemplateCache.set(mt, template);
    }
    warmed.push(template);
  }
  return warmed;
}
