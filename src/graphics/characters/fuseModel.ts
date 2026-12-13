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
  getCachedFuseArmorPatch,
  getCachedFuseBeveledPlate,
  getCachedFuseCableTube,
  getCachedFuseLathe,
  getCachedFuseLightningBolt,
  getCachedFusePauldronShell,
  getCachedFuseRing,
  getCachedFuseTopRailArch,
  getCachedFuseVisorLens,
  getCachedFuseVisorPeak,
} from './fuseGeometry';
import {
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  getFuseLightningHubTexture,
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
} from './characterMaterials';

function markDetail(obj: THREE.Object3D, name?: string): THREE.Object3D {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

export interface FuseEnergyMaterials {
  luminousYellow: THREE.MeshStandardMaterial;
  luminousHot: THREE.MeshStandardMaterial;
  electricYellow: THREE.MeshStandardMaterial;
}

interface FusePBRMaterials extends FuseEnergyMaterials {
  graphitePrimary: THREE.MeshPhysicalMaterial;
  graphiteHighlight: THREE.MeshPhysicalMaterial;
  graphiteDark: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  silverMetallic: THREE.MeshStandardMaterial;
  lightningHubDecal: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createFuseMaterials(): FusePBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const hubTex = getFuseLightningHubTexture();
  const visorTex = getRobotVisorTexture('fuse', 'idle');

  const graphitePrimary = new THREE.MeshPhysicalMaterial({
    color: 0x262938,
    roughness: 0.34,
    roughnessMap: carbonRough,
    metalness: 0.56,
    clearcoat: 0.36,
    clearcoatRoughness: 0.18,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    envMapIntensity: 1.02,
  });

  const graphiteHighlight = new THREE.MeshPhysicalMaterial({
    color: 0x33374c,
    roughness: 0.30,
    roughnessMap: armorRough,
    metalness: 0.58,
    clearcoat: 0.42,
    clearcoatRoughness: 0.16,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    envMapIntensity: 1.08,
  });

  const graphiteDark = new THREE.MeshStandardMaterial({
    color: 0x141722,
    roughness: 0.46,
    roughnessMap: carbonRough,
    metalness: 0.72,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.38, 0.38),
    envMapIntensity: 0.92,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x090b12,
    roughness: 0.64,
    metalness: 0.36,
    envMapIntensity: 0.48,
  });

  const electricYellow = new THREE.MeshStandardMaterial({
    color: 0xffc61c,
    roughness: 0.24,
    roughnessMap: armorRough,
    metalness: 0.64,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    envMapIntensity: 1.12,
  });

  const luminousYellow = new THREE.MeshStandardMaterial({
    color: 0xffb808,
    emissive: 0xffa600,
    emissiveIntensity: 2.15,
    roughness: 0.16,
    metalness: 0.04,
    toneMapped: false,
  });

  const luminousHot = new THREE.MeshStandardMaterial({
    color: 0xffea78,
    emissive: 0xffcf32,
    emissiveIntensity: 2.70,
    roughness: 0.12,
    metalness: 0.04,
    toneMapped: false,
  });

  const silverMetallic = new THREE.MeshStandardMaterial({
    color: 0x8f96a8,
    roughness: 0.22,
    roughnessMap: armorRough,
    metalness: 0.90,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.20, 0.20),
    envMapIntensity: 1.24,
  });

  const lightningHubDecal = new THREE.MeshStandardMaterial({
    map: hubTex,
    emissiveMap: hubTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.55,
    roughness: 0.30,
    metalness: 0.15,
    toneMapped: false,
  });

  const visorScreen = new THREE.MeshStandardMaterial({
    color: 0x03050c,
    map: visorTex,
    emissive: 0xffffff,
    emissiveMap: visorTex,
    emissiveIntensity: 2.35,
    roughness: 0.12,
    metalness: 0.06,
    toneMapped: false,
  });

  const visorGlass = createCleanVisorGlassMaterial(0x04060c);

  return {
    graphitePrimary,
    graphiteHighlight,
    graphiteDark,
    cavityDark,
    electricYellow,
    luminousYellow,
    luminousHot,
    silverMetallic,
    lightningHubDecal,
    visorScreen,
    visorGlass,
  };
}

function buildHead(mats: FusePBRMaterials): LimbAssembly {
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Cranium Chassis & Helmet Silhouette Outline
  const innerCranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.276, 28, 22),
    mats.cavityDark
  );
  innerCranium.scale.set(1.06, 0.86, 1.00);
  innerCranium.position.y = 0.004;
  markDetail(innerCranium, 'head_inner_chassis');
  head.add(innerCranium);

  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.68),
    getOutlineMaterial(0x05050b)
  );
  domeOutline.scale.set(0.316 * 1.032, 0.260 * 1.032, 0.300 * 1.032);
  domeOutline.position.y = 0.004;
  domeOutline.name = 'helmet_silhouette_outline';
  domeOutline.userData.isOutline = true;
  domeOutline.userData.noOutline = true;
  head.add(domeOutline);

  // 2. Segmented Graphite Helmet Dome Carapace (Left/Right Crown + Brushed Silver Center Ridge)
  for (const s of [-1, 1]) {
    const phiA = s > 0 ? 0.038 : -1.56;
    const phiB = s > 0 ? 1.56 : -0.038;
    const crownDome = new THREE.Mesh(
      getCachedFuseArmorPatch(`fuse_head_dome_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.292,
        ry: 0.236,
        rz: 0.278,
        phiStart: phiA,
        phiEnd: phiB,
        thetaStart: 0.32,
        thetaEnd: 1.46,
        thickness: 0.022,
        bevelInset: 0.006,
        segPhi: 24,
        segTheta: 12,
      }),
      mats.graphitePrimary
    );
    crownDome.position.y = 0.004;
    markDetail(crownDome, `helmet_dome_${s > 0 ? 'R' : 'L'}`);
    head.add(crownDome);

    // Side temple reinforcement cheek-plates framing ear pod mounting bay
    const sideTemple = new THREE.Mesh(
      getCachedFuseArmorPatch(`fuse_head_side_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.289,
        ry: 0.233,
        rz: 0.275,
        phiStart: s > 0 ? 0.88 : -1.58,
        phiEnd: s > 0 ? 1.58 : -0.88,
        thetaStart: -0.68,
        thetaEnd: 0.30,
        thickness: 0.022,
        bevelInset: 0.006,
        segPhi: 14,
        segTheta: 10,
      }),
      mats.graphiteHighlight
    );
    sideTemple.position.y = 0.004;
    markDetail(sideTemple, `helmet_side_${s > 0 ? 'R' : 'L'}`);
    head.add(sideTemple);

    // Industrial dome seam rivets flanking the forehead arch
    for (const [rx, ry, rz] of [
      [s * 0.148, 0.172, 0.194],
      [s * 0.228, 0.126, 0.140],
    ]) {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.014, 8),
        mats.silverMetallic
      );
      bolt.position.set(rx, ry, rz);
      bolt.rotation.set(0.75, s * 0.45, 0);
      markDetail(bolt);
      head.add(bolt);
    }
  }

  // Brushed Silver Center Crown Seam Spine running over top from forehead into back of helmet
  const centerSilverSpine = new THREE.Mesh(
    getCachedFuseTopRailArch(
      'fuse_center_silver_spine',
      0.292,
      0.238,
      0.280,
      0.34,
      2.62,
      0.022,
      0.026,
      0.003,
      22
    ),
    mats.silverMetallic
  );
  centerSilverSpine.position.y = 0.004;
  markDetail(centerSilverSpine, 'helmet_center_silver_seam');
  head.add(centerSilverSpine);

  // Rear Sculpted Graphite Helmet Carapace (Upper & Lower)
  const rearUpper = new THREE.Mesh(
    getCachedFuseArmorPatch('fuse_head_rear_up', {
      rx: 0.292,
      ry: 0.236,
      rz: 0.278,
      phiStart: 1.52,
      phiEnd: Math.PI * 2 - 1.52,
      thetaStart: 0.14,
      thetaEnd: 1.46,
      thickness: 0.022,
      bevelInset: 0.005,
      segPhi: 28,
      segTheta: 12,
    }),
    mats.graphitePrimary
  );
  rearUpper.position.y = 0.004;
  markDetail(rearUpper, 'helmet_rear_upper');
  head.add(rearUpper);

  const rearLower = new THREE.Mesh(
    getCachedFuseArmorPatch('fuse_head_rear_low', {
      rx: 0.289,
      ry: 0.231,
      rz: 0.275,
      phiStart: 1.54,
      phiEnd: Math.PI * 2 - 1.54,
      thetaStart: -0.48,
      thetaEnd: 0.12,
      thickness: 0.022,
      bevelInset: 0.005,
      segPhi: 26,
      segTheta: 10,
    }),
    mats.graphiteDark
  );
  rearLower.position.y = 0.004;
  markDetail(rearLower, 'helmet_rear_lower');
  head.add(rearLower);

  // Rear silver vertical power spine plate + flanking recessed amber exhaust louvers
  const rearSpinePlate = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_head_rear_plate_v2',
      [
        [-0.032, -0.068],
        [0.032, -0.068],
        [0.036, 0.062],
        [-0.036, 0.062],
      ],
      0.018,
      0.004,
      0.004,
      2
    ),
    mats.silverMetallic
  );
  rearSpinePlate.position.set(0, 0.014, -0.278);
  markDetail(rearSpinePlate, 'helmet_rear_silver_plate');
  head.add(rearSpinePlate);

  for (const s of [-1, 1]) {
    const rearPort = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.056, 0.018), mats.cavityDark);
    rearPort.position.set(s * 0.088, -0.016, -0.278);
    rearPort.rotation.y = s * 0.24;
    markDetail(rearPort);
    head.add(rearPort);

    const rearGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.040, 0.012),
      mats.luminousYellow
    );
    rearGlow.position.set(s * 0.088, -0.016, -0.284);
    rearGlow.rotation.y = s * 0.24;
    markDetail(rearGlow);
    head.add(rearGlow);
  }

  // 3. Dual Parallel Curved Heavy-Duty Yellow Top Helmet Conductor Rails
  for (const s of [-1, 1]) {
    const railGroup = new THREE.Group();
    railGroup.position.set(s * 0.074, 0.004, 0);
    railGroup.rotation.z = -s * 0.14;

    // Graphite mounting track recessed beneath the yellow conductor bar
    const railBase = new THREE.Mesh(
      getCachedFuseTopRailArch(
        'fuse_top_rail_base',
        0.292,
        0.236,
        0.278,
        0.58,
        2.06,
        0.066,
        0.026,
        0.003,
        16
      ),
      mats.graphiteDark
    );
    markDetail(railBase);
    railGroup.add(railBase);

    // Sculpted beveled electric-yellow conductor handle arch
    const railYellow = new THREE.Mesh(
      getCachedFuseTopRailArch(
        'fuse_top_rail_yellow',
        0.292,
        0.252,
        0.292,
        0.64,
        1.98,
        0.050,
        0.036,
        0.005,
        18
      ),
      mats.electricYellow
    );
    markDetail(railYellow, `helmet_top_rail_${s > 0 ? 'R' : 'L'}`);
    railGroup.add(railYellow);

    // Front & rear dark clamp caps + brushed silver pins locking the rails onto the dome
    for (const th of [0.64, 1.98]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.034, 0.028), mats.graphiteDark);
      cap.position.set(0, 0.264 * Math.sin(th), 0.302 * Math.cos(th));
      cap.rotation.x = Math.PI * 0.5 - th;
      markDetail(cap);
      railGroup.add(cap);

      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.062, 8),
        mats.silverMetallic
      );
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, 0.266 * Math.sin(th), 0.302 * Math.cos(th));
      markDetail(pin);
      railGroup.add(pin);
    }

    head.add(railGroup);
  }

  // 4. Prominent Projecting Yellow Industrial Visor Brim / Brow Peak
  const visorPeakUnder = new THREE.Mesh(
    getCachedFuseVisorPeak(
      'fuse_visor_peak_under_v2',
      0.274,
      0.264,
      0.056,
      0.020,
      Math.PI * 0.58,
      24
    ),
    mats.graphiteDark
  );
  visorPeakUnder.position.set(0, 0.070, 0.008);
  visorPeakUnder.rotation.x = 0.08;
  markDetail(visorPeakUnder);
  head.add(visorPeakUnder);

  const visorPeak = new THREE.Mesh(
    getCachedFuseVisorPeak(
      'fuse_visor_peak_yellow_v2',
      0.278,
      0.268,
      0.072,
      0.032,
      Math.PI * 0.62,
      26
    ),
    mats.electricYellow
  );
  visorPeak.position.set(0, 0.082, 0.008);
  visorPeak.rotation.x = 0.08;
  head.add(visorPeak);

  // Reinforced lateral silver mounting brackets anchoring the visor peak beside ears
  for (const s of [-1, 1]) {
    const brimMount = new THREE.Mesh(
      new THREE.BoxGeometry(0.034, 0.044, 0.052),
      mats.graphiteHighlight
    );
    brimMount.position.set(s * 0.242, 0.076, 0.148);
    brimMount.rotation.set(0.10, s * 0.86, 0);
    markDetail(brimMount);
    head.add(brimMount);

    const brimBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.016, 10),
      mats.silverMetallic
    );
    brimBolt.rotation.z = Math.PI / 2;
    brimBolt.position.set(s * 0.262, 0.076, 0.146);
    brimBolt.rotation.y = -s * 0.45;
    markDetail(brimBolt);
    head.add(brimBolt);
  }

  // 5. Recessed Panoramic Glossy Black Visor Display + Protective Lens
  const visorScreen = new THREE.Mesh(
    getCachedFuseVisorLens('fuse_visor_screen', 0.280, 0.228, 0.276, 0.172, Math.PI * 0.56),
    mats.visorScreen
  );
  visorScreen.name = 'head_screen_mesh';
  visorScreen.position.set(0, -0.002, 0.008);
  visorScreen.renderOrder = 11;
  visorScreen.userData.charId = 'fuse';
  head.add(visorScreen);
  ex.add(visorScreen);

  const visorGlass = new THREE.Mesh(
    getCachedFuseVisorLens('fuse_visor_glass', 0.286, 0.234, 0.282, 0.178, Math.PI * 0.58),
    mats.visorGlass
  );
  visorGlass.name = 'visor_glass_lens';
  visorGlass.position.set(0, -0.002, 0.012);
  visorGlass.renderOrder = 12;
  markDetail(visorGlass, 'visor_glass_lens');
  head.add(visorGlass);
  ex.add(visorGlass);

  // 6. Segmented Lower Chin / Jaw Respirator Guard + Dual 3-Bar Amber Cheek Vents
  for (const s of [-1, 1]) {
    const chinHalf = new THREE.Mesh(
      getCachedFuseArmorPatch(`fuse_head_chin_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.290,
        ry: 0.234,
        rz: 0.280,
        phiStart: s > 0 ? 0.022 : -0.92,
        phiEnd: s > 0 ? 0.92 : -0.022,
        thetaStart: -0.78,
        thetaEnd: -0.22,
        thickness: 0.024,
        bevelInset: 0.006,
        segPhi: 18,
        segTheta: 10,
      }),
      mats.graphitePrimary
    );
    chinHalf.position.y = 0.004;
    markDetail(chinHalf, `helmet_chin_${s > 0 ? 'R' : 'L'}`);
    head.add(chinHalf);

    // Recessed horizontal respirator ventilation grooves across front chin
    for (let v = 0; v < 3; v++) {
      const ventBar = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.009, 0.018), mats.cavityDark);
      ventBar.position.set(s * 0.084, -0.094 - v * 0.021, 0.262 - v * 0.012);
      ventBar.rotation.set(0.32, s * 0.28, -s * 0.04);
      markDetail(ventBar);
      head.add(ventBar);
    }

    // Lateral jaw glowing amber 3-slot light strip directly under ear module (reference signature!)
    const cheekLightBay = new THREE.Group();
    cheekLightBay.position.set(s * 0.218, -0.098, 0.172);
    cheekLightBay.rotation.set(0.24, s * 0.86, 0);

    const bayHousing = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.032, 0.020), mats.cavityDark);
    markDetail(bayHousing);
    cheekLightBay.add(bayHousing);

    for (let li = -1; li <= 1; li++) {
      const glowBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.014, 0.020, 0.016),
        mats.luminousYellow
      );
      glowBar.position.set(li * 0.020, 0, 0.006);
      markDetail(glowBar, `chin_amber_slot_${s > 0 ? 'R' : 'L'}_${li + 1}`);
      cheekLightBay.add(glowBar);
    }

    const cheekHalo = createCharacterLedDiscHalo(0xffaa00, 0.052, 0.32, `chin_amber_halo_${s > 0 ? 'R' : 'L'}`);
    cheekHalo.position.set(0, 0, 0.015);
    cheekLightBay.add(cheekHalo);
    ex.add(cheekHalo);

    head.add(cheekLightBay);
  }

  // Dark mechanical under-chin plate
  const chinUnder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.172, 0.132, 0.046, 16),
    mats.graphiteDark
  );
  chinUnder.scale.set(1.12, 1.0, 1.02);
  chinUnder.position.set(0, -0.186, 0.052);
  markDetail(chinUnder);
  head.add(chinUnder);

  // 7. Circular High-Voltage Side Ear Storage Modules w/ Silver Outer Ring, Glow Ring & 3D Bolt
  for (const s of [-1, 1]) {
    const earPod = new THREE.Group();
    earPod.name = s < 0 ? 'leftEar' : 'rightEar';
    earPod.position.set(s * 0.288, -0.002, -0.008);

    const earHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.112, 0.118, 0.048, 28),
      mats.graphitePrimary
    );
    earHub.rotation.z = Math.PI / 2;
    markDetail(earHub);
    earPod.add(earHub);

    // Brushed metallic silver outer ring
    const earSilverRing = new THREE.Mesh(
      getCachedFuseRing('fuse_ear_silver_ring', 0.076, 0.115, 0.032, 0.006, 32),
      mats.silverMetallic
    );
    earSilverRing.rotation.y = s * (Math.PI / 2);
    earSilverRing.position.x = s * 0.022;
    earPod.add(earSilverRing);

    // Dark recessed interior disc
    const earInnerDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.076, 0.076, 0.018, 24),
      mats.cavityDark
    );
    earInnerDisc.rotation.z = Math.PI / 2;
    earInnerDisc.position.x = s * 0.026;
    markDetail(earInnerDisc);
    earPod.add(earInnerDisc);

    // Luminous yellow perimeter ring inside the silver collar
    const earGlowRing = new THREE.Mesh(
      getCachedFuseRing('fuse_ear_glow_ring', 0.060, 0.074, 0.014, 0.002, 28),
      mats.luminousYellow
    );
    earGlowRing.rotation.y = s * (Math.PI / 2);
    earGlowRing.position.x = s * 0.034;
    markDetail(earGlowRing, `ear_glow_ring_${s > 0 ? 'R' : 'L'}`);
    earPod.add(earGlowRing);

    // Emissive lightning hub graphic disc seated behind the 3D bolt
    const earDecal = new THREE.Mesh(
      new THREE.CircleGeometry(0.062, 24),
      mats.lightningHubDecal
    );
    earDecal.rotation.y = s * (Math.PI / 2);
    earDecal.position.x = s * 0.036;
    markDetail(earDecal, `ear_hub_decal_${s > 0 ? 'R' : 'L'}`);
    earPod.add(earDecal);

    // True 3D beveled luminous yellow lightning bolt emblem inside each ear pod
    const earBolt = new THREE.Mesh(
      getCachedFuseLightningBolt('fuse_ear_lightning_bolt', 0.044, 0.048, 0.014, 0.002),
      mats.luminousHot
    );
    earBolt.rotation.y = s * (Math.PI / 2);
    earBolt.position.x = s * 0.040;
    markDetail(earBolt, `ear_lightning_bolt_${s > 0 ? 'R' : 'L'}`);
    ex.add(earBolt);
    earPod.add(earBolt);

    const earHalo = createCharacterLedDiscHalo(0xffaa00, 0.112, 0.34, `ear_led_halo_${s > 0 ? 'R' : 'L'}`);
    earHalo.rotation.y = s * (Math.PI / 2);
    earHalo.position.x = s * 0.050;
    earPod.add(earHalo);
    ex.add(earHalo);

    // Small circular silver bolt rivets around ear housing perimeter
    for (let bi = 0; bi < 4; bi++) {
      const ang = (bi * Math.PI) / 2 + Math.PI / 4;
      const earRivet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8),
        mats.silverMetallic
      );
      earRivet.rotation.z = Math.PI / 2;
      earRivet.position.set(s * 0.034, Math.sin(ang) * 0.095, Math.cos(ang) * 0.095);
      markDetail(earRivet);
      earPod.add(earRivet);
    }

    head.add(earPod);
  }

  return { group: head, exclude: ex };
}

function buildTorso(mats: FusePBRMaterials): LimbAssembly {
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Neck Column & Machined Ribbed Inner Thorax
  const neckCollar = new THREE.Mesh(
    getCachedFuseLathe(
      'fuse_neck_column',
      [
        [0.01, 0.12],
        [0.128, 0.12],
        [0.108, 0.168],
        [0.100, 0.208],
        [0.114, 0.242],
        [0.01, 0.242],
      ],
      18
    ),
    mats.graphiteDark
  );
  markDetail(neckCollar, 'neck_collar');
  torso.add(neckCollar);

  const innerThorax = new THREE.Mesh(
    getCachedFuseLathe(
      'fuse_inner_thorax',
      [
        [0.01, -0.175],
        [0.132, -0.165],
        [0.122, -0.092],
        [0.140, -0.016],
        [0.194, 0.064],
        [0.184, 0.138],
        [0.118, 0.152],
        [0.01, 0.152],
      ],
      18
    ),
    mats.graphiteDark
  );
  innerThorax.scale.set(1.08, 1.0, 0.84);
  markDetail(innerThorax, 'torso_inner_thorax');
  torso.add(innerThorax);

  // 2. Sculpted Graphite Upper Yoke & Angled Pectoral Armor Plates
  const upperYoke = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_upper_yoke',
      [
        [-0.204, 0.036],
        [-0.088, 0.012],
        [0.0, 0.022],
        [0.088, 0.012],
        [0.204, 0.036],
        [0.192, 0.102],
        [0.092, 0.116],
        [0.048, 0.072],
        [-0.048, 0.072],
        [-0.092, 0.116],
        [-0.192, 0.102],
      ],
      0.206,
      0.010,
      0.010,
      2
    ),
    mats.graphitePrimary
  );
  upperYoke.position.set(0, 0.086, 0.004);
  torso.add(upperYoke);

  for (const s of [-1, 1]) {
    // Sculpted beveled pectoral plate
    const pecPlate = new THREE.Mesh(
      getCachedFuseBeveledPlate(
        'fuse_pec_plate',
        [
          [0.032, -0.068],
          [0.158, -0.032],
          [0.194, 0.038],
          [0.154, 0.078],
          [0.048, 0.066],
          [0.024, 0.010],
        ],
        0.138,
        0.010,
        0.010,
        2,
        s < 0
      ),
      mats.graphiteHighlight
    );
    pecPlate.position.set(s * 0.112, 0.030, 0.072);
    pecPlate.rotation.set(0.06, s * 0.24, 0);
    torso.add(pecPlate);

    // Upper angled yellow luminous intake bar between collar and chest armor
    const upperGlowFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.020, 0.024),
      mats.cavityDark
    );
    upperGlowFrame.position.set(s * 0.112, 0.092, 0.116);
    upperGlowFrame.rotation.set(-0.22, s * 0.28, -s * 0.34);
    markDetail(upperGlowFrame);
    torso.add(upperGlowFrame);

    const upperGlowBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.066, 0.012, 0.016),
      mats.luminousYellow
    );
    upperGlowBar.position.set(s * 0.112, 0.092, 0.123);
    upperGlowBar.rotation.set(-0.22, s * 0.28, -s * 0.34);
    markDetail(upperGlowBar, `chest_upper_glow_${s > 0 ? 'R' : 'L'}`);
    torso.add(upperGlowBar);

    const upperGlowHalo = createCharacterLedDiscHalo(0xffa800, 0.060, 0.28, `chest_upper_halo_${s > 0 ? 'R' : 'L'}`);
    upperGlowHalo.position.set(s * 0.115, 0.092, 0.132);
    upperGlowHalo.rotation.set(-0.22, s * 0.28, -s * 0.34);
    torso.add(upperGlowHalo);
    ex.add(upperGlowHalo);

    // Lower angled yellow luminous rib bar below pectoral plate
    const lowerGlowFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.020, 0.022),
      mats.cavityDark
    );
    lowerGlowFrame.position.set(s * 0.106, -0.036, 0.118);
    lowerGlowFrame.rotation.set(0.08, s * 0.34, -s * 0.20);
    markDetail(lowerGlowFrame);
    torso.add(lowerGlowFrame);

    const lowerGlowBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.011, 0.016),
      mats.luminousYellow
    );
    lowerGlowBar.position.set(s * 0.106, -0.036, 0.124);
    lowerGlowBar.rotation.set(0.08, s * 0.34, -s * 0.20);
    markDetail(lowerGlowBar, `chest_lower_glow_${s > 0 ? 'R' : 'L'}`);
    torso.add(lowerGlowBar);

    const lowerGlowHalo = createCharacterLedDiscHalo(0xffa800, 0.056, 0.28, `chest_lower_halo_${s > 0 ? 'R' : 'L'}`);
    lowerGlowHalo.position.set(s * 0.109, -0.036, 0.133);
    lowerGlowHalo.rotation.set(0.08, s * 0.34, -s * 0.20);
    torso.add(lowerGlowHalo);
    ex.add(lowerGlowHalo);

    // Silver armor bolts
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.014, 8),
      mats.silverMetallic
    );
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(s * 0.144, 0.064, 0.146);
    markDetail(bolt);
    torso.add(bolt);
  }

  // 3. Central Circular High-Voltage Electrical Chest Core Reactor
  const coreGrp = new THREE.Group();
  coreGrp.position.set(0, 0.036, 0.152);

  const coreBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.104, 0.112, 0.036, 28),
    mats.graphiteDark
  );
  coreBase.rotation.x = Math.PI / 2;
  markDetail(coreBase);
  coreGrp.add(coreBase);

  const coreSilverOuterRing = new THREE.Mesh(
    getCachedFuseRing('fuse_chest_silver_ring', 0.076, 0.108, 0.026, 0.005, 32),
    mats.silverMetallic
  );
  coreSilverOuterRing.position.z = 0.012;
  coreGrp.add(coreSilverOuterRing);

  const coreInnerDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.074, 0.074, 0.016, 24),
    mats.cavityDark
  );
  coreInnerDisc.rotation.x = Math.PI / 2;
  coreInnerDisc.position.z = 0.018;
  markDetail(coreInnerDisc);
  coreGrp.add(coreInnerDisc);

  const coreGlowRing = new THREE.Mesh(
    getCachedFuseRing('fuse_chest_glow_ring', 0.056, 0.072, 0.014, 0.002, 28),
    mats.luminousYellow
  );
  coreGlowRing.position.z = 0.024;
  markDetail(coreGlowRing, 'chest_core_glow_ring');
  coreGrp.add(coreGlowRing);

  // Emissive lightning backdrop disc behind chest bolt
  const chestDecal = new THREE.Mesh(
    new THREE.CircleGeometry(0.060, 24),
    mats.lightningHubDecal
  );
  chestDecal.position.z = 0.027;
  markDetail(chestDecal, 'chest_hub_decal');
  coreGrp.add(chestDecal);

  // True 3D extruded glowing lightning bolt inside central chest reactor
  const chestBolt = new THREE.Mesh(
    getCachedFuseLightningBolt('fuse_chest_lightning_bolt', 0.044, 0.050, 0.016, 0.0025),
    mats.luminousHot
  );
  chestBolt.position.z = 0.030;
  markDetail(chestBolt, 'chest_lightning_bolt');
  ex.add(chestBolt);
  coreGrp.add(chestBolt);

  const chestCoreHalo = createCharacterLedOrbHalo(0xffaa00, 0.155, 0.42, 'chest_core_halo');
  chestCoreHalo.position.z = 0.036;
  coreGrp.add(chestCoreHalo);
  ex.add(chestCoreHalo);

  torso.add(coreGrp);

  // 4. Sculpted Dorsal Backpack Chassis + Twin High-Voltage Coils + Segmented Conduits + Arcs
  const backCarapace = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_back_carapace',
      [
        [-0.156, -0.076],
        [0.156, -0.076],
        [0.194, 0.048],
        [0.146, 0.128],
        [-0.146, 0.128],
        [-0.194, 0.048],
      ],
      0.092,
      0.010,
      0.010,
      2
    ),
    mats.graphitePrimary
  );
  backCarapace.position.set(0, 0.048, -0.084);
  torso.add(backCarapace);

  // Brushed silver central dorsal power pack spine plate
  const backSilverPack = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_back_silver_spine_v2',
      [
        [-0.068, -0.068],
        [0.068, -0.068],
        [0.082, 0.068],
        [-0.082, 0.068],
      ],
      0.044,
      0.005,
      0.005,
      2
    ),
    mats.silverMetallic
  );
  backSilverPack.position.set(0, 0.056, -0.124);
  markDetail(backSilverPack, 'back_silver_spine');
  torso.add(backSilverPack);

  const backCoreFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.078, 0.018),
    mats.cavityDark
  );
  backCoreFrame.position.set(0, 0.056, -0.150);
  markDetail(backCoreFrame);
  torso.add(backCoreFrame);

  const backCoreGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.060, 0.016),
    mats.luminousYellow
  );
  backCoreGlow.position.set(0, 0.056, -0.156);
  markDetail(backCoreGlow, 'back_spine_glow');
  torso.add(backCoreGlow);

  // Twin Angled High-Voltage Cylindrical Generator Coils + Segmented Cables
  for (const s of [-1, 1]) {
    const coilArm = new THREE.Group();
    coilArm.name = s < 0 ? 'leftBackCoil' : 'rightBackCoil';
    // Angled further outward & upward so Tesla generator coils frame the front-3/4 silhouette unmistakably
    coilArm.position.set(s * 0.296, 0.242, -0.222);
    coilArm.rotation.set(-0.24, s * 0.12, -s * 0.46);

    // Structural mounting strut arm connecting coil back into dorsal pack
    const mountArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.042, 0.180, 12),
      mats.graphiteDark
    );
    mountArm.position.set(-s * 0.082, -0.072, 0.068);
    mountArm.rotation.set(0.36, 0, s * 0.62);
    markDetail(mountArm);
    coilArm.add(mountArm);

    // Turned segmented cylindrical coil drum
    const coilDrum = new THREE.Mesh(
      getCachedFuseLathe(
        'fuse_back_coil_drum',
        [
          [0.005, -0.145],
          [0.058, -0.145],
          [0.072, -0.125],
          [0.084, -0.095],
          [0.084, 0.105],
          [0.074, 0.130],
          [0.056, 0.148],
          [0.005, 0.148],
        ],
        20
      ),
      mats.graphitePrimary
    );
    coilArm.add(coilDrum);

    // Brushed silver heavy structural clamp rings around coil
    for (const ry of [-0.112, 0.0, 0.112]) {
      const silverBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.088, 0.022, 20),
        mats.silverMetallic
      );
      silverBand.position.y = ry;
      coilArm.add(silverBand);
    }

    // Twin wide luminous yellow energized coil bands (clearly visible from front/side/back!)
    for (const ey of [-0.058, 0.058]) {
      const glowBand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.092, 0.034, 20),
        mats.luminousYellow
      );
      glowBand.position.y = ey;
      markDetail(glowBand, `coil_glow_band_${s > 0 ? 'R' : 'L'}_${ey > 0 ? 'top' : 'bot'}`);
      coilArm.add(glowBand);
    }

    const coilBodyHalo = createCharacterLedOrbHalo(0xffaa00, 0.145, 0.24, `coil_body_halo_${s > 0 ? 'R' : 'L'}`);
    coilBodyHalo.position.y = 0.04;
    coilArm.add(coilBodyHalo);
    ex.add(coilBodyHalo);

    // Top electrode dome + glowing terminal tip (origin point of electrical arcs)
    const electrodeCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.062, 0.036, 16),
      mats.silverMetallic
    );
    electrodeCap.position.y = 0.156;
    coilArm.add(electrodeCap);

    const electrodeTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 12, 10),
      mats.luminousHot
    );
    electrodeTip.position.y = 0.180;
    markDetail(electrodeTip, `coil_tip_${s > 0 ? 'R' : 'L'}`);
    coilArm.add(electrodeTip);

    const tipHalo = createCharacterLedOrbHalo(0xffd040, 0.095, 0.34, `coil_tip_halo_${s > 0 ? 'R' : 'L'}`);
    tipHalo.position.y = 0.180;
    coilArm.add(tipHalo);
    ex.add(tipHalo);

    // Bottom silver conduit fitting port
    const bottomPort = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.044, 0.032, 14),
      mats.silverMetallic
    );
    bottomPort.position.y = -0.152;
    markDetail(bottomPort);
    coilArm.add(bottomPort);

    torso.add(coilArm);

    // Segmented Flexible Electrical Conduit Cable looping smoothly from Coil Bottom -> Lower Rib Socket!
    const cablePts: Array<[number, number, number]> = [
      [s * 0.233, 0.110, -0.182],
      [s * 0.292, 0.034, -0.165],
      [s * 0.280, -0.046, -0.122],
      [s * 0.230, -0.082, -0.080],
      [s * 0.158, -0.072, -0.074],
    ];
    const mainCable = new THREE.Mesh(
      getCachedFuseCableTube(`fuse_coil_cable_v2_${s > 0 ? 'R' : 'L'}`, cablePts, 0.020, 22, 10),
      mats.graphiteDark
    );
    torso.add(mainCable);

    // Metallic segmented armor rings spaced cleanly along the conduit curve (ribbed hose look)
    const cableCurve = new THREE.CatmullRomCurve3(
      cablePts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const segUp = new THREE.Vector3(0, 1, 0);
    for (let si = 1; si <= 6; si++) {
      const t = si / 7;
      const pt = cableCurve.getPoint(t);
      const tan = cableCurve.getTangent(t).normalize();
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.014, 12),
        si === 1 || si === 6 ? mats.silverMetallic : mats.graphiteHighlight
      );
      collar.position.copy(pt);
      collar.quaternion.setFromUnitVectors(segUp, tan);
      markDetail(collar);
      torso.add(collar);
    }

    // Secondary thinner upper conduit looping from coil base into dorsal upper pack
    const upperCablePts: Array<[number, number, number]> = [
      [s * 0.200, 0.172, -0.188],
      [s * 0.154, 0.182, -0.142],
      [s * 0.095, 0.132, -0.105],
    ];
    const upperCable = new THREE.Mesh(
      getCachedFuseCableTube(
        `fuse_upper_coil_cable_v2_${s > 0 ? 'R' : 'L'}`,
        upperCablePts,
        0.013,
        14,
        8
      ),
      mats.graphiteDark
    );
    markDetail(upperCable);
    torso.add(upperCable);

    // Cylindrical socket port on lower back flank receiving main cable
    const flankSocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.036, 0.030, 12),
      mats.silverMetallic
    );
    flankSocket.rotation.z = Math.PI / 2;
    flankSocket.position.set(s * 0.156, -0.072, -0.074);
    markDetail(flankSocket);
    torso.add(flankSocket);
  }

  // Dynamic 3D Volumetric Jagged Electrical Discharge Bolts leaping between & around the Twin Coils
  const arcsGroup = new THREE.Group();
  arcsGroup.name = 'fuseLightningArcs';

  const mainBoltSegGeom = new THREE.CylinderGeometry(0.009, 0.009, 1, 6);
  const branchBoltSegGeom = new THREE.CylinderGeometry(0.0055, 0.0055, 1, 6);
  const boltJointGeom = new THREE.SphereGeometry(0.0095, 6, 6);

  const arcChains: Array<{
    segments: THREE.Mesh[];
    joints: THREE.Mesh[];
    numPts: number;
    chainIndex: number;
  }> = [];

  // 2 main coil-to-coil overhead arc bolts (7 segs each) + 2 outer coil corona bolts (5 segs each)
  const chainSpecs = [
    { segs: 7, geom: mainBoltSegGeom, mat: mats.luminousHot },
    { segs: 6, geom: branchBoltSegGeom, mat: mats.luminousYellow },
    { segs: 5, geom: branchBoltSegGeom, mat: mats.luminousHot },
    { segs: 5, geom: branchBoltSegGeom, mat: mats.luminousHot },
  ];

  for (let ci = 0; ci < chainSpecs.length; ci++) {
    const spec = chainSpecs[ci];
    const segments: THREE.Mesh[] = [];
    const joints: THREE.Mesh[] = [];
    for (let si = 0; si < spec.segs; si++) {
      const segMesh = new THREE.Mesh(spec.geom, spec.mat);
      segMesh.name = `fuseArc_seg_${ci}_${si}`;
      segMesh.userData.noOutline = true;
      segMesh.userData.keepMaterial = true;
      arcsGroup.add(segMesh);
      segments.push(segMesh);

      if (si < spec.segs - 1) {
        const jMesh = new THREE.Mesh(boltJointGeom, spec.mat);
        jMesh.name = `fuseArc_jnt_${ci}_${si}`;
        jMesh.scale.setScalar(ci === 0 ? 1.0 : 0.65);
        jMesh.userData.noOutline = true;
        jMesh.userData.keepMaterial = true;
        arcsGroup.add(jMesh);
        joints.push(jMesh);
      }
    }
    arcChains.push({
      segments,
      joints,
      numPts: spec.segs + 1,
      chainIndex: ci,
    });
  }
  arcsGroup.userData.arcChains = arcChains;
  arcsGroup.userData.lastSnapTime = -999;
  markDetail(arcsGroup, 'fuseLightningArcs');
  ex.add(arcsGroup);
  torso.add(arcsGroup);
  // Seed initial geometry transforms so frame 0 renders crisp 3D lightning bolts
  updateFuseLightningArcsGroup(arcsGroup, 0.1, 0.58);

  // 5. Armored Waist, Central Brushed-Silver Pelvis Plate & Yellow Hip Guard Bands
  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.146, 0.044, 20),
    mats.graphitePrimary
  );
  waistBelt.scale.set(1.06, 1.0, 0.88);
  waistBelt.position.set(0, -0.108, 0);
  torso.add(waistBelt);

  // Central glowing horizontal amber indicator above pelvis shield
  const waistGlowFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.022, 0.024),
    mats.cavityDark
  );
  waistGlowFrame.position.set(0, -0.088, 0.122);
  markDetail(waistGlowFrame);
  torso.add(waistGlowFrame);

  const waistGlowBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.056, 0.013, 0.018),
    mats.luminousYellow
  );
  waistGlowBar.position.set(0, -0.088, 0.128);
  markDetail(waistGlowBar, 'waist_amber_indicator');
  torso.add(waistGlowBar);

  const waistHalo = createCharacterLedDiscHalo(0xffaa00, 0.052, 0.30, 'waist_amber_halo');
  waistHalo.position.set(0, -0.088, 0.139);
  torso.add(waistHalo);
  ex.add(waistHalo);

  // Brushed Silver Center Pelvis / Codpiece Shield (signature contrast from reference!)
  const pelvisSilver = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_pelvis_silver',
      [
        [-0.054, 0.034],
        [0.054, 0.034],
        [0.044, -0.040],
        [0.020, -0.068],
        [-0.020, -0.068],
        [-0.044, -0.040],
      ],
      0.122,
      0.008,
      0.008,
      2
    ),
    mats.silverMetallic
  );
  pelvisSilver.position.set(0, -0.148, 0.044);
  torso.add(pelvisSilver);

  // Lateral armored hip guards w/ horizontal yellow electric straps
  for (const s of [-1, 1]) {
    const hipPod = new THREE.Mesh(
      getCachedFuseBeveledPlate(
        'fuse_hip_pod',
        [
          [-0.052, 0.036],
          [0.058, 0.030],
          [0.066, -0.038],
          [-0.038, -0.044],
        ],
        0.028,
        0.006,
        0.006,
        2,
        s < 0
      ),
      mats.graphitePrimary
    );
    hipPod.position.set(s * 0.148, -0.136, 0.030);
    hipPod.rotation.set(-0.14, s * 0.88, s * 0.22);
    torso.add(hipPod);

    const hipYellowBand = new THREE.Mesh(
      getCachedFuseBeveledPlate(
        'fuse_hip_yellow_band',
        [
          [-0.052, 0.013],
          [0.058, 0.011],
          [0.060, -0.013],
          [-0.050, -0.013],
        ],
        0.034,
        0.004,
        0.004,
        2,
        s < 0
      ),
      mats.electricYellow
    );
    hipYellowBand.position.set(s * 0.152, -0.130, 0.032);
    hipYellowBand.rotation.set(-0.14, s * 0.88, s * 0.22);
    torso.add(hipYellowBand);

    const hipRivet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.014, 8),
      mats.silverMetallic
    );
    hipRivet.rotation.z = Math.PI / 2;
    hipRivet.position.set(s * 0.168, -0.128, 0.042);
    markDetail(hipRivet);
    torso.add(hipRivet);
  }

  return { group: torso, exclude: ex };
}

function buildArm(mats: FusePBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const arm = new THREE.Group();
  arm.name = side === 'left' ? 'leftArm' : 'rightArm';
  const sign = side === 'left' ? -1 : 1;
  arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Shoulder Ball Joint
  const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), mats.graphiteDark);
  shoulderJoint.position.set(-sign * 0.016, 0, 0);
  markDetail(shoulderJoint, 'shoulder_joint');
  arm.add(shoulderJoint);

  // 2. Heavy Rounded Spherical-Dome Graphite Shoulder Pauldron w/ Flush Thick Electric-Yellow Guard Band
  const pauldron = new THREE.Group();
  pauldron.position.set(-sign * 0.014, -0.002, 0);

  // Solid rounded interior graphite shoulder dome (nested seamlessly inside carapace)
  const pauldronInner = new THREE.Mesh(new THREE.SphereGeometry(0.076, 18, 14), mats.graphiteDark);
  pauldronInner.scale.set(1.02, 0.82, 0.90);
  pauldronInner.position.set(sign * 0.008, 0.008, 0);
  markDetail(pauldronInner);
  pauldron.add(pauldronInner);

  // Rounded main graphite shoulder carapace dome hugging the shoulder closely
  const pauldronGraphiteDome = new THREE.Mesh(
    getCachedFusePauldronShell(
      'fuse_pauldron_graphite_v3',
      0.088,
      0.084,
      2.38,
      0.16,
      0.194,
      0.022,
      sign < 0
    ),
    mats.graphitePrimary
  );
  pauldronGraphiteDome.position.set(sign * 0.008, 0.008, 0);
  pauldron.add(pauldronGraphiteDome);

  // Thick flush electric-yellow protective collar wrapping outer & lower border cleanly
  const pauldronYellowRim = new THREE.Mesh(
    getCachedFusePauldronShell(
      'fuse_pauldron_yellow_rim_v3',
      0.094,
      0.082,
      0.98,
      -0.26,
      0.200,
      0.022,
      sign < 0
    ),
    mats.electricYellow
  );
  pauldronYellowRim.position.set(sign * 0.010, 0.004, 0);
  pauldron.add(pauldronYellowRim);

  // Recessed glowing amber vent along outer shoulder edge + silver rivets
  const shoulderSlit = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.020, 0.042),
    mats.luminousYellow
  );
  shoulderSlit.position.set(sign * 0.114, 0.028, 0);
  shoulderSlit.rotation.z = -sign * 0.56;
  markDetail(shoulderSlit, `shoulder_amber_slit_${side}`);
  pauldron.add(shoulderSlit);

  for (const rz of [-0.052, 0.052]) {
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.014, 8),
      mats.silverMetallic
    );
    bolt.position.set(sign * 0.068, 0.062, rz);
    bolt.rotation.z = -sign * 0.35;
    markDetail(bolt);
    pauldron.add(bolt);
  }

  arm.add(pauldron);

  // 3. Chunky Upper Arm Piston + Brushed Silver Rotary Elbow Joint (tucked cleanly with torso)
  const bicep = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.052, 0.086, 14),
    mats.graphiteDark
  );
  bicep.position.set(-sign * 0.010, -0.068, 0);
  markDetail(bicep);
  arm.add(bicep);

  const bicepGuard = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.058, 0.082),
    mats.graphitePrimary
  );
  bicepGuard.position.set(sign * 0.006, -0.072, 0);
  markDetail(bicepGuard);
  arm.add(bicepGuard);

  const elbowDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.050, 0.050, 0.092, 16),
    mats.graphiteDark
  );
  elbowDrum.rotation.z = Math.PI / 2;
  elbowDrum.position.set(-sign * 0.008, -0.122, 0);
  markDetail(elbowDrum);
  arm.add(elbowDrum);

  const elbowAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.104, 14),
    mats.silverMetallic
  );
  elbowAxle.rotation.z = Math.PI / 2;
  elbowAxle.position.set(-sign * 0.008, -0.122, 0);
  markDetail(elbowAxle);
  arm.add(elbowAxle);

  // 4. Bulky Industrial Forearm Gauntlet w/ Luminous Electric Ring & Yellow Cuff
  const forearm = new THREE.Group();
  forearm.position.set(-sign * 0.006, -0.198, 0.005);

  // Voluminous turned octagonal-industrial graphite housing
  const forearmBody = new THREE.Mesh(
    getCachedFuseLathe(
      'fuse_forearm_body',
      [
        [0.01, -0.060],
        [0.082, -0.058],
        [0.088, -0.022],
        [0.088, 0.048],
        [0.072, 0.066],
        [0.01, 0.066],
      ],
      16
    ),
    mats.graphitePrimary
  );
  forearm.add(forearmBody);

  // Brushed silver upper cuff ring at elbow entrance
  const forearmTopRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.084, 0.090, 0.018, 20),
    mats.silverMetallic
  );
  forearmTopRing.position.y = 0.046;
  forearm.add(forearmTopRing);

  // Outer vertical graphite locking strap bridging upper ring over luminous ring
  const outerBrace = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.096, 0.036),
    mats.graphiteHighlight
  );
  outerBrace.position.set(sign * 0.086, 0.006, 0);
  markDetail(outerBrace);
  forearm.add(outerBrace);

  const braceBolt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.016, 8),
    mats.silverMetallic
  );
  braceBolt.rotation.z = Math.PI / 2;
  braceBolt.position.set(sign * 0.095, 0.032, 0);
  markDetail(braceBolt);
  forearm.add(braceBolt);

  // Wide Luminous Yellow Conductive Ring encircling forearm
  const forearmGlowRing = new THREE.Mesh(
    getCachedFuseLathe(
      'fuse_forearm_glow_ring',
      [
        [0.080, -0.038],
        [0.097, -0.034],
        [0.099, -0.018],
        [0.097, -0.002],
        [0.080, 0.002],
      ],
      24
    ),
    mats.luminousYellow
  );
  markDetail(forearmGlowRing, `forearm_glow_ring_${side}`);
  forearm.add(forearmGlowRing);

  const forearmRingHalo = createCharacterLedOrbHalo(0xffaa00, 0.122, 0.26, `forearm_ring_halo_${side}`);
  forearmRingHalo.position.set(0, -0.018, 0);
  forearm.add(forearmRingHalo);
  ex.add(forearmRingHalo);

  // Heavy metallic electric-yellow wrist cuff collar
  const wristYellowCuff = new THREE.Mesh(
    getCachedFuseLathe(
      'fuse_wrist_yellow_cuff',
      [
        [0.01, -0.072],
        [0.080, -0.070],
        [0.092, -0.058],
        [0.092, -0.036],
        [0.078, -0.032],
        [0.01, -0.032],
      ],
      24
    ),
    mats.electricYellow
  );
  forearm.add(wristYellowCuff);

  arm.add(forearm);

  // 5. Heavy Mechanical 5-Finger Graphite Fist w/ Yellow Knuckle Armor Plate
  const hand = new THREE.Group();
  hand.position.set(-sign * 0.006, -0.304, 0.008);

  const wristPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.040, 0.042, 0.024, 12),
    mats.graphiteDark
  );
  markDetail(wristPin);
  hand.add(wristPin);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.056, 0.066), mats.graphiteDark);
  palm.position.set(0, -0.022, 0.002);
  markDetail(palm);
  hand.add(palm);

  // Graphite dorsal hand armor
  const dorsalGuard = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_hand_dorsal',
      [
        [-0.032, -0.024],
        [0.032, -0.024],
        [0.028, 0.022],
        [-0.028, 0.022],
      ],
      0.022,
      0.004,
      0.004,
      2
    ),
    mats.graphitePrimary
  );
  dorsalGuard.rotation.y = sign * (Math.PI / 2);
  dorsalGuard.position.set(sign * 0.030, -0.018, 0.002);
  markDetail(dorsalGuard);
  hand.add(dorsalGuard);

  // Distinctive Electric-Yellow Knuckle Guard Band + Twin Silver Bolts (reference match!)
  const knuckleYellowBar = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_hand_yellow_knuckle',
      [
        [-0.034, -0.010],
        [0.034, -0.010],
        [0.032, 0.010],
        [-0.032, 0.010],
      ],
      0.018,
      0.003,
      0.003,
      2
    ),
    mats.electricYellow
  );
  knuckleYellowBar.rotation.y = sign * (Math.PI / 2);
  knuckleYellowBar.position.set(sign * 0.036, -0.026, 0.002);
  markDetail(knuckleYellowBar);
  hand.add(knuckleYellowBar);

  for (const kz of [-0.018, 0.022]) {
    const kBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.010, 8),
      mats.silverMetallic
    );
    kBolt.rotation.z = Math.PI / 2;
    kBolt.position.set(sign * 0.044, -0.026, kz);
    markDetail(kBolt);
    hand.add(kBolt);
  }

  for (let fi = 0; fi < 4; fi++) {
    const fz = -0.024 + fi * 0.016;
    const prox = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.029, 0.013), mats.graphitePrimary);
    prox.position.set(sign * 0.012, -0.056, fz);
    prox.rotation.z = sign * 0.36;
    markDetail(prox);
    hand.add(prox);

    const dist = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.022, 0.012), mats.graphiteDark);
    dist.position.set(-sign * 0.005, -0.071, fz);
    dist.rotation.z = sign * 1.05;
    markDetail(dist);
    hand.add(dist);

    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, 0.014, 6),
      mats.silverMetallic
    );
    pin.rotation.x = Math.PI / 2;
    pin.position.set(sign * 0.005, -0.064, fz);
    markDetail(pin);
    hand.add(pin);
  }

  const thumbBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.023, 0.026, 0.018),
    mats.graphitePrimary
  );
  thumbBase.position.set(-sign * 0.028, -0.030, 0.032);
  thumbBase.rotation.set(0.32, -sign * 0.38, -sign * 0.32);
  markDetail(thumbBase);
  hand.add(thumbBase);

  const thumbTip = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.020, 0.015), mats.graphiteDark);
  thumbTip.position.set(-sign * 0.018, -0.048, 0.038);
  thumbTip.rotation.set(0.24, -sign * 0.35, sign * 0.56);
  markDetail(thumbTip);
  hand.add(thumbTip);

  arm.add(hand);

  return { group: arm, exclude: ex };
}

function buildLeg(mats: FusePBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const leg = new THREE.Group();
  leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
  const sign = side === 'left' ? -1 : 1;
  leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Hip Ball Joint
  const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mats.graphiteDark);
  markDetail(hipJoint, 'hip_joint');
  leg.add(hipJoint);

  // 2. Compact Segmented Graphite Thigh Armor
  const thighCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.050, 0.096, 14),
    mats.graphiteDark
  );
  thighCore.position.set(0, -0.056, 0);
  markDetail(thighCore);
  leg.add(thighCore);

  const thighPlate = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_thigh_plate',
      [
        [-0.056, 0.042],
        [0.056, 0.042],
        [0.050, -0.042],
        [-0.050, -0.042],
      ],
      0.094,
      0.008,
      0.008,
      2
    ),
    mats.graphitePrimary
  );
  thighPlate.position.set(0, -0.062, 0.008);
  leg.add(thighPlate);

  // 3. Rotary Knee Joint + Prominent Angular Electric-Yellow Beveled Kneecap Shield
  const kneeDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.122, 18),
    mats.graphiteDark
  );
  kneeDrum.rotation.z = Math.PI / 2;
  kneeDrum.position.set(0, -0.118, 0.006);
  markDetail(kneeDrum);
  leg.add(kneeDrum);

  const kneeSideCap = new THREE.Mesh(
    getCachedFuseRing('fuse_knee_silver_ring', 0.016, 0.036, 0.014, 0.003, 18),
    mats.silverMetallic
  );
  kneeSideCap.rotation.y = Math.PI / 2;
  kneeSideCap.position.set(sign * 0.062, -0.118, 0.006);
  markDetail(kneeSideCap);
  leg.add(kneeSideCap);

  // Bold beveled polygonal yellow kneecap shield (matches reference silhouette!)
  const kneeShield = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_knee_yellow_shield',
      [
        [-0.044, 0.046],
        [0.044, 0.046],
        [0.052, 0.002],
        [0.034, -0.048],
        [-0.034, -0.048],
        [-0.052, 0.002],
      ],
      0.028,
      0.007,
      0.007,
      2
    ),
    mats.electricYellow
  );
  kneeShield.position.set(0, -0.106, 0.062);
  kneeShield.rotation.x = -0.18;
  leg.add(kneeShield);

  // 4. Flared Graphite Shin Guard + 3 Horizontal Amber Power Bars + Vertical Inner Light + Silver Collar
  const shinCarapace = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_shin_carapace',
      [
        [-0.062, 0.058],
        [0.062, 0.058],
        [0.082, -0.064],
        [-0.082, -0.064],
      ],
      0.128,
      0.009,
      0.009,
      2
    ),
    mats.graphitePrimary
  );
  shinCarapace.position.set(0, -0.186, 0.008);
  leg.add(shinCarapace);

  // Recessed front cavity with 3 stacked horizontal glowing amber bars (reference signature!)
  const shinSlotCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.072, 0.020),
    mats.cavityDark
  );
  shinSlotCavity.position.set(0, -0.186, 0.070);
  shinSlotCavity.rotation.x = -0.08;
  markDetail(shinSlotCavity);
  leg.add(shinSlotCavity);

  for (let bi = 0; bi < 3; bi++) {
    const shinBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.013, 0.014),
      mats.luminousYellow
    );
    shinBar.position.set(0, -0.164 - bi * 0.022, 0.075 - bi * 0.002);
    shinBar.rotation.x = -0.08;
    markDetail(shinBar, `shin_amber_bar_${side}_${bi}`);
    leg.add(shinBar);
  }

  const shinHalo = createCharacterLedDiscHalo(0xffaa00, 0.064, 0.32, `shin_amber_halo_${side}`);
  shinHalo.position.set(0, -0.186, 0.086);
  shinHalo.rotation.x = -0.08;
  leg.add(shinHalo);
  ex.add(shinHalo);

  // Subtle vertical luminous amber strips on upper inner/outer shin seam
  const innerShinGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.062, 0.016),
    mats.luminousYellow
  );
  innerShinGlow.position.set(-sign * 0.058, -0.182, 0.052);
  innerShinGlow.rotation.set(-0.08, -sign * 0.42, sign * 0.08);
  markDetail(innerShinGlow, `shin_side_glow_${side}`);
  leg.add(innerShinGlow);

  // Thick Brushed Silver Metallic Ankle Collar Band wrapping lower shin (reference match!)
  const ankleSilverCollar = new THREE.Mesh(
    getCachedFuseLathe(
      'fuse_boot_ankle_silver_collar',
      [
        [0.01, -0.028],
        [0.104, -0.026],
        [0.106, 0.020],
        [0.086, 0.028],
        [0.01, 0.028],
      ],
      16
    ),
    mats.silverMetallic
  );
  ankleSilverCollar.position.set(0, -0.246, 0.016);
  ankleSilverCollar.rotation.x = 0.20;
  leg.add(ankleSilverCollar);

  // 5. Heavy Wide Grounded Boot (Graphite Carapace + Yellow Toe Bumper + Wide Amber Front Light, sole y=-0.340)
  const bootAnkleSideDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.194, 16),
    mats.graphiteDark
  );
  bootAnkleSideDisc.rotation.z = Math.PI / 2;
  bootAnkleSideDisc.position.set(0, -0.292, -0.018);
  markDetail(bootAnkleSideDisc);
  leg.add(bootAnkleSideDisc);

  const bootSideCap = new THREE.Mesh(
    getCachedFuseRing('fuse_ankle_silver_cap', 0.014, 0.028, 0.010, 0.002, 16),
    mats.silverMetallic
  );
  bootSideCap.rotation.y = Math.PI / 2;
  bootSideCap.position.set(sign * 0.098, -0.292, -0.018);
  markDetail(bootSideCap);
  leg.add(bootSideCap);

  // Wide lower yellow perimeter bumper wrapping toe and sides
  const bootYellowBumper = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_boot_yellow_bumper',
      [
        [-0.094, 0.018],
        [0.094, 0.018],
        [0.102, -0.016],
        [-0.102, -0.016],
      ],
      0.202,
      0.007,
      0.007,
      2
    ),
    mats.electricYellow
  );
  bootYellowBumper.position.set(0, -0.296, 0.024);
  leg.add(bootYellowBumper);

  // Heavy rounded graphite upper boot carapace
  const bootGraphiteInstep = new THREE.Mesh(
    getCachedFuseBeveledPlate(
      'fuse_boot_graphite_instep',
      [
        [-0.080, 0.032],
        [0.080, 0.032],
        [0.090, -0.022],
        [-0.090, -0.022],
      ],
      0.160,
      0.009,
      0.009,
      2
    ),
    mats.graphitePrimary
  );
  bootGraphiteInstep.position.set(0, -0.282, 0.050);
  leg.add(bootGraphiteInstep);

  // Yellow instep top armor bar across the top of the boot bridge
  const instepYellowBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.086, 0.020, 0.048),
    mats.electricYellow
  );
  instepYellowBar.position.set(0, -0.256, 0.072);
  instepYellowBar.rotation.x = 0.24;
  markDetail(instepYellowBar);
  leg.add(instepYellowBar);

  // Wide glowing amber front toe vent recessed neatly in dark cavity
  const toeVentFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.108, 0.026, 0.024),
    mats.cavityDark
  );
  toeVentFrame.position.set(0, -0.298, 0.130);
  markDetail(toeVentFrame);
  leg.add(toeVentFrame);

  const toeVentGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.016, 0.018),
    mats.luminousYellow
  );
  toeVentGlow.position.set(0, -0.298, 0.136);
  markDetail(toeVentGlow, `toe_amber_vent_${side}`);
  leg.add(toeVentGlow);

  const toeHalo = createCharacterLedDiscHalo(0xffaa00, 0.084, 0.36, `toe_amber_halo_${side}`);
  toeHalo.position.set(0, -0.298, 0.148);
  leg.add(toeHalo);
  ex.add(toeHalo);

  // Lugged dark graphite sole: center y = -0.326, height = 0.028 => bottom exactly -0.340!
  const soleBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.194, 0.028, 0.222),
    mats.graphiteDark
  );
  soleBase.position.set(0, -0.326, 0.024);
  leg.add(soleBase);

  return { group: leg, exclude: ex };
}

/**
 * Updates Fuse's jagged 3D coil electrical discharge arcs dynamically in place
 * with zero per-frame allocations.
 */
export function updateFuseLightningArcs(
  root: THREE.Object3D,
  time: number,
  intensity = 0.55
): void {
  const arcsGroup = root.getObjectByName('fuseLightningArcs') as THREE.Group | undefined;
  if (!arcsGroup) return;
  updateFuseLightningArcsGroup(arcsGroup, time, intensity);
}

const _arcPtA = new THREE.Vector3();
const _arcPtB = new THREE.Vector3();
const _arcDir = new THREE.Vector3();
const _arcUp = new THREE.Vector3(0, 1, 0);

function updateFuseLightningArcsGroup(
  arcsGroup: THREE.Group,
  time: number,
  intensity: number
): void {
  const arcChains = arcsGroup.userData.arcChains as
    | Array<{
        segments: THREE.Mesh[];
        joints: THREE.Mesh[];
        numPts: number;
        chainIndex: number;
      }>
    | undefined;
  if (!arcChains || arcChains.length === 0) return;

  const snapInterval = intensity > 0.85 ? 0.045 : 0.095;
  const lastSnap = (arcsGroup.userData.lastSnapTime as number) ?? -999;
  if (time - lastSnap < snapInterval && time >= lastSnap) return;
  arcsGroup.userData.lastSnapTime = time;

  // Pseudo-random deterministic jitter seeded by quantized time step
  const stepSeed = Math.floor(time / snapInterval);
  const hash = (n: number) => {
    const x = Math.sin(stepSeed * 12.9898 + n * 78.233) * 43758.5453;
    return x - Math.floor(x) - 0.5;
  };

  for (let ci = 0; ci < arcChains.length; ci++) {
    const chain = arcChains[ci];
    const numPts = chain.numPts;
    const visible = ci < 2 || intensity > 0.65 || (stepSeed + ci) % 3 !== 0;

    for (let si = 0; si < chain.segments.length; si++) {
      chain.segments[si].visible = visible;
    }
    for (let ji = 0; ji < chain.joints.length; ji++) {
      chain.joints[ji].visible = visible;
    }
    if (!visible) continue;

    let sx: number, sy: number, sz: number, ex: number, ey: number, ez: number;
    let archLift = 0.165;
    let jitterScale = 0.054 + intensity * 0.036;

    if (ci < 2) {
      // Main overhead 3D bolts arching cleanly above back helmet rim from left coil tip to right coil tip
      sx = -0.371;
      sy = 0.398;
      sz = -0.269;
      ex = 0.371;
      ey = 0.398;
      ez = -0.269;
      archLift = ci === 0 ? 0.175 : 0.120;
    } else {
      // Lateral corona bolts crackling down the outer coil housings
      const side = ci === 2 ? -1 : 1;
      sx = side * 0.371;
      sy = 0.398;
      sz = -0.269;
      ex = side * 0.278;
      ey = 0.162;
      ez = -0.198;
      archLift = 0.052;
      jitterScale *= 0.80;
    }

    // Compute jagged polyline vertices cleanly and orient each 3D bolt segment between consecutive vertices
    let prevX = sx;
    let prevY = sy;
    let prevZ = sz;

    for (let i = 1; i < numPts; i++) {
      const t = i / (numPts - 1);
      const env = Math.sin(t * Math.PI);
      const nx =
        THREE.MathUtils.lerp(sx, ex, t) + hash(ci * 37 + i * 3 + 0) * jitterScale * env;
      const ny =
        THREE.MathUtils.lerp(sy, ey, t) +
        archLift * env +
        hash(ci * 37 + i * 3 + 1) * jitterScale * env;
      const nz =
        THREE.MathUtils.lerp(sz, ez, t) + hash(ci * 37 + i * 3 + 2) * jitterScale * env;

      _arcPtA.set(prevX, prevY, prevZ);
      _arcPtB.set(nx, ny, nz);
      _arcDir.subVectors(_arcPtB, _arcPtA);
      const segLen = Math.max(0.002, _arcDir.length());
      _arcDir.divideScalar(segLen);

      const segMesh = chain.segments[i - 1];
      segMesh.position.addVectors(_arcPtA, _arcPtB).multiplyScalar(0.5);
      segMesh.quaternion.setFromUnitVectors(_arcUp, _arcDir);
      segMesh.scale.set(1, segLen, 1);

      if (i - 1 < chain.joints.length) {
        chain.joints[i - 1].position.copy(_arcPtB);
      }

      prevX = nx;
      prevY = ny;
      prevZ = nz;
    }
  }
}

export function buildFuseModel(_charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  const mats = createFuseMaterials();

  const headAssembly = buildHead(mats);
  const torsoAssembly = buildTorso(mats);
  const leftArmAssembly = buildArm(mats, 'left');
  const rightArmAssembly = buildArm(mats, 'right');
  const leftLegAssembly = buildLeg(mats, 'left');
  const rightLegAssembly = buildLeg(mats, 'right');

  finalizeCharacterModel(root, 'fuse', [
    headAssembly,
    torsoAssembly,
    leftArmAssembly,
    rightArmAssembly,
    leftLegAssembly,
    rightLegAssembly,
  ]);

  root.userData.fuseEnergyMats = {
    luminousYellow: mats.luminousYellow,
    luminousHot: mats.luminousHot,
    electricYellow: mats.electricYellow,
  } satisfies FuseEnergyMaterials;

  return root;
}
