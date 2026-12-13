import * as THREE from 'three';
import { CharacterDef } from '../../game/constants';
import {
  BASE_HEAD_Y,
  BASE_TORSO_Y,
  BASE_ARM_X,
  BASE_ARM_Y,
  BASE_LEG_X,
  BASE_LEG_Y,
  LimbAssembly,
  finalizeCharacterModel,
} from './robotShared';
import { getRobotVisorTexture } from '../textureGenerator';
import { getOutlineMaterial } from '../outlineUtils';
import {
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
} from './characterMaterials';
import {
  getCachedExtrude,
  getCachedSmoothExtrude,
  getCachedLathe,
  getCachedBeveledRing,
  getCachedSphericalArmorPatch,
  getCachedVisorLensGeometry,
  getCachedCurvedBandGeometry,
  getCachedHexPrism,
  getCachedHollowHexBezel,
} from './vektorGeometry';

interface VektorPBRMaterials {
  whitePrimary: THREE.MeshPhysicalMaterial;
  whiteSecondary: THREE.MeshPhysicalMaterial;
  blueArmor: THREE.MeshPhysicalMaterial;
  graphite: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  steelTrim: THREE.MeshStandardMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  cyanCore: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createVektorMaterials(): VektorPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();

  const whitePrimary = new THREE.MeshPhysicalMaterial({
    color: 0xedf2f9,
    metalness: 0.16,
    roughness: 0.26,
    roughnessMap: armorRough,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    clearcoat: 0.56,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.05,
  });

  const whiteSecondary = new THREE.MeshPhysicalMaterial({
    color: 0xdbe3f0,
    metalness: 0.22,
    roughness: 0.32,
    roughnessMap: armorRough,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    clearcoat: 0.38,
    clearcoatRoughness: 0.20,
    envMapIntensity: 0.96,
  });

  const blueArmor = new THREE.MeshPhysicalMaterial({
    color: 0x165ef0,
    metalness: 0.58,
    roughness: 0.22,
    roughnessMap: armorRough,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    clearcoat: 0.62,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.18,
  });

  const graphite = new THREE.MeshStandardMaterial({
    color: 0x1a2436,
    metalness: 0.58,
    roughness: 0.44,
    roughnessMap: carbonRough,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 0.92,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x0b111d,
    metalness: 0.38,
    roughness: 0.58,
    envMapIntensity: 0.55,
  });

  const steelTrim = new THREE.MeshStandardMaterial({
    color: 0xaabbd2,
    metalness: 0.88,
    roughness: 0.20,
    envMapIntensity: 1.24,
  });

  const cyanGlow = new THREE.MeshStandardMaterial({
    color: 0x00f2ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.20,
    roughness: 0.14,
    metalness: 0.06,
    toneMapped: false,
  });

  const cyanCore = new THREE.MeshStandardMaterial({
    color: 0xe6ffff,
    emissive: 0x99fbff,
    emissiveIntensity: 2.85,
    roughness: 0.10,
    metalness: 0.04,
    toneMapped: false,
  });

  const visorTex = getRobotVisorTexture('vektor', 'idle');
  const visorScreen = new THREE.MeshStandardMaterial({
    map: visorTex,
    emissiveMap: visorTex,
    emissive: 0xffffff,
    emissiveIntensity: 3.1,
    color: 0x02040a,
    roughness: 0.58,
    metalness: 0.0,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const visorGlass = createCleanVisorGlassMaterial(0x040d1c);

  return {
    whitePrimary,
    whiteSecondary,
    blueArmor,
    graphite,
    cavityDark,
    steelTrim,
    cyanGlow,
    cyanCore,
    visorScreen,
    visorGlass,
  };
}

function markDetail<T extends THREE.Object3D>(obj: T, name?: string): T {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

function buildHead(mats: VektorPBRMaterials): LimbAssembly {
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark graphite inner cranial structural chassis (strictly recessed inside white dome shells)
  const innerSkull = new THREE.Mesh(
    getCachedLathe(
      'vektor_inner_skull_v2',
      [
        [0.01, -0.168],
        [0.130, -0.162],
        [0.218, -0.102],
        [0.256, 0.008],
        [0.242, 0.112],
        [0.184, 0.194],
        [0.098, 0.238],
        [0.01, 0.248],
      ],
      28
    ),
    mats.graphite
  );
  innerSkull.scale.set(0.96, 1.0, 1.01);
  markDetail(innerSkull, 'head_inner_chassis');
  head.add(innerSkull);

  // Unified outer helmet silhouette outline cropped cleanly at lower cowl rim (no hanging bottom sphere)
  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.66),
    getOutlineMaterial(0x05050b)
  );
  domeOutline.scale.set(0.306 * 1.032, 0.288 * 1.032, 0.318 * 1.032);
  domeOutline.name = 'helmet_silhouette_outline';
  domeOutline.userData.isOutline = true;
  domeOutline.userData.noOutline = true;
  head.add(domeOutline);

  // Recessed black visor bay backing cavity
  const visorBack = new THREE.Mesh(
    getCachedVisorLensGeometry('vektor_visor_back', 0.274, 0.252, 0.294, 0.235, Math.PI * 0.62),
    mats.cavityDark
  );
  visorBack.position.set(0, -0.012, 0.018);
  markDetail(visorBack, 'visor_cavity_back');
  head.add(visorBack);

  // 2. Segmented White Dome Armor Plates (Left Dome, Right Dome, Rear Upper, Rear Lower)
  for (const s of [-1, 1]) {
    const phiA = s > 0 ? 0.105 : -1.48;
    const phiB = s > 0 ? 1.48 : -0.105;
    const upperDomePlate = new THREE.Mesh(
      getCachedSphericalArmorPatch(`dome_upper_v3_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.306,
        ry: 0.288,
        rz: 0.318,
        phiStart: phiA,
        phiEnd: phiB,
        thetaStart: 0.21,
        thetaEnd: 1.545,
        thickness: 0.025,
        bevelInset: 0.010,
        segPhi: 32,
        segTheta: 18,
      }),
      mats.whitePrimary
    );
    markDetail(upperDomePlate, `helmet_dome_${s > 0 ? 'R' : 'L'}`);
    head.add(upperDomePlate);

    // Temporal armor panel connecting dome to circular ear hub (stops before rear cowl seam)
    const sidePhiA = s > 0 ? 1.18 : -1.56;
    const sidePhiB = s > 0 ? 1.56 : -1.18;
    const templePlate = new THREE.Mesh(
      getCachedSphericalArmorPatch(`dome_temple_v3_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.304,
        ry: 0.284,
        rz: 0.314,
        phiStart: sidePhiA,
        phiEnd: sidePhiB,
        thetaStart: -0.22,
        thetaEnd: 0.175,
        thickness: 0.022,
        bevelInset: 0.008,
        segPhi: 16,
        segTheta: 10,
      }),
      mats.whiteSecondary
    );
    markDetail(templePlate, `helmet_temple_${s > 0 ? 'R' : 'L'}`);
    head.add(templePlate);

    // Small dark maintenance seam pill seated cleanly on upper temple curve
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.014, 0.024), mats.cavityDark);
    notch.position.set(s * 0.270, 0.138, 0.078);
    notch.rotation.set(-0.18, s * 0.36, 0);
    markDetail(notch);
    head.add(notch);

    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 8), mats.steelTrim);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(s * 0.282, 0.112, 0.088);
    bolt.rotation.y = -s * 0.35;
    markDetail(bolt);
    head.add(bolt);
  }

  // Rear Upper & Lower Helmet Cowl Plates (clean non-overlapping seams reaching crest channel)
  const rearUpperCowl = new THREE.Mesh(
    getCachedSphericalArmorPatch('dome_rear_upper_v3', {
      rx: 0.306,
      ry: 0.288,
      rz: 0.318,
      phiStart: 1.54,
      phiEnd: Math.PI * 2 - 1.54,
      thetaStart: 0.21,
      thetaEnd: 1.545,
      thickness: 0.025,
      bevelInset: 0.010,
      segPhi: 36,
      segTheta: 18,
    }),
    mats.whiteSecondary
  );
  markDetail(rearUpperCowl, 'helmet_rear_upper');
  head.add(rearUpperCowl);

  const rearLowerCowl = new THREE.Mesh(
    getCachedSphericalArmorPatch('dome_rear_lower_v3', {
      rx: 0.302,
      ry: 0.282,
      rz: 0.314,
      phiStart: 1.62,
      phiEnd: Math.PI * 2 - 1.62,
      thetaStart: -0.52,
      thetaEnd: 0.165,
      thickness: 0.024,
      bevelInset: 0.010,
      segPhi: 32,
      segTheta: 14,
    }),
    mats.whitePrimary
  );
  markDetail(rearLowerCowl, 'helmet_rear_lower');
  head.add(rearLowerCowl);

  // Rear mechanical spine vent recess on back of helmet
  const rearVentBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.032), mats.cavityDark);
  rearVentBox.position.set(0, -0.025, -0.305);
  markDetail(rearVentBox);
  head.add(rearVentBox);

  const rearVentCyan = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.014, 0.012), mats.cyanGlow);
  rearVentCyan.position.set(0, -0.025, -0.318);
  markDetail(rearVentCyan, 'rear_head_light');
  head.add(rearVentCyan);

  // 3. Top Vertical Electric Blue Crest (forward-swept profile) with 3 Glowing Cyan Front Lights
  const crestSocket = new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.044, 0.245), mats.cavityDark);
  crestSocket.position.set(0, 0.264, 0.022);
  crestSocket.rotation.x = 0.08;
  markDetail(crestSocket);
  head.add(crestSocket);

  const crestBody = new THREE.Mesh(
    getCachedExtrude(
      'vektor_head_crest_v2',
      [
        [-0.070, -0.044],
        [0.098, -0.024],
        [0.056, 0.126],
        [-0.034, 0.128],
        [-0.086, 0.028],
      ],
      0.068,
      0.010,
      0.010,
      2
    ),
    mats.blueArmor
  );
  // -PI/2 maps shape +X -> +Z (front), giving sleek backward-raked front slope
  crestBody.rotation.y = -Math.PI / 2;
  crestBody.position.set(0, 0.308, 0.050);
  head.add(crestBody);

  // Recessed dark front panel & 3 proud glowing horizontal cyan slits on sloped front face of crest
  const crestFrontRecess = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.122, 0.018), mats.cavityDark);
  crestFrontRecess.position.set(0, 0.318, 0.126);
  crestFrontRecess.rotation.x = -0.28;
  markDetail(crestFrontRecess);
  head.add(crestFrontRecess);

  for (let i = 0; i < 3; i++) {
    const slitY = 0.278 + i * 0.035;
    const slitZ = 0.149 - i * 0.010;
    const slit = new THREE.Mesh(
      new THREE.BoxGeometry(0.044 - i * 0.004, 0.013, 0.016),
      mats.cyanGlow
    );
    slit.position.set(0, slitY, slitZ);
    slit.rotation.x = -0.28;
    markDetail(slit, `crest_light_${i}`);
    head.add(slit);

    const slitHot = new THREE.Mesh(
      new THREE.BoxGeometry(0.030 - i * 0.003, 0.005, 0.006),
      mats.cyanCore
    );
    slitHot.position.set(0, slitY, slitZ + 0.006);
    slitHot.rotation.x = -0.28;
    markDetail(slitHot);
    head.add(slitHot);
  }
  const crestHalo = createCharacterLedDiscHalo(0x00efff, 0.072, 0.30, 'crest_led_halo');
  crestHalo.position.set(0, 0.313, 0.148);
  crestHalo.rotation.x = -0.28;
  ex.add(crestHalo);
  head.add(crestHalo);

  // 4. Electric Blue Forehead Brow Band + Proud Glowing Cyan Forehead Strips
  const browHeightFn = (u: number) => 0.070 - u * 0.022;
  const browDepthFn = (u: number) => 0.034 - u * 0.008;
  const browYOffFn = (u: number) => -u * u * (3 - 2 * u) * 0.028;

  const browBand = new THREE.Mesh(
    getCachedCurvedBandGeometry(
      'vektor_brow_band_v2',
      0.302,
      0.312,
      Math.PI * 0.64,
      browHeightFn,
      browDepthFn,
      browYOffFn,
      64
    ),
    mats.blueArmor
  );
  browBand.position.set(0, 0.128, 0.012);
  head.add(browBand);

  // Top blue visor brow center peak trim
  const browCenterNotch = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.015, 0.022), mats.cavityDark);
  browCenterNotch.position.set(0, 0.156, 0.324);
  browCenterNotch.rotation.x = -0.25;
  markDetail(browCenterNotch);
  head.add(browCenterNotch);

  // Left & Right Glowing Cyan Forehead Strips conforming cleanly on top of the Brow Band
  for (const s of [-1, 1]) {
    const stripDarkFrame = new THREE.Mesh(
      getCachedCurvedBandGeometry(
        `brow_frame_v2_${s > 0 ? 'R' : 'L'}`,
        0.332,
        0.342,
        Math.PI * 0.145,
        () => 0.024,
        () => 0.010,
        browYOffFn,
        20,
        s * 0.34
      ),
      mats.cavityDark
    );
    stripDarkFrame.position.set(0, 0.128, 0.012);
    markDetail(stripDarkFrame);
    head.add(stripDarkFrame);

    const stripBand = new THREE.Mesh(
      getCachedCurvedBandGeometry(
        `brow_glow_v2_${s > 0 ? 'R' : 'L'}`,
        0.334,
        0.344,
        Math.PI * 0.130,
        () => 0.015,
        () => 0.013,
        browYOffFn,
        20,
        s * 0.34
      ),
      mats.cyanGlow
    );
    stripBand.position.set(0, 0.128, 0.012);
    markDetail(stripBand, `brow_light_${s > 0 ? 'R' : 'L'}`);
    head.add(stripBand);

    const browHalo = createCharacterLedDiscHalo(0x00f2ff, 0.056, 0.26, `brow_halo_${s > 0 ? 'R' : 'L'}`);
    browHalo.position.set(s * 0.118, 0.126, 0.348);
    browHalo.rotation.y = s * 0.34;
    ex.add(browHalo);
    head.add(browHalo);

    // Outer temple brow rivets
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 8), mats.steelTrim);
    rivet.rotation.z = Math.PI / 2;
    rivet.rotation.y = -s * 0.45;
    rivet.position.set(s * 0.258, 0.095, 0.205);
    markDetail(rivet);
    head.add(rivet);
  }

  // 5. Lower Sculpted White Jaw / Chin Mask + Glowing Cheek Vents (2 cyan bars per cheek)
  const jawFrameBand = new THREE.Mesh(
    getCachedCurvedBandGeometry(
      'vektor_jaw_mask_v2',
      0.304,
      0.316,
      Math.PI * 0.72,
      (u) => 0.092 - u * 0.018 + (u < 0.22 ? (0.22 - u) * 0.08 : 0),
      (u) => 0.028,
      (u) => {
        // Rises crisply at center u=0 into chevron chin point, dips under visor sides
        const chevron = Math.max(0, 1 - u / 0.28) * 0.046;
        return -0.156 + chevron + u * u * 0.048;
      }
    ),
    mats.whitePrimary
  );
  jawFrameBand.position.set(0, 0.0, 0.005);
  head.add(jawFrameBand);

  // Crisp center angled chin shield wedge
  const chinWedge = new THREE.Mesh(
    getCachedExtrude(
      'vektor_chin_peak',
      [
        [0, 0.042],
        [0.072, 0.0],
        [0.052, -0.056],
        [0, -0.072],
        [-0.052, -0.056],
        [-0.072, 0.0],
      ],
      0.032,
      0.007,
      0.007,
      2
    ),
    mats.whitePrimary
  );
  chinWedge.position.set(0, -0.138, 0.306);
  chinWedge.rotation.x = 0.22;
  head.add(chinWedge);

  // Lower jaw underside dark cavity base
  const jawUnderBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.12, 0.048, 12),
    mats.graphite
  );
  jawUnderBase.scale.set(1.22, 1.0, 1.15);
  jawUnderBase.position.set(0, -0.178, 0.11);
  markDetail(jawUnderBase);
  head.add(jawUnderBase);

  // Sculpted Side Cheek Frames + 2 Glowing Cyan Cheek Vents Each Side
  for (const s of [-1, 1]) {
    const cheekArmor = new THREE.Mesh(
      getCachedExtrude(
        'vektor_cheek_frame',
        [
          [-0.058, -0.052],
          [0.054, -0.048],
          [0.068, 0.048],
          [0.015, 0.088],
          [-0.048, 0.052],
        ],
        0.026,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.whitePrimary
    );
    cheekArmor.position.set(s * 0.236, -0.078, 0.195);
    cheekArmor.rotation.set(0.18, s * 0.66, -s * 0.12);
    head.add(cheekArmor);

    // Dark recessed cheek vent housing + 2 glowing cyan horizontal slits
    const ventGroup = new THREE.Group();
    ventGroup.position.set(s * 0.236, -0.087, 0.222);
    ventGroup.rotation.set(0.16, s * 0.64, -s * 0.12);

    const ventHousing = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.044, 0.018), mats.cavityDark);
    markDetail(ventHousing);
    ventGroup.add(ventHousing);

    for (let v = 0; v < 2; v++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.050 - v * 0.007, 0.010, 0.012), mats.cyanGlow);
      bar.position.set(-s * v * 0.003, (v === 0 ? 0.010 : -0.010), 0.008);
      markDetail(bar, `cheek_light_${s > 0 ? 'R' : 'L'}_${v}`);
      ventGroup.add(bar);

      const barHot = new THREE.Mesh(new THREE.BoxGeometry(0.038 - v * 0.005, 0.004, 0.005), mats.cyanCore);
      barHot.position.set(-s * v * 0.003, (v === 0 ? 0.010 : -0.010), 0.013);
      markDetail(barHot);
      ventGroup.add(barHot);
    }
    const cheekHalo = createCharacterLedDiscHalo(0x00efff, 0.046, 0.28, `cheek_halo_${s > 0 ? 'R' : 'L'}`);
    cheekHalo.position.set(0, 0, 0.018);
    ex.add(cheekHalo);
    ventGroup.add(cheekHalo);
    head.add(ventGroup);
  }

  // 6. Panoramic Curved OLED Visor Screen + Glossy Convex Dark Glass Lens
  const visorScreen = new THREE.Mesh(
    getCachedVisorLensGeometry('vektor_visor_screen', 0.294, 0.285, 0.324, 0.232, Math.PI * 0.56),
    mats.visorScreen
  );
  visorScreen.name = 'head_screen_mesh';
  visorScreen.position.set(0, -0.012, 0.008);
  visorScreen.renderOrder = 11;
  visorScreen.userData.charId = 'vektor';
  head.add(visorScreen);
  ex.add(visorScreen);

  const visorGlass = new THREE.Mesh(
    getCachedVisorLensGeometry('vektor_visor_glass', 0.300, 0.292, 0.332, 0.240, Math.PI * 0.58),
    mats.visorGlass
  );
  visorGlass.name = 'visor_glass_lens';
  visorGlass.position.set(0, -0.012, 0.012);
  visorGlass.renderOrder = 12;
  markDetail(visorGlass, 'visor_glass_lens');
  head.add(visorGlass);
  ex.add(visorGlass);

  // 7. Symmetric Circular Ear Communication Hubs + 3 Pairs of 3D Wing Stabilizer Fins
  const finUpperPts: Array<[number, number]> = [
    [-0.036, -0.01],
    [0.044, 0.0],
    [0.072, 0.242],
    [0.046, 0.282],
    [-0.016, 0.278],
    [-0.052, 0.118],
  ];
  const finMidPts: Array<[number, number]> = [
    [-0.028, -0.01],
    [0.040, 0.0],
    [0.058, 0.222],
    [-0.014, 0.206],
    [-0.042, 0.08],
  ];
  const finLowPts: Array<[number, number]> = [
    [-0.026, -0.01],
    [0.034, 0.0],
    [0.050, 0.196],
    [-0.012, 0.174],
    [-0.038, 0.07],
  ];

  for (const s of [-1, 1]) {
    const earSide = new THREE.Group();
    earSide.name = s < 0 ? 'leftEar_mount' : 'rightEar_mount';
    earSide.position.set(s * 0.295, 0.006, -0.015);

    // Inner graphite socket drum
    const earSocket = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.106, 0.052, 24), mats.graphite);
    earSocket.rotation.z = Math.PI / 2;
    earSide.add(earSocket);

    // Outer thick beveled Electric Blue ring
    const earBlueRing = new THREE.Mesh(
      getCachedBeveledRing('ear_blue_ring', 0.072, 0.108, 0.038, 0.006, 36),
      mats.blueArmor
    );
    earBlueRing.rotation.z = Math.PI / 2;
    earBlueRing.position.x = s * 0.022;
    earSide.add(earBlueRing);

    // Dark recessed interior dish
    const earInnerDish = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.018, 24), mats.cavityDark);
    earInnerDish.rotation.z = Math.PI / 2;
    earInnerDish.position.x = s * 0.027;
    markDetail(earInnerDish);
    earSide.add(earInnerDish);

    // Glowing Cyan outer energy ring + crisp cyan inner ring + dark center cap
    const earCyanRing = new THREE.Mesh(
      getCachedBeveledRing('ear_cyan_ring_v3', 0.055, 0.070, 0.012, 0.002, 36),
      mats.cyanGlow
    );
    earCyanRing.rotation.z = Math.PI / 2;
    earCyanRing.position.x = s * 0.034;
    markDetail(earCyanRing, `ear_ring_light_${s > 0 ? 'R' : 'L'}`);
    earSide.add(earCyanRing);

    const earInnerCyanRing = new THREE.Mesh(
      getCachedBeveledRing('ear_cyan_inner_ring_v2', 0.019, 0.028, 0.010, 0.002, 28),
      mats.cyanGlow
    );
    earInnerCyanRing.rotation.z = Math.PI / 2;
    earInnerCyanRing.position.x = s * 0.036;
    markDetail(earInnerCyanRing, `ear_core_light_${s > 0 ? 'R' : 'L'}`);
    earSide.add(earInnerCyanRing);

    const earCenterCap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 16), mats.cavityDark);
    earCenterCap.rotation.z = Math.PI / 2;
    earCenterCap.position.x = s * 0.036;
    markDetail(earCenterCap);
    earSide.add(earCenterCap);

    const earHalo = createCharacterLedDiscHalo(0x00f2ff, 0.095, 0.36, `ear_halo_${s > 0 ? 'R' : 'L'}`);
    earHalo.rotation.y = s * (Math.PI / 2);
    earHalo.position.x = s * 0.044;
    ex.add(earHalo);
    earSide.add(earHalo);

    // Thin mechanical cross-spokes recessed strictly between inner & outer cyan rings
    for (let sp = 0; sp < 4; sp++) {
      const ang = (sp * Math.PI) / 2 + Math.PI / 4;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.007), mats.graphite);
      spoke.position.set(s * 0.032, Math.sin(ang) * 0.042, Math.cos(ang) * 0.042);
      spoke.rotation.x = ang;
      markDetail(spoke);
      earSide.add(spoke);
    }

    // Rear-Side Mechanical Bracket holding the 3 Wing Stabilizer Blades
    const wingCluster = new THREE.Group();
    wingCluster.position.set(s * 0.012, 0.04, -0.056);
    wingCluster.rotation.y = -s * 0.22;

    const hingeBase = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.135, 0.064), mats.graphite);
    hingeBase.position.set(s * 0.006, 0.01, -0.018);
    markDetail(hingeBase);
    wingCluster.add(hingeBase);

    // 1. Tall Upper Primary White Fin
    const fin1Group = new THREE.Group();
    fin1Group.position.set(s * 0.018, 0.085, 0.0);
    fin1Group.rotation.set(-0.20, -s * 0.08, -s * 0.46);

    const fin1Blade = new THREE.Mesh(
      getCachedExtrude('vektor_fin_upper_v3', finUpperPts, 0.022, 0.006, 0.006, 2, s < 0),
      mats.whitePrimary
    );
    fin1Blade.position.set(0, 0.135, 0);
    fin1Group.add(fin1Blade);

    // Base dark hinge vent notch on upper fin
    const fin1Vent = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.034, 0.028), mats.cavityDark);
    fin1Vent.position.set(-s * 0.012, 0.064, 0);
    markDetail(fin1Vent);
    fin1Group.add(fin1Vent);
    wingCluster.add(fin1Group);

    // 2. Middle Tapered White Fin + Prominent Glowing Cyan Front/Inner Energy Core
    const fin2Group = new THREE.Group();
    fin2Group.position.set(s * 0.036, 0.024, -0.014);
    fin2Group.rotation.set(-0.24, -s * 0.10, -s * 0.88);

    const fin2Blade = new THREE.Mesh(
      getCachedExtrude('vektor_fin_mid_v3', finMidPts, 0.018, 0.005, 0.005, 2, s < 0),
      mats.whitePrimary
    );
    fin2Blade.position.set(0, 0.105, 0);
    fin2Group.add(fin2Blade);

    const fin2Glow = new THREE.Mesh(
      getCachedExtrude(
        'vektor_fin_mid_glow_v3',
        [
          [-0.018, 0.006],
          [0.026, 0.012],
          [0.032, 0.158],
          [-0.012, 0.122],
        ],
        0.028,
        0.002,
        0.002,
        1,
        s < 0
      ),
      mats.cyanGlow
    );
    fin2Glow.position.set(s * 0.006, 0.095, 0.001);
    markDetail(fin2Glow, `wing_mid_light_${s > 0 ? 'R' : 'L'}`);
    fin2Group.add(fin2Glow);

    const fin2Halo = createCharacterLedDiscHalo(0x00f2ff, 0.072, 0.30, `wing_mid_halo_${s > 0 ? 'R' : 'L'}`);
    fin2Halo.position.set(s * 0.010, 0.145, 0.014);
    ex.add(fin2Halo);
    fin2Group.add(fin2Halo);
    wingCluster.add(fin2Group);

    // 3. Lower Swept White Fin + Prominent Glowing Cyan Front/Inner Energy Core
    const fin3Group = new THREE.Group();
    fin3Group.position.set(s * 0.032, -0.038, -0.026);
    fin3Group.rotation.set(-0.28, -s * 0.14, -s * 1.20);

    const fin3Blade = new THREE.Mesh(
      getCachedExtrude('vektor_fin_low_v3', finLowPts, 0.016, 0.005, 0.005, 2, s < 0),
      mats.whiteSecondary
    );
    fin3Blade.position.set(0, 0.092, 0);
    fin3Group.add(fin3Blade);

    const fin3Glow = new THREE.Mesh(
      getCachedExtrude(
        'vektor_fin_low_glow_v3',
        [
          [-0.016, 0.006],
          [0.024, 0.012],
          [0.030, 0.146],
          [-0.010, 0.108],
        ],
        0.026,
        0.002,
        0.002,
        1,
        s < 0
      ),
      mats.cyanGlow
    );
    fin3Glow.position.set(s * 0.006, 0.086, 0.001);
    markDetail(fin3Glow, `wing_low_light_${s > 0 ? 'R' : 'L'}`);
    fin3Group.add(fin3Glow);

    const fin3Halo = createCharacterLedDiscHalo(0x00f2ff, 0.068, 0.28, `wing_low_halo_${s > 0 ? 'R' : 'L'}`);
    fin3Halo.position.set(s * 0.010, 0.132, 0.014);
    ex.add(fin3Halo);
    fin3Group.add(fin3Halo);
    wingCluster.add(fin3Group);

    earSide.add(wingCluster);
    head.add(earSide);
  }

  return { group: head, exclude: ex };
}

function buildTorso(mats: VektorPBRMaterials): LimbAssembly {
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Internal Dark Graphite Thoracic Core + Ribbed Neck Column
  const neckCollar = new THREE.Mesh(
    getCachedLathe(
      'vektor_neck',
      [
        [0.01, 0.14],
        [0.125, 0.14],
        [0.108, 0.18],
        [0.102, 0.22],
        [0.115, 0.25],
        [0.01, 0.25],
      ],
      18
    ),
    mats.graphite
  );
  markDetail(neckCollar, 'neck_collar');
  torso.add(neckCollar);

  const innerSpine = new THREE.Mesh(
    getCachedLathe(
      'vektor_inner_torso_core',
      [
        [0.01, -0.175],
        [0.128, -0.165],
        [0.116, -0.095],
        [0.128, -0.02],
        [0.182, 0.065],
        [0.172, 0.135],
        [0.11, 0.155],
        [0.01, 0.155],
      ],
      16
    ),
    mats.graphite
  );
  innerSpine.scale.set(1.06, 1.0, 0.78);
  markDetail(innerSpine, 'torso_inner_core');
  torso.add(innerSpine);

  // 2. Upper Electric Blue Armored Collar / Yoke
  const blueCollarFront = new THREE.Mesh(
    getCachedExtrude(
      'vektor_blue_yoke',
      [
        [-0.195, 0.042],
        [-0.072, 0.012],
        [0.0, 0.024],
        [0.072, 0.012],
        [0.195, 0.042],
        [0.182, 0.105],
        [0.088, 0.115],
        [0.048, 0.072],
        [-0.048, 0.072],
        [-0.088, 0.115],
        [-0.182, 0.105],
      ],
      0.205,
      0.010,
      0.010,
      2
    ),
    mats.blueArmor
  );
  blueCollarFront.position.set(0, 0.088, 0.008);
  torso.add(blueCollarFront);

  // 3. Sculpted Segmented White Pectoral Armor Plates (Flanking the Hex Core)
  for (const s of [-1, 1]) {
    const chestPlate = new THREE.Mesh(
      getCachedExtrude(
        'vektor_chest_pec_v2',
        [
          [0.036, -0.068],
          [0.146, -0.032],
          [0.184, 0.034],
          [0.152, 0.072],
          [0.048, 0.062],
          [0.028, 0.008],
        ],
        0.132,
        0.010,
        0.010,
        2,
        s < 0
      ),
      mats.whitePrimary
    );
    chestPlate.position.set(s * 0.108, 0.030, 0.078);
    chestPlate.rotation.set(0.06, s * 0.24, 0);
    torso.add(chestPlate);

    // Side dark recessed flank vent
    const sideVent = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.046, 0.055), mats.cavityDark);
    sideVent.position.set(s * 0.195, 0.036, 0.012);
    markDetail(sideVent);
    torso.add(sideVent);

    // Upper clavicle pin bolt
    const chestBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.016, 8), mats.steelTrim);
    chestBolt.rotation.x = Math.PI / 2;
    chestBolt.position.set(s * 0.115, 0.102, 0.122);
    markDetail(chestBolt);
    torso.add(chestBolt);
  }

  // Sculpted White Back Armor Cowl + Dual Compact Booster Nozzles
  const backArmor = new THREE.Mesh(
    getCachedExtrude(
      'vektor_back_cowl',
      [
        [-0.145, -0.068],
        [0.145, -0.068],
        [0.185, 0.042],
        [0.132, 0.118],
        [-0.132, 0.118],
        [-0.185, 0.042],
      ],
      0.068,
      0.010,
      0.010,
      2
    ),
    mats.whiteSecondary
  );
  backArmor.position.set(0, 0.044, -0.102);
  torso.add(backArmor);

  for (const s of [-1, 1]) {
    const boosterShell = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.088, 12), mats.blueArmor);
    boosterShell.position.set(s * 0.082, 0.048, -0.148);
    boosterShell.rotation.set(0.32, 0, -s * 0.16);
    torso.add(boosterShell);

    const thrusterRim = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.018, 12), mats.graphite);
    thrusterRim.position.set(s * 0.088, 0.006, -0.162);
    thrusterRim.rotation.set(0.32, 0, -s * 0.16);
    markDetail(thrusterRim);
    torso.add(thrusterRim);

    const thrusterGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12), mats.cyanGlow);
    thrusterGlow.position.set(s * 0.090, 0.000, -0.165);
    thrusterGlow.rotation.set(0.32, 0, -s * 0.16);
    markDetail(thrusterGlow, `back_thruster_light_${s > 0 ? 'R' : 'L'}`);
    torso.add(thrusterGlow);
  }

  // 4. Protruding Hexagonal Chest Energy Core
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.042, 0.148);

  const hexSocket = new THREE.Mesh(
    getCachedHexPrism('vektor_core_socket', 0.086, 0.028, 0.003),
    mats.cavityDark
  );
  markDetail(hexSocket);
  coreGroup.add(hexSocket);

  const hexBlueBezel = new THREE.Mesh(
    getCachedHollowHexBezel('vektor_core_blue_bezel', 0.082, 0.056, 0.030, 0.005),
    mats.blueArmor
  );
  hexBlueBezel.position.z = 0.014;
  coreGroup.add(hexBlueBezel);

  // Subtle metallic collar lock tabs seated cleanly around inner hex bezel
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.010, 0.012), mats.steelTrim);
    tab.position.set(Math.cos(a) * 0.060, Math.sin(a) * 0.060, 0.024);
    tab.rotation.z = a;
    markDetail(tab);
    coreGroup.add(tab);
  }

  const hexCrystalOuter = new THREE.Mesh(
    getCachedHexPrism('vektor_core_crystal_outer_v3', 0.055, 0.022, 0.004),
    mats.cyanGlow
  );
  hexCrystalOuter.position.z = 0.021;
  markDetail(hexCrystalOuter, 'chest_core_light');
  coreGroup.add(hexCrystalOuter);

  const hexCrystalCenter = new THREE.Mesh(
    getCachedHexPrism('vektor_core_crystal_inner_v3', 0.024, 0.026, 0.005),
    mats.cyanCore
  );
  hexCrystalCenter.position.z = 0.024;
  markDetail(hexCrystalCenter, 'chest_core_glow');
  coreGroup.add(hexCrystalCenter);

  const chestCoreHalo = createCharacterLedOrbHalo(0x00f6ff, 0.132, 0.44, 'chest_core_halo');
  chestCoreHalo.position.z = 0.036;
  ex.add(chestCoreHalo);
  coreGroup.add(chestCoreHalo);

  torso.add(coreGroup);

  // 5. Tapered Dark Graphite Abdomen with 2 Unobstructed Cyan Glowing Rib Vents per Side
  for (const s of [-1, 1]) {
    for (let r = 0; r < 2; r++) {
      const ribY = -0.048 - r * 0.028;
      const ribBar = new THREE.Mesh(new THREE.BoxGeometry(0.060 - r * 0.008, 0.013, 0.026), mats.cyanGlow);
      ribBar.position.set(s * 0.082, ribY, 0.104 - r * 0.006);
      ribBar.rotation.set(0.06, s * 0.50, -s * 0.14);
      markDetail(ribBar, `abdomen_rib_light_${s > 0 ? 'R' : 'L'}_${r}`);
      torso.add(ribBar);
    }
    const ribHalo = createCharacterLedDiscHalo(0x00f0ff, 0.054, 0.30, `rib_halo_${s > 0 ? 'R' : 'L'}`);
    ribHalo.position.set(s * 0.090, -0.060, 0.118);
    ribHalo.rotation.y = s * 0.50;
    ex.add(ribHalo);
    torso.add(ribHalo);
  }

  // 6. Waist Girdle, Electric Blue Front Codpiece, White Hip Skirts & Rear Stabilizer Fins
  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.132, 0.125, 0.036, 12),
    mats.graphite
  );
  waistBelt.scale.set(1.08, 1.0, 0.86);
  waistBelt.position.set(0, -0.118, 0);
  markDetail(waistBelt);
  torso.add(waistBelt);

  const codpiece = new THREE.Mesh(
    getCachedExtrude(
      'vektor_codpiece',
      [
        [-0.064, 0.038],
        [0.064, 0.038],
        [0.050, -0.042],
        [0.022, -0.068],
        [-0.022, -0.068],
        [-0.050, -0.042],
      ],
      0.098,
      0.008,
      0.008,
      2
    ),
    mats.blueArmor
  );
  codpiece.position.set(0, -0.146, 0.062);
  torso.add(codpiece);

  for (const s of [-1, 1]) {
    // Angled White Side Hip Skirt Armor
    const hipSkirt = new THREE.Mesh(
      getCachedExtrude(
        'vektor_hip_skirt',
        [
          [-0.044, 0.032],
          [0.052, 0.026],
          [0.064, -0.026],
          [-0.024, -0.038],
        ],
        0.095,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.whitePrimary
    );
    hipSkirt.position.set(s * 0.112, -0.128, 0.014);
    hipSkirt.rotation.set(0, s * 0.25, -s * 0.24);
    torso.add(hipSkirt);

    // Subtle swept rear hip winglet visible cleanly from side & back
    const rearHipFin = new THREE.Mesh(
      getCachedExtrude(
        'vektor_rear_hip_fin',
        [
          [0, 0.026],
          [0.075, -0.015],
          [0.048, -0.042],
          [-0.012, -0.018],
        ],
        0.022,
        0.004,
        0.004,
        1
      ),
      mats.blueArmor
    );
    rearHipFin.rotation.y = Math.PI / 2 - s * 0.25;
    rearHipFin.position.set(s * 0.118, -0.148, -0.092);
    torso.add(rearHipFin);
  }

  return { group: torso, exclude: ex };
}

function buildArm(mats: VektorPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const arm = new THREE.Group();
  arm.name = side === 'left' ? 'leftArm' : 'rightArm';
  const sign = side === 'left' ? -1 : 1;
  arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Shoulder Ball Joint
  const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 12), mats.graphite);
  markDetail(shoulderBall, 'shoulder_joint');
  arm.add(shoulderBall);

  // 2. Sculpted Angular Swept Wing-Pauldron with Hollowed Underside Cyan Thruster + Front Louvers
  const pauldron = new THREE.Group();
  pauldron.position.set(sign * 0.034, 0.038, 0);

  // Main angled white shoulder shield
  const pauldronShell = new THREE.Mesh(
    getCachedExtrude(
      'vektor_pauldron_shell',
      [
        [-0.042, -0.032],
        [0.068, -0.024],
        [0.156, 0.048],
        [0.132, 0.088],
        [0.018, 0.078],
        [-0.048, 0.028],
      ],
      0.134,
      0.009,
      0.009,
      2,
      sign < 0
    ),
    mats.whitePrimary
  );
  pauldronShell.position.set(sign * 0.048, 0.022, 0);
  pauldron.add(pauldronShell);

  // Electric blue inner shoulder hinge ridge
  const pauldronBlueTrim = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.026, 0.128), mats.blueArmor);
  pauldronBlueTrim.position.set(sign * 0.015, 0.064, 0);
  pauldronBlueTrim.rotation.z = sign * 0.24;
  pauldron.add(pauldronBlueTrim);

  // Front angled louvered vent panel on pauldron
  const frontVentBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.034, 0.022), mats.cavityDark);
  frontVentBase.position.set(sign * 0.038, 0.012, 0.068);
  frontVentBase.rotation.set(0.12, sign * 0.18, -sign * 0.16);
  markDetail(frontVentBase);
  pauldron.add(frontVentBase);

  for (let l = -1; l <= 1; l++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.005, 0.008), mats.steelTrim);
    slat.position.set(sign * 0.038, 0.012 + l * 0.009, 0.078);
    slat.rotation.set(0.12, sign * 0.18, -sign * 0.16);
    markDetail(slat);
    pauldron.add(slat);
  }

  // Hollowed underside outer wing-tip intake bay with glowing Cyan emitter
  const intakeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.046, 0.094), mats.cavityDark);
  intakeHousing.position.set(sign * 0.118, 0.012, 0.004);
  intakeHousing.rotation.z = -sign * 0.36;
  markDetail(intakeHousing);
  pauldron.add(intakeHousing);

  const intakeCyan = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.030, 0.072), mats.cyanGlow);
  intakeCyan.position.set(sign * 0.130, 0.008, 0.008);
  intakeCyan.rotation.z = -sign * 0.36;
  markDetail(intakeCyan, `pauldron_light_${side}`);
  pauldron.add(intakeCyan);

  const intakeHalo = createCharacterLedOrbHalo(0x00f2ff, 0.068, 0.32, `pauldron_halo_${side}`);
  intakeHalo.position.set(sign * 0.138, 0.006, 0.010);
  ex.add(intakeHalo);
  pauldron.add(intakeHalo);

  arm.add(pauldron);

  // 3. Dark Graphite Upper Arm + Blue Bicep Trim + Mechanical Elbow Joint
  const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.045, 0.095, 12), mats.graphite);
  bicep.position.set(0, -0.072, 0);
  markDetail(bicep);
  arm.add(bicep);

  const bicepCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.050, 0.032, 12), mats.blueArmor);
  bicepCuff.position.set(0, -0.096, 0);
  markDetail(bicepCuff);
  arm.add(bicepCuff);

  const elbowDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.084, 12), mats.graphite);
  elbowDrum.rotation.z = Math.PI / 2;
  elbowDrum.position.set(0, -0.132, 0);
  markDetail(elbowDrum);
  arm.add(elbowDrum);

  const elbowPin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.092, 10), mats.steelTrim);
  elbowPin.rotation.z = Math.PI / 2;
  elbowPin.position.set(0, -0.132, 0);
  markDetail(elbowPin);
  arm.add(elbowPin);

  // 4. Chunky Beveled White Forearm Gauntlet + Outer Electric Blue Shield + Cyan Wrist Lights
  const forearm = new THREE.Group();
  forearm.position.set(0, -0.205, 0.005);

  const forearmShell = new THREE.Mesh(
    getCachedLathe(
      'vektor_forearm_shell_v2',
      [
        [0.01, -0.068],
        [0.062, -0.066],
        [0.076, -0.048],
        [0.078, 0.046],
        [0.064, 0.064],
        [0.01, 0.066],
      ],
      24
    ),
    mats.whitePrimary
  );
  forearmShell.scale.set(1.04, 1.0, 0.96);
  forearm.add(forearmShell);

  // Wrist collar rim + Glowing Cyan wrist ring seam
  const wristCyanRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.014, 24),
    mats.cyanGlow
  );
  wristCyanRing.position.set(0, -0.056, 0);
  markDetail(wristCyanRing, `wrist_light_${side}`);
  forearm.add(wristCyanRing);

  const wristCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.062, 0.018, 24),
    mats.whiteSecondary
  );
  wristCollar.position.set(0, -0.070, 0);
  markDetail(wristCollar);
  forearm.add(wristCollar);

  // Refined 3-slat horizontal cooling louver on front of forearm
  const sideSlotHousing = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.024), mats.cavityDark);
  sideSlotHousing.position.set(0, 0.008, 0.068);
  markDetail(sideSlotHousing);
  forearm.add(sideSlotHousing);

  for (let l = -1; l <= 1; l++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.005, 0.010), mats.steelTrim);
    slat.position.set(0, 0.008 + l * 0.010, 0.076);
    markDetail(slat);
    forearm.add(slat);
  }

  // Beveled Electric Blue Outer Gauntlet Shield Plate + Cyan Emitter Strip
  const blueCuffPlate = new THREE.Mesh(
    getCachedExtrude(
      'vektor_forearm_blue_plate',
      [
        [-0.028, -0.058],
        [0.024, -0.052],
        [0.034, 0.032],
        [0.016, 0.068],
        [-0.024, 0.056],
      ],
      0.094,
      0.007,
      0.007,
      2,
      sign < 0
    ),
    mats.blueArmor
  );
  blueCuffPlate.position.set(sign * 0.068, 0.008, 0);
  forearm.add(blueCuffPlate);

  const cuffLightHousing = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.068), mats.cavityDark);
  cuffLightHousing.position.set(sign * 0.088, -0.028, 0);
  markDetail(cuffLightHousing);
  forearm.add(cuffLightHousing);

  const cuffCyanStrip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.056), mats.cyanGlow);
  cuffCyanStrip.position.set(sign * 0.096, -0.028, 0);
  markDetail(cuffCyanStrip, `forearm_light_${side}`);
  forearm.add(cuffCyanStrip);

  const cuffHalo = createCharacterLedDiscHalo(0x00f2ff, 0.052, 0.30, `forearm_halo_${side}`);
  cuffHalo.position.set(sign * 0.104, -0.028, 0);
  cuffHalo.rotation.y = sign * (Math.PI / 2);
  ex.add(cuffHalo);
  forearm.add(cuffHalo);

  arm.add(forearm);

  // 5. Articulated 5-Finger Robotic Hand (Palm + Blue Knuckle Plate + 4 Curled Fingers + Thumb)
  const hand = new THREE.Group();
  hand.position.set(0, -0.308, 0.008);

  const palm = new THREE.Mesh(
    getCachedExtrude(
      'vektor_palm',
      [
        [-0.044, -0.036],
        [0.044, -0.036],
        [0.050, 0.024],
        [0.036, 0.040],
        [-0.036, 0.040],
        [-0.050, 0.024],
      ],
      0.068,
      0.006,
      0.006,
      2
    ),
    mats.graphite
  );
  markDetail(palm);
  hand.add(palm);

  // Protective Electric Blue Dorsal Hand Plate + Knuckle Bar
  const dorsalHandPlate = new THREE.Mesh(
    getCachedExtrude(
      'vektor_hand_blue_plate',
      [
        [-0.042, -0.024],
        [0.042, -0.024],
        [0.046, 0.024],
        [0.028, 0.036],
        [-0.028, 0.036],
        [-0.046, 0.024],
      ],
      0.038,
      0.006,
      0.006,
      2
    ),
    mats.blueArmor
  );
  dorsalHandPlate.position.set(sign * 0.024, 0.004, 0.002);
  dorsalHandPlate.rotation.y = sign * (Math.PI * 0.5);
  hand.add(dorsalHandPlate);

  // 4 individually articulated 2-segment fingers along outer-to-inner palm
  // Palm faces inward (-sign along X), thumb sits forward (+Z)
  const fingerZOffsets = [0.030, 0.010, -0.010, -0.029];
  const fingerScales = [0.95, 1.04, 0.98, 0.84];
  for (let f = 0; f < 4; f++) {
    const fScale = fingerScales[f];
    const fingerGroup = new THREE.Group();
    fingerGroup.position.set(sign * 0.020, -0.036, fingerZOffsets[f]);

    const prox = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.032 * fScale, 0.017),
      mats.graphite
    );
    prox.position.set(0, -0.012 * fScale, 0);
    prox.rotation.z = -sign * 0.36;
    markDetail(prox);
    fingerGroup.add(prox);

    const jointKnuckle = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 6), mats.steelTrim);
    jointKnuckle.position.set(-sign * 0.008, -0.026 * fScale, 0);
    markDetail(jointKnuckle);
    fingerGroup.add(jointKnuckle);

    const dist = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.028 * fScale, 0.015),
      mats.cavityDark
    );
    dist.position.set(-sign * 0.018, -0.034 * fScale, 0);
    dist.rotation.z = -sign * 1.15;
    markDetail(dist);
    fingerGroup.add(dist);

    hand.add(fingerGroup);
  }

  // 2-Segment Articulated Thumb opposing fingers at front-inner corner
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-sign * 0.030, -0.008, 0.038);
  thumbGroup.rotation.set(0.28, -sign * 0.35, sign * 0.42);

  const thumbBase = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.030, 0.022), mats.graphite);
  thumbBase.position.set(0, -0.014, 0);
  markDetail(thumbBase);
  thumbGroup.add(thumbBase);

  const thumbTip = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.024, 0.019), mats.cavityDark);
  thumbTip.position.set(sign * 0.008, -0.034, 0.006);
  thumbTip.rotation.z = -sign * 0.55;
  markDetail(thumbTip);
  thumbGroup.add(thumbTip);

  hand.add(thumbGroup);
  arm.add(hand);

  return { group: arm, exclude: ex };
}

function buildLeg(mats: VektorPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const leg = new THREE.Group();
  leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
  const sign = side === 'left' ? -1 : 1;
  leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // Slight heroic A-stance outward flare while keeping sole bottom flush at y = -0.340
  const footOutX = sign * 0.020;

  // 1. Dark Graphite Hip Ball + Inner Thigh Strut
  const hipBall = new THREE.Mesh(new THREE.SphereGeometry(0.060, 12, 10), mats.graphite);
  markDetail(hipBall, 'hip_joint');
  leg.add(hipBall);

  const innerThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.11, 12), mats.graphite);
  innerThigh.position.set(footOutX * 0.35, -0.045, 0);
  innerThigh.rotation.z = -sign * 0.08;
  markDetail(innerThigh);
  leg.add(innerThigh);

  // 2. Sculpted White Thigh Wrap Armor + Electric Blue Front Insert Plate
  const thighArmor = new THREE.Mesh(
    getCachedExtrude(
      'vektor_thigh_armor_v2',
      [
        [-0.062, -0.040],
        [0.062, -0.040],
        [0.068, 0.040],
        [-0.068, 0.040],
      ],
      0.105,
      0.008,
      0.008,
      2
    ),
    mats.whitePrimary
  );
  thighArmor.position.set(footOutX * 0.42, -0.032, 0.008);
  thighArmor.rotation.z = -sign * 0.08;
  leg.add(thighArmor);

  const thighBlueInsert = new THREE.Mesh(
    getCachedExtrude(
      'vektor_thigh_blue_v2',
      [
        [-0.036, -0.030],
        [0.036, -0.030],
        [0.042, 0.028],
        [-0.042, 0.028],
      ],
      0.024,
      0.005,
      0.005,
      2
    ),
    mats.blueArmor
  );
  thighBlueInsert.position.set(footOutX * 0.45, -0.032, 0.064);
  thighBlueInsert.rotation.z = -sign * 0.08;
  leg.add(thighBlueInsert);

  // 3. Exposed Mechanical Knee Cylinder + Angular Blue Knee Guard + Cyan Under-Knee Light
  const kneeJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.118, 14), mats.graphite);
  kneeJoint.rotation.z = Math.PI / 2;
  kneeJoint.position.set(footOutX * 0.65, -0.102, 0);
  markDetail(kneeJoint);
  leg.add(kneeJoint);

  const kneeCapPins = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.128, 10), mats.steelTrim);
  kneeCapPins.rotation.z = Math.PI / 2;
  kneeCapPins.position.set(footOutX * 0.65, -0.102, 0);
  markDetail(kneeCapPins);
  leg.add(kneeCapPins);

  const kneeShield = new THREE.Mesh(
    getCachedExtrude(
      'vektor_knee_shield_v2',
      [
        [-0.042, -0.038],
        [0.042, -0.038],
        [0.052, 0.024],
        [0.024, 0.052],
        [-0.024, 0.052],
        [-0.052, 0.024],
      ],
      0.034,
      0.008,
      0.008,
      2
    ),
    mats.blueArmor
  );
  kneeShield.position.set(footOutX * 0.68, -0.086, 0.072);
  kneeShield.rotation.x = -0.14;
  leg.add(kneeShield);

  // Horizontal Glowing Cyan Light Bar tucked crisply beneath knee shield
  const kneeLightBox = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.022, 0.028), mats.cavityDark);
  kneeLightBox.position.set(footOutX * 0.72, -0.134, 0.078);
  markDetail(kneeLightBox);
  leg.add(kneeLightBox);

  const kneeLightCyan = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.018), mats.cyanGlow);
  kneeLightCyan.position.set(footOutX * 0.72, -0.134, 0.090);
  markDetail(kneeLightCyan, `knee_light_${side}`);
  leg.add(kneeLightCyan);

  const kneeHalo = createCharacterLedDiscHalo(0x00f2ff, 0.054, 0.34, `knee_halo_${side}`);
  kneeHalo.position.set(footOutX * 0.72, -0.134, 0.102);
  ex.add(kneeHalo);
  leg.add(kneeHalo);

  // 4. Flared Chunky White Lower Shin / Calf Greaves + Outer Ankle Core Pod
  const shinGreave = new THREE.Mesh(
    getCachedLathe(
      'vektor_shin_greave_v2',
      [
        [0.01, -0.072],
        [0.096, -0.070],
        [0.106, -0.052],
        [0.088, 0.022],
        [0.066, 0.068],
        [0.01, 0.070],
      ],
      24
    ),
    mats.whitePrimary
  );
  shinGreave.scale.set(1.06, 1.0, 1.04);
  shinGreave.position.set(footOutX * 0.85, -0.195, 0.002);
  leg.add(shinGreave);

  // Front sculpted shin ridge plate
  const shinFrontPlate = new THREE.Mesh(
    getCachedExtrude(
      'vektor_shin_front',
      [
        [-0.044, -0.056],
        [0.044, -0.056],
        [0.036, 0.048],
        [-0.036, 0.048],
      ],
      0.028,
      0.006,
      0.006,
      2
    ),
    mats.whiteSecondary
  );
  shinFrontPlate.position.set(footOutX * 0.85, -0.198, 0.074);
  shinFrontPlate.rotation.x = -0.14;
  leg.add(shinFrontPlate);

  // Outer calf recessed vent detail
  const calfVent = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.044, 0.038), mats.cavityDark);
  calfVent.position.set(footOutX * 0.85 + sign * 0.068, -0.178, -0.010);
  markDetail(calfVent);
  leg.add(calfVent);

  // Outer Circular Ankle Energy Pod (Graphite housing + Blue ring + Cyan glowing circle + Center hub)
  const anklePod = new THREE.Group();
  anklePod.position.set(footOutX + sign * 0.096, -0.258, -0.008);

  const ankleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.026, 16), mats.graphite);
  ankleBase.rotation.z = Math.PI / 2;
  markDetail(ankleBase);
  anklePod.add(ankleBase);

  const ankleBlueRing = new THREE.Mesh(
    getCachedBeveledRing('ankle_blue_ring', 0.030, 0.046, 0.018, 0.003, 20),
    mats.blueArmor
  );
  ankleBlueRing.rotation.z = Math.PI / 2;
  ankleBlueRing.position.x = sign * 0.008;
  markDetail(ankleBlueRing);
  anklePod.add(ankleBlueRing);

  const ankleCyanRing = new THREE.Mesh(
    getCachedBeveledRing('ankle_cyan_ring', 0.018, 0.028, 0.010, 0.002, 20),
    mats.cyanGlow
  );
  ankleCyanRing.rotation.z = Math.PI / 2;
  ankleCyanRing.position.x = sign * 0.014;
  markDetail(ankleCyanRing, `ankle_ring_light_${side}`);
  anklePod.add(ankleCyanRing);

  const ankleCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.012, 12), mats.cyanCore);
  ankleCenter.rotation.z = Math.PI / 2;
  ankleCenter.position.x = sign * 0.016;
  markDetail(ankleCenter, `ankle_core_light_${side}`);
  anklePod.add(ankleCenter);

  const ankleHalo = createCharacterLedDiscHalo(0x00f2ff, 0.056, 0.34, `ankle_halo_${side}`);
  ankleHalo.rotation.y = sign * (Math.PI / 2);
  ankleHalo.position.x = sign * 0.023;
  ex.add(ankleHalo);
  anklePod.add(ankleHalo);

  leg.add(anklePod);

  // 5. Heavy Grounded Wide Robot Boot (Sole bottom flush at local y = -0.340)
  const boot = new THREE.Group();
  boot.position.set(footOutX, -0.294, 0.036);

  // Thick dark graphite treaded sole: height 0.032, centered at y = -0.030 -> bottom at -0.046 -> leg y = -0.294 - 0.046 = -0.340!
  const sole = new THREE.Mesh(
    getCachedExtrude(
      'vektor_boot_sole',
      [
        [-0.088, -0.128],
        [0.088, -0.128],
        [0.102, 0.024],
        [0.092, 0.132],
        [0.056, 0.156],
        [-0.056, 0.156],
        [-0.092, 0.132],
        [-0.102, 0.024],
      ],
      0.028,
      0.002,
      0.002,
      1
    ),
    mats.cavityDark
  );
  sole.rotation.x = Math.PI / 2;
  sole.position.set(0, -0.030, 0.008);
  markDetail(sole);
  boot.add(sole);

  // Sculpted White Armored Boot Main Upper & Wide Toe Hood
  const bootWhiteShell = new THREE.Mesh(
    getCachedSmoothExtrude(
      'vektor_boot_shell',
      (sh) => {
        sh.moveTo(-0.082, -0.118);
        sh.lineTo(0.082, -0.118);
        sh.lineTo(0.096, 0.018);
        sh.lineTo(0.084, 0.122);
        sh.quadraticCurveTo(0.048, 0.148, 0.0, 0.148);
        sh.quadraticCurveTo(-0.048, 0.148, -0.084, 0.122);
        sh.lineTo(-0.096, 0.018);
        sh.closePath();
      },
      0.044,
      0.008,
      0.008,
      2,
      1,
      true
    ),
    mats.whitePrimary
  );
  bootWhiteShell.rotation.x = Math.PI / 2;
  bootWhiteShell.position.set(0, 0.004, 0.006);
  boot.add(bootWhiteShell);

  // Electric Blue Instep Armor Plate + Rear Heel Brace
  const instepBlue = new THREE.Mesh(
    getCachedExtrude(
      'vektor_boot_instep',
      [
        [-0.058, -0.052],
        [0.058, -0.052],
        [0.048, 0.048],
        [-0.048, 0.048],
      ],
      0.034,
      0.007,
      0.007,
      2
    ),
    mats.blueArmor
  );
  instepBlue.rotation.x = -Math.PI * 0.34;
  instepBlue.position.set(0, 0.038, 0.044);
  boot.add(instepBlue);

  const heelBlueCollar = new THREE.Mesh(
    new THREE.BoxGeometry(0.168, 0.030, 0.072),
    mats.blueArmor
  );
  heelBlueCollar.position.set(0, -0.004, -0.092);
  boot.add(heelBlueCollar);

  // Front Toe Bumper Blue Frame + Horizontal Glowing Cyan Light Slit
  const toeBumperFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.116, 0.026, 0.036),
    mats.blueArmor
  );
  toeBumperFrame.position.set(0, -0.008, 0.142);
  markDetail(toeBumperFrame);
  boot.add(toeBumperFrame);

  const toeCavity = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.017, 0.016), mats.cavityDark);
  toeCavity.position.set(0, -0.008, 0.156);
  markDetail(toeCavity);
  boot.add(toeCavity);

  const toeCyanLight = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.010, 0.012), mats.cyanGlow);
  toeCyanLight.position.set(0, -0.008, 0.162);
  markDetail(toeCyanLight, `toe_light_${side}`);
  boot.add(toeCyanLight);

  const toeHalo = createCharacterLedDiscHalo(0x00f2ff, 0.060, 0.34, `toe_halo_${side}`);
  toeHalo.position.set(0, -0.008, 0.172);
  ex.add(toeHalo);
  boot.add(toeHalo);

  leg.add(boot);

  return { group: leg, exclude: ex };
}

export function buildVektorModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;

  const mats = createVektorMaterials();

  const torsoAssembly = buildTorso(mats);
  const headAssembly = buildHead(mats);
  const leftArmAssembly = buildArm(mats, 'left');
  const rightArmAssembly = buildArm(mats, 'right');
  const leftLegAssembly = buildLeg(mats, 'left');
  const rightLegAssembly = buildLeg(mats, 'right');

  return finalizeCharacterModel(root, 'vektor', [
    torsoAssembly,
    headAssembly,
    leftArmAssembly,
    rightArmAssembly,
    leftLegAssembly,
    rightLegAssembly,
  ]);
}
