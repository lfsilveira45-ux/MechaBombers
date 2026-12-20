import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { markShared } from './sharedCache';
import {
  getFlamePlasmaStreamTexture,
  getExplosionFloorShockwaveTexture,
  getExplosionPlumeBillboardTexture,
} from '../textureGenerator';

// =========================================================================
// 3D VOLUMETRIC FLAMES (Textured Plasma & Luminous Additive Corona)
// =========================================================================

export type FlameState = 'center' | 'trail' | 'tip';

const flameShortTubeGeom = markShared(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 10));
const flameShortCoreGeom = markShared(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 8));
const flameShortAuraGeom = markShared(new THREE.CylinderGeometry(0.27, 0.27, 0.55, 10));
const flameTubeGeom = markShared(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 12));
const flameCoreTubeGeom = markShared(new THREE.CylinderGeometry(0.14, 0.14, 1.05, 8));
const flameAuraTubeGeom = markShared(new THREE.CylinderGeometry(0.27, 0.27, 1.05, 12));
const flameTipTubeGeom = markShared(new THREE.CylinderGeometry(0.24, 0.24, 0.45, 12));
const flameTipCoreGeom = markShared(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 8));
const flameEnergyRingGeom = markShared(new THREE.TorusGeometry(0.25, 0.022, 6, 12));
const flameBulbGeom = markShared(new THREE.SphereGeometry(0.34, 12, 10));
const flameConeGeom = markShared(new THREE.ConeGeometry(0.24, 0.52, 12));
const flameSpikeGeom = markShared(new THREE.ConeGeometry(0.09, 0.36, 7));
const flameBlastSphereGeom = markShared(new THREE.SphereGeometry(0.40, 12, 10));
const flameBlastAuraGeom = markShared(new THREE.SphereGeometry(0.45, 12, 10));
const flameStarCoreGeom = markShared(new THREE.OctahedronGeometry(0.34, 0));
const flameInnerSparkGeom = markShared(new THREE.IcosahedronGeometry(0.18, 0));
const flameFloorShockGeom = markShared(new THREE.PlaneGeometry(1.46, 1.46));
const flamePlumePlaneGeom = markShared(new THREE.PlaneGeometry(0.92, 1.02));

// Pre-merged static center/tip sub-geometries to slash draw calls per tile explosion
function mergeTransformedGeoms(parts: Array<{ geom: THREE.BufferGeometry; matrix: THREE.Matrix4 }>): THREE.BufferGeometry {
  const clones = parts.map(({ geom, matrix }) => {
    const g = geom.clone();
    g.applyMatrix4(matrix);
    return g;
  });
  const merged = BufferGeometryUtils.mergeGeometries(clones, false);
  for (let i = 0; i < clones.length; i++) clones[i].dispose();
  merged.computeBoundingSphere();
  return markShared(merged);
}

const CONDUIT_OFFSETS: Array<[number, number, number, number]> = [
  [-Math.PI / 2, 0.26, 0, 0],
  [Math.PI / 2, -0.26, 0, 0],
  [0, 0, Math.PI / 2, 0.26],
  [0, 0, -Math.PI / 2, -0.26],
];

const flameCenterOuterGeom = (() => {
  const parts: Array<{ geom: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
  const obj = new THREE.Object3D();
  for (const [rotZ, posX, rotX, posZ] of CONDUIT_OFFSETS) {
    obj.rotation.set(rotX, 0, rotZ);
    obj.position.set(posX, 0.36, posZ);
    obj.scale.set(1, 1, 1);
    obj.updateMatrix();
    parts.push({ geom: flameShortTubeGeom, matrix: obj.matrix.clone() });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    obj.position.set(Math.cos(a) * 0.32, 0.38, Math.sin(a) * 0.32);
    obj.rotation.set(Math.sin(a) * (Math.PI / 2), 0, Math.cos(a) * (-Math.PI / 2));
    obj.scale.set(1, 1, 1);
    obj.updateMatrix();
    parts.push({ geom: flameSpikeGeom, matrix: obj.matrix.clone() });
  }
  return mergeTransformedGeoms(parts);
})();

const flameCenterConduitCoreGeom = (() => {
  const parts: Array<{ geom: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
  const obj = new THREE.Object3D();
  for (const [rotZ, posX, rotX, posZ] of CONDUIT_OFFSETS) {
    obj.rotation.set(rotX, 0, rotZ);
    obj.position.set(posX, 0.36, posZ);
    obj.scale.set(1, 1, 1);
    obj.updateMatrix();
    parts.push({ geom: flameShortCoreGeom, matrix: obj.matrix.clone() });
  }
  return mergeTransformedGeoms(parts);
})();

const flameCenterAuraGeom = (() => {
  const parts: Array<{ geom: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
  const obj = new THREE.Object3D();
  for (const [rotZ, posX, rotX, posZ] of CONDUIT_OFFSETS) {
    obj.rotation.set(rotX, 0, rotZ);
    obj.position.set(posX, 0.36, posZ);
    obj.scale.set(1, 1, 1);
    obj.updateMatrix();
    parts.push({ geom: flameShortAuraGeom, matrix: obj.matrix.clone() });
  }
  obj.rotation.set(0, 0, 0);
  obj.position.set(0, 0.38, 0);
  obj.scale.set(1, 1, 1);
  obj.updateMatrix();
  parts.push({ geom: flameBlastAuraGeom, matrix: obj.matrix.clone() });
  return mergeTransformedGeoms(parts);
})();

const flameTipOuterGeom = (() => {
  const obj1 = new THREE.Object3D();
  obj1.rotation.set(0, 0, Math.PI / 2);
  obj1.position.set(-0.30, 0, 0);
  obj1.updateMatrix();
  const obj2 = new THREE.Object3D();
  obj2.rotation.set(0, 0, -Math.PI / 2);
  obj2.position.set(0.26, 0, 0);
  obj2.updateMatrix();
  return mergeTransformedGeoms([
    { geom: flameTipTubeGeom, matrix: obj1.matrix.clone() },
    { geom: flameConeGeom, matrix: obj2.matrix.clone() },
  ]);
})();

interface FlameMaterialSet {
  outerMat: THREE.MeshBasicMaterial;
  midMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  coronaMat: THREE.MeshBasicMaterial;
  plumeMat: THREE.MeshBasicMaterial;
  floorMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
}

const flameMaterialCache = new Map<string, FlameMaterialSet>();

function getFlameMaterials(colorTheme?: string): FlameMaterialSet {
  const cacheKey = colorTheme || 'default';
  const existing = flameMaterialCache.get(cacheKey);
  if (existing) return existing;

  let outerColor = 0xea3829;
  let midColor = 0xfb8220;
  let coreColor = 0xffffff;
  let coronaColor = 0xff5500;
  let ringColor = 0xfef08a;

  if (colorTheme && colorTheme.startsWith('#')) {
    const base = new THREE.Color(colorTheme);
    outerColor = base.getHex();
    midColor = base.clone().lerp(new THREE.Color(0xffffff), 0.14).getHex();
    coreColor = base.clone().lerp(new THREE.Color(0xffffff), 0.42).getHex();
    coronaColor = outerColor;
    ringColor = base.clone().lerp(new THREE.Color(0xffffff), 0.55).getHex();
  } else if (colorTheme === 'colossal_red') {
    outerColor = 0xb91c1c;
    midColor = 0xef4444;
    coreColor = 0xfca5a5;
    coronaColor = 0xff1111;
    ringColor = 0xfef08a;
  } else if (colorTheme === 'prismatic') {
    outerColor = 0x8b5cf6;
    midColor = 0xd8b4fe;
    coreColor = 0x67e8f9;
    coronaColor = 0x8b5cf6;
    ringColor = 0xe879f9;
  } else if (colorTheme === 'electric_shock') {
    outerColor = 0x0284c7;
    midColor = 0x38bdf8;
    coreColor = 0xa5f3fc;
    coronaColor = 0x00f0ff;
    ringColor = 0x7dd3fc;
  } else if (colorTheme === 'lightning_orange') {
    outerColor = 0xea580c;
    midColor = 0xfb923c;
    coreColor = 0xfed7aa;
    coronaColor = 0xff7700;
    ringColor = 0xfef08a;
  } else if (colorTheme === 'nova_core') {
    outerColor = 0xdc2626;
    midColor = 0xef4444;
    coreColor = 0xfca5a5;
    coronaColor = 0xf43f5e;
    ringColor = 0xfacc15;
  }

  const plasmaMap = getFlamePlasmaStreamTexture();
  const floorShockMap = getExplosionFloorShockwaveTexture();
  const plumeMap = getExplosionPlumeBillboardTexture();

  const matSet: FlameMaterialSet = {
    outerMat: markShared(new THREE.MeshBasicMaterial({ color: outerColor, map: plasmaMap })),
    midMat: markShared(new THREE.MeshBasicMaterial({ color: midColor, map: plasmaMap })),
    coreMat: markShared(new THREE.MeshBasicMaterial({ color: coreColor })),
    coronaMat: markShared(
      new THREE.MeshBasicMaterial({
        color: coronaColor,
        map: plasmaMap,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    ),
    plumeMat: markShared(
      new THREE.MeshBasicMaterial({
        color: outerColor,
        map: plumeMap,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    ),
    floorMat: markShared(
      new THREE.MeshBasicMaterial({
        color: coronaColor,
        map: floorShockMap,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    ),
    ringMat: markShared(new THREE.MeshBasicMaterial({ color: ringColor })),
  };

  flameMaterialCache.set(cacheKey, matSet);
  return matSet;
}

const QUANTIZED_FLAME_FADE_STEPS = 16;
const flameFadeMaterialCache = new Map<string, THREE.Material[]>();

/**
 * Returns a shared transparent material for flame fade-out, quantized to 16 opacity steps
 * so explosion tiles never allocate or clone per-instance materials.
 */
export function getSharedFlameFadeMaterial(
  baseMat: THREE.Material,
  baseOpacity: number,
  opacityFactor: number
): THREE.Material {
  const step = Math.max(0, Math.min(QUANTIZED_FLAME_FADE_STEPS - 1, (opacityFactor * QUANTIZED_FLAME_FADE_STEPS) | 0));
  const key = `${baseMat.uuid}_${baseOpacity.toFixed(2)}`;
  let table = flameFadeMaterialCache.get(key);
  if (!table) {
    table = new Array<THREE.Material>(QUANTIZED_FLAME_FADE_STEPS);
    flameFadeMaterialCache.set(key, table);
  }
  let mat = table[step];
  if (!mat) {
    mat = baseMat.clone();
    mat.transparent = true;
    mat.depthWrite = false;
    mat.opacity = (step / (QUANTIZED_FLAME_FADE_STEPS - 1)) * baseOpacity;
    markShared(mat);
    table[step] = mat;
  }
  return mat;
}

export function createFlameMesh(
  stateOrIsCenter: FlameState | boolean,
  dir: string,
  colorTheme?: string
): THREE.Group {
  const flameType: FlameState =
    typeof stateOrIsCenter === 'string'
      ? stateOrIsCenter
      : stateOrIsCenter
      ? 'center'
      : 'trail';

  const flameGroup = new THREE.Group();
  flameGroup.name = `explosion_${flameType}_${dir}`;

  const { outerMat, midMat, coreMat, coronaMat, plumeMat, floorMat, ringMat } = getFlameMaterials(colorTheme);

  const isElectricTheme = colorTheme === 'electric_shock' || colorTheme === 'lightning_orange';

  if (flameType === 'center') {
    const outerConduitsAndSpikes = new THREE.Mesh(flameCenterOuterGeom, outerMat);
    outerConduitsAndSpikes.name = 'centerOuterBatch';
    flameGroup.add(outerConduitsAndSpikes);

    const conduitCores = new THREE.Mesh(flameCenterConduitCoreGeom, coreMat);
    conduitCores.name = 'conduitCores';
    flameGroup.add(conduitCores);

    const blastShell = new THREE.Mesh(flameBlastSphereGeom, midMat);
    blastShell.name = 'blastShell';
    blastShell.position.set(0, 0.38, 0);
    flameGroup.add(blastShell);

    const blastAura = new THREE.Mesh(flameCenterAuraGeom, coronaMat);
    blastAura.name = 'flameAura';
    flameGroup.add(blastAura);

    for (const rotY of [Math.PI / 4, -Math.PI / 4]) {
      const plume = new THREE.Mesh(flamePlumePlaneGeom, plumeMat);
      plume.name = 'flameAura';
      plume.position.set(0, 0.56, 0);
      plume.rotation.y = rotY;
      flameGroup.add(plume);
    }

    const blastCore = new THREE.Mesh(flameStarCoreGeom, coreMat);
    blastCore.name = 'flameCore';
    blastCore.position.set(0, 0.38, 0);
    const sparkNucleus = new THREE.Mesh(flameInnerSparkGeom, coreMat);
    sparkNucleus.name = 'sparkNucleus';
    blastCore.add(sparkNucleus);
    flameGroup.add(blastCore);

    if (!isElectricTheme) {
      const floorGlow = new THREE.Mesh(flameFloorShockGeom, floorMat);
      floorGlow.name = 'floorGlow';
      floorGlow.rotation.x = -Math.PI / 2;
      floorGlow.position.set(0, 0.024, 0);
      flameGroup.add(floorGlow);
    } else {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const fleck = new THREE.Mesh(flameInnerSparkGeom, ringMat);
        fleck.name = 'sparkNucleus';
        fleck.position.set(Math.cos(ang) * 0.42, 0.14 + (i % 2) * 0.18, Math.sin(ang) * 0.42);
        fleck.scale.set(0.32, 0.55, 0.32);
        flameGroup.add(fleck);
      }
    }

  } else if (flameType === 'trail') {
    const beamGroup = new THREE.Group();
    beamGroup.name = 'beamGroup';

    const outerTube = new THREE.Mesh(flameTubeGeom, outerMat);
    outerTube.rotation.z = Math.PI / 2;
    beamGroup.add(outerTube);

    const auraTube = new THREE.Mesh(flameAuraTubeGeom, coronaMat);
    auraTube.name = 'flameAura';
    auraTube.rotation.z = Math.PI / 2;
    beamGroup.add(auraTube);

    const innerTube = new THREE.Mesh(flameCoreTubeGeom, coreMat);
    innerTube.name = 'innerTube';
    innerTube.rotation.z = Math.PI / 2;
    beamGroup.add(innerTube);

    if (!isElectricTheme) {
      for (const rx of [-0.30, 0, 0.30]) {
        const energyRing = new THREE.Mesh(flameEnergyRingGeom, ringMat);
        energyRing.name = 'energyRing';
        energyRing.rotation.y = Math.PI / 2;
        energyRing.position.set(rx, 0, 0);
        beamGroup.add(energyRing);
      }
    } else {
      for (let si = 0; si < 4; si++) {
        const rx = -0.34 + si * 0.22;
        const sideSign = si % 2 === 0 ? 1 : -1;
        const fleck = new THREE.Mesh(flameInnerSparkGeom, ringMat);
        fleck.name = 'sparkNucleus';
        fleck.position.set(rx, (si % 2) * 0.16 - 0.04, sideSign * 0.24);
        fleck.scale.set(0.28, 0.52, 0.28);
        beamGroup.add(fleck);
      }
    }

    for (let i = -2; i <= 2; i++) {
      const posX = i * 0.22;
      const tooth = new THREE.Mesh(flameSpikeGeom, midMat);
      tooth.name = 'tooth';
      tooth.scale.set(1.15, 1.3, 1.15);
      tooth.position.set(posX, 0.22, (i % 2 === 0 ? 0.08 : -0.08));
      tooth.rotation.z = -0.16;
      beamGroup.add(tooth);
    }

    beamGroup.position.set(0, 0.36, 0);

    if (dir === 'up') beamGroup.rotation.y = Math.PI / 2;
    else if (dir === 'down') beamGroup.rotation.y = -Math.PI / 2;
    else if (dir === 'left') beamGroup.rotation.y = Math.PI;
    else if (dir === 'right') beamGroup.rotation.y = 0;

    flameGroup.add(beamGroup);

  } else {
    const tipGroup = new THREE.Group();
    tipGroup.name = 'tipGroup';

    const outerTip = new THREE.Mesh(flameTipOuterGeom, outerMat);
    tipGroup.add(outerTip);

    const baseCore = new THREE.Mesh(flameTipCoreGeom, coreMat);
    baseCore.rotation.z = Math.PI / 2;
    baseCore.position.set(-0.30, 0, 0);
    tipGroup.add(baseCore);

    const bulb = new THREE.Mesh(flameBulbGeom, midMat);
    bulb.scale.set(1.15, 1.15, 1.35);
    bulb.position.set(0.02, 0, 0);
    tipGroup.add(bulb);

    const tipPlume = new THREE.Mesh(flamePlumePlaneGeom, plumeMat);
    tipPlume.name = 'flameAura';
    tipPlume.scale.set(0.75, 0.78, 1);
    tipPlume.position.set(0.12, 0.14, 0);
    tipPlume.rotation.y = Math.PI / 4;
    tipGroup.add(tipPlume);

    tipGroup.position.set(0, 0.36, 0);

    if (dir === 'right') tipGroup.rotation.y = 0;
    else if (dir === 'left') tipGroup.rotation.y = Math.PI;
    else if (dir === 'up') tipGroup.rotation.y = Math.PI / 2;
    else if (dir === 'down') tipGroup.rotation.y = -Math.PI / 2;

    flameGroup.add(tipGroup);
  }

  flameGroup.userData = { flameType, direction: dir };
  flameGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
    if (
      child !== flameGroup &&
      child.name !== 'flameCore' &&
      child.name !== 'sparkNucleus' &&
      child.name !== 'blastShell' &&
      child.name !== 'energyRing' &&
      child.name !== 'tooth' &&
      child.name !== 'innerTube'
    ) {
      child.matrixAutoUpdate = false;
      child.updateMatrix();
    }
  });

  return flameGroup;
}
