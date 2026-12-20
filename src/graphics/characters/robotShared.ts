import * as THREE from 'three';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import {
  createStylizedMaterial,
  stampMeshSolidVertexColor,
  cleanupMergedVertexClones,
  type MaterialTypology,
} from '../stylizedLighting';
import {
  getRobotVisorTexture,
  getRobotArmorNormalTexture,
  getMemberArmorTexture,
  getBastionLavaEmissiveTexture,
  getBastionArmorNormalTexture,
  VisorExpression,
  getCharacterVisorEyeColor,
  getBootTreadSoleTexture,
  getHydraulicPistonTexture,
} from '../textureGenerator';

export const BASE_HEAD_Y = 0.84;
export const BASE_TORSO_Y = 0.50;
export const BASE_ARM_X = 0.32;
export const BASE_ARM_Y = 0.56;
export const BASE_LEG_X = 0.16;
export const BASE_LEG_Y = 0.34;
export const HOPPER_SPRING_HEIGHT = 0.112;
export const HOPPER_SPRING_TOP_Y = -0.144;

/**
 * Compresses or extends Hopper's exposed 3D helical coil spring cleanly
 * without distorting the boot or thigh geometry.
 * - s < 1 compresses the spring & lifts the lower leg/boot relative to hip
 *   (so dropping the pelvis by (1 - s) * HOPPER_SPRING_HEIGHT keeps soles planted at y = 0).
 * - s > 1 stretches the helical coil downward during flight.
 */
interface HopperLegRigCache {
  spring: THREE.Object3D | null;
  lowerLeg: THREE.Object3D | null;
  hasSpringRig: boolean;
  lastScale: number;
}

export function applyHopperSpringLeg(
  leg: THREE.Object3D | null | undefined,
  springScaleY: number
): void {
  if (!leg) return;
  const s = THREE.MathUtils.clamp(springScaleY, 0.42, 1.55);

  let cache = leg.userData._hopperRigCache as HopperLegRigCache | undefined;
  if (!cache) {
    const isLeft = leg.name === 'leftLeg';
    const spring = leg.getObjectByName(isLeft ? 'leftSpring' : 'rightSpring') ?? null;
    const lowerLeg = leg.getObjectByName(isLeft ? 'leftLowerLeg' : 'rightLowerLeg') ?? null;
    cache = {
      spring,
      lowerLeg,
      hasSpringRig: Boolean(spring && lowerLeg),
      lastScale: NaN,
    };
    leg.userData._hopperRigCache = cache;
  }

  if (cache.hasSpringRig) {
    if (leg.scale.x !== 1 || leg.scale.y !== 1 || leg.scale.z !== 1) {
      leg.scale.set(1, 1, 1);
    }
    if (cache.lastScale === s) return;
    cache.lastScale = s;
    const radialBulge = 1 + (1 - s) * 0.08;
    cache.spring!.scale.set(radialBulge, s, radialBulge);
    cache.spring!.position.y = HOPPER_SPRING_TOP_Y - HOPPER_SPRING_HEIGHT * 0.5 * s;
    cache.lowerLeg!.position.y = (1 - s) * HOPPER_SPRING_HEIGHT;
  } else {
    if (leg.scale.x === 1 && Math.abs(leg.scale.y - s) < 1e-5 && leg.scale.z === 1) {
      return;
    }
    cache.lastScale = s;
    leg.scale.set(1, s, 1);
  }
}

export function createSpringGeometry(
  radius: number,
  tubeRadius: number,
  height: number,
  coils: number,
  radialSegments = 8,
  tubularSegments = 36
): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const angle = t * Math.PI * 2 * coils;
    points.push(
      new THREE.Vector3(
        Math.cos(angle) * radius,
        (t - 0.5) * height,
        Math.sin(angle) * radius
      )
    );
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), tubularSegments, tubeRadius, radialSegments, false);
}

export function createCurvedLeafGeometry(width: number, length: number, thickness: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.82, length * 0.28, width * 0.88, length * 0.62);
  shape.quadraticCurveTo(width * 0.45, length * 0.92, 0, length);
  shape.quadraticCurveTo(-width * 0.45, length * 0.92, -width * 0.88, length * 0.62);
  shape.quadraticCurveTo(-width * 0.82, length * 0.28, 0, 0);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.55,
    bevelSize: width * 0.12,
    bevelSegments: 2,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function createExtrudedShapeGeometry(
  points: Array<[number, number]>,
  depth: number,
  bevelSize = 0.009
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export function createHeadConformingScreenGeometry(
  radiusX: number,
  radiusY: number,
  radiusZ: number,
  height: number,
  angleSpan: number,
  segmentsX = 28,
  segmentsY = 18
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const halfH = height * 0.5;

  for (let iy = 0; iy <= segmentsY; iy++) {
    const v = iy / segmentsY;
    const y = -halfH + v * height;
    const ny = y / halfH;
    const profileScale = Math.sqrt(Math.max(0.25, 1 - 0.16 * ny * ny));

    for (let ix = 0; ix <= segmentsX; ix++) {
      const u = ix / segmentsX;
      const theta = (u - 0.5) * angleSpan;
      const x = radiusX * profileScale * Math.sin(theta);
      const z = radiusZ * profileScale * Math.cos(theta);
      const yy = y * (radiusY / Math.max(0.01, radiusX));
      positions.push(x, yy, z);
      uvs.push(u, v);
      const norm = new THREE.Vector3(x / radiusX, (yy / radiusY) * 0.4, z / radiusZ).normalize();
      normals.push(norm.x, norm.y, norm.z);
    }
  }

  for (let iy = 0; iy < segmentsY; iy++) {
    for (let ix = 0; ix < segmentsX; ix++) {
      const a = ix + (segmentsX + 1) * iy;
      const b = ix + (segmentsX + 1) * (iy + 1);
      const c = ix + 1 + (segmentsX + 1) * (iy + 1);
      const d = ix + 1 + (segmentsX + 1) * iy;
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function createSymmetricBrowBandGeometry(
  radiusX: number,
  radiusZ: number,
  tubeRadius: number,
  angleSpan: number,
  droop = 0.032,
  segments = 24,
  radialSegments = 10
): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  const halfSpan = angleSpan * 0.5;
  for (let i = 0; i <= segments; i++) {
    const u = (i / segments - 0.5) * 2;
    const theta = u * halfSpan;
    points.push(
      new THREE.Vector3(
        radiusX * Math.sin(theta),
        -droop * (u * u),
        radiusZ * Math.cos(theta) * 1.02
      )
    );
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, tubeRadius, radialSegments, false);
}

export function createSymmetricMohawkCrestGeometry(
  radius: number,
  width: number,
  thickness: number,
  phiStart = Math.PI * 0.22,
  phiEnd = Math.PI * 0.86,
  segments = 20
): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const halfW = width * 0.5;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const phi = phiStart + t * (phiEnd - phiStart);
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const cy = radius * sinP;
    const cz = radius * cosP * 1.02;

    positions.push(-halfW, cy + sinP * thickness, cz + cosP * thickness);
    uvs.push(0, t);
    normals.push(0, sinP, cosP);

    positions.push(halfW, cy + sinP * thickness, cz + cosP * thickness);
    uvs.push(1, t);
    normals.push(0, sinP, cosP);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2 + 1;
    const d = (i + 1) * 2;
    indices.push(a, b, c);
    indices.push(a, c, d);
  }

  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function createKiteShieldGeometry(width: number, height: number, depth: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, hh);
  shape.lineTo(hw * 0.92, hh * 0.72);
  shape.quadraticCurveTo(hw * 1.05, hh * 0.10, hw * 0.55, -hh * 0.55);
  shape.lineTo(0, -hh);
  shape.lineTo(-hw * 0.55, -hh * 0.55);
  shape.quadraticCurveTo(-hw * 1.05, hh * 0.10, -hw * 0.92, hh * 0.72);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

export interface MechaMaterials {
  primary: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  chassis: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  rubberJoint: THREE.MeshStandardMaterial;
  treadSole: THREE.MeshStandardMaterial;
  visor: THREE.MeshLambertMaterial;
  visorBezel: THREE.MeshStandardMaterial;
  coreEmissive: THREE.MeshLambertMaterial;
  torsoArmor: THREE.MeshStandardMaterial;
  helmetArmor: THREE.MeshStandardMaterial;
  gauntletArmor: THREE.MeshStandardMaterial;
  specialEnergy: THREE.MeshLambertMaterial;
}

export function createVisorScreen(
  charId: string,
  mats: MechaMaterials,
  rx: number,
  ry: number,
  rz: number,
  height: number,
  angleSpan: number,
  yOffset = 0,
  zOffset = 0.014
): THREE.Mesh {
  const visorGeom = createHeadConformingScreenGeometry(rx, ry, rz, height, angleSpan, 28, 18);
  const screenMesh = new THREE.Mesh(visorGeom, mats.visor);
  screenMesh.name = 'head_screen_mesh';
  screenMesh.position.set(0, yOffset, zOffset);
  screenMesh.renderOrder = 12;
  screenMesh.userData.charId = charId;
  return screenMesh;
}

export function createArticulatedFist(
  mats: MechaMaterials,
  sideSign: number,
  knuckleMat: THREE.Material,
  scale = 1.0
): THREE.Group {
  const handGroup = new THREE.Group();
  handGroup.scale.setScalar(scale);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.105), mats.darkMetal);
  handGroup.add(palm);

  const knuckleGuard = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.044, 0.116), knuckleMat);
  knuckleGuard.position.set(0, 0.025, 0.005);
  handGroup.add(knuckleGuard);

  const fingerGeom = new THREE.BoxGeometry(0.032, 0.046, 0.036);
  for (let f = -1; f <= 1; f++) {
    const f1 = new THREE.Mesh(fingerGeom, mats.chassis);
    f1.position.set(f * 0.036, -0.042, 0.032);
    f1.rotation.x = 0.35;
    handGroup.add(f1);

    const f2 = new THREE.Mesh(fingerGeom, mats.darkMetal);
    f2.position.set(f * 0.036, -0.062, 0.005);
    f2.rotation.x = 1.05;
    handGroup.add(f2);
  }

  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.052, 0.036), mats.chassis);
  thumb.position.set(-sideSign * 0.064, -0.028, 0.042);
  thumb.rotation.set(0.35, sideSign * 0.35, sideSign * 0.45);
  handGroup.add(thumb);

  return handGroup;
}

export function createMechaMaterials(
  charId: string,
  primaryColor: number,
  secondaryColor: number,
  accentColor: number,
  options?: {
    primaryMetalness?: number;
    primaryRoughness?: number;
    secondaryMetalness?: number;
    secondaryRoughness?: number;
    goldColor?: number;
    coreColor?: number;
    coreIntensity?: number;
    energyColor?: number;
    bezelColor?: number;
    darkMetalColor?: number;
    chassisColor?: number;
  }
): MechaMaterials {
  const armorNormalTex = getRobotArmorNormalTexture();
  const soleTex = getBootTreadSoleTexture();
  const pistonTex = getHydraulicPistonTexture();
  const isBastion = charId === 'bastion';
  const bastionTorsoEmissive = isBastion ? getBastionLavaEmissiveTexture('torso') : null;
  const bastionHelmetEmissive = isBastion ? getBastionLavaEmissiveTexture('helmet') : null;
  const bastionGauntletEmissive = isBastion ? getBastionLavaEmissiveTexture('gauntlet') : null;
  const bastionTorsoNormal = isBastion ? getBastionArmorNormalTexture('torso') : null;
  const bastionHelmetNormal = isBastion ? getBastionArmorNormalTexture('helmet') : null;
  const bastionGauntletNormal = isBastion ? getBastionArmorNormalTexture('gauntlet') : null;

  const pMetal = options?.primaryMetalness ?? 0.32;
  const pRough = options?.primaryRoughness ?? 0.22;
  const sMetal = options?.secondaryMetalness ?? 0.30;
  const sRough = options?.secondaryRoughness ?? 0.24;

  const primary = createStylizedMaterial('painted_armor', {
    color: isBastion ? 0xffffff : primaryColor,
    normalMap: isBastion && bastionGauntletNormal ? bastionGauntletNormal : armorNormalTex,
    normalScale: new THREE.Vector2(isBastion ? 0.50 : 0.30, isBastion ? 0.50 : 0.30),
    roughness: pRough,
    metalness: pMetal,
    ...(bastionGauntletEmissive
      ? {
          map: getMemberArmorTexture('bastion', 'gauntlet', primaryColor),
          emissiveMap: bastionGauntletEmissive,
          emissive: 0xffffff,
          emissiveIntensity: 1.50,
        }
      : {}),
  });

  const secondary = createStylizedMaterial('painted_armor', {
    color: secondaryColor,
    normalMap: armorNormalTex,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: sRough,
    metalness: sMetal,
  });

  const accent = createStylizedMaterial('chrome_gold', {
    color: accentColor,
    roughness: 0.20,
    metalness: 0.52,
  });

  const chassis = createStylizedMaterial('metal', {
    color: options?.chassisColor ?? 0x1e293b,
    roughness: 0.40,
    metalness: 0.72,
  });

  const darkMetal = createStylizedMaterial('metal', {
    color: options?.darkMetalColor ?? 0x0f172a,
    roughness: 0.44,
    metalness: 0.80,
  });

  const chrome = createStylizedMaterial('metal', {
    color: 0xf1f5f9,
    map: pistonTex,
    roughness: 0.12,
    metalness: 0.92,
  });

  const gold = createStylizedMaterial('chrome_gold', {
    color: options?.goldColor ?? 0xfacc15,
    roughness: 0.18,
    metalness: 0.88,
  });

  const rubberJoint = createStylizedMaterial('matte', {
    color: 0x0b0f19,
    roughness: 0.82,
    metalness: 0.08,
  });

  const treadSole = createStylizedMaterial('matte', {
    map: soleTex,
    roughness: 0.78,
    metalness: 0.10,
  });

  const visorTexture = getRobotVisorTexture(charId, 'idle');
  const visor = new THREE.MeshLambertMaterial({
    map: visorTexture,
    emissiveMap: visorTexture,
    emissive: 0xffffff,
    emissiveIntensity: 3.1,
    color: 0x02040a,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const visorBezel = createStylizedMaterial('metal', {
    color: options?.bezelColor ?? 0x0f172a,
    roughness: 0.28,
    metalness: 0.82,
  });

  const defaultEyeHex = parseInt(getCharacterVisorEyeColor(charId).replace('#', '0x'), 16);
  const coreHex = options?.coreColor ?? defaultEyeHex;
  const coreEmissive = new THREE.MeshLambertMaterial({
    color: coreHex,
    emissive: coreHex,
    emissiveIntensity: options?.coreIntensity ?? 2.8,
    toneMapped: false,
  });

  const energyHex = options?.energyColor ?? coreHex;
  const specialEnergy = new THREE.MeshLambertMaterial({
    color: energyHex,
    emissive: energyHex,
    emissiveIntensity: 1.85,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });

  const torsoTex = getMemberArmorTexture(charId, 'torso', primaryColor);
  const helmetTex = getMemberArmorTexture(charId, 'helmet', primaryColor);
  const gauntletTex = getMemberArmorTexture(charId, 'gauntlet', primaryColor);

  const torsoArmor = createStylizedMaterial('painted_armor', {
    map: torsoTex,
    normalMap: isBastion && bastionTorsoNormal ? bastionTorsoNormal : armorNormalTex,
    normalScale: new THREE.Vector2(isBastion ? 0.55 : 0.28, isBastion ? 0.55 : 0.28),
    roughness: pRough,
    metalness: pMetal,
    ...(bastionTorsoEmissive
      ? { emissiveMap: bastionTorsoEmissive, emissive: 0xffffff, emissiveIntensity: 1.55 }
      : {}),
  });

  const helmetArmor = createStylizedMaterial('painted_armor', {
    map: helmetTex,
    normalMap: isBastion && bastionHelmetNormal ? bastionHelmetNormal : armorNormalTex,
    normalScale: new THREE.Vector2(isBastion ? 0.45 : 0.24, isBastion ? 0.45 : 0.24),
    roughness: pRough,
    metalness: pMetal,
    ...(bastionHelmetEmissive
      ? { emissiveMap: bastionHelmetEmissive, emissive: 0xffffff, emissiveIntensity: 1.45 }
      : {}),
  });

  const gauntletArmor = createStylizedMaterial('painted_armor', {
    map: gauntletTex,
    normalMap: isBastion && bastionGauntletNormal ? bastionGauntletNormal : armorNormalTex,
    normalScale: new THREE.Vector2(isBastion ? 0.50 : 0.28, isBastion ? 0.50 : 0.28),
    roughness: pRough,
    metalness: pMetal,
    ...(bastionGauntletEmissive
      ? { emissiveMap: bastionGauntletEmissive, emissive: 0xffffff, emissiveIntensity: 1.50 }
      : {}),
  });

  return {
    primary,
    secondary,
    accent,
    chassis,
    darkMetal,
    chrome,
    gold,
    rubberJoint,
    treadSole,
    visor,
    visorBezel,
    coreEmissive,
    torsoArmor,
    helmetArmor,
    gauntletArmor,
    specialEnergy,
  };
}

export interface LimbAssembly {
  group: THREE.Group;
  exclude: Set<THREE.Object3D>;
}

const charTexBatchIds = new WeakMap<THREE.Texture, number>();
let nextCharTexBatchId = 1;

function getCharTexId(tex: THREE.Texture | null | undefined): number {
  if (!tex) return 0;
  let id = charTexBatchIds.get(tex);
  if (id === undefined) {
    id = nextCharTexBatchId++;
    charTexBatchIds.set(tex, id);
  }
  return id;
}

const SKIP_SUBGROUP_MERGE_NAMES = new Set([
  'echoSonarWaveGroup',
  'fuseLightningArcs',
  'Visor',
]);

export function finalizeCharacterModel(
  root: THREE.Group,
  charId: string,
  limbs: LimbAssembly[],
  extraChildren?: THREE.Object3D[]
): THREE.Group {
  for (const l of limbs) {
    root.add(l.group);
  }
  if (extraChildren) {
    for (const extra of extraChildren) {
      root.add(extra);
    }
  }

  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });

  root.userData.charId = charId;
  root.userData.currentExpression = 'idle';
  const headScreenMesh = root.getObjectByName('head_screen_mesh') as THREE.Mesh | undefined;
  if (headScreenMesh) {
    root.userData.headScreenMesh = headScreenMesh;
  }

  attachInvertedHullOutline(root, 1.036, 0x05050b);

  // Per-character vertex-colored materials (intentionally NOT global isSharedCache
  // so CharacterAnimator dissolve opacity & skull curse glow continue working per player).
  const charOpaqueBuckets = new Map<string, THREE.MeshStandardMaterial>();
  let charHaloVertexMat: THREE.MeshBasicMaterial | null = null;
  const haloTintColor = new THREE.Color();

  const isObjExcludedExceptSelf = (
    obj: THREE.Object3D,
    container: THREE.Object3D,
    excludeSet: Set<THREE.Object3D>
  ): boolean => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== container) {
      if (excludeSet.has(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  const consolidateContainer = (
    container: THREE.Object3D,
    excludeSet: Set<THREE.Object3D>,
    trackedClones: Array<{ mesh: THREE.Mesh; geom: THREE.BufferGeometry }>
  ) => {
    container.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
      if (!mesh.visible || mesh.userData?.isOutline) return;
      if (mesh.name === 'head_screen_mesh') return;
      if (isObjExcludedExceptSelf(mesh, container, excludeSet)) return;

      const mat = mesh.material as (THREE.MeshStandardMaterial & Record<string, any>) | undefined;
      if (!mat || Array.isArray(mat) || mat.visible === false || mat.vertexColors || mat.wireframe) return;
      if (mat.userData?.noBatch || mat.userData?.isSharedCache) return;

      if (mat.userData?.isAdditiveHalo && mat.map) {
        if (!charHaloVertexMat) {
          charHaloVertexMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            map: mat.map,
            transparent: true,
            opacity: 1.0,
            vertexColors: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
          });
        }
        haloTintColor.copy(mat.color).multiplyScalar(mat.opacity ?? 1.0);
        const prevG = mesh.geometry;
        stampMeshSolidVertexColor(mesh, haloTintColor, charHaloVertexMat);
        if (mesh.geometry !== prevG) trackedClones.push({ mesh, geom: mesh.geometry });
        return;
      }

      if (mat.transparent) return;
      if (
        mat.emissiveMap ||
        mat.aoMap ||
        mat.bumpMap ||
        mat.displacementMap ||
        mat.alphaMap ||
        mat.lightMap ||
        mat.envMap
      ) {
        return;
      }
      if (mat.emissive && mat.emissive.r + mat.emissive.g + mat.emissive.b > 0.002) return;
      if (mat.side !== THREE.FrontSide) return;
      if (!(mat.color && (mat.color as THREE.Color).isColor)) return;

      const flatKey = mat.flatShading ? '1' : '0';
      const alphaKey = mat.alphaTest ? String(mat.alphaTest) : '0';
      const mapId = getCharTexId(mat.map);
      const normId = getCharTexId(mat.normalMap);
      const roughMapId = getCharTexId(mat.roughnessMap);
      const metalMapId = getCharTexId(mat.metalnessMap);
      const normScale = mat.normalScale as THREE.Vector2 | undefined;
      const normScaleKey =
        normId !== 0 && normScale
          ? `${Math.round(normScale.x * 100)},${Math.round(normScale.y * 100)}`
          : '0';

      // All game characters pass through stripCharacterGloss (roughness=1, metalness=0, envMapIntensity=0),
      // so unifying finish parameters collapses distinct armor hues sharing maps into a single draw call per limb.
      const key = `${flatKey}|${alphaKey}|${mapId}|${normId}|${roughMapId}|${metalMapId}|${normScaleKey}`;
      let vMat = charOpaqueBuckets.get(key);
      if (!vMat) {
        vMat = createStylizedMaterial('matte', {
          color: 0xffffff,
          vertexColors: true,
          flatShading: Boolean(mat.flatShading),
          alphaTest: mat.alphaTest || 0,
          roughness: 1.0,
          metalness: 0.0,
          envMapIntensity: 0.0,
          ...(mat.map ? { map: mat.map } : {}),
          ...(mat.normalMap
            ? {
                normalMap: mat.normalMap,
                ...(normScale ? { normalScale: normScale.clone() } : {}),
              }
            : {}),
          ...(mat.roughnessMap ? { roughnessMap: mat.roughnessMap } : {}),
          ...(mat.metalnessMap ? { metalnessMap: mat.metalnessMap } : {}),
        });
        charOpaqueBuckets.set(key, vMat);
      }
      const prevG = mesh.geometry;
      stampMeshSolidVertexColor(mesh, mat.color, vMat);
      if (mesh.geometry !== prevG) trackedClones.push({ mesh, geom: mesh.geometry });
    });
  };

  for (const l of limbs) {
    const trackedClones: Array<{ mesh: THREE.Mesh; geom: THREE.BufferGeometry }> = [];

    // 1. Merge static sub-meshes inside animated child THREE.Groups in `l.exclude` (deepest first)
    const nestedGroups: Array<{ grp: THREE.Group; depth: number }> = [];
    for (const exObj of l.exclude) {
      if (
        exObj !== l.group &&
        (exObj as THREE.Group).isGroup &&
        !SKIP_SUBGROUP_MERGE_NAMES.has(exObj.name) &&
        !exObj.name.startsWith('fuseArc_')
      ) {
        let depth = 0;
        let cur: THREE.Object3D | null = exObj;
        while (cur && cur !== l.group) {
          depth++;
          cur = cur.parent;
        }
        if (cur === l.group) {
          nestedGroups.push({ grp: exObj as THREE.Group, depth });
        }
      }
    }
    nestedGroups.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < nestedGroups.length; i++) {
      const ng = nestedGroups[i].grp;
      const subEx = new Set<THREE.Object3D>();
      for (const exItem of l.exclude) {
        if (exItem !== ng) subEx.add(exItem);
      }
      consolidateContainer(ng, subEx, trackedClones);
      mergeStaticGroupMeshes(ng, subEx);
    }

    // 2. Consolidate & merge remaining static meshes inside the limb root
    consolidateContainer(l.group, l.exclude, trackedClones);
    mergeStaticGroupMeshes(l.group, l.exclude);
    cleanupMergedVertexClones(trackedClones);
  }

  const dynamicRobotParts = new Set([
    'torso', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg',
    'leftSpring', 'rightSpring', 'leftLowerLeg', 'rightLowerLeg', 'leftPistonLower', 'rightPistonLower',
    'leftEar', 'rightEar', 'leftHorn', 'rightHorn', 'dishGroup', 'aegisKiteShield',
    'SatelliteBase', 'SatelliteDish', 'SatelliteSupports', 'SatelliteReceiver',
    'echoTransmissionCable', 'echoSonarWaveGroup', 'echoSonarGroundRing', 'echoSonarChestWave',
    'sproutTop', 'leafStem', 'leftLeaf', 'rightLeaf',
    'fuseLightningArcs', 'leftBackCoil', 'rightBackCoil',
    'aegisShield',
    'clamp_scorpion_crane', 'clamp_claw', 'clawProng_0', 'clawProng_1', 'clawProng_2',
    'ClawBase', 'ClawBaseRotation', 'ClawArmSegmentA', 'ClawJoint', 'ClawArmSegmentB',
    'ClawHydraulicPistons', 'ClawPistonRodB', 'ClawHead', 'LeftJaw', 'RightJaw',
    'LeftMissileLauncher', 'RightMissileLauncher', 'LeftLauncherDoor', 'RightLauncherDoor',
    'LeftMissile01', 'LeftMissile02', 'LeftMissile03',
    'RightMissile01', 'RightMissile02', 'RightMissile03',
    'LeftAntenna', 'RightAntenna', 'LeftHeadModule', 'RightHeadModule',
    'SolarChestCore', 'WaistEnergyPanel',
  ]);
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (
      obj !== root &&
      !dynamicRobotParts.has(obj.name) &&
      !obj.name.startsWith('aegisShield') &&
      !obj.name.startsWith('fuseArc_')
    ) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return root;
}

export function setRobotVisorExpression(
  model: THREE.Object3D,
  expression: VisorExpression
): void {
  if (!model) return;
  if (model.userData.currentExpression === expression) return;
  model.userData.currentExpression = expression;

  const charId = (model.userData.charId as string) || 'vektor';
  let screenMesh = model.userData.headScreenMesh as THREE.Mesh | undefined;
  if (!screenMesh) {
    screenMesh = model.getObjectByName('head_screen_mesh') as THREE.Mesh;
    if (screenMesh) {
      model.userData.headScreenMesh = screenMesh;
    }
  }

  if (screenMesh && screenMesh.material) {
    if (!screenMesh.userData.isInstanceUnique) {
      screenMesh.material = (screenMesh.material as THREE.Material).clone();
      screenMesh.userData.isInstanceUnique = true;
    }
    const mat = screenMesh.material as THREE.MeshLambertMaterial;
    const hadNullMap = !mat.map || !mat.emissiveMap;
    const newTex = getRobotVisorTexture(charId, expression);
    mat.map = newTex;
    mat.emissiveMap = newTex;
    if (hadNullMap) {
      mat.needsUpdate = true;
    }
  }
}
