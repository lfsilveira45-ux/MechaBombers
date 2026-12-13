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
  getCachedPrismArmorPatch,
  getCachedPrismBeveledPlate,
  getCachedPrismCrestFin,
  getCachedPrismCutDiamond,
  getCachedPrismDiamondBezel,
  getCachedPrismLathe,
  getCachedPrismPauldronShell,
  getCachedPrismRing,
  getCachedPrismShardCrystal,
  getCachedPrismVisorLens,
} from './prismGeometry';
import {
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  getCharCrystalNormalTex,
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
} from './characterMaterials';

function markDetail(obj: THREE.Object3D, name?: string): THREE.Object3D {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

interface PrismPBRMaterials {
  purplePrimary: THREE.MeshPhysicalMaterial;
  purpleSecondary: THREE.MeshPhysicalMaterial;
  purpleDark: THREE.MeshPhysicalMaterial;
  goldPolished: THREE.MeshStandardMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  cyanCrystalOuter: THREE.MeshPhysicalMaterial;
  cyanCrystalCore: THREE.MeshStandardMaterial;
  pinkCrystalOuter: THREE.MeshPhysicalMaterial;
  pinkCrystalCore: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  steelTrim: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createPrismMaterials(): PrismPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const crystalNormal = getCharCrystalNormalTex();
  const visorTex = getRobotVisorTexture('prism', 'idle');

  const purplePrimary = new THREE.MeshPhysicalMaterial({
    color: 0x861cd9,
    roughness: 0.28,
    roughnessMap: armorRough,
    metalness: 0.44,
    clearcoat: 0.56,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.36, 0.36),
    envMapIntensity: 1.05,
  });

  const purpleSecondary = new THREE.MeshPhysicalMaterial({
    color: 0x6b15b8,
    roughness: 0.34,
    roughnessMap: armorRough,
    metalness: 0.48,
    clearcoat: 0.44,
    clearcoatRoughness: 0.18,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.34, 0.34),
    envMapIntensity: 0.94,
  });

  const purpleDark = new THREE.MeshPhysicalMaterial({
    color: 0x451274,
    roughness: 0.42,
    metalness: 0.38,
    clearcoat: 0.28,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.78,
  });

  const goldPolished = new THREE.MeshStandardMaterial({
    color: 0xffc334,
    roughness: 0.20,
    roughnessMap: armorRough,
    metalness: 0.90,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    envMapIntensity: 1.24,
  });

  const cyanGlow = new THREE.MeshStandardMaterial({
    color: 0x26e8ff,
    emissive: 0x00dcff,
    emissiveIntensity: 2.30,
    roughness: 0.14,
    metalness: 0.04,
    toneMapped: false,
  });

  const cyanCrystalOuter = new THREE.MeshPhysicalMaterial({
    color: 0x00d0ff,
    emissive: 0x0076cc,
    emissiveIntensity: 0.38,
    roughness: 0.04,
    metalness: 0.10,
    clearcoat: 0.95,
    clearcoatRoughness: 0.03,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    flatShading: true,
    transparent: true,
    opacity: 0.64,
    envMapIntensity: 1.32,
  });

  const cyanCrystalCore = new THREE.MeshStandardMaterial({
    color: 0x70f8ff,
    emissive: 0x00e0ff,
    emissiveIntensity: 2.15,
    roughness: 0.12,
    metalness: 0.04,
    flatShading: true,
    toneMapped: false,
  });

  const pinkCrystalOuter = new THREE.MeshPhysicalMaterial({
    color: 0xca24ff,
    emissive: 0x920ec4,
    emissiveIntensity: 0.38,
    roughness: 0.04,
    metalness: 0.10,
    clearcoat: 0.95,
    clearcoatRoughness: 0.03,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    flatShading: true,
    transparent: true,
    opacity: 0.64,
    envMapIntensity: 1.32,
  });

  const pinkCrystalCore = new THREE.MeshStandardMaterial({
    color: 0xff8eff,
    emissive: 0xed28ff,
    emissiveIntensity: 1.95,
    roughness: 0.14,
    metalness: 0.04,
    flatShading: true,
    toneMapped: false,
  });

  const graphite = new THREE.MeshStandardMaterial({
    color: 0x191b27,
    roughness: 0.44,
    roughnessMap: carbonRough,
    metalness: 0.74,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    envMapIntensity: 0.98,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x0b0d14,
    roughness: 0.62,
    metalness: 0.40,
    envMapIntensity: 0.58,
  });

  const steelTrim = new THREE.MeshStandardMaterial({
    color: 0xa4b2c8,
    roughness: 0.22,
    metalness: 0.90,
    envMapIntensity: 1.26,
  });

  const visorScreen = new THREE.MeshStandardMaterial({
    color: 0x03060e,
    map: visorTex,
    emissive: 0xffffff,
    emissiveMap: visorTex,
    emissiveIntensity: 2.25,
    roughness: 0.12,
    metalness: 0.06,
    toneMapped: false,
  });

  const visorGlass = createCleanVisorGlassMaterial(0x050712);

  return {
    purplePrimary,
    purpleSecondary,
    purpleDark,
    goldPolished,
    cyanGlow,
    cyanCrystalOuter,
    cyanCrystalCore,
    pinkCrystalOuter,
    pinkCrystalCore,
    graphite,
    cavityDark,
    steelTrim,
    visorScreen,
    visorGlass,
  };
}

/**
 * Helper to create a dual-layer crystal assembly (translucent faceted crystal prism +
 * inner luminous crystal core + optional additive LED halo).
 */
function buildCrystalWithCore(
  outerGeom: THREE.BufferGeometry,
  outerMat: THREE.Material,
  coreMat: THREE.Material,
  ex: Set<THREE.Object3D>,
  namePrefix: string,
  coreScaleXZ = 0.44,
  coreScaleY = 0.58,
  haloColor = 0xe838ff,
  haloRadius = 0.088,
  haloY = 0.068
): THREE.Group {
  const grp = new THREE.Group();
  const outer = new THREE.Mesh(outerGeom, outerMat);
  markDetail(outer, `${namePrefix}_outer`);
  ex.add(outer);
  grp.add(outer);

  const core = new THREE.Mesh(outerGeom, coreMat);
  core.scale.set(coreScaleXZ, coreScaleY, coreScaleXZ);
  core.position.y = 0.008;
  markDetail(core, `${namePrefix}_core`);
  ex.add(core);
  grp.add(core);

  if (haloRadius > 0) {
    const halo = createCharacterLedOrbHalo(haloColor, haloRadius, 0.26, `${namePrefix}_halo`);
    halo.position.y = haloY;
    grp.add(halo);
    ex.add(halo);
  }

  return grp;
}

function buildDiamondWithCore(
  geom: THREE.BufferGeometry,
  outerMat: THREE.Material,
  coreMat: THREE.Material,
  ex: Set<THREE.Object3D>,
  namePrefix: string,
  haloColor = 0xe838ff,
  haloRadius = 0.068
): THREE.Group {
  const grp = new THREE.Group();
  const outer = new THREE.Mesh(geom, outerMat);
  markDetail(outer, `${namePrefix}_outer`);
  ex.add(outer);
  grp.add(outer);

  const core = new THREE.Mesh(geom, coreMat);
  core.scale.set(0.46, 0.46, 0.54);
  markDetail(core, `${namePrefix}_core`);
  ex.add(core);
  grp.add(core);

  if (haloRadius > 0) {
    const halo = createCharacterLedOrbHalo(haloColor, haloRadius, 0.30, `${namePrefix}_halo`);
    halo.position.z = 0.016;
    grp.add(halo);
    ex.add(halo);
  }

  return grp;
}

function buildHead(mats: PrismPBRMaterials): LimbAssembly {
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Cranium Chassis & Helmet Silhouette Outline
  const innerCranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.270, 28, 22),
    mats.cavityDark
  );
  innerCranium.scale.set(1.06, 0.87, 1.00);
  innerCranium.position.y = 0.006;
  markDetail(innerCranium, 'head_inner_chassis');
  head.add(innerCranium);

  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.66),
    getOutlineMaterial(0x05050b)
  );
  domeOutline.scale.set(0.312 * 1.032, 0.258 * 1.032, 0.296 * 1.032);
  domeOutline.position.y = 0.006;
  domeOutline.name = 'helmet_silhouette_outline';
  domeOutline.userData.isOutline = true;
  domeOutline.userData.noOutline = true;
  head.add(domeOutline);

  // 2. Segmented Purple Helmet Dome Carapace (Left/Right Upper Crown + Forehead Arch + Rear Panels)
  for (const s of [-1, 1]) {
    const phiA = s > 0 ? 0.032 : -1.56;
    const phiB = s > 0 ? 1.56 : -0.032;
    const crownDome = new THREE.Mesh(
      getCachedPrismArmorPatch(`prism_head_dome_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.286,
        ry: 0.236,
        rz: 0.273,
        phiStart: phiA,
        phiEnd: phiB,
        thetaStart: 0.34,
        thetaEnd: 1.44,
        thickness: 0.022,
        bevelInset: 0.007,
        segPhi: 24,
        segTheta: 12,
      }),
      mats.purplePrimary
    );
    crownDome.position.y = 0.006;
    markDetail(crownDome, `helmet_dome_${s > 0 ? 'R' : 'L'}`);
    head.add(crownDome);

    // Subtle dark-purple brow rim under the upper dome arching over the visor
    const browLip = new THREE.Mesh(
      getCachedPrismArmorPatch(`prism_head_brow_lip_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.282,
        ry: 0.232,
        rz: 0.272,
        phiStart: s > 0 ? 0.025 : -0.96,
        phiEnd: s > 0 ? 0.96 : -0.025,
        thetaStart: 0.21,
        thetaEnd: 0.34,
        thickness: 0.018,
        bevelInset: 0.004,
        segPhi: 18,
        segTheta: 5,
      }),
      mats.purpleDark
    );
    browLip.position.y = 0.006;
    markDetail(browLip);
    head.add(browLip);
  }

  // Rear Sculpted Purple Helmet Panels (Upper + Lower) + Vertical Dorsal Vent Fin
  const rearUpper = new THREE.Mesh(
    getCachedPrismArmorPatch('prism_head_rear_up', {
      rx: 0.286,
      ry: 0.236,
      rz: 0.273,
      phiStart: 1.52,
      phiEnd: Math.PI * 2 - 1.52,
      thetaStart: 0.16,
      thetaEnd: 1.44,
      thickness: 0.022,
      bevelInset: 0.005,
      segPhi: 28,
      segTheta: 12,
    }),
    mats.purplePrimary
  );
  rearUpper.position.y = 0.006;
  markDetail(rearUpper, 'helmet_rear_upper');
  head.add(rearUpper);

  const rearLower = new THREE.Mesh(
    getCachedPrismArmorPatch('prism_head_rear_low', {
      rx: 0.284,
      ry: 0.231,
      rz: 0.271,
      phiStart: 1.54,
      phiEnd: Math.PI * 2 - 1.54,
      thetaStart: -0.48,
      thetaEnd: 0.14,
      thickness: 0.021,
      bevelInset: 0.005,
      segPhi: 26,
      segTheta: 10,
    }),
    mats.purpleSecondary
  );
  rearLower.position.y = 0.006;
  markDetail(rearLower, 'helmet_rear_lower');
  head.add(rearLower);

  // Rear center gold spine strip + flanking recessed cyan cooling vents
  const rearGoldSpine = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_head_rear_spine',
      [
        [-0.020, -0.072],
        [0.020, -0.072],
        [0.026, 0.056],
        [0.0, 0.088],
        [-0.026, 0.056],
      ],
      0.028,
      0.005,
      0.005,
      2
    ),
    mats.goldPolished
  );
  rearGoldSpine.position.set(0, 0.008, -0.276);
  head.add(rearGoldSpine);

  for (const s of [-1, 1]) {
    const rearVent = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.052, 0.016), mats.cavityDark);
    rearVent.position.set(s * 0.072, -0.020, -0.276);
    rearVent.rotation.y = s * 0.22;
    markDetail(rearVent);
    head.add(rearVent);

    const rearVentGlow = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.036, 0.010), mats.cyanGlow);
    rearVentGlow.position.set(s * 0.072, -0.020, -0.282);
    rearVentGlow.rotation.y = s * 0.22;
    markDetail(rearVentGlow);
    head.add(rearVentGlow);
  }

  // 3. Divided Lower Purple Chin / Jaw Respirator Guard w/ 3 Horizontal Vents Per Side
  for (const s of [-1, 1]) {
    const chinHalf = new THREE.Mesh(
      getCachedPrismArmorPatch(`prism_head_chin_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.286,
        ry: 0.236,
        rz: 0.278,
        phiStart: s > 0 ? 0.022 : -0.94,
        phiEnd: s > 0 ? 0.94 : -0.022,
        thetaStart: -0.78,
        thetaEnd: -0.22,
        thickness: 0.024,
        bevelInset: 0.006,
        segPhi: 18,
        segTheta: 10,
      }),
      mats.purplePrimary
    );
    chinHalf.position.y = 0.006;
    markDetail(chinHalf, `helmet_chin_${s > 0 ? 'R' : 'L'}`);
    head.add(chinHalf);

    // Three clean horizontal recessed chin vent louvers per side (reference match!)
    for (let v = 0; v < 3; v++) {
      const ventBar = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.0085, 0.018), mats.cavityDark);
      ventBar.position.set(s * 0.088, -0.092 - v * 0.022, 0.258 - v * 0.012);
      ventBar.rotation.set(0.32, s * 0.30, -s * 0.04);
      markDetail(ventBar);
      head.add(ventBar);
    }

    // Side-cheek lower purple armor closing the jawline seamlessly under the circular ear pods
    const sideJawPlate = new THREE.Mesh(
      getCachedPrismArmorPatch(`prism_head_side_jaw_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.283,
        ry: 0.233,
        rz: 0.273,
        phiStart: s > 0 ? 0.88 : -1.58,
        phiEnd: s > 0 ? 1.58 : -0.88,
        thetaStart: -0.68,
        thetaEnd: 0.22,
        thickness: 0.022,
        bevelInset: 0.006,
        segPhi: 14,
        segTheta: 10,
      }),
      mats.purpleSecondary
    );
    sideJawPlate.position.y = 0.006;
    markDetail(sideJawPlate, `helmet_side_jaw_${s > 0 ? 'R' : 'L'}`);
    head.add(sideJawPlate);
  }

  // Dark underside jaw housing
  const chinUnder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.128, 0.044, 16),
    mats.graphite
  );
  chinUnder.scale.set(1.14, 1.0, 1.02);
  chinUnder.position.set(0, -0.186, 0.056);
  markDetail(chinUnder);
  head.add(chinUnder);

  // 4. Sculpted Polished Gold Cheek-Wing Guards Framing Outer Visor Corners
  const cheekWingGeoR = getCachedPrismBeveledPlate(
    'prism_cheek_wing',
    [
      [-0.022, -0.082],
      [0.032, -0.068],
      [0.048, -0.010],
      [0.068, 0.058],
      [0.020, 0.082],
      [-0.026, 0.022],
      [-0.018, -0.034],
    ],
    0.036,
    0.007,
    0.007,
    2,
    false
  );
  const cheekWingGeoL = getCachedPrismBeveledPlate(
    'prism_cheek_wing',
    [
      [-0.022, -0.082],
      [0.032, -0.068],
      [0.048, -0.010],
      [0.068, 0.058],
      [0.020, 0.082],
      [-0.026, 0.022],
      [-0.018, -0.034],
    ],
    0.036,
    0.007,
    0.007,
    2,
    true
  );

  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(s > 0 ? cheekWingGeoR : cheekWingGeoL, mats.goldPolished);
    wing.position.set(s * 0.242, -0.046, 0.156);
    wing.rotation.set(0.14, s * 0.88, -s * 0.08);
    head.add(wing);

    // Secondary gold upper brow temple wing tab connecting cheek guard to forehead arch
    const upperTempleGold = new THREE.Mesh(
      getCachedPrismBeveledPlate(
        'prism_temple_gold_tab',
        [
          [-0.026, -0.018],
          [0.034, -0.012],
          [0.024, 0.024],
          [-0.026, 0.018],
        ],
        0.024,
        0.005,
        0.005,
        2,
        s < 0
      ),
      mats.goldPolished
    );
    upperTempleGold.position.set(s * 0.238, 0.072, 0.148);
    upperTempleGold.rotation.set(-0.18, s * 0.92, s * 0.16);
    head.add(upperTempleGold);
  }

  // 5. Panoramic Glossy Black Visor Screen + Clear Protective Glass Lens
  const visorScreen = new THREE.Mesh(
    getCachedPrismVisorLens('prism_visor_screen', 0.273, 0.222, 0.278, 0.178, Math.PI * 0.54),
    mats.visorScreen
  );
  visorScreen.name = 'head_screen_mesh';
  visorScreen.position.set(0, 0.002, 0.008);
  visorScreen.renderOrder = 11;
  visorScreen.userData.charId = 'prism';
  head.add(visorScreen);
  ex.add(visorScreen);

  const visorGlass = new THREE.Mesh(
    getCachedPrismVisorLens('prism_visor_glass', 0.279, 0.228, 0.284, 0.184, Math.PI * 0.56),
    mats.visorGlass
  );
  visorGlass.name = 'visor_glass_lens';
  visorGlass.position.set(0, 0.002, 0.012);
  visorGlass.renderOrder = 12;
  markDetail(visorGlass, 'visor_glass_lens');
  head.add(visorGlass);
  ex.add(visorGlass);

  // 6. Forehead Beveled Housing + 3D Faceted Pink-Violet Cut Diamond Gem
  const foreheadMount = new THREE.Group();
  foreheadMount.position.set(0, 0.148, 0.238);
  foreheadMount.rotation.x = -0.50;

  const foreheadHousing = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_forehead_socket',
      [
        [-0.044, 0.024],
        [0, 0.068],
        [0.044, 0.024],
        [0.048, -0.022],
        [0, -0.062],
        [-0.048, -0.022],
      ],
      0.036,
      0.006,
      0.006,
      2
    ),
    mats.purpleDark
  );
  foreheadMount.add(foreheadHousing);

  const foreheadGoldRim = new THREE.Mesh(
    getCachedPrismDiamondBezel('prism_forehead_gold_bezel', 0.042, 0.056, 0.028, 0.040, 0.018, 0.004),
    mats.goldPolished
  );
  foreheadGoldRim.position.z = 0.016;
  markDetail(foreheadGoldRim);
  foreheadMount.add(foreheadGoldRim);

  const foreheadDiamond = buildDiamondWithCore(
    getCachedPrismCutDiamond('prism_forehead_cut_diamond', 0.034, 0.048, 0.026, 0.012, 0.36),
    mats.pinkCrystalOuter,
    mats.pinkCrystalCore,
    ex,
    'forehead_diamond'
  );
  foreheadDiamond.position.z = 0.022;
  foreheadMount.add(foreheadDiamond);

  head.add(foreheadMount);

  // 7. Top Apex Gold Dorsal Crest Fin + Stepped Purple/Gold Base Cradle
  const crestCradle = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_crest_cradle',
      [
        [-0.048, -0.018],
        [0.048, -0.018],
        [0.038, 0.038],
        [-0.038, 0.038],
      ],
      0.130,
      0.006,
      0.006,
      2
    ),
    mats.purpleDark
  );
  crestCradle.position.set(0, 0.244, 0.022);
  head.add(crestCradle);

  const crestGoldBase = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_crest_gold_base',
      [
        [-0.036, -0.016],
        [0.036, -0.016],
        [0.028, 0.030],
        [-0.028, 0.030],
      ],
      0.088,
      0.005,
      0.005,
      2
    ),
    mats.goldPolished
  );
  crestGoldBase.position.set(0, 0.256, 0.064);
  crestGoldBase.rotation.x = 0.22;
  head.add(crestGoldBase);

  const crestFin = new THREE.Mesh(
    getCachedPrismCrestFin('prism_crown_crest_fin'),
    mats.goldPolished
  );
  crestFin.position.set(0, 0.292, 0.008);
  head.add(crestFin);

  // 8. Gold Circular Ear Modules + Outer Faceted Cyan Pyramidal Crystals
  for (const s of [-1, 1]) {
    const earPod = new THREE.Group();
    earPod.name = s < 0 ? 'leftEar' : 'rightEar';
    earPod.position.set(s * 0.278, 0.004, -0.008);

    const earHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.104, 0.044, 24),
      mats.graphite
    );
    earHub.rotation.z = Math.PI / 2;
    markDetail(earHub);
    earPod.add(earHub);

    // Outer polished gold ring (rotated around Y so extruded ring faces +/-X!)
    const earGoldRing = new THREE.Mesh(
      getCachedPrismRing('prism_ear_gold_ring', 0.064, 0.108, 0.038, 0.007, 32),
      mats.goldPolished
    );
    earGoldRing.rotation.y = s * (Math.PI / 2);
    earGoldRing.position.x = s * 0.018;
    earPod.add(earGoldRing);

    // Recessed deep purple disc inside ear ring
    const earInnerDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.066, 0.018, 24),
      mats.purpleDark
    );
    earInnerDisc.rotation.z = Math.PI / 2;
    earInnerDisc.position.x = s * 0.026;
    markDetail(earInnerDisc);
    earPod.add(earInnerDisc);

    // Thin cyan glowing ring rim behind the ear crystal
    const earCyanHalo = new THREE.Mesh(
      getCachedPrismRing('prism_ear_cyan_halo', 0.046, 0.056, 0.010, 0.002, 24),
      mats.cyanGlow
    );
    earCyanHalo.rotation.y = s * (Math.PI / 2);
    earCyanHalo.position.x = s * 0.034;
    markDetail(earCyanHalo);
    earPod.add(earCyanHalo);

    // Real 4-sided faceted pyramidal cyan crystal pointing outward +/-X
    const earCrystal = buildCrystalWithCore(
      getCachedPrismShardCrystal('prism_ear_cyan_crystal', 0.052, 0.052, 0.104, 4, 0, 0, Math.PI * 0.25),
      mats.cyanCrystalOuter,
      mats.cyanCrystalCore,
      ex,
      `ear_cyan_crystal_${s > 0 ? 'R' : 'L'}`,
      0.56,
      0.70,
      0x00e5ff,
      0.088,
      0.048
    );
    earCrystal.position.x = s * 0.028;
    earCrystal.rotation.z = -s * (Math.PI / 2);
    earPod.add(earCrystal);

    head.add(earPod);
  }

  // 9. Swept Asymmetric Crown Array of Real Multi-Faceted Pink-Violet Crystal Shards
  const crownCrystalSpecs = [
    // Inner-upper spire
    {
      key: 'prism_crown_shard_inner',
      rx: 0.044,
      rz: 0.038,
      h: 0.250,
      sides: 6,
      skewX: 0.018,
      skewZ: -0.018,
      pos: [0.158, 0.205, -0.088],
      rot: [-0.20, 0.14, -0.26],
    },
    // Hero tall main crown spire
    {
      key: 'prism_crown_shard_hero',
      rx: 0.052,
      rz: 0.044,
      h: 0.320,
      sides: 6,
      skewX: 0.026,
      skewZ: -0.022,
      pos: [0.218, 0.164, -0.084],
      rot: [-0.22, 0.10, -0.52],
    },
    // Mid-outer swept spire
    {
      key: 'prism_crown_shard_mid',
      rx: 0.044,
      rz: 0.038,
      h: 0.252,
      sides: 5,
      skewX: 0.020,
      skewZ: -0.018,
      pos: [0.252, 0.108, -0.078],
      rot: [-0.20, 0.08, -0.82],
    },
    // Lower-outer flare crystal behind ear pod
    {
      key: 'prism_crown_shard_low',
      rx: 0.036,
      rz: 0.032,
      h: 0.172,
      sides: 5,
      skewX: 0.014,
      skewZ: -0.012,
      pos: [0.260, 0.058, -0.074],
      rot: [-0.18, 0.05, -1.10],
    },
    // Rear upper support crystal (gives rich 360-degree sculpted rear silhouette)
    {
      key: 'prism_crown_shard_rear',
      rx: 0.040,
      rz: 0.036,
      h: 0.195,
      sides: 5,
      skewX: 0.012,
      skewZ: -0.026,
      pos: [0.128, 0.158, -0.180],
      rot: [-0.50, -0.18, -0.32],
    },
  ];

  for (const s of [-1, 1]) {
    for (let ci = 0; ci < crownCrystalSpecs.length; ci++) {
      const sp = crownCrystalSpecs[ci];
      // Mechanical socket cuff on helmet behind the crystal root
      const socketCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(sp.rx * 0.96, sp.rx * 1.12, 0.034, 6),
        mats.purpleDark
      );
      socketCollar.position.set(s * sp.pos[0], sp.pos[1], sp.pos[2]);
      socketCollar.rotation.set(sp.rot[0], s * sp.rot[1], s * sp.rot[2]);
      markDetail(socketCollar);
      head.add(socketCollar);

      const shard = buildCrystalWithCore(
        getCachedPrismShardCrystal(
          `${sp.key}_${s > 0 ? 'R' : 'L'}`,
          sp.rx,
          sp.rz,
          sp.h,
          sp.sides,
          s * sp.skewX,
          sp.skewZ,
          ci * 0.45
        ),
        mats.pinkCrystalOuter,
        mats.pinkCrystalCore,
        ex,
        `crown_crystal_${ci}_${s > 0 ? 'R' : 'L'}`,
        0.42,
        0.56,
        0xe838ff,
        sp.h * 0.50,
        sp.h * 0.48
      );
      shard.position.set(s * sp.pos[0], sp.pos[1], sp.pos[2]);
      shard.rotation.set(sp.rot[0], s * sp.rot[1], s * sp.rot[2]);
      head.add(shard);
    }
  }

  return { group: head, exclude: ex };
}

function buildTorso(mats: PrismPBRMaterials): LimbAssembly {
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Neck Column & Machined Ribbed Inner Thorax
  const neckCollar = new THREE.Mesh(
    getCachedPrismLathe(
      'prism_neck_column',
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

  const innerThorax = new THREE.Mesh(
    getCachedPrismLathe(
      'prism_inner_thorax',
      [
        [0.01, -0.175],
        [0.128, -0.165],
        [0.116, -0.092],
        [0.130, -0.020],
        [0.184, 0.062],
        [0.174, 0.134],
        [0.112, 0.150],
        [0.01, 0.150],
      ],
      18
    ),
    mats.graphite
  );
  innerThorax.scale.set(1.08, 1.0, 0.80);
  markDetail(innerThorax, 'torso_inner_thorax');
  torso.add(innerThorax);

  // 2. Sculpted Purple Upper Collar & Pectoral Cuirass Plates
  const upperCollarYoke = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_upper_yoke',
      [
        [-0.194, 0.036],
        [-0.084, 0.012],
        [0.0, 0.022],
        [0.084, 0.012],
        [0.194, 0.036],
        [0.180, 0.098],
        [0.088, 0.114],
        [0.044, 0.070],
        [-0.044, 0.070],
        [-0.088, 0.114],
        [-0.180, 0.098],
      ],
      0.198,
      0.010,
      0.010,
      2
    ),
    mats.purpleSecondary
  );
  upperCollarYoke.position.set(0, 0.088, 0.004);
  torso.add(upperCollarYoke);

  // Subtle gold collar trim bars framing the neck opening
  for (const s of [-1, 1]) {
    const collarGold = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.016, 0.036), mats.goldPolished);
    collarGold.position.set(s * 0.088, 0.140, 0.086);
    collarGold.rotation.set(0.18, s * 0.24, -s * 0.24);
    markDetail(collarGold);
    torso.add(collarGold);
  }

  for (const s of [-1, 1]) {
    const pecPlate = new THREE.Mesh(
      getCachedPrismBeveledPlate(
        'prism_pec_plate',
        [
          [0.030, -0.068],
          [0.150, -0.030],
          [0.186, 0.036],
          [0.148, 0.074],
          [0.044, 0.064],
          [0.022, 0.008],
        ],
        0.132,
        0.010,
        0.010,
        2,
        s < 0
      ),
      mats.purplePrimary
    );
    pecPlate.position.set(s * 0.106, 0.030, 0.074);
    pecPlate.rotation.set(0.06, s * 0.24, 0);
    torso.add(pecPlate);

    // Tiny steel shoulder-chest bolts
    const chestBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.014, 8), mats.steelTrim);
    chestBolt.rotation.x = Math.PI / 2;
    chestBolt.position.set(s * 0.128, 0.062, 0.144);
    markDetail(chestBolt);
    torso.add(chestBolt);

    // Twin angled cyan rib vents below chest plates (exact reference chevron glow!)
    for (let lv = 0; lv < 2; lv++) {
      const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.020), mats.cavityDark);
      ventFrame.position.set(s * 0.104, -0.026 - lv * 0.024, 0.114 - lv * 0.006);
      ventFrame.rotation.set(0.08, s * 0.36, -s * 0.22);
      markDetail(ventFrame);
      torso.add(ventFrame);

      const ventGlow = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.010, 0.014), mats.cyanGlow);
      ventGlow.position.set(s * 0.104, -0.026 - lv * 0.024, 0.120 - lv * 0.006);
      ventGlow.rotation.set(0.08, s * 0.36, -s * 0.22);
      markDetail(ventGlow, `torso_rib_cyan_${s > 0 ? 'R' : 'L'}_${lv}`);
      torso.add(ventGlow);

      if (lv === 0) {
        const ribHalo = createCharacterLedDiscHalo(0x00e5ff, 0.062, 0.28, `torso_rib_halo_${s > 0 ? 'R' : 'L'}`);
        ribHalo.position.set(s * 0.106, -0.036, 0.130);
        ribHalo.rotation.set(0.08, s * 0.36, -s * 0.22);
        torso.add(ribHalo);
        ex.add(ribHalo);
      }
    }
  }

  // Central Front Diamond Chest Reactor (Gold Bezel + Large Cut Cyan Diamond Core)
  const chestCoreGrp = new THREE.Group();
  chestCoreGrp.position.set(0, 0.044, 0.148);

  const coreBase = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_chest_core_socket',
      [
        [0, 0.088],
        [0.082, 0],
        [0, -0.088],
        [-0.082, 0],
      ],
      0.028,
      0.005,
      0.005,
      2
    ),
    mats.graphite
  );
  markDetail(coreBase);
  chestCoreGrp.add(coreBase);

  const goldDiamondBezel = new THREE.Mesh(
    getCachedPrismDiamondBezel('prism_chest_gold_bezel', 0.088, 0.096, 0.060, 0.068, 0.028, 0.006),
    mats.goldPolished
  );
  goldDiamondBezel.position.z = 0.012;
  chestCoreGrp.add(goldDiamondBezel);

  const cyanChestCrystal = buildDiamondWithCore(
    getCachedPrismCutDiamond('prism_chest_cut_diamond', 0.068, 0.076, 0.038, 0.014, 0.38),
    mats.cyanCrystalOuter,
    mats.cyanCrystalCore,
    ex,
    'chest_cyan_diamond',
    0x00e8ff,
    0.135
  );
  cyanChestCrystal.position.z = 0.018;
  chestCoreGrp.add(cyanChestCrystal);

  torso.add(chestCoreGrp);

  // 3. Sculpted Dorsal Back Armor Carapace + Gold Spine Trim + Cyan Dorsal Energy Diamond
  const backArmor = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_back_carapace',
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
    mats.purpleSecondary
  );
  backArmor.position.set(0, 0.048, -0.078);
  torso.add(backArmor);

  const backGoldSpine = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_back_gold_spine',
      [
        [-0.036, -0.064],
        [0.036, -0.064],
        [0.046, 0.056],
        [0.0, 0.092],
        [-0.046, 0.056],
      ],
      0.034,
      0.006,
      0.006,
      2
    ),
    mats.goldPolished
  );
  backGoldSpine.position.set(0, 0.054, -0.118);
  torso.add(backGoldSpine);

  const backCyanDiamond = new THREE.Mesh(
    getCachedPrismCutDiamond('prism_back_diamond', 0.030, 0.042, 0.018, 0.008, 0.40),
    mats.cyanGlow
  );
  backCyanDiamond.rotation.y = Math.PI;
  backCyanDiamond.position.set(0, 0.064, -0.136);
  markDetail(backCyanDiamond, 'back_cyan_core');
  ex.add(backCyanDiamond);
  torso.add(backCyanDiamond);

  for (const s of [-1, 1]) {
    const backVent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.048, 0.016), mats.cavityDark);
    backVent.position.set(s * 0.092, 0.048, -0.122);
    backVent.rotation.y = s * 0.18;
    markDetail(backVent);
    torso.add(backVent);

    const backVentGlow = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.032, 0.010), mats.cyanGlow);
    backVentGlow.position.set(s * 0.092, 0.048, -0.128);
    backVentGlow.rotation.y = s * 0.18;
    markDetail(backVentGlow);
    torso.add(backVentGlow);
  }

  // 4. Armored Waist, Pelvic Purple Plate & Flaring Segmented Polished Gold Tasset Skirts
  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.140, 0.138, 0.042, 20),
    mats.purpleDark
  );
  waistBelt.scale.set(1.06, 1.0, 0.86);
  waistBelt.position.set(0, -0.110, 0);
  torso.add(waistBelt);

  const codpiecePurple = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_codpiece_purple',
      [
        [-0.058, 0.036],
        [0.058, 0.036],
        [0.044, -0.036],
        [0.016, -0.064],
        [-0.016, -0.064],
        [-0.044, -0.036],
      ],
      0.112,
      0.008,
      0.008,
      2
    ),
    mats.purplePrimary
  );
  codpiecePurple.position.set(0, -0.148, 0.048);
  torso.add(codpiecePurple);

  const waistCenterBuckle = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_waist_buckle_trim',
      [
        [0, 0.024],
        [0.026, 0],
        [0, -0.024],
        [-0.026, 0],
      ],
      0.018,
      0.004,
      0.004,
      2
    ),
    mats.goldPolished
  );
  waistCenterBuckle.position.set(0, -0.112, 0.112);
  markDetail(waistCenterBuckle);
  torso.add(waistCenterBuckle);

  // Prominent Flaring Segmented Gold Waist Tasset Plates (Front + Side-Rear Panels + Rivets)
  for (const s of [-1, 1]) {
    const frontTasset = new THREE.Mesh(
      getCachedPrismBeveledPlate(
        'prism_tasset_front_v2',
        [
          [-0.048, 0.034],
          [0.058, 0.026],
          [0.076, -0.056],
          [-0.034, -0.062],
        ],
        0.018,
        0.006,
        0.006,
        2,
        s < 0
      ),
      mats.goldPolished
    );
    frontTasset.position.set(s * 0.146, -0.144, 0.046);
    frontTasset.rotation.set(-0.22, s * 0.88, s * 0.38);
    torso.add(frontTasset);

    // Subtle steel micro-rivets along upper edge of front gold tasset
    for (const rOff of [-0.022, 0.020]) {
      const tassetRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 8), mats.steelTrim);
      tassetRivet.rotation.x = Math.PI / 2;
      tassetRivet.position.set(s * (0.142 + rOff * 0.35), -0.122, 0.058 - rOff * 0.5);
      tassetRivet.rotation.y = s * 0.88;
      markDetail(tassetRivet);
      torso.add(tassetRivet);
    }

    // Secondary overlapping rear-side gold skirt plate
    const rearTasset = new THREE.Mesh(
      getCachedPrismBeveledPlate(
        'prism_tasset_rear_v2',
        [
          [-0.046, 0.032],
          [0.054, 0.026],
          [0.068, -0.050],
          [-0.034, -0.058],
        ],
        0.018,
        0.005,
        0.005,
        2,
        s < 0
      ),
      mats.goldPolished
    );
    rearTasset.position.set(s * 0.150, -0.142, -0.046);
    rearTasset.rotation.set(0.20, -s * 0.82, s * 0.36);
    torso.add(rearTasset);
  }

  return { group: torso, exclude: ex };
}

function buildArm(mats: PrismPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const arm = new THREE.Group();
  arm.name = side === 'left' ? 'leftArm' : 'rightArm';
  const sign = side === 'left' ? -1 : 1;
  arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Shoulder Ball Joint (tucked cleanly inside the pauldron bell)
  const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 14, 12), mats.graphite);
  markDetail(shoulderJoint, 'shoulder_joint');
  arm.add(shoulderJoint);

  // 2. Sleek Sweeping Curved Purple & Gold Pauldron Hugging Upper Shoulder + Faceted Crystal
  const pauldron = new THREE.Group();
  pauldron.position.set(sign * 0.008, 0.006, 0);

  // Solid flared deep-purple inner shoulder liner filling the arch interior cleanly with a flat underside
  const pauldronInnerPlug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.106, 0.046, 18),
    mats.purpleDark
  );
  pauldronInnerPlug.scale.set(1.06, 1.0, 0.92);
  pauldronInnerPlug.position.set(sign * 0.024, 0.016, 0);
  pauldronInnerPlug.rotation.z = -sign * 0.18;
  markDetail(pauldronInnerPlug);
  pauldron.add(pauldronInnerPlug);

  // Curved arched polished gold lower flange rim sweeping snugly around the shoulder skirt
  const pauldronGoldArch = new THREE.Mesh(
    getCachedPrismPauldronShell(
      'prism_pauldron_gold_arch_v3',
      0.110,
      0.068,
      0.10,
      2.32,
      -0.34,
      0.224,
      0.018,
      sign < 0
    ),
    mats.goldPolished
  );
  pauldronGoldArch.position.set(sign * 0.010, -0.004, 0);
  pauldron.add(pauldronGoldArch);

  // Upper sculpted curved purple shoulder carapace hugging the gold rim seamlessly
  const pauldronPurpleArch = new THREE.Mesh(
    getCachedPrismPauldronShell(
      'prism_pauldron_purple_arch_v3',
      0.104,
      0.068,
      0.10,
      2.30,
      -0.22,
      0.210,
      0.024,
      sign < 0
    ),
    mats.purplePrimary
  );
  pauldronPurpleArch.position.set(sign * 0.008, 0.010, 0);
  pauldron.add(pauldronPurpleArch);

  // Micro-rivets along the front & outer ridge of the curved pauldron
  for (const rz of [-0.048, 0.056]) {
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.014, 8), mats.steelTrim);
    rivet.position.set(sign * 0.092, 0.026, rz);
    rivet.rotation.z = -sign * 0.52;
    markDetail(rivet);
    pauldron.add(rivet);
  }

  // Recessed socket collar & large faceted pink-violet shoulder crystal embedded into carapace
  const shoulderCrystalGrp = new THREE.Group();
  shoulderCrystalGrp.position.set(sign * 0.044, 0.056, 0);
  shoulderCrystalGrp.rotation.z = -sign * 0.44;

  const crystalSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.052, 0.032, 6),
    mats.purpleDark
  );
  markDetail(crystalSocket);
  shoulderCrystalGrp.add(crystalSocket);

  const shoulderCrystal = buildCrystalWithCore(
    getCachedPrismShardCrystal(
      `prism_shoulder_crystal_${side}`,
      0.044,
      0.040,
      0.178,
      6,
      sign * 0.010,
      0,
      0.22
    ),
    mats.pinkCrystalOuter,
    mats.pinkCrystalCore,
    ex,
    `shoulder_crystal_${side}`,
    0.42,
    0.58
  );
  shoulderCrystal.position.y = 0.008;
  shoulderCrystalGrp.add(shoulderCrystal);
  pauldron.add(shoulderCrystalGrp);

  arm.add(pauldron);

  // 3. Dark Graphite Upper Arm + Rotary Elbow Joint
  const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.086, 14), mats.graphite);
  bicep.position.set(0, -0.068, 0);
  markDetail(bicep);
  arm.add(bicep);

  const bicepCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.018, 14), mats.steelTrim);
  bicepCollar.position.set(0, -0.084, 0);
  markDetail(bicepCollar);
  arm.add(bicepCollar);

  const elbowDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.084, 16), mats.graphite);
  elbowDrum.rotation.z = Math.PI / 2;
  elbowDrum.position.set(0, -0.124, 0);
  markDetail(elbowDrum);
  arm.add(elbowDrum);

  const elbowAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.092, 12), mats.steelTrim);
  elbowAxle.rotation.z = Math.PI / 2;
  elbowAxle.position.set(0, -0.124, 0);
  markDetail(elbowAxle);
  arm.add(elbowAxle);

  // 4. Sculpted Forearm Gauntlet (Purple Shell + 3 Cyan Energy Slits + Crystal + Gold Wrist Cuff)
  const forearm = new THREE.Group();
  forearm.position.set(0, -0.198, 0.005);

  const forearmArmor = new THREE.Mesh(
    getCachedPrismLathe(
      'prism_forearm_purple_body',
      [
        [0.01, -0.056],
        [0.068, -0.054],
        [0.076, -0.022],
        [0.076, 0.044],
        [0.062, 0.060],
        [0.01, 0.060],
      ],
      8
    ),
    mats.purplePrimary
  );
  forearmArmor.rotation.y = Math.PI / 8;
  forearm.add(forearmArmor);

  // Outer-front recessed dark cavity containing 3 horizontal glowing cyan energy bars!
  const ventCavity = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.054, 0.048), mats.cavityDark);
  ventCavity.position.set(sign * 0.066, 0.006, 0.024);
  ventCavity.rotation.y = -sign * 0.34;
  markDetail(ventCavity);
  forearm.add(ventCavity);

  for (let vi = 0; vi < 3; vi++) {
    const cyanSlit = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.009, 0.038), mats.cyanGlow);
    cyanSlit.position.set(sign * 0.071, 0.022 - vi * 0.016, 0.025);
    cyanSlit.rotation.y = -sign * 0.34;
    markDetail(cyanSlit, `forearm_cyan_slit_${side}_${vi}`);
    forearm.add(cyanSlit);
  }

  const forearmVentHalo = createCharacterLedDiscHalo(0x00e5ff, 0.056, 0.30, `forearm_vent_halo_${side}`);
  forearmVentHalo.rotation.y = sign * (Math.PI / 2) - sign * 0.34;
  forearmVentHalo.position.set(sign * 0.080, 0.006, 0.028);
  forearm.add(forearmVentHalo);
  ex.add(forearmVentHalo);

  // Outer forearm mechanical crystal socket + upward-pointing faceted pink-violet prism crystal
  const forearmCrystalGrp = new THREE.Group();
  forearmCrystalGrp.position.set(sign * 0.074, 0.018, -0.012);
  forearmCrystalGrp.rotation.set(-0.18, 0, -sign * 0.28);

  const forearmSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.032, 0.022, 6),
    mats.purpleDark
  );
  markDetail(forearmSocket);
  forearmCrystalGrp.add(forearmSocket);

  const forearmCrystal = buildCrystalWithCore(
    getCachedPrismShardCrystal(
      `prism_forearm_crystal_${side}`,
      0.028,
      0.024,
      0.132,
      5,
      sign * 0.008,
      -0.010,
      0.15
    ),
    mats.pinkCrystalOuter,
    mats.pinkCrystalCore,
    ex,
    `forearm_crystal_${side}`,
    0.42,
    0.58,
    0xe838ff,
    0.072,
    0.062
  );
  forearmCrystalGrp.add(forearmCrystal);
  forearm.add(forearmCrystalGrp);

  // Thick polished gold cylindrical wrist cuff collar wrapping bottom of forearm
  const wristGoldCuff = new THREE.Mesh(
    getCachedPrismLathe(
      'prism_wrist_gold_cuff',
      [
        [0.01, -0.076],
        [0.072, -0.074],
        [0.080, -0.064],
        [0.080, -0.044],
        [0.068, -0.040],
        [0.01, -0.040],
      ],
      24
    ),
    mats.goldPolished
  );
  forearm.add(wristGoldCuff);

  arm.add(forearm);

  // 5. Purple Dorsal Hand Guard (w/ Cyan Knuckle Square) & Articulated 5-Finger Graphite Fist
  const hand = new THREE.Group();
  hand.position.set(0, -0.304, 0.008);

  const wristPin = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.024, 12), mats.graphite);
  markDetail(wristPin);
  hand.add(wristPin);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.054, 0.060), mats.graphite);
  palm.position.set(0, -0.022, 0.002);
  markDetail(palm);
  hand.add(palm);

  const dorsalArmor = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_hand_dorsal_armor',
      [
        [-0.030, -0.024],
        [0.030, -0.024],
        [0.026, 0.022],
        [-0.026, 0.022],
      ],
      0.022,
      0.004,
      0.004,
      2
    ),
    mats.purplePrimary
  );
  dorsalArmor.rotation.y = sign * (Math.PI / 2);
  dorsalArmor.position.set(sign * 0.028, -0.018, 0.002);
  markDetail(dorsalArmor);
  hand.add(dorsalArmor);

  // Glowing cyan rectangular indicator on outer back of gauntlet hand
  const handCyanChip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.022), mats.cyanGlow);
  handCyanChip.position.set(sign * 0.040, -0.016, 0.004);
  markDetail(handCyanChip, `hand_cyan_${side}`);
  hand.add(handCyanChip);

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

function buildLeg(mats: PrismPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const leg = new THREE.Group();
  leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
  const sign = side === 'left' ? -1 : 1;
  leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Hip Ball Joint
  const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mats.graphite);
  markDetail(hipJoint, 'hip_joint');
  leg.add(hipJoint);

  // 2. Segmented Purple Armored Thigh
  const thighCore = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.048, 0.095, 14), mats.graphite);
  thighCore.position.set(0, -0.056, 0);
  markDetail(thighCore);
  leg.add(thighCore);

  const thighPlate = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_thigh_plate',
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
    mats.purplePrimary
  );
  thighPlate.position.set(0, -0.062, 0.008);
  leg.add(thighPlate);

  // 3. Exposed Mechanical Knee Drum + Gold-Framed Diamond Knee Crystal
  const kneeDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.118, 18),
    mats.graphite
  );
  kneeDrum.rotation.z = Math.PI / 2;
  kneeDrum.position.set(0, -0.122, 0.006);
  markDetail(kneeDrum);
  leg.add(kneeDrum);

  const kneeSideRing = new THREE.Mesh(
    getCachedPrismRing('prism_knee_gold_ring', 0.018, 0.034, 0.014, 0.003, 18),
    mats.goldPolished
  );
  kneeSideRing.rotation.y = Math.PI / 2;
  kneeSideRing.position.set(sign * 0.058, -0.122, 0.006);
  markDetail(kneeSideRing);
  leg.add(kneeSideRing);

  // Front Gold Diamond Knee Bezel + 3D Faceted Pink-Violet Cut Diamond
  const kneeCrystalGrp = new THREE.Group();
  kneeCrystalGrp.position.set(0, -0.116, 0.056);
  kneeCrystalGrp.rotation.x = -0.12;

  const kneeGoldBezel = new THREE.Mesh(
    getCachedPrismDiamondBezel('prism_knee_gold_bezel', 0.050, 0.060, 0.032, 0.042, 0.018, 0.004),
    mats.goldPolished
  );
  kneeCrystalGrp.add(kneeGoldBezel);

  const kneeDiamond = buildDiamondWithCore(
    getCachedPrismCutDiamond('prism_knee_cut_diamond', 0.036, 0.048, 0.026, 0.010, 0.36),
    mats.pinkCrystalOuter,
    mats.pinkCrystalCore,
    ex,
    `knee_diamond_${side}`
  );
  kneeDiamond.position.z = 0.008;
  kneeCrystalGrp.add(kneeDiamond);

  leg.add(kneeCrystalGrp);

  // 4. Flared Sculpted Purple Shin Armor & Outer-Ankle Glowing Cyan Energy Window
  const shinCarapace = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_shin_carapace',
      [
        [-0.058, 0.058],
        [0.058, 0.058],
        [0.074, -0.062],
        [-0.074, -0.062],
      ],
      0.118,
      0.009,
      0.009,
      2
    ),
    mats.purplePrimary
  );
  shinCarapace.position.set(0, -0.188, 0.008);
  leg.add(shinCarapace);

  // Subtle steel micro-rivet on upper outer shin
  const shinRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8), mats.steelTrim);
  shinRivet.rotation.z = Math.PI / 2;
  shinRivet.position.set(sign * 0.068, -0.158, 0.046);
  markDetail(shinRivet);
  leg.add(shinRivet);

  // Outer-lower ankle recessed glowing cyan energy module (clearly visible in Front-3/4 & Side!)
  const ankleGlowPod = new THREE.Group();
  ankleGlowPod.position.set(sign * 0.072, -0.236, 0.018);

  const anklePodHousing = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.058, 0.054), mats.cavityDark);
  markDetail(anklePodHousing);
  ankleGlowPod.add(anklePodHousing);

  const anklePodTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.064, 0.062), mats.purpleDark);
  anklePodTrim.position.x = -sign * 0.004;
  markDetail(anklePodTrim);
  ankleGlowPod.add(anklePodTrim);

  const ankleCyanWindow = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.042, 0.036), mats.cyanGlow);
  ankleCyanWindow.position.x = sign * 0.009;
  markDetail(ankleCyanWindow, `ankle_cyan_light_${side}`);
  ankleGlowPod.add(ankleCyanWindow);

  const ankleHalo = createCharacterLedDiscHalo(0x00e5ff, 0.056, 0.32, `ankle_cyan_halo_${side}`);
  ankleHalo.rotation.y = sign * (Math.PI / 2);
  ankleHalo.position.x = sign * 0.021;
  ankleGlowPod.add(ankleHalo);
  ex.add(ankleHalo);

  leg.add(ankleGlowPod);

  // 5. Angled Gold Ankle Collar + Wide Purple/Gold Boot + Cyan Toe Vent + Graphite Sole (y=-0.340)
  const bootAnkleGoldCollar = new THREE.Mesh(
    getCachedPrismLathe(
      'prism_boot_ankle_gold_collar_v2',
      [
        [0.01, -0.024],
        [0.094, -0.022],
        [0.096, 0.020],
        [0.078, 0.026],
        [0.01, 0.026],
      ],
      16
    ),
    mats.goldPolished
  );
  bootAnkleGoldCollar.position.set(0, -0.252, 0.018);
  bootAnkleGoldCollar.rotation.x = 0.20;
  leg.add(bootAnkleGoldCollar);

  // Thick polished gold lower bumper rim wrapping toe and heel perimeter
  const bootGoldBumper = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_boot_gold_bumper',
      [
        [-0.090, 0.018],
        [0.090, 0.018],
        [0.096, -0.016],
        [-0.096, -0.016],
      ],
      0.194,
      0.007,
      0.007,
      2
    ),
    mats.goldPolished
  );
  bootGoldBumper.position.set(0, -0.296, 0.022);
  leg.add(bootGoldBumper);

  // Wide purple instep & toe armor dome above the gold bumper
  const toePurpleCap = new THREE.Mesh(
    getCachedPrismBeveledPlate(
      'prism_boot_purple_toe',
      [
        [-0.074, 0.030],
        [0.074, 0.030],
        [0.086, -0.022],
        [-0.086, -0.022],
      ],
      0.152,
      0.008,
      0.008,
      2
    ),
    mats.purplePrimary
  );
  toePurpleCap.position.set(0, -0.284, 0.052);
  leg.add(toePurpleCap);

  // Front angular cyan toe light vent recessed cleanly inside dark cavity
  const toeVentFrame = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.024, 0.022), mats.cavityDark);
  toeVentFrame.position.set(0, -0.298, 0.125);
  markDetail(toeVentFrame);
  leg.add(toeVentFrame);

  const toeVentCyan = new THREE.Mesh(new THREE.BoxGeometry(0.080, 0.014, 0.016), mats.cyanGlow);
  toeVentCyan.position.set(0, -0.298, 0.131);
  markDetail(toeVentCyan, `toe_cyan_vent_${side}`);
  leg.add(toeVentCyan);

  const toeHalo = createCharacterLedDiscHalo(0x00e5ff, 0.080, 0.34, `toe_cyan_halo_${side}`);
  toeHalo.position.set(0, -0.298, 0.141);
  leg.add(toeHalo);
  ex.add(toeHalo);

  // Dark graphite lugged sole: center y = -0.326, height = 0.028 => bottom exactly -0.340!
  const soleBase = new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.028, 0.214), mats.graphite);
  soleBase.position.set(0, -0.326, 0.024);
  leg.add(soleBase);

  return { group: leg, exclude: ex };
}

export function buildPrismModel(_charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  const mats = createPrismMaterials();

  const headAssembly = buildHead(mats);
  const torsoAssembly = buildTorso(mats);
  const leftArmAssembly = buildArm(mats, 'left');
  const rightArmAssembly = buildArm(mats, 'right');
  const leftLegAssembly = buildLeg(mats, 'left');
  const rightLegAssembly = buildLeg(mats, 'right');

  finalizeCharacterModel(root, 'prism', [
    headAssembly,
    torsoAssembly,
    leftArmAssembly,
    rightArmAssembly,
    leftLegAssembly,
    rightLegAssembly,
  ]);

  root.userData.prismEnergyMats = {
    cyanGlow: mats.cyanGlow,
    cyanCrystalOuter: mats.cyanCrystalOuter,
    cyanCrystalCore: mats.cyanCrystalCore,
    pinkCrystalOuter: mats.pinkCrystalOuter,
    pinkCrystalCore: mats.pinkCrystalCore,
  };

  return root;
}
