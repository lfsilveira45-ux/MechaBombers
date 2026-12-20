import * as THREE from 'three';
import { PowerUpType } from '../../game/types';
import { getRoboticEggTexture } from '../textureGenerator';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import {
  markShared,
  medSphereGeom,
  lowSphereGeom,
  lowCylinderGeom,
} from './sharedCache';
import { createRubberBombMesh } from './bombModels';
import {
  createStylizedMaterial,
  consolidateSolidMaterialsForBatching,
  cleanupMergedVertexClones,
} from '../stylizedLighting';
import {
  createLoftedTubeGeometry,
  createSuperellipsoidGeometry,
  createSculptedHeartGeometry,
  createLatheProfile,
  createBeveledExtrude,
  createSmoothSkullHeadGeometry,
  createSculptedBoneGeometry,
} from './sculptUtils';

// ---------------------------------------------------------------------------
// SHARED MATERIALS & BASE PAD RESOURCES
// ---------------------------------------------------------------------------

const itemDarkPadGeom = markShared(new THREE.CircleGeometry(0.42, 24));
const itemDarkPadMat = markShared(
  new THREE.MeshBasicMaterial({
    color: 0x081020,
    side: THREE.DoubleSide,
  })
);
const itemFloorRingGeom = markShared(new THREE.RingGeometry(0.31, 0.44, 24));
const itemInnerGlowRingGeom = markShared(new THREE.RingGeometry(0.14, 0.22, 20));
const itemAuraMatCache = new Map<number, THREE.MeshBasicMaterial>();
function getItemAuraMat(color: number, opacity = 0.94): THREE.MeshBasicMaterial {
  const key = color * 100 + Math.round(opacity * 100);
  let mat = itemAuraMatCache.get(key);
  if (!mat) {
    mat = markShared(
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
      })
    );
    itemAuraMatCache.set(key, mat);
  }
  return mat;
}

const sharedGoldMetalMat = markShared(
  createStylizedMaterial('chrome_gold', { color: 0xfacc15, metalness: 0.88, roughness: 0.16 })
);
const sharedBrassMetalMat = markShared(
  createStylizedMaterial('chrome_gold', { color: 0xf59e0b, metalness: 0.88, roughness: 0.18 })
);
const sharedWhiteArmorMat = markShared(
  createStylizedMaterial('painted_armor', { color: 0xf8fafc, roughness: 0.22, metalness: 0.08 })
);
const sharedDarkMetalMat = markShared(
  createStylizedMaterial('metal', { color: 0x1e293b, metalness: 0.82, roughness: 0.28 })
);
const sharedSilverMetalMat = markShared(
  createStylizedMaterial('chrome_gold', { color: 0xcbd5e1, metalness: 0.84, roughness: 0.18 })
);

// ---------------------------------------------------------------------------
// 1. SPEED-UP: TURBO INLINE SKATE (Sculpted Boot, Cuff, Wing Crest, Chassis & 4 Lathe Wheels)
// ---------------------------------------------------------------------------

const skateBootShellGeom = markShared((() => {
  const pts = [
    new THREE.Vector3(0, -0.025, 0.21), // Toe tip
    new THREE.Vector3(0, -0.015, 0.11), // Forefoot / vamp
    new THREE.Vector3(0, 0.035, 0.0),   // Instep arch
    new THREE.Vector3(0, 0.065, -0.10), // Heel / ankle bend
    new THREE.Vector3(0, 0.185, -0.12), // Upper ankle shaft
  ];
  return createLoftedTubeGeometry(
    pts,
    (t) => {
      if (t < 0.25) return THREE.MathUtils.lerp(0.062, 0.095, t / 0.25);
      if (t < 0.65) return THREE.MathUtils.lerp(0.095, 0.105, (t - 0.25) / 0.4);
      return THREE.MathUtils.lerp(0.105, 0.086, (t - 0.65) / 0.35);
    },
    22,
    16,
    {
      capStart: true,
      capEnd: true,
      domeStart: 0.04,
      domeEnd: 0.015,
      crossSectionFn: (t, theta) => {
        // Flatten sole bottom, round top instep arch, slightly narrower width than height on forefoot
        const sinT = Math.sin(theta);
        const flatBottom = sinT < -0.2 ? 0.84 : 1.0;
        const widthFactor = t < 0.65 ? 0.86 : 0.94;
        const heightFactor = t < 0.5 ? 0.72 * flatBottom : 0.96;
        return { rScaleX: widthFactor, rScaleY: heightFactor };
      },
    }
  );
})());

const skateOutsoleGeom = markShared((() => {
  const s = new THREE.Shape();
  s.moveTo(-0.18, -0.018);
  s.lineTo(0.20, -0.018);
  s.quadraticCurveTo(0.23, -0.004, 0.22, 0.016);
  s.lineTo(-0.16, 0.018);
  s.quadraticCurveTo(-0.20, 0.004, -0.18, -0.018);
  const g = createBeveledExtrude(s, 0.15, { bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
  g.rotateY(-Math.PI / 2);
  return g;
})());

const skateAnkleCuffGeom = markShared(
  createLatheProfile(
    [
      [0.088, -0.055],
      [0.105, -0.050],
      [0.112, 0.0],
      [0.118, 0.055],
      [0.108, 0.068],
      [0.088, 0.065],
      [0.088, -0.055],
    ],
    18,
    -Math.PI * 0.72,
    Math.PI * 1.44
  )
);

const skateStrapGeom = markShared((() => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.095, 0, -0.02),
    new THREE.Vector3(-0.108, 0, 0.045),
    new THREE.Vector3(0, 0, 0.095),
    new THREE.Vector3(0.108, 0, 0.045),
    new THREE.Vector3(0.095, 0, -0.02),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.014, 8, false);
})());

const skateChassisGeom = markShared((() => {
  // Side-profile machined aluminum skate frame with weight-relief arch
  const s = new THREE.Shape();
  s.moveTo(-0.17, 0.025);
  s.lineTo(0.18, 0.025);
  s.lineTo(0.20, -0.015);
  s.lineTo(0.15, -0.042);
  s.lineTo(0.08, -0.020);
  s.lineTo(-0.08, -0.020);
  s.lineTo(-0.15, -0.042);
  s.lineTo(-0.19, -0.015);
  s.closePath();
  const g = createBeveledExtrude(s, 0.072, { bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 });
  g.rotateY(-Math.PI / 2);
  return g;
})());

const skateWheelTireGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0.024, -0.019],
      [0.046, -0.019],
      [0.058, -0.008],
      [0.058, 0.008],
      [0.046, 0.019],
      [0.024, 0.019],
      [0.024, -0.019],
    ],
    18
  );
  g.rotateZ(Math.PI / 2);
  return g;
})());

const skateWheelHubGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0, -0.022],
      [0.028, -0.022],
      [0.032, -0.010],
      [0.032, 0.010],
      [0.028, 0.022],
      [0, 0.022],
    ],
    14
  );
  g.rotateZ(Math.PI / 2);
  return g;
})());

const skateWingGeom = markShared((() => {
  // Swept 3-feather lightning wing pointing BACKWARD (-X before rotateY(-PI/2) => -Z rear)
  const s = new THREE.Shape();
  s.moveTo(0.02, 0.0);
  s.lineTo(-0.08, 0.006);
  s.lineTo(-0.055, 0.028);
  s.lineTo(-0.145, 0.048);
  s.lineTo(-0.085, 0.066);
  s.lineTo(-0.175, 0.105);
  s.lineTo(-0.055, 0.088);
  s.lineTo(0.015, 0.042);
  s.closePath();
  const g = createBeveledExtrude(s, 0.012, { bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
  // rotateY(-PI/2) maps -X -> -Z (heel/rear of skate) matching skateOutsoleGeom & skateChassisGeom
  g.rotateY(-Math.PI / 2);
  return g;
})());

const skateJetNozzleGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0.016, -0.035],
      [0.036, -0.030],
      [0.042, 0.0],
      [0.032, 0.035],
      [0, 0.035],
    ],
    14
  );
  g.rotateX(Math.PI / 2);
  return g;
})());

const speedSkateMat = markShared(
  createStylizedMaterial('painted_armor', { color: 0x0ea5e9, roughness: 0.22, metalness: 0.28 })
);
const speedWheelMat = markShared(
  createStylizedMaterial('gloss_candy', { color: 0xfacc15, roughness: 0.22, metalness: 0.16 })
);
const speedFlameGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

function buildSpeedUpMesh(): THREE.Group {
  const skate = new THREE.Group();
  skate.scale.setScalar(1.06);
  skate.rotation.set(0, 0.56, 0);

  const boot = new THREE.Mesh(skateBootShellGeom, speedSkateMat);
  boot.position.set(0, 0.05, 0);
  skate.add(boot);

  const outsole = new THREE.Mesh(skateOutsoleGeom, sharedDarkMetalMat);
  outsole.position.set(0, 0.0, 0.01);
  skate.add(outsole);

  const cuff = new THREE.Mesh(skateAnkleCuffGeom, sharedWhiteArmorMat);
  cuff.position.set(0, 0.19, -0.115);
  cuff.rotation.y = Math.PI;
  skate.add(cuff);

  for (const sy of [0.145, 0.215]) {
    const strap = new THREE.Mesh(skateStrapGeom, sharedGoldMetalMat);
    strap.position.set(0, sy, -0.115);
    skate.add(strap);
  }

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(skateWingGeom, sharedGoldMetalMat);
    wing.position.set(side * 0.102, 0.145, -0.065);
    wing.rotation.y = side * -0.10;
    skate.add(wing);
  }

  const chassis = new THREE.Mesh(skateChassisGeom, sharedSilverMetalMat);
  chassis.position.set(0, -0.035, 0.01);
  skate.add(chassis);

  const wheelZs = [-0.145, -0.048, 0.048, 0.145];
  for (const wz of wheelZs) {
    const tire = new THREE.Mesh(skateWheelTireGeom, speedWheelMat);
    tire.position.set(0, -0.085, wz);
    skate.add(tire);

    const hub = new THREE.Mesh(skateWheelHubGeom, sharedSilverMetalMat);
    hub.position.set(0, -0.085, wz);
    skate.add(hub);
  }

  // Rear turbo booster jet nozzle
  const jet = new THREE.Mesh(skateJetNozzleGeom, sharedDarkMetalMat);
  jet.position.set(0, 0.065, -0.19);
  skate.add(jet);

  const jetGlow = new THREE.Mesh(lowSphereGeom, speedFlameGlowMat);
  jetGlow.name = 'thrusterGlow';
  jetGlow.scale.set(0.028, 0.028, 0.045);
  jetGlow.position.set(0, 0.065, -0.225);
  skate.add(jetGlow);

  return skate;
}

// ---------------------------------------------------------------------------
// 2. FIRE-UP: SCULPTED VOLUMETRIC FLAMES + CRUCIBLE HEARTH
// ---------------------------------------------------------------------------

function makeFlameTongueGeom(
  points: THREE.Vector3[],
  baseR: number,
  twistTurns: number,
  finStrength = 0.28
): THREE.BufferGeometry {
  return createLoftedTubeGeometry(
    points,
    (t) => baseR * Math.sin(Math.pow(t, 0.45) * Math.PI * 0.88 + 0.2) * Math.pow(1 - t * 0.92, 0.72),
    20,
    12,
    {
      capStart: true,
      capEnd: true,
      domeStart: baseR * 0.3,
      domeEnd: baseR * 0.6,
      twistFn: (t) => t * twistTurns * Math.PI * 2,
      crossSectionFn: (_t, theta) => {
        // Almond / flame-blade cross-section with crisp side ridges
        const fin = 1.0 + finStrength * Math.cos(theta * 2);
        return { rScaleX: fin * 1.15, rScaleY: 0.72 };
      },
    }
  );
}

const fireHearthGeom = markShared(
  createLatheProfile(
    [
      [0, -0.055],
      [0.145, -0.055],
      [0.195, -0.028],
      [0.215, 0.0],
      [0.195, 0.020],
      [0.155, 0.014],
      [0.125, -0.025],
      [0, -0.030],
    ],
    22
  )
);

const fireCoreTongueGeom = markShared(
  makeFlameTongueGeom(
    [
      new THREE.Vector3(0, -0.02, 0),
      new THREE.Vector3(0.015, 0.08, 0.01),
      new THREE.Vector3(-0.018, 0.20, -0.015),
      new THREE.Vector3(0.008, 0.33, 0.008),
    ],
    0.095,
    0.25,
    0.22
  )
);

const fireMainTongueGeom = markShared(
  makeFlameTongueGeom(
    [
      new THREE.Vector3(0, -0.03, 0),
      new THREE.Vector3(-0.025, 0.11, 0.025),
      new THREE.Vector3(0.035, 0.26, -0.02),
      new THREE.Vector3(-0.015, 0.42, -0.03),
      new THREE.Vector3(0.02, 0.50, 0.0),
    ],
    0.135,
    0.38,
    0.32
  )
);

const fireOuterTongueGeomA = markShared(
  makeFlameTongueGeom(
    [
      new THREE.Vector3(0.08, -0.02, 0.04),
      new THREE.Vector3(0.115, 0.09, 0.055),
      new THREE.Vector3(0.065, 0.22, 0.015),
      new THREE.Vector3(0.095, 0.35, -0.025),
    ],
    0.085,
    0.3,
    0.35
  )
);

const fireOuterTongueGeomB = markShared(
  makeFlameTongueGeom(
    [
      new THREE.Vector3(-0.08, -0.02, 0.03),
      new THREE.Vector3(-0.125, 0.08, 0.04),
      new THREE.Vector3(-0.08, 0.20, -0.02),
      new THREE.Vector3(-0.105, 0.31, 0.01),
    ],
    0.082,
    -0.32,
    0.35
  )
);

const fireEmberDropGeom = markShared(
  createLatheProfile(
    [
      [0, -0.018],
      [0.016, -0.010],
      [0.015, 0.004],
      [0.007, 0.024],
      [0, 0.036],
    ],
    10
  )
);

const fireCoreMat = markShared(
  createStylizedMaterial('gloss_candy', {
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  })
);
const fireYellowFlameMat = markShared(
  createStylizedMaterial('gloss_candy', {
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.35,
    roughness: 0.24,
  })
);
const fireOrangeFlameMat = markShared(
  createStylizedMaterial('gloss_candy', {
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.05,
    roughness: 0.28,
  })
);
const fireScarletFlameMat = markShared(
  createStylizedMaterial('gloss_candy', {
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.85,
    roughness: 0.34,
  })
);
const fireEmberMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

function buildRealisticFireMesh(): THREE.Group {
  const fireGroup = new THREE.Group();
  fireGroup.name = 'realistic_fire';
  fireGroup.position.y = -0.14;
  fireGroup.scale.setScalar(1.04);

  const hearth = new THREE.Mesh(fireHearthGeom, sharedDarkMetalMat);
  fireGroup.add(hearth);

  const magmaPool = new THREE.Mesh(lowSphereGeom, fireCoreMat);
  magmaPool.name = 'magmaPoolGlow';
  magmaPool.scale.set(0.14, 0.032, 0.14);
  magmaPool.position.y = -0.015;
  fireGroup.add(magmaPool);

  const coreTongue = new THREE.Mesh(fireCoreTongueGeom, fireCoreMat);
  coreTongue.name = 'coreFlameGlow';
  fireGroup.add(coreTongue);

  const mainTongue = new THREE.Mesh(fireMainTongueGeom, fireYellowFlameMat);
  fireGroup.add(mainTongue);

  const sideAngles = [0, 2.05, 4.18];
  for (let i = 0; i < sideAngles.length; i++) {
    const tA = new THREE.Mesh(
      i % 2 === 0 ? fireOuterTongueGeomA : fireOuterTongueGeomB,
      i === 0 ? fireOrangeFlameMat : fireScarletFlameMat
    );
    tA.rotation.y = sideAngles[i];
    tA.scale.setScalar(0.95 - i * 0.06);
    fireGroup.add(tA);
  }

  const emberCoords: Array<[number, number, number, number]> = [
    [0.12, 0.39, 0.06, 1.05],
    [-0.11, 0.35, -0.05, 0.9],
    [0.04, 0.50, -0.04, 0.85],
    [-0.07, 0.44, 0.08, 0.95],
  ];
  for (const [ex, ey, ez, sc] of emberCoords) {
    const ember = new THREE.Mesh(fireEmberDropGeom, fireEmberMat);
    ember.name = 'emberGlow';
    ember.position.set(ex, ey, ez);
    ember.scale.setScalar(sc);
    fireGroup.add(ember);
  }

  return fireGroup;
}

// ---------------------------------------------------------------------------
// 3. BOMB-UP: MACHINED SPHERE BOMB (Grooved Shell, Gauge, Brass Neck, Curved Tube Fuse)
// ---------------------------------------------------------------------------

const bombUpShellGeom = markShared((() => {
  const pts: Array<[number, number]> = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const phi = (i / steps - 0.5) * Math.PI;
    const eqGroove = -Math.exp(-Math.pow(phi / 0.12, 2)) * 0.022;
    const r = Math.max(0, 0.258 * Math.cos(phi) + eqGroove);
    const y = 0.252 * Math.sin(phi);
    pts.push([r, y]);
  }
  return createLatheProfile(pts, 28);
})());

const bombUpCollarGeom = markShared(
  createLatheProfile(
    [
      [0, -0.03],
      [0.112, -0.03],
      [0.118, -0.006],
      [0.092, 0.006],
      [0.098, 0.042],
      [0.112, 0.052],
      [0.112, 0.076],
      [0.068, 0.086],
      [0, 0.080],
    ],
    22
  )
);

const bombUpRivetGeom = markShared(
  createLatheProfile(
    [
      [0, 0],
      [0.022, 0],
      [0.020, 0.012],
      [0.010, 0.020],
      [0, 0.022],
    ],
    10
  )
);

const bombUpGaugeBezelGeom = markShared(
  createLatheProfile(
    [
      [0.042, -0.01],
      [0.074, -0.01],
      [0.078, 0.012],
      [0.058, 0.022],
      [0.046, 0.018],
      [0.046, 0.002],
    ],
    18
  )
);

const bombUpFuseTubeGeom = markShared((() => {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.30, 0),
    new THREE.Vector3(0.018, 0.365, 0.012),
    new THREE.Vector3(0.068, 0.405, 0.025),
    new THREE.Vector3(0.115, 0.388, -0.008),
  ]);
  return new THREE.TubeGeometry(curve, 16, 0.016, 8, false);
})());

const starBurstGeom = markShared((() => {
  const s = new THREE.Shape();
  const points = 6;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 0.068 : 0.024;
    const a = (i / (points * 2)) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return createBeveledExtrude(s, 0.016, { bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2 });
})());

const bombUpEquatorGeom = markShared(new THREE.TorusGeometry(0.248, 0.020, 8, 24));
const bombUpBodyMat = markShared(
  createStylizedMaterial('painted_armor', { color: 0x3b4963, metalness: 0.52, roughness: 0.22 })
);
const bombUpCyanBandMat = markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
const bombUpCordMat = markShared(createStylizedMaterial('matte', { color: 0xd97706, roughness: 0.78 }));
const bombUpSparkMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

function buildBombUpMesh(): THREE.Group {
  const g = new THREE.Group();

  const shell = new THREE.Mesh(bombUpShellGeom, bombUpBodyMat);
  g.add(shell);

  const equator = new THREE.Mesh(bombUpEquatorGeom, bombUpCyanBandMat);
  equator.name = 'bombBandGlow';
  equator.rotation.x = Math.PI / 2;
  g.add(equator);

  // 8 machined gold hex rivets flanking upper equator
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI * 2) / 8 + Math.PI / 8;
    const dir = new THREE.Vector3(Math.cos(ang) * 0.94, 0.34, Math.sin(ang) * 0.94).normalize();
    const rivet = new THREE.Mesh(bombUpRivetGeom, sharedBrassMetalMat);
    rivet.position.copy(dir).multiplyScalar(0.248);
    rivet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(rivet);
  }

  // Front circular pressure-charge gauge bezel + glowing dial
  const bezel = new THREE.Mesh(bombUpGaugeBezelGeom, sharedBrassMetalMat);
  bezel.rotation.x = Math.PI / 2 - 0.35;
  bezel.position.set(0, 0.085, 0.232);
  g.add(bezel);

  const dialGlow = new THREE.Mesh(lowSphereGeom, bombUpCyanBandMat);
  dialGlow.name = 'gaugeDialGlow';
  dialGlow.scale.set(0.046, 0.046, 0.015);
  dialGlow.rotation.x = -0.35;
  dialGlow.position.set(0, 0.09, 0.24);
  g.add(dialGlow);

  const collar = new THREE.Mesh(bombUpCollarGeom, sharedBrassMetalMat);
  collar.position.set(0, 0.235, 0);
  g.add(collar);

  const fuse = new THREE.Mesh(bombUpFuseTubeGeom, bombUpCordMat);
  g.add(fuse);

  const spark1 = new THREE.Mesh(starBurstGeom, bombUpSparkMat);
  spark1.name = 'sparkGlowA';
  spark1.position.set(0.115, 0.388, -0.008);
  g.add(spark1);

  const spark2 = new THREE.Mesh(starBurstGeom, bombUpSparkMat);
  spark2.name = 'sparkGlowB';
  spark2.position.set(0.115, 0.388, -0.008);
  spark2.rotation.y = Math.PI / 2;
  g.add(spark2);

  return g;
}

// ---------------------------------------------------------------------------
// 4. FULL-FIRE: ROYAL INFERNO SUPERNOVA BOMB + SCULPTED 3D "P" CREST
// ---------------------------------------------------------------------------

const fullFireCoreGeom = markShared(
  createLatheProfile(
    [
      [0, -0.22],
      [0.14, -0.19],
      [0.215, -0.09],
      [0.235, 0],
      [0.215, 0.09],
      [0.14, 0.19],
      [0, 0.22],
    ],
    26
  )
);

const fullFireSolarHaloGeom = markShared((() => {
  const s = new THREE.Shape();
  const rays = 8;
  for (let i = 0; i < rays * 2; i++) {
    const r = i % 2 === 0 ? 0.345 : 0.215;
    const a = (i / (rays * 2)) * Math.PI * 2;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  // Cut circular center hole around core
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.175, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return createBeveledExtrude(s, 0.032, { bevelThickness: 0.012, bevelSize: 0.010, bevelSegments: 2 });
})());

const fullFirePEmblemGeom = markShared((() => {
  // Real sculpted curved/beveled "P" character with inner loop cutout
  const s = new THREE.Shape();
  s.moveTo(-0.075, -0.115);
  s.lineTo(-0.032, -0.115);
  s.lineTo(-0.032, -0.018);
  s.lineTo(0.025, -0.018);
  s.bezierCurveTo(0.095, -0.018, 0.095, 0.115, 0.025, 0.115);
  s.lineTo(-0.075, 0.115);
  s.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-0.032, 0.018);
  hole.lineTo(0.016, 0.018);
  hole.bezierCurveTo(0.048, 0.018, 0.048, 0.078, 0.016, 0.078);
  hole.lineTo(-0.032, 0.078);
  hole.closePath();
  s.holes.push(hole);

  return createBeveledExtrude(s, 0.032, { bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3 });
})());

const fullFireTopPlumeGeom = markShared(
  makeFlameTongueGeom(
    [
      new THREE.Vector3(0, 0.21, 0),
      new THREE.Vector3(-0.015, 0.29, 0.01),
      new THREE.Vector3(0.02, 0.37, -0.01),
    ],
    0.072,
    0.3,
    0.3
  )
);

const fullFireOrbitRingGeom = markShared(new THREE.TorusGeometry(0.28, 0.018, 8, 28));
const fullFireGoldMat = markShared(
  createStylizedMaterial('chrome_gold', {
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.14,
    emissive: 0xca8a04,
    emissiveIntensity: 0.42,
  })
);
const fullFireRedMat = markShared(
  createStylizedMaterial('gloss_candy', { color: 0xef4444, metalness: 0.32, roughness: 0.18 })
);

function buildFullFireMesh(): THREE.Group {
  const g = new THREE.Group();

  const orb = new THREE.Mesh(fullFireCoreGeom, fullFireRedMat);
  g.add(orb);

  const halo = new THREE.Mesh(fullFireSolarHaloGeom, fullFireGoldMat);
  halo.position.z = -0.04;
  halo.rotation.z = Math.PI / 8;
  g.add(halo);

  const orbitRing = new THREE.Mesh(fullFireOrbitRingGeom, fullFireGoldMat);
  orbitRing.rotation.set(Math.PI / 2.6, 0.35, 0);
  g.add(orbitRing);

  const pEmblem = new THREE.Mesh(fullFirePEmblemGeom, fullFireGoldMat);
  pEmblem.position.set(0.005, 0.005, 0.232);
  g.add(pEmblem);

  const topCollar = new THREE.Mesh(bombUpCollarGeom, sharedBrassMetalMat);
  topCollar.scale.setScalar(0.85);
  topCollar.position.set(0, 0.195, 0);
  g.add(topCollar);

  const topPlume = new THREE.Mesh(fullFireTopPlumeGeom, fireYellowFlameMat);
  g.add(topPlume);

  return g;
}

// ---------------------------------------------------------------------------
// 5. BOMB-KICK: ARMORED STRIKER CLEAT BOOT (Sculpted Boot, Armored Toe Cap, Cleat Sole & Thruster)
// ---------------------------------------------------------------------------

const kickBootUpperGeom = markShared((() => {
  const pts = [
    new THREE.Vector3(0.19, -0.045, 0),  // Sculpted toe tip
    new THREE.Vector3(0.08, -0.025, 0),  // Vamp / forefoot
    new THREE.Vector3(-0.04, 0.025, 0),  // Instep / ankle bend
    new THREE.Vector3(-0.10, 0.12, 0),   // Lower shin
    new THREE.Vector3(-0.145, 0.215, 0), // Top cuff opening
  ];
  return createLoftedTubeGeometry(
    pts,
    (t) => {
      if (t < 0.25) return THREE.MathUtils.lerp(0.068, 0.095, t / 0.25);
      if (t < 0.65) return THREE.MathUtils.lerp(0.095, 0.102, (t - 0.25) / 0.4);
      return THREE.MathUtils.lerp(0.102, 0.092, (t - 0.65) / 0.35);
    },
    22,
    16,
    {
      capStart: true,
      capEnd: true,
      domeStart: 0.04,
      domeEnd: 0.02,
      crossSectionFn: (t, theta) => {
        const flatSole = Math.sin(theta) < -0.25 ? 0.78 : 1.0;
        const heightScale = t < 0.5 ? 0.74 * flatSole : 0.94;
        const widthScale = t < 0.6 ? 0.88 : 0.94;
        return { rScaleX: heightScale, rScaleY: widthScale };
      },
    }
  );
})());

const kickToeArmorGeom = markShared(
  createSuperellipsoidGeometry(0.115, 0.072, 0.092, 0.55, 0.65, 20, 14, {
    taperZ: (ny) => 1.0 - Math.max(0, ny) * 0.18,
    archY: (nx) => -Math.max(0, nx) * 0.015,
  })
);

const kickOutsoleGeom = markShared((() => {
  const s = new THREE.Shape();
  s.moveTo(-0.13, -0.020);
  s.lineTo(0.22, -0.015);
  s.quadraticCurveTo(0.255, 0.0, 0.24, 0.022);
  s.lineTo(0.06, 0.014);
  s.quadraticCurveTo(0.0, 0.022, -0.06, 0.014);
  s.lineTo(-0.13, 0.018);
  s.quadraticCurveTo(-0.16, 0.0, -0.13, -0.020);
  return createBeveledExtrude(s, 0.165, { bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2 });
})());

const kickCuffCollarGeom = markShared(
  createLatheProfile(
    [
      [0.088, -0.036],
      [0.106, -0.032],
      [0.114, 0.0],
      [0.108, 0.034],
      [0.088, 0.036],
      [0.088, -0.036],
    ],
    20
  )
);

const kickChevronGeom = markShared((() => {
  const s = new THREE.Shape();
  s.moveTo(-0.07, 0.02);
  s.lineTo(0.06, -0.045);
  s.lineTo(0.11, -0.045);
  s.lineTo(-0.02, 0.035);
  s.lineTo(-0.07, 0.02);
  return createBeveledExtrude(s, 0.178, { bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 });
})());

const kickCleatLugGeom = markShared(
  createLatheProfile(
    [
      [0, -0.014],
      [0.016, -0.014],
      [0.022, 0.0],
      [0.024, 0.014],
      [0, 0.014],
    ],
    10
  )
);

const kickPantMat = markShared(createStylizedMaterial('matte', { color: 0x2563eb, roughness: 0.34 }));
const kickStripeMat = markShared(createStylizedMaterial('painted_armor', { color: 0x22d3ee, roughness: 0.22 }));

function buildBombKickMesh(): THREE.Group {
  const boot = new THREE.Group();
  boot.rotation.set(0, 0.42, 0.08);
  boot.position.set(-0.02, -0.04, 0);

  const upper = new THREE.Mesh(kickBootUpperGeom, kickPantMat);
  boot.add(upper);

  const toeCap = new THREE.Mesh(kickToeArmorGeom, sharedWhiteArmorMat);
  toeCap.position.set(0.145, -0.035, 0);
  boot.add(toeCap);

  const outsole = new THREE.Mesh(kickOutsoleGeom, kickStripeMat);
  outsole.position.set(0.03, -0.105, 0);
  boot.add(outsole);

  const cuff = new THREE.Mesh(kickCuffCollarGeom, kickStripeMat);
  cuff.position.set(-0.14, 0.205, 0);
  cuff.rotation.z = 0.26;
  boot.add(cuff);

  const chevron = new THREE.Mesh(kickChevronGeom, sharedWhiteArmorMat);
  chevron.position.set(0.02, -0.01, 0);
  boot.add(chevron);

  // Sculpted cleat studs along forefoot & heel
  const cleatCoords: Array<[number, number]> = [
    [0.18, 0.042],
    [0.18, -0.042],
    [0.09, 0.046],
    [0.09, -0.046],
    [-0.07, 0.038],
    [-0.07, -0.038],
  ];
  for (const [cx, cz] of cleatCoords) {
    const lug = new THREE.Mesh(kickCleatLugGeom, sharedDarkMetalMat);
    lug.position.set(cx, -0.132, cz);
    boot.add(lug);
  }

  // Rear heel booster thruster nozzle
  const thruster = new THREE.Mesh(skateJetNozzleGeom, sharedDarkMetalMat);
  thruster.rotation.y = -Math.PI / 2;
  thruster.position.set(-0.125, -0.045, 0);
  boot.add(thruster);

  const thrusterGlow = new THREE.Mesh(lowSphereGeom, speedFlameGlowMat);
  thrusterGlow.name = 'kickBoostGlow';
  thrusterGlow.scale.set(0.035, 0.025, 0.025);
  thrusterGlow.position.set(-0.16, -0.045, 0);
  boot.add(thrusterGlow);

  return boot;
}

// ---------------------------------------------------------------------------
// 6. BOMB-THROW: ARTICULATED WHITE LEATHER THROWING GLOVE (Sculpted Fingers & Palm)
// ---------------------------------------------------------------------------

const wgGauntletCuffGeom = markShared(
  createLatheProfile(
    [
      [0.105, -0.08],
      [0.148, -0.076],
      [0.162, -0.056],
      [0.142, -0.042],
      [0.128, 0.02],
      [0.114, 0.055],
      [0, 0.055],
    ],
    22
  )
);

const wgPalmGeom = markShared(
  createSuperellipsoidGeometry(0.122, 0.102, 0.062, 0.55, 0.62, 22, 16, {
    taperX: (ny) => 0.88 + 0.16 * THREE.MathUtils.smoothstep(ny, -0.8, 0.6),
    archZ: (ny, nx) => -0.015 * (1 - nx * nx) * (1 - ny * ny) * (ny > 0 ? -1 : 1),
  })
);

function makeSculptedFingerGeom(
  length: number,
  baseRadius: number,
  curlZ: number,
  curlX: number
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(curlZ * 0.25, length * 0.36, curlX * 0.22),
    new THREE.Vector3(curlZ * 0.65, length * 0.72, curlX * 0.65),
    new THREE.Vector3(curlZ, length, curlX * 1.15),
  ];
  return createLoftedTubeGeometry(
    pts,
    (t) => {
      // Knuckle/joint subtle anatomical swells at t=0.36 & t=0.70, tapered tip
      const j1 = Math.exp(-Math.pow((t - 0.38) / 0.11, 2)) * 0.09;
      const j2 = Math.exp(-Math.pow((t - 0.72) / 0.10, 2)) * 0.07;
      const taper = 1.0 - t * 0.24;
      return baseRadius * (taper + j1 + j2);
    },
    18,
    12,
    {
      capStart: true,
      capEnd: true,
      domeStart: baseRadius * 0.25,
      domeEnd: baseRadius * 0.85,
      crossSectionFn: () => ({ rScaleX: 0.96, rScaleY: 0.88 }),
    }
  );
}

const wgIndexGeom = markShared(makeSculptedFingerGeom(0.165, 0.032, -0.012, 0.055));
const wgMiddleGeom = markShared(makeSculptedFingerGeom(0.185, 0.034, -0.004, 0.052));
const wgRingGeom = markShared(makeSculptedFingerGeom(0.168, 0.032, 0.008, 0.058));
const wgPinkyGeom = markShared(makeSculptedFingerGeom(0.138, 0.028, 0.022, 0.068));
const wgThumbGeom = markShared(
  createLoftedTubeGeometry(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.042, 0.038, 0.028),
      new THREE.Vector3(-0.066, 0.088, 0.055),
      new THREE.Vector3(-0.062, 0.125, 0.076),
    ],
    (t) => 0.042 * (1.05 - t * 0.25),
    16,
    12,
    { capStart: true, capEnd: true, domeStart: 0.015, domeEnd: 0.03 }
  )
);

const wgBackStitchGeom = markShared((() => {
  const c = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.05, -0.055),
    new THREE.Vector3(0, 0.015, -0.064),
    new THREE.Vector3(0, 0.072, -0.054),
  ]);
  return new THREE.TubeGeometry(c, 10, 0.007, 6, false);
})());

const wgLeatherMat = markShared(
  createStylizedMaterial('painted_armor', { color: 0xfafafa, roughness: 0.24, metalness: 0.08 })
);
const wgCuffTrimMat = markShared(
  createStylizedMaterial('painted_armor', { color: 0x2563eb, roughness: 0.22, metalness: 0.25 })
);
const wgSeamMat = markShared(createStylizedMaterial('matte', { color: 0xcbd5e1, roughness: 0.45 }));

function buildRealisticWhiteGloveMesh(): THREE.Group {
  const gloveGroup = new THREE.Group();
  gloveGroup.name = 'realistic_white_glove';
  gloveGroup.rotation.set(0, 0.26, -0.05);

  const cuff = new THREE.Mesh(wgGauntletCuffGeom, wgCuffTrimMat);
  cuff.position.set(0, -0.105, 0);
  gloveGroup.add(cuff);

  const snap = new THREE.Mesh(bombUpRivetGeom, sharedBrassMetalMat);
  snap.rotation.z = Math.PI / 2;
  snap.position.set(-0.132, -0.115, 0.02);
  gloveGroup.add(snap);

  const palm = new THREE.Mesh(wgPalmGeom, wgLeatherMat);
  palm.position.set(0, 0.035, 0);
  gloveGroup.add(palm);

  // Curved back-of-hand stitch cords
  for (const s of [-1, 0, 1]) {
    const stitch = new THREE.Mesh(wgBackStitchGeom, wgSeamMat);
    stitch.position.set(s * 0.045, 0.035, 0);
    stitch.rotation.z = s * 0.1;
    gloveGroup.add(stitch);
  }

  const thumb = new THREE.Mesh(wgThumbGeom, wgLeatherMat);
  thumb.position.set(-0.088, -0.015, 0.022);
  gloveGroup.add(thumb);

  const fingers = [
    { geom: wgIndexGeom, x: -0.076, y: 0.115, z: 0.005 },
    { geom: wgMiddleGeom, x: -0.026, y: 0.125, z: 0.0 },
    { geom: wgRingGeom, x: 0.026, y: 0.120, z: 0.005 },
    { geom: wgPinkyGeom, x: 0.076, y: 0.105, z: 0.012 },
  ];
  for (const f of fingers) {
    const fm = new THREE.Mesh(f.geom, wgLeatherMat);
    fm.position.set(f.x, f.y, f.z);
    gloveGroup.add(fm);
  }

  return gloveGroup;
}

// ---------------------------------------------------------------------------
// 7. PUNCH: HEAVY SCULPTED BOXING GLOVE (Ergonomic Mitt, Fist Curl Bolster, Thumb Lock, Laced Cuff)
// ---------------------------------------------------------------------------

const bgMainCrownGeom = markShared(
  createSuperellipsoidGeometry(0.155, 0.145, 0.128, 0.72, 0.75, 26, 18, {
    taperX: (ny) => 0.90 + 0.14 * Math.cos(ny * 1.1),
    archZ: (ny, nx) => 0.022 * (1 - ny * ny) * (1 - nx * nx),
  })
);

const bgKnuckleCurlGeom = markShared(
  createLoftedTubeGeometry(
    [
      new THREE.Vector3(-0.105, -0.01, 0.065),
      new THREE.Vector3(-0.04, 0.005, 0.105),
      new THREE.Vector3(0.04, 0.005, 0.105),
      new THREE.Vector3(0.105, -0.015, 0.065),
    ],
    (t) => 0.056 * (0.86 + 0.18 * Math.sin(t * Math.PI)),
    18,
    12,
    {
      capStart: true,
      capEnd: true,
      domeStart: 0.025,
      domeEnd: 0.025,
      crossSectionFn: (t) => {
        // Subtle 4-finger knuckle ridge indentation waves
        const ridge = 1.0 - 0.10 * Math.pow(Math.sin(t * Math.PI * 4), 2);
        return { rScaleX: ridge, rScaleY: 1.08 };
      },
    }
  )
);

const bgThumbShieldGeom = markShared(
  createLoftedTubeGeometry(
    [
      new THREE.Vector3(-0.125, -0.06, 0.0),
      new THREE.Vector3(-0.152, 0.015, 0.042),
      new THREE.Vector3(-0.128, 0.085, 0.078),
      new THREE.Vector3(-0.075, 0.108, 0.095),
    ],
    (t) => 0.054 * (0.85 + 0.22 * Math.sin(t * Math.PI)),
    16,
    12,
    { capStart: true, capEnd: true, domeStart: 0.02, domeEnd: 0.03 }
  )
);

const bgCuffLatheGeom = markShared(
  createLatheProfile(
    [
      [0, -0.08],
      [0.142, -0.078],
      [0.152, -0.062],
      [0.132, -0.042],
      [0.118, 0.02],
      [0.136, 0.055],
      [0.136, 0.075],
      [0, 0.075],
    ],
    22
  )
);

const bgPipingCollarGeom = markShared(new THREE.TorusGeometry(0.136, 0.022, 8, 22));
const bgLaceCrossGeom = markShared((() => {
  const c1 = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.045, -0.015, -0.128),
    new THREE.Vector3(0, 0.0, -0.134),
    new THREE.Vector3(0.045, 0.015, -0.128),
  ]);
  return new THREE.TubeGeometry(c1, 8, 0.008, 6, false);
})());

const bgRedLeatherMat = markShared(
  createStylizedMaterial('gloss_candy', { color: 0xef4444, roughness: 0.18, metalness: 0.12 })
);
const bgDeepRedMat = markShared(
  createStylizedMaterial('matte', { color: 0xb91c1c, roughness: 0.34, metalness: 0.06 })
);
const bgLaceMat = markShared(createStylizedMaterial('matte', { color: 0xf1f5f9, roughness: 0.4 }));

function buildRealisticBoxingGloveMesh(): THREE.Group {
  const glove = new THREE.Group();
  glove.name = 'realistic_boxing_glove';
  glove.rotation.set(0.06, 0.36, -0.08);

  const crown = new THREE.Mesh(bgMainCrownGeom, bgRedLeatherMat);
  crown.position.set(0, 0.075, 0.01);
  glove.add(crown);

  const curl = new THREE.Mesh(bgKnuckleCurlGeom, bgRedLeatherMat);
  curl.position.set(0, -0.015, 0.01);
  glove.add(curl);

  const thumb = new THREE.Mesh(bgThumbShieldGeom, bgRedLeatherMat);
  glove.add(thumb);

  // Inner safety strap connecting thumb to crown
  const webStrap = new THREE.Mesh(
    createSuperellipsoidGeometry(0.032, 0.018, 0.028, 0.4, 0.4, 12, 8),
    bgDeepRedMat
  );
  webStrap.position.set(-0.115, 0.055, 0.075);
  glove.add(webStrap);

  const cuff = new THREE.Mesh(bgCuffLatheGeom, bgRedLeatherMat);
  cuff.position.set(0, -0.135, -0.005);
  glove.add(cuff);

  const whiteCollar = new THREE.Mesh(bgPipingCollarGeom, sharedWhiteArmorMat);
  whiteCollar.rotation.x = Math.PI / 2;
  whiteCollar.position.set(0, -0.072, -0.005);
  glove.add(whiteCollar);

  const goldTrim = new THREE.Mesh(bgPipingCollarGeom, sharedGoldMetalMat);
  goldTrim.scale.setScalar(1.06);
  goldTrim.rotation.x = Math.PI / 2;
  goldTrim.position.set(0, -0.205, -0.005);
  glove.add(goldTrim);

  // 3D crossed laces on inner wrist
  for (const ly of [-0.17, -0.135, -0.10]) {
    const laceA = new THREE.Mesh(bgLaceCrossGeom, bgLaceMat);
    laceA.position.y = ly;
    glove.add(laceA);
    const laceB = new THREE.Mesh(bgLaceCrossGeom, bgLaceMat);
    laceB.position.y = ly;
    laceB.scale.x = -1;
    glove.add(laceB);
  }

  return glove;
}

// ---------------------------------------------------------------------------
// 8. HEART: TRUE 3D PARAMETRIC VOLUMETRIC HEART + GOLDEN WING CRADLE + HALO
// ---------------------------------------------------------------------------

const heartVolumetricGeom = markShared(createSculptedHeartGeometry(0.0158, 36, 20));
const heartWingLGeom = markShared((() => {
  const s = new THREE.Shape();
  s.moveTo(0.14, 0.02);
  s.bezierCurveTo(0.24, 0.06, 0.30, 0.14, 0.32, 0.22);
  s.bezierCurveTo(0.26, 0.18, 0.22, 0.14, 0.25, 0.10);
  s.bezierCurveTo(0.20, 0.08, 0.17, 0.04, 0.18, -0.02);
  s.lineTo(0.12, -0.05);
  s.closePath();
  return createBeveledExtrude(s, 0.026, { bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
})());
const heartHaloGeom = markShared(
  createLatheProfile(
    [
      [0.145, -0.016],
      [0.178, -0.020],
      [0.195, 0.0],
      [0.178, 0.020],
      [0.145, 0.016],
      [0.145, -0.016],
    ],
    26
  )
);

const heartBodyMat = markShared(
  createStylizedMaterial('gloss_candy', {
    color: 0xf43f5e,
    roughness: 0.14,
    metalness: 0.15,
    emissive: 0xe11d48,
    emissiveIntensity: 0.52,
  })
);

function buildHeartMesh(): THREE.Group {
  const g = new THREE.Group();

  const heart = new THREE.Mesh(heartVolumetricGeom, heartBodyMat);
  heart.position.y = -0.02;
  g.add(heart);

  const wingR = new THREE.Mesh(heartWingLGeom, sharedGoldMetalMat);
  wingR.position.set(0.03, -0.02, -0.02);
  g.add(wingR);

  const wingL = new THREE.Mesh(heartWingLGeom, sharedGoldMetalMat);
  wingL.scale.x = -1;
  wingL.position.set(-0.03, -0.02, -0.02);
  g.add(wingL);

  const halo = new THREE.Mesh(heartHaloGeom, sharedGoldMetalMat);
  halo.position.y = 0.255;
  halo.rotation.x = 0.14;
  g.add(halo);

  return g;
}

// ---------------------------------------------------------------------------
// 9. EGG: ASYMMETRIC OVOID INCUBATOR EGG + CURVED TALON EMITTER CRADLE
// ---------------------------------------------------------------------------

const eggOvoidShellGeom = markShared((() => {
  // Asymmetric organic ovoid profile: broader lower belly, sleeker dome crown
  const pts: Array<[number, number]> = [];
  const steps = 26;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const phi = (t - 0.5) * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    // Egg asymmetry narrows upper half smoothly
    const asym = 1.0 - 0.18 * sinP;
    const r = Math.max(0, 0.232 * cosP * asym);
    const y = 0.305 * sinP + 0.055;
    pts.push([r, y]);
  }
  return createLatheProfile(pts, 28);
})());

const eggEquatorFlangeGeom = markShared(
  createLatheProfile(
    [
      [0.215, -0.024],
      [0.244, -0.020],
      [0.252, 0.0],
      [0.244, 0.020],
      [0.215, 0.024],
      [0.215, -0.024],
    ],
    26
  )
);

const eggVisorArcGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0.162, -0.016],
      [0.182, -0.012],
      [0.182, 0.012],
      [0.162, 0.016],
      [0.162, -0.016],
    ],
    18,
    Math.PI * 0.15,
    Math.PI * 0.70
  );
  return g;
})());

const eggCradleProngGeom = markShared(
  createLoftedTubeGeometry(
    [
      new THREE.Vector3(0.21, -0.01, 0),
      new THREE.Vector3(0.255, 0.06, 0),
      new THREE.Vector3(0.245, 0.145, 0),
      new THREE.Vector3(0.195, 0.195, 0),
    ],
    (t) => THREE.MathUtils.lerp(0.028, 0.013, t),
    16,
    10,
    {
      capStart: true,
      capEnd: true,
      domeStart: 0.01,
      domeEnd: 0.015,
      crossSectionFn: () => ({ rScaleX: 0.72, rScaleY: 1.25 }),
    }
  )
);

const eggBaseRingGeom = markShared(
  createLatheProfile(
    [
      [0.145, -0.022],
      [0.228, -0.022],
      [0.242, 0.0],
      [0.222, 0.024],
      [0.165, 0.024],
      [0.145, -0.022],
    ],
    24
  )
);

const eggMagFieldGeom = markShared(new THREE.RingGeometry(0.115, 0.195, 22));
const eggDarkCarbonMat = markShared(
  createStylizedMaterial('metal', { color: 0x1e293b, metalness: 0.82, roughness: 0.3 })
);
const eggCyanSensorMat = markShared(new THREE.MeshBasicMaterial({ color: 0x00f0ff }));
const eggAmberLedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
const eggMagFieldMat = markShared(
  new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  })
);
let cachedEggTitaniumMat: THREE.MeshStandardMaterial | null = null;
function getEggTitaniumMat(): THREE.MeshStandardMaterial {
  if (!cachedEggTitaniumMat) {
    cachedEggTitaniumMat = markShared(
      createStylizedMaterial('metal', {
        map: getRoboticEggTexture(),
        color: 0x94a3b8,
        metalness: 0.84,
        roughness: 0.22,
      })
    );
  }
  return cachedEggTitaniumMat;
}

function buildRoboticEggMesh(): THREE.Group {
  const eggGroup = new THREE.Group();
  eggGroup.name = 'robotic_egg';

  const eggShell = new THREE.Mesh(eggOvoidShellGeom, getEggTitaniumMat());
  eggGroup.add(eggShell);

  const equatorFlange = new THREE.Mesh(eggEquatorFlangeGeom, eggDarkCarbonMat);
  equatorFlange.position.y = 0.055;
  eggGroup.add(equatorFlange);

  for (let b = 0; b < 6; b++) {
    const ang = (b * Math.PI * 2) / 6;
    const bolt = new THREE.Mesh(bombUpRivetGeom, sharedBrassMetalMat);
    bolt.position.set(Math.cos(ang) * 0.244, 0.055, Math.sin(ang) * 0.244);
    bolt.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang))
    );
    eggGroup.add(bolt);
  }

  const visorArc = new THREE.Mesh(eggVisorArcGeom, eggCyanSensorMat);
  visorArc.name = 'visorGlowSlit';
  visorArc.position.set(0, 0.195, 0.028);
  eggGroup.add(visorArc);

  for (const sx of [-0.06, 0.06]) {
    const led = new THREE.Mesh(lowSphereGeom, eggAmberLedMat);
    led.name = 'ledGlow';
    led.scale.setScalar(0.016);
    led.position.set(sx, 0.115, 0.215);
    eggGroup.add(led);
  }

  const cradle = new THREE.Group();
  cradle.position.y = -0.185;

  const baseRing = new THREE.Mesh(eggBaseRingGeom, sharedDarkMetalMat);
  cradle.add(baseRing);

  const magField = new THREE.Mesh(eggMagFieldGeom, eggMagFieldMat);
  magField.name = 'magFieldGlow';
  magField.rotation.x = -Math.PI / 2;
  magField.position.y = 0.032;
  cradle.add(magField);

  for (let p = 0; p < 3; p++) {
    const pAng = (p * Math.PI * 2) / 3 + Math.PI / 6;
    const prong = new THREE.Mesh(eggCradleProngGeom, eggDarkCarbonMat);
    prong.rotation.y = pAng;
    cradle.add(prong);

    const tipGlow = new THREE.Mesh(lowSphereGeom, eggCyanSensorMat);
    tipGlow.name = 'emitterGlow';
    tipGlow.scale.setScalar(0.018);
    tipGlow.position.set(Math.cos(pAng) * 0.195, 0.195, -Math.sin(pAng) * 0.195);
    cradle.add(tipGlow);
  }

  eggGroup.add(cradle);
  return eggGroup;
}

// ---------------------------------------------------------------------------
// 10. REMOTE BOMB: CONTOURED DETONATOR TRANSCEIVER + HELICAL WHIP ANTENNA
// ---------------------------------------------------------------------------

const remoteChassisGeom = markShared(
  createSuperellipsoidGeometry(0.125, 0.175, 0.064, 0.38, 0.42, 22, 16, {
    // Ergonomic grip waist pinch slightly below center
    taperX: (ny) => 0.92 + 0.12 * Math.sin(ny * Math.PI * 0.7 + 0.5),
  })
);

const remoteGripRailGeom = markShared(
  createLoftedTubeGeometry(
    [
      new THREE.Vector3(0.118, -0.14, 0),
      new THREE.Vector3(0.126, -0.04, 0),
      new THREE.Vector3(0.115, 0.05, 0),
      new THREE.Vector3(0.128, 0.14, 0),
    ],
    (t) => 0.022 * (0.85 + 0.25 * Math.sin(t * Math.PI)),
    16,
    10,
    { capStart: true, capEnd: true, domeStart: 0.015, domeEnd: 0.015 }
  )
);

const remoteScreenBezelGeom = markShared((() => {
  const s = new THREE.Shape();
  s.moveTo(-0.085, -0.055);
  s.lineTo(0.085, -0.055);
  s.quadraticCurveTo(0.095, -0.055, 0.095, -0.045);
  s.lineTo(0.095, 0.045);
  s.quadraticCurveTo(0.095, 0.055, 0.085, 0.055);
  s.lineTo(-0.085, 0.055);
  s.quadraticCurveTo(-0.095, 0.055, -0.095, 0.045);
  s.lineTo(-0.095, -0.045);
  s.quadraticCurveTo(-0.095, -0.055, -0.085, -0.055);
  return createBeveledExtrude(s, 0.018, { bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 2 });
})());

const remoteButtonBezelGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0.045, -0.014],
      [0.068, -0.014],
      [0.072, 0.008],
      [0.052, 0.018],
      [0.045, 0.012],
      [0.045, -0.014],
    ],
    20
  );
  g.rotateX(Math.PI / 2);
  return g;
})());

const remoteMushroomBtnGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0, -0.012],
      [0.036, -0.012],
      [0.036, 0.008],
      [0.046, 0.015],
      [0.044, 0.028],
      [0.028, 0.036],
      [0, 0.038],
    ],
    18
  );
  g.rotateX(Math.PI / 2);
  return g;
})());

const remoteWhipAntennaGeom = markShared((() => {
  // Coiled spring base transitioning smoothly into whip mast
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const ang = t * Math.PI * 2 * 2.5;
    const coilR = 0.022 * (1 - t * 0.85);
    pts.push(new THREE.Vector3(Math.cos(ang) * coilR, t * 0.085, Math.sin(ang) * coilR));
  }
  pts.push(new THREE.Vector3(0.005, 0.16, 0));
  pts.push(new THREE.Vector3(0.016, 0.24, 0.005));
  return createLoftedTubeGeometry(
    pts,
    (t) => THREE.MathUtils.lerp(0.014, 0.009, t),
    24,
    8,
    { capStart: true, capEnd: true, domeEnd: 0.008 }
  );
})());

const remoteTechMat = markShared(
  createStylizedMaterial('metal', { color: 0x334155, metalness: 0.72, roughness: 0.24 })
);
const remoteCyanMat = markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
const remoteRedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

function buildRemoteBombMesh(): THREE.Group {
  const remote = new THREE.Group();
  remote.rotation.set(0, 0.22, 0);

  const body = new THREE.Mesh(remoteChassisGeom, remoteTechMat);
  remote.add(body);

  const railR = new THREE.Mesh(remoteGripRailGeom, sharedDarkMetalMat);
  remote.add(railR);

  const railL = new THREE.Mesh(remoteGripRailGeom, sharedDarkMetalMat);
  railL.scale.x = -1;
  remote.add(railL);

  const screenFrame = new THREE.Mesh(remoteScreenBezelGeom, sharedDarkMetalMat);
  screenFrame.position.set(0, 0.072, 0.062);
  remote.add(screenFrame);

  const screenGlow = new THREE.Mesh(remoteScreenBezelGeom, remoteCyanMat);
  screenGlow.name = 'remoteScreenGlow';
  screenGlow.scale.set(0.84, 0.78, 0.75);
  screenGlow.position.set(0, 0.072, 0.068);
  remote.add(screenGlow);

  const triggerBezel = new THREE.Mesh(remoteButtonBezelGeom, sharedGoldMetalMat);
  triggerBezel.position.set(0, -0.068, 0.062);
  remote.add(triggerBezel);

  const triggerBtn = new THREE.Mesh(remoteMushroomBtnGeom, remoteRedMat);
  triggerBtn.name = 'triggerBtnGlow';
  triggerBtn.position.set(0, -0.068, 0.074);
  remote.add(triggerBtn);

  const antMount = new THREE.Mesh(bombUpCollarGeom, sharedSilverMetalMat);
  antMount.scale.setScalar(0.32);
  antMount.position.set(0.072, 0.165, 0);
  remote.add(antMount);

  const antenna = new THREE.Mesh(remoteWhipAntennaGeom, remoteTechMat);
  antenna.position.set(0.072, 0.185, 0);
  remote.add(antenna);

  const beaconTip = new THREE.Mesh(lowSphereGeom, remoteRedMat);
  beaconTip.name = 'antennaGlowTip';
  beaconTip.scale.setScalar(0.036);
  beaconTip.position.set(0.088, 0.432, 0.005);
  remote.add(beaconTip);

  return remote;
}

// ---------------------------------------------------------------------------
// 11. PIERCE BOMB: ARMORED MINE CHASSIS + HELICAL FLUTED DRILL SPIKES
// ---------------------------------------------------------------------------

const pierceMineCoreGeom = markShared((() => {
  const pts: Array<[number, number]> = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const phi = (i / steps - 0.5) * Math.PI;
    const band = Math.exp(-Math.pow((Math.abs(phi) - 0.65) / 0.16, 2)) * 0.018;
    const eqGroove = -Math.exp(-Math.pow(phi / 0.12, 2)) * 0.018;
    const r = Math.max(0, 0.232 * Math.cos(phi) + band + eqGroove);
    const y = 0.228 * Math.sin(phi);
    pts.push([r, y]);
  }
  return createLatheProfile(pts, 20);
})());

const pierceFlutedSpikeGeom = markShared((() => {
  // Helical 4-flute armor-piercing drill spike
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.065, 0),
    new THREE.Vector3(0, 0.135, 0),
    new THREE.Vector3(0, 0.195, 0),
  ];
  return createLoftedTubeGeometry(
    pts,
    (t) => 0.056 * Math.pow(1 - t * 0.94, 0.85),
    10,
    12,
    {
      capStart: true,
      capEnd: true,
      domeStart: 0.01,
      domeEnd: 0.015,
      twistFn: (t) => t * Math.PI * 1.35,
      crossSectionFn: (t, theta) => {
        const flute = 1.0 + 0.26 * (1 - t * 0.4) * Math.cos(theta * 4);
        return { rScaleX: flute, rScaleY: flute };
      },
    }
  );
})());

const pierceSocketGeom = markShared(
  createLatheProfile(
    [
      [0.03, 0],
      [0.068, 0],
      [0.064, 0.024],
      [0.048, 0.032],
      [0, 0.028],
    ],
    6 // Hexagonal machined socket!
  )
);

const pierceIronMat = markShared(
  createStylizedMaterial('metal', { color: 0x475569, metalness: 0.78, roughness: 0.22 })
);
const pierceSpikeMat = markShared(
  createStylizedMaterial('painted_armor', { color: 0xef4444, metalness: 0.65, roughness: 0.18 })
);
const pierceGlowBandMat = markShared(new THREE.MeshBasicMaterial({ color: 0xf87171 }));

function buildPierceBombMesh(): THREE.Group {
  const mine = new THREE.Group();

  const body = new THREE.Mesh(pierceMineCoreGeom, pierceIronMat);
  mine.add(body);

  const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.016, 8, 24), pierceGlowBandMat);
  glowRing.name = 'pierceBandGlow';
  glowRing.rotation.x = Math.PI / 2;
  mine.add(glowRing);

  const upAxis = new THREE.Vector3(0, 1, 0);
  const addSpikeAtDir = (dir: THREE.Vector3, radius: number, scale = 1.0) => {
    const nDir = dir.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(upAxis, nDir);

    const socket = new THREE.Mesh(pierceSocketGeom, sharedDarkMetalMat);
    socket.position.copy(nDir).multiplyScalar(radius - 0.01);
    socket.quaternion.copy(quat);
    socket.scale.setScalar(scale);
    mine.add(socket);

    const spike = new THREE.Mesh(pierceFlutedSpikeGeom, pierceSpikeMat);
    spike.position.copy(nDir).multiplyScalar(radius + 0.005);
    spike.quaternion.copy(quat);
    spike.scale.setScalar(scale);
    mine.add(spike);
  };

  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    addSpikeAtDir(new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)), 0.22, 0.96);
  }

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    addSpikeAtDir(new THREE.Vector3(Math.cos(ang) * 0.72, 0.70, Math.sin(ang) * 0.72), 0.22, 0.92);
  }

  addSpikeAtDir(new THREE.Vector3(0, 1, 0), 0.225, 1.08);

  return mine;
}

// ---------------------------------------------------------------------------
// 12. VEST: SCULPTED SYMMETRICAL BALLISTIC MECHA CHESTPLATE
// ---------------------------------------------------------------------------

const vestTorsoCoreGeom = markShared(
  createSuperellipsoidGeometry(0.156, 0.175, 0.094, 0.44, 0.48, 24, 16, {
    taperX: (ny) => 0.80 + 0.24 * THREE.MathUtils.smoothstep(ny, -0.85, 0.72),
    taperZ: (ny) => 0.84 + 0.18 * THREE.MathUtils.smoothstep(ny, -0.80, 0.65),
  })
);

// Single symmetrical contoured front chestplate hugging the upper torso cleanly
const vestBreastplateGeom = markShared(
  createSuperellipsoidGeometry(0.152, 0.096, 0.044, 0.36, 0.42, 22, 14, {
    taperX: (ny) => (ny < 0 ? 0.76 + 0.26 * (ny + 1) : 1.0 - 0.08 * ny),
    archZ: (_ny, nx) => -0.032 * nx * nx,
  })
);

// Symmetrical curved upper chest V-trim yoke framing collar and reactor
const vestChestYokeGeom = markShared((() => {
  const s = new THREE.Shape();
  s.moveTo(-0.142, 0.068);
  s.lineTo(-0.072, 0.088);
  s.lineTo(0.0, 0.032);
  s.lineTo(0.072, 0.088);
  s.lineTo(0.142, 0.068);
  s.lineTo(0.122, 0.015);
  s.lineTo(0.0, -0.032);
  s.lineTo(-0.122, 0.015);
  s.closePath();
  return createBeveledExtrude(s, 0.024, { bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
})());

const vestAbPlateGeom = markShared(
  createSuperellipsoidGeometry(0.108, 0.022, 0.026, 0.38, 0.44, 18, 8, {
    archZ: (_ny, nx) => -0.016 * nx * nx,
  })
);

// Symmetrical contoured waist straps wrapping around both flanks
const vestSideStrapGeom = markShared((() => {
  const c = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.095, 0, 0.068),
    new THREE.Vector3(0.148, 0, 0.032),
    new THREE.Vector3(0.152, 0, -0.032),
    new THREE.Vector3(0.095, 0, -0.068),
  ]);
  return createLoftedTubeGeometry(
    c.getPoints(8),
    () => 0.016,
    12,
    8,
    {
      capStart: true,
      capEnd: true,
      crossSectionFn: () => ({ rScaleX: 0.75, rScaleY: 1.35 }),
    }
  );
})());

// Neck gorget collar: phi=0 is +Z (front notch open), wrapping cleanly around -X, -Z, +X
const vestGorgetGeom = markShared(
  createLatheProfile(
    [
      [0.072, -0.020],
      [0.098, -0.018],
      [0.108, 0.014],
      [0.090, 0.028],
      [0.072, 0.022],
      [0.072, -0.020],
    ],
    20,
    Math.PI * 0.22,
    Math.PI * 1.56
  )
);

// Symmetrical curved shoulder pauldron shell centered along +X (phi = PI/2)
const vestPauldronShellGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0.062, -0.072],
      [0.112, -0.064],
      [0.132, 0.0],
      [0.112, 0.064],
      [0.062, 0.072],
      [0.062, -0.072],
    ],
    18,
    Math.PI * 0.14,
    Math.PI * 0.72
  );
  // Tip outward face cleanly downward over the deltoid (+X tilts down toward -Y)
  g.rotateZ(-0.42);
  return g;
})());

const vestPauldronTrimGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0.108, -0.078],
      [0.134, -0.074],
      [0.134, -0.056],
      [0.108, -0.056],
      [0.108, -0.078],
    ],
    18,
    Math.PI * 0.12,
    Math.PI * 0.76
  );
  g.rotateZ(-0.42);
  return g;
})());

const vestReactorRingGeom = markShared((() => {
  const g = createLatheProfile(
    [
      [0.042, -0.012],
      [0.074, -0.012],
      [0.082, 0.012],
      [0.060, 0.024],
      [0.042, 0.014],
      [0.042, -0.012],
    ],
    20
  );
  g.rotateX(Math.PI / 2);
  return g;
})());

const vestArmorMat = markShared(
  createStylizedMaterial('painted_armor', { color: 0x0ea5e9, metalness: 0.56, roughness: 0.20 })
);
const vestCoreMat = markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

function buildVestMesh(): THREE.Group {
  const vest = new THREE.Group();
  vest.rotation.set(0, 0.16, 0);

  // Dark ballistic under-suit torso
  const torso = new THREE.Mesh(vestTorsoCoreGeom, sharedDarkMetalMat);
  torso.position.set(0, 0, 0);
  vest.add(torso);

  // Symmetrical contoured front & back chest carapace
  const frontChest = new THREE.Mesh(vestBreastplateGeom, vestArmorMat);
  frontChest.position.set(0, 0.046, 0.072);
  vest.add(frontChest);

  const backChest = new THREE.Mesh(vestBreastplateGeom, vestArmorMat);
  backChest.rotation.y = Math.PI;
  backChest.position.set(0, 0.046, -0.072);
  vest.add(backChest);

  // Front beveled chest yoke
  const yoke = new THREE.Mesh(vestChestYokeGeom, vestArmorMat);
  yoke.position.set(0, 0.068, 0.095);
  vest.add(yoke);

  // Segmented abdominal armor ribs (front)
  for (const [ay, sc] of [
    [-0.068, 1.0],
    [-0.118, 0.92],
  ] as const) {
    const abPlate = new THREE.Mesh(vestAbPlateGeom, vestArmorMat);
    abPlate.position.set(0, ay, 0.082);
    abPlate.scale.set(sc, 1, 1);
    vest.add(abPlate);
  }

  // Symmetrical waist buckle straps on left & right sides
  for (const sy of [-0.072, -0.118]) {
    const strapR = new THREE.Mesh(vestSideStrapGeom, sharedGoldMetalMat);
    strapR.position.y = sy;
    vest.add(strapR);

    const strapL = new THREE.Mesh(vestSideStrapGeom, sharedGoldMetalMat);
    strapL.rotation.y = Math.PI;
    strapL.position.y = sy;
    vest.add(strapL);
  }

  // Armored collar gorget (notch open cleanly in front +Z)
  const gorget = new THREE.Mesh(vestGorgetGeom, vestArmorMat);
  gorget.position.set(0, 0.168, -0.004);
  vest.add(gorget);

  // Symmetrical curved shoulder pauldrons (+X right and -X left via clean Y=PI mirror)
  const paulR = new THREE.Mesh(vestPauldronShellGeom, vestArmorMat);
  paulR.position.set(0.086, 0.105, 0);
  vest.add(paulR);

  const trimR = new THREE.Mesh(vestPauldronTrimGeom, sharedGoldMetalMat);
  trimR.position.set(0.086, 0.105, 0);
  vest.add(trimR);

  const paulL = new THREE.Mesh(vestPauldronShellGeom, vestArmorMat);
  paulL.rotation.y = Math.PI;
  paulL.position.set(-0.086, 0.105, 0);
  vest.add(paulL);

  const trimL = new THREE.Mesh(vestPauldronTrimGeom, sharedGoldMetalMat);
  trimL.rotation.y = Math.PI;
  trimL.position.set(-0.086, 0.105, 0);
  vest.add(trimL);

  // Centered Arc-Reactor turbine bezel + incandescent core
  const reactorRing = new THREE.Mesh(vestReactorRingGeom, sharedGoldMetalMat);
  reactorRing.position.set(0, 0.044, 0.108);
  vest.add(reactorRing);

  const reactorGlow = new THREE.Mesh(lowSphereGeom, vestCoreMat);
  reactorGlow.name = 'reactorCoreGlow';
  reactorGlow.scale.set(0.052, 0.052, 0.024);
  reactorGlow.position.set(0, 0.044, 0.114);
  vest.add(reactorGlow);

  return vest;
}

// ---------------------------------------------------------------------------
// 13. SKULL: SEAMLESS SCULPTED SKULL, DARK EYE SOCKETS WITH GLOWING PURPLE ORBS & REAL CROSSED BONES
// ---------------------------------------------------------------------------

const skullHeadGeom = markShared(createSmoothSkullHeadGeometry(32, 24));

// Crisp inverted-heart nasal cavity cutout recess
const skullNasalCavityGeom = markShared((() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.028);
  s.quadraticCurveTo(0.022, -0.004, 0.018, -0.022);
  s.quadraticCurveTo(0.007, -0.027, 0.002, -0.014);
  s.lineTo(-0.002, -0.014);
  s.quadraticCurveTo(-0.007, -0.027, -0.018, -0.022);
  s.quadraticCurveTo(-0.022, -0.004, 0, 0.028);
  return createBeveledExtrude(s, 0.022, { bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 });
})());

// Sculpted U-shaped lower jawbone (Mandible) with squared chin & ascending rami tucking under cheeks
const skullMandibleGeom = markShared(
  createLoftedTubeGeometry(
    [
      new THREE.Vector3(-0.118, 0.048, -0.018),
      new THREE.Vector3(-0.098, -0.028, 0.025),
      new THREE.Vector3(-0.062, -0.056, 0.098),
      new THREE.Vector3(0.0, -0.062, 0.122),
      new THREE.Vector3(0.062, -0.056, 0.098),
      new THREE.Vector3(0.098, -0.028, 0.025),
      new THREE.Vector3(0.118, 0.048, -0.018),
    ],
    (t) => {
      const chinBoost = Math.exp(-Math.pow((t - 0.5) / 0.18, 2)) * 0.011;
      return 0.027 + chinBoost;
    },
    22,
    12,
    {
      capStart: true,
      capEnd: true,
      domeStart: 0.012,
      domeEnd: 0.012,
      crossSectionFn: () => ({ rScaleX: 0.78, rScaleY: 1.20 }),
    }
  )
);

const skullToothGeom = markShared(
  createSuperellipsoidGeometry(0.0115, 0.0155, 0.0095, 0.38, 0.42, 10, 8)
);

const skullFemurGeom = markShared(createSculptedBoneGeometry(0.68, 0.030));

const skullMainMat = markShared(createStylizedMaterial('matte', { color: 0xf8fafc, roughness: 0.26 }));
const skullDarkMat = markShared(new THREE.MeshBasicMaterial({ color: 0x0b0414 }));
const skullEyeGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xd8b4fe }));
const skullEyeAuraMat = markShared(
  new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.46,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
const skullBoneMat = markShared(createStylizedMaterial('matte', { color: 0xe2e8f0, roughness: 0.34 }));

function buildSkullMesh(): THREE.Group {
  const skull = new THREE.Group();
  skull.rotation.set(0, 0.14, 0);

  // 1. Unified Seamless Cranium + Brow + Cheekbones + Deep Carved Sockets + Maxilla
  const head = new THREE.Mesh(skullHeadGeom, skullMainMat);
  head.position.set(0, 0.058, -0.015);
  skull.add(head);

  // 2. Dark Hollow Eye Sockets + Glowing Purple Pupils + Soft Purple Halo (Zero White Intrusions)
  for (const side of [-1, 1]) {
    const socketLiner = new THREE.Mesh(lowSphereGeom, skullDarkMat);
    socketLiner.name = 'eyeSocketGlowDark';
    socketLiner.scale.set(0.044, 0.040, 0.020);
    socketLiner.position.set(side * 0.071, 0.048, 0.138);
    socketLiner.rotation.y = side * 0.24;
    socketLiner.rotation.x = 0.06;
    skull.add(socketLiner);

    const pupilGlow = new THREE.Mesh(lowSphereGeom, skullEyeGlowMat);
    pupilGlow.name = 'eyeGlow';
    pupilGlow.scale.set(0.019, 0.019, 0.015);
    pupilGlow.position.set(side * 0.072, 0.048, 0.156);
    skull.add(pupilGlow);

    const eyeAura = new THREE.Mesh(lowSphereGeom, skullEyeAuraMat);
    eyeAura.name = 'eyeAuraGlow';
    eyeAura.scale.set(0.036, 0.036, 0.014);
    eyeAura.position.set(side * 0.072, 0.048, 0.158);
    eyeAura.rotation.y = side * 0.22;
    skull.add(eyeAura);
  }

  // 3. Sharp Nasal Cavity Recess
  const nose = new THREE.Mesh(skullNasalCavityGeom, skullDarkMat);
  nose.name = 'noseCavityNoOutline';
  nose.position.set(0, 0.008, 0.156);
  nose.rotation.x = -0.14;
  skull.add(nose);

  // 4. Dark Mouth Hollow recessed behind teeth
  const mouthHollow = new THREE.Mesh(lowSphereGeom, skullDarkMat);
  mouthHollow.name = 'mouthNoOutline';
  mouthHollow.scale.set(0.068, 0.038, 0.048);
  mouthHollow.position.set(0, -0.090, 0.088);
  skull.add(mouthHollow);

  // 5. Smoothly Seated Lower Jaw Mandible
  const mandible = new THREE.Mesh(skullMandibleGeom, skullMainMat);
  mandible.position.set(0, -0.082, 0.015);
  mandible.rotation.x = 0.08;
  skull.add(mandible);

  // 6. Clean Sculpted Teeth seated right on Maxilla rim & Mandible crest
  const toothXs = [-0.044, -0.022, 0, 0.022, 0.044];
  for (const tx of toothXs) {
    const zArc = 0.142 - Math.abs(tx) * 0.42;
    const upperTooth = new THREE.Mesh(skullToothGeom, skullBoneMat);
    upperTooth.position.set(tx, -0.074, zArc);
    skull.add(upperTooth);

    const lowerTooth = new THREE.Mesh(skullToothGeom, skullBoneMat);
    lowerTooth.scale.set(0.88, 0.85, 0.88);
    lowerTooth.position.set(tx * 0.92, -0.104, zArc - 0.010);
    skull.add(lowerTooth);
  }

  // 7. Prominent Crossed Real 3D Femurs behind the skull
  const bone1 = new THREE.Mesh(skullFemurGeom, skullBoneMat);
  bone1.rotation.z = Math.PI / 3.7;
  bone1.position.set(0, -0.015, -0.195);
  skull.add(bone1);

  const bone2 = new THREE.Mesh(skullFemurGeom, skullBoneMat);
  bone2.rotation.z = -Math.PI / 3.7;
  bone2.position.set(0, -0.015, -0.228);
  skull.add(bone2);

  return skull;
}

const fallbackItemMat = markShared(
  createStylizedMaterial('chrome_gold', { color: 0xfacc15, metalness: 0.6, roughness: 0.2 })
);

// =========================================================================
// HIGH-DEFINITION SCULPTED POWER-UP ITEMS (14 DISTINCT ITEMS)
// =========================================================================

const powerUpTemplateCache = new Map<PowerUpType, THREE.Group>();

function buildPowerUpTemplate(type: PowerUpType): THREE.Group {
  const group = new THREE.Group();
  group.name = `item_${type}`;

  let lightColor = 0xfef08a;
  if (type === 'speed_up') lightColor = 0x38bdf8;
  else if (type === 'fire_up') lightColor = 0xf97316;
  else if (type === 'bomb_up') lightColor = 0x38bdf8;
  else if (type === 'full_fire') lightColor = 0xfacc15;
  else if (type === 'bomb_kick') lightColor = 0x22d3ee;
  else if (type === 'bomb_throw') lightColor = 0x60a5fa;
  else if (type === 'punch') lightColor = 0xef4444;
  else if (type === 'heart') lightColor = 0xf43f5e;
  else if (type === 'pierce_bomb') lightColor = 0xef4444;
  else if (type === 'rubber_bomb') lightColor = 0x10b981;
  else if (type === 'skull') lightColor = 0xa855f7;
  else if (type === 'egg') lightColor = 0xf59e0b;
  else if (type === 'remote_bomb') lightColor = 0x38bdf8;
  else if (type === 'vest') lightColor = 0xfacc15;

  // 1. Flat ground badge & dual aura rings (stays anchored to floor tile)
  const floorBase = new THREE.Group();
  floorBase.name = 'itemFloorBase';

  const darkPad = new THREE.Mesh(itemDarkPadGeom, itemDarkPadMat);
  darkPad.rotation.x = -Math.PI / 2;
  darkPad.position.y = 0.014;
  floorBase.add(darkPad);

  const floorLight = new THREE.Mesh(itemFloorRingGeom, getItemAuraMat(lightColor, 0.94));
  floorLight.rotation.x = -Math.PI / 2;
  floorLight.position.y = 0.02;
  floorBase.add(floorLight);

  const innerLight = new THREE.Mesh(itemInnerGlowRingGeom, getItemAuraMat(lightColor, 0.58));
  innerLight.rotation.x = -Math.PI / 2;
  innerLight.position.y = 0.022;
  floorBase.add(innerLight);

  group.add(floorBase);

  // 2. Dynamic 3D item body pivot (centered at Y = 0.32 so camera-coupled tilt never clips the floor)
  const visualPivot = new THREE.Group();
  visualPivot.name = 'itemVisualPivot';
  visualPivot.position.set(0, 0.32, 0);
  visualPivot.rotation.order = 'YXZ';
  group.add(visualPivot);

  if (type === 'speed_up') {
    visualPivot.add(buildSpeedUpMesh());
  } else if (type === 'fire_up') {
    visualPivot.add(buildRealisticFireMesh());
  } else if (type === 'bomb_up') {
    visualPivot.add(buildBombUpMesh());
  } else if (type === 'full_fire') {
    visualPivot.add(buildFullFireMesh());
  } else if (type === 'bomb_kick') {
    visualPivot.add(buildBombKickMesh());
  } else if (type === 'bomb_throw') {
    visualPivot.add(buildRealisticWhiteGloveMesh());
  } else if (type === 'punch') {
    visualPivot.add(buildRealisticBoxingGloveMesh());
  } else if (type === 'heart') {
    visualPivot.add(buildHeartMesh());
  } else if (type === 'egg') {
    visualPivot.add(buildRoboticEggMesh());
  } else if (type === 'remote_bomb') {
    visualPivot.add(buildRemoteBombMesh());
  } else if (type === 'pierce_bomb') {
    visualPivot.add(buildPierceBombMesh());
  } else if (type === 'rubber_bomb') {
    const rBomb = createRubberBombMesh();
    rBomb.scale.setScalar(0.68);
    rBomb.position.y = -0.24;
    visualPivot.add(rBomb);
  } else if (type === 'vest') {
    visualPivot.add(buildVestMesh());
  } else if (type === 'skull') {
    visualPivot.add(buildSkullMesh());
  } else {
    const fallback = new THREE.Mesh(medSphereGeom, fallbackItemMat);
    fallback.scale.setScalar(0.2);
    visualPivot.add(fallback);
  }

  // Attach crisp 3D toon outline around item visual body (rubber_bomb already brings its own outline)
  if (type !== 'rubber_bomb') {
    attachInvertedHullOutline(visualPivot, 1.05, 0x05050b);
  }

  // Batch floor base and visual body separately so visualPivot stays freely rotatable toward the camera
  const createdGeoms: THREE.BufferGeometry[] = [];
  mergeStaticGroupMeshes(floorBase, undefined, createdGeoms);
  if (type !== 'rubber_bomb') {
    const trackedClones = consolidateSolidMaterialsForBatching(visualPivot);
    mergeStaticGroupMeshes(visualPivot, undefined, createdGeoms);
    cleanupMergedVertexClones(trackedClones);
  }
  floorBase.traverse((obj) => {
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
  });
  visualPivot.matrixAutoUpdate = true;
  group.matrixAutoUpdate = true;

  for (let i = 0; i < createdGeoms.length; i++) {
    createdGeoms[i].userData.isSharedCache = true;
  }
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.geometry) mesh.geometry.userData.isSharedCache = true;
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        for (let mi = 0; mi < mat.length; mi++) {
          if (mat[mi]) mat[mi].userData.isSharedCache = true;
        }
      } else if (mat) {
        mat.userData.isSharedCache = true;
      }
    }
  });

  return group;
}

export function createPowerUpMesh(type: PowerUpType): THREE.Group {
  let template = powerUpTemplateCache.get(type);
  if (!template) {
    template = buildPowerUpTemplate(type);
    powerUpTemplateCache.set(type, template);
  }
  return template.clone();
}
