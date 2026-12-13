import * as THREE from 'three';
import { CharacterDef } from '../../game/constants';
import {
  BASE_ARM_X,
  BASE_ARM_Y,
  BASE_HEAD_Y,
  BASE_LEG_X,
  BASE_LEG_Y,
  BASE_TORSO_Y,
  LimbAssembly,
  createArticulatedFist,
  finalizeCharacterModel,
} from './robotShared';
import { getRobotVisorTexture } from '../textureGenerator';
import {
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
  createPureBlackVisorScreenMaterial,
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  getCharCrystalNormalTex,
  getClampHazardStripeTexture,
} from './characterMaterials';
import {
  getCachedClampArmorPatch,
  getCachedClampBeveledPlate,
  getCachedClampCrownRib,
  getCachedClampJaw,
  getCachedClampJawGrip,
  getCachedClampLathe,
  getCachedClampRing,
  getCachedClampVisorLens,
} from './clampGeometry';

function markDetail<T extends THREE.Object3D>(obj: T, name?: string): T {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

export interface ClampEnergyMaterials {
  cyanEmissive: THREE.MeshStandardMaterial;
  cyanHotCore: THREE.MeshStandardMaterial;
  cyanGlassOuter: THREE.MeshPhysicalMaterial;
}

export interface ClampRigRefs {
  cranePivot: THREE.Group;
  segA: THREE.Group;
  joint: THREE.Group;
  segB: THREE.Group;
  pistonGroupB: THREE.Group;
  pistonRodB: THREE.Mesh;
  clawHead: THREE.Group;
  leftJaw: THREE.Group;
  rightJaw: THREE.Group;
  pistonAnchorA: [number, number];
  pistonAnchorB: [number, number];
  pistonBaseDist: number;
}

interface ClampPBRMaterials extends ClampEnergyMaterials {
  tealPrimary: THREE.MeshPhysicalMaterial;
  tealSecondary: THREE.MeshPhysicalMaterial;
  yellowIndustrial: THREE.MeshPhysicalMaterial;
  yellowHighlight: THREE.MeshPhysicalMaterial;
  hazardPlateMat: THREE.MeshPhysicalMaterial;
  graphiteStructural: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  silverMetallic: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createClampMaterials(): ClampPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const crystalNormal = getCharCrystalNormalTex();
  const hazardTex = getClampHazardStripeTexture();
  const visorTex = getRobotVisorTexture('clamp', 'idle');

  const tealPrimary = new THREE.MeshPhysicalMaterial({
    color: 0x21bdb8,
    roughness: 0.24,
    roughnessMap: armorRough,
    metalness: 0.36,
    clearcoat: 0.56,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    envMapIntensity: 1.06,
  });

  const tealSecondary = new THREE.MeshPhysicalMaterial({
    color: 0x168f8b,
    roughness: 0.28,
    roughnessMap: armorRough,
    metalness: 0.42,
    clearcoat: 0.44,
    clearcoatRoughness: 0.18,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.15, 0.15),
    envMapIntensity: 1.02,
  });

  const yellowIndustrial = new THREE.MeshPhysicalMaterial({
    color: 0xffb619,
    roughness: 0.22,
    roughnessMap: armorRough,
    metalness: 0.32,
    clearcoat: 0.52,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.15, 0.15),
    envMapIntensity: 1.08,
  });

  const yellowHighlight = new THREE.MeshPhysicalMaterial({
    color: 0xffca42,
    roughness: 0.18,
    roughnessMap: armorRough,
    metalness: 0.38,
    clearcoat: 0.56,
    clearcoatRoughness: 0.12,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.11, 0.11),
    envMapIntensity: 1.12,
  });

  const hazardPlateMat = new THREE.MeshPhysicalMaterial({
    map: hazardTex,
    roughness: 0.24,
    roughnessMap: armorRough,
    metalness: 0.30,
    clearcoat: 0.46,
    clearcoatRoughness: 0.15,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.12, 0.12),
    envMapIntensity: 1.06,
  });

  const graphiteStructural = new THREE.MeshStandardMaterial({
    color: 0x252938,
    roughness: 0.42,
    roughnessMap: carbonRough,
    metalness: 0.66,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 1.02,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x0b0e16,
    roughness: 0.74,
    metalness: 0.30,
  });

  const silverMetallic = new THREE.MeshStandardMaterial({
    color: 0x9aa6ba,
    roughness: 0.16,
    metalness: 0.90,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.09, 0.09),
    envMapIntensity: 1.32,
  });

  const cyanEmissive = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00dcff,
    emissiveIntensity: 2.38,
    roughness: 0.10,
    metalness: 0.08,
    toneMapped: false,
  });

  const cyanHotCore = new THREE.MeshStandardMaterial({
    color: 0xe6feff,
    emissive: 0x72f6ff,
    emissiveIntensity: 3.0,
    roughness: 0.06,
    metalness: 0.04,
    toneMapped: false,
  });

  const cyanGlassOuter = new THREE.MeshPhysicalMaterial({
    color: 0x7df3ff,
    emissive: 0x00a8dd,
    emissiveIntensity: 0.42,
    roughness: 0.05,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.85,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    envMapIntensity: 1.55,
  });

  const visorScreen = createPureBlackVisorScreenMaterial(visorTex, 3.35);

  const visorGlass = createCleanVisorGlassMaterial(0x040b18);

  return {
    tealPrimary,
    tealSecondary,
    yellowIndustrial,
    yellowHighlight,
    hazardPlateMat,
    graphiteStructural,
    cavityDark,
    silverMetallic,
    cyanEmissive,
    cyanHotCore,
    cyanGlassOuter,
    visorScreen,
    visorGlass,
  };
}

/**
 * Updates Clamp's telescoping secondary hydraulic piston across ClawJoint whenever
 * ClawArmSegmentB articulates around X so the chrome piston rod remains locked into
 * its upper clevis lug without detaching or distorting.
 */
export function updateClampCranePistons(rig: ClampRigRefs | undefined, segBRotX: number): void {
  if (!rig) return;
  const [yA, zA] = rig.pistonAnchorA;
  const [yB0, zB0] = rig.pistonAnchorB;
  const c = Math.cos(segBRotX);
  const s = Math.sin(segBRotX);
  const yB = yB0 * c - zB0 * s;
  const zB = yB0 * s + zB0 * c;
  const dy = yB - yA;
  const dz = zB - zA;
  const dist = Math.hypot(dy, dz);
  const angleX = Math.atan2(dz, dy);
  rig.pistonGroupB.rotation.x = angleX;
  const travel = dist - rig.pistonBaseDist;
  rig.pistonRodB.position.y = rig.pistonBaseDist * 0.56 + travel * 0.85;
}

export function buildClampModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createClampMaterials();

  // ============================================================================
  // 1. HEAD, SEGMENTED TURQUOISE HELMET, YELLOW BROW/CREST & CIRCULAR EAR MODULES
  // ============================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const headShell = new THREE.Group();
  headShell.name = 'HeadShell';
  head.add(headShell);

  const innerSkull = new THREE.Mesh(new THREE.SphereGeometry(0.294, 24, 18), mats.cavityDark);
  innerSkull.scale.set(1.06, 0.90, 0.98);
  headShell.add(innerSkull);

  // Articulated graphite neck column + metallic collar ring
  const neckCollar = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.136, 0.088, 18), mats.graphiteStructural),
    'Neck'
  );
  neckCollar.position.set(0, -0.258, 0);
  headShell.add(neckCollar);
  headEx.add(neckCollar);

  const neckRing = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.124, 0.011, 8, 22), mats.tealSecondary)
  );
  neckRing.rotation.x = Math.PI / 2;
  neckRing.position.set(0, -0.242, 0);
  headShell.add(neckRing);
  headEx.add(neckRing);

  const domeRx = 0.312;
  const domeRy = 0.272;
  const domeRz = 0.296;

  // Segmented turquoise upper crown plates + recessed dark crown vents
  const frontUpperCrown = new THREE.Mesh(
    getCachedClampArmorPatch('clamp_head_crown_front', {
      rx: domeRx + 0.002,
      ry: domeRy + 0.002,
      rz: domeRz + 0.002,
      phiStart: -1.10,
      phiEnd: 1.10,
      thetaStart: 0.24,
      thetaEnd: Math.PI * 0.50,
      thickness: 0.020,
      bevelInset: 0.007,
      segPhi: 22,
      segTheta: 12,
    }),
    mats.tealPrimary
  );
  headShell.add(frontUpperCrown);

  for (const s of [-1, 1]) {
    const sideDomePlate = new THREE.Mesh(
      getCachedClampArmorPatch(`clamp_head_side_${s > 0 ? 'R' : 'L'}`, {
        rx: domeRx,
        ry: domeRy,
        rz: domeRz,
        phiStart: s > 0 ? 1.11 : -1.86,
        phiEnd: s > 0 ? 1.86 : -1.11,
        thetaStart: 0.10,
        thetaEnd: Math.PI * 0.49,
        thickness: 0.020,
        bevelInset: 0.007,
        segPhi: 12,
        segTheta: 10,
      }),
      mats.tealPrimary
    );
    headShell.add(sideDomePlate);

    const templeGuard = new THREE.Mesh(
      getCachedClampArmorPatch(`clamp_head_temple_${s > 0 ? 'R' : 'L'}`, {
        rx: domeRx,
        ry: domeRy,
        rz: domeRz,
        phiStart: s > 0 ? 0.90 : -1.36,
        phiEnd: s > 0 ? 1.36 : -0.90,
        thetaStart: -0.22,
        thetaEnd: 0.16,
        thickness: 0.020,
        bevelInset: 0.007,
        segPhi: 10,
        segTheta: 8,
      }),
      mats.tealSecondary
    );
    headShell.add(templeGuard);

    // Dark recessed ventilation groove curving up the upper-side crown
    const crownVent = markDetail(
      new THREE.Mesh(
        getCachedClampCrownRib(
          `clamp_crown_vent_${s > 0 ? 'R' : 'L'}`,
          domeRx + 0.017,
          domeRy + 0.017,
          domeRz + 0.017,
          s * 0.62,
          0.62,
          1.22,
          0.011
        ),
        mats.cavityDark
      )
    );
    headShell.add(crownVent);
    headEx.add(crownVent);
  }

  // Rear segmented turquoise helmet shells + rear cooling pod
  const rearUpperDome = new THREE.Mesh(
    getCachedClampArmorPatch('clamp_head_rear_upper', {
      rx: domeRx,
      ry: domeRy,
      rz: domeRz,
      phiStart: 1.86,
      phiEnd: Math.PI * 2 - 1.86,
      thetaStart: 0.04,
      thetaEnd: Math.PI * 0.50,
      thickness: 0.020,
      bevelInset: 0.007,
      segPhi: 22,
      segTheta: 12,
    }),
    mats.tealPrimary
  );
  headShell.add(rearUpperDome);

  const rearLowerShell = new THREE.Mesh(
    getCachedClampArmorPatch('clamp_head_rear_lower', {
      rx: domeRx - 0.004,
      ry: domeRy,
      rz: domeRz - 0.004,
      phiStart: 1.88,
      phiEnd: Math.PI * 2 - 1.88,
      thetaStart: -0.58,
      thetaEnd: 0.03,
      thickness: 0.018,
      bevelInset: 0.007,
      segPhi: 20,
      segTheta: 10,
    }),
    mats.tealSecondary
  );
  headShell.add(rearLowerShell);

  const rearVentHousing = markDetail(
    new THREE.Mesh(
      getCachedClampBeveledPlate(
        'clamp_head_rear_vent',
        [
          [-0.072, -0.044],
          [0.072, -0.044],
          [0.058, 0.044],
          [-0.058, 0.044],
        ],
        0.034,
        0.007,
        0.007,
        2
      ),
      mats.graphiteStructural
    )
  );
  rearVentHousing.position.set(0, -0.026, -0.304);
  headShell.add(rearVentHousing);
  headEx.add(rearVentHousing);

  const rearVentCyan = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.015, 0.012), mats.cyanEmissive)
  );
  rearVentCyan.position.set(0, -0.026, -0.320);
  headShell.add(rearVentCyan);
  headEx.add(rearVentCyan);

  const rearVentHot = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.008, 0.008), mats.cyanHotCore)
  );
  rearVentHot.position.set(0, -0.026, -0.323);
  headShell.add(rearVentHot);
  headEx.add(rearVentHot);

  const rearVentHalo = createCharacterLedDiscHalo(0x00eeff, 0.060, 0.34, 'clamp_rear_vent_halo');
  rearVentHalo.position.set(0, -0.026, -0.329);
  headShell.add(rearVentHalo);
  headEx.add(rearVentHalo);

  // Industrial Yellow Top Sagittal Crest (beveled segmented ridge across crown)
  const topCrest = markDetail(
    new THREE.Mesh(
      getCachedClampBeveledPlate(
        'clamp_head_top_crest',
        [
          [-0.042, -0.018],
          [0.042, -0.018],
          [0.034, 0.030],
          [-0.034, 0.030],
        ],
        0.240,
        0.007,
        0.007,
        2
      ),
      mats.yellowIndustrial
    )
  );
  topCrest.position.set(0, 0.276, -0.018);
  topCrest.rotation.x = 0.06;
  headShell.add(topCrest);
  headEx.add(topCrest);

  const crestFrontBevel = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.030, 0.095), mats.yellowHighlight)
  );
  crestFrontBevel.position.set(0, 0.256, 0.105);
  crestFrontBevel.rotation.x = 0.56;
  headShell.add(crestFrontBevel);
  headEx.add(crestFrontBevel);

  // Riveted Industrial Yellow Forehead Brow Shield directly above the visor
  const browShield = markDetail(
    new THREE.Mesh(
      getCachedClampArmorPatch('clamp_head_brow_yellow_v2', {
        rx: domeRx + 0.012,
        ry: domeRy + 0.006,
        rz: domeRz + 0.016,
        phiStart: -0.84,
        phiEnd: 0.84,
        thetaStart: 0.16,
        thetaEnd: 0.41,
        thickness: 0.022,
        bevelInset: 0.005,
        segPhi: 22,
        segTheta: 6,
      }),
      mats.yellowIndustrial
    )
  );
  headShell.add(browShield);
  headEx.add(browShield);

  for (const bx of [-0.125, -0.055, 0.055, 0.125]) {
    const browRivet = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 8), mats.silverMetallic)
    );
    const phi = bx * 2.6;
    const theta = 0.32;
    browRivet.position.set(
      (domeRx + 0.035) * Math.cos(theta) * Math.sin(phi),
      (domeRy + 0.026) * Math.sin(theta),
      (domeRz + 0.038) * Math.cos(theta) * Math.cos(phi)
    );
    browRivet.rotation.set(Math.PI / 2 - theta, phi, 0);
    headShell.add(browRivet);
    headEx.add(browRivet);
  }

  // Lower Turquoise Chin & Cheek Guard + Recessed Horizontal Cheek Intake Slits
  const chinCenter = new THREE.Mesh(
    getCachedClampArmorPatch('clamp_head_chin_center', {
      rx: domeRx + 0.003,
      ry: domeRy,
      rz: domeRz + 0.006,
      phiStart: -0.36,
      phiEnd: 0.36,
      thetaStart: -0.60,
      thetaEnd: -0.22,
      thickness: 0.022,
      bevelInset: 0.007,
      segPhi: 14,
      segTheta: 8,
    }),
    mats.tealPrimary
  );
  headShell.add(chinCenter);

  // Subtle vertical center chin seam + silver panel tab (matches reference!)
  const chinSeam = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.068, 0.010), mats.cavityDark)
  );
  chinSeam.position.set(0, -0.114, 0.296);
  chinSeam.rotation.x = 0.40;
  headShell.add(chinSeam);
  headEx.add(chinSeam);

  for (const s of [-1, 1]) {
    const jawCheek = new THREE.Mesh(
      getCachedClampArmorPatch(`clamp_head_jaw_${s > 0 ? 'R' : 'L'}`, {
        rx: domeRx,
        ry: domeRy,
        rz: domeRz,
        phiStart: s > 0 ? 0.37 : -1.34,
        phiEnd: s > 0 ? 1.34 : -0.37,
        thetaStart: -0.58,
        thetaEnd: -0.21,
        thickness: 0.021,
        bevelInset: 0.007,
        segPhi: 14,
        segTheta: 8,
      }),
      mats.tealPrimary
    );
    headShell.add(jawCheek);

    // Two horizontal recessed dark intake slits on each cheek
    for (let vIdx = 0; vIdx < 2; vIdx++) {
      const ventAngle = s * (0.48 + vIdx * 0.03);
      const vy = -0.078 - vIdx * 0.022;
      const slit = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.0085, 0.015), mats.cavityDark)
      );
      slit.position.set(
        Math.sin(ventAngle) * (domeRx + 0.013),
        vy,
        Math.cos(ventAngle) * (domeRz + 0.015)
      );
      slit.rotation.set(0.24, ventAngle, -s * 0.14);
      headShell.add(slit);
      headEx.add(slit);
    }
  }

  // Recessed Panoramic Glossy Black Visor + Focused Cyan LED Eyes
  const visorGroup = new THREE.Group();
  visorGroup.name = 'Visor';

  const visorBezel = markDetail(
    new THREE.Mesh(
      getCachedClampVisorLens(
        'clamp_visor_bezel',
        domeRx - 0.003,
        domeRy - 0.005,
        domeRz + 0.004,
        0.228,
        Math.PI * 0.62,
        38,
        22
      ),
      mats.graphiteStructural
    )
  );
  visorBezel.position.set(0, -0.014, 0.004);
  visorGroup.add(visorBezel);
  headEx.add(visorBezel);

  const screenMesh = markDetail(
    new THREE.Mesh(
      getCachedClampVisorLens(
        'clamp_visor_screen',
        domeRx + 0.005,
        domeRy - 0.009,
        domeRz + 0.010,
        0.205,
        Math.PI * 0.56,
        40,
        24
      ),
      mats.visorScreen
    ),
    'head_screen_mesh'
  );
  screenMesh.position.set(0, -0.014, 0.006);
  screenMesh.renderOrder = 12;
  screenMesh.userData.charId = 'clamp';
  visorGroup.add(screenMesh);
  headEx.add(screenMesh);

  const visorGlassMesh = markDetail(
    new THREE.Mesh(
      getCachedClampVisorLens(
        'clamp_visor_glass',
        domeRx + 0.011,
        domeRy - 0.007,
        domeRz + 0.016,
        0.210,
        Math.PI * 0.57,
        40,
        24
      ),
      mats.visorGlass
    )
  );
  visorGlassMesh.position.set(0, -0.014, 0.007);
  visorGlassMesh.renderOrder = 14;
  visorGroup.add(visorGlassMesh);
  headEx.add(visorGlassMesh);

  head.add(visorGroup);

  // Circular Lateral Ear Sensor Modules (Yellow Housing + Silver Inner Ring + Cyan Glowing Core)
  for (const s of [-1, 1]) {
    const moduleGroup = new THREE.Group();
    moduleGroup.name = s < 0 ? 'LeftHeadModule' : 'RightHeadModule';
    moduleGroup.position.set(s * 0.320, -0.006, -0.008);
    moduleGroup.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;

    const innerBase = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.122, 0.044, 32), mats.graphiteStructural)
    );
    innerBase.rotation.x = Math.PI / 2;
    moduleGroup.add(innerBase);
    headEx.add(innerBase);

    const yellowHousingRing = markDetail(
      new THREE.Mesh(
        getCachedClampRing('clamp_ear_yellow_ring', 0.070, 0.118, 0.038, 0.006, 40),
        mats.yellowIndustrial
      )
    );
    yellowHousingRing.position.z = 0.020;
    moduleGroup.add(yellowHousingRing);
    headEx.add(yellowHousingRing);

    const silverStepRing = markDetail(
      new THREE.Mesh(
        getCachedClampRing('clamp_ear_silver_ring', 0.054, 0.072, 0.022, 0.003, 36),
        mats.silverMetallic
      )
    );
    silverStepRing.position.z = 0.026;
    moduleGroup.add(silverStepRing);
    headEx.add(silverStepRing);

    const cavityBack = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.014, 32), mats.cavityDark)
    );
    cavityBack.rotation.x = Math.PI / 2;
    cavityBack.position.z = 0.024;
    moduleGroup.add(cavityBack);
    headEx.add(cavityBack);

    const cyanOuterRing = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0055, 12, 36), mats.cyanEmissive)
    );
    cyanOuterRing.position.z = 0.033;
    moduleGroup.add(cyanOuterRing);
    headEx.add(cyanOuterRing);

    const cyanDomeCore = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 18), mats.cyanEmissive)
    );
    cyanDomeCore.scale.set(1, 1, 0.56);
    cyanDomeCore.position.z = 0.030;
    moduleGroup.add(cyanDomeCore);
    headEx.add(cyanDomeCore);

    const cyanDomeHot = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.020, 18, 14), mats.cyanHotCore)
    );
    cyanDomeHot.scale.set(1, 1, 0.52);
    cyanDomeHot.position.z = 0.035;
    moduleGroup.add(cyanDomeHot);
    headEx.add(cyanDomeHot);

    const earHalo = createCharacterLedDiscHalo(0x00eeff, 0.092, 0.40, `${moduleGroup.name}_Halo`);
    earHalo.position.z = 0.043;
    moduleGroup.add(earHalo);
    headEx.add(earHalo);

    head.add(moduleGroup);
  }

  // ============================================================================
  // 2. TORSO, X-HARNESS STRAPS, REACTOR CORE, HIP SHIELDS & OVERHEAD CRANE RIG
  // ============================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  const spineGroup = new THREE.Group();
  spineGroup.name = 'Spine';
  const chestGroup = new THREE.Group();
  chestGroup.name = 'Chest';
  const pelvisGroup = new THREE.Group();
  pelvisGroup.name = 'Pelvis';
  torso.add(spineGroup, chestGroup, pelvisGroup);

  // Graphite torso inner chassis & tapered segmented abdomen
  const innerChestChassis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.122, 0.205, 18),
    mats.graphiteStructural
  );
  innerChestChassis.scale.set(1.16, 1.0, 0.84);
  innerChestChassis.position.y = 0.044;
  spineGroup.add(innerChestChassis);

  const lowerAbdomen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.106, 0.098, 0.115, 16),
    mats.graphiteStructural
  );
  lowerAbdomen.scale.set(1.14, 1.0, 0.84);
  lowerAbdomen.position.y = -0.072;
  spineGroup.add(lowerAbdomen);

  // Two horizontal recessed cyan energy indicator bars in center abdomen
  for (let r = 0; r < 2; r++) {
    const abY = -0.030 - r * 0.030;
    const abRecess = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.094 - r * 0.012, 0.019, 0.022), mats.cavityDark)
    );
    abRecess.position.set(0, abY, 0.092);
    chestGroup.add(abRecess);
    torsoEx.add(abRecess);

    const abGlow = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.080 - r * 0.012, 0.011, 0.014), mats.cyanEmissive)
    );
    abGlow.position.set(0, abY, 0.100);
    chestGroup.add(abGlow);
    torsoEx.add(abGlow);

    const abHot = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.062 - r * 0.010, 0.0055, 0.010), mats.cyanHotCore)
    );
    abHot.position.set(0, abY, 0.104);
    chestGroup.add(abHot);
    torsoEx.add(abHot);

    const abHalo = createCharacterLedDiscHalo(0x00eeff, 0.062, 0.34, `clamp_ab_halo_${r}`);
    abHalo.position.set(0, abY, 0.109);
    chestGroup.add(abHalo);
    torsoEx.add(abHalo);
  }

  // Turquoise upper shoulder-collar guards + diagonal X-crossed industrial yellow chest harness
  for (const s of [-1, 1]) {
    const collarTeal = markDetail(
      new THREE.Mesh(
        getCachedClampBeveledPlate(
          'clamp_chest_collar_teal',
          [
            [-0.056, -0.024],
            [0.056, -0.024],
            [0.068, 0.026],
            [-0.048, 0.030],
          ],
          0.092,
          0.007,
          0.007,
          2,
          s < 0
        ),
        mats.tealPrimary
      )
    );
    collarTeal.position.set(s * 0.114, 0.108, 0.022);
    collarTeal.rotation.set(0.16, s * 0.22, -s * 0.24);
    chestGroup.add(collarTeal);
    torsoEx.add(collarTeal);

    // Upper diagonal yellow harness arm (going outward-up from chest core)
    const upperStrap = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.044, 0.046), mats.yellowIndustrial)
    );
    upperStrap.position.set(s * 0.092, 0.096, 0.104);
    upperStrap.rotation.set(-0.14, s * 0.34, s * 0.42);
    chestGroup.add(upperStrap);
    torsoEx.add(upperStrap);

    const strapBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 12), mats.silverMetallic)
    );
    strapBolt.rotation.x = Math.PI / 2;
    strapBolt.position.set(s * 0.132, 0.114, 0.110);
    chestGroup.add(strapBolt);
    torsoEx.add(strapBolt);

    // Lower diagonal yellow harness arm (viewer-left -X uses contoured diagonal hazard striping)
    const lowerStrap = markDetail(
      new THREE.Mesh(
        getCachedClampBeveledPlate(
          'clamp_lower_strap_plate',
          [
            [-0.068, -0.021],
            [0.068, -0.021],
            [0.068, 0.021],
            [-0.068, 0.021],
          ],
          0.040,
          0.004,
          0.004,
          2,
          false,
          true,
          s < 0
        ),
        s < 0 ? mats.hazardPlateMat : mats.yellowIndustrial
      )
    );
    lowerStrap.position.set(s * 0.088, 0.016, 0.104);
    lowerStrap.rotation.set(0.08, s * 0.34, -s * 0.38);
    chestGroup.add(lowerStrap);
    torsoEx.add(lowerStrap);
  }

  // Central Circular Cyan Reactor Core (Yellow Bevel Ring + Silver Rim + Cyan Core + Glass Lens)
  const chestCoreGroup = new THREE.Group();
  chestCoreGroup.position.set(0, 0.056, 0.120);

  const coreBase = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.036, 32), mats.graphiteStructural)
  );
  coreBase.rotation.x = Math.PI / 2;
  chestCoreGroup.add(coreBase);
  torsoEx.add(coreBase);

  const coreYellowRing = markDetail(
    new THREE.Mesh(
      getCachedClampRing('clamp_chest_core_yellow', 0.044, 0.068, 0.020, 0.005, 40),
      mats.yellowIndustrial
    )
  );
  coreYellowRing.position.z = 0.015;
  chestCoreGroup.add(coreYellowRing);
  torsoEx.add(coreYellowRing);

  const coreSilverRing = markDetail(
    new THREE.Mesh(
      getCachedClampRing('clamp_chest_core_silver', 0.036, 0.047, 0.014, 0.003, 36),
      mats.silverMetallic
    )
  );
  coreSilverRing.position.z = 0.021;
  chestCoreGroup.add(coreSilverRing);
  torsoEx.add(coreSilverRing);

  const coreCyanEmitter = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.034, 24, 18), mats.cyanEmissive)
  );
  coreCyanEmitter.scale.set(1, 1, 0.54);
  coreCyanEmitter.position.z = 0.024;
  chestCoreGroup.add(coreCyanEmitter);
  torsoEx.add(coreCyanEmitter);

  const coreHotSpot = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.020, 18, 14), mats.cyanHotCore)
  );
  coreHotSpot.scale.set(1, 1, 0.50);
  coreHotSpot.position.z = 0.030;
  chestCoreGroup.add(coreHotSpot);
  torsoEx.add(coreHotSpot);

  const coreGlassLens = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.038, 24, 18), mats.cyanGlassOuter)
  );
  coreGlassLens.scale.set(1, 1, 0.46);
  coreGlassLens.position.z = 0.027;
  chestCoreGroup.add(coreGlassLens);
  torsoEx.add(coreGlassLens);

  const chestCoreHalo = createCharacterLedOrbHalo(0x00f4ff, 0.098, 0.48, 'clamp_chest_core_halo');
  chestCoreHalo.position.z = 0.032;
  chestCoreGroup.add(chestCoreHalo);
  torsoEx.add(chestCoreHalo);

  chestGroup.add(chestCoreGroup);

  // Armored Waist Belt, Graphite Pelvis Block & Flared Turquoise Hip Armor Shields
  const waistBelt = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.114, 0.034, 18), mats.graphiteStructural)
  );
  waistBelt.scale.set(1.15, 1.0, 0.86);
  waistBelt.position.set(0, -0.104, 0.004);
  pelvisGroup.add(waistBelt);
  torsoEx.add(waistBelt);

  const frontCodpiece = new THREE.Mesh(
    getCachedClampBeveledPlate(
      'clamp_pelvis_codpiece',
      [
        [-0.038, -0.052],
        [0.038, -0.052],
        [0.056, 0.034],
        [-0.056, 0.034],
      ],
      0.044,
      0.006,
      0.006,
      2
    ),
    mats.graphiteStructural
  );
  frontCodpiece.position.set(0, -0.132, 0.092);
  pelvisGroup.add(frontCodpiece);

  const codpieceSilverTrim = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.020, 0.020), mats.silverMetallic)
  );
  codpieceSilverTrim.position.set(0, -0.166, 0.094);
  pelvisGroup.add(codpieceSilverTrim);
  torsoEx.add(codpieceSilverTrim);

  for (const s of [-1, 1]) {
    const hipShield = markDetail(
      new THREE.Mesh(
        getCachedClampBeveledPlate(
          'clamp_hip_shield',
          [
            [-0.060, -0.054],
            [0.054, -0.044],
            [0.064, 0.036],
            [-0.046, 0.042],
          ],
          0.032,
          0.007,
          0.007,
          2,
          s < 0
        ),
        mats.tealPrimary
      )
    );
    hipShield.position.set(s * 0.156, -0.124, 0.022);
    hipShield.rotation.set(0.08, s * 1.12, s * 0.28);
    pelvisGroup.add(hipShield);
    torsoEx.add(hipShield);

    const hipPin = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), mats.silverMetallic)
    );
    hipPin.position.set(s * 0.172, -0.112, 0.036);
    hipPin.rotation.z = s * 1.1;
    pelvisGroup.add(hipPin);
    torsoEx.add(hipPin);
  }

  // Rear Torso Armor Plate & Twin Exhaust Vents
  const backCarapace = new THREE.Mesh(
    getCachedClampBeveledPlate(
      'clamp_back_armor',
      [
        [-0.105, -0.068],
        [0.105, -0.068],
        [0.152, 0.098],
        [-0.152, 0.098],
      ],
      0.048,
      0.008,
      0.008,
      2
    ),
    mats.tealSecondary
  );
  backCarapace.position.set(0, 0.044, -0.096);
  torso.add(backCarapace);

  const rearSpineBlock = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.145, 0.046), mats.graphiteStructural)
  );
  rearSpineBlock.position.set(-0.042, 0.028, -0.132);
  torso.add(rearSpineBlock);
  torsoEx.add(rearSpineBlock);

  const rearVentGlow = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.022, 0.014), mats.cyanEmissive)
  );
  rearVentGlow.position.set(-0.042, 0.056, -0.156);
  torso.add(rearVentGlow);
  torsoEx.add(rearVentGlow);

  const rearVentHotBar = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.011, 0.010), mats.cyanHotCore)
  );
  rearVentHotBar.position.set(-0.042, 0.056, -0.160);
  torso.add(rearVentHotBar);
  torsoEx.add(rearVentHotBar);

  const rearSpineHalo = createCharacterLedDiscHalo(0x00eeff, 0.052, 0.32, 'clamp_rear_spine_halo');
  rearSpineHalo.position.set(-0.042, 0.056, -0.165);
  torso.add(rearSpineHalo);
  torsoEx.add(rearSpineHalo);

  const rearBeltPod = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.046, 0.044), mats.yellowIndustrial)
  );
  rearBeltPod.position.set(0, -0.110, -0.116);
  torso.add(rearBeltPod);
  torsoEx.add(rearBeltPod);

  // ============================================================================
  // 2B. OVERHEAD MECHANICAL CRANE & 2-JAW HYDRAULIC CLAW (Viewer-Right +X)
  // ClawBase -> ClawBaseRotation (clamp_scorpion_crane) -> ClawArmSegmentA
  // -> ClawJoint -> ClawArmSegmentB -> ClawHydraulicPistons -> ClawHead (clamp_claw)
  // -> LeftJaw & RightJaw
  // ============================================================================
  const clawBase = new THREE.Group();
  clawBase.name = 'ClawBase';
  clawBase.position.set(0.155, 0.165, -0.195);
  torso.add(clawBase);
  torsoEx.add(clawBase);

  const baseMountFlange = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.112, 0.072, 18), mats.graphiteStructural)
  );
  baseMountFlange.rotation.x = Math.PI / 2;
  clawBase.add(baseMountFlange);
  torsoEx.add(baseMountFlange);

  const baseYellowCollar = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.092, 0.068, 16), mats.yellowIndustrial)
  );
  baseYellowCollar.position.set(0.015, 0.020, -0.022);
  clawBase.add(baseYellowCollar);
  torsoEx.add(baseYellowCollar);

  // Swiveling Crane Root (name = 'clamp_scorpion_crane' for animator compatibility)
  const cranePivot = new THREE.Group();
  cranePivot.name = 'clamp_scorpion_crane';
  clawBase.add(cranePivot);
  torsoEx.add(cranePivot);

  const baseRotatorTag = new THREE.Group();
  baseRotatorTag.name = 'ClawBaseRotation';
  cranePivot.add(baseRotatorTag);

  // ClawArmSegmentA: Lower angled yellow & graphite boom rising behind +X shoulder to ClawJoint
  const segA = new THREE.Group();
  segA.name = 'ClawArmSegmentA';
  segA.position.set(0.025, 0.025, -0.025);
  cranePivot.add(segA);

  const segALength = 0.58;
  const segABoomGroup = new THREE.Group();
  // Tilt segment A outward (+X) and back (-Z) to place ClawJoint cleanly outside & behind right helmet
  segABoomGroup.rotation.set(-0.20, 0, -0.34);

  const segABody = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.104, segALength, 0.112), mats.yellowIndustrial)
  );
  segABody.position.y = segALength * 0.5;
  segABoomGroup.add(segABody);
  torsoEx.add(segABody);

  const segAGraphiteSpine = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.068, segALength * 0.90, 0.124), mats.graphiteStructural)
  );
  segAGraphiteSpine.position.y = segALength * 0.5;
  segABoomGroup.add(segAGraphiteSpine);
  torsoEx.add(segAGraphiteSpine);

  const segAChannel = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.112, segALength * 0.68, 0.044), mats.cavityDark)
  );
  segAChannel.position.y = segALength * 0.5;
  segABoomGroup.add(segAChannel);
  torsoEx.add(segAChannel);

  // Lower hydraulic damper along back of Segment A
  const segAPistonBarrel = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.26, 12), mats.graphiteStructural)
  );
  segAPistonBarrel.position.set(0.032, 0.16, -0.076);
  segABoomGroup.add(segAPistonBarrel);
  torsoEx.add(segAPistonBarrel);

  const segAPistonRod = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 12), mats.silverMetallic)
  );
  segAPistonRod.position.set(0.032, 0.34, -0.076);
  segABoomGroup.add(segAPistonRod);
  torsoEx.add(segAPistonRod);

  segA.add(segABoomGroup);

  // Exact world-aligned tip of Segment A in cranePivot space:
  // Apply segABoomGroup rotation (-0.16 X, -0.25 Z) to (0, segALength, 0):
  const jointOffset = new THREE.Vector3(0, segALength, 0).applyEuler(segABoomGroup.rotation);
  const clawJoint = new THREE.Group();
  clawJoint.name = 'ClawJoint';
  clawJoint.position.set(
    segA.position.x + jointOffset.x,
    segA.position.y + jointOffset.y,
    segA.position.z + jointOffset.z
  );
  cranePivot.add(clawJoint);

  // Prominent Circular Drum Joint (Yellow Outer Housing + Graphite Core + Glowing Cyan Center Cap)
  const jointYellowOuter = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.132, 32), mats.yellowIndustrial)
  );
  jointYellowOuter.rotation.z = Math.PI / 2;
  clawJoint.add(jointYellowOuter);
  torsoEx.add(jointYellowOuter);

  const jointGraphiteCore = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.144, 28), mats.graphiteStructural)
  );
  jointGraphiteCore.rotation.z = Math.PI / 2;
  clawJoint.add(jointGraphiteCore);
  torsoEx.add(jointGraphiteCore);

  const jointSilverRing = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.150, 24), mats.silverMetallic)
  );
  jointSilverRing.rotation.z = Math.PI / 2;
  clawJoint.add(jointSilverRing);
  torsoEx.add(jointSilverRing);

  const jointCyanCap = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.156, 24), mats.cyanEmissive)
  );
  jointCyanCap.rotation.z = Math.PI / 2;
  clawJoint.add(jointCyanCap);
  torsoEx.add(jointCyanCap);

  for (const jSide of [-1, 1]) {
    const jointHot = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 16), mats.cyanHotCore)
    );
    jointHot.rotation.z = Math.PI / 2;
    jointHot.position.x = jSide * 0.078;
    clawJoint.add(jointHot);
    torsoEx.add(jointHot);

    const jointHalo = createCharacterLedDiscHalo(0x00eeff, 0.054, 0.34, `clamp_joint_halo_${jSide}`);
    jointHalo.position.x = jSide * 0.085;
    jointHalo.rotation.y = (jSide * Math.PI) / 2;
    clawJoint.add(jointHalo);
    torsoEx.add(jointHalo);
  }

  // ClawArmSegmentB: Upper heavy beveled yellow & graphite crane boom extending up-right-forward
  const segB = new THREE.Group();
  segB.name = 'ClawArmSegmentB';
  clawJoint.add(segB);

  const segBEnd = new THREE.Vector3(0.245, 0.255, 0.320);
  const segBLen = segBEnd.length();
  const segBDir = segBEnd.clone().normalize();
  const segBQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), segBDir);

  const segBBeamGroup = new THREE.Group();
  segBBeamGroup.quaternion.copy(segBQuat);

  const segBYellowMain = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.118, segBLen, 0.114), mats.yellowIndustrial)
  );
  segBYellowMain.position.y = segBLen * 0.5;
  segBBeamGroup.add(segBYellowMain);
  torsoEx.add(segBYellowMain);

  // Raised yellow side-flange bevel plates & recessed dark side slot + silver hinge rivets (matching reference!)
  for (const sx of [-1, 1]) {
    const sideSlot = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, segBLen * 0.62, 0.044), mats.cavityDark)
    );
    sideSlot.position.set(sx * 0.058, segBLen * 0.48, 0);
    segBBeamGroup.add(sideSlot);
    torsoEx.add(sideSlot);

    const upperFlange = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, segBLen * 0.22, 0.126), mats.yellowHighlight)
    );
    upperFlange.position.set(sx * 0.056, segBLen * 0.78, 0);
    segBBeamGroup.add(upperFlange);
    torsoEx.add(upperFlange);

    const lowerPin = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 10), mats.silverMetallic)
    );
    lowerPin.rotation.z = Math.PI / 2;
    lowerPin.position.set(sx * 0.062, segBLen * 0.26, 0.028);
    segBBeamGroup.add(lowerPin);
    torsoEx.add(lowerPin);

    const upperPin = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 10), mats.silverMetallic)
    );
    upperPin.rotation.z = Math.PI / 2;
    upperPin.position.set(sx * 0.064, segBLen * 0.86, 0);
    segBBeamGroup.add(upperPin);
    torsoEx.add(upperPin);
  }

  // Graphite top spine rib along Segment B
  const segBTopRib = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.072, segBLen * 0.78, 0.026), mats.graphiteStructural)
  );
  segBTopRib.position.set(0, segBLen * 0.50, -0.058);
  segBBeamGroup.add(segBTopRib);
  torsoEx.add(segBTopRib);

  segB.add(segBBeamGroup);

  // Articulated Telescoping Hydraulic Piston Assembly bridging ClawArmSegmentA -> ClawArmSegmentB
  const pistonAnchorA: [number, number] = [-0.145, 0.065]; // in clawJoint YZ (fixed on lower boom side)
  const pistonAnchorB: [number, number] = [0.095, 0.165];  // in segB YZ (on underside of Segment B)
  const pistonBaseDist = Math.hypot(
    pistonAnchorB[0] - pistonAnchorA[0],
    pistonAnchorB[1] - pistonAnchorA[1]
  );

  const pistonGroupB = new THREE.Group();
  pistonGroupB.name = 'ClawHydraulicPistons';
  pistonGroupB.position.set(0.085, pistonAnchorA[0], pistonAnchorA[1]);
  clawJoint.add(pistonGroupB);

  const pistonClevisA = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.044, 12), mats.silverMetallic)
  );
  pistonClevisA.rotation.z = Math.PI / 2;
  pistonGroupB.add(pistonClevisA);
  torsoEx.add(pistonClevisA);

  const pistonBarrelB = markDetail(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.027, pistonBaseDist * 0.54, 12),
      mats.graphiteStructural
    )
  );
  pistonBarrelB.position.y = pistonBaseDist * 0.27;
  pistonGroupB.add(pistonBarrelB);
  torsoEx.add(pistonBarrelB);

  const pistonSealRing = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.018, 12), mats.silverMetallic)
  );
  pistonSealRing.position.y = pistonBaseDist * 0.53;
  pistonGroupB.add(pistonSealRing);
  torsoEx.add(pistonSealRing);

  const pistonRodB = markDetail(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, pistonBaseDist * 0.58, 12),
      mats.silverMetallic
    ),
    'ClawPistonRodB'
  );
  pistonRodB.position.y = pistonBaseDist * 0.56;
  pistonGroupB.add(pistonRodB);
  torsoEx.add(pistonRodB);

  // ClawHead (name = 'clamp_claw' for animator compatibility, mounted at tip of Segment B)
  const clawHead = new THREE.Group();
  clawHead.name = 'clamp_claw';
  clawHead.position.copy(segBEnd);
  clawHead.rotation.set(0.04, -0.06, 0.04);
  segB.add(clawHead);

  // Heavy Graphite Upper Turret Block + Silver Collars + Bottom Glowing Cyan Indicator Bar
  const clawUpperHousing = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.104, 0.118, 18), mats.graphiteStructural),
    'ClawHead'
  );
  clawUpperHousing.position.y = 0.018;
  clawHead.add(clawUpperHousing);
  torsoEx.add(clawUpperHousing);

  const clawTopCap = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.114, 0.042, 16), mats.graphiteStructural)
  );
  clawTopCap.position.y = 0.088;
  clawHead.add(clawTopCap);
  torsoEx.add(clawTopCap);

  const clawSideJointL = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.245, 14), mats.silverMetallic)
  );
  clawSideJointL.rotation.z = Math.PI / 2;
  clawSideJointL.position.set(0, 0.028, 0);
  clawHead.add(clawSideJointL);
  torsoEx.add(clawSideJointL);

  const clawCyanBar = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.024, 0.132), mats.cyanEmissive)
  );
  clawCyanBar.position.set(0, -0.024, 0.048);
  clawHead.add(clawCyanBar);
  torsoEx.add(clawCyanBar);

  const clawCyanHot = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.020), mats.cyanHotCore)
  );
  clawCyanHot.position.set(0, -0.024, 0.106);
  clawHead.add(clawCyanHot);
  torsoEx.add(clawCyanHot);

  const clawBarHalo = createCharacterLedOrbHalo(0x00f2ff, 0.084, 0.42, 'clamp_claw_bar_halo');
  clawBarHalo.position.set(0, -0.024, 0.092);
  clawHead.add(clawBarHalo);
  torsoEx.add(clawBarHalo);

  const clawLowerNeck = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.074, 16), mats.graphiteStructural)
  );
  clawLowerNeck.position.y = -0.056;
  clawHead.add(clawLowerNeck);
  torsoEx.add(clawLowerNeck);

  const clawSilverCollar = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.010, 8, 22), mats.silverMetallic)
  );
  clawSilverCollar.rotation.x = Math.PI / 2;
  clawSilverCollar.position.y = -0.044;
  clawHead.add(clawSilverCollar);
  torsoEx.add(clawSilverCollar);

  // Center Clevis Mount Plate with Silver Bolt
  const clevisBlock = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.052, 0.092), mats.graphiteStructural)
  );
  clevisBlock.position.set(0, -0.096, 0);
  clawHead.add(clevisBlock);
  torsoEx.add(clevisBlock);

  const clevisCenterBolt = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.102, 12), mats.silverMetallic)
  );
  clevisCenterBolt.rotation.x = Math.PI / 2;
  clevisCenterBolt.position.set(0, -0.096, 0);
  clawHead.add(clevisCenterBolt);
  torsoEx.add(clevisCenterBolt);

  // Symmetrical 2-Jaw Pincer System (LeftJaw & RightJaw) with Stepped Graphite Grip Pads
  const buildJaw = (sideSign: -1 | 1, name: string): THREE.Group => {
    const jawGroup = new THREE.Group();
    jawGroup.name = name;
    jawGroup.position.set(sideSign * 0.068, -0.096, 0);

    const hingeDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.092, 14), mats.graphiteStructural)
    );
    hingeDrum.rotation.x = Math.PI / 2;
    jawGroup.add(hingeDrum);
    torsoEx.add(hingeDrum);

    const hingePin = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.100, 12), mats.silverMetallic)
    );
    hingePin.rotation.x = Math.PI / 2;
    jawGroup.add(hingePin);
    torsoEx.add(hingePin);

    const jawBody = markDetail(
      new THREE.Mesh(getCachedClampJaw('clamp_jaw_body', sideSign), mats.yellowIndustrial)
    );
    jawGroup.add(jawBody);
    torsoEx.add(jawBody);

    const gripPad = markDetail(
      new THREE.Mesh(getCachedClampJawGrip('clamp_jaw_grip', sideSign), mats.graphiteStructural)
    );
    jawGroup.add(gripPad);
    torsoEx.add(gripPad);

    return jawGroup;
  };

  const leftJaw = buildJaw(-1, 'LeftJaw');
  const rightJaw = buildJaw(1, 'RightJaw');
  clawHead.add(leftJaw, rightJaw);

  // Initialize telescoping piston alignment at rest pose
  const rigRefs: ClampRigRefs = {
    cranePivot,
    segA,
    joint: clawJoint,
    segB,
    pistonGroupB,
    pistonRodB,
    clawHead,
    leftJaw,
    rightJaw,
    pistonAnchorA,
    pistonAnchorB,
    pistonBaseDist,
  };
  updateClampCranePistons(rigRefs, 0);

  // ============================================================================
  // 3. ASYMMETRIC ARMS (HAZARD PAULDRON + TEAL VENT GAUNTLET vs DOT PAULDRON + CYAN CAPSULE)
  // ============================================================================
  const buildClampArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1; // -1 = viewer-left, +1 = viewer-right
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();
    const ix = -sign * 0.026;

    const shoulderGroup = new THREE.Group();
    shoulderGroup.name = side === 'left' ? 'LeftShoulder' : 'RightShoulder';
    arm.add(shoulderGroup);

    const shoulderJoint = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 12), mats.graphiteStructural)
    );
    shoulderJoint.position.set(ix, -0.004, 0);
    shoulderGroup.add(shoulderJoint);
    ex.add(shoulderJoint);

    const pauldron = new THREE.Group();
    pauldron.position.set(ix + sign * 0.012, 0.024, 0);
    pauldron.rotation.z = -sign * 0.18;

    if (side === 'left') {
      // VIEWER-LEFT: Wide Industrial Yellow Shoulder Pauldron with Contoured Black Hazard Stripes + Teal Trim
      const mainPauldronShell = markDetail(
        new THREE.Mesh(
          getCachedClampArmorPatch('clamp_pauldron_left', {
            rx: 0.124,
            ry: 0.106,
            rz: 0.122,
            phiStart: -Math.PI * 0.55,
            phiEnd: Math.PI * 0.55,
            thetaStart: 0.08,
            thetaEnd: Math.PI * 0.48,
            thickness: 0.020,
            bevelInset: 0.007,
            segPhi: 26,
            segTheta: 14,
          }),
          mats.yellowIndustrial
        )
      );
      mainPauldronShell.rotation.y = -Math.PI * 0.5;
      pauldron.add(mainPauldronShell);
      ex.add(mainPauldronShell);

      // Flush contoured diagonal hazard-striped upper armor panel on front slope of left shoulder
      const hazardArmorOverlay = markDetail(
        new THREE.Mesh(
          getCachedClampArmorPatch('clamp_pauldron_hazard_overlay', {
            rx: 0.1255,
            ry: 0.1075,
            rz: 0.1235,
            phiStart: -0.14,
            phiEnd: 1.02,
            thetaStart: 0.22,
            thetaEnd: 0.46,
            thickness: 0.0215,
            bevelInset: 0.004,
            segPhi: 22,
            segTheta: 10,
          }),
          mats.hazardPlateMat
        )
      );
      hazardArmorOverlay.rotation.y = -Math.PI * 0.5;
      pauldron.add(hazardArmorOverlay);
      ex.add(hazardArmorOverlay);

      // Turquoise lower edge wing & recessed silver bolts
      const tealCuffRim = markDetail(
        new THREE.Mesh(
          getCachedClampBeveledPlate(
            'clamp_pauldron_teal_rim_L',
            [
              [-0.072, -0.022],
              [0.072, -0.022],
              [0.062, 0.024],
              [-0.062, 0.024],
            ],
            0.030,
            0.006,
            0.006,
            2
          ),
          mats.tealPrimary
        )
      );
      tealCuffRim.position.set(-0.102, -0.014, 0.006);
      tealCuffRim.rotation.set(0, -Math.PI * 0.5, 0.24);
      pauldron.add(tealCuffRim);
      ex.add(tealCuffRim);
    } else {
      // VIEWER-RIGHT: Stepped Yellow + Turquoise Pauldron with Glowing Circular Cyan Indicator Dot
      const rightYellowDome = markDetail(
        new THREE.Mesh(
          getCachedClampArmorPatch('clamp_pauldron_right', {
            rx: 0.112,
            ry: 0.098,
            rz: 0.114,
            phiStart: -Math.PI * 0.52,
            phiEnd: Math.PI * 0.52,
            thetaStart: 0.10,
            thetaEnd: Math.PI * 0.48,
            thickness: 0.019,
            bevelInset: 0.007,
            segPhi: 26,
            segTheta: 14,
          }),
          mats.yellowIndustrial
        )
      );
      rightYellowDome.rotation.y = Math.PI * 0.5;
      pauldron.add(rightYellowDome);
      ex.add(rightYellowDome);

      const tealLowerWing = markDetail(
        new THREE.Mesh(
          getCachedClampBeveledPlate(
            'clamp_pauldron_teal_wing_R',
            [
              [-0.066, -0.024],
              [0.066, -0.024],
              [0.056, 0.026],
              [-0.056, 0.026],
            ],
            0.028,
            0.006,
            0.006,
            2
          ),
          mats.tealPrimary
        )
      );
      tealLowerWing.position.set(0.096, -0.018, 0.008);
      tealLowerWing.rotation.set(0, Math.PI * 0.5, -0.22);
      pauldron.add(tealLowerWing);
      ex.add(tealLowerWing);

      // Circular glowing cyan dot on outer face of right shoulder
      const dotBezel = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.014, 22), mats.graphiteStructural)
      );
      dotBezel.rotation.z = Math.PI / 2;
      dotBezel.position.set(0.098, 0.036, 0.032);
      pauldron.add(dotBezel);
      ex.add(dotBezel);

      const cyanDot = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.018, 20), mats.cyanEmissive)
      );
      cyanDot.rotation.z = Math.PI / 2;
      cyanDot.position.set(0.100, 0.036, 0.032);
      pauldron.add(cyanDot);
      ex.add(cyanDot);

      const cyanDotHot = markDetail(
        new THREE.Mesh(new THREE.SphereGeometry(0.009, 14, 12), mats.cyanHotCore)
      );
      cyanDotHot.scale.set(0.5, 1, 1);
      cyanDotHot.position.set(0.107, 0.036, 0.032);
      pauldron.add(cyanDotHot);
      ex.add(cyanDotHot);

      const cyanDotHalo = createCharacterLedDiscHalo(0x00eeff, 0.038, 0.34, 'clamp_shoulder_dot_halo');
      cyanDotHalo.position.set(0.114, 0.036, 0.032);
      cyanDotHalo.rotation.y = Math.PI / 2;
      pauldron.add(cyanDotHalo);
      ex.add(cyanDotHalo);
    }

    shoulderGroup.add(pauldron);

    // Upper Arm (graphite cylinder + rotary elbow drum + silver cap)
    const upperArmGroup = new THREE.Group();
    upperArmGroup.name = side === 'left' ? 'LeftUpperArm' : 'RightUpperArm';

    const upperShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.040, 0.088, 14),
      mats.graphiteStructural
    );
    upperShaft.position.set(ix, -0.072, 0);
    upperArmGroup.add(upperShaft);

    const elbowDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.082, 14), mats.graphiteStructural)
    );
    elbowDrum.rotation.z = Math.PI / 2;
    elbowDrum.position.set(ix, -0.118, 0);
    upperArmGroup.add(elbowDrum);
    ex.add(elbowDrum);

    const elbowCap = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.090, 12), mats.silverMetallic)
    );
    elbowCap.rotation.z = Math.PI / 2;
    elbowCap.position.set(ix, -0.118, 0);
    upperArmGroup.add(elbowCap);
    ex.add(elbowCap);
    arm.add(upperArmGroup);

    // Forearm Group (Asymmetric Left vs Right)
    const lowerArmGroup = new THREE.Group();
    lowerArmGroup.name = side === 'left' ? 'LeftLowerArm' : 'RightLowerArm';
    lowerArmGroup.position.set(ix, -0.198, 0);

    const upperElbowCollar = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.076, 0.026, 16), mats.yellowIndustrial)
    );
    upperElbowCollar.position.y = 0.052;
    lowerArmGroup.add(upperElbowCollar);
    ex.add(upperElbowCollar);

    const forearmSleeve = new THREE.Mesh(
      getCachedClampLathe(
        'clamp_forearm_sleeve',
        [
          [0.01, -0.058],
          [0.082, -0.058],
          [0.088, -0.004],
          [0.076, 0.044],
          [0.01, 0.044],
        ],
        20
      ),
      mats.yellowIndustrial
    );
    lowerArmGroup.add(forearmSleeve);

    if (side === 'left') {
      // VIEWER-LEFT FOREARM: Prominent Turquoise Outer-Front Armor Shield with 3 Horizontal Cyan Vent Slits
      const leftShieldGroup = new THREE.Group();
      leftShieldGroup.rotation.y = 0.36; // angle slightly forward so shield + vents read clearly in front & side views

      const tealOuterCuff = markDetail(
        new THREE.Mesh(
          getCachedClampBeveledPlate(
            'clamp_forearm_teal_shield',
            [
              [-0.056, -0.050],
              [0.056, -0.050],
              [0.062, 0.044],
              [-0.062, 0.044],
            ],
            0.038,
            0.006,
            0.006,
            2
          ),
          mats.tealPrimary
        )
      );
      tealOuterCuff.position.set(-0.074, -0.002, 0.006);
      tealOuterCuff.rotation.y = -Math.PI * 0.5;
      leftShieldGroup.add(tealOuterCuff);
      ex.add(tealOuterCuff);

      // Three horizontal recessed dark vents with glowing cyan strips inside
      for (let v = 0; v < 3; v++) {
        const vy = 0.020 - v * 0.022;
        const ventPocket = markDetail(
          new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.013, 0.058), mats.cavityDark)
        );
        ventPocket.position.set(-0.090, vy, 0.008);
        leftShieldGroup.add(ventPocket);
        ex.add(ventPocket);

        const ventCyan = markDetail(
          new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.0075, 0.048), mats.cyanEmissive)
        );
        ventCyan.position.set(-0.094, vy, 0.008);
        leftShieldGroup.add(ventCyan);
        ex.add(ventCyan);

        const ventHot = markDetail(
          new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.004, 0.036), mats.cyanHotCore)
        );
        ventHot.position.set(-0.097, vy, 0.008);
        leftShieldGroup.add(ventHot);
        ex.add(ventHot);
      }

      const forearmVentsHalo = createCharacterLedDiscHalo(0x00eeff, 0.056, 0.34, 'clamp_forearm_vents_halo');
      forearmVentsHalo.position.set(-0.104, -0.002, 0.008);
      forearmVentsHalo.rotation.y = -Math.PI / 2;
      leftShieldGroup.add(forearmVentsHalo);
      ex.add(forearmVentsHalo);

      lowerArmGroup.add(leftShieldGroup);
    } else {
      // VIEWER-RIGHT FOREARM: Yellow Armored Cuff + External Cylindrical Translucent Cyan Energy Capsule
      const silverWristTrim = markDetail(
        new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.008, 12, 32), mats.silverMetallic)
      );
      silverWristTrim.rotation.x = Math.PI / 2;
      silverWristTrim.position.y = 0.038;
      lowerArmGroup.add(silverWristTrim);
      ex.add(silverWristTrim);

      const capsuleGroup = new THREE.Group();
      capsuleGroup.position.set(0.098, 0.012, 0.028);
      capsuleGroup.rotation.set(0.18, 0, -0.24);

      // Bracket clamps securing capsule to yellow forearm
      const bracketArm = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.032), mats.graphiteStructural)
      );
      bracketArm.position.set(-0.022, 0.032, 0);
      capsuleGroup.add(bracketArm);
      ex.add(bracketArm);

      // Bottom & top metallic silver endcaps
      const capBottom = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.026, 0.024, 24), mats.silverMetallic)
      );
      capBottom.position.y = -0.062;
      capsuleGroup.add(capBottom);
      ex.add(capBottom);

      const capTop = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.031, 0.026, 24), mats.silverMetallic)
      );
      capTop.position.y = 0.062;
      capsuleGroup.add(capTop);
      ex.add(capTop);

      const topNozzle = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.026, 18), mats.graphiteStructural)
      );
      topNozzle.position.y = 0.086;
      capsuleGroup.add(topNozzle);
      ex.add(topNozzle);

      // Glowing cyan core rod inside translucent glass reservoir cylinder
      const innerCyanRod = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.104, 20), mats.cyanEmissive)
      );
      capsuleGroup.add(innerCyanRod);
      ex.add(innerCyanRod);

      const innerHotCore = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.092, 16), mats.cyanHotCore)
      );
      capsuleGroup.add(innerHotCore);
      ex.add(innerHotCore);

      const glassSleeve = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.108, 24), mats.cyanGlassOuter)
      );
      glassSleeve.renderOrder = 10;
      capsuleGroup.add(glassSleeve);
      ex.add(glassSleeve);

      const capsuleHalo = createCharacterLedOrbHalo(0x00f2ff, 0.072, 0.42, 'clamp_capsule_halo');
      capsuleGroup.add(capsuleHalo);
      ex.add(capsuleHalo);

      lowerArmGroup.add(capsuleGroup);
    }

    const wristRing = markDetail(
      new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.011, 8, 22), mats.yellowIndustrial)
    );
    wristRing.rotation.x = Math.PI / 2;
    wristRing.position.y = -0.060;
    lowerArmGroup.add(wristRing);
    ex.add(wristRing);

    arm.add(lowerArmGroup);

    // Chunky Graphite 5-Finger Articulated Fist with Silver Dorsal Knuckle Plate
    const fist = createArticulatedFist(
      {
        chassis: mats.graphiteStructural,
        darkMetal: mats.cavityDark,
        secondary: mats.graphiteStructural,
        chrome: mats.silverMetallic,
        primary: mats.silverMetallic,
      } as any,
      sign,
      mats.silverMetallic,
      1.04
    );
    fist.name = side === 'left' ? 'LeftHand' : 'RightHand';
    fist.position.set(ix, -0.312, 0);
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  // ============================================================================
  // 4. REINFORCED LEGS, VENTED YELLOW KNEES, CYAN SHIN BARS & HEAVY INDUSTRIAL BOOTS
  //    (Sole bottom strictly flush at local y = -0.340!)
  // ============================================================================
  const buildClampLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    const thighGroup = new THREE.Group();
    thighGroup.name = side === 'left' ? 'LeftThigh' : 'RightThigh';
    const kneeGroup = new THREE.Group();
    kneeGroup.name = side === 'left' ? 'LeftKnee' : 'RightKnee';
    const lowerLegGroup = new THREE.Group();
    lowerLegGroup.name = side === 'left' ? 'LeftLowerLeg' : 'RightLowerLeg';
    const footGroup = new THREE.Group();
    footGroup.name = side === 'left' ? 'LeftFoot' : 'RightFoot';
    leg.add(thighGroup, kneeGroup, lowerLegGroup, footGroup);

    // Hip Ball & Turquoise Thigh Armor over Graphite Structure
    const hipBall = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), mats.graphiteStructural)
    );
    thighGroup.add(hipBall);
    ex.add(hipBall);

    const thighTeal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.056, 0.092, 16),
      mats.tealPrimary
    );
    thighTeal.position.y = -0.048;
    thighGroup.add(thighTeal);

    const thighSidePin = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 8), mats.yellowIndustrial)
    );
    thighSidePin.rotation.z = Math.PI / 2;
    thighSidePin.position.set(sign * 0.060, -0.048, 0.018);
    thighGroup.add(thighSidePin);
    ex.add(thighSidePin);

    // Knee Joint Drum + Turquoise Side Guards + Industrial Yellow Vented Front Kneepad
    const kneeDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.094, 14), mats.graphiteStructural)
    );
    kneeDrum.rotation.z = Math.PI / 2;
    kneeDrum.position.set(0, -0.106, 0);
    kneeGroup.add(kneeDrum);
    ex.add(kneeDrum);

    const kneeTurquoiseWrap = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.056, 16), mats.tealPrimary)
    );
    kneeTurquoiseWrap.position.set(0, -0.118, 0.002);
    kneeGroup.add(kneeTurquoiseWrap);
    ex.add(kneeTurquoiseWrap);

    const kneepadYellow = markDetail(
      new THREE.Mesh(
        getCachedClampBeveledPlate(
          'clamp_kneepad_yellow',
          [
            [-0.036, -0.046],
            [0.036, -0.046],
            [0.032, 0.042],
            [-0.032, 0.042],
          ],
          0.032,
          0.006,
          0.006,
          2
        ),
        mats.yellowIndustrial
      )
    );
    kneepadYellow.position.set(0, -0.104, 0.064);
    kneepadYellow.rotation.x = -0.12;
    kneeGroup.add(kneepadYellow);
    ex.add(kneepadYellow);

    // Two horizontal recessed dark slots on the front yellow kneepad (matching reference!)
    for (let kSlot = 0; kSlot < 2; kSlot++) {
      const slot = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.012), mats.cavityDark)
      );
      slot.position.set(0, -0.092 - kSlot * 0.020, 0.082);
      slot.rotation.x = -0.12;
      kneeGroup.add(slot);
      ex.add(slot);
    }

    // Graphite Lower Shin Armor + 2 Horizontal Cyan Emissive Bars + Yellow Ankle Collar
    const shinGraphite = new THREE.Mesh(
      getCachedClampLathe(
        'clamp_shin_graphite',
        [
          [0.01, -0.072],
          [0.094, -0.072],
          [0.086, 0.025],
          [0.074, 0.060],
          [0.01, 0.060],
        ],
        20
      ),
      mats.graphiteStructural
    );
    shinGraphite.position.set(0, -0.194, 0.004);
    lowerLegGroup.add(shinGraphite);

    // Two horizontal glowing cyan bars on front shin
    for (let sBar = 0; sBar < 2; sBar++) {
      const sy = -0.158 - sBar * 0.022;
      const shinBarPocket = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.070 - sBar * 0.006, 0.013, 0.020), mats.cavityDark)
      );
      shinBarPocket.position.set(0, sy, 0.082);
      lowerLegGroup.add(shinBarPocket);
      ex.add(shinBarPocket);

      const shinBarGlow = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.058 - sBar * 0.006, 0.0085, 0.014), mats.cyanEmissive)
      );
      shinBarGlow.position.set(0, sy, 0.089);
      lowerLegGroup.add(shinBarGlow);
      ex.add(shinBarGlow);

      const shinBarHot = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.044 - sBar * 0.004, 0.0045, 0.010), mats.cyanHotCore)
      );
      shinBarHot.position.set(0, sy, 0.092);
      lowerLegGroup.add(shinBarHot);
      ex.add(shinBarHot);

      const shinBarHalo = createCharacterLedDiscHalo(0x00eeff, 0.052, 0.30, `clamp_shin_halo_${side}_${sBar}`);
      shinBarHalo.position.set(0, sy, 0.098);
      lowerLegGroup.add(shinBarHalo);
      ex.add(shinBarHalo);
    }

    // Yellow curved ankle collar + side rotary ankle pods
    const ankleCollarYellow = markDetail(
      new THREE.Mesh(
        getCachedClampBeveledPlate(
          'clamp_ankle_collar',
          [
            [-0.082, -0.024],
            [0.082, -0.024],
            [0.072, 0.028],
            [-0.072, 0.028],
          ],
          0.118,
          0.006,
          0.006,
          2
        ),
        mats.yellowIndustrial
      )
    );
    ankleCollarYellow.position.set(0, -0.232, 0.008);
    ankleCollarYellow.rotation.x = 0.24;
    lowerLegGroup.add(ankleCollarYellow);
    ex.add(ankleCollarYellow);

    const anklePod = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.026, 16), mats.graphiteStructural)
    );
    anklePod.rotation.z = Math.PI / 2;
    anklePod.position.set(sign * 0.092, -0.278, -0.004);
    footGroup.add(anklePod);
    ex.add(anklePod);

    const anklePodSilver = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.030, 14), mats.silverMetallic)
    );
    anklePodSilver.rotation.z = Math.PI / 2;
    anklePodSilver.position.set(sign * 0.094, -0.278, -0.004);
    footGroup.add(anklePodSilver);
    ex.add(anklePodSilver);

    // Wide Heavy Industrial Boots (Sole bottom strictly at local y = -0.340 -> world y = 0.000!)
    const soleBase = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.194, 0.028, 0.288), mats.graphiteStructural)
    );
    soleBase.position.set(0, -0.326, 0.046); // -0.326 - 0.014 = -0.340
    footGroup.add(soleBase);
    ex.add(soleBase);

    const midsoleGraphite = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.026, 0.260), mats.graphiteStructural)
    );
    midsoleGraphite.position.set(0, -0.302, 0.040);
    footGroup.add(midsoleGraphite);
    ex.add(midsoleGraphite);

    // Yellow angular armored toe carapace framing front cyan thruster light bar
    const toeHoodYellow = markDetail(
      new THREE.Mesh(
        getCachedClampBeveledPlate(
          'clamp_boot_toe_yellow',
          [
            [-0.084, -0.022],
            [0.084, -0.022],
            [0.066, 0.034],
            [-0.066, 0.034],
          ],
          0.140,
          0.008,
          0.008,
          2
        ),
        mats.yellowIndustrial
      )
    );
    toeHoodYellow.position.set(0, -0.268, 0.088);
    toeHoodYellow.rotation.x = 0.28;
    footGroup.add(toeHoodYellow);
    ex.add(toeHoodYellow);

    for (const bumperSign of [-1, 1]) {
      const sideBumper = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.036, 0.064), mats.graphiteStructural)
      );
      sideBumper.position.set(bumperSign * 0.079, -0.306, 0.156);
      footGroup.add(sideBumper);
      ex.add(sideBumper);
    }

    // Front recessed dark toe bay + bright cyan thruster bar + hot core
    const toeCavity = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.028, 0.034), mats.cavityDark)
    );
    toeCavity.position.set(0, -0.304, 0.168);
    footGroup.add(toeCavity);
    ex.add(toeCavity);

    const toeCyanBar = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.020, 0.018), mats.cyanEmissive)
    );
    toeCyanBar.position.set(0, -0.304, 0.181);
    footGroup.add(toeCyanBar);
    ex.add(toeCyanBar);

    const toeHotBar = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.010, 0.010), mats.cyanHotCore)
    );
    toeHotBar.position.set(0, -0.304, 0.187);
    footGroup.add(toeHotBar);
    ex.add(toeHotBar);

    const toeHalo = createCharacterLedDiscHalo(0x00eeff, 0.106, 0.44, `clamp_toe_halo_${side}`);
    toeHalo.position.set(0, -0.304, 0.194);
    footGroup.add(toeHalo);
    ex.add(toeHalo);

    const heelCap = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.040, 0.044), mats.graphiteStructural)
    );
    heelCap.position.set(0, -0.296, -0.074);
    footGroup.add(heelCap);
    ex.add(heelCap);

    return { group: leg, exclude: ex };
  };

  root.userData.clampRig = rigRefs;
  root.userData.clampEnergyMats = {
    cyanEmissive: mats.cyanEmissive,
    cyanHotCore: mats.cyanHotCore,
    cyanGlassOuter: mats.cyanGlassOuter,
  } satisfies ClampEnergyMaterials;

  return finalizeCharacterModel(root, 'clamp', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildClampArm('left'),
    buildClampArm('right'),
    buildClampLeg('left'),
    buildClampLeg('right'),
  ]);
}
