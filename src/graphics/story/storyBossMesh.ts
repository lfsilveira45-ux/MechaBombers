/**
 * MechaBombers - Towering 4x Sculpted 3D Sector Boss Models & Expressive Animations
 * 10 unique, menacing, studio-grade boss colossi (~4.4-4.9m tall, >=4x regular bots).
 * Extreme sculptural anatomical & hard-surface modeling built on storySculptKit:
 *  - Lathe torsos, organic skulls, hinged fang jaws, curved horns, veined wings, spoked gears
 *  - Oversized signature weapons (Venus-trap whips, Khopesh greatswords, candy warhammer,
 *    hydraulic pile-driver, crescent soul-scythe, cyber odachi, imperial star-scepter)
 *  - Cached procedural PBR bump, roughness & emissive detail textures
 */

import * as THREE from 'three';
import type { StoryBossArchetype, StoryBossRuntime } from '../../game/story/storyTypes';
import { attachInvertedHullOutline } from '../outlineUtils';
import {
  applyTriplanarUVs,
  enableGroupShadows,
  makeArticulatedHand,
  makeBeveledArmorPlateGeo,
  makeCageLantern,
  makeCrystalShardGeo,
  makeCurvedBladeGeo,
  makeCurvedClawGeo,
  makeCurvedHornGeo,
  makeLatheHullGeo,
  makeOrganicSkullGeo,
  makePhysicalSculptMat,
  makeRibbedPumpkinGeo,
  makeSculptedBatWing,
  makeSocketedEye,
  makeSpokedGearGeo,
  makeTaperedTubeGeo,
  type SculptSurfaceKind,
} from './storySculptKit';

export interface BossAnimState {
  spawnElapsed: number;
  initialized: boolean;
  hitRecoil: number;
  wasFlashing: boolean;
  walkPhase: number;
  spinAngle: number;
  rigY: number;
  rigScale: number;
  rigRotX: number;
  rigRotY: number;
  rigRotZ: number;
  torsoRotX: number;
  torsoRotY: number;
  torsoRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  jawRotX: number;
  lArmRotX: number;
  lArmRotY: number;
  lArmRotZ: number;
  rArmRotX: number;
  rArmRotY: number;
  rArmRotZ: number;
  lLegRotX: number;
  lLegRotZ: number;
  rLegRotX: number;
  rLegRotZ: number;
  wingRotY: number;
  wingRotZ: number;
  tailRotX: number;
  tailRotY: number;
  pistonY: number;
}

export interface StoryBossMeshRefs {
  archetype: StoryBossArchetype;
  rig: THREE.Group;
  baseScale: number;
  baseY: number;
  torso: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group | null;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftWing: THREE.Group | null;
  rightWing: THREE.Group | null;
  tail: THREE.Group | null;
  rotatingPart: THREE.Object3D | null;
  secondarySpinPart: THREE.Object3D | null;
  pistonHead: THREE.Group | null;
  primaryMat: THREE.MeshPhysicalMaterial;
  secondaryMat: THREE.MeshPhysicalMaterial;
  glowMat: THREE.MeshPhysicalMaterial;
  accentGlowMat: THREE.MeshPhysicalMaterial;
  basePrimaryEmissive: number;
  baseSecondaryEmissive: number;
  bossLight: THREE.PointLight;
  baseLightIntensity: number;
  orbiters: THREE.Object3D[];
  auraRing: THREE.Mesh;
  auraMat: THREE.MeshBasicMaterial;
  auraGlowDisc: THREE.Mesh;
  auraGlowMat: THREE.MeshBasicMaterial;
  telegraphOrb: THREE.Mesh;
  telegraphMat: THREE.MeshBasicMaterial;
  flashMeshes: THREE.MeshStandardMaterial[];
  origColors: number[];
  origEmissives: Array<{ hex: number; intensity: number }>;
  wasHitFlashing: boolean;
  isFloating: boolean;
  anim: BossAnimState;
}

interface BossPalette {
  primary: THREE.MeshPhysicalMaterial;
  secondary: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  dark: THREE.MeshPhysicalMaterial;
  bone: THREE.MeshPhysicalMaterial;
  glow: THREE.MeshPhysicalMaterial;
  accentGlow: THREE.MeshPhysicalMaterial;
  mem: THREE.MeshPhysicalMaterial;
}

function getBossSurface(archetype: StoryBossArchetype): [SculptSurfaceKind, SculptSurfaceKind] {
  switch (archetype) {
    case 'flora_colossus':
      return ['bark', 'scales'];
    case 'magma_rex':
      return ['magma', 'riveted_iron'];
    case 'scarab_pharaoh':
      return ['gold_carved', 'imperial_alloy'];
    case 'candy_titan':
      return ['candy_sugar', 'candy_sugar'];
    case 'press_juggernaut':
      return ['riveted_iron', 'gold_carved'];
    case 'sludge_drudge':
      return ['toxic_ooze', 'riveted_iron'];
    case 'cryo_emperor':
      return ['ice_crystal', 'imperial_alloy'];
    case 'necro_specter':
      return ['fabric_tatter', 'bone_carved'];
    case 'nexus_overlord':
      return ['cyber_carbon', 'imperial_alloy'];
    case 'baron_dronex':
    default:
      return ['imperial_alloy', 'gold_carved'];
  }
}

function liftDarkHex(hex: string, minChannel = 0.22): THREE.Color {
  const c = new THREE.Color(hex);
  const luma = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
  if (luma < minChannel) {
    const boost = minChannel / Math.max(0.04, luma);
    c.setRGB(
      Math.min(1, c.r * boost + 0.06),
      Math.min(1, c.g * boost + 0.06),
      Math.min(1, c.b * boost + 0.09)
    );
  }
  return c;
}

function getBossDarkTint(archetype: StoryBossArchetype): number {
  switch (archetype) {
    case 'flora_colossus':
      return 0x2d3f2b;
    case 'magma_rex':
      return 0x452b27;
    case 'scarab_pharaoh':
      return 0x243866;
    case 'candy_titan':
      return 0x4b2a4d;
    case 'press_juggernaut':
      return 0x354254;
    case 'sludge_drudge':
      return 0x3b2852;
    case 'cryo_emperor':
      return 0x23466d;
    case 'necro_specter':
      return 0x34244a;
    case 'nexus_overlord':
      return 0x23304c;
    case 'baron_dronex':
    default:
      return 0x2c364d;
  }
}

function getBossChromeTint(archetype: StoryBossArchetype): number {
  switch (archetype) {
    case 'flora_colossus':
      return 0xeab308;
    case 'magma_rex':
      return 0xfb923c;
    case 'scarab_pharaoh':
      return 0xfde047;
    case 'candy_titan':
      return 0xf9a8d4;
    case 'press_juggernaut':
      return 0xfbbf24;
    case 'sludge_drudge':
      return 0xc084fc;
    case 'cryo_emperor':
      return 0xe0f2fe;
    case 'necro_specter':
      return 0xc4b5fd;
    case 'nexus_overlord':
      return 0x7dd3fc;
    case 'baron_dronex':
    default:
      return 0xfacc15;
  }
}

function makePalette(
  archetype: StoryBossArchetype,
  primaryHex: string,
  secondaryHex: string,
  glowHex: string
): BossPalette {
  const [pSurf, sSurf] = getBossSurface(archetype);
  const isOrganic =
    archetype === 'flora_colossus' || archetype === 'sludge_drudge' || archetype === 'candy_titan';
  const isMagma = archetype === 'magma_rex';
  const isCyber = archetype === 'nexus_overlord';
  const isCloth = archetype === 'necro_specter';
  const isGold = archetype === 'scarab_pharaoh';
  const isCryo = archetype === 'cryo_emperor';
  const isImperial = archetype === 'baron_dronex';
  const isPress = archetype === 'press_juggernaut';

  // Ensure dark base colors never crush 512px textures into flat black
  const primaryCol =
    isImperial ? new THREE.Color(0x283652) : liftDarkHex(primaryHex, isMagma ? 0.24 : 0.20);
  const secondaryCol = liftDarkHex(secondaryHex, 0.24);
  const darkTint = getBossDarkTint(archetype);
  const chromeTint = getBossChromeTint(archetype);

  const primaryEmissiveHex = isMagma
    ? '#ff6a00'
    : archetype === 'sludge_drudge'
      ? '#a3e635'
      : isCyber || isImperial || isCryo || isCloth || archetype === 'flora_colossus' || isGold || isPress || archetype === 'candy_titan'
        ? glowHex
        : undefined;
  const primaryEmissiveInt = isMagma
    ? 1.55
    : archetype === 'sludge_drudge'
      ? 1.05
      : isCyber
        ? 0.95
        : isImperial
          ? 0.72
          : isCryo
            ? 0.65
            : isCloth
              ? 0.75
              : isGold
                ? 0.52
                : archetype === 'flora_colossus'
                  ? 0.55
                  : isPress
                    ? 0.45
                    : archetype === 'candy_titan'
                      ? 0.42
                      : 0;

  return {
    primary: makePhysicalSculptMat(
      primaryCol,
      pSurf,
      isOrganic ? 0.28 : isCloth ? 0.62 : isGold ? 0.16 : isCryo ? 0.14 : 0.24,
      isOrganic ? 0.16 : isCloth ? 0.12 : isGold ? 0.92 : isCryo ? 0.28 : 0.76,
      0.048,
      primaryEmissiveHex,
      primaryEmissiveInt,
      {
        envMapIntensity: isGold || isCryo ? 2.1 : 1.65,
        clearcoat: isCandyOrSludgeOrCryo(archetype) ? 1.0 : isCloth ? 0.15 : 0.65,
        clearcoatRoughness: isOrganic ? 0.08 : 0.14,
        anisotropy: isGold || isImperial || isPress ? 0.78 : 0,
        iridescence: isGold || isCryo || isCyber ? 0.65 : archetype === 'candy_titan' ? 0.55 : 0,
        iridescenceIOR: 1.38,
        ...(isCloth
          ? {
              side: THREE.DoubleSide,
              sheen: 1.0,
              sheenRoughness: 0.35,
              sheenColor: new THREE.Color(secondaryHex),
            }
          : {}),
      }
    ),
    secondary: makePhysicalSculptMat(
      secondaryCol,
      sSurf,
      archetype === 'candy_titan' ? 0.12 : isGold ? 0.16 : 0.20,
      archetype === 'candy_titan' ? 0.14 : isGold ? 0.85 : 0.86,
      0.040,
      isGold || isCyber || isCryo || isImperial ? glowHex : undefined,
      isGold ? 0.48 : isCyber ? 0.65 : isCryo ? 0.45 : isImperial ? 0.42 : 0,
      {
        envMapIntensity: 1.95,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
        anisotropy: isGold || isPress || isImperial ? 0.72 : 0,
        iridescence: isGold || isCryo || isCyber || archetype === 'flora_colossus' || archetype === 'candy_titan' ? 0.78 : 0,
        iridescenceIOR: 1.44,
      }
    ),
    chrome: makePhysicalSculptMat(
      chromeTint,
      isGold || isImperial ? 'gold_carved' : 'imperial_alloy',
      0.13,
      0.95,
      0.028,
      glowHex,
      0.24,
      {
        envMapIntensity: 2.2,
        clearcoat: 0.9,
        clearcoatRoughness: 0.06,
        anisotropy: 0.88,
      }
    ),
    dark: makePhysicalSculptMat(
      darkTint,
      isGold || isCryo || isCyber ? 'imperial_alloy' : 'riveted_iron',
      0.24,
      0.84,
      0.036,
      glowHex,
      0.18,
      {
        envMapIntensity: 1.85,
        clearcoat: 0.5,
        clearcoatRoughness: 0.16,
      }
    ),
    bone: makePhysicalSculptMat(0xfaf3e3, 'bone_carved', 0.34, 0.10, 0.032, glowHex, 0.22, {
      envMapIntensity: 1.45,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18,
    }),
    glow: makePhysicalSculptMat(glowHex, 'ice_crystal', 0.10, 0.18, 0.015, glowHex, 2.8, {
      envMapIntensity: 1.9,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      emissiveMap: null,
    }),
    accentGlow: makePhysicalSculptMat(0xffffff, null, 0.08, 0.14, 0, glowHex, 3.4, {
      envMapIntensity: 2.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
    mem: makePhysicalSculptMat(secondaryCol, pSurf, 0.22, 0.22, 0.034, glowHex, 0.88, {
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.90,
      envMapIntensity: 1.85,
      clearcoat: 0.65,
      clearcoatRoughness: 0.1,
      iridescence: 0.88,
      iridescenceIOR: 1.42,
    }),
  };
}

function isCandyOrSludgeOrCryo(archetype: StoryBossArchetype): boolean {
  return (
    archetype === 'candy_titan' ||
    archetype === 'sludge_drudge' ||
    archetype === 'cryo_emperor' ||
    archetype === 'baron_dronex'
  );
}

let cachedSigilTex: THREE.CanvasTexture | null = null;
let cachedFloorGlowTex: THREE.CanvasTexture | null = null;

function getBossSigilTexture(): THREE.CanvasTexture {
  if (cachedSigilTex) return cachedSigilTex;
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const g = ctx.createRadialGradient(half, half, 70, half, half, 246);
  g.addColorStop(0, 'rgba(255,255,255,0.0)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.84, 'rgba(255,255,255,0.88)');
  g.addColorStop(0.95, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(half, half, 246, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(half, half, 212, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(half, half, 174, 0, Math.PI * 2);
  ctx.stroke();

  // Outer compass tick marks & inner rune polygon
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 176 : 192;
    const r1 = 212;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(half + Math.cos(ang) * r0, half + Math.sin(ang) * r0);
    ctx.lineTo(half + Math.cos(ang) * r1, half + Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.lineWidth = 3.5;
  for (let off = 0; off < 2; off++) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + (off * Math.PI) / 4;
      const px = half + Math.cos(ang) * 170;
      const py = half + Math.sin(ang) * 170;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSigilTex = tex;
  return tex;
}

function getBossFloorGlowTexture(): THREE.CanvasTexture {
  if (cachedFloorGlowTex) return cachedFloorGlowTex;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 4, half, half, half);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedFloorGlowTex = tex;
  return tex;
}

const _uvBox = new THREE.Box3();
const _uvSize = new THREE.Vector3();

/**
 * Normalizes UVs via triplanar projection on ExtrudeGeometry & polyhedral parts so
 * 512px procedural PBR maps stay razor-sharp without stretching or tiny-UV compression.
 */
function normalizeBossGeometryUVsAndOutlines(rig: THREE.Group, pal: BossPalette): void {
  rig.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || child.userData.isOutline) return;
    const g = child.geometry;
    if (!g) return;

    const needsTriplanar =
      g instanceof THREE.ExtrudeGeometry ||
      g instanceof THREE.DodecahedronGeometry ||
      g instanceof THREE.OctahedronGeometry ||
      g instanceof THREE.ConeGeometry ||
      g instanceof THREE.BoxGeometry;

    if (needsTriplanar) {
      g.computeBoundingBox();
      if (g.boundingBox) {
        _uvBox.copy(g.boundingBox);
        _uvBox.getSize(_uvSize);
        const maxDim = Math.max(_uvSize.x, _uvSize.y, _uvSize.z, 0.25);
        const nextGeo = applyTriplanarUVs(g, 1.55 / maxDim);
        if (nextGeo !== g && !g.userData?.isSharedCache) {
          g.dispose();
        }
        child.geometry = nextGeo;
      }
    }

    // Keep radiant cores, rings, halos & accent glow crystal bright without black hull ink choking them
    if (
      child.material === pal.accentGlow ||
      (child.material === pal.glow &&
        (g instanceof THREE.TorusGeometry || g instanceof THREE.SphereGeometry || g instanceof THREE.OctahedronGeometry))
    ) {
      child.userData.noOutline = true;
    }
  });
}

function addSculptedLeg(
  leg: THREE.Group,
  thighMat: THREE.Material,
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  clawMat: THREE.Material,
  scale = 1,
  digitigrade = false
): void {
  const thigh = new THREE.Mesh(
    makeLatheHullGeo(
      [
        [0.095 * scale, -0.22 * scale],
        [0.145 * scale, -0.10 * scale],
        [0.16 * scale, 0.0],
        [0.115 * scale, 0.06 * scale],
      ],
      14,
      0.95,
      1.15
    ),
    thighMat
  );
  if (digitigrade) thigh.rotation.x = 0.22;
  leg.add(thigh);

  const knee = new THREE.Mesh(
    makeBeveledArmorPlateGeo(0.18 * scale, 0.17 * scale, 0.04 * scale, 0.65),
    trimMat
  );
  knee.position.set(0, -0.19 * scale, 0.12 * scale);
  knee.rotation.x = -0.14;
  leg.add(knee);

  if (digitigrade) {
    const shin = new THREE.Mesh(
      makeTaperedTubeGeo(
        [
          new THREE.Vector3(0, -0.20 * scale, 0.04 * scale),
          new THREE.Vector3(0, -0.28 * scale, -0.07 * scale),
          new THREE.Vector3(0, -0.37 * scale, 0.02 * scale),
        ],
        0.095 * scale,
        0.068 * scale,
        10,
        10
      ),
      armorMat
    );
    leg.add(shin);
  } else {
    const greave = new THREE.Mesh(
      makeLatheHullGeo(
        [
          [0.105 * scale, -0.34 * scale],
          [0.135 * scale, -0.24 * scale],
          [0.10 * scale, -0.18 * scale],
        ],
        14,
        1.0,
        1.14
      ),
      armorMat
    );
    leg.add(greave);
  }

  const foot = new THREE.Mesh(
    makeOrganicSkullGeo(0.13 * scale, 0.075 * scale, 0.20 * scale, 0.35, 0.12),
    trimMat
  );
  foot.position.set(0, -0.37 * scale, 0.08 * scale);
  leg.add(foot);

  for (let c = -1; c <= 1; c++) {
    const claw = new THREE.Mesh(makeCurvedClawGeo(0.14 * scale, 0.028 * scale, 0.4), clawMat);
    claw.position.set(c * 0.085 * scale, -0.385 * scale, 0.16 * scale);
    claw.rotation.x = Math.PI * 0.52;
    claw.rotation.y = c * 0.25;
    leg.add(claw);
  }
}

function addSculptedArm(
  arm: THREE.Group,
  upperMat: THREE.Material,
  foreMat: THREE.Material,
  trimMat: THREE.Material,
  clawMat: THREE.Material,
  side: -1 | 1,
  scale = 1,
  fingers = 3
): void {
  // Sculpted beveled shoulder pauldron
  const sh = new THREE.Mesh(makeBeveledArmorPlateGeo(0.24 * scale, 0.22 * scale, 0.048 * scale, 0.64), trimMat);
  sh.rotation.y = side * Math.PI * 0.42;
  sh.rotation.z = -side * 0.25;
  arm.add(sh);

  // Muscular curved upper + forearm
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * 0.06 * scale, -0.19 * scale, 0.02 * scale),
    new THREE.Vector3(side * 0.04 * scale, -0.35 * scale, 0.08 * scale),
  ];
  arm.add(new THREE.Mesh(makeTaperedTubeGeo(pts, 0.11 * scale, 0.085 * scale, 10, 10), upperMat));

  // Beveled vambrace bracer
  const bracer = new THREE.Mesh(makeBeveledArmorPlateGeo(0.16 * scale, 0.22 * scale, 0.036 * scale, 0.72), foreMat);
  bracer.position.set(side * 0.06 * scale, -0.28 * scale, 0.08 * scale);
  bracer.rotation.y = side * Math.PI * 0.45;
  arm.add(bracer);

  const hand = makeArticulatedHand(foreMat, trimMat, clawMat, side, fingers, 1.48 * scale);
  hand.position.set(side * 0.04 * scale, -0.36 * scale, 0.08 * scale);
  arm.add(hand);
}

function buildBossTatteredCloak(topR: number, botR: number, height: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(topR, botR, height, 24, 6, true);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const t = (height * 0.5 - y) / height;
    const pleat = Math.sin(a * 8) * 0.055 * t + Math.cos(a * 5) * 0.035 * t;
    const tatter = t > 0.65 ? Math.sin(a * 11) * 0.12 * (t - 0.65) : 0;
    pos.setXYZ(i, x + Math.cos(a) * pleat, y + tatter, z + Math.sin(a) * pleat);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

export function createStoryBossMesh(
  archetype: StoryBossArchetype,
  primaryHex: string,
  secondaryHex: string,
  glowHex: string
): THREE.Group {
  const root = new THREE.Group();
  root.name = `story_boss_${archetype}`;
  root.userData.isStoryCustomMesh = true;
  root.userData.isStoryBossMesh = true;
  root.userData.storyBossArchetype = archetype;

  const pal = makePalette(archetype, primaryHex, secondaryHex, glowHex);

  // Towering 4x Boss 2-layer textured arcane ground sigil + soft radial glow halo
  const auraGlowMat = new THREE.MeshBasicMaterial({
    color: glowHex,
    map: getBossFloorGlowTexture(),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraGlowDisc = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 4.9), auraGlowMat);
  auraGlowDisc.rotation.x = -Math.PI / 2;
  auraGlowDisc.position.y = 0.03;
  root.add(auraGlowDisc);

  const auraMat = new THREE.MeshBasicMaterial({
    color: glowHex,
    map: getBossSigilTexture(),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(new THREE.PlaneGeometry(4.25, 4.25), auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.045;
  root.add(auraRing);

  // Dedicated dynamic core PointLight illuminating the boss's sculpted bevels & arena floor
  const baseLightIntensity = 3.4;
  const bossLight = new THREE.PointLight(glowHex, baseLightIntensity, 12.5, 1.6);
  bossLight.position.set(0, 2.45, 1.15);
  root.add(bossLight);

  const rig = new THREE.Group();
  const baseScale =
    archetype === 'magma_rex' || archetype === 'flora_colossus' || archetype === 'press_juggernaut'
      ? 3.35
      : 3.18;
  rig.scale.setScalar(baseScale);
  root.add(rig);

  const leftLeg = new THREE.Group();
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.22, 0.41, 0);
  rig.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.22, 0.41, 0);
  rig.add(rightLeg);

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.72, 0);
  rig.add(torso);

  const leftArm = new THREE.Group();
  leftArm.name = 'leftArm';
  leftArm.position.set(-0.44, 0.14, 0.04);
  torso.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.name = 'rightArm';
  rightArm.position.set(0.44, 0.14, 0.04);
  torso.add(rightArm);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.40, 0.06);
  torso.add(head);

  let jaw: THREE.Group | null = null;
  let leftWing: THREE.Group | null = null;
  let rightWing: THREE.Group | null = null;
  let tail: THREE.Group | null = null;
  let rotatingPart: THREE.Object3D | null = null;
  let secondarySpinPart: THREE.Object3D | null = null;
  let pistonHead: THREE.Group | null = null;
  const orbiters: THREE.Object3D[] = [];
  let isFloating = false;
  let baseY = 0;

  switch (archetype) {
    /* ═══════════════════════════════════════════════════════════════
     * 1. FLORA COLOSSUS — Carnivorous Bark-Armored Plant Rex Tyrant
     * ═══════════════════════════════════════════════════════════════ */
    case 'flora_colossus': {
      addSculptedLeg(leftLeg, pal.dark, pal.primary, pal.secondary, pal.bone, 1.08, true);
      addSculptedLeg(rightLeg, pal.dark, pal.primary, pal.secondary, pal.bone, 1.08, true);

      // Gnarled ancient tree-trunk sculpted torso with amber sap heart
      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.24, -0.28],
              [0.36, -0.06],
              [0.42, 0.18],
              [0.36, 0.34],
              [0.18, 0.40],
            ],
            18,
            1.1,
            0.94
          ),
          pal.primary
        )
      );
      const sapCore = new THREE.Mesh(makeCrystalShardGeo(0.13, 0.30, 7), pal.glow);
      sapCore.position.set(0, 0.10, 0.31);
      torso.add(sapCore);
      const sapBezel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 8, 18), pal.chrome);
      sapBezel.position.set(0, 0.10, 0.30);
      torso.add(sapBezel);

      // Rooted rib vines wrapping the chest
      for (const s of [-1, 1]) {
        for (let r = 0; r < 2; r++) {
          const vine = new THREE.Mesh(
            makeTaperedTubeGeo(
              [
                new THREE.Vector3(s * 0.36, 0.24 - r * 0.16, -0.08),
                new THREE.Vector3(s * 0.30, 0.16 - r * 0.16, 0.24),
                new THREE.Vector3(s * 0.10, 0.10 - r * 0.16, 0.34),
              ],
              0.055,
              0.025,
              10,
              6
            ),
            pal.secondary
          );
          torso.add(vine);
        }
        // Sculpted gnarl-bark armored pauldrons + twin thorns
        const sh = new THREE.Mesh(makeBeveledArmorPlateGeo(0.32, 0.28, 0.052, 0.62), pal.primary);
        sh.position.set(s * 0.42, 0.24, 0);
        sh.rotation.y = s * Math.PI * 0.42;
        sh.rotation.z = -s * 0.26;
        torso.add(sh);
        const thorn = new THREE.Mesh(makeCurvedHornGeo(0.34, 0.062, s as -1 | 1, 0.65, 0.9, 0.12), pal.bone);
        thorn.position.set(s * 0.46, 0.34, 0);
        torso.add(thorn);
      }

      // Rotating Venus-Trap Sculpted Petal Ruff
      const ruff = new THREE.Group();
      ruff.position.set(0, 0.34, -0.04);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const petal = new THREE.Mesh(
          makeCurvedBladeGeo(0.52, 0.18, 0.08, 0.032, false),
          i % 2 === 0 ? pal.secondary : pal.primary
        );
        petal.position.set(Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24);
        petal.rotation.y = -a + Math.PI / 2;
        petal.rotation.x = -0.92;
        ruff.add(petal);
      }
      torso.add(ruff);
      rotatingPart = ruff;

      // Sculpted Rex-Plant Skull with snapping curved-fang jaw
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.27, 0.23, 0.34, 0.58, 0.22), pal.primary).translateY(0.08).translateZ(0.06));
      for (const s of [-1, 1]) {
        const eye = makeSocketedEye(pal.dark, pal.glow, pal.dark, pal.secondary, 0.068, s as -1 | 1, 0.32, true);
        eye.position.set(s * 0.16, 0.14, 0.27);
        eye.rotation.y = s * 0.55;
        head.add(eye);
        const browHorn = new THREE.Mesh(makeCurvedHornGeo(0.24, 0.048, s as -1 | 1, 0.78, 0.65, 0.1), pal.bone);
        browHorn.position.set(s * 0.16, 0.22, 0.02);
        head.add(browHorn);
      }
      for (let t = -3; t <= 3; t++) {
        const f = new THREE.Mesh(makeCurvedClawGeo(0.11, 0.022, 0.3), pal.bone);
        f.position.set(t * 0.05, 0.01, 0.34 - Math.abs(t) * 0.045);
        f.rotation.x = Math.PI * 0.96;
        head.add(f);
      }
      jaw = new THREE.Group();
      jaw.position.set(0, -0.04, 0.06);
      jaw.add(new THREE.Mesh(makeOrganicSkullGeo(0.20, 0.075, 0.30, 0.45, 0.12), pal.secondary).translateY(-0.03).translateZ(0.14));
      for (let t = -2; t <= 2; t++) {
        const lf = new THREE.Mesh(makeCurvedClawGeo(0.095, 0.018, 0.25), pal.bone);
        lf.position.set(t * 0.052, 0.02, 0.28 - Math.abs(t) * 0.04);
        jaw.add(lf);
      }
      head.add(jaw);

      // Massive thorn-whip claw arms
      addSculptedArm(leftArm, pal.primary, pal.secondary, pal.dark, pal.bone, -1, 1.15, 3);
      addSculptedArm(rightArm, pal.primary, pal.secondary, pal.dark, pal.bone, 1, 1.15, 3);
      for (const [arm, s] of [[leftArm, -1], [rightArm, 1]] as const) {
        const whip = new THREE.Mesh(
          makeTaperedTubeGeo(
            [
              new THREE.Vector3(s * 0.06, -0.34, 0.10),
              new THREE.Vector3(s * 0.20, -0.44, 0.32),
              new THREE.Vector3(s * 0.08, -0.36, 0.62),
            ],
            0.052,
            0.012,
            12,
            8,
            0.14,
            6
          ),
          pal.secondary
        );
        arm.add(whip);
      }

      // Sweeping barbed vine tail
      tail = new THREE.Group();
      tail.position.set(0, -0.14, -0.26);
      tail.add(
        new THREE.Mesh(
          makeTaperedTubeGeo(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, 0.06, -0.32),
              new THREE.Vector3(0, -0.04, -0.66),
              new THREE.Vector3(0, 0.12, -0.96),
            ],
            0.16,
            0.028,
            16,
            10,
            0.08,
            8
          ),
          pal.primary
        )
      );
      const tailBulb = new THREE.Mesh(makeRibbedPumpkinGeo(0.12, 8), pal.glow);
      tailBulb.position.set(0, 0.14, -0.98);
      tail.add(tailBulb);
      for (let p = 0; p < 4; p++) {
        const ang = (p / 4) * Math.PI * 2;
        const barb = new THREE.Mesh(makeCurvedBladeGeo(0.22, 0.058, 0.03, 0.02, false), pal.secondary);
        barb.position.set(Math.cos(ang) * 0.08, 0.14 + Math.sin(ang) * 0.08, -0.98);
        barb.rotation.z = ang - Math.PI / 2;
        barb.rotation.x = -0.35;
        tail.add(barb);
      }
      torso.add(tail);
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 2. MAGMA REX — Archdemon Obsidian Lava-Lord with Bat Wings
     * ═══════════════════════════════════════════════════════════════ */
    case 'magma_rex': {
      addSculptedLeg(leftLeg, pal.dark, pal.primary, pal.secondary, pal.glow, 1.12, true);
      addSculptedLeg(rightLeg, pal.dark, pal.primary, pal.secondary, pal.glow, 1.12, true);

      // Cracked volcanic chest with blazing caldera heart & ribbed bone cage
      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.20, -0.28],
              [0.32, -0.06],
              [0.42, 0.18],
              [0.38, 0.34],
              [0.18, 0.38],
            ],
            18,
            1.16,
            0.9
          ),
          pal.primary
        )
      );
      const calderaCore = new THREE.Mesh(makeCrystalShardGeo(0.15, 0.32, 6), pal.glow);
      calderaCore.position.set(0, 0.10, 0.28);
      torso.add(calderaCore);
      const calderaRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.032, 8, 18), pal.chrome);
      calderaRing.position.set(0, 0.10, 0.27);
      torso.add(calderaRing);
      for (const s of [-1, 1]) {
        for (let r = 0; r < 3; r++) {
          torso.add(
            new THREE.Mesh(
              makeTaperedTubeGeo(
                [
                  new THREE.Vector3(s * 0.34, 0.22 - r * 0.11, 0.08),
                  new THREE.Vector3(s * 0.24, 0.16 - r * 0.11, 0.32),
                  new THREE.Vector3(s * 0.08, 0.12 - r * 0.11, 0.35),
                ],
                0.042,
                0.022,
                8,
                6
              ),
              pal.chrome
            )
          );
        }
        const pauldron = new THREE.Mesh(makeBeveledArmorPlateGeo(0.32, 0.28, 0.055, 0.65), pal.secondary);
        pauldron.position.set(s * 0.44, 0.24, 0);
        pauldron.rotation.y = s * Math.PI * 0.44;
        pauldron.rotation.z = -s * 0.28;
        torso.add(pauldron);
        const sp = new THREE.Mesh(makeCurvedHornGeo(0.42, 0.072, s as -1 | 1, 0.55, 0.92, 0.12), pal.glow);
        sp.position.set(s * 0.48, 0.34, 0);
        torso.add(sp);
      }

      // Towering horned demon skull with hinged ember jaw
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.26, 0.23, 0.27, 0.28, 0.26), pal.primary).translateY(0.08).translateZ(0.04));
      for (const s of [-1, 1]) {
        const eye = makeSocketedEye(pal.dark, pal.accentGlow, null, pal.dark, 0.068, s as -1 | 1, 0.36, false);
        eye.position.set(s * 0.13, 0.12, 0.27);
        eye.rotation.y = s * 0.28;
        head.add(eye);
        const horn = new THREE.Mesh(makeCurvedHornGeo(0.62, 0.095, s as -1 | 1, 1.0, 0.85, 0.15), pal.glow);
        horn.position.set(s * 0.19, 0.22, -0.02);
        head.add(horn);
        const tusk = new THREE.Mesh(makeCurvedClawGeo(0.18, 0.032, 0.45), pal.bone);
        tusk.position.set(s * 0.13, -0.04, 0.22);
        tusk.rotation.z = -s * 0.16;
        head.add(tusk);
      }
      jaw = new THREE.Group();
      jaw.position.set(0, -0.06, 0.10);
      jaw.add(new THREE.Mesh(makeOrganicSkullGeo(0.18, 0.075, 0.22, 0.24, 0.12), pal.secondary).translateY(-0.02).translateZ(0.08));
      head.add(jaw);

      addSculptedArm(leftArm, pal.primary, pal.dark, pal.secondary, pal.glow, -1, 1.22, 3);
      addSculptedArm(rightArm, pal.primary, pal.dark, pal.secondary, pal.glow, 1, 1.22, 3);

      // Colossal veined obsidian bat wings (mark translucent membranes noOutline while keeping crisp wing-bone outlines)
      leftWing = makeSculptedBatWing(pal.dark, pal.mem, pal.glow, -1, 1.12, 0.72);
      leftWing.position.set(-0.22, 0.22, -0.22);
      leftWing.traverse((c) => {
        if ((c as THREE.Mesh).material === pal.mem) c.userData.noOutline = true;
      });
      torso.add(leftWing);
      rightWing = makeSculptedBatWing(pal.dark, pal.mem, pal.glow, 1, 1.12, 0.72);
      rightWing.position.set(0.22, 0.22, -0.22);
      rightWing.traverse((c) => {
        if ((c as THREE.Mesh).material === pal.mem) c.userData.noOutline = true;
      });
      torso.add(rightWing);

      // Barbed whip demon tail with glowing spade tip
      tail = new THREE.Group();
      tail.position.set(0, -0.18, -0.24);
      tail.add(
        new THREE.Mesh(
          makeTaperedTubeGeo(
            [
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.10, -0.34),
              new THREE.Vector3(0, 0.08, -0.70),
              new THREE.Vector3(0, 0.26, -0.96),
            ],
            0.082,
            0.026,
            16,
            8
          ),
          pal.primary
        )
      );
      const spade = new THREE.Mesh(makeBeveledArmorPlateGeo(0.26, 0.28, 0.036, 0.2), pal.glow);
      spade.position.set(0, 0.30, -0.98);
      spade.rotation.x = Math.PI * 0.25;
      tail.add(spade);
      torso.add(tail);
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 3. SCARAB PHARAOH — Gilded Anubis God Colossus
     * ═══════════════════════════════════════════════════════════════ */
    case 'scarab_pharaoh': {
      addSculptedLeg(leftLeg, pal.dark, pal.primary, pal.secondary, pal.dark, 1.04, false);
      addSculptedLeg(rightLeg, pal.dark, pal.primary, pal.secondary, pal.dark, 1.04, false);

      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.18, -0.26],
              [0.28, -0.02],
              [0.39, 0.20],
              [0.34, 0.34],
              [0.16, 0.38],
            ],
            16,
            1.15,
            0.88
          ),
          pal.primary
        )
      );
      // Pleated royal collar & glowing scarab heart
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26 + i * 0.055, 0.028, 8, 22), i % 2 === 0 ? pal.secondary : pal.chrome);
        ring.rotation.x = Math.PI * 0.48;
        ring.position.set(0, 0.30 - i * 0.045, 0.02);
        torso.add(ring);
      }
      const scarabGem = new THREE.Mesh(makeOrganicSkullGeo(0.11, 0.14, 0.08, 0.15, 0.2), pal.glow);
      scarabGem.position.set(0, 0.12, 0.30);
      torso.add(scarabGem);
      const scarabRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 8, 18), pal.chrome);
      scarabRing.position.set(0, 0.12, 0.29);
      torso.add(scarabRing);

      // Flaring sculpted iridescent beetle carapace wings
      for (const s of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(s * 0.16, 0.20, -0.24);
        const shell = new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.03, -0.44],
              [0.20, -0.24],
              [0.24, 0.10],
              [0.15, 0.34],
              [0.02, 0.42],
            ],
            12,
            1.2,
            0.34
          ),
          pal.mem
        );
        shell.position.set(s * 0.18, 0.02, -0.04);
        shell.rotation.z = s * 0.28;
        wing.add(shell);
        torso.add(wing);
        if (s === -1) leftWing = wing;
        else rightWing = wing;
      }

      // Anubis jackal skull + striped nemes hood + tall blades ears + spinning solar disk halo
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.21, 0.22, 0.32, 0.72, 0.14), pal.dark).translateY(0.08).translateZ(0.08));
      for (const s of [-1, 1]) {
        const eye = makeSocketedEye(pal.chrome, pal.glow, null, pal.chrome, 0.056, s as -1 | 1, 0.28, false);
        eye.position.set(s * 0.135, 0.13, 0.24);
        eye.rotation.y = s * 0.5;
        head.add(eye);
        const ear = new THREE.Mesh(makeCurvedBladeGeo(0.42, 0.11, s * 0.02, 0.036, false), pal.chrome);
        ear.position.set(s * 0.13, 0.22, -0.02);
        ear.rotation.z = -s * 0.1;
        head.add(ear);
        const hood = new THREE.Mesh(makeBeveledArmorPlateGeo(0.20, 0.42, 0.04, 0.52), pal.secondary);
        hood.position.set(s * 0.21, 0.06, -0.04);
        hood.rotation.z = -s * 0.2;
        head.add(hood);
      }
      const solarHalo = new THREE.Group();
      solarHalo.position.set(0, 0.46, -0.14);
      solarHalo.add(new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.045, 10, 28), pal.chrome));
      const sunCore = new THREE.Mesh(
        makeLatheHullGeo(
          [
            [0.01, -0.06],
            [0.20, 0.0],
            [0.01, 0.06],
          ],
          18
        ),
        pal.glow
      );
      sunCore.rotation.x = Math.PI / 2;
      solarHalo.add(sunCore);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const ray = new THREE.Mesh(makeCurvedBladeGeo(0.16, 0.055, 0.02, 0.022, false), pal.chrome);
        ray.position.set(Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0);
        ray.rotation.z = a - Math.PI / 2;
        solarHalo.add(ray);
      }
      head.add(solarHalo);
      rotatingPart = solarHalo;

      // Twin colossal curved Khopesh greatswords
      for (const [arm, side] of [[leftArm, -1], [rightArm, 1]] as const) {
        addSculptedArm(arm, pal.secondary, pal.primary, pal.dark, pal.dark, side, 0.98, 3);
        const blade = new THREE.Mesh(makeCurvedBladeGeo(0.92, 0.16, side * 0.28, 0.042, false), pal.glow);
        blade.position.set(side * 0.06, -0.36, 0.12);
        blade.rotation.x = Math.PI * 0.42;
        arm.add(blade);
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 4. CANDY TITAN — Dread-Gummy Colossus with Razor Lollipop Wheel
     * ═══════════════════════════════════════════════════════════════ */
    case 'candy_titan': {
      addSculptedLeg(leftLeg, pal.primary, pal.secondary, pal.bone, pal.glow, 1.15, false);
      addSculptedLeg(rightLeg, pal.primary, pal.secondary, pal.bone, pal.glow, 1.15, false);

      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.24, -0.28],
              [0.44, -0.06],
              [0.46, 0.16],
              [0.36, 0.34],
              [0.18, 0.38],
            ],
            22,
            1.1,
            0.96
          ),
          pal.primary
        )
      );
      torso.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 10, 24), pal.glow).translateY(0.08).translateZ(0.36));
      for (const s of [-1, 1]) {
        // Frosted multi-layered jawbreaker armor pauldron + icing ring
        const jbp = new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.06, -0.14],
              [0.24, -0.06],
              [0.26, 0.06],
              [0.14, 0.16],
              [0.02, 0.18],
            ],
            14
          ),
          pal.secondary
        );
        jbp.position.set(s * 0.48, 0.24, 0);
        torso.add(jbp);
        const icingCollar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.038, 8, 16), pal.bone);
        icingCollar.rotation.x = Math.PI * 0.42;
        icingCollar.position.set(s * 0.48, 0.24, 0);
        torso.add(icingCollar);
        torso.add(new THREE.Mesh(makeCurvedHornGeo(0.28, 0.055, s as -1 | 1, 0.5, 0.9, 0.08), pal.bone).translateX(s * 0.54).translateY(0.32));
      }

      // Spinning Razor-Lollipop Dorsal Saw Wheel
      const wheel = new THREE.Group();
      wheel.position.set(0, 0.22, -0.36);
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.068, 10, 26), pal.secondary));
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.052, 8, 20), pal.bone));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const spike = new THREE.Mesh(makeCurvedBladeGeo(0.32, 0.10, 0.08, 0.032, false), pal.glow);
        spike.position.set(Math.cos(a) * 0.50, Math.sin(a) * 0.50, 0);
        spike.rotation.z = a - Math.PI / 2;
        wheel.add(spike);
      }
      torso.add(wheel);
      rotatingPart = wheel;

      // Sculpted ferocious gummy bear head + spiked candy crown
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.29, 0.25, 0.27, 0.24, 0.2), pal.primary).translateY(0.10).translateZ(0.04));
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.045, 8, 16), pal.secondary);
        ear.position.set(s * 0.24, 0.30, 0);
        head.add(ear);
        const eye = makeSocketedEye(pal.dark, pal.glow, pal.dark, pal.secondary, 0.065, s as -1 | 1, 0.32, true);
        eye.position.set(s * 0.125, 0.14, 0.27);
        head.add(eye);
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        head.add(new THREE.Mesh(makeCurvedBladeGeo(0.28, 0.075, 0, 0.028, false), pal.glow).translateX(Math.cos(a) * 0.15).translateY(0.32).translateZ(Math.sin(a) * 0.15));
      }

      addSculptedArm(leftArm, pal.primary, pal.secondary, pal.bone, pal.glow, -1, 1.24, 3);
      addSculptedArm(rightArm, pal.primary, pal.secondary, pal.bone, pal.glow, 1, 1.24, 3);
      // Sculpted Peppermint Striker Warhammer
      const caneHaft = new THREE.Mesh(
        makeTaperedTubeGeo(
          [
            new THREE.Vector3(0.05, -0.36, -0.18),
            new THREE.Vector3(0.05, -0.32, 0.30),
            new THREE.Vector3(0.05, -0.28, 0.80),
          ],
          0.048,
          0.042,
          12,
          10,
          0.08,
          10
        ),
        pal.bone
      );
      rightArm.add(caneHaft);
      const malletHead = new THREE.Mesh(
        makeLatheHullGeo(
          [
            [0.02, -0.24],
            [0.18, -0.22],
            [0.24, -0.14],
            [0.20, 0.0],
            [0.24, 0.14],
            [0.18, 0.22],
            [0.02, 0.24],
          ],
          12
        ),
        pal.secondary
      );
      malletHead.position.set(0.05, -0.28, 0.78);
      malletHead.rotation.z = Math.PI / 2;
      rightArm.add(malletHead);
      for (const side of [-1, 1]) {
        const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.036, 8, 16), pal.glow);
        capRing.rotation.y = Math.PI / 2;
        capRing.position.set(0.05 + side * 0.20, -0.28, 0.78);
        rightArm.add(capRing);
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 5. MECHA-TITÃ Ω (press_juggernaut) — Final Production Unit Colossus
     * ═══════════════════════════════════════════════════════════════ */
    case 'press_juggernaut': {
      const purpleHullMat = makePhysicalSculptMat(0x6d28d9, 'riveted_iron', 0.24, 0.78, 0.04, '#7c3aed', 0.38, {
        envMapIntensity: 1.75,
        clearcoat: 0.75,
      });
      const cyanCoreMat = makePhysicalSculptMat(0x38bdf8, null, 0.10, 0.15, 0.02, '#38bdf8', 2.4);

      addSculptedLeg(leftLeg, pal.dark, purpleHullMat, pal.secondary, pal.dark, 1.24, false);
      addSculptedLeg(rightLeg, pal.dark, purpleHullMat, pal.secondary, pal.dark, 1.24, false);

      // Broad armored Mecha-Titã chassis hull
      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.28, -0.26],
              [0.46, -0.06],
              [0.52, 0.16],
              [0.46, 0.36],
              [0.26, 0.42],
            ],
            18,
            1.20,
            0.94
          ),
          purpleHullMat
        )
      );

      // Armored Omega Reactor chestplate
      const chestFrame = new THREE.Mesh(makeBeveledArmorPlateGeo(0.62, 0.42, 0.09, 0.88), pal.dark);
      chestFrame.position.set(0, 0.04, 0.37);
      torso.add(chestFrame);

      const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 8, 20), pal.chrome);
      reactorRing.position.set(0, 0.06, 0.425);
      torso.add(reactorRing);

      const reactorCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 1), pal.glow);
      reactorCore.position.set(0, 0.06, 0.43);
      torso.add(reactorCore);

      for (const bx of [-0.20, 0.20]) {
        const chestVent = new THREE.Mesh(makeBeveledArmorPlateGeo(0.11, 0.24, 0.04, 0.72), cyanCoreMat);
        chestVent.position.set(bx, 0.04, 0.415);
        torso.add(chestVent);
      }

      // Massive flared shoulder pauldrons & angled dorsal turbine stacks
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(makeBeveledArmorPlateGeo(0.42, 0.30, 0.14, 0.72), purpleHullMat);
        pauldron.position.set(s * 0.56, 0.30, 0.02);
        pauldron.rotation.z = -s * 0.30;
        torso.add(pauldron);

        const pauldronTrim = new THREE.Mesh(makeBeveledArmorPlateGeo(0.32, 0.10, 0.05, 0.75), pal.chrome);
        pauldronTrim.position.set(s * 0.58, 0.39, 0.06);
        pauldronTrim.rotation.z = -s * 0.30;
        torso.add(pauldronTrim);

        const stack = new THREE.Mesh(
          makeTaperedTubeGeo(
            [
              new THREE.Vector3(s * 0.32, 0.32, -0.18),
              new THREE.Vector3(s * 0.38, 0.66, -0.24),
              new THREE.Vector3(s * 0.40, 0.90, -0.28),
            ],
            0.11,
            0.09,
            12,
            12
          ),
          pal.dark
        );
        torso.add(stack);
        const cowl = new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.09, -0.05],
              [0.14, 0.02],
              [0.11, 0.07],
            ],
            12
          ),
          pal.chrome
        );
        cowl.position.set(s * 0.40, 0.92, -0.28);
        torso.add(cowl);
      }

      // Twin counter-rotating spoked dorsal power turbines
      const cogL = new THREE.Group();
      cogL.position.set(-0.48, 0.24, -0.34);
      cogL.add(new THREE.Mesh(makeSpokedGearGeo(0.32, 0.08, 10, 0.055), pal.chrome));
      torso.add(cogL);
      rotatingPart = cogL;
      const cogR = new THREE.Group();
      cogR.position.set(0.48, 0.24, -0.34);
      cogR.add(new THREE.Mesh(makeSpokedGearGeo(0.32, 0.08, 10, 0.055), pal.chrome));
      torso.add(cogR);
      secondarySpinPart = cogR;

      // Angular Horned Mecha Helm with Fierce Glowing Visor & Crest
      head.add(new THREE.Mesh(makeBeveledArmorPlateGeo(0.44, 0.34, 0.22, 0.72), purpleHullMat).translateZ(0.06));
      const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.072, 0.08), pal.glow);
      visorSlit.position.set(0, 0.04, 0.20);
      head.add(visorSlit);
      const visorEye = makeSocketedEye(pal.chrome, pal.accentGlow, null, pal.dark, 0.11, 1, 0.10, false);
      visorEye.position.set(0, 0.04, 0.23);
      head.add(visorEye);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(makeCurvedBladeGeo(0.34, 0.08, s * 0.05, 0.025, false), pal.chrome);
        horn.position.set(s * 0.22, 0.18, 0.06);
        horn.rotation.z = -s * 0.38;
        head.add(horn);
      }

      // Massive Sculpted Telescoping Hydraulic Pile-Driver (Left) & Omega 3-Prong Power Gauntlet (Right)
      const pistonSleeve = new THREE.Mesh(
        makeLatheHullGeo(
          [
            [0.10, -0.24],
            [0.16, -0.16],
            [0.16, 0.08],
            [0.12, 0.22],
          ],
          12
        ),
        pal.chrome
      );
      pistonSleeve.position.y = -0.18;
      leftArm.add(pistonSleeve);
      pistonHead = new THREE.Group();
      pistonHead.add(new THREE.Mesh(makeBeveledArmorPlateGeo(0.40, 0.38, 0.38, 0.85), purpleHullMat).translateY(-0.46));
      pistonHead.add(new THREE.Mesh(makeBeveledArmorPlateGeo(0.34, 0.12, 0.14, 0.88), pal.glow).translateY(-0.65).translateZ(0.16));
      leftArm.add(pistonHead);

      addSculptedArm(rightArm, purpleHullMat, pal.dark, pal.chrome, pal.glow, 1, 1.24, 3);
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 6. SLUDGE DRUDGE — Mutant Toxic Ooze Leviathan
     * ═══════════════════════════════════════════════════════════════ */
    case 'sludge_drudge': {
      addSculptedLeg(leftLeg, pal.primary, pal.dark, pal.primary, pal.glow, 1.15, true);
      addSculptedLeg(rightLeg, pal.primary, pal.dark, pal.primary, pal.glow, 1.15, true);

      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.32, -0.32],
              [0.44, -0.10],
              [0.48, 0.12],
              [0.38, 0.32],
              [0.18, 0.40],
            ],
            22,
            1.1,
            1.02
          ),
          pal.primary
        )
      );
      // Sculpted flanged boiler overflow pipes
      for (const s of [-1, 1]) {
        const pipe = new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.10, -0.26],
              [0.12, 0.0],
              [0.11, 0.24],
              [0.16, 0.28],
              [0.12, 0.32],
            ],
            12
          ),
          pal.dark
        );
        pipe.position.set(s * 0.28, 0.24, -0.30);
        torso.add(pipe);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 8, 14), pal.chrome);
        lip.rotation.x = Math.PI / 2;
        lip.position.set(s * 0.28, 0.54, -0.30);
        torso.add(lip);
      }

      // Bulbous skull with 5 asymmetric stalked socketed mutant eyes
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.29, 0.24, 0.28, 0.22, 0.25), pal.primary).translateY(0.08).translateZ(0.06));
      const eyes: Array<[number, number, number, number, -1 | 1]> = [
        [-0.16, 0.16, 0.28, 0.072, -1],
        [0.14, 0.22, 0.26, 0.09, 1],
        [0.0, 0.04, 0.34, 0.062, 1],
        [-0.24, 0.05, 0.24, 0.05, -1],
        [0.22, 0.03, 0.24, 0.054, 1],
      ];
      for (const [ex, ey, ez, er, s] of eyes) {
        head.add(makeSocketedEye(pal.dark, pal.accentGlow, pal.dark, null, er, s, 0.1, true).translateX(ex).translateY(ey).translateZ(ez));
      }
      // Spoked industrial valve crown
      const valve = new THREE.Group();
      valve.position.set(0, 0.38, 0);
      valve.add(new THREE.Mesh(makeSpokedGearGeo(0.30, 0.06, 6, 0.05), pal.chrome).rotateX(Math.PI / 2));
      head.add(valve);
      rotatingPart = valve;

      addSculptedArm(leftArm, pal.primary, pal.dark, pal.secondary, pal.glow, -1, 1.24, 3);
      addSculptedArm(rightArm, pal.primary, pal.dark, pal.secondary, pal.glow, 1, 1.24, 3);

      for (let i = 0; i < 4; i++) {
        const orb = new THREE.Mesh(makeRibbedPumpkinGeo(0.115, 7), pal.glow);
        torso.add(orb);
        orbiters.push(orb);
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 7. CRYO EMPEROR — Floating Glacial Dragon-Emperor
     * ═══════════════════════════════════════════════════════════════ */
    case 'cryo_emperor': {
      isFloating = true;
      baseY = 0.64;

      leftLeg.add(new THREE.Mesh(makeCurvedBladeGeo(0.56, 0.18, 0, 0.06, false), pal.primary).rotateX(Math.PI).translateY(-0.02));
      rightLeg.add(new THREE.Mesh(makeCurvedBladeGeo(0.56, 0.18, 0, 0.06, false), pal.primary).rotateX(Math.PI).translateY(-0.02));

      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.06, -0.34],
              [0.24, -0.06],
              [0.40, 0.18],
              [0.32, 0.34],
              [0.14, 0.38],
            ],
            8,
            1.1,
            0.88
          ),
          pal.primary
        )
      );
      torso.add(new THREE.Mesh(makeCrystalShardGeo(0.16, 0.34, 6), pal.accentGlow).translateY(0.12).translateZ(0.28));

      // Sweeping veined crystalline dragon wings
      leftWing = makeSculptedBatWing(pal.secondary, pal.mem, pal.accentGlow, -1, 1.18, 0.78);
      leftWing.position.set(-0.20, 0.18, -0.20);
      leftWing.traverse((c) => {
        if ((c as THREE.Mesh).material === pal.mem) c.userData.noOutline = true;
      });
      torso.add(leftWing);
      rightWing = makeSculptedBatWing(pal.secondary, pal.mem, pal.accentGlow, 1, 1.18, 0.78);
      rightWing.position.set(0.20, 0.18, -0.20);
      rightWing.traverse((c) => {
        if ((c as THREE.Mesh).material === pal.mem) c.userData.noOutline = true;
      });
      torso.add(rightWing);

      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.22, 0.25, 0.24, 0.38, 0.2), pal.secondary).translateY(0.12).translateZ(0.04));
      for (const s of [-1, 1]) {
        head.add(makeSocketedEye(pal.dark, pal.accentGlow, null, pal.secondary, 0.056, s as -1 | 1, 0.3, false).translateX(s * 0.11).translateY(0.14).translateZ(0.24));
      }
      jaw = new THREE.Group();
      jaw.position.set(0, -0.02, 0.08);
      jaw.add(new THREE.Mesh(makeOrganicSkullGeo(0.16, 0.065, 0.22, 0.32, 0.1), pal.primary).translateY(-0.02).translateZ(0.10));
      head.add(jaw);

      const crown = new THREE.Group();
      crown.position.set(0, 0.34, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        crown.add(new THREE.Mesh(makeCurvedBladeGeo(0.42, 0.085, 0, 0.032, false), pal.glow).translateX(Math.cos(a) * 0.20).translateZ(Math.sin(a) * 0.20));
      }
      head.add(crown);
      rotatingPart = crown;

      addSculptedArm(leftArm, pal.primary, pal.secondary, pal.accentGlow, pal.glow, -1, 1.06, 3);
      addSculptedArm(rightArm, pal.primary, pal.secondary, pal.accentGlow, pal.glow, 1, 1.06, 3);

      for (let i = 0; i < 5; i++) {
        const shard = new THREE.Mesh(makeCrystalShardGeo(0.095, 0.38, 6), pal.glow);
        torso.add(shard);
        orbiters.push(shard);
      }
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 8. NECRO SPECTER — Abyssal Jack-o'-Skull Reaper Monarch
     * ═══════════════════════════════════════════════════════════════ */
    case 'necro_specter': {
      isFloating = true;
      baseY = 0.58;

      const shroudMesh = new THREE.Mesh(buildBossTatteredCloak(0.28, 0.56, 1.08), pal.primary);
      shroudMesh.position.y = -0.14;
      shroudMesh.userData.noOutline = true;
      torso.add(shroudMesh);
      for (let r = 0; r < 3; r++) {
        torso.add(new THREE.Mesh(new THREE.TorusGeometry(0.18 - r * 0.025, 0.026, 6, 16, Math.PI), pal.bone).translateY(0.18 - r * 0.11).translateZ(0.18));
      }
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(makeBeveledArmorPlateGeo(0.32, 0.26, 0.046, 0.6), pal.secondary);
        pauldron.position.set(s * 0.36, 0.24, 0);
        pauldron.rotation.y = s * Math.PI * 0.42;
        pauldron.rotation.z = -s * 0.22;
        torso.add(pauldron);
      }
      torso.add(new THREE.Mesh(makeCrystalShardGeo(0.14, 0.30, 6), pal.glow).translateY(0.12).translateZ(0.28));

      // Ribbed flaming crown-skull head
      head.add(new THREE.Mesh(makeRibbedPumpkinGeo(0.27, 10), pal.bone).translateY(0.12).translateZ(0.04));
      for (const s of [-1, 1]) {
        head.add(makeSocketedEye(pal.dark, pal.glow, null, pal.secondary, 0.064, s as -1 | 1, 0.3, false).translateX(s * 0.11).translateY(0.16).translateZ(0.26));
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        head.add(new THREE.Mesh(makeCurvedBladeGeo(0.28, 0.072, 0, 0.026, false), pal.primary).translateX(Math.cos(a) * 0.18).translateY(0.32).translateZ(Math.sin(a) * 0.18));
      }
      const halo = new THREE.Group();
      halo.position.set(0, 0.24, -0.18);
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.042, 8, 28), pal.glow));
      head.add(halo);
      rotatingPart = halo;

      // Left arm: oversized iron cage Soul Lantern
      addSculptedArm(leftArm, pal.dark, pal.secondary, pal.bone, pal.bone, -1, 0.94, 3);
      leftArm.add(makeCageLantern(pal.dark, pal.glow, 1.55).translateY(-0.56).translateZ(0.12));

      // Right arm: COLOSSAL CRESCENT SOUL-SCYTHE with bone-knotted staff
      addSculptedArm(rightArm, pal.dark, pal.secondary, pal.bone, pal.bone, 1, 0.98, 3);
      const scytheHaft = new THREE.Mesh(
        makeTaperedTubeGeo(
          [
            new THREE.Vector3(0.06, -0.78, -0.12),
            new THREE.Vector3(0.06, -0.26, 0.28),
            new THREE.Vector3(0.06, 0.30, 0.62),
          ],
          0.044,
          0.036,
          12,
          8,
          0.12,
          6
        ),
        pal.dark
      );
      rightArm.add(scytheHaft);
      const scytheBlade = new THREE.Mesh(makeCurvedBladeGeo(1.08, 0.28, 0, 0.042, true), pal.glow);
      scytheBlade.position.set(0.06, 0.30, 0.62);
      scytheBlade.rotation.y = Math.PI * 0.5;
      scytheBlade.rotation.z = -0.35;
      rightArm.add(scytheBlade);
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 9. NEXUS OVERLORD — Horned Kitsune-Mecha Cyber Warlord
     * ═══════════════════════════════════════════════════════════════ */
    case 'nexus_overlord': {
      isFloating = true;
      baseY = 0.44;
      addSculptedLeg(leftLeg, pal.dark, pal.primary, pal.secondary, pal.glow, 1.02, false);
      addSculptedLeg(rightLeg, pal.dark, pal.primary, pal.secondary, pal.glow, 1.02, false);

      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.16, -0.26],
              [0.24, -0.04],
              [0.36, 0.18],
              [0.32, 0.32],
              [0.16, 0.36],
            ],
            16,
            1.14,
            0.84
          ),
          pal.primary
        )
      );
      torso.add(new THREE.Mesh(makeBeveledArmorPlateGeo(0.46, 0.30, 0.048, 0.66), pal.secondary).translateY(0.10).translateZ(0.24));
      torso.add(new THREE.Mesh(makeCrystalShardGeo(0.13, 0.28, 6), pal.glow).translateY(0.12).translateZ(0.30));

      // 4 Floating Curved Neon Laser-Blade Wings
      leftWing = new THREE.Group();
      leftWing.position.set(-0.26, 0.20, -0.22);
      leftWing.add(new THREE.Mesh(makeCurvedBladeGeo(1.08, 0.13, -0.14, 0.036, false), pal.glow).rotateZ(1.18).rotateY(0.22));
      leftWing.add(new THREE.Mesh(makeCurvedBladeGeo(0.84, 0.10, -0.1, 0.03, false), pal.secondary).translateY(-0.18).rotateZ(1.48).rotateY(0.22));
      torso.add(leftWing);

      rightWing = new THREE.Group();
      rightWing.position.set(0.26, 0.20, -0.22);
      rightWing.add(new THREE.Mesh(makeCurvedBladeGeo(1.08, 0.13, 0.14, 0.036, false), pal.glow).rotateZ(-1.18).rotateY(-0.22));
      rightWing.add(new THREE.Mesh(makeCurvedBladeGeo(0.84, 0.10, 0.1, 0.03, false), pal.secondary).translateY(-0.18).rotateZ(-1.48).rotateY(-0.22));
      torso.add(rightWing);

      // Horned Kitsune/Oni Cyber Mask + Angled V-Visor Sensor Bar
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.22, 0.21, 0.24, 0.44, 0.24), pal.secondary).translateY(0.10).translateZ(0.04));
      for (const s of [-1, 1]) {
        const visorWing = new THREE.Mesh(makeCurvedBladeGeo(0.22, 0.072, s * 0.04, 0.034, false), pal.glow);
        visorWing.position.set(s * 0.02, 0.12, 0.25);
        visorWing.rotation.z = -s * 1.15;
        head.add(visorWing);
        head.add(new THREE.Mesh(makeCurvedBladeGeo(0.46, 0.11, s * 0.06, 0.03, false), pal.glow).translateX(s * 0.16).translateY(0.26).rotateZ(-s * 0.28));
      }
      const cyberRing = new THREE.Group();
      cyberRing.position.set(0, 0.16, -0.26);
      cyberRing.add(new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.038, 8, 30), pal.glow));
      torso.add(cyberRing);
      rotatingPart = cyberRing;

      addSculptedArm(leftArm, pal.dark, pal.primary, pal.secondary, pal.glow, -1, 1.08, 3);
      addSculptedArm(rightArm, pal.dark, pal.primary, pal.secondary, pal.glow, 1, 1.08, 3);
      // Giant neon odachi katana in right hand
      rightArm.add(new THREE.Mesh(makeCurvedBladeGeo(1.08, 0.088, 0.18, 0.026, false), pal.glow).translateX(0.06).translateY(-0.36).translateZ(0.12).rotateX(Math.PI * 0.42));
      break;
    }

    /* ═══════════════════════════════════════════════════════════════
     * 10. BARON DRONEX — Supreme Imperial Alien Emperor
     * ═══════════════════════════════════════════════════════════════ */
    case 'baron_dronex':
    default: {
      addSculptedLeg(leftLeg, pal.dark, pal.primary, pal.secondary, pal.dark, 1.06, false);
      addSculptedLeg(rightLeg, pal.dark, pal.primary, pal.secondary, pal.dark, 1.06, false);

      torso.add(
        new THREE.Mesh(
          makeLatheHullGeo(
            [
              [0.20, -0.26],
              [0.30, -0.04],
              [0.40, 0.18],
              [0.36, 0.34],
              [0.18, 0.38],
            ],
            18,
            1.14,
            0.9
          ),
          pal.primary
        )
      );
      torso.add(new THREE.Mesh(makeCrystalShardGeo(0.15, 0.32, 6), pal.glow).translateY(0.12).translateZ(0.30));
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(makeBeveledArmorPlateGeo(0.34, 0.28, 0.055, 0.62), pal.chrome);
        pauldron.position.set(s * 0.44, 0.26, 0);
        pauldron.rotation.y = s * Math.PI * 0.44;
        pauldron.rotation.z = -s * 0.32;
        torso.add(pauldron);
        torso.add(new THREE.Mesh(makeCurvedHornGeo(0.38, 0.065, s as -1 | 1, 0.45, 0.9, 0.1), pal.glow).translateX(s * 0.48).translateY(0.36));
      }

      // Sweeping Imperial Cape-Fin
      tail = new THREE.Group();
      tail.position.set(0, 0.22, -0.26);
      const capeMesh = new THREE.Mesh(buildBossTatteredCloak(0.28, 0.54, 0.94), pal.secondary);
      capeMesh.position.set(0, -0.34, -0.08);
      capeMesh.rotation.x = 0.22;
      capeMesh.userData.noOutline = true;
      tail.add(capeMesh);
      torso.add(tail);

      // Triple-Eye Spiked Imperial War-Helm
      head.add(new THREE.Mesh(makeOrganicSkullGeo(0.24, 0.26, 0.25, 0.22, 0.18), pal.dark).translateY(0.12).translateZ(0.04));
      for (const s of [-1, 1]) {
        head.add(makeSocketedEye(pal.chrome, pal.glow, null, pal.chrome, 0.056, s as -1 | 1, 0.26, false).translateX(s * 0.11).translateY(0.12).translateZ(0.24));
      }
      head.add(makeSocketedEye(pal.chrome, pal.accentGlow, null, null, 0.048, 1, 0.1, false).translateY(0.24).translateZ(0.24));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        head.add(new THREE.Mesh(makeCurvedBladeGeo(0.36, 0.072, 0, 0.028, false), pal.glow).translateX(Math.cos(a) * 0.18).translateY(0.32).translateZ(Math.sin(a) * 0.18));
      }

      // Multi-ring Celestial Command Halo
      const halo = new THREE.Group();
      halo.position.set(0, 0.26, -0.30);
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.042, 10, 32), pal.glow));
      halo.add(new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.032, 8, 24), pal.chrome).rotateX(Math.PI * 0.35));
      torso.add(halo);
      rotatingPart = halo;

      addSculptedArm(leftArm, pal.dark, pal.primary, pal.chrome, pal.glow, -1, 1.1, 3);
      addSculptedArm(rightArm, pal.dark, pal.primary, pal.chrome, pal.glow, 1, 1.0, 3);
      const scepterStaff = new THREE.Mesh(
        makeTaperedTubeGeo(
          [
            new THREE.Vector3(0.06, -0.64, -0.10),
            new THREE.Vector3(0.06, -0.26, 0.24),
            new THREE.Vector3(0.06, 0.10, 0.56),
          ],
          0.046,
          0.038,
          12,
          8,
          0.10,
          8
        ),
        pal.chrome
      );
      rightArm.add(scepterStaff);
      const scepterHead = new THREE.Group();
      scepterHead.position.set(0.06, 0.10, 0.56);
      scepterHead.add(new THREE.Mesh(makeCrystalShardGeo(0.14, 0.34, 6), pal.glow));
      scepterHead.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.026, 8, 20), pal.chrome));
      scepterHead.add(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 18), pal.accentGlow).rotateX(Math.PI * 0.5));
      rightArm.add(scepterHead);
      orbiters.push(scepterHead);
      break;
    }
  }

  normalizeBossGeometryUVsAndOutlines(rig, pal);
  enableGroupShadows(rig);
  // Crisp comic-grade inverted-hull silhouette outlines across all volumetric sculpted parts
  attachInvertedHullOutline(rig, 1.030, 0x05050b);

  // Telegraph Power Core Floating High Above Boss Head during windups
  const telegraphMat = new THREE.MeshBasicMaterial({
    color: glowHex,
    transparent: true,
    opacity: 0,
  });
  const telegraphOrb = new THREE.Mesh(makeCrystalShardGeo(0.46, 0.96, 6), telegraphMat);
  telegraphOrb.userData.noOutline = true;
  telegraphOrb.position.set(0, 5.2, 0);
  telegraphOrb.visible = false;
  root.add(telegraphOrb);

  const flashMeshes = [pal.primary, pal.secondary, pal.chrome, pal.dark, pal.bone];
  const origColors = flashMeshes.map((m) => m.color.getHex());
  const origEmissives = flashMeshes.map((m) => ({
    hex: m.emissive.getHex(),
    intensity: m.emissiveIntensity,
  }));

  const refs: StoryBossMeshRefs = {
    archetype,
    rig,
    baseScale,
    baseY,
    torso,
    head,
    jaw,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftWing,
    rightWing,
    tail,
    rotatingPart,
    secondarySpinPart,
    pistonHead,
    primaryMat: pal.primary,
    secondaryMat: pal.secondary,
    glowMat: pal.glow,
    accentGlowMat: pal.accentGlow,
    basePrimaryEmissive: pal.primary.emissiveIntensity,
    baseSecondaryEmissive: pal.secondary.emissiveIntensity,
    bossLight,
    baseLightIntensity,
    orbiters,
    auraRing,
    auraMat,
    auraGlowDisc,
    auraGlowMat,
    telegraphOrb,
    telegraphMat,
    flashMeshes,
    origColors,
    origEmissives,
    wasHitFlashing: false,
    isFloating,
    anim: {
      spawnElapsed: 0,
      initialized: false,
      hitRecoil: 0,
      wasFlashing: false,
      walkPhase: 0,
      spinAngle: 0,
      rigY: baseY,
      rigScale: baseScale,
      rigRotX: 0,
      rigRotY: 0,
      rigRotZ: 0,
      torsoRotX: 0,
      torsoRotY: 0,
      torsoRotZ: 0,
      headRotX: 0,
      headRotY: 0,
      headRotZ: 0,
      jawRotX: 0,
      lArmRotX: 0,
      lArmRotY: 0,
      lArmRotZ: 0,
      rArmRotX: 0,
      rArmRotY: 0,
      rArmRotZ: 0,
      lLegRotX: 0,
      lLegRotZ: 0,
      rLegRotX: 0,
      rLegRotZ: 0,
      wingRotY: 0,
      wingRotZ: 0,
      tailRotX: 0,
      tailRotY: 0,
      pistonY: 0,
    },
  };
  root.userData.bossRefs = refs;
  return root;
}

const SPAWN_DROP_DURATION = 0.92;

export function updateStoryBossVisuals(
  bossMesh: THREE.Group,
  boss: StoryBossRuntime | undefined,
  timeSec: number,
  isMoving = false,
  deltaTime = 1 / 60
): void {
  const refs = bossMesh.userData.bossRefs as StoryBossMeshRefs | undefined;
  if (!refs || !boss) return;

  const dt = Math.min(0.05, Math.max(0.001, deltaTime));
  const a = refs.anim;
  const { rig, torso, head, jaw, leftArm, rightArm, leftLeg, rightLeg, leftWing, rightWing, tail } = refs;

  if (!a.initialized) {
    a.initialized = true;
    a.spawnElapsed = 0;
    a.rigY = 12.5;
  }

  // ── 1. Multi-Stage Dramatic Boss Defeat Meltdown & Collapse ──────────────────
  if (boss.defeating) {
    const dur = Math.max(0.2, boss.defeatDuration);
    const p = Math.min(1, boss.defeatTimer / dur);

    if (p < 0.28) {
      // Stage A: Overload convulsion — boss jerks backward, jaw roars wide, arms flail skyward
      const conv = p / 0.28;
      const shake = Math.sin(timeSec * 52) * 0.18 * (0.4 + conv * 0.6);
      rig.position.y = refs.baseY + Math.sin(conv * Math.PI) * 0.65;
      rig.rotation.set(-0.32 * conv, shake * 0.6, shake);
      rig.scale.setScalar(refs.baseScale * (1 + Math.sin(timeSec * 45) * 0.06));
      torso.rotation.set(-0.28 * conv, shake * 0.8, 0);
      head.rotation.set(-0.55 * conv, shake, 0);
      if (jaw) jaw.rotation.x = 0.78;
      leftArm.rotation.set(-1.9 * conv, 0, 0.85 * conv);
      rightArm.rotation.set(-1.9 * conv, 0, -0.85 * conv);
      if (leftWing && rightWing) {
        leftWing.rotation.y = 0.72 * conv + Math.sin(timeSec * 30) * 0.22;
        rightWing.rotation.y = -0.72 * conv - Math.sin(timeSec * 30) * 0.22;
      }
      const strobe = Math.floor(timeSec * 24) % 2 === 0;
      for (let i = 0; i < refs.flashMeshes.length; i++) {
        refs.flashMeshes[i].emissive.setHex(strobe ? 0xffffff : 0xff5500);
        refs.flashMeshes[i].emissiveIntensity = strobe ? 2.2 : 1.1;
      }
    } else {
      // Stage B: Knee-buckling collapse forward into the shatter burst
      const fall = (p - 0.28) / 0.72;
      const fallEase = fall * fall;
      rig.position.y = Math.max(-1.65, refs.baseY * (1 - fall) - fallEase * 1.45);
      rig.rotation.set(
        -0.32 + fallEase * 1.42,
        Math.sin(timeSec * 26) * 0.12 * (1 - fall),
        Math.sin(timeSec * 36) * 0.14 * (1 - fall)
      );
      rig.scale.setScalar(refs.baseScale * Math.max(0.22, 1 - fallEase * 0.65));
      torso.rotation.set(fallEase * 0.55, 0, 0);
      head.rotation.set(fallEase * 0.45, 0, 0);
      if (jaw) jaw.rotation.x = 0.78 * (1 - fall);
      leftArm.rotation.set(fallEase * 0.8 - 1.2 * (1 - fall), 0, 0.9);
      rightArm.rotation.set(fallEase * 0.8 - 1.2 * (1 - fall), 0, -0.9);
      leftLeg.rotation.x = -0.75 * fallEase;
      rightLeg.rotation.x = -0.75 * fallEase;
      for (let i = 0; i < refs.flashMeshes.length; i++) {
        refs.flashMeshes[i].emissive.setHex(0xff3300);
        refs.flashMeshes[i].emissiveIntensity = 1.6 * (1 - fall);
      }
    }
    if (refs.rotatingPart) refs.rotatingPart.rotation.z = timeSec * (10 * (1 - p));
    if (refs.secondarySpinPart) refs.secondarySpinPart.rotation.z = -timeSec * (10 * (1 - p));
    refs.auraMat.opacity = Math.max(0, 0.72 * (1 - p));
    refs.auraGlowMat.opacity = Math.max(0, 0.45 * (1 - p));
    refs.bossLight.intensity = (1 - p) * (3.8 + Math.sin(timeSec * 36) * 2.2);
    refs.telegraphOrb.visible = false;
    return;
  }

  // Advance spawn timer & hit recoil impulse
  a.spawnElapsed = Math.min(SPAWN_DROP_DURATION + 1, a.spawnElapsed + dt);
  const isSpawning = a.spawnElapsed < SPAWN_DROP_DURATION;
  const spawnT = Math.min(1, a.spawnElapsed / SPAWN_DROP_DURATION);

  const isFlashing = boss.hitFlashTimer > 0;
  if (isFlashing && !a.wasFlashing) {
    a.hitRecoil = 1.0;
  }
  a.wasFlashing = isFlashing;
  a.hitRecoil = THREE.MathUtils.damp(a.hitRecoil, 0, 8.5, dt);

  // Spin parts & glow intensity
  const isWindup = boss.attackState === 'windup';
  const isExec = boss.attackState === 'executing';
  const isRecover = boss.attackState === 'recover';
  const spinSpeed = isWindup ? 7.2 : isExec ? 11.5 : isRecover ? 0.45 : 1.85;
  if (refs.rotatingPart) {
    refs.rotatingPart.rotation.z += dt * spinSpeed;
  }
  if (refs.secondarySpinPart) {
    refs.secondarySpinPart.rotation.z -= dt * spinSpeed;
  }

  const targetGlowIntensity = isExec
    ? 4.6
    : isWindup
      ? 3.6 + Math.sin(timeSec * 24) * 0.9
      : isRecover
        ? 1.35
        : 2.65 + Math.sin(timeSec * 3.5) * 0.35;
  refs.glowMat.emissiveIntensity = THREE.MathUtils.damp(refs.glowMat.emissiveIntensity, targetGlowIntensity, 12, dt);
  refs.accentGlowMat.emissiveIntensity = THREE.MathUtils.damp(
    refs.accentGlowMat.emissiveIntensity,
    targetGlowIntensity + 0.65,
    12,
    dt
  );

  const targetLightInt = isExec
    ? 6.4
    : isWindup
      ? 4.8 + Math.sin(timeSec * 22) * 1.1
      : isRecover
        ? 1.5
        : refs.baseLightIntensity + Math.sin(timeSec * 3.2) * 0.45;
  refs.bossLight.intensity = THREE.MathUtils.damp(refs.bossLight.intensity, targetLightInt, 10, dt);

  if (!isFlashing && !refs.wasHitFlashing) {
    const surge = isExec ? 1.55 : isWindup ? 1.28 + Math.sin(timeSec * 22) * 0.18 : isRecover ? 0.65 : 1.0 + Math.sin(timeSec * 3.2) * 0.08;
    if (refs.basePrimaryEmissive > 0) {
      refs.primaryMat.emissiveIntensity = THREE.MathUtils.damp(
        refs.primaryMat.emissiveIntensity,
        refs.basePrimaryEmissive * surge,
        10,
        dt
      );
    }
    if (refs.baseSecondaryEmissive > 0) {
      refs.secondaryMat.emissiveIntensity = THREE.MathUtils.damp(
        refs.secondaryMat.emissiveIntensity,
        refs.baseSecondaryEmissive * surge,
        10,
        dt
      );
    }
  }

  // ── 2. Compute Target Joint Pose by State & Boss Personality ──────────────────
  const arch = refs.archetype;
  const breath = Math.sin(timeSec * 2.4);
  const hover = refs.isFloating ? Math.sin(timeSec * 2.8) * 0.20 : 0;

  let tRigY = refs.baseY + hover;
  let tRigScale = refs.baseScale;
  let tRigRotX = 0;
  let tRigRotZ = 0;
  let tTorsoX = 0;
  let tTorsoY = 0;
  let tTorsoZ = 0;
  let tHeadX = 0;
  let tHeadY = 0;
  let tHeadZ = 0;
  let tJawX = 0.10 + Math.sin(timeSec * 3.2) * 0.08;
  let tLArmX = 0;
  let tLArmY = 0;
  let tLArmZ = 0.18;
  let tRArmX = 0;
  let tRArmY = 0;
  let tRArmZ = -0.18;
  let tLLegX = 0;
  let tLLegZ = 0;
  let tRLegX = 0;
  let tRLegZ = 0;
  let tWingY = Math.sin(timeSec * 3.4) * 0.20;
  let tWingZ = Math.cos(timeSec * 3.4) * 0.07;
  let tTailX = Math.sin(timeSec * 2.1) * 0.10;
  let tTailY = Math.sin(timeSec * 3.2) * 0.30;
  let tPistonY = 0;
  let blendLambda = 11.5;

  // Baseline Archetype Stance & Idle Personality
  if (arch === 'flora_colossus') {
    tTorsoX = 0.08 + breath * 0.04;
    tTorsoZ = Math.sin(timeSec * 1.4) * 0.05;
    tHeadY = Math.sin(timeSec * 1.6) * 0.16;
    // Snapping Venus-jaw bite cadence
    const snapCycle = (timeSec * 0.9) % 1;
    tJawX = snapCycle > 0.82 ? 0.58 : 0.14 + Math.max(0, breath) * 0.12;
    tLArmX = -0.22 + breath * 0.08;
    tLArmZ = 0.28;
    tRArmX = -0.22 - breath * 0.08;
    tRArmZ = -0.28;
    tTailY = Math.sin(timeSec * 3.8) * 0.42;
  } else if (arch === 'magma_rex') {
    tTorsoX = 0.10 + breath * 0.06;
    tHeadX = -0.08 + breath * 0.05;
    tJawX = 0.22 + Math.sin(timeSec * 4.5) * 0.12;
    tLArmX = -0.18;
    tLArmZ = 0.32 + breath * 0.08;
    tRArmX = -0.18;
    tRArmZ = -0.32 - breath * 0.08;
    tWingY = Math.sin(timeSec * 3.8) * 0.28 + 0.15;
    tWingZ = Math.sin(timeSec * 3.8 - 0.6) * 0.14;
    tTailY = Math.sin(timeSec * 3.5) * 0.38;
  } else if (arch === 'scarab_pharaoh') {
    // Regal crossed Khopesh combat guard
    tTorsoX = -0.04 + breath * 0.03;
    tLArmX = -0.58 + breath * 0.06;
    tLArmY = -0.38;
    tLArmZ = 0.26;
    tRArmX = -0.68 - breath * 0.06;
    tRArmY = 0.42;
    tRArmZ = -0.26;
    tHeadY = Math.sin(timeSec * 1.3) * 0.18;
    tWingY = 0.18 + Math.sin(timeSec * 5.0) * 0.16;
  } else if (arch === 'candy_titan') {
    // Bouncy heavyweight swagger holding peppermint warhammer high
    tRigY += Math.abs(Math.sin(timeSec * 3.6)) * 0.08;
    tTorsoZ = Math.sin(timeSec * 1.8) * 0.07;
    tLArmX = -0.45 + Math.sin(timeSec * 3.6) * 0.14;
    tLArmZ = 0.34;
    tRArmX = -0.95 + breath * 0.08;
    tRArmZ = -0.26;
    tHeadZ = Math.sin(timeSec * 3.6) * 0.08;
  } else if (arch === 'press_juggernaut') {
    // Hydraulic mechanical pump + scanner head turn
    tPistonY = Math.sin(timeSec * 5.2) * 0.11;
    tTorsoX = 0.06;
    tLArmX = -0.32 + Math.sin(timeSec * 2.6) * 0.06;
    tLArmZ = 0.24;
    tRArmX = -0.26;
    tRArmZ = -0.28;
    tHeadY = Math.sin(timeSec * 1.7) * 0.24;
  } else if (arch === 'sludge_drudge') {
    // Toxic mutant asymmetric wobble
    tTorsoZ = 0.10 + Math.sin(timeSec * 2.2) * 0.09;
    tHeadZ = -0.14 + Math.cos(timeSec * 3.1) * 0.11;
    tLArmX = -0.34 + Math.sin(timeSec * 2.5) * 0.16;
    tLArmZ = 0.36;
    tRArmX = 0.10 + Math.cos(timeSec * 2.5) * 0.14;
    tRArmZ = -0.30;
  } else if (arch === 'cryo_emperor') {
    tTorsoX = 0.12 + breath * 0.05;
    tHeadY = Math.sin(timeSec * 1.2) * 0.14;
    tLArmX = -0.25;
    tLArmZ = 0.38 + breath * 0.08;
    tRArmX = -0.25;
    tRArmZ = -0.38 - breath * 0.08;
    tWingY = Math.sin(timeSec * 2.6) * 0.32 + 0.12;
    tWingZ = Math.cos(timeSec * 2.6) * 0.12;
  } else if (arch === 'necro_specter') {
    // Eerie hovering tilt, left lantern swinging, right scythe poised
    tTorsoZ = Math.sin(timeSec * 1.7) * 0.11;
    tHeadZ = -Math.sin(timeSec * 1.7) * 0.14;
    tLArmX = -0.78 + Math.sin(timeSec * 2.6) * 0.14;
    tLArmZ = 0.22;
    tRArmX = -0.42 + breath * 0.08;
    tRArmZ = -0.48;
  } else if (arch === 'nexus_overlord') {
    // Cyber-samurai hover poise, odachi guard
    tTorsoX = 0.14;
    tTorsoY = 0.20;
    tHeadY = -0.18;
    tLArmX = -0.52;
    tLArmY = -0.35;
    tLArmZ = 0.34;
    tRArmX = 0.18;
    tRArmY = 0.35;
    tRArmZ = -0.46;
    tWingY = 0.14 + Math.sin(timeSec * 6.5) * 0.10;
  } else {
    // baron_dronex — imperial scepter held high
    tTorsoX = -0.05 + breath * 0.03;
    tLArmX = -0.22;
    tLArmZ = 0.32;
    tRArmX = -0.82 + breath * 0.08;
    tRArmZ = -0.32;
    tHeadY = Math.sin(timeSec * 1.1) * 0.22;
    tTailX = 0.22 + Math.sin(timeSec * 2.8) * 0.14;
  }

  // Walking / Aggressive Pursuit Gait
  if (isMoving && !isWindup && !isExec && !isRecover) {
    a.walkPhase += dt * (arch === 'candy_titan' ? 7.8 : arch === 'press_juggernaut' ? 5.6 : 6.6);
    if (refs.isFloating) {
      // Forward predatory glide banking
      tTorsoX += 0.24;
      tHeadX -= 0.16;
      tWingY = Math.sin(timeSec * 6.5) * 0.30 - 0.18;
      tLArmX += 0.28;
      tRArmX += 0.24;
      tLLegX = 0.36 + Math.sin(timeSec * 4) * 0.10;
      tRLegX = 0.42 + Math.cos(timeSec * 4) * 0.10;
      tTailX += 0.28;
    } else {
      // Weighty colossus stomp march with hip & shoulder counter-torque
      const step = Math.sin(a.walkPhase);
      const lift = Math.abs(step);
      tRigY += lift * 0.24;
      tRigRotZ = step * 0.045;
      tLLegX = step * 0.62;
      tRLegX = -step * 0.62;
      tLLegZ = -0.06;
      tRLegZ = 0.06;
      tTorsoX += 0.12 + lift * 0.05;
      tTorsoY += -step * 0.16;
      tTorsoZ += step * 0.08;
      tLArmX += -step * 0.44;
      tRArmX += step * 0.40;
      tHeadY += step * 0.10;
      tPistonY = Math.sin(a.walkPhase * 2) * 0.14;
    }
  }

  const stateProgress =
    boss.attackDuration > 0 ? Math.min(1, Math.max(0, 1 - boss.attackTimer / boss.attackDuration)) : 0;

  // ── 3. Spawn Drop-In Arrival Choreography (overrides movement during first 0.92s) ──
  if (isSpawning) {
    blendLambda = 24;
    if (spawnT < 0.46) {
      const f = spawnT / 0.46;
      tRigY = refs.baseY + (1 - f * f) * 12.8;
      tTorsoX = -0.22;
      tLArmX = -2.05;
      tLArmZ = 0.65;
      tRArmX = -2.05;
      tRArmZ = -0.65;
      tWingY = 0.72;
      tJawX = 0.72;
      tLLegX = -0.45;
      tRLegX = -0.45;
    } else if (spawnT < 0.72) {
      // Heavy ground compression squat + impact arm slam
      const sq = Math.sin(((spawnT - 0.46) / 0.26) * Math.PI);
      tRigY = refs.baseY - sq * 0.55;
      tTorsoX = 0.52 * sq;
      tHeadX = -0.35 * sq;
      tJawX = 0.76 * sq;
      tLArmX = 0.35 * sq;
      tLArmZ = 1.15 * sq;
      tRArmX = 0.35 * sq;
      tRArmZ = -1.15 * sq;
      tLLegZ = -0.24 * sq;
      tRLegZ = 0.24 * sq;
      tWingY = 0.85 * sq;
    } else {
      // Rising roar to battle height
      const rise = (spawnT - 0.72) / 0.28;
      tHeadX = -0.42 * (1 - rise);
      tJawX = 0.72 * (1 - rise * 0.6);
      tLArmZ = 0.9 * (1 - rise) + 0.25;
      tRArmZ = -0.9 * (1 - rise) - 0.25;
    }
  } else if (isWindup) {
    // ── 4. High-Amplitude Windup Telegraph Animations (All 16 Attack Kinds!) ──
    blendLambda = 15;
    const crouch = Math.sin(stateProgress * Math.PI * 0.5);
    tRigY -= crouch * 0.42;
    tRigRotZ = Math.sin(timeSec * 46) * 0.042;
    tTorsoX = -0.32 * crouch;
    tLArmX = -1.95 * crouch;
    tRArmX = -1.95 * crouch;
    tJawX = 0.64 * crouch;
    tWingY = 0.62 * crouch + Math.sin(timeSec * 22) * 0.14;

    if (boss.attackKind === 'dash_charge') {
      tTorsoX = 0.56 * crouch;
      tHeadX = -0.38 * crouch;
      tLArmX = 0.92 * crouch;
      tRArmX = 0.92 * crouch;
      tLArmZ = 0.45 * crouch;
      tRArmZ = -0.45 * crouch;
      tLLegX = -0.55 * crouch;
      tRLegX = 0.45 * crouch;
    } else if (boss.attackKind === 'sweep_slash' || boss.attackKind === 'spectral_blink_reap') {
      tTorsoY = -1.28 * crouch;
      tTorsoX = 0.18 * crouch;
      tRArmX = -0.75 * crouch;
      tRArmZ = -1.35 * crouch;
      tLArmX = -0.45 * crouch;
      tLArmZ = 0.65 * crouch;
      if (boss.attackKind === 'spectral_blink_reap') {
        tRigScale = refs.baseScale * (1 - crouch * 0.44);
        tRigY += crouch * 0.45;
      }
    } else if (boss.attackKind === 'radial_shockwave') {
      // Cross arms tightly over chest, hunch inward before supernova burst
      tTorsoX = 0.36 * crouch;
      tHeadX = 0.32 * crouch;
      tLArmX = -0.85 * crouch;
      tLArmY = -0.75 * crouch;
      tRArmX = -0.85 * crouch;
      tRArmY = 0.75 * crouch;
      tRigScale = refs.baseScale * (1 - crouch * 0.10);
    } else if (boss.attackKind === 'donut_nova' || boss.attackKind === 'solar_cross_beam') {
      tRigY += crouch * 1.35;
      tTorsoX = -0.24 * crouch;
      tLArmX = -0.6 * crouch;
      tLArmZ = 1.25 * crouch;
      tRArmX = -0.6 * crouch;
      tRArmZ = -1.25 * crouch;
    } else if (boss.attackKind === 'whirlwind_spin') {
      tTorsoX = 0.25 * crouch;
      tTorsoY = -0.85 * crouch;
      tLArmZ = 1.42 * crouch;
      tRArmZ = -1.42 * crouch;
    } else if (boss.attackKind === 'cone_breath') {
      tTorsoX = -0.54 * crouch;
      tHeadX = -0.58 * crouch;
      tJawX = 0.85 * crouch;
      tLArmZ = 1.15 * crouch;
      tRArmZ = -1.15 * crouch;
      tWingY = 0.78 * crouch;
    } else if (boss.attackKind === 'piston_quake_line') {
      tTorsoY = -0.65 * crouch;
      tLArmX = -2.55 * crouch;
      tRArmX = 0.42 * crouch;
      tPistonY = 0.18 * crouch;
    } else if (boss.attackKind === 'trident_lances') {
      tTorsoX = -0.18 * crouch;
      tLArmX = -1.1 * crouch;
      tLArmY = 0.55 * crouch;
      tLArmZ = 0.9 * crouch;
      tRArmX = -1.1 * crouch;
      tRArmY = -0.55 * crouch;
      tRArmZ = -0.9 * crouch;
    } else if (boss.attackKind === 'vine_snare' || boss.attackKind === 'magma_eruption') {
      tTorsoX = 0.58 * crouch;
      tLArmX = 0.82 * crouch;
      tRArmX = 0.82 * crouch;
      tHeadX = -0.25 * crouch;
    } else if (boss.attackKind === 'acid_rain_pools' || boss.attackKind === 'orbital_starfall') {
      tTorsoX = -0.42 * crouch;
      tHeadX = -0.52 * crouch;
      tLArmX = -2.35 * crouch;
      tRArmX = -2.35 * crouch;
      tLArmZ = 0.45 * crouch;
      tRArmZ = -0.45 * crouch;
    } else if (boss.attackKind === 'meteor_stomp') {
      tRigY += crouch * 0.95;
      tLArmX = -2.3 * crouch;
      tRArmX = -2.3 * crouch;
    }
  } else if (isExec) {
    // ── 5. Explosive Executing Strike Animations ─────────────────────────────
    blendLambda = 24;
    if (boss.attackKind === 'slam' || boss.attackKind === 'meteor_stomp') {
      const arc = Math.sin(stateProgress * Math.PI);
      const peak = boss.attackKind === 'meteor_stomp' ? 5.2 : 3.6;
      const slamImpact = stateProgress > 0.72 ? Math.sin(((stateProgress - 0.72) / 0.28) * Math.PI) : 0;
      tRigY = refs.baseY + arc * peak - slamImpact * 0.58;
      tTorsoX = -0.35 + Math.min(1, stateProgress * 1.45) * 1.15;
      tLArmX = -2.4 + Math.min(1, stateProgress * 1.35) * 3.35;
      tRArmX = -2.4 + Math.min(1, stateProgress * 1.35) * 3.35;
      tWingY = 0.85 * arc;
      tJawX = 0.82;
      tRigScale = refs.baseScale * (1 + slamImpact * 0.14);
    } else if (boss.attackKind === 'dash_charge') {
      tTorsoX = 0.64;
      tHeadX = -0.42;
      tLArmX = 1.05;
      tRArmX = 1.05;
      tJawX = 0.65;
      const stride = Math.sin(timeSec * 28);
      tLLegX = stride * 0.88;
      tRLegX = -stride * 0.88;
      tWingY = -0.45 + Math.sin(timeSec * 24) * 0.18;
    } else if (boss.attackKind === 'sweep_slash' || boss.attackKind === 'spectral_blink_reap') {
      const swing = Math.sin(Math.min(1, stateProgress * 1.25) * Math.PI * 0.68);
      tTorsoY = -1.25 + swing * 2.65;
      tTorsoX = 0.26;
      tRArmX = -0.55;
      tRArmZ = -1.45 + swing * 2.35;
      tLArmX = -0.35;
      tLArmZ = 0.95;
      tJawX = 0.72;
      if (boss.attackKind === 'spectral_blink_reap') {
        tRigScale = refs.baseScale * (1.22 - stateProgress * 0.22);
      }
    } else if (boss.attackKind === 'whirlwind_spin') {
      blendLambda = 30;
      a.spinAngle += dt * 26.0;
      tTorsoX = 0.22;
      tLArmZ = 1.52;
      tRArmZ = -1.52;
      tLArmX = -0.32;
      tRArmX = -0.32;
      tWingY = 0.45;
      tJawX = 0.68;
    } else if (boss.attackKind === 'cone_breath') {
      tTorsoX = 0.44 + Math.sin(timeSec * 38) * 0.04;
      tHeadX = 0.16 + Math.sin(timeSec * 42) * 0.06;
      tJawX = 0.82 + Math.sin(timeSec * 34) * 0.18;
      tLArmZ = 1.28;
      tRArmZ = -1.28;
      tWingY = 0.65 + Math.sin(timeSec * 18) * 0.22;
    } else if (boss.attackKind === 'piston_quake_line') {
      const smash = Math.min(1, stateProgress * 2.6);
      tTorsoX = 0.72 * smash;
      tTorsoY = 0.48 * smash;
      tLArmX = -2.4 + smash * 3.2;
      tPistonY = -0.26 * smash;
      tRigY -= Math.sin(smash * Math.PI) * 0.52;
      tRigScale = refs.baseScale * (1 + Math.sin(smash * Math.PI) * 0.10);
    } else if (boss.attackKind === 'trident_lances' || boss.attackKind === 'solar_cross_beam') {
      tTorsoX = -0.20 + Math.sin(timeSec * 40) * 0.04;
      tHeadX = -0.18;
      tLArmX = -1.35;
      tRArmX = -1.35;
      tLArmZ = 1.38;
      tRArmZ = -1.38;
      tJawX = 0.68;
      if (boss.attackKind === 'solar_cross_beam') {
        tRigY += 0.95;
      }
    } else if (boss.attackKind === 'vine_snare' || boss.attackKind === 'magma_eruption') {
      const slamT = Math.min(1, stateProgress * 2.2);
      tTorsoX = 0.75 * slamT;
      tLArmX = -1.6 + slamT * 2.3;
      tRArmX = -1.6 + slamT * 2.3;
      tRigY -= Math.sin(slamT * Math.PI) * 0.42;
      tJawX = 0.72;
    } else if (boss.attackKind === 'acid_rain_pools' || boss.attackKind === 'orbital_starfall') {
      const heave = Math.sin(stateProgress * Math.PI);
      tHeadX = -0.62 * heave;
      tTorsoX = -0.38 * heave;
      tLArmX = -2.3 * heave;
      tRArmX = -2.3 * heave;
      tJawX = 0.78 * heave;
    } else if (boss.attackKind === 'radial_shockwave' || boss.attackKind === 'donut_nova') {
      const burst = Math.sin(stateProgress * Math.PI);
      tTorsoX = -0.34 * burst;
      tHeadX = -0.45 * burst;
      tLArmX = -0.3;
      tRArmX = -0.3;
      tLArmZ = 1.52;
      tRArmZ = -1.52;
      tWingY = 0.88 * burst;
      tJawX = 0.84;
      tRigScale = refs.baseScale * (1 + burst * 0.20);
      if (boss.attackKind === 'donut_nova') {
        tRigY += (1 - stateProgress) * 1.1;
      }
    }
  } else if (isRecover) {
    // ── 6. Vulnerable Panting Exhaustion Posture ─────────────────────────────
    blendLambda = 8.5;
    const pant = Math.sin(timeSec * 9.5);
    tRigY -= 0.28 - pant * 0.04;
    tTorsoX = 0.36 + pant * 0.06;
    tHeadX = 0.34 + pant * 0.07;
    tJawX = 0.26 + Math.max(0, pant) * 0.16;
    tLArmX = 0.42;
    tRArmX = 0.42;
    tLArmZ = 0.28;
    tRArmZ = -0.28;
    tWingY = -0.35 + pant * 0.08;
    tLLegZ = -0.10;
    tRLegZ = 0.10;
  }

  // Smoothly unwind spinAngle when not spinning
  if (!(isExec && boss.attackKind === 'whirlwind_spin')) {
    a.spinAngle = a.spinAngle % (Math.PI * 2);
    if (a.spinAngle > Math.PI) a.spinAngle -= Math.PI * 2;
    a.spinAngle = THREE.MathUtils.damp(a.spinAngle, 0, 14, dt);
  }

  // ── 7. Apply Hit-Stagger Recoil Impulse on Top of Target Pose ────────────────
  if (a.hitRecoil > 0.01) {
    tTorsoX -= a.hitRecoil * 0.28;
    tTorsoZ += Math.sin(timeSec * 55) * 0.16 * a.hitRecoil;
    tHeadX -= a.hitRecoil * 0.46;
    tJawX = Math.max(tJawX, a.hitRecoil * 0.65);
    tLArmZ += a.hitRecoil * 0.42;
    tRArmZ -= a.hitRecoil * 0.42;
  }

  // ── 8. Exponentially Damp Every Joint for Weighty, Fluid Motion ──────────────
  a.rigY = THREE.MathUtils.damp(a.rigY, tRigY, blendLambda, dt);
  a.rigScale = THREE.MathUtils.damp(a.rigScale, tRigScale, blendLambda, dt);
  a.rigRotX = THREE.MathUtils.damp(a.rigRotX, tRigRotX, blendLambda, dt);
  a.rigRotZ = THREE.MathUtils.damp(a.rigRotZ, tRigRotZ, blendLambda, dt);
  a.torsoRotX = THREE.MathUtils.damp(a.torsoRotX, tTorsoX, blendLambda, dt);
  a.torsoRotY = THREE.MathUtils.damp(a.torsoRotY, tTorsoY, blendLambda, dt);
  a.torsoRotZ = THREE.MathUtils.damp(a.torsoRotZ, tTorsoZ, blendLambda, dt);
  a.headRotX = THREE.MathUtils.damp(a.headRotX, tHeadX, blendLambda, dt);
  a.headRotY = THREE.MathUtils.damp(a.headRotY, tHeadY, blendLambda, dt);
  a.headRotZ = THREE.MathUtils.damp(a.headRotZ, tHeadZ, blendLambda, dt);
  a.jawRotX = THREE.MathUtils.damp(a.jawRotX, tJawX, 18, dt);
  a.lArmRotX = THREE.MathUtils.damp(a.lArmRotX, tLArmX, blendLambda, dt);
  a.lArmRotY = THREE.MathUtils.damp(a.lArmRotY, tLArmY, blendLambda, dt);
  a.lArmRotZ = THREE.MathUtils.damp(a.lArmRotZ, tLArmZ, blendLambda, dt);
  a.rArmRotX = THREE.MathUtils.damp(a.rArmRotX, tRArmX, blendLambda, dt);
  a.rArmRotY = THREE.MathUtils.damp(a.rArmRotY, tRArmY, blendLambda, dt);
  a.rArmRotZ = THREE.MathUtils.damp(a.rArmRotZ, tRArmZ, blendLambda, dt);
  a.lLegRotX = THREE.MathUtils.damp(a.lLegRotX, tLLegX, blendLambda, dt);
  a.lLegRotZ = THREE.MathUtils.damp(a.lLegRotZ, tLLegZ, blendLambda, dt);
  a.rLegRotX = THREE.MathUtils.damp(a.rLegRotX, tRLegX, blendLambda, dt);
  a.rLegRotZ = THREE.MathUtils.damp(a.rLegRotZ, tRLegZ, blendLambda, dt);
  a.wingRotY = THREE.MathUtils.damp(a.wingRotY, tWingY, blendLambda, dt);
  a.wingRotZ = THREE.MathUtils.damp(a.wingRotZ, tWingZ, blendLambda, dt);
  a.tailRotX = THREE.MathUtils.damp(a.tailRotX, tTailX, blendLambda, dt);
  a.tailRotY = THREE.MathUtils.damp(a.tailRotY, tTailY, blendLambda, dt);
  a.pistonY = THREE.MathUtils.damp(a.pistonY, tPistonY, 18, dt);

  rig.position.y = a.rigY;
  rig.scale.setScalar(a.rigScale);
  rig.rotation.set(a.rigRotX, a.spinAngle, a.rigRotZ);
  torso.position.y = 0.72 + breath * 0.04;
  torso.rotation.set(a.torsoRotX, a.torsoRotY, a.torsoRotZ);
  head.rotation.set(a.headRotX, a.headRotY, a.headRotZ);
  if (jaw) jaw.rotation.x = a.jawRotX;
  leftArm.rotation.set(a.lArmRotX, a.lArmRotY, a.lArmRotZ);
  rightArm.rotation.set(a.rArmRotX, a.rArmRotY, a.rArmRotZ);
  leftLeg.rotation.set(a.lLegRotX, 0, a.lLegRotZ);
  rightLeg.rotation.set(a.rLegRotX, 0, a.rLegRotZ);
  if (leftWing && rightWing) {
    leftWing.rotation.y = a.wingRotY;
    leftWing.rotation.z = a.wingRotZ;
    rightWing.rotation.y = -a.wingRotY;
    rightWing.rotation.z = -a.wingRotZ;
  }
  if (tail) {
    tail.rotation.x = a.tailRotX;
    tail.rotation.y = a.tailRotY;
  }
  if (refs.pistonHead) {
    refs.pistonHead.position.y = a.pistonY;
  }

  // Orbiters (Sludge bubbles, Cryo ice shards, Dronex scepter)
  for (let i = 0; i < refs.orbiters.length; i++) {
    const orb = refs.orbiters[i];
    if (arch === 'baron_dronex') {
      const spinRate = isExec ? 9.5 : isWindup ? 6.2 : 2.4;
      orb.rotation.y = timeSec * spinRate;
      orb.rotation.z = timeSec * spinRate * 0.65;
      continue;
    }
    const orbitRadius = isWindup ? 0.56 : isExec ? 1.02 : 0.78;
    const orbitSpeed = isExec ? 6.8 : isWindup ? 5.2 : 2.2;
    const ang = timeSec * orbitSpeed + (i / refs.orbiters.length) * Math.PI * 2;
    orb.position.set(
      Math.cos(ang) * orbitRadius,
      0.16 + Math.sin(ang * 2 + i) * 0.16,
      Math.sin(ang) * orbitRadius
    );
    orb.rotation.y = -ang;
    orb.rotation.x = Math.sin(ang) * 0.35;
  }

  refs.bossLight.position.y = Math.max(1.2, 2.35 + a.rigY - refs.baseY);

  // Ground Arcane Sigil & Radial Floor Glow
  refs.auraRing.rotation.z = timeSec * (isWindup ? 4.8 : isExec ? 6.8 : 0.95);
  refs.auraMat.opacity = isExec ? 0.95 : isWindup ? 0.88 : isRecover ? 0.36 : 0.64 + Math.sin(timeSec * 3.6) * 0.12;
  const auraScale = isExec ? 1.24 : isWindup ? 1.14 + Math.sin(timeSec * 20) * 0.10 : 1.0;
  refs.auraRing.scale.setScalar(auraScale);
  refs.auraGlowDisc.scale.setScalar(auraScale * 1.06);
  refs.auraGlowMat.opacity = isExec ? 0.68 : isWindup ? 0.56 + Math.sin(timeSec * 20) * 0.10 : isRecover ? 0.22 : 0.38 + Math.sin(timeSec * 3.2) * 0.08;

  if (isWindup) {
    refs.telegraphOrb.visible = true;
    refs.telegraphOrb.rotation.y = timeSec * 7.8;
    refs.telegraphOrb.scale.setScalar(0.82 + Math.sin(timeSec * 22) * 0.28);
    refs.telegraphMat.opacity = 0.92;
  } else {
    refs.telegraphOrb.visible = false;
  }

  if (isFlashing) {
    refs.wasHitFlashing = true;
    for (let i = 0; i < refs.flashMeshes.length; i++) {
      refs.flashMeshes[i].color.setHex(0xffffff);
      refs.flashMeshes[i].emissive.setHex(0xffffff);
      refs.flashMeshes[i].emissiveIntensity = 1.75;
    }
  } else if (refs.wasHitFlashing) {
    refs.wasHitFlashing = false;
    for (let i = 0; i < refs.flashMeshes.length; i++) {
      refs.flashMeshes[i].color.setHex(refs.origColors[i]);
      refs.flashMeshes[i].emissive.setHex(refs.origEmissives[i].hex);
      refs.flashMeshes[i].emissiveIntensity = refs.origEmissives[i].intensity;
    }
  }
}
