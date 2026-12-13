import * as THREE from 'three';
import { createStylizedMaterial } from '../stylizedLighting';
import {
  getMountArmorNormalTex,
  getMountArmorRoughnessTex,
  getMountTreadTex,
  createBeveledPlateGeom,
  createLedMaterial,
  createLedHaloMaterial,
} from './mountShared';
import {
  getPakupakuShellEmblemTexture,
  getPakupakuScuteSurfaceTexture,
} from '../textures/mountTextures';

export interface PakupakuMaterials {
  greenArmor: THREE.MeshStandardMaterial;
  greenPlateAlt: THREE.MeshStandardMaterial;
  darkGreen: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  whiteArmor: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  limeGlow: THREE.MeshStandardMaterial;
  limeHot: THREE.MeshStandardMaterial;
  limeFilament: THREE.MeshStandardMaterial;
  limeHalo: THREE.MeshBasicMaterial;
  orangeTipLed: THREE.MeshStandardMaterial;
  orangeHalo: THREE.MeshBasicMaterial;
  rubberSole: THREE.MeshStandardMaterial;
  seatLeather: THREE.MeshStandardMaterial;
  seatPad: THREE.MeshStandardMaterial;
  shellEmblemDecal: THREE.MeshStandardMaterial;
}

export interface PakupakuEnergyMaterials {
  limeGlow: THREE.MeshStandardMaterial;
  limeHot: THREE.MeshStandardMaterial;
  cannonCoreMat: THREE.MeshStandardMaterial;
}

let cachedPakupakuMats: PakupakuMaterials | null = null;

function markShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function noOutline(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.noOutline = true;
  return mesh;
}

export function getPakupakuMaterials(): PakupakuMaterials {
  if (cachedPakupakuMats) return cachedPakupakuMats;
  const armorNorm = getMountArmorNormalTex();
  const armorRough = getMountArmorRoughnessTex();
  const scuteTex = getPakupakuScuteSurfaceTexture();
  const emblemTex = getPakupakuShellEmblemTexture();

  cachedPakupakuMats = {
    greenArmor: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x0e8a35,
        map: scuteTex,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: armorRough,
        roughness: 0.26,
        metalness: 0.20,
      })
    ),
    greenPlateAlt: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x0a6c29,
        map: scuteTex,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: armorRough,
        roughness: 0.28,
        metalness: 0.22,
      })
    ),
    darkGreen: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x08421d,
        roughness: 0.34,
        metalness: 0.32,
      })
    ),
    gold: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xf2a116,
        roughness: 0.20,
        metalness: 0.62,
      })
    ),
    whiteArmor: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xe6ecf3,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughnessMap: armorRough,
        roughness: 0.26,
        metalness: 0.16,
      })
    ),
    graphite: markShared(
      createStylizedMaterial('metal', {
        color: 0x1f2737,
        roughness: 0.38,
        metalness: 0.56,
      })
    ),
    darkSteel: markShared(
      createStylizedMaterial('metal', {
        color: 0x0f1623,
        roughness: 0.30,
        metalness: 0.62,
      })
    ),
    chrome: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xcbd5e1,
        roughness: 0.14,
        metalness: 0.66,
      })
    ),
    limeGlow: createLedMaterial(0x165200, 0x4ae000, 1.42),
    limeHot: createLedMaterial(0x1e6b00, 0x65f016, 1.56),
    limeFilament: createLedMaterial(0x52c41a, 0xc8ff80, 1.85),
    limeHalo: createLedHaloMaterial(0x76ff03, 0.25),
    orangeTipLed: createLedMaterial(0x3a1000, 0xff7b00, 1.85),
    orangeHalo: createLedHaloMaterial(0xff8c00, 0.26),
    rubberSole: markShared(
      createStylizedMaterial('matte', {
        color: 0x171d29,
        map: getMountTreadTex(),
        roughness: 0.78,
        metalness: 0.16,
      })
    ),
    seatLeather: markShared(
      createStylizedMaterial('matte', {
        color: 0x1a2130,
        roughness: 0.50,
        metalness: 0.12,
      })
    ),
    seatPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x283244,
        roughness: 0.56,
        metalness: 0.10,
      })
    ),
    shellEmblemDecal: markShared(
      new THREE.MeshStandardMaterial({
        map: emblemTex,
        transparent: true,
        alphaTest: 0.25,
        emissive: 0x64f018,
        emissiveMap: emblemTex,
        emissiveIntensity: 1.35,
        roughness: 0.20,
        side: THREE.DoubleSide,
      })
    ),
  };

  return cachedPakupakuMats;
}

/**
 * Circular mechanical energy hub (gold outer bevel ring, graphite drum, dark bezel, lime-green glow ring + core).
 * Matches Pakupaku's shoulder/hip hubs and smaller ankle hubs in the reference image.
 */
export function createPakupakuEnergyHub(
  radius: number,
  thickness: number,
  mats: PakupakuMaterials,
  doubleSided = false
): THREE.Group {
  const g = new THREE.Group();

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, thickness, 18),
    mats.graphite
  );
  drum.rotation.z = Math.PI / 2;
  g.add(drum);

  const sides = doubleSided ? [-1, 1] : [1];
  for (const dir of sides) {
    const faceX = dir * thickness * 0.5;

    const goldRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.88, radius * 0.17, 8, 22),
      mats.gold
    );
    goldRing.rotation.y = Math.PI / 2;
    goldRing.position.x = faceX;
    g.add(goldRing);

    const innerDark = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.74, radius * 0.74, thickness * 0.18, 18),
        mats.darkSteel
      )
    );
    innerDark.rotation.z = Math.PI / 2;
    innerDark.position.x = faceX * 0.95;
    g.add(innerDark);

    const limeRing = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.52, radius * 0.11, 8, 18),
        mats.limeHot
      )
    );
    limeRing.rotation.y = Math.PI / 2;
    limeRing.position.x = faceX + dir * radius * 0.04;
    g.add(limeRing);

    const limeFilamentRing = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.52, radius * 0.045, 6, 18),
        mats.limeFilament
      )
    );
    limeFilamentRing.rotation.y = Math.PI / 2;
    limeFilamentRing.position.x = faceX + dir * radius * 0.065;
    g.add(limeFilamentRing);

    const centerDisc = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, radius * 0.12, 14),
        mats.limeGlow
      )
    );
    centerDisc.rotation.z = Math.PI / 2;
    centerDisc.position.x = faceX + dir * radius * 0.04;
    g.add(centerDisc);

    const hubHalo = noOutline(
      new THREE.Mesh(new THREE.CircleGeometry(radius * 0.78, 18), mats.limeHalo)
    );
    hubHalo.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    hubHalo.position.x = faceX + dir * radius * 0.092;
    g.add(hubHalo);
  }

  return g;
}

/**
 * Chunky, broad, blunt-tipped tortoise claw (wedge-rounded armor claw pointing along -Z).
 */
export function createTortoiseClawGeom(baseRadius: number, length: number): THREE.BufferGeometry {
  const segs = 6;
  const radial = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -t * length;
    const taper = Math.pow(Math.max(0.08, 1 - t * 0.90), 0.55);
    const rx = baseRadius * 1.12 * taper;
    const ry = baseRadius * 0.88 * taper;
    const yDrop = -Math.pow(t, 1.7) * baseRadius * 0.26;
    for (let r = 0; r <= radial; r++) {
      const a = (r / radial) * Math.PI * 2;
      const sinA = Math.sin(a);
      // Flatten the bottom sole face so claw sits planted on the floor
      const yOffset = sinA < 0 ? sinA * ry * 0.42 : sinA * ry * 1.15;
      positions.push(Math.cos(a) * rx, yDrop + yOffset, z);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let r = 0; r < radial; r++) {
      const a = i * stride + r;
      const b = a + 1;
      const c = (i + 1) * stride + r;
      const d = c + 1;
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  const baseCenter = positions.length / 3;
  positions.push(0, 0, 0);
  for (let r = 0; r < radial; r++) {
    indices.push(baseCenter, r + 1, r);
  }

  const tipCenter = positions.length / 3;
  positions.push(0, -baseRadius * 0.22, -length * 1.02);
  const lastStart = segs * stride;
  for (let r = 0; r < radial; r++) {
    indices.push(tipCenter, lastStart + r, lastStart + r + 1);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Heavy Biomechanical Tortoise Leg (exact 4-legged terrestrial tortoise anatomy):
 * - Gold+lime circular shoulder/hip hub with upper gold armor arch
 * - White technological curved upper outer flank plate with rivets
 * - Gold knee/elbow cap
 * - Green lower shin housing dark-backed glowing lime horizontal louver slits
 * - White outer ankle armor + miniature circular ankle mechanical hub
 * - Broad dark tread sole flush at y = -hipHeight (world y = 0) + 3 green toes + 3 blunt yellow-gold claws
 */
export function buildPakupakuLeg(
  sideSign: number,
  isFront: boolean,
  mats: PakupakuMaterials
): THREE.Group {
  const leg = new THREE.Group();
  const hipHeight = 0.192;

  // 1. Shoulder / Hip Circular Hub facing outward
  const hipHub = createPakupakuEnergyHub(0.062, 0.068, mats, false);
  if (sideSign < 0) hipHub.rotation.y = Math.PI;
  hipHub.position.set(sideSign * 0.012, -0.008, 0);
  leg.add(hipHub);

  // Curved gold shoulder/hip cowl arch hugging the top of the hub (very distinctive in reference!)
  const hipArch = new THREE.Mesh(
    new THREE.TorusGeometry(0.070, 0.016, 8, 16, Math.PI * 1.08),
    mats.gold
  );
  hipArch.rotation.y = Math.PI / 2;
  hipArch.rotation.x = -0.15;
  hipArch.position.set(sideSign * 0.016, -0.002, 0);
  leg.add(hipArch);

  // 2. Sturdy Graphite + Green Upper Limb Core
  const upperCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.064, 0.095, 12),
    mats.graphite
  );
  upperCore.position.set(0, -0.048, isFront ? -0.006 : 0.006);
  upperCore.rotation.x = isFront ? -0.12 : 0.12;
  leg.add(upperCore);

  // White technological upper-outer armor plate with rivets
  const upperWhitePlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.048, 0.042], [0.052, 0.036], [0.044, -0.042], [-0.042, -0.036]],
      0.022,
      0.005
    ),
    mats.whiteArmor
  );
  upperWhitePlate.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
  upperWhitePlate.rotation.x = sideSign * 0.10;
  upperWhitePlate.position.set(sideSign * 0.054, -0.052, 0.004);
  leg.add(upperWhitePlate);

  // Rivet bolts on white plate
  const boltGeom = new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 8);
  for (const bz of [-0.024, 0.024]) {
    const bolt = noOutline(new THREE.Mesh(boltGeom, mats.chrome));
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(sideSign * 0.068, -0.030, bz);
    leg.add(bolt);
  }

  // 3. Bold Yellow-Gold Knee / Elbow Armor Cap
  const kneeCap = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.048, 0.032], [0.048, 0.032], [0.042, -0.028], [-0.042, -0.028]],
      0.028,
      0.006
    ),
    mats.gold
  );
  kneeCap.position.set(sideSign * 0.006, -0.072, -0.056);
  kneeCap.rotation.x = -0.32;
  leg.add(kneeCap);

  // 4. Chunky Green Lower Shin Pillar with Dark-Backed Glowing Lime Louver Slits
  const lowerShin = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.056, 0.048], [0.056, 0.048], [0.062, -0.048], [-0.062, -0.048]],
      0.088,
      0.008
    ),
    mats.greenArmor
  );
  lowerShin.position.set(0, -0.108, -0.008);
  leg.add(lowerShin);

  // Front-outer dark steel louver housing + 2 glowing lime slits
  const ventBox = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.042, 0.014), mats.darkSteel)
  );
  ventBox.position.set(sideSign * 0.006, -0.104, -0.056);
  leg.add(ventBox);

  for (const vy of [-0.009, 0.009]) {
    const slit = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.011, 0.008), mats.limeHot)
    );
    slit.position.set(sideSign * 0.006, -0.104 + vy, -0.062);
    leg.add(slit);

    const slitCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.006), mats.limeFilament)
    );
    slitCore.position.set(sideSign * 0.006, -0.104 + vy, -0.065);
    leg.add(slitCore);
  }

  const shinHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.046), mats.limeHalo)
  );
  shinHalo.rotation.y = Math.PI;
  shinHalo.position.set(sideSign * 0.006, -0.104, -0.069);
  leg.add(shinHalo);

  // 5. White Outer Ankle Plate + Smaller Circular Ankle Hub
  const anklePlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.040, 0.030], [0.040, 0.026], [0.036, -0.028], [-0.036, -0.024]],
      0.018,
      0.004
    ),
    mats.whiteArmor
  );
  anklePlate.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
  anklePlate.position.set(sideSign * 0.064, -0.132, 0.010);
  leg.add(anklePlate);

  const ankleHub = createPakupakuEnergyHub(0.032, 0.028, mats, false);
  if (sideSign < 0) ankleHub.rotation.y = Math.PI;
  ankleHub.position.set(sideSign * 0.066, -0.136, -0.018);
  leg.add(ankleHub);

  // 6. Heavy Planted Tortoise Foot (Rubber Sole Flush at y = -hipHeight) + 3 Rounded Gold Claws
  const foot = new THREE.Group();
  foot.position.set(0, -hipHeight, -0.012);
  leg.add(foot);

  const sole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.080, 0.022, 14),
    mats.rubberSole
  );
  sole.scale.set(1.06, 1, 1.02);
  sole.position.set(0, 0.011, 0);
  foot.add(sole);

  const footUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.064, 0.076, 0.034, 14),
    mats.greenPlateAlt
  );
  footUpper.scale.set(1.04, 1, 0.96);
  footUpper.position.set(0, 0.034, 0.004);
  foot.add(footUpper);

  // Rear heel armor bumper
  const heelArmor = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.046, 0.018], [0.046, 0.018], [0.040, -0.016], [-0.040, -0.016]],
      0.024,
      0.004
    ),
    mats.whiteArmor
  );
  heelArmor.position.set(0, 0.034, 0.066);
  foot.add(heelArmor);

  // Three segmented green toes + chunky rounded golden-yellow tortoise claws
  const clawGeom = createTortoiseClawGeom(0.024, 0.068);
  const toeAngles = [-0.34, 0, 0.34];
  const toeX = [-0.048, 0, 0.048];
  const toeZ = [-0.050, -0.062, -0.050];

  for (let i = 0; i < 3; i++) {
    const toeGroup = new THREE.Group();
    toeGroup.position.set(toeX[i], 0.024, toeZ[i]);
    toeGroup.rotation.y = -toeAngles[i];

    const knuckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.040, 0.032, 0.036),
      mats.greenArmor
    );
    knuckle.position.set(0, 0.006, 0.006);
    toeGroup.add(knuckle);

    const claw = new THREE.Mesh(clawGeom, mats.gold);
    claw.position.set(0, -0.005, -0.010);
    toeGroup.add(claw);

    foot.add(toeGroup);
  }

  return leg;
}

/**
 * Elevated Armored Pilot Cockpit Seat on Pakupaku's Upper Rear Carapace:
 * - Seat cushion top sits strictly at local y = +0.016
 * - Compact gold/graphite mounting collar seats directly into shell dome (no tall thin stilts!)
 * - Tall golden-yellow U-shaped backrest shell + dark segmented seat cushion & backrest
 * - Circular dark headrest disc displaying the glowing lime 7-hex turtle emblem
 * - Side lime triangle vents & armrest glowing lime horizontal side bar panels
 * - Front T-bar handlebar steering console with glowing lime HUD screen & gold handlebar grips
 */
export function buildPakupakuPilotSeat(mats: PakupakuMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pilotSeat';

  // 1. Compact Carapace Integration Collar Base (graphite core + gold rim bezel)
  const collarBase = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.125, 0.115], [0.125, 0.115], [0.112, -0.115], [-0.112, -0.115]],
      0.040,
      0.008
    ),
    mats.graphite
  );
  collarBase.rotation.x = -Math.PI / 2;
  collarBase.position.set(0, -0.022, 0.006);
  g.add(collarBase);

  const collarGoldTrim = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.132, 0.105], [0.132, 0.105], [0.118, -0.105], [-0.118, -0.105]],
      0.016,
      0.004
    ),
    mats.gold
  );
  collarGoldTrim.rotation.x = -Math.PI / 2;
  collarGoldTrim.position.set(0, -0.008, 0.006);
  g.add(collarGoldTrim);

  // 2. Dark Segmented Seat Cushion (top surface flush at y = +0.016)
  const cushion = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.098, 0.090], [0.098, 0.090], [0.088, -0.090], [-0.088, -0.090]],
      0.022,
      0.006
    ),
    mats.seatLeather
  );
  cushion.rotation.x = -Math.PI / 2;
  cushion.position.set(0, 0.005, 0.002);
  g.add(cushion);

  const cushionPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.145, 0.012, 0.135),
    mats.seatPad
  );
  cushionPad.position.set(0, 0.010, -0.002);
  g.add(cushionPad);

  // 3. Tall Sculpted Backrest + Golden-Yellow U-Frame Outer Shell + Circular Headrest Emblem
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.012, 0.095);
  backrestGroup.rotation.x = -0.15;
  g.add(backrestGroup);

  // Gold U-shaped outer armor backrest frame (centered vertically at y = 0.112 -> spans 0..0.224 cleanly!)
  const backrestGoldShell = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.098, -0.112],
        [0.098, -0.112],
        [0.108, 0.016],
        [0.080, 0.096],
        [0.046, 0.112],
        [-0.046, 0.112],
        [-0.080, 0.096],
        [-0.108, 0.016],
      ],
      0.036,
      0.010
    ),
    mats.gold
  );
  backrestGoldShell.position.set(0, 0.112, 0.016);
  backrestGroup.add(backrestGoldShell);

  // Dark inner backrest housing
  const backrestDarkFrame = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.084, -0.100],
        [0.084, -0.100],
        [0.092, 0.014],
        [0.068, 0.084],
        [0.036, 0.100],
        [-0.036, 0.100],
        [-0.068, 0.084],
        [-0.092, 0.014],
      ],
      0.028,
      0.005
    ),
    mats.graphite
  );
  backrestDarkFrame.position.set(0, 0.108, 0.003);
  backrestGroup.add(backrestDarkFrame);

  // Rear dark mechanical spine plates & vents so back view has crisp hard-surface detail
  const rearSpinePlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.058, -0.056], [0.058, -0.056], [0.048, 0.056], [-0.048, 0.056]],
      0.016,
      0.005
    ),
    mats.graphite
  );
  rearSpinePlate.position.set(0, 0.068, 0.038);
  backrestGroup.add(rearSpinePlate);

  const rearSpineVent = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.014, 0.008), mats.limeHot)
  );
  rearSpineVent.position.set(0, 0.084, 0.048);
  backrestGroup.add(rearSpineVent);

  // Segmented horizontal padded ribs on backrest front
  for (let row = 0; row < 3; row++) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.136 - row * 0.008, 0.028, 0.022),
      mats.seatPad
    );
    pad.position.set(0, 0.032 + row * 0.034, -0.006);
    backrestGroup.add(pad);
  }

  // Headrest circular dark medallion + glowing lime 7-hex turtle-shell emblem embedded proudly in upper arch
  const headrestDisc = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.068, 22),
      mats.darkSteel
    )
  );
  headrestDisc.rotation.x = Math.PI / 2;
  headrestDisc.position.set(0, 0.168, 0.014);
  backrestGroup.add(headrestDisc);

  const decalGeom = new THREE.PlaneGeometry(0.074, 0.074);
  const frontEmblem = noOutline(new THREE.Mesh(decalGeom, mats.shellEmblemDecal));
  frontEmblem.position.set(0, 0.168, -0.022);
  frontEmblem.rotation.y = Math.PI;
  backrestGroup.add(frontEmblem);

  const frontEmblemHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.042, 18), mats.limeHalo)
  );
  frontEmblemHalo.position.set(0, 0.168, -0.026);
  frontEmblemHalo.rotation.y = Math.PI;
  backrestGroup.add(frontEmblemHalo);

  const rearEmblem = noOutline(new THREE.Mesh(decalGeom, mats.shellEmblemDecal));
  rearEmblem.position.set(0, 0.168, 0.050);
  backrestGroup.add(rearEmblem);

  // Side glowing lime triangular energy vents on outer backrest cheeks
  for (const s of [-1, 1]) {
    const sideVentHousing = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.028), mats.darkSteel)
    );
    sideVentHousing.position.set(s * 0.098, 0.092, 0.010);
    sideVentHousing.rotation.z = -s * 0.12;
    backrestGroup.add(sideVentHousing);

    const sideVentGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.026, 0.018), mats.limeHot)
    );
    sideVentGlow.position.set(s * 0.104, 0.092, 0.010);
    sideVentGlow.rotation.z = -s * 0.12;
    backrestGroup.add(sideVentGlow);

    const sideVentCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, 0.010), mats.limeFilament)
    );
    sideVentCore.position.set(s * 0.107, 0.092, 0.010);
    sideVentCore.rotation.z = -s * 0.12;
    backrestGroup.add(sideVentCore);
  }

  // 4. Armored Side Armrests with Glowing Lime Horizontal Light Panels + Lateral Footrest Ledges
  for (const s of [-1, 1]) {
    const armPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.068, 0.044),
      mats.graphite
    );
    armPillar.position.set(s * 0.114, 0.028, 0.056);
    g.add(armPillar);

    const armBeam = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.080, 0.018], [0.078, 0.018], [0.070, -0.018], [-0.072, -0.018]],
        0.026,
        0.005
      ),
      mats.graphite
    );
    armBeam.rotation.y = Math.PI / 2;
    armBeam.position.set(s * 0.118, 0.058, -0.006);
    g.add(armBeam);

    // Golden outer trim rail along lower armrest
    const armGoldRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.014, 0.150),
      mats.gold
    );
    armGoldRail.position.set(s * 0.122, 0.036, -0.004);
    g.add(armGoldRail);

    // Dark recessed light slot + glowing lime horizontal light bar on armrest outer side
    const armSlot = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.022, 0.110), mats.darkSteel)
    );
    armSlot.position.set(s * 0.130, 0.056, -0.008);
    g.add(armSlot);

    const armLightBar = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.094), mats.limeHot)
    );
    armLightBar.position.set(s * 0.134, 0.056, -0.008);
    g.add(armLightBar);

    const armLightCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.005, 0.076), mats.limeFilament)
    );
    armLightCore.position.set(s * 0.137, 0.056, -0.008);
    g.add(armLightCore);

    const armLightHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.116, 0.028), mats.limeHalo)
    );
    armLightHalo.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    armLightHalo.position.set(s * 0.141, 0.056, -0.008);
    g.add(armLightHalo);
  }

  // 5. Front Steering Console (T-Bar Handlebar + Glowing Lime Center HUD + Gold Cylindrical Grips)
  const consoleStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.022, 0.075, 10),
    mats.graphite
  );
  consoleStem.position.set(0, 0.044, -0.106);
  consoleStem.rotation.x = 0.24;
  g.add(consoleStem);

  const hudPod = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.044, 0.026], [0.044, 0.026], [0.036, -0.022], [-0.036, -0.022]],
      0.030,
      0.005
    ),
    mats.darkSteel
  );
  hudPod.position.set(0, 0.088, -0.114);
  hudPod.rotation.x = 0.28;
  g.add(hudPod);

  // Glowing lime HUD screen facing rider (+Z) & front indicator facing forward (-Z)
  const hudScreenRear = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.024, 0.006), mats.limeHot)
  );
  hudScreenRear.position.set(0, 0.090, -0.098);
  hudScreenRear.rotation.x = 0.28;
  g.add(hudScreenRear);

  const hudScreenFront = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.020, 0.006), mats.limeHot)
  );
  hudScreenFront.position.set(0, 0.090, -0.130);
  hudScreenFront.rotation.x = 0.28;
  g.add(hudScreenFront);

  // Continuous handlebar crossbar + left/right yellow-gold grips
  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.011, 0.205, 10),
    mats.graphite
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 0.104, -0.112);
  g.add(crossbar);

  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.068, 12),
      mats.gold
    );
    grip.rotation.z = Math.PI / 2;
    grip.position.set(s * 0.086, 0.104, -0.112);
    g.add(grip);

    const gripCap = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 10), mats.darkSteel)
    );
    gripCap.rotation.z = Math.PI / 2;
    gripCap.position.set(s * 0.122, 0.104, -0.112);
    g.add(gripCap);
  }

  return g;
}

/**
 * Single Permanent Front Missile-Launcher Cannon mounted solidly on the front-upper carapace:
 * - ONE large green cylindrical launcher body in gold/graphite carapace cradle
 * - Bold heavy golden-yellow circular muzzle bezel + dark inner chamfer ring
 * - Deep dark cylindrical bore containing a glowing lime-green internal energy core (NO external missiles!)
 */
export function buildPakupakuCannon(mats: PakupakuMaterials): {
  cannonGroup: THREE.Group;
  cannonBarrel: THREE.Group;
  cannonCoreMat: THREE.MeshStandardMaterial;
} {
  const cannonGroup = new THREE.Group();
  cannonGroup.name = 'cannon';

  // Non-shared clone of limeHot for dynamic attack charge pulsing
  const cannonCoreMat = mats.limeHot.clone();
  cannonCoreMat.userData.isSharedCache = false;

  // 1. Armored Carapace Integration Collar Cradle (anchors solidly into shell dome)
  const cradleBase = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.102, 0.085], [0.102, 0.085], [0.092, -0.075], [-0.092, -0.075]],
      0.036,
      0.008
    ),
    mats.graphite
  );
  cradleBase.rotation.x = -Math.PI / 2;
  cradleBase.position.set(0, -0.018, 0.005);
  cannonGroup.add(cradleBase);

  for (const s of [-1, 1]) {
    const flankRib = new THREE.Mesh(
      new THREE.BoxGeometry(0.020, 0.058, 0.120),
      mats.gold
    );
    flankRib.position.set(s * 0.088, 0.014, 0.005);
    flankRib.rotation.z = -s * 0.18;
    cannonGroup.add(flankRib);
  }

  // 2. Recoiling Barrel Assembly ('cannonBarrel')
  const cannonBarrel = new THREE.Group();
  cannonBarrel.name = 'cannonBarrel';
  cannonBarrel.position.set(0, 0.044, 0);
  cannonGroup.add(cannonBarrel);

  // Rear green cylindrical housing
  const rearHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.086, 0.088, 0.135, 22),
    mats.greenArmor
  );
  rearHousing.rotation.x = Math.PI / 2;
  rearHousing.position.set(0, 0, -0.015);
  cannonBarrel.add(rearHousing);

  // Subtle green mechanical side inspection hatches & chrome rivets
  for (const s of [-1, 1]) {
    const sideHatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.044, 0.074),
      mats.greenPlateAlt
    );
    sideHatch.position.set(s * 0.082, 0, -0.005);
    cannonBarrel.add(sideHatch);

    const sideBolt = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.010, 8), mats.chrome)
    );
    sideBolt.rotation.z = Math.PI / 2;
    sideBolt.position.set(s * 0.090, 0.012, 0.018);
    cannonBarrel.add(sideBolt);
  }

  // Rear breech cap
  const breechCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.074, 0.082, 0.024, 18),
    mats.graphite
  );
  breechCap.rotation.x = Math.PI / 2;
  breechCap.position.set(0, 0, 0.060);
  cannonBarrel.add(breechCap);

  // Heavy golden-yellow circular muzzle ring collar (iconic in reference!)
  const muzzleCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.096, 0.094, 0.056, 24),
    mats.gold
  );
  muzzleCollar.rotation.x = Math.PI / 2;
  muzzleCollar.position.set(0, 0, -0.096);
  cannonBarrel.add(muzzleCollar);

  const muzzleLipTorus = new THREE.Mesh(
    new THREE.TorusGeometry(0.082, 0.018, 10, 24),
    mats.gold
  );
  muzzleLipTorus.position.set(0, 0, -0.124);
  cannonBarrel.add(muzzleLipTorus);

  // Dark steel recessed chamfered inner muzzle sleeve
  const darkSleeve = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.048, 22),
      mats.darkSteel
    )
  );
  darkSleeve.rotation.x = Math.PI / 2;
  darkSleeve.position.set(0, 0, -0.108);
  cannonBarrel.add(darkSleeve);

  // Deep dark bore backing disc
  const boreBack = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.062, 0.016, 20),
      mats.graphite
    )
  );
  boreBack.rotation.x = Math.PI / 2;
  boreBack.position.set(0, 0, -0.092);
  cannonBarrel.add(boreBack);

  // Glowing Lime Outer Containment Ring + Hot Plasma Core + Lens Bloom Halo inside bore!
  const boreGlowRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.0085, 8, 22), mats.limeGlow)
  );
  boreGlowRing.position.set(0, 0, -0.118);
  cannonBarrel.add(boreGlowRing);

  const boreCore = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), cannonCoreMat)
  );
  boreCore.name = 'cannonCore';
  boreCore.scale.set(1, 1, 0.45);
  boreCore.position.set(0, 0, -0.114);
  cannonBarrel.add(boreCore);

  const boreCenterHot = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), mats.limeFilament)
  );
  boreCenterHot.rotation.y = Math.PI;
  boreCenterHot.position.set(0, 0, -0.136);
  cannonBarrel.add(boreCenterHot);

  const boreHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.072, 20), mats.limeHalo)
  );
  boreHalo.rotation.y = Math.PI;
  boreHalo.position.set(0, 0, -0.140);
  cannonBarrel.add(boreHalo);

  return { cannonGroup, cannonBarrel, cannonCoreMat };
}
