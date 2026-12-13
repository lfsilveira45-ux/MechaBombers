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
  finalizeCharacterModel,
} from './robotShared';
import { getRobotVisorTexture } from '../textureGenerator';
import { getOutlineMaterial } from '../outlineUtils';
import {
  SproutLeafOptions,
  evaluateSproutLeafSurface,
  getCachedSproutArmorPatch,
  getCachedSproutBeveledPlate,
  getCachedSproutBotanicalEmblem,
  getCachedSproutLathe,
  getCachedSproutLeafVeins,
  getCachedSproutOrganicLeafBlade,
  getCachedSproutRing,
  getCachedSproutSingleLeafEmblem,
  getCachedSproutStemTube,
  getCachedSproutVisorLens,
} from './sproutGeometry';
import {
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  getSproutLeafSurfaceTexture,
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
} from './characterMaterials';

function markDetail(obj: THREE.Object3D, name?: string): THREE.Object3D {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

interface SproutPBRMaterials {
  whitePrimary: THREE.MeshPhysicalMaterial;
  whiteSecondary: THREE.MeshPhysicalMaterial;
  greenMain: THREE.MeshPhysicalMaterial;
  greenDeep: THREE.MeshPhysicalMaterial;
  leafUpper: THREE.MeshPhysicalMaterial;
  leafVeinDark: THREE.MeshStandardMaterial;
  dewdrop: THREE.MeshPhysicalMaterial;
  bioLimeGlow: THREE.MeshStandardMaterial;
  bioCoreGlow: THREE.MeshStandardMaterial;
  coreGlass: THREE.MeshPhysicalMaterial;
  graphite: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  steelTrim: THREE.MeshStandardMaterial;
  copperBolt: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createSproutMaterials(): SproutPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const leafTex = getSproutLeafSurfaceTexture();
  const visorTex = getRobotVisorTexture('sprout', 'idle');

  const whitePrimary = new THREE.MeshPhysicalMaterial({
    color: 0xeef4f6,
    roughness: 0.28,
    roughnessMap: armorRough,
    metalness: 0.14,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    envMapIntensity: 1.08,
  });

  const whiteSecondary = new THREE.MeshPhysicalMaterial({
    color: 0xd8e2e8,
    roughness: 0.34,
    roughnessMap: armorRough,
    metalness: 0.18,
    clearcoat: 0.66,
    clearcoatRoughness: 0.16,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.30, 0.30),
    envMapIntensity: 1.0,
  });

  const greenMain = new THREE.MeshPhysicalMaterial({
    color: 0x32cf16,
    roughness: 0.32,
    roughnessMap: armorRough,
    metalness: 0.18,
    clearcoat: 0.48,
    clearcoatRoughness: 0.18,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.28, 0.28),
    envMapIntensity: 0.94,
  });

  const greenDeep = new THREE.MeshPhysicalMaterial({
    color: 0x073b16,
    roughness: 0.40,
    metalness: 0.16,
    clearcoat: 0.36,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.76,
  });

  const leafUpper = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: leafTex,
    roughness: 0.30,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.18,
    sheen: 0.28,
    sheenColor: new THREE.Color(0xa6ff58),
    envMapIntensity: 0.92,
  });

  const leafVeinDark = new THREE.MeshStandardMaterial({
    color: 0x0e5e1f,
    roughness: 0.38,
    metalness: 0.06,
    envMapIntensity: 0.84,
  });

  const dewdrop = new THREE.MeshPhysicalMaterial({
    color: 0xeefff5,
    roughness: 0.03,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    envMapIntensity: 1.85,
  });

  const bioLimeGlow = new THREE.MeshStandardMaterial({
    color: 0x56ff26,
    emissive: 0x3eff18,
    emissiveIntensity: 2.05,
    roughness: 0.18,
    metalness: 0.04,
    toneMapped: false,
  });

  const bioCoreGlow = new THREE.MeshStandardMaterial({
    color: 0x9cff52,
    emissive: 0x52ff22,
    emissiveIntensity: 2.55,
    roughness: 0.14,
    metalness: 0.04,
    toneMapped: false,
  });

  const coreGlass = new THREE.MeshPhysicalMaterial({
    color: 0xa7f3d0,
    emissive: 0x24cc14,
    emissiveIntensity: 0.18,
    roughness: 0.05,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    envMapIntensity: 1.25,
  });

  const graphite = new THREE.MeshStandardMaterial({
    color: 0x1d2329,
    roughness: 0.46,
    roughnessMap: carbonRough,
    metalness: 0.72,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    envMapIntensity: 1.0,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x0a0f14,
    roughness: 0.62,
    metalness: 0.40,
    envMapIntensity: 0.60,
  });

  const steelTrim = new THREE.MeshStandardMaterial({
    color: 0xa2b0c2,
    roughness: 0.22,
    metalness: 0.90,
    envMapIntensity: 1.32,
  });

  const copperBolt = new THREE.MeshStandardMaterial({
    color: 0xd97724,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.24,
  });

  const visorScreen = new THREE.MeshStandardMaterial({
    color: 0x040709,
    map: visorTex,
    emissive: 0xffffff,
    emissiveMap: visorTex,
    emissiveIntensity: 2.10,
    roughness: 0.12,
    metalness: 0.06,
    toneMapped: false,
  });

  const visorGlass = createCleanVisorGlassMaterial(0x040806);

  return {
    whitePrimary,
    whiteSecondary,
    greenMain,
    greenDeep,
    leafUpper,
    leafVeinDark,
    dewdrop,
    bioLimeGlow,
    bioCoreGlow,
    coreGlass,
    graphite,
    cavityDark,
    steelTrim,
    copperBolt,
    visorScreen,
    visorGlass,
  };
}

function buildHead(mats: SproutPBRMaterials): LimbAssembly {
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Inner Dark Graphite Helmet Chassis & Visor Backing Bay
  const innerCranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.278, 28, 22),
    mats.cavityDark
  );
  innerCranium.scale.set(1.06, 0.88, 1.00);
  innerCranium.position.y = 0.008;
  markDetail(innerCranium, 'head_inner_chassis');
  head.add(innerCranium);

  // Unified cropped helmet silhouette outline so panel seams remain crisp and clean
  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.68),
    getOutlineMaterial(0x05050b)
  );
  domeOutline.scale.set(0.320 * 1.032, 0.268 * 1.032, 0.304 * 1.032);
  domeOutline.position.y = 0.008;
  domeOutline.name = 'helmet_silhouette_outline';
  domeOutline.userData.isOutline = true;
  domeOutline.userData.noOutline = true;
  head.add(domeOutline);

  // 2. Segmented White Dome Carapace (Left/Right Upper Crown + Rear Cowl)
  for (const s of [-1, 1]) {
    const phiA = s > 0 ? 0.035 : -1.56;
    const phiB = s > 0 ? 1.56 : -0.035;
    const crownDome = new THREE.Mesh(
      getCachedSproutArmorPatch(`sprout_head_dome_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.295,
        ry: 0.244,
        rz: 0.279,
        phiStart: phiA,
        phiEnd: phiB,
        thetaStart: 0.44,
        thetaEnd: 1.44,
        thickness: 0.022,
        bevelInset: 0.007,
        segPhi: 24,
        segTheta: 12,
      }),
      mats.whitePrimary
    );
    crownDome.position.y = 0.008;
    markDetail(crownDome, `helmet_dome_${s > 0 ? 'R' : 'L'}`);
    head.add(crownDome);

    // Upper temple white cheek rim connecting brow band cleanly to circular ear pod
    const templePhiA = s > 0 ? 0.94 : -1.52;
    const templePhiB = s > 0 ? 1.52 : -0.94;
    const templePlate = new THREE.Mesh(
      getCachedSproutArmorPatch(`sprout_head_temple_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.294,
        ry: 0.242,
        rz: 0.278,
        phiStart: templePhiA,
        phiEnd: templePhiB,
        thetaStart: -0.28,
        thetaEnd: 0.41,
        thickness: 0.022,
        bevelInset: 0.007,
        segPhi: 14,
        segTheta: 10,
      }),
      mats.whiteSecondary
    );
    templePlate.position.y = 0.008;
    markDetail(templePlate, `helmet_temple_${s > 0 ? 'R' : 'L'}`);
    head.add(templePlate);
  }

  // Rear Rounded Helmet Carapace (Upper + Lower White Panels + Central Green Spine Trim)
  const rearUpper = new THREE.Mesh(
    getCachedSproutArmorPatch('sprout_head_rear_up_v2', {
      rx: 0.295,
      ry: 0.244,
      rz: 0.279,
      phiStart: 1.52,
      phiEnd: Math.PI * 2 - 1.52,
      thetaStart: 0.20,
      thetaEnd: 1.44,
      thickness: 0.022,
      bevelInset: 0.005,
      segPhi: 28,
      segTheta: 12,
    }),
    mats.whitePrimary
  );
  rearUpper.position.y = 0.008;
  markDetail(rearUpper, 'helmet_rear_upper');
  head.add(rearUpper);

  const rearLower = new THREE.Mesh(
    getCachedSproutArmorPatch('sprout_head_rear_low_v2', {
      rx: 0.293,
      ry: 0.239,
      rz: 0.277,
      phiStart: 1.54,
      phiEnd: Math.PI * 2 - 1.54,
      thetaStart: -0.46,
      thetaEnd: 0.18,
      thickness: 0.021,
      bevelInset: 0.005,
      segPhi: 26,
      segTheta: 10,
    }),
    mats.whiteSecondary
  );
  rearLower.position.y = 0.008;
  markDetail(rearLower, 'helmet_rear_lower');
  head.add(rearLower);

  // Rear green crest spine + recessed dark vent slots
  const rearGreenSpine = new THREE.Mesh(
    getCachedSproutArmorPatch('sprout_head_rear_green_spine', {
      rx: 0.302,
      ry: 0.250,
      rz: 0.286,
      phiStart: Math.PI - 0.16,
      phiEnd: Math.PI + 0.16,
      thetaStart: -0.25,
      thetaEnd: 1.38,
      thickness: 0.020,
      bevelInset: 0.006,
      segPhi: 10,
      segTheta: 16,
    }),
    mats.greenMain
  );
  rearGreenSpine.position.y = 0.008;
  markDetail(rearGreenSpine, 'helmet_rear_spine');
  head.add(rearGreenSpine);

  for (const s of [-1, 1]) {
    const rearVent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.056, 0.016), mats.cavityDark);
    rearVent.position.set(s * 0.068, -0.028, -0.284);
    rearVent.rotation.y = s * 0.22;
    markDetail(rearVent);
    head.add(rearVent);

    const rearVentGlow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.036, 0.010), mats.bioLimeGlow);
    rearVentGlow.position.set(s * 0.068, -0.028, -0.290);
    rearVentGlow.rotation.y = s * 0.22;
    markDetail(rearVentGlow);
    head.add(rearVentGlow);
  }

  // 3. Thick Vivid Green Forehead Brow Band + Copper Temple Micro-Bolts (Reference Match!)
  const frontGreenBand = new THREE.Mesh(
    getCachedSproutArmorPatch('sprout_green_brow_band', {
      rx: 0.302,
      ry: 0.250,
      rz: 0.288,
      phiStart: -1.10,
      phiEnd: 1.10,
      thetaStart: 0.26,
      thetaEnd: 0.62,
      thickness: 0.024,
      bevelInset: 0.006,
      segPhi: 30,
      segTheta: 8,
    }),
    mats.greenMain
  );
  frontGreenBand.position.y = 0.008;
  markDetail(frontGreenBand, 'helmet_green_brow');
  head.add(frontGreenBand);

  // Subtle dark graphite visor upper rim under the green brow band
  const upperVisorBezel = new THREE.Mesh(
    getCachedSproutArmorPatch('sprout_upper_visor_bezel', {
      rx: 0.294,
      ry: 0.242,
      rz: 0.282,
      phiStart: -0.98,
      phiEnd: 0.98,
      thetaStart: 0.18,
      thetaEnd: 0.28,
      thickness: 0.022,
      bevelInset: 0.004,
      segPhi: 26,
      segTheta: 4,
    }),
    mats.whitePrimary
  );
  upperVisorBezel.position.y = 0.008;
  markDetail(upperVisorBezel);
  head.add(upperVisorBezel);

  // Side temple beveled green notch + tiny warm copper screw accent (distinct detail on reference)
  for (const s of [-1, 1]) {
    const templeBracket = new THREE.Mesh(
      getCachedSproutBeveledPlate(
        'sprout_temple_tab',
        [
          [-0.030, -0.022],
          [0.032, -0.014],
          [0.026, 0.026],
          [-0.028, 0.022],
        ],
        0.022,
        0.005,
        0.005,
        2,
        s < 0
      ),
      mats.greenMain
    );
    templeBracket.position.set(s * 0.244, 0.095, 0.148);
    templeBracket.rotation.set(-0.20, s * 0.96, s * 0.18);
    head.add(templeBracket);

    const microBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.010, 0.014, 12),
      mats.copperBolt
    );
    microBolt.rotation.z = Math.PI / 2;
    microBolt.rotation.y = -s * 0.56;
    microBolt.position.set(s * 0.252, 0.088, 0.168);
    markDetail(microBolt);
    head.add(microBolt);
  }

  // 4. Rounded White Jaw / Chin Bezel with Cheek Vents & Glowing Lime Chin Slit
  const lowerJawBezel = new THREE.Mesh(
    getCachedSproutArmorPatch('sprout_chin_bezel', {
      rx: 0.295,
      ry: 0.243,
      rz: 0.284,
      phiStart: -1.04,
      phiEnd: 1.04,
      thetaStart: -0.76,
      thetaEnd: -0.26,
      thickness: 0.024,
      bevelInset: 0.007,
      segPhi: 28,
      segTheta: 10,
    }),
    mats.whitePrimary
  );
  lowerJawBezel.position.y = 0.008;
  markDetail(lowerJawBezel, 'helmet_chin_bezel');
  head.add(lowerJawBezel);

  // Chin underside graphite housing
  const chinUnder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.132, 0.048, 16),
    mats.graphite
  );
  chinUnder.scale.set(1.18, 1.0, 1.05);
  chinUnder.position.set(0, -0.194, 0.064);
  markDetail(chinUnder);
  head.add(chinUnder);

  // Left & Right horizontal cheek vent recesses + Center bottom glowing chin indicator
  for (const s of [-1, 1]) {
    const cheekVent = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.010, 0.014), mats.cavityDark);
    cheekVent.position.set(s * 0.156, -0.118, 0.236);
    cheekVent.rotation.set(0.28, s * 0.54, s * 0.12);
    markDetail(cheekVent);
    head.add(cheekVent);
  }

  const chinLightPocket = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.017, 0.016), mats.cavityDark);
  chinLightPocket.position.set(0, -0.148, 0.260);
  chinLightPocket.rotation.x = 0.36;
  markDetail(chinLightPocket);
  head.add(chinLightPocket);

  const chinLightBar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.010, 0.012), mats.bioLimeGlow);
  chinLightBar.position.set(0, -0.150, 0.265);
  chinLightBar.rotation.x = 0.36;
  markDetail(chinLightBar, 'chin_bio_light');
  head.add(chinLightBar);

  const chinHalo = createCharacterLedDiscHalo(0x4eff24, 0.045, 0.32, 'chin_bio_halo');
  chinHalo.position.set(0, -0.151, 0.273);
  chinHalo.rotation.x = 0.36;
  head.add(chinHalo);
  ex.add(chinHalo);

  // 5. Panoramic Rounded Glossy Black Visor Screen + Clear Glass Lens
  const visorScreen = new THREE.Mesh(
    getCachedSproutVisorLens('sprout_visor_screen', 0.280, 0.228, 0.284, 0.190, Math.PI * 0.54),
    mats.visorScreen
  );
  visorScreen.name = 'head_screen_mesh';
  visorScreen.position.set(0, 0.002, 0.008);
  visorScreen.renderOrder = 11;
  visorScreen.userData.charId = 'sprout';
  head.add(visorScreen);
  ex.add(visorScreen);

  const visorGlass = new THREE.Mesh(
    getCachedSproutVisorLens('sprout_visor_glass', 0.286, 0.234, 0.290, 0.196, Math.PI * 0.56),
    mats.visorGlass
  );
  visorGlass.name = 'visor_glass_lens';
  visorGlass.position.set(0, 0.002, 0.012);
  visorGlass.renderOrder = 12;
  markDetail(visorGlass, 'visor_glass_lens');
  head.add(visorGlass);
  ex.add(visorGlass);

  // 6. Side Circular Botanical Ear Modules (Green Outer Ring + White Frame + Glowing 3D Leaf Emblem)
  for (const s of [-1, 1]) {
    const earPod = new THREE.Group();
    earPod.name = s < 0 ? 'leftEar' : 'rightEar';
    earPod.position.set(s * 0.284, 0.004, -0.010);

    // Graphite mounting hub cylinder
    const earHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.100, 0.110, 0.048, 24),
      mats.graphite
    );
    earHub.rotation.z = Math.PI / 2;
    earPod.add(earHub);

    // Outer vivid green circular housing (rotation.y = PI/2 faces outward +/-X cleanly!)
    const earGreenHousing = new THREE.Mesh(
      getCachedSproutRing('sprout_ear_green_ring_v2', 0.072, 0.114, 0.038, 0.007, 32),
      mats.greenMain
    );
    earGreenHousing.rotation.y = s * (Math.PI / 2);
    earGreenHousing.position.x = s * 0.018;
    earPod.add(earGreenHousing);

    // Subtle luminous lime inner accent halo ring
    const earLimeHalo = new THREE.Mesh(
      getCachedSproutRing('sprout_ear_lime_halo_v2', 0.068, 0.080, 0.014, 0.002, 28),
      mats.bioLimeGlow
    );
    earLimeHalo.rotation.y = s * (Math.PI / 2);
    earLimeHalo.position.x = s * 0.032;
    markDetail(earLimeHalo, `ear_halo_${s > 0 ? 'R' : 'L'}`);
    earPod.add(earLimeHalo);

    // Crisp raised white outer bezel ring framing the inner botanical dish
    const earWhiteBezel = new THREE.Mesh(
      getCachedSproutRing('sprout_ear_white_bezel_v2', 0.058, 0.073, 0.018, 0.004, 28),
      mats.whitePrimary
    );
    earWhiteBezel.rotation.y = s * (Math.PI / 2);
    earWhiteBezel.position.x = s * 0.036;
    markDetail(earWhiteBezel);
    earPod.add(earWhiteBezel);

    // Deep botanical green recessed disc
    const earDeepDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.060, 0.060, 0.014, 24),
      mats.greenDeep
    );
    earDeepDisc.rotation.z = Math.PI / 2;
    earDeepDisc.position.x = s * 0.033;
    markDetail(earDeepDisc);
    earPod.add(earDeepDisc);

    // Real 3D glowing lime dual-leaf emblem facing outward
    const earEmblem = new THREE.Mesh(
      getCachedSproutBotanicalEmblem('sprout_ear_leaf_emblem_v2', 1.02, 0.012),
      mats.bioCoreGlow
    );
    earEmblem.rotation.y = s * (Math.PI / 2);
    earEmblem.position.set(s * 0.043, 0.002, 0);
    markDetail(earEmblem, `ear_emblem_${s > 0 ? 'R' : 'L'}`);
    earPod.add(earEmblem);

    const earGlowHalo = createCharacterLedDiscHalo(0x4eff24, 0.098, 0.34, `ear_emblem_halo_${s > 0 ? 'R' : 'L'}`);
    earGlowHalo.rotation.y = s * (Math.PI / 2);
    earGlowHalo.position.set(s * 0.052, 0.001, 0);
    earPod.add(earGlowHalo);
    ex.add(earGlowHalo);

    head.add(earPod);
  }

  // 7. Crown Stem Socket + Bifurcated Sculpted Stems + 3D Curved Leaves w/ Veins & Dewdrops
  const crownSocketBase = new THREE.Mesh(
    getCachedSproutLathe(
      'sprout_crown_socket_lathe',
      [
        [0.01, -0.02],
        [0.104, -0.016],
        [0.104, 0.018],
        [0.088, 0.032],
        [0.056, 0.032],
        [0.046, 0.012],
        [0.01, 0.012],
      ],
      28
    ),
    mats.whitePrimary
  );
  crownSocketBase.position.set(0, 0.244, 0.006);
  head.add(crownSocketBase);

  const crownSocketRim = new THREE.Mesh(
    getCachedSproutRing('sprout_crown_steel_rim', 0.046, 0.068, 0.014, 0.003, 24),
    mats.graphite
  );
  crownSocketRim.rotation.x = Math.PI / 2;
  crownSocketRim.position.set(0, 0.270, 0.006);
  markDetail(crownSocketRim);
  head.add(crownSocketRim);

  const crownAccentRing = new THREE.Mesh(
    getCachedSproutRing('sprout_crown_green_ring', 0.070, 0.098, 0.014, 0.003, 24),
    mats.greenMain
  );
  crownAccentRing.rotation.x = Math.PI / 2;
  crownAccentRing.position.set(0, 0.264, 0.006);
  markDetail(crownAccentRing);
  head.add(crownAccentRing);

  // Dynamic pivot root for top sprout & animated leaves
  const sproutTop = new THREE.Group();
  sproutTop.name = 'sproutTop';
  sproutTop.position.set(0, 0.258, 0.006);

  const leafStem = new THREE.Group();
  leafStem.name = 'leafStem';

  // Compact central stalk emerging cleanly out of helmet socket
  const mainStalk = new THREE.Mesh(
    getCachedSproutStemTube(
      'sprout_main_stalk_v2',
      [
        [0, 0.0, 0],
        [0.002, 0.038, 0.004],
        [-0.002, 0.072, 0.002],
        [0, 0.094, 0.0],
      ],
      0.022,
      0.017,
      14,
      12
    ),
    mats.greenMain
  );
  leafStem.add(mainStalk);

  // Smooth fork node sphere joining main stalk to both curved petioles
  const forkNode = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), mats.greenMain);
  forkNode.position.set(0, 0.086, 0.002);
  markDetail(forkNode);
  leafStem.add(forkNode);

  // Left and right branching curved petiole stems
  for (const s of [-1, 1]) {
    const branchStem = new THREE.Mesh(
      getCachedSproutStemTube(
        `sprout_branch_stem_v2_${s > 0 ? 'R' : 'L'}`,
        [
          [0, 0.080, 0.002],
          [s * 0.016, 0.102, 0.004],
          [s * 0.036, 0.118, 0.005],
          [s * 0.056, 0.126, 0.004],
        ],
        0.016,
        0.011,
        14,
        10
      ),
      mats.greenMain
    );
    markDetail(branchStem);
    leafStem.add(branchStem);
  }

  // Shared helper to construct a left or right volumetric leaf with raised dark-green veins & dewdrops
  const buildLeafUnit = (side: 'left' | 'right'): THREE.Group => {
    const isRight = side === 'right';
    const leafPivot = new THREE.Group();
    leafPivot.name = isRight ? 'rightLeaf' : 'leftLeaf';
    leafPivot.position.set(isRight ? 0.052 : -0.052, 0.124, 0.004);

    // Lush plump organic leaves framed cleanly inside viewport
    const leafOpts: SproutLeafOptions = isRight
      ? {
          length: 0.278,
          maxHalfWidth: 0.112,
          archHeight: 0.062,
          tipDroop: 0.064,
          sideSweepZ: 0.018,
          twist: 0.18,
          thickness: 0.015,
          segU: 26,
          segV: 16,
        }
      : {
          length: 0.292,
          maxHalfWidth: 0.116,
          archHeight: 0.070,
          tipDroop: 0.058,
          sideSweepZ: -0.018,
          twist: -0.16,
          thickness: 0.015,
          segU: 26,
          segV: 16,
        };

    const leafGeo = getCachedSproutOrganicLeafBlade(`sprout_leaf_blade_v2_${side}`, leafOpts);
    const veinsGeo = getCachedSproutLeafVeins(`sprout_leaf_veins_v2_${side}`, leafOpts);

    const bladeCarrier = new THREE.Group();
    if (isRight) {
      bladeCarrier.rotation.set(0.14, -0.10, 0.20);
    } else {
      bladeCarrier.rotation.order = 'YXZ';
      bladeCarrier.rotation.set(0.10, Math.PI + 0.10, 0.18);
    }

    const leafMesh = new THREE.Mesh(leafGeo, mats.leafUpper);
    bladeCarrier.add(leafMesh);

    const veinsMesh = new THREE.Mesh(veinsGeo, mats.leafVeinDark);
    markDetail(veinsMesh);
    bladeCarrier.add(veinsMesh);

    // Translucent glossy water dewdrops seated flush on the upper surface
    const dewSpecs = isRight
      ? [
          { u: 0.34, v: 0.36, r: 0.012 },
          { u: 0.44, v: -0.28, r: 0.0085 },
        ]
      : [
          { u: 0.30, v: -0.34, r: 0.0125 },
          { u: 0.42, v: 0.26, r: 0.009 },
          { u: 0.56, v: -0.18, r: 0.007 },
        ];

    for (let di = 0; di < dewSpecs.length; di++) {
      const ds = dewSpecs[di];
      const surf = evaluateSproutLeafSurface(ds.u, ds.v, leafOpts);
      const dropPos = surf.pos
        .clone()
        .addScaledVector(surf.normal, surf.halfThickness + surf.midribRidge + ds.r * 0.55);
      const drop = new THREE.Mesh(new THREE.SphereGeometry(ds.r, 12, 10), mats.dewdrop);
      drop.position.copy(dropPos);
      drop.scale.set(1.12, 0.72, 1.05);
      markDetail(drop, `dewdrop_${side}_${di}`);
      ex.add(drop);
      bladeCarrier.add(drop);
    }

    leafPivot.add(bladeCarrier);
    return leafPivot;
  };

  leafStem.add(buildLeafUnit('left'));
  leafStem.add(buildLeafUnit('right'));
  sproutTop.add(leafStem);
  head.add(sproutTop);

  return { group: head, exclude: ex };
}

function buildTorso(mats: SproutPBRMaterials): LimbAssembly {
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Mechanical Ribbed Spine & Neck Column
  const neckCollar = new THREE.Mesh(
    getCachedSproutLathe(
      'sprout_neck_column',
      [
        [0.01, 0.12],
        [0.122, 0.12],
        [0.104, 0.165],
        [0.098, 0.205],
        [0.112, 0.240],
        [0.01, 0.240],
      ],
      18
    ),
    mats.graphite
  );
  markDetail(neckCollar, 'neck_collar');
  torso.add(neckCollar);

  const innerCore = new THREE.Mesh(
    getCachedSproutLathe(
      'sprout_inner_thorax',
      [
        [0.01, -0.175],
        [0.130, -0.165],
        [0.118, -0.095],
        [0.132, -0.025],
        [0.184, 0.058],
        [0.174, 0.132],
        [0.110, 0.150],
        [0.01, 0.150],
      ],
      18
    ),
    mats.graphite
  );
  innerCore.scale.set(1.06, 1.0, 0.80);
  markDetail(innerCore, 'torso_inner_core');
  torso.add(innerCore);

  // 2. Curved Vivid Green Upper Shoulder/Collar Yoke
  const greenCollarYoke = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_green_yoke',
      [
        [-0.194, 0.036],
        [-0.080, 0.012],
        [0.0, 0.024],
        [0.080, 0.012],
        [0.194, 0.036],
        [0.180, 0.098],
        [0.088, 0.112],
        [0.044, 0.070],
        [-0.044, 0.070],
        [-0.088, 0.112],
        [-0.180, 0.098],
      ],
      0.198,
      0.010,
      0.010,
      2
    ),
    mats.greenMain
  );
  greenCollarYoke.position.set(0, 0.086, 0.006);
  torso.add(greenCollarYoke);

  // 3. Sculpted Segmented White Pectoral Armor Carapace + Louvers + Angled Luminous Slits
  for (const s of [-1, 1]) {
    const chestArmorPlate = new THREE.Mesh(
      getCachedSproutBeveledPlate(
        'sprout_chest_pec_plate',
        [
          [0.032, -0.068],
          [0.146, -0.032],
          [0.184, 0.034],
          [0.150, 0.072],
          [0.046, 0.062],
          [0.026, 0.008],
        ],
        0.130,
        0.010,
        0.010,
        2,
        s < 0
      ),
      mats.whitePrimary
    );
    chestArmorPlate.position.set(s * 0.106, 0.028, 0.074);
    chestArmorPlate.rotation.set(0.06, s * 0.24, 0);
    torso.add(chestArmorPlate);

    // Two dark horizontal louver slots on upper chest plate matching reference
    for (let lv = 0; lv < 2; lv++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.007, 0.014), mats.cavityDark);
      louver.position.set(s * 0.118, 0.042 - lv * 0.014, 0.150);
      louver.rotation.set(0.06, s * 0.24, -s * 0.14);
      markDetail(louver);
      torso.add(louver);
    }

    // Small glowing green-white micro bolt on clavicle
    const clavBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 8), mats.steelTrim);
    clavBolt.rotation.x = Math.PI / 2;
    clavBolt.position.set(s * 0.116, 0.102, 0.118);
    markDetail(clavBolt);
    torso.add(clavBolt);

    // Lower oblique glowing lime rib light bar recessed inside dark frame
    const ribFrame = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.022, 0.022), mats.cavityDark);
    ribFrame.position.set(s * 0.106, -0.040, 0.108);
    ribFrame.rotation.set(0.06, s * 0.44, -s * 0.18);
    markDetail(ribFrame);
    torso.add(ribFrame);

    const ribGlow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.014), mats.bioLimeGlow);
    ribGlow.position.set(s * 0.106, -0.040, 0.114);
    ribGlow.rotation.set(0.06, s * 0.44, -s * 0.18);
    markDetail(ribGlow, `torso_rib_glow_${s > 0 ? 'R' : 'L'}`);
    torso.add(ribGlow);

    const ribHalo = createCharacterLedDiscHalo(0x4cff22, 0.054, 0.32, `torso_rib_halo_${s > 0 ? 'R' : 'L'}`);
    ribHalo.position.set(s * 0.110, -0.040, 0.123);
    ribHalo.rotation.set(0.06, s * 0.44, -s * 0.18);
    torso.add(ribHalo);
    ex.add(ribHalo);
  }

  // Clean White Dorsal Back Armor seated flush against shoulder yoke
  const backCarapace = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_back_carapace_v2',
      [
        [-0.146, -0.072],
        [0.146, -0.072],
        [0.184, 0.044],
        [0.138, 0.122],
        [-0.138, 0.122],
        [-0.184, 0.044],
      ],
      0.086,
      0.010,
      0.010,
      2
    ),
    mats.whiteSecondary
  );
  backCarapace.position.set(0, 0.048, -0.078);
  torso.add(backCarapace);

  const backGreenSpine = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_back_spine_pad_v2',
      [
        [-0.044, -0.070],
        [0.044, -0.070],
        [0.054, 0.056],
        [0.0, 0.094],
        [-0.054, 0.056],
      ],
      0.036,
      0.007,
      0.007,
      2
    ),
    mats.greenMain
  );
  backGreenSpine.position.set(0, 0.052, -0.118);
  torso.add(backGreenSpine);

  for (const s of [-1, 1]) {
    const backVent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.052, 0.016), mats.cavityDark);
    backVent.position.set(s * 0.088, 0.048, -0.122);
    backVent.rotation.y = s * 0.16;
    markDetail(backVent);
    torso.add(backVent);

    const backVentGlow = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.034, 0.010), mats.bioLimeGlow);
    backVentGlow.position.set(s * 0.088, 0.048, -0.128);
    backVentGlow.rotation.y = s * 0.16;
    markDetail(backVentGlow);
    torso.add(backVentGlow);
  }

  // 4. Protruding Circular Botanical Chest Reactor (White Bezel + Green Rim + Deep Green Disc + 3D Glowing Leaf Emblem + Glass Lens)
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.042, 0.148);

  const coreSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.094, 0.102, 0.028, 28),
    mats.graphite
  );
  coreSocket.rotation.x = Math.PI / 2;
  markDetail(coreSocket);
  coreGroup.add(coreSocket);

  const coreWhiteRing = new THREE.Mesh(
    getCachedSproutRing('sprout_core_white_ring', 0.068, 0.098, 0.028, 0.006, 32),
    mats.whitePrimary
  );
  coreWhiteRing.position.z = 0.016;
  coreGroup.add(coreWhiteRing);

  const coreGreenRing = new THREE.Mesh(
    getCachedSproutRing('sprout_core_green_ring', 0.056, 0.072, 0.022, 0.004, 32),
    mats.greenMain
  );
  coreGreenRing.position.z = 0.020;
  markDetail(coreGreenRing);
  coreGroup.add(coreGreenRing);

  const coreDeepDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.058, 0.016, 28),
    mats.greenDeep
  );
  coreDeepDisc.rotation.x = Math.PI / 2;
  coreDeepDisc.position.z = 0.016;
  markDetail(coreDeepDisc);
  coreGroup.add(coreDeepDisc);

  const coreEmblem = new THREE.Mesh(
    getCachedSproutBotanicalEmblem('sprout_chest_leaf_emblem', 1.05, 0.012),
    mats.bioCoreGlow
  );
  coreEmblem.position.set(0, 0.002, 0.026);
  markDetail(coreEmblem, 'chest_botanical_emblem');
  coreGroup.add(coreEmblem);

  const coreDomeLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.058, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45),
    mats.coreGlass
  );
  coreDomeLens.rotation.x = Math.PI / 2;
  coreDomeLens.scale.set(1.0, 0.35, 1.0);
  coreDomeLens.position.z = 0.018;
  markDetail(coreDomeLens, 'chest_core_glass');
  ex.add(coreDomeLens);
  coreGroup.add(coreDomeLens);

  const coreHalo = createCharacterLedOrbHalo(0x52ff22, 0.135, 0.36, 'chest_core_halo');
  coreHalo.position.z = 0.032;
  coreGroup.add(coreHalo);
  ex.add(coreHalo);

  torso.add(coreGroup);

  // 5. Compact Vivid Green Waist Belt + Glowing Lime Center Buckle + White Pelvic Armor
  const waistBeltGreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.144, 0.140, 0.044, 24),
    mats.greenMain
  );
  waistBeltGreen.scale.set(1.08, 1.0, 0.88);
  waistBeltGreen.position.set(0, -0.114, 0);
  torso.add(waistBeltGreen);

  const bucklePlate = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_belt_buckle',
      [
        [-0.044, -0.022],
        [0.044, -0.022],
        [0.036, 0.022],
        [-0.036, 0.022],
      ],
      0.024,
      0.005,
      0.005,
      2
    ),
    mats.whitePrimary
  );
  bucklePlate.position.set(0, -0.114, 0.124);
  torso.add(bucklePlate);

  const buckleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.014, 0.012), mats.bioLimeGlow);
  buckleGlow.position.set(0, -0.114, 0.136);
  markDetail(buckleGlow, 'belt_buckle_glow');
  torso.add(buckleGlow);

  const buckleHalo = createCharacterLedDiscHalo(0x4cff22, 0.048, 0.32, 'belt_buckle_halo');
  buckleHalo.position.set(0, -0.114, 0.144);
  torso.add(buckleHalo);
  ex.add(buckleHalo);

  const codpieceWhite = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_codpiece_white',
      [
        [-0.062, 0.032],
        [0.062, 0.032],
        [0.044, -0.042],
        [0.018, -0.062],
        [-0.018, -0.062],
        [-0.044, -0.042],
      ],
      0.104,
      0.007,
      0.007,
      2
    ),
    mats.whitePrimary
  );
  codpieceWhite.position.set(0, -0.156, 0.056);
  torso.add(codpieceWhite);

  for (const s of [-1, 1]) {
    const hipSkirt = new THREE.Mesh(
      getCachedSproutBeveledPlate(
        'sprout_hip_skirt',
        [
          [-0.040, 0.028],
          [0.048, 0.022],
          [0.056, -0.024],
          [-0.022, -0.034],
        ],
        0.090,
        0.006,
        0.006,
        2,
        s < 0
      ),
      mats.whiteSecondary
    );
    hipSkirt.position.set(s * 0.112, -0.140, 0.012);
    hipSkirt.rotation.set(0, s * 0.24, -s * 0.22);
    torso.add(hipSkirt);
  }

  return { group: torso, exclude: ex };
}

function buildArm(mats: SproutPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const arm = new THREE.Group();
  arm.name = side === 'left' ? 'leftArm' : 'rightArm';
  const sign = side === 'left' ? -1 : 1;
  arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Shoulder Ball Joint
  const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), mats.graphite);
  markDetail(shoulderBall, 'shoulder_joint');
  arm.add(shoulderBall);

  // 2. Solid Rounded Layered Botanical Pauldron (White Shell w/ Front-Facing 3D Leaf Relief + Thick Green Top Dome)
  const pauldron = new THREE.Group();
  pauldron.position.set(sign * 0.034, 0.026, 0);

  // Solid dark graphite inner shoulder housing so arms raised in Walk/Pose never show hollow undersides
  const pauldronInnerPlug = new THREE.Mesh(
    new THREE.SphereGeometry(0.094, 18, 14),
    mats.graphite
  );
  pauldronInnerPlug.scale.set(1.04, 0.88, 1.0);
  pauldronInnerPlug.position.set(sign * 0.018, 0.012, 0);
  pauldronInnerPlug.rotation.z = -sign * 0.32;
  markDetail(pauldronInnerPlug);
  pauldron.add(pauldronInnerPlug);

  const lowerWhiteCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.106, 0.112, 0.076, 24),
    mats.whitePrimary
  );
  lowerWhiteCup.scale.set(1.04, 1.0, 1.04);
  lowerWhiteCup.position.set(sign * 0.022, 0.002, 0);
  lowerWhiteCup.rotation.z = -sign * 0.34;
  pauldron.add(lowerWhiteCup);

  const upperGreenDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.113, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.42),
    mats.greenMain
  );
  upperGreenDome.scale.set(1.04, 0.94, 1.04);
  upperGreenDome.position.set(sign * 0.016, 0.028, 0);
  upperGreenDome.rotation.z = -sign * 0.34;
  pauldron.add(upperGreenDome);

  // Crisp beveled white shoulder trim rib splitting upper green dome cleanly
  const domeSplitTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.172), mats.whitePrimary);
  domeSplitTrim.position.set(sign * 0.016, 0.092, 0);
  domeSplitTrim.rotation.z = -sign * 0.30;
  markDetail(domeSplitTrim);
  pauldron.add(domeSplitTrim);

  // Prominent 3D Sculpted Single Botanical Leaf Relief seated cleanly on front-outer white pauldron
  const shoulderLeaf = new THREE.Mesh(
    getCachedSproutSingleLeafEmblem('sprout_shoulder_leaf_relief_v3', 1.28, 0.010),
    mats.greenMain
  );
  shoulderLeaf.position.set(sign * 0.088, -0.004, 0.086);
  shoulderLeaf.rotation.set(-0.06, sign * 0.68, -sign * 0.28);
  markDetail(shoulderLeaf, `shoulder_leaf_${side}`);
  pauldron.add(shoulderLeaf);

  // Small metallic hinge screw at front-top of pauldron
  const shoulderBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.014, 10), mats.steelTrim);
  shoulderBolt.rotation.x = Math.PI / 2;
  shoulderBolt.position.set(sign * 0.018, 0.030, 0.098);
  markDetail(shoulderBolt);
  pauldron.add(shoulderBolt);

  arm.add(pauldron);

  // 3. Compact Dark Graphite Upper Arm + Exposed Rotary Elbow Joint
  const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.086, 14), mats.graphite);
  bicep.position.set(0, -0.068, 0);
  markDetail(bicep);
  arm.add(bicep);

  const bicepBand = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.020, 14), mats.steelTrim);
  bicepBand.position.set(0, -0.084, 0);
  markDetail(bicepBand);
  arm.add(bicepBand);

  const elbowDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.082, 16), mats.graphite);
  elbowDrum.rotation.z = Math.PI / 2;
  elbowDrum.position.set(0, -0.124, 0);
  markDetail(elbowDrum);
  arm.add(elbowDrum);

  const elbowAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.090, 12), mats.steelTrim);
  elbowAxle.rotation.z = Math.PI / 2;
  elbowAxle.position.set(0, -0.124, 0);
  markDetail(elbowAxle);
  arm.add(elbowAxle);

  // 4. Chunky Layered Forearm Gauntlet (White Cuff + Outer Green Shield + Glowing Lime Ring + Wrist Guard)
  const forearm = new THREE.Group();
  forearm.position.set(0, -0.198, 0.005);

  const forearmWhiteBody = new THREE.Mesh(
    getCachedSproutLathe(
      'sprout_forearm_white_body',
      [
        [0.01, -0.056],
        [0.066, -0.054],
        [0.074, -0.028],
        [0.074, 0.042],
        [0.060, 0.058],
        [0.01, 0.058],
      ],
      24
    ),
    mats.whitePrimary
  );
  forearm.add(forearmWhiteBody);

  // Prominent rounded vivid green outer armor shield capping the forearm
  const outerForearmGreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.068, 0.068, 18, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
    mats.greenMain
  );
  outerForearmGreen.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
  outerForearmGreen.position.set(sign * 0.012, 0.020, 0);
  forearm.add(outerForearmGreen);

  // Wrap-around glowing luminous lime wrist collar ring
  const forearmGlowRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.073, 0.073, 0.022, 24),
    mats.bioLimeGlow
  );
  forearmGlowRing.position.set(0, -0.036, 0);
  markDetail(forearmGlowRing, `forearm_glow_ring_${side}`);
  forearm.add(forearmGlowRing);

  const forearmRingHalo = createCharacterLedOrbHalo(0x4cff22, 0.110, 0.24, `forearm_ring_halo_${side}`);
  forearmRingHalo.position.set(0, -0.036, 0);
  forearm.add(forearmRingHalo);
  ex.add(forearmRingHalo);

  // Beveled white lower wrist cuff guard below the glowing ring
  const wristWhiteCuff = new THREE.Mesh(
    getCachedSproutLathe(
      'sprout_wrist_cuff',
      [
        [0.01, -0.078],
        [0.064, -0.076],
        [0.073, -0.066],
        [0.073, -0.048],
        [0.058, -0.046],
        [0.01, -0.046],
      ],
      22
    ),
    mats.whitePrimary
  );
  forearm.add(wristWhiteCuff);

  arm.add(forearm);

  // 5. Articulated 5-Finger Mechanical Fist (Palm + Dorsal Guard + 4 Curled Fingers + Thumb)
  const hand = new THREE.Group();
  hand.position.set(0, -0.304, 0.008);

  const wristPin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.024, 12), mats.graphite);
  markDetail(wristPin);
  hand.add(wristPin);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.054, 0.060), mats.graphite);
  palm.position.set(0, -0.022, 0.002);
  markDetail(palm);
  hand.add(palm);

  const knuckleGuard = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.034, 0.032), mats.whiteSecondary);
  knuckleGuard.position.set(sign * 0.010, -0.014, 0.022);
  markDetail(knuckleGuard);
  hand.add(knuckleGuard);

  for (let fi = 0; fi < 4; fi++) {
    const fz = -0.022 + fi * 0.015;
    const prox = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.012), mats.graphite);
    prox.position.set(sign * 0.012, -0.056, fz);
    prox.rotation.z = sign * 0.36;
    markDetail(prox);
    hand.add(prox);

    const dist = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.011), mats.steelTrim);
    dist.position.set(-sign * 0.004, -0.070, fz);
    dist.rotation.z = sign * 1.05;
    markDetail(dist);
    hand.add(dist);
  }

  const thumbBase = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.018), mats.graphite);
  thumbBase.position.set(-sign * 0.026, -0.030, 0.030);
  thumbBase.rotation.set(0.32, -sign * 0.38, -sign * 0.32);
  markDetail(thumbBase);
  hand.add(thumbBase);

  const thumbTip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.020, 0.015), mats.steelTrim);
  thumbTip.position.set(-sign * 0.016, -0.048, 0.036);
  thumbTip.rotation.set(0.24, -sign * 0.35, sign * 0.56);
  markDetail(thumbTip);
  hand.add(thumbTip);

  arm.add(hand);

  return { group: arm, exclude: ex };
}

function buildLeg(mats: SproutPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const leg = new THREE.Group();
  leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
  const sign = side === 'left' ? -1 : 1;
  leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Hip Ball Socket
  const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mats.graphite);
  markDetail(hipJoint, 'hip_joint');
  leg.add(hipJoint);

  // 2. Compact Segmented White Armored Thigh
  const thighCore = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.048, 0.095, 14), mats.graphite);
  thighCore.position.set(0, -0.056, 0);
  markDetail(thighCore);
  leg.add(thighCore);

  const thighPlate = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_thigh_plate',
      [
        [-0.052, 0.042],
        [0.052, 0.042],
        [0.046, -0.042],
        [-0.046, -0.042],
      ],
      0.088,
      0.008,
      0.008,
      2
    ),
    mats.whitePrimary
  );
  thighPlate.position.set(0, -0.062, 0.008);
  leg.add(thighPlate);

  // 3. Exposed Mechanical Circular Knee Drum + Steel Axle Cap
  const kneeDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.118, 18),
    mats.graphite
  );
  kneeDrum.rotation.z = Math.PI / 2;
  kneeDrum.position.set(0, -0.122, 0.006);
  markDetail(kneeDrum);
  leg.add(kneeDrum);

  const kneeRingOuter = new THREE.Mesh(
    getCachedSproutRing('sprout_knee_steel_ring', 0.018, 0.036, 0.014, 0.003, 18),
    mats.steelTrim
  );
  kneeRingOuter.rotation.y = Math.PI / 2;
  kneeRingOuter.position.set(sign * 0.058, -0.122, 0.006);
  markDetail(kneeRingOuter);
  leg.add(kneeRingOuter);

  const kneeAxleCenter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.016, 12),
    mats.cavityDark
  );
  kneeAxleCenter.rotation.z = Math.PI / 2;
  kneeAxleCenter.position.set(sign * 0.060, -0.122, 0.006);
  markDetail(kneeAxleCenter);
  leg.add(kneeAxleCenter);

  // 4. Sculpted White Shin Armor + Large Vertical Luminous Lime Front Light Window
  const shinCarapace = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_shin_carapace',
      [
        [-0.058, 0.058],
        [0.058, 0.058],
        [0.072, -0.062],
        [-0.072, -0.062],
      ],
      0.116,
      0.009,
      0.009,
      2
    ),
    mats.whitePrimary
  );
  shinCarapace.position.set(0, -0.188, 0.008);
  leg.add(shinCarapace);

  // Recessed vertical front shin light cavity + glowing lime light bar
  const shinLightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.090, 0.022), mats.cavityDark);
  shinLightFrame.position.set(0, -0.184, 0.066);
  shinLightFrame.rotation.x = -0.10;
  markDetail(shinLightFrame);
  leg.add(shinLightFrame);

  const shinLightGlow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.076, 0.014), mats.bioLimeGlow);
  shinLightGlow.position.set(0, -0.184, 0.072);
  shinLightGlow.rotation.x = -0.10;
  markDetail(shinLightGlow, `shin_light_${side}`);
  leg.add(shinLightGlow);

  const shinLightHalo = createCharacterLedDiscHalo(0x4eff24, 0.068, 0.34, `shin_light_halo_${side}`);
  shinLightHalo.position.set(0, -0.184, 0.082);
  shinLightHalo.rotation.x = -0.10;
  leg.add(shinLightHalo);
  ex.add(shinLightHalo);

  // Micro rivets on outer lower shin armor
  const shinBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 8), mats.steelTrim);
  shinBolt.rotation.z = Math.PI / 2;
  shinBolt.position.set(sign * 0.068, -0.158, 0.042);
  markDetail(shinBolt);
  leg.add(shinBolt);

  // 5. Outer Circular Ankle Botanical Leaf Pod (Green Ring + Deep Green Disc + 3D Glowing Leaf Emblem!)
  const anklePod = new THREE.Group();
  anklePod.position.set(sign * 0.076, -0.244, -0.002);

  const ankleHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.056, 0.026, 20),
    mats.graphite
  );
  ankleHub.rotation.z = Math.PI / 2;
  markDetail(ankleHub);
  anklePod.add(ankleHub);

  // Rotate around Y by PI/2 so ring faces outward +/-X flush with ankle!
  const ankleGreenRing = new THREE.Mesh(
    getCachedSproutRing('sprout_ankle_green_ring_v2', 0.036, 0.058, 0.022, 0.004, 24),
    mats.greenMain
  );
  ankleGreenRing.rotation.y = sign * (Math.PI / 2);
  ankleGreenRing.position.x = sign * 0.012;
  anklePod.add(ankleGreenRing);

  const ankleDeepDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.038, 0.012, 20),
    mats.greenDeep
  );
  ankleDeepDisc.rotation.z = Math.PI / 2;
  ankleDeepDisc.position.x = sign * 0.014;
  markDetail(ankleDeepDisc);
  anklePod.add(ankleDeepDisc);

  const ankleEmblem = new THREE.Mesh(
    getCachedSproutBotanicalEmblem('sprout_ankle_leaf_emblem_v2', 0.62, 0.009),
    mats.bioCoreGlow
  );
  ankleEmblem.rotation.y = sign * (Math.PI / 2);
  ankleEmblem.position.set(sign * 0.023, 0.001, 0);
  markDetail(ankleEmblem, `ankle_emblem_${side}`);
  anklePod.add(ankleEmblem);

  const ankleHalo = createCharacterLedDiscHalo(0x4eff24, 0.056, 0.30, `ankle_emblem_halo_${side}`);
  ankleHalo.rotation.y = sign * (Math.PI / 2);
  ankleHalo.position.set(sign * 0.032, 0.001, 0);
  anklePod.add(ankleHalo);
  ex.add(ankleHalo);

  leg.add(anklePod);

  // 6. Wide Grounded Armored Boot (Bottom Strictly Flush at Local y = -0.340 -> World y = 0.000)
  // Vivid green ankle collar trim wrapping top of boot
  const bootAnkleCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.080, 0.036, 18),
    mats.greenMain
  );
  bootAnkleCollar.position.set(0, -0.262, 0.004);
  leg.add(bootAnkleCollar);

  // Green lower lateral bumper trim along sides & heel of boot
  const bootSideBumper = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_boot_bumper',
      [
        [-0.088, 0.016],
        [0.088, 0.016],
        [0.094, -0.016],
        [-0.094, -0.016],
      ],
      0.188,
      0.006,
      0.006,
      2
    ),
    mats.greenMain
  );
  bootSideBumper.position.set(0, -0.296, 0.020);
  leg.add(bootSideBumper);

  // Wide chunky white sloped toe & upper foot armor
  const toeArmorCap = new THREE.Mesh(
    getCachedSproutBeveledPlate(
      'sprout_toe_cap',
      [
        [-0.074, 0.030],
        [0.074, 0.030],
        [0.088, -0.024],
        [-0.088, -0.024],
      ],
      0.146,
      0.008,
      0.008,
      2
    ),
    mats.whitePrimary
  );
  toeArmorCap.position.set(0, -0.284, 0.052);
  leg.add(toeArmorCap);

  // Front recessed horizontal cavity + glowing lime toe bar
  const toeVentFrame = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.024, 0.022), mats.cavityDark);
  toeVentFrame.position.set(0, -0.298, 0.122);
  markDetail(toeVentFrame);
  leg.add(toeVentFrame);

  const toeVentGlow = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.015, 0.016), mats.bioLimeGlow);
  toeVentGlow.position.set(0, -0.298, 0.128);
  markDetail(toeVentGlow, `toe_light_${side}`);
  leg.add(toeVentGlow);

  const toeHalo = createCharacterLedDiscHalo(0x4eff24, 0.080, 0.34, `toe_light_halo_${side}`);
  toeHalo.position.set(0, -0.298, 0.138);
  leg.add(toeHalo);
  ex.add(toeHalo);

  // Dark graphite lugged boot sole: center y = -0.326, height = 0.028 => bottom exactly -0.340!
  const soleBase = new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.028, 0.214), mats.graphite);
  soleBase.position.set(0, -0.326, 0.024);
  leg.add(soleBase);

  return { group: leg, exclude: ex };
}

export function buildSproutModel(_charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  const mats = createSproutMaterials();

  const headAssembly = buildHead(mats);
  const torsoAssembly = buildTorso(mats);
  const leftArmAssembly = buildArm(mats, 'left');
  const rightArmAssembly = buildArm(mats, 'right');
  const leftLegAssembly = buildLeg(mats, 'left');
  const rightLegAssembly = buildLeg(mats, 'right');

  finalizeCharacterModel(root, 'sprout', [
    headAssembly,
    torsoAssembly,
    leftArmAssembly,
    rightArmAssembly,
    leftLegAssembly,
    rightLegAssembly,
  ]);

  root.userData.sproutEnergyMats = {
    bioLimeGlow: mats.bioLimeGlow,
    bioCoreGlow: mats.bioCoreGlow,
    coreGlass: mats.coreGlass,
  };

  return root;
}
