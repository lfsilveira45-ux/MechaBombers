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
  getBazookaEmblemTexture,
  getBazookaToadSkinTexture,
  getBazookaBellyTexture,
} from '../textures/mountTextures';

export interface BazookaMaterials {
  greenMain: THREE.MeshStandardMaterial;
  greenLight: THREE.MeshStandardMaterial;
  greenDark: THREE.MeshStandardMaterial;
  creamBelly: THREE.MeshStandardMaterial;
  purpleTech: THREE.MeshStandardMaterial;
  purpleDark: THREE.MeshStandardMaterial;
  goldTrim: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  silverSteel: THREE.MeshStandardMaterial;
  eyeAmber: THREE.MeshStandardMaterial;
  eyeAmberHalo: THREE.MeshBasicMaterial;
  pupilBlack: THREE.MeshStandardMaterial;
  eyeGlint: THREE.MeshBasicMaterial;
  magentaGlow: THREE.MeshStandardMaterial;
  magentaHot: THREE.MeshStandardMaterial;
  magentaFilament: THREE.MeshStandardMaterial;
  magentaHalo: THREE.MeshBasicMaterial;
  chamberGlass: THREE.MeshStandardMaterial;
  rubberSole: THREE.MeshStandardMaterial;
  seatLeather: THREE.MeshStandardMaterial;
  seatPad: THREE.MeshStandardMaterial;
  frogEmblemMat: THREE.MeshStandardMaterial;
}

let cachedBazookaMats: BazookaMaterials | null = null;

function markShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function noOutline(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.noOutline = true;
  return mesh;
}

export function getBazookaMaterials(): BazookaMaterials {
  if (cachedBazookaMats) return cachedBazookaMats;

  const armorNorm = getMountArmorNormalTex();
  const armorRough = getMountArmorRoughnessTex();
  const toadSkinTex = getBazookaToadSkinTexture();
  const bellyTex = getBazookaBellyTexture();
  const emblemTex = getBazookaEmblemTexture();

  const mats: BazookaMaterials = {
    greenMain: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x3b8a07,
        map: toadSkinTex,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.08, 0.08),
        roughness: 0.34,
        metalness: 0.08,
      })
    ),
    greenLight: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x57ad0d,
        map: toadSkinTex,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.07, 0.07),
        roughness: 0.30,
        metalness: 0.08,
      })
    ),
    greenDark: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x1b4604,
        roughness: 0.42,
        metalness: 0.14,
      })
    ),
    creamBelly: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xd8ceb2,
        map: bellyTex,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.06, 0.06),
        roughness: 0.36,
        metalness: 0.04,
      })
    ),
    purpleTech: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x6222c4,
        emissive: 0x3b0d7a,
        emissiveIntensity: 0.24,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: armorRough,
        roughness: 0.24,
        metalness: 0.38,
      })
    ),
    purpleDark: markShared(
      createStylizedMaterial('metal', {
        color: 0x310e69,
        emissive: 0x22074d,
        emissiveIntensity: 0.16,
        roughnessMap: armorRough,
        roughness: 0.30,
        metalness: 0.56,
      })
    ),
    goldTrim: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xf09c0e,
        roughness: 0.22,
        metalness: 0.72,
      })
    ),
    graphite: markShared(
      createStylizedMaterial('metal', {
        color: 0x1c2331,
        roughnessMap: armorRough,
        roughness: 0.36,
        metalness: 0.70,
      })
    ),
    darkSteel: markShared(
      createStylizedMaterial('metal', {
        color: 0x0b1018,
        roughness: 0.28,
        metalness: 0.80,
      })
    ),
    silverSteel: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xa4b3c8,
        roughness: 0.20,
        metalness: 0.84,
      })
    ),
    eyeAmber: markShared(createLedMaterial(0x78350f, 0xf59e0b, 1.18)),
    eyeAmberHalo: markShared(createLedHaloMaterial(0xf59e0b, 0.12)),
    pupilBlack: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x05060a,
        roughness: 0.08,
        metalness: 0.10,
      })
    ),
    eyeGlint: markShared(
      new THREE.MeshBasicMaterial({
        color: 0xfff8d6,
      })
    ),
    magentaGlow: markShared(createLedMaterial(0x280435, 0xd926ff, 1.48)),
    magentaHot: markShared(createLedMaterial(0x3b074c, 0xef52ff, 1.78)),
    magentaFilament: markShared(createLedMaterial(0x521266, 0xfbd5ff, 2.08)),
    magentaHalo: markShared(createLedHaloMaterial(0xe329ff, 0.28)),
    chamberGlass: markShared(
      new THREE.MeshStandardMaterial({
        color: 0x86198f,
        emissive: 0xc026d3,
        emissiveIntensity: 0.68,
        roughness: 0.14,
        metalness: 0.10,
        transparent: true,
        opacity: 0.44,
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
        roughness: 0.48,
        metalness: 0.12,
      })
    ),
    seatPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x2c3344,
        roughness: 0.56,
        metalness: 0.10,
      })
    ),
    frogEmblemMat: markShared(
      new THREE.MeshStandardMaterial({
        map: emblemTex,
        emissiveMap: emblemTex,
        emissive: 0xee66ff,
        emissiveIntensity: 1.62,
        color: 0x240430,
        roughness: 0.18,
        metalness: 0.08,
      })
    ),
  };
  cachedBazookaMats = mats;
  return mats;
}

/**
 * Circular biomechanical joint / energy hub (purple ring, graphite drum, dark steel bezel, glowing magenta ring & core).
 */
export function createBazookaJointHub(
  radius: number,
  thickness: number,
  mats: BazookaMaterials,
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

    const outerPurpleRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.88, radius * 0.17, 8, 22),
      mats.purpleTech
    );
    outerPurpleRing.rotation.y = Math.PI / 2;
    outerPurpleRing.position.x = faceX;
    g.add(outerPurpleRing);

    const innerDark = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.70, radius * 0.70, thickness * 0.18, 18),
        mats.darkSteel
      )
    );
    innerDark.rotation.z = Math.PI / 2;
    innerDark.position.x = faceX * 0.95;
    g.add(innerDark);

    const magRing = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.50, radius * 0.11, 8, 18),
        mats.magentaHot
      )
    );
    magRing.rotation.y = Math.PI / 2;
    magRing.position.x = faceX + dir * radius * 0.04;
    g.add(magRing);

    const magFilament = noOutline(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.50, radius * 0.045, 8, 18),
        mats.magentaFilament
      )
    );
    magFilament.rotation.y = Math.PI / 2;
    magFilament.position.x = faceX + dir * radius * 0.075;
    g.add(magFilament);

    const centerDisc = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.28, radius * 0.28, radius * 0.12, 14),
        mats.magentaGlow
      )
    );
    centerDisc.rotation.z = Math.PI / 2;
    centerDisc.position.x = faceX + dir * radius * 0.04;
    g.add(centerDisc);

    const hubHalo = noOutline(
      new THREE.Mesh(new THREE.CircleGeometry(radius * 0.78, 18), mats.magentaHalo)
    );
    hubHalo.rotation.y = dir * (Math.PI / 2);
    hubHalo.position.x = faceX + dir * radius * 0.11;
    g.add(hubHalo);
  }

  return g;
}

/**
 * Internal Retractable Throat Plasma Cannon ('internalCannon')
 * Modeled directly after the reference plasma cannon unit:
 * - Rear dark steel housing + glowing magenta indicator panels + purple clamp collar
 * - Top slotted dark/gold rail-mount handle
 * - Translucent outer plasma sleeve + glowing magenta segmented core ('bazookaCannonEnergy')
 * - Twin dark steel longitudinal tension rods
 * - Flared circular front emitter with purple outer ring, yellow-gold bezel, dark chamfered bore & glowing magenta lens
 * Oriented to fire forward along -Z when extended out of Bazooka's wide open mouth.
 */
export function buildBazookaCannonAssembly(mats: BazookaMaterials): THREE.Group {
  const cannon = new THREE.Group();
  cannon.name = 'internalCannon';

  // 1. Rear breech housing + purple collar + side indicator vents
  const rearHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.040, 0.055, 18),
    mats.graphite
  );
  rearHousing.rotation.x = Math.PI / 2;
  rearHousing.position.set(0, 0, 0.088);
  cannon.add(rearHousing);

  const rearCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.040, 0.018, 16),
    mats.darkSteel
  );
  rearCap.rotation.x = Math.PI / 2;
  rearCap.position.set(0, 0, 0.122);
  cannon.add(rearCap);

  const rearGoldBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.014, 18),
    mats.goldTrim
  );
  rearGoldBand.rotation.x = Math.PI / 2;
  rearGoldBand.position.set(0, 0, 0.068);
  cannon.add(rearGoldBand);

  const rearPurpleCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.050, 0.048, 0.022, 18),
    mats.purpleTech
  );
  rearPurpleCollar.rotation.x = Math.PI / 2;
  rearPurpleCollar.position.set(0, 0, 0.048);
  cannon.add(rearPurpleCollar);

  // Side mounting lug blocks with glowing magenta indicator slits
  for (const s of [-1, 1]) {
    const sideBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.036, 0.044),
      mats.graphite
    );
    sideBlock.position.set(s * 0.046, 0, 0.066);
    cannon.add(sideBlock);

    const sideVent = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.026), mats.magentaHot)
    );
    sideVent.name = 'bazookaCannonEnergy';
    sideVent.position.set(s * 0.055, 0, 0.066);
    cannon.add(sideVent);

    const sideVentFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.009, 0.018), mats.magentaFilament)
    );
    sideVentFilament.name = 'bazookaCannonEnergy';
    sideVentFilament.position.set(s * 0.058, 0, 0.066);
    cannon.add(sideVentFilament);
  }

  // 2. Central Plasma Containment Chamber (glowing ribbed core + inner filament + translucent outer sleeve + tension rods)
  const coreTube = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.029, 0.029, 0.092, 18),
      mats.magentaHot
    )
  );
  coreTube.name = 'bazookaCannonEnergy';
  coreTube.rotation.x = Math.PI / 2;
  coreTube.position.set(0, 0, -0.005);
  cannon.add(coreTube);

  const coreFilament = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.094, 14),
      mats.magentaFilament
    )
  );
  coreFilament.name = 'bazookaCannonEnergy';
  coreFilament.rotation.x = Math.PI / 2;
  coreFilament.position.set(0, 0, -0.005);
  cannon.add(coreFilament);

  // Inner glowing plasma stabilizer rings along core
  for (let r = 0; r < 3; r++) {
    const rz = 0.024 - r * 0.028;
    const energyRing = noOutline(
      new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.006, 8, 18), mats.magentaHot)
    );
    energyRing.name = 'bazookaCannonEnergy';
    energyRing.position.set(0, 0, rz);
    cannon.add(energyRing);

    const ringHalo = noOutline(
      new THREE.Mesh(new THREE.RingGeometry(0.022, 0.044, 18), mats.magentaHalo)
    );
    ringHalo.position.set(0, 0, rz);
    cannon.add(ringHalo);

    // Structural dark/purple cage collar ribs
    const cageRib = new THREE.Mesh(
      new THREE.TorusGeometry(0.044, 0.0045, 8, 18),
      r === 1 ? mats.purpleDark : mats.darkSteel
    );
    cageRib.position.set(0, 0, rz);
    cannon.add(cageRib);
  }

  const outerGlassSleeve = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.041, 0.088, 18, 1, true),
      mats.chamberGlass
    )
  );
  outerGlassSleeve.rotation.x = Math.PI / 2;
  outerGlassSleeve.position.set(0, 0, -0.005);
  cannon.add(outerGlassSleeve);

  // Longitudinal upper/lower & lateral guide rods framing the glowing chamber
  for (const [rx, ry] of [[-0.044, 0.014], [0.044, 0.014], [-0.044, -0.014], [0.044, -0.014]]) {
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.098, 8),
      mats.silverSteel
    );
    rod.rotation.x = Math.PI / 2;
    rod.position.set(rx, ry, -0.004);
    cannon.add(rod);
  }

  // 3. Top Rail Handle / Slide Cradle
  for (const tz of [0.036, -0.044]) {
    const riser = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.024, 0.016),
      mats.graphite
    );
    riser.position.set(0, 0.048, tz);
    cannon.add(riser);
  }
  const topHandleBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.012, 0.096),
    mats.goldTrim
  );
  topHandleBar.position.set(0, 0.062, -0.004);
  cannon.add(topHandleBar);

  // 4. Front Flared Circular Emitter Muzzle (purple + gold beveled bezel + deep chamfer + glowing magenta core)
  const emitterCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.060, 0.048, 0.038, 22),
    mats.purpleTech
  );
  emitterCollar.rotation.x = Math.PI / 2;
  emitterCollar.position.set(0, 0, -0.068);
  cannon.add(emitterCollar);

  const emitterGoldRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.009, 10, 24),
    mats.goldTrim
  );
  emitterGoldRim.position.set(0, 0, -0.086);
  cannon.add(emitterGoldRim);

  // Dark inner chamfered muzzle throat
  const muzzleBore = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.032, 0.028, 20),
      mats.darkSteel
    )
  );
  muzzleBore.rotation.x = Math.PI / 2;
  muzzleBore.position.set(0, 0, -0.076);
  cannon.add(muzzleBore);

  // Inner concentric metallic focusing ring
  const innerFocusRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0045, 8, 20), mats.silverSteel)
  );
  innerFocusRing.position.set(0, 0, -0.088);
  cannon.add(innerFocusRing);

  // Glowing magenta plasma emitter core + bright filament + additive halo disc
  const muzzleEnergyRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0055, 8, 20), mats.magentaHot)
  );
  muzzleEnergyRing.name = 'bazookaCannonEnergy';
  muzzleEnergyRing.position.set(0, 0, -0.087);
  cannon.add(muzzleEnergyRing);

  const muzzleLens = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), mats.magentaHot)
  );
  muzzleLens.name = 'bazookaCannonEnergy';
  muzzleLens.scale.set(1, 1, 0.45);
  muzzleLens.position.set(0, 0, -0.082);
  cannon.add(muzzleLens);

  const muzzleFilament = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.015, 12, 10), mats.magentaFilament)
  );
  muzzleFilament.name = 'bazookaCannonEnergy';
  muzzleFilament.scale.set(1, 1, 0.45);
  muzzleFilament.position.set(0, 0, -0.088);
  cannon.add(muzzleFilament);

  const muzzleHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.048, 20), mats.magentaHalo)
  );
  muzzleHalo.position.set(0, 0, -0.095);
  muzzleHalo.rotation.y = Math.PI;
  cannon.add(muzzleHalo);

  return cannon;
}

/**
 * Terrestrial Fighting Toad Toe (short, rounded, articulated—NO tree-frog suction cups).
 */
function buildToadToe(
  width: number,
  length: number,
  mats: BazookaMaterials
): THREE.Group {
  const toe = new THREE.Group();

  // Green muscular phalanx knuckle
  const knuckle = new THREE.Mesh(
    new THREE.CapsuleGeometry(width * 0.44, length * 0.44, 6, 10),
    mats.greenMain
  );
  knuckle.rotation.x = Math.PI / 2;
  knuckle.scale.set(1.06, 0.92, 0.85);
  knuckle.position.set(0, width * 0.44, -length * 0.30);
  toe.add(knuckle);

  // Joint seam collar
  const seam = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.45, width * 0.45, 0.006, 10),
    mats.greenDark
  );
  seam.rotation.x = Math.PI / 2;
  seam.position.set(0, width * 0.42, -length * 0.56);
  toe.add(seam);

  // Rounded cream-white terrestrial toad claw/toe tip (blunt & sturdy, zero suction pad)
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(width * 0.46, 12, 10),
    mats.creamBelly
  );
  tip.scale.set(1.04, 0.86, 1.18);
  tip.position.set(0, width * 0.40, -length * 0.74);
  toe.add(tip);

  return toe;
}

/**
 * Heavy Muscular Terrestrial Toad Leg with articulated Upper, Lower ('...Lower'), and Foot ('...Foot') pivots.
 * Grounded cleanly at world y = 0 when mounted at `hipHeight`.
 */
export function buildBazookaLeg(opts: {
  sideSign: number;
  isFront: boolean;
  hipHeight: number;
  legPrefix: string;
  mats: BazookaMaterials;
}): THREE.Group {
  const { sideSign, isFront, hipHeight, legPrefix, mats } = opts;
  const leg = new THREE.Group();
  leg.name = `${legPrefix}Leg`;

  // 1. Hip / Shoulder Circular Joint Hub & Upper Muscular Limb
  const hubRadius = isFront ? 0.044 : 0.056;
  const hub = createBazookaJointHub(hubRadius, isFront ? 0.054 : 0.066, mats, false);
  hub.position.set(sideSign * 0.008, 0.004, 0);
  leg.add(hub);

  if (isFront) {
    // Muscular green upper arm angled smoothly outward & down
    const shoulderCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 16, 14),
      mats.greenMain
    );
    shoulderCap.scale.set(0.92, 1.04, 1.04);
    shoulderCap.position.set(sideSign * 0.014, 0.008, -0.006);
    leg.add(shoulderCap);

    // Cream-white upper bicep outer shield (flush outside shoulderCap)
    const upperShield = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.032, 0.026], [0.032, 0.026], [0.026, -0.024], [-0.026, -0.024]],
        0.018,
        0.005
      ),
      mats.creamBelly
    );
    upperShield.rotation.y = sideSign * (Math.PI / 2 - 0.14);
    upperShield.position.set(sideSign * 0.052, -0.016, -0.008);
    leg.add(upperShield);

    const upperCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.042, 0.072, 14),
      mats.graphite
    );
    upperCore.position.set(sideSign * 0.018, -0.036, -0.008);
    upperCore.rotation.z = -sideSign * 0.16;
    leg.add(upperCore);
  } else {
    // Massive folded muscular toad thigh (clean profile without sphere-vs-plate z-fighting)
    const thighShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.090, 20, 16),
      mats.greenMain
    );
    thighShell.scale.set(0.76, 1.06, 1.18);
    thighShell.position.set(sideSign * 0.008, -0.006, -0.018);
    thighShell.rotation.x = 0.24;
    leg.add(thighShell);

    // Purple upper thigh armor trim crest seated cleanly on upper-outer thigh contour
    const thighTrim = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.036, 0.018], [0.036, 0.018], [0.028, -0.015], [-0.028, -0.015]],
        0.014,
        0.004
      ),
      mats.purpleTech
    );
    thighTrim.rotation.set(-0.22, sideSign * (Math.PI / 2), -sideSign * 0.36);
    thighTrim.position.set(sideSign * 0.042, 0.068, -0.004);
    leg.add(thighTrim);

    // Cream-white beveled outer thigh armor plate seated cleanly proud of thighShell outer surface (0.076)
    const thighPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.038, 0.023], [0.038, 0.023], [0.030, -0.022], [-0.030, -0.022]],
        0.014,
        0.004
      ),
      mats.creamBelly
    );
    thighPlate.rotation.set(0.06, sideSign * (Math.PI / 2 - 0.14), 0);
    thighPlate.position.set(sideSign * 0.070, -0.006, -0.016);
    leg.add(thighPlate);

    // Prominent forward-outer hind knee armor pod framing a square glowing neon-violet LED screen (signature reference detail!)
    const hindPodYaw = sideSign * 0.48;
    const hindPodPosX = sideSign * 0.044;
    const hindPodPosY = -0.044;
    const hindPodPosZ = -0.068;

    const hindPodShell = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.026, 0.022], [0.026, 0.022], [0.022, -0.020], [-0.022, -0.020]],
        0.020,
        0.005
      ),
      mats.greenLight
    );
    hindPodShell.rotation.set(-0.08, hindPodYaw, 0);
    hindPodShell.position.set(hindPodPosX, hindPodPosY, hindPodPosZ);
    leg.add(hindPodShell);

    const hDirX = -Math.sin(hindPodYaw);
    const hDirZ = -Math.cos(hindPodYaw);
    const hindPodBezel = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.026, 0.012), mats.darkSteel)
    );
    hindPodBezel.rotation.set(-0.08, hindPodYaw, 0);
    hindPodBezel.position.set(
      hindPodPosX + hDirX * 0.010,
      hindPodPosY,
      hindPodPosZ + hDirZ * 0.010
    );
    leg.add(hindPodBezel);

    const hindPodLed = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.008), mats.magentaHot)
    );
    hindPodLed.rotation.set(-0.08, hindPodYaw, 0);
    hindPodLed.position.set(
      hindPodPosX + hDirX * 0.014,
      hindPodPosY,
      hindPodPosZ + hDirZ * 0.014
    );
    leg.add(hindPodLed);

    const hindPodFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, 0.006), mats.magentaFilament)
    );
    hindPodFilament.rotation.set(-0.08, hindPodYaw, 0);
    hindPodFilament.position.set(
      hindPodPosX + hDirX * 0.016,
      hindPodPosY,
      hindPodPosZ + hDirZ * 0.016
    );
    leg.add(hindPodFilament);

    const hindPodHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.032), mats.magentaHalo)
    );
    hindPodHalo.rotation.set(-0.08, hindPodYaw + Math.PI, 0);
    hindPodHalo.position.set(
      hindPodPosX + hDirX * 0.020,
      hindPodPosY,
      hindPodPosZ + hDirZ * 0.020
    );
    leg.add(hindPodHalo);
  }

  // 2. Articulated Elbow / Knee Pivot ('${legPrefix}Lower')
  const kneeY = isFront ? -0.068 : -0.074;
  const kneeZ = isFront ? -0.014 : -0.042;
  const lower = new THREE.Group();
  lower.name = `${legPrefix}Lower`;
  lower.position.set(sideSign * 0.022, kneeY, kneeZ);
  leg.add(lower);

  const kneeHub = createBazookaJointHub(isFront ? 0.036 : 0.042, 0.050, mats, false);
  kneeHub.position.set(sideSign * 0.022, 0.008, 0.004);
  lower.add(kneeHub);

  // Muscular green elbow/knee cap filling joint seam seamlessly
  const kneeMuscleCap = new THREE.Mesh(
    new THREE.SphereGeometry(isFront ? 0.046 : 0.052, 14, 12),
    mats.greenMain
  );
  kneeMuscleCap.scale.set(0.92, 0.96, 1.0);
  kneeMuscleCap.position.set(0, 0.006, isFront ? -0.002 : 0.004);
  lower.add(kneeMuscleCap);

  // Muscular green forearm / lower shin
  const forearm = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFront ? 0.046 : 0.050, 0.054, 8, 14),
    mats.greenMain
  );
  forearm.position.set(0, -0.038, isFront ? -0.008 : 0.014);
  forearm.rotation.x = isFront ? 0.14 : -0.32;
  lower.add(forearm);

  // Cream-white beveled forearm / knee gauntlet shield seated proudly outside green capsule without clipping
  const guardYaw = sideSign * (Math.PI / 2 - 0.38);
  const guardPosX = sideSign * (isFront ? 0.042 : 0.045);
  const guardPosY = -0.034;
  const guardPosZ = isFront ? -0.014 : 0.004;

  const foreGuard = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.026, 0.022], [0.026, 0.022], [0.020, -0.019], [-0.020, -0.019]],
      0.012,
      0.004
    ),
    mats.creamBelly
  );
  foreGuard.rotation.y = guardYaw;
  foreGuard.position.set(guardPosX, guardPosY, guardPosZ);
  lower.add(foreGuard);

  // Glowing magenta energy vent slot cleanly recessed onto outer forearm / knee shield
  const ventDirX = Math.sin(guardYaw);
  const ventDirZ = Math.cos(guardYaw);
  const ventDark = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.020, 0.012), mats.darkSteel)
  );
  ventDark.rotation.y = guardYaw;
  ventDark.position.set(
    guardPosX + ventDirX * 0.008,
    guardPosY,
    guardPosZ + ventDirZ * 0.008
  );
  lower.add(ventDark);

  const ventGlow = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.013, 0.009), mats.magentaHot)
  );
  ventGlow.rotation.y = guardYaw;
  ventGlow.position.set(
    guardPosX + ventDirX * 0.011,
    guardPosY,
    guardPosZ + ventDirZ * 0.011
  );
  lower.add(ventGlow);

  const ventFilament = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.006), mats.magentaFilament)
  );
  ventFilament.rotation.y = guardYaw;
  ventFilament.position.set(
    guardPosX + ventDirX * 0.0135,
    guardPosY,
    guardPosZ + ventDirZ * 0.0135
  );
  lower.add(ventFilament);

  const ventHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.024), mats.magentaHalo)
  );
  ventHalo.rotation.y = guardYaw;
  ventHalo.position.set(
    guardPosX + ventDirX * 0.017,
    guardPosY,
    guardPosZ + ventDirZ * 0.017
  );
  lower.add(ventHalo);

  // Purple technological wrist / ankle collar cuff + cream trim ring
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(isFront ? 0.044 : 0.046, 0.013, 8, 16),
    mats.purpleTech
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, -0.072, isFront ? -0.014 : 0.022);
  lower.add(cuff);

  const cuffTrim = new THREE.Mesh(
    new THREE.TorusGeometry(isFront ? 0.047 : 0.049, 0.005, 8, 16),
    mats.creamBelly
  );
  cuffTrim.rotation.x = Math.PI / 2;
  cuffTrim.position.set(0, -0.064, isFront ? -0.014 : 0.022);
  lower.add(cuffTrim);

  // 3. Broad Grounded Terrestrial Toad Foot ('${legPrefix}Foot') flush at world y = 0 (-hipHeight)
  const foot = new THREE.Group();
  foot.name = `${legPrefix}Foot`;
  foot.position.set(0, -(hipHeight + kneeY), isFront ? -0.018 : 0.032);
  lower.add(foot);

  const footW = isFront ? 0.146 : 0.156;
  const footL = isFront ? 0.118 : 0.132;

  // Heavy dark rubber tread grip sole strictly at y = 0..0.016
  const sole = new THREE.Mesh(
    new THREE.CylinderGeometry(footW * 0.44, footW * 0.48, 0.016, 16),
    mats.rubberSole
  );
  sole.scale.set(1, 1, footL / footW);
  sole.position.set(0, 0.008, 0.010);
  foot.add(sole);

  // Green padded frog foot instep dome + thick front knuckle bridge
  const instep = new THREE.Mesh(
    new THREE.SphereGeometry(footW * 0.48, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.greenMain
  );
  instep.scale.set(1.0, 0.62, (footL / footW) * 1.04);
  instep.position.set(0, 0.014, 0.006);
  foot.add(instep);

  // Purple rear heel brace plate
  const heelBrace = new THREE.Mesh(
    new THREE.BoxGeometry(footW * 0.56, 0.024, 0.024),
    mats.purpleTech
  );
  heelBrace.position.set(0, 0.026, footL * 0.34);
  foot.add(heelBrace);

  // 4 thick short articulated terrestrial toad toes (NO suction pads)
  const toeCount = 4;
  const spreadSpan = footW * 0.66;
  const toeW = isFront ? 0.036 : 0.038;
  const toeLen = isFront ? 0.068 : 0.074;

  for (let i = 0; i < toeCount; i++) {
    const frac = i / (toeCount - 1) - 0.5;
    const tx = frac * spreadSpan;
    const fanYaw = -frac * 0.54 + sideSign * 0.08;
    const tz = -footL * 0.24 - (1 - Math.abs(frac) * 1.4) * 0.012;

    const toe = buildToadToe(toeW, toeLen, mats);
    toe.position.set(tx, 0.004, tz);
    toe.rotation.y = fanYaw;
    foot.add(toe);
  }

  return leg;
}

/**
 * Permanent Rear Technological Pilot Seat ('pilotSeat')
 * - Seat cushion top sits strictly at local y = +0.016
 * - Purple & graphite beveled mounting base on rear torso
 * - Dark cushioned segmented seat + 4 backrest ribs
 * - Warm yellow-gold side armrests & upper safety rails + purple corner shoulder joints
 * - Lime-green upper headrest hood housing the glowing magenta Frog-Face Emblem!
 */
export function buildBazookaPilotSeat(mats: BazookaMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pilotSeat';

  // 1. Structural Mounting Platform (graphite + purple beveled armor rim)
  const baseBlock = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.126, 0.112], [0.126, 0.112], [0.112, -0.106], [-0.112, -0.106]],
      0.034,
      0.007
    ),
    mats.graphite
  );
  baseBlock.rotation.x = -Math.PI / 2;
  baseBlock.position.set(0, -0.020, 0.006);
  g.add(baseBlock);

  const basePurpleTrim = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.132, 0.098], [0.132, 0.098], [0.118, -0.096], [-0.118, -0.096]],
      0.014,
      0.004
    ),
    mats.purpleTech
  );
  basePurpleTrim.rotation.x = -Math.PI / 2;
  basePurpleTrim.position.set(0, -0.008, 0.006);
  g.add(basePurpleTrim);

  // 2. Dark Cushioned Seat (top strictly at y = +0.016)
  const cushion = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.098, 0.088], [0.098, 0.088], [0.088, -0.088], [-0.088, -0.088]],
      0.022,
      0.006
    ),
    mats.seatLeather
  );
  cushion.rotation.x = -Math.PI / 2;
  cushion.position.set(0, 0.005, 0.004);
  g.add(cushion);

  const cushionPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.144, 0.012, 0.132),
    mats.seatPad
  );
  cushionPad.position.set(0, 0.010, 0.0);
  g.add(cushionPad);

  // 3. Backrest + Lime-Green Headrest Hood with Glowing Magenta Frog Emblem
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.012, 0.090);
  backrestGroup.rotation.x = -0.12;
  g.add(backrestGroup);

  const backrestBody = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.094, -0.096],
        [0.094, -0.096],
        [0.088, 0.056],
        [0.068, 0.108],
        [-0.068, 0.108],
        [-0.088, 0.056],
      ],
      0.032,
      0.006
    ),
    mats.graphite
  );
  backrestBody.position.set(0, 0.104, 0.012);
  backrestGroup.add(backrestBody);

  // 4 cushioned horizontal backrest ribs
  for (let row = 0; row < 4; row++) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.142 - row * 0.005, 0.024, 0.020),
      mats.seatPad
    );
    pad.position.set(0, 0.024 + row * 0.028, -0.006);
    backrestGroup.add(pad);
  }

  // Lime-green headrest armor cowl framing the frog emblem panel
  const headrestHood = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.072, -0.044], [0.072, -0.044], [0.056, 0.042], [-0.056, 0.042]],
      0.038,
      0.007
    ),
    mats.greenLight
  );
  headrestHood.position.set(0, 0.184, 0.010);
  backrestGroup.add(headrestHood);

  // Dark recessed emblem faceplate + glowing magenta frog-face emblem proudly proud of headrestHood (-0.016..+0.036)
  const emblemBacking = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.066, 0.060), mats.darkSteel)
  );
  emblemBacking.position.set(0, 0.182, 0.010);
  backrestGroup.add(emblemBacking);

  const emblemFront = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.058), mats.frogEmblemMat)
  );
  emblemFront.position.set(0, 0.182, -0.0215);
  emblemFront.rotation.y = Math.PI;
  backrestGroup.add(emblemFront);

  const emblemFrontHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.098, 0.074), mats.magentaHalo)
  );
  emblemFrontHalo.position.set(0, 0.182, -0.0235);
  emblemFrontHalo.rotation.y = Math.PI;
  backrestGroup.add(emblemFrontHalo);

  const emblemBack = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.058), mats.frogEmblemMat)
  );
  emblemBack.position.set(0, 0.182, 0.0415);
  backrestGroup.add(emblemBack);

  const emblemBackHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.098, 0.074), mats.magentaHalo)
  );
  emblemBackHalo.position.set(0, 0.182, 0.0435);
  backrestGroup.add(emblemBackHalo);

  // Purple + Yellow-Gold Side Safety Brackets & Armrest Rails (matching reference!)
  for (const s of [-1, 1]) {
    // Purple rear corner shoulder wing bracket
    const shoulderBracket = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.024, 0.038], [0.024, 0.038], [0.020, -0.038], [-0.020, -0.038]],
        0.042,
        0.006
      ),
      mats.purpleTech
    );
    shoulderBracket.position.set(s * 0.114, 0.146, 0.014);
    shoulderBracket.rotation.z = s * 0.14;
    backrestGroup.add(shoulderBracket);

    // Warm yellow-gold cheek frame flanking headrest
    const goldSideBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.020, 0.112, 0.032),
      mats.goldTrim
    );
    goldSideBar.position.set(s * 0.088, 0.142, 0.012);
    goldSideBar.rotation.z = s * 0.16;
    backrestGroup.add(goldSideBar);

    // Lower graphite side column
    const sideCol = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.112, 0.034),
      mats.graphite
    );
    sideCol.position.set(s * 0.106, 0.056, 0.014);
    backrestGroup.add(sideCol);
  }

  // 4. Side Armrests with Warm Yellow-Gold Tubular Rails + Front Grab Posts
  for (const s of [-1, 1]) {
    const armBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.058, 0.042),
      mats.purpleDark
    );
    armBase.position.set(s * 0.112, 0.024, 0.052);
    g.add(armBase);

    const armTopRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.148, 10),
      mats.goldTrim
    );
    armTopRail.rotation.x = Math.PI / 2;
    armTopRail.position.set(s * 0.112, 0.072, 0.004);
    g.add(armTopRail);

    const armFrontDrop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.012, 0.074, 10),
      mats.goldTrim
    );
    armFrontDrop.position.set(s * 0.112, 0.038, -0.068);
    g.add(armFrontDrop);

    const armKnee = new THREE.Mesh(
      new THREE.SphereGeometry(0.013, 8, 8),
      mats.goldTrim
    );
    armKnee.position.set(s * 0.112, 0.072, -0.068);
    g.add(armKnee);

    const armAnchor = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.026, 0.028),
      mats.graphite
    );
    armAnchor.position.set(s * 0.112, 0.002, -0.068);
    g.add(armAnchor);
  }

  return g;
}
