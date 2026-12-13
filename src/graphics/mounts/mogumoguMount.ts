import * as THREE from 'three';
import { createBeveledPlateGeom, createLoftedHullGeom } from './mountShared';
import {
  getMogumoguMaterials,
  noOutline,
  buildMogumoguDrillAssembly,
  buildMogumoguLeg,
  buildMogumoguPilotSeat,
} from './mogumoguParts';

function buildWhiskerGroup(
  sideSign: number,
  mats: ReturnType<typeof getMogumoguMaterials>
): THREE.Group {
  const wg = new THREE.Group();
  wg.name = sideSign < 0 ? 'whiskerLeft' : 'whiskerRight';

  const specs = [
    { dy: 0.012, dz: -0.006, tipX: 0.068, tipY: 0.022, tipZ: -0.022 },
    { dy: 0.002, dz: 0.002, tipX: 0.076, tipY: 0.002, tipZ: -0.010 },
    { dy: -0.008, dz: 0.010, tipX: 0.062, tipY: -0.018, tipZ: 0.004 },
  ];

  for (const sp of specs) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, sp.dy, sp.dz),
      new THREE.Vector3(sideSign * sp.tipX * 0.52, sp.dy + (sp.tipY - sp.dy) * 0.42 + 0.003, sp.dz + (sp.tipZ - sp.dz) * 0.45),
      new THREE.Vector3(sideSign * sp.tipX, sp.tipY, sp.tipZ),
    ]);
    const filament = noOutline(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.0028, 6, false), mats.orangeHot)
    );
    wg.add(filament);

    const glowSheath = noOutline(
      new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.0056, 6, false), mats.orangeHalo)
    );
    wg.add(glowSheath);

    const tipGlow = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 6), mats.orangeFilament)
    );
    tipGlow.position.set(sideSign * sp.tipX, sp.tipY, sp.tipZ);
    wg.add(tipGlow);
  }

  return wg;
}

export function buildMogumoguMount(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mount_mogumogu';

  const mats = getMogumoguMaterials();

  // =========================================================================
  // 1. COMPACT BIOMECHANICAL MOLE TORSO & SEGMENTED ARMOR ('torso')
  // =========================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.215, 0.02);
  root.add(torso);

  // Heavy lower structural graphite core
  const lowerBody = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.225, y: -0.018, rx: 0.168, ry: 0.088 },
        { z: 0.065, y: -0.014, rx: 0.214, ry: 0.106 },
        { z: -0.095, y: -0.010, rx: 0.198, ry: 0.100 },
        { z: -0.205, y: -0.022, rx: 0.148, ry: 0.082 },
      ],
      18
    ),
    mats.graphite
  );
  torso.add(lowerBody);

  // Muscular dark charcoal mole dorsal hull
  const upperBody = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.220, y: 0.056, rx: 0.162, ry: 0.100 },
        { z: 0.075, y: 0.086, rx: 0.208, ry: 0.120 },
        { z: -0.080, y: 0.080, rx: 0.188, ry: 0.112 },
        { z: -0.195, y: 0.062, rx: 0.140, ry: 0.088 },
      ],
      18
    ),
    mats.darkMole
  );
  torso.add(upperBody);

  // Golden-yellow segmented upper spine & shoulder ribs connecting seat to drill cradle
  const spineArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.142, 0.125], [0.142, 0.125], [0.118, -0.125], [-0.118, -0.125]],
      0.036,
      0.008
    ),
    mats.yellowGold
  );
  spineArmor.rotation.x = -Math.PI / 2 - 0.14;
  spineArmor.position.set(0, 0.162, -0.042);
  torso.add(spineArmor);

  for (let i = 0; i < 3; i++) {
    const ribPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.156 + i * 0.010, 0.024], [0.156 - i * 0.010, 0.024], [0.148 - i * 0.010, -0.024], [-0.148 + i * 0.010, -0.024]],
        0.022,
        0.005
      ),
      i === 1 ? mats.amberTrim : mats.yellowGold
    );
    ribPlate.rotation.x = -Math.PI / 2 - 0.20;
    ribPlate.position.set(0, 0.172 - i * 0.010, -0.055 - i * 0.038);
    torso.add(ribPlate);
  }

  // White Beveled Side Flank Shields with Mogumogu Mountain Emblem & Glowing Orange Slit
  for (const s of [-1, 1]) {
    const flankGroup = new THREE.Group();
    flankGroup.position.set(s * 0.204, 0.046, 0.042);
    flankGroup.rotation.y = s * (Math.PI / 2 - 0.14);
    flankGroup.rotation.x = -s * 0.06;
    torso.add(flankGroup);

    const flankShield = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.088, 0.062],
          [0.072, 0.076],
          [0.098, 0.010],
          [0.082, -0.058],
          [-0.082, -0.052],
          [-0.102, 0.004],
        ],
        0.028,
        0.007
      ),
      mats.whiteArmor
    );
    flankGroup.add(flankShield);

    // Mountain-crag emblem decal on outer flank face
    const emblemPlane = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.094), mats.mountainDecal)
    );
    emblemPlane.position.set(0, 0.016, 0.024);
    flankGroup.add(emblemPlane);

    // Lower horizontal dark recess + glowing orange flank energy bar (proud of plate bevel +0.021)
    const flankVentDark = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.024, 0.014), mats.darkSteel)
    );
    flankVentDark.position.set(0, -0.034, 0.023);
    flankGroup.add(flankVentDark);

    const flankVentGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.013, 0.010), mats.orangeHot)
    );
    flankVentGlow.position.set(0, -0.034, 0.029);
    flankGroup.add(flankVentGlow);

    const flankVentCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.006, 0.008), mats.orangeFilament)
    );
    flankVentCore.position.set(0, -0.034, 0.032);
    flankGroup.add(flankVentCore);

    const flankVentHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.028), mats.orangeHalo)
    );
    flankVentHalo.position.set(0, -0.034, 0.036);
    flankGroup.add(flankVentHalo);

    // Front-cheek white armor shrouds flanking the drill collar + 2x2 glowing orange LED window!
    const cheekGroup = new THREE.Group();
    cheekGroup.position.set(s * 0.172, 0.066, -0.092);
    cheekGroup.rotation.y = s * (Math.PI / 2 - 0.40);
    cheekGroup.rotation.x = -s * 0.08;
    torso.add(cheekGroup);

    const cheekPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.060, 0.054], [0.060, 0.054], [0.054, -0.052], [-0.054, -0.052]],
        0.016,
        0.004
      ),
      mats.whiteArmor
    );
    cheekGroup.add(cheekPlate);

    const cheekGoldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.104, 0.014, 0.024),
      mats.yellowGold
    );
    cheekGoldTrim.position.set(0, 0.056, 0.002);
    cheekGroup.add(cheekGoldTrim);

    const gridDarkBox = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.054, 0.014), mats.darkSteel)
    );
    gridDarkBox.position.set(0, 0.002, 0.016);
    cheekGroup.add(gridDarkBox);

    // 2x2 glowing orange window grille cells (matches reference square LED window!)
    for (const gx of [-0.013, 0.013]) {
      for (const gy of [-0.011, 0.011]) {
        const cell = noOutline(
          new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.017, 0.008), mats.orangeHot)
        );
        cell.position.set(gx, 0.002 + gy, 0.022);
        cheekGroup.add(cell);

        const cellCore = noOutline(
          new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.009, 0.006), mats.orangeFilament)
        );
        cellCore.position.set(gx, 0.002 + gy, 0.025);
        cheekGroup.add(cellCore);
      }
    }

    const cheekHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.068), mats.orangeHalo)
    );
    cheekHalo.position.set(0, 0.002, 0.030);
    cheekGroup.add(cheekHalo);

    // Rear-quarter yellow-gold haunch armor arch over back legs
    const haunchGuard = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.068, 0.032], [0.068, 0.032], [0.056, -0.024], [-0.056, -0.024]],
        0.026,
        0.006
      ),
      mats.yellowGold
    );
    haunchGuard.rotation.y = s * (Math.PI / 2 - 0.16);
    haunchGuard.position.set(s * 0.184, 0.056, 0.158);
    torso.add(haunchGuard);
  }

  // Lower Chest / Belly Energy Grille Bars (glowing orange horizontal energy core bars between front legs)
  const chestFrame = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.095, 0.032), mats.darkSteel)
  );
  chestFrame.position.set(0, -0.072, -0.154);
  chestFrame.rotation.x = 0.56;
  torso.add(chestFrame);

  for (let b = 0; b < 3; b++) {
    const w = 0.125 - b * 0.014;
    const bar = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(w, 0.014, 0.018), mats.orangeHot)
    );
    bar.position.set(0, -0.048 - b * 0.022, -0.164 + b * 0.014);
    bar.rotation.x = 0.56;
    torso.add(bar);

    const barCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.007, 0.012), mats.orangeFilament)
    );
    barCore.position.set(0, -0.048 - b * 0.022, -0.169 + b * 0.014);
    barCore.rotation.x = 0.56;
    torso.add(barCore);
  }

  const chestHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.150, 0.095), mats.orangeHalo)
  );
  chestHalo.position.set(0, -0.072, -0.178);
  chestHalo.rotation.set(0.56, Math.PI, 0);
  torso.add(chestHalo);

  // Rear Cylindrical Exhaust Housing + Glowing Orange Horizontal Louvers
  const rearDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.102, 0.092, 18),
    mats.graphite
  );
  rearDrum.rotation.x = Math.PI / 2;
  rearDrum.position.set(0, 0.044, 0.228);
  torso.add(rearDrum);

  const rearGoldRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.084, 0.014, 8, 20),
    mats.yellowGold
  );
  rearGoldRing.position.set(0, 0.044, 0.270);
  torso.add(rearGoldRing);

  const rearVentBox = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.068, 0.018), mats.darkSteel)
  );
  rearVentBox.position.set(0, 0.044, 0.274);
  torso.add(rearVentBox);

  for (let lv = -1; lv <= 1; lv++) {
    const louver = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.012, 0.012), mats.orangeHot)
    );
    louver.position.set(0, 0.044 + lv * 0.019, 0.281);
    torso.add(louver);

    const louverCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.006, 0.008), mats.orangeFilament)
    );
    louverCore.position.set(0, 0.044 + lv * 0.019, 0.285);
    torso.add(louverCore);
  }

  // =========================================================================
  // 2. INDEPENDENT PILOT COCKPIT SEAT ('pilotSeat')
  // =========================================================================
  const pilotSeat = buildMogumoguPilotSeat(mats);
  // Cushion top sits at torso.y(0.215) + seat.y(0.185) + 0.016 = 0.416 local -> 0.873 world Y
  pilotSeat.position.set(0, 0.185, 0.068);
  torso.add(pilotSeat);

  // =========================================================================
  // 3. MASSIVE FRONTAL HELICAL DRILL ASSEMBLY ('drillBase' + 'drill')
  // =========================================================================
  const { drillBaseGroup } = buildMogumoguDrillAssembly(mats);
  // Mounted high on upper-front torso & pitched slightly upward (+0.14 rad) so head & snout sit clearly beneath
  drillBaseGroup.position.set(0, 0.174, -0.165);
  drillBaseGroup.rotation.x = 0.14;
  torso.add(drillBaseGroup);

  // =========================================================================
  // 4. MOLE HEAD, SNOUT, GLOWING ORANGE EYES & ANIMATED WHISKERS ('head', 'snout')
  // =========================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, -0.056, -0.214);
  torso.add(head);

  // Rounded dark charcoal mole cranium
  const moleSkull = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.045, y: -0.002, rx: 0.112, ry: 0.064 },
        { z: -0.018, y: 0.002, rx: 0.120, ry: 0.068 },
        { z: -0.068, y: -0.004, rx: 0.104, ry: 0.058 },
        { z: -0.102, y: -0.010, rx: 0.072, ry: 0.044 },
      ],
      20
    ),
    mats.darkMole
  );
  head.add(moleSkull);

  // Yellow-gold + white protective brow visor crest cleanly framing eyes below drill collar
  const browVisorGold = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.098, 0.036],
        [0.098, 0.036],
        [0.088, -0.022],
        [0.032, -0.042],
        [-0.032, -0.042],
        [-0.088, -0.022],
      ],
      0.018,
      0.005
    ),
    mats.yellowGold
  );
  browVisorGold.rotation.x = -Math.PI / 2 + 0.32;
  browVisorGold.position.set(0, 0.044, -0.042);
  head.add(browVisorGold);

  const browWhiteRim = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.086, 0.024], [0.086, 0.024], [0.074, -0.018], [-0.074, -0.018]],
      0.014,
      0.004
    ),
    mats.whiteArmor
  );
  browWhiteRim.rotation.x = -Math.PI / 2 + 0.34;
  browWhiteRim.position.set(0, 0.050, -0.028);
  head.add(browWhiteRim);

  // Small fierce glowing orange-amber eyes recessed in dark sockets + subtle cheek bolts
  for (const s of [-1, 1]) {
    const eyeSocket = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.022, 0.044), mats.darkSteel)
    );
    eyeSocket.position.set(s * 0.074, 0.008, -0.068);
    eyeSocket.rotation.y = s * 0.44;
    eyeSocket.rotation.z = -s * 0.16;
    head.add(eyeSocket);

    const eyeGlow = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), mats.orangeHot)
    );
    eyeGlow.scale.set(0.84, 0.78, 1.32);
    eyeGlow.position.set(s * 0.083, 0.008, -0.074);
    eyeGlow.rotation.y = s * 0.44;
    eyeGlow.rotation.z = -s * 0.16;
    head.add(eyeGlow);

    const eyeCore = noOutline(
      new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), mats.orangeFilament)
    );
    eyeCore.scale.set(0.84, 0.64, 1.15);
    eyeCore.position.set(s * 0.085, 0.008, -0.075);
    eyeCore.rotation.y = s * 0.44;
    eyeCore.rotation.z = -s * 0.16;
    head.add(eyeCore);

    const eyeHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.036), mats.orangeHalo)
    );
    eyeHalo.rotation.y = s * (Math.PI / 2 - 0.44);
    eyeHalo.position.set(s * 0.102, 0.008, -0.083);
    head.add(eyeHalo);

    // Side cheek armor guard plate bridging brow & temple
    const cheekGuard = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.036, 0.018], [0.036, 0.016], [0.028, -0.018], [-0.028, -0.016]],
        0.014,
        0.004
      ),
      mats.whiteArmor
    );
    cheekGuard.rotation.y = s * (Math.PI / 2 - 0.18);
    cheekGuard.position.set(s * 0.112, 0.014, -0.016);
    head.add(cheekGuard);
  }

  // Articulated Tapered Mole Snout ('snout') with White Muzzle Pads, Black Nose Tip & Whiskers
  const snout = new THREE.Group();
  snout.name = 'snout';
  snout.position.set(0, -0.012, -0.086);
  head.add(snout);

  // Dark tapered lower chin / snout base (compact rounded mole chin, NO predator jaw/teeth)
  const snoutBase = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: 0.018, y: -0.004, rx: 0.068, ry: 0.040 },
        { z: -0.024, y: -0.004, rx: 0.056, ry: 0.034 },
        { z: -0.058, y: -0.002, rx: 0.038, ry: 0.025 },
        { z: -0.080, y: 0.000, rx: 0.022, ry: 0.016 },
      ],
      16
    ),
    mats.darkMole
  );
  snout.add(snoutBase);

  // White technological upper snout bridge & rounded muzzle cheek pads
  const muzzleBridge = new THREE.Mesh(
    createLoftedHullGeom(
      [
        { z: -0.008, y: 0.014, rx: 0.046, ry: 0.018 },
        { z: -0.042, y: 0.012, rx: 0.038, ry: 0.016 },
        { z: -0.072, y: 0.008, rx: 0.022, ry: 0.012 },
      ],
      14
    ),
    mats.whiteArmor
  );
  snout.add(muzzleBridge);

  for (const s of [-1, 1]) {
    const lipPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 12, 10),
      mats.whiteArmor
    );
    lipPad.scale.set(1.18, 0.72, 1.35);
    lipPad.position.set(s * 0.024, 0.002, -0.044);
    snout.add(lipPad);

    // Signature Twin White Mole Buck Teeth protruding cleanly under muzzle lip pads!
    const buckTooth = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.0085, 0.012], [0.0085, 0.012], [0.0075, -0.012], [-0.0075, -0.012]],
          0.008,
          0.002
        ),
        mats.buckTooth
      )
    );
    buckTooth.position.set(s * 0.011, -0.018, -0.062);
    buckTooth.rotation.x = 0.14;
    snout.add(buckTooth);
  }

  // Shiny Black Rounded Mole Nose Tip + Twin Nostrils
  const noseTip = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.020, 14, 12), mats.noseBlack)
  );
  noseTip.scale.set(1.12, 0.88, 0.92);
  noseTip.position.set(0, 0.006, -0.080);
  snout.add(noseTip);

  for (const s of [-1, 1]) {
    const nostril = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.008, 8), mats.darkSteel)
    );
    nostril.rotation.x = Math.PI / 2;
    nostril.position.set(s * 0.009, 0.005, -0.095);
    snout.add(nostril);
  }

  // Animated Mechanical Whisker Filaments (3 thin curved metallic filaments per side with glowing orange tips)
  for (const s of [-1, 1]) {
    const whiskerGroup = buildWhiskerGroup(s, mats);
    whiskerGroup.position.set(s * 0.042, 0.001, -0.036);
    snout.add(whiskerGroup);
  }

  // =========================================================================
  // 5. FOUR HEAVY BIOMECHANICAL DIGGING MOLE LEGS
  // =========================================================================
  const legSpecs = [
    { name: 'frontLeftLeg', prefix: 'frontLeft', x: -0.242, z: -0.118, isFront: true, rotY: 0.14 },
    { name: 'frontRightLeg', prefix: 'frontRight', x: 0.242, z: -0.118, isFront: true, rotY: -0.14 },
    { name: 'backLeftLeg', prefix: 'backLeft', x: -0.246, z: 0.168, isFront: false, rotY: -0.08 },
    { name: 'backRightLeg', prefix: 'backRight', x: 0.246, z: 0.168, isFront: false, rotY: 0.08 },
  ];

  for (const spec of legSpecs) {
    const leg = buildMogumoguLeg(Math.sign(spec.x), spec.isFront, spec.prefix, mats);
    leg.name = spec.name;
    leg.position.set(spec.x, 0.205, spec.z);
    leg.rotation.y = spec.rotY;
    root.add(leg);
  }

  // =========================================================================
  // 6. SLANTED UPWARD-BACKWARD MECHANICAL ANTENNA TAIL ('tail')
  // =========================================================================
  const tail = new THREE.Group();
  tail.name = 'tail';
  tail.position.set(0, 0.238, 0.278);
  tail.rotation.x = 0.50;
  root.add(tail);

  const tailSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.042, 0.036, 12),
    mats.graphite
  );
  tailSocket.position.set(0, 0.016, 0);
  tail.add(tailSocket);

  const tailGoldBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.035, 0.022, 12),
    mats.yellowGold
  );
  tailGoldBase.position.set(0, 0.034, 0);
  tail.add(tailGoldBase);

  const tailShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.024, 0.160, 12),
    mats.graphite
  );
  tailShaft.position.set(0, 0.112, 0);
  tail.add(tailShaft);

  const tailMidCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.027, 0.040, 12),
    mats.yellowGold
  );
  tailMidCollar.position.set(0, 0.082, 0);
  tail.add(tailMidCollar);

  const tailTipCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.017, 0.024, 12),
    mats.yellowGold
  );
  tailTipCollar.position.set(0, 0.194, 0);
  tail.add(tailTipCollar);

  const tailTipRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0045, 6, 16), mats.orangeHot)
  );
  tailTipRing.rotation.x = Math.PI / 2;
  tailTipRing.position.set(0, 0.206, 0);
  tail.add(tailTipRing);

  const tailTipGlow = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), mats.orangeFilament)
  );
  tailTipGlow.position.set(0, 0.214, 0);
  tail.add(tailTipGlow);

  const tailTipHalo = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), mats.orangeHalo)
  );
  tailTipHalo.position.set(0, 0.212, 0);
  tail.add(tailTipHalo);

  return root;
}
