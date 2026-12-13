/**
 * Umbra — Biomechanical Shadow Panther ("Pantera Sombria — Salto das Sombras")
 * Refined ground-up 3D feline predator reconstruction:
 * - Zero torso z-fighting: unified obsidian chassis + cleanly proud graphite dorsal/shoulder/hip plates
 *   + proud silver flank boomerang trims + glowing magenta chest bar & collar energy seams
 * - Bold angular feline head & short muscular forward-leaning neck: flush muzzle bridge, prominent ceramic-white
 *   upper/lower canine fangs, larger slanted blazing magenta eyes, fierce brow V-streaks & cheek energy lines,
 *   2 tall articulated glowing triangular ears
 * - Elongated low-slung panther wheelbase, circular glowing magenta joint hubs, 3-clawed paws
 * - Sleek dorsal silver-armrest pilot seat & clear elevated S-curved orb tail
 */

import * as THREE from 'three';
import { createLoftedHullGeom, createBeveledPlateGeom } from './mountShared';
import {
  getUmbraMaterials,
  noOutline,
  buildUmbraLeg,
  buildUmbraTail,
  buildUmbraPilotSeat,
} from './umbraParts';

export function buildUmbraMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_umbra';

  const mats = getUmbraMaterials();

  // ============================================================================
  // 1. ELONGATED MUSCULAR PANTHER TORSO, CHEST CORE & DORSAL PILOT SEAT
  // ============================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.252, 0.016);
  root.add(torso);

  // Unified sculpted obsidian feline body (tapered rump -> tucked agile waist -> broad shoulders -> tapered chest)
  // No overlapping lofted hulls so zero side z-fighting!
  const bodyHull = createLoftedHullGeom(
    [
      { z: 0.228, y: 0.008, rx: 0.056, ry: 0.054 },
      { z: 0.185, y: 0.012, rx: 0.094, ry: 0.082 },
      { z: 0.075, y: 0.010, rx: 0.088, ry: 0.076 },
      { z: -0.048, y: 0.014, rx: 0.118, ry: 0.102 },
      { z: -0.158, y: 0.022, rx: 0.128, ry: 0.108 },
      { z: -0.228, y: 0.028, rx: 0.084, ry: 0.074 },
    ],
    24
  );
  torso.add(new THREE.Mesh(bodyHull, mats.obsidian));

  // Proud beveled graphite dorsal shoulder hood & mid-spine saddle deck (sits cleanly OUTSIDE obsidian hull)
  const dorsalShoulderArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.084, 0.080], [0.084, 0.080], [0.068, -0.095], [-0.068, -0.095]],
      0.028,
      0.006
    ),
    mats.graphite
  );
  dorsalShoulderArmor.rotation.x = -Math.PI / 2 - 0.04;
  dorsalShoulderArmor.position.set(0, 0.106, -0.085);
  torso.add(dorsalShoulderArmor);

  const dorsalRumpArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.072, 0.078], [0.072, 0.078], [0.044, -0.072], [-0.044, -0.072]],
      0.028,
      0.006
    ),
    mats.graphite
  );
  dorsalRumpArmor.rotation.x = -Math.PI / 2 + 0.16;
  dorsalRumpArmor.position.set(0, 0.080, 0.145);
  torso.add(dorsalRumpArmor);

  // Broad obsidian & graphite chest armor shield facing forward-downward
  const chestPlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.082, 0.080], [0.082, 0.080], [0.056, -0.054], [-0.056, -0.054]],
      0.036,
      0.007
    ),
    mats.obsidian
  );
  chestPlate.position.set(0, 0.012, -0.204);
  chestPlate.rotation.x = 0.24;
  torso.add(chestPlate);

  // Recessed chest energy bezel + signature horizontal glowing magenta chest bar
  const chestCoreFrame = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.036, 0.024), mats.obsidianDeep)
  );
  chestCoreFrame.position.set(0, 0.004, -0.221);
  chestCoreFrame.rotation.x = 0.24;
  torso.add(chestCoreFrame);

  const chestCoreGlow = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.020, 0.016), mats.magentaGlow)
  );
  chestCoreGlow.name = 'umbraEnergy';
  chestCoreGlow.position.set(0, 0.004, -0.228);
  chestCoreGlow.rotation.x = 0.24;
  torso.add(chestCoreGlow);

  const chestCoreHot = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.010, 0.014), mats.magentaFilament)
  );
  chestCoreHot.name = 'umbraEnergy';
  chestCoreHot.position.set(0, 0.004, -0.231);
  chestCoreHot.rotation.x = 0.24;
  torso.add(chestCoreHot);

  const chestCoreHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.038), mats.orbHaloMat)
  );
  chestCoreHalo.position.set(0, 0.003, -0.241);
  chestCoreHalo.rotation.set(0.24, Math.PI, 0);
  torso.add(chestCoreHalo);

  // Underbelly reinforced dark segmented keel plates
  const bellyKeel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.060, 0.070, 0.25, 12),
    mats.obsidianDeep
  );
  bellyKeel.rotation.x = Math.PI / 2;
  bellyKeel.position.set(0, -0.044, 0.012);
  torso.add(bellyKeel);

  // Bilateral shoulder armor shields, diagonal glowing magenta seam strips & cleanly proud silver flank boomerangs
  for (const s of [-1, 1]) {
    // Diagonal glowing magenta collar-to-shoulder energy seam proudly hugging front shoulder bevel
    const collarGlowLine = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.104, 0.014), mats.magentaGlow)
    );
    collarGlowLine.name = 'umbraEnergy';
    collarGlowLine.position.set(s * 0.094, 0.044, -0.194);
    collarGlowLine.rotation.set(0.46, s * 0.34, -s * 0.42);
    torso.add(collarGlowLine);

    const collarFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.090, 0.008), mats.magentaFilament)
    );
    collarFilament.name = 'umbraEnergy';
    collarFilament.position.set(s * 0.097, 0.044, -0.199);
    collarFilament.rotation.set(0.46, s * 0.34, -s * 0.42);
    torso.add(collarFilament);

    const collarHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.118), mats.orbHaloMat)
    );
    collarHalo.position.set(s * 0.101, 0.044, -0.206);
    collarHalo.rotation.set(0.46, Math.PI + s * 0.34, -s * 0.42);
    torso.add(collarHalo);

    // Sculpted side rib shield plate cleanly proud outside obsidian bodyHull
    const ribShield = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.056, 0.040], [0.056, 0.032], [0.046, -0.036], [-0.048, -0.030]],
        0.018,
        0.005
      ),
      mats.graphite
    );
    ribShield.rotation.set(0.12, s * (Math.PI / 2 - 0.22), 0);
    ribShield.position.set(s * 0.118, 0.010, -0.116);
    torso.add(ribShield);

    // Cleanly proud cool silver Y/boomerang flank armor accent behind shoulder (zero overlap with lumbarSkirt)
    const silverFlankAccent = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.050, 0.022],
          [0.046, 0.020],
          [0.038, 0.004],
          [0.008, -0.004],
          [-0.006, -0.032],
          [-0.032, -0.022],
          [-0.044, 0.004],
        ],
        0.012,
        0.003
      ),
      mats.silverTrim
    );
    silverFlankAccent.rotation.set(0, s * (Math.PI / 2 - 0.08), 0);
    silverFlankAccent.position.set(s * 0.112, 0.038, -0.024);
    torso.add(silverFlankAccent);

    // Glowing lateral waist energy slot cleanly inset below the silver flank accent
    const flankEnergyHousing = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.058), mats.obsidianDeep)
    );
    flankEnergyHousing.position.set(s * 0.094, 0.014, 0.042);
    torso.add(flankEnergyHousing);

    const flankEnergySlot = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.013, 0.046), mats.magentaGlow)
    );
    flankEnergySlot.name = 'umbraEnergy';
    flankEnergySlot.position.set(s * 0.099, 0.014, 0.042);
    torso.add(flankEnergySlot);

    const flankEnergyFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.036), mats.magentaFilament)
    );
    flankEnergyFilament.name = 'umbraEnergy';
    flankEnergyFilament.position.set(s * 0.103, 0.014, 0.042);
    torso.add(flankEnergyFilament);

    const flankEnergyHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.026), mats.orbHaloMat)
    );
    flankEnergyHalo.position.set(s * 0.107, 0.014, 0.042);
    flankEnergyHalo.rotation.y = s * Math.PI / 2;
    torso.add(flankEnergyHalo);

    // Lumbar graphite skirt supporting pilot seat platform cleanly clear behind silverFlankAccent
    const lumbarSkirt = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.048, 0.022], [0.048, 0.022], [0.040, -0.022], [-0.040, -0.022]],
        0.016,
        0.004
      ),
      mats.graphite
    );
    lumbarSkirt.rotation.set(0, s * Math.PI / 2, 0);
    lumbarSkirt.position.set(s * 0.098, 0.078, 0.088);
    torso.add(lumbarSkirt);
  }

  // Permanent Dorsal Technological Pilot Seat
  const pilotSeat = buildUmbraPilotSeat(mats);
  pilotSeat.position.set(0, 0.108, 0.038);
  torso.add(pilotSeat);

  // ============================================================================
  // 2. SHORT MUSCULAR PANTHER NECK ('neck' -> 'neckSeg1')
  // ============================================================================
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.050, -0.188);
  torso.add(neck);

  const neckLowerCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.088, 0.105, 16),
    mats.obsidian
  );
  neckLowerCore.position.set(0, 0.020, -0.024);
  neckLowerCore.rotation.x = 0.84;
  neck.add(neckLowerCore);

  const neckDorsalArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.060, 0.040], [0.060, 0.040], [0.046, -0.038], [-0.046, -0.038]],
      0.022,
      0.005
    ),
    mats.graphite
  );
  neckDorsalArmor.rotation.x = -Math.PI / 2 + 0.42;
  neckDorsalArmor.position.set(0, 0.052, -0.018);
  neck.add(neckDorsalArmor);

  const neckSeg1 = new THREE.Group();
  neckSeg1.name = 'neckSeg1';
  neckSeg1.position.set(0, 0.026, -0.040);
  neck.add(neckSeg1);

  const neckUpperCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.074, 0.086, 16),
    mats.obsidianDeep
  );
  neckUpperCore.position.set(0, 0.018, -0.022);
  neckUpperCore.rotation.x = 0.72;
  neckSeg1.add(neckUpperCore);

  const neckUpperCollar = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.052, 0.030], [0.052, 0.030], [0.042, -0.028], [-0.042, -0.028]],
      0.018,
      0.004
    ),
    mats.graphite
  );
  neckUpperCollar.rotation.x = -Math.PI / 2 + 0.34;
  neckUpperCollar.position.set(0, 0.044, -0.018);
  neckSeg1.add(neckUpperCollar);

  for (const s of [-1, 1]) {
    const throatSlit = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.036), mats.magentaGlow)
    );
    throatSlit.name = 'umbraEnergy';
    throatSlit.position.set(s * 0.062, 0.014, -0.018);
    throatSlit.rotation.y = s * 0.24;
    neckSeg1.add(throatSlit);

    const throatFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.028), mats.magentaFilament)
    );
    throatFilament.name = 'umbraEnergy';
    throatFilament.position.set(s * 0.067, 0.014, -0.018);
    throatFilament.rotation.y = s * 0.24;
    neckSeg1.add(throatFilament);
  }

  // ============================================================================
  // 3. BOLD ANGULAR PANTHER HEAD, BLAZING MAGENTA EYES, FANGS & 2 POINTED EARS
  // ============================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.048, -0.056);
  head.scale.setScalar(1.08);
  neckSeg1.add(head);

  // Broad angular feline cranium tapering into a short powerful panther muzzle
  const skullHull = createLoftedHullGeom(
    [
      { z: 0.048, y: 0.008, rx: 0.088, ry: 0.078 },
      { z: -0.020, y: 0.008, rx: 0.090, ry: 0.075 },
      { z: -0.070, y: -0.005, rx: 0.064, ry: 0.054 },
      { z: -0.112, y: -0.013, rx: 0.046, ry: 0.036 },
      { z: -0.130, y: -0.016, rx: 0.035, ry: 0.027 },
    ],
    20
  );
  head.add(new THREE.Mesh(skullHull, mats.obsidian));

  // Smooth contoured graphite crown helmet crest & tapered nasal bridge hugging skullHull seamlessly
  const crownCrestGeom = createLoftedHullGeom(
    [
      { z: 0.022, y: 0.064, rx: 0.044, ry: 0.018 },
      { z: -0.018, y: 0.062, rx: 0.042, ry: 0.018 },
      { z: -0.058, y: 0.042, rx: 0.026, ry: 0.016 },
      { z: -0.094, y: 0.018, rx: 0.018, ry: 0.013 },
      { z: -0.120, y: 0.002, rx: 0.012, ry: 0.010 },
    ],
    14
  );
  head.add(new THREE.Mesh(crownCrestGeom, mats.graphite));

  // Sculpted obsidian feline whisker pads + integrated dark triangular feline nose
  for (const s of [-1, 1]) {
    const muzzlePad = new THREE.Mesh(
      new THREE.SphereGeometry(0.027, 10, 8),
      mats.obsidian
    );
    muzzlePad.scale.set(1.06, 0.72, 1.12);
    muzzlePad.position.set(s * 0.022, -0.018, -0.110);
    head.add(muzzlePad);
  }

  const felineNose = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.017, 0.009], [0.017, 0.009], [0.012, -0.002], [0.0, -0.011], [-0.012, -0.002]],
      0.013,
      0.003
    ),
    mats.obsidianDeep
  );
  felineNose.rotation.x = -0.22;
  felineNose.position.set(0, -0.006, -0.129);
  head.add(felineNose);

  // Side cranial armor, flush brow V-streaks, thin cheek circuit arcs, blazing eyes & 2 tall pointed ears
  for (const s of [-1, 1]) {
    const isLeft = s < 0;

    // Angular swept cheek armor guard tucked cleanly along jawline
    const cheekGuard = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.040, 0.022], [0.032, 0.015], [0.022, -0.018], [-0.030, -0.015]],
        0.010,
        0.003
      ),
      mats.graphite
    );
    cheekGuard.rotation.set(0.06, s * (Math.PI / 2 - 0.36), 0);
    cheekGuard.position.set(s * 0.056, -0.018, -0.046);
    head.add(cheekGuard);

    // Flush glowing violet-magenta brow V-streak integrated cleanly along forehead slope
    const browGlowStreak = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.005, 0.072), mats.magentaGlow)
    );
    browGlowStreak.name = 'umbraEnergy';
    browGlowStreak.position.set(s * 0.034, 0.049, -0.048);
    browGlowStreak.rotation.set(-0.34, s * 0.38, -s * 0.24);
    head.add(browGlowStreak);

    const browFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.003, 0.060), mats.magentaFilament)
    );
    browFilament.name = 'umbraEnergy';
    browFilament.position.set(s * 0.034, 0.051, -0.048);
    browFilament.rotation.set(-0.34, s * 0.38, -s * 0.24);
    head.add(browFilament);

    // Sleek razor-thin glowing magenta cheek circuit line flush along cheek armor
    const cheekGlowLine = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.005, 0.056), mats.magentaGlow)
    );
    cheekGlowLine.name = 'umbraEnergy';
    cheekGlowLine.position.set(s * 0.066, -0.007, -0.058);
    cheekGlowLine.rotation.set(-0.24, s * 0.40, 0);
    head.add(cheekGlowLine);

    const cheekFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.003, 0.046), mats.magentaFilament)
    );
    cheekFilament.name = 'umbraEnergy';
    cheekFilament.position.set(s * 0.068, -0.007, -0.058);
    cheekFilament.rotation.set(-0.24, s * 0.40, 0);
    head.add(cheekFilament);

    // Aggressive slanted brow ridge overhanging eye
    const browPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.024, 0.009], [0.022, 0.004], [0.018, -0.007], [-0.020, -0.004]],
        0.012,
        0.003
      ),
      mats.obsidian
    );
    browPlate.position.set(s * 0.040, 0.032, -0.068);
    browPlate.rotation.set(0.24, s * 0.32, s * 0.34);
    head.add(browPlate);

    // Recessed orbital socket + proudly visible slanted blazing magenta-pink feline eye!
    const eyeSocket = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.022, 0.018), mats.obsidianDeep)
    );
    eyeSocket.position.set(s * 0.040, 0.015, -0.073);
    eyeSocket.rotation.set(0.08, s * 0.36, s * 0.30);
    head.add(eyeSocket);

    const eyePivot = new THREE.Group();
    eyePivot.name = isLeft ? 'eyeLeft' : 'eyeRight';
    eyePivot.position.set(s * 0.043, 0.015, -0.087);
    eyePivot.rotation.set(0.08, s * 0.36, s * 0.32);
    head.add(eyePivot);

    // Sharp slanted polygonal eye cleanly recessed within orbital silhouette
    const eyeOuter = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.021, 0.000], [0.018, 0.010], [0.013, -0.007], [-0.014, -0.008]],
          0.010,
          0.002
        ),
        mats.eyeMagenta
      )
    );
    eyeOuter.name = 'umbraEnergy';
    eyePivot.add(eyeOuter);

    const eyeInnerHot = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.014, 0.000], [0.012, 0.006], [0.009, -0.004], [-0.009, -0.005]],
          0.008,
          0.001
        ),
        mats.eyeHot
      )
    );
    eyeInnerHot.name = 'umbraEnergy';
    eyeInnerHot.position.z = -0.004;
    eyePivot.add(eyeInnerHot);

    const eyeHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.050, 0.026), mats.orbHaloMat)
    );
    eyeHalo.position.z = -0.009;
    eyeHalo.rotation.y = Math.PI;
    eyePivot.add(eyeHalo);

    // Strictly 2 Tall Pointed Triangular Panther Ears ('earLeft', 'earRight')
    const earPivot = new THREE.Group();
    earPivot.name = isLeft ? 'earLeft' : 'earRight';
    earPivot.position.set(s * 0.066, 0.066, 0.010);
    earPivot.rotation.set(0.24, s * 0.24, -s * 0.44);
    head.add(earPivot);

    const earOuterPinna = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.026, -0.010], [0.026, -0.010], [0.018, 0.026], [0.0, 0.068], [-0.018, 0.026]],
        0.018,
        0.004
      ),
      mats.graphite
    );
    earOuterPinna.position.set(0, 0.018, 0);
    earPivot.add(earOuterPinna);

    const earSilverRidge = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, 0.050, 0.011),
      mats.silverTrim
    );
    earSilverRidge.position.set(s * 0.019, 0.030, 0.002);
    earSilverRidge.rotation.z = s * 0.24;
    earPivot.add(earSilverRidge);

    const earHollow = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.017, -0.006], [0.017, -0.006], [0.0, 0.048]],
          0.008,
          0.002
        ),
        mats.obsidianDeep
      )
    );
    earHollow.position.set(0, 0.015, -0.008);
    earPivot.add(earHollow);

    const earInnerGlow = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.014, -0.002], [0.014, -0.002], [0.0, 0.042]],
          0.006,
          0.001
        ),
        mats.magentaHot
      )
    );
    earInnerGlow.name = 'umbraEnergy';
    earInnerGlow.position.set(0, 0.016, -0.0125);
    earPivot.add(earInnerGlow);

    const earInnerFilament = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.008, 0.001], [0.008, 0.001], [0.0, 0.032]],
          0.004,
          0.001
        ),
        mats.magentaFilament
      )
    );
    earInnerFilament.name = 'umbraEnergy';
    earInnerFilament.position.set(0, 0.017, -0.0145);
    earPivot.add(earInnerFilament);

    const earHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.056), mats.orbHaloMat)
    );
    earHalo.position.set(0, 0.028, -0.018);
    earHalo.rotation.y = Math.PI;
    earPivot.add(earHalo);
  }

  // Recessed mouth cavity & glowing violet throat slit
  const mouthCavity = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.018, 0.062), mats.obsidianDeep)
  );
  mouthCavity.position.set(0, -0.024, -0.080);
  head.add(mouthCavity);

  const mouthEnergyCore = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), mats.magentaGlow)
  );
  mouthEnergyCore.name = 'umbraEnergy';
  mouthEnergyCore.scale.set(1.0, 0.55, 0.85);
  mouthEnergyCore.position.set(0, -0.024, -0.062);
  head.add(mouthEnergyCore);

  const mouthFilament = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), mats.magentaFilament)
  );
  mouthFilament.name = 'umbraEnergy';
  mouthFilament.scale.set(1.0, 0.55, 0.85);
  mouthFilament.position.set(0, -0.024, -0.064);
  head.add(mouthFilament);

  // Articulated Lower Jaw ('jaw'): jaw.rotation.x <= 0 opens cleanly downward!
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.position.set(0, -0.026, -0.032);
  head.add(jaw);

  const lowerJawArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.030, 0.034], [0.030, 0.034], [0.022, -0.042], [-0.022, -0.042]],
      0.018,
      0.004
    ),
    mats.graphite
  );
  lowerJawArmor.rotation.x = -Math.PI / 2;
  lowerJawArmor.position.set(0, -0.012, -0.042);
  jaw.add(lowerJawArmor);

  const chinPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.018, 0.022),
    mats.obsidian
  );
  chinPlate.position.set(0, -0.015, -0.074);
  jaw.add(chinPlate);

  // Prominent ceramic-white upper & lower panther canine fangs (gleaming cleanly below upper lip!)
  const upperFangGeom = new THREE.ConeGeometry(0.0092, 0.033, 6);
  const lowerFangGeom = new THREE.ConeGeometry(0.0062, 0.018, 6);
  for (const s of [-1, 1]) {
    const upperFang = new THREE.Mesh(upperFangGeom, mats.clawWhite);
    upperFang.rotation.x = Math.PI - 0.14;
    upperFang.position.set(s * 0.027, -0.041, -0.114);
    head.add(upperFang);

    const lowerFang = new THREE.Mesh(lowerFangGeom, mats.clawWhite);
    lowerFang.rotation.x = 0.10;
    lowerFang.position.set(s * 0.018, 0.004, -0.072);
    jaw.add(lowerFang);

    const jawPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.008, 10),
      mats.silverTrim
    );
    jawPin.rotation.z = Math.PI / 2;
    jawPin.position.set(s * 0.033, -0.004, -0.014);
    jaw.add(jawPin);
  }

  // ============================================================================
  // 4. 4 MUSCULAR FELINE LEGS & 3-TOED CLAWED PAWS (ELONGATED PREDATOR STANCE)
  // ============================================================================
  const legSpecs = [
    { prefix: 'frontLeft', x: -0.160, y: 0.236, z: -0.140, isFront: true },
    { prefix: 'frontRight', x: 0.160, y: 0.236, z: -0.140, isFront: true },
    { prefix: 'backLeft', x: -0.156, y: 0.236, z: 0.158, isFront: false },
    { prefix: 'backRight', x: 0.156, y: 0.236, z: 0.158, isFront: false },
  ];

  for (const spec of legSpecs) {
    const leg = buildUmbraLeg({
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
  // 5. LONG SEGMENTED TAIL WITH RADIANT MAGENTA ENERGY ORB (BEHIND SEAT)
  // ============================================================================
  const tail = buildUmbraTail(mats);
  tail.position.set(0, 0.242, 0.208);
  root.add(tail);

  return root;
}
