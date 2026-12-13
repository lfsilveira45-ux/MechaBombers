import * as THREE from 'three';
import {
  createBeveledPlateGeom,
  createLoftedHullGeom,
  createSurfaceProjectedScuteGeom,
} from './mountShared';
import {
  getPakupakuMaterials,
  noOutline,
  buildPakupakuLeg,
  buildPakupakuPilotSeat,
  buildPakupakuCannon,
  type PakupakuEnergyMaterials,
} from './pakupakuParts';

export type { PakupakuEnergyMaterials };

export function buildPakupakuMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_pakupaku';

  const mats = getPakupakuMaterials();

  // =========================================================================
  // 1. ARMORED CARAPACE & PLASTRON ('shell')
  // =========================================================================
  const shell = new THREE.Group();
  shell.name = 'shell';
  shell.position.set(0, 0.198, 0.02);
  root.add(shell);

  const rx = 0.278;
  const ry = 0.208;
  const rz = 0.312;

  // Inner dark graphite structural chassis hull
  const innerDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mats.graphite
  );
  innerDome.scale.set(rx * 0.985, ry * 0.985, rz * 0.985);
  shell.add(innerDome);

  // Recessed lime-green inner energy seam halo glowing through upper & mid scute gaps
  const seamDome = noOutline(
    new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0.02, 1.14),
      mats.limeHot
    )
  );
  seamDome.scale.set(rx * 1.012, ry * 1.012, rz * 1.012);
  shell.add(seamDome);

  // Plastron (Armored White & Graphite Underbelly + Glowing Lime Chest Core)
  const plastronCore = new THREE.Mesh(
    new THREE.CylinderGeometry(rx * 0.90, rx * 0.74, 0.072, 24),
    mats.graphite
  );
  plastronCore.scale.set(1, 1, rz / rx);
  plastronCore.position.y = -0.028;
  shell.add(plastronCore);

  const plastronPlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.17, 0.21],
        [0.17, 0.21],
        [0.19, 0.0],
        [0.15, -0.22],
        [-0.15, -0.22],
        [-0.19, 0.0],
      ],
      0.028,
      0.008
    ),
    mats.whiteArmor
  );
  plastronPlate.rotation.x = -Math.PI / 2;
  plastronPlate.position.set(0, -0.062, -0.005);
  shell.add(plastronPlate);

  // Glowing lime belly & chest core vents (visible between legs!)
  const chestVentFrame = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.044, 0.030), mats.darkSteel)
  );
  chestVentFrame.position.set(0, -0.032, -rz * 0.84);
  chestVentFrame.rotation.x = 0.35;
  shell.add(chestVentFrame);

  for (const vx of [-0.038, 0.038]) {
    const chestVent = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.016), mats.limeHot)
    );
    chestVent.position.set(vx, -0.032, -rz * 0.87);
    chestVent.rotation.x = 0.35;
    shell.add(chestVent);

    const chestVentCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.011, 0.012), mats.limeFilament)
    );
    chestVentCore.position.set(vx, -0.032, -rz * 0.89);
    chestVentCore.rotation.x = 0.35;
    shell.add(chestVentCore);
  }

  for (const s of [-1, 1]) {
    const bellyCoreBox = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.13), mats.darkSteel)
    );
    bellyCoreBox.position.set(s * 0.195, -0.038, 0.0);
    bellyCoreBox.rotation.z = -s * 0.25;
    shell.add(bellyCoreBox);

    const bellyGlowStrip = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.020, 0.105), mats.limeHot)
    );
    bellyGlowStrip.position.set(s * 0.208, -0.038, 0.0);
    bellyGlowStrip.rotation.z = -s * 0.25;
    shell.add(bellyGlowStrip);

    const bellyHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.038), mats.limeHalo)
    );
    bellyHalo.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    bellyHalo.rotation.x = -s * 0.25;
    bellyHalo.position.set(s * 0.220, -0.040, 0.0);
    shell.add(bellyHalo);
  }

  // Crown & Upper Dome Sculpted Green Scutes
  shell.add(
    noOutline(
      new THREE.Mesh(
        createSurfaceProjectedScuteGeom({
          rx,
          ry,
          rz,
          centerTheta: 0,
          centerPhi: 0.0,
          angularRadiusPhi: 0.25,
          angularRadiusTheta: 0.25,
          sides: 6,
          thickness: 0.026,
        }),
        mats.greenArmor
      )
    )
  );

  // Mid-upper ring (6 scutes: front-shoulder golden-yellow plates + green armor plates)
  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2;
    const distFromFront = Math.abs(
      Math.atan2(Math.sin(theta - Math.PI), Math.cos(theta - Math.PI))
    );
    // Lateral-front shoulders beside cannon/seat become golden armor reinforcement scutes
    const isGoldShoulderScute = distFromFront > 0.45 && distFromFront < 1.25;
    shell.add(
      noOutline(
        new THREE.Mesh(
          createSurfaceProjectedScuteGeom({
            rx,
            ry,
            rz,
            centerTheta: theta,
            centerPhi: 0.46,
            angularRadiusPhi: 0.25,
            angularRadiusTheta: 0.45,
            sides: 6,
            thickness: 0.026,
            rotationOffset: Math.PI / 6,
          }),
          isGoldShoulderScute ? mats.gold : i % 2 === 0 ? mats.greenArmor : mats.greenPlateAlt
        )
      )
    );
  }

  // Mid-flank ring (8 large beveled emerald-green scutes framing outer rim)
  for (let i = 0; i < 8; i++) {
    const theta = ((i + 0.5) / 8) * Math.PI * 2;
    const distFromFront = Math.abs(
      Math.atan2(Math.sin(theta - Math.PI), Math.cos(theta - Math.PI))
    );
    if (distFromFront < 0.24) continue;
    shell.add(
      noOutline(
        new THREE.Mesh(
          createSurfaceProjectedScuteGeom({
            rx,
            ry,
            rz,
            centerTheta: theta,
            centerPhi: 0.88,
            angularRadiusPhi: 0.25,
            angularRadiusTheta: 0.38,
            sides: 6,
            thickness: 0.025,
          }),
          i % 2 === 0 ? mats.greenArmor : mats.greenPlateAlt
        )
      )
    );
  }

  // Lower outer rim ring (10 rim scutes: alternating crisp white rim plates & deep green rim)
  for (let i = 0; i < 10; i++) {
    const theta = (i / 10) * Math.PI * 2;
    const distFromFront = Math.abs(
      Math.atan2(Math.sin(theta - Math.PI), Math.cos(theta - Math.PI))
    );
    if (distFromFront < 0.36) continue;
    const isWhiteRim = distFromFront < 1.35 || i % 2 === 0;
    shell.add(
      noOutline(
        new THREE.Mesh(
          createSurfaceProjectedScuteGeom({
            rx,
            ry,
            rz,
            centerTheta: theta,
            centerPhi: 1.24,
            angularRadiusPhi: 0.23,
            angularRadiusTheta: 0.32,
            sides: 6,
            thickness: 0.024,
            rotationOffset: Math.PI / 6,
          }),
          isWhiteRim ? mats.whiteArmor : mats.greenPlateAlt
        )
      )
    );
  }

  // Chrome & Gold Armor Rivet Bolts on Carapace Scutes
  const rivetGeom = new THREE.CylinderGeometry(0.008, 0.009, 0.010, 8);
  for (let i = 0; i < 6; i++) {
    const theta = (i / 6) * Math.PI * 2;
    const phi = 0.46;
    const sp = Math.sin(phi);
    const cp = Math.cos(phi);
    const riv = noOutline(new THREE.Mesh(rivetGeom, mats.chrome));
    riv.position.set(
      rx * sp * Math.sin(theta) * 1.05,
      ry * cp * 1.06,
      rz * sp * Math.cos(theta) * 1.05
    );
    riv.lookAt(riv.position.clone().multiplyScalar(2));
    riv.rotateX(Math.PI / 2);
    shell.add(riv);
  }

  // Prominent Golden-Yellow Lower Rim Brace opening cleanly at the front neck cavity
  const goldRimScaleGroup = new THREE.Group();
  goldRimScaleGroup.scale.set(1, 1, rz / rx);
  goldRimScaleGroup.position.y = 0.008;
  shell.add(goldRimScaleGroup);

  const goldRimRotGroup = new THREE.Group();
  goldRimRotGroup.rotation.y = 0.33 * Math.PI;
  goldRimScaleGroup.add(goldRimRotGroup);

  const goldRim = new THREE.Mesh(
    new THREE.TorusGeometry(rx * 1.015, 0.022, 10, 34, Math.PI * 1.66),
    mats.gold
  );
  goldRim.rotation.x = Math.PI / 2;
  goldRimRotGroup.add(goldRim);

  for (const s of [-1, 1]) {
    // Raised gold flank brace rail housing the horizontal lime energy slot
    const flankBrace = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.088, 0.026], [0.088, 0.026], [0.078, -0.022], [-0.078, -0.022]],
        0.026,
        0.006
      ),
      mats.gold
    );
    flankBrace.rotation.y = Math.PI / 2;
    flankBrace.position.set(s * (rx + 0.004), 0.036, 0.008);
    shell.add(flankBrace);

    const flankSlotDark = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.128), mats.darkSteel)
    );
    flankSlotDark.position.set(s * (rx + 0.021), 0.036, 0.008);
    shell.add(flankSlotDark);

    const flankLightBar = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.013, 0.108), mats.limeHot)
    );
    flankLightBar.position.set(s * (rx + 0.026), 0.036, 0.008);
    shell.add(flankLightBar);

    const flankLightCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.088), mats.limeFilament)
    );
    flankLightCore.position.set(s * (rx + 0.029), 0.036, 0.008);
    shell.add(flankLightCore);

    const flankLightHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.030), mats.limeHalo)
    );
    flankLightHalo.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    flankLightHalo.position.set(s * (rx + 0.034), 0.036, 0.008);
    shell.add(flankLightHalo);
  }

  // Compact Front Golden-Yellow Carapace Collar Hood tightly framing the neck opening
  const collarHood = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.018, 10, 20, Math.PI),
    mats.gold
  );
  collarHood.position.set(0, 0.038, -rz * 0.89);
  collarHood.rotation.x = 0.22;
  shell.add(collarHood);

  // White armored front collar cheek guards flanking neck opening
  for (const s of [-1, 1]) {
    const frontGuard = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.042, 0.034], [0.042, 0.028], [0.034, -0.030], [-0.036, -0.024]],
        0.020,
        0.005
      ),
      mats.whiteArmor
    );
    frontGuard.position.set(s * 0.126, 0.048, -rz * 0.82);
    frontGuard.rotation.y = s * 0.42;
    shell.add(frontGuard);
  }

  // =========================================================================
  // 2. ELEVATED PILOT COCKPIT SEAT (Rear-Top Carapace Cupola)
  // =========================================================================
  const pilotSeat = buildPakupakuPilotSeat(mats);
  // Cushion top sits at shell.y(0.198) + seat.y(0.220) + 0.016 = 0.434 local -> 0.911 world Y
  pilotSeat.position.set(0, 0.220, 0.068);
  shell.add(pilotSeat);

  // =========================================================================
  // 3. SINGLE PERMANENT MISSILE-LAUNCHER CANNON (Front-Upper Carapace Cupola)
  // =========================================================================
  const { cannonGroup, cannonBarrel, cannonCoreMat } = buildPakupakuCannon(mats);
  cannonGroup.position.set(0, 0.168, -0.145);
  cannonGroup.rotation.x = 0.04;
  shell.add(cannonGroup);

  // Keep reference so static/barrel animation works cleanly
  cannonBarrel.userData.isCannonBarrel = true;

  // =========================================================================
  // 4. SHORT ARTICULATED MECHANICAL NECK, TURTLE HEAD & LOWER JAW
  // =========================================================================
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.036, -0.258);
  shell.add(neck);

  // Dark graphite structural neck column
  const neckCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.088, 0.105, 16),
    mats.graphite
  );
  neckCore.rotation.x = Math.PI / 2;
  neckCore.position.set(0, 0.0, -0.038);
  neck.add(neckCore);

  // Green dorsal neck armor shroud
  const neckTopArmor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.066, 0.084, 0.095, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
    mats.greenArmor
  );
  neckTopArmor.rotation.x = Math.PI / 2;
  neckTopArmor.position.set(0, 0.008, -0.036);
  neck.add(neckTopArmor);

  // White technological side collar plates + chrome hydraulic pistons + glowing lime neck vents
  for (const s of [-1, 1]) {
    const neckSidePlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.036, 0.028], [0.038, 0.022], [0.032, -0.024], [-0.030, -0.018]],
        0.016,
        0.004
      ),
      mats.whiteArmor
    );
    neckSidePlate.rotation.y = s * Math.PI / 2;
    neckSidePlate.position.set(s * 0.072, 0.004, -0.034);
    neck.add(neckSidePlate);

    const neckVentDark = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.036, 0.032), mats.darkSteel)
    );
    neckVentDark.position.set(s * 0.066, -0.006, -0.044);
    neck.add(neckVentDark);

    const neckVentGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.024, 0.018), mats.limeHot)
    );
    neckVentGlow.position.set(s * 0.070, -0.006, -0.044);
    neck.add(neckVentGlow);

    const neckVentCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.014, 0.010), mats.limeFilament)
    );
    neckVentCore.position.set(s * 0.073, -0.006, -0.044);
    neck.add(neckVentCore);

    const neckVentHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.036), mats.limeHalo)
    );
    neckVentHalo.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    neckVentHalo.position.set(s * 0.077, -0.006, -0.044);
    neck.add(neckVentHalo);

    const piston = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.082, 8), mats.chrome)
    );
    piston.rotation.x = Math.PI / 2 - 0.14;
    piston.position.set(s * 0.052, -0.036, -0.034);
    neck.add(piston);
  }

  // HEAD GROUP ('head')
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.010, -0.088);
  neck.add(head);

  // Compact Rounded Tortoise Skull & Short Green Rounded Beak
  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.055, y: 0.006, rx: 0.094, ry: 0.074 },
      { z: -0.015, y: 0.012, rx: 0.104, ry: 0.078 },
      { z: -0.078, y: 0.002, rx: 0.086, ry: 0.062 },
      { z: -0.118, y: -0.006, rx: 0.058, ry: 0.044 },
      { z: -0.134, y: -0.014, rx: 0.032, ry: 0.026 },
    ],
    20
  );
  head.add(new THREE.Mesh(skullGeom, mats.greenArmor));

  // Upper beak lip edge (no teeth, authentic hooked tortoise beak)
  const beakEdge = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.042, 0.018], [0.042, 0.018], [0.026, -0.016], [-0.026, -0.016]],
      0.016,
      0.004
    ),
    mats.greenPlateAlt
  );
  beakEdge.rotation.x = -Math.PI / 2 + 0.35;
  beakEdge.position.set(0, -0.024, -0.106);
  head.add(beakEdge);

  // Segmented Golden-Yellow Helmet Brow / Crown Armor + Dark Center Seam & Bolts
  const browCrownMain = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.082, 0.048],
        [0.082, 0.048],
        [0.088, 0.004],
        [0.056, -0.044],
        [0, -0.054],
        [-0.056, -0.044],
        [-0.088, 0.004],
      ],
      0.018,
      0.006
    ),
    mats.gold
  );
  browCrownMain.rotation.x = -Math.PI / 2 + 0.28;
  browCrownMain.position.set(0, 0.050, -0.016);
  head.add(browCrownMain);

  // Recessed center graphite helmet groove + rear crown plate
  const helmetGroove = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.012, 0.074), mats.graphite)
  );
  helmetGroove.position.set(0, 0.060, -0.012);
  helmetGroove.rotation.x = 0.28;
  head.add(helmetGroove);

  // Lateral gold temple guards framing the brow + chrome rivets
  for (const s of [-1, 1]) {
    const templeArm = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.044, 0.020], [0.044, 0.016], [0.036, -0.016], [-0.038, -0.014]],
        0.018,
        0.005
      ),
      mats.gold
    );
    templeArm.rotation.y = s * (Math.PI / 2 - 0.16);
    templeArm.rotation.x = 0.20;
    templeArm.position.set(s * 0.088, 0.038, -0.024);
    head.add(templeArm);

    const browBolt = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.010, 8), mats.chrome)
    );
    browBolt.rotation.z = Math.PI / 2;
    browBolt.position.set(s * 0.098, 0.042, -0.008);
    head.add(browBolt);

    // Twin recessed nostrils near beak tip
    const nostril = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 8), mats.darkSteel)
    );
    nostril.rotation.x = Math.PI / 2;
    nostril.position.set(s * 0.020, 0.006, -0.125);
    head.add(nostril);

    // Fierce Slanted Dark Eye Socket + Brighter Larger Glowing Lime-Green Tortoise Eye
    const eyeSocket = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.036, 0.058), mats.darkSteel)
    );
    eyeSocket.position.set(s * 0.072, 0.016, -0.068);
    eyeSocket.rotation.y = s * 0.42;
    eyeSocket.rotation.z = -s * 0.14;
    head.add(eyeSocket);

    const eyeGlow = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), mats.limeHot)
    );
    eyeGlow.scale.set(0.84, 0.82, 1.15);
    eyeGlow.position.set(s * 0.082, 0.016, -0.074);
    eyeGlow.rotation.y = s * 0.42;
    eyeGlow.rotation.z = -s * 0.14;
    head.add(eyeGlow);

    const eyeCore = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), mats.limeFilament)
    );
    eyeCore.scale.set(0.86, 0.68, 1.05);
    eyeCore.position.set(s * 0.084, 0.016, -0.076);
    eyeCore.rotation.y = s * 0.42;
    eyeCore.rotation.z = -s * 0.14;
    head.add(eyeCore);

    const eyeHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.042), mats.limeHalo)
    );
    eyeHalo.rotation.y = s * (Math.PI / 2 - 0.42);
    eyeHalo.position.set(s * 0.102, 0.016, -0.082);
    head.add(eyeHalo);
  }

  // ARTICULATED WHITE LOWER MANDIBLE ('jaw')
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.024, 0.010);
  head.add(jaw);

  const jawWhiteHull = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.026, y: -0.012, rx: 0.090, ry: 0.030 },
        { z: -0.036, y: -0.015, rx: 0.094, ry: 0.028 },
        { z: -0.096, y: -0.012, rx: 0.068, ry: 0.022 },
        { z: -0.118, y: -0.006, rx: 0.038, ry: 0.014 },
      ],
      18
    ),
    mats.whiteArmor
  );
  jaw.add(jawWhiteHull);

  // Dark inner mouth floor (clean mechanical recess, NO predator teeth)
  const jawInnerFloor = noOutline(
    new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.056, 0.048], [0.056, 0.048], [0.036, -0.046], [-0.036, -0.046]],
        0.014,
        0.004
      ),
      mats.darkSteel
    )
  );
  jawInnerFloor.rotation.x = -Math.PI / 2;
  jawInnerFloor.position.set(0, 0.006, -0.048);
  jaw.add(jawInnerFloor);

  // White cheek hinge armor plates & circular gold jaw hinge studs
  for (const s of [-1, 1]) {
    const jawCheek = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.044, 0.024], [0.044, 0.020], [0.036, -0.020], [-0.038, -0.016]],
        0.018,
        0.004
      ),
      mats.whiteArmor
    );
    jawCheek.rotation.y = s * (Math.PI / 2 - 0.24);
    jawCheek.position.set(s * 0.088, -0.004, -0.028);
    jaw.add(jawCheek);

    const hingeStud = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12), mats.gold)
    );
    hingeStud.rotation.z = Math.PI / 2;
    hingeStud.position.set(s * 0.095, 0.004, -0.002);
    jaw.add(hingeStud);
  }

  // =========================================================================
  // 5. FOUR HEAVY BIOMECHANICAL TORTOISE LEGS
  // =========================================================================
  const legSpecs = [
    { name: 'frontLeftLeg', x: -0.256, z: -0.172, isFront: true },
    { name: 'frontRightLeg', x: 0.256, z: -0.172, isFront: true },
    { name: 'backLeftLeg', x: -0.256, z: 0.190, isFront: false },
    { name: 'backRightLeg', x: 0.256, z: 0.190, isFront: false },
  ];

  for (const spec of legSpecs) {
    const leg = buildPakupakuLeg(Math.sign(spec.x), spec.isFront, mats);
    leg.name = spec.name;
    leg.position.set(spec.x, 0.192, spec.z);
    root.add(leg);
  }

  // =========================================================================
  // 6. SLANTED UPWARD-BACKWARD MECHANICAL ANTENNA TAIL ('tail')
  // =========================================================================
  const tail = new THREE.Group();
  tail.name = 'tail';
  tail.position.set(0, 0.168, 0.300);
  tail.rotation.x = 0.46; // Tilts upward and backward along +Z
  root.add(tail);

  const tailMountSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.044, 0.040, 12),
    mats.greenPlateAlt
  );
  tailMountSocket.position.set(0, 0.016, 0);
  tail.add(tailMountSocket);

  const tailBaseRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.035, 0.022, 12),
    mats.gold
  );
  tailBaseRing.position.set(0, 0.036, 0);
  tail.add(tailBaseRing);

  const tailShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.024, 0.175, 12),
    mats.graphite
  );
  tailShaft.position.set(0, 0.125, 0);
  tail.add(tailShaft);

  const tailMidCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.028, 0.048, 12),
    mats.gold
  );
  tailMidCollar.position.set(0, 0.088, 0);
  tail.add(tailMidCollar);

  const tailTipCap = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.016, 0.036, 12),
      mats.orangeTipLed
    )
  );
  tailTipCap.position.set(0, 0.218, 0);
  tail.add(tailTipCap);

  const tailTipDome = noOutline(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 10, 8),
      mats.orangeTipLed
    )
  );
  tailTipDome.position.set(0, 0.237, 0);
  tail.add(tailTipDome);

  const tailTipHalo = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), mats.orangeHalo)
  );
  tailTipHalo.position.set(0, 0.228, 0);
  tail.add(tailTipHalo);

  // Store energy material handles for dynamic charge pulsing in combat & spotlight
  const energyMats: PakupakuEnergyMaterials = {
    limeGlow: mats.limeGlow,
    limeHot: mats.limeHot,
    cannonCoreMat,
  };
  root.userData.pakupakuEnergyMats = energyMats;

  return root;
}
