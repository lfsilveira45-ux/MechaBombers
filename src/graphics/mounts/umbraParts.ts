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
  getUmbraPantherEmblemTexture,
  getUmbraCarbonTexture,
} from '../textures/mountTextures';

export interface UmbraMaterials {
  obsidian: THREE.MeshStandardMaterial;
  obsidianDeep: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  graphiteLight: THREE.MeshStandardMaterial;
  silverTrim: THREE.MeshStandardMaterial;
  clawWhite: THREE.MeshStandardMaterial;
  rubberPad: THREE.MeshStandardMaterial;
  seatLeather: THREE.MeshStandardMaterial;
  seatPad: THREE.MeshStandardMaterial;
  magentaGlow: THREE.MeshStandardMaterial;
  magentaHot: THREE.MeshStandardMaterial;
  magentaFilament: THREE.MeshStandardMaterial;
  violetTrim: THREE.MeshStandardMaterial;
  eyeMagenta: THREE.MeshStandardMaterial;
  eyeHot: THREE.MeshStandardMaterial;
  pantherEmblemMat: THREE.MeshStandardMaterial;
  orbHaloMat: THREE.MeshBasicMaterial;
}

let cachedUmbraMats: UmbraMaterials | null = null;

function markShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function noOutline(mesh: THREE.Mesh): THREE.Mesh {
  mesh.userData.noOutline = true;
  return mesh;
}

export function getUmbraMaterials(): UmbraMaterials {
  if (cachedUmbraMats) return cachedUmbraMats;

  const armorNorm = getMountArmorNormalTex();
  const armorRough = getMountArmorRoughnessTex();
  const carbonTex = getUmbraCarbonTexture();
  const emblemTex = getUmbraPantherEmblemTexture();

  const mats: UmbraMaterials = {
    // Rich obsidian carbon-weave satin armor (reads with crisp 3D highlights & rim contrast, never muddy black)
    obsidian: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x1e1f2e,
        map: carbonTex,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughnessMap: armorRough,
        roughness: 0.24,
        metalness: 0.44,
      })
    ),
    obsidianDeep: markShared(
      createStylizedMaterial('metal', {
        color: 0x0d0e17,
        roughness: 0.34,
        metalness: 0.72,
      })
    ),
    // Metallic dark graphite primary armor plating
    graphite: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x3b3a52,
        map: carbonTex,
        normalMap: armorNorm,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: armorRough,
        roughness: 0.22,
        metalness: 0.54,
      })
    ),
    graphiteLight: markShared(
      createStylizedMaterial('metal', {
        color: 0x52516b,
        roughness: 0.24,
        metalness: 0.64,
      })
    ),
    // Brushed metallic steel-silver accent plates & tubular seat armrests
    silverTrim: markShared(
      createStylizedMaterial('metal', {
        color: 0xaab4cc,
        roughness: 0.16,
        metalness: 0.68,
      })
    ),
    // Ceramic-white feline blade claws & canine fangs
    clawWhite: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0xf4f5fa,
        roughness: 0.18,
        metalness: 0.12,
      })
    ),
    rubberPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x11121b,
        map: getMountTreadTex(),
        roughness: 0.82,
        metalness: 0.12,
      })
    ),
    seatLeather: markShared(
      createStylizedMaterial('matte', {
        color: 0x181724,
        roughness: 0.48,
        metalness: 0.12,
      })
    ),
    seatPad: markShared(
      createStylizedMaterial('matte', {
        color: 0x29283a,
        roughness: 0.56,
        metalness: 0.10,
      })
    ),
    // Electric violet-magenta core LED energy & hub glow
    magentaGlow: markShared(createLedMaterial(0x3a054d, 0xe329ff, 1.62)),
    // Bright pink-lilac high-energy hotspot LED
    magentaHot: markShared(createLedMaterial(0x520866, 0xf46bff, 1.88)),
    // Blazing white-violet inner LED filament core
    magentaFilament: markShared(createLedMaterial(0x6b1280, 0xfde2ff, 2.15)),
    // Deep violet metallic energy bezel trim (self-illuminated LED armor tint)
    violetTrim: markShared(
      createStylizedMaterial('painted_armor', {
        color: 0x711eb8,
        emissive: 0xa82eff,
        emissiveIntensity: 0.78,
        roughness: 0.22,
        metalness: 0.48,
      })
    ),
    eyeMagenta: markShared(createLedMaterial(0x45065a, 0xf038ff, 1.78)),
    eyeHot: markShared(createLedMaterial(0x6b1485, 0xfce7f3, 2.08)),
    pantherEmblemMat: markShared(
      new THREE.MeshStandardMaterial({
        map: emblemTex,
        emissiveMap: emblemTex,
        emissive: 0xe329ff,
        emissiveIntensity: 1.68,
        color: 0x1e0b2e,
        roughness: 0.18,
        metalness: 0.08,
      })
    ),
    orbHaloMat: markShared(createLedHaloMaterial(0xe329ff, 0.28)),
  };

  cachedUmbraMats = mats;
  return mats;
}

/**
 * Curved pyramidal ceramic-white feline blade claw pointing forward (-Z in mount space)
 * and hooking gracefully downward toward the ground contact plane.
 */
export function createPantherClawGeom(
  width: number,
  length: number,
  height: number,
  dropY: number
): THREE.BufferGeometry {
  const stations = [
    { t: 0.0, w: width * 0.86, h: height * 0.90, yOff: 0.0 },
    { t: 0.25, w: width * 1.00, h: height * 1.00, yOff: height * 0.06 },
    { t: 0.55, w: width * 0.72, h: height * 0.76, yOff: -dropY * 0.24 },
    { t: 0.82, w: width * 0.34, h: height * 0.40, yOff: -dropY * 0.68 },
  ];

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const z = -st.t * length;
    const hw = st.w * 0.5;
    const topY = st.yOff + st.h * 0.58;
    const midY = st.yOff;
    const botY = st.yOff - st.h * 0.38;

    positions.push(
      hw, midY, z,
      0, topY, z,
      -hw, midY, z,
      0, botY, z
    );
  }

  const tipIdx = positions.length / 3;
  positions.push(0, -dropY, -length);

  const baseIdx = positions.length / 3;
  positions.push(0, 0, 0);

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
    indices.push(lastRow + k, lastRow + kn, tipIdx);
    indices.push(baseIdx, kn, k);
  }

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
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Circular biomechanical panther joint hub (+X outward face when unrotated, rotate Y by Math.PI on -X side)
 */
export function buildUmbraJointHub(
  radius: number,
  depth: number,
  mats: UmbraMaterials,
  opts?: { ringMat?: THREE.Material; showOuterSegments?: boolean }
): THREE.Group {
  const g = new THREE.Group();

  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.04, depth, 20),
    mats.graphite
  );
  drum.rotation.z = Math.PI / 2;
  g.add(drum);

  const outerBezel = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.90, radius * 0.14, 8, 22),
    opts?.ringMat ?? mats.obsidianDeep
  );
  outerBezel.rotation.y = Math.PI / 2;
  outerBezel.position.x = depth * 0.44;
  g.add(outerBezel);

  const pocket = noOutline(
    new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, depth * 0.14, 18),
      mats.obsidianDeep
    )
  );
  pocket.rotation.z = Math.PI / 2;
  pocket.position.x = depth * 0.46;
  g.add(pocket);

  const glowRing = noOutline(
    new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.62, radius * 0.12, 8, 20),
      mats.magentaGlow
    )
  );
  glowRing.name = 'umbraEnergy';
  glowRing.rotation.y = Math.PI / 2;
  glowRing.position.x = depth * 0.51;
  g.add(glowRing);

  const glowFilamentRing = noOutline(
    new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.62, radius * 0.045, 8, 20),
      mats.magentaFilament
    )
  );
  glowFilamentRing.name = 'umbraEnergy';
  glowFilamentRing.rotation.y = Math.PI / 2;
  glowFilamentRing.position.x = depth * 0.525;
  g.add(glowFilamentRing);

  const centerOrb = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(radius * 0.42, 12, 10), mats.magentaHot)
  );
  centerOrb.name = 'umbraEnergy';
  centerOrb.scale.set(0.55, 1.0, 1.0);
  centerOrb.position.x = depth * 0.50;
  g.add(centerOrb);

  const centerFilamentOrb = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(radius * 0.22, 10, 8), mats.magentaFilament)
  );
  centerFilamentOrb.name = 'umbraEnergy';
  centerFilamentOrb.scale.set(0.60, 1.0, 1.0);
  centerFilamentOrb.position.x = depth * 0.525;
  g.add(centerFilamentOrb);

  const hubHalo = noOutline(
    new THREE.Mesh(new THREE.CircleGeometry(radius * 0.88, 18), mats.orbHaloMat)
  );
  hubHalo.rotation.y = Math.PI / 2;
  hubHalo.position.x = depth * 0.54;
  g.add(hubHalo);

  if (opts?.showOuterSegments) {
    for (let i = 0; i < 4; i++) {
      const ang = -0.55 + i * 1.15;
      const lug = new THREE.Mesh(
        new THREE.BoxGeometry(depth * 0.34, radius * 0.24, radius * 0.42),
        i % 2 === 0 ? mats.graphite : mats.violetTrim
      );
      lug.position.set(
        depth * 0.30,
        Math.cos(ang) * radius * 0.96,
        Math.sin(ang) * radius * 0.96
      );
      lug.rotation.x = ang;
      g.add(lug);
    }
  }

  return g;
}

/**
 * Wide, low-profile 3-toed armored feline panther paw resting strictly at y = 0.
 */
export function buildUmbraPantherPaw(
  pawWidth: number,
  pawLength: number,
  sideSign: number,
  mats: UmbraMaterials
): THREE.Group {
  const paw = new THREE.Group();

  const sole = new THREE.Mesh(
    new THREE.CylinderGeometry(pawWidth * 0.46, pawWidth * 0.52, 0.015, 14),
    mats.rubberPad
  );
  sole.scale.set(1.0, 1.0, pawLength / pawWidth);
  sole.position.set(0, 0.0075, -0.012);
  paw.add(sole);

  const bridge = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-pawWidth * 0.40, pawLength * 0.26],
        [pawWidth * 0.40, pawLength * 0.26],
        [pawWidth * 0.46, -pawLength * 0.24],
        [-pawWidth * 0.46, -pawLength * 0.24],
      ],
      0.026,
      0.005
    ),
    mats.obsidian
  );
  bridge.rotation.x = -Math.PI / 2;
  bridge.position.set(0, 0.022, -0.006);
  paw.add(bridge);

  const knuckleShield = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-pawWidth * 0.36, 0.024],
        [pawWidth * 0.36, 0.024],
        [pawWidth * 0.42, -0.022],
        [-pawWidth * 0.42, -0.022],
      ],
      0.018,
      0.004
    ),
    mats.graphite
  );
  knuckleShield.rotation.x = -Math.PI / 2 + 0.26;
  knuckleShield.position.set(0, 0.042, -0.004);
  paw.add(knuckleShield);

  const silverAnkleCuff = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-pawWidth * 0.34, 0.020],
        [pawWidth * 0.34, 0.020],
        [pawWidth * 0.38, -0.018],
        [-pawWidth * 0.38, -0.018],
      ],
      0.016,
      0.004
    ),
    mats.silverTrim
  );
  silverAnkleCuff.rotation.x = -Math.PI / 2 + 0.34;
  silverAnkleCuff.position.set(0, 0.052, 0.014);
  paw.add(silverAnkleCuff);

  const ankleHub = buildUmbraJointHub(0.025, 0.036, mats);
  ankleHub.position.set(sideSign * (pawWidth * 0.41), 0.028, 0.008);
  ankleHub.rotation.y = sideSign < 0 ? Math.PI : 0;
  paw.add(ankleHub);

  // 3 heavy articulated feline toes + 3 chunky curved ceramic-white claws
  const clawGeom = createPantherClawGeom(0.027, 0.058, 0.026, 0.022);
  const toeSpreadX = [-0.036, 0.0, 0.036];
  const toeForwardZ = [-0.036, -0.046, -0.036];
  const toeYaw = [0.22, 0.0, -0.22];

  for (let i = 0; i < 3; i++) {
    const toeGroup = new THREE.Group();
    toeGroup.position.set(toeSpreadX[i], 0.022, toeForwardZ[i]);
    toeGroup.rotation.y = toeYaw[i];
    paw.add(toeGroup);

    const toeArmor = new THREE.Mesh(
      new THREE.BoxGeometry(0.031, 0.026, 0.034),
      mats.graphite
    );
    toeArmor.position.set(0, 0.004, -0.008);
    toeArmor.rotation.x = 0.22;
    toeGroup.add(toeArmor);

    const toeTopPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.010, 0.026),
      mats.obsidian
    );
    toeTopPlate.position.set(0, 0.015, -0.008);
    toeTopPlate.rotation.x = 0.24;
    toeGroup.add(toeTopPlate);

    const claw = new THREE.Mesh(clawGeom, mats.clawWhite);
    claw.position.set(0, 0.003, -0.018);
    toeGroup.add(claw);
  }

  return paw;
}

/**
 * Muscular Biomechanical Feline Panther Leg
 */
export function buildUmbraLeg(opts: {
  sideSign: number;
  isFront: boolean;
  hipHeight: number;
  legPrefix: string;
  mats: UmbraMaterials;
}): THREE.Group {
  const { sideSign, isFront, hipHeight, legPrefix, mats } = opts;
  const leg = new THREE.Group();
  leg.name = `${legPrefix}Leg`;

  if (isFront) {
    const shoulderHub = buildUmbraJointHub(0.048, 0.056, mats, { showOuterSegments: true });
    shoulderHub.position.set(sideSign * 0.012, 0.0, 0.0);
    shoulderHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    leg.add(shoulderHub);

    const humerusCore = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.032, 0.072, 6, 12),
      mats.obsidianDeep
    );
    humerusCore.scale.set(0.76, 1.0, 0.94);
    humerusCore.position.set(0, -0.044, 0.018);
    humerusCore.rotation.x = 0.34;
    leg.add(humerusCore);

    const upperGuard = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.036, 0.046], [0.038, 0.040], [0.030, -0.046], [-0.030, -0.040]],
        0.026,
        0.006
      ),
      mats.graphite
    );
    upperGuard.rotation.set(0.28, sideSign * (Math.PI / 2 - 0.14), 0);
    upperGuard.position.set(sideSign * 0.022, -0.042, 0.016);
    leg.add(upperGuard);

    const armAccentHousing = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.044, 0.020), mats.obsidianDeep)
    );
    armAccentHousing.position.set(sideSign * 0.025, -0.054, -0.004);
    armAccentHousing.rotation.x = 0.28;
    leg.add(armAccentHousing);

    const armAccent = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.014), mats.magentaGlow)
    );
    armAccent.name = 'umbraEnergy';
    armAccent.position.set(sideSign * 0.028, -0.054, -0.004);
    armAccent.rotation.x = 0.28;
    leg.add(armAccent);

    const armAccentFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.024, 0.008), mats.magentaFilament)
    );
    armAccentFilament.name = 'umbraEnergy';
    armAccentFilament.position.set(sideSign * 0.030, -0.054, -0.004);
    armAccentFilament.rotation.x = 0.28;
    leg.add(armAccentFilament);

    const elbowY = -0.090;
    const elbowZ = 0.036;
    const lower = new THREE.Group();
    lower.name = `${legPrefix}Lower`;
    lower.position.set(sideSign * 0.006, elbowY, elbowZ);
    leg.add(lower);

    const elbowHub = buildUmbraJointHub(0.033, 0.044, mats);
    elbowHub.position.set(sideSign * 0.014, 0, 0);
    elbowHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    lower.add(elbowHub);

    const forearmCore = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.030, 0.086, 6, 12),
      mats.obsidian
    );
    forearmCore.position.set(0, -0.060, -0.028);
    forearmCore.rotation.x = -0.38;
    lower.add(forearmCore);

    const forearmArmor = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.030, 0.052], [0.030, 0.052], [0.024, -0.050], [-0.024, -0.050]],
        0.022,
        0.005
      ),
      mats.graphite
    );
    forearmArmor.position.set(0, -0.056, -0.038);
    forearmArmor.rotation.x = -0.38;
    lower.add(forearmArmor);

    const silverForearmPlate = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.020, 0.034], [0.020, 0.034], [0.016, -0.032], [-0.016, -0.032]],
        0.014,
        0.004
      ),
      mats.silverTrim
    );
    silverForearmPlate.position.set(sideSign * 0.016, -0.062, -0.040);
    silverForearmPlate.rotation.set(-0.38, sideSign * (Math.PI / 2 - 0.30), 0);
    lower.add(silverForearmPlate);

    // Glowing violet-magenta outer forearm LED chevron matching reference
    const forearmLedPod = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.015, 0.024], [0.015, 0.020], [0.012, -0.020], [-0.012, -0.018]],
          0.012,
          0.003
        ),
        mats.magentaGlow
      )
    );
    forearmLedPod.name = 'umbraEnergy';
    forearmLedPod.position.set(sideSign * 0.023, -0.042, -0.020);
    forearmLedPod.rotation.set(-0.36, sideSign * (Math.PI / 2 - 0.24), 0);
    lower.add(forearmLedPod);

    const forearmLedFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.028, 0.012), mats.magentaFilament)
    );
    forearmLedFilament.name = 'umbraEnergy';
    forearmLedFilament.position.set(sideSign * 0.028, -0.042, -0.020);
    forearmLedFilament.rotation.set(-0.36, sideSign * 0.24, 0);
    lower.add(forearmLedFilament);

    const elbowVioletFin = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.018, 0.026], [0.018, 0.026], [0.012, -0.020], [-0.012, -0.020]],
          0.014,
          0.003
        ),
        mats.magentaHot
      )
    );
    elbowVioletFin.name = 'umbraEnergy';
    elbowVioletFin.position.set(sideSign * 0.018, -0.014, 0.012);
    elbowVioletFin.rotation.set(-0.28, sideSign * (Math.PI / 2 - 0.16), 0);
    lower.add(elbowVioletFin);

    const elbowFinHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.056), mats.orbHaloMat)
    );
    elbowFinHalo.position.set(sideSign * 0.028, -0.022, 0.004);
    elbowFinHalo.rotation.y = sideSign * Math.PI / 2;
    lower.add(elbowFinHalo);

    const foot = buildUmbraPantherPaw(0.118, 0.132, sideSign, mats);
    foot.name = `${legPrefix}Foot`;
    foot.position.set(0, -(hipHeight + elbowY), -0.064);
    lower.add(foot);
  } else {
    const hipHub = buildUmbraJointHub(0.048, 0.056, mats, { showOuterSegments: true });
    hipHub.position.set(sideSign * 0.014, 0.004, 0.012);
    hipHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    leg.add(hipHub);

    // Inset muscular dark femur core cleanly inside outer thigh shield
    const femurCore = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.034, 0.076, 6, 12),
      mats.obsidianDeep
    );
    femurCore.scale.set(0.68, 1.0, 0.92);
    femurCore.position.set(0, -0.042, -0.018);
    femurCore.rotation.x = -0.48;
    leg.add(femurCore);

    const thighShield = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.046, 0.052],
          [0.048, 0.036],
          [0.038, -0.042],
          [-0.024, -0.054],
          [-0.050, -0.006],
        ],
        0.038,
        0.007
      ),
      mats.graphite
    );
    thighShield.rotation.set(-0.28, sideSign * (Math.PI / 2 - 0.12), 0);
    thighShield.position.set(sideSign * 0.016, -0.024, -0.012);
    leg.add(thighShield);

    // Cleanly proud cool silver curved boomerang haunch trim (no z-fighting!)
    const silverThighArc = new THREE.Mesh(
      createBeveledPlateGeom(
        [
          [-0.016, 0.042],
          [0.016, 0.034],
          [0.032, -0.018],
          [0.012, -0.038],
          [-0.012, -0.004],
        ],
        0.012,
        0.003
      ),
      mats.silverTrim
    );
    silverThighArc.rotation.set(-0.22, sideSign * (Math.PI / 2 - 0.10), 0);
    silverThighArc.position.set(sideSign * 0.040, -0.034, -0.016);
    leg.add(silverThighArc);

    const kneeY = -0.090;
    const kneeZ = -0.046;
    const lower = new THREE.Group();
    lower.name = `${legPrefix}Lower`;
    lower.position.set(sideSign * 0.006, kneeY, kneeZ);
    leg.add(lower);

    const kneeHub = buildUmbraJointHub(0.032, 0.042, mats);
    kneeHub.position.set(sideSign * 0.014, 0.004, 0);
    kneeHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    lower.add(kneeHub);

    const tibiaStrut = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.026, 0.074, 6, 12),
      mats.obsidian
    );
    tibiaStrut.position.set(0, -0.032, 0.026);
    tibiaStrut.rotation.x = 0.64;
    lower.add(tibiaStrut);

    const tibiaArmor = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.054, 0.030),
      mats.graphite
    );
    tibiaArmor.position.set(0, -0.028, 0.014);
    tibiaArmor.rotation.x = 0.60;
    lower.add(tibiaArmor);

    const hockFin = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, 0.020), mats.magentaGlow)
    );
    hockFin.name = 'umbraEnergy';
    hockFin.position.set(sideSign * 0.012, -0.054, 0.048);
    hockFin.rotation.x = 0.22;
    lower.add(hockFin);

    const hockFinFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.010), mats.magentaFilament)
    );
    hockFinFilament.name = 'umbraEnergy';
    hockFinFilament.position.set(sideSign * 0.016, -0.054, 0.051);
    hockFinFilament.rotation.x = 0.22;
    lower.add(hockFinFilament);

    const rearTibiaLedPod = noOutline(
      new THREE.Mesh(
        createBeveledPlateGeom(
          [[-0.014, 0.022], [0.014, 0.020], [0.011, -0.018], [-0.011, -0.016]],
          0.010,
          0.002
        ),
        mats.magentaHot
      )
    );
    rearTibiaLedPod.name = 'umbraEnergy';
    rearTibiaLedPod.position.set(sideSign * 0.024, -0.026, 0.014);
    rearTibiaLedPod.rotation.set(0.58, sideSign * Math.PI / 2, 0);
    lower.add(rearTibiaLedPod);

    const rearTibiaHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.050), mats.orbHaloMat)
    );
    rearTibiaHalo.position.set(sideSign * 0.030, -0.036, 0.024);
    rearTibiaHalo.rotation.y = sideSign * Math.PI / 2;
    lower.add(rearTibiaHalo);

    const hockHub = buildUmbraJointHub(0.028, 0.040, mats);
    hockHub.position.set(sideSign * 0.012, -0.068, 0.054);
    hockHub.rotation.y = sideSign < 0 ? Math.PI : 0;
    lower.add(hockHub);

    const metaStrut = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.024, 0.070, 6, 12),
      mats.obsidian
    );
    metaStrut.position.set(0, -0.102, 0.026);
    metaStrut.rotation.x = -0.46;
    lower.add(metaStrut);

    const metaArmor = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.020, 0.030], [0.020, 0.030], [0.016, -0.028], [-0.016, -0.028]],
        0.020,
        0.004
      ),
      mats.graphite
    );
    metaArmor.position.set(0, -0.100, 0.016);
    metaArmor.rotation.x = -0.46;
    lower.add(metaArmor);

    const foot = buildUmbraPantherPaw(0.112, 0.128, sideSign, mats);
    foot.name = `${legPrefix}Foot`;
    foot.position.set(0, -(hipHeight + kneeY), 0.004);
    lower.add(foot);
  }

  return leg;
}

/**
 * Long Graceful S-Curved Panther Tail ('tail' -> 'tailSeg1' -> 'tailSeg2' -> 'tailSeg3')
 * - Alternating obsidian & graphite segments with crisp glowing magenta bands
 * - Sweeps rearward CLEAR behind seat backrest, terminating in a radiant pink-magenta Energy Orb
 */
export function buildUmbraTail(mats: UmbraMaterials): THREE.Group {
  const tail = new THREE.Group();
  tail.name = 'tail';

  const baseHub = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), mats.graphite);
  tail.add(baseHub);

  const buildSeg = (
    rTop: number,
    rBot: number,
    len: number,
    withMagentaBand: boolean,
    withGraphiteArmor: boolean
  ): THREE.Group => {
    const sg = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop * 0.80, rBot * 0.80, len, 12),
      mats.obsidian
    );
    core.position.y = len * 0.5;
    sg.add(core);

    if (withGraphiteArmor) {
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(rTop, rBot, len * 0.62, 12),
        mats.graphite
      );
      sleeve.position.y = len * 0.46;
      sg.add(sleeve);
    }

    if (withMagentaBand) {
      const band = noOutline(
        new THREE.Mesh(
          new THREE.CylinderGeometry(rTop * 0.96, rTop * 1.00, len * 0.22, 14),
          mats.magentaGlow
        )
      );
      band.name = 'umbraEnergy';
      band.position.y = len * 0.86;
      sg.add(band);

      const bandFilament = noOutline(
        new THREE.Mesh(
          new THREE.CylinderGeometry(rTop * 0.99, rTop * 1.02, len * 0.09, 14),
          mats.magentaFilament
        )
      );
      bandFilament.name = 'umbraEnergy';
      bandFilament.position.y = len * 0.86;
      sg.add(bandFilament);
    }

    return sg;
  };

  // Seg 0: sweeps backward-downward cleanly from rear pelvis
  const seg0 = buildSeg(0.023, 0.027, 0.116, true, true);
  seg0.rotation.x = Math.PI * 0.50;
  tail.add(seg0);

  // Seg 1 ('tailSeg1'): smoothly curves upward behind seat
  const tailSeg1 = new THREE.Group();
  tailSeg1.name = 'tailSeg1';
  tailSeg1.position.set(0, -0.002, 0.110);
  tail.add(tailSeg1);

  const seg1Mesh = buildSeg(0.021, 0.023, 0.116, true, false);
  seg1Mesh.rotation.x = Math.PI * 0.28;
  tailSeg1.add(seg1Mesh);

  // Seg 2 ('tailSeg2'): rises gracefully up behind backrest
  const tailSeg2 = new THREE.Group();
  tailSeg2.name = 'tailSeg2';
  tailSeg2.position.set(0, 0.072, 0.088);
  tailSeg1.add(tailSeg2);

  const seg2Mesh = buildSeg(0.018, 0.021, 0.114, true, true);
  seg2Mesh.rotation.x = 0.04;
  tailSeg2.add(seg2Mesh);

  // Seg 3 ('tailSeg3'): slender upward tip stalk holding the glowing Energy Orb
  const tailSeg3 = new THREE.Group();
  tailSeg3.name = 'tailSeg3';
  tailSeg3.position.set(0, 0.112, 0.004);
  tailSeg2.add(tailSeg3);

  const tipStalk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.018, 0.088, 12),
    mats.graphite
  );
  tipStalk.position.set(0, 0.042, -0.010);
  tipStalk.rotation.x = -0.22;
  tailSeg3.add(tipStalk);

  const tipBand = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.020, 12), mats.magentaGlow)
  );
  tipBand.name = 'umbraEnergy';
  tipBand.position.set(0, 0.062, -0.015);
  tipBand.rotation.x = -0.22;
  tailSeg3.add(tipBand);

  const tipBandFilament = noOutline(
    new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.008, 12), mats.magentaFilament)
  );
  tipBandFilament.name = 'umbraEnergy';
  tipBandFilament.position.set(0, 0.062, -0.015);
  tipBandFilament.rotation.x = -0.22;
  tailSeg3.add(tipBandFilament);

  const orbSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.013, 0.018, 12),
    mats.obsidianDeep
  );
  orbSocket.position.set(0, 0.084, -0.020);
  orbSocket.rotation.x = -0.22;
  tailSeg3.add(orbSocket);

  const orbCore = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), mats.magentaHot)
  );
  orbCore.name = 'umbraEnergy';
  orbCore.position.set(0, 0.114, -0.026);
  tailSeg3.add(orbCore);

  const orbFilament = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), mats.magentaFilament)
  );
  orbFilament.name = 'umbraEnergy';
  orbFilament.position.set(0, 0.114, -0.026);
  tailSeg3.add(orbFilament);

  const orbHalo = noOutline(
    new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), mats.orbHaloMat)
  );
  orbHalo.position.set(0, 0.114, -0.026);
  tailSeg3.add(orbHalo);

  return tail;
}

/**
 * Sleek Low-Profile Dorsal Pilot Seat ('pilotSeat') matching Umbra reference:
 * - Seat cushion top strictly at local y = +0.016
 * - Compact high-tech backrest + beveled headrest with glowing Panther Emblem
 * - Brushed silver curved tubular armrests + side skirt slots with glowing horizontal magenta bars
 */
export function buildUmbraPilotSeat(mats: UmbraMaterials): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pilotSeat';

  // 1. Structural Mounting Platform
  const baseBlock = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.108, 0.094], [0.108, 0.094], [0.098, -0.090], [-0.098, -0.090]],
      0.026,
      0.005
    ),
    mats.graphite
  );
  baseBlock.rotation.x = -Math.PI / 2;
  baseBlock.position.set(0, -0.015, 0.004);
  g.add(baseBlock);

  // 2. Dark Cushioned Seat (top strictly at y = +0.016)
  const cushion = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.088, 0.080], [0.088, 0.080], [0.078, -0.080], [-0.078, -0.080]],
      0.022,
      0.006
    ),
    mats.seatLeather
  );
  cushion.rotation.x = -Math.PI / 2;
  cushion.position.set(0, 0.005, 0.0);
  g.add(cushion);

  const cushionPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.130, 0.012, 0.120),
    mats.seatPad
  );
  cushionPad.position.set(0, 0.010, -0.004);
  g.add(cushionPad);

  // 3. Sleek Contoured Backrest + Rounded Headrest Frame + Glowing Panther Emblem
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, 0.010, 0.084);
  backrestGroup.rotation.x = -0.15;
  g.add(backrestGroup);

  const backrestBody = new THREE.Mesh(
    createBeveledPlateGeom(
      [
        [-0.086, -0.080],
        [0.086, -0.080],
        [0.082, 0.056],
        [0.064, 0.096],
        [-0.064, 0.096],
        [-0.082, 0.056],
      ],
      0.030,
      0.006
    ),
    mats.graphite
  );
  backrestBody.position.set(0, 0.086, 0.010);
  backrestGroup.add(backrestBody);

  for (let row = 0; row < 4; row++) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(0.128 - row * 0.004, 0.019, 0.018),
      mats.seatPad
    );
    pad.position.set(0, 0.022 + row * 0.024, -0.006);
    backrestGroup.add(pad);
  }

  // Headrest hood with glowing Panther Emblem
  const headrestHood = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.072, -0.040], [0.072, -0.040], [0.052, 0.040], [-0.052, 0.040]],
      0.034,
      0.006
    ),
    mats.graphite
  );
  headrestHood.position.set(0, 0.158, 0.008);
  backrestGroup.add(headrestHood);

  const headrestGlowRim = noOutline(
    new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.075, -0.043], [0.075, -0.043], [0.055, 0.043], [-0.055, 0.043]],
        0.012,
        0.004
      ),
      mats.magentaGlow
    )
  );
  headrestGlowRim.name = 'umbraEnergy';
  headrestGlowRim.position.set(0, 0.160, 0.010);
  backrestGroup.add(headrestGlowRim);

  const emblemBacking = noOutline(
    new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.062, 0.052), mats.obsidianDeep)
  );
  emblemBacking.position.set(0, 0.156, 0.008);
  backrestGroup.add(emblemBacking);

  const emblemFront = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.054), mats.pantherEmblemMat)
  );
  emblemFront.name = 'umbraEnergy';
  emblemFront.position.set(0, 0.156, -0.0195);
  emblemFront.rotation.y = Math.PI;
  backrestGroup.add(emblemFront);

  const emblemFrontHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.066), mats.orbHaloMat)
  );
  emblemFrontHalo.position.set(0, 0.156, -0.022);
  emblemFrontHalo.rotation.y = Math.PI;
  backrestGroup.add(emblemFrontHalo);

  const emblemBack = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.076, 0.054), mats.pantherEmblemMat)
  );
  emblemBack.name = 'umbraEnergy';
  emblemBack.position.set(0, 0.156, 0.0355);
  backrestGroup.add(emblemBack);

  const emblemBackHalo = noOutline(
    new THREE.Mesh(new THREE.PlaneGeometry(0.092, 0.066), mats.orbHaloMat)
  );
  emblemBackHalo.position.set(0, 0.156, 0.038);
  backrestGroup.add(emblemBackHalo);

  // 4. Brushed Silver Curved Tubular Armrests + Side Skirt Glow Bars
  for (const s of [-1, 1]) {
    const upperSidePod = new THREE.Mesh(
      createBeveledPlateGeom(
        [[-0.032, 0.015], [0.032, 0.015], [0.024, -0.015], [-0.024, -0.015]],
        0.020,
        0.004
      ),
      mats.graphite
    );
    upperSidePod.position.set(s * 0.090, 0.114, 0.008);
    upperSidePod.rotation.y = s * Math.PI / 2;
    backrestGroup.add(upperSidePod);

    const upperSlotGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.012, 0.042), mats.magentaGlow)
    );
    upperSlotGlow.name = 'umbraEnergy';
    upperSlotGlow.position.set(s * 0.099, 0.114, 0.006);
    backrestGroup.add(upperSlotGlow);

    const upperSlotFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.034), mats.magentaFilament)
    );
    upperSlotFilament.name = 'umbraEnergy';
    upperSlotFilament.position.set(s * 0.103, 0.114, 0.006);
    backrestGroup.add(upperSlotFilament);

    const upperSlotHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.024), mats.orbHaloMat)
    );
    upperSlotHalo.position.set(s * 0.106, 0.114, 0.006);
    upperSlotHalo.rotation.y = s * Math.PI / 2;
    backrestGroup.add(upperSlotHalo);

    const skirtHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.032, 0.132),
      mats.graphite
    );
    skirtHousing.position.set(s * 0.104, 0.004, 0.002);
    g.add(skirtHousing);

    const skirtSlotGlow = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.092), mats.magentaGlow)
    );
    skirtSlotGlow.name = 'umbraEnergy';
    skirtSlotGlow.position.set(s * 0.114, 0.006, 0.002);
    g.add(skirtSlotGlow);

    const skirtSlotFilament = noOutline(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.007, 0.078), mats.magentaFilament)
    );
    skirtSlotFilament.name = 'umbraEnergy';
    skirtSlotFilament.position.set(s * 0.119, 0.006, 0.002);
    g.add(skirtSlotFilament);

    const skirtSlotHalo = noOutline(
      new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.030), mats.orbHaloMat)
    );
    skirtSlotHalo.position.set(s * 0.123, 0.006, 0.002);
    skirtSlotHalo.rotation.y = s * Math.PI / 2;
    g.add(skirtSlotHalo);

    // Sleek brushed metallic silver tubular armrests (r = 0.0085)
    const backElbow = new THREE.Mesh(
      new THREE.SphereGeometry(0.0105, 8, 8),
      mats.silverTrim
    );
    backElbow.position.set(s * 0.100, 0.118, 0.056);
    g.add(backElbow);

    const backInwardPipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0085, 0.0085, 0.038, 10),
      mats.silverTrim
    );
    backInwardPipe.rotation.z = Math.PI / 2;
    backInwardPipe.position.set(s * 0.084, 0.118, 0.056);
    g.add(backInwardPipe);

    const backVerticalDrop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0088, 0.0088, 0.062, 10),
      mats.silverTrim
    );
    backVerticalDrop.position.set(s * 0.100, 0.090, 0.052);
    backVerticalDrop.rotation.x = 0.12;
    g.add(backVerticalDrop);

    const midElbow = new THREE.Mesh(
      new THREE.SphereGeometry(0.0105, 8, 8),
      mats.silverTrim
    );
    midElbow.position.set(s * 0.100, 0.060, 0.048);
    g.add(midElbow);

    const armTopRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0088, 0.0088, 0.116, 10),
      mats.silverTrim
    );
    armTopRail.rotation.x = Math.PI / 2;
    armTopRail.position.set(s * 0.100, 0.060, -0.008);
    g.add(armTopRail);

    const armFrontKnee = new THREE.Mesh(
      new THREE.SphereGeometry(0.0105, 8, 8),
      mats.silverTrim
    );
    armFrontKnee.position.set(s * 0.100, 0.060, -0.064);
    g.add(armFrontKnee);

    const armFrontDrop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0088, 0.0095, 0.048, 10),
      mats.silverTrim
    );
    armFrontDrop.position.set(s * 0.100, 0.036, -0.064);
    g.add(armFrontDrop);

    const armAnchor = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.022, 0.026),
      mats.graphite
    );
    armAnchor.position.set(s * 0.100, 0.014, -0.064);
    g.add(armAnchor);
  }

  return g;
}
