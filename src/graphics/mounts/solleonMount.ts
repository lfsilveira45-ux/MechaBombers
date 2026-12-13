/**
 * Solleon — Biomechanical Solar Lion ("Leão Solar — Rugido Solar")
 * Ground-up 3D feline anatomy reconstruction matching the reference sheet:
 * - Broad lion cranium, short boxy feline muzzle, sculpted 3D dark-graphite nose,
 *   whisker dimples, prominent upper ivory canines, blazing amber-solar eyes & angled brows,
 *   expressive white/gold feline ears peeking between multi-layered radial 3D solar mane blades
 * - Muscular layered neck, proud white-armored barrel chest with 8-ray Solar Core Reactor
 *   & diagonal glowing solar vents, tucked feline waist, and rear pilot seat with Solar Sun emblem
 * - 4 true feline legs (front circular shoulder & wrist hubs; hind muscular thigh & hock curve)
 *   with grounded 4-toed gold-capped lion paws
 * - Articulated S-curve tail with 3D Solar Flame finial
 */

import * as THREE from 'three';
import { createLoftedHullGeom, createBeveledPlateGeom } from './mountShared';
import {
  getSolleonMaterials,
  noOutline,
  buildSolleonChestCore,
  buildSolleonManeRig,
  buildSolleonLeg,
  buildSolleonTail,
  buildSolleonPilotSeat,
} from './solleonParts';

export function buildSolleonMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_solleon';

  const mats = getSolleonMaterials();

  // ============================================================================
  // 1. HORIZONTAL FELINE TORSO, CHEST SOLAR CORE & REAR PILOT SEAT
  // ============================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.275, 0.020);
  root.add(torso);

  // Inner dark-graphite mechanical feline ribcage & tucked waist chassis
  const innerChassis = createLoftedHullGeom(
    [
      { z: 0.205, y: 0.010, rx: 0.104, ry: 0.092 },
      { z: 0.088, y: 0.006, rx: 0.092, ry: 0.084 },
      { z: -0.045, y: 0.015, rx: 0.132, ry: 0.118 },
      { z: -0.155, y: 0.024, rx: 0.138, ry: 0.122 },
      { z: -0.220, y: 0.032, rx: 0.094, ry: 0.086 },
    ],
    22
  );
  torso.add(new THREE.Mesh(innerChassis, mats.graphite));

  // White sculpted broad lion breast & flank armor shells
  const chestArmorShell = createLoftedHullGeom(
    [
      { z: -0.025, y: 0.022, rx: 0.140, ry: 0.122 },
      { z: -0.135, y: 0.028, rx: 0.146, ry: 0.126 },
      { z: -0.208, y: 0.032, rx: 0.104, ry: 0.094 },
    ],
    20
  );
  torso.add(new THREE.Mesh(chestArmorShell, mats.whiteArmor));

  // Rear hip / rump tapered feline pelvis armor cowl (compact, non-spherical)
  const rumpArmor = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.216, y: 0.018, rx: 0.078, ry: 0.072 },
        { z: 0.145, y: 0.022, rx: 0.100, ry: 0.088 },
        { z: 0.085, y: 0.024, rx: 0.098, ry: 0.088 },
      ],
      18
    ),
    mats.whiteArmor
  );
  torso.add(rumpArmor);

  // Proud white chest pectoral collar & lower sternum shield framing the Solar Core
  const chestBibPlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.088, 0.088], [0.088, 0.088], [0.058, -0.056], [-0.058, -0.056]],
      0.038,
      0.008
    ),
    mats.whiteArmor
  );
  chestBibPlate.position.set(0, 0.014, -0.194);
  chestBibPlate.rotation.x = 0.22;
  torso.add(chestBibPlate);

  // Dark steel recessed front chest core pocket + glowing diagonal chest solar vents
  const chestPocket = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.092, 0.024, 22), mats.darkSteel)
  );
  chestPocket.rotation.x = Math.PI / 2;
  chestPocket.position.set(0, 0.016, -0.210);
  torso.add(chestPocket);

  // Central 8-ray Solar Core Reactor on front chest
  const chestCore = buildSolleonChestCore(mats);
  chestCore.position.set(0, 0.016, -0.222);
  chestCore.rotation.x = -0.08;
  torso.add(chestCore);

  // Left & Right white beveled breast/rib armor plates + diagonal golden solar chest & flank vents
  for (const s of [-1, 1]) {
    const chestFlankPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.044, 0.054], [0.044, 0.042], [0.038, -0.046], [-0.038, -0.038]],
        0.022,
        0.005
      ),
      mats.whiteArmor
    );
    chestFlankPlate.position.set(s * 0.120, 0.010, -0.140);
    chestFlankPlate.rotation.set(0.18, s * (Math.PI / 2 - 0.34), 0);
    torso.add(chestFlankPlate);

    // Recessed chest diagonal vent housing + blazing solar-yellow cell
    const chestVentBox = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.026, 0.056), mats.darkSteel)
    );
    chestVentBox.position.set(s * 0.112, -0.022, -0.165);
    chestVentBox.rotation.set(0.28, -s * 0.36, 0);
    torso.add(chestVentBox);

    const chestVentGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.044), mats.solarHot)
    );
    chestVentGlow.name = 'solleonSolarEnergy';
    chestVentGlow.position.set(s * 0.118, -0.022, -0.167);
    chestVentGlow.rotation.set(0.28, -s * 0.36, 0);
    torso.add(chestVentGlow);

    const chestVentFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.032), mats.solarFilament)
    );
    chestVentFilament.name = 'solleonSolarEnergy';
    chestVentFilament.position.set(s * 0.122, -0.022, -0.168);
    chestVentFilament.rotation.set(0.28, -s * 0.36, 0);
    torso.add(chestVentFilament);

    const chestVentHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.028), mats.solarHalo)
    );
    chestVentHalo.position.set(s * 0.126, -0.022, -0.171);
    chestVentHalo.rotation.set(0.28, s * Math.PI * 0.5 - s * 0.36, 0);
    torso.add(chestVentHalo);

    // Lateral golden waist trim rail & glowing lumbar energy intake
    const waistRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.022, 0.165),
      mats.goldMain
    );
    waistRail.position.set(s * 0.098, 0.072, 0.045);
    waistRail.rotation.y = -s * 0.06;
    torso.add(waistRail);

    const flankVentHousing = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.028, 0.046), mats.darkSteel)
    );
    flankVentHousing.position.set(s * 0.100, 0.026, 0.035);
    torso.add(flankVentHousing);

    const flankVentGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.036), mats.solarGlow)
    );
    flankVentGlow.name = 'solleonSolarEnergy';
    flankVentGlow.position.set(s * 0.105, 0.026, 0.035);
    torso.add(flankVentGlow);

    const flankVentFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.009, 0.026), mats.solarFilament)
    );
    flankVentFilament.name = 'solleonSolarEnergy';
    flankVentFilament.position.set(s * 0.109, 0.026, 0.035);
    torso.add(flankVentFilament);

    const flankVentHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.028), mats.solarHalo)
    );
    flankVentHalo.rotation.y = s * (Math.PI / 2);
    flankVentHalo.position.set(s * 0.114, 0.026, 0.035);
    torso.add(flankVentHalo);

    // Sculpted white lumbar saddle-skirting plates flanking the seat mount
    const saddleSkirt = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.056, 0.028], [0.056, 0.028], [0.046, -0.028], [-0.046, -0.028]],
        0.018,
        0.004
      ),
      mats.whiteArmor
    );
    saddleSkirt.rotation.set(0, s * Math.PI / 2, 0);
    saddleSkirt.position.set(s * 0.108, 0.086, 0.115);
    torso.add(saddleSkirt);
  }

  // Dorsal spine gold crest strip bridging neck down into pilot seat mount
  const dorsalSpine = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.038, 0.135], [0.038, 0.135], [0.030, -0.135], [-0.030, -0.135]],
      0.022,
      0.005
    ),
    mats.goldMain
  );
  dorsalSpine.rotation.x = -Math.PI / 2;
  dorsalSpine.position.set(0, 0.118, 0.010);
  torso.add(dorsalSpine);

  // Underbelly reinforced graphite keel & gold stern guard
  const bellyKeel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.082, 0.25, 12),
    mats.graphite
  );
  bellyKeel.rotation.x = Math.PI / 2;
  bellyKeel.position.set(0, -0.044, 0.015);
  torso.add(bellyKeel);

  // Permanent technological rear pilot seat behind the mane
  const pilotSeat = buildSolleonPilotSeat(mats);
  pilotSeat.position.set(0, 0.128, 0.102);
  torso.add(pilotSeat);

  // ============================================================================
  // 2. MUSCULAR ARMORED LION NECK ('neck')
  // ============================================================================
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.072, -0.174);
  torso.add(neck);

  // Thick dark graphite cervical core column (seals chest-to-skull seam at all rotations)
  const neckCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.074, 0.092, 0.145, 14),
    mats.graphite
  );
  neckCore.position.set(0, 0.038, -0.026);
  neckCore.rotation.x = 0.56;
  neck.add(neckCore);

  // Overlapping white & gold armored cervical collar cuffs (bridges chest-to-mane cleanly)
  const neckCollarArmor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.090, 0.104, 0.096, 16),
    mats.whiteArmor
  );
  neckCollarArmor.position.set(0, 0.030, -0.018);
  neckCollarArmor.rotation.x = 0.56;
  neck.add(neckCollarArmor);

  const neckGoldTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.088, 0.011, 8, 18),
    mats.goldMain
  );
  neckGoldTrim.position.set(0, 0.056, -0.036);
  neckGoldTrim.rotation.x = 1.04;
  neck.add(neckGoldTrim);

  // ============================================================================
  // 3. ROYAL FELINE LION HEAD, MULTI-LAYERED SOLAR MANE & ARTICULATED JAW
  // ============================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.082, -0.056);
  neck.add(head);

  // Multi-layered radial 3D golden solar mane framing skull & neck
  const mane = buildSolleonManeRig(mats);
  mane.position.set(0, -0.008, 0.018);
  head.add(mane);

  // Broad feline cranium + short boxy powerful lion muzzle (NO dog/wolf elongation)
  const lionSkullGeom = createLoftedHullGeom(
    [
      { z: 0.044, y: 0.006, rx: 0.096, ry: 0.088 },
      { z: -0.028, y: 0.008, rx: 0.098, ry: 0.086 },
      { z: -0.076, y: -0.004, rx: 0.072, ry: 0.062 },
      { z: -0.118, y: -0.012, rx: 0.054, ry: 0.040 },
      { z: -0.136, y: -0.015, rx: 0.042, ry: 0.032 },
    ],
    20
  );
  head.add(new THREE.Mesh(lionSkullGeom, mats.whiteArmor));

  // Nose bridge armor plate leading down from forehead to feline nose
  const noseBridge = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.026, 0.040], [0.026, 0.040], [0.020, -0.036], [-0.020, -0.036]],
      0.016,
      0.004
    ),
    mats.whiteArmor
  );
  noseBridge.rotation.x = -Math.PI / 2 + 0.36;
  noseBridge.position.set(0, 0.024, -0.106);
  head.add(noseBridge);

  // Sleek low-profile golden V-crest diadem between brows (flush with forehead armor)
  const diadem = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.028, 0.026], [0.028, 0.026], [0.012, -0.036], [0, -0.044], [-0.012, -0.036]],
      0.011,
      0.004
    ),
    mats.goldBright
  );
  diadem.rotation.x = -Math.PI / 2 + 0.52;
  diadem.position.set(0, 0.056, -0.068);
  head.add(diadem);

  // Wide white feline whisker pads + whisker dots + philtrum line
  for (const s of [-1, 1]) {
    const whiskerPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.030, 12, 10),
      mats.whiteArmor
    );
    whiskerPad.scale.set(1.08, 0.72, 1.05);
    whiskerPad.position.set(s * 0.025, -0.017, -0.116);
    head.add(whiskerPad);

    for (let d = 0; d < 3; d++) {
      const dot = noOutline(
        new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), mats.darkSteel)
      );
      dot.position.set(s * (0.022 + d * 0.008), -0.014 - (d % 2) * 0.006, -0.141 + d * 0.004);
      head.add(dot);
    }
  }

  // Sculpted 3D dark-graphite inverted triangular feline nose (wide bridge on top -> tapers down!)
  const noseCore = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.020, 0.010], [0.020, 0.010], [0.015, -0.002], [0.0, -0.013], [-0.015, -0.002]],
      0.015,
      0.003
    ),
    mats.darkSteel
  );
  noseCore.rotation.x = -0.18;
  noseCore.position.set(0, -0.003, -0.135);
  head.add(noseCore);

  const philtrumSeam = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.015, 0.012), mats.darkSteel)
  );
  philtrumSeam.position.set(0, -0.018, -0.141);
  head.add(philtrumSeam);

  // Cheekbone armor plates, fierce angled brows, blazing golden eyes & pointed feline lion ears
  for (const s of [-1, 1]) {
    const isLeft = s < 0;

    // Swept angular white cheekbone guard
    const cheekPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.044, 0.024], [0.036, 0.016], [0.024, -0.022], [-0.034, -0.016]],
        0.018,
        0.004
      ),
      mats.whiteArmor
    );
    cheekPlate.rotation.set(0.06, s * (Math.PI / 2 - 0.34), 0);
    cheekPlate.position.set(s * 0.074, -0.018, -0.048);
    head.add(cheekPlate);

    // Sharp V-angled lion brow ridge (intense focused predatory feline expression)
    const browRidge = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.024, 0.010], [0.024, 0.004], [0.020, -0.008], [-0.022, -0.004]],
        0.034,
        0.004
      ),
      mats.whiteArmor
    );
    browRidge.position.set(s * 0.046, 0.037, -0.074);
    browRidge.rotation.set(0.24, s * 0.30, s * 0.32);
    head.add(browRidge);

    const browGoldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.007, 0.028),
      mats.goldMain
    );
    browGoldTrim.position.set(s * 0.048, 0.046, -0.072);
    browGoldTrim.rotation.set(0.24, s * 0.30, s * 0.32);
    head.add(browGoldTrim);

    // Dark recessed feline eye socket + blazing fiery amber-gold solar eye & inner core
    const eyeSocket = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.026, 0.034), mats.darkSteel)
    );
    eyeSocket.position.set(s * 0.048, 0.019, -0.082);
    eyeSocket.rotation.set(0.08, s * 0.34, s * 0.24);
    head.add(eyeSocket);

    const eyePivot = new THREE.Group();
    eyePivot.name = isLeft ? 'eyeLeft' : 'eyeRight';
    eyePivot.position.set(s * 0.055, 0.019, -0.094);
    eyePivot.rotation.set(0.08, s * 0.34, s * 0.26);
    head.add(eyePivot);

    const eyeOuter = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 10), mats.eyeSolar)
    );
    eyeOuter.name = 'solleonSolarEnergy';
    eyeOuter.scale.set(1.30, 0.72, 0.72);
    eyePivot.add(eyeOuter);

    const eyeInnerCore = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), mats.eyeCoreSolar)
    );
    eyeInnerCore.name = 'solleonSolarEnergy';
    eyeInnerCore.scale.set(1.16, 0.62, 0.62);
    eyeInnerCore.position.set(0, 0, -0.007);
    eyePivot.add(eyeInnerCore);

    const eyeHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.028), mats.solarHalo)
    );
    eyeHalo.rotation.y = Math.PI;
    eyeHalo.position.set(0, 0, -0.013);
    eyePivot.add(eyeHalo);

    // Pointed swept-back feline lion ear nestled cleanly between upper mane blades
    const earPivot = new THREE.Group();
    earPivot.name = isLeft ? 'earLeft' : 'earRight';
    earPivot.position.set(s * 0.078, 0.076, -0.004);
    earPivot.rotation.set(0.26, s * 0.28, -s * 0.56);
    head.add(earPivot);

    const earOuterPinna = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.025, -0.014], [0.025, -0.014], [0.018, 0.018], [0.0, 0.044], [-0.018, 0.018]],
        0.016,
        0.004
      ),
      mats.whiteArmor
    );
    earOuterPinna.position.set(0, 0.016, 0);
    earPivot.add(earOuterPinna);

    const earGoldRim = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.016, 0.008], [0.016, 0.008], [0.0, 0.034]],
        0.012,
        0.003
      ),
      mats.goldMain
    );
    earGoldRim.position.set(0, 0.024, 0.004);
    earPivot.add(earGoldRim);

    const earHollow = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.015, -0.008], [0.015, -0.008], [0.0, 0.028]],
          0.008,
          0.002
        ),
        mats.darkSteel
      )
    );
    earHollow.position.set(0, 0.014, -0.008);
    earPivot.add(earHollow);

    const earGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.014, 0.006), mats.solarHot)
    );
    earGlow.name = 'solleonSolarEnergy';
    earGlow.position.set(0, 0.012, -0.011);
    earPivot.add(earGlow);

    const earFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.009, 0.004), mats.solarFilament)
    );
    earFilament.name = 'solleonSolarEnergy';
    earFilament.position.set(0, 0.012, -0.013);
    earPivot.add(earFilament);
  }

  // Dark mouth interior & glowing solar throat core (blazes out when mouth opens in Rugido Solar!)
  const mouthCavity = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.068), mats.darkSteel)
  );
  mouthCavity.position.set(0, -0.024, -0.084);
  head.add(mouthCavity);

  const throatSolarCore = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mats.solarHot)
  );
  throatSolarCore.name = 'solleonSolarEnergy';
  throatSolarCore.scale.set(1.1, 0.65, 0.9);
  throatSolarCore.position.set(0, -0.022, -0.064);
  head.add(throatSolarCore);

  const throatFilament = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), mats.solarFilament)
  );
  throatFilament.name = 'solleonSolarEnergy';
  throatFilament.position.set(0, -0.022, -0.068);
  head.add(throatFilament);

  // Articulated Lower Jaw ('jaw') with sculpted white chin armor + gold trim + 4 ivory fangs
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.028, -0.036);
  head.add(jaw);

  const lowerJawArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.034, 0.038], [0.034, 0.038], [0.026, -0.044], [-0.026, -0.044]],
      0.020,
      0.004
    ),
    mats.whiteArmor
  );
  lowerJawArmor.rotation.x = -Math.PI / 2;
  lowerJawArmor.position.set(0, -0.012, -0.044);
  jaw.add(lowerJawArmor);

  const chinPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.020, 0.024),
    mats.whiteSoft
  );
  chinPlate.position.set(0, -0.016, -0.078);
  jaw.add(chinPlate);

  const jawGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.010, 0.056),
    mats.goldMain
  );
  jawGoldTrim.position.set(0, -0.022, -0.042);
  jaw.add(jawGoldTrim);

  // 4 sculpted ivory feline canine fangs (upper pair peeks down visibly beside closed lip seam!)
  const upperFangGeom = new THREE.ConeGeometry(0.0088, 0.030, 6);
  const lowerFangGeom = new THREE.ConeGeometry(0.0064, 0.018, 6);
  for (const s of [-1, 1]) {
    const upperFang = new THREE.Mesh(upperFangGeom, mats.ivoryFang);
    upperFang.rotation.x = Math.PI - 0.10;
    upperFang.position.set(s * 0.028, -0.041, -0.114);
    head.add(upperFang);

    const lowerFang = new THREE.Mesh(lowerFangGeom, mats.ivoryFang);
    lowerFang.rotation.x = 0.12;
    lowerFang.position.set(s * 0.020, 0.004, -0.074);
    jaw.add(lowerFang);
  }

  // ============================================================================
  // 4. 4 TRUE FELINE LEGS (FRONT SHOULDER/WRIST + HIND STIFLE/HOCK + 4-TOED PAWS)
  // ============================================================================
  const legSpecs = [
    { prefix: 'frontLeft', x: -0.174, y: 0.250, z: -0.122, isFront: true },
    { prefix: 'frontRight', x: 0.174, y: 0.250, z: -0.122, isFront: true },
    { prefix: 'backLeft', x: -0.166, y: 0.255, z: 0.152, isFront: false },
    { prefix: 'backRight', x: 0.166, y: 0.255, z: 0.152, isFront: false },
  ];

  for (const spec of legSpecs) {
    const leg = buildSolleonLeg({
      sideSign: Math.sign(spec.x),
      isFront: spec.isFront,
      hipHeight: spec.y,
      legPrefix: spec.prefix,
      mats,
    });
    leg.position.set(spec.x, spec.y, spec.z);
    root.add(leg);
  }

  // ============================================================================
  // 5. ARTICULATED S-CURVE SOLAR TAIL WITH 3D SOLAR FLAME FINIAL
  // ============================================================================
  const tail = buildSolleonTail(mats);
  tail.position.set(0, 0.295, 0.215);
  root.add(tail);

  return root;
}
