import * as THREE from 'three';
import {
  getLavaFlowTexture,
  getLavaFlowEmissiveTexture,
  getLavaFlowNormalTexture,
} from '../textureGenerator';
import { markShared } from './sharedCache';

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

/**
 * Photorealistic Textured Volcanic Lava Pool Hazard (7s duration, shared by Bastion & ground volcanoes)
 */
export function createLavaHazardMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'lava_hazard';

  const lavaTexture = getLavaFlowTexture();
  const lavaEmissive = getLavaFlowEmissiveTexture();
  const lavaNormal = getLavaFlowNormalTexture();
  const lavaMat = new THREE.MeshStandardMaterial({
    map: lavaTexture,
    emissiveMap: lavaEmissive,
    normalMap: lavaNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xffffff,
    emissive: 0xff6218,
    emissiveIntensity: 1.9,
    roughness: 0.36,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const preset = getLavaShapePreset(lavaPresetCounter++);

  // 1. Textured Molten Magma + Basalt Crust Pool Patch
  const pool = new THREE.Mesh(preset.poolGeom, lavaMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.014;
  pool.name = 'lavaFluidBed';
  group.add(pool);

  // 2. Subtle Shimmering Magma Hot-Spot Glow (Preserves full crust/vein texture readability)
  const coreDisc = new THREE.Mesh(
    preset.coreGeom,
    new THREE.MeshBasicMaterial({
      color: 0xff8a24,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  coreDisc.rotation.x = -Math.PI / 2;
  coreDisc.position.y = 0.018;
  coreDisc.name = 'lavaCore';
  group.add(coreDisc);

  // 3. Soft Outer Heat Radiation Ground Halo
  const heatRing = new THREE.Mesh(
    preset.heatGeom,
    new THREE.MeshBasicMaterial({
      color: 0xff4200,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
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
    const b = new THREE.Mesh(lavaBlisterGeom, lavaMat);
    b.position.set(bo.x, 0.012, bo.z);
    b.scale.set(bo.s, bo.s, bo.s);
    blisterGroup.add(b);
  });
  group.add(blisterGroup);

  return group;
}

// Shared Shock Hazard Geometries & Materials (Fuse Frenetic Yellow Electric Sparks)
const shockGroundRingGeom = markShared(new THREE.RingGeometry(0.14, 0.50, 24));
const shockGroundRingMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xfacc15,
  transparent: true,
  opacity: 0.55,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  depthWrite: false,
}));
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
const shockSparkGeoms = [
  markShared(new THREE.OctahedronGeometry(0.036, 0)),
  markShared(new THREE.TetrahedronGeometry(0.044)),
  markShared(new THREE.BoxGeometry(0.016, 0.11, 0.016)),
  markShared(new THREE.BoxGeometry(0.09, 0.014, 0.014)),
];
const shockSparkSharedMats = [0xfde047, 0xfacc15, 0xfef08a, 0xf59e0b, 0xffffff].map(
  (c) => markShared(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending }))
);

/**
 * 3D Electric Shock Hazard Field (5s duration, frenetic yellow sparks, Fuse immune)
 */
export function createShockHazardMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shock_hazard';

  const groundRing = new THREE.Mesh(shockGroundRingGeom, shockGroundRingMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.024;
  groundRing.name = 'groundRing';
  group.add(groundRing);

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
  const sparkCount = 20;
  for (let s = 0; s < sparkCount; s++) {
    const spark = new THREE.Mesh(
      shockSparkGeoms[s % shockSparkGeoms.length],
      shockSparkSharedMats[s % shockSparkSharedMats.length]
    );
    spark.name = `hazardSpark_${s}`;
    const a = (s * Math.PI * 2) / sparkCount;
    const r = 0.10 + (s % 5) * 0.09;
    const h = 0.06 + (s % 6) * 0.11;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;

    spark.position.set(bx, h, bz);
    spark.userData = { baseX: bx, baseY: h, baseZ: bz, phase: s * 1.73 };
    sparkGroup.add(spark);
  }
  group.add(sparkGroup);

  return group;
}

// Shared Laser & Meteor Geometries & Materials
const laserBeamGeom = markShared(new THREE.BoxGeometry(0.85, 1.15, 0.12));
const laserCoreGeom = markShared(new THREE.CylinderGeometry(0.04, 0.04, 1.18, 8));
const laserFloorGeom = markShared(new THREE.PlaneGeometry(0.9, 0.9));
const laserCoreMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffffff }));
const laserFloorMat = markShared(new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));

/**
 * 3D Blue Laser Trail Hazard (3s duration, body-height, Vektor immune)
 */
export function createLaserHazardMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'laser_hazard';

  const laserMat = new THREE.MeshBasicMaterial({
    color: 0x00d2ff,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const beam = new THREE.Mesh(laserBeamGeom, laserMat);
  beam.position.y = 0.58;
  beam.name = 'laserBeam';
  group.add(beam);

  const core = new THREE.Mesh(laserCoreGeom, laserCoreMat);
  core.position.y = 0.58;
  group.add(core);

  const floorGlow = new THREE.Mesh(laserFloorGeom, laserFloorMat);
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.02;
  group.add(floorGlow);

  return group;
}

const meteorRockGeom = markShared(new THREE.DodecahedronGeometry(0.36, 1));
const meteorTailGeom = markShared(new THREE.ConeGeometry(0.24, 1.2, 12));
const meteorRockMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
const meteorTailMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff7700, transparent: true, opacity: 0.85 }));

/**
 * 3D Falling Meteor Bomb (Nova)
 */
export function createMeteorMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'meteor';

  const rock = new THREE.Mesh(meteorRockGeom, meteorRockMat);
  rock.name = 'meteorRock';
  group.add(rock);

  const tail = new THREE.Mesh(meteorTailGeom, meteorTailMat);
  tail.rotation.x = Math.PI;
  tail.position.y = 0.65;
  group.add(tail);

  return group;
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
    sharedVolcanoShotMat = markShared(new THREE.MeshStandardMaterial({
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

  root.add(warningGroup);
  return root;
}
