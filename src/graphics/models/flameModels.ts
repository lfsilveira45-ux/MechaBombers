import * as THREE from 'three';
import { markShared } from './sharedCache';

// =========================================================================
// 3D VOLUMETRIC FLAMES (Unlit MeshBasicMaterial for 10x faster shading)
// =========================================================================

export type FlameState = 'center' | 'trail' | 'tip';

const flameShortTubeGeom = markShared(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 16));
const flameShortCoreGeom = markShared(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 12));
const flameShortAuraGeom = markShared(new THREE.CylinderGeometry(0.27, 0.27, 0.55, 16));
const flameTubeGeom = markShared(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 16));
const flameCoreTubeGeom = markShared(new THREE.CylinderGeometry(0.14, 0.14, 1.05, 12));
const flameAuraTubeGeom = markShared(new THREE.CylinderGeometry(0.27, 0.27, 1.05, 16));
const flameTipTubeGeom = markShared(new THREE.CylinderGeometry(0.24, 0.24, 0.45, 16));
const flameTipCoreGeom = markShared(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 12));
const flameEnergyRingGeom = markShared(new THREE.TorusGeometry(0.25, 0.022, 8, 16));
const flameBulbGeom = markShared(new THREE.SphereGeometry(0.34, 16, 16));
const flameConeGeom = markShared(new THREE.ConeGeometry(0.24, 0.52, 16));
const flameSpikeGeom = markShared(new THREE.ConeGeometry(0.09, 0.36, 10));
const flameBlastSphereGeom = markShared(new THREE.SphereGeometry(0.40, 16, 16));
const flameBlastAuraGeom = markShared(new THREE.SphereGeometry(0.45, 16, 16));
const flameStarCoreGeom = markShared(new THREE.OctahedronGeometry(0.34, 0));
const flameInnerSparkGeom = markShared(new THREE.IcosahedronGeometry(0.18, 0));
const flameFloorRingGeom = markShared(new THREE.RingGeometry(0.12, 0.44, 24));

interface FlameMaterialSet {
  outerMat: THREE.MeshBasicMaterial;
  midMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
  coronaMat: THREE.MeshBasicMaterial;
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
    midColor = base.clone().lerp(new THREE.Color(0xffffff), 0.35).getHex();
    coreColor = 0xffffff;
    coronaColor = outerColor;
    ringColor = base.clone().lerp(new THREE.Color(0xfef08a), 0.45).getHex();
  } else if (colorTheme === 'colossal_red') {
    outerColor = 0xb91c1c;
    midColor = 0xef4444;
    coreColor = 0xfde047;
    coronaColor = 0xff1111;
  } else if (colorTheme === 'prismatic') {
    outerColor = 0x8b5cf6;
    midColor = 0xd8b4fe;
    coreColor = 0x67e8f9;
    coronaColor = 0x8b5cf6;
  } else if (colorTheme === 'electric_shock') {
    outerColor = 0x0284c7;
    midColor = 0x38bdf8;
    coreColor = 0xe0f2fe;
    coronaColor = 0x00f0ff;
  } else if (colorTheme === 'lightning_orange') {
    outerColor = 0xea580c;
    midColor = 0xfb923c;
    coreColor = 0xfef08a;
    coronaColor = 0xff7700;
  } else if (colorTheme === 'nova_core') {
    outerColor = 0xbe123c;
    midColor = 0xfb7185;
    coreColor = 0xffffff;
    coronaColor = 0xf43f5e;
  }

  const matSet: FlameMaterialSet = {
    outerMat: markShared(new THREE.MeshBasicMaterial({ color: outerColor })),
    midMat: markShared(new THREE.MeshBasicMaterial({ color: midColor })),
    coreMat: markShared(new THREE.MeshBasicMaterial({ color: coreColor })),
    coronaMat: markShared(
      new THREE.MeshBasicMaterial({
        color: coronaColor,
        transparent: true,
        opacity: 0.38,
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

  const { outerMat, midMat, coreMat, coronaMat, ringMat } = getFlameMaterials(colorTheme);

  if (flameType === 'center') {
    const conduits = new THREE.Group();
    conduits.name = 'conduits';

    for (const [rotZ, posX, rotX, posZ] of [
      [-Math.PI / 2, 0.26, 0, 0],
      [Math.PI / 2, -0.26, 0, 0],
      [0, 0, Math.PI / 2, 0.26],
      [0, 0, -Math.PI / 2, -0.26],
    ]) {
      const tube = new THREE.Mesh(flameShortTubeGeom, outerMat);
      if (rotZ) tube.rotation.z = rotZ;
      if (rotX) tube.rotation.x = rotX;
      tube.position.set(posX, 0, posZ);
      conduits.add(tube);

      const core = new THREE.Mesh(flameShortCoreGeom, coreMat);
      if (rotZ) core.rotation.z = rotZ;
      if (rotX) core.rotation.x = rotX;
      core.position.set(posX, 0, posZ);
      conduits.add(core);

      const aura = new THREE.Mesh(flameShortAuraGeom, coronaMat);
      aura.name = 'flameAura';
      if (rotZ) aura.rotation.z = rotZ;
      if (rotX) aura.rotation.x = rotX;
      aura.position.set(posX, 0, posZ);
      conduits.add(aura);
    }

    conduits.position.set(0, 0.36, 0);
    flameGroup.add(conduits);

    const blastShell = new THREE.Mesh(flameBlastSphereGeom, midMat);
    blastShell.name = 'blastShell';
    blastShell.position.set(0, 0.38, 0);
    flameGroup.add(blastShell);

    const blastAura = new THREE.Mesh(flameBlastAuraGeom, coronaMat);
    blastAura.name = 'flameAura';
    blastAura.position.set(0, 0.38, 0);
    flameGroup.add(blastAura);

    const blastCore = new THREE.Mesh(flameStarCoreGeom, coreMat);
    blastCore.name = 'flameCore';
    blastCore.position.set(0, 0.38, 0);
    const sparkNucleus = new THREE.Mesh(flameInnerSparkGeom, coreMat);
    sparkNucleus.name = 'sparkNucleus';
    blastCore.add(sparkNucleus);
    flameGroup.add(blastCore);

    const floorGlow = new THREE.Mesh(flameFloorRingGeom, coronaMat);
    floorGlow.name = 'floorGlow';
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0, 0.02, 0);
    flameGroup.add(floorGlow);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const spike = new THREE.Mesh(flameSpikeGeom, outerMat);
      spike.name = 'spike';
      spike.position.set(Math.cos(a) * 0.32, 0.38, Math.sin(a) * 0.32);
      spike.rotation.z = Math.cos(a) * (-Math.PI / 2);
      spike.rotation.x = Math.sin(a) * (Math.PI / 2);
      flameGroup.add(spike);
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

    for (const rx of [-0.30, 0, 0.30]) {
      const energyRing = new THREE.Mesh(flameEnergyRingGeom, ringMat);
      energyRing.name = 'energyRing';
      energyRing.rotation.y = Math.PI / 2;
      energyRing.position.set(rx, 0, 0);
      beamGroup.add(energyRing);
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

    const baseTube = new THREE.Mesh(flameTipTubeGeom, outerMat);
    baseTube.rotation.z = Math.PI / 2;
    baseTube.position.set(-0.30, 0, 0);
    tipGroup.add(baseTube);

    const baseCore = new THREE.Mesh(flameTipCoreGeom, coreMat);
    baseCore.rotation.z = Math.PI / 2;
    baseCore.position.set(-0.30, 0, 0);
    tipGroup.add(baseCore);

    const bulb = new THREE.Mesh(flameBulbGeom, midMat);
    bulb.scale.set(1.15, 1.15, 1.35);
    bulb.position.set(0.02, 0, 0);
    tipGroup.add(bulb);

    const nose = new THREE.Mesh(flameConeGeom, outerMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.set(0.26, 0, 0);
    tipGroup.add(nose);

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
  });

  return flameGroup;
}
