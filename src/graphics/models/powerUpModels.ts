import * as THREE from 'three';
import { PowerUpType } from '../../game/types';
import { getRoboticEggTexture } from '../textureGenerator';
import { attachInvertedHullOutline } from '../outlineUtils';
import { markShared, sphereGeom, boxGeom, cylinderGeom, coneGeom } from './sharedCache';
import { createRubberBombMesh } from './bombModels';

// Realistic 3D Fire Model for Fire-Up Item (Volumetric licking flames & incandescent core)
function buildRealisticFireMesh(): THREE.Group {
  const fireGroup = new THREE.Group();
  fireGroup.name = 'realistic_fire';
  fireGroup.position.y = 0.26;

  // Vibrant warm incandescent emissive materials
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const yellowFlameMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const orangeFlameMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });
  const scarletFlameMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.8,
    roughness: 0.35,
  });
  const emberMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
  });

  // Base bed of fiery incandescent hearth
  const baseTorus = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 10, 20), scarletFlameMat);
  baseTorus.rotation.x = Math.PI / 2;
  baseTorus.position.y = -0.04;
  fireGroup.add(baseTorus);

  // Central intense white-yellow incandescent core spire
  const coreSpire = new THREE.Mesh(coneGeom, coreMat);
  coreSpire.scale.set(0.12, 0.38, 0.12);
  coreSpire.position.set(0, 0.14, 0);
  fireGroup.add(coreSpire);

  const coreBulb = new THREE.Mesh(sphereGeom, coreMat);
  coreBulb.scale.set(0.15, 0.16, 0.15);
  coreBulb.position.set(0, 0.04, 0);
  fireGroup.add(coreBulb);

  // Main soaring flame tongue (curled slightly backward & upward)
  const mainFlame = new THREE.Mesh(coneGeom, yellowFlameMat);
  mainFlame.scale.set(0.18, 0.52, 0.16);
  mainFlame.position.set(0.01, 0.20, -0.02);
  mainFlame.rotation.set(-0.15, 0.2, 0.08);
  fireGroup.add(mainFlame);

  // Swirling licking flame tongues in spiral formation
  const tongueConfigs = [
    { scale: [0.12, 0.44, 0.11], rot: [0.22, 0, 0.18], pos: [0.07, 0.16, 0.04], mat: orangeFlameMat },
    { scale: [0.11, 0.40, 0.10], rot: [-0.18, 0.4, -0.22], pos: [-0.06, 0.14, 0.05], mat: orangeFlameMat },
    { scale: [0.13, 0.46, 0.11], rot: [-0.25, -0.3, 0.12], pos: [-0.02, 0.17, -0.06], mat: scarletFlameMat },
    { scale: [0.08, 0.32, 0.08], rot: [0.32, 0.8, -0.15], pos: [0.08, 0.10, -0.05], mat: scarletFlameMat },
    { scale: [0.09, 0.35, 0.08], rot: [0.15, -0.7, -0.30], pos: [-0.08, 0.11, -0.03], mat: orangeFlameMat },
  ];

  for (const cfg of tongueConfigs) {
    const tongue = new THREE.Mesh(coneGeom, cfg.mat);
    tongue.scale.set(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
    tongue.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    tongue.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    fireGroup.add(tongue);
  }

  // 4 glowing embers floating upward
  const emberCoords = [
    [0.10, 0.38, 0.06, 0.022],
    [-0.09, 0.34, -0.05, 0.018],
    [0.04, 0.46, -0.04, 0.016],
    [-0.06, 0.42, 0.08, 0.020],
  ];
  for (const [ex, ey, ez, es] of emberCoords) {
    const ember = new THREE.Mesh(sphereGeom, emberMat);
    ember.scale.set(es, es * 1.4, es);
    ember.position.set(ex, ey, ez);
    fireGroup.add(ember);
  }

  return fireGroup;
}

// Realistic 3D White Leather Glove for Bomb-Throw Item (Anatomical palm, articulated fingers, cuff & stitch seams)
function buildRealisticWhiteGloveMesh(): THREE.Group {
  const gloveGroup = new THREE.Group();
  gloveGroup.name = 'realistic_white_glove';
  gloveGroup.position.y = 0.24;

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0xfafafa,
    roughness: 0.28,
    metalness: 0.08,
  });

  const seamMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.45,
    metalness: 0.05,
  });

  const goldButtonMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.20,
    metalness: 0.90,
  });

  // 1. Turned gauntlet cuff with folded-over rim
  const cuffRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 12, 28), leatherMat);
  cuffRim.rotation.x = Math.PI / 2;
  cuffRim.position.set(0, -0.16, 0);
  gloveGroup.add(cuffRim);

  const cuffBody = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.10, 24), leatherMat);
  cuffBody.position.set(0, -0.11, 0);
  gloveGroup.add(cuffBody);

  // Brass snap button on side of cuff
  const snapButton = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.01, 14), goldButtonMat);
  snapButton.rotation.z = Math.PI / 2;
  snapButton.position.set(-0.135, -0.11, 0.02);
  gloveGroup.add(snapButton);

  // 2. Wrist section tapering slightly
  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.08, 20), leatherMat);
  wrist.position.set(0, -0.04, 0);
  gloveGroup.add(wrist);

  // 3. Palm & Metacarpus (anatomical curvature, slightly flared at knuckles)
  const palm = new THREE.Mesh(boxGeom, leatherMat);
  palm.scale.set(0.24, 0.18, 0.12);
  palm.position.set(0, 0.06, 0);
  gloveGroup.add(palm);

  // Thenar eminence (fleshy thumb base pad)
  const thenar = new THREE.Mesh(sphereGeom, leatherMat);
  thenar.scale.set(0.08, 0.10, 0.08);
  thenar.position.set(-0.09, 0.03, 0.03);
  gloveGroup.add(thenar);

  // 3 Classic raised leather back-of-hand stitch cords (point de broderie)
  for (let s = -1; s <= 1; s++) {
    const stitch = new THREE.Mesh(cylinderGeom, seamMat);
    stitch.scale.set(0.008, 0.13, 0.008);
    stitch.position.set(s * 0.045, 0.06, -0.065);
    stitch.rotation.z = s * 0.08;
    gloveGroup.add(stitch);
  }

  // Knuckle bar ridge across the front
  const knuckleBar = new THREE.Mesh(cylinderGeom, leatherMat);
  knuckleBar.scale.set(0.025, 0.22, 0.03);
  knuckleBar.rotation.z = Math.PI / 2;
  knuckleBar.position.set(0, 0.14, 0);
  gloveGroup.add(knuckleBar);

  // 4. Opposable Thumb (2 articulated segments)
  const thumbBase = new THREE.Group();
  thumbBase.position.set(-0.12, 0.04, 0.04);
  thumbBase.rotation.set(-0.35, 0.45, -0.45);

  const thumbProximal = new THREE.Mesh(cylinderGeom, leatherMat);
  thumbProximal.scale.set(0.042, 0.09, 0.042);
  thumbProximal.position.set(0, 0.04, 0);
  thumbBase.add(thumbProximal);

  const thumbDistal = new THREE.Mesh(sphereGeom, leatherMat);
  thumbDistal.scale.set(0.040, 0.07, 0.038);
  thumbDistal.position.set(0, 0.10, 0.015);
  thumbDistal.rotation.x = -0.3;
  thumbBase.add(thumbDistal);

  gloveGroup.add(thumbBase);

  // 5. Four Articulated Fingers (Index, Middle, Ring, Pinky) with natural curve
  const fingerConfigs = [
    { name: 'index', x: -0.075, length: 0.15, radius: 0.034, spread: -0.08, curl: 0.28 },
    { name: 'middle', x: -0.025, length: 0.17, radius: 0.035, spread: -0.02, curl: 0.24 },
    { name: 'ring', x: 0.030, length: 0.155, radius: 0.033, spread: 0.05, curl: 0.28 },
    { name: 'pinky', x: 0.080, length: 0.13, radius: 0.030, spread: 0.14, curl: 0.35 },
  ];

  for (const fc of fingerConfigs) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fc.x, 0.15, 0);
    fGroup.rotation.z = fc.spread;
    fGroup.rotation.x = fc.curl;

    // Proximal phalanx
    const pPhalanx = new THREE.Mesh(cylinderGeom, leatherMat);
    pPhalanx.scale.set(fc.radius, fc.length * 0.48, fc.radius);
    pPhalanx.position.set(0, fc.length * 0.24, 0);
    fGroup.add(pPhalanx);

    // Intermediate joint
    const joint = new THREE.Mesh(sphereGeom, leatherMat);
    joint.scale.set(fc.radius * 1.05, fc.radius * 1.05, fc.radius * 1.05);
    joint.position.set(0, fc.length * 0.48, 0);
    fGroup.add(joint);

    // Distal phalanx with curved fingertip pad
    const dGroup = new THREE.Group();
    dGroup.position.set(0, fc.length * 0.48, 0);
    dGroup.rotation.x = 0.25;

    const dPhalanx = new THREE.Mesh(cylinderGeom, leatherMat);
    dPhalanx.scale.set(fc.radius * 0.9, fc.length * 0.46, fc.radius * 0.9);
    dPhalanx.position.set(0, fc.length * 0.23, 0);
    dGroup.add(dPhalanx);

    const tip = new THREE.Mesh(sphereGeom, leatherMat);
    tip.scale.set(fc.radius * 0.88, fc.radius * 0.95, fc.radius * 0.85);
    tip.position.set(0, fc.length * 0.46, 0);
    dGroup.add(tip);

    fGroup.add(dGroup);
    gloveGroup.add(fGroup);
  }

  // Slight elegant dynamic tilt so it presents beautifully in 3D
  gloveGroup.rotation.y = 0.25;
  gloveGroup.rotation.z = -0.10;

  return gloveGroup;
}

/**
 * Realistic 3D Red Leather Boxing Glove Item (Punch / Luva de Boxe):
 * High-definition anatomical boxing glove with sculpted 4-finger curled fist rolls,
 * safety thumb webbing strap, padded knuckle shield, palm grip bar, laced wrist cuff with white piping.
 * Eliminates generic two-ball mashups!
 */
function buildRealisticBoxingGloveMesh(): THREE.Group {
  const glove = new THREE.Group();
  glove.name = 'realistic_boxing_glove';
  glove.position.y = 0.26;

  const redLeatherMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.20,
    metalness: 0.10,
  });

  const deepRedMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.35,
    metalness: 0.05,
  });

  const whitePipingMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.30,
    metalness: 0.05,
  });

  const laceMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.40,
  });

  const goldEyeletMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.90,
    roughness: 0.15,
  });

  const darkGripMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.50,
  });

  // 1. Main Knuckle Shock-Absorption Pad (Crown of the glove)
  const knuckleCrown = new THREE.Mesh(sphereGeom, redLeatherMat);
  knuckleCrown.scale.set(0.24, 0.22, 0.18);
  knuckleCrown.position.set(0, 0.08, 0.02);
  glove.add(knuckleCrown);

  // Front striking face flatter contour
  const punchFace = new THREE.Mesh(boxGeom, redLeatherMat);
  punchFace.scale.set(0.22, 0.18, 0.10);
  punchFace.position.set(0, 0.09, 0.10);
  glove.add(punchFace);

  // 2. Anatomical Palm & Internal Fist Grip Bar
  const palmBack = new THREE.Mesh(boxGeom, deepRedMat);
  palmBack.scale.set(0.20, 0.16, 0.08);
  palmBack.position.set(0, 0.02, -0.05);
  glove.add(palmBack);

  const gripBar = new THREE.Mesh(cylinderGeom, darkGripMat);
  gripBar.scale.set(0.028, 0.18, 0.028);
  gripBar.rotation.z = Math.PI / 2;
  gripBar.position.set(0, -0.01, 0.02);
  glove.add(gripBar);

  // 3. Sculpted 4 Curled Fingers (Index, Middle, Ring, Pinky)
  // Well-defined individual finger rolls wrapping over the punch target into palm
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
    const knuckSegment = new THREE.Mesh(cylinderGeom, redLeatherMat);
    knuckSegment.scale.set(f.width * 0.48, 0.08, f.width * 0.48);
    knuckSegment.rotation.x = Math.PI / 2.2;
    knuckSegment.position.set(0, 0.02, 0.04);
    fGroup.add(knuckSegment);

    // Curled tip folding back toward palm
    const tipFold = new THREE.Mesh(sphereGeom, redLeatherMat);
    tipFold.scale.set(f.width * 0.45, 0.045, 0.04);
    tipFold.position.set(0, -0.03, 0.02);
    fGroup.add(tipFold);

    // Finger seam division line
    const seam = new THREE.Mesh(boxGeom, deepRedMat);
    seam.scale.set(0.005, 0.10, 0.08);
    seam.position.set(f.width * 0.5, 0, 0.03);
    fGroup.add(seam);

    glove.add(fGroup);
  }

  // 4. Anatomical Thumb with Safety Webbing Strap (attached to side of fist)
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-0.13, 0.04, 0.03);
  thumbGroup.rotation.set(-0.25, 0.35, -0.45);

  const thumbBody = new THREE.Mesh(cylinderGeom, redLeatherMat);
  thumbBody.scale.set(0.05, 0.12, 0.05);
  thumbBody.position.set(0, 0.05, 0);
  thumbGroup.add(thumbBody);

  const thumbTip = new THREE.Mesh(sphereGeom, redLeatherMat);
  thumbTip.scale.set(0.052, 0.055, 0.05);
  thumbTip.position.set(0, 0.11, 0.01);
  thumbGroup.add(thumbTip);

  // Safety lock leather strap connecting thumb to main knuckle body
  const safetyStrap = new THREE.Mesh(boxGeom, deepRedMat);
  safetyStrap.scale.set(0.06, 0.03, 0.06);
  safetyStrap.position.set(0.04, 0.06, 0.02);
  thumbGroup.add(safetyStrap);

  glove.add(thumbGroup);

  // 5. Reinforced Wrist Support Cuff with White Piping & Laces
  const cuffGroup = new THREE.Group();
  cuffGroup.position.set(0, -0.14, -0.01);

  const cuffBody = new THREE.Mesh(cylinderGeom, redLeatherMat);
  cuffBody.scale.set(0.14, 0.12, 0.12);
  cuffGroup.add(cuffBody);

  // Padded wrist wrap collar
  const wristWrap = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.022, 10, 24), redLeatherMat);
  wristWrap.rotation.x = Math.PI / 2;
  wristWrap.position.y = 0.04;
  cuffGroup.add(wristWrap);

  // Top white piping rim
  const topPiping = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.015, 8, 24), whitePipingMat);
  topPiping.rotation.x = Math.PI / 2;
  topPiping.position.y = -0.06;
  cuffGroup.add(topPiping);

  // Palm-side lace-up slit with criss-cross laces
  for (let l = -0.04; l <= 0.04; l += 0.025) {
    const eyeletL = new THREE.Mesh(cylinderGeom, goldEyeletMat);
    eyeletL.scale.set(0.012, 0.008, 0.012);
    eyeletL.rotation.x = Math.PI / 2;
    eyeletL.position.set(-0.04, l, -0.12);
    cuffGroup.add(eyeletL);

    const eyeletR = new THREE.Mesh(cylinderGeom, goldEyeletMat);
    eyeletR.scale.set(0.012, 0.008, 0.012);
    eyeletR.rotation.x = Math.PI / 2;
    eyeletR.position.set(0.04, l, -0.12);
    cuffGroup.add(eyeletR);

    // Criss-cross lace segment
    const lace = new THREE.Mesh(cylinderGeom, laceMat);
    lace.scale.set(0.008, 0.085, 0.008);
    lace.rotation.z = Math.PI / 2.5;
    lace.position.set(0, l, -0.122);
    cuffGroup.add(lace);
  }

  // Boxing Brand Patch on Back of Wrist
  const patch = new THREE.Mesh(boxGeom, whitePipingMat);
  patch.scale.set(0.12, 0.05, 0.01);
  patch.position.set(0, 0, 0.122);
  cuffGroup.add(patch);

  glove.add(cuffGroup);

  // Dynamic energetic presentation angle
  glove.rotation.x = 0.18;
  glove.rotation.y = 0.32;
  glove.rotation.z = -0.14;

  return glove;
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
  eggGroup.position.y = 0.26;

  const eggTex = getRoboticEggTexture();
  const titaniumMat = new THREE.MeshStandardMaterial({
    map: eggTex,
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.20,
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.82,
    roughness: 0.30,
  });

  const cyanSensorMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
  });

  const amberLedMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
  });

  const cradleMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.90,
    roughness: 0.25,
  });

  // 1. Robotic Ovoid Capsule Body
  const eggShell = new THREE.Mesh(sphereGeom, titaniumMat);
  eggShell.scale.set(0.23, 0.31, 0.23);
  eggShell.position.set(0, 0.06, 0);
  eggGroup.add(eggShell);

  // 2. Mechanical Equatorial Seam & Hex-Bolt Flange
  const equatorFlange = new THREE.Mesh(
    new THREE.TorusGeometry(0.232, 0.018, 8, 32),
    darkCarbonMat
  );
  equatorFlange.rotation.x = Math.PI / 2;
  equatorFlange.position.y = 0.06;
  eggGroup.add(equatorFlange);

  // 6 Perimeter Hex-Bolts / Power Couplings around equator
  for (let b = 0; b < 6; b++) {
    const ang = (b * Math.PI * 2) / 6;
    const bolt = new THREE.Mesh(cylinderGeom, darkCarbonMat);
    bolt.scale.set(0.014, 0.016, 0.014);
    bolt.position.set(Math.cos(ang) * 0.24, 0.06, Math.sin(ang) * 0.24);
    bolt.rotation.y = ang;
    eggGroup.add(bolt);
  }

  // 3. Cybernetic Optical Scanner Visor (Upper dome slit)
  const visorSlit = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.016, 8, 24, Math.PI * 0.75),
    cyanSensorMat
  );
  visorSlit.rotation.x = Math.PI / 2.3;
  visorSlit.rotation.z = -Math.PI * 0.375;
  visorSlit.position.set(0, 0.18, 0.08);
  eggGroup.add(visorSlit);

  // 2 Amber Diagnostic LEDs
  const ledL = new THREE.Mesh(sphereGeom, amberLedMat);
  ledL.scale.set(0.015, 0.015, 0.015);
  ledL.position.set(-0.06, 0.12, 0.21);
  eggGroup.add(ledL);

  const ledR = new THREE.Mesh(sphereGeom, amberLedMat);
  ledR.scale.set(0.015, 0.015, 0.015);
  ledR.position.set(0.06, 0.12, 0.21);
  eggGroup.add(ledR);

  // 4. Sci-Fi Anti-Gravity Magnetic Levitation Cradle (Replaces straw bird nest!)
  const cradle = new THREE.Group();
  cradle.position.y = -0.14;

  // Base circular induction ring
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.026, 10, 28),
    cradleMat
  );
  baseRing.rotation.x = Math.PI / 2;
  cradle.add(baseRing);

  // Cyan Magnetic Levitation Glow Ring
  const magField = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.20, 24),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  magField.rotation.x = -Math.PI / 2;
  magField.position.y = 0.04;
  cradle.add(magField);

  // 3 Curved Magnetic Emitter Prongs pointing upward to hold the egg
  for (let p = 0; p < 3; p++) {
    const pAng = (p * Math.PI * 2) / 3;
    const prong = new THREE.Mesh(boxGeom, cradleMat);
    prong.scale.set(0.045, 0.14, 0.035);
    prong.position.set(Math.cos(pAng) * 0.23, 0.07, Math.sin(pAng) * 0.23);
    prong.rotation.y = -pAng;
    prong.rotation.z = 0.22;
    cradle.add(prong);

    // Tip glow emitter
    const emitter = new THREE.Mesh(sphereGeom, cyanSensorMat);
    emitter.scale.set(0.018, 0.018, 0.018);
    emitter.position.set(Math.cos(pAng) * 0.215, 0.14, Math.sin(pAng) * 0.215);
    cradle.add(emitter);
  }

  eggGroup.add(cradle);

  return eggGroup;
}

// Shared Power-Up Aura Ring Geometries & Material Cache
const itemFloorRingGeom = markShared(new THREE.RingGeometry(0.14, 0.42, 24));
const itemInnerCircleGeom = markShared(new THREE.CircleGeometry(0.14, 16));
const itemInnerCircleMat = markShared(new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.45,
  side: THREE.DoubleSide,
}));
const itemAuraMatCache = new Map<number, THREE.MeshBasicMaterial>();
function getItemAuraMat(color: number): THREE.MeshBasicMaterial {
  let mat = itemAuraMatCache.get(color);
  if (!mat) {
    mat = markShared(new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    }));
    itemAuraMatCache.set(color, mat);
  }
  return mat;
}

// =========================================================================
// HIGH-DEFINITION POWER-UP ITEMS (14 DISTINCT ITEMS)
// =========================================================================

export function createPowerUpMesh(type: PowerUpType): THREE.Group {
  const group = new THREE.Group();
  group.name = `item_${type}`;

  let lightColor = 0xfef08a;
  if (type === 'speed_up') lightColor = 0x0284c7;
  else if (type === 'fire_up') lightColor = 0xf97316;
  else if (type === 'bomb_up') lightColor = 0x38bdf8;
  else if (type === 'full_fire') lightColor = 0xfacc15;
  else if (type === 'bomb_kick') lightColor = 0x06b6d4;
  else if (type === 'bomb_throw') lightColor = 0xf8fafc;
  else if (type === 'punch') lightColor = 0xef4444;
  else if (type === 'heart') lightColor = 0xf43f5e;
  else if (type === 'pierce_bomb') lightColor = 0xdc2626;
  else if (type === 'rubber_bomb') lightColor = 0x10b981;
  else if (type === 'skull') lightColor = 0xa855f7;
  else if (type === 'egg') lightColor = 0xf59e0b;
  else if (type === 'remote_bomb') lightColor = 0x38bdf8;
  else if (type === 'vest') lightColor = 0xeab308;

  // 1. Glowing floor aura ring (shared geometry & material)
  const floorLight = new THREE.Mesh(itemFloorRingGeom, getItemAuraMat(lightColor));
  floorLight.rotation.x = -Math.PI / 2;
  floorLight.position.y = 0.02;
  group.add(floorLight);

  const innerLight = new THREE.Mesh(itemInnerCircleGeom, itemInnerCircleMat);
  innerLight.rotation.x = -Math.PI / 2;
  innerLight.position.y = 0.025;
  group.add(innerLight);

  // 2. High-Poly Item Models
  if (type === 'speed_up') {
    const skateMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.20, metalness: 0.3 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.15 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.15 });

    const skate = new THREE.Group();
    skate.position.y = 0.26;

    const boot = new THREE.Mesh(boxGeom, skateMat);
    boot.scale.set(0.18, 0.16, 0.32);
    boot.position.set(0, 0.08, -0.02);
    skate.add(boot);

    const cuff = new THREE.Mesh(boxGeom, whiteMat);
    cuff.scale.set(0.19, 0.10, 0.18);
    cuff.position.set(0, 0.18, -0.07);
    skate.add(cuff);

    for (let s = 0.12; s <= 0.20; s += 0.06) {
      const strap = new THREE.Mesh(boxGeom, goldMat);
      strap.scale.set(0.20, 0.025, 0.05);
      strap.position.set(0, s, -0.05);
      skate.add(strap);
    }

    const frame = new THREE.Mesh(boxGeom, frameMat);
    frame.scale.set(0.08, 0.04, 0.36);
    frame.position.set(0, -0.02, 0);
    skate.add(frame);

    for (let w = -0.12; w <= 0.12; w += 0.08) {
      const wheel = new THREE.Mesh(cylinderGeom, wheelMat);
      wheel.scale.set(0.045, 0.035, 0.045);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, -0.06, w);
      skate.add(wheel);

      const cap = new THREE.Mesh(sphereGeom, frameMat);
      cap.scale.set(0.02, 0.02, 0.02);
      cap.position.set(0.02, -0.06, w);
      skate.add(cap);
    }
    group.add(skate);

  } else if (type === 'fire_up') {
    // Rebuilt as authentic sculpted 3D fire
    group.add(buildRealisticFireMesh());

  } else if (type === 'bomb_up') {
    const bombMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.6, roughness: 0.18 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.15 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const bomb = new THREE.Mesh(sphereGeom, bombMat);
    bomb.scale.set(0.25, 0.25, 0.25);
    bomb.position.y = 0.26;
    group.add(bomb);

    const equator = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 8, 24), brassMat);
    equator.rotation.x = Math.PI / 2;
    equator.position.y = 0.26;
    group.add(equator);

    const collar = new THREE.Mesh(cylinderGeom, brassMat);
    collar.scale.set(0.08, 0.06, 0.08);
    collar.position.set(0, 0.49, 0);
    group.add(collar);

    const spark = new THREE.Mesh(sphereGeom, sparkMat);
    spark.scale.set(0.06, 0.06, 0.06);
    spark.position.set(0.04, 0.58, 0);
    group.add(spark);

  } else if (type === 'full_fire') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.92,
      roughness: 0.12,
      emissive: 0xca8a04,
      emissiveIntensity: 0.4,
    });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.18 });

    const bomb = new THREE.Mesh(sphereGeom, redMat);
    bomb.scale.set(0.25, 0.25, 0.25);
    bomb.position.y = 0.26;
    group.add(bomb);

    const starburst = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), goldMat);
    starburst.position.y = 0.26;
    group.add(starburst);

    const pGroup = new THREE.Group();
    pGroup.position.set(0, 0.26, 0.22);

    const pStem = new THREE.Mesh(boxGeom, goldMat);
    pStem.scale.set(0.04, 0.18, 0.04);
    pStem.position.set(-0.05, 0, 0);
    pGroup.add(pStem);

    const pLoop = new THREE.Mesh(cylinderGeom, goldMat);
    pLoop.scale.set(0.07, 0.04, 0.07);
    pLoop.rotation.x = Math.PI / 2;
    pLoop.position.set(0.01, 0.04, 0);
    pGroup.add(pLoop);

    group.add(pGroup);

  } else if (type === 'bomb_kick') {
    const legGroup = new THREE.Group();
    legGroup.position.y = 0.26;

    const pantMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.20 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.25 });

    const leg = new THREE.Mesh(cylinderGeom, pantMat);
    leg.scale.set(0.09, 0.24, 0.09);
    leg.rotation.z = -0.55;
    leg.position.set(-0.08, 0.10, 0);
    legGroup.add(leg);

    const shoe = new THREE.Mesh(boxGeom, shoeMat);
    shoe.scale.set(0.26, 0.11, 0.14);
    shoe.position.set(0.08, -0.04, 0);
    legGroup.add(shoe);

    const stripe = new THREE.Mesh(boxGeom, stripeMat);
    stripe.scale.set(0.06, 0.12, 0.15);
    stripe.position.set(0.06, -0.03, 0);
    legGroup.add(stripe);

    group.add(legGroup);

  } else if (type === 'bomb_throw') {
    // Rebuilt as authentic realistic 3D white leather glove
    group.add(buildRealisticWhiteGloveMesh());

  } else if (type === 'punch') {
    // Rebuilt as authentic realistic 3D red leather boxing glove with articulated fingers
    group.add(buildRealisticBoxingGloveMesh());

  } else if (type === 'heart') {
    const heartMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      roughness: 0.12,
      metalness: 0.15,
      emissive: 0xe11d48,
      emissiveIntensity: 0.5,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.15 });

    const heart = new THREE.Group();
    heart.position.y = 0.26;

    const lobeL = new THREE.Mesh(sphereGeom, heartMat);
    lobeL.scale.set(0.13, 0.14, 0.12);
    lobeL.position.set(-0.08, 0.08, 0);
    heart.add(lobeL);

    const lobeR = new THREE.Mesh(sphereGeom, heartMat);
    lobeR.scale.set(0.13, 0.14, 0.12);
    lobeR.position.set(0.08, 0.08, 0);
    heart.add(lobeR);

    const tip = new THREE.Mesh(coneGeom, heartMat);
    tip.scale.set(0.18, 0.26, 0.12);
    tip.rotation.z = Math.PI;
    tip.position.set(0, -0.04, 0);
    heart.add(tip);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 10, 24), goldMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.20;
    heart.add(halo);

    group.add(heart);

  } else if (type === 'egg') {
    // Rebuilt as high-tech robotic cyber-egg with dedicated texture & levitation cradle
    group.add(buildRoboticEggMesh());

  } else if (type === 'remote_bomb') {
    const techMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.18 });
    const cyanMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 });
    const redMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const remote = new THREE.Group();
    remote.position.y = 0.26;

    const body = new THREE.Mesh(boxGeom, techMat);
    body.scale.set(0.22, 0.32, 0.12);
    remote.add(body);

    const antenna = new THREE.Mesh(cylinderGeom, techMat);
    antenna.scale.set(0.02, 0.22, 0.02);
    antenna.position.set(0.07, 0.24, 0);
    remote.add(antenna);

    const tip = new THREE.Mesh(sphereGeom, redMat);
    tip.scale.set(0.03, 0.03, 0.03);
    tip.position.set(0.07, 0.36, 0);
    remote.add(tip);

    const screen = new THREE.Mesh(boxGeom, cyanMat);
    screen.scale.set(0.14, 0.10, 0.02);
    screen.position.set(0, 0.06, 0.06);
    remote.add(screen);

    group.add(remote);

  } else if (type === 'pierce_bomb') {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.82, roughness: 0.18 });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.75, roughness: 0.18 });

    const bomb = new THREE.Mesh(sphereGeom, ironMat);
    bomb.scale.set(0.22, 0.22, 0.22);
    bomb.position.y = 0.26;
    group.add(bomb);

    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const spike = new THREE.Mesh(coneGeom, spikeMat);
      spike.scale.set(0.05, 0.18, 0.05);
      spike.position.set(Math.cos(ang) * 0.22, 0.26 + Math.sin(ang) * 0.22, 0);
      spike.rotation.z = ang - Math.PI / 2;
      group.add(spike);
    }

  } else if (type === 'rubber_bomb') {
    // Rebuilt as authentic HD translucent emerald rubber bomb with apparent detonating cord
    const rBomb = createRubberBombMesh();
    rBomb.scale.set(0.65, 0.65, 0.65);
    rBomb.position.y = 0.05;
    group.add(rBomb);

  } else if (type === 'vest') {
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.65, roughness: 0.18 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.15 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 });

    const vest = new THREE.Group();
    vest.position.y = 0.26;

    const chest = new THREE.Mesh(boxGeom, vestMat);
    chest.scale.set(0.26, 0.28, 0.18);
    vest.add(chest);

    const paulL = new THREE.Mesh(boxGeom, goldMat);
    paulL.scale.set(0.08, 0.12, 0.22);
    paulL.position.set(-0.16, 0.10, 0);
    vest.add(paulL);

    const paulR = new THREE.Mesh(boxGeom, goldMat);
    paulR.scale.set(0.08, 0.12, 0.22);
    paulR.position.set(0.16, 0.10, 0);
    vest.add(paulR);

    const reactor = new THREE.Mesh(cylinderGeom, coreMat);
    reactor.scale.set(0.08, 0.04, 0.08);
    reactor.rotation.x = Math.PI / 2;
    reactor.position.set(0, 0.02, 0.10);
    vest.add(reactor);

    group.add(vest);

  } else if (type === 'skull') {
    const skullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 });

    const skull = new THREE.Group();
    skull.position.y = 0.26;

    const cranium = new THREE.Mesh(sphereGeom, skullMat);
    cranium.scale.set(0.22, 0.20, 0.20);
    skull.add(cranium);

    const jaw = new THREE.Mesh(boxGeom, skullMat);
    jaw.scale.set(0.14, 0.10, 0.14);
    jaw.position.set(0, -0.12, 0.05);
    skull.add(jaw);

    for (let side of [-1, 1]) {
      const eye = new THREE.Mesh(sphereGeom, darkMat);
      eye.scale.set(0.06, 0.06, 0.04);
      eye.position.set(side * 0.08, 0.02, 0.18);
      skull.add(eye);
    }

    const bone1 = new THREE.Mesh(cylinderGeom, boneMat);
    bone1.scale.set(0.04, 0.46, 0.04);
    bone1.rotation.z = Math.PI / 4;
    bone1.position.z = -0.10;
    skull.add(bone1);

    const bone2 = new THREE.Mesh(cylinderGeom, boneMat);
    bone2.scale.set(0.04, 0.46, 0.04);
    bone2.rotation.z = -Math.PI / 4;
    bone2.position.z = -0.10;
    skull.add(bone2);

    group.add(skull);

  } else {
    const fallbackMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.2 });
    const fallback = new THREE.Mesh(sphereGeom, fallbackMat);
    fallback.scale.set(0.2, 0.2, 0.2);
    fallback.position.y = 0.26;
    group.add(fallback);
  }

  // Attach crisp 3D toon outline around item components
  attachInvertedHullOutline(group, 1.05, 0x05050b);

  return group;
}
