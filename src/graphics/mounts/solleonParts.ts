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
  getSolleonEmblemTexture,
  getSolleonSolarGradientTexture,
} from '../textures/mountTextures';

export interface SolleonMaterials {
  whiteArmor: THREE.MeshStandardMaterial;
  whiteSoft: THREE.MeshStandardMaterial;
  goldMain: THREE.MeshStandardMaterial;
  goldBright: THREE.MeshStandardMaterial;
  amberDeep: THREE.MeshStandardMaterial;
  maneSolarMat: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  silverSteel: THREE.MeshStandardMaterial;
  ivoryFang: THREE.MeshStandardMaterial;
  rubberPad: THREE.MeshStandardMaterial;
  seatLeather: THREE.MeshStandardMaterial;
  seatPad: THREE.MeshStandardMaterial;
  eyeSolar: THREE.MeshStandardMaterial;
  eyeCoreSolar: THREE.MeshStandardMaterial;
  solarGlow: THREE.MeshStandardMaterial;
  solarHot: THREE.MeshStandardMaterial;
  solarFilament: THREE.MeshStandardMaterial;
  solarHalo: THREE.MeshBasicMaterial;
  solarEmblemMat: THREE.MeshStandardMaterial;
}

let cachedSolleonMats: SolleonMaterials | null = null;

function markShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function noOutline(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.noOutline = true;
  return mesh;
}

export function getSolleonMaterials(): SolleonMaterials {
  if (cachedSolleonMats) return cachedSolleonMats;

  const armorNorm = getMountArmorNormalTex();
  const armorRough = getMountArmorRoughnessTex();
  const solarGradTex = getSolleonSolarGradientTexture();
  const emblemTex = getSolleonEmblemTexture();

  const mats: SolleonMaterials = {
    whiteArmor: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xe6edf6,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: armorRough,
        roughness: 0.20,
        metalness: 0.24,
      })
    ),
    whiteSoft: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xd0d9e6,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: armorRough,
        roughness: 0.24,
        metalness: 0.20,
      })
    ),
    goldMain: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xf7a510,
        emissive: 0xd97706,
        emissiveIntensity: 0.20,
        roughness: 0.16,
        metalness: 0.72,
      })
    ),
    goldBright: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xffd026,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.30,
        roughness: 0.14,
        metalness: 0.62,
      })
    ),
    amberDeep: markShared(
      createStylizedMaterial('chrome_gold', {
        color: 0xdc5f02,
        emissive: 0xb45309,
        emissiveIntensity: 0.22,
        roughness: 0.20,
        metalness: 0.72,
      })
    ),
    maneSolarMat: markShared(
      new THREE.MeshStandardMaterial({
        map: solarGradTex,
        emissiveMap: solarGradTex,
        color: 0xffb347,
        emissive: 0xf97316,
        emissiveIntensity: 0.88,
        roughness: 0.16,
        metalness: 0.24,
      })
    ),
    graphite: markShared(
      createStylizedMaterial('metal', {
        color: 0x1a212e,
        roughnessMap: armorRough,
        roughness: 0.34,
        metalness: 0.72,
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
        color: 0xa2b1c6,
        roughness: 0.20,
        metalness: 0.84,
      })
    ),
    ivoryFang: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xf5efe2,
        roughness: 0.22,
        metalness: 0.08,
      })
    ),
    rubberPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x141923,
        map: getMountTreadTex(),
        roughness: 0.80,
        metalness: 0.14,
      })
    ),
    seatLeather: markShared(
      createStylizedMaterial('matte', {
        color: 0x191e29,
        roughness: 0.48,
        metalness: 0.12,
      })
    ),
    seatPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x283040,
        roughness: 0.56,
        metalness: 0.10,
      })
    ),
    eyeSolar: markShared(createLedMaterial(0x6b1d00, 0xff6a00, 1.38)),
    eyeCoreSolar: markShared(createLedMaterial(0x7c2d12, 0xfbbf24, 1.64)),
    solarGlow: markShared(createLedMaterial(0x661a00, 0xf97316, 1.32)),
    solarHot: markShared(createLedMaterial(0x7c2d12, 0xf59e0b, 1.52)),
    solarFilament: markShared(createLedMaterial(0x9a3412, 0xfde047, 1.78)),
    solarHalo: markShared(createLedHaloMaterial(0xff9900, 0.28)),
    solarEmblemMat: markShared(
      new THREE.MeshStandardMaterial({
        map: emblemTex,
        emissiveMap: emblemTex,
        emissive: 0xffc81a,
        emissiveIntensity: 1.62,
        color: 0x261400,
        roughness: 0.18,
        metalness: 0.08,
      })
    ),
  };

  cachedSolleonMats = mats;
  return mats;
}

/**
 * Faceted 3D metallic solar mane ray / flame petal geometry with sharp central ridge,
 * chamfered edges, socket base, tapered pointed apex, and graceful backward sweep.
 */
export function createSolarBladeGeom(
  width: number,
  length: number,
  thickness: number,
  sweepZ = 0.035,
  bendX = 0.0
): THREE.BufferGeometry {
  const stations = [
    { t: 0.0, w: width * 0.62, th: thickness * 0.72 },
    { t: 0.22, w: width * 1.00, th: thickness * 1.00 },
    { t: 0.52, w: width * 0.82, th: thickness * 0.76 },
    { t: 0.78, w: width * 0.44, th: thickness * 0.44 },
    { t: 0.94, w: width * 0.14, th: thickness * 0.18 },
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const y = st.t * length;
    const zOff = Math.pow(st.t, 1.45) * sweepZ;
    const xOff = Math.sin(st.t * Math.PI * 0.7) * bendX;
    const hw = st.w * 0.5;
    const ht = st.th * 0.5;

    // 4-point diamond cross-section: right edge, front ridge, left edge, rear ridge
    positions.push(
      xOff + hw, y, zOff,
      xOff, y, zOff + ht,
      xOff - hw, y, zOff,
      xOff, y, zOff - ht
    );
    uvs.push(
      0.0, st.t,
      0.25, st.t,
      0.5, st.t,
      0.75, st.t
    );
  }

  // Apex vertex at y = length
  const apexIdx = positions.length / 3;
  positions.push(bendX * 0.75, length, sweepZ);
  uvs.push(0.5, 1.0);

  // Base cap center
  const baseIdx = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0.5, 0.0);

  for (let i = 0; i < stations.length - 1; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      indices.push(r0 + k, r1 + kn, r1 + k);
      indices.push(r0 + k, r0 + kn, r1 + kn);
    }
  }

  const lastRow = (stations.length - 1) * 4;
  for (let k = 0; k < 4; k++) {
    const kn = (k + 1) % 4;
    indices.push(lastRow + k, lastRow + kn, apexIdx);
    indices.push(baseIdx, kn, k);
  }

  // Ensure positive signed volume (outward normals)
  let signedVol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;
    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const bx = positions[i1], by = positions[i1 + 1], bz = positions[i1 + 2];
    const cx = positions[i2], cy = positions[i2 + 1], cz = positions[i2 + 2];
    signedVol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (signedVol < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const tmp = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = tmp;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Circular mechanical solar joint hub (graphite drum, white/gold outer collar ring,
 * dark bezel, glowing solar-yellow inner ring & orb).
 */
export function createSolleonJointHub(
  radius: number,
  thickness: number,
  mats: SolleonMaterials,
  opts?: { ringMat?: THREE.Material; doubleSided?: boolean; glowCore?: boolean }
): THREE.Group {
  const g = new THREE.Group();
  const ringMat = opts?.ringMat ?? mats.goldMain;
  const doubleSided = opts?.doubleSided ?? false;
  const glowCore = opts?.glowCore ?? true;

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, thickness, 18),
    mats.graphite
  );
  drum.rotation.z = Math.PI / 2;
  g.add(drum);

  const sides = doubleSided ? [-1, 1] : [1];
  for (const dir of sides) {
    const faceX = dir * thickness * 0.5;

    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.86, radius * 0.16, 8, 22),
      ringMat
    );
    outerRing.rotation.y = Math.PI / 2;
    outerRing.position.x = faceX;
    g.add(outerRing);

    const innerDark = noOutline(
      new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, thickness * 0.16, 18),
        mats.darkSteel
      )
    );
    innerDark.rotation.z = Math.PI / 2;
    innerDark.position.x = faceX * 0.95;
    g.add(innerDark);

    if (glowCore) {
      const glowDisc = noOutline(
        new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, radius * 0.12, 16),
          mats.solarGlow
        )
      );
      glowDisc.name = 'solleonSolarEnergy';
      glowDisc.rotation.z = Math.PI / 2;
      glowDisc.position.x = faceX + dir * radius * 0.04;
      g.add(glowDisc);

      const coreRing = noOutline(
        new THREE.Mesh(
          new THREE.TorusGeometry(radius * 0.46, radius * 0.08, 8, 18),
          mats.solarHot
        )
      );
      coreRing.name = 'solleonSolarEnergy';
      coreRing.rotation.y = Math.PI / 2;
      coreRing.position.x = faceX + dir * radius * 0.06;
      g.add(coreRing);

      const coreFilament = noOutline(
        new THREE.Mesh(
          new THREE.TorusGeometry(radius * 0.46, radius * 0.036, 8, 18),
          mats.solarFilament
        )
      );
      coreFilament.name = 'solleonSolarEnergy';
      coreFilament.rotation.y = Math.PI / 2;
      coreFilament.position.x = faceX + dir * radius * 0.09;
      g.add(coreFilament);

      const hubHalo = noOutline(
        new THREE.Mesh(new THREE.CircleGeometry(radius * 0.80, 18), mats.solarHalo)
      );
      hubHalo.rotation.y = dir * (Math.PI / 2);
      hubHalo.position.x = faceX + dir * radius * 0.12;
      g.add(hubHalo);
    }
  }

  return g;
}

/**
 * Circular Chest Solar Core Reactor ('chestCore')
 * Deep dark bezel -> white outer collar -> 8 sculpted radial golden sun rays ->
 * enameled gold ring -> blazing solar yellow orb & inner corona.
 */
export function buildSolleonChestCore(mats: SolleonMaterials): THREE.Group {
  const core = new THREE.Group();
  core.name = 'chestCore';

  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.088, 0.094, 0.032, 22),
    mats.darkSteel
  );
  housing.rotation.x = Math.PI / 2;
  core.add(housing);

  // White sculpted armored bezel frame encircling the dark solar socket
  const whiteCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.084, 0.015, 10, 24),
    mats.whiteArmor
  );
  whiteCollar.position.z = -0.008;
  core.add(whiteCollar);

  const innerBezel = new THREE.Mesh(
    new THREE.TorusGeometry(0.064, 0.009, 8, 22),
    mats.goldMain
  );
  innerBezel.position.z = -0.015;
  core.add(innerBezel);

  // 8 crisp radial golden solar sunburst rays projecting outward onto the white collar
  const rayGeom = createSolarBladeGeom(0.026, 0.056, 0.013, 0.004, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ray = noOutline(
      new THREE.Mesh(rayGeom, i % 2 === 0 ? mats.solarHot : mats.maneSolarMat)
    );
    ray.name = 'solleonSolarEnergy';
    ray.position.set(Math.sin(a) * 0.048, Math.cos(a) * 0.048, -0.018);
    ray.rotation.order = 'ZYX';
    ray.rotation.set(-0.14, 0, -a);
    core.add(ray);
  }

  // Glowing solar ring + fiery orange-gold central sun sphere + filament + corona halo
  const solarRing = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 8, 22), mats.solarGlow)
  );
  solarRing.name = 'solleonSolarEnergy';
  solarRing.position.z = -0.020;
  core.add(solarRing);

  const sunOrb = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.038, 18, 14), mats.solarHot)
  );
  sunOrb.name = 'solleonSolarEnergy';
  sunOrb.scale.set(1, 1, 0.45);
  sunOrb.position.z = -0.019;
  core.add(sunOrb);

  const sunFilament = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.024, 14, 10), mats.solarFilament)
  );
  sunFilament.name = 'solleonSolarEnergy';
  sunFilament.scale.set(1, 1, 0.42);
  sunFilament.position.z = -0.024;
  core.add(sunFilament);

  const sunHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.088, 24), mats.solarHalo)
  );
  sunHalo.position.z = -0.030;
  sunHalo.rotation.y = Math.PI;
  core.add(sunHalo);

  return core;
}

/**
 * Multi-Layered Radial 3D Solar Mane ('mane')
 * - Internal dark graphite + gold support cradle collar
 * - 3 staggered radial tiers of sculpted faceted 3D metallic blades (NOT spikes or textured sphere!)
 * - Uses 'ZYX' Euler order with positive rotation.x so every radial blade sweeps outward AND backward (+Z)
 * - Framing crown, full layered cheek bursts, shorter pointed chin ruff keeping face, ears & chest core clear
 */
export function buildSolleonManeRig(mats: SolleonMaterials): THREE.Group {
  const mane = new THREE.Group();
  mane.name = 'mane';

  // Structural bronze-gold neck-skull anchor ring (concealed cleanly beneath blade tiers)
  const collarBase = noOutline(
    new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.020, 10, 24), mats.amberDeep)
  );
  collarBase.position.set(0, -0.002, 0.020);
  mane.add(collarBase);

  const collarGold = new THREE.Mesh(
    new THREE.TorusGeometry(0.090, 0.012, 8, 24),
    mats.goldMain
  );
  collarGold.position.set(0, 0.0, 0.012);
  mane.add(collarGold);

  // Subtle glowing inner solar energy root wedges tucked behind blade sockets
  const rootGlowGeom = createSolarBladeGeom(0.038, 0.080, 0.012, 0.012, 0);
  for (let i = 0; i < 12; i++) {
    const theta = (i / 12) * Math.PI * 2;
    const isLower = Math.abs(theta - Math.PI) < 0.7;
    if (isLower) continue;
    const glowWedge = noOutline(new THREE.Mesh(rootGlowGeom, mats.solarGlow));
    glowWedge.name = 'solleonSolarEnergy';
    glowWedge.position.set(Math.sin(theta) * 0.076, Math.cos(theta) * 0.076, 0.008);
    glowWedge.rotation.order = 'ZYX';
    glowWedge.rotation.set(0.30, 0, -theta);
    mane.add(glowWedge);
  }

  // TIER 1: Inner Facial Crest & Cheek/Chin Ruff (frames face & ears cleanly, never covers eyes/muzzle)
  const innerCrownGeom = createSolarBladeGeom(0.054, 0.130, 0.024, 0.026, 0);
  const chinRuffGeom = createSolarBladeGeom(0.044, 0.092, 0.018, 0.014, 0);

  const tier1Angles = [
    -2.72, -2.32, -1.92, -1.50, -1.06, -0.44, -0.18,
    0.18, 0.44, 1.06, 1.50, 1.92, 2.32, 2.72,
  ];
  for (let i = 0; i < tier1Angles.length; i++) {
    const theta = tier1Angles[i];
    const absT = Math.abs(theta);
    const isChinRuff = absT > 2.25;
    const geom = isChinRuff ? chinRuffGeom : innerCrownGeom;
    const blade = noOutline(new THREE.Mesh(geom, mats.maneSolarMat));
    blade.name = 'solleonSolarEnergy';
    const rx = isChinRuff ? 0.076 : 0.090;
    const ry = isChinRuff ? 0.074 : 0.086;
    blade.position.set(Math.sin(theta) * rx, Math.cos(theta) * ry - 0.004, isChinRuff ? -0.004 : 0.0);
    blade.rotation.order = 'ZYX';
    blade.rotation.set(isChinRuff ? 0.22 : 0.28, 0, -theta);
    mane.add(blade);
  }

  // Center forehead upper-crown ray
  const topCentralRay = noOutline(
    new THREE.Mesh(
      createSolarBladeGeom(0.052, 0.140, 0.024, 0.028, 0),
      mats.maneSolarMat
    )
  );
  topCentralRay.name = 'solleonSolarEnergy';
  topCentralRay.position.set(0, 0.094, 0.004);
  topCentralRay.rotation.order = 'ZYX';
  topCentralRay.rotation.set(0.32, 0, 0);
  mane.add(topCentralRay);

  // TIER 2: Mid Volumetric Sunburst Layer (broad overlapping rays sweeping cheeks, crown & temples)
  const midRayGeomA = createSolarBladeGeom(0.078, 0.194, 0.028, 0.040, 0.010);
  const midRayGeomB = createSolarBladeGeom(0.072, 0.182, 0.026, 0.036, -0.010);

  const tier2Count = 15;
  for (let i = 0; i < tier2Count; i++) {
    const frac = i / (tier2Count - 1) - 0.5; // -0.5 .. +0.5
    const theta = frac * Math.PI * 1.62;
    const lenScale = 1.0 - Math.abs(frac) * 0.20 + (i % 2 === 0 ? 0.06 : -0.04);
    const blade = noOutline(
      new THREE.Mesh(
        theta < 0 ? midRayGeomB : midRayGeomA,
        mats.maneSolarMat
      )
    );
    blade.name = 'solleonSolarEnergy';
    blade.scale.set(1.0, lenScale, 1.0);
    blade.position.set(Math.sin(theta) * 0.096, Math.cos(theta) * 0.094, 0.018);
    blade.rotation.order = 'ZYX';
    blade.rotation.set(0.42, 0, -theta);
    mane.add(blade);
  }

  // TIER 3: Outer Royal Solar Crown (sweeping luminous solar blades arching up & over shoulders)
  const outerCrownGeom = createSolarBladeGeom(0.090, 0.242, 0.032, 0.050, 0);
  const tier3Count = 13;
  for (let i = 0; i < tier3Count; i++) {
    const frac = i / (tier3Count - 1) - 0.5;
    const theta = frac * Math.PI * 1.48;
    const heightBoost = 1.04 - Math.abs(frac) * 0.16 + (i % 2 === 0 ? 0.05 : -0.03);
    const blade = noOutline(
      new THREE.Mesh(
        outerCrownGeom,
        i % 3 === 0 ? mats.maneSolarMat : mats.solarGlow
      )
    );
    blade.name = 'solleonSolarEnergy';
    blade.scale.set(1.0, heightBoost, 1.0);
    blade.position.set(Math.sin(theta) * 0.100, Math.cos(theta) * 0.098 + 0.008, 0.036);
    blade.rotation.order = 'ZYX';
    blade.rotation.set(0.54, 0, -theta);
    mane.add(blade);
  }

  // White swept cheek-flare blades framing the jawline into the golden mane (matching reference!)
  const whiteCheekBladeGeom = createSolarBladeGeom(0.036, 0.072, 0.018, 0.014, 0);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) {
      const cb = new THREE.Mesh(whiteCheekBladeGeom, mats.whiteArmor);
      const theta = s * (1.78 + k * 0.46);
      cb.position.set(Math.sin(theta) * 0.078, Math.cos(theta) * 0.064 - 0.010, -0.022 + k * 0.006);
      cb.rotation.order = 'ZYX';
      cb.rotation.set(0.24, 0, -theta);
      mane.add(cb);
    }
  }

  // Throat lower-chin collar transition (2 angled lower amber-gold crest blades framing chest core)
  for (const s of [-1, 1]) {
    const throatBlade = new THREE.Mesh(
      createSolarBladeGeom(0.050, 0.086, 0.020, 0.016, s * 0.008),
      mats.goldMain
    );
    throatBlade.position.set(s * 0.044, -0.072, 0.004);
    throatBlade.rotation.order = 'ZYX';
    throatBlade.rotation.set(0.24, 0, Math.PI - s * 0.42);
    mane.add(throatBlade);
  }

  return mane;
}

/**
 * 4-Toed Armored Lion Paw (grounded rubber pad at y = 0, white beveled instep dome,
 * 4 rounded sculpted white knuckles, curved metallic gold armored toe hoods).
 */
function buildLionPaw(width: number, length: number, mats: SolleonMaterials): THREE.Group {
  const foot = new THREE.Group();

  // Dark rubber tread pad strictly at y = 0..0.016
  const sole = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.44, width * 0.48, 0.016, 16),
    mats.rubberPad
  );
  sole.scale.set(1, 1, length / width);
  sole.position.set(0, 0.008, -0.008);
  foot.add(sole);

  // Broad white armored paw instep dome
  const instep = new THREE.Mesh(
    new THREE.SphereGeometry(width * 0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mats.whiteArmor
  );
  instep.scale.set(1.02, 0.70, (length / width) * 0.94);
  instep.position.set(0, 0.014, -0.004);
  foot.add(instep);

  // Golden heel & ankle cuff trim
  const heelPlate = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.52, 0.022, 0.024),
    mats.goldMain
  );
  heelPlate.position.set(0, 0.026, length * 0.34);
  foot.add(heelPlate);

  // 4 chunky feline toes: rounded white knuckle + curved golden armored toe hood
  const toeCount = 4;
  const span = width * 0.66;
  const toeW = width * 0.22;
  const toeL = length * 0.44;

  const goldHoodGeom = createBeveledPlateGeom(
    [[-toeW * 0.40, toeL * 0.30], [toeW * 0.40, toeL * 0.30], [toeW * 0.26, -toeL * 0.36], [-toeW * 0.26, -toeL * 0.36]],
    toeW * 0.64,
    0.005
  );

  for (let i = 0; i < toeCount; i++) {
    const frac = i / (toeCount - 1) - 0.5;
    const tx = frac * span;
    const yaw = -frac * 0.34;
    const tz = -length * 0.22 - (1 - Math.abs(frac) * 1.4) * 0.014;

    const toe = new THREE.Group();
    toe.position.set(tx, 0.004, tz);
    toe.rotation.y = yaw;

    // White armored knuckle segment
    const knuckle = new THREE.Mesh(
      new THREE.SphereGeometry(toeW * 0.58, 10, 8),
      mats.whiteArmor
    );
    knuckle.scale.set(0.92, 0.88, 1.32);
    knuckle.position.set(0, toeW * 0.46, -toeL * 0.18);
    toe.add(knuckle);

    // Tapered curved golden armored toe hood (matches reference rounded gold lion toes!)
    const goldCap = new THREE.Mesh(goldHoodGeom, mats.goldMain);
    goldCap.rotation.x = -Math.PI / 2 + 0.38;
    goldCap.position.set(0, toeW * 0.30, -toeL * 0.52);
    toe.add(goldCap);

    // Discreet dark mechanical knuckle crevice
    const knuckleJoint = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(toeW * 0.68, toeW * 0.24, toeL * 0.14), mats.darkSteel)
    );
    knuckleJoint.position.set(0, toeW * 0.42, -toeL * 0.36);
    toe.add(knuckleJoint);

    foot.add(toe);
  }

  return foot;
}

/**
 * Articulated Feline Lion Leg (Front Shoulder-Forearm OR Hind Stifle-Hock Curve)
 * - Strictly grounded at world y = 0 (`-hipHeight`).
 * - Exposes `${legPrefix}Leg`, `${legPrefix}Lower`, `${legPrefix}Foot` for gait & roar animation.
 */
export function buildSolleonLeg(opts: {
  sideSign: number;
  isFront: boolean;
  hipHeight: number;
  legPrefix: string;
  mats: SolleonMaterials;
}): THREE.Group {
  const { sideSign, isFront, hipHeight, legPrefix, mats } = opts;
  const leg = new THREE.Group();
  leg.name = `${legPrefix}Leg`;

  if (isFront) {
    // 1. Massive Circular Shoulder Energy Hub facing outward + Arched White Shoulder Pauldron above it
    const shoulderHub = createSolleonJointHub(0.060, 0.064, mats, {
      ringMat: mats.whiteArmor,
      glowCore: true,
    });
    shoulderHub.position.set(sideSign * 0.022, 0.006, 0);
    shoulderHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    leg.add(shoulderHub);

    const shoulderCap = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.044, 0.026], [0.044, 0.026], [0.056, -0.012], [-0.056, -0.012]],
        0.026,
        0.005
      ),
      mats.whiteArmor
    );
    shoulderCap.rotation.set(-0.24, sideSign * Math.PI / 2, 0);
    shoulderCap.position.set(sideSign * 0.028, 0.056, 0.006);
    leg.add(shoulderCap);

    const shoulderGoldTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.012, 0.088),
      mats.goldMain
    );
    shoulderGoldTrim.position.set(sideSign * 0.026, 0.072, 0.008);
    shoulderGoldTrim.rotation.z = -sideSign * 0.22;
    leg.add(shoulderGoldTrim);

    // Muscular graphite + white upper humerus angled slightly back to elbow
    const upperShaft = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.036, 0.088, 6, 12),
      mats.graphite
    );
    upperShaft.position.set(sideSign * 0.004, -0.048, 0.010);
    upperShaft.rotation.x = 0.22;
    leg.add(upperShaft);

    const bicepArmor = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.070, 0.050),
      mats.whiteArmor
    );
    bicepArmor.position.set(sideSign * 0.010, -0.044, 0.006);
    bicepArmor.rotation.x = 0.22;
    leg.add(bicepArmor);

    // 2. Articulated Elbow -> Forearm Gauntlet ('${legPrefix}Lower')
    const elbowY = -0.106;
    const elbowZ = 0.024;
    const lower = new THREE.Group();
    lower.name = `${legPrefix}Lower`;
    lower.position.set(sideSign * 0.006, elbowY, elbowZ);
    leg.add(lower);

    const elbowHub = createSolleonJointHub(0.036, 0.048, mats, {
      ringMat: mats.goldMain,
      glowCore: true,
    });
    elbowHub.position.set(sideSign * 0.012, 0, 0);
    elbowHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    lower.add(elbowHub);

    // Chamfered white & gold forearm armor curving cleanly forward to paw
    const forearmCore = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.034, 0.086, 6, 12),
      mats.graphite
    );
    forearmCore.position.set(0, -0.058, -0.014);
    forearmCore.rotation.x = -0.20;
    lower.add(forearmCore);

    const forearmShield = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.032, 0.056], [0.032, 0.056], [0.026, -0.052], [-0.026, -0.052]],
        0.028,
        0.005
      ),
      mats.whiteArmor
    );
    forearmShield.position.set(0, -0.052, -0.026);
    forearmShield.rotation.x = -0.22;
    lower.add(forearmShield);

    const goldCuffTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.062, 0.026, 0.038),
      mats.goldMain
    );
    goldCuffTop.position.set(0, -0.016, -0.020);
    goldCuffTop.rotation.x = -0.20;
    lower.add(goldCuffTop);

    // Signature Solleon glowing amber-solar LED panel recessed on outer front forearm shield!
    const forearmLedDark = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.034, 0.012), mats.darkSteel)
    );
    forearmLedDark.position.set(sideSign * 0.010, -0.056, -0.044);
    forearmLedDark.rotation.set(-0.22, -sideSign * 0.20, 0);
    lower.add(forearmLedDark);

    const forearmLedGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.024, 0.008), mats.solarHot)
    );
    forearmLedGlow.name = 'solleonSolarEnergy';
    forearmLedGlow.position.set(sideSign * 0.012, -0.056, -0.048);
    forearmLedGlow.rotation.set(-0.22, -sideSign * 0.20, 0);
    lower.add(forearmLedGlow);

    const forearmLedFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.006), mats.solarFilament)
    );
    forearmLedFilament.name = 'solleonSolarEnergy';
    forearmLedFilament.position.set(sideSign * 0.013, -0.056, -0.050);
    forearmLedFilament.rotation.set(-0.22, -sideSign * 0.20, 0);
    lower.add(forearmLedFilament);

    const forearmLedHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.042), mats.solarHalo)
    );
    forearmLedHalo.position.set(sideSign * 0.015, -0.056, -0.055);
    forearmLedHalo.rotation.set(-0.22, -sideSign * 0.20 + Math.PI, 0);
    lower.add(forearmLedHalo);

    // Circular glowing golden wrist joint hub clearly proud on outer ankle
    const wristHub = createSolleonJointHub(0.036, 0.048, mats, {
      ringMat: mats.goldBright,
      glowCore: true,
    });
    wristHub.position.set(sideSign * 0.022, -0.102, -0.026);
    wristHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    lower.add(wristHub);

    // 3. Grounded 4-Toed Lion Paw ('${legPrefix}Foot') at y = -(hipHeight + elbowY)
    const foot = buildLionPaw(0.140, 0.146, mats);
    foot.name = `${legPrefix}Foot`;
    foot.position.set(0, -(hipHeight + elbowY), -0.048);
    lower.add(foot);
  } else {
    // HIND LEG: Sleek Angular Feline Haunch Armor (NO bulky sphere!) + Stifle-Hock Curvature
    const hipHub = createSolleonJointHub(0.044, 0.054, mats, {
      ringMat: mats.goldMain,
      glowCore: true,
    });
    hipHub.position.set(sideSign * 0.014, 0.006, 0.016);
    hipHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    leg.add(hipHub);

    // Muscular dark graphite femur core angled forward-down to stifle
    const femurCore = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.088, 6, 12),
      mats.graphite
    );
    femurCore.position.set(sideSign * 0.002, -0.040, -0.018);
    femurCore.rotation.x = -0.44;
    leg.add(femurCore);

    // Angular beveled white feline haunch plate hugging the thigh cleanly (sleek & muscular, not a ball)
    const thighArmorPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.044, 0.058],
          [0.054, 0.042],
          [0.044, -0.042],
          [-0.022, -0.058],
          [-0.054, -0.006],
        ],
        0.042,
        0.007
      ),
      mats.whiteArmor
    );
    thighArmorPlate.rotation.set(-0.28, sideSign * (Math.PI / 2 - 0.12), 0);
    thighArmorPlate.position.set(sideSign * 0.016, -0.022, -0.014);
    leg.add(thighArmorPlate);

    // Gold upper haunch ridge accent
    const thighGoldAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.022, 0.072),
      mats.goldMain
    );
    thighGoldAccent.position.set(sideSign * 0.024, 0.032, -0.008);
    thighGoldAccent.rotation.x = -0.32;
    leg.add(thighGoldAccent);

    // Signature Solleon diagonal glowing solar-yellow thigh vent strip on forward bevel
    const thighVentDark = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.056, 0.028), mats.darkSteel)
    );
    thighVentDark.position.set(sideSign * 0.038, -0.018, -0.042);
    thighVentDark.rotation.set(-0.42, -sideSign * 0.16, 0);
    leg.add(thighVentDark);

    const thighVentGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.046, 0.018), mats.solarHot)
    );
    thighVentGlow.name = 'solleonSolarEnergy';
    thighVentGlow.position.set(sideSign * 0.042, -0.018, -0.044);
    thighVentGlow.rotation.set(-0.42, -sideSign * 0.16, 0);
    leg.add(thighVentGlow);

    const thighVentFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, 0.009), mats.solarFilament)
    );
    thighVentFilament.name = 'solleonSolarEnergy';
    thighVentFilament.position.set(sideSign * 0.045, -0.018, -0.046);
    thighVentFilament.rotation.set(-0.42, -sideSign * 0.16, 0);
    leg.add(thighVentFilament);

    const thighVentHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.064), mats.solarHalo)
    );
    thighVentHalo.position.set(sideSign * 0.050, -0.018, -0.048);
    thighVentHalo.rotation.set(-0.42, sideSign * Math.PI * 0.5 - sideSign * 0.16, 0);
    leg.add(thighVentHalo);

    // 2. Articulated Stifle/Knee -> Swept-back Feline Hock -> Ankle ('${legPrefix}Lower')
    const kneeY = -0.096;
    const kneeZ = -0.040;
    const lower = new THREE.Group();
    lower.name = `${legPrefix}Lower`;
    lower.position.set(sideSign * 0.008, kneeY, kneeZ);
    leg.add(lower);

    const kneeHub = createSolleonJointHub(0.034, 0.046, mats, {
      ringMat: mats.goldMain,
      glowCore: true,
    });
    kneeHub.position.set(sideSign * 0.012, 0.004, 0);
    kneeHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    lower.add(kneeHub);

    // Swept-back tibia angling sharply rearward to the mechanical hock joint (z = +0.044)
    const tibiaStrut = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.030, 0.078, 6, 12),
      mats.graphite
    );
    tibiaStrut.position.set(0, -0.036, 0.022);
    tibiaStrut.rotation.x = 0.56;
    lower.add(tibiaStrut);

    const tibiaArmor = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.058, 0.034),
      mats.whiteArmor
    );
    tibiaArmor.position.set(0, -0.026, 0.006);
    tibiaArmor.rotation.x = 0.52;
    lower.add(tibiaArmor);

    // Glowing solar LED panel recessed cleanly on outer hind shin guard
    const shinLedBezel = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.032, 0.012), mats.darkSteel)
    );
    shinLedBezel.position.set(sideSign * 0.012, -0.026, -0.009);
    shinLedBezel.rotation.set(0.52, -sideSign * 0.18, 0);
    lower.add(shinLedBezel);

    const shinLedGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.008), mats.solarHot)
    );
    shinLedGlow.name = 'solleonSolarEnergy';
    shinLedGlow.position.set(sideSign * 0.014, -0.026, -0.012);
    shinLedGlow.rotation.set(0.52, -sideSign * 0.18, 0);
    lower.add(shinLedGlow);

    const shinLedFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.014, 0.005), mats.solarFilament)
    );
    shinLedFilament.name = 'solleonSolarEnergy';
    shinLedFilament.position.set(sideSign * 0.015, -0.026, -0.014);
    shinLedFilament.rotation.set(0.52, -sideSign * 0.18, 0);
    lower.add(shinLedFilament);

    const shinLedHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.036), mats.solarHalo)
    );
    shinLedHalo.position.set(sideSign * 0.018, -0.026, -0.018);
    shinLedHalo.rotation.set(0.52, -sideSign * 0.18 + Math.PI, 0);
    lower.add(shinLedHalo);

    // Prominent Feline Hock / Calcaneus Heel Hub at rear bend
    const hockHub = createSolleonJointHub(0.032, 0.044, mats, {
      ringMat: mats.goldBright,
      glowCore: true,
    });
    hockHub.position.set(sideSign * 0.012, -0.072, 0.046);
    hockHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    lower.add(hockHub);

    // Lower forward-sloping metatarsal connecting hock cleanly down to paw
    const metaStrut = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.028, 0.074, 6, 12),
      mats.graphite
    );
    metaStrut.position.set(0, -0.104, 0.026);
    metaStrut.rotation.x = -0.44;
    lower.add(metaStrut);

    const metaArmor = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.024, 0.034], [0.024, 0.034], [0.020, -0.032], [-0.020, -0.032]],
        0.024,
        0.004
      ),
      mats.whiteArmor
    );
    metaArmor.position.set(0, -0.102, 0.014);
    metaArmor.rotation.x = -0.42;
    lower.add(metaArmor);

    // 3. Grounded 4-Toed Hind Lion Paw ('${legPrefix}Foot') strictly at y = -(hipHeight + kneeY)
    const foot = buildLionPaw(0.132, 0.142, mats);
    foot.name = `${legPrefix}Foot`;
    foot.position.set(0, -(hipHeight + kneeY), 0.006);
    lower.add(foot);
  }

  return leg;
}

/**
 * Long Articulated S-Curved Lion Tail ('tail' -> 'tailSeg1' -> 'tailSeg2')
 * Alternating metallic white & dark graphite segments separated by golden joint rings,
 * crowned with a 3D sculpted Solar Flame finial!
 */
export function buildSolleonTail(mats: SolleonMaterials): THREE.Group {
  const tail = new THREE.Group();
  tail.name = 'tail';

  // Base mechanical pelvis ball + first sweeping down-out segment
  const baseHub = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), mats.graphite);
  tail.add(baseHub);

  const buildSeg = (
    rTop: number,
    rBot: number,
    len: number,
    ringMat: THREE.Material,
    whiteOuter: boolean
  ): THREE.Group => {
    const sg = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 0.72, rBot * 0.72, len, 10),
      mats.graphite
    );
    core.position.y = len * 0.5;
    sg.add(core);

    if (whiteOuter) {
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, len * 0.68, 12),
        mats.whiteArmor
      );
      sleeve.position.y = len * 0.5;
      sg.add(sleeve);
    }

    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(rTop * 0.96, rTop * 0.22, 6, 14),
      ringMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = len * 0.92;
    sg.add(collar);

    const glowSlit = noOutline(
      new THREE.Mesh(new THREE.TorusGeometry(rBot * 0.88, rBot * 0.12, 6, 12), mats.solarGlow)
    );
    glowSlit.name = 'solleonSolarEnergy';
    glowSlit.rotation.x = Math.PI / 2;
    glowSlit.position.y = len * 0.10;
    sg.add(glowSlit);

    return sg;
  };

  // Seg 0: sweeps slightly back & down from pelvis
  const seg0 = buildSeg(0.025, 0.030, 0.118, mats.goldMain, true);
  seg0.rotation.x = Math.PI * 0.62;
  tail.add(seg0);

  // Seg 1 ('tailSeg1'): curves gracefully upward
  const tailSeg1 = new THREE.Group();
  tailSeg1.name = 'tailSeg1';
  tailSeg1.position.set(0, -0.044, 0.106);
  tail.add(tailSeg1);

  const seg1Mesh = buildSeg(0.022, 0.025, 0.122, mats.goldMain, false);
  seg1Mesh.rotation.x = Math.PI * 0.24;
  tailSeg1.add(seg1Mesh);

  // Seg 2 ('tailSeg2'): rises upright into iconic lion tail arch + 3D Solar Flame tip
  const tailSeg2 = new THREE.Group();
  tailSeg2.name = 'tailSeg2';
  tailSeg2.position.set(0, 0.088, 0.082);
  tailSeg1.add(tailSeg2);

  const seg2Mesh = buildSeg(0.017, 0.022, 0.118, mats.goldBright, true);
  seg2Mesh.rotation.x = -0.14;
  tailSeg2.add(seg2Mesh);

  // 3D Sculpted Solar Flame Tip Finial
  const flameGroup = new THREE.Group();
  flameGroup.position.set(0, 0.116, -0.016);
  flameGroup.rotation.x = -0.16;
  tailSeg2.add(flameGroup);

  const flameCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.016, 0.026, 12),
    mats.goldMain
  );
  flameGroup.add(flameCup);

  const petalGeom = createSolarBladeGeom(0.044, 0.116, 0.016, 0.010, 0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = noOutline(new THREE.Mesh(petalGeom, mats.maneSolarMat));
    petal.name = 'solleonSolarEnergy';
    petal.position.set(Math.sin(a) * 0.014, 0.008, Math.cos(a) * 0.014);
    petal.rotation.y = a;
    petal.rotation.x = 0.22;
    flameGroup.add(petal);
  }

  const centralFlame = noOutline(
    new THREE.Mesh(createSolarBladeGeom(0.040, 0.124, 0.020, 0.004, 0), mats.solarHot)
  );
  centralFlame.name = 'solleonSolarEnergy';
  centralFlame.position.y = 0.012;
  flameGroup.add(centralFlame);

  const flameFilament = noOutline(
    new THREE.Mesh(createSolarBladeGeom(0.022, 0.098, 0.010, 0.002, 0), mats.solarFilament)
  );
  flameFilament.name = 'solleonSolarEnergy';
  flameFilament.position.y = 0.016;
  flameGroup.add(flameFilament);

  const flameHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(0.078, 18), mats.solarHalo)
  );
  flameHalo.position.set(0, 0.068, 0);
  flameGroup.add(flameHalo);

  return tail;
}

/**
 * Permanent Rear Technological Pilot Seat ('pilotSeat')
 * - Seat cushion top strictly at local y = +0.016
 * - Cushioned seat + 4 backrest ribs
 * - Warm yellow-gold armrests + silver-white outer curved structural frame rails (matching reference!)
 * - Armored chamfered headrest housing the glowing 8-ray Solar Sun Emblem!
 */
export function buildSolleonPilotSeat(mats: SolleonMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pilotSeat';

  // 1. Structural Mounting Platform (graphite + gold trim)
  const baseBlock = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.118, 0.104], [0.118, 0.104], [0.106, -0.098], [-0.106, -0.098]],
      0.030,
      0.006
    ),
    mats.graphite
  );
  baseBlock.rotation.x = -Math.PI / 2;
  baseBlock.position.set(0, -0.018, 0.004);
  g.add(baseBlock);

  const baseGoldTrim = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.124, 0.092], [0.124, 0.092], [0.112, -0.090], [-0.112, -0.090]],
      0.014,
      0.004
    ),
    mats.goldMain
  );
  baseGoldTrim.rotation.x = -Math.PI / 2;
  baseGoldTrim.position.set(0, -0.006, 0.004);
  g.add(baseGoldTrim);

  // 2. Dark Cushioned Seat (top strictly at y = +0.016)
  const cushion = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.094, 0.084], [0.094, 0.084], [0.084, -0.084], [-0.084, -0.084]],
      0.022,
      0.006
    ),
    mats.seatLeather
  );
  cushion.rotation.x = -Math.PI / 2;
  cushion.position.set(0, 0.005, 0.002);
  g.add(cushion);

  const cushionPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.136, 0.012, 0.126),
    mats.seatPad
  );
  cushionPad.position.set(0, 0.010, -0.002);
  g.add(cushionPad);

  // 3. Contoured Backrest + Golden Trim + Glowing 8-Ray Solar Sun Emblem Headrest
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.012, 0.088);
  backrestGroup.rotation.x = -0.10;
  g.add(backrestGroup);

  const backrestBody = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.092, -0.092],
        [0.092, -0.092],
        [0.086, 0.054],
        [0.068, 0.106],
        [-0.068, 0.106],
        [-0.086, 0.054],
      ],
      0.032,
      0.006
    ),
    mats.graphite
  );
  backrestBody.position.set(0, 0.102, 0.012);
  backrestGroup.add(backrestBody);

  for (let row = 0; row < 4; row++) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.138 - row * 0.005, 0.023, 0.020),
      mats.seatPad
    );
    pad.position.set(0, 0.024 + row * 0.028, -0.006);
    backrestGroup.add(pad);
  }

  // Graphite & gold chamfered headrest cowl framing the Solar Sun Emblem
  const headrestHood = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.074, -0.044], [0.074, -0.044], [0.056, 0.044], [-0.056, 0.044]],
      0.038,
      0.007
    ),
    mats.graphite
  );
  headrestHood.position.set(0, 0.184, 0.010);
  backrestGroup.add(headrestHood);

  const headrestGoldRim = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.078, -0.047], [0.078, -0.047], [0.060, 0.047], [-0.060, 0.047]],
      0.016,
      0.005
    ),
    mats.goldMain
  );
  headrestGoldRim.position.set(0, 0.186, 0.012);
  backrestGroup.add(headrestGoldRim);

  // Dark recessed emblem faceplate + glowing 8-ray Solar Sun Emblem proudly proud on both faces
  const emblemBacking = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.068, 0.060), mats.darkSteel)
  );
  emblemBacking.position.set(0, 0.182, 0.010);
  backrestGroup.add(emblemBacking);

  const emblemFront = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.080, 0.060), mats.solarEmblemMat)
  );
  emblemFront.position.set(0, 0.182, -0.0215);
  emblemFront.rotation.y = Math.PI;
  backrestGroup.add(emblemFront);

  const emblemFrontHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.102, 0.076), mats.solarHalo)
  );
  emblemFrontHalo.position.set(0, 0.182, -0.0235);
  emblemFrontHalo.rotation.y = Math.PI;
  backrestGroup.add(emblemFrontHalo);

  const emblemBack = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.080, 0.060), mats.solarEmblemMat)
  );
  emblemBack.position.set(0, 0.182, 0.0415);
  backrestGroup.add(emblemBack);

  const emblemBackHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.102, 0.076), mats.solarHalo)
  );
  emblemBackHalo.position.set(0, 0.182, 0.0435);
  backrestGroup.add(emblemBackHalo);

  // 4. Signature Golden Armrests + Silver-White Structural Backrest Frame Struts
  for (const s of [-1, 1]) {
    // Golden angled cheek rails flanking backrest pads
    const goldSideRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.128, 0.026),
      mats.goldMain
    );
    goldSideRail.position.set(s * 0.082, 0.096, 0.004);
    goldSideRail.rotation.z = s * 0.08;
    backrestGroup.add(goldSideRail);

    // Silver-white outer curved structural rollbar strut (distinctive detail from reference!)
    const silverStrut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.011, 0.154, 10),
      mats.silverSteel
    );
    silverStrut.position.set(s * 0.106, 0.086, 0.012);
    silverStrut.rotation.z = s * 0.06;
    backrestGroup.add(silverStrut);

    const silverTopBend = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.010, 0.048, 8),
      mats.silverSteel
    );
    silverTopBend.rotation.z = Math.PI / 2;
    silverTopBend.position.set(s * 0.088, 0.160, 0.012);
    backrestGroup.add(silverTopBend);

    // Rear lower gold thruster block on seat base
    const rearSeatBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.030, 0.056, 0.042),
      mats.goldMain
    );
    rearSeatBlock.position.set(s * 0.104, 0.026, 0.048);
    g.add(rearSeatBlock);

    // Golden tubular side armrests & front vertical grab posts
    const armTopRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.142, 10),
      mats.goldMain
    );
    armTopRail.rotation.x = Math.PI / 2;
    armTopRail.position.set(s * 0.104, 0.070, 0.002);
    g.add(armTopRail);

    const armFrontDrop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.012, 0.072, 10),
      mats.goldMain
    );
    armFrontDrop.position.set(s * 0.104, 0.036, -0.066);
    g.add(armFrontDrop);

    const armKnee = new THREE.Mesh(
      new THREE.SphereGeometry(0.013, 8, 8),
      mats.goldMain
    );
    armKnee.position.set(s * 0.104, 0.070, -0.066);
    g.add(armKnee);

    const armAnchor = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.026, 0.028),
      mats.graphite
    );
    armAnchor.position.set(s * 0.104, 0.002, -0.066);
    g.add(armAnchor);
  }

  return g;
}
