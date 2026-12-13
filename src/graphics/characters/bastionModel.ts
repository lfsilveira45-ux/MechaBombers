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
  getCachedBeveledPlate,
  getCachedCurvedShapeExtrude,
  getCachedBastionRing,
  getCachedBastionLathe,
  getCachedArmorCarapacePatch,
  getCachedHornSegmentGeometry,
  getCachedFacetedSpike,
  getCachedBastionVisorGeometry,
} from './bastionGeometry';
import {
  getCharArmorNormalTex,
  getCharArmorRoughnessTex,
  getCharCarbonNormalTex,
  getCharCarbonRoughnessTex,
  getCharCrystalNormalTex,
  getBastionHornTextures,
  getBastionFlowingLavaTexture,
  createCharacterLedDiscHalo,
  createCharacterLedOrbHalo,
  createCleanVisorGlassMaterial,
  createPureBlackVisorScreenMaterial,
} from './characterMaterials';

export interface BastionLavaUniforms {
  uLavaTime: { value: number };
  uLavaSurge: { value: number };
}

export interface BastionEnergyMaterials {
  magmaOrange: THREE.MeshStandardMaterial;
  magmaYellow: THREE.MeshStandardMaterial;
  coreGlass: THREE.MeshPhysicalMaterial;
  hornBronze: THREE.MeshPhysicalMaterial;
  lavaFlowTex: THREE.CanvasTexture;
  lavaCoreTex: THREE.CanvasTexture;
  lavaUniforms: BastionLavaUniforms;
}

export interface BastionPBRMaterials {
  brownPrimary: THREE.MeshPhysicalMaterial;
  brownHighlight: THREE.MeshPhysicalMaterial;
  brownSecondary: THREE.MeshPhysicalMaterial;
  hornBronze: THREE.MeshPhysicalMaterial;
  graphite: THREE.MeshStandardMaterial;
  cavityDark: THREE.MeshStandardMaterial;
  treadSole: THREE.MeshStandardMaterial;
  steelRivet: THREE.MeshStandardMaterial;
  magmaOrange: THREE.MeshStandardMaterial;
  magmaYellow: THREE.MeshStandardMaterial;
  crystalOuter: THREE.MeshPhysicalMaterial;
  coreGlass: THREE.MeshPhysicalMaterial;
  visorScreen: THREE.MeshStandardMaterial;
  visorGlass: THREE.MeshPhysicalMaterial;
  lavaFlowTex: THREE.CanvasTexture;
  lavaCoreTex: THREE.CanvasTexture;
  lavaUniforms: BastionLavaUniforms;
}

const BASTION_LAVA_GLSL_NOISE = /* glsl */ `
float bastionLavaHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float bastionLavaNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = bastionLavaHash(i);
  float b = bastionLavaHash(i + vec2(1.0, 0.0));
  float c = bastionLavaHash(i + vec2(0.0, 1.0));
  float d = bastionLavaHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float bastionLavaFbm(vec2 p) {
  float v = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += amp * bastionLavaNoise(p);
    p = rot * p * 2.05 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}
`;

function attachFlowingLavaShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: BastionLavaUniforms,
  variant: 'fissure' | 'core'
): void {
  const isCore = variant === 'core';
  mat.customProgramCacheKey = () => `bastion_flowing_lava_v1_${variant}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLavaTime = uniforms.uLavaTime;
    shader.uniforms.uLavaSurge = uniforms.uLavaSurge;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBastionLavaPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBastionLavaPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uLavaTime;
        uniform float uLavaSurge;
        varying vec3 vBastionLavaPos;
        ${BASTION_LAVA_GLSL_NOISE}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float scale = ${isCore ? '22.0' : '18.5'};
          float spd = ${isCore ? '1.35' : '0.92'};
          vec2 lp = vec2(
            vBastionLavaPos.x * scale + vBastionLavaPos.z * scale * 0.62,
            vBastionLavaPos.y * scale - vBastionLavaPos.z * scale * 0.48
          );
          vec2 flowDir = vec2(sin(lp.y * 0.42 + uLavaTime * 0.8) * 0.48, -uLavaTime * spd);
          vec2 q = vec2(
            bastionLavaFbm(lp + flowDir + vec2(0.0, uLavaTime * 0.25)),
            bastionLavaFbm(lp + flowDir * 0.75 + vec2(5.2, -uLavaTime * 0.22))
          );
          float n = bastionLavaFbm(lp + flowDir + 2.35 * q);
          float ridge = 1.0 - abs(bastionLavaNoise(lp * 1.45 + q * 2.6 - uLavaTime * 0.35) * 2.0 - 1.0);
          float heat = clamp(mix(n, ridge * ridge, ${isCore ? '0.52' : '0.44'}) * (1.28 + uLavaSurge * 0.22), 0.0, 1.35);

          float crustMask = smoothstep(${isCore ? '0.12' : '0.20'}, ${isCore ? '0.36' : '0.48'}, heat);
          vec3 cCrust = vec3(0.14, 0.025, 0.004);
          vec3 cDeep = vec3(0.92, 0.14, 0.01);
          vec3 cOrange = vec3(1.0, 0.48, 0.03);
          vec3 cGold = vec3(1.0, 0.86, 0.22);
          vec3 cWhite = vec3(1.0, 0.98, 0.82);

          vec3 lavaCol = mix(cDeep, cOrange, smoothstep(0.22, 0.52, heat));
          lavaCol = mix(lavaCol, cGold, smoothstep(0.50, 0.78, heat));
          lavaCol = mix(lavaCol, cWhite, smoothstep(0.80, 1.08, heat));
          float pulse = 0.92 + 0.10 * sin(uLavaTime * 3.8 + lp.x * 0.7 + lp.y * 0.9);
          vec3 finalLava = mix(cCrust, lavaCol * pulse, crustMask);

          diffuseColor.rgb = mix(diffuseColor.rgb * 0.35, finalLava, 0.78);
          totalEmissiveRadiance = finalLava * emissive;
        }`
      );
  };
}

function attachHornMagmaPulseShader(
  mat: THREE.MeshPhysicalMaterial,
  uniforms: BastionLavaUniforms
): void {
  mat.customProgramCacheKey = () => 'bastion_horn_lava_pulse_v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLavaTime = uniforms.uLavaTime;
    shader.uniforms.uLavaSurge = uniforms.uLavaSurge;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBastionHornPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBastionHornPos = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uLavaTime;
        uniform float uLavaSurge;
        varying vec3 vBastionHornPos;
        ${BASTION_LAVA_GLSL_NOISE}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec2 hp = vec2(vBastionHornPos.x * 16.0 + vBastionHornPos.z * 11.0, vBastionHornPos.y * 16.0 - uLavaTime * 1.15);
          float hFlow = bastionLavaFbm(hp + bastionLavaFbm(hp * 0.7 + uLavaTime * 0.3));
          float flowBand = smoothstep(0.24, 0.82, hFlow);
          vec3 hornHeat = mix(vec3(0.75, 0.28, 0.04), vec3(1.55, 1.25, 0.72), flowBand + uLavaSurge * 0.25);
          totalEmissiveRadiance *= hornHeat;
        }`
      );
  };
}

function createBastionMaterials(): BastionPBRMaterials {
  const armorNormal = getCharArmorNormalTex();
  const armorRough = getCharArmorRoughnessTex();
  const carbonNormal = getCharCarbonNormalTex();
  const carbonRough = getCharCarbonRoughnessTex();
  const crystalNormal = getCharCrystalNormalTex();
  const hornTex = getBastionHornTextures();
  const baseLavaTex = getBastionFlowingLavaTexture();
  const lavaFlowTex = baseLavaTex.clone();
  lavaFlowTex.repeat.set(3.2, 3.2);
  lavaFlowTex.needsUpdate = true;
  const lavaCoreTex = baseLavaTex.clone();
  lavaCoreTex.repeat.set(4.0, 4.0);
  lavaCoreTex.needsUpdate = true;
  const lavaUniforms: BastionLavaUniforms = {
    uLavaTime: { value: 0 },
    uLavaSurge: { value: 0 },
  };

  // Forged near-black volcanic obsidian-bronze metallic armor (#1A110E)
  const brownPrimary = new THREE.MeshPhysicalMaterial({
    color: 0x1a110e,
    metalness: 0.48,
    roughness: 0.36,
    roughnessMap: armorRough,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    clearcoat: 0.40,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.12,
  });

  // Slightly lighter forged obsidian-bronze bevel variation (#241713)
  const brownHighlight = new THREE.MeshPhysicalMaterial({
    color: 0x241713,
    metalness: 0.50,
    roughness: 0.34,
    roughnessMap: armorRough,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    clearcoat: 0.44,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.15,
  });

  // Secondary deep near-black armor & inner plates (#110B09)
  const brownSecondary = new THREE.MeshPhysicalMaterial({
    color: 0x110b09,
    metalness: 0.44,
    roughness: 0.42,
    roughnessMap: armorRough,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    clearcoat: 0.28,
    clearcoatRoughness: 0.30,
    envMapIntensity: 0.95,
  });

  // Forged dark horn segments with intensely glowing magma vein cracks
  const hornBronze = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: hornTex.map,
    emissive: 0xffffff,
    emissiveMap: hornTex.emissiveMap,
    emissiveIntensity: 3.10,
    metalness: 0.46,
    roughness: 0.34,
    roughnessMap: armorRough,
    normalMap: armorNormal,
    normalScale: new THREE.Vector2(0.36, 0.36),
    clearcoat: 0.40,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.10,
  });
  attachHornMagmaPulseShader(hornBronze, lavaUniforms);

  // Structural internal skeleton, joints, fists (#181B22)
  const graphite = new THREE.MeshStandardMaterial({
    color: 0x181b22,
    metalness: 0.62,
    roughness: 0.46,
    roughnessMap: carbonRough,
    normalMap: carbonNormal,
    normalScale: new THREE.Vector2(0.40, 0.40),
    envMapIntensity: 0.92,
  });

  const cavityDark = new THREE.MeshStandardMaterial({
    color: 0x090a0e,
    metalness: 0.32,
    roughness: 0.66,
    envMapIntensity: 0.42,
  });

  const treadSole = new THREE.MeshStandardMaterial({
    color: 0x111317,
    metalness: 0.20,
    roughness: 0.78,
    envMapIntensity: 0.55,
  });

  // Forged gunmetal rivets & axle bolts
  const steelRivet = new THREE.MeshStandardMaterial({
    color: 0x827d84,
    metalness: 0.88,
    roughness: 0.22,
    envMapIntensity: 1.25,
  });

  // Intense radiant flowing volcanic lava for fissures & vents
  const magmaOrange = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lavaFlowTex,
    emissive: 0xffffff,
    emissiveMap: lavaFlowTex,
    emissiveIntensity: 3.65,
    roughness: 0.16,
    metalness: 0.04,
    toneMapped: false,
  });
  attachFlowingLavaShader(magmaOrange, lavaUniforms, 'fissure');

  // Incandescent flowing molten gold-yellow core & filament
  const magmaYellow = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lavaCoreTex,
    emissive: 0xffffff,
    emissiveMap: lavaCoreTex,
    emissiveIntensity: 4.50,
    roughness: 0.10,
    metalness: 0.04,
    toneMapped: false,
  });
  attachFlowingLavaShader(magmaYellow, lavaUniforms, 'core');

  // Translucent faceted volcanic crystal glaze for shoulder spikes
  const crystalOuter = new THREE.MeshPhysicalMaterial({
    color: 0xffae1a,
    emissive: 0xff6600,
    emissiveIntensity: 1.45,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 0.95,
    clearcoatRoughness: 0.04,
    normalMap: crystalNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    flatShading: true,
    transparent: true,
    opacity: 0.74,
    envMapIntensity: 1.35,
    toneMapped: false,
  });

  // Translucent molten amber dome over central chest reactor sphere
  const coreGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffa81a,
    emissive: 0xff7800,
    emissiveIntensity: 2.35,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 0.82,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  });

  const visorTex = getRobotVisorTexture('bastion', 'idle');
  const visorScreen = createPureBlackVisorScreenMaterial(visorTex, 3.45);

  const visorGlass = createCleanVisorGlassMaterial(0x060408);

  return {
    brownPrimary,
    brownHighlight,
    brownSecondary,
    hornBronze,
    graphite,
    cavityDark,
    treadSole,
    steelRivet,
    magmaOrange,
    magmaYellow,
    crystalOuter,
    coreGlass,
    visorScreen,
    visorGlass,
    lavaFlowTex,
    lavaCoreTex,
    lavaUniforms,
  };
}

function markDetail<T extends THREE.Object3D>(obj: T, name?: string): T {
  if (name) obj.name = name;
  obj.userData.noOutline = true;
  return obj;
}

function buildHead(mats: BastionPBRMaterials): LimbAssembly {
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, BASE_HEAD_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Heavy graphite internal skull & recessed black visor alcove bay
  const innerSkull = new THREE.Mesh(
    getCachedBastionLathe(
      'bastion_inner_skull_v2',
      [
        [0.01, -0.150],
        [0.145, -0.142],
        [0.228, -0.084],
        [0.258, 0.004],
        [0.238, 0.102],
        [0.174, 0.180],
        [0.088, 0.215],
        [0.01, 0.222],
      ],
      24
    ),
    mats.graphite
  );
  innerSkull.scale.set(1.03, 0.95, 0.95);
  markDetail(innerSkull, 'head_inner_chassis');
  head.add(innerSkull);

  // Unified outer helmet silhouette outline cropped cleanly at jaw line
  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.68),
    getOutlineMaterial(0x05050b)
  );
  domeOutline.scale.set(0.312 * 1.032, 0.258 * 1.032, 0.296 * 1.032);
  domeOutline.position.y = 0.014;
  domeOutline.name = 'bastion_helmet_outline';
  domeOutline.userData.isOutline = true;
  domeOutline.userData.noOutline = true;
  head.add(domeOutline);

  // Deep black visor recess cavity
  const visorBack = new THREE.Mesh(
    getCachedBastionVisorGeometry('bastion_visor_back_v2', 0.258, 0.205, 0.254, 0.175, Math.PI * 0.56),
    mats.cavityDark
  );
  visorBack.position.set(0, 0.002, 0.008);
  markDetail(visorBack, 'visor_cavity_back');
  head.add(visorBack);

  // 2. Segmented Forged-Brown Helmet Carapace + Recessed Magma Seams
  const magmaCrownUnder = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0.08, Math.PI * 0.33),
    mats.magmaOrange
  );
  magmaCrownUnder.scale.set(0.282, 0.236, 0.270);
  magmaCrownUnder.position.set(0, 0.012, 0.0);
  markDetail(magmaCrownUnder, 'head_magma_bed');
  head.add(magmaCrownUnder);

  for (const s of [-1, 1]) {
    // Upper armored cranium halves separated by narrow glowing crown seams
    const phiA = s > 0 ? 0.14 : -1.52;
    const phiB = s > 0 ? 1.52 : -0.14;
    const upperDomePlate = new THREE.Mesh(
      getCachedArmorCarapacePatch(`bastion_dome_v2_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.304,
        ry: 0.254,
        rz: 0.290,
        phiStart: phiA,
        phiEnd: phiB,
        thetaStart: 0.18,
        thetaEnd: 1.48,
        thickness: 0.024,
        bevelInset: 0.008,
        segPhi: 26,
        segTheta: 14,
      }),
      mats.brownPrimary
    );
    upperDomePlate.position.y = 0.012;
    markDetail(upperDomePlate, `helmet_dome_${s > 0 ? 'R' : 'L'}`);
    head.add(upperDomePlate);

    // Side temple reinforcement plate linking dome cleanly to ear module
    const sidePhiA = s > 0 ? 1.06 : -1.56;
    const sidePhiB = s > 0 ? 1.56 : -1.06;
    const templePlate = new THREE.Mesh(
      getCachedArmorCarapacePatch(`bastion_temple_v2_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.302,
        ry: 0.248,
        rz: 0.286,
        phiStart: sidePhiA,
        phiEnd: sidePhiB,
        thetaStart: -0.26,
        thetaEnd: 0.14,
        thickness: 0.022,
        bevelInset: 0.007,
        segPhi: 14,
        segTheta: 10,
      }),
      mats.brownSecondary
    );
    templePlate.position.y = 0.012;
    markDetail(templePlate, `helmet_temple_${s > 0 ? 'R' : 'L'}`);
    head.add(templePlate);
  }

  // Rear Helmet Carapace & Rear Glowing Magma Exhaust Vent
  const rearUpperCowl = new THREE.Mesh(
    getCachedArmorCarapacePatch('bastion_rear_upper_v2', {
      rx: 0.304,
      ry: 0.254,
      rz: 0.290,
      phiStart: 1.55,
      phiEnd: Math.PI * 2 - 1.55,
      thetaStart: 0.16,
      thetaEnd: 1.48,
      thickness: 0.024,
      bevelInset: 0.008,
      segPhi: 30,
      segTheta: 14,
    }),
    mats.brownSecondary
  );
  rearUpperCowl.position.y = 0.012;
  markDetail(rearUpperCowl, 'helmet_rear_upper');
  head.add(rearUpperCowl);

  const rearLowerCowl = new THREE.Mesh(
    getCachedArmorCarapacePatch('bastion_rear_lower_v2', {
      rx: 0.300,
      ry: 0.246,
      rz: 0.286,
      phiStart: 1.62,
      phiEnd: Math.PI * 2 - 1.62,
      thetaStart: -0.46,
      thetaEnd: 0.13,
      thickness: 0.022,
      bevelInset: 0.008,
      segPhi: 28,
      segTheta: 12,
    }),
    mats.brownPrimary
  );
  rearLowerCowl.position.y = 0.012;
  markDetail(rearLowerCowl, 'helmet_rear_lower');
  head.add(rearLowerCowl);

  const rearSpineArmor = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_rear_head_spine_v2',
      [
        [-0.064, -0.070],
        [0.064, -0.070],
        [0.078, 0.052],
        [0.0, 0.078],
        [-0.078, 0.052],
      ],
      0.032,
      0.007,
      0.007,
      2
    ),
    mats.brownHighlight
  );
  rearSpineArmor.position.set(0, -0.012, -0.278);
  head.add(rearSpineArmor);

  for (const s of [-1, 1]) {
    const rearSlitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.064, 0.016), mats.cavityDark);
    rearSlitFrame.position.set(s * 0.030, -0.012, -0.294);
    markDetail(rearSlitFrame);
    head.add(rearSlitFrame);

    const rearSlitGlow = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.048, 0.010), mats.magmaOrange);
    rearSlitGlow.position.set(s * 0.030, -0.012, -0.300);
    markDetail(rearSlitGlow, `rear_head_vent_${s > 0 ? 'R' : 'L'}`);
    head.add(rearSlitGlow);
  }

  // Top Crown Crest Plate (beveled forged center arch with subtle orange flank seams)
  const crownCrestPlate = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_crown_crest_v2',
      [
        [-0.085, -0.135],
        [0.085, -0.135],
        [0.105, 0.020],
        [0.072, 0.132],
        [-0.072, 0.132],
        [-0.105, 0.020],
      ],
      0.034,
      0.008,
      0.008,
      2
    ),
    mats.brownHighlight
  );
  crownCrestPlate.rotation.x = Math.PI / 2 - 0.10;
  crownCrestPlate.position.set(0, 0.240, -0.015);
  head.add(crownCrestPlate);

  for (const s of [-1, 1]) {
    const crestGlow = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.014, 0.125), mats.magmaOrange);
    crestGlow.position.set(s * 0.076, 0.232, -0.010);
    crestGlow.rotation.set(-0.08, 0, s * 0.24);
    markDetail(crestGlow);
    head.add(crestGlow);
  }

  // 3. Sculpted Forehead Brow Shield + Prominent Glowing Angry V-Fissures Above Eyes!
  // Glowing V-fissure channels angled V-shaped (\ /) flanking the central brow shield
  for (const s of [-1, 1]) {
    const browChannelBg = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.026, 0.028), mats.cavityDark);
    browChannelBg.position.set(s * 0.122, 0.118, 0.244);
    browChannelBg.rotation.set(0.18, s * 0.36, s * 0.44);
    markDetail(browChannelBg);
    head.add(browChannelBg);

    const browFissureGlow = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.017, 0.022), mats.magmaOrange);
    browFissureGlow.position.set(s * 0.122, 0.118, 0.252);
    browFissureGlow.rotation.set(0.18, s * 0.36, s * 0.44);
    markDetail(browFissureGlow, `brow_fissure_${s > 0 ? 'R' : 'L'}`);
    head.add(browFissureGlow);

    const browFissureCore = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.008, 0.012), mats.magmaYellow);
    browFissureCore.position.set(s * 0.122, 0.118, 0.258);
    browFissureCore.rotation.set(0.18, s * 0.36, s * 0.44);
    markDetail(browFissureCore);
    head.add(browFissureCore);

    const browFissureHalo = createCharacterLedDiscHalo(0xff6e00, 0.082, 0.48, `brow_fissure_halo_${s > 0 ? 'R' : 'L'}`);
    browFissureHalo.position.set(s * 0.124, 0.118, 0.268);
    browFissureHalo.rotation.set(0.18, s * 0.36, s * 0.44);
    head.add(browFissureHalo);
    ex.add(browFissureHalo);
  }

  // Sleek dark brow hood rim directly above visor eyes, beneath the glowing V-fissures
  const visorUpperHood = new THREE.Mesh(
    getCachedBastionVisorGeometry('bastion_visor_hood_v3', 0.270, 0.232, 0.268, 0.034, Math.PI * 0.56),
    mats.brownSecondary
  );
  visorUpperHood.position.set(0, 0.072, 0.014);
  markDetail(visorUpperHood);
  head.add(visorUpperHood);

  // Center tapered brow shield sitting cleanly inside the V-fissures and dipping down over the nose bridge
  const centerBrowPlate = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_center_brow_v3',
      [
        [-0.072, 0.092],
        [0.072, 0.092],
        [0.106, 0.022],
        [0.074, -0.028],
        [0.0, -0.056],
        [-0.074, -0.028],
        [-0.106, 0.022],
      ],
      0.036,
      0.009,
      0.009,
      2
    ),
    mats.brownPrimary
  );
  centerBrowPlate.position.set(0, 0.120, 0.266);
  centerBrowPlate.rotation.x = 0.22;
  head.add(centerBrowPlate);

  // Two small recessed brow notches + rivets on center brow shield
  for (const s of [-1, 1]) {
    const browNotch = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.009, 0.012), mats.cavityDark);
    browNotch.position.set(s * 0.028, 0.146, 0.286);
    browNotch.rotation.set(0.22, 0, s * 0.32);
    markDetail(browNotch);
    head.add(browNotch);

    const browRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 8), mats.steelRivet);
    browRivet.rotation.x = Math.PI / 2 + 0.22;
    browRivet.position.set(s * 0.076, 0.122, 0.280);
    markDetail(browRivet);
    head.add(browRivet);

    // Side Brow Hood Wing framing the outer-side corner behind the V-fissure
    const sideBrowWing = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_side_brow_v3',
        [
          [-0.054, 0.040],
          [0.052, 0.032],
          [0.062, -0.044],
          [-0.044, -0.048],
        ],
        0.032,
        0.008,
        0.008,
        2,
        s < 0
      ),
      mats.brownSecondary
    );
    sideBrowWing.position.set(s * 0.204, 0.072, 0.184);
    sideBrowWing.rotation.set(0.14, s * 0.78, -s * 0.12);
    head.add(sideBrowWing);
  }

  // 4. Cohesive Armored Cheek Hood + Recessed Curved Visor Screen
  for (const s of [-1, 1]) {
    const cheekArmor = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_cheek_wall_v2',
        [
          [-0.056, -0.062],
          [0.058, -0.062],
          [0.068, 0.024],
          [0.032, 0.078],
          [-0.048, 0.048],
        ],
        0.038,
        0.008,
        0.008,
        2,
        s < 0
      ),
      mats.brownPrimary
    );
    cheekArmor.position.set(s * 0.194, -0.048, 0.190);
    cheekArmor.rotation.set(0.08, s * 0.68, -s * 0.06);
    head.add(cheekArmor);

    const cheekRivet = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), mats.steelRivet);
    cheekRivet.rotation.z = Math.PI / 2;
    cheekRivet.rotation.y = -s * 0.85;
    cheekRivet.position.set(s * 0.210, -0.026, 0.226);
    markDetail(cheekRivet);
    head.add(cheekRivet);
  }

  // Visor lower chin rim bridging cheek armor around the mouth grille
  const visorLowerLip = new THREE.Mesh(
    getCachedBastionVisorGeometry('bastion_visor_lip_v3', 0.270, 0.230, 0.266, 0.034, Math.PI * 0.56),
    mats.brownSecondary
  );
  visorLowerLip.position.set(0, -0.074, 0.014);
  markDetail(visorLowerLip);
  head.add(visorLowerLip);

  const visorScreen = new THREE.Mesh(
    getCachedBastionVisorGeometry('bastion_visor_screen_v2', 0.252, 0.200, 0.264, 0.165, Math.PI * 0.54),
    mats.visorScreen
  );
  visorScreen.name = 'head_screen_mesh';
  visorScreen.position.set(0, -0.002, 0.010);
  visorScreen.renderOrder = 11;
  visorScreen.userData.charId = 'bastion';
  head.add(visorScreen);
  ex.add(visorScreen);

  const visorGlass = new THREE.Mesh(
    getCachedBastionVisorGeometry('bastion_visor_glass_v2', 0.260, 0.208, 0.272, 0.172, Math.PI * 0.56),
    mats.visorGlass
  );
  visorGlass.name = 'visor_glass_lens';
  visorGlass.position.set(0, -0.002, 0.015);
  visorGlass.renderOrder = 12;
  markDetail(visorGlass);
  head.add(visorGlass);
  ex.add(visorGlass);

  // 5. Armored Chin Block + 3 Vertical Glowing Magma Respirator Vents
  const chinJawBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.052, 10),
    mats.graphite
  );
  chinJawBase.scale.set(1.16, 1.0, 1.06);
  chinJawBase.position.set(0, -0.150, 0.068);
  markDetail(chinJawBase);
  head.add(chinJawBase);

  const respiratorHousing = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_respirator_shield_v2',
      [
        [-0.112, -0.046],
        [0.112, -0.046],
        [0.130, 0.020],
        [0.096, 0.052],
        [-0.096, 0.052],
        [-0.130, 0.020],
      ],
      0.048,
      0.009,
      0.009,
      2
    ),
    mats.brownPrimary
  );
  respiratorHousing.position.set(0, -0.104, 0.258);
  respiratorHousing.rotation.x = 0.06;
  head.add(respiratorHousing);

  // 3 deep recessed vertical magma vents glowing rich volcanic orange
  for (let g = -1; g <= 1; g++) {
    const slotRecess = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.062, 0.022), mats.cavityDark);
    slotRecess.position.set(g * 0.052, -0.104, 0.280);
    slotRecess.rotation.x = 0.06;
    markDetail(slotRecess);
    head.add(slotRecess);

    const slotOrange = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.048, 0.014), mats.magmaOrange);
    slotOrange.position.set(g * 0.052, -0.104, 0.285);
    slotOrange.rotation.x = 0.06;
    markDetail(slotOrange, `respirator_vent_${g + 1}`);
    head.add(slotOrange);

    const slotHot = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.036, 0.010), mats.magmaYellow);
    slotHot.position.set(g * 0.052, -0.104, 0.289);
    slotHot.rotation.x = 0.06;
    markDetail(slotHot);
    head.add(slotHot);

    const slotHalo = createCharacterLedDiscHalo(0xff7200, 0.046, 0.48, `respirator_halo_${g + 1}`);
    slotHalo.position.set(g * 0.052, -0.104, 0.296);
    slotHalo.rotation.x = 0.06;
    head.add(slotHalo);
    ex.add(slotHalo);
  }

  // 6. Side Mechanical Ear Modules + 7. Thick Forged-Brown Curved Bull Horns
  // Compact & wide heavy bull horn sweep matching reference proportions cleanly
  const hornCurvePoints = (s: number): Array<[number, number, number]> => [
    [0, 0, 0],
    [s * 0.138, 0.014, 0.010],
    [s * 0.258, 0.094, 0.020],
    [s * 0.296, 0.214, 0.020],
    [s * 0.222, 0.342, 0.008],
  ];

  for (const s of [-1, 1]) {
    // Heavy circular mechanical ear drum linking brow, cheek, and horn mount
    const earGroup = new THREE.Group();
    earGroup.position.set(s * 0.286, -0.010, -0.006);
    earGroup.name = s < 0 ? 'leftEar' : 'rightEar';

    const earDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.090, 0.090, 0.054, 12),
      mats.graphite
    );
    earDrum.rotation.z = Math.PI / 2;
    earGroup.add(earDrum);

    const earRing = new THREE.Mesh(
      getCachedBastionRing('bastion_ear_ring_v2', 0.052, 0.090, 0.036, 0.005, 20),
      mats.brownSecondary
    );
    earRing.rotation.z = Math.PI / 2;
    earRing.position.x = s * 0.014;
    earGroup.add(earRing);

    const earPlate = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_ear_guard_v2',
        [
          [-0.044, -0.062],
          [0.048, -0.048],
          [0.054, 0.044],
          [-0.038, 0.062],
        ],
        0.024,
        0.005,
        0.005,
        2,
        s < 0
      ),
      mats.brownPrimary
    );
    earPlate.rotation.y = s * Math.PI / 2;
    earPlate.position.x = s * 0.032;
    earGroup.add(earPlate);

    const earHubBolt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.016, 8),
      mats.steelRivet
    );
    earHubBolt.rotation.z = Math.PI / 2;
    earHubBolt.position.x = s * 0.042;
    markDetail(earHubBolt);
    earGroup.add(earHubBolt);

    head.add(earGroup);

    // Thick Articulated Forged-Brown Bull Horn with Crisp Thin Orange Magma Rings
    const hornGroup = new THREE.Group();
    hornGroup.name = s < 0 ? 'leftHorn' : 'rightHorn';
    hornGroup.position.set(s * 0.232, 0.114, -0.010);

    const socketBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.096, 0.044, 12),
      mats.graphite
    );
    socketBase.rotation.z = -s * 1.24;
    socketBase.position.set(s * 0.018, 0.004, 0);
    hornGroup.add(socketBase);

    const socketCollar = new THREE.Mesh(
      getCachedBastionRing('bastion_horn_collar_v2', 0.068, 0.098, 0.036, 0.006, 16),
      mats.brownSecondary
    );
    socketCollar.rotation.z = -s * 1.24;
    socketCollar.position.set(s * 0.034, 0.008, 0);
    hornGroup.add(socketCollar);

    const pts = hornCurvePoints(s);
    // Thick forged bronze horn segments mapped with glowing magma vein cracks
    const segDefs: Array<{ t0: number; t1: number; r0: number; r1: number; mat: THREE.Material }> = [
      { t0: 0.028, t1: 0.240, r0: 0.088, r1: 0.077, mat: mats.hornBronze },
      { t0: 0.275, t1: 0.495, r0: 0.074, r1: 0.062, mat: mats.hornBronze },
      { t0: 0.530, t1: 0.735, r0: 0.060, r1: 0.045, mat: mats.hornBronze },
      { t0: 0.766, t1: 0.892, r0: 0.043, r1: 0.026, mat: mats.brownSecondary },
      { t0: 0.908, t1: 1.000, r0: 0.025, r1: 0.004, mat: mats.brownHighlight },
    ];

    // Glowing volcanic orange joint seams clearly visible between horn segments
    const jointGlowIntervals: Array<[number, number, number, number]> = [
      [0.006, 0.036, 0.084, 0.082],
      [0.236, 0.280, 0.074, 0.072],
      [0.490, 0.534, 0.060, 0.058],
      [0.730, 0.770, 0.043, 0.041],
      [0.888, 0.912, 0.024, 0.022],
    ];
    for (let ji = 0; ji < jointGlowIntervals.length; ji++) {
      const [jt0, jt1, jr0, jr1] = jointGlowIntervals[ji];
      const jointGlow = new THREE.Mesh(
        getCachedHornSegmentGeometry(
          `horn_joint_v2_${s > 0 ? 'R' : 'L'}_${ji}`,
          pts,
          jt0,
          jt1,
          jr0,
          jr1,
          12,
          3,
          0.98,
          false
        ),
        mats.magmaOrange
      );
      markDetail(jointGlow, `horn_joint_glow_${s > 0 ? 'R' : 'L'}_${ji}`);
      hornGroup.add(jointGlow);
    }

    // 5 Thick Forged Metal Horn Segments
    for (let si = 0; si < segDefs.length; si++) {
      const sd = segDefs[si];
      const segMesh = new THREE.Mesh(
        getCachedHornSegmentGeometry(
          `horn_seg_v2_${s > 0 ? 'R' : 'L'}_${si}`,
          pts,
          sd.t0,
          sd.t1,
          sd.r0,
          sd.r1,
          14,
          si === 4 ? 6 : 5,
          0.90,
          false
        ),
        sd.mat
      );
      segMesh.name = `horn_${s > 0 ? 'R' : 'L'}_seg_${si}`;
      hornGroup.add(segMesh);
    }

    // Glowing hairline orange fissure + halo on lower horn curve
    const hornHairlineCrack = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.072, 0.016),
      mats.magmaYellow
    );
    hornHairlineCrack.position.set(s * 0.228, 0.062, 0.056);
    hornHairlineCrack.rotation.z = -s * 0.72;
    markDetail(hornHairlineCrack);
    hornGroup.add(hornHairlineCrack);

    const hornCrackHalo = createCharacterLedOrbHalo(0xff6e00, 0.080, 0.40, `horn_halo_${s > 0 ? 'R' : 'L'}`);
    hornCrackHalo.position.set(s * 0.215, 0.055, 0.050);
    hornGroup.add(hornCrackHalo);
    ex.add(hornCrackHalo);

    head.add(hornGroup);
  }

  return { group: head, exclude: ex };
}

function buildTorso(mats: BastionPBRMaterials): LimbAssembly {
  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, BASE_TORSO_Y, 0);
  const ex = new Set<THREE.Object3D>();

  // 1. Massive Internal Graphite Chassis & Spine Column
  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.162, 0.105, 12), mats.graphite);
  neckCollar.position.set(0, 0.212, 0);
  torso.add(neckCollar);

  const innerChassis = new THREE.Mesh(
    getCachedBastionLathe(
      'bastion_torso_core_v2',
      [
        [0.01, -0.160],
        [0.180, -0.150],
        [0.232, -0.062],
        [0.264, 0.036],
        [0.258, 0.132],
        [0.200, 0.192],
        [0.01, 0.200],
      ],
      16
    ),
    mats.graphite
  );
  innerChassis.scale.set(1.04, 1.0, 0.76);
  torso.add(innerChassis);

  // Armored brown abdominal/rib side wraps so no glossy black belly sphere sticks out!
  for (const s of [-1, 1]) {
    const flankCarapace = new THREE.Mesh(
      getCachedArmorCarapacePatch(`bastion_flank_v2_${s > 0 ? 'R' : 'L'}`, {
        rx: 0.282,
        ry: 0.185,
        rz: 0.210,
        phiStart: s > 0 ? 0.58 : -1.85,
        phiEnd: s > 0 ? 1.85 : -0.58,
        thetaStart: -0.78,
        thetaEnd: 0.65,
        thickness: 0.022,
        bevelInset: 0.007,
        segPhi: 14,
        segTheta: 10,
      }),
      mats.brownSecondary
    );
    flankCarapace.position.set(0, 0.010, 0);
    markDetail(flankCarapace);
    torso.add(flankCarapace);
  }

  // Waist piston & armored belt ring
  const waistCore = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.158, 0.095, 12), mats.graphite);
  waistCore.scale.set(1.12, 1.0, 0.84);
  waistCore.position.set(0, -0.112, 0);
  torso.add(waistCore);

  const waistBeltWrap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.196, 0.186, 0.056, 12),
    mats.brownSecondary
  );
  waistBeltWrap.scale.set(1.10, 1.0, 0.86);
  waistBeltWrap.position.set(0, -0.096, 0);
  torso.add(waistBeltWrap);

  // 2. Cracked Forged-Brown Chest Pectoral Armor with Crisp Thin Volcanic Orange Fissures
  for (const s of [-1, 1]) {
    // Tightly recessed magma bed behind pectoral plates, brought flush enough for crisp magma cracks
    const chestMagmaBed = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_chest_magma_bed_v2',
        [
          [0.048, -0.068],
          [0.190, -0.052],
          [0.205, 0.082],
          [0.095, 0.125],
          [0.048, 0.058],
        ],
        0.026,
        0.003,
        0.003,
        1,
        s < 0
      ),
      mats.magmaOrange
    );
    chestMagmaBed.position.set(s * 0.132, 0.052, 0.158);
    chestMagmaBed.rotation.set(-0.08, -s * 0.18, 0);
    markDetail(chestMagmaBed);
    torso.add(chestMagmaBed);

    // Hot molten fissure veins peaking cleanly between upper/inner/outer pectoral shards
    const chestHotVein = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.010, 0.018), mats.magmaYellow);
    chestHotVein.position.set(s * 0.152, 0.052, 0.172);
    chestHotVein.rotation.set(-0.08, -s * 0.18, s * 0.22);
    markDetail(chestHotVein);
    torso.add(chestHotVein);

    const chestVeinBranch = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.072, 0.018), mats.magmaYellow);
    chestVeinBranch.position.set(s * 0.168, 0.042, 0.168);
    chestVeinBranch.rotation.set(-0.08, -s * 0.18, -s * 0.18);
    markDetail(chestVeinBranch);
    torso.add(chestVeinBranch);

    const chestFissureHalo = createCharacterLedDiscHalo(0xff6e00, 0.098, 0.44, `chest_fissure_halo_${s > 0 ? 'R' : 'L'}`);
    chestFissureHalo.position.set(s * 0.158, 0.048, 0.184);
    chestFissureHalo.rotation.set(-0.08, -s * 0.18, 0);
    torso.add(chestFissureHalo);
    ex.add(chestFissureHalo);

    // Upper collar/clavicle strap plate (slightly scaled to leave crisp glowing seam)
    const upperCollarPlate = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_pectoral_collar_v2',
        [
          [-0.078, 0.036],
          [0.092, 0.054],
          [0.106, -0.018],
          [-0.052, -0.036],
        ],
        0.036,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.brownPrimary
    );
    upperCollarPlate.scale.set(0.88, 0.86, 1.0);
    upperCollarPlate.position.set(s * 0.150, 0.146, 0.142);
    upperCollarPlate.rotation.set(-0.24, -s * 0.18, -s * 0.14);
    torso.add(upperCollarPlate);

    // Pectoral Inner Shard (inset to reveal crisp glowing magma fissure seams around perimeter)
    const pecShardInner = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_pec_inner_v2',
        [
          [-0.072, 0.062],
          [0.046, 0.066],
          [0.066, 0.004],
          [0.022, -0.056],
          [-0.074, -0.044],
        ],
        0.036,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.brownHighlight
    );
    pecShardInner.scale.set(0.84, 0.86, 1.0);
    pecShardInner.position.set(s * 0.114, 0.078, 0.172);
    pecShardInner.rotation.set(-0.08, -s * 0.14, 0);
    torso.add(pecShardInner);

    // Pectoral Outer Flank Shard
    const pecShardOuter = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_pec_outer_v2',
        [
          [-0.046, 0.058],
          [0.066, 0.044],
          [0.070, -0.040],
          [-0.048, -0.054],
        ],
        0.036,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.brownPrimary
    );
    pecShardOuter.scale.set(0.86, 0.86, 1.0);
    pecShardOuter.position.set(s * 0.218, 0.066, 0.136);
    pecShardOuter.rotation.set(-0.06, -s * 0.34, 0);
    torso.add(pecShardOuter);

    // Lower Rib Armor Wedge
    const pecShardLower = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_pec_lower_v2',
        [
          [-0.084, 0.042],
          [0.076, 0.048],
          [0.086, -0.032],
          [-0.054, -0.044],
        ],
        0.036,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.brownSecondary
    );
    pecShardLower.scale.set(0.86, 0.84, 1.0);
    pecShardLower.position.set(s * 0.160, -0.014, 0.158);
    pecShardLower.rotation.set(0.10, -s * 0.22, 0);
    torso.add(pecShardLower);

    // Shoulder-collar hinge bolt on upper chest
    const chestBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.016, 8), mats.steelRivet);
    chestBolt.rotation.x = Math.PI / 2;
    chestBolt.position.set(s * 0.168, 0.144, 0.170);
    markDetail(chestBolt);
    torso.add(chestBolt);
  }

  // 3. Central Circular Magma Reactor Core (Layered Heavy Bezel + Glowing Orange Corona + Hot Gold Center)
  const coreGroup = new THREE.Group();
  coreGroup.name = 'chest_reactor_core';
  coreGroup.position.set(0, 0.052, 0.192);

  const coreSeat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.114, 0.124, 0.050, 20),
    mats.graphite
  );
  coreSeat.rotation.x = Math.PI / 2;
  coreGroup.add(coreSeat);

  const coreOuterBezel = new THREE.Mesh(
    getCachedBastionRing('bastion_chest_bezel_v2', 0.074, 0.122, 0.056, 0.007, 28),
    mats.brownPrimary
  );
  coreOuterBezel.rotation.x = Math.PI / 2;
  coreOuterBezel.position.z = 0.010;
  coreGroup.add(coreOuterBezel);

  // Dark inner chamfer seat inside the bezel framing the glowing reactor
  const coreInnerSeat = new THREE.Mesh(
    getCachedBastionRing('bastion_chest_cavity_v2', 0.064, 0.076, 0.036, 0.003, 24),
    mats.cavityDark
  );
  coreInnerSeat.rotation.x = Math.PI / 2;
  coreInnerSeat.position.z = 0.018;
  markDetail(coreInnerSeat);
  coreGroup.add(coreInnerSeat);

  // 6 Segmented Armor Clamp Tabs around Reactor Bezel
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const clampTab = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.020, 0.030), mats.brownHighlight);
    clampTab.position.set(Math.cos(a) * 0.104, Math.sin(a) * 0.104, 0.026);
    clampTab.rotation.z = a + Math.PI / 2;
    markDetail(clampTab);
    coreGroup.add(clampTab);
  }

  //Fiery orange outer corona ring around warm golden-yellow core
  const coreOrangeRing = new THREE.Mesh(
    getCachedBastionRing('bastion_core_inner_ring_v2', 0.044, 0.068, 0.028, 0.003, 24),
    mats.magmaOrange
  );
  coreOrangeRing.rotation.x = Math.PI / 2;
  coreOrangeRing.position.z = 0.022;
  markDetail(coreOrangeRing, 'reactor_orange_ring');
  coreGroup.add(coreOrangeRing);

  const coreInnerPlasma = new THREE.Mesh(new THREE.SphereGeometry(0.050, 18, 14), mats.magmaYellow);
  coreInnerPlasma.scale.set(1.0, 1.0, 0.56);
  coreInnerPlasma.position.z = 0.024;
  markDetail(coreInnerPlasma, 'reactor_yellow_core');
  coreGroup.add(coreInnerPlasma);

  const coreDomeGlass = new THREE.Mesh(new THREE.SphereGeometry(0.066, 20, 14), mats.coreGlass);
  coreDomeGlass.scale.set(1.0, 1.0, 0.44);
  coreDomeGlass.position.z = 0.032;
  markDetail(coreDomeGlass, 'reactor_glass_dome');
  coreGroup.add(coreDomeGlass);
  ex.add(coreDomeGlass);

  const coreLedHalo = createCharacterLedOrbHalo(0xff8c00, 0.195, 0.65, 'chest_reactor_halo');
  coreLedHalo.position.z = 0.036;
  coreGroup.add(coreLedHalo);
  ex.add(coreLedHalo);

  torso.add(coreGroup);

  // 4. Rear Armored Carapace & Twin Volcanic Reactor Vents
  const rearMagmaBed = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.17, 0.022), mats.magmaOrange);
  rearMagmaBed.position.set(0, 0.048, -0.172);
  markDetail(rearMagmaBed);
  torso.add(rearMagmaBed);

  for (const s of [-1, 1]) {
    const backPlate = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_back_plate_v2',
        [
          [-0.088, -0.095],
          [0.088, -0.075],
          [0.108, 0.088],
          [-0.082, 0.108],
        ],
        0.040,
        0.008,
        0.008,
        2,
        s < 0
      ),
      mats.brownPrimary
    );
    backPlate.position.set(s * 0.102, 0.055, -0.180);
    backPlate.rotation.y = s * 0.14;
    torso.add(backPlate);

    const ventHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.072, 0.140, 8),
      mats.brownSecondary
    );
    ventHousing.position.set(s * 0.138, 0.072, -0.208);
    ventHousing.rotation.set(-0.38, 0, -s * 0.24);
    torso.add(ventHousing);

    const ventRing = new THREE.Mesh(
      getCachedBastionRing('bastion_back_vent_ring_v2', 0.036, 0.058, 0.020, 0.004, 12),
      mats.graphite
    );
    ventRing.position.set(s * 0.154, 0.130, -0.232);
    ventRing.rotation.set(-0.38, 0, -s * 0.24);
    torso.add(ventRing);

    const ventGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.020, 10), mats.magmaOrange);
    ventGlow.position.set(s * 0.156, 0.136, -0.234);
    ventGlow.rotation.set(-0.38, 0, -s * 0.24);
    markDetail(ventGlow, `back_exhaust_glow_${s > 0 ? 'R' : 'L'}`);
    torso.add(ventGlow);

    const ventHalo = createCharacterLedOrbHalo(0xff7200, 0.068, 0.42, `back_exhaust_halo_${s > 0 ? 'R' : 'L'}`);
    ventHalo.position.set(s * 0.160, 0.144, -0.240);
    torso.add(ventHalo);
    ex.add(ventHalo);
  }

  // 5. Pelvis / Waist Armored Codpiece & Hip Skirt Guards with Tight Orange V-Fissure
  const waistMagmaV = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_pelvis_magma_v_v2',
      [
        [-0.088, 0.040],
        [0.088, 0.040],
        [0.050, -0.054],
        [0.0, -0.072],
        [-0.050, -0.054],
      ],
      0.032,
      0.003,
      0.003,
      1
    ),
    mats.magmaOrange
  );
  waistMagmaV.position.set(0, -0.116, 0.148);
  markDetail(waistMagmaV);
  torso.add(waistMagmaV);

  const codpieceUpper = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_codpiece_top_v2',
      [
        [-0.076, 0.042],
        [0.076, 0.042],
        [0.050, -0.026],
        [0.0, -0.042],
        [-0.050, -0.026],
      ],
      0.042,
      0.008,
      0.008,
      2
    ),
    mats.brownHighlight
  );
  codpieceUpper.position.set(0, -0.094, 0.166);
  torso.add(codpieceUpper);

  const codpieceTip = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_codpiece_tip_v2',
      [
        [-0.060, 0.015],
        [0.0, 0.002],
        [0.060, 0.015],
        [0.040, -0.056],
        [0.0, -0.070],
        [-0.040, -0.056],
      ],
      0.038,
      0.007,
      0.007,
      2
    ),
    mats.brownPrimary
  );
  codpieceTip.position.set(0, -0.140, 0.164);
  torso.add(codpieceTip);

  for (const s of [-1, 1]) {
    const hipMagma = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.062, 0.018), mats.magmaOrange);
    hipMagma.position.set(s * 0.160, -0.116, 0.082);
    hipMagma.rotation.set(0.08, s * 0.72, -s * 0.18);
    markDetail(hipMagma);
    torso.add(hipMagma);

    const hipPlateA = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_hip_skirt_top_v2',
        [
          [-0.056, 0.040],
          [0.058, 0.030],
          [0.046, -0.018],
          [-0.052, -0.008],
        ],
        0.034,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.brownPrimary
    );
    hipPlateA.position.set(s * 0.168, -0.095, 0.096);
    hipPlateA.rotation.set(0.06, s * 0.72, -s * 0.16);
    torso.add(hipPlateA);

    const hipPlateB = new THREE.Mesh(
      getCachedBeveledPlate(
        'bastion_hip_skirt_bot_v2',
        [
          [-0.052, 0.022],
          [0.050, 0.014],
          [0.042, -0.038],
          [-0.046, -0.032],
        ],
        0.034,
        0.007,
        0.007,
        2,
        s < 0
      ),
      mats.brownSecondary
    );
    hipPlateB.position.set(s * 0.170, -0.142, 0.090);
    hipPlateB.rotation.set(0.06, s * 0.72, -s * 0.16);
    torso.add(hipPlateB);
  }

  return { group: torso, exclude: ex };
}

function buildArm(mats: BastionPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const arm = new THREE.Group();
  arm.name = side === 'left' ? 'leftArm' : 'rightArm';
  const s = side === 'left' ? -1 : 1;
  arm.position.set(s * BASE_ARM_X, BASE_ARM_Y, 0);
  const ex = new Set<THREE.Object3D>();

  const sx = s * 0.088;

  // 1. Shoulder Socket & Full Dome-Armored Spiked Pauldron (with crisp thin orange fissure seams!)
  const shoulderSocket = new THREE.Mesh(new THREE.SphereGeometry(0.080, 12, 10), mats.graphite);
  shoulderSocket.position.set(sx * 0.46, 0.005, 0);
  arm.add(shoulderSocket);

  const pauldronGroup = new THREE.Group();
  pauldronGroup.position.set(sx, 0.054, 0);

  const pauldronUnderDark = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 16, 12),
    mats.graphite
  );
  pauldronUnderDark.scale.set(1.06, 0.92, 1.02);
  markDetail(pauldronUnderDark);
  pauldronGroup.add(pauldronUnderDark);

  // Equatorial volcanic orange magma band glowing cleanly through the pauldron seam
  const pauldronMagmaBed = new THREE.Mesh(
    new THREE.SphereGeometry(0.154, 18, 10, 0, Math.PI * 2, Math.PI * 0.36, Math.PI * 0.26),
    mats.magmaOrange
  );
  pauldronMagmaBed.scale.set(1.08, 0.92, 1.04);
  pauldronMagmaBed.position.set(s * 0.008, 0.010, 0);
  pauldronMagmaBed.rotation.z = -s * 0.22;
  markDetail(pauldronMagmaBed);
  pauldronGroup.add(pauldronMagmaBed);

  // Upper Dome Pauldron Carapace (shifted +0.008y so glowing magma seam shines around shoulder!)
  const pauldronTopShell = new THREE.Mesh(
    getCachedArmorCarapacePatch(`bastion_pauldron_top_v4_${side}`, {
      rx: 0.168,
      ry: 0.142,
      rz: 0.162,
      phiStart: -Math.PI * 0.88,
      phiEnd: Math.PI * 0.88,
      thetaStart: 0.20,
      thetaEnd: 1.48,
      thickness: 0.025,
      bevelInset: 0.008,
      segPhi: 26,
      segTheta: 11,
    }),
    mats.brownPrimary
  );
  pauldronTopShell.rotation.y = s * Math.PI / 2;
  pauldronTopShell.rotation.z = -s * 0.22;
  pauldronTopShell.position.set(s * 0.008, 0.022, 0);
  pauldronGroup.add(pauldronTopShell);

  // Lower Front Pauldron Skirt Plate
  const pauldronLowerFront = new THREE.Mesh(
    getCachedArmorCarapacePatch(`bastion_pauldron_bot_f_v4_${side}`, {
      rx: 0.172,
      ry: 0.144,
      rz: 0.165,
      phiStart: s > 0 ? -0.14 : -Math.PI * 0.88,
      phiEnd: s > 0 ? Math.PI * 0.88 : 0.14,
      thetaStart: -0.58,
      thetaEnd: 0.02,
      thickness: 0.025,
      bevelInset: 0.008,
      segPhi: 18,
      segTheta: 10,
    }),
    mats.brownHighlight
  );
  pauldronLowerFront.rotation.y = s * Math.PI / 2;
  pauldronLowerFront.rotation.z = -s * 0.22;
  pauldronLowerFront.position.set(s * 0.010, 0.002, 0);
  pauldronGroup.add(pauldronLowerFront);

  // Lower Rear Pauldron Skirt Plate
  const pauldronLowerRear = new THREE.Mesh(
    getCachedArmorCarapacePatch(`bastion_pauldron_bot_r_v4_${side}`, {
      rx: 0.170,
      ry: 0.142,
      rz: 0.163,
      phiStart: s > 0 ? -Math.PI * 0.88 : 0.24,
      phiEnd: s > 0 ? -0.24 : Math.PI * 0.88,
      thetaStart: -0.58,
      thetaEnd: 0.02,
      thickness: 0.025,
      bevelInset: 0.008,
      segPhi: 16,
      segTheta: 10,
    }),
    mats.brownSecondary
  );
  pauldronLowerRear.rotation.y = s * Math.PI / 2;
  pauldronLowerRear.rotation.z = -s * 0.22;
  pauldronLowerRear.position.set(s * 0.010, 0.002, 0);
  pauldronGroup.add(pauldronLowerRear);

  // Glowing under-pauldron exhaust vent tucked underneath front lip
  const underVent = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.020, 0.056), mats.magmaOrange);
  underVent.position.set(s * 0.042, -0.062, 0.030);
  markDetail(underVent);
  pauldronGroup.add(underVent);

  const pauldronVentHalo = createCharacterLedOrbHalo(0xff7200, 0.072, 0.38, `pauldron_vent_halo_${side}`);
  pauldronVentHalo.position.set(s * 0.050, -0.060, 0.048);
  pauldronGroup.add(pauldronVentHalo);
  ex.add(pauldronVentHalo);

  // Front-Lower Pauldron Circular Pivot Hub Cap
  const pauldronHubHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.030, 0.033, 0.024, 12),
    mats.graphite
  );
  pauldronHubHousing.rotation.x = Math.PI / 2;
  pauldronHubHousing.rotation.z = -s * 0.35;
  pauldronHubHousing.position.set(s * 0.068, -0.026, 0.128);
  markDetail(pauldronHubHousing);
  pauldronGroup.add(pauldronHubHousing);

  const pauldronHubBolt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.030, 10),
    mats.steelRivet
  );
  pauldronHubBolt.rotation.x = Math.PI / 2;
  pauldronHubBolt.rotation.z = -s * 0.35;
  pauldronHubBolt.position.set(s * 0.068, -0.026, 0.130);
  markDetail(pauldronHubBolt);
  pauldronGroup.add(pauldronHubBolt);

  // 2 Compact Sharp Faceted Volcanic Crystal Shoulder Spikes in Forged Collars
  const spikeConfigs = [
    { x: s * 0.018, y: 0.132, z: 0.0, rz: -s * 0.22, r: 0.038, h: 0.115 },
    { x: s * 0.104, y: 0.082, z: 0.0, rz: -s * 0.66, r: 0.033, h: 0.098 },
  ];
  for (let k = 0; k < spikeConfigs.length; k++) {
    const sc = spikeConfigs[k];
    const spikeWrap = new THREE.Group();
    spikeWrap.position.set(sc.x, sc.y, sc.z);
    spikeWrap.rotation.z = sc.rz;

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(sc.r * 1.14, sc.r * 1.32, 0.024, 8),
      mats.brownSecondary
    );
    spikeWrap.add(collar);

    const glowRing = new THREE.Mesh(
      new THREE.CylinderGeometry(sc.r * 0.96, sc.r * 1.06, 0.012, 8),
      mats.magmaOrange
    );
    glowRing.position.y = 0.012;
    markDetail(glowRing);
    spikeWrap.add(glowRing);

    const crystalOuterBlade = new THREE.Mesh(
      getCachedFacetedSpike(`bastion_spike_v2_${k}`, sc.r, sc.h, 6),
      mats.crystalOuter
    );
    crystalOuterBlade.position.y = 0.014;
    crystalOuterBlade.name = `shoulder_spike_${side}_${k}`;
    ex.add(crystalOuterBlade);
    spikeWrap.add(crystalOuterBlade);

    const crystalInnerCore = new THREE.Mesh(
      getCachedFacetedSpike(`bastion_spike_v2_${k}`, sc.r, sc.h, 6),
      mats.magmaYellow
    );
    crystalInnerCore.scale.set(0.50, 0.62, 0.50);
    crystalInnerCore.position.y = 0.018;
    markDetail(crystalInnerCore);
    ex.add(crystalInnerCore);
    spikeWrap.add(crystalInnerCore);

    const spikeHalo = createCharacterLedOrbHalo(0xff9800, 0.100, 0.44, `shoulder_spike_halo_${side}_${k}`);
    spikeHalo.position.y = sc.h * 0.55;
    spikeWrap.add(spikeHalo);
    ex.add(spikeHalo);

    pauldronGroup.add(spikeWrap);
  }

  arm.add(pauldronGroup);

  // 2. Short Muscular Bicep + Heavy Circular Elbow Drum Joint
  const bicepGroup = new THREE.Group();
  bicepGroup.position.set(sx * 0.85, -0.068, 0);

  const bicepCore = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.105, 10), mats.graphite);
  bicepGroup.add(bicepCore);

  const bicepPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.068, 0.066, 8, 1, false, s > 0 ? -0.9 : Math.PI - 0.9, Math.PI * 1.15),
    mats.brownSecondary
  );
  bicepGroup.add(bicepPlate);
  arm.add(bicepGroup);

  const elbowGroup = new THREE.Group();
  elbowGroup.position.set(sx * 0.85, -0.126, 0);

  const elbowDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.114, 12), mats.graphite);
  elbowDrum.rotation.z = Math.PI / 2;
  elbowGroup.add(elbowDrum);

  const elbowCap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.126, 10), mats.steelRivet);
  elbowCap.rotation.z = Math.PI / 2;
  markDetail(elbowCap);
  elbowGroup.add(elbowCap);

  const elbowRearGuard = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.064, 0.044), mats.brownSecondary);
  elbowRearGuard.position.set(0, 0, -0.054);
  elbowGroup.add(elbowRearGuard);
  arm.add(elbowGroup);

  // 3. Massive Cracked Forearm Gauntlet (6 Interlocking Brown Plates + Recessed Glowing Orange Wrist Band)
  const forearmGroup = new THREE.Group();
  forearmGroup.position.set(sx * 0.86, -0.214, 0);

  const gauntletCore = new THREE.Mesh(
    getCachedBastionLathe(
      'bastion_forearm_core_v2',
      [
        [0.01, -0.076],
        [0.090, -0.072],
        [0.102, -0.015],
        [0.106, 0.046],
        [0.082, 0.076],
        [0.01, 0.076],
      ],
      14
    ),
    mats.graphite
  );
  forearmGroup.add(gauntletCore);

  // Recessed volcanic orange bed visible crisply through ~0.014 cracks between forearm shards
  const gauntletMagmaBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.103, 0.092, 0.114, 16),
    mats.magmaOrange
  );
  gauntletMagmaBed.position.y = 0.004;
  markDetail(gauntletMagmaBed);
  forearmGroup.add(gauntletMagmaBed);

  // Recessed glowing wrist band tucked inside lower cuff rim
  const wristMagmaRing = new THREE.Mesh(
    getCachedBastionRing('bastion_wrist_magma_v2', 0.068, 0.102, 0.024, 0.003, 18),
    mats.magmaOrange
  );
  wristMagmaRing.position.y = -0.064;
  markDetail(wristMagmaRing, `wrist_magma_${side}`);
  forearmGroup.add(wristMagmaRing);

  const wristInnerGold = new THREE.Mesh(
    getCachedBastionRing('bastion_wrist_gold_v2', 0.072, 0.103, 0.011, 0.002, 18),
    mats.magmaYellow
  );
  wristInnerGold.position.y = -0.064;
  markDetail(wristInnerGold);
  forearmGroup.add(wristInnerGold);

  const wristHalo = createCharacterLedOrbHalo(0xff7200, 0.142, 0.40, `wrist_halo_${side}`);
  wristHalo.position.set(s * 0.018, -0.056, 0.044);
  forearmGroup.add(wristHalo);
  ex.add(wristHalo);

  // Upper forearm cuff ring bridging elbow cleanly into cracked plates
  const upperForearmCollar = new THREE.Mesh(
    getCachedBastionRing('bastion_forearm_top_collar_v2', 0.068, 0.108, 0.026, 0.005, 16),
    mats.brownPrimary
  );
  upperForearmCollar.position.y = 0.058;
  forearmGroup.add(upperForearmCollar);

  // 8 Inset Beveled Polygonal Forearm Plates forming crisp glowing magma cracks around full arm
  const plateConfigs = [
    { angle: s * 0.08, y: 0.026, w: 0.098, h: 0.060, mat: mats.brownHighlight },
    { angle: s * 1.12, y: 0.024, w: 0.098, h: 0.062, mat: mats.brownPrimary },
    { angle: s * 2.15, y: 0.022, w: 0.096, h: 0.064, mat: mats.brownSecondary },
    { angle: s * -1.04, y: 0.020, w: 0.096, h: 0.062, mat: mats.brownPrimary },
    { angle: s * -0.45, y: -0.024, w: 0.100, h: 0.052, mat: mats.brownPrimary },
    { angle: s * 0.72, y: -0.026, w: 0.098, h: 0.050, mat: mats.brownSecondary },
    { angle: s * 2.55, y: -0.024, w: 0.100, h: 0.052, mat: mats.brownPrimary },
    { angle: s * -2.25, y: -0.022, w: 0.096, h: 0.050, mat: mats.brownHighlight },
  ];
  for (let pi = 0; pi < plateConfigs.length; pi++) {
    const pc = plateConfigs[pi];
    const armShard = new THREE.Mesh(
      getCachedBeveledPlate(
        `bastion_gauntlet_shard_v2_${pi}`,
        [
          [-pc.w * 0.45, -pc.h * 0.40],
          [pc.w * 0.40, -pc.h * 0.44],
          [pc.w * 0.46, pc.h * 0.25],
          [pc.w * 0.09, pc.h * 0.45],
          [-pc.w * 0.42, pc.h * 0.32],
        ],
        0.024,
        0.006,
        0.006,
        2,
        s < 0
      ),
      pc.mat
    );
    const rad = 0.098;
    armShard.position.set(Math.sin(pc.angle) * rad, pc.y, Math.cos(pc.angle) * rad);
    armShard.rotation.y = pc.angle;
    forearmGroup.add(armShard);
  }

  // Heavy outer wrist cuff lip overhanging the glowing wrist channel
  const wristCuffLip = new THREE.Mesh(
    getCachedBastionRing('bastion_wrist_cuff_v2', 0.084, 0.112, 0.024, 0.005, 16),
    mats.brownSecondary
  );
  wristCuffLip.position.y = -0.048;
  forearmGroup.add(wristCuffLip);

  arm.add(forearmGroup);

  // 4. Heavy 5-Digit Armored Colossus Fist
  const fistGroup = new THREE.Group();
  fistGroup.position.set(sx * 0.86, -0.338, 0.008);

  const palm = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_fist_palm_v2',
      [
        [-0.060, -0.042],
        [0.060, -0.042],
        [0.066, 0.042],
        [-0.066, 0.042],
      ],
      0.086,
      0.008,
      0.008,
      2
    ),
    mats.graphite
  );
  fistGroup.add(palm);

  // Sculpted forged-brown back-of-hand & knuckle armor shield
  const handBackPlate = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_hand_back_v2',
      [
        [-0.066, -0.044],
        [0.066, -0.044],
        [0.058, 0.050],
        [-0.058, 0.050],
      ],
      0.042,
      0.008,
      0.008,
      2
    ),
    mats.brownPrimary
  );
  handBackPlate.rotation.y = s * Math.PI / 2;
  handBackPlate.position.set(s * 0.048, 0.006, 0.0);
  fistGroup.add(handBackPlate);

  // 4 Thick Mechanical Curled Fingers with Armored Proximal Guards
  const fingerProxGeo = new THREE.BoxGeometry(0.034, 0.042, 0.025);
  const fingerDistGeo = new THREE.BoxGeometry(0.028, 0.036, 0.022);
  for (let f = 0; f < 4; f++) {
    const fz = -0.036 + f * 0.024;
    const prox = new THREE.Mesh(fingerProxGeo, mats.brownSecondary);
    prox.position.set(s * 0.032, -0.052, fz);
    prox.rotation.z = s * 0.30;
    markDetail(prox);
    fistGroup.add(prox);

    const dist = new THREE.Mesh(fingerDistGeo, mats.graphite);
    dist.position.set(s * 0.004, -0.072, fz);
    dist.rotation.z = s * 1.05;
    markDetail(dist);
    fistGroup.add(dist);
  }

  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.052, 0.034), mats.brownSecondary);
  thumb.position.set(-s * 0.040, -0.034, 0.048);
  thumb.rotation.set(0.35, -s * 0.25, -s * 0.45);
  markDetail(thumb);
  fistGroup.add(thumb);

  arm.add(fistGroup);

  return { group: arm, exclude: ex };
}

function buildLeg(mats: BastionPBRMaterials, side: 'left' | 'right'): LimbAssembly {
  const leg = new THREE.Group();
  leg.name = side === 'left' ? 'leftLeg' : 'rightLeg';
  const s = side === 'left' ? -1 : 1;
  leg.position.set(s * BASE_LEG_X, BASE_LEG_Y, 0);
  const ex = new Set<THREE.Object3D>();

  const lx = s * 0.032;

  // 1. Hip Socket & Full Armored Thigh Cuff with Crisp Diagonal Orange Magma Fissure
  const hipSocket = new THREE.Mesh(new THREE.SphereGeometry(0.074, 12, 10), mats.graphite);
  hipSocket.position.set(lx, 0, 0);
  leg.add(hipSocket);

  const thighCore = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.072, 0.108, 10), mats.graphite);
  thighCore.position.set(lx, -0.055, 0);
  leg.add(thighCore);

  // Recessed volcanic orange seam channel under thigh armor plates
  const thighMagma = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.077, 0.082, 14), mats.magmaOrange);
  thighMagma.position.set(lx, -0.054, 0.006);
  markDetail(thighMagma);
  leg.add(thighMagma);

  const thighPlateUpper = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_thigh_upper_v2',
      [
        [-0.078, 0.044],
        [0.078, 0.044],
        [0.074, -0.008],
        [-0.068, -0.034],
      ],
      0.046,
      0.007,
      0.007,
      2,
      s < 0
    ),
    mats.brownPrimary
  );
  thighPlateUpper.scale.set(0.88, 0.86, 1.0);
  thighPlateUpper.position.set(lx + s * 0.008, -0.030, 0.060);
  thighPlateUpper.rotation.y = s * 0.22;
  leg.add(thighPlateUpper);

  const thighPlateLower = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_thigh_lower_v2',
      [
        [-0.068, 0.010],
        [0.072, 0.030],
        [0.068, -0.028],
        [-0.062, -0.030],
      ],
      0.044,
      0.007,
      0.007,
      2,
      s < 0
    ),
    mats.brownSecondary
  );
  thighPlateLower.scale.set(0.88, 0.86, 1.0);
  thighPlateLower.position.set(lx + s * 0.008, -0.078, 0.058);
  thighPlateLower.rotation.y = s * 0.22;
  leg.add(thighPlateLower);

  const thighPlateOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.090, 0.084, 0.088, 10, 1, false, s > 0 ? 0.45 : Math.PI * 0.65, Math.PI * 1.15),
    mats.brownSecondary
  );
  thighPlateOuter.position.set(lx, -0.054, 0);
  leg.add(thighPlateOuter);

  // 2. Mechanical Knee Drum + Integrated Kneecap with Glowing Trapezoidal Window
  const kneeJointGroup = new THREE.Group();
  kneeJointGroup.position.set(lx, -0.116, 0.005);

  const kneeDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.148, 12), mats.graphite);
  kneeDrum.rotation.z = Math.PI / 2;
  kneeJointGroup.add(kneeDrum);

  const kneeSideRing = new THREE.Mesh(
    getCachedBastionRing('bastion_knee_ring_v2', 0.032, 0.056, 0.020, 0.004, 14),
    mats.brownSecondary
  );
  kneeSideRing.rotation.z = Math.PI / 2;
  kneeSideRing.position.x = s * 0.072;
  kneeJointGroup.add(kneeSideRing);

  const kneeSideCap = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.026, 10), mats.steelRivet);
  kneeSideCap.rotation.z = Math.PI / 2;
  kneeSideCap.position.x = s * 0.076;
  markDetail(kneeSideCap);
  kneeJointGroup.add(kneeSideCap);

  // Compact Pentagonal Knee Shield hugging knee joint cleanly
  const kneeShield = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_knee_shield_v2',
      [
        [-0.058, 0.054],
        [0.058, 0.054],
        [0.070, -0.010],
        [0.036, -0.064],
        [-0.036, -0.064],
        [-0.070, -0.010],
      ],
      0.040,
      0.008,
      0.008,
      2
    ),
    mats.brownPrimary
  );
  kneeShield.position.set(0, 0.004, 0.068);
  kneeShield.rotation.x = -0.16;
  kneeJointGroup.add(kneeShield);

  // Recessed Knee Core Window inset flush into lower face of kneecap
  const kneeGlowBack = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.018), mats.cavityDark);
  kneeGlowBack.position.set(0, -0.024, 0.084);
  kneeGlowBack.rotation.x = -0.16;
  markDetail(kneeGlowBack);
  kneeJointGroup.add(kneeGlowBack);

  const kneeGlowOrange = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.030, 0.014), mats.magmaOrange);
  kneeGlowOrange.position.set(0, -0.024, 0.088);
  kneeGlowOrange.rotation.x = -0.16;
  markDetail(kneeGlowOrange);
  kneeJointGroup.add(kneeGlowOrange);

  const kneeGlowCore = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.020, 0.012), mats.magmaYellow);
  kneeGlowCore.position.set(0, -0.024, 0.091);
  kneeGlowCore.rotation.x = -0.16;
  markDetail(kneeGlowCore, `knee_light_${side}`);
  kneeJointGroup.add(kneeGlowCore);

  const kneeHalo = createCharacterLedDiscHalo(0xff7200, 0.068, 0.50, `knee_halo_${side}`);
  kneeHalo.position.set(0, -0.024, 0.100);
  kneeHalo.rotation.x = -0.16;
  kneeJointGroup.add(kneeHalo);
  ex.add(kneeHalo);

  leg.add(kneeJointGroup);

  // 3. Flared Multi-Plate Shin Greaves (Solid Brown Armor Plates with Crisp Thin Orange Magma Cracks!)
  const shinGroup = new THREE.Group();
  shinGroup.position.set(lx, -0.204, 0);

  const shinCore = new THREE.Mesh(
    getCachedBastionLathe(
      'bastion_shin_core_v2',
      [
        [0.01, -0.056],
        [0.100, -0.052],
        [0.090, 0.015],
        [0.078, 0.060],
        [0.01, 0.060],
      ],
      12
    ),
    mats.graphite
  );
  shinGroup.add(shinCore);

  // Tight recessed magma bed visible cleanly in the diagonal cracks between shin greave plates
  const shinMagmaBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.083, 0.102, 0.106, 16),
    mats.magmaOrange
  );
  markDetail(shinMagmaBed);
  shinGroup.add(shinMagmaBed);

  // 6 Inset Flared Polygonal Shin Greave Plates revealing crisp glowing volcanic cracks
  const shinShards = [
    { a: s * 0.06, y: 0.024, w: 0.098, h: 0.058, mat: mats.brownHighlight },
    { a: s * 0.98, y: 0.020, w: 0.094, h: 0.060, mat: mats.brownPrimary },
    { a: s * -0.92, y: 0.022, w: 0.094, h: 0.058, mat: mats.brownPrimary },
    { a: s * -0.32, y: -0.026, w: 0.104, h: 0.054, mat: mats.brownPrimary },
    { a: s * 0.72, y: -0.028, w: 0.100, h: 0.052, mat: mats.brownSecondary },
    { a: s * 1.66, y: -0.022, w: 0.094, h: 0.052, mat: mats.brownSecondary },
  ];
  for (let si = 0; si < shinShards.length; si++) {
    const sh = shinShards[si];
    const plate = new THREE.Mesh(
      getCachedBeveledPlate(
        `bastion_shin_shard_v2_${si}`,
        [
          [-sh.w * 0.48, -sh.h * 0.43],
          [sh.w * 0.44, -sh.h * 0.40],
          [sh.w * 0.40, sh.h * 0.44],
          [-sh.w * 0.43, sh.h * 0.40],
        ],
        0.026,
        0.007,
        0.007,
        2,
        s < 0
      ),
      sh.mat
    );
    const rad = sh.y < 0 ? 0.101 : 0.089;
    plate.position.set(Math.sin(sh.a) * rad, sh.y, Math.cos(sh.a) * rad);
    plate.rotation.y = sh.a;
    plate.rotation.x = -0.14;
    shinGroup.add(plate);
  }

  // Rear Calf Armored Plate
  const rearCalfPlate = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_rear_calf_v2',
      [
        [-0.082, -0.050],
        [0.082, -0.050],
        [0.068, 0.054],
        [-0.068, 0.054],
      ],
      0.036,
      0.007,
      0.007,
      2
    ),
    mats.brownSecondary
  );
  rearCalfPlate.position.set(0, 0.002, -0.082);
  rearCalfPlate.rotation.x = 0.12;
  shinGroup.add(rearCalfPlate);

  const shinFissureHalo = createCharacterLedOrbHalo(0xff7200, 0.078, 0.36, `shin_fissure_halo_${side}`);
  shinFissureHalo.position.set(s * 0.014, 0.0, 0.106);
  shinGroup.add(shinFissureHalo);
  ex.add(shinFissureHalo);

  leg.add(shinGroup);

  // 4. Heavy Wide Colossus Boot (Sole bottom flush strictly at local -0.340 -> world y = 0.000)
  const boot = new THREE.Group();
  boot.position.set(lx, -0.295, 0.024);

  const sole = new THREE.Mesh(
    getCachedCurvedShapeExtrude(
      'bastion_boot_sole_v2',
      (sh) => {
        sh.moveTo(-0.098, -0.130);
        sh.lineTo(0.098, -0.130);
        sh.lineTo(0.114, 0.015);
        sh.lineTo(0.102, 0.130);
        sh.quadraticCurveTo(0.052, 0.154, 0.0, 0.154);
        sh.quadraticCurveTo(-0.052, 0.154, -0.102, 0.130);
        sh.lineTo(-0.114, 0.015);
        sh.closePath();
      },
      0.032,
      0.004,
      0.004,
      1,
      1
    ),
    mats.treadSole
  );
  sole.rotation.x = Math.PI / 2;
  sole.position.set(0, -0.025, 0.006); // bottom = -0.295 - 0.025 - (0.016+0.004) = -0.340
  markDetail(sole, `boot_sole_${side}`);
  boot.add(sole);

  const footShell = new THREE.Mesh(
    getCachedCurvedShapeExtrude(
      'bastion_boot_shell_v2',
      (sh) => {
        sh.moveTo(-0.094, -0.122);
        sh.lineTo(0.094, -0.122);
        sh.lineTo(0.108, 0.015);
        sh.lineTo(0.096, 0.122);
        sh.quadraticCurveTo(0.048, 0.144, 0.0, 0.144);
        sh.quadraticCurveTo(-0.048, 0.144, -0.096, 0.122);
        sh.lineTo(-0.108, 0.015);
        sh.closePath();
      },
      0.042,
      0.008,
      0.008,
      2,
      1
    ),
    mats.brownPrimary
  );
  footShell.rotation.x = Math.PI / 2;
  footShell.position.set(0, 0.008, 0.004);
  boot.add(footShell);

  // Recessed Volcanic Orange + Hot Gold Instep Vent framed neatly by armored bridge
  const instepFrame = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.032, 0.068), mats.cavityDark);
  instepFrame.position.set(0, 0.040, 0.062);
  instepFrame.rotation.x = 0.28;
  markDetail(instepFrame);
  boot.add(instepFrame);

  const instepOrange = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.022, 0.062), mats.magmaOrange);
  instepOrange.position.set(0, 0.041, 0.065);
  instepOrange.rotation.x = 0.28;
  markDetail(instepOrange, `boot_instep_glow_${side}`);
  boot.add(instepOrange);

  const instepCore = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.012, 0.050), mats.magmaYellow);
  instepCore.position.set(0, 0.042, 0.069);
  instepCore.rotation.x = 0.28;
  markDetail(instepCore);
  boot.add(instepCore);

  const instepHalo = createCharacterLedDiscHalo(0xff7600, 0.084, 0.42, `boot_instep_halo_${side}`);
  instepHalo.position.set(0, 0.048, 0.076);
  instepHalo.rotation.x = -Math.PI * 0.32;
  boot.add(instepHalo);
  ex.add(instepHalo);

  // Sloped Toe Armor Bridge overhanging the toe vent cleanly
  const toeBridge = new THREE.Mesh(
    getCachedBeveledPlate(
      'bastion_toe_bridge_v2',
      [
        [-0.088, -0.034],
        [0.088, -0.034],
        [0.074, 0.042],
        [-0.074, 0.042],
      ],
      0.034,
      0.008,
      0.008,
      2
    ),
    mats.brownHighlight
  );
  toeBridge.rotation.x = -Math.PI * 0.34;
  toeBridge.position.set(0, 0.023, 0.096);
  boot.add(toeBridge);

  const toeVentFrame = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.025, 0.032), mats.cavityDark);
  toeVentFrame.position.set(0, -0.004, 0.138);
  markDetail(toeVentFrame);
  boot.add(toeVentFrame);

  const toeVentOrange = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.017, 0.020), mats.magmaOrange);
  toeVentOrange.position.set(0, -0.004, 0.146);
  markDetail(toeVentOrange, `boot_toe_glow_${side}`);
  boot.add(toeVentOrange);

  const toeVentCore = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.009, 0.014), mats.magmaYellow);
  toeVentCore.position.set(0, -0.004, 0.150);
  markDetail(toeVentCore);
  boot.add(toeVentCore);

  const toeHalo = createCharacterLedDiscHalo(0xff7200, 0.100, 0.50, `boot_toe_halo_${side}`);
  toeHalo.position.set(0, -0.004, 0.160);
  boot.add(toeHalo);
  ex.add(toeHalo);

  const heelBrace = new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.040, 0.076), mats.brownSecondary);
  heelBrace.position.set(0, 0.012, -0.092);
  boot.add(heelBrace);

  // Outer Circular Ankle Drum Hub with Glowing Orange Ring
  const ankleDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.034, 14), mats.graphite);
  ankleDrum.rotation.z = Math.PI / 2;
  ankleDrum.position.set(s * 0.102, 0.022, -0.026);
  boot.add(ankleDrum);

  const ankleGlowRing = new THREE.Mesh(
    getCachedBastionRing('bastion_ankle_ring_v2', 0.019, 0.034, 0.018, 0.003, 16),
    mats.magmaOrange
  );
  ankleGlowRing.rotation.z = Math.PI / 2;
  ankleGlowRing.position.set(s * 0.116, 0.022, -0.026);
  markDetail(ankleGlowRing, `ankle_ring_${side}`);
  boot.add(ankleGlowRing);

  const ankleHalo = createCharacterLedDiscHalo(0xff7200, 0.064, 0.44, `ankle_halo_${side}`);
  ankleHalo.rotation.y = s * Math.PI / 2;
  ankleHalo.position.set(s * 0.130, 0.022, -0.026);
  boot.add(ankleHalo);
  ex.add(ankleHalo);

  const ankleCenterCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.020, 10), mats.brownPrimary);
  ankleCenterCap.rotation.z = Math.PI / 2;
  ankleCenterCap.position.set(s * 0.118, 0.022, -0.026);
  markDetail(ankleCenterCap);
  boot.add(ankleCenterCap);

  leg.add(boot);

  return { group: leg, exclude: ex };
}

export function buildBastionModel(charDef: CharacterDef): THREE.Group {
  const root = new THREE.Group();
  root.name = `character_${charDef.id}`;

  const mats = createBastionMaterials();

  const torsoAssembly = buildTorso(mats);
  const headAssembly = buildHead(mats);
  const leftArmAssembly = buildArm(mats, 'left');
  const rightArmAssembly = buildArm(mats, 'right');
  const leftLegAssembly = buildLeg(mats, 'left');
  const rightLegAssembly = buildLeg(mats, 'right');

  const finalized = finalizeCharacterModel(root, 'bastion', [
    torsoAssembly,
    headAssembly,
    leftArmAssembly,
    rightArmAssembly,
    leftLegAssembly,
    rightLegAssembly,
  ]);

  finalized.userData.bastionEnergyMats = {
    magmaOrange: mats.magmaOrange,
    magmaYellow: mats.magmaYellow,
    coreGlass: mats.coreGlass,
    hornBronze: mats.hornBronze,
    lavaFlowTex: mats.lavaFlowTex,
    lavaCoreTex: mats.lavaCoreTex,
    lavaUniforms: mats.lavaUniforms,
  } satisfies BastionEnergyMaterials;

  return finalized;
}

/**
 * Animates Bastion's flowing lava currents, horn magma veins, and thermal glow across gameplay, spotlight, and victory.
 */
export function updateBastionLavaFlow(
  bastionMats: Partial<BastionEnergyMaterials> | undefined,
  time: number,
  surgeStrength = 0,
  skipEmissiveReset = false
): void {
  if (!bastionMats) return;

  if (bastionMats.lavaUniforms) {
    bastionMats.lavaUniforms.uLavaTime.value = time;
    bastionMats.lavaUniforms.uLavaSurge.value = surgeStrength;
  }
  if (bastionMats.lavaFlowTex) {
    bastionMats.lavaFlowTex.offset.set((time * 0.14) % 1, (-time * 0.26) % 1);
  }
  if (bastionMats.lavaCoreTex) {
    bastionMats.lavaCoreTex.offset.set((-time * 0.21) % 1, (-time * 0.38) % 1);
  }

  if (!skipEmissiveReset) {
    const lavaWave = Math.sin(time * (surgeStrength > 0.35 ? 9.5 : 2.6)) * 0.5 + 0.5;
    if (bastionMats.magmaOrange) {
      bastionMats.magmaOrange.emissiveIntensity = 3.55 + lavaWave * 0.65 + surgeStrength * 1.35;
    }
    if (bastionMats.magmaYellow) {
      bastionMats.magmaYellow.emissiveIntensity = 4.35 + lavaWave * 0.85 + surgeStrength * 1.55;
    }
    if (bastionMats.coreGlass) {
      bastionMats.coreGlass.emissiveIntensity = 2.25 + lavaWave * 0.45 + surgeStrength * 0.90;
    }
    if (bastionMats.hornBronze) {
      bastionMats.hornBronze.emissiveIntensity = 2.95 + lavaWave * 0.55 + surgeStrength * 1.05;
    }
  }
}
