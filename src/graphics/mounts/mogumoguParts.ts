import * as THREE from 'three';
import { createStylizedMaterial } from '../stylizedLighting';
import {
  getMountArmorNormalTex,
  getMountArmorRoughnessTex,
  getMountTreadTex,
  getMountDrillTex,
  createBeveledPlateGeom,
  createLedMaterial,
  createLedHaloMaterial,
} from './mountShared';
import {
  getMogumoguEmblemTexture,
  getMogumoguFurTexture,
} from '../textures/mountTextures';

export interface MogumoguMaterials {
  yellowGold: THREE.MeshStandardMaterial;
  amberTrim: THREE.MeshStandardMaterial;
  whiteArmor: THREE.MeshStandardMaterial;
  darkMole: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  silverSteel: THREE.MeshStandardMaterial;
  orangeGlow: THREE.MeshStandardMaterial;
  orangeHot: THREE.MeshStandardMaterial;
  orangeFilament: THREE.MeshStandardMaterial;
  orangeHalo: THREE.MeshBasicMaterial;
  buckTooth: THREE.MeshStandardMaterial;
  noseBlack: THREE.MeshStandardMaterial;
  rubberSole: THREE.MeshStandardMaterial;
  seatLeather: THREE.MeshStandardMaterial;
  seatPad: THREE.MeshStandardMaterial;
  mountainDecal: THREE.MeshStandardMaterial;
}

let cachedMogumoguMats: MogumoguMaterials | null = null;

function markShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function noOutline(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.noOutline = true;
  return mesh;
}

export function getMogumoguMaterials(): MogumoguMaterials {
  if (cachedMogumoguMats) return cachedMogumoguMats;

  const armorNorm = getMountArmorNormalTex();
  const armorRough = getMountArmorRoughnessTex();
  const furTex = getMogumoguFurTexture();
  const emblemTex = getMogumoguEmblemTexture();

  cachedMogumoguMats = {
    yellowGold: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xee8a08,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughness: 0.22,
        metalness: 0.60,
      })
    ),
    amberTrim: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xcc4e04,
        roughness: 0.26,
        metalness: 0.42,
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
    darkMole: markShared(
      createStylizedMaterial('matte', {
        color: 0x9aa0b4,
        map: furTex,
        roughness: 0.64,
        metalness: 0.12,
      })
    ),
    graphite: markShared(
      createStylizedMaterial('metal', {
        color: 0x1a202c,
        roughness: 0.36,
        metalness: 0.56,
      })
    ),
    darkSteel: markShared(
      createStylizedMaterial('metal', {
        color: 0x0e141f,
        roughness: 0.30,
        metalness: 0.62,
      })
    ),
    silverSteel: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0x98a8be,
        map: getMountDrillTex(),
        roughnessMap: armorRough,
        roughness: 0.20,
        metalness: 0.64,
      })
    ),
    orangeGlow: createLedMaterial(0x2a0600, 0xff5a00, 1.50),
    orangeHot: createLedMaterial(0x3a0b00, 0xff7a00, 2.05),
    orangeFilament: createLedMaterial(0xffb347, 0xffe49e, 2.40),
    orangeHalo: createLedHaloMaterial(0xff8c00, 0.26),
    buckTooth: markShared(
      createStylizedMaterial('gloss_candy', {
        color: 0xf8fafc,
        roughness: 0.16,
      })
    ),
    noseBlack: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x0d1016,
        roughness: 0.14,
        metalness: 0.16,
      })
    ),
    rubberSole: markShared(
      createStylizedMaterial('matte', {
        color: 0x151b25,
        map: getMountTreadTex(),
        roughness: 0.78,
        metalness: 0.16,
      })
    ),
    seatLeather: markShared(
      createStylizedMaterial('matte', {
        color: 0x1c212c,
        roughness: 0.50,
        metalness: 0.12,
      })
    ),
    seatPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x2b3242,
        roughness: 0.56,
        metalness: 0.10,
      })
    ),
    mountainDecal: markShared(
      new THREE.MeshStandardMaterial({
        map: emblemTex,
        transparent: true,
        alphaTest: 0.25,
        roughness: 0.42,
        metalness: 0.06,
        side: THREE.DoubleSide,
      })
    ),
  };

  return cachedMogumoguMats;
}

/**
 * Circular mechanical energy hub (yellow-gold outer bevel ring, graphite drum, dark bezel, orange glow ring + core).
 */
export function createMogumoguJointHub(
  radius: number,
  thickness: number,
  mats: MogumoguMaterials,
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
      mats.yellowGold
    );
    goldRing.rotation.y = Math.PI / 2;
    goldRing.position.x = faceX;
    g.add(goldRing);

    const innerDark = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, thickness * 0.18, 18),
        mats.darkSteel
      )
    );
    innerDark.rotation.z = Math.PI / 2;
    innerDark.position.x = faceX * 0.95;
    g.add(innerDark);

    const orangeRing = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.52, radius * 0.10, 8, 18),
        mats.orangeHot
      )
    );
    orangeRing.rotation.y = Math.PI / 2;
    orangeRing.position.x = faceX + dir * radius * 0.04;
    g.add(orangeRing);

    const orangeFilamentRing = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.52, radius * 0.042, 6, 18),
        mats.orangeFilament
      )
    );
    orangeFilamentRing.rotation.y = Math.PI / 2;
    orangeFilamentRing.position.x = faceX + dir * radius * 0.065;
    g.add(orangeFilamentRing);

    const centerDisc = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.30, radius * 0.30, radius * 0.12, 14),
        mats.orangeGlow
      )
    );
    centerDisc.rotation.z = Math.PI / 2;
    centerDisc.position.x = faceX + dir * radius * 0.04;
    g.add(centerDisc);

    const hubHalo = noOutline(
      new THREE.Mesh(new THREE.CircleGeometry(radius * 0.80, 18), mats.orangeHalo)
    );
    hubHalo.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    hubHalo.position.x = faceX + dir * radius * 0.095;
    g.add(hubHalo);
  }

  return g;
}

/**
 * Broad, curved brushed-silver mole shovel digging claw pointing along -Z.
 * Sculpted with a wide dorsal ridge, flared shovel-scoop underside, and downward curved digging tip.
 */
export function createMoleShovelClawGeom(width: number, length: number): THREE.BufferGeometry {
  const segs = 7;
  const radial = 10;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -t * length;
    // Broad at middle, tapering sharply to a curved shovel tip
    const widthProfile = Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.52);
    const heightProfile = Math.pow(Math.max(0.06, 1 - t * 0.92), 0.62);
    const rx = width * 0.52 * Math.max(0.08, widthProfile);
    const ry = width * 0.38 * heightProfile;
    const yCurve = -Math.pow(t, 1.85) * length * 0.24;

    for (let r = 0; r <= radial; r++) {
      const a = (r / radial) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      // Slight dorsal crest ridge at top, flatter broad scoop underside
      const topRidge = sinA > 0 ? Math.pow(sinA, 0.85) * ry * 1.18 : sinA * ry * 0.36;
      positions.push(cosA * rx, yCurve + topRidge, z);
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
  positions.push(0, -length * 0.25, -length * 1.03);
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
 * True 3D Helical Cutter Blade Drill Geometry (extending along -Z).
 * Builds distinct protruding metallic helical blades separated by deep valleys
 * so the glowing orange spiral coils nest cleanly inside the grooves.
 */
export function createTrue3DHelicalDrillGeom(
  baseRadius: number,
  length: number,
  turns = 4.2,
  radialSegs = 36,
  heightSegs = 36
): THREE.BufferGeometry {
  const geom = new THREE.CylinderGeometry(0.004, baseRadius, length, radialSegs, heightSegs, false);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.0015) continue;

    // t = 0 at base, 1 at sharp conical tip
    const t = (y + length * 0.5) / length;
    const angle = Math.atan2(z, x);

    // Smooth ogive conical taper toward sharp metallic tip
    const ogive = Math.pow(Math.max(0.015, 1 - t), 0.78);

    // Single crisp helical auger blade winding cleanly around the cone (plus subtle tip fade)
    const phase = angle + t * Math.PI * 2 * turns;
    const bladeWave = Math.cos(phase);
    const tipFade = THREE.MathUtils.clamp((0.86 - t) / 0.16, 0, 1);

    // Protruding metallic cutter crest vs recessed valley trough
    const profileBoost =
      bladeWave > 0
        ? 1.0 + Math.pow(bladeWave, 0.65) * 0.22 * tipFade
        : 1.0 - Math.pow(-bladeWave, 0.8) * 0.14 * tipFade;

    const targetR = baseRadius * ogive * profileBoost;
    pos.setXYZ(i, Math.cos(angle) * targetR, y, Math.sin(angle) * targetR);
  }

  geom.rotateX(-Math.PI / 2);
  geom.translate(0, 0, -length * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/**
 * True 3D Conical Helical Energy Spiral Tube Geometry that follows the exact recessed trough
 * (opposite phase to the silver cutter crest) so glowing orange energy visibly corkscrews along -Z.
 */
export function createHelicalEnergySpiralGeom(
  baseRadius: number,
  length: number,
  turns = 4.2,
  startT = 0.05,
  endT = 0.80,
  tubularSegs = 120,
  radialSegs = 7
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const sampleCount = 72;
  for (let i = 0; i <= sampleCount; i++) {
    const u = i / sampleCount;
    const t = THREE.MathUtils.lerp(startT, endT, u);
    const ogive = Math.pow(Math.max(0.02, 1 - t), 0.78);
    // Offset by PI from the blade crest (bladeWave = -1 -> valley trough)
    const angle = Math.PI - t * Math.PI * 2 * turns;
    // CylinderGeometry after rotateX(-PI/2): local x = cos(a)*r, local y = -sin(a)*r
    // Verify: rotateX(-PI/2) maps (x, y, z) -> (x, z, -y) -> with translate(0, 0, -length*0.5) -> (cos(a)*r, sin(a)*r, -t*length)
    // Wait: in CylinderGeometry, angle=atan2(z,x), x=cos(a)*r, z=sin(a)*r.
    // rotateX(-PI/2) maps (x, y, z) -> (x, z, -y). Wait: z becomes +y, and +y becomes -z!
    // So +y = (t - 0.5)*length becomes z = -(t - 0.5)*length, then translate z - length*0.5 -> z = -t*length.
    // And x = cos(a)*r, new_y = old_z = sin(a)*r.
    const r = baseRadius * ogive * 0.96;
    pts.push(new THREE.Vector3(Math.cos(angle) * r, Math.sin(angle) * r, -t * length));
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  const tubeGeom = new THREE.TubeGeometry(curve, tubularSegs, baseRadius * 0.095, radialSegs, false);

  // Taper spiral tube thickness gradually toward the tip
  const pos = tubeGeom.attributes.position;
  const ringStride = radialSegs + 1;
  for (let s = 0; s <= tubularSegs; s++) {
    const u = s / tubularSegs;
    const t = THREE.MathUtils.lerp(startT, endT, u);
    const center = curve.getPointAt(u);
    const scaleR = Math.pow(Math.max(0.18, 1 - t * 0.84), 0.65);
    for (let r = 0; r < ringStride; r++) {
      const idx = s * ringStride + r;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + vx * scaleR, center.y + vy * scaleR, center.z + vz * scaleR);
    }
  }
  tubeGeom.computeVertexNormals();
  return tubeGeom;
}

/**
 * Massive Frontal Helical Drill Assembly:
 * - Stationary Drill Base ('drillBaseGroup'): heavy graphite housing, circular golden-yellow collar with bolts,
 *   white upper armor cowling bridge with top grab-arch & glowing orange rectangular beacon light.
 * - Independently Rotating Helical Drill ('drill'): brushed-silver 3D helical cutter cone, sharp silver point,
 *   true 3D corkscrewing orange energy spiral + base & neck glowing orange rings.
 */
export function buildMogumoguDrillAssembly(mats: MogumoguMaterials): {
  drillBaseGroup: THREE.Group;
  drillGroup: THREE.Group;
} {
  const drillBaseGroup = new THREE.Group();
  drillBaseGroup.name = 'drillBase';

  // 1. Stationary Mounting Housing anchored solidly into upper-front torso
  const mountingDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.158, 0.168, 0.088, 24),
    mats.graphite
  );
  mountingDrum.rotation.x = Math.PI / 2;
  mountingDrum.position.set(0, 0, 0.022);
  drillBaseGroup.add(mountingDrum);

  // Heavy golden-yellow circular collar bezel + perimeter mechanical bolts
  const goldCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.174, 0.036, 26),
    mats.yellowGold
  );
  goldCollar.rotation.x = Math.PI / 2;
  goldCollar.position.set(0, 0, -0.024);
  drillBaseGroup.add(goldCollar);

  const goldFrontRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.164, 0.016, 8, 28),
    mats.yellowGold
  );
  goldFrontRim.position.set(0, 0, -0.042);
  drillBaseGroup.add(goldFrontRim);

  // Mechanical circular bolts around the drill mounting flange
  const boltGeom = new THREE.CylinderGeometry(0.0085, 0.0085, 0.014, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(a) * 0.160;
    const by = Math.sin(a) * 0.160;
    const bolt = noOutline(new THREE.Mesh(boltGeom, mats.silverSteel));
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(bx, by, -0.044);
    drillBaseGroup.add(bolt);
  }

  // Prominent recessed glowing amber vertical LED slots around the yellow-gold drill collar (matches reference!)
  const collarSlotAngles = [-1.08, -0.56, 0.56, 1.08, 2.35, -2.35];
  for (const angle of collarSlotAngles) {
    const cx = Math.sin(angle) * 0.168;
    const cy = Math.cos(angle) * 0.168;
    const slotFrame = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.046, 0.028), mats.darkSteel)
    );
    slotFrame.position.set(cx, cy, -0.024);
    slotFrame.rotation.z = -angle;
    drillBaseGroup.add(slotFrame);

    const slotGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.036, 0.014), mats.orangeHot)
    );
    slotGlow.name = 'drillEnergy';
    slotGlow.position.set(Math.sin(angle) * 0.175, Math.cos(angle) * 0.175, -0.024);
    slotGlow.rotation.z = -angle;
    drillBaseGroup.add(slotGlow);

    const slotCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.024, 0.008), mats.orangeFilament)
    );
    slotCore.position.set(Math.sin(angle) * 0.179, Math.cos(angle) * 0.179, -0.024);
    slotCore.rotation.z = -angle;
    drillBaseGroup.add(slotCore);
  }

  // Dark inner recess ring + glowing orange base collar ring around drill root
  const innerDarkCollar = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.026, 24), mats.darkSteel)
  );
  innerDarkCollar.rotation.x = Math.PI / 2;
  innerDarkCollar.position.set(0, 0, -0.040);
  drillBaseGroup.add(innerDarkCollar);

  const baseGlowRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.013, 8, 26), mats.orangeHot)
  );
  baseGlowRing.name = 'drillEnergy';
  baseGlowRing.position.set(0, 0, -0.052);
  drillBaseGroup.add(baseGlowRing);

  const baseFilamentRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.0055, 6, 26), mats.orangeFilament)
  );
  baseFilamentRing.position.set(0, 0, -0.056);
  drillBaseGroup.add(baseFilamentRing);

  // White upper cowling shroud + carry handle arch + glowing orange rectangular top beacon
  const topShroud = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.088, 0.042], [0.088, 0.042], [0.072, -0.040], [-0.072, -0.040]],
      0.036,
      0.008
    ),
    mats.whiteArmor
  );
  topShroud.rotation.x = -Math.PI / 2 + 0.12;
  topShroud.position.set(0, 0.172, 0.016);
  drillBaseGroup.add(topShroud);

  for (const s of [-1, 1]) {
    const archLeg = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.052, 0.068),
      mats.whiteArmor
    );
    archLeg.position.set(s * 0.062, 0.204, 0.010);
    archLeg.rotation.z = s * 0.16;
    drillBaseGroup.add(archLeg);

    const archBolt = noOutline(
      new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8), mats.silverSteel)
    );
    archBolt.rotation.z = Math.PI / 2;
    archBolt.position.set(s * 0.076, 0.214, 0.004);
    drillBaseGroup.add(archBolt);
  }

  const beaconHousing = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.058, 0.022], [0.058, 0.022], [0.050, -0.022], [-0.050, -0.022]],
      0.044,
      0.006
    ),
    mats.whiteArmor
  );
  beaconHousing.position.set(0, 0.224, 0.008);
  drillBaseGroup.add(beaconHousing);

  const beaconDarkFrame = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.028, 0.048), mats.darkSteel)
  );
  beaconDarkFrame.position.set(0, 0.226, 0.004);
  drillBaseGroup.add(beaconDarkFrame);

  const topBeaconLight = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.054), mats.orangeHot)
  );
  topBeaconLight.name = 'drillEnergy';
  topBeaconLight.position.set(0, 0.227, 0.002);
  drillBaseGroup.add(topBeaconLight);

  const topBeaconCore = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.058), mats.orangeFilament)
  );
  topBeaconCore.position.set(0, 0.227, 0.002);
  drillBaseGroup.add(topBeaconCore);

  // Side hydraulic flange tabs anchoring drill housing to front cheeks
  for (const s of [-1, 1]) {
    const flangeTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.064, 0.068),
      mats.whiteArmor
    );
    flangeTab.position.set(s * 0.168, 0.024, 0.014);
    flangeTab.rotation.z = -s * 0.25;
    drillBaseGroup.add(flangeTab);
  }

  // 2. Independently Rotating Helical Drill Group ('drill')
  const drillGroup = new THREE.Group();
  drillGroup.name = 'drill';
  drillGroup.position.set(0, 0, -0.052);
  drillBaseGroup.add(drillGroup);

  const drillLen = 0.365;
  const drillBaseR = 0.150;

  // Metallic silver 3D helical cutter cone
  const helicalBladeMesh = new THREE.Mesh(
    createTrue3DHelicalDrillGeom(drillBaseR, drillLen, 4.2, 36, 36),
    mats.silverSteel
  );
  drillGroup.add(helicalBladeMesh);

  // Sharp faceted brushed-silver conical point tip
  const tipCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.036, 0.078, 16),
    mats.silverSteel
  );
  tipCone.rotation.x = -Math.PI / 2;
  tipCone.position.set(0, 0, -drillLen * 0.90);
  drillGroup.add(tipCone);

  // Rotating machined steel base drive ring + telescoping inner shaft (prevents gap during forward drill thrust)
  const drivePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(drillBaseR * 0.96, drillBaseR * 1.0, 0.022, 24),
    mats.darkSteel
  );
  drivePlate.rotation.x = Math.PI / 2;
  drivePlate.position.set(0, 0, -0.008);
  drillGroup.add(drivePlate);

  const driveShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(drillBaseR * 0.74, drillBaseR * 0.74, 0.095, 20),
    mats.graphite
  );
  driveShaft.rotation.x = Math.PI / 2;
  driveShaft.position.set(0, 0, 0.040);
  drillGroup.add(driveShaft);

  // True 3D glowing orange helical spiral coil + inner hot filament + additive halo sheath!
  const spiralGeom = createHelicalEnergySpiralGeom(drillBaseR, drillLen, 4.2, 0.04, 0.80, 124, 8);
  const energySpiralMesh = noOutline(new THREE.Mesh(spiralGeom, mats.orangeHot));
  energySpiralMesh.name = 'drillEnergy';
  drillGroup.add(energySpiralMesh);

  const spiralFilament = noOutline(
    new THREE.Mesh(
      createHelicalEnergySpiralGeom(drillBaseR * 1.015, drillLen, 4.2, 0.04, 0.80, 108, 6),
      mats.orangeFilament
    )
  );
  spiralFilament.scale.set(0.99, 0.99, 1);
  drillGroup.add(spiralFilament);

  const spiralHalo = noOutline(
    new THREE.Mesh(
      createHelicalEnergySpiralGeom(drillBaseR * 1.06, drillLen, 4.2, 0.04, 0.80, 96, 6),
      mats.orangeHalo
    )
  );
  drillGroup.add(spiralHalo);

  // Glowing orange inner ring accent near tip collar
  const tipGlowRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 6, 18), mats.orangeHot)
  );
  tipGlowRing.name = 'drillEnergy';
  tipGlowRing.position.set(0, 0, -drillLen * 0.80);
  drillGroup.add(tipGlowRing);

  return { drillBaseGroup, drillGroup };
}

/**
 * Heavy Articulated Quadruped Biomechanical Mole Digging Leg:
 * - Circular gold + glowing orange hip/shoulder hub with upper yellow-gold arch cowl
 * - Muscular dark upper thigh/arm + curved white technological armor plate with rivets
 * - Named articulated lower-leg pivot ('${legPrefix}Lower') with yellow-gold knee/elbow cap,
 *   white lower forearm armor, dark steel piston strut, and side orange indicator slot
 * - Named articulated paw pivot ('${legPrefix}Paw') with dark rubber sole flush at ground y = 0,
 *   yellow-gold knuckle collar, white instep bridge, and broad curved brushed-silver mole shovel claws
 *   (4 wide claws on front digging paws, 3 on rear propulsion paws).
 */
export function buildMogumoguLeg(
  sideSign: number,
  isFront: boolean,
  legPrefix: string,
  mats: MogumoguMaterials
): THREE.Group {
  const leg = new THREE.Group();
  const hipHeight = 0.205;

  // 1. Shoulder / Hip Circular Hub facing outward
  const hubRadius = isFront ? 0.068 : 0.064;
  const hipHub = createMogumoguJointHub(hubRadius, 0.068, mats, false);
  if (sideSign < 0) hipHub.rotation.y = Math.PI;
  hipHub.position.set(sideSign * 0.014, -0.004, 0);
  leg.add(hipHub);

  // Curved yellow-gold upper shoulder/hip cowl arch hugging the hub
  const hipArch = new THREE.Mesh(
    new THREE.TorusGeometry(hubRadius + 0.008, 0.017, 8, 16, Math.PI * 1.12),
    mats.yellowGold
  );
  hipArch.rotation.y = Math.PI / 2;
  hipArch.rotation.x = isFront ? -0.18 : 0.14;
  hipArch.position.set(sideSign * 0.018, 0.004, 0);
  leg.add(hipArch);

  // 2. Muscular Dark Upper Limb Core (angled outward & forward/backward cleanly)
  const upperPivotZ = isFront ? -0.014 : 0.014;
  const upperCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.064, 0.105, 14),
    mats.darkMole
  );
  upperCore.position.set(sideSign * 0.012, -0.048, upperPivotZ);
  upperCore.rotation.x = isFront ? -0.22 : 0.22;
  upperCore.rotation.z = sideSign * 0.16;
  leg.add(upperCore);

  // White technological curved upper outer armor plate with chrome rivets
  const upperWhitePlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.048, 0.042], [0.050, 0.036], [0.044, -0.040], [-0.042, -0.034]],
      0.022,
      0.005
    ),
    mats.whiteArmor
  );
  upperWhitePlate.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
  upperWhitePlate.rotation.x = sideSign * 0.12;
  upperWhitePlate.position.set(sideSign * 0.060, -0.048, upperPivotZ);
  leg.add(upperWhitePlate);

  const boltGeom = new THREE.CylinderGeometry(0.005, 0.005, 0.008, 8);
  for (const bz of [-0.024, 0.024]) {
    const bolt = noOutline(new THREE.Mesh(boltGeom, mats.silverSteel));
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(sideSign * 0.074, -0.028, upperPivotZ + bz);
    leg.add(bolt);
  }

  // Dark mechanical rear piston strut on upper limb
  const upperPiston = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.088, 10), mats.darkSteel)
  );
  upperPiston.position.set(sideSign * 0.024, -0.052, isFront ? 0.040 : -0.040);
  upperPiston.rotation.x = isFront ? -0.18 : 0.18;
  leg.add(upperPiston);

  // 3. Articulated Lower-Leg Flexion Pivot ('${legPrefix}Lower')
  const kneeX = sideSign * 0.030;
  const kneeY = -0.088;
  const kneeZ = isFront ? -0.026 : 0.022;

  const lowerGroup = new THREE.Group();
  lowerGroup.name = `${legPrefix}Lower`;
  lowerGroup.position.set(kneeX, kneeY, kneeZ);
  leg.add(lowerGroup);

  // Knee / elbow circular mechanical joint + yellow-gold knee cap
  const kneeHub = createMogumoguJointHub(0.038, 0.042, mats, false);
  if (sideSign < 0) kneeHub.rotation.y = Math.PI;
  kneeHub.position.set(sideSign * 0.032, 0.002, 0);
  lowerGroup.add(kneeHub);

  const kneeCap = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.046, 0.030], [0.046, 0.030], [0.040, -0.028], [-0.040, -0.028]],
      0.026,
      0.006
    ),
    mats.yellowGold
  );
  kneeCap.position.set(sideSign * 0.006, 0.008, -0.048);
  kneeCap.rotation.x = -0.35;
  lowerGroup.add(kneeCap);

  // Lower forearm/shin pillar down to wrist/ankle
  const lowerArmCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.058, 0.095, 14),
    mats.graphite
  );
  lowerArmCore.position.set(sideSign * 0.006, -0.048, -0.008);
  lowerGroup.add(lowerArmCore);

  // White technological forearm/shin shield plate wrapping front-outer face
  const forearmShield = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.048, 0.038], [0.048, 0.038], [0.054, -0.036], [-0.054, -0.036]],
      0.042,
      0.006
    ),
    mats.whiteArmor
  );
  forearmShield.position.set(sideSign * 0.008, -0.042, -0.036);
  lowerGroup.add(forearmShield);

  // Glowing orange side energy indicator slot on lower leg
  const legVentFrame = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.030, 0.044), mats.darkSteel)
  );
  legVentFrame.position.set(sideSign * 0.056, -0.046, -0.008);
  lowerGroup.add(legVentFrame);

  const legVentGlow = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.018, 0.030), mats.orangeHot)
  );
  legVentGlow.position.set(sideSign * 0.060, -0.046, -0.008);
  lowerGroup.add(legVentGlow);

  const legVentCore = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.009, 0.020), mats.orangeFilament)
  );
  legVentCore.position.set(sideSign * 0.063, -0.046, -0.008);
  lowerGroup.add(legVentCore);

  const legVentHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.030), mats.orangeHalo)
  );
  legVentHalo.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
  legVentHalo.position.set(sideSign * 0.067, -0.046, -0.008);
  lowerGroup.add(legVentHalo);

  // Yellow-gold wrist/ankle collar cuff
  const wristCuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.054, 0.015, 8, 16),
    mats.yellowGold
  );
  wristCuff.rotation.x = Math.PI / 2;
  wristCuff.position.set(sideSign * 0.008, -0.082, -0.014);
  lowerGroup.add(wristCuff);

  // 4. Articulated Heavy Mole Digging Paw ('${legPrefix}Paw') flush at world y = 0 (-hipHeight)
  const paw = new THREE.Group();
  paw.name = `${legPrefix}Paw`;
  // Local Y inside lowerGroup: kneeY (-0.088) + paw.y (-0.117) = -0.205 (-hipHeight)
  paw.position.set(sideSign * 0.012, -(hipHeight + kneeY), -0.020);
  lowerGroup.add(paw);

  const pawWidth = isFront ? 0.172 : 0.148;
  const pawLength = isFront ? 0.155 : 0.140;

  // Heavy dark rubber tread grip sole strictly planted at ground y = 0
  const sole = new THREE.Mesh(
    new THREE.CylinderGeometry(pawWidth * 0.50, pawWidth * 0.54, 0.022, 16),
    mats.rubberSole
  );
  sole.scale.set(1, 1, (pawLength / pawWidth) * 0.88);
  sole.position.set(0, 0.011, 0.006);
  paw.add(sole);

  // Dark structural paw core
  const pawCore = new THREE.Mesh(
    new THREE.CylinderGeometry(pawWidth * 0.45, pawWidth * 0.52, 0.034, 16),
    mats.darkMole
  );
  pawCore.scale.set(1, 1, (pawLength / pawWidth) * 0.85);
  pawCore.position.set(0, 0.032, 0.006);
  paw.add(pawCore);

  // White technological instep bridge plate + yellow-gold front knuckle bezel
  const pawBridge = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-pawWidth * 0.38, 0.038], [pawWidth * 0.38, 0.038], [pawWidth * 0.32, -0.034], [-pawWidth * 0.32, -0.034]],
      0.022,
      0.005
    ),
    mats.whiteArmor
  );
  pawBridge.rotation.x = -Math.PI / 2 + 0.18;
  pawBridge.position.set(0, 0.048, 0.006);
  paw.add(pawBridge);

  const knuckleArc = new THREE.Mesh(
    new THREE.BoxGeometry(pawWidth * 0.84, 0.022, 0.030),
    mats.yellowGold
  );
  knuckleArc.position.set(0, 0.038, -pawLength * 0.24);
  paw.add(knuckleArc);

  // Rear heel bumper plate
  const heelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(pawWidth * 0.54, 0.026, 0.022),
    mats.whiteArmor
  );
  heelPlate.position.set(0, 0.032, pawLength * 0.36);
  paw.add(heelPlate);

  // Broad Curved Brushed-Silver Mole Shovel Claws (4 wide claws in front, 3 in back)
  const clawCount = isFront ? 4 : 3;
  const clawWidth = isFront ? 0.038 : 0.036;
  const clawLen = isFront ? 0.088 : 0.074;
  const clawGeom = createMoleShovelClawGeom(clawWidth, clawLen);
  const spreadSpan = pawWidth * (isFront ? 0.78 : 0.68);

  for (let i = 0; i < clawCount; i++) {
    const frac = i / (clawCount - 1) - 0.5;
    const cx = frac * spreadSpan;
    const fanAngle = -frac * (isFront ? 0.38 : 0.30);
    const forwardZ = -pawLength * 0.30 - (1 - Math.abs(frac) * 1.4) * 0.014;

    const toeGroup = new THREE.Group();
    toeGroup.position.set(cx, 0.026, forwardZ);
    toeGroup.rotation.y = fanAngle;

    const toeSocket = new THREE.Mesh(
      new THREE.BoxGeometry(clawWidth * 0.92, 0.026, 0.026),
      mats.darkSteel
    );
    toeSocket.position.set(0, 0.004, 0.006);
    toeGroup.add(toeSocket);

    const clawMesh = new THREE.Mesh(clawGeom, mats.silverSteel);
    clawMesh.position.set(0, -0.002, -0.002);
    toeGroup.add(clawMesh);

    paw.add(toeGroup);
  }

  return leg;
}

/**
 * Independent Pilot Cockpit Seat on Mogumogu's Upper Rear Carapace:
 * - Seat cushion top sits strictly at local y = +0.016
 * - Mounted on its own structural rear platform cleanly behind the drill & head
 * - Cushioned dark seat + 4-rib segmented backrest + glowing orange rectangular headrest slit
 * - Tall squared golden-yellow U-frame roll-cage arch above/around the backrest
 * - Side armrests with yellow-gold rails + front dark U-grab handlebar
 */
export function buildMogumoguPilotSeat(mats: MogumoguMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pilotSeat';

  // 1. Structural Mounting Platform Base (graphite core + golden-yellow outer rim)
  const baseBlock = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.128, 0.118], [0.128, 0.118], [0.114, -0.114], [-0.114, -0.114]],
      0.036,
      0.007
    ),
    mats.graphite
  );
  baseBlock.rotation.x = -Math.PI / 2;
  baseBlock.position.set(0, -0.020, 0.004);
  g.add(baseBlock);

  const baseGoldTrim = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.134, 0.106], [0.134, 0.106], [0.120, -0.102], [-0.120, -0.102]],
      0.014,
      0.004
    ),
    mats.yellowGold
  );
  baseGoldTrim.rotation.x = -Math.PI / 2;
  baseGoldTrim.position.set(0, -0.008, 0.004);
  g.add(baseGoldTrim);

  // 2. Dark Cushioned Seat (top flush at local y = +0.016)
  const cushion = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.100, 0.092], [0.100, 0.092], [0.090, -0.092], [-0.090, -0.092]],
      0.022,
      0.006
    ),
    mats.seatLeather
  );
  cushion.rotation.x = -Math.PI / 2;
  cushion.position.set(0, 0.005, 0.002);
  g.add(cushion);

  const cushionPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.146, 0.012, 0.136),
    mats.seatPad
  );
  cushionPad.position.set(0, 0.010, -0.002);
  g.add(cushionPad);

  // 3. Segmented Backrest + Tall Squared Golden-Yellow U-Frame Safety Arch
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.012, 0.094);
  backrestGroup.rotation.x = -0.13;
  g.add(backrestGroup);

  // Dark armored backrest backing shell
  const backrestBody = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.094, -0.098],
        [0.094, -0.098],
        [0.090, 0.044],
        [0.068, 0.098],
        [-0.068, 0.098],
        [-0.090, 0.044],
      ],
      0.034,
      0.007
    ),
    mats.graphite
  );
  backrestBody.position.set(0, 0.100, 0.012);
  backrestGroup.add(backrestBody);

  // 4 horizontal segmented cushion ribs along backrest front
  for (let row = 0; row < 4; row++) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.142 - row * 0.006, 0.024, 0.022),
      mats.seatPad
    );
    pad.position.set(0, 0.024 + row * 0.028, -0.006);
    backrestGroup.add(pad);
  }

  // Headrest dark bezel + glowing orange horizontal rectangular slit
  const headrestDark = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.032, 0.044), mats.darkSteel)
  );
  headrestDark.position.set(0, 0.162, 0.010);
  backrestGroup.add(headrestDark);

  const headrestGlowFront = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.008), mats.orangeHot)
  );
  headrestGlowFront.position.set(0, 0.162, -0.014);
  backrestGroup.add(headrestGlowFront);

  const headrestCoreFront = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.006), mats.orangeFilament)
  );
  headrestCoreFront.position.set(0, 0.162, -0.017);
  backrestGroup.add(headrestCoreFront);

  const headrestHaloFront = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.030), mats.orangeHalo)
  );
  headrestHaloFront.rotation.y = Math.PI;
  headrestHaloFront.position.set(0, 0.162, -0.020);
  backrestGroup.add(headrestHaloFront);

  const headrestGlowBack = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.008), mats.orangeHot)
  );
  headrestGlowBack.position.set(0, 0.162, 0.034);
  backrestGroup.add(headrestGlowBack);

  // Tall Squared Golden-Yellow U-Frame Safety Arch (distinctive industrial roll-bar silhouette!)
  for (const s of [-1, 1]) {
    // Lower vertical side column + shoulder hinge block
    const lowerSideCol = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.148, 0.034),
      mats.graphite
    );
    lowerSideCol.position.set(s * 0.108, 0.072, 0.016);
    backrestGroup.add(lowerSideCol);

    const goldShoulderBracket = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.022, 0.032], [0.022, 0.032], [0.018, -0.032], [-0.018, -0.032]],
        0.036,
        0.005
      ),
      mats.yellowGold
    );
    goldShoulderBracket.position.set(s * 0.114, 0.164, 0.016);
    backrestGroup.add(goldShoulderBracket);

    // Upper vertical riser bar connecting bracket up to top horizontal arch crossbar
    const upperRiser = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.062, 0.032),
      mats.yellowGold
    );
    upperRiser.position.set(s * 0.104, 0.212, 0.016);
    upperRiser.rotation.z = s * 0.20;
    backrestGroup.add(upperRiser);
  }

  // Squared horizontal top arch crossbar cleanly above headrest
  const archCrossbar = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.108, 0.016], [0.108, 0.016], [0.098, -0.016], [-0.098, -0.016]],
      0.032,
      0.005
    ),
    mats.yellowGold
  );
  archCrossbar.position.set(0, 0.238, 0.016);
  backrestGroup.add(archCrossbar);

  // Rear backrest mechanical spine plate + glowing orange spine slit
  const rearSpine = new THREE.Mesh(
    new THREE.BoxGeometry(0.092, 0.110, 0.016),
    mats.darkSteel
  );
  rearSpine.position.set(0, 0.082, 0.032);
  backrestGroup.add(rearSpine);

  const rearSpineGlow = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.014, 0.008), mats.orangeHot)
  );
  rearSpineGlow.position.set(0, 0.098, 0.041);
  backrestGroup.add(rearSpineGlow);

  // Side glowing orange vent accents on backrest outer pillars
  for (const s of [-1, 1]) {
    const pillarGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.028, 0.018), mats.orangeHot)
    );
    pillarGlow.position.set(s * 0.123, 0.096, 0.016);
    backrestGroup.add(pillarGlow);

    const pillarCore = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.016, 0.010), mats.orangeFilament)
    );
    pillarCore.position.set(s * 0.127, 0.096, 0.016);
    backrestGroup.add(pillarCore);
  }

  // 4. Side Armrests (dark top cushion + bold yellow-gold structural rail)
  for (const s of [-1, 1]) {
    const armSupport = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.066, 0.040),
      mats.graphite
    );
    armSupport.position.set(s * 0.114, 0.026, 0.056);
    g.add(armSupport);

    const armPad = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.020, 0.140),
      mats.graphite
    );
    armPad.position.set(s * 0.114, 0.058, -0.002);
    g.add(armPad);

    const armGoldRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.016, 0.152),
      mats.yellowGold
    );
    armGoldRail.position.set(s * 0.118, 0.042, 0.002);
    g.add(armGoldRail);
  }

  // 5. Front Dark U-Shaped Grab Handlebar (matching reference silhouette!)
  for (const s of [-1, 1]) {
    const grabPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.014, 0.092, 10),
      mats.graphite
    );
    grabPost.position.set(s * 0.088, 0.054, -0.102);
    grabPost.rotation.x = 0.24;
    g.add(grabPost);
  }

  const grabCrossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.184, 12),
    mats.graphite
  );
  grabCrossbar.rotation.z = Math.PI / 2;
  grabCrossbar.position.set(0, 0.098, -0.114);
  g.add(grabCrossbar);

  for (const s of [-1, 1]) {
    const grabCorner = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 8, 8),
      mats.darkSteel
    );
    grabCorner.position.set(s * 0.090, 0.098, -0.114);
    g.add(grabCorner);
  }

  return g;
}
