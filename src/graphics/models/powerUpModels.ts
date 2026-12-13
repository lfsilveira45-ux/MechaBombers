import * as THREE from 'three';
import { PowerUpType } from '../../game/types';
import { getRoboticEggTexture } from '../textureGenerator';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import {
  markShared,
  medSphereGeom,
  lowSphereGeom,
  boxGeom,
  medCylinderGeom,
  lowCylinderGeom,
  medConeGeom,
  lowConeGeom,
} from './sharedCache';
import { createRubberBombMesh } from './bombModels';
import {
  createStylizedMaterial,
  consolidateSolidMaterialsForBatching,
  cleanupMergedVertexClones,
} from '../stylizedLighting';

// ---------------------------------------------------------------------------
// SHARED POWER-UP GEOMETRIES & MATERIALS (Zero per-spawn allocations)
// ---------------------------------------------------------------------------

// Fire-Up shared resources
const fireBaseTorusGeom = markShared(new THREE.TorusGeometry(0.175, 0.045, 8, 16));
const fireCoreMat = markShared(createStylizedMaterial('gloss_candy', {
  color: 0xffffff,
  emissive: 0xfef08a,
  emissiveIntensity: 1.9,
  roughness: 0.2,
}));
const fireYellowFlameMat = markShared(createStylizedMaterial('gloss_candy', {
  color: 0xfacc15,
  emissive: 0xf59e0b,
  emissiveIntensity: 1.45,
  roughness: 0.25,
}));
const fireOrangeFlameMat = markShared(createStylizedMaterial('gloss_candy', {
  color: 0xf97316,
  emissive: 0xea580c,
  emissiveIntensity: 1.15,
  roughness: 0.3,
}));
const fireScarletFlameMat = markShared(createStylizedMaterial('gloss_candy', {
  color: 0xdc2626,
  emissive: 0x991b1b,
  emissiveIntensity: 0.85,
  roughness: 0.35,
}));
const fireEmberMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xfef08a,
}));

// Realistic 3D Fire Model for Fire-Up Item (Volumetric licking flames & incandescent core)
function buildRealisticFireMesh(): THREE.Group {
  const fireGroup = new THREE.Group();
  fireGroup.name = 'realistic_fire';
  fireGroup.position.y = 0;
  fireGroup.scale.setScalar(1.12);

  // Base bed of fiery incandescent hearth
  const baseTorus = new THREE.Mesh(fireBaseTorusGeom, fireScarletFlameMat);
  baseTorus.rotation.x = Math.PI / 2;
  baseTorus.position.y = -0.04;
  fireGroup.add(baseTorus);

  // Central intense white-yellow incandescent core spire
  const coreSpire = new THREE.Mesh(medConeGeom, fireCoreMat);
  coreSpire.scale.set(0.13, 0.40, 0.13);
  coreSpire.position.set(0, 0.14, 0);
  fireGroup.add(coreSpire);

  const coreBulb = new THREE.Mesh(medSphereGeom, fireCoreMat);
  coreBulb.scale.set(0.16, 0.17, 0.16);
  coreBulb.position.set(0, 0.04, 0);
  fireGroup.add(coreBulb);

  // Main soaring flame tongue (curled slightly backward & upward)
  const mainFlame = new THREE.Mesh(medConeGeom, fireYellowFlameMat);
  mainFlame.scale.set(0.19, 0.54, 0.17);
  mainFlame.position.set(0.01, 0.21, -0.02);
  mainFlame.rotation.set(-0.15, 0.2, 0.08);
  fireGroup.add(mainFlame);

  // Swirling licking flame tongues in spiral formation
  const tongueConfigs = [
    { scale: [0.13, 0.45, 0.12], rot: [0.22, 0, 0.18], pos: [0.075, 0.16, 0.04], mat: fireOrangeFlameMat },
    { scale: [0.12, 0.42, 0.11], rot: [-0.18, 0.4, -0.22], pos: [-0.065, 0.14, 0.05], mat: fireOrangeFlameMat },
    { scale: [0.135, 0.47, 0.12], rot: [-0.25, -0.3, 0.12], pos: [-0.02, 0.17, -0.065], mat: fireScarletFlameMat },
    { scale: [0.09, 0.34, 0.09], rot: [0.32, 0.8, -0.15], pos: [0.085, 0.10, -0.05], mat: fireScarletFlameMat },
    { scale: [0.095, 0.36, 0.09], rot: [0.15, -0.7, -0.30], pos: [-0.085, 0.11, -0.03], mat: fireOrangeFlameMat },
  ];

  for (const cfg of tongueConfigs) {
    const tongue = new THREE.Mesh(medConeGeom, cfg.mat);
    tongue.scale.set(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
    tongue.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    tongue.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    fireGroup.add(tongue);
  }

  // 4 glowing embers floating upward
  const emberCoords = [
    [0.10, 0.38, 0.06, 0.024],
    [-0.09, 0.34, -0.05, 0.020],
    [0.04, 0.46, -0.04, 0.018],
    [-0.06, 0.42, 0.08, 0.022],
  ];
  for (const [ex, ey, ez, es] of emberCoords) {
    const ember = new THREE.Mesh(lowSphereGeom, fireEmberMat);
    ember.name = 'emberGlow';
    ember.scale.set(es, es * 1.4, es);
    ember.position.set(ex, ey, ez);
    fireGroup.add(ember);
  }

  return fireGroup;
}

// White Glove shared resources
const wgCuffRimGeom = markShared(new THREE.TorusGeometry(0.148, 0.036, 8, 18));
const wgCuffBodyGeom = markShared(new THREE.CylinderGeometry(0.135, 0.115, 0.10, 14));
const wgSnapGeom = markShared(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 10));
const wgWristGeom = markShared(new THREE.CylinderGeometry(0.122, 0.128, 0.08, 14));
const wgLeatherMat = markShared(createStylizedMaterial('painted_armor', {
  color: 0xfafafa,
  roughness: 0.25,
  metalness: 0.08,
}));
const wgCuffTrimMat = markShared(createStylizedMaterial('painted_armor', {
  color: 0x2563eb,
  roughness: 0.22,
  metalness: 0.25,
}));
const wgSeamMat = markShared(createStylizedMaterial('matte', {
  color: 0xcbd5e1,
  roughness: 0.45,
  metalness: 0.05,
}));
const wgGoldButtonMat = markShared(createStylizedMaterial('chrome_gold', {
  color: 0xf59e0b,
  roughness: 0.20,
  metalness: 0.90,
}));

// Realistic 3D White Leather Glove for Bomb-Throw Item (Anatomical palm, articulated fingers, cuff & stitch seams)
function buildRealisticWhiteGloveMesh(): THREE.Group {
  const gloveGroup = new THREE.Group();
  gloveGroup.name = 'realistic_white_glove';
  gloveGroup.position.y = 0;

  // 1. Turned gauntlet cuff with high-contrast royal blue rim so white leather pops on bright floors
  const cuffRim = new THREE.Mesh(wgCuffRimGeom, wgCuffTrimMat);
  cuffRim.rotation.x = Math.PI / 2;
  cuffRim.position.set(0, -0.16, 0);
  gloveGroup.add(cuffRim);

  const cuffBody = new THREE.Mesh(wgCuffBodyGeom, wgCuffTrimMat);
  cuffBody.position.set(0, -0.11, 0);
  gloveGroup.add(cuffBody);

  // Brass snap button on side of cuff
  const snapButton = new THREE.Mesh(wgSnapGeom, wgGoldButtonMat);
  snapButton.rotation.z = Math.PI / 2;
  snapButton.position.set(-0.14, -0.11, 0.02);
  gloveGroup.add(snapButton);

  // 2. Wrist section tapering slightly
  const wrist = new THREE.Mesh(wgWristGeom, wgLeatherMat);
  wrist.position.set(0, -0.04, 0);
  gloveGroup.add(wrist);

  // 3. Palm & Metacarpus (anatomical curvature, slightly flared at knuckles)
  const palm = new THREE.Mesh(boxGeom, wgLeatherMat);
  palm.scale.set(0.25, 0.19, 0.13);
  palm.position.set(0, 0.06, 0);
  gloveGroup.add(palm);

  // Thenar eminence (fleshy thumb base pad)
  const thenar = new THREE.Mesh(medSphereGeom, wgLeatherMat);
  thenar.scale.set(0.085, 0.105, 0.085);
  thenar.position.set(-0.095, 0.03, 0.03);
  gloveGroup.add(thenar);

  // 3 Classic raised leather back-of-hand stitch cords (point de broderie)
  for (let s = -1; s <= 1; s++) {
    const stitch = new THREE.Mesh(lowCylinderGeom, wgSeamMat);
    stitch.scale.set(0.009, 0.13, 0.009);
    stitch.position.set(s * 0.046, 0.06, -0.068);
    stitch.rotation.z = s * 0.08;
    gloveGroup.add(stitch);
  }

  // Knuckle bar ridge across the front
  const knuckleBar = new THREE.Mesh(medCylinderGeom, wgLeatherMat);
  knuckleBar.scale.set(0.026, 0.23, 0.032);
  knuckleBar.rotation.z = Math.PI / 2;
  knuckleBar.position.set(0, 0.14, 0);
  gloveGroup.add(knuckleBar);

  // 4. Opposable Thumb (2 articulated segments)
  const thumbBase = new THREE.Group();
  thumbBase.position.set(-0.125, 0.04, 0.04);
  thumbBase.rotation.set(-0.35, 0.45, -0.45);

  const thumbProximal = new THREE.Mesh(lowCylinderGeom, wgLeatherMat);
  thumbProximal.scale.set(0.044, 0.095, 0.044);
  thumbProximal.position.set(0, 0.04, 0);
  thumbBase.add(thumbProximal);

  const thumbDistal = new THREE.Mesh(lowSphereGeom, wgLeatherMat);
  thumbDistal.scale.set(0.042, 0.072, 0.040);
  thumbDistal.position.set(0, 0.10, 0.015);
  thumbDistal.rotation.x = -0.3;
  thumbBase.add(thumbDistal);

  gloveGroup.add(thumbBase);

  // 5. Four Articulated Fingers (Index, Middle, Ring, Pinky) with natural curve
  const fingerConfigs = [
    { name: 'index', x: -0.078, length: 0.155, radius: 0.036, spread: -0.08, curl: 0.28 },
    { name: 'middle', x: -0.026, length: 0.175, radius: 0.037, spread: -0.02, curl: 0.24 },
    { name: 'ring', x: 0.030, length: 0.16, radius: 0.035, spread: 0.05, curl: 0.28 },
    { name: 'pinky', x: 0.082, length: 0.135, radius: 0.032, spread: 0.14, curl: 0.35 },
  ];

  for (const fc of fingerConfigs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fc.x, 0.15, 0);
    fGroup.rotation.z = fc.spread;
    fGroup.rotation.x = fc.curl;

    // Proximal phalanx
    const pPhalanx = new THREE.Mesh(lowCylinderGeom, wgLeatherMat);
    pPhalanx.scale.set(fc.radius, fc.length * 0.48, fc.radius);
    pPhalanx.position.set(0, fc.length * 0.24, 0);
    fGroup.add(pPhalanx);

    // Intermediate joint
    const joint = new THREE.Mesh(lowSphereGeom, wgLeatherMat);
    joint.scale.set(fc.radius * 1.05, fc.radius * 1.05, fc.radius * 1.05);
    joint.position.set(0, fc.length * 0.48, 0);
    fGroup.add(joint);

    // Distal phalanx with curved fingertip pad
    const dGroup = new THREE.Group();
    dGroup.position.set(0, fc.length * 0.48, 0);
    dGroup.rotation.x = 0.25;

    const dPhalanx = new THREE.Mesh(lowCylinderGeom, wgLeatherMat);
    dPhalanx.scale.set(fc.radius * 0.9, fc.length * 0.46, fc.radius * 0.9);
    dPhalanx.position.set(0, fc.length * 0.23, 0);
    dGroup.add(dPhalanx);

    const tip = new THREE.Mesh(lowSphereGeom, wgLeatherMat);
    tip.scale.set(fc.radius * 0.88, fc.radius * 0.95, fc.radius * 0.85);
    tip.position.set(0, fc.length * 0.46, 0);
    dGroup.add(tip);

    fGroup.add(dGroup);
    gloveGroup.add(fGroup);
  }

  // Upright 3/4 pose; in-game camera tilt is applied dynamically to itemVisualPivot
  gloveGroup.rotation.x = 0;
  gloveGroup.rotation.y = 0.24;
  gloveGroup.rotation.z = -0.06;

  return gloveGroup;
}

// Boxing Glove shared resources
const bgWristWrapGeom = markShared(new THREE.TorusGeometry(0.145, 0.025, 8, 18));
const bgTopPipingGeom = markShared(new THREE.TorusGeometry(0.148, 0.017, 6, 18));
const bgRedLeatherMat = markShared(createStylizedMaterial('gloss_candy', {
  color: 0xef4444,
  roughness: 0.18,
  metalness: 0.12,
}));
const bgDeepRedMat = markShared(createStylizedMaterial('matte', {
  color: 0xb91c1c,
  roughness: 0.32,
  metalness: 0.06,
}));
const bgWhitePipingMat = markShared(createStylizedMaterial('matte', {
  color: 0xf8fafc,
  roughness: 0.28,
  metalness: 0.05,
}));
const bgLaceMat = markShared(createStylizedMaterial('matte', {
  color: 0xf1f5f9,
  roughness: 0.40,
}));
const bgGoldEyeletMat = markShared(createStylizedMaterial('chrome_gold', {
  color: 0xfacc15,
  metalness: 0.90,
  roughness: 0.15,
}));
const bgDarkGripMat = markShared(createStylizedMaterial('matte', {
  color: 0x1f2937,
  roughness: 0.50,
}));

/**
 * Realistic 3D Red Leather Boxing Glove Item (Punch / Luva de Boxe):
 * High-definition anatomical boxing glove with sculpted 4-finger curled fist rolls,
 * safety thumb webbing strap, padded knuckle shield, palm grip bar, laced wrist cuff with white piping.
 */
function buildRealisticBoxingGloveMesh(): THREE.Group {
  const glove = new THREE.Group();
  glove.name = 'realistic_boxing_glove';
  glove.position.y = 0;

  // 1. Main Knuckle Shock-Absorption Pad (Crown of the glove)
  const knuckleCrown = new THREE.Mesh(medSphereGeom, bgRedLeatherMat);
  knuckleCrown.scale.set(0.25, 0.23, 0.19);
  knuckleCrown.position.set(0, 0.08, 0.02);
  glove.add(knuckleCrown);

  // Front striking face flatter contour
  const punchFace = new THREE.Mesh(boxGeom, bgRedLeatherMat);
  punchFace.scale.set(0.23, 0.19, 0.105);
  punchFace.position.set(0, 0.09, 0.10);
  glove.add(punchFace);

  // 2. Anatomical Palm & Internal Fist Grip Bar
  const palmBack = new THREE.Mesh(boxGeom, bgDeepRedMat);
  palmBack.scale.set(0.21, 0.165, 0.085);
  palmBack.position.set(0, 0.02, -0.05);
  glove.add(palmBack);

  const gripBar = new THREE.Mesh(lowCylinderGeom, bgDarkGripMat);
  gripBar.scale.set(0.028, 0.18, 0.028);
  gripBar.rotation.z = Math.PI / 2;
  gripBar.position.set(0, -0.01, 0.02);
  glove.add(gripBar);

  // 3. Sculpted 4 Curled Fingers (Index, Middle, Ring, Pinky)
  const fingerConfigs = [
    { name: 'index', x: -0.072, width: 0.046, drop: 0.00, curl: 0.04 },
    { name: 'middle', x: -0.024, width: 0.048, drop: 0.01, curl: 0.05 },
    { name: 'ring', x: 0.024, width: 0.046, drop: 0.00, curl: 0.04 },
    { name: 'pinky', x: 0.070, width: 0.042, drop: -0.015, curl: 0.03 },
  ];

  for (const f of fingerConfigs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(f.x, 0.04 + f.drop, 0.08);

    // Knuckle curl segment
    const knuckSegment = new THREE.Mesh(lowCylinderGeom, bgRedLeatherMat);
    knuckSegment.scale.set(f.width * 0.48, 0.08, f.width * 0.48);
    knuckSegment.rotation.x = Math.PI / 2.2;
    knuckSegment.position.set(0, 0.02, 0.04);
    fGroup.add(knuckSegment);

    // Curled tip folding back toward palm
    const tipFold = new THREE.Mesh(lowSphereGeom, bgRedLeatherMat);
    tipFold.scale.set(f.width * 0.45, 0.045, 0.04);
    tipFold.position.set(0, -0.03, 0.02);
    fGroup.add(tipFold);

    // Finger seam division line
    const seam = new THREE.Mesh(boxGeom, bgDeepRedMat);
    seam.scale.set(0.005, 0.10, 0.08);
    seam.position.set(f.width * 0.5, 0, 0.03);
    fGroup.add(seam);

    glove.add(fGroup);
  }

  // 4. Anatomical Thumb with Safety Webbing Strap (attached to side of fist)
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-0.135, 0.04, 0.03);
  thumbGroup.rotation.set(-0.25, 0.35, -0.45);

  const thumbBody = new THREE.Mesh(lowCylinderGeom, bgRedLeatherMat);
  thumbBody.scale.set(0.052, 0.12, 0.052);
  thumbBody.position.set(0, 0.05, 0);
  thumbGroup.add(thumbBody);

  const thumbTip = new THREE.Mesh(lowSphereGeom, bgRedLeatherMat);
  thumbTip.scale.set(0.054, 0.056, 0.052);
  thumbTip.position.set(0, 0.11, 0.01);
  thumbGroup.add(thumbTip);

  // Safety lock leather strap connecting thumb to main knuckle body
  const safetyStrap = new THREE.Mesh(boxGeom, bgDeepRedMat);
  safetyStrap.scale.set(0.06, 0.03, 0.06);
  safetyStrap.position.set(0.04, 0.06, 0.02);
  thumbGroup.add(safetyStrap);

  glove.add(thumbGroup);

  // 5. Reinforced Wrist Support Cuff with White Piping & Laces
  const cuffGroup = new THREE.Group();
  cuffGroup.position.set(0, -0.14, -0.01);

  const cuffBody = new THREE.Mesh(medCylinderGeom, bgRedLeatherMat);
  cuffBody.scale.set(0.142, 0.125, 0.122);
  cuffGroup.add(cuffBody);

  // Padded white wrist wrap collar for crisp contrast against red leather
  const wristWrap = new THREE.Mesh(bgWristWrapGeom, bgWhitePipingMat);
  wristWrap.rotation.x = Math.PI / 2;
  wristWrap.position.y = 0.04;
  cuffGroup.add(wristWrap);

  // Top gold piping rim
  const topPiping = new THREE.Mesh(bgTopPipingGeom, bgGoldEyeletMat);
  topPiping.rotation.x = Math.PI / 2;
  topPiping.position.y = -0.06;
  cuffGroup.add(topPiping);

  // Palm-side lace-up slit with criss-cross laces
  for (let l = -0.04; l <= 0.04; l += 0.025) {
    const eyeletL = new THREE.Mesh(lowCylinderGeom, bgGoldEyeletMat);
    eyeletL.scale.set(0.012, 0.008, 0.012);
    eyeletL.rotation.x = Math.PI / 2;
    eyeletL.position.set(-0.04, l, -0.12);
    cuffGroup.add(eyeletL);

    const eyeletR = new THREE.Mesh(lowCylinderGeom, bgGoldEyeletMat);
    eyeletR.scale.set(0.012, 0.008, 0.012);
    eyeletR.rotation.x = Math.PI / 2;
    eyeletR.position.set(0.04, l, -0.12);
    cuffGroup.add(eyeletR);

    // Criss-cross lace segment
    const lace = new THREE.Mesh(lowCylinderGeom, bgLaceMat);
    lace.scale.set(0.008, 0.085, 0.008);
    lace.rotation.z = Math.PI / 2.5;
    lace.position.set(0, l, -0.122);
    cuffGroup.add(lace);
  }

  // Boxing Brand Patch on Back of Wrist
  const patch = new THREE.Mesh(boxGeom, bgWhitePipingMat);
  patch.scale.set(0.12, 0.05, 0.01);
  patch.position.set(0, 0, 0.122);
  cuffGroup.add(patch);

  glove.add(cuffGroup);

  // Energetic upright 3/4 pose; in-game camera tilt is applied dynamically to itemVisualPivot
  glove.rotation.x = 0.06;
  glove.rotation.y = 0.34;
  glove.rotation.z = -0.10;

  return glove;
}

// Robotic Egg shared resources
const eggEquatorFlangeGeom = markShared(new THREE.TorusGeometry(0.232, 0.018, 6, 20));
const eggVisorSlitGeom = markShared(new THREE.TorusGeometry(0.18, 0.016, 6, 16, Math.PI * 0.75));
const eggBaseRingGeom = markShared(new THREE.TorusGeometry(0.22, 0.026, 8, 20));
const eggMagFieldGeom = markShared(new THREE.RingGeometry(0.12, 0.20, 18));
const eggDarkCarbonMat = markShared(createStylizedMaterial('metal', {
  color: 0x1e293b,
  metalness: 0.82,
  roughness: 0.30,
}));
const eggCyanSensorMat = markShared(new THREE.MeshBasicMaterial({ color: 0x00f0ff }));
const eggAmberLedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
const eggCradleMat = markShared(createStylizedMaterial('metal', {
  color: 0x0f172a,
  metalness: 0.90,
  roughness: 0.25,
}));
const eggMagFieldMat = markShared(new THREE.MeshBasicMaterial({
  color: 0x00f0ff,
  transparent: true,
  opacity: 0.75,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
}));
let cachedEggTitaniumMat: THREE.MeshStandardMaterial | null = null;
function getEggTitaniumMat(): THREE.MeshStandardMaterial {
  if (!cachedEggTitaniumMat) {
    cachedEggTitaniumMat = markShared(createStylizedMaterial('metal', {
      map: getRoboticEggTexture(),
      color: 0x94a3b8,
      metalness: 0.88,
      roughness: 0.20,
    }));
  }
  return cachedEggTitaniumMat;
}

/**
 * High-Definition Sci-Fi Robotic Egg (Item Ovo):
 * Procedural titanium carapace with dedicated robotic egg texture,
 * mechanical equatorial docking flange with hex-bolts, glowing cyan sensor slit,
 * and high-tech anti-gravity magnetic levitation cradle base.
 */
function buildRoboticEggMesh(): THREE.Group {
  const eggGroup = new THREE.Group();
  eggGroup.name = 'robotic_egg';
  eggGroup.position.y = 0;

  // 1. Robotic Ovoid Capsule Body
  const eggShell = new THREE.Mesh(medSphereGeom, getEggTitaniumMat());
  eggShell.scale.set(0.23, 0.31, 0.23);
  eggShell.position.set(0, 0.06, 0);
  eggGroup.add(eggShell);

  // 2. Mechanical Equatorial Seam & Hex-Bolt Flange
  const equatorFlange = new THREE.Mesh(eggEquatorFlangeGeom, eggDarkCarbonMat);
  equatorFlange.rotation.x = Math.PI / 2;
  equatorFlange.position.y = 0.06;
  eggGroup.add(equatorFlange);

  // 6 Perimeter Hex-Bolts / Power Couplings around equator
  for (let b = 0; b < 6; b++) {
    const ang = (b * Math.PI * 2) / 6;
    const bolt = new THREE.Mesh(lowCylinderGeom, eggDarkCarbonMat);
    bolt.scale.set(0.014, 0.016, 0.014);
    bolt.position.set(Math.cos(ang) * 0.24, 0.06, Math.sin(ang) * 0.24);
    bolt.rotation.y = ang;
    eggGroup.add(bolt);
  }

  // 3. Cybernetic Optical Scanner Visor (Upper dome slit)
  const visorSlit = new THREE.Mesh(eggVisorSlitGeom, eggCyanSensorMat);
  visorSlit.name = 'visorGlowSlit';
  visorSlit.rotation.x = Math.PI / 2.3;
  visorSlit.rotation.z = -Math.PI * 0.375;
  visorSlit.position.set(0, 0.18, 0.08);
  eggGroup.add(visorSlit);

  // 2 Amber Diagnostic LEDs (named *Glow to omit unnecessary micro-outlines)
  const ledL = new THREE.Mesh(lowSphereGeom, eggAmberLedMat);
  ledL.name = 'ledGlowL';
  ledL.scale.set(0.015, 0.015, 0.015);
  ledL.position.set(-0.06, 0.12, 0.21);
  eggGroup.add(ledL);

  const ledR = new THREE.Mesh(lowSphereGeom, eggAmberLedMat);
  ledR.name = 'ledGlowR';
  ledR.scale.set(0.015, 0.015, 0.015);
  ledR.position.set(0.06, 0.12, 0.21);
  eggGroup.add(ledR);

  // 4. Sci-Fi Anti-Gravity Magnetic Levitation Cradle
  const cradle = new THREE.Group();
  cradle.position.y = -0.14;

  // Base circular induction ring
  const baseRing = new THREE.Mesh(eggBaseRingGeom, eggCradleMat);
  baseRing.rotation.x = Math.PI / 2;
  cradle.add(baseRing);

  // Cyan Magnetic Levitation Glow Ring
  const magField = new THREE.Mesh(eggMagFieldGeom, eggMagFieldMat);
  magField.name = 'magFieldGlow';
  magField.rotation.x = -Math.PI / 2;
  magField.position.y = 0.04;
  cradle.add(magField);

  // 3 Curved Magnetic Emitter Prongs pointing upward to hold the egg
  for (let p = 0; p < 3; p++) {
    const pAng = (p * Math.PI * 2) / 3;
    const prong = new THREE.Mesh(boxGeom, eggCradleMat);
    prong.scale.set(0.045, 0.14, 0.035);
    prong.position.set(Math.cos(pAng) * 0.23, 0.07, Math.sin(pAng) * 0.23);
    prong.rotation.y = -pAng;
    prong.rotation.z = 0.22;
    cradle.add(prong);

    // Tip glow emitter
    const emitter = new THREE.Mesh(lowSphereGeom, eggCyanSensorMat);
    emitter.name = 'emitterGlow';
    emitter.scale.set(0.018, 0.018, 0.018);
    emitter.position.set(Math.cos(pAng) * 0.215, 0.14, Math.sin(pAng) * 0.215);
    cradle.add(emitter);
  }

  eggGroup.add(cradle);

  return eggGroup;
}

// Shared Power-Up High-Contrast Base Pad & Dual Aura Rings
const itemDarkPadGeom = markShared(new THREE.CircleGeometry(0.42, 24));
const itemDarkPadMat = markShared(new THREE.MeshBasicMaterial({
  color: 0x081020,
  side: THREE.DoubleSide,
}));
const itemFloorRingGeom = markShared(new THREE.RingGeometry(0.31, 0.44, 24));
const itemInnerGlowRingGeom = markShared(new THREE.RingGeometry(0.14, 0.22, 20));
const itemAuraMatCache = new Map<number, THREE.MeshBasicMaterial>();
function getItemAuraMat(color: number, opacity = 0.94): THREE.MeshBasicMaterial {
  const key = color * 100 + Math.round(opacity * 100);
  let mat = itemAuraMatCache.get(key);
  if (!mat) {
    mat = markShared(new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
    }));
    itemAuraMatCache.set(key, mat);
  }
  return mat;
}

const bombUpEquatorGeom = markShared(new THREE.TorusGeometry(0.265, 0.026, 8, 20));
const fullFireStarburstGeom = markShared(new THREE.OctahedronGeometry(0.35, 0));
const heartHaloGeom = markShared(new THREE.TorusGeometry(0.26, 0.026, 8, 20));

const sharedGoldMetalMat = markShared(createStylizedMaterial('chrome_gold', { color: 0xfacc15, metalness: 0.88, roughness: 0.15 }));
const sharedWhiteMat = markShared(createStylizedMaterial('painted_armor', { color: 0xffffff, roughness: 0.22 }));

const speedSkateMat = markShared(createStylizedMaterial('painted_armor', { color: 0x0ea5e9, roughness: 0.20, metalness: 0.28 }));
const speedFrameMat = markShared(createStylizedMaterial('chrome_gold', { color: 0xcbd5e1, metalness: 0.85, roughness: 0.15 }));
const speedWheelMat = markShared(createStylizedMaterial('gloss_candy', { color: 0xfacc15, roughness: 0.22, metalness: 0.18 }));
const speedGoldMat = markShared(createStylizedMaterial('chrome_gold', { color: 0xfacc15, metalness: 0.85, roughness: 0.15 }));

const bombUpBodyMat = markShared(createStylizedMaterial('painted_armor', { color: 0x3b4963, metalness: 0.55, roughness: 0.20 }));
const bombUpCyanBandMat = markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
const bombUpBrassMat = markShared(createStylizedMaterial('chrome_gold', { color: 0xf59e0b, metalness: 0.88, roughness: 0.15 }));
const bombUpSparkMat = markShared(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

const fullFireGoldMat = markShared(createStylizedMaterial('chrome_gold', {
  color: 0xfacc15,
  metalness: 0.92,
  roughness: 0.12,
  emissive: 0xca8a04,
  emissiveIntensity: 0.45,
}));
const fullFireRedMat = markShared(createStylizedMaterial('gloss_candy', { color: 0xef4444, metalness: 0.35, roughness: 0.18 }));

const kickPantMat = markShared(createStylizedMaterial('matte', { color: 0x2563eb, roughness: 0.32 }));
const kickShoeMat = markShared(createStylizedMaterial('painted_armor', { color: 0xffffff, roughness: 0.20 }));
const kickStripeMat = markShared(createStylizedMaterial('painted_armor', { color: 0x22d3ee, roughness: 0.22 }));

const heartBodyMat = markShared(createStylizedMaterial('gloss_candy', {
  color: 0xf43f5e,
  roughness: 0.12,
  metalness: 0.15,
  emissive: 0xe11d48,
  emissiveIntensity: 0.55,
}));

const remoteTechMat = markShared(createStylizedMaterial('metal', { color: 0x334155, metalness: 0.72, roughness: 0.22 }));
const remoteCyanMat = markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
const remoteRedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

const pierceIronMat = markShared(createStylizedMaterial('metal', { color: 0x475569, metalness: 0.78, roughness: 0.20 }));
const pierceSpikeMat = markShared(createStylizedMaterial('painted_armor', { color: 0xef4444, metalness: 0.68, roughness: 0.18 }));

const vestArmorMat = markShared(createStylizedMaterial('painted_armor', { color: 0x0ea5e9, metalness: 0.60, roughness: 0.18 }));
const vestCoreMat = markShared(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

const skullMainMat = markShared(createStylizedMaterial('matte', { color: 0xf8fafc, roughness: 0.24 }));
const skullDarkMat = markShared(new THREE.MeshBasicMaterial({ color: 0x1e0b36 }));
const skullEyeGlowMat = markShared(new THREE.MeshBasicMaterial({ color: 0xc084fc }));
const skullBoneMat = markShared(createStylizedMaterial('matte', { color: 0xe2e8f0, roughness: 0.32 }));

const fallbackItemMat = markShared(createStylizedMaterial('chrome_gold', { color: 0xfacc15, metalness: 0.6, roughness: 0.2 }));

// =========================================================================
// HIGH-DEFINITION POWER-UP ITEMS (14 DISTINCT ITEMS)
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
  floorLight.position.y = 0.020;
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
    const skate = new THREE.Group();
    skate.scale.setScalar(1.06);
    skate.rotation.set(0, 0.52, 0);

    const boot = new THREE.Mesh(boxGeom, speedSkateMat);
    boot.scale.set(0.19, 0.165, 0.34);
    boot.position.set(0, 0.08, -0.02);
    skate.add(boot);

    const cuff = new THREE.Mesh(boxGeom, sharedWhiteMat);
    cuff.scale.set(0.20, 0.11, 0.19);
    cuff.position.set(0, 0.18, -0.07);
    skate.add(cuff);

    for (let s = 0.12; s <= 0.20; s += 0.06) {
      const strap = new THREE.Mesh(boxGeom, speedGoldMat);
      strap.scale.set(0.21, 0.028, 0.055);
      strap.position.set(0, s, -0.05);
      skate.add(strap);
    }

    const frame = new THREE.Mesh(boxGeom, speedFrameMat);
    frame.scale.set(0.085, 0.042, 0.38);
    frame.position.set(0, -0.02, 0);
    skate.add(frame);

    for (let w = -0.12; w <= 0.12; w += 0.08) {
      const wheel = new THREE.Mesh(lowCylinderGeom, speedWheelMat);
      wheel.scale.set(0.052, 0.042, 0.052);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, -0.065, w);
      skate.add(wheel);

      const cap = new THREE.Mesh(lowSphereGeom, speedFrameMat);
      cap.scale.set(0.024, 0.024, 0.024);
      cap.position.set(0.024, -0.065, w);
      skate.add(cap);
    }
    visualPivot.add(skate);

  } else if (type === 'fire_up') {
    visualPivot.add(buildRealisticFireMesh());

  } else if (type === 'bomb_up') {
    const bomb = new THREE.Mesh(medSphereGeom, bombUpBodyMat);
    bomb.scale.set(0.26, 0.26, 0.26);
    visualPivot.add(bomb);

    const equator = new THREE.Mesh(bombUpEquatorGeom, bombUpCyanBandMat);
    equator.name = 'bombBandGlow';
    equator.rotation.x = Math.PI / 2;
    visualPivot.add(equator);

    const collar = new THREE.Mesh(lowCylinderGeom, bombUpBrassMat);
    collar.scale.set(0.09, 0.07, 0.09);
    collar.position.set(0, 0.24, 0);
    visualPivot.add(collar);

    const spark = new THREE.Mesh(lowSphereGeom, bombUpSparkMat);
    spark.name = 'sparkGlow';
    spark.scale.set(0.075, 0.075, 0.075);
    spark.position.set(0.04, 0.33, 0);
    visualPivot.add(spark);

  } else if (type === 'full_fire') {
    const bomb = new THREE.Mesh(medSphereGeom, fullFireRedMat);
    bomb.scale.set(0.26, 0.26, 0.26);
    visualPivot.add(bomb);

    const starburst = new THREE.Mesh(fullFireStarburstGeom, fullFireGoldMat);
    visualPivot.add(starburst);

    const pGroup = new THREE.Group();
    pGroup.position.set(0, 0.04, 0.22);

    const pStem = new THREE.Mesh(boxGeom, fullFireGoldMat);
    pStem.scale.set(0.048, 0.20, 0.048);
    pStem.position.set(-0.055, 0, 0);
    pGroup.add(pStem);

    const pLoop = new THREE.Mesh(lowCylinderGeom, fullFireGoldMat);
    pLoop.scale.set(0.078, 0.048, 0.078);
    pLoop.rotation.x = Math.PI / 2;
    pLoop.position.set(0.015, 0.045, 0);
    pGroup.add(pLoop);

    visualPivot.add(pGroup);

  } else if (type === 'bomb_kick') {
    const legGroup = new THREE.Group();
    legGroup.rotation.set(0, 0.42, 0);

    const leg = new THREE.Mesh(medCylinderGeom, kickPantMat);
    leg.scale.set(0.095, 0.25, 0.095);
    leg.rotation.z = -0.55;
    leg.position.set(-0.08, 0.11, 0);
    legGroup.add(leg);

    const shoe = new THREE.Mesh(boxGeom, kickShoeMat);
    shoe.scale.set(0.28, 0.12, 0.16);
    shoe.position.set(0.08, -0.04, 0);
    legGroup.add(shoe);

    const stripe = new THREE.Mesh(boxGeom, kickStripeMat);
    stripe.scale.set(0.07, 0.13, 0.17);
    stripe.position.set(0.06, -0.03, 0);
    legGroup.add(stripe);

    const sole = new THREE.Mesh(boxGeom, kickStripeMat);
    sole.scale.set(0.285, 0.035, 0.165);
    sole.position.set(0.08, -0.105, 0);
    legGroup.add(sole);

    visualPivot.add(legGroup);

  } else if (type === 'bomb_throw') {
    visualPivot.add(buildRealisticWhiteGloveMesh());

  } else if (type === 'punch') {
    visualPivot.add(buildRealisticBoxingGloveMesh());

  } else if (type === 'heart') {
    const heart = new THREE.Group();

    const lobeL = new THREE.Mesh(medSphereGeom, heartBodyMat);
    lobeL.scale.set(0.145, 0.155, 0.13);
    lobeL.position.set(-0.085, 0.085, 0);
    heart.add(lobeL);

    const lobeR = new THREE.Mesh(medSphereGeom, heartBodyMat);
    lobeR.scale.set(0.145, 0.155, 0.13);
    lobeR.position.set(0.085, 0.085, 0);
    heart.add(lobeR);

    const tip = new THREE.Mesh(medConeGeom, heartBodyMat);
    tip.scale.set(0.195, 0.27, 0.13);
    tip.rotation.z = Math.PI;
    tip.position.set(0, -0.045, 0);
    heart.add(tip);

    const halo = new THREE.Mesh(heartHaloGeom, sharedGoldMetalMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.22;
    heart.add(halo);

    visualPivot.add(heart);

  } else if (type === 'egg') {
    visualPivot.add(buildRoboticEggMesh());

  } else if (type === 'remote_bomb') {
    const remote = new THREE.Group();
    remote.rotation.set(0, 0.18, 0);

    const body = new THREE.Mesh(boxGeom, remoteTechMat);
    body.scale.set(0.25, 0.34, 0.13);
    remote.add(body);

    const antenna = new THREE.Mesh(lowCylinderGeom, remoteTechMat);
    antenna.scale.set(0.024, 0.24, 0.024);
    antenna.position.set(0.08, 0.26, 0);
    remote.add(antenna);

    const tip = new THREE.Mesh(lowSphereGeom, remoteRedMat);
    tip.name = 'antennaGlowTip';
    tip.scale.set(0.042, 0.042, 0.042);
    tip.position.set(0.08, 0.39, 0);
    remote.add(tip);

    const screen = new THREE.Mesh(boxGeom, remoteCyanMat);
    screen.name = 'remoteScreenGlow';
    screen.scale.set(0.18, 0.12, 0.025);
    screen.position.set(0, 0.075, 0.068);
    remote.add(screen);

    const triggerBezel = new THREE.Mesh(lowCylinderGeom, sharedGoldMetalMat);
    triggerBezel.scale.set(0.062, 0.022, 0.062);
    triggerBezel.rotation.x = Math.PI / 2;
    triggerBezel.position.set(0, -0.075, 0.068);
    remote.add(triggerBezel);

    const triggerBtn = new THREE.Mesh(lowCylinderGeom, remoteRedMat);
    triggerBtn.name = 'triggerBtnGlow';
    triggerBtn.scale.set(0.044, 0.032, 0.044);
    triggerBtn.rotation.x = Math.PI / 2;
    triggerBtn.position.set(0, -0.075, 0.082);
    remote.add(triggerBtn);

    visualPivot.add(remote);

  } else if (type === 'pierce_bomb') {
    const mine = new THREE.Group();

    const bomb = new THREE.Mesh(medSphereGeom, pierceIronMat);
    bomb.scale.set(0.23, 0.23, 0.23);
    mine.add(bomb);

    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const spike = new THREE.Mesh(lowConeGeom, pierceSpikeMat);
      spike.scale.set(0.055, 0.19, 0.055);
      spike.position.set(Math.cos(ang) * 0.24, 0, Math.sin(ang) * 0.24);
      spike.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).normalize()
      );
      mine.add(spike);
    }

    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const dir = new THREE.Vector3(Math.cos(ang) * 0.72, 0.70, Math.sin(ang) * 0.72).normalize();
      const crownSpike = new THREE.Mesh(lowConeGeom, pierceSpikeMat);
      crownSpike.scale.set(0.05, 0.18, 0.05);
      crownSpike.position.copy(dir).multiplyScalar(0.23);
      crownSpike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      mine.add(crownSpike);
    }

    const topSpike = new THREE.Mesh(lowConeGeom, pierceSpikeMat);
    topSpike.scale.set(0.055, 0.20, 0.055);
    topSpike.position.set(0, 0.24, 0);
    mine.add(topSpike);

    visualPivot.add(mine);

  } else if (type === 'rubber_bomb') {
    const rBomb = createRubberBombMesh();
    rBomb.scale.set(0.68, 0.68, 0.68);
    rBomb.position.y = -0.24;
    visualPivot.add(rBomb);

  } else if (type === 'vest') {
    const vest = new THREE.Group();
    vest.rotation.set(0, 0.12, 0);

    const chest = new THREE.Mesh(boxGeom, vestArmorMat);
    chest.scale.set(0.28, 0.29, 0.19);
    vest.add(chest);

    const paulL = new THREE.Mesh(boxGeom, sharedGoldMetalMat);
    paulL.scale.set(0.10, 0.13, 0.23);
    paulL.position.set(-0.17, 0.10, 0);
    vest.add(paulL);

    const paulR = new THREE.Mesh(boxGeom, sharedGoldMetalMat);
    paulR.scale.set(0.10, 0.13, 0.23);
    paulR.position.set(0.17, 0.10, 0);
    vest.add(paulR);

    const reactor = new THREE.Mesh(lowCylinderGeom, vestCoreMat);
    reactor.name = 'reactorCoreGlow';
    reactor.scale.set(0.105, 0.05, 0.105);
    reactor.rotation.x = Math.PI / 2;
    reactor.position.set(0, 0.03, 0.105);
    vest.add(reactor);

    visualPivot.add(vest);

  } else if (type === 'skull') {
    const skull = new THREE.Group();
    skull.rotation.set(0, 0.10, 0);

    const cranium = new THREE.Mesh(medSphereGeom, skullMainMat);
    cranium.scale.set(0.23, 0.21, 0.21);
    skull.add(cranium);

    const jaw = new THREE.Mesh(boxGeom, skullMainMat);
    jaw.scale.set(0.15, 0.10, 0.14);
    jaw.position.set(0, -0.12, 0.05);
    skull.add(jaw);

    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(lowSphereGeom, skullDarkMat);
      eye.scale.set(0.062, 0.062, 0.04);
      eye.position.set(side * 0.082, 0.02, 0.185);
      skull.add(eye);

      const pupilGlow = new THREE.Mesh(lowSphereGeom, skullEyeGlowMat);
      pupilGlow.name = 'eyeGlow';
      pupilGlow.scale.set(0.026, 0.026, 0.026);
      pupilGlow.position.set(side * 0.082, 0.02, 0.21);
      skull.add(pupilGlow);
    }

    const bone1 = new THREE.Mesh(lowCylinderGeom, skullBoneMat);
    bone1.scale.set(0.048, 0.50, 0.048);
    bone1.rotation.z = Math.PI / 4;
    bone1.position.z = -0.11;
    skull.add(bone1);

    const bone2 = new THREE.Mesh(lowCylinderGeom, skullBoneMat);
    bone2.scale.set(0.048, 0.50, 0.048);
    bone2.rotation.z = -Math.PI / 4;
    bone2.position.z = -0.11;
    skull.add(bone2);

    visualPivot.add(skull);

  } else {
    const fallback = new THREE.Mesh(medSphereGeom, fallbackItemMat);
    fallback.scale.set(0.2, 0.2, 0.2);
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
