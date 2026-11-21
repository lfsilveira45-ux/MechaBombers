import * as THREE from 'three';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import {
  getRobotVisorTexture,
  getRobotArmorNormalTexture,
  getRobotArmorRoughnessTexture,
  getMemberArmorTexture,
  getBastionLavaEmissiveTexture,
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
  visor: THREE.MeshStandardMaterial;
  visorBezel: THREE.MeshStandardMaterial;
  coreEmissive: THREE.MeshStandardMaterial;
  torsoArmor: THREE.MeshStandardMaterial;
  helmetArmor: THREE.MeshStandardMaterial;
  gauntletArmor: THREE.MeshStandardMaterial;
  specialEnergy: THREE.MeshStandardMaterial;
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
  }
): MechaMaterials {
  const armorNormalTex = getRobotArmorNormalTexture();
  const armorRoughnessTex = getRobotArmorRoughnessTexture();
  const soleTex = getBootTreadSoleTexture();
  const pistonTex = getHydraulicPistonTexture();
  const bastionLavaEmissive = charId === 'bastion' ? getBastionLavaEmissiveTexture() : null;

  const pMetal = options?.primaryMetalness ?? 0.32;
  const pRough = options?.primaryRoughness ?? 0.22;
  const sMetal = options?.secondaryMetalness ?? 0.30;
  const sRough = options?.secondaryRoughness ?? 0.24;

  const primary = new THREE.MeshStandardMaterial({
    color: primaryColor,
    normalMap: armorNormalTex,
    normalScale: new THREE.Vector2(0.30, 0.30),
    roughnessMap: armorRoughnessTex,
    roughness: pRough,
    metalness: pMetal,
    ...(bastionLavaEmissive
      ? {
          map: getMemberArmorTexture('bastion', 'gauntlet', primaryColor),
          emissiveMap: bastionLavaEmissive,
          emissive: 0xff6a00,
          emissiveIntensity: 1.55,
        }
      : {}),
  });

  const secondary = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    normalMap: armorNormalTex,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: armorRoughnessTex,
    roughness: sRough,
    metalness: sMetal,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.20,
    metalness: 0.52,
  });

  const chassis = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.40,
    metalness: 0.72,
  });

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.44,
    metalness: 0.80,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    map: pistonTex,
    roughness: 0.12,
    metalness: 0.92,
  });

  const gold = new THREE.MeshStandardMaterial({
    color: options?.goldColor ?? 0xfacc15,
    roughness: 0.18,
    metalness: 0.88,
  });

  const rubberJoint = new THREE.MeshStandardMaterial({
    color: 0x0b0f19,
    roughness: 0.82,
    metalness: 0.08,
  });

  const treadSole = new THREE.MeshStandardMaterial({
    map: soleTex,
    roughness: 0.78,
    metalness: 0.10,
  });

  const visorTexture = getRobotVisorTexture(charId, 'idle');
  const visor = new THREE.MeshStandardMaterial({
    map: visorTexture,
    emissiveMap: visorTexture,
    emissive: 0xffffff,
    emissiveIntensity: 3.1,
    color: 0x02040a,
    roughness: 0.06,
    metalness: 0.12,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const visorBezel = new THREE.MeshStandardMaterial({
    color: options?.bezelColor ?? 0x0f172a,
    roughness: 0.28,
    metalness: 0.82,
  });

  const defaultEyeHex = parseInt(getCharacterVisorEyeColor(charId).replace('#', '0x'), 16);
  const coreHex = options?.coreColor ?? defaultEyeHex;
  const coreEmissive = new THREE.MeshStandardMaterial({
    color: coreHex,
    emissive: coreHex,
    emissiveIntensity: options?.coreIntensity ?? 2.8,
    roughness: 0.10,
    metalness: 0.20,
    toneMapped: false,
  });

  const energyHex = options?.energyColor ?? coreHex;
  const specialEnergy = new THREE.MeshStandardMaterial({
    color: energyHex,
    emissive: energyHex,
    emissiveIntensity: 1.85,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
  });

  const torsoTex = getMemberArmorTexture(charId, 'torso', primaryColor);
  const helmetTex = getMemberArmorTexture(charId, 'helmet', primaryColor);
  const gauntletTex = getMemberArmorTexture(charId, 'gauntlet', primaryColor);

  const torsoArmor = new THREE.MeshStandardMaterial({
    map: torsoTex,
    normalMap: armorNormalTex,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: armorRoughnessTex,
    roughness: pRough,
    metalness: pMetal,
    ...(bastionLavaEmissive
      ? { emissiveMap: bastionLavaEmissive, emissive: 0xff6a00, emissiveIntensity: 1.6 }
      : {}),
  });

  const helmetArmor = new THREE.MeshStandardMaterial({
    map: helmetTex,
    normalMap: armorNormalTex,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: armorRoughnessTex,
    roughness: pRough,
    metalness: pMetal,
    ...(bastionLavaEmissive
      ? { emissiveMap: bastionLavaEmissive, emissive: 0xff6a00, emissiveIntensity: 1.55 }
      : {}),
  });

  const gauntletArmor = new THREE.MeshStandardMaterial({
    map: gauntletTex,
    normalMap: armorNormalTex,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: armorRoughnessTex,
    roughness: pRough,
    metalness: pMetal,
    ...(bastionLavaEmissive
      ? { emissiveMap: bastionLavaEmissive, emissive: 0xff6a00, emissiveIntensity: 1.55 }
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

  for (const l of limbs) {
    mergeStaticGroupMeshes(l.group, l.exclude);
  }

  const dynamicRobotParts = new Set([
    'torso', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg',
    'clamp_scorpion_crane', 'clamp_claw', 'clawProng_0', 'clawProng_1', 'clawProng_2',
  ]);
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj !== root && !dynamicRobotParts.has(obj.name)) {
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
    const mat = screenMesh.material as THREE.MeshStandardMaterial;
    const newTex = getRobotVisorTexture(charId, expression);
    mat.map = newTex;
    mat.emissiveMap = newTex;
    mat.needsUpdate = true;
  }
}
