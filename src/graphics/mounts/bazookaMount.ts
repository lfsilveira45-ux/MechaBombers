import * as THREE from 'three';
import { createBeveledPlateGeom, createLoftedHullGeom } from './mountShared';
import {
  getBazookaMaterials,
  noOutline,
  createBazookaJointHub,
  buildBazookaCannonAssembly,
  buildBazookaLeg,
  buildBazookaPilotSeat,
} from './bazookaParts';

export function buildBazookaMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_bazooka';

  const mats = getBazookaMaterials();

  // =========================================================================
  // 1. BROAD HEAVY FIGHTING TOAD TORSO & SEGMENTED ARMOR ('torso')
  // =========================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.235, 0.025);
  root.add(torso);

  // Muscular broad lime-green upper toad hull
  const bodyHull = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.225, y: 0.004, rx: 0.162, ry: 0.104 },
        { z: 0.080, y: 0.024, rx: 0.242, ry: 0.148 },
        { z: -0.065, y: 0.022, rx: 0.236, ry: 0.142 },
        { z: -0.175, y: 0.016, rx: 0.186, ry: 0.112 },
      ],
      22
    ),
    mats.greenMain
  );
  torso.add(bodyHull);

  // Voluminous cream-white toad underbelly (kept clear of chest armor plates in front)
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.204, 22, 16),
    mats.creamBelly
  );
  belly.scale.set(0.98, 0.56, 0.90);
  belly.position.set(0, -0.062, 0.016);
  torso.add(belly);

  // Segmented ventral chest armor collar & glowing magenta chest energy vents proudly on front chest
  const chestPlastron = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.072, 0.032], [0.072, 0.032], [0.054, -0.030], [-0.054, -0.030]],
      0.018,
      0.005
    ),
    mats.creamBelly
  );
  chestPlastron.rotation.x = 0.56;
  chestPlastron.position.set(0, -0.072, -0.158);
  torso.add(chestPlastron);

  const chestGoldCollar = new THREE.Mesh(
    new THREE.BoxGeometry(0.084, 0.018, 0.022),
    mats.goldTrim
  );
  chestGoldCollar.position.set(0, -0.046, -0.175);
  chestGoldCollar.rotation.x = 0.48;
  torso.add(chestGoldCollar);

  for (const s of [-1, 1]) {
    // Angled graphite + magenta chest vent flank panels (unobstructed & glowing cleanly on front chest flanks)
    const chestVentFrame = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.030, 0.022), mats.darkSteel)
    );
    chestVentFrame.position.set(s * 0.108, -0.064, -0.184);
    chestVentFrame.rotation.set(0.38, -s * 0.50, 0);
    torso.add(chestVentFrame);

    const chestVentGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.014), mats.magentaHot)
    );
    chestVentGlow.position.set(s * 0.112, -0.064, -0.190);
    chestVentGlow.rotation.set(0.38, -s * 0.50, 0);
    torso.add(chestVentGlow);

    const chestVentFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.009, 0.010), mats.magentaFilament)
    );
    chestVentFilament.position.set(s * 0.114, -0.064, -0.193);
    chestVentFilament.rotation.set(0.38, -s * 0.50, 0);
    torso.add(chestVentFilament);

    const chestVentHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.030), mats.magentaHalo)
    );
    chestVentHalo.position.set(s * 0.116, -0.064, -0.197);
    chestVentHalo.rotation.set(0.38, -s * 0.50 + Math.PI, 0);
    torso.add(chestVentHalo);

    // Upper dorsal shoulder armor plates contoured cleanly onto rounded shoulders
    const shoulderArmor = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.068, 0.054], [0.068, 0.054], [0.052, -0.050], [-0.052, -0.050]],
        0.018,
        0.005
      ),
      mats.greenLight
    );
    shoulderArmor.rotation.set(-Math.PI / 2 - 0.10, 0, -s * 0.42);
    shoulderArmor.position.set(s * 0.118, 0.102, 0.012);
    torso.add(shoulderArmor);

    const purpleFlankTrim = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.054, 0.024], [0.054, 0.024], [0.042, -0.022], [-0.042, -0.022]],
        0.016,
        0.005
      ),
      mats.purpleTech
    );
    purpleFlankTrim.rotation.set(0.16, s * (Math.PI / 2 - 0.32), s * 0.24);
    purpleFlankTrim.position.set(s * 0.186, 0.090, 0.034);
    torso.add(purpleFlankTrim);

    // Circular glowing magenta lateral flank energy hub
    const flankHub = createBazookaJointHub(0.046, 0.042, mats, false);
    flankHub.position.set(s * 0.214, 0.070, 0.008);
    flankHub.rotation.y = s < 0 ? Math.PI : 0;
    torso.add(flankHub);
  }

  // Rear dorsal purple armor hump & thruster exhaust vents behind pilot seat
  const rearArmorShell = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.112, 0.052], [0.112, 0.052], [0.088, -0.048], [-0.088, -0.048]],
      0.026,
      0.006
    ),
    mats.purpleTech
  );
  rearArmorShell.rotation.x = Math.PI / 2 - 0.54;
  rearArmorShell.position.set(0, 0.082, 0.184);
  torso.add(rearArmorShell);

  const rearExhaustBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.116, 0.056, 0.048),
    mats.graphite
  );
  rearExhaustBox.position.set(0, 0.040, 0.224);
  torso.add(rearExhaustBox);

  for (const s of [-1, 1]) {
    const rearGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.012), mats.magentaHot)
    );
    rearGlow.position.set(s * 0.032, 0.040, 0.249);
    torso.add(rearGlow);

    const rearFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.008), mats.magentaFilament)
    );
    rearFilament.position.set(s * 0.032, 0.040, 0.252);
    torso.add(rearFilament);

    const rearHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.026), mats.magentaHalo)
    );
    rearHalo.position.set(s * 0.032, 0.040, 0.257);
    torso.add(rearHalo);
  }

  // Dorsal neck/shoulder purple tech crest & glowing violet LED vent strip between head and pilot seat
  const dorsalTechCap = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.076, 0.044], [0.076, 0.044], [0.060, -0.040], [-0.060, -0.040]],
      0.022,
      0.005
    ),
    mats.purpleTech
  );
  dorsalTechCap.rotation.x = -Math.PI / 2 + 0.12;
  dorsalTechCap.position.set(0, 0.144, -0.028);
  torso.add(dorsalTechCap);

  const dorsalLedBar = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.012, 0.016), mats.magentaHot)
  );
  dorsalLedBar.position.set(0, 0.158, -0.034);
  torso.add(dorsalLedBar);

  const dorsalLedHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.024), mats.magentaHalo)
  );
  dorsalLedHalo.rotation.x = -Math.PI / 2;
  dorsalLedHalo.position.set(0, 0.165, -0.034);
  torso.add(dorsalLedHalo);

  // =========================================================================
  // 2. PERMANENT REAR TECHNOLOGICAL PILOT SEAT ('pilotSeat')
  // =========================================================================
  const pilotSeat = buildBazookaPilotSeat(mats);
  pilotSeat.position.set(0, 0.170, 0.088);
  torso.add(pilotSeat);

  // =========================================================================
  // 3. BROAD FIGHTING TOAD HEAD, BULGING EYES, NOSTRILS & DEEP MOUTH ('head')
  // =========================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.064, -0.098);
  torso.add(head);

  // Broad rounded lime-green upper toad cranium & wide rounded snout
  const upperSkull = new THREE.Mesh(
    new THREE.SphereGeometry(0.198, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.greenMain
  );
  upperSkull.scale.set(1.14, 0.72, 1.06);
  upperSkull.position.set(0, 0.004, -0.034);
  head.add(upperSkull);

  // Sculpted wide green upper snout & lip arc (smooth rounded frog mouth line wrapping front -Z)
  const upperSnoutLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.184, 0.026, 12, 28, Math.PI * 1.06),
    mats.greenLight
  );
  upperSnoutLip.rotation.x = -Math.PI / 2;
  upperSnoutLip.rotation.z = -0.03 * Math.PI;
  upperSnoutLip.scale.set(1.13, 1.04, 0.88);
  upperSnoutLip.position.set(0, 0.008, -0.036);
  head.add(upperSnoutLip);

  // Purple technological crown / forehead bridge plate with central recessed sensor
  const crownBridge = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.068, 0.062], [0.068, 0.062], [0.048, -0.058], [-0.048, -0.058]],
      0.026,
      0.006
    ),
    mats.purpleTech
  );
  crownBridge.rotation.x = -Math.PI / 2 + 0.18;
  crownBridge.position.set(0, 0.118, -0.052);
  head.add(crownBridge);

  const foreheadSensorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.022, 0.044),
    mats.graphite
  );
  foreheadSensorFrame.position.set(0, 0.110, -0.106);
  foreheadSensorFrame.rotation.x = 0.35;
  head.add(foreheadSensorFrame);

  const foreheadSensorPort = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.010, 0.014), mats.darkSteel)
  );
  foreheadSensorPort.position.set(0, 0.110, -0.126);
  foreheadSensorPort.rotation.x = 0.35;
  head.add(foreheadSensorPort);

  const foreheadSensorLed = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.008), mats.magentaHot)
  );
  foreheadSensorLed.position.set(0, 0.111, -0.130);
  foreheadSensorLed.rotation.x = 0.35;
  head.add(foreheadSensorLed);

  // Two REAL 3D recessed nostrils near front of rounded green snout
  for (const s of [-1, 1]) {
    const nostrilCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.014, 0.0055, 8, 14),
      mats.greenDark
    );
    nostrilCollar.position.set(s * 0.038, 0.044, -0.214);
    nostrilCollar.rotation.set(-0.28, s * 0.24, 0);
    head.add(nostrilCollar);

    const nostrilBore = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.008, 0.018, 12), mats.darkSteel)
    );
    nostrilBore.rotation.x = Math.PI / 2 - 0.28;
    nostrilBore.position.set(s * 0.038, 0.043, -0.208);
    head.add(nostrilBore);
  }

  // Deep Dark Mechanical Mouth Interior (real architectural recess, palate & twin alignment rails)
  const palateCeiling = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.248, 0.026, 0.220), mats.darkSteel)
  );
  palateCeiling.position.set(0, 0.036, -0.022);
  head.add(palateCeiling);

  const throatBackWall = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.210, 0.108, 0.030), mats.darkSteel)
  );
  throatBackWall.position.set(0, -0.006, 0.072);
  head.add(throatBackWall);

  for (const s of [-1, 1]) {
    const cheekInnerWall = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.088, 0.185), mats.graphite)
    );
    cheekInnerWall.position.set(s * 0.128, 0.0, -0.016);
    head.add(cheekInnerWall);

    // Internal mechanical guide rail for the retractable plasma cannon
    const guideRail = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.175), mats.silverSteel)
    );
    guideRail.position.set(s * 0.068, -0.004, -0.022);
    head.add(guideRail);

    // Mechanical corner lip seal gasket
    const cornerPiston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.010, 0.048, 8),
      mats.silverSteel
    );
    cornerPiston.position.set(s * 0.182, -0.008, -0.008);
    cornerPiston.rotation.z = s * 0.18;
    head.add(cornerPiston);
  }

  // Large Prominent Bulging Frog Eyes ('eyeLeft', 'eyeRight') with Amber Lenses & Vertical Pupils
  for (const s of [-1, 1]) {
    const eyeSocketGroup = new THREE.Group();
    eyeSocketGroup.position.set(s * 0.118, 0.092, -0.096);
    head.add(eyeSocketGroup);

    // Upper-rear green eyelid cowl (open in front/outer side so golden eyeball protrudes cleanly!)
    const eyeHood = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
      mats.greenMain
    );
    eyeHood.scale.set(1.02, 0.96, 1.04);
    eyeHood.rotation.set(0.46, -s * 0.28, -s * 0.12);
    eyeHood.position.set(-s * 0.004, 0.004, 0.008);
    eyeSocketGroup.add(eyeHood);

    // Heavy scowling mechanical brow armor ridge cleanly above the amber eyeball
    const browRidge = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.046, 0.016], [0.046, 0.016], [0.036, -0.012], [-0.036, -0.012]],
        0.024,
        0.006
      ),
      mats.greenLight
    );
    browRidge.rotation.set(0.48, -s * 0.34, -s * 0.22);
    browRidge.position.set(s * 0.010, 0.054, -0.026);
    eyeSocketGroup.add(browRidge);

    // Dark recessed gasket rim framing the protruding eye base
    const socketGasket = noOutline(
      new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 8, 20), mats.greenDark)
    );
    socketGasket.rotation.y = -s * 0.34;
    socketGasket.position.set(s * 0.014, -0.004, -0.020);
    eyeSocketGroup.add(socketGasket);

    // Independently articulated eyeball pivot ('eyeLeft' / 'eyeRight') protruding proudly out!
    const eyeBallPivot = new THREE.Group();
    eyeBallPivot.name = s < 0 ? 'eyeLeft' : 'eyeRight';
    eyeBallPivot.position.set(s * 0.020, -0.004, -0.032);
    eyeBallPivot.rotation.y = -s * 0.34;
    eyeSocketGroup.add(eyeBallPivot);

    const amberGlobe = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.055, 18, 16), mats.eyeAmber)
    );
    amberGlobe.scale.set(0.94, 1.04, 0.92);
    eyeBallPivot.add(amberGlobe);

    const amberHalo = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), mats.eyeAmberHalo)
    );
    amberHalo.scale.set(0.95, 1.05, 0.93);
    eyeBallPivot.add(amberHalo);

    // Sharp vertical black amphibian slit pupil clearly on front-outer ocular dome
    const slitPupil = noOutline(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.038, 4, 8), mats.pupilBlack)
    );
    slitPupil.scale.set(1.0, 1.0, 0.55);
    slitPupil.position.set(0, 0, -0.049);
    eyeBallPivot.add(slitPupil);

    // Subtle crisp catchlight glint on upper-outer eye corner
    const glint = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), mats.eyeGlint)
    );
    glint.position.set(s * 0.014, 0.018, -0.047);
    eyeBallPivot.add(glint);
  }

  // =========================================================================
  // 4. WIDE ARTICULATED CREAM-WHITE LOWER JAW & MECHANICAL HINGES ('jaw')
  // =========================================================================
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.014, 0.018);
  head.add(jaw);

  // Voluminous rounded cream-white frog chin & lower jaw dome
  const jawUnder = new THREE.Mesh(
    new THREE.SphereGeometry(0.194, 24, 16, 0, Math.PI * 2, Math.PI * 0.50, Math.PI * 0.50),
    mats.creamBelly
  );
  jawUnder.scale.set(1.13, 0.64, 1.12);
  jawUnder.position.set(0, 0.008, -0.054);
  jaw.add(jawUnder);

  // Dark inner jaw floor / armored lining (prevents bright white interior when mouth opens wide)
  const jawFloorPlate = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.178, 0.155, 0.016, 22),
      mats.darkSteel
    )
  );
  jawFloorPlate.scale.set(1.12, 1.0, 1.10);
  jawFloorPlate.position.set(0, -0.002, -0.054);
  jaw.add(jawFloorPlate);

  // Clean cream/green frog lower lip rim wrapping front (-Z)
  const jawLip = new THREE.Mesh(
    new THREE.TorusGeometry(0.184, 0.020, 10, 26, Math.PI * 1.04),
    mats.creamBelly
  );
  jawLip.rotation.x = -Math.PI / 2;
  jawLip.rotation.z = -0.02 * Math.PI;
  jawLip.scale.set(1.13, 1.04, 0.90);
  jawLip.position.set(0, 0.005, -0.054);
  jaw.add(jawLip);

  // Cheek armor wings & circular lateral jaw hinge joints (matching reference jaw side hinges)
  for (const s of [-1, 1]) {
    const jawCheekArmor = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.048, 0.022], [0.048, 0.022], [0.038, -0.022], [-0.038, -0.022]],
        0.020,
        0.005
      ),
      mats.purpleTech
    );
    jawCheekArmor.rotation.y = s * (Math.PI / 2 - 0.16);
    jawCheekArmor.position.set(s * 0.194, -0.012, -0.022);
    jaw.add(jawCheekArmor);

    const jawHingeHub = createBazookaJointHub(0.028, 0.030, mats, false);
    jawHingeHub.position.set(s * 0.204, 0.002, 0.0);
    jawHingeHub.rotation.y = s < 0 ? Math.PI : 0;
    jaw.add(jawHingeHub);
  }

  // =========================================================================
  // 5. INTERNAL RETRACTABLE PLASMA CANNON ('internalCannon')
  //    Concealed deep inside mouth at rest; slides forward along -Z when jaw opens!
  // =========================================================================
  const internalCannon = buildBazookaCannonAssembly(mats);
  internalCannon.position.set(0, -0.036, 0.045);
  internalCannon.scale.setScalar(0.01);
  internalCannon.visible = false;
  head.add(internalCannon);

  // =========================================================================
  // 6. FOUR ARTICULATED TERRESTRIAL TOAD LEGS
  // =========================================================================
  for (const s of [-1, 1]) {
    const frontLeg = buildBazookaLeg({
      sideSign: s,
      isFront: true,
      hipHeight: 0.178,
      legPrefix: s < 0 ? 'frontLeft' : 'frontRight',
      mats,
    });
    frontLeg.position.set(s * 0.228, 0.178, -0.088);
    frontLeg.rotation.set(0, -s * 0.14, -s * 0.14);
    root.add(frontLeg);

    const hindLeg = buildBazookaLeg({
      sideSign: s,
      isFront: false,
      hipHeight: 0.196,
      legPrefix: s < 0 ? 'backLeft' : 'backRight',
      mats,
    });
    hindLeg.position.set(s * 0.242, 0.196, 0.125);
    hindLeg.rotation.set(0, -s * 0.18, -s * 0.15);
    root.add(hindLeg);
  }

  return root;
}
