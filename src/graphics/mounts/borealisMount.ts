/**
 * Borealis — Biomechanical Glacial Ice Dragon ("Dragão de Gelo — Sopro Glacial")
 * Sculptural 3D draconic anatomy matching the reference sheet:
 * - Muscular armored dragon torso with proud V-collar white/gold pectoral shield,
 *   glowing 6-ray Snowflake Reactor Core, cyan energy flank vents, and belly keel
 * - Strong S-curved segmented dragon neck with overlapping white chevron plates,
 *   dark navy joints, glowing cyan front/side slits, gold collar, and chiseled dorsal crystals
 * - Fierce angular dragon skull with downward-hooked snout, recessed nostrils,
 *   gold nasal V-crest, dark orbital mask with slanted glowing cyan dragon eyes,
 *   clean downward-opening articulated jaw, sharp fangs, and massive swept jagged crystal horns
 * - Monumental lateral dragon wings with giant circular Gold+White+Cyan Apex Hubs and
 *   cambered scalloped translucent icy membranes positioned strictly clear of the pilot seat
 * - Four muscular armored dragon legs with 3-crystal shoulder crests, big circular hubs,
 *   and wide 3-toed paws with massive chiseled glacial blade claws resting flush at y = 0
 * - Segmented tail crowned by a 5-shard Glacial Crystal Crown
 */

import * as THREE from 'three';
import {
  createLoftedHullGeom,
  createBeveledPlateGeom,
} from './mountShared';
import {
  getBorealisMaterials,
  noOutline,
  createCrystalBladeGeom,
  buildBorealisChestCore,
  buildBorealisWing,
  buildBorealisLeg,
  buildBorealisTail,
  buildBorealisPilotSeat,
} from './borealisParts';

export function buildBorealisMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_borealis';

  const mats = getBorealisMaterials();

  // ============================================================================
  // 1. MUSCULAR QUADRUPED DRAGON TORSO, V-PECTORAL SHIELD & PILOT SEAT
  // ============================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.305, 0.015);
  root.add(torso);

  // Inner dark-navy mechanical draconic fuselage & tucked muscular waist
  const innerChassis = createLoftedHullGeom(
    [
      { z: 0.215, y: 0.008, rx: 0.098, ry: 0.088 },
      { z: 0.090, y: 0.006, rx: 0.114, ry: 0.100 },
      { z: -0.050, y: 0.016, rx: 0.132, ry: 0.118 },
      { z: -0.158, y: 0.024, rx: 0.138, ry: 0.122 },
      { z: -0.228, y: 0.030, rx: 0.088, ry: 0.082 },
    ],
    24
  );
  torso.add(new THREE.Mesh(innerChassis, mats.navyDark));

  // Upper deep-blue dorsal armor mantle behind neck and cradling pilot seat
  const dorsalMantle = createLoftedHullGeom(
    [
      { z: 0.195, y: 0.028, rx: 0.094, ry: 0.078 },
      { z: 0.045, y: 0.030, rx: 0.116, ry: 0.092 },
      { z: -0.112, y: 0.034, rx: 0.124, ry: 0.100 },
      { z: -0.205, y: 0.040, rx: 0.086, ry: 0.076 },
    ],
    20
  );
  torso.add(new THREE.Mesh(dorsalMantle, mats.deepBlue));

  // Sculpted glowing glacial sternum / belly energy keel
  for (let i = 0; i < 4; i++) {
    const kz = -0.155 + i * 0.082;
    const kw = 0.086 - Math.abs(i - 1) * 0.009;
    const keelPlate = new THREE.Mesh(new THREE.BoxGeometry(kw, 0.026, 0.062), mats.deepBlue);
    keelPlate.position.set(0, -0.092 + Math.abs(i - 1) * 0.006, kz);
    keelPlate.rotation.x = 0.14 - i * 0.07;
    torso.add(keelPlate);

    if (i < 3) {
      const bellyGlow = noOutline(new THREE.Mesh(new THREE.BoxGeometry(kw * 0.70, 0.016, 0.022), mats.cyanGlow));
      bellyGlow.name = 'borealisEnergy';
      bellyGlow.position.set(0, -0.098 + i * 0.004, kz + 0.036);
      torso.add(bellyGlow);

      const bellyFilament = noOutline(new THREE.Mesh(new THREE.BoxGeometry(kw * 0.50, 0.008, 0.012), mats.cyanFilament));
      bellyFilament.name = 'borealisEnergy';
      bellyFilament.position.set(0, -0.102 + i * 0.004, kz + 0.036);
      torso.add(bellyFilament);

      const bellyHalo = noOutline(new THREE.Mesh(new THREE.PlaneGeometry(kw * 0.90, 0.036), mats.cyanHalo));
      bellyHalo.rotation.x = Math.PI / 2;
      bellyHalo.position.set(0, -0.107 + i * 0.004, kz + 0.036);
      torso.add(bellyHalo);
    }
  }

  // Proud White Pectoral V-Shield + Crisp Gold V-Bezel flanking the 6-ray Snowflake Reactor
  const chestBib = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.098, 0.076], [0.098, 0.076], [0.064, -0.064], [-0.064, -0.064]],
      0.040,
      0.008
    ),
    mats.whiteArmor
  );
  chestBib.position.set(0, 0.024, -0.208);
  chestBib.rotation.x = 0.24;
  torso.add(chestBib);

  // Lower sternum white armor point beneath chest core
  const sternumTip = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.056, 0.034], [0.056, 0.034], [0.022, -0.044], [-0.022, -0.044]],
      0.028,
      0.006
    ),
    mats.whiteArmor
  );
  sternumTip.position.set(0, -0.058, -0.202);
  sternumTip.rotation.x = 0.44;
  torso.add(sternumTip);

  for (const s of [-1, 1]) {
    // Crisp golden V-collar blades framing chest core
    const goldWinglet = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.036, 0.014], [0.036, 0.014], [0.028, -0.014], [-0.028, -0.014]],
        0.020,
        0.004
      ),
      mats.goldTrim
    );
    goldWinglet.position.set(s * 0.078, 0.048, -0.208);
    goldWinglet.rotation.set(0.22, -s * 0.44, -s * 0.36);
    torso.add(goldWinglet);

    // Glowing cyan chest conduit bars + flank vents
    const chestLine = noOutline(new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.013, 0.018), mats.cyanGlow));
    chestLine.name = 'borealisEnergy';
    chestLine.position.set(s * 0.098, 0.016, -0.172);
    chestLine.rotation.y = s * 0.68;
    torso.add(chestLine);

    const chestLineFilament = noOutline(new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.007, 0.010), mats.cyanFilament));
    chestLineFilament.name = 'borealisEnergy';
    chestLineFilament.position.set(s * 0.101, 0.016, -0.174);
    chestLineFilament.rotation.y = s * 0.68;
    torso.add(chestLineFilament);

    const chestSidePlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.054, 0.056], [0.054, 0.048], [0.044, -0.050], [-0.044, -0.042]],
        0.026,
        0.006
      ),
      mats.whiteArmor
    );
    chestSidePlate.position.set(s * 0.126, 0.018, -0.138);
    chestSidePlate.rotation.set(0.16, s * (Math.PI / 2 - 0.30), 0);
    torso.add(chestSidePlate);

    const flankArmor = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.070, 0.048], [0.070, 0.048], [0.058, -0.044], [-0.058, -0.044]],
        0.024,
        0.006
      ),
      mats.whiteArmor
    );
    flankArmor.position.set(s * 0.120, 0.018, 0.024);
    flankArmor.rotation.y = s * Math.PI * 0.5;
    torso.add(flankArmor);

    const flankSlit = noOutline(new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.068), mats.cyanGlow));
    flankSlit.name = 'borealisEnergy';
    flankSlit.position.set(s * 0.128, -0.006, 0.024);
    torso.add(flankSlit);

    const flankSlitFilament = noOutline(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.009, 0.052), mats.cyanFilament));
    flankSlitFilament.name = 'borealisEnergy';
    flankSlitFilament.position.set(s * 0.132, -0.006, 0.024);
    torso.add(flankSlitFilament);

    const flankSlitHalo = noOutline(new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.032), mats.cyanHalo));
    flankSlitHalo.rotation.y = s * (Math.PI / 2);
    flankSlitHalo.position.set(s * 0.137, -0.006, 0.024);
    torso.add(flankSlitHalo);

    const hipPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.048, 0.050], [0.048, 0.050], [0.040, -0.046], [-0.040, -0.046]],
        0.022,
        0.006
      ),
      mats.whiteArmor
    );
    hipPlate.position.set(s * 0.114, 0.024, 0.148);
    hipPlate.rotation.set(-0.14, s * (Math.PI / 2 + 0.18), 0);
    torso.add(hipPlate);
  }

  // Central Front Chest 6-Ray Glacial Snowflake Core Reactor
  const chestCore = buildBorealisChestCore(mats);
  chestCore.position.set(0, 0.024, -0.232);
  chestCore.rotation.x = -0.18;
  torso.add(chestCore);

  // Dorsal Technological Pilot Seat mounted cleanly on dorsal spine
  const pilotSeat = buildBorealisPilotSeat(mats);
  pilotSeat.position.set(0, 0.114, 0.036);
  torso.add(pilotSeat);

  // ============================================================================
  // 2. TWO MONUMENTAL DRACONIC WINGS (STRICTLY LATERAL TO PILOT SEAT!)
  // ============================================================================
  for (const s of [-1, 1]) {
    const wing = buildBorealisWing(s, mats);
    wing.position.set(s * 0.158, 0.094, 0.048);
    // Natural swept wing pose completely clear of seat backrest and rider
    wing.rotation.set(0.04, -s * 0.16, s * 0.04);
    torso.add(wing);
  }

  // ============================================================================
  // 3. ORGANIC S-CURVED SEGMENTED DRACONIC NECK (neck -> neckSeg1 -> neckSeg2)
  // ============================================================================
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.068, -0.158);
  torso.add(neck);

  const neckCrystalGeom = createCrystalBladeGeom(0.026, 0.098, 0.022, 0.018, 0);

  const buildNeckSegment = (
    parent: THREE.Group,
    len: number,
    rBase: number,
    rTop: number,
    tiltX: number,
    plateWidth: number,
    crystalCount: number
  ) => {
    const segHolder = new THREE.Group();
    segHolder.rotation.x = tiltX;
    parent.add(segHolder);

    // Rounded joint sphere at segment base so S-bend stays seamless during breathing & frost breath
    const jointSphere = new THREE.Mesh(
      new THREE.SphereGeometry(rBase * 0.94, 14, 10),
      mats.navyDark
    );
    jointSphere.scale.set(0.92, 0.85, 1.12);
    segHolder.add(jointSphere);

    // Muscular contoured cervical cylinder
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBase, len, 16),
      mats.navyDark
    );
    core.scale.set(0.92, 1.0, 1.14);
    core.position.set(0, len * 0.5, 0);
    segHolder.add(core);

    // Sculpted overlapping curved white front throat shield
    const frontPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-plateWidth * 0.72, len * 0.56],
          [plateWidth * 0.72, len * 0.56],
          [plateWidth, -len * 0.50],
          [-plateWidth, -len * 0.50],
        ],
        0.028,
        0.006
      ),
      mats.whiteArmor
    );
    frontPlate.position.set(0, len * 0.50, -rBase * 0.86);
    frontPlate.rotation.x = 0.08;
    segHolder.add(frontPlate);

    // Glowing electric-cyan chevron throat vent embedded cleanly in front armor
    const throatCore = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[0, len * 0.24], [plateWidth * 0.36, 0], [0, -len * 0.24], [-plateWidth * 0.36, 0]],
          0.010,
          0.002
        ),
        mats.cyanHot
      )
    );
    throatCore.name = 'borealisEnergy';
    throatCore.position.set(0, len * 0.50, -rBase * 1.05);
    segHolder.add(throatCore);

    const throatFilament = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[0, len * 0.14], [plateWidth * 0.20, 0], [0, -len * 0.14], [-plateWidth * 0.20, 0]],
          0.008,
          0.001
        ),
        mats.cyanFilament
      )
    );
    throatFilament.name = 'borealisEnergy';
    throatFilament.position.set(0, len * 0.50, -rBase * 1.08);
    segHolder.add(throatFilament);

    const throatHalo = noOutline(
      new THREE.Mesh(new THREE.CircleGeometry(plateWidth * 0.52, 12), mats.cyanHalo)
    );
    throatHalo.rotation.y = Math.PI;
    throatHalo.position.set(0, len * 0.50, -rBase * 1.13);
    segHolder.add(throatHalo);

    // Slender gold cervical collar accent
    const goldCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(rBase * 1.02, rBase * 1.06, 0.010, 14),
      mats.goldTrim
    );
    goldCollar.scale.set(0.96, 1.0, 1.10);
    goldCollar.position.set(0, 0.010, 0);
    segHolder.add(goldCollar);

    // Contoured deep-blue flank neck scales + glowing cyan slits (NOT boxy!)
    for (const s of [-1, 1]) {
      const sideScale = new THREE.Mesh(
        createBeveledPlateGeom(
          [
            [-rBase * 0.42, len * 0.34],
            [rBase * 0.48, len * 0.28],
            [rBase * 0.44, -len * 0.32],
            [-rBase * 0.36, -len * 0.30],
          ],
          0.016,
          0.004
        ),
        mats.deepBlue
      );
      sideScale.position.set(s * (rBase * 0.78), len * 0.52, 0.008);
      sideScale.rotation.y = s * (Math.PI * 0.5 - 0.14);
      segHolder.add(sideScale);

      const sideGlow = noOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.010, len * 0.44, 0.016), mats.cyanGlow)
      );
      sideGlow.name = 'borealisEnergy';
      sideGlow.position.set(s * (rBase * 0.86), len * 0.52, -0.010);
      segHolder.add(sideGlow);

      const sideGlowFilament = noOutline(
        new THREE.Mesh(new THREE.BoxGeometry(0.006, len * 0.30, 0.009), mats.cyanFilament)
      );
      sideGlowFilament.name = 'borealisEnergy';
      sideGlowFilament.position.set(s * (rBase * 0.89), len * 0.52, -0.010);
      segHolder.add(sideGlowFilament);

      const sideHalo = noOutline(
        new THREE.Mesh(new THREE.PlaneGeometry(0.026, len * 0.56), mats.cyanHalo)
      );
      sideHalo.rotation.y = s * (Math.PI / 2);
      sideHalo.position.set(s * (rBase * 0.94), len * 0.52, -0.010);
      segHolder.add(sideHalo);
    }

    // Swept dorsal neck ice crystal blades along spine (+Z), angled crisply BACKWARD (+X!)
    for (let c = 0; c < crystalCount; c++) {
      const f = (c + 0.45) / crystalCount;
      const fin = new THREE.Mesh(neckCrystalGeom, c % 2 === 0 ? mats.crystalIce : mats.crystalBright);
      fin.scale.setScalar(1.04 - f * 0.22);
      fin.position.set(0, len * f, rBase * 0.84);
      fin.rotation.x = 1.08;
      segHolder.add(fin);
    }
  };

  // Graceful sweeping dragon S-neck:
  // chest thrusts forward while lower neck rises (+0.24), mid sweeps forward (-0.28), upper extends smoothly (-0.20)
  buildNeckSegment(neck, 0.104, 0.068, 0.058, 0.24, 0.050, 2);

  const neckSeg1 = new THREE.Group();
  neckSeg1.name = 'neckSeg1';
  neckSeg1.position.set(0, 0.092, -0.004);
  neck.add(neckSeg1);
  buildNeckSegment(neckSeg1, 0.098, 0.058, 0.048, -0.28, 0.044, 2);

  const neckSeg2 = new THREE.Group();
  neckSeg2.name = 'neckSeg2';
  neckSeg2.position.set(0, 0.088, -0.004);
  neckSeg1.add(neckSeg2);
  buildNeckSegment(neckSeg2, 0.086, 0.048, 0.040, -0.20, 0.036, 1);

  // ============================================================================
  // 4. FIERCE CHISELED DRAGON SKULL, BLAZING CYAN EYES & TALL JAGGED ICE HORNS
  // ============================================================================
  const head = new THREE.Group();
  head.name = 'head';
  // Cancel neckSeg2 net angle (-0.24) so dragon skull points proudly forward & slightly downward!
  head.position.set(0, 0.074, -0.012);
  neckSeg2.add(head);

  const headPivotAlign = new THREE.Group();
  headPivotAlign.rotation.x = 0.26;
  head.add(headPivotAlign);

  // Tapered angular dragon skull & downward-beveled upper snout
  const skullGeom = createLoftedHullGeom(
    [
      { z: 0.050, y: 0.012, rx: 0.066, ry: 0.048 },
      { z: -0.016, y: 0.014, rx: 0.068, ry: 0.048 },
      { z: -0.092, y: 0.008, rx: 0.042, ry: 0.032 },
      { z: -0.152, y: -0.002, rx: 0.025, ry: 0.021 },
      { z: -0.186, y: -0.012, rx: 0.013, ry: 0.014 },
    ],
    20
  );
  headPivotAlign.add(new THREE.Mesh(skullGeom, mats.whiteArmor));

  // Inner dark navy jaw cavity & upper palate backing
  const skullCore = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.044, y: -0.004, rx: 0.056, ry: 0.038 },
        { z: -0.042, y: -0.006, rx: 0.048, ry: 0.030 },
        { z: -0.132, y: -0.010, rx: 0.026, ry: 0.016 },
      ],
      16
    ),
    mats.navyDark
  );
  headPivotAlign.add(skullCore);

  // Flush sculpted upper snout bridge (blends seamlessly from gold brow to hooked tip!)
  const snoutBridge = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.020, 0.064], [0.020, 0.064], [0.010, -0.068], [-0.010, -0.068]],
      0.020,
      0.005
    ),
    mats.whiteArmor
  );
  snoutBridge.rotation.x = Math.PI / 2 - 0.14;
  snoutBridge.position.set(0, 0.020, -0.114);
  headPivotAlign.add(snoutBridge);

  // Sharp hooked predatory dragon beak tip
  const snoutHook = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.013, 0.014], [0.013, 0.014], [0.003, -0.022], [-0.003, -0.022]],
      0.016,
      0.004
    ),
    mats.whiteArmor
  );
  snoutHook.position.set(0, -0.016, -0.180);
  snoutHook.rotation.x = 0.22;
  headPivotAlign.add(snoutHook);

  // Crisp Gold Nasal / Forehead V-Crest (matches reference sheet gold brow!)
  const foreheadGold = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.024, 0.038], [0.024, 0.038], [0.014, -0.042], [-0.014, -0.042]],
      0.014,
      0.004
    ),
    mats.goldTrim
  );
  foreheadGold.rotation.x = Math.PI / 2 + 0.16;
  foreheadGold.position.set(0, 0.040, -0.040);
  headPivotAlign.add(foreheadGold);

  // Dark recessed nostrils near nose tip
  for (const s of [-1, 1]) {
    const nostril = noOutline(new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.006, 0.015), mats.darkSteel));
    nostril.position.set(s * 0.013, 0.002, -0.164);
    nostril.rotation.y = s * 0.30;
    headPivotAlign.add(nostril);
  }

  // FIERCE BLAZING CYAN ALMOND DRAGON EYES (high-contrast black mask + proud glowing cyan!)
  const eyeShapeGeom = createBeveledPlateGeom(
    [[-0.035, 0.005], [0.004, 0.022], [0.033, -0.005], [-0.004, -0.015]],
    0.013,
    0.0025
  );
  for (const s of [-1, 1]) {
    // Sleek angled white dragon brow ridge cleanly tucked above socket without occluding eye
    const brow = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.038, 0.011], [0.038, 0.007], [0.032, -0.008], [-0.032, -0.007]],
        0.014,
        0.003
      ),
      mats.whiteArmor
    );
    brow.position.set(s * 0.052, 0.043, -0.055);
    brow.rotation.set(0.20, s * (Math.PI / 2 - 0.30), -s * 0.22);
    headPivotAlign.add(brow);

    // Bold dark angular orbital mask recessed behind glowing eye
    const eyeSocket = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.044, 0.019], [0.042, 0.013], [0.038, -0.020], [-0.037, -0.018]],
          0.008,
          0.0015
        ),
        mats.darkSteel
      )
    );
    eyeSocket.position.set(s * 0.056, 0.020, -0.061);
    eyeSocket.rotation.set(0, s * (Math.PI / 2 + 0.32), -s * 0.16);
    headPivotAlign.add(eyeSocket);

    // Vivid glowing cyan dragon eye strictly proud of dark socket & skull temple
    const eyeOuter = noOutline(new THREE.Mesh(eyeShapeGeom, mats.eyeCyan));
    eyeOuter.name = 'borealisEnergy';
    eyeOuter.position.set(s * 0.063, 0.020, -0.063);
    eyeOuter.rotation.set(0, s * (Math.PI / 2 + 0.32), -s * 0.16);
    headPivotAlign.add(eyeOuter);

    // Radiant cyan slit iris gleam + circular additive eye bloom halo
    const eyeInner = noOutline(new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.010, 0.024), mats.eyeCore));
    eyeInner.name = 'borealisEnergy';
    eyeInner.position.set(s * 0.070, 0.020, -0.065);
    eyeInner.rotation.set(0.16, s * 0.32, -s * 0.12);
    headPivotAlign.add(eyeInner);

    const eyeHalo = noOutline(new THREE.Mesh(new THREE.CircleGeometry(0.034, 14), mats.cyanHalo));
    eyeHalo.position.set(s * 0.075, 0.020, -0.066);
    eyeHalo.rotation.set(0, s * (Math.PI / 2 + 0.32), -s * 0.16);
    headPivotAlign.add(eyeHalo);

    // Swept beveled white cheek armor flange
    const cheek = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.042, 0.014], [0.042, 0.010], [0.034, -0.014], [-0.034, -0.014]],
        0.014,
        0.003
      ),
      mats.whiteArmor
    );
    cheek.position.set(s * 0.052, -0.008, -0.024);
    cheek.rotation.set(-0.08, s * (Math.PI / 2 - 0.24), 0);
    headPivotAlign.add(cheek);
  }

  // Glowing Glacial Throat & Palate Core (revealed inside open mouth during Sopro Glacial!)
  const mouthCore = noOutline(new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), mats.cyanHot));
  mouthCore.name = 'borealisEnergy';
  mouthCore.scale.set(0.95, 0.72, 1.55);
  mouthCore.position.set(0, -0.016, -0.072);
  headPivotAlign.add(mouthCore);

  // Upper sharp icy-white dragon fangs along upper jaw margin
  const toothGeom = new THREE.ConeGeometry(0.007, 0.022, 4);
  for (const s of [-1, 1]) {
    const uToothZ = [-0.160, -0.130, -0.100];
    for (let ti = 0; ti < uToothZ.length; ti++) {
      const fang = new THREE.Mesh(toothGeom, mats.toothIce);
      fang.rotation.x = Math.PI;
      fang.scale.setScalar(ti === 0 ? 1.25 : 0.92);
      fang.position.set(s * (0.016 + ti * 0.007), -0.015, uToothZ[ti]);
      headPivotAlign.add(fang);
    }
  }

  // Articulated Lower Jaw (`jaw`): raised snugly so closed resting mouth has ZERO boxy gap!
  // NEGATIVE jaw.rotation.x opens cleanly DOWNWARD!
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.013, -0.022);
  headPivotAlign.add(jaw);

  const jawNavyBase = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.016, 0.132), mats.navyDark);
  jawNavyBase.position.set(0, -0.004, -0.064);
  jaw.add(jawNavyBase);

  const jawWhiteArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.026, 0.068], [0.026, 0.068], [0.014, -0.068], [-0.014, -0.068]],
      0.018,
      0.005
    ),
    mats.whiteArmor
  );
  jawWhiteArmor.rotation.x = Math.PI / 2;
  jawWhiteArmor.position.set(0, -0.012, -0.076);
  jaw.add(jawWhiteArmor);

  for (const s of [-1, 1]) {
    const lToothZ = [-0.122, -0.090];
    for (let ti = 0; ti < lToothZ.length; ti++) {
      const lFang = new THREE.Mesh(toothGeom, mats.toothIce);
      lFang.scale.setScalar(0.92);
      lFang.position.set(s * (0.014 + ti * 0.006), 0.006, lToothZ[ti]);
      jaw.add(lFang);
    }
  }

  // Tall, Jagged, Proudly Swept Glacier-Cyan Dragon Horns & Cheek Crystal Fins!
  // Raised steeper upward (~45 deg) with vivid sapphire-cyan ice & crisp outlines so horns tower boldly!
  const hornMainBaseGeom = createCrystalBladeGeom(0.042, 0.145, 0.034, 0.020, 0);
  const hornMainTipGeom = createCrystalBladeGeom(0.032, 0.135, 0.026, 0.014, 0);
  const browSpurGeom = createCrystalBladeGeom(0.024, 0.078, 0.020, 0.008, 0);
  const hornSubGeom = createCrystalBladeGeom(0.032, 0.132, 0.026, 0.016, 0);
  const cheekFinGeom = createCrystalBladeGeom(0.024, 0.096, 0.020, 0.012, 0);

  for (const s of [-1, 1]) {
    // Primary tall jagged kinked upper ice horn
    const hornBase = new THREE.Mesh(hornMainBaseGeom, mats.crystalIce);
    hornBase.position.set(s * 0.032, 0.038, 0.010);
    hornBase.rotation.set(0.56, -s * 0.22, -s * 0.24);
    headPivotAlign.add(hornBase);

    const hornTip = new THREE.Mesh(hornMainTipGeom, mats.crystalBright);
    hornTip.position.set(0, 0.124, 0.016);
    hornTip.rotation.set(0.32, 0, -s * 0.08);
    hornBase.add(hornTip);

    // Forward upper jagged crystal prong jutting upward from horn knee
    const hornSpur = new THREE.Mesh(browSpurGeom, mats.crystalBright);
    hornSpur.position.set(0, 0.074, -0.010);
    hornSpur.rotation.set(-0.48, 0, -s * 0.10);
    hornBase.add(hornSpur);

    // Secondary swept lateral dragon horn
    const sideHorn = new THREE.Mesh(hornSubGeom, mats.crystalIce);
    sideHorn.position.set(s * 0.052, 0.024, 0.018);
    sideHorn.rotation.set(0.86, -s * 0.36, -s * 0.34);
    headPivotAlign.add(sideHorn);

    // Swept jawline & cheek ice crystal fins
    const cheekFin = new THREE.Mesh(cheekFinGeom, mats.crystalBright);
    cheekFin.position.set(s * 0.058, -0.006, 0.018);
    cheekFin.rotation.set(1.16, -s * 0.42, -s * 0.40);
    headPivotAlign.add(cheekFin);
  }

  // ============================================================================
  // 5. FOUR MUSCULAR ARMORED DRAGON LEGS (GROUNDED AT Y = 0, MASSIVE ICE CLAWS)
  // ============================================================================
  const legSpecs = [
    { x: -0.168, z: -0.118, isFront: true, hipHeight: 0.268 },
    { x: 0.168, z: -0.118, isFront: true, hipHeight: 0.268 },
    { x: -0.172, z: 0.145, isFront: false, hipHeight: 0.270 },
    { x: 0.172, z: 0.145, isFront: false, hipHeight: 0.270 },
  ];

  for (const spec of legSpecs) {
    const leg = buildBorealisLeg(
      {
        sideSign: Math.sign(spec.x),
        isFront: spec.isFront,
        hipHeight: spec.hipHeight,
      },
      mats
    );
    leg.position.set(spec.x, spec.hipHeight, spec.z);
    root.add(leg);
  }

  // ============================================================================
  // 6. ARTICULATED GLACIAL SEGMENTED TAIL WITH 5-SHARD CRYSTAL CROWN
  // ============================================================================
  const tail = buildBorealisTail(mats);
  tail.position.set(0, 0.282, 0.198);
  root.add(tail);

  return root;
}
