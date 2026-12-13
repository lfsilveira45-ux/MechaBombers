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
import { getOutlineMaterial } from '../outlineUtils';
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
  getNovaSolarCoreTexture,
} from './characterMaterials';
import {
  getCachedNovaAntennaBlade,
  getCachedNovaArmorPatch,
  getCachedNovaBeveledPlate,
  getCachedNovaDiamondCrystal,
  getCachedNovaLathe,
  getCachedNovaRing,
  getCachedNovaVisorBrow,
  getCachedNovaVisorLens,
} from './novaGeometry';

function markDetail<T extends THREE.Object3D>(obj: T, name?: string): T {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

export interface NovaEnergyMaterials {
  solarEmissive: THREE.MeshStandardMaterial;
  solarHotCore: THREE.MeshStandardMaterial;
  solarGlassOuter: THREE.MeshPhysicalMaterial;
  launcherIndicatorMat: THREE.MeshStandardMaterial;
}

export interface NovaRigRefs {
  leftLauncher: THREE.Group;
  rightLauncher: THREE.Group;
  leftDoor: THREE.Group;
  rightDoor: THREE.Group;
  leftMissiles: [THREE.Group, THREE.Group, THREE.Group];
  rightMissiles: [THREE.Group, THREE.Group, THREE.Group];
  leftAntenna: THREE.Group;
  rightAntenna: THREE.Group;
  leftEarModule: THREE.Group;
  rightEarModule: THREE.Group;
  solarChestCore: THREE.Group;
  waistEnergyPanel: THREE.Mesh;
  baseLauncherRot: { x: number; y: number; z: number };
  baseAntennaRot: { x: number; y: number; z: number };
}

interface NovaPBRMaterials extends NovaEnergyMaterials {
  redPrimary: THREE.MeshPhysicalMaterial;
  redSecondary: THREE.MeshPhysicalMaterial;
  whiteArmor: THREE.MeshPhysicalMaterial;
  goldMetallic: THREE.MeshPhysicalMaterial;
  foreheadCrystalMat: THREE.MeshPhysicalMaterial;
  missileSolarConeMat: THREE.MeshPhysicalMaterial;
  chestSolarTexMat: THREE.MeshStandardMaterial;
  graphiteStructural: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  silverMetallic: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createNovaMaterials(): NovaPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const crystalNormal = getCharCrystalNormalTex();
  const solarCoreTex = getNovaSolarCoreTexture();
  const visorTex = getRobotVisorTexture('nova', 'idle');

  const redPrimary = new THREE.MeshPhysicalMaterial({
    color: 0xe01c26,
    roughness: 0.34,
    roughnessMap: armorRough,
    metalness: 0.38,
    clearcoat: 0.62,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 1.05,
  });

  const redSecondary = new THREE.MeshPhysicalMaterial({
    color: 0xad121c,
    roughness: 0.38,
    roughnessMap: armorRough,
    metalness: 0.44,
    clearcoat: 0.48,
    clearcoatRoughness: 0.18,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 0.98,
  });

  const whiteArmor = new THREE.MeshPhysicalMaterial({
    color: 0xe2e6ee,
    roughness: 0.30,
    roughnessMap: armorRough,
    metalness: 0.28,
    clearcoat: 0.66,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    envMapIntensity: 1.08,
  });

  const goldMetallic = new THREE.MeshPhysicalMaterial({
    color: 0xffb81e,
    roughness: 0.24,
    roughnessMap: armorRough,
    metalness: 0.86,
    clearcoat: 0.68,
    clearcoatRoughness: 0.10,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.12, 0.12),
    envMapIntensity: 1.32,
  });

  const foreheadCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xffcc2a,
    emissive: 0xff8c00,
    emissiveIntensity: 0.26,
    roughness: 0.14,
    metalness: 0.65,
    clearcoat: 0.92,
    clearcoatRoughness: 0.06,
    ior: 1.9,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    envMapIntensity: 1.45,
  });

  const missileSolarConeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc632,
    emissive: 0xff7e00,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.45,
    clearcoat: 0.78,
    clearcoatRoughness: 0.08,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.08, 0.08),
    envMapIntensity: 1.25,
    toneMapped: false,
  });

  const chestSolarTexMat = new THREE.MeshStandardMaterial({
    map: solarCoreTex,
    emissiveMap: solarCoreTex,
    emissive: 0xffffff,
    emissiveIntensity: 2.15,
    roughness: 0.12,
    metalness: 0.04,
    toneMapped: false,
  });

  const graphiteStructural = new THREE.MeshStandardMaterial({
    color: 0x222436,
    roughness: 0.56,
    roughnessMap: carbonRough,
    metalness: 0.68,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    envMapIntensity: 1.0,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x0b0d16,
    roughness: 0.74,
    metalness: 0.30,
  });

  const silverMetallic = new THREE.MeshStandardMaterial({
    color: 0xa4b0c2,
    roughness: 0.24,
    roughnessMap: armorRough,
    metalness: 0.90,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.10, 0.10),
    envMapIntensity: 1.32,
  });

  const solarEmissive = new THREE.MeshStandardMaterial({
    color: 0xff8200,
    emissive: 0xff6f00,
    emissiveIntensity: 2.55,
    roughness: 0.12,
    metalness: 0.08,
    toneMapped: false,
  });

  const solarHotCore = new THREE.MeshStandardMaterial({
    color: 0xffe866,
    emissive: 0xffb800,
    emissiveIntensity: 3.15,
    roughness: 0.06,
    metalness: 0.02,
    toneMapped: false,
  });

  const solarGlassOuter = new THREE.MeshPhysicalMaterial({
    color: 0xffaa1d,
    emissive: 0xff7700,
    emissiveIntensity: 0.55,
    roughness: 0.06,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.85,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    envMapIntensity: 1.55,
  });

  const launcherIndicatorMat = new THREE.MeshStandardMaterial({
    color: 0xff9200,
    emissive: 0xff7800,
    emissiveIntensity: 2.35,
    roughness: 0.12,
    metalness: 0.10,
    toneMapped: false,
  });

  const visorScreen = createPureBlackVisorScreenMaterial(visorTex, 3.40);

  const visorGlass = createCleanVisorGlassMaterial(0x06040d);

  return {
    redPrimary,
    redSecondary,
    whiteArmor,
    goldMetallic,
    foreheadCrystalMat,
    missileSolarConeMat,
    chestSolarTexMat,
    graphiteStructural,
    cavityDark,
    silverMetallic,
    solarEmissive,
    solarHotCore,
    solarGlassOuter,
    launcherIndicatorMat,
    visorScreen,
    visorGlass,
  };
}

export function buildNovaModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;
  const mats = createNovaMaterials();

  // ============================================================================
  // 1. HEAD, SEGMENTED WHITE HELMET, RED CREST/BROW, DIAMOND CRYSTAL & V-ANTENNAS
  // ============================================================================
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const headEx = new Set<THREE.Object3D>();

  const headShell = new THREE.Group();
  headShell.name = 'HeadShell';
  head.add(headShell);

  const innerSkull = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.270, 32, 24), mats.cavityDark),
    'HeadInnerSkull'
  );
  innerSkull.scale.set(1.02, 0.88, 0.95);
  headShell.add(innerSkull);

  // Unified crisp silhouette outline around rounded helmet dome (avoids per-patch thick haloing)
  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(1, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.72),
    getOutlineMaterial(0x05050b)
  );
  domeOutline.scale.set(0.334 * 1.022, 0.298 * 1.022, 0.316 * 1.022);
  domeOutline.name = 'helmet_silhouette_outline';
  domeOutline.userData.isOutline = true;
  domeOutline.userData.noOutline = true;
  headShell.add(domeOutline);

  // Articulated graphite neck column + metallic collar ring bridging into chest
  const neckCollar = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.138, 0.095, 24), mats.graphiteStructural),
    'NeckColumn'
  );
  neckCollar.position.set(0, -0.258, -0.008);
  headShell.add(neckCollar);

  const neckSilverRing = markDetail(
    new THREE.Mesh(new THREE.TorusGeometry(0.120, 0.014, 14, 30), mats.silverMetallic),
    'NeckRing'
  );
  neckSilverRing.rotation.x = Math.PI / 2;
  neckSilverRing.position.set(0, -0.242, -0.008);
  headShell.add(neckSilverRing);

  // Segmented Metallic Satin White helmet carapace patches with crisp hairline seams
  const crownLeft = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_crown_L_v3', {
        rx: 0.314,
        ry: 0.278,
        rz: 0.296,
        phiStart: -Math.PI * 0.504,
        phiEnd: -0.020,
        thetaStart: 0.20,
        thetaEnd: Math.PI * 0.496,
        thickness: 0.020,
        bevelInset: 0.006,
      }),
      mats.whiteArmor
    ),
    'HelmetCrownLeft'
  );
  headShell.add(crownLeft);

  const crownRight = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_crown_R_v3', {
        rx: 0.314,
        ry: 0.278,
        rz: 0.296,
        phiStart: 0.020,
        phiEnd: Math.PI * 0.504,
        thetaStart: 0.20,
        thetaEnd: Math.PI * 0.496,
        thickness: 0.020,
        bevelInset: 0.006,
      }),
      mats.whiteArmor
    ),
    'HelmetCrownRight'
  );
  headShell.add(crownRight);

  const rearCrownLeft = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_rear_L_v3', {
        rx: 0.314,
        ry: 0.278,
        rz: 0.296,
        phiStart: -Math.PI * 1.004,
        phiEnd: -Math.PI * 0.504,
        thetaStart: -0.35,
        thetaEnd: Math.PI * 0.496,
        thickness: 0.020,
        bevelInset: 0.006,
      }),
      mats.whiteArmor
    ),
    'HelmetRearLeft'
  );
  headShell.add(rearCrownLeft);

  const rearCrownRight = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_rear_R_v3', {
        rx: 0.314,
        ry: 0.278,
        rz: 0.296,
        phiStart: Math.PI * 0.504,
        phiEnd: Math.PI * 1.004,
        thetaStart: -0.35,
        thetaEnd: Math.PI * 0.496,
        thickness: 0.020,
        bevelInset: 0.006,
      }),
      mats.whiteArmor
    ),
    'HelmetRearRight'
  );
  headShell.add(rearCrownRight);

  // Lower rear helmet collar patches closing the neck seam cleanly in back views
  const rearLowerBackLeft = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_rear_back_L_v2', {
        rx: 0.313,
        ry: 0.274,
        rz: 0.296,
        phiStart: -Math.PI * 1.004,
        phiEnd: -Math.PI * 0.50,
        thetaStart: -0.74,
        thetaEnd: -0.34,
        thickness: 0.018,
        bevelInset: 0.005,
        segPhi: 20,
        segTheta: 12,
      }),
      mats.whiteArmor
    ),
    'HelmetRearLowerLeft'
  );
  headShell.add(rearLowerBackLeft);

  const rearLowerBackRight = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_rear_back_R_v2', {
        rx: 0.313,
        ry: 0.274,
        rz: 0.296,
        phiStart: Math.PI * 0.50,
        phiEnd: Math.PI * 1.004,
        thetaStart: -0.74,
        thetaEnd: -0.34,
        thickness: 0.018,
        bevelInset: 0.005,
        segPhi: 20,
        segTheta: 12,
      }),
      mats.whiteArmor
    ),
    'HelmetRearLowerRight'
  );
  headShell.add(rearLowerBackRight);

  // Lower white chin & segmented cheek/temple armor wrapping cleanly under & beside the panoramic visor
  const chinCenter = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_chin_center_v2', {
        rx: 0.318,
        ry: 0.274,
        rz: 0.304,
        phiStart: -0.25,
        phiEnd: 0.25,
        thetaStart: -0.78,
        thetaEnd: -0.26,
        thickness: 0.020,
        bevelInset: 0.006,
        segPhi: 20,
        segTheta: 14,
      }),
      mats.whiteArmor
    ),
    'HelmetChinCenter'
  );
  headShell.add(chinCenter);

  for (const s of [-1, 1] as const) {
    const cheekArmor = markDetail(
      new THREE.Mesh(
        getCachedNovaArmorPatch(`nova_cheek_${s < 0 ? 'L' : 'R'}_v2`, {
          rx: 0.315,
          ry: 0.274,
          rz: 0.298,
          phiStart: s < 0 ? -Math.PI * 0.505 : 0.25,
          phiEnd: s < 0 ? -0.25 : Math.PI * 0.505,
          thetaStart: -0.76,
          thetaEnd: -0.18,
          thickness: 0.019,
          bevelInset: 0.006,
          segPhi: 22,
          segTheta: 14,
        }),
        mats.whiteArmor
      ),
      `HelmetCheek_${s < 0 ? 'L' : 'R'}`
    );
    headShell.add(cheekArmor);

    const sideTempleArmor = markDetail(
      new THREE.Mesh(
        getCachedNovaArmorPatch(`nova_temple_${s < 0 ? 'L' : 'R'}`, {
          rx: 0.314,
          ry: 0.276,
          rz: 0.296,
          phiStart: s < 0 ? -Math.PI * 0.505 : 0.88,
          phiEnd: s < 0 ? -0.88 : Math.PI * 0.505,
          thetaStart: -0.20,
          thetaEnd: 0.24,
          thickness: 0.019,
          bevelInset: 0.005,
          segPhi: 16,
          segTheta: 12,
        }),
        mats.whiteArmor
      ),
      `HelmetTemple_${s < 0 ? 'L' : 'R'}`
    );
    headShell.add(sideTempleArmor);

    // Flush recessed dark cheek grille pocket + dual horizontal intake ribs matching reference
    const cheekPocket = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.046, 0.010), mats.graphiteStructural),
      `CheekPocket_${s < 0 ? 'L' : 'R'}`
    );
    const cheekPhi = s * 0.48;
    const cheekTheta = -0.49;
    cheekPocket.position.set(
      0.320 * Math.cos(cheekTheta) * Math.sin(cheekPhi),
      0.278 * Math.sin(cheekTheta),
      0.304 * Math.cos(cheekTheta) * Math.cos(cheekPhi)
    );
    cheekPocket.rotation.y = s * 0.47;
    cheekPocket.rotation.x = 0.24;
    headShell.add(cheekPocket);

    for (let v = 0; v < 2; v++) {
      const ventSlot = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.011, 0.012), mats.cavityDark),
        `CheekVent_${s < 0 ? 'L' : 'R'}_${v}`
      );
      const phi = s * 0.48;
      const theta = -0.44 - v * 0.12;
      ventSlot.position.set(
        0.324 * Math.cos(theta) * Math.sin(phi),
        0.281 * Math.sin(theta),
        0.308 * Math.cos(theta) * Math.cos(phi)
      );
      ventSlot.rotation.y = s * 0.47;
      ventSlot.rotation.x = 0.24;
      headShell.add(ventSlot);
    }

    // Small recessed silver rivet bolt on upper temple plate & cheek corner
    const templeBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 14), mats.silverMetallic),
      `TempleBolt_${s < 0 ? 'L' : 'R'}`
    );
    templeBolt.position.set(s * 0.195, 0.165, 0.232);
    templeBolt.rotation.set(-0.45, s * 0.55, 0);
    headShell.add(templeBolt);

    const cheekBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.010, 14), mats.silverMetallic),
      `CheekBolt_${s < 0 ? 'L' : 'R'}`
    );
    cheekBolt.position.set(s * 0.242, -0.105, 0.195);
    cheekBolt.rotation.set(0.32, s * 0.85, 0);
    headShell.add(cheekBolt);
  }

  // Crisp vertical chin centerline panel groove
  const chinSeam = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.118, 0.014), mats.cavityDark),
    'ChinCenterSeam'
  );
  chinSeam.position.set(0, -0.145, 0.278);
  chinSeam.rotation.x = 0.48;
  headShell.add(chinSeam);

  // Sleek recessed rear helmet intake & solar exhaust strip tucked into back contour
  const rearLowerVent = markDetail(
    new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_rear_head_vent_v2',
        [
          [-0.125, -0.042],
          [0.125, -0.042],
          [0.150, 0.038],
          [-0.150, 0.038],
        ],
        0.022,
        0.005,
        0.005
      ),
      mats.graphiteStructural
    ),
    'RearHeadVent'
  );
  rearLowerVent.position.set(0, -0.138, -0.272);
  rearLowerVent.rotation.x = -0.34;
  headShell.add(rearLowerVent);

  const rearLowerAccent = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.018, 0.012), mats.solarEmissive),
    'RearHeadLightBar'
  );
  rearLowerAccent.position.set(0, -0.140, -0.282);
  rearLowerAccent.rotation.x = -0.34;
  headShell.add(rearLowerAccent);

  const rearLowerHot = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.009, 0.013), mats.solarHotCore),
    'RearHeadLightHot'
  );
  rearLowerHot.position.set(0, -0.140, -0.284);
  rearLowerHot.rotation.x = -0.34;
  headShell.add(rearLowerHot);

  const rearHeadHalo = createCharacterLedDiscHalo(0xff8c00, 0.078, 0.36, 'RearHeadLightHalo');
  rearHeadHalo.position.set(0, -0.142, -0.294);
  rearHeadHalo.rotation.set(0.34, Math.PI, 0);
  headShell.add(rearHeadHalo);
  headEx.add(rearHeadHalo);

  // Red arched Top Crest (`TopArmor`) sweeping cleanly over crown & rear dome + white raised bevel ridge
  const topCrest = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_top_crest_v2', {
        rx: 0.330,
        ry: 0.302,
        rz: 0.314,
        phiStart: -0.16,
        phiEnd: 0.16,
        thetaStart: 0.44,
        thetaEnd: Math.PI * 0.94,
        thickness: 0.028,
        bevelInset: 0.008,
        segPhi: 16,
        segTheta: 28,
      }),
      mats.redPrimary
    ),
    'TopArmor'
  );
  head.add(topCrest);

  const topCrestStep = markDetail(
    new THREE.Mesh(
      getCachedNovaArmorPatch('nova_top_crest_step', {
        rx: 0.342,
        ry: 0.314,
        rz: 0.326,
        phiStart: -0.055,
        phiEnd: 0.055,
        thetaStart: 0.54,
        thetaEnd: Math.PI * 0.88,
        thickness: 0.012,
        bevelInset: 0.004,
        segPhi: 10,
        segTheta: 24,
      }),
      mats.whiteArmor
    ),
    'TopCrestRidge'
  );
  head.add(topCrestStep);

  // Red curved projecting Visor Brow (`ForeheadArmor`) + white chamfered upper trim edge
  const foreheadBrow = markDetail(
    new THREE.Mesh(
      getCachedNovaVisorBrow('nova_visor_brow_v2', 0.322, 0.305, Math.PI * 0.65, 0.054, 0.026),
      mats.redPrimary
    ),
    'ForeheadArmor'
  );
  foreheadBrow.position.set(0, 0.088, 0.004);
  foreheadBrow.rotation.x = 0.08;
  head.add(foreheadBrow);

  const foreheadBrowHighlight = markDetail(
    new THREE.Mesh(
      getCachedNovaVisorBrow('nova_visor_brow_white_edge', 0.323, 0.306, Math.PI * 0.54, 0.026, 0.008),
      mats.whiteArmor
    ),
    'ForeheadBrowAccent'
  );
  foreheadBrowHighlight.position.set(0, 0.098, 0.005);
  foreheadBrowHighlight.rotation.x = 0.08;
  head.add(foreheadBrowHighlight);

  // Brow dark metallic inner trim lip under the red brow
  const browUnderside = markDetail(
    new THREE.Mesh(
      getCachedNovaVisorBrow('nova_visor_brow_trim', 0.320, 0.302, Math.PI * 0.60, 0.030, 0.010),
      mats.graphiteStructural
    ),
    'ForeheadBrowTrim'
  );
  browUnderside.position.set(0, 0.072, 0.002);
  browUnderside.rotation.x = 0.08;
  head.add(browUnderside);

  // Prominent Faceted Golden Forehead Diamond Crystal (`ForeheadCrystal`) with dark recessed bezel
  const crystalMount = markDetail(
    new THREE.Mesh(
      getCachedNovaDiamondCrystal('nova_crystal_bezel', 0.046, 0.060, 0.018, 0.014),
      mats.redSecondary
    ),
    'ForeheadCrystalMount'
  );
  crystalMount.position.set(0, 0.148, 0.302);
  crystalMount.rotation.x = -0.34;
  head.add(crystalMount);

  const crystalDarkStep = markDetail(
    new THREE.Mesh(
      getCachedNovaDiamondCrystal('nova_crystal_dark_step', 0.040, 0.053, 0.020, 0.010),
      mats.cavityDark
    ),
    'ForeheadCrystalBezel'
  );
  crystalDarkStep.position.set(0, 0.149, 0.307);
  crystalDarkStep.rotation.x = -0.34;
  head.add(crystalDarkStep);

  const foreheadCrystal = markDetail(
    new THREE.Mesh(
      getCachedNovaDiamondCrystal('nova_forehead_crystal_v2', 0.036, 0.050, 0.028, 0.008),
      mats.foreheadCrystalMat
    ),
    'ForeheadCrystal'
  );
  foreheadCrystal.position.set(0, 0.150, 0.312);
  foreheadCrystal.rotation.x = -0.34;
  head.add(foreheadCrystal);

  const foreheadCrystalHalo = createCharacterLedOrbHalo(0xffc833, 0.056, 0.24, 'ForeheadCrystalHalo');
  foreheadCrystalHalo.position.set(0, 0.150, 0.324);
  head.add(foreheadCrystalHalo);
  headEx.add(foreheadCrystalHalo);

  // Curved Panoramic Glossy Black OLED Visor + Clear Protective Glass Dome
  const visorGroup = new THREE.Group();
  visorGroup.name = 'Visor';
  head.add(visorGroup);
  headEx.add(visorGroup);

  const visorBezel = markDetail(
    new THREE.Mesh(
      getCachedNovaVisorLens('nova_visor_bezel', 0.322, 0.285, 0.308, 0.194, Math.PI * 0.56, 40, 20),
      mats.graphiteStructural
    ),
    'VisorBezel'
  );
  visorBezel.position.set(0, -0.008, -0.002);
  visorGroup.add(visorBezel);

  const visorScreenMesh = markDetail(
    new THREE.Mesh(
      getCachedNovaVisorLens('nova_visor_screen', 0.326, 0.289, 0.312, 0.168, Math.PI * 0.52, 44, 24),
      mats.visorScreen
    ),
    'head_screen_mesh'
  );
  visorScreenMesh.position.set(0, -0.008, 0.002);
  visorGroup.add(visorScreenMesh);

  const visorGlassMesh = markDetail(
    new THREE.Mesh(
      getCachedNovaVisorLens('nova_visor_glass', 0.330, 0.293, 0.316, 0.172, Math.PI * 0.53, 40, 20),
      mats.visorGlass
    ),
    'VisorGlass'
  );
  visorGlassMesh.position.set(0, -0.008, 0.004);
  visorGroup.add(visorGlassMesh);

  // Circular Lateral Ear Modules (`LeftHeadModule`, `RightHeadModule`) & Tall Asymmetric Golden V-Antennas
  let leftAntenna!: THREE.Group;
  let rightAntenna!: THREE.Group;
  let leftEarModule!: THREE.Group;
  let rightEarModule!: THREE.Group;

  const baseAntennaRot = { x: -0.10, y: 0.18, z: 0.18 };

  for (const side of ['left', 'right'] as const) {
    const sign = side === 'left' ? -1 : 1;
    const earGroup = new THREE.Group();
    earGroup.name = side === 'left' ? 'LeftHeadModule' : 'RightHeadModule';
    earGroup.position.set(sign * 0.334, -0.002, 0.004);
    earGroup.rotation.y = sign * (Math.PI / 2);
    head.add(earGroup);
    headEx.add(earGroup);

    if (side === 'left') leftEarModule = earGroup;
    else rightEarModule = earGroup;

    // Outer stepped white ear shroud collar + dark recessed socket base
    const earWhiteCollar = markDetail(
      new THREE.Mesh(getCachedNovaRing('nova_ear_white_collar', 0.102, 0.124, 0.026, 0.005, 36), mats.whiteArmor),
      `${earGroup.name}_WhiteCollar`
    );
    earWhiteCollar.position.z = -0.012;
    earGroup.add(earWhiteCollar);

    const earSocket = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.118, 0.036, 32), mats.graphiteStructural),
      `${earGroup.name}_Socket`
    );
    earSocket.rotation.x = Math.PI / 2;
    earSocket.position.z = -0.010;
    earGroup.add(earSocket);

    // Outer Red chamfered housing ring + 4 micro housing bolts
    const redHousing = markDetail(
      new THREE.Mesh(getCachedNovaRing('nova_ear_red_ring', 0.084, 0.112, 0.032, 0.006, 36), mats.redPrimary),
      `${earGroup.name}_RedHousing`
    );
    redHousing.position.z = 0.008;
    earGroup.add(redHousing);

    for (let b = 0; b < 4; b++) {
      const ba = (b * Math.PI) / 2 + Math.PI / 4;
      const earBolt = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.008, 12), mats.silverMetallic),
        `${earGroup.name}_Bolt_${b}`
      );
      earBolt.rotation.x = Math.PI / 2;
      earBolt.position.set(Math.cos(ba) * 0.098, Math.sin(ba) * 0.098, 0.024);
      earGroup.add(earBolt);
    }

    // Inner Gold bezel ring + dark recessed separator ring
    const goldBezel = markDetail(
      new THREE.Mesh(getCachedNovaRing('nova_ear_gold_ring', 0.062, 0.084, 0.022, 0.004, 34), mats.goldMetallic),
      `${earGroup.name}_GoldBezel`
    );
    goldBezel.position.z = 0.016;
    earGroup.add(goldBezel);

    // Concentric Solar Energy Disc + Hot Center + Glass Cover + LED Halo
    const earSolarRim = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.060, 0.060, 0.014, 32), mats.solarEmissive),
      `${earGroup.name}_SolarDisc`
    );
    earSolarRim.rotation.x = Math.PI / 2;
    earSolarRim.position.z = 0.014;
    earGroup.add(earSolarRim);

    const earSolarHot = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.016, 26), mats.solarHotCore),
      `${earGroup.name}_SolarCore`
    );
    earSolarHot.rotation.x = Math.PI / 2;
    earSolarHot.position.z = 0.016;
    earGroup.add(earSolarHot);

    const earGlass = markDetail(
      new THREE.Mesh(new THREE.SphereGeometry(0.056, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), mats.solarGlassOuter),
      `${earGroup.name}_Lens`
    );
    earGlass.rotation.x = Math.PI / 2;
    earGlass.scale.set(1, 0.45, 1);
    earGlass.position.z = 0.016;
    earGroup.add(earGlass);

    const earHalo = createCharacterLedDiscHalo(0xff981a, 0.092, 0.44, `${earGroup.name}_Halo`);
    earHalo.position.z = 0.036;
    earGroup.add(earHalo);

    // Tall Asymmetric Angular Golden V-Antenna (`LeftAntenna`, `RightAntenna`)
    const antPivot = new THREE.Group();
    antPivot.name = side === 'left' ? 'LeftAntenna' : 'RightAntenna';
    antPivot.position.set(sign * 0.256, 0.145, -0.012);
    antPivot.rotation.set(
      baseAntennaRot.x,
      sign * baseAntennaRot.y,
      -sign * baseAntennaRot.z
    );
    head.add(antPivot);
    headEx.add(antPivot);

    if (side === 'left') leftAntenna = antPivot;
    else rightAntenna = antPivot;

    // Red angular socket bracket + white flange & graphite hinge pin
    const antMount = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_ant_mount',
          [
            [-0.030, -0.025],
            [0.030, -0.025],
            [0.036, 0.068],
            [-0.022, 0.075],
          ],
          0.038,
          0.005,
          0.005,
          2,
          side === 'left'
        ),
        mats.redPrimary
      ),
      `${antPivot.name}_Mount`
    );
    antMount.position.set(sign * 0.008, 0.022, 0);
    antPivot.add(antMount);

    const antPin = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.048, 12), mats.graphiteStructural),
      `${antPivot.name}_Pin`
    );
    antPin.rotation.x = Math.PI / 2;
    antPin.position.set(sign * 0.006, 0.008, 0);
    antPivot.add(antPin);

    const antPinCap = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.054, 10), mats.silverMetallic),
      `${antPivot.name}_PinCap`
    );
    antPinCap.rotation.x = Math.PI / 2;
    antPinCap.position.set(sign * 0.006, 0.008, 0);
    antPivot.add(antPinCap);

    // Tall beveled metallic gold V-blade + raised gold faceted spine & dark notch accent
    const antBlade = markDetail(
      new THREE.Mesh(getCachedNovaAntennaBlade('nova_ant_blade', sign, 0.295), mats.goldMetallic),
      `${antPivot.name}_Blade`
    );
    antBlade.position.set(sign * 0.014, 0.032, 0.004);
    antPivot.add(antBlade);

    const antSpine = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.19, 0.018), mats.goldMetallic),
      `${antPivot.name}_Spine`
    );
    antSpine.position.set(sign * 0.040, 0.180, 0.008);
    antSpine.rotation.z = -sign * 0.14;
    antPivot.add(antSpine);

    const antNotch = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, 0.022), mats.cavityDark),
      `${antPivot.name}_Notch`
    );
    antNotch.position.set(sign * 0.062, 0.106, 0.004);
    antNotch.rotation.z = -sign * 0.24;
    antPivot.add(antNotch);
  }

  // ============================================================================
  // 2. TORSO, CHEST SOLAR REACTOR, WAIST BELT & TWIN DORSAL MISSILE LAUNCHERS
  // ============================================================================
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const torsoEx = new Set<THREE.Object3D>();

  // Inner dark graphite mechanical spine & abdominal chassis
  const spineCore = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.142, 0.124, 0.29, 24), mats.graphiteStructural),
    'SpineChassis'
  );
  spineCore.position.set(0, -0.02, -0.01);
  torso.add(spineCore);

  // Segmented graphite abdominal hydraulic ribs + silver chevron edge bevels
  for (let r = 0; r < 3; r++) {
    const abRib = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.132 - r * 0.008, 0.126 - r * 0.008, 0.024, 24), mats.cavityDark),
      `AbRib_${r}`
    );
    abRib.scale.set(1.12, 1, 0.88);
    abRib.position.set(0, -0.055 - r * 0.032, 0.012);
    torso.add(abRib);

    const abRibTrim = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.072 - r * 0.008, 0.006, 0.016), mats.silverMetallic),
      `AbRibTrim_${r}`
    );
    abRibTrim.position.set(0, -0.048 - r * 0.032, 0.120);
    torso.add(abRibTrim);
  }

  // Sculpted Metallic Satin White main chestplate & upper ribcage housing
  const whiteChestMain = new THREE.Mesh(
    getCachedNovaBeveledPlate(
      'nova_chest_white',
      [
        [-0.225, 0.078],
        [-0.175, 0.128],
        [0.175, 0.128],
        [0.225, 0.078],
        [0.190, -0.045],
        [0.115, -0.095],
        [-0.115, -0.095],
        [-0.190, -0.045],
      ],
      0.215,
      0.016,
      0.014,
      2
    ),
    mats.whiteArmor
  );
  whiteChestMain.position.set(0, 0.032, 0.006);
  torso.add(whiteChestMain);

  // Lower white angled abdominal side plates + crisp silver rib bolts
  for (const s of [-1, 1] as const) {
    const abFlank = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_ab_flank',
        [
          [0.018, -0.018],
          [0.145, 0.032],
          [0.125, -0.068],
          [0.022, -0.098],
        ],
        0.115,
        0.008,
        0.007,
        2,
        s < 0
      ),
      mats.whiteArmor
    );
    abFlank.position.set(s * 0.072, -0.045, 0.045);
    abFlank.rotation.y = -s * 0.16;
    torso.add(abFlank);

    const flankBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), mats.silverMetallic),
      `FlankBolt_${s < 0 ? 'L' : 'R'}`
    );
    flankBolt.rotation.x = Math.PI / 2;
    flankBolt.position.set(s * 0.140, -0.062, 0.112);
    torso.add(flankBolt);
  }

  // Angular Red Pectoral & Collar Armor Plates (`#E82735`) + golden vents & dual corner bolts
  for (const s of [-1, 1] as const) {
    const redPec = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_red_pec',
        [
          [0.015, 0.052],
          [0.155, 0.072],
          [0.185, -0.018],
          [0.092, -0.055],
          [0.025, -0.012],
        ],
        0.078,
        0.009,
        0.009,
        2,
        s < 0
      ),
      mats.redPrimary
    );
    redPec.position.set(s * 0.118, 0.062, 0.105);
    redPec.rotation.set(-0.08, -s * 0.18, -s * 0.12);
    torso.add(redPec);

    // Golden collar vent bar above pectoral plate (matching reference)
    const collarVent = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.022), mats.goldMetallic),
      `CollarVent_${s < 0 ? 'L' : 'R'}`
    );
    collarVent.position.set(s * 0.116, 0.132, 0.094);
    collarVent.rotation.set(-0.18, -s * 0.18, -s * 0.12);
    torso.add(collarVent);

    // Golden & silver fasteners on pectoral corners (matching reference)
    const pecRivet = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.014, 10), mats.goldMetallic),
      `ChestRivet_${s < 0 ? 'L' : 'R'}`
    );
    pecRivet.rotation.x = Math.PI / 2;
    pecRivet.position.set(s * 0.162, 0.082, 0.150);
    torso.add(pecRivet);

    const pecLowerRivet = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 10), mats.silverMetallic),
      `ChestLowerRivet_${s < 0 ? 'L' : 'R'}`
    );
    pecLowerRivet.rotation.x = Math.PI / 2;
    pecLowerRivet.position.set(s * 0.145, 0.028, 0.146);
    torso.add(pecLowerRivet);
  }

  // Central Solar Reactor Core (`SolarChestCore` - animatable node)
  const solarChestCore = new THREE.Group();
  solarChestCore.name = 'SolarChestCore';
  solarChestCore.position.set(0, 0.042, 0.142);
  torso.add(solarChestCore);
  torsoEx.add(solarChestCore);

  const coreBackHousing = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.104, 0.036, 32), mats.graphiteStructural),
    'SolarCoreBase'
  );
  coreBackHousing.rotation.x = Math.PI / 2;
  solarChestCore.add(coreBackHousing);

  const coreGoldBezel = markDetail(
    new THREE.Mesh(getCachedNovaRing('nova_chest_core_gold', 0.066, 0.098, 0.024, 0.006, 36), mats.goldMetallic),
    'SolarCoreGoldRing'
  );
  coreGoldBezel.position.z = 0.014;
  solarChestCore.add(coreGoldBezel);

  // Inner metallic silver containment lip framing the plasma sphere
  const coreSilverRim = markDetail(
    new THREE.Mesh(getCachedNovaRing('nova_chest_core_silver', 0.060, 0.068, 0.014, 0.003, 32), mats.silverMetallic),
    'SolarCoreSilverRim'
  );
  coreSilverRim.position.z = 0.018;
  solarChestCore.add(coreSilverRim);

  // 4 cardinal + 4 diagonal mechanical golden bezel lugs with dark recessed pin bolts
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2;
    const tab = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.020, 0.024), mats.goldMetallic),
      `SolarCoreTab_${i}`
    );
    tab.position.set(Math.cos(ang) * 0.092, Math.sin(ang) * 0.092, 0.016);
    tab.rotation.z = ang;
    solarChestCore.add(tab);

    const dAng = ang + Math.PI / 4;
    const lugBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.010, 12), mats.cavityDark),
      `SolarCoreBolt_${i}`
    );
    lugBolt.rotation.x = Math.PI / 2;
    lugBolt.position.set(Math.cos(dAng) * 0.083, Math.sin(dAng) * 0.083, 0.026);
    solarChestCore.add(lugBolt);
  }

  const coreSolarRing = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.016, 32), mats.solarEmissive),
    'SolarCorePlasmaRing'
  );
  coreSolarRing.rotation.x = Math.PI / 2;
  coreSolarRing.position.z = 0.012;
  solarChestCore.add(coreSolarRing);

  const coreSolarFlareDisc = markDetail(
    new THREE.Mesh(new THREE.CircleGeometry(0.064, 32), mats.chestSolarTexMat),
    'SolarCoreFlareTexture'
  );
  coreSolarFlareDisc.position.z = 0.016;
  solarChestCore.add(coreSolarFlareDisc);

  const coreSolarHot = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.044, 24, 18), mats.solarHotCore),
    'SolarCoreHotOrb'
  );
  coreSolarHot.scale.set(1, 1, 0.50);
  coreSolarHot.position.z = 0.0175;
  solarChestCore.add(coreSolarHot);

  const coreSolarGlass = markDetail(
    new THREE.Mesh(new THREE.SphereGeometry(0.066, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.solarGlassOuter),
    'SolarCoreGlassDome'
  );
  coreSolarGlass.rotation.x = Math.PI / 2;
  coreSolarGlass.scale.set(1, 0.44, 1);
  coreSolarGlass.position.z = 0.016;
  solarChestCore.add(coreSolarGlass);

  const chestCoreHalo = createCharacterLedOrbHalo(0xff9d1a, 0.122, 0.52, 'SolarChestCoreHalo');
  chestCoreHalo.position.z = 0.028;
  solarChestCore.add(chestCoreHalo);

  // Armored Red Waist Belt, Side Hip Tassets, Golden Trims & Glowing Solar Buckle
  const waistBeltMain = new THREE.Mesh(
    getCachedNovaBeveledPlate(
      'nova_waist_belt',
      [
        [-0.195, 0.036],
        [0.195, 0.036],
        [0.215, -0.024],
        [0.165, -0.046],
        [-0.165, -0.046],
        [-0.215, -0.024],
      ],
      0.245,
      0.008,
      0.008,
      2
    ),
    mats.redPrimary
  );
  waistBeltMain.position.set(0, -0.145, 0.012);
  torso.add(waistBeltMain);

  for (const s of [-1, 1] as const) {
    // Angled side hip tasset skirt plate + side vent & gold wing trim
    const hipTasset = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_hip_tasset',
        [
          [0, 0.036],
          [0.095, 0.016],
          [0.088, -0.056],
          [0.006, -0.042],
        ],
        0.135,
        0.007,
        0.006,
        2,
        s < 0
      ),
      mats.redPrimary
    );
    hipTasset.position.set(s * 0.215, -0.160, 0.010);
    hipTasset.rotation.z = -s * 0.20;
    torso.add(hipTasset);

    const tassetGoldTrim = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.058, 0.095), mats.goldMetallic),
      `HipGoldTrim_${s < 0 ? 'L' : 'R'}`
    );
    tassetGoldTrim.position.set(s * 0.228, -0.175, 0.010);
    tassetGoldTrim.rotation.z = -s * 0.20;
    torso.add(tassetGoldTrim);

    const tassetVent = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.044), mats.solarHotCore),
      `HipSolarVent_${s < 0 ? 'L' : 'R'}`
    );
    tassetVent.position.set(s * 0.238, -0.172, 0.010);
    tassetVent.rotation.z = -s * 0.20;
    torso.add(tassetVent);

    const tassetHalo = createCharacterLedDiscHalo(0xff961a, 0.044, 0.34, `HipSolarHalo_${s < 0 ? 'L' : 'R'}`);
    tassetHalo.position.set(s * 0.250, -0.172, 0.010);
    tassetHalo.rotation.y = s * (Math.PI / 2);
    torso.add(tassetHalo);
    torsoEx.add(tassetHalo);

    const tassetBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 12), mats.silverMetallic),
      `HipHingeBolt_${s < 0 ? 'L' : 'R'}`
    );
    tassetBolt.rotation.x = Math.PI / 2;
    tassetBolt.position.set(s * 0.195, -0.138, 0.072);
    torso.add(tassetBolt);

    // Front vertical gold buckle flank straps + golden circular belt studs (matching reference)
    const beltStrap = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.088, 0.028), mats.goldMetallic),
      `BeltStrap_${s < 0 ? 'L' : 'R'}`
    );
    beltStrap.position.set(s * 0.088, -0.155, 0.145);
    beltStrap.rotation.z = s * 0.22;
    torso.add(beltStrap);

    const beltRivet = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 12), mats.goldMetallic),
      `BeltRivet_${s < 0 ? 'L' : 'R'}`
    );
    beltRivet.rotation.x = Math.PI / 2;
    beltRivet.position.set(s * 0.138, -0.145, 0.145);
    torso.add(beltRivet);
  }

  // Front Rectangular Gold Belt Frame + Dark Recessed Pocket + Glowing Solar Energy Panel (`WaistEnergyPanel`)
  const buckleFrame = markDetail(
    new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_belt_buckle_frame',
        [
          [-0.062, -0.040],
          [0.062, -0.040],
          [0.062, 0.040],
          [-0.062, 0.040],
        ],
        0.026,
        0.005,
        0.005,
        2
      ),
      mats.goldMetallic
    ),
    'WaistBuckleFrame'
  );
  buckleFrame.position.set(0, -0.145, 0.148);
  torso.add(buckleFrame);

  const buckleDarkPocket = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.060, 0.014), mats.cavityDark),
    'WaistBucklePocket'
  );
  buckleDarkPocket.position.set(0, -0.145, 0.156);
  torso.add(buckleDarkPocket);

  const waistEnergyPanel = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.048, 0.016), mats.solarHotCore),
    'WaistEnergyPanel'
  );
  waistEnergyPanel.position.set(0, -0.145, 0.161);
  torso.add(waistEnergyPanel);
  torsoEx.add(waistEnergyPanel);

  const waistHalo = createCharacterLedDiscHalo(0xffa61f, 0.072, 0.40, 'WaistEnergyHalo');
  waistHalo.position.set(0, -0.145, 0.174);
  torso.add(waistHalo);
  torsoEx.add(waistHalo);

  // Red armored codpiece below buckle + crisp center ridge & dark hip axle
  const codpiece = new THREE.Mesh(
    getCachedNovaBeveledPlate(
      'nova_codpiece',
      [
        [-0.062, 0.040],
        [0.062, 0.040],
        [0.044, -0.066],
        [-0.044, -0.066],
      ],
      0.165,
      0.008,
      0.007,
      2
    ),
    mats.redPrimary
  );
  codpiece.position.set(0, -0.205, 0.032);
  torso.add(codpiece);

  const codpieceRidge = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.082, 0.016), mats.redSecondary),
    'CodpieceCenterRidge'
  );
  codpieceRidge.position.set(0, -0.205, 0.118);
  torso.add(codpieceRidge);

  const hipAxle = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.29, 14), mats.graphiteStructural),
    'HipAxle'
  );
  hipAxle.rotation.z = Math.PI / 2;
  hipAxle.position.set(0, -0.185, 0);
  torso.add(hipAxle);

  // Rear Dorsal Power Backpack + Cooling Louvers + Dual Thruster Exhausts
  const backPack = new THREE.Mesh(
    getCachedNovaBeveledPlate(
      'nova_back_pack',
      [
        [-0.145, 0.105],
        [0.145, 0.105],
        [0.165, -0.065],
        [0.115, -0.125],
        [-0.115, -0.125],
        [-0.165, -0.065],
      ],
      0.095,
      0.010,
      0.008,
      2
    ),
    mats.redSecondary
  );
  backPack.position.set(0, 0.025, -0.138);
  torso.add(backPack);

  const backCoreCell = markDetail(
    new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.048), mats.graphiteStructural),
    'BackpackCore'
  );
  backCoreCell.position.set(0, 0.030, -0.182);
  torso.add(backCoreCell);

  const backCoreSilverRing = markDetail(
    new THREE.Mesh(getCachedNovaRing('nova_back_vent_ring', 0.034, 0.048, 0.012, 0.003, 28), mats.silverMetallic),
    'BackpackVentRing'
  );
  backCoreSilverRing.position.set(0, 0.030, -0.202);
  torso.add(backCoreSilverRing);

  const backVentCore = markDetail(
    new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 24), mats.solarHotCore),
    'BackpackSolarVent'
  );
  backVentCore.rotation.x = Math.PI / 2;
  backVentCore.position.set(0, 0.030, -0.204);
  torso.add(backVentCore);

  const backVentHalo = createCharacterLedOrbHalo(0xff941a, 0.058, 0.36, 'BackpackSolarHalo');
  backVentHalo.position.set(0, 0.030, -0.220);
  torso.add(backVentHalo);
  torsoEx.add(backVentHalo);

  for (const s of [-1, 1] as const) {
    // Upper backpack gold manifold cap + twin dark cooling louver slits
    const backManifold = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.024, 16), mats.goldMetallic),
      `BackManifold_${s < 0 ? 'L' : 'R'}`
    );
    backManifold.position.set(s * 0.092, 0.122, -0.148);
    torso.add(backManifold);

    for (let lv = 0; lv < 2; lv++) {
      const louver = markDetail(
        new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.010, 0.014), mats.cavityDark),
        `BackLouver_${s < 0 ? 'L' : 'R'}_${lv}`
      );
      louver.position.set(s * 0.105, 0.056 - lv * 0.030, -0.186);
      torso.add(louver);
    }

    const backThruster = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.040, 0.058, 18), mats.graphiteStructural),
      `BackThruster_${s < 0 ? 'L' : 'R'}`
    );
    backThruster.position.set(s * 0.088, -0.095, -0.172);
    backThruster.rotation.x = 0.28;
    torso.add(backThruster);

    const backThrusterCollar = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.014, 18), mats.silverMetallic),
      `BackThrusterCollar_${s < 0 ? 'L' : 'R'}`
    );
    backThrusterCollar.position.set(s * 0.088, -0.072, -0.166);
    backThrusterCollar.rotation.x = 0.28;
    torso.add(backThrusterCollar);

    const backThrusterGlow = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.014, 18), mats.solarHotCore),
      `BackThrusterGlow_${s < 0 ? 'L' : 'R'}`
    );
    backThrusterGlow.position.set(s * 0.088, -0.118, -0.178);
    backThrusterGlow.rotation.x = 0.28;
    torso.add(backThrusterGlow);

    const thrusterHalo = createCharacterLedOrbHalo(0xffa21f, 0.046, 0.34, `BackThrusterHalo_${s < 0 ? 'L' : 'R'}`);
    thrusterHalo.position.set(s * 0.088, -0.128, -0.184);
    torso.add(thrusterHalo);
    torsoEx.add(thrusterHalo);
  }

  // Twin Dorsal Shoulder-Mounted Missile Launchers (`LeftMissileLauncher`, `RightMissileLauncher`)
  let leftLauncher!: THREE.Group;
  let rightLauncher!: THREE.Group;
  let leftDoor!: THREE.Group;
  let rightDoor!: THREE.Group;
  let leftMissiles!: [THREE.Group, THREE.Group, THREE.Group];
  let rightMissiles!: [THREE.Group, THREE.Group, THREE.Group];

  const baseLauncherRot = { x: 0.06, y: 0.26, z: -0.42 };

  for (const side of ['left', 'right'] as const) {
    const sign = side === 'left' ? -1 : 1;

    // Dorsal articulated graphite arm connecting backpack cleanly to rearward-elevated launcher hinge
    const backAnchor = new THREE.Vector3(sign * 0.125, 0.100, -0.145);
    const hingePos = new THREE.Vector3(sign * 0.290, 0.244, -0.228);
    const armDelta = hingePos.clone().sub(backAnchor);
    const armLen = armDelta.length();
    const armQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(sign, 0, 0),
      armDelta.clone().normalize()
    );

    const dorsalMountArm = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.060, 0.068), mats.graphiteStructural),
      `DorsalArm_${side}`
    );
    dorsalMountArm.position.copy(backAnchor).addScaledVector(armDelta, 0.5);
    dorsalMountArm.quaternion.copy(armQuat);
    torso.add(dorsalMountArm);

    const dorsalRedBrace = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(armLen * 0.76, 0.046, 0.078), mats.redSecondary),
      `DorsalRedBrace_${side}`
    );
    dorsalRedBrace.position.copy(backAnchor).addScaledVector(armDelta, 0.48);
    dorsalRedBrace.quaternion.copy(armQuat);
    torso.add(dorsalRedBrace);

    const hingeDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.084, 14), mats.silverMetallic),
      `DorsalHinge_${side}`
    );
    hingeDrum.rotation.x = Math.PI / 2;
    hingeDrum.position.copy(hingePos);
    torso.add(hingeDrum);

    const launcher = new THREE.Group();
    launcher.name = side === 'left' ? 'LeftMissileLauncher' : 'RightMissileLauncher';
    launcher.position.set(sign * 0.292, 0.246, -0.232);
    launcher.rotation.set(
      baseLauncherRot.x,
      sign * baseLauncherRot.y,
      sign * baseLauncherRot.z
    );
    torso.add(launcher);
    torsoEx.add(launcher);

    if (side === 'left') leftLauncher = launcher;
    else rightLauncher = launcher;

    // Main Red Angular Artillery Pod Body
    const podHousing = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_launcher_pod_v2',
          [
            [-0.074, 0.172],
            [0.056, 0.178],
            [0.074, 0.122],
            [0.062, -0.132],
            [-0.046, -0.155],
            [-0.088, -0.065],
          ],
          0.118,
          0.010,
          0.009,
          2,
          side === 'left'
        ),
        mats.redPrimary
      ),
      `${launcher.name}_Housing`
    );
    podHousing.position.set(sign * 0.048, 0.022, 0);
    launcher.add(podHousing);

    // Dark Graphite Internal Containment Rail Channel facing outward (`sign * X`)
    const railBay = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.258, 0.086), mats.cavityDark),
      `${launcher.name}_RailBay`
    );
    railBay.position.set(sign * 0.086, 0.022, 0);
    launcher.add(railBay);

    const podRivet = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 8), mats.silverMetallic),
      `${launcher.name}_PodRivet`
    );
    podRivet.rotation.x = Math.PI / 2;
    podRivet.position.set(sign * 0.028, 0.140, 0.062);
    launcher.add(podRivet);

    // Upper Red Hood Cap + Status Indicator Light Strip on front face of pod
    const podHood = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.042, 0.126), mats.redPrimary),
      `${launcher.name}_TopHood`
    );
    podHood.position.set(sign * 0.056, 0.190, 0);
    podHood.rotation.z = -sign * 0.10;
    launcher.add(podHood);

    const hoodLatch = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.020), mats.silverMetallic),
      `${launcher.name}_HoodLatch`
    );
    hoodLatch.position.set(sign * 0.048, 0.212, 0.026);
    hoodLatch.rotation.z = -sign * 0.10;
    launcher.add(hoodLatch);

    const statusBar = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.016, 0.014), mats.launcherIndicatorMat),
      `${launcher.name}_StatusBar`
    );
    statusBar.position.set(sign * 0.044, 0.184, 0.064);
    statusBar.rotation.z = -sign * 0.10;
    launcher.add(statusBar);

    const statusHalo = createCharacterLedDiscHalo(0xff941a, 0.056, 0.36, `${launcher.name}_StatusHalo`);
    statusHalo.position.set(sign * 0.044, 0.184, 0.074);
    statusHalo.rotation.z = -sign * 0.10;
    launcher.add(statusHalo);

    // Animated Front Containment Bay Door (`LeftLauncherDoor`, `RightLauncherDoor`)
    const doorPivot = new THREE.Group();
    doorPivot.name = side === 'left' ? 'LeftLauncherDoor' : 'RightLauncherDoor';
    doorPivot.position.set(sign * 0.082, 0.022, 0.058);
    launcher.add(doorPivot);
    torsoEx.add(doorPivot);

    if (side === 'left') leftDoor = doorPivot;
    else rightDoor = doorPivot;

    const doorPlate = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_launcher_door_v2',
          [
            [-0.036, 0.128],
            [0.026, 0.128],
            [0.026, -0.122],
            [-0.036, -0.122],
          ],
          0.016,
          0.004,
          0.004,
          1,
          side === 'left'
        ),
        mats.redSecondary
      ),
      `${doorPivot.name}_Plate`
    );
    doorPlate.position.set(-sign * 0.018, 0, 0.004);
    doorPivot.add(doorPlate);

    const doorGoldAccent = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.16, 0.014), mats.goldMetallic),
      `${doorPivot.name}_Trim`
    );
    doorGoldAccent.position.set(-sign * 0.036, 0, 0.008);
    doorPivot.add(doorGoldAccent);

    // Downward-Outward Triangular White & Gold Stabilizer Fin swept cleanly behind arms
    const finGroup = new THREE.Group();
    finGroup.name = `${launcher.name}_StabilizerFin`;
    finGroup.position.set(sign * 0.072, -0.096, -0.012);
    launcher.add(finGroup);

    const whiteFin = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_stabilizer_fin_white_v5',
          [
            [-0.022, 0.052],
            [0.092, 0.038],
            [0.255, -0.108],
            [-0.004, -0.044],
          ],
          0.026,
          0.006,
          0.006,
          2,
          side === 'left',
          false
        ),
        mats.whiteArmor
      ),
      `${launcher.name}_FinWhite`
    );
    finGroup.add(whiteFin);

    const goldFinEdge = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_stabilizer_fin_gold_v5',
          [
            [-0.012, 0.032],
            [0.060, 0.024],
            [0.230, -0.092],
            [-0.004, -0.036],
          ],
          0.032,
          0.004,
          0.004,
          1,
          side === 'left',
          false
        ),
        mats.goldMetallic
      ),
      `${launcher.name}_FinGold`
    );
    goldFinEdge.position.set(-sign * 0.010, -0.004, 0);
    finGroup.add(goldFinEdge);

    // 3 Independent Animatable Vertically-Stacked Solar Missiles (`Missile01`, `Missile02`, `Missile03`)
    // Fanned cleanly outward so all 3 glowing golden cones frame Nova's upper silhouette from front & 3/4 views
    const missileArr: THREE.Group[] = [];
    const missileYOffsets = [0.114, 0.024, -0.066];
    for (let m = 0; m < 3; m++) {
      const missileNum = `0${m + 1}`;
      const missileGroup = new THREE.Group();
      missileGroup.name = `${side === 'left' ? 'Left' : 'Right'}Missile${missileNum}`;
      missileGroup.position.set(sign * 0.098, missileYOffsets[m], 0);
      missileGroup.rotation.z = -sign * (0.82 - m * 0.09);
      launcher.add(missileGroup);
      torsoEx.add(missileGroup);
      missileArr.push(missileGroup);

      // Cylindrical dark metallic fuselage seated in bay rail
      const fuselage = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.027, 0.072, 20), mats.graphiteStructural),
        `${missileGroup.name}_Fuselage`
      );
      fuselage.position.y = -0.006;
      missileGroup.add(fuselage);

      // Bright glowing solar propellant ring
      const propellantRing = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.020, 20), mats.solarHotCore),
        `${missileGroup.name}_Ring`
      );
      propellantRing.position.y = 0.034;
      missileGroup.add(propellantRing);

      // Crisp dark metallic collar ring framing warhead base
      const warheadCollar = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.009, 20), mats.cavityDark),
        `${missileGroup.name}_Collar`
      );
      warheadCollar.position.y = 0.045;
      missileGroup.add(warheadCollar);

      // Sleek sculpted glowing solar-golden conical warhead
      const warhead = markDetail(
        new THREE.Mesh(
          getCachedNovaLathe(
            'nova_missile_warhead_v3',
            [
              [0.029, 0.0],
              [0.030, 0.022],
              [0.022, 0.066],
              [0.009, 0.106],
              [0.0, 0.128],
            ],
            26
          ),
          mats.missileSolarConeMat
        ),
        `${missileGroup.name}_Warhead`
      );
      warhead.position.y = 0.042;
      missileGroup.add(warhead);

      const missileHalo = createCharacterLedOrbHalo(0xff9e1a, 0.054, 0.34, `${missileGroup.name}_Halo`);
      missileHalo.position.y = 0.090;
      missileGroup.add(missileHalo);
    }

    if (side === 'left') {
      leftMissiles = [missileArr[0], missileArr[1], missileArr[2]];
    } else {
      rightMissiles = [missileArr[0], missileArr[1], missileArr[2]];
    }
  }

  // ============================================================================
  // 3. STEPPED SHOULDERS, HEAVY RED/WHITE GAUNTLETS WITH SOLAR BARS & DARK FISTS
  // ============================================================================
  const buildNovaArm = (side: 'left' | 'right'): LimbAssembly => {
    const arm = new THREE.Group();
    arm.name = side === 'left' ? 'leftArm' : 'rightArm';
    const sign = side === 'left' ? -1 : 1;
    arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
    const ex = new Set<THREE.Object3D>();

    // Shoulder ball joint + upper arm shaft
    arm.add(new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), mats.graphiteStructural));

    // Stepped Pauldron: Lower Red Plate with glowing Solar Bar + Upper White Cap with Gold Trim
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(sign * 0.036, 0.028, 0);
    pauldronGroup.rotation.z = -sign * 0.16;
    arm.add(pauldronGroup);

    const lowerRedPauldron = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_pauldron_red',
        [
          [-0.088, 0.032],
          [0.088, 0.032],
          [0.105, -0.052],
          [-0.095, -0.052],
        ],
        0.185,
        0.010,
        0.008,
        2
      ),
      mats.redPrimary
    );
    lowerRedPauldron.position.y = -0.012;
    pauldronGroup.add(lowerRedPauldron);

    // Embedded glowing rectangular solar energy bar recessed inside dark graphite bezel
    const shoulderBezel = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.032, 0.014), mats.cavityDark),
      `${arm.name}_ShoulderBezel`
    );
    shoulderBezel.position.set(sign * 0.032, -0.022, 0.092);
    pauldronGroup.add(shoulderBezel);

    const shoulderSolarInset = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.020, 0.018), mats.solarHotCore),
      `${arm.name}_ShoulderLight`
    );
    shoulderSolarInset.position.set(sign * 0.032, -0.022, 0.098);
    pauldronGroup.add(shoulderSolarInset);

    const shoulderHalo = createCharacterLedDiscHalo(0xff9a1a, 0.058, 0.38, `${arm.name}_ShoulderHalo`);
    shoulderHalo.position.set(sign * 0.032, -0.022, 0.112);
    pauldronGroup.add(shoulderHalo);
    ex.add(shoulderHalo);

    const upperWhiteCap = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_pauldron_white',
        [
          [-0.086, 0.048],
          [0.086, 0.048],
          [0.108, -0.012],
          [-0.098, -0.012],
        ],
        0.195,
        0.010,
        0.009,
        2
      ),
      mats.whiteArmor
    );
    upperWhiteCap.position.set(sign * 0.012, 0.048, 0);
    pauldronGroup.add(upperWhiteCap);

    // Top pauldron recessed dark panel seam & silver corner rivets (matching reference)
    const pauldronSeam = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.010, 0.185), mats.cavityDark),
      `${arm.name}_PauldronSeam`
    );
    pauldronSeam.position.set(sign * 0.015, 0.096, 0);
    pauldronGroup.add(pauldronSeam);

    for (const zBolt of [-0.068, 0.068]) {
      const topBolt = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), mats.silverMetallic),
        `${arm.name}_PauldronBolt`
      );
      topBolt.position.set(sign * 0.056, 0.096, zBolt);
      pauldronGroup.add(topBolt);
    }

    // Golden flange trim + red inner lip on upper inner shoulder edge
    const shoulderGoldTrim = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.030, 0.115), mats.goldMetallic),
      `${arm.name}_GoldTrim`
    );
    shoulderGoldTrim.position.set(-sign * 0.072, 0.072, 0);
    shoulderGoldTrim.rotation.z = sign * 0.25;
    pauldronGroup.add(shoulderGoldTrim);

    // Bicep, silver rotator ring & Mechanical Elbow Drum Joint
    const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.095, 18), mats.graphiteStructural);
    bicep.position.y = -0.072;
    arm.add(bicep);

    const bicepSilverCollar = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.016, 20), mats.silverMetallic),
      `${arm.name}_BicepCollar`
    );
    bicepSilverCollar.position.y = -0.058;
    arm.add(bicepSilverCollar);

    const elbowDrum = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.072, 20), mats.graphiteStructural),
      `${arm.name}_Elbow`
    );
    elbowDrum.rotation.z = Math.PI / 2;
    elbowDrum.position.set(0, -0.125, 0);
    arm.add(elbowDrum);

    const elbowSilverPin = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.082, 18), mats.silverMetallic),
      `${arm.name}_ElbowPin`
    );
    elbowSilverPin.rotation.z = Math.PI / 2;
    elbowSilverPin.position.set(0, -0.125, 0);
    arm.add(elbowSilverPin);

    // Heavy Bulky Two-Tone Forearm Gauntlet (Upper Red + Lower White + Red Wrist Cuff + Solar Bars)
    const forearmGroup = new THREE.Group();
    forearmGroup.position.set(0, -0.210, 0.010);
    arm.add(forearmGroup);

    const lowerWhiteShell = new THREE.Mesh(
      getCachedNovaLathe(
        'nova_forearm_white',
        [
          [0.088, -0.068],
          [0.104, -0.045],
          [0.110, 0.045],
          [0.092, 0.072],
        ],
        24
      ),
      mats.whiteArmor
    );
    forearmGroup.add(lowerWhiteShell);

    // Silver micro-rivets on white mid-gauntlet band
    for (const zR of [-0.045, 0.065]) {
      const armBolt = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 12), mats.silverMetallic),
        `${arm.name}_GauntletBolt`
      );
      armBolt.rotation.z = Math.PI / 2;
      armBolt.position.set(sign * 0.098, -0.022, zR);
      forearmGroup.add(armBolt);
    }

    // Upper Red Arm Guard Wrap
    const upperRedWrap = new THREE.Mesh(
      getCachedNovaLathe(
        'nova_forearm_red_wrap',
        [
          [0.114, -0.008],
          [0.116, 0.062],
          [0.096, 0.078],
        ],
        24
      ),
      mats.redPrimary
    );
    forearmGroup.add(upperRedWrap);

    // Outer Red Raised Armor Shield with Dark Housing + Vertical Glowing Solar Energy Bar (matching reference!)
    const outerShield = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_forearm_shield',
        [
          [-0.048, 0.068],
          [0.048, 0.068],
          [0.056, -0.054],
          [-0.056, -0.054],
        ],
        0.042,
        0.008,
        0.006,
        2
      ),
      mats.redPrimary
    );
    outerShield.position.set(sign * 0.098, 0.016, 0.018);
    outerShield.rotation.y = sign * (Math.PI / 2 - 0.18);
    forearmGroup.add(outerShield);

    const forearmSolarBezel = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.080, 0.048), mats.cavityDark),
      `${arm.name}_ForearmLightBezel`
    );
    forearmSolarBezel.position.set(sign * 0.114, 0.022, 0.020);
    forearmSolarBezel.rotation.y = -sign * 0.18;
    forearmGroup.add(forearmSolarBezel);

    const forearmSolarBar = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.066, 0.036), mats.solarHotCore),
      `${arm.name}_ForearmLight`
    );
    forearmSolarBar.position.set(sign * 0.122, 0.022, 0.020);
    forearmSolarBar.rotation.y = -sign * 0.18;
    forearmGroup.add(forearmSolarBar);

    const forearmHalo = createCharacterLedDiscHalo(0xff9a1a, 0.062, 0.38, `${arm.name}_ForearmHalo`);
    forearmHalo.position.set(sign * 0.136, 0.022, 0.020);
    forearmHalo.rotation.y = sign * (Math.PI / 2) - sign * 0.18;
    forearmGroup.add(forearmHalo);
    ex.add(forearmHalo);

    // Thick Red Wrist Collar + Recessed Solar Wrist Panel
    const wristCollar = new THREE.Mesh(
      getCachedNovaLathe(
        'nova_wrist_collar',
        [
          [0.088, -0.078],
          [0.108, -0.062],
          [0.106, -0.036],
        ],
        24
      ),
      mats.redPrimary
    );
    forearmGroup.add(wristCollar);

    const wristGoldFrame = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.032, 0.060), mats.goldMetallic),
      `${arm.name}_WristFrame`
    );
    wristGoldFrame.position.set(sign * 0.104, -0.058, 0.016);
    wristGoldFrame.rotation.y = -sign * 0.18;
    forearmGroup.add(wristGoldFrame);

    const wristDarkPocket = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.024, 0.048), mats.cavityDark),
      `${arm.name}_WristPocket`
    );
    wristDarkPocket.position.set(sign * 0.112, -0.058, 0.016);
    wristDarkPocket.rotation.y = -sign * 0.18;
    forearmGroup.add(wristDarkPocket);

    const wristSolarBar = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.018, 0.040), mats.solarHotCore),
      `${arm.name}_WristLight`
    );
    wristSolarBar.position.set(sign * 0.116, -0.058, 0.016);
    wristSolarBar.rotation.y = -sign * 0.18;
    forearmGroup.add(wristSolarBar);

    const wristHalo = createCharacterLedDiscHalo(0xff9a1a, 0.046, 0.34, `${arm.name}_WristHalo`);
    wristHalo.position.set(sign * 0.128, -0.058, 0.016);
    wristHalo.rotation.y = sign * (Math.PI / 2) - sign * 0.18;
    forearmGroup.add(wristHalo);
    ex.add(wristHalo);

    // Articulated 5-Finger Dark Graphite Fist
    const fist = createArticulatedFist(
      {
        chassis: mats.graphiteStructural,
        darkMetal: mats.cavityDark,
        secondary: mats.graphiteStructural,
        chrome: mats.silverMetallic,
        primary: mats.graphiteStructural,
      } as any,
      sign,
      mats.graphiteStructural,
      1.18
    );
    fist.name = side === 'left' ? 'LeftHand' : 'RightHand';
    fist.position.set(0, -0.322, 0.014);
    arm.add(fist);

    return { group: arm, exclude: ex };
  };

  // ============================================================================
  // 4. COMPACT THIGHS, ANGULAR RED/GOLD/SOLAR KNEES & HEAVY THRUSTER BOOTS
  //    (Boot sole strictly flush at leg_local y = -0.340 => world y = 0.000)
  // ============================================================================
  const buildNovaLeg = (side: 'left' | 'right'): LimbAssembly => {
    const leg = new THREE.Group();
    leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
    const sign = side === 'left' ? -1 : 1;
    leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
    const ex = new Set<THREE.Object3D>();

    // Hip Joint + Compact Sculpted White Thigh
    leg.add(new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 14), mats.graphiteStructural));

    const thighArmor = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_thigh_white',
        [
          [-0.064, 0.052],
          [0.064, 0.052],
          [0.058, -0.052],
          [-0.058, -0.052],
        ],
        0.132,
        0.009,
        0.008,
        2
      ),
      mats.whiteArmor
    );
    thighArmor.position.set(0, -0.058, 0.004);
    leg.add(thighArmor);

    // Thigh vertical panel seam + outer silver hip bolt
    const thighSeam = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.095, 0.010), mats.cavityDark),
      `${leg.name}_ThighSeam`
    );
    thighSeam.position.set(0, -0.056, 0.068);
    leg.add(thighSeam);

    const thighBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 12), mats.silverMetallic),
      `${leg.name}_ThighBolt`
    );
    thighBolt.rotation.z = Math.PI / 2;
    thighBolt.position.set(sign * 0.062, -0.032, 0.015);
    leg.add(thighBolt);

    // Mechanical Graphite Knee Drum + Silver Side Axle Caps
    const kneeJoint = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.115, 20), mats.graphiteStructural),
      `${leg.name}_KneeJoint`
    );
    kneeJoint.rotation.z = Math.PI / 2;
    kneeJoint.position.set(0, -0.125, -0.005);
    leg.add(kneeJoint);

    const kneeAxleCap = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.126, 18), mats.silverMetallic),
      `${leg.name}_KneeAxleCap`
    );
    kneeAxleCap.rotation.z = Math.PI / 2;
    kneeAxleCap.position.set(0, -0.125, -0.005);
    leg.add(kneeAxleCap);

    // Angular Hexagonal Red Knee Guard + Dark Bezel + Pointed Golden Lower Tip + Glowing Solar Inset
    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.124, 0.072);
    leg.add(kneeGroup);

    const redKneeShield = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_knee_red',
        [
          [0, 0.066],
          [0.056, 0.028],
          [0.044, -0.046],
          [0, -0.072],
          [-0.044, -0.046],
          [-0.056, 0.028],
        ],
        0.036,
        0.008,
        0.007,
        2
      ),
      mats.redPrimary
    );
    kneeGroup.add(redKneeShield);

    const kneeGoldTip = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_knee_gold_tip',
          [
            [-0.028, -0.012],
            [0.028, -0.012],
            [0, -0.078],
          ],
          0.038,
          0.004,
          0.004,
          1
        ),
        mats.goldMetallic
      ),
      `${leg.name}_KneeGoldTip`
    );
    kneeGoldTip.position.set(0, -0.012, 0.004);
    kneeGroup.add(kneeGoldTip);

    const kneeSolarBezel = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_knee_solar_bezel',
          [
            [0, 0.034],
            [0.027, 0.008],
            [0.018, -0.038],
            [-0.018, -0.038],
            [-0.027, 0.008],
          ],
          0.014,
          0.002,
          0.002,
          1
        ),
        mats.cavityDark
      ),
      `${leg.name}_KneeSolarBezel`
    );
    kneeSolarBezel.position.set(0, -0.004, 0.018);
    kneeGroup.add(kneeSolarBezel);

    const kneeSolarCore = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_knee_solar_inset',
          [
            [0, 0.028],
            [0.022, 0.006],
            [0.014, -0.032],
            [-0.014, -0.032],
            [-0.022, 0.006],
          ],
          0.016,
          0.002,
          0.002,
          1
        ),
        mats.solarHotCore
      ),
      `${leg.name}_KneeSolarCore`
    );
    kneeSolarCore.position.set(0, -0.004, 0.022);
    kneeGroup.add(kneeSolarCore);

    const kneeHalo = createCharacterLedDiscHalo(0xff9a1a, 0.054, 0.38, `${leg.name}_KneeHalo`);
    kneeHalo.position.set(0, -0.004, 0.034);
    kneeGroup.add(kneeHalo);
    ex.add(kneeHalo);

    // Upper Red Calf Collar + Sculpted White Shin Armor + Chiseled Front Shin Plate + Outer Calf Pod
    const upperShinCollar = new THREE.Mesh(
      getCachedNovaLathe(
        'nova_shin_red_collar',
        [
          [0.088, -0.025],
          [0.098, 0.022],
          [0.076, 0.032],
        ],
        24
      ),
      mats.redPrimary
    );
    upperShinCollar.position.set(0, -0.172, 0);
    leg.add(upperShinCollar);

    const whiteShin = new THREE.Mesh(
      getCachedNovaLathe(
        'nova_shin_white',
        [
          [0.106, -0.056],
          [0.098, 0.028],
          [0.086, 0.052],
        ],
        24
      ),
      mats.whiteArmor
    );
    whiteShin.position.set(0, -0.214, 0.004);
    leg.add(whiteShin);

    // Chiseled front white shin shield with central seam + outer red calf thruster wing
    const frontShinShield = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_shin_front_shield',
          [
            [-0.052, 0.046],
            [0.052, 0.046],
            [0.068, -0.044],
            [-0.068, -0.044],
          ],
          0.034,
          0.007,
          0.006,
          2
        ),
        mats.whiteArmor
      ),
      `${leg.name}_FrontShinShield`
    );
    frontShinShield.position.set(0, -0.216, 0.086);
    frontShinShield.rotation.x = -0.14;
    leg.add(frontShinShield);

    const outerCalfPod = markDetail(
      new THREE.Mesh(
        getCachedNovaBeveledPlate(
          'nova_outer_calf_pod',
          [
            [-0.030, 0.040],
            [0.030, 0.040],
            [0.036, -0.036],
            [-0.036, -0.036],
          ],
          0.034,
          0.005,
          0.005,
          2
        ),
        mats.redPrimary
      ),
      `${leg.name}_OuterCalfPod`
    );
    outerCalfPod.position.set(sign * 0.096, -0.205, 0.002);
    outerCalfPod.rotation.y = sign * (Math.PI / 2);
    leg.add(outerCalfPod);

    const shinGoldTrim = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.016, 0.020), mats.goldMetallic),
      `${leg.name}_ShinGoldTrim`
    );
    shinGoldTrim.position.set(0, -0.175, 0.094);
    leg.add(shinGoldTrim);

    // Outer & inner shin silver bolts
    const shinBolt = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 10), mats.silverMetallic),
      `${leg.name}_ShinBolt`
    );
    shinBolt.rotation.z = Math.PI / 2;
    shinBolt.position.set(sign * 0.110, -0.212, 0.020);
    leg.add(shinBolt);

    // Heavy Wide Mecha Boot (Sole flush strictly at leg_local y = -0.340)
    const boot = new THREE.Group();
    boot.position.set(0, -0.285, 0.028);
    leg.add(boot);

    // Thick Dark Graphite Treaded Sole: height = 0.034 centered at y = -0.038 => bottom at -0.055 (-0.285 - 0.055 = -0.340!)
    const sole = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_boot_sole',
        [
          [-0.096, 0.017],
          [0.096, 0.017],
          [0.102, -0.017],
          [-0.102, -0.017],
        ],
        0.246,
        0.004,
        0.004,
        1
      ),
      mats.graphiteStructural
    );
    sole.position.set(0, -0.038, 0.010);
    boot.add(sole);

    // Broad Metallic White Lower Toe Bumper + Heel Frame
    const whiteToeWall = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_boot_toe_white',
        [
          [-0.092, 0.034],
          [0.092, 0.034],
          [0.104, -0.022],
          [-0.104, -0.022],
        ],
        0.220,
        0.008,
        0.007,
        2
      ),
      mats.whiteArmor
    );
    whiteToeWall.position.set(0, -0.006, 0.018);
    boot.add(whiteToeWall);

    // Side toe silver micro-bolts matching reference
    for (const sSide of [-1, 1] as const) {
      const toeBolt = markDetail(
        new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), mats.silverMetallic),
        `${leg.name}_ToeBolt_${sSide < 0 ? 'L' : 'R'}`
      );
      toeBolt.rotation.z = Math.PI / 2;
      toeBolt.position.set(sSide * 0.100, -0.012, 0.068);
      boot.add(toeBolt);
    }

    // Sloped Red Upper Instep Armor + Golden Top Bridge Plate
    const redInstep = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_boot_instep_red',
        [
          [-0.072, 0.048],
          [0.072, 0.048],
          [0.088, 0.002],
          [-0.088, 0.002],
        ],
        0.155,
        0.008,
        0.007,
        2
      ),
      mats.redPrimary
    );
    redInstep.position.set(0, 0.014, 0.030);
    redInstep.rotation.x = 0.28;
    boot.add(redInstep);

    const goldBridge = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.024, 0.075), mats.goldMetallic),
      `${leg.name}_BootGoldBridge`
    );
    goldBridge.position.set(0, 0.038, 0.052);
    goldBridge.rotation.x = 0.30;
    boot.add(goldBridge);

    // Front Rectangular Glowing Solar Thruster Cavity on Toe Front with crisp dark shroud & center louver rib
    const toeCavity = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.034, 0.024), mats.cavityDark),
      `${leg.name}_ToeCavity`
    );
    toeCavity.position.set(0, -0.016, 0.128);
    boot.add(toeCavity);

    const toeSolarThruster = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.016), mats.solarHotCore),
      `${leg.name}_ToeSolarBar`
    );
    toeSolarThruster.position.set(0, -0.016, 0.136);
    boot.add(toeSolarThruster);

    const toeHalo = createCharacterLedDiscHalo(0xff9a1a, 0.096, 0.46, `${leg.name}_ToeHalo`);
    toeHalo.position.set(0, -0.016, 0.148);
    boot.add(toeHalo);
    ex.add(toeHalo);

    // Rear heel thruster housing block
    const heelBlock = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.040, 0.034), mats.graphiteStructural),
      `${leg.name}_HeelBlock`
    );
    heelBlock.position.set(0, -0.014, -0.105);
    boot.add(heelBlock);

    // Outer Ankle Circular Silver/Graphite Pivot + Gold Trim Ring + Red Side Thruster Pod with Solar Slit
    const ankleJoint = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.026, 20), mats.graphiteStructural),
      `${leg.name}_AnkleDrum`
    );
    ankleJoint.rotation.z = Math.PI / 2;
    ankleJoint.position.set(sign * 0.096, 0.020, -0.024);
    boot.add(ankleJoint);

    const ankleGoldRing = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.029, 20), mats.goldMetallic),
      `${leg.name}_AnkleGoldRing`
    );
    ankleGoldRing.rotation.z = Math.PI / 2;
    ankleGoldRing.position.set(sign * 0.096, 0.020, -0.024);
    boot.add(ankleGoldRing);

    const ankleHub = markDetail(
      new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.034, 18), mats.silverMetallic),
      `${leg.name}_AnkleHub`
    );
    ankleHub.rotation.z = Math.PI / 2;
    ankleHub.position.set(sign * 0.096, 0.020, -0.024);
    boot.add(ankleHub);

    const sideThrusterPod = new THREE.Mesh(
      getCachedNovaBeveledPlate(
        'nova_boot_side_pod',
        [
          [-0.024, 0.024],
          [0.024, 0.024],
          [0.030, -0.022],
          [-0.030, -0.022],
        ],
        0.072,
        0.005,
        0.005,
        1
      ),
      mats.redPrimary
    );
    sideThrusterPod.position.set(sign * 0.096, -0.016, -0.035);
    boot.add(sideThrusterPod);

    const sideSolarBezel = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.060), mats.cavityDark),
      `${leg.name}_SideSolarBezel`
    );
    sideSolarBezel.position.set(sign * 0.118, -0.018, -0.030);
    boot.add(sideSolarBezel);

    const sideSolarBar = markDetail(
      new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.015, 0.050), mats.solarHotCore),
      `${leg.name}_SideSolarBar`
    );
    sideSolarBar.position.set(sign * 0.123, -0.018, -0.030);
    boot.add(sideSolarBar);

    const sideSolarHalo = createCharacterLedDiscHalo(0xff9a1a, 0.050, 0.34, `${leg.name}_SideSolarHalo`);
    sideSolarHalo.position.set(sign * 0.134, -0.018, -0.030);
    sideSolarHalo.rotation.y = sign * (Math.PI / 2);
    boot.add(sideSolarHalo);
    ex.add(sideSolarHalo);

    return { group: leg, exclude: ex };
  };

  root.userData.novaEnergyMats = {
    solarEmissive: mats.solarEmissive,
    solarHotCore: mats.solarHotCore,
    solarGlassOuter: mats.solarGlassOuter,
    launcherIndicatorMat: mats.launcherIndicatorMat,
  } as NovaEnergyMaterials;

  root.userData.novaRig = {
    leftLauncher,
    rightLauncher,
    leftDoor,
    rightDoor,
    leftMissiles,
    rightMissiles,
    leftAntenna,
    rightAntenna,
    leftEarModule,
    rightEarModule,
    solarChestCore,
    waistEnergyPanel,
    baseLauncherRot,
    baseAntennaRot,
  } as NovaRigRefs;

  return finalizeCharacterModel(root, 'nova', [
    { group: torso, exclude: torsoEx },
    { group: head, exclude: headEx },
    buildNovaArm('left'),
    buildNovaArm('right'),
    buildNovaLeg('left'),
    buildNovaLeg('right'),
  ]);
}

const NOVA_MISSILE_Y = [0.114, 0.024, -0.066] as const;

/**
 * Animates Nova's Bombardeio de Meteoros 4-phase sequence (progress 0..1):
 * 0.00..0.20: Preparacao (elevate launchers skyward, swing bay doors open, charge core)
 * 0.20..0.72: Disparo Sequencial (fire 3 missiles per pod with crisp recoil)
 * 0.72..0.84: Voo/Impacto (solar surge sustain)
 * 0.84..1.00: Recuperacao (close doors, reload fresh missiles, return launchers to rest)
 */
export function applyNovaSalvoAnimation(
  rig: NovaRigRefs | undefined,
  mats: NovaEnergyMaterials | undefined,
  progress: number,
  time: number,
  intensityMultiplier = 1.0
): void {
  const p = THREE.MathUtils.clamp(progress, 0, 1);

  let aimLift = 0;
  let doorOpen = 0;
  if (p < 0.20) {
    const t = p / 0.20;
    const ease = t * t * (3 - 2 * t);
    aimLift = ease;
    doorOpen = ease;
  } else if (p < 0.82) {
    aimLift = 1;
    doorOpen = 1;
  } else {
    const t = (p - 0.82) / 0.18;
    const ease = 1 - t * t * (3 - 2 * t);
    aimLift = ease;
    doorOpen = ease;
  }

  let leftRecoil = 0;
  let rightRecoil = 0;

  if (rig) {
    for (let i = 0; i < 3; i++) {
      const lStart = 0.20 + i * 0.14;
      const rStart = 0.26 + i * 0.14;
      const shotDur = 0.20;

      const updateSideMissile = (missile: THREE.Group, sign: -1 | 1, start: number): number => {
        if (p < start) {
          missile.position.set(sign * 0.098, NOVA_MISSILE_Y[i], 0);
          missile.scale.setScalar(1);
          missile.visible = true;
          return 0;
        }
        if (p < start + shotDur) {
          const sp = (p - start) / shotDur;
          const travel = sp * sp;
          missile.position.set(sign * (0.098 + travel * 0.44), NOVA_MISSILE_Y[i] + travel * 0.28, 0);
          const sc = sp < 0.72 ? 1.0 + sp * 0.14 : Math.max(0.05, 1.1 - ((sp - 0.72) / 0.28) * 1.05);
          missile.scale.setScalar(sc);
          missile.visible = true;
          return Math.sin(Math.min(1, sp * 2.2) * Math.PI);
        }
        if (p >= 0.84) {
          const rp = (p - 0.84) / 0.16;
          missile.position.set(sign * 0.098, NOVA_MISSILE_Y[i], 0);
          missile.scale.setScalar(Math.max(0.01, rp));
          missile.visible = true;
          return 0;
        }
        missile.visible = false;
        return 0;
      };

      leftRecoil += updateSideMissile(rig.leftMissiles[i], -1, lStart);
      rightRecoil += updateSideMissile(rig.rightMissiles[i], 1, rStart);
    }

    const lr = rig.baseLauncherRot;
    const ar = rig.baseAntennaRot;
    rig.leftLauncher.rotation.set(
      lr.x - 0.34 * aimLift + leftRecoil * 0.14,
      -lr.y,
      -lr.z - 0.20 * aimLift - leftRecoil * 0.09
    );
    rig.rightLauncher.rotation.set(
      lr.x - 0.34 * aimLift + rightRecoil * 0.14,
      lr.y,
      lr.z + 0.20 * aimLift + rightRecoil * 0.09
    );
    rig.leftDoor.rotation.set(0, -0.85 * doorOpen, 0);
    rig.rightDoor.rotation.set(0, 0.85 * doorOpen, 0);

    const antFlex = Math.sin(time * 16) * 0.04 * aimLift;
    rig.leftAntenna.rotation.set(ar.x - 0.10 * aimLift + antFlex, -ar.y, ar.z);
    rig.rightAntenna.rotation.set(ar.x - 0.10 * aimLift + antFlex, ar.y, -ar.z);
    rig.solarChestCore.scale.setScalar(1.0 + (0.09 * aimLift + Math.sin(time * 14) * 0.03) * intensityMultiplier);
  }

  if (mats) {
    const pulse = Math.sin(time * 14) * 0.5 + 0.5;
    const surge = (0.95 * aimLift + 0.25 * (leftRecoil + rightRecoil)) * intensityMultiplier;
    mats.solarEmissive.emissiveIntensity = 2.55 + pulse * 0.35 + surge;
    mats.solarHotCore.emissiveIntensity = 3.15 + pulse * 0.45 + surge * 1.15;
    mats.solarGlassOuter.emissiveIntensity = 0.55 + pulse * 0.16 + surge * 0.45;
    mats.launcherIndicatorMat.emissiveIntensity = 2.35 + pulse * 0.45 + surge * 1.25;
  }
}
