import * as THREE from 'three';
import { getCrystalNormalTex } from '../mounts/mountShared';
import { markShared } from './sharedCache';

// ---------------------------------------------------------------------------
// 1. PAKUPAKU 3D MISSILE WITH COMBUSTION THRUSTER FLAME
// ---------------------------------------------------------------------------
const missileBodyGeom = markShared(new THREE.CylinderGeometry(0.11, 0.125, 0.54, 16));
const missileNoseGeom = markShared(new THREE.ConeGeometry(0.115, 0.24, 16));
const missileBandGeom = markShared(new THREE.CylinderGeometry(0.128, 0.128, 0.075, 16));
const missileFinGeom = markShared(new THREE.BoxGeometry(0.022, 0.18, 0.16));
const missileNozzleGeom = markShared(new THREE.CylinderGeometry(0.075, 0.105, 0.11, 14));
const missileFlameOuterGeom = markShared(new THREE.ConeGeometry(0.115, 0.48, 14));
const missileFlameInnerGeom = markShared(new THREE.ConeGeometry(0.065, 0.34, 12));
const missileFlameCoronaGeom = markShared(new THREE.SphereGeometry(0.12, 12, 10));

const missileBodyMat = markShared(new THREE.MeshStandardMaterial({
  color: 0xe2e8f0,
  roughness: 0.22,
  metalness: 0.72,
}));
const missileNoseMat = markShared(new THREE.MeshStandardMaterial({
  color: 0xf97316,
  emissive: 0xea580c,
  emissiveIntensity: 0.45,
  roughness: 0.25,
  metalness: 0.45,
}));
const missileTrimMat = markShared(new THREE.MeshStandardMaterial({
  color: 0x16a34a,
  roughness: 0.28,
  metalness: 0.45,
}));
const missileDarkMat = markShared(new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.36,
  metalness: 0.84,
}));
const missileFlameOuterMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xff6a00,
  transparent: true,
  opacity: 0.88,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
const missileFlameInnerMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xfef08a,
  transparent: true,
  opacity: 0.96,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));

export function createPakupakuMissileMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'pakupaku_missile';

  // Forward axis is +Z so rotation.y = Math.atan2(dx, dy) aligns cleanly
  const body = new THREE.Mesh(missileBodyGeom, missileBodyMat);
  body.rotation.x = Math.PI / 2;
  root.add(body);

  const warheadBand = new THREE.Mesh(missileBandGeom, missileTrimMat);
  warheadBand.rotation.x = Math.PI / 2;
  warheadBand.position.z = 0.16;
  root.add(warheadBand);

  const nose = new THREE.Mesh(missileNoseGeom, missileNoseMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 0.39;
  root.add(nose);

  for (let f = 0; f < 4; f++) {
    const finHolder = new THREE.Group();
    finHolder.rotation.z = (f * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(missileFinGeom, missileTrimMat);
    fin.position.set(0, 0.14, -0.18);
    finHolder.add(fin);
    root.add(finHolder);
  }

  const nozzle = new THREE.Mesh(missileNozzleGeom, missileDarkMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.z = -0.31;
  root.add(nozzle);

  const thruster = new THREE.Group();
  thruster.name = 'thrusterFlame';
  thruster.position.set(0, 0, -0.36);

  const flameOuter = new THREE.Mesh(missileFlameOuterGeom, missileFlameOuterMat);
  flameOuter.rotation.x = -Math.PI / 2;
  flameOuter.position.z = -0.22;
  flameOuter.name = 'flameOuter';
  thruster.add(flameOuter);

  const flameInner = new THREE.Mesh(missileFlameInnerGeom, missileFlameInnerMat);
  flameInner.rotation.x = -Math.PI / 2;
  flameInner.position.z = -0.15;
  flameInner.name = 'flameInner';
  thruster.add(flameInner);

  const flameCorona = new THREE.Mesh(missileFlameCoronaGeom, missileFlameOuterMat);
  flameCorona.scale.set(1.0, 1.0, 1.5);
  flameCorona.name = 'flameCorona';
  thruster.add(flameCorona);

  root.add(thruster);
  return root;
}

// ---------------------------------------------------------------------------
// 2. SOLLEON YELLOW SONIC ROAR SHOCKWAVE
// ---------------------------------------------------------------------------
const roarArcGeomA = markShared(new THREE.TorusGeometry(0.45, 0.055, 10, 26, Math.PI * 0.72));
const roarArcGeomB = markShared(new THREE.TorusGeometry(0.75, 0.065, 10, 28, Math.PI * 0.78));
const roarArcGeomC = markShared(new THREE.TorusGeometry(1.08, 0.070, 10, 32, Math.PI * 0.84));
const roarConeMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xfde047,
  transparent: true,
  opacity: 0.78,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  depthWrite: false,
}));
const roarCoreMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xfacc15,
  transparent: true,
  opacity: 0.90,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  depthWrite: false,
}));

export function createSolleonRoarMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'solleon_roar';

  const wave1 = new THREE.Mesh(roarArcGeomA, roarCoreMat.clone());
  wave1.rotation.x = Math.PI / 2;
  wave1.rotation.z = -Math.PI * 0.36;
  wave1.name = 'roarWave1';
  root.add(wave1);

  const wave2 = new THREE.Mesh(roarArcGeomB, roarConeMat.clone());
  wave2.rotation.x = Math.PI / 2;
  wave2.rotation.z = -Math.PI * 0.39;
  wave2.position.z = 0.25;
  wave2.name = 'roarWave2';
  root.add(wave2);

  const wave3 = new THREE.Mesh(roarArcGeomC, roarConeMat.clone());
  wave3.rotation.x = Math.PI / 2;
  wave3.rotation.z = -Math.PI * 0.42;
  wave3.position.z = 0.55;
  wave3.name = 'roarWave3';
  root.add(wave3);

  return root;
}

// ---------------------------------------------------------------------------
// 3. BOREALIS BLUE ICE BREATH MIST & SHARDS
// ---------------------------------------------------------------------------
const frostCloudGeom = markShared(new THREE.IcosahedronGeometry(0.26, 1));
const frostShardGeom = markShared(new THREE.ConeGeometry(0.08, 0.32, 5));

export function createBorealisFrostMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'borealis_frost';

  const mistGroup = new THREE.Group();
  mistGroup.name = 'frostMistGroup';

  const cloudColors = [0x38bdf8, 0x7dd3fc, 0xbae6fd, 0xe0f2fe];
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: cloudColors[i % cloudColors.length],
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(frostCloudGeom, mat);
    const t = i / 11;
    const spread = 0.14 + t * 0.85;
    const side = ((i % 3) - 1) * spread * 0.55;
    const up = (((i + 1) % 3) - 1) * 0.16;
    puff.position.set(side, up, 0.35 + t * 3.1);
    const baseScale = 0.55 + t * 1.15;
    puff.scale.setScalar(baseScale);
    puff.userData = { baseZ: puff.position.z, baseX: puff.position.x, baseY: puff.position.y, baseScale };
    mistGroup.add(puff);
  }
  root.add(mistGroup);

  const shardGroup = new THREE.Group();
  shardGroup.name = 'frostShardGroup';
  for (let s = 0; s < 10; s++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: s % 2 === 0 ? 0x7dd3fc : 0xffffff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shard = new THREE.Mesh(frostShardGeom, sMat);
    const t = (s + 0.5) / 10;
    shard.rotation.x = Math.PI / 2;
    shard.position.set(
      Math.sin(s * 2.1) * (0.18 + t * 0.72),
      Math.cos(s * 1.7) * 0.22,
      0.45 + t * 2.95
    );
    shardGroup.add(shard);
  }
  root.add(shardGroup);

  return root;
}

// ---------------------------------------------------------------------------
// 4. BAZOOKA PLASMA CANNON BLAST BEAM
// ---------------------------------------------------------------------------
const bazookaBeamOuterGeom = markShared(new THREE.CylinderGeometry(0.28, 0.18, 1.0, 16, 1, true));
const bazookaBeamCoreGeom = markShared(new THREE.CylinderGeometry(0.11, 0.08, 1.0, 12));
const bazookaMuzzleRingGeom = markShared(new THREE.TorusGeometry(0.32, 0.045, 8, 22));

export function createBazookaBeamMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'bazooka_beam';

  const outerMat = new THREE.MeshBasicMaterial({
    color: 0xe879f9,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const outerBeam = new THREE.Mesh(bazookaBeamOuterGeom, outerMat);
  outerBeam.rotation.x = Math.PI / 2;
  outerBeam.position.z = 0.5;
  outerBeam.name = 'outerBeam';
  root.add(outerBeam);

  const coreBeam = new THREE.Mesh(bazookaBeamCoreGeom, coreMat);
  coreBeam.rotation.x = Math.PI / 2;
  coreBeam.position.z = 0.5;
  coreBeam.name = 'coreBeam';
  root.add(coreBeam);

  const muzzleRing = new THREE.Mesh(bazookaMuzzleRingGeom, coreMat);
  muzzleRing.position.z = 0.08;
  muzzleRing.name = 'muzzleRing';
  root.add(muzzleRing);

  return root;
}

// ---------------------------------------------------------------------------
// 5. UMBRA PURPLE/VIOLET BLACK HOLE VORTEX WITH SPARKS
// ---------------------------------------------------------------------------
const bhCoreGeom = markShared(new THREE.SphereGeometry(0.42, 24, 18));
const bhHaloGeom = markShared(new THREE.TorusGeometry(0.56, 0.085, 10, 32));
const bhDiscGeom = markShared(new THREE.RingGeometry(0.36, 1.05, 32));
const bhSparkGeom = markShared(new THREE.OctahedronGeometry(0.065, 0));

const bhCoreMat = markShared(new THREE.MeshBasicMaterial({
  color: 0x05020d,
}));
const bhSparkMats = [0x9333ea, 0xd946ef, 0xa855f7, 0xf0abfc].map((c) =>
  markShared(new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }))
);

export function createUmbraBlackHoleMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'umbra_blackhole';

  const core = new THREE.Mesh(bhCoreGeom, bhCoreMat);
  core.name = 'bhCore';
  root.add(core);

  const halo = new THREE.Mesh(
    bhHaloGeom,
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.rotation.x = Math.PI / 2;
  halo.name = 'bhHalo';
  root.add(halo);

  const disc = new THREE.Mesh(
    bhDiscGeom,
    new THREE.MeshBasicMaterial({
      color: 0x9333ea,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.name = 'bhDisc';
  root.add(disc);

  const sparkGroup = new THREE.Group();
  sparkGroup.name = 'bhSparks';
  for (let i = 0; i < 18; i++) {
    const spark = new THREE.Mesh(bhSparkGeom, bhSparkMats[i % bhSparkMats.length]);
    const angle = (i / 18) * Math.PI * 2;
    const orbitR = 0.55 + (i % 3) * 0.24;
    const height = (i % 4) * 0.18 - 0.1;
    spark.position.set(Math.cos(angle) * orbitR, height, Math.sin(angle) * orbitR);
    spark.userData = { angle, orbitR, height, speed: 4.5 + (i % 3) * 1.8 };
    sparkGroup.add(spark);
  }
  root.add(sparkGroup);

  return root;
}

// ---------------------------------------------------------------------------
// 6. BOREALIS ICE CRYSTAL ENCASEMENT (FROZEN VICTIM BLOCK)
// ---------------------------------------------------------------------------
const iceBlockGeom = markShared(new THREE.CylinderGeometry(0.62, 0.74, 1.48, 7));
const iceShardGeom = markShared(new THREE.ConeGeometry(0.24, 0.72, 5));

export function createIceEncaseMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'ice_encase';

  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    normalMap: getCrystalNormalTex(),
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.08,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const block = new THREE.Mesh(iceBlockGeom, iceMat);
  block.position.y = 0.74;
  block.name = 'iceBlock';
  root.add(block);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const shard = new THREE.Mesh(iceShardGeom, iceMat);
    shard.position.set(Math.cos(a) * 0.42, 0.34 + (i % 2) * 0.25, Math.sin(a) * 0.42);
    shard.rotation.z = -Math.cos(a) * 0.38;
    shard.rotation.x = Math.sin(a) * 0.38;
    root.add(shard);
  }

  return root;
}
