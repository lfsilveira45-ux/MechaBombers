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
import { createMagicShieldMaterials } from '../shaders/magicShieldShader';
import {
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  getCharCrystalNormalTex,
  getAegisShieldFaceTexture,
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
  createPureBlackVisorScreenMaterial,
} from './characterMaterials';
import {
  getCachedAegisArmorPatch,
  getCachedAegisBeveledPlate,
  getCachedAegisBrowBrim,
  getCachedAegisCutDiamond,
  getCachedAegisKiteFrame,
  getCachedAegisLathe,
  getCachedAegisPauldronShell,
  getCachedAegisRing,
  getCachedAegisTopCrest,
  getCachedAegisVisorLens,
} from './aegisGeometry';

function markDetail(obj: THREE.Object3D, name?: string): THREE.Object3D {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

export interface AegisEnergyMaterials {
  cyanEmissive: THREE.MeshStandardMaterial;
  cyanHotCore: THREE.MeshStandardMaterial;
  cyanCrystalOuter: THREE.MeshPhysicalMaterial;
  cyanCrystalCore: THREE.MeshStandardMaterial;
  dorsalHexMat: THREE.ShaderMaterial;
}

interface AegisPBRMaterials extends AegisEnergyMaterials {
  whitePrimary: THREE.MeshPhysicalMaterial;
  whiteSecondary: THREE.MeshPhysicalMaterial;
  shieldArmorTeal: THREE.MeshPhysicalMaterial;
  goldMetallic: THREE.MeshPhysicalMaterial;
  silverMetallic: THREE.MeshStandardMaterial;
  graphiteStructural: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
}

function createDorsalHexBarrierMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uColorEdge: { value: new THREE.Color(0x00f5ff) },
      uColorGrid: { value: new THREE.Color(0x00b4d8) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vLocalXY;
      void main() {
        vLocalXY = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorEdge;
      uniform vec3 uColorGrid;
      varying vec2 vLocalXY;

      float hexCellDist(vec2 p) {
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(p, r) - h;
        vec2 b = mod(p - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        return 0.5 - max(abs(gv.x), dot(abs(gv), normalize(r)));
      }

      // Signed distance to a pointy-top regular hexagon of apothem R (flat vertical sides at +-R)
      float hexBoundaryDist(vec2 p, float apothem) {
        p = abs(p);
        float c = dot(p, vec2(0.5, 0.8660254));
        return max(c, p.x) - apothem;
      }

      void main() {
        float apothem = 0.49;
        float bd = hexBoundaryDist(vLocalXY, apothem);
        if (bd > 0.026) discard;

        // Sharp crisp glowing cyan outer border + soft halo bloom around rim
        float outerBorder = 1.0 - smoothstep(0.0, 0.018, abs(bd));
        float innerRimFade = smoothstep(-0.16, 0.0, bd);
        float centerClear = smoothstep(0.06, 0.24, length(vLocalXY));

        // Clean honeycomb grid across interior
        float cellEdge = hexCellDist(vLocalXY * 12.0);
        float gridLine = 1.0 - smoothstep(0.018, 0.066, cellEdge);

        float scan = 0.74 + 0.26 * sin(vLocalXY.y * 8.5 - uTime * 3.2);
        float baseTint = (0.08 + 0.14 * innerRimFade) * (0.45 + 0.55 * centerClear);
        float alpha = clamp((baseTint + gridLine * (0.18 + 0.24 * innerRimFade) * centerClear + outerBorder * 0.86) * scan * uIntensity, 0.0, 0.94);

        vec3 col = mix(uColorGrid, uColorEdge, clamp(outerBorder * 0.94 + innerRimFade * 0.45, 0.0, 1.0));
        gl_FragColor = vec4(col * (1.05 + outerBorder * 0.55) * uIntensity, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createAegisMaterials(): AegisPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const crystalNormal = getCharCrystalNormalTex();
  const shieldFaceTex = getAegisShieldFaceTexture();
  const visorTex = getRobotVisorTexture('aegis', 'idle');

  const whitePrimary = new THREE.MeshPhysicalMaterial({
    color: 0xeef2f9,
    roughness: 0.23,
    roughnessMap: armorRough,
    metalness: 0.16,
    clearcoat: 0.58,
    clearcoatRoughness: 0.14,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 1.08,
  });

  const whiteSecondary = new THREE.MeshPhysicalMaterial({
    color: 0xcdd5e2,
    roughness: 0.25,
    roughnessMap: armorRough,
    metalness: 0.34,
    clearcoat: 0.44,
    clearcoatRoughness: 0.18,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    envMapIntensity: 1.08,
  });

  const shieldArmorTeal = new THREE.MeshPhysicalMaterial({
    color: 0x3bd8e8,
    map: shieldFaceTex,
    emissive: 0x064a5a,
    emissiveIntensity: 0.38,
    roughness: 0.18,
    roughnessMap: armorRough,
    metalness: 0.64,
    clearcoat: 0.72,
    clearcoatRoughness: 0.10,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    envMapIntensity: 1.28,
  });

  const goldMetallic = new THREE.MeshPhysicalMaterial({
    color: 0xf4ba3e,
    roughness: 0.18,
    roughnessMap: armorRough,
    metalness: 0.88,
    clearcoat: 0.56,
    clearcoatRoughness: 0.10,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.10, 0.10),
    envMapIntensity: 1.32,
  });

  const silverMetallic = new THREE.MeshStandardMaterial({
    color: 0xbec7d5,
    roughness: 0.18,
    metalness: 0.90,
    envMapIntensity: 1.24,
  });

  const graphiteStructural = new THREE.MeshStandardMaterial({
    color: 0x1d2534,
    roughness: 0.44,
    roughnessMap: carbonRough,
    metalness: 0.62,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 0.94,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.62,
    metalness: 0.36,
    envMapIntensity: 0.50,
  });

  const cyanEmissive = new THREE.MeshStandardMaterial({
    color: 0x00f2ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.25,
    roughness: 0.14,
    metalness: 0.06,
    toneMapped: false,
  });

  const cyanHotCore = new THREE.MeshStandardMaterial({
    color: 0xe6ffff,
    emissive: 0x8efaff,
    emissiveIntensity: 2.95,
    roughness: 0.08,
    metalness: 0.04,
    toneMapped: false,
  });

  const cyanCrystalOuter = new THREE.MeshPhysicalMaterial({
    color: 0x1ae8ff,
    emissive: 0x00aacc,
    emissiveIntensity: 0.52,
    roughness: 0.05,
    metalness: 0.10,
    ior: 1.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    envMapIntensity: 1.48,
    flatShading: true,
  });

  const cyanCrystalCore = new THREE.MeshStandardMaterial({
    color: 0xe4ffff,
    emissive: 0x00f6ff,
    emissiveIntensity: 2.45,
    roughness: 0.08,
    metalness: 0.06,
    toneMapped: false,
    flatShading: true,
  });

  const visorScreen = createPureBlackVisorScreenMaterial(visorTex, 3.35);

  const visorGlass = createCleanVisorGlassMaterial(0x040b18);

  const dorsalHexMat = createDorsalHexBarrierMaterial();

  return {
    whitePrimary,
    whiteSecondary,
    shieldArmorTeal,
    goldMetallic,
    silverMetallic,
    graphiteStructural,
    cavityDark,
    cyanEmissive,
    cyanHotCore,
    cyanCrystalOuter,
    cyanCrystalCore,
    visorScreen,
    visorGlass,
    dorsalHexMat,
  };
}

function buildHead(mats: AegisPBRMaterials): LimbAssembly {
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Cranium Chassis & Helmet Silhouette Outline
  const innerCranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.276, 28, 22),
    mats.cavityDark
  );
  innerCranium.scale.set(1.04, 0.90, 0.99);
  innerCranium.position.y = 0.004;
  markDetail(innerCranium, 'head_inner_chassis');
  head.add(innerCranium);

  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.70),
    getOutlineMaterial(0x05050b)
  );
  domeOutline.scale.set(0.314 * 1.032, 0.270 * 1.032, 0.300 * 1.032);
  domeOutline.position.y = 0.004;
  domeOutline.name = 'helmet_silhouette_outline';
  domeOutline.userData.isOutline = true;
  domeOutline.userData.noOutline = true;
  head.add(domeOutline);

  // 2. Segmented White Helmet Dome Carapace (Left/Right Crown + Side Temple Plates + Rear Carapace)
  for (const s of [-1, 1]) {
    const crownDome = new THREE.Mesh(
      getCachedAegisArmorPatch(`aegis_head_dome_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.290,
        ry: 0.246,
        rz: 0.278,
        phiStart: s > 0 ? 0.036 : -1.56,
        phiEnd: s > 0 ? 1.56 : -0.036,
        thetaStart: 0.32,
        thetaEnd: 1.46,
        thickness: 0.022,
        bevelInset: 0.006,
        segPhi: 24,
        segTheta: 12,
      }),
      mats.whitePrimary
    );
    crownDome.position.y = 0.004;
    markDetail(crownDome, `helmet_dome_${s > 0 ? 'R' : 'L'}`);
    head.add(crownDome);

    const sideTemple = new THREE.Mesh(
      getCachedAegisArmorPatch(`aegis_head_side_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.287,
        ry: 0.243,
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
      mats.whiteSecondary
    );
    sideTemple.position.y = 0.004;
    markDetail(sideTemple, `helmet_side_${s > 0 ? 'R' : 'L'}`);
    head.add(sideTemple);

    // Subtle dark armor panel seam + tiny silver bolts on helmet dome
    for (const [rx, ry, rz] of [
      [s * 0.145, 0.180, 0.194],
      [s * 0.226, 0.132, 0.140],
    ]) {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.014, 8),
        mats.silverMetallic
      );
      bolt.position.set(rx, ry, rz);
      bolt.rotation.set(0.75, s * 0.45, 0);
      markDetail(bolt);
      head.add(bolt);
    }
  }

  // Rear Sculpted White & Silver Helmet Carapace (tight hairline panel gap, zero open dark tear)
  const rearUpper = new THREE.Mesh(
    getCachedAegisArmorPatch('aegis_head_rear_up_v2', {
      rx: 0.290,
      ry: 0.246,
      rz: 0.278,
      phiStart: 1.52,
      phiEnd: Math.PI * 2 - 1.52,
      thetaStart: 0.025,
      thetaEnd: 1.46,
      thickness: 0.022,
      bevelInset: 0.005,
      segPhi: 28,
      segTheta: 12,
    }),
    mats.whitePrimary
  );
  rearUpper.position.y = 0.004;
  markDetail(rearUpper, 'helmet_rear_upper');
  head.add(rearUpper);

  const rearLower = new THREE.Mesh(
    getCachedAegisArmorPatch('aegis_head_rear_low_v2', {
      rx: 0.287,
      ry: 0.240,
      rz: 0.275,
      phiStart: 1.54,
      phiEnd: Math.PI * 2 - 1.54,
      thetaStart: -0.52,
      thetaEnd: 0.015,
      thickness: 0.022,
      bevelInset: 0.005,
      segPhi: 26,
      segTheta: 10,
    }),
    mats.whiteSecondary
  );
  rearLower.position.y = 0.004;
  markDetail(rearLower, 'helmet_rear_lower');
  head.add(rearLower);

  const rearSpinePlate = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_head_rear_plate_v2',
      [
        [-0.036, -0.068],
        [0.036, -0.068],
        [0.042, 0.064],
        [-0.042, 0.064],
      ],
      0.024,
      0.004,
      0.004,
      2
    ),
    mats.graphiteStructural
  );
  rearSpinePlate.position.set(0, 0.004, -0.298);
  markDetail(rearSpinePlate, 'helmet_rear_spine');
  head.add(rearSpinePlate);

  const rearSpineCyan = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.084, 0.014),
    mats.cyanEmissive
  );
  rearSpineCyan.position.set(0, 0.004, -0.308);
  markDetail(rearSpineCyan, 'helmet_rear_cyan_strip');
  head.add(rearSpineCyan);

  const rearSpineHalo = createCharacterLedDiscHalo(0x00eeff, 0.068, 0.32, 'aegis_rear_spine_halo');
  rearSpineHalo.position.set(0, 0.004, -0.318);
  ex.add(rearSpineHalo);
  head.add(rearSpineHalo);

  // 3. Arched Top Gold Crest w/ Recessed Luminous Cyan Energy Channel (Signature Guardian Crown!)
  const crestBase = new THREE.Mesh(
    getCachedAegisTopCrest(
      'aegis_crest_graphite_base',
      1.0,
      0.244,
      0.276,
      0.52,
      2.34,
      0.088,
      0.028,
      0.003,
      32
    ),
    mats.graphiteStructural
  );
  crestBase.position.y = 0.004;
  markDetail(crestBase, 'helmet_crest_base');
  head.add(crestBase);

  const crestGold = new THREE.Mesh(
    getCachedAegisTopCrest(
      'aegis_crest_gold_arch_v2',
      0.92,
      0.256,
      0.286,
      0.56,
      2.22,
      0.082,
      0.058,
      0.005,
      32
    ),
    mats.goldMetallic
  );
  crestGold.position.y = 0.004;
  markDetail(crestGold, 'helmet_crest_gold');
  head.add(crestGold);

  // Sweeping luminous cyan energy strip embedded along top & forehead face of the gold crest
  const crestCyanInlay = new THREE.Mesh(
    getCachedAegisTopCrest(
      'aegis_crest_cyan_inlay_v2',
      1.0,
      0.274,
      0.304,
      0.58,
      2.14,
      0.036,
      0.044,
      0.0025,
      32
    ),
    mats.cyanHotCore
  );
  crestCyanInlay.position.y = 0.004;
  markDetail(crestCyanInlay, 'helmet_crest_cyan_inlay');
  head.add(crestCyanInlay);

  const crestCyanHalo = createCharacterLedOrbHalo(0x00f4ff, 0.082, 0.34, 'aegis_crest_halo');
  crestCyanHalo.position.set(0, 0.285, 0.140);
  ex.add(crestCyanHalo);
  head.add(crestCyanHalo);

  // Silver clamp pin at front tip of crest
  const crestFrontClamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.082, 0.024, 0.022),
    mats.silverMetallic
  );
  crestFrontClamp.position.set(0, 0.146, 0.258);
  crestFrontClamp.rotation.x = 0.96;
  markDetail(crestFrontClamp);
  head.add(crestFrontClamp);

  // 4. Sculpted Curved Metallic Gold Eyebrow Brow Guard above Visor
  const browUnder = new THREE.Mesh(
    getCachedAegisBrowBrim(
      'aegis_brow_under',
      0.272,
      0.264,
      0.044,
      0.018,
      Math.PI * 0.56,
      24
    ),
    mats.cavityDark
  );
  browUnder.position.set(0, 0.076, 0.010);
  browUnder.rotation.x = 0.06;
  markDetail(browUnder);
  head.add(browUnder);

  const browGold = new THREE.Mesh(
    getCachedAegisBrowBrim(
      'aegis_brow_gold',
      0.276,
      0.268,
      0.062,
      0.032,
      Math.PI * 0.62,
      28
    ),
    mats.goldMetallic
  );
  browGold.position.set(0, 0.088, 0.010);
  browGold.rotation.x = 0.06;
  head.add(browGold);

  for (const s of [-1, 1]) {
    const browSocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.042, 0.048),
      mats.whiteSecondary
    );
    browSocket.position.set(s * 0.240, 0.082, 0.146);
    browSocket.rotation.set(0.08, s * 0.86, 0);
    markDetail(browSocket);
    head.add(browSocket);

    const browRivet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.016, 10),
      mats.silverMetallic
    );
    browRivet.rotation.z = Math.PI / 2;
    browRivet.position.set(s * 0.260, 0.082, 0.144);
    browRivet.rotation.y = -s * 0.45;
    markDetail(browRivet);
    head.add(browRivet);
  }

  // 5. Recessed Glossy Black Panoramic Visor Display + Protective Glass Lens
  const visorScreen = new THREE.Mesh(
    getCachedAegisVisorLens('aegis_visor_screen', 0.278, 0.238, 0.274, 0.172, Math.PI * 0.56),
    mats.visorScreen
  );
  visorScreen.name = 'head_screen_mesh';
  visorScreen.position.set(0, 0.002, 0.008);
  visorScreen.renderOrder = 11;
  visorScreen.userData.charId = 'aegis';
  head.add(visorScreen);
  ex.add(visorScreen);

  const visorGlass = new THREE.Mesh(
    getCachedAegisVisorLens('aegis_visor_glass', 0.284, 0.244, 0.280, 0.178, Math.PI * 0.58),
    mats.visorGlass
  );
  visorGlass.name = 'visor_glass_lens';
  visorGlass.position.set(0, 0.002, 0.012);
  visorGlass.renderOrder = 12;
  markDetail(visorGlass, 'visor_glass_lens');
  head.add(visorGlass);
  ex.add(visorGlass);

  // 6. Segmented Lower White Chin / Jaw Guard w/ Dual Respirator Vents
  for (const s of [-1, 1]) {
    const chinHalf = new THREE.Mesh(
      getCachedAegisArmorPatch(`aegis_head_chin_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.288,
        ry: 0.242,
        rz: 0.278,
        phiStart: s > 0 ? 0.022 : -0.92,
        phiEnd: s > 0 ? 0.92 : -0.022,
        thetaStart: -0.78,
        thetaEnd: -0.22,
        thickness: 0.024,
        bevelInset: 0.006,
        segPhi: 18,
        segTheta: 10,
      }),
      mats.whitePrimary
    );
    chinHalf.position.y = 0.004;
    markDetail(chinHalf, `helmet_chin_${s > 0 ? 'R' : 'L'}`);
    head.add(chinHalf);

    // Dual recessed dark horizontal respirator cheek vents (reference match!)
    for (let v = 0; v < 2; v++) {
      const ventSlot = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.010, 0.018),
        mats.cavityDark
      );
      ventSlot.position.set(s * 0.118, -0.098 - v * 0.022, 0.248 - v * 0.010);
      ventSlot.rotation.set(0.30, s * 0.42, -s * 0.06);
      markDetail(ventSlot);
      head.add(ventSlot);
    }
  }

  const chinUnder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.170, 0.130, 0.046, 16),
    mats.graphiteStructural
  );
  chinUnder.scale.set(1.10, 1.0, 1.02);
  chinUnder.position.set(0, -0.188, 0.050);
  markDetail(chinUnder);
  head.add(chinUnder);

  // 7. Circular Side Ear Modules (Graphite Base + Gold Housing Ring + Protruding Glowing Cyan Dome Lens)
  for (const s of [-1, 1]) {
    const earPod = new THREE.Group();
    earPod.name = s < 0 ? 'leftEar' : 'rightEar';
    earPod.position.set(s * 0.286, 0.002, -0.006);

    const earHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.110, 0.116, 0.046, 28),
      mats.graphiteStructural
    );
    earHub.rotation.z = Math.PI / 2;
    markDetail(earHub);
    earPod.add(earHub);

    // Sculpted white rear tab/clamp hugging helmet side
    const earWhiteTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.064, 0.052),
      mats.whitePrimary
    );
    earWhiteTab.position.set(s * 0.014, 0.072, -0.028);
    earWhiteTab.rotation.x = -0.35;
    markDetail(earWhiteTab);
    earPod.add(earWhiteTab);

    // Thick beveled metallic gold ear housing ring
    const earGoldRing = new THREE.Mesh(
      getCachedAegisRing('aegis_ear_gold_ring', 0.070, 0.112, 0.036, 0.006, 32),
      mats.goldMetallic
    );
    earGoldRing.rotation.y = s * (Math.PI / 2);
    earGoldRing.position.x = s * 0.024;
    earPod.add(earGoldRing);

    // Recessed dark ring socket
    const earSocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.016, 24),
      mats.cavityDark
    );
    earSocket.rotation.z = Math.PI / 2;
    earSocket.position.x = s * 0.028;
    markDetail(earSocket);
    earPod.add(earSocket);

    // Outer cyan halo rim
    const earGlowRim = new THREE.Mesh(
      getCachedAegisRing('aegis_ear_cyan_ring', 0.052, 0.070, 0.014, 0.002, 28),
      mats.cyanEmissive
    );
    earGlowRim.rotation.y = s * (Math.PI / 2);
    earGlowRim.position.x = s * 0.036;
    markDetail(earGlowRim, `ear_glow_ring_${s > 0 ? 'R' : 'L'}`);
    earPod.add(earGlowRim);

    // Protruding domed luminous cyan energy lens
    const earLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.054, 24, 18),
      mats.cyanHotCore
    );
    earLens.scale.set(0.55, 1.0, 1.0);
    earLens.position.x = s * 0.042;
    markDetail(earLens, `ear_cyan_lens_${s > 0 ? 'R' : 'L'}`);
    earPod.add(earLens);

    const earHalo = createCharacterLedDiscHalo(0x00eeff, 0.090, 0.40, `aegis_ear_halo_${s > 0 ? 'R' : 'L'}`);
    earHalo.rotation.y = Math.PI / 2;
    earHalo.position.x = s * 0.068;
    ex.add(earHalo);
    earPod.add(earHalo);

    head.add(earPod);
  }

  return { group: head, exclude: ex };
}

function buildTorso(mats: AegisPBRMaterials): LimbAssembly {
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Neck Column & Internal Thorax Frame
  const neckCollar = new THREE.Mesh(
    getCachedAegisLathe(
      'aegis_neck_column',
      [
        [0.01, 0.12],
        [0.126, 0.12],
        [0.106, 0.168],
        [0.098, 0.208],
        [0.112, 0.242],
        [0.01, 0.242],
      ],
      18
    ),
    mats.graphiteStructural
  );
  markDetail(neckCollar, 'neck_collar');
  torso.add(neckCollar);

  const innerThorax = new THREE.Mesh(
    getCachedAegisLathe(
      'aegis_inner_thorax',
      [
        [0.01, -0.175],
        [0.132, -0.165],
        [0.120, -0.092],
        [0.138, -0.016],
        [0.194, 0.064],
        [0.184, 0.138],
        [0.118, 0.152],
        [0.01, 0.152],
      ],
      18
    ),
    mats.graphiteStructural
  );
  innerThorax.scale.set(1.08, 1.0, 0.84);
  markDetail(innerThorax, 'torso_inner_thorax');
  torso.add(innerThorax);

  // 2. Sculpted White Upper Collar Yoke & Angled Pectoral Armor Plates
  const upperYoke = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_upper_yoke',
      [
        [-0.204, 0.036],
        [-0.088, 0.012],
        [0.0, 0.022],
        [0.088, 0.012],
        [0.204, 0.036],
        [0.192, 0.102],
        [0.092, 0.118],
        [0.048, 0.074],
        [-0.048, 0.074],
        [-0.092, 0.118],
        [-0.192, 0.102],
      ],
      0.204,
      0.010,
      0.010,
      2
    ),
    mats.whitePrimary
  );
  upperYoke.position.set(0, 0.088, 0.004);
  torso.add(upperYoke);

  // Sculpted white chest carapace center bed + twin flanking gold accents & cyan rib vents
  const chestBed = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_chest_bed',
      [
        [-0.146, -0.056],
        [0.146, -0.056],
        [0.186, 0.022],
        [0.158, 0.072],
        [-0.158, 0.072],
        [-0.186, 0.022],
      ],
      0.172,
      0.009,
      0.009,
      2
    ),
    mats.whitePrimary
  );
  chestBed.position.set(0, 0.024, 0.042);
  torso.add(chestBed);

  for (const s of [-1, 1]) {
    // Upper collar gold shoulder accents flanking the neck
    const collarGold = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.022, 0.042),
      mats.goldMetallic
    );
    collarGold.position.set(s * 0.118, 0.132, 0.068);
    collarGold.rotation.set(0.28, s * 0.24, -s * 0.30);
    markDetail(collarGold);
    torso.add(collarGold);

    // Gold small horizontal bar flanking the central chest core reactor
    const coreFlankGold = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.018, 0.024),
      mats.goldMetallic
    );
    coreFlankGold.position.set(s * 0.132, 0.052, 0.128);
    coreFlankGold.rotation.set(-0.08, s * 0.32, s * 0.12);
    markDetail(coreFlankGold);
    torso.add(coreFlankGold);

    // Angled glowing cyan under-rib vents tucked beneath chest armor
    const ribGlowFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.022, 0.024),
      mats.cavityDark
    );
    ribGlowFrame.position.set(s * 0.106, -0.038, 0.116);
    ribGlowFrame.rotation.set(0.14, s * 0.34, -s * 0.22);
    markDetail(ribGlowFrame);
    torso.add(ribGlowFrame);

    const ribGlowBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.013, 0.018),
      mats.cyanEmissive
    );
    ribGlowBar.position.set(s * 0.106, -0.038, 0.122);
    ribGlowBar.rotation.set(0.14, s * 0.34, -s * 0.22);
    markDetail(ribGlowBar, `chest_rib_cyan_${s > 0 ? 'R' : 'L'}`);
    torso.add(ribGlowBar);

    const ribHot = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.005, 0.008),
      mats.cyanHotCore
    );
    ribHot.position.set(s * 0.106, -0.038, 0.130);
    ribHot.rotation.set(0.14, s * 0.34, -s * 0.22);
    markDetail(ribHot);
    torso.add(ribHot);

    const ribHalo = createCharacterLedDiscHalo(0x00eeff, 0.050, 0.26, `aegis_rib_halo_${s > 0 ? 'R' : 'L'}`);
    ribHalo.position.set(s * 0.110, -0.038, 0.134);
    ribHalo.rotation.set(0.14, s * 0.34, -s * 0.22);
    ex.add(ribHalo);
    torso.add(ribHalo);
  }

  // Central glowing horizontal abdominal cyan indicator bar above waist belt
  const absGlowFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.084, 0.024, 0.024),
    mats.cavityDark
  );
  absGlowFrame.position.set(0, -0.068, 0.120);
  markDetail(absGlowFrame);
  torso.add(absGlowFrame);

  const absGlowBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.014, 0.018),
    mats.cyanEmissive
  );
  absGlowBar.position.set(0, -0.068, 0.126);
  markDetail(absGlowBar, 'abs_cyan_bar');
  torso.add(absGlowBar);

  const absHotBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.006, 0.008),
    mats.cyanHotCore
  );
  absHotBar.position.set(0, -0.068, 0.134);
  markDetail(absHotBar);
  torso.add(absHotBar);

  const absHalo = createCharacterLedDiscHalo(0x00eeff, 0.058, 0.28, 'aegis_abs_halo');
  absHalo.position.set(0, -0.068, 0.139);
  ex.add(absHalo);
  torso.add(absHalo);

  // 3. Central Circular Chest Core Reactor (Graphite Base + Gold Ring + Silver Collar + Cyan Halo + Core Orb)
  const coreGrp = new THREE.Group();
  coreGrp.position.set(0, 0.040, 0.146);

  const coreBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.102, 0.110, 0.034, 34),
    mats.graphiteStructural
  );
  coreBase.rotation.x = Math.PI / 2;
  markDetail(coreBase);
  coreGrp.add(coreBase);

  const coreGoldOuterRing = new THREE.Mesh(
    getCachedAegisRing('aegis_chest_gold_ring', 0.072, 0.104, 0.028, 0.005, 40),
    mats.goldMetallic
  );
  coreGoldOuterRing.position.z = 0.012;
  coreGrp.add(coreGoldOuterRing);

  const coreSilverRing = new THREE.Mesh(
    getCachedAegisRing('aegis_chest_silver_ring', 0.062, 0.074, 0.018, 0.002, 34),
    mats.silverMetallic
  );
  coreSilverRing.position.z = 0.018;
  markDetail(coreSilverRing);
  coreGrp.add(coreSilverRing);

  const coreCavity = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.014, 30),
    mats.cavityDark
  );
  coreCavity.rotation.x = Math.PI / 2;
  coreCavity.position.z = 0.018;
  markDetail(coreCavity);
  coreGrp.add(coreCavity);

  const coreCyanHalo = new THREE.Mesh(
    getCachedAegisRing('aegis_chest_cyan_ring', 0.040, 0.060, 0.014, 0.002, 36),
    mats.cyanEmissive
  );
  coreCyanHalo.position.z = 0.024;
  markDetail(coreCyanHalo, 'chest_core_cyan_ring');
  coreGrp.add(coreCyanHalo);

  const coreOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.042, 24, 18),
    mats.cyanHotCore
  );
  coreOrb.scale.set(1, 1, 0.56);
  coreOrb.position.z = 0.026;
  markDetail(coreOrb, 'chest_core_orb');
  coreGrp.add(coreOrb);

  const coreVolHalo = createCharacterLedOrbHalo(0x00f4ff, 0.120, 0.46, 'aegis_chest_core_halo');
  coreVolHalo.position.z = 0.038;
  ex.add(coreVolHalo);
  coreGrp.add(coreVolHalo);

  torso.add(coreGrp);

  // 4. Sculpted White Dorsal Back Armor + Dorsal Energy Emitter + Translucent Hexagonal Barrier Halo
  const backCarapace = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_back_carapace',
      [
        [-0.150, -0.074],
        [0.150, -0.074],
        [0.188, 0.048],
        [0.142, 0.126],
        [-0.142, 0.126],
        [-0.188, 0.048],
      ],
      0.088,
      0.010,
      0.010,
      2
    ),
    mats.whitePrimary
  );
  backCarapace.position.set(0, 0.046, -0.082);
  torso.add(backCarapace);

  // Dorsal hexagonal projector unit mounted onto center back carapace
  const dorsalPod = new THREE.Group();
  dorsalPod.position.set(0, 0.056, -0.132);

  const dorsalSilverHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.092, 0.104, 0.036, 6),
    mats.whiteSecondary
  );
  dorsalSilverHousing.rotation.x = Math.PI / 2;
  dorsalPod.add(dorsalSilverHousing);

  const dorsalGoldRing = new THREE.Mesh(
    getCachedAegisRing('aegis_dorsal_gold_ring', 0.058, 0.084, 0.022, 0.004, 24),
    mats.goldMetallic
  );
  dorsalGoldRing.position.z = -0.014;
  dorsalPod.add(dorsalGoldRing);

  const dorsalCoreGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.018, 24),
    mats.cyanEmissive
  );
  dorsalCoreGlow.rotation.x = Math.PI / 2;
  dorsalCoreGlow.position.z = -0.016;
  markDetail(dorsalCoreGlow, 'dorsal_emitter_core');
  dorsalPod.add(dorsalCoreGlow);

  const dorsalPodHalo = createCharacterLedDiscHalo(0x00eeff, 0.076, 0.34, 'aegis_dorsal_pod_halo');
  dorsalPodHalo.position.z = -0.026;
  ex.add(dorsalPodHalo);
  dorsalPod.add(dorsalPodHalo);

  torso.add(dorsalPod);

  // Subtle dorsal translucent hexagonal energy field halo framing Aegis (matching reference backdrop!)
  const dorsalHexField = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, 1.34),
    mats.dorsalHexMat
  );
  dorsalHexField.position.set(0, 0.24, -0.25);
  markDetail(dorsalHexField, 'aegis_dorsal_hex_field');
  ex.add(dorsalHexField);
  torso.add(dorsalHexField);

  // 5. Armored Waist Belt, White Side Tassets, Gold Belt Frames & Pendant Cyan Codpiece Shield
  const waistBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.146, 0.046, 26),
    mats.graphiteStructural
  );
  waistBelt.scale.set(1.06, 1.0, 0.88);
  waistBelt.position.set(0, -0.108, 0);
  torso.add(waistBelt);

  // Central silver waist buckle bridge
  const centerBuckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.082, 0.044, 0.034),
    mats.whiteSecondary
  );
  centerBuckle.position.set(0, -0.106, 0.120);
  markDetail(centerBuckle);
  torso.add(centerBuckle);

  // Pendant Front Gold-Framed Cyan Shield Codpiece (signature silhouette in reference!)
  const codpieceGold = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_codpiece_gold',
      [
        [-0.050, 0.034],
        [0.050, 0.034],
        [0.044, -0.026],
        [0.0, -0.066],
        [-0.044, -0.026],
      ],
      0.032,
      0.006,
      0.006,
      2
    ),
    mats.goldMetallic
  );
  codpieceGold.position.set(0, -0.160, 0.114);
  codpieceGold.rotation.x = 0.08;
  torso.add(codpieceGold);

  const codpieceCyanCore = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_codpiece_cyan_core',
      [
        [-0.030, 0.022],
        [0.030, 0.022],
        [0.026, -0.018],
        [0.0, -0.044],
        [-0.026, -0.018],
      ],
      0.020,
      0.003,
      0.003,
      2
    ),
    mats.cyanEmissive
  );
  codpieceCyanCore.position.set(0, -0.160, 0.128);
  codpieceCyanCore.rotation.x = 0.08;
  markDetail(codpieceCyanCore, 'codpiece_cyan_core');
  torso.add(codpieceCyanCore);

  const codpieceHot = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_codpiece_cyan_hot',
      [
        [-0.016, 0.012],
        [0.016, 0.012],
        [0.014, -0.010],
        [0.0, -0.024],
        [-0.014, -0.010],
      ],
      0.010,
      0.002,
      0.002,
      2
    ),
    mats.cyanHotCore
  );
  codpieceHot.position.set(0, -0.160, 0.136);
  codpieceHot.rotation.x = 0.08;
  markDetail(codpieceHot);
  torso.add(codpieceHot);

  const codpieceHalo = createCharacterLedDiscHalo(0x00eeff, 0.062, 0.34, 'aegis_codpiece_halo');
  codpieceHalo.position.set(0, -0.160, 0.145);
  ex.add(codpieceHalo);
  torso.add(codpieceHalo);

  // Flanking gold front belt blocks + segmented white armored hip tassets
  for (const s of [-1, 1]) {
    const goldBeltBlock = new THREE.Mesh(
      getCachedAegisBeveledPlate(
        'aegis_belt_gold_block',
        [
          [-0.042, 0.022],
          [0.042, 0.022],
          [0.046, -0.024],
          [-0.046, -0.024],
        ],
        0.028,
        0.005,
        0.005,
        2,
        s < 0
      ),
      mats.goldMetallic
    );
    goldBeltBlock.position.set(s * 0.092, -0.114, 0.114);
    goldBeltBlock.rotation.set(-0.08, s * 0.36, s * 0.08);
    torso.add(goldBeltBlock);

    const hipTasset = new THREE.Mesh(
      getCachedAegisBeveledPlate(
        'aegis_hip_tasset',
        [
          [-0.056, 0.036],
          [0.062, 0.030],
          [0.068, -0.042],
          [-0.044, -0.046],
        ],
        0.030,
        0.006,
        0.006,
        2,
        s < 0
      ),
      mats.whitePrimary
    );
    hipTasset.position.set(s * 0.156, -0.132, 0.022);
    hipTasset.rotation.set(-0.10, s * 0.96, s * 0.24);
    torso.add(hipTasset);

    const hipRivet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.014, 8),
      mats.silverMetallic
    );
    hipRivet.rotation.z = Math.PI / 2;
    hipRivet.position.set(s * 0.172, -0.122, 0.034);
    markDetail(hipRivet);
    torso.add(hipRivet);
  }

  return { group: torso, exclude: ex };
}

function buildKiteShield(mats: AegisPBRMaterials): THREE.Group {
  const shield = new THREE.Group();
  shield.name = 'aegisKiteShield';
  // Anchored cleanly to outer-front left forearm gauntlet with natural forward-left guard cant
  shield.position.set(-0.126, -0.215, 0.038);
  shield.rotation.set(0.04, -0.58, 0);

  // 1. Rear Graphite Mechanical Mounting Cradle & Forearm Grip Bar (zero floating gap!)
  const rearMountPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.110, 0.145, 0.036),
    mats.graphiteStructural
  );
  rearMountPlate.position.set(0.038, 0.0, -0.036);
  markDetail(rearMountPlate, 'shield_rear_mount');
  shield.add(rearMountPlate);

  const strutArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.058, 0.052),
    mats.graphiteStructural
  );
  strutArm.position.set(0.088, 0.006, -0.056);
  strutArm.rotation.y = -0.32;
  markDetail(strutArm, 'shield_arm_clamp');
  shield.add(strutArm);

  const gripBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.088, 10),
    mats.silverMetallic
  );
  gripBar.position.set(0.098, -0.072, -0.058);
  gripBar.rotation.z = 0.25;
  markDetail(gripBar);
  shield.add(gripBar);

  // 2. Solid Dark Graphite Shield Backing Core + Thick Sculpted Metallic Gold Outer Kite Frame
  const shieldBacking = new THREE.Mesh(
    getCachedAegisKiteFrame('aegis_kite_backing', 0.376, 0.516, 0, 0.026, 0.004, false),
    mats.graphiteStructural
  );
  shieldBacking.position.z = -0.006;
  shield.add(shieldBacking);

  const goldPerimeterFrame = new THREE.Mesh(
    getCachedAegisKiteFrame('aegis_kite_gold_frame', 0.420, 0.568, 0.036, 0.038, 0.008, true),
    mats.goldMetallic
  );
  goldPerimeterFrame.position.z = 0.004;
  shield.add(goldPerimeterFrame);

  // Bottom Gold Spear-Tip Finial Reinforcement
  const bottomTipGold = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_kite_bottom_tip_gold',
      [
        [-0.044, 0.036],
        [0.044, 0.036],
        [0.0, -0.068],
      ],
      0.038,
      0.005,
      0.005,
      2
    ),
    mats.goldMetallic
  );
  bottomTipGold.position.set(0, -0.270, 0.006);
  shield.add(bottomTipGold);

  // 3. Recessed Luminous Cyan Energy Circuit Channels beneath/between Armor Quadrants
  const vertEnergySpine = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.432, 0.016),
    mats.cyanEmissive
  );
  vertEnergySpine.position.set(0, 0.0, 0.010);
  markDetail(vertEnergySpine, 'shield_cyan_vert_channel');
  shield.add(vertEnergySpine);

  const horizEnergyBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.320, 0.028, 0.016),
    mats.cyanEmissive
  );
  horizEnergyBar.position.set(0, 0.012, 0.010);
  markDetail(horizEnergyBar, 'shield_cyan_horiz_channel');
  shield.add(horizEnergyBar);

  // 4. Segmented Sculpted White & Brushed Cyan-Teal Beveled Shield Armor Plates
  // Top central white crest wedge + glowing cyan slot emitter
  const topWhiteWedge = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_kite_top_wedge',
      [
        [-0.082, -0.014],
        [0.082, -0.014],
        [0.062, 0.062],
        [0.0, 0.104],
        [-0.062, 0.062],
      ],
      0.020,
      0.004,
      0.004,
      2
    ),
    mats.whitePrimary
  );
  topWhiteWedge.position.set(0, 0.168, 0.016);
  shield.add(topWhiteWedge);

  const topCyanSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.064, 0.014),
    mats.cyanHotCore
  );
  topCyanSlot.position.set(0, 0.172, 0.024);
  markDetail(topCyanSlot, 'shield_top_cyan_slot');
  shield.add(topCyanSlot);

  const topSlotHalo = createCharacterLedDiscHalo(0x00eeff, 0.056, 0.34, 'aegis_shield_top_halo');
  topSlotHalo.position.set(0, 0.172, 0.034);
  shield.add(topSlotHalo);

  // Bottom central white spear wedge + glowing vertical cyan bar
  const bottomWhiteWedge = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_kite_bot_wedge',
      [
        [-0.066, 0.048],
        [0.066, 0.048],
        [0.034, -0.048],
        [0.0, -0.092],
        [-0.034, -0.048],
      ],
      0.020,
      0.004,
      0.004,
      2
    ),
    mats.whitePrimary
  );
  bottomWhiteWedge.position.set(0, -0.156, 0.016);
  shield.add(bottomWhiteWedge);

  const botCyanSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.056, 0.014),
    mats.cyanEmissive
  );
  botCyanSlot.position.set(0, -0.162, 0.024);
  markDetail(botCyanSlot, 'shield_bot_cyan_slot');
  shield.add(botCyanSlot);

  const botSlotHalo = createCharacterLedDiscHalo(0x00eeff, 0.052, 0.32, 'aegis_shield_bot_halo');
  botSlotHalo.position.set(0, -0.162, 0.034);
  shield.add(botSlotHalo);

  // Symmetric White Outer Gussets & Cyan-Teal Brushed Metallic Inner Quadrants + Rivets
  for (const s of [-1, 1]) {
    // Upper outer white armor wing
    const upperOuterWhite = new THREE.Mesh(
      getCachedAegisBeveledPlate(
        'aegis_kite_up_outer',
        [
          [0.072, 0.092],
          [0.146, 0.056],
          [0.136, -0.058],
          [0.092, -0.036],
        ],
        0.020,
        0.004,
        0.004,
        2,
        s < 0
      ),
      mats.whitePrimary
    );
    upperOuterWhite.position.set(s * 0.018, 0.078, 0.015);
    shield.add(upperOuterWhite);

    // Upper inner beveled cyan-teal metallic armor wing
    const upperTealWing = new THREE.Mesh(
      getCachedAegisBeveledPlate(
        'aegis_kite_up_teal_v2',
        [
          [0.020, 0.146],
          [0.126, 0.092],
          [0.118, 0.014],
          [0.036, 0.014],
        ],
        0.022,
        0.004,
        0.004,
        3,
        s < 0,
        true
      ),
      mats.shieldArmorTeal
    );
    upperTealWing.position.set(s * 0.008, 0.038, 0.018);
    shield.add(upperTealWing);

    // Lower outer white flank plate
    const lowerOuterWhite = new THREE.Mesh(
      getCachedAegisBeveledPlate(
        'aegis_kite_low_outer',
        [
          [0.092, 0.032],
          [0.134, 0.026],
          [0.098, -0.102],
          [0.058, -0.088],
        ],
        0.020,
        0.004,
        0.004,
        2,
        s < 0
      ),
      mats.whitePrimary
    );
    lowerOuterWhite.position.set(s * 0.018, -0.088, 0.015);
    shield.add(lowerOuterWhite);

    // Lower inner beveled cyan-teal metallic armor wing
    const lowerTealWing = new THREE.Mesh(
      getCachedAegisBeveledPlate(
        'aegis_kite_low_teal_v2',
        [
          [0.034, -0.006],
          [0.114, -0.012],
          [0.086, -0.122],
          [0.018, -0.146],
        ],
        0.022,
        0.004,
        0.004,
        3,
        s < 0,
        true
      ),
      mats.shieldArmorTeal
    );
    lowerTealWing.position.set(s * 0.008, -0.016, 0.018);
    shield.add(lowerTealWing);

    // Lateral glowing cyan side fin channels
    const sideCyanFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.086, 0.014),
      mats.cyanHotCore
    );
    sideCyanFin.position.set(s * 0.118, 0.012, 0.022);
    sideCyanFin.rotation.z = s * 0.10;
    markDetail(sideCyanFin, `shield_side_cyan_${s > 0 ? 'R' : 'L'}`);
    shield.add(sideCyanFin);

    const sideFinHalo = createCharacterLedDiscHalo(0x00eeff, 0.054, 0.34, `aegis_shield_side_halo_${s > 0 ? 'R' : 'L'}`);
    sideFinHalo.position.set(s * 0.118, 0.012, 0.034);
    shield.add(sideFinHalo);

    // Brushed silver armor corner rivets
    for (const [rx, ry] of [
      [s * 0.136, 0.118],
      [s * 0.132, -0.096],
      [s * 0.058, -0.194],
    ]) {
      const sRivet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.006, 0.006, 0.014, 8),
        mats.silverMetallic
      );
      sRivet.rotation.x = Math.PI / 2;
      sRivet.position.set(rx, ry, 0.024);
      markDetail(sRivet);
      shield.add(sRivet);
    }
  }

  // 5. Centerpiece 3D Multi-Faceted Cyan Diamond Crystal & Silver Bezel Socket
  const gemSocket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.078, 0.018, 4),
    mats.silverMetallic
  );
  gemSocket.rotation.x = Math.PI / 2;
  gemSocket.position.set(0, 0.010, 0.016);
  markDetail(gemSocket);
  shield.add(gemSocket);

  const gemInnerCavity = new THREE.Mesh(
    new THREE.CylinderGeometry(0.058, 0.058, 0.014, 4),
    mats.cavityDark
  );
  gemInnerCavity.rotation.x = Math.PI / 2;
  gemInnerCavity.position.set(0, 0.010, 0.020);
  markDetail(gemInnerCavity);
  shield.add(gemInnerCavity);

  const diamondCore = new THREE.Mesh(
    getCachedAegisCutDiamond('aegis_shield_diamond_core_v2', 0.034, 0.056, 0.018, 0.010, 0.34),
    mats.cyanCrystalCore
  );
  diamondCore.position.set(0, 0.010, 0.028);
  markDetail(diamondCore, 'shield_diamond_core');
  shield.add(diamondCore);

  const diamondShell = new THREE.Mesh(
    getCachedAegisCutDiamond('aegis_shield_diamond_shell_v2', 0.058, 0.088, 0.032, 0.012, 0.38),
    mats.cyanCrystalOuter
  );
  diamondShell.position.set(0, 0.010, 0.026);
  diamondShell.renderOrder = 8;
  markDetail(diamondShell, 'shield_diamond_shell');
  shield.add(diamondShell);

  const diamondHalo = createCharacterLedOrbHalo(0x00f6ff, 0.125, 0.48, 'aegis_shield_diamond_halo');
  diamondHalo.position.set(0, 0.010, 0.048);
  shield.add(diamondHalo);

  return shield;
}

function buildArm(mats: AegisPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const arm = new THREE.Group();
  arm.name = side === 'left' ? 'leftArm' : 'rightArm';
  const sign = side === 'left' ? -1 : 1;
  arm.position.set(sign * BASE_ARM_X, BASE_ARM_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Shoulder Ball Joint
  const shoulderJoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.054, 14, 12),
    mats.graphiteStructural
  );
  shoulderJoint.position.set(-sign * 0.016, 0, 0);
  markDetail(shoulderJoint, 'shoulder_joint');
  arm.add(shoulderJoint);

  // 2. Sculpted White Rounded Pauldron + Recessed Cyan Top Vent + Thick Gold Lower Rim
  const pauldron = new THREE.Group();
  pauldron.position.set(-sign * 0.012, 0.002, 0);

  // Nested dark inner dome (stays cleanly inside outer shell!)
  const pauldronInner = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 16, 12),
    mats.graphiteStructural
  );
  pauldronInner.scale.set(1.0, 0.80, 0.88);
  pauldronInner.position.set(sign * 0.008, 0.008, 0);
  markDetail(pauldronInner);
  pauldron.add(pauldronInner);

  const pauldronWhiteDome = new THREE.Mesh(
    getCachedAegisPauldronShell(
      'aegis_pauldron_white_v2',
      0.088,
      0.086,
      2.36,
      0.34,
      0.198,
      0.022,
      sign < 0
    ),
    mats.whitePrimary
  );
  pauldronWhiteDome.position.set(sign * 0.008, 0.008, 0);
  pauldron.add(pauldronWhiteDome);

  // Thick metallic gold protective border cuff along lower pauldron edge only
  const pauldronGoldRim = new THREE.Mesh(
    getCachedAegisPauldronShell(
      'aegis_pauldron_gold_rim_v2',
      0.094,
      0.084,
      0.42,
      -0.18,
      0.204,
      0.022,
      sign < 0
    ),
    mats.goldMetallic
  );
  pauldronGoldRim.position.set(sign * 0.010, 0.004, 0);
  pauldron.add(pauldronGoldRim);

  // Glowing cyan upper shoulder slot + cyan under-rim accent
  const shoulderTopSlot = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.016, 0.048),
    mats.cyanEmissive
  );
  shoulderTopSlot.position.set(sign * 0.044, 0.088, 0);
  shoulderTopSlot.rotation.z = -sign * 0.42;
  markDetail(shoulderTopSlot, `pauldron_cyan_slot_${side}`);
  pauldron.add(shoulderTopSlot);

  const shoulderTopHalo = createCharacterLedDiscHalo(0x00eeff, 0.048, 0.30, `aegis_pauldron_top_halo_${side}`);
  shoulderTopHalo.position.set(sign * 0.046, 0.098, 0);
  shoulderTopHalo.rotation.x = Math.PI / 2;
  ex.add(shoulderTopHalo);
  pauldron.add(shoulderTopHalo);

  const shoulderUnderGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.016, 0.016, 0.056),
    mats.cyanEmissive
  );
  shoulderUnderGlow.position.set(sign * 0.086, -0.016, 0.014);
  markDetail(shoulderUnderGlow, `pauldron_under_cyan_${side}`);
  pauldron.add(shoulderUnderGlow);

  const shoulderUnderHalo = createCharacterLedDiscHalo(0x00eeff, 0.054, 0.32, `aegis_pauldron_under_halo_${side}`);
  shoulderUnderHalo.position.set(sign * 0.088, -0.024, 0.014);
  shoulderUnderHalo.rotation.x = Math.PI / 2;
  ex.add(shoulderUnderHalo);
  pauldron.add(shoulderUnderHalo);

  for (const rz of [-0.054, 0.054]) {
    const bolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.014, 8),
      mats.silverMetallic
    );
    bolt.position.set(sign * 0.072, 0.056, rz);
    bolt.rotation.z = -sign * 0.38;
    markDetail(bolt);
    pauldron.add(bolt);
  }

  arm.add(pauldron);

  // 3. Graphite Upper Arm Piston + White Bicep Cuff + Silver Rotary Elbow Joint
  const bicep = new THREE.Mesh(
    new THREE.CylinderGeometry(0.054, 0.050, 0.078, 14),
    mats.graphiteStructural
  );
  bicep.position.set(-sign * 0.008, -0.062, 0);
  markDetail(bicep);
  arm.add(bicep);

  const bicepWhiteGuard = new THREE.Mesh(
    new THREE.BoxGeometry(0.062, 0.056, 0.084),
    mats.whitePrimary
  );
  bicepWhiteGuard.position.set(sign * 0.008, -0.066, 0);
  markDetail(bicepWhiteGuard);
  arm.add(bicepWhiteGuard);

  const elbowDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.090, 16),
    mats.graphiteStructural
  );
  elbowDrum.rotation.z = Math.PI / 2;
  elbowDrum.position.set(-sign * 0.008, -0.114, 0);
  markDetail(elbowDrum);
  arm.add(elbowDrum);

  const elbowPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, 0.102, 14),
    mats.silverMetallic
  );
  elbowPin.rotation.z = Math.PI / 2;
  elbowPin.position.set(-sign * 0.008, -0.114, 0);
  markDetail(elbowPin);
  arm.add(elbowPin);

  // 4. White Defensive Forearm Gauntlet + Outer Gold Brace + Circular Luminous Cyan Ring
  const forearm = new THREE.Group();
  forearm.position.set(-sign * 0.006, -0.188, 0.005);

  const forearmBody = new THREE.Mesh(
    getCachedAegisLathe(
      'aegis_forearm_body',
      [
        [0.01, -0.060],
        [0.080, -0.058],
        [0.086, -0.022],
        [0.086, 0.048],
        [0.070, 0.064],
        [0.01, 0.064],
      ],
      16
    ),
    mats.whitePrimary
  );
  forearm.add(forearmBody);

  // Silver upper elbow cuff ring
  const forearmTopRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.088, 0.016, 20),
    mats.whiteSecondary
  );
  forearmTopRing.position.y = 0.046;
  forearm.add(forearmTopRing);

  // Outer vertical sculpted gold forearm defensive guard plate (reference match!)
  const outerGoldBrace = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_forearm_gold_brace',
      [
        [-0.024, 0.050],
        [0.024, 0.050],
        [0.028, -0.044],
        [-0.028, -0.044],
      ],
      0.020,
      0.004,
      0.004,
      2
    ),
    mats.goldMetallic
  );
  outerGoldBrace.rotation.y = sign * (Math.PI / 2);
  outerGoldBrace.position.set(sign * 0.086, 0.008, 0);
  markDetail(outerGoldBrace);
  forearm.add(outerGoldBrace);

  // Circular luminous cyan distributor ring encircling forearm
  const forearmCyanRing = new THREE.Mesh(
    getCachedAegisLathe(
      'aegis_forearm_cyan_ring',
      [
        [0.078, -0.036],
        [0.094, -0.032],
        [0.096, -0.016],
        [0.094, 0.0],
        [0.078, 0.004],
      ],
      34
    ),
    mats.cyanEmissive
  );
  markDetail(forearmCyanRing, `forearm_cyan_ring_${side}`);
  forearm.add(forearmCyanRing);

  const forearmHotRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.096, 0.0045, 10, 32),
    mats.cyanHotCore
  );
  forearmHotRing.rotation.x = Math.PI / 2;
  forearmHotRing.position.y = -0.016;
  markDetail(forearmHotRing);
  forearm.add(forearmHotRing);

  const forearmHalo = createCharacterLedOrbHalo(0x00eeff, 0.112, 0.36, `aegis_forearm_halo_${side}`);
  forearmHalo.position.y = -0.016;
  ex.add(forearmHalo);
  forearm.add(forearmHalo);

  // Sculpted white/silver lower wrist cuff collar
  const wristCuff = new THREE.Mesh(
    getCachedAegisLathe(
      'aegis_wrist_cuff',
      [
        [0.01, -0.070],
        [0.076, -0.068],
        [0.088, -0.056],
        [0.088, -0.034],
        [0.076, -0.030],
        [0.01, -0.030],
      ],
      24
    ),
    mats.whiteSecondary
  );
  forearm.add(wristCuff);

  arm.add(forearm);

  // 5. Left Arm Iconic 3D Multi-Layered Kite Shield
  if (side === 'left') {
    const kiteShield = buildKiteShield(mats);
    arm.add(kiteShield);
    ex.add(kiteShield);
  }

  // 6. Heavy Articulated 5-Finger Graphite Fist w/ White Dorsal Plate & Silver Finger Pins
  const hand = new THREE.Group();
  hand.position.set(-sign * 0.006, -0.304, 0.008);

  const wristPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.038, 0.040, 0.024, 12),
    mats.graphiteStructural
  );
  markDetail(wristPin);
  hand.add(wristPin);

  const palm = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.054, 0.064),
    mats.cavityDark
  );
  palm.position.set(0, -0.022, 0.002);
  markDetail(palm);
  hand.add(palm);

  const dorsalPlate = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_hand_dorsal',
      [
        [-0.030, -0.022],
        [0.030, -0.022],
        [0.026, 0.020],
        [-0.026, 0.020],
      ],
      0.020,
      0.004,
      0.004,
      2
    ),
    mats.whitePrimary
  );
  dorsalPlate.rotation.y = sign * (Math.PI / 2);
  dorsalPlate.position.set(sign * 0.028, -0.018, 0.002);
  markDetail(dorsalPlate);
  hand.add(dorsalPlate);

  for (let fi = 0; fi < 4; fi++) {
    const fz = -0.023 + fi * 0.0155;
    const prox = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.028, 0.0125),
      mats.graphiteStructural
    );
    prox.position.set(sign * 0.012, -0.055, fz);
    prox.rotation.z = sign * 0.36;
    markDetail(prox);
    hand.add(prox);

    const dist = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.021, 0.0115),
      mats.cavityDark
    );
    dist.position.set(-sign * 0.005, -0.070, fz);
    dist.rotation.z = sign * 1.05;
    markDetail(dist);
    hand.add(dist);

    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0038, 0.0038, 0.013, 6),
      mats.silverMetallic
    );
    pin.rotation.x = Math.PI / 2;
    pin.position.set(sign * 0.005, -0.063, fz);
    markDetail(pin);
    hand.add(pin);
  }

  const thumbBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.025, 0.017),
    mats.graphiteStructural
  );
  thumbBase.position.set(-sign * 0.027, -0.029, 0.031);
  thumbBase.rotation.set(0.32, -sign * 0.38, -sign * 0.32);
  markDetail(thumbBase);
  hand.add(thumbBase);

  const thumbTip = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.019, 0.014),
    mats.cavityDark
  );
  thumbTip.position.set(-sign * 0.018, -0.047, 0.037);
  thumbTip.rotation.set(0.24, -sign * 0.35, sign * 0.56);
  markDetail(thumbTip);
  hand.add(thumbTip);

  arm.add(hand);

  return { group: arm, exclude: ex };
}

function buildLeg(mats: AegisPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const leg = new THREE.Group();
  leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
  const sign = side === 'left' ? -1 : 1;
  leg.position.set(sign * BASE_LEG_X, BASE_LEG_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Dark Graphite Hip Ball Joint
  const hipJoint = new THREE.Mesh(
    new THREE.SphereGeometry(0.054, 12, 10),
    mats.graphiteStructural
  );
  markDetail(hipJoint, 'hip_joint');
  leg.add(hipJoint);

  // 2. Compact White Armored Thigh over Dark Mechanical Core
  const thighCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.050, 0.048, 0.096, 14),
    mats.graphiteStructural
  );
  thighCore.position.set(0, -0.056, 0);
  markDetail(thighCore);
  leg.add(thighCore);

  const thighPlate = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_thigh_plate',
      [
        [-0.054, 0.042],
        [0.054, 0.042],
        [0.048, -0.042],
        [-0.048, -0.042],
      ],
      0.092,
      0.008,
      0.008,
      2
    ),
    mats.whitePrimary
  );
  thighPlate.position.set(0, -0.062, 0.008);
  leg.add(thighPlate);

  // 3. Rotary Knee Joint + Prominent Gold-Trimmed Cyan-Teal Beveled Kneecap Shield
  const kneeDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.046, 0.046, 0.120, 18),
    mats.graphiteStructural
  );
  kneeDrum.rotation.z = Math.PI / 2;
  kneeDrum.position.set(0, -0.118, 0.006);
  markDetail(kneeDrum);
  leg.add(kneeDrum);

  const kneeSideCap = new THREE.Mesh(
    getCachedAegisRing('aegis_knee_silver_ring', 0.016, 0.036, 0.014, 0.003, 18),
    mats.silverMetallic
  );
  kneeSideCap.rotation.y = Math.PI / 2;
  kneeSideCap.position.set(sign * 0.061, -0.118, 0.006);
  markDetail(kneeSideCap);
  leg.add(kneeSideCap);

  // Gold angular kneecap guard rim + luminous cyan-teal armored knee core
  const kneeGoldFrame = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_knee_gold_frame',
      [
        [-0.046, 0.048],
        [0.046, 0.048],
        [0.054, 0.004],
        [0.036, -0.048],
        [-0.036, -0.048],
        [-0.054, 0.004],
      ],
      0.026,
      0.006,
      0.006,
      2
    ),
    mats.goldMetallic
  );
  kneeGoldFrame.position.set(0, -0.108, 0.060);
  kneeGoldFrame.rotation.x = -0.18;
  leg.add(kneeGoldFrame);

  const kneeCyanPlate = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_knee_cyan_plate',
      [
        [-0.032, 0.030],
        [0.032, 0.030],
        [0.036, -0.006],
        [0.022, -0.042],
        [-0.022, -0.042],
        [-0.036, -0.006],
      ],
      0.022,
      0.004,
      0.004,
      2
    ),
    mats.cyanEmissive
  );
  kneeCyanPlate.position.set(0, -0.114, 0.069);
  kneeCyanPlate.rotation.x = -0.18;
  markDetail(kneeCyanPlate, `knee_cyan_core_${side}`);
  leg.add(kneeCyanPlate);

  const kneeHalo = createCharacterLedDiscHalo(0x00eeff, 0.064, 0.34, `aegis_knee_halo_${side}`);
  kneeHalo.position.set(0, -0.114, 0.086);
  kneeHalo.rotation.x = -0.18;
  ex.add(kneeHalo);
  leg.add(kneeHalo);

  // 4. Flared White Shin Carapace + Vertical Cyan Energy Shin Bar + Rear Calf Detail
  const shinCarapace = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_shin_carapace',
      [
        [-0.060, 0.058],
        [0.060, 0.058],
        [0.082, -0.064],
        [-0.082, -0.064],
      ],
      0.126,
      0.009,
      0.009,
      2
    ),
    mats.whitePrimary
  );
  shinCarapace.position.set(0, -0.186, 0.008);
  leg.add(shinCarapace);

  // Recessed dark shin slot + vertical glowing cyan-teal energy panel
  const shinSlotCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.078, 0.020),
    mats.cavityDark
  );
  shinSlotCavity.position.set(0, -0.184, 0.068);
  shinSlotCavity.rotation.x = -0.08;
  markDetail(shinSlotCavity);
  leg.add(shinSlotCavity);

  const shinCyanPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.064, 0.016),
    mats.shieldArmorTeal
  );
  shinCyanPanel.position.set(0, -0.184, 0.072);
  shinCyanPanel.rotation.x = -0.08;
  markDetail(shinCyanPanel);
  leg.add(shinCyanPanel);

  // Subtle vertical luminous cyan edge highlight inside shin recess
  const shinCyanStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.046, 0.014),
    mats.cyanEmissive
  );
  shinCyanStrip.position.set(0, -0.180, 0.075);
  shinCyanStrip.rotation.x = -0.08;
  markDetail(shinCyanStrip, `shin_cyan_bar_${side}`);
  leg.add(shinCyanStrip);

  const shinHalo = createCharacterLedDiscHalo(0x00eeff, 0.054, 0.28, `aegis_shin_halo_${side}`);
  shinHalo.position.set(0, -0.180, 0.086);
  shinHalo.rotation.x = -0.08;
  ex.add(shinHalo);
  leg.add(shinHalo);

  // Silver rivets on flared lower shin armor
  for (const rx of [-0.056, 0.056]) {
    const shinRivet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 8),
      mats.silverMetallic
    );
    shinRivet.rotation.x = Math.PI / 2;
    shinRivet.position.set(rx, -0.214, 0.070);
    markDetail(shinRivet);
    leg.add(shinRivet);
  }

  // 5. Circular Gold & Cyan Side Ankle Hubs + Heavy Grounded White/Gold/Cyan Boot (sole y = -0.340)
  const bootAnkleAxle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.194, 24),
    mats.graphiteStructural
  );
  bootAnkleAxle.rotation.z = Math.PI / 2;
  bootAnkleAxle.position.set(0, -0.278, -0.014);
  markDetail(bootAnkleAxle);
  leg.add(bootAnkleAxle);

  // Signature circular gold ankle housing ring + luminous cyan lens on outer ankle (reference match!)
  const ankleGoldRing = new THREE.Mesh(
    getCachedAegisRing('aegis_ankle_gold_ring', 0.024, 0.048, 0.018, 0.003, 32),
    mats.goldMetallic
  );
  ankleGoldRing.rotation.y = Math.PI / 2;
  ankleGoldRing.position.set(sign * 0.098, -0.278, -0.014);
  markDetail(ankleGoldRing);
  leg.add(ankleGoldRing);

  const ankleCyanCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.014, 24),
    mats.cyanEmissive
  );
  ankleCyanCore.rotation.z = Math.PI / 2;
  ankleCyanCore.position.set(sign * 0.104, -0.278, -0.014);
  markDetail(ankleCyanCore, `ankle_cyan_lens_${side}`);
  leg.add(ankleCyanCore);

  const ankleHalo = createCharacterLedDiscHalo(0x00eeff, 0.054, 0.34, `aegis_ankle_halo_${side}`);
  ankleHalo.rotation.y = Math.PI / 2;
  ankleHalo.position.set(sign * 0.114, -0.278, -0.014);
  ex.add(ankleHalo);
  leg.add(ankleHalo);

  // Lower cyan-teal-silver perimeter bumper wrapping toe and sides
  const bootTealBumper = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_boot_teal_bumper',
      [
        [-0.092, 0.018],
        [0.092, 0.018],
        [0.100, -0.016],
        [-0.100, -0.016],
      ],
      0.198,
      0.007,
      0.007,
      2
    ),
    mats.shieldArmorTeal
  );
  bootTealBumper.position.set(0, -0.296, 0.024);
  leg.add(bootTealBumper);

  // Heavy rounded white upper boot carapace
  const bootWhiteInstep = new THREE.Mesh(
    getCachedAegisBeveledPlate(
      'aegis_boot_white_instep',
      [
        [-0.080, 0.032],
        [0.080, 0.032],
        [0.088, -0.022],
        [-0.088, -0.022],
      ],
      0.158,
      0.009,
      0.009,
      2
    ),
    mats.whitePrimary
  );
  bootWhiteInstep.position.set(0, -0.282, 0.050);
  leg.add(bootWhiteInstep);

  // Metallic gold instep bridge plate across top of foot (reference match!)
  const instepGoldBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.084, 0.020, 0.048),
    mats.goldMetallic
  );
  instepGoldBar.position.set(0, -0.256, 0.070);
  instepGoldBar.rotation.x = 0.24;
  markDetail(instepGoldBar);
  leg.add(instepGoldBar);

  // Wide glowing cyan front toe vent recessed inside dark frame
  const toeVentFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.108, 0.026, 0.024),
    mats.cavityDark
  );
  toeVentFrame.position.set(0, -0.298, 0.128);
  markDetail(toeVentFrame);
  leg.add(toeVentFrame);

  const toeVentGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.088, 0.016, 0.018),
    mats.cyanHotCore
  );
  toeVentGlow.position.set(0, -0.298, 0.134);
  markDetail(toeVentGlow, `toe_cyan_vent_${side}`);
  leg.add(toeVentGlow);

  const toeHalo = createCharacterLedDiscHalo(0x00eeff, 0.095, 0.40, `aegis_toe_halo_${side}`);
  toeHalo.position.set(0, -0.298, 0.148);
  ex.add(toeHalo);
  leg.add(toeHalo);

  // Lugged dark graphite sole: center y = -0.326, height = 0.028 => bottom exactly -0.340!
  const soleBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.192, 0.028, 0.220),
    mats.graphiteStructural
  );
  soleBase.position.set(0, -0.326, 0.024);
  leg.add(soleBase);

  return { group: leg, exclude: ex };
}

export function buildAegisModel(_charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  const mats = createAegisMaterials();

  const headAssembly = buildHead(mats);
  const torsoAssembly = buildTorso(mats);
  const leftArmAssembly = buildArm(mats, 'left');
  const rightArmAssembly = buildArm(mats, 'right');
  const leftLegAssembly = buildLeg(mats, 'left');
  const rightLegAssembly = buildLeg(mats, 'right');

  // Active Gameplay Special Ability: BARREIRA PROTETORA (3.5s impenetrable hexagonal energy dome)
  const aegisBarrier = new THREE.Group();
  aegisBarrier.name = 'aegisShield';
  aegisBarrier.position.set(0, 0.62, 0);
  aegisBarrier.visible = false;

  const { innerMat: aegisInnerMat, haloMat: aegisHaloMat } = createMagicShieldMaterials({
    coreColor: 0x06b6d4,
    rimColor: 0x38bdf8,
    sparkColor: 0xfef08a,
    coreAlpha: 0.78,
    haloAlpha: 0.56,
    clipBottom: false,
    hexGrid: true,
  });

  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.80, 40, 28),
    aegisInnerMat
  );
  shieldDome.name = 'aegisShieldDome';
  shieldDome.renderOrder = 16;
  aegisBarrier.add(shieldDome);

  const shieldAura = new THREE.Mesh(
    new THREE.SphereGeometry(0.94, 34, 24),
    aegisHaloMat
  );
  shieldAura.name = 'aegisShieldAura';
  shieldAura.renderOrder = 15;
  aegisBarrier.add(shieldAura);

  finalizeCharacterModel(
    root,
    'aegis',
    [
      torsoAssembly,
      headAssembly,
      leftArmAssembly,
      rightArmAssembly,
      leftLegAssembly,
      rightLegAssembly,
    ],
    [aegisBarrier]
  );

  root.userData.aegisEnergyMats = {
    cyanEmissive: mats.cyanEmissive,
    cyanHotCore: mats.cyanHotCore,
    cyanCrystalOuter: mats.cyanCrystalOuter,
    cyanCrystalCore: mats.cyanCrystalCore,
    dorsalHexMat: mats.dorsalHexMat,
  } satisfies AegisEnergyMaterials;

  return root;
}
