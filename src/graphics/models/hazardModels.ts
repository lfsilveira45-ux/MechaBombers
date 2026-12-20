import * as THREE from 'three';
import {
  getLavaFlowTexture,
  getLavaFlowEmissiveTexture,
  getLavaFlowNormalTexture,
} from '../textureGenerator';
import { markShared } from './sharedCache';
import { createStylizedMaterial } from '../stylizedLighting';
import { attachInvertedHullOutline } from '../outlineUtils';

/**
 * Generates an organic, repicked, irregular 2D shape for realistic lava trails & pools.
 * Replaces smooth circular disks with jagged, notched, splatter contours ("rastros irregulares e repicados").
 */
function createIrregularLavaShape(baseRadius: number, seed: number): THREE.Shape {
  const shape = new THREE.Shape();
  const numPoints = 24;
  for (let i = 0; i < numPoints; i++) {
    const angle = (i * Math.PI * 2) / numPoints;
    // Multi-frequency procedural noise for organic jagged splatters
    const n1 = Math.sin(angle * 3 + seed);
    const n2 = Math.cos(angle * 5 + seed * 2.1);
    const n3 = Math.sin(angle * 8 - seed * 1.4);
    // Repique (notched bites) every few points
    const repique = (i % 5 === 0) ? -0.22 : 0.0;
    // Extended molten finger splatters
    const splatter = (i % 4 === 2) ? 0.28 : 0.0;

    const r = baseRadius * (1.0 + n1 * 0.18 + n2 * 0.12 + n3 * 0.08 + repique + splatter);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  }
  shape.closePath();
  return shape;
}

// Cached Irregular Lava Splatter ShapeGeometries (6 distinct presets -> zero runtime triangulation)
const LAVA_PRESET_COUNT = 6;
const lavaShapePresets: Array<{
  poolGeom: THREE.ShapeGeometry;
  coreGeom: THREE.ShapeGeometry;
  heatGeom: THREE.ShapeGeometry;
}> = [];

function normalizePlanarUvs<T extends THREE.BufferGeometry>(geom: T, span = 1.15): T {
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const uv = geom.attributes.uv as THREE.BufferAttribute;
  if (!pos || !uv) return geom;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, x / span + 0.5, y / span + 0.5);
  }
  uv.needsUpdate = true;
  return geom;
}

function getLavaShapePreset(idx: number) {
  if (lavaShapePresets.length === 0) {
    for (let i = 0; i < LAVA_PRESET_COUNT; i++) {
      const seed = 10 + i * 13.7;
      lavaShapePresets.push({
        poolGeom: markShared(normalizePlanarUvs(new THREE.ShapeGeometry(createIrregularLavaShape(0.49, seed)), 1.05)),
        coreGeom: markShared(normalizePlanarUvs(new THREE.ShapeGeometry(createIrregularLavaShape(0.28, seed + 0.8)), 0.7)),
        heatGeom: markShared(normalizePlanarUvs(new THREE.ShapeGeometry(createIrregularLavaShape(0.56, seed)), 1.15)),
      });
    }
  }
  return lavaShapePresets[idx % lavaShapePresets.length];
}

let lavaPresetCounter = 0;
const lavaBlisterGeom = markShared(new THREE.SphereGeometry(0.085, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));

const LAVA_LIFECYCLE_STEPS = 64;
interface LavaStepMaterials {
  bedMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial | null;
  heatMat: THREE.MeshBasicMaterial | null;
}
const lavaStepMatCache: Array<LavaStepMaterials | undefined> = new Array(LAVA_LIFECYCLE_STEPS);

export function getSharedLavaStepMaterials(progress: number): LavaStepMaterials {
  const clamped = Math.max(0, Math.min(0.9999, progress));
  const step = Math.min(LAVA_LIFECYCLE_STEPS - 1, Math.max(0, (clamped * LAVA_LIFECYCLE_STEPS) | 0));
  const cached = lavaStepMatCache[step];
  if (cached) return cached;

  const p = step / (LAVA_LIFECYCLE_STEPS - 1);
  const globalOpacity = p >= 0.8 ? Math.max(0, 1.0 - (p - 0.8) / 0.2) : 1.0;
  const isFading = globalOpacity < 0.995;

  const bedMat = createStylizedMaterial('matte', {
    map: getLavaFlowTexture(),
    emissiveMap: getLavaFlowEmissiveTexture(),
    normalMap: getLavaFlowNormalTexture(),
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xffffff,
    emissive: 0xff6218,
    emissiveIntensity: 1.9,
    roughness: 0.36,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    transparent: isFading,
    opacity: globalOpacity,
  });

  if (p < 0.45) {
    bedMat.color.setHex(0xffffff);
    bedMat.emissive.setHex(0xff6218);
    bedMat.emissiveIntensity = 1.95 * (1.0 - p * 0.45);
  } else if (p < 0.8) {
    const coolT = (p - 0.45) / 0.35;
    bedMat.color.setRGB(
      1.0 - coolT * (1.0 - 0.38),
      1.0 - coolT * (1.0 - 0.24),
      1.0 - coolT * (1.0 - 0.18)
    );
    bedMat.emissive.setRGB(
      1.0 - coolT * 0.85,
      0.35 * (1.0 - coolT),
      0.08 * (1.0 - coolT)
    );
    bedMat.emissiveIntensity = Math.max(0.05, 1.45 * (1.0 - coolT));
  } else {
    bedMat.color.setHex(0x2e1c14);
    bedMat.emissive.setHex(0x000000);
    bedMat.emissiveIntensity = 0;
  }
  markShared(bedMat);

  let coreMat: THREE.MeshBasicMaterial | null = null;
  let heatMat: THREE.MeshBasicMaterial | null = null;
  if (p < 0.45) {
    const heatAlpha = (1.0 - p / 0.45) * globalOpacity;
    coreMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0xff8a24,
        transparent: true,
        opacity: 0.34 * heatAlpha,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    heatMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0xff4200,
        transparent: true,
        opacity: 0.45 * heatAlpha,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
  }

  const entry: LavaStepMaterials = { bedMat, coreMat, heatMat };
  lavaStepMatCache[step] = entry;
  return entry;
}

/**
 * Photorealistic Textured Volcanic Lava Pool Hazard (7s duration, shared by Bastion & ground volcanoes)
 */
export function createLavaHazardMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'lava_hazard';

  const initialMats = getSharedLavaStepMaterials(0);
  const preset = getLavaShapePreset(lavaPresetCounter++);

  // 1. Textured Molten Magma + Basalt Crust Pool Patch
  const pool = new THREE.Mesh(preset.poolGeom, initialMats.bedMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.014;
  pool.name = 'lavaFluidBed';
  group.add(pool);

  // 2. Subtle Shimmering Magma Hot-Spot Glow (Preserves full crust/vein texture readability)
  const coreDisc = new THREE.Mesh(preset.coreGeom, initialMats.coreMat!);
  coreDisc.rotation.x = -Math.PI / 2;
  coreDisc.position.y = 0.018;
  coreDisc.name = 'lavaCore';
  group.add(coreDisc);

  // 3. Soft Outer Heat Radiation Ground Halo
  const heatRing = new THREE.Mesh(preset.heatGeom, initialMats.heatMat!);
  heatRing.rotation.x = -Math.PI / 2;
  heatRing.position.y = 0.006;
  heatRing.name = 'lavaHeatRing';
  group.add(heatRing);

  // 4. Bubbling Molten Magma Blisters popping across the pool
  const blisterGroup = new THREE.Group();
  blisterGroup.name = 'blisterGroup';
  const blisterOffsets = [
    { x: -0.15, z: -0.11, s: 1.0 },
    { x: 0.17, z: 0.08, s: 0.85 },
    { x: -0.03, z: 0.19, s: 0.72 },
  ];
  blisterOffsets.forEach((bo) => {
    const b = new THREE.Mesh(lavaBlisterGeom, initialMats.bedMat);
    b.position.set(bo.x, 0.012, bo.z);
    b.scale.set(bo.s, bo.s, bo.s);
    blisterGroup.add(b);
  });
  group.add(blisterGroup);

  pool.matrixAutoUpdate = false;
  pool.updateMatrix();
  coreDisc.matrixAutoUpdate = false;
  coreDisc.updateMatrix();
  heatRing.matrixAutoUpdate = false;
  heatRing.updateMatrix();
  blisterGroup.matrixAutoUpdate = false;
  blisterGroup.updateMatrix();

  return group;
}

// Shared Shock Hazard Geometries & Materials (Fuse Frenetic Yellow Electric Sparks)
const shockGroundLinesGeom = markShared((() => {
  const groundBranches: number[] = [];
  for (let b = 0; b < 12; b++) {
    const ang = (b * Math.PI * 2) / 12;
    const r1 = 0.08;
    const r2 = 0.28 + (b % 3) * 0.09;
    const r3 = 0.47 + (b % 2) * 0.05;
    const zigAng = ang + ((b % 2 === 0 ? 1 : -1) * 0.22);
    groundBranches.push(
      Math.cos(ang) * r1, 0.03, Math.sin(ang) * r1,
      Math.cos(zigAng) * r2, 0.05, Math.sin(zigAng) * r2,
      Math.cos(zigAng) * r2, 0.05, Math.sin(zigAng) * r2,
      Math.cos(ang - 0.1) * r3, 0.03, Math.sin(ang - 0.1) * r3
    );
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(groundBranches, 3));
  return g;
})());
const shockGroundLinesMat = markShared(new THREE.LineBasicMaterial({
  color: 0xfde047,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
}));
const shockBoltGeoms: THREE.BufferGeometry[] = (() => {
  const geoms: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const rootX = Math.cos(ang) * 0.38;
    const rootZ = Math.sin(ang) * 0.38;
    const points = [
      new THREE.Vector3(rootX, 0.04, rootZ),
      new THREE.Vector3(rootX * 0.65 + ((i % 2) - 0.5) * 0.16, 0.26 + (i % 3) * 0.05, rootZ * 0.65 - ((i % 2) - 0.5) * 0.16),
      new THREE.Vector3(((i % 3) - 1) * 0.09, 0.50 + (i % 2) * 0.10, (((i + 1) % 3) - 1) * 0.09),
      new THREE.Vector3(-rootX * 0.55 - ((i % 2) - 0.5) * 0.14, 0.28 + (i % 2) * 0.06, -rootZ * 0.55 + ((i % 2) - 0.5) * 0.14),
      new THREE.Vector3(-rootX * 0.92, 0.04, -rootZ * 0.92),
    ];
    geoms.push(markShared(new THREE.BufferGeometry().setFromPoints(points)));
  }
  return geoms;
})();
const shockBoltMats = [0xfde047, 0xfacc15, 0xfef08a, 0xffffff].map(
  (c) => markShared(new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending }))
);
const shockSparkDiamondGeom = markShared(new THREE.OctahedronGeometry(0.034, 0));
const shockSparkNeedleGeom = markShared(new THREE.BoxGeometry(0.015, 0.115, 0.015));
const shockSparkInstMat = markShared(
  new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
const SHOCK_SPARK_PALETTE = [0xfde047, 0xfacc15, 0xfef08a, 0xf59e0b, 0xffffff];
const SHOCK_DIAMOND_COUNT = 36;
const SHOCK_NEEDLE_COUNT = 20;

function initSparkInstancedSet(
  count: number,
  geom: THREE.BufferGeometry
): { mesh: THREE.InstancedMesh; meta: Float32Array } {
  const inst = new THREE.InstancedMesh(geom, shockSparkInstMat, count);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const meta = new Float32Array(count * 4);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();

  for (let s = 0; s < count; s++) {
    const a = (s * Math.PI * 2) / count + (s % 3) * 0.21;
    const r = 0.08 + ((s * 7) % 10) * 0.044;
    const h = 0.05 + ((s * 5) % 9) * 0.085;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const phase = s * 1.73 + (s % 4) * 0.41;

    meta[s * 4 + 0] = bx;
    meta[s * 4 + 1] = h;
    meta[s * 4 + 2] = bz;
    meta[s * 4 + 3] = phase;

    dummy.position.set(bx, h, bz);
    dummy.rotation.set(phase, phase * 1.3, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    inst.setMatrixAt(s, dummy.matrix);

    c.setHex(SHOCK_SPARK_PALETTE[s % SHOCK_SPARK_PALETTE.length]);
    inst.setColorAt(s, c);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return { mesh: inst, meta };
}

/**
 * 3D Electric Shock Hazard Field (5s duration, frenetic yellow sparks without circular rings, Fuse immune)
 */
export function createShockHazardMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shock_hazard';

  const groundLines = new THREE.LineSegments(shockGroundLinesGeom, shockGroundLinesMat);
  groundLines.name = 'groundLines';
  group.add(groundLines);

  const lightningGroup = new THREE.Group();
  lightningGroup.name = 'lightningGroup';
  for (let i = 0; i < 6; i++) {
    const boltLine = new THREE.Line(shockBoltGeoms[i], shockBoltMats[i % shockBoltMats.length]);
    boltLine.name = `lightningBolt_${i}`;
    lightningGroup.add(boltLine);
  }
  group.add(lightningGroup);

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'sparkGroup';

  const diamonds = initSparkInstancedSet(SHOCK_DIAMOND_COUNT, shockSparkDiamondGeom);
  diamonds.mesh.name = 'sparkDiamonds';
  sparkGroup.add(diamonds.mesh);

  const needles = initSparkInstancedSet(SHOCK_NEEDLE_COUNT, shockSparkNeedleGeom);
  needles.mesh.name = 'sparkNeedles';
  sparkGroup.add(needles.mesh);

  sparkGroup.userData.diamondsMeta = diamonds.meta;
  sparkGroup.userData.needlesMeta = needles.meta;
  group.add(sparkGroup);

  groundLines.matrixAutoUpdate = false;
  groundLines.updateMatrix();
  lightningGroup.matrixAutoUpdate = false;
  lightningGroup.updateMatrix();
  sparkGroup.matrixAutoUpdate = false;
  sparkGroup.updateMatrix();
  diamonds.mesh.matrixAutoUpdate = false;
  diamonds.mesh.updateMatrix();
  needles.mesh.matrixAutoUpdate = false;
  needles.mesh.updateMatrix();

  return group;
}

// Shared Laser & Meteor Geometries & Materials
const laserBeamGeom = markShared(new THREE.BoxGeometry(0.85, 1.15, 0.12));
const laserCoreGeom = markShared(new THREE.CylinderGeometry(0.04, 0.04, 1.18, 8));
const laserFloorGeom = markShared(new THREE.PlaneGeometry(0.9, 0.9));
const laserCoreMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffffff }));
const laserFloorMat = markShared(new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
const laserBeamMat = markShared(new THREE.MeshBasicMaterial({
  color: 0x00d2ff,
  transparent: true,
  opacity: 0.75,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
}));

export function getSharedLaserBeamMaterial(): THREE.MeshBasicMaterial {
  return laserBeamMat;
}

// Connected Vektor Supersonic Trail (Translucent Unified Beam + Rounded Particles)
const connectedTrailOuterGeom = markShared(new THREE.CylinderGeometry(0.24, 0.24, 1.0, 16, 1, true));
const connectedTrailMidGeom = markShared(new THREE.CylinderGeometry(0.115, 0.115, 1.0, 12));
const connectedTrailCoreGeom = markShared(new THREE.CylinderGeometry(0.036, 0.036, 1.0, 10));
const connectedTrailFloorGeom = markShared(new THREE.PlaneGeometry(0.64, 1.0));
const connectedTrailCapOuterGeom = markShared(new THREE.SphereGeometry(0.24, 14, 10));
const connectedTrailCapInnerGeom = markShared(new THREE.SphereGeometry(0.115, 10, 8));
const connectedTrailOrbGeom = markShared(new THREE.SphereGeometry(0.062, 10, 8));
const TRAIL_ORB_COUNT = 28;
const TRAIL_ORB_PALETTE = [0x00d2ff, 0x38bdf8, 0x7dd3fc, 0xe0f2fe];

export function createConnectedLaserTrailMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'connected_laser_trail';

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0x00d2ff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const midMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const floorMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    transparent: true,
    opacity: 0.30,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const orbMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const beamBody = new THREE.Group();
  beamBody.name = 'beamBody';
  beamBody.position.y = 0.56;

  const outerCyl = new THREE.Mesh(connectedTrailOuterGeom, outerMat);
  outerCyl.rotation.x = Math.PI / 2;
  outerCyl.matrixAutoUpdate = false;
  outerCyl.updateMatrix();
  beamBody.add(outerCyl);

  const midCyl = new THREE.Mesh(connectedTrailMidGeom, midMat);
  midCyl.rotation.x = Math.PI / 2;
  midCyl.matrixAutoUpdate = false;
  midCyl.updateMatrix();
  beamBody.add(midCyl);

  const coreCyl = new THREE.Mesh(connectedTrailCoreGeom, coreMat);
  coreCyl.rotation.x = Math.PI / 2;
  coreCyl.matrixAutoUpdate = false;
  coreCyl.updateMatrix();
  beamBody.add(coreCyl);

  group.add(beamBody);

  const floorRibbon = new THREE.Mesh(connectedTrailFloorGeom, floorMat);
  floorRibbon.name = 'floorRibbon';
  floorRibbon.rotation.x = -Math.PI / 2;
  floorRibbon.position.y = 0.025;
  group.add(floorRibbon);

  const startCap = new THREE.Group();
  startCap.name = 'startCap';
  startCap.position.y = 0.56;
  const sCapOuter = new THREE.Mesh(connectedTrailCapOuterGeom, outerMat);
  sCapOuter.matrixAutoUpdate = false;
  sCapOuter.updateMatrix();
  const sCapInner = new THREE.Mesh(connectedTrailCapInnerGeom, midMat);
  sCapInner.matrixAutoUpdate = false;
  sCapInner.updateMatrix();
  startCap.add(sCapOuter, sCapInner);
  group.add(startCap);

  const endCap = new THREE.Group();
  endCap.name = 'endCap';
  endCap.position.y = 0.56;
  const eCapOuter = new THREE.Mesh(connectedTrailCapOuterGeom, outerMat);
  eCapOuter.matrixAutoUpdate = false;
  eCapOuter.updateMatrix();
  const eCapInner = new THREE.Mesh(connectedTrailCapInnerGeom, midMat);
  eCapInner.matrixAutoUpdate = false;
  eCapInner.updateMatrix();
  endCap.add(eCapOuter, eCapInner);
  group.add(endCap);

  const orbInst = new THREE.InstancedMesh(connectedTrailOrbGeom, orbMat, TRAIL_ORB_COUNT);
  orbInst.name = 'trailOrbs';
  orbInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const orbMeta = new Float32Array(TRAIL_ORB_COUNT * 4);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < TRAIL_ORB_COUNT; i++) {
    const tPos = (i + 0.5) / TRAIL_ORB_COUNT - 0.5;
    const rad = 0.08 + (i % 4) * 0.065;
    const ang = i * 2.39996;
    const speed = 0.14 + (i % 5) * 0.05;
    orbMeta[i * 4 + 0] = tPos;
    orbMeta[i * 4 + 1] = rad;
    orbMeta[i * 4 + 2] = ang;
    orbMeta[i * 4 + 3] = speed;
    dummy.position.set(Math.cos(ang) * rad, 0.56 + Math.sin(ang) * rad, tPos);
    dummy.scale.setScalar(0.75 + (i % 3) * 0.28);
    dummy.updateMatrix();
    orbInst.setMatrixAt(i, dummy.matrix);
    c.setHex(TRAIL_ORB_PALETTE[i % TRAIL_ORB_PALETTE.length]);
    orbInst.setColorAt(i, c);
  }
  orbInst.instanceMatrix.needsUpdate = true;
  if (orbInst.instanceColor) orbInst.instanceColor.needsUpdate = true;
  orbInst.matrixAutoUpdate = false;
  orbInst.updateMatrix();
  group.add(orbInst);

  group.userData.trailParts = {
    beamBody,
    floorRibbon,
    startCap,
    endCap,
    orbInst,
    orbMeta,
    outerMat,
    midMat,
    coreMat,
    floorMat,
    orbMat,
  };

  return group;
}

/**
 * 3D Blue Laser Trail Hazard (3s duration, body-height, Vektor immune)
 */
export function createLaserHazardMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'laser_hazard';

  const beam = new THREE.Mesh(laserBeamGeom, laserBeamMat);
  beam.position.y = 0.58;
  beam.name = 'laserBeam';
  beam.matrixAutoUpdate = false;
  beam.updateMatrix();
  group.add(beam);

  const core = new THREE.Mesh(laserCoreGeom, laserCoreMat);
  core.position.y = 0.58;
  core.matrixAutoUpdate = false;
  core.updateMatrix();
  group.add(core);

  const floorGlow = new THREE.Mesh(laserFloorGeom, laserFloorMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.02;
  floorGlow.matrixAutoUpdate = false;
  floorGlow.updateMatrix();
  group.add(floorGlow);

  return group;
}

// Nova Solar Mecha Missile (Pearl White, Crimson Red, Solar Gold & Incandescent Core)
const novaMissileNoseGeom = markShared(new THREE.ConeGeometry(0.175, 0.36, 12));
const novaMissileRingGeom = markShared(new THREE.CylinderGeometry(0.185, 0.185, 0.055, 12));
const novaMissileBodyGeom = markShared(new THREE.CylinderGeometry(0.165, 0.182, 0.44, 12));
const novaMissileCoreGeom = markShared(new THREE.CylinderGeometry(0.180, 0.180, 0.088, 12));
const novaMissileNozzleGeom = markShared(new THREE.CylinderGeometry(0.118, 0.158, 0.12, 12));
const novaMissileFinGeom = markShared((() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.14);
  shape.lineTo(0.19, 0.08);
  shape.lineTo(0.17, 0.21);
  shape.lineTo(0, 0.15);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  g.translate(0, 0, -0.011);
  g.computeVertexNormals();
  return g;
})());
const novaMissileFinAccentGeom = markShared(new THREE.BoxGeometry(0.036, 0.14, 0.03));
const novaMissilePlumeOuterGeom = markShared(new THREE.ConeGeometry(0.165, 0.92, 12));
const novaMissilePlumeCoreGeom = markShared(new THREE.ConeGeometry(0.088, 0.56, 10));
const novaReticleOuterGeom = markShared(new THREE.RingGeometry(0.45, 0.62, 28));
const novaReticleInnerGeom = markShared(new THREE.RingGeometry(0.20, 0.30, 24));
const novaReticleDiscGeom = markShared(new THREE.CircleGeometry(0.32, 24));
const novaReticleCrossGeom = markShared(new THREE.BoxGeometry(0.54, 0.012, 0.065));

const novaMissileWhiteMat = markShared(createStylizedMaterial('painted_armor', {
  color: 0xf8fafc,
  roughness: 0.18,
  metalness: 0.24,
}));
const novaMissileCrimsonMat = markShared(createStylizedMaterial('painted_armor', {
  color: 0xdc2626,
  roughness: 0.20,
  metalness: 0.42,
}));
const novaMissileGoldMat = markShared(createStylizedMaterial('chrome_gold', {
  color: 0xfacc15,
  roughness: 0.16,
  metalness: 0.88,
}));
const novaMissileDarkMetalMat = markShared(createStylizedMaterial('metal', {
  color: 0x1e293b,
  roughness: 0.36,
  metalness: 0.78,
}));
const novaMissileSolarCoreMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xffaa00,
}));
const novaMissilePlumeOuterMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xff4d1a,
  transparent: true,
  opacity: 0.86,
  depthWrite: false,
}));
const novaMissilePlumeCoreMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xfef08a,
  transparent: true,
  opacity: 0.96,
  depthWrite: false,
}));
const novaReticleCrimsonMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xff1e1e,
  transparent: true,
  opacity: 0.9,
  side: THREE.DoubleSide,
  depthWrite: false,
}));
const novaReticleInnerRedMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xff3b30,
  transparent: true,
  opacity: 0.72,
  side: THREE.DoubleSide,
  depthWrite: false,
}));

let novaMissileTemplate: THREE.Group | null = null;

function buildNovaMissileTemplate(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'meteor';

  const missileBody = new THREE.Group();
  missileBody.name = 'meteorRock';

  // 1. Crimson Warhead Cone pointing straight down (-Y)
  const nose = new THREE.Mesh(novaMissileNoseGeom, novaMissileCrimsonMat);
  nose.rotation.x = Math.PI;
  nose.position.y = -0.34;
  missileBody.add(nose);

  // 2. Solar Gold Forward Collar Ring
  const frontCollar = new THREE.Mesh(novaMissileRingGeom, novaMissileGoldMat);
  frontCollar.position.y = -0.14;
  missileBody.add(frontCollar);

  // 3. Pearl White Armored Fuselage
  const fuselage = new THREE.Mesh(novaMissileBodyGeom, novaMissileWhiteMat);
  fuselage.position.y = 0.11;
  missileBody.add(fuselage);

  // 4. Incandescent Solar Plasma Band + Aft Gold Ring
  const solarCoreGlow = new THREE.Mesh(novaMissileCoreGeom, novaMissileSolarCoreMat);
  solarCoreGlow.name = 'solarCoreGlow';
  solarCoreGlow.position.y = 0.08;
  missileBody.add(solarCoreGlow);

  const aftCollar = new THREE.Mesh(novaMissileRingGeom, novaMissileGoldMat);
  aftCollar.scale.set(0.92, 0.82, 0.92);
  aftCollar.position.y = 0.31;
  missileBody.add(aftCollar);

  // 5. Four Swept Crimson Delta Stabilizer Fins with Gold Leading Stripes
  for (let i = 0; i < 4; i++) {
    const finHolder = new THREE.Group();
    finHolder.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;

    const fin = new THREE.Mesh(novaMissileFinGeom, novaMissileCrimsonMat);
    fin.position.set(0.155, 0.22, 0);
    finHolder.add(fin);

    const finStripe = new THREE.Mesh(novaMissileFinAccentGeom, novaMissileGoldMat);
    finStripe.position.set(0.30, 0.28, 0);
    finStripe.rotation.z = 0.32;
    finHolder.add(finStripe);

    missileBody.add(finHolder);
  }

  // 6. Dark Titanium Thruster Nozzle Bell
  const nozzle = new THREE.Mesh(novaMissileNozzleGeom, novaMissileDarkMetalMat);
  nozzle.position.y = 0.39;
  missileBody.add(nozzle);

  // Attach crisp toon silhouette around solid missile parts (*Glow parts skipped automatically)
  attachInvertedHullOutline(missileBody, 1.045, 0x05050b);

  // 7. Double-Layer Rocket Exhaust Plume shooting upward (+Y)
  const plumeGroup = new THREE.Group();
  plumeGroup.name = 'missilePlume';
  plumeGroup.position.y = 0.44;

  const outerPlume = new THREE.Mesh(novaMissilePlumeOuterGeom, novaMissilePlumeOuterMat);
  outerPlume.name = 'outerPlumeGlow';
  outerPlume.position.y = 0.44;
  plumeGroup.add(outerPlume);

  const innerPlume = new THREE.Mesh(novaMissilePlumeCoreGeom, novaMissilePlumeCoreMat);
  innerPlume.name = 'innerPlumeGlow';
  innerPlume.position.y = 0.27;
  plumeGroup.add(innerPlume);

  missileBody.add(plumeGroup);

  group.add(missileBody);

  // 8. Ground Target Impact Reticle (bright flashing red landing indicator kept flat on arena floor by syncMeteors)
  const reticleGroup = new THREE.Group();
  reticleGroup.name = 'meteorTargetReticle';

  const outerRet = new THREE.Mesh(novaReticleOuterGeom, novaReticleCrimsonMat);
  outerRet.name = 'reticleOuterRing';
  outerRet.rotation.x = -Math.PI / 2;
  reticleGroup.add(outerRet);

  const innerRet = new THREE.Mesh(novaReticleInnerGeom, novaReticleCrimsonMat);
  innerRet.name = 'reticleInnerRing';
  innerRet.rotation.x = -Math.PI / 2;
  innerRet.position.y = 0.004;
  reticleGroup.add(innerRet);

  const coreDisc = new THREE.Mesh(novaReticleDiscGeom, novaReticleInnerRedMat);
  coreDisc.name = 'reticleDangerDisc';
  coreDisc.rotation.x = -Math.PI / 2;
  coreDisc.position.y = 0.002;
  reticleGroup.add(coreDisc);

  const crossH = new THREE.Mesh(novaReticleCrossGeom, novaReticleCrimsonMat);
  crossH.name = 'reticleCrossH';
  crossH.position.y = 0.005;
  reticleGroup.add(crossH);

  const crossV = new THREE.Mesh(novaReticleCrossGeom, novaReticleCrimsonMat);
  crossV.name = 'reticleCrossV';
  crossV.rotation.y = Math.PI / 2;
  crossV.position.y = 0.005;
  reticleGroup.add(crossV);

  group.add(reticleGroup);

  group.traverse((obj) => {
    if (
      obj !== group &&
      obj !== missileBody &&
      obj !== plumeGroup &&
      obj !== reticleGroup
    ) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return group;
}

const novaReticleOuterOnMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xff1e1e,
  transparent: true,
  opacity: 0.96,
  side: THREE.DoubleSide,
  depthWrite: false,
}));
const novaReticleOuterOffMat = markShared(new THREE.MeshBasicMaterial({
  color: 0x991b1b,
  transparent: true,
  opacity: 0.16,
  side: THREE.DoubleSide,
  depthWrite: false,
}));

export function getSharedMeteorOuterReticleMats() {
  return { on: novaReticleOuterOnMat, off: novaReticleOuterOffMat };
}

/**
 * 3D Nova Solar Mecha Missile (white hull, crimson warhead & delta fins, solar gold trim & glowing core)
 */
export function createMeteorMesh(): THREE.Group {
  if (!novaMissileTemplate) {
    novaMissileTemplate = buildNovaMissileTemplate();
  }
  const clone = novaMissileTemplate.clone();
  const reticle = clone.getObjectByName('meteorTargetReticle');
  if (reticle) {
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = reticle.getObjectByName('reticleOuterRing') as THREE.Mesh | undefined;
    const innerRing = reticle.getObjectByName('reticleInnerRing') as THREE.Mesh | undefined;
    const dangerDisc = reticle.getObjectByName('reticleDangerDisc') as THREE.Mesh | undefined;
    const crossH = reticle.getObjectByName('reticleCrossH') as THREE.Mesh | undefined;
    const crossV = reticle.getObjectByName('reticleCrossV') as THREE.Mesh | undefined;
    if (outerRing) outerRing.material = novaReticleOuterOnMat;
    if (innerRing) innerRing.material = novaReticleOuterOnMat;
    if (crossH) crossH.material = novaReticleOuterOnMat;
    if (crossV) crossV.material = novaReticleOuterOnMat;
    if (dangerDisc) dangerDisc.material = innerMat;
    reticle.userData.outerMeshes = [outerRing, innerRing, crossH, crossV].filter(Boolean);
    reticle.userData.innerMat = innerMat;
  }
  return clone;
}

// Shared Erupting Volcano Lava Projectile Geometries & Materials (Zero-GC pooling)
const volcanoShotGlobGeom = markShared((() => {
  const g = new THREE.IcosahedronGeometry(0.24, 1);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 0.86 + Math.abs(Math.sin(x * 13.7 + y * 9.1 + z * 11.3)) * 0.28;
    pos.setXYZ(i, x * bump, y * bump * 1.12, z * bump);
  }
  g.computeVertexNormals();
  return g;
})());
const volcanoShotCoronaGeom = markShared(new THREE.SphereGeometry(0.32, 12, 10));
const volcanoShotWarningRingGeom = markShared(new THREE.RingGeometry(0.26, 0.44, 24));
const volcanoShotWarningCoreGeom = markShared(new THREE.CircleGeometry(0.20, 18));

let sharedVolcanoShotMat: THREE.MeshStandardMaterial | null = null;
function getVolcanoShotMat() {
  if (!sharedVolcanoShotMat) {
    sharedVolcanoShotMat = markShared(createStylizedMaterial('matte', {
      map: getLavaFlowTexture(),
      emissiveMap: getLavaFlowEmissiveTexture(),
      normalMap: getLavaFlowNormalTexture(),
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xffffff,
      emissive: 0xff6218,
      emissiveIntensity: 2.15,
      roughness: 0.34,
      metalness: 0.14,
    }));
  }
  return sharedVolcanoShotMat;
}

const volcanoShotCoronaMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xff4800,
  transparent: true,
  opacity: 0.38,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
const volcanoShotWarningMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xff4400,
  transparent: true,
  opacity: 0.72,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  depthWrite: false,
}));

/**
 * 3D Molten Textured Lava Glob Spat by Ground Volcanoes + Ground Target Warning Indicator
 */
export function createVolcanoLavaShotMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'volcano_lava_shot';

  const globGroup = new THREE.Group();
  globGroup.name = 'lavaGlob';

  const moltenGlob = new THREE.Mesh(volcanoShotGlobGeom, getVolcanoShotMat());
  globGroup.add(moltenGlob);

  const corona = new THREE.Mesh(volcanoShotCoronaGeom, volcanoShotCoronaMat);
  corona.name = 'lavaCorona';
  globGroup.add(corona);

  root.add(globGroup);

  const warningGroup = new THREE.Group();
  warningGroup.name = 'targetWarning';

  const outerRing = new THREE.Mesh(volcanoShotWarningRingGeom, volcanoShotWarningMat);
  outerRing.rotation.x = -Math.PI / 2;
  warningGroup.add(outerRing);

  const innerDot = new THREE.Mesh(volcanoShotWarningCoreGeom, volcanoShotWarningMat);
  innerDot.rotation.x = -Math.PI / 2;
  warningGroup.add(innerDot);

  moltenGlob.matrixAutoUpdate = false;
  moltenGlob.updateMatrix();
  corona.matrixAutoUpdate = false;
  corona.updateMatrix();
  outerRing.matrixAutoUpdate = false;
  outerRing.updateMatrix();
  innerDot.matrixAutoUpdate = false;
  innerDot.updateMatrix();

  root.add(warningGroup);
  return root;
}
