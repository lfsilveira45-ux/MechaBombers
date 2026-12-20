import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createStylizedMaterial } from '../stylizedLighting';
import { createTexture, createLinearDataTexture } from './backgroundTextureUtils';

type SharedZombieGeomCache = {
  thighGeom: THREE.BufferGeometry;
  shinClothedGeom: THREE.BufferGeometry;
  exposedCalfGeom: THREE.BufferGeometry;
  upperArmGeom: THREE.BufferGeometry;
  forearmGeom: THREE.BufferGeometry;
  elbowJointGeom: THREE.BufferGeometry;
  palmGeom: THREE.BufferGeometry;
  fingerSegGeom: THREE.BufferGeometry;
  fingerTipGeom: THREE.BufferGeometry;
  footGeom: THREE.BufferGeometry;
  pelvisGeom: THREE.BufferGeometry;
  tatterGeom: THREE.BufferGeometry;
  torsoFullGeom: THREE.BufferGeometry;
  torsoGutGeom: THREE.BufferGeometry;
  sleeveCuffGeom: THREE.BufferGeometry;
  stumpFleshGeom: THREE.BufferGeometry;
  humerusBoneGeom: THREE.BufferGeometry;
  skullGeom: THREE.BufferGeometry;
  jawGeom: THREE.BufferGeometry;
  toothGeom: THREE.BufferGeometry;
  neckGeom: THREE.BufferGeometry;
  ribL1: THREE.BufferGeometry;
  ribR1: THREE.BufferGeometry;
  ribL2: THREE.BufferGeometry;
  ribR2: THREE.BufferGeometry;
  gutGeom: THREE.BufferGeometry;
  heartGeom: THREE.BufferGeometry;
  lungGeom: THREE.BufferGeometry;
  eyeGeom: THREE.BufferGeometry;
  socketDiscGeom: THREE.BufferGeometry;
  vertebraGeom: THREE.BufferGeometry;
  shinBoneGeom: THREE.BufferGeometry;
  forearmBoneGeom: THREE.BufferGeometry;
  hairStrandGeom: THREE.BufferGeometry;
  contactShadowGeom: THREE.BufferGeometry;
};

let sharedZombieGeoms: SharedZombieGeomCache | null = null;

function getSharedZombieGeoms(): SharedZombieGeomCache {
  if (sharedZombieGeoms) return sharedZombieGeoms;

  const makeLimbLathe = (rBot: number, rMid: number, rTop: number, len: number, segs = 12) => {
    const pts = [
      new THREE.Vector2(0.001, -len),
      new THREE.Vector2(rBot, -len * 0.96),
      new THREE.Vector2(rBot * 1.12, -len * 0.72),
      new THREE.Vector2(rMid, -len * 0.42),
      new THREE.Vector2(rTop * 0.96, -len * 0.14),
      new THREE.Vector2(rTop, -len * 0.02),
      new THREE.Vector2(0.001, 0),
    ];
    const g = new THREE.LatheGeometry(pts, segs);
    g.computeVertexNormals();
    return g;
  };

  const thighGeom = makeLimbLathe(0.088, 0.118, 0.132, THIGH_LEN, 12);
  const shinClothedGeom = makeLimbLathe(0.068, 0.095, 0.092, SHIN_LEN, 12);
  const exposedCalfGeom = makeLimbLathe(0.042, 0.072, 0.068, SHIN_LEN - 0.02, 10);

  const upperArmGeom = makeLimbLathe(0.056, 0.072, 0.086, 0.29, 10);
  const forearmGeom = makeLimbLathe(0.042, 0.056, 0.058, 0.27, 10);
  const elbowJointGeom = new THREE.SphereGeometry(0.052, 8, 8);
  const palmShape = new THREE.Shape();
  palmShape.moveTo(-0.042, 0);
  palmShape.quadraticCurveTo(-0.052, -0.05, -0.042, -0.095);
  palmShape.quadraticCurveTo(0, -0.115, 0.042, -0.095);
  palmShape.quadraticCurveTo(0.052, -0.05, 0.042, 0);
  palmShape.closePath();
  const palmGeom = new THREE.ExtrudeGeometry(palmShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelThickness: 0.012,
    bevelSize: 0.01,
  });
  palmGeom.translate(0, 0, -0.012);
  palmGeom.computeVertexNormals();
  const fingerSegGeom = makeLimbLathe(0.011, 0.015, 0.017, 0.075, 6);
  const fingerTipGeom = makeLimbLathe(0.005, 0.010, 0.012, 0.055, 6);

  const footShape = new THREE.Shape();
  footShape.moveTo(-0.065, -0.09);
  footShape.quadraticCurveTo(0, -0.13, 0.065, -0.09);
  footShape.quadraticCurveTo(0.078, 0.04, 0.062, 0.15);
  footShape.quadraticCurveTo(0, 0.21, -0.062, 0.15);
  footShape.quadraticCurveTo(-0.078, 0.04, -0.065, -0.09);
  const footGeom = new THREE.ExtrudeGeometry(footShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelThickness: 0.028,
    bevelSize: 0.022,
  });
  footGeom.rotateX(Math.PI / 2);
  footGeom.translate(0, ANKLE_SOLE_OFFSET, 0.02);
  footGeom.computeVertexNormals();

  const pelvisPts = [
    new THREE.Vector2(0.001, -0.09),
    new THREE.Vector2(0.18, -0.08),
    new THREE.Vector2(0.24, 0.02),
    new THREE.Vector2(0.22, 0.11),
    new THREE.Vector2(0.001, 0.12),
  ];
  const pelvisGeom = new THREE.LatheGeometry(pelvisPts, 14);
  pelvisGeom.scale(1.08, 1.0, 0.78);
  pelvisGeom.computeVertexNormals();

  const tatterShape = new THREE.Shape();
  tatterShape.moveTo(-0.22, 0);
  tatterShape.lineTo(0.22, 0);
  tatterShape.lineTo(0.26, -0.28);
  tatterShape.lineTo(0.14, -0.19);
  tatterShape.lineTo(0.03, -0.34);
  tatterShape.lineTo(-0.09, -0.22);
  tatterShape.lineTo(-0.23, -0.31);
  tatterShape.closePath();
  const tatterGeom = new THREE.ExtrudeGeometry(tatterShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelThickness: 0.008,
    bevelSize: 0.008,
  });
  tatterGeom.computeVertexNormals();

  const buildCarvedTorsoGeom = (cavityStyle: 'full' | 'gut_spill') => {
    const torsoPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.19, 0.02),
      new THREE.Vector2(0.21, 0.14),
      new THREE.Vector2(0.26, 0.30),
      new THREE.Vector2(0.31, 0.44),
      new THREE.Vector2(0.27, 0.54),
      new THREE.Vector2(0.13, 0.59),
      new THREE.Vector2(0.001, 0.60),
    ];
    const g = new THREE.LatheGeometry(torsoPts, 20);
    const tAttr = g.attributes.position as THREE.BufferAttribute;
    const minY = cavityStyle === 'full' ? 0.09 : 0.05;
    const maxY = cavityStyle === 'full' ? 0.47 : 0.34;
    for (let i = 0; i < tAttr.count; i++) {
      let x = tAttr.getX(i);
      const y = tAttr.getY(i);
      let z = tAttr.getZ(i);

      z *= 0.72;
      const hunch = Math.sin(THREE.MathUtils.clamp(y / 0.60, 0, 1) * Math.PI) * 0.055;
      z += hunch * 0.35;

      if (z > 0.04 && y > minY && y < maxY && Math.abs(x) < 0.20) {
        const fx = 1.0 - Math.abs(x) / 0.20;
        const fy = Math.sin(((y - minY) / (maxY - minY)) * Math.PI);
        z -= fx * fy * 0.16;
      }
      if (y > 0.40) x *= 1.06;
      tAttr.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    return g;
  };
  const torsoFullGeom = buildCarvedTorsoGeom('full');
  const torsoGutGeom = buildCarvedTorsoGeom('gut_spill');

  const sleeveCuffPts = [
    new THREE.Vector2(0.08, 0.0),
    new THREE.Vector2(0.125, -0.02),
    new THREE.Vector2(0.11, -0.10),
    new THREE.Vector2(0.135, -0.16),
    new THREE.Vector2(0.085, -0.15),
  ];
  const sleeveCuffGeom = new THREE.LatheGeometry(sleeveCuffPts, 12);
  sleeveCuffGeom.computeVertexNormals();

  const stumpFleshGeom = new THREE.SphereGeometry(0.088, 12, 10);
  stumpFleshGeom.scale(1.0, 1.15, 0.95);

  const humerusBonePts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.032, 0.0),
    new THREE.Vector2(0.026, 0.07),
    new THREE.Vector2(0.036, 0.10),
    new THREE.Vector2(0.018, 0.125),
    new THREE.Vector2(0.001, 0.115),
  ];
  const humerusBoneGeom = new THREE.LatheGeometry(humerusBonePts, 10);
  humerusBoneGeom.computeVertexNormals();

  const skullGeom = new THREE.SphereGeometry(0.20, 20, 16);
  const sAttr = skullGeom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sAttr.count; i++) {
    let x = sAttr.getX(i);
    let y = sAttr.getY(i);
    let z = sAttr.getZ(i);
    y *= 1.14;
    if (z < 0) z *= 1.12;
    if (y < -0.02 && z > 0) {
      const cheekMask =
        Math.exp(-Math.pow((Math.abs(x) - 0.10) / 0.055, 2)) *
        Math.exp(-Math.pow((y + 0.07) / 0.05, 2));
      x *= 1.0 - cheekMask * 0.22;
      z -= cheekMask * 0.032;
    }
    if (z > 0.08 && y > 0.02 && y < 0.09) {
      z += 0.026 * Math.cos(Math.min(1, Math.abs(x) / 0.14) * Math.PI * 0.5);
    }
    if (z > 0.07 && y > -0.03 && y < 0.04 && Math.abs(x) > 0.03 && Math.abs(x) < 0.13) {
      const dEye = Math.hypot((Math.abs(x) - 0.075) / 0.045, (y - 0.005) / 0.035);
      if (dEye < 1.0) z -= (1.0 - dEye) * 0.048;
    }
    sAttr.setXYZ(i, x, y, z);
  }
  skullGeom.computeVertexNormals();

  const jawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.11, 0.02, 0.01),
    new THREE.Vector3(-0.08, -0.06, 0.11),
    new THREE.Vector3(0, -0.08, 0.16),
    new THREE.Vector3(0.08, -0.06, 0.11),
    new THREE.Vector3(0.11, 0.02, 0.01),
  ]);
  const jawGeom = new THREE.TubeGeometry(jawCurve, 12, 0.038, 8, false);
  const toothGeom = new THREE.ConeGeometry(0.012, 0.034, 5);

  const neckPts = [
    new THREE.Vector2(0.001, -0.02),
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.078, 0.08),
    new THREE.Vector2(0.084, 0.16),
    new THREE.Vector2(0.001, 0.17),
  ];
  const neckGeom = new THREE.LatheGeometry(neckPts, 10);
  neckGeom.computeVertexNormals();

  const makeRibGeom = (side: number, widthR: number, depthR: number) => {
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.04, 0.02, -depthR * 0.85),
      new THREE.Vector3(side * widthR, 0.0, -depthR * 0.15),
      new THREE.Vector3(side * widthR * 0.85, -0.02, depthR * 0.72),
      new THREE.Vector3(side * 0.08, -0.03, depthR * 0.92),
    ]);
    return new THREE.TubeGeometry(ribCurve, 10, 0.017, 6, false);
  };
  const ribL1 = makeRibGeom(-1, 0.21, 0.17);
  const ribR1 = makeRibGeom(1, 0.21, 0.17);
  const ribL2 = makeRibGeom(-1, 0.19, 0.16);
  const ribR2 = makeRibGeom(1, 0.19, 0.16);

  const gutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.16, 0.08),
    new THREE.Vector3(0.06, 0.14, 0.14),
    new THREE.Vector3(0.11, 0.09, 0.16),
    new THREE.Vector3(-0.04, 0.06, 0.18),
    new THREE.Vector3(-0.10, 0.01, 0.15),
    new THREE.Vector3(0.04, -0.04, 0.17),
    new THREE.Vector3(0.08, -0.10, 0.14),
    new THREE.Vector3(0.01, -0.14, 0.11),
  ]);
  const gutGeom = new THREE.TubeGeometry(gutCurve, 28, 0.034, 8, false);

  const heartGeom = new THREE.SphereGeometry(0.068, 12, 10);
  heartGeom.scale(0.92, 1.24, 0.88);
  const lungGeom = new THREE.SphereGeometry(0.066, 10, 8);
  lungGeom.scale(0.82, 1.35, 0.78);
  const eyeGeom = new THREE.SphereGeometry(0.024, 8, 8);
  const socketDiscGeom = new THREE.SphereGeometry(0.034, 8, 8);
  socketDiscGeom.scale(1.1, 0.9, 0.55);
  const vertebraGeom = new THREE.CylinderGeometry(0.032, 0.034, 0.036, 7);
  const shinBoneGeom = new THREE.CylinderGeometry(0.022, 0.018, 0.34, 7);
  const forearmBoneGeom = new THREE.CylinderGeometry(0.016, 0.014, 0.24, 7);
  const hairStrandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.03, -0.05, -0.06),
    new THREE.Vector3(0.05, -0.14, -0.09),
  ]);
  const hairStrandGeom = new THREE.TubeGeometry(hairStrandCurve, 5, 0.018, 5, false);
  const contactShadowGeom = new THREE.CircleGeometry(0.42, 16);
  contactShadowGeom.rotateX(-Math.PI / 2);

  sharedZombieGeoms = {
    thighGeom,
    shinClothedGeom,
    exposedCalfGeom,
    upperArmGeom,
    forearmGeom,
    elbowJointGeom,
    palmGeom,
    fingerSegGeom,
    fingerTipGeom,
    footGeom,
    pelvisGeom,
    tatterGeom,
    torsoFullGeom,
    torsoGutGeom,
    sleeveCuffGeom,
    stumpFleshGeom,
    humerusBoneGeom,
    skullGeom,
    jawGeom,
    toothGeom,
    neckGeom,
    ribL1,
    ribR1,
    ribL2,
    ribR2,
    gutGeom,
    heartGeom,
    lungGeom,
    eyeGeom,
    socketDiscGeom,
    vertebraGeom,
    shinBoneGeom,
    forearmBoneGeom,
    hairStrandGeom,
    contactShadowGeom,
  };
  Object.values(sharedZombieGeoms).forEach((g) => {
    g.userData.isSharedCache = true;
  });
  return sharedZombieGeoms;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getZombieTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  key: string,
  srgb = true
): THREE.Texture {
  const scopedKey = `gy_${key}`;
  return srgb
    ? createTexture(w, h, draw, scopedKey)
    : createLinearDataTexture(w, h, draw, scopedKey);
}

export type ArmVariant = 'both_stumps' | 'left_arm_only' | 'right_arm_only' | 'both_arms';

export interface ZombiePatrolController {
  update: (deltaTime: number, time: number) => void;
  getSamplePositions: () => Array<{ x: number; z: number; r: number }>;
  measureMaxStanceFootSlide: (durationSec?: number, dt?: number) => number;
}

interface ZombieArmRig {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  side: -1 | 1;
}

const CURVE_LUT_SAMPLES = 128;

interface ZombieCurveLut {
  count: number;
  px: Float32Array;
  pz: Float32Array;
  tx: Float32Array;
  tz: Float32Array;
}

function buildCurveLut(curve: THREE.CatmullRomCurve3): ZombieCurveLut {
  const px = new Float32Array(CURVE_LUT_SAMPLES);
  const pz = new Float32Array(CURVE_LUT_SAMPLES);
  const tx = new Float32Array(CURVE_LUT_SAMPLES);
  const tz = new Float32Array(CURVE_LUT_SAMPLES);
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  for (let i = 0; i < CURVE_LUT_SAMPLES; i++) {
    const u = i / CURVE_LUT_SAMPLES;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, t);
    const tLen = Math.hypot(t.x, t.z) || 1;
    px[i] = p.x;
    pz[i] = p.z;
    tx[i] = t.x / tLen;
    tz[i] = t.z / tLen;
  }
  return { count: CURVE_LUT_SAMPLES, px, pz, tx, tz };
}

function sampleCurveLut(
  lut: ZombieCurveLut,
  u: number,
  outPos: THREE.Vector3,
  outTan: THREE.Vector3
): void {
  const f = u * lut.count;
  const i0 = Math.floor(f) % lut.count;
  const i1 = (i0 + 1) % lut.count;
  const a = f - Math.floor(f);
  outPos.set(
    lut.px[i0] + (lut.px[i1] - lut.px[i0]) * a,
    0,
    lut.pz[i0] + (lut.pz[i1] - lut.pz[i0]) * a
  );
  outTan.set(
    lut.tx[i0] + (lut.tx[i1] - lut.tx[i0]) * a,
    0,
    lut.tz[i0] + (lut.tz[i1] - lut.tz[i0]) * a
  );
}

interface ZombieRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  jaw: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  leftAnkle: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  rightAnkle: THREE.Group;
  arms: ZombieArmRig[];
  stumps: THREE.Group[];
  heart: THREE.Mesh | null;
  gutGroup: THREE.Group;
  tatterBack: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  curveLut: ZombieCurveLut;
  curveLen: number;
  scale: number;
  stepDuration: number;
  stepDistance: number;
  phaseOffset: number;
  cycleOffset: number;
  injuredSide: 'left' | 'right';
  limpAsymmetry: number;
  cachedStepN: number;
  cachedStanceWorld: THREE.Vector3;
  cachedSwingPrev: THREE.Vector3;
  cachedSwingNext: THREE.Vector3;
}

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _lWorld = new THREE.Vector3();
const _rWorld = new THREE.Vector3();
const _hipWorld = new THREE.Vector3();
const _pelvisPos = new THREE.Vector3();
const _deltaVec = new THREE.Vector3();
const _invPelvisQuat = new THREE.Quaternion();
const _pelvisEuler = new THREE.Euler(0, 0, 0, 'YXZ');

const THIGH_LEN = 0.39;
const SHIN_LEN = 0.39;
const ANKLE_SOLE_OFFSET = 0.075;
const HIP_X = 0.135;
const HIP_Y = -0.02;
const NATURAL_PELVIS_Y = 0.82;

function smoothstep01(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a point offset laterally from a closed patrol curve at arc-length `arcS`.
 */
function sampleCurveOffset(
  curveLut: ZombieCurveLut,
  curveLen: number,
  arcS: number,
  lateralX: number,
  terrainHeightAt: (wx: number, wz: number) => number,
  out: THREE.Vector3
): THREE.Vector3 {
  const wrapped = ((arcS % curveLen) + curveLen) % curveLen;
  const u = wrapped / curveLen;
  sampleCurveLut(curveLut, u, _pos, _tan);
  // Right vector in XZ plane matching root.rotation.y = atan2(tan.x, tan.z): U x F = (tan.z, 0, -tan.x)
  const tLen = Math.hypot(_tan.x, _tan.z) || 1;
  const rx = _tan.z / tLen;
  const rz = -_tan.x / tLen;
  const wx = _pos.x + rx * lateralX;
  const wz = _pos.z + rz * lateralX;
  out.set(wx, terrainHeightAt(wx, wz), wz);
  return out;
}

/**
 * Exact analytical 2-bone leg IK in pelvis-local space.
 * Solves hip (roll + pitch), knee (backward bend), and ankle (flat sole + gait tilt)
 * so planted feet stay 100% locked in world space with zero sliding.
 */
function solveLegIK(
  hipGroup: THREE.Group,
  kneeGroup: THREE.Group,
  ankleGroup: THREE.Group,
  targetLocal: THREE.Vector3,
  footPitch: number
): void {
  const dx = targetLocal.x;
  const dy = Math.min(-0.08, targetLocal.y);
  const dz = targetLocal.z;

  // Lateral abduction roll aligns leg plane with target X
  const hipRoll = Math.atan2(dx, -dy);
  const dyPlane = -Math.hypot(dx, dy);

  const maxReach = (THIGH_LEN + SHIN_LEN) * 0.996;
  const minReach = 0.14;
  const r = THREE.MathUtils.clamp(Math.hypot(dyPlane, dz), minReach, maxReach);

  const baseAngle = Math.atan2(dz, -dyPlane);
  const cosAlpha = THREE.MathUtils.clamp(
    (THIGH_LEN * THIGH_LEN + r * r - SHIN_LEN * SHIN_LEN) / (2 * THIGH_LEN * r),
    -1,
    1
  );
  const alpha = Math.acos(cosAlpha);

  const cosGamma = THREE.MathUtils.clamp(
    (THIGH_LEN * THIGH_LEN + SHIN_LEN * SHIN_LEN - r * r) / (2 * THIGH_LEN * SHIN_LEN),
    -1,
    1
  );
  const kneeBend = Math.PI - Math.acos(cosGamma);

  // Three.js right-hand rule around +X: negative X pitches forward (+Z), positive bends knee back (-Z)
  const hipPitch = -(baseAngle + alpha);
  hipGroup.rotation.set(hipPitch, 0, hipRoll);
  kneeGroup.rotation.set(kneeBend, 0, 0);
  ankleGroup.rotation.set(-(hipPitch + kneeBend) + footPitch, 0, -hipRoll * 0.65);
}

/**
 * Creates 6 high-quality, non-boxy sculpted zombies across 4 anatomical arm/organ
 * variants (armless, left-arm-only, right-arm-only, and both-arms) with world-space
 * foot locking and 2-bone IK so feet plant firmly without sliding.
 */
export function createRoamingGraveyardZombies(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  terrainHeightAt: (wx: number, wz: number) => number,
  animatedExclude: Set<THREE.Object3D>,
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): ZombiePatrolController {
  const westEdge = -1.35;
  const eastEdge = cols + 0.35;
  const northEdge = -1.35;
  const southEdge = rows + 0.35;
  const fenceZ = northEdge - 5.2;

  // ============================================================================
  // 1. PROCEDURAL ZOMBIE SKIN, VISCERA, BONE & TATTERED CLOTH TEXTURES
  // ============================================================================
  const skinTex = getZombieTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(88101);
      ctx.fillStyle = '#6f8b5b';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 120; i++) {
        const pick = rng();
        ctx.fillStyle =
          pick < 0.34
            ? 'rgba(54, 44, 62, 0.38)'
            : pick < 0.68
            ? 'rgba(132, 152, 102, 0.32)'
            : 'rgba(68, 28, 30, 0.30)';
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, 8 + rng() * 22, 6 + rng() * 16, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(28, 22, 34, 0.48)';
      ctx.lineWidth = 1.6;
      for (let v = 0; v < 26; v++) {
        let vx = rng() * w;
        let vy = rng() * h;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        for (let s = 0; s < 5; s++) {
          vx += (rng() - 0.5) * 28;
          vy += (rng() - 0.5) * 28;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }

      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(20, 26, 18, 0.25)' : 'rgba(180, 198, 150, 0.14)';
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    },
    'zombie_decay_skin_v1'
  );

  const skinNormTex = getZombieTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(88102);
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 4 + rng() * 12;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rng() > 0.5 ? 'rgba(165, 165, 255, 0.42)' : 'rgba(95, 95, 255, 0.42)');
        g.addColorStop(1, 'rgba(128, 128, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'zombie_decay_norm_v1',
    false
  );

  const visceraTex = getZombieTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(88103);
      ctx.fillStyle = '#5e1118';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 140; i++) {
        ctx.fillStyle =
          rng() < 0.45
            ? 'rgba(155, 24, 34, 0.42)'
            : rng() < 0.8
            ? 'rgba(42, 6, 10, 0.48)'
            : 'rgba(196, 74, 72, 0.28)';
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, 6 + rng() * 18, 3 + rng() * 9, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(28, 4, 8, 0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 32; i++) {
        const y = rng() * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + (rng() - 0.5) * 20, w * 0.7, y + (rng() - 0.5) * 20, w, y);
        ctx.stroke();
      }
    },
    'zombie_viscera_v1'
  );

  const clothTex = getZombieTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(88104);
      ctx.fillStyle = '#383834';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(0, y, w, 2);
      }
      for (let x = 0; x < w; x += 4) {
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.fillRect(x, 0, 1.5, h);
      }
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = rng() > 0.35 ? 'rgba(34, 24, 16, 0.38)' : 'rgba(64, 12, 14, 0.35)';
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 6 + rng() * 18, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'zombie_tattered_cloth_v1'
  );

  // ============================================================================
  // 2. MATERIALS
  // ============================================================================
  const skinTints = [0x829f64, 0x738e6d, 0x919c68, 0x6b845c, 0x808c72, 0x78985f];
  const clothTints = [0x3b3e46, 0x463a30, 0x324034, 0x3b323e, 0x2e353f, 0x4a3d2f];

  const cavityMat = createStylizedMaterial('gloss_candy', {
    map: visceraTex,
    normalMap: skinNormTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x6b141c,
    roughness: 0.22,
    metalness: 0.08,
    emissive: 0x1e0306,
    emissiveIntensity: 0.22,
  });
  const heartMat = createStylizedMaterial('gloss_candy', {
    map: visceraTex,
    color: 0xa61926,
    roughness: 0.16,
    metalness: 0.10,
    emissive: 0x38050a,
    emissiveIntensity: 0.35,
  });
  const lungMat = createStylizedMaterial('matte', {
    map: visceraTex,
    color: 0x5c1a27,
    roughness: 0.26,
    metalness: 0.05,
  });
  const gutMat = createStylizedMaterial('gloss_candy', {
    map: visceraTex,
    normalMap: skinNormTex,
    normalScale: new THREE.Vector2(0.5, 0.5),
    color: 0xa84d50,
    roughness: 0.18,
    metalness: 0.08,
  });
  const boneMat = createStylizedMaterial('matte', {
    color: 0xded5be,
    roughness: 0.58,
    metalness: 0.04,
  });
  const eyeSocketMat = createStylizedMaterial('matte', {
    color: 0x100c12,
    roughness: 0.9,
  });
  const deadEyeMat = createStylizedMaterial('gloss_candy', {
    color: 0xeaf4c8,
    emissive: 0xbef264,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const hairMat = createStylizedMaterial('matte', {
    color: 0x1c1917,
    roughness: 0.92,
  });
  const contactShadowTex = getZombieTex(
    64,
    64,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(6, 8, 12, 0.62)');
      g.addColorStop(0.55, 'rgba(6, 8, 12, 0.25)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    'zombie_contact_shadow_v1'
  );
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
  });

  materials.push(cavityMat, heartMat, lungMat, gutMat, boneMat, eyeSocketMat, deadEyeMat, hairMat, contactShadowMat);

  // ============================================================================
  // 3. MODULE-CACHED SCULPTED ORGANIC GEOMETRIES (ZERO BOXY / MINECRAFT SHAPES)
  // ============================================================================
  const {
    thighGeom,
    shinClothedGeom,
    exposedCalfGeom,
    upperArmGeom,
    forearmGeom,
    elbowJointGeom,
    palmGeom,
    fingerSegGeom,
    fingerTipGeom,
    footGeom,
    pelvisGeom,
    tatterGeom,
    torsoFullGeom,
    torsoGutGeom,
    sleeveCuffGeom,
    stumpFleshGeom,
    humerusBoneGeom,
    skullGeom,
    jawGeom,
    toothGeom,
    neckGeom,
    ribL1,
    ribR1,
    ribL2,
    ribR2,
    gutGeom,
    heartGeom,
    lungGeom,
    eyeGeom,
    socketDiscGeom,
    vertebraGeom,
    shinBoneGeom,
    forearmBoneGeom,
    hairStrandGeom,
    contactShadowGeom,
  } = getSharedZombieGeoms();

  // ============================================================================
  // 4. ASSEMBLE INDIVIDUAL SCULPTED ZOMBIE RIGS ACROSS VARIANTS
  // ============================================================================
  interface ZombieBuildSpec {
    variantIdx: number;
    armVariant: ArmVariant;
    injuredSide: 'left' | 'right';
    cavityStyle: 'full' | 'gut_spill';
    hasHair: boolean;
    curve: THREE.CatmullRomCurve3;
    stepDuration: number;
    stepDistance: number;
    phaseOffset: number;
    scale: number;
  }

  const mergeBoneParts = (
    boneRoot: THREE.Object3D,
    parts: Array<{ geom: THREE.BufferGeometry; pos?: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number] }>,
    mat: THREE.Material,
    castShadow: boolean,
    receiveShadow = false
  ) => {
    if (parts.length === 0) return;
    const dummy = new THREE.Object3D();
    const cloned: THREE.BufferGeometry[] = [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const g = p.geom.index ? p.geom.toNonIndexed() : p.geom.clone();
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
          g.deleteAttribute(attr);
        }
      }
      dummy.position.set(p.pos?.[0] ?? 0, p.pos?.[1] ?? 0, p.pos?.[2] ?? 0);
      dummy.rotation.set(p.rot?.[0] ?? 0, p.rot?.[1] ?? 0, p.rot?.[2] ?? 0);
      dummy.scale.set(p.scale?.[0] ?? 1, p.scale?.[1] ?? 1, p.scale?.[2] ?? 1);
      dummy.updateMatrix();
      g.applyMatrix4(dummy.matrix);
      cloned.push(g);
    }
    const merged = mergeGeometries(cloned, false);
    for (let i = 0; i < cloned.length; i++) cloned[i].dispose();
    if (!merged) return;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    geometries.push(merged);
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    boneRoot.add(m);
  };

  const freezeStaticMesh = (m: THREE.Object3D) => {
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    return m;
  };

  const buildSculptedZombie = (spec: ZombieBuildSpec): ZombieRig => {
    const { variantIdx, armVariant, injuredSide, cavityStyle, hasHair, curve, stepDuration, stepDistance, phaseOffset, scale } =
      spec;

    const zSkinMat = createStylizedMaterial('matte', {
      map: skinTex,
      normalMap: skinNormTex,
      normalScale: new THREE.Vector2(0.65, 0.65),
      color: skinTints[variantIdx % skinTints.length],
      roughness: 0.66,
      metalness: 0.04,
      emissive: 0x0f220a,
      emissiveIntensity: 0.14,
    });
    const zClothMat = createStylizedMaterial('matte', {
      map: clothTex,
      color: clothTints[variantIdx % clothTints.length],
      roughness: 0.90,
      metalness: 0.03,
    });
    materials.push(zSkinMat, zClothMat);

    const root = new THREE.Group();
    root.name = `zombie_rig_${variantIdx}`;
    root.scale.setScalar(scale);
    animatedExclude.add(root);

    // Contact shadow anchored at zombie origin
    const lShadow = new THREE.Mesh(contactShadowGeom, contactShadowMat);
    lShadow.position.set(0, 0.02, 0);
    lShadow.scale.setScalar(0.55);
    freezeStaticMesh(lShadow);
    root.add(lShadow);

    // Pelvis / Hips
    const pelvis = new THREE.Group();
    pelvis.position.set(0, NATURAL_PELVIS_Y, 0);
    root.add(pelvis);

    const isRearCemeteryZombie = variantIdx >= 5;
    const castMainShadow = !isRearCemeteryZombie;

    const pelvisMesh = new THREE.Mesh(pelvisGeom, zClothMat);
    pelvisMesh.castShadow = castMainShadow;
    pelvisMesh.receiveShadow = true;
    freezeStaticMesh(pelvisMesh);
    pelvis.add(pelvisMesh);

    const tatterBack = new THREE.Mesh(tatterGeom, zClothMat);
    tatterBack.position.set(0, 0.04, -0.16);
    tatterBack.rotation.x = 0.22;
    tatterBack.castShadow = false;
    pelvis.add(tatterBack);

    // Build Articulated Left & Right Legs (injured leg exposes rotted calf & white shinbone!)
    const buildLeg = (side: -1 | 1, isInjured: boolean) => {
      const hip = new THREE.Group();
      hip.rotation.order = 'ZYX';
      hip.position.set(side * HIP_X, HIP_Y, 0);
      pelvis.add(hip);

      const thigh = new THREE.Mesh(thighGeom, zClothMat);
      thigh.castShadow = castMainShadow;
      freezeStaticMesh(thigh);
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -THIGH_LEN, 0);
      hip.add(knee);

      if (isInjured) {
        const calf = new THREE.Mesh(exposedCalfGeom, zSkinMat);
        calf.position.z = -0.015;
        calf.castShadow = castMainShadow;
        freezeStaticMesh(calf);
        knee.add(calf);

        const shinBone = new THREE.Mesh(shinBoneGeom, boneMat);
        shinBone.position.set(0, -0.19, 0.025);
        shinBone.castShadow = false;
        freezeStaticMesh(shinBone);
        knee.add(shinBone);
      } else {
        const shin = new THREE.Mesh(shinClothedGeom, zClothMat);
        shin.castShadow = castMainShadow;
        freezeStaticMesh(shin);
        knee.add(shin);
      }

      const ankle = new THREE.Group();
      ankle.position.set(0, -SHIN_LEN, 0);
      knee.add(ankle);

      const foot = new THREE.Mesh(footGeom, isInjured ? zSkinMat : zClothMat);
      foot.castShadow = false;
      freezeStaticMesh(foot);
      ankle.add(foot);

      return { hip, knee, ankle };
    };

    const leftLeg = buildLeg(-1, injuredSide === 'left');
    const rightLeg = buildLeg(1, injuredSide === 'right');

    // Hunched Spine & Open-Cavity Torso (merged static spine sub-parts by material)
    const spine = new THREE.Group();
    spine.position.set(0, 0.07, 0);
    pelvis.add(spine);

    const torsoMesh = new THREE.Mesh(cavityStyle === 'full' ? torsoFullGeom : torsoGutGeom, zSkinMat);
    torsoMesh.castShadow = castMainShadow;
    torsoMesh.receiveShadow = true;
    freezeStaticMesh(torsoMesh);
    spine.add(torsoMesh);

    // Merged tattered jacket flaps framing open cavity
    mergeBoneParts(
      spine,
      [-1, 1].map((side) => ({
        geom: tatterGeom,
        pos: [side * 0.22, 0.42, 0.01],
        rot: [0.08, side * 1.15, side * -0.12],
        scale: [0.75, 1.25, 1.0],
      })),
      zClothMat,
      false
    );

    // Merged dorsal spine vertebrae + ribcage bones on spine
    const spineBoneParts: Array<{ geom: THREE.BufferGeometry; pos?: [number, number, number]; rot?: [number, number, number] }> = [];
    for (let v = 0; v < 6; v++) {
      const frac = v / 5;
      spineBoneParts.push({
        geom: vertebraGeom,
        pos: [0, 0.12 + frac * 0.38, -0.18 - Math.sin(frac * Math.PI) * 0.03],
        rot: [0.25 + frac * 0.2, 0, 0],
      });
    }

    // Open Visceral Cavity Lining
    const cavityBacking = new THREE.Mesh(lungGeom, cavityMat);
    cavityBacking.position.set(0, cavityStyle === 'full' ? 0.26 : 0.19, 0.075);
    cavityBacking.scale.set(2.15, cavityStyle === 'full' ? 1.35 : 1.05, 0.82);
    freezeStaticMesh(cavityBacking);
    spine.add(cavityBacking);

    let heart: THREE.Mesh | null = null;
    if (cavityStyle === 'full') {
      spineBoneParts.push(
        { geom: ribL1, pos: [0, 0.38, 0.04] },
        { geom: ribR1, pos: [0, 0.38, 0.04] },
        { geom: ribL2, pos: [0, 0.30, 0.04], rot: [0, 0, -0.12] },
        { geom: ribR2, pos: [0, 0.30, 0.04], rot: [0, 0.24, 0] }
      );
      mergeBoneParts(
        spine,
        [
          { geom: lungGeom, pos: [-0.075, 0.35, 0.11] },
          { geom: lungGeom, pos: [0.078, 0.34, 0.105] },
        ],
        lungMat,
        false
      );

      heart = new THREE.Mesh(heartGeom, heartMat);
      heart.position.set(0.032, 0.33, 0.145);
      heart.rotation.z = -0.25;
      spine.add(heart);
    } else {
      spineBoneParts.push(
        { geom: ribL2, pos: [0, 0.29, 0.05] },
        { geom: ribR2, pos: [0, 0.29, 0.05] }
      );
    }
    mergeBoneParts(spine, spineBoneParts, boneMat, false);

    const gutGroup = new THREE.Group();
    gutGroup.position.set(0, 0.14, 0.045);
    const guts = new THREE.Mesh(gutGeom, gutMat);
    guts.castShadow = false;
    freezeStaticMesh(guts);
    gutGroup.add(guts);
    spine.add(gutGroup);

    // Shoulder Builders: Articulated Reaching Arm OR Amputated Bone Stump
    const arms: ZombieArmRig[] = [];
    const stumps: THREE.Group[] = [];

    const buildAmputatedStump = (side: -1 | 1) => {
      const sGroup = new THREE.Group();
      sGroup.position.set(side * 0.29, 0.48, 0.02);
      sGroup.rotation.z = side * -0.45;

      const cuff = new THREE.Mesh(sleeveCuffGeom, zClothMat);
      cuff.castShadow = false;
      freezeStaticMesh(cuff);
      sGroup.add(cuff);

      const flesh = new THREE.Mesh(stumpFleshGeom, cavityMat);
      flesh.position.y = -0.11;
      freezeStaticMesh(flesh);
      sGroup.add(flesh);

      const boneTip = new THREE.Mesh(humerusBoneGeom, boneMat);
      boneTip.position.set(side * 0.01, -0.22, 0.01);
      boneTip.rotation.set(0.15, 0, side * 0.2);
      boneTip.castShadow = false;
      freezeStaticMesh(boneTip);
      sGroup.add(boneTip);

      spine.add(sGroup);
      stumps.push(sGroup);
    };

    const buildSculptedArm = (side: -1 | 1, exposedBoneForearm: boolean) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.29, 0.48, 0.02);
      spine.add(shoulder);

      mergeBoneParts(shoulder, [{ geom: sleeveCuffGeom }, { geom: upperArmGeom }], zClothMat, castMainShadow);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);

      if (exposedBoneForearm) {
        mergeBoneParts(
          elbow,
          [{ geom: elbowJointGeom }, { geom: forearmGeom, scale: [0.72, 0.55, 0.72] }],
          zSkinMat,
          castMainShadow
        );

        const radiusBone = new THREE.Mesh(forearmBoneGeom, boneMat);
        radiusBone.position.set(side * 0.01, -0.14, 0.01);
        radiusBone.castShadow = false;
        freezeStaticMesh(radiusBone);
        elbow.add(radiusBone);
      } else {
        mergeBoneParts(elbow, [{ geom: elbowJointGeom }, { geom: forearmGeom }], zSkinMat, castMainShadow);
      }

      const wrist = new THREE.Group();
      wrist.position.set(0, -0.26, 0);
      elbow.add(wrist);

      // Merge palm + 4 finger base segments + thumb into 1 skin draw call, and 4 finger tips into 1 bone draw call!
      const wristSkinParts: Array<{ geom: THREE.BufferGeometry; pos?: [number, number, number]; rot?: [number, number, number] }> = [
        { geom: palmGeom },
        { geom: fingerTipGeom, pos: [-side * 0.042, -0.055, 0.015], rot: [-0.45, 0, -side * 0.62] },
      ];
      const wristBoneParts: Array<{ geom: THREE.BufferGeometry; pos: [number, number, number]; rot: [number, number, number] }> = [];
      const tmpPivot = new THREE.Object3D();
      const tmpChild = new THREE.Object3D();
      const tmpM = new THREE.Matrix4();
      const pVec = new THREE.Vector3();
      const qQuat = new THREE.Quaternion();
      const eRot = new THREE.Euler();
      const sVec = new THREE.Vector3();

      for (let f = 0; f < 4; f++) {
        const fx = -0.032 + f * 0.021;
        tmpPivot.position.set(fx, -0.095, 0);
        tmpPivot.rotation.set(-0.42 - (f % 2) * 0.14, 0, (f - 1.5) * -0.06);
        tmpPivot.updateMatrix();
        wristSkinParts.push({
          geom: fingerSegGeom,
          pos: [fx, -0.095, 0],
          rot: [-0.42 - (f % 2) * 0.14, 0, (f - 1.5) * -0.06],
        });

        tmpChild.position.set(0, -0.07, 0.01);
        tmpChild.rotation.set(-0.55, 0, 0);
        tmpChild.updateMatrix();
        tmpM.multiplyMatrices(tmpPivot.matrix, tmpChild.matrix);
        tmpM.decompose(pVec, qQuat, sVec);
        eRot.setFromQuaternion(qQuat);
        wristBoneParts.push({
          geom: fingerTipGeom,
          pos: [pVec.x, pVec.y, pVec.z],
          rot: [eRot.x, eRot.y, eRot.z],
        });
      }
      mergeBoneParts(wrist, wristSkinParts, zSkinMat, false);
      mergeBoneParts(wrist, wristBoneParts, boneMat, false);

      arms.push({ shoulder, elbow, wrist, side });
    };

    const hasLeftArm = armVariant === 'left_arm_only' || armVariant === 'both_arms';
    const hasRightArm = armVariant === 'right_arm_only' || armVariant === 'both_arms';

    if (hasLeftArm) buildSculptedArm(-1, variantIdx % 2 === 1);
    else buildAmputatedStump(-1);

    if (hasRightArm) buildSculptedArm(1, variantIdx % 2 === 0);
    else buildAmputatedStump(1);

    // Neck + Sculpted Head + Hinged Jaw + Glowing Undead Eyes (merged static parts per head/jaw bone)
    const neck = new THREE.Group();
    neck.position.set(0, 0.56, 0.055);
    spine.add(neck);

    const neckMesh = new THREE.Mesh(neckGeom, zSkinMat);
    neckMesh.castShadow = false;
    freezeStaticMesh(neckMesh);
    neck.add(neckMesh);

    const head = new THREE.Group();
    head.position.set(0, 0.23, 0.03);
    neck.add(head);

    const cranium = new THREE.Mesh(skullGeom, zSkinMat);
    cranium.castShadow = castMainShadow;
    cranium.receiveShadow = true;
    freezeStaticMesh(cranium);
    head.add(cranium);

    const headBoneParts: Array<{
      geom: THREE.BufferGeometry;
      pos: [number, number, number];
      rot?: [number, number, number];
      scale?: [number, number, number];
    }> = [
      {
        geom: stumpFleshGeom,
        pos: [variantIdx % 2 === 0 ? -0.10 : 0.10, 0.13, 0.04],
        scale: [0.65, 0.45, 0.65],
      },
    ];
    for (let t = -2; t <= 2; t++) {
      headBoneParts.push({
        geom: toothGeom,
        pos: [t * 0.025, -0.10, 0.165 - Math.abs(t) * 0.012],
        rot: [Math.PI, 0, 0],
      });
    }
    mergeBoneParts(head, headBoneParts, boneMat, false);

    mergeBoneParts(
      head,
      [-1, 1].map((side) => ({
        geom: socketDiscGeom,
        pos: [side * 0.072, 0.01, 0.155],
      })),
      eyeSocketMat,
      false
    );

    const eyeParts: Array<{ geom: THREE.BufferGeometry; pos: [number, number, number]; scale: [number, number, number] }> = [];
    for (const side of [-1, 1]) {
      if (!(variantIdx === 2 && side === -1)) {
        const s = side === 1 ? 1.05 : 0.85;
        eyeParts.push({
          geom: eyeGeom,
          pos: [side * 0.072, side === 1 ? 0.014 : 0.004, 0.168],
          scale: [s, s, s],
        });
      }
    }
    mergeBoneParts(head, eyeParts, deadEyeMat, false);

    const jaw = new THREE.Group();
    jaw.position.set(0, -0.09, 0.01);
    head.add(jaw);

    const mandible = new THREE.Mesh(jawGeom, zSkinMat);
    mandible.castShadow = false;
    freezeStaticMesh(mandible);
    jaw.add(mandible);

    const jawTeethParts: Array<{ geom: THREE.BufferGeometry; pos: [number, number, number] }> = [];
    for (let t = -2; t <= 2; t++) {
      jawTeethParts.push({
        geom: toothGeom,
        pos: [t * 0.024, -0.055, 0.15 - Math.abs(t) * 0.012],
      });
    }
    mergeBoneParts(jaw, jawTeethParts, boneMat, false);

    if (hasHair) {
      const hairParts: Array<{ geom: THREE.BufferGeometry; pos: [number, number, number]; rot: [number, number, number] }> = [];
      for (let h = 0; h < 7; h++) {
        const ang = -1.2 + (h / 6) * 2.4;
        hairParts.push({
          geom: hairStrandGeom,
          pos: [Math.sin(ang) * 0.13, 0.19, -Math.cos(ang) * 0.11],
          rot: [0.15, ang * 0.4, (h - 3) * 0.08],
        });
      }
      mergeBoneParts(head, hairParts, hairMat, false);
    }

    group.add(root);

    return {
      root,
      pelvis,
      spine,
      neck,
      head,
      jaw,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      leftAnkle: leftLeg.ankle,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      rightAnkle: rightLeg.ankle,
      arms,
      stumps,
      heart,
      gutGroup,
      tatterBack,
      curve,
      curveLut: buildCurveLut(curve),
      curveLen: curve.getLength(),
      scale,
      stepDuration,
      stepDistance,
      phaseOffset,
      cycleOffset: variantIdx * 1.9,
      injuredSide,
      limpAsymmetry: 0.78 + (variantIdx % 2) * 0.24,
      cachedStepN: Number.NaN,
      cachedStanceWorld: new THREE.Vector3(),
      cachedSwingPrev: new THREE.Vector3(),
      cachedSwingNext: new THREE.Vector3(),
    };
  };

  // ============================================================================
  // 5. CLEAR CLOSED PATROL ROUTES (ZERO ARENA OR PROP OVERLAPS)
  // ============================================================================
  const makeClosedLoop = (pts: Array<[number, number]>) =>
    new THREE.CatmullRomCurve3(
      pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
      true,
      'centripetal',
      0.5
    );

  const westNorthRoute = makeClosedLoop([
    [westEdge - 1.75, northEdge + 4.6],
    [westEdge - 1.88, northEdge + 6.0],
    [westEdge - 1.75, centerZ - 0.9],
    [westEdge - 1.42, centerZ - 0.9],
    [westEdge - 1.40, northEdge + 6.0],
    [westEdge - 1.45, northEdge + 4.6],
  ]);

  const westSouthRoute = makeClosedLoop([
    [westEdge - 1.75, centerZ + 1.0],
    [westEdge - 1.85, centerZ + 3.2],
    [westEdge - 1.70, southEdge - 0.4],
    [westEdge - 1.42, southEdge - 0.4],
    [westEdge - 1.40, centerZ + 3.2],
    [westEdge - 1.45, centerZ + 1.0],
  ]);

  const eastNorthRoute = makeClosedLoop([
    [eastEdge + 1.75, northEdge + 4.6],
    [eastEdge + 1.88, northEdge + 6.0],
    [eastEdge + 1.75, centerZ - 0.9],
    [eastEdge + 1.42, centerZ - 0.9],
    [eastEdge + 1.40, northEdge + 6.0],
    [eastEdge + 1.45, northEdge + 4.6],
  ]);

  const eastSouthRoute = makeClosedLoop([
    [eastEdge + 1.75, centerZ + 1.0],
    [eastEdge + 1.85, centerZ + 3.2],
    [eastEdge + 1.70, southEdge - 0.4],
    [eastEdge + 1.42, southEdge - 0.4],
    [eastEdge + 1.40, centerZ + 3.2],
    [eastEdge + 1.45, centerZ + 1.0],
  ]);

  const northRoute = makeClosedLoop([
    [centerX - 3.4, northEdge - 2.25],
    [centerX, northEdge - 2.05],
    [centerX + 3.4, northEdge - 2.25],
    [centerX + 2.6, northEdge - 2.7],
    [centerX, northEdge - 2.55],
    [centerX - 2.6, northEdge - 2.7],
  ]);

  const rearRoute = makeClosedLoop([
    [centerX - 3.4, fenceZ - 1.45],
    [centerX, fenceZ - 1.35],
    [centerX + 3.4, fenceZ - 1.45],
    [centerX + 2.5, fenceZ - 1.95],
    [centerX, fenceZ - 1.85],
    [centerX - 2.5, fenceZ - 1.95],
  ]);

  // 6 Distinct Zombies (4 dedicated side-lane loops, 1 north gate, 1 rear cemetery — zero inter-zombie collisions)
  const rigs: ZombieRig[] = [
    buildSculptedZombie({
      variantIdx: 0,
      armVariant: 'both_stumps',
      injuredSide: 'right',
      cavityStyle: 'full',
      hasHair: true,
      curve: westNorthRoute,
      stepDuration: 0.78,
      stepDistance: 0.43,
      phaseOffset: 0.0,
      scale: 1.18,
    }),
    buildSculptedZombie({
      variantIdx: 1,
      armVariant: 'left_arm_only',
      injuredSide: 'left',
      cavityStyle: 'gut_spill',
      hasHair: false,
      curve: westSouthRoute,
      stepDuration: 0.82,
      stepDistance: 0.42,
      phaseOffset: 5.0,
      scale: 1.22,
    }),
    buildSculptedZombie({
      variantIdx: 2,
      armVariant: 'right_arm_only',
      injuredSide: 'right',
      cavityStyle: 'full',
      hasHair: true,
      curve: eastNorthRoute,
      stepDuration: 0.80,
      stepDistance: 0.42,
      phaseOffset: 3.0,
      scale: 1.16,
    }),
    buildSculptedZombie({
      variantIdx: 3,
      armVariant: 'both_arms',
      injuredSide: 'left',
      cavityStyle: 'gut_spill',
      hasHair: true,
      curve: eastSouthRoute,
      stepDuration: 0.84,
      stepDistance: 0.41,
      phaseOffset: 7.0,
      scale: 1.20,
    }),
    buildSculptedZombie({
      variantIdx: 4,
      armVariant: 'both_stumps',
      injuredSide: 'left',
      cavityStyle: 'full',
      hasHair: false,
      curve: northRoute,
      stepDuration: 0.84,
      stepDistance: 0.40,
      phaseOffset: 1.5,
      scale: 1.15,
    }),
    buildSculptedZombie({
      variantIdx: 5,
      armVariant: 'both_arms',
      injuredSide: 'right',
      cavityStyle: 'full',
      hasHair: true,
      curve: rearRoute,
      stepDuration: 0.86,
      stepDistance: 0.41,
      phaseOffset: 6.2,
      scale: 1.18,
    }),
  ];

  // ============================================================================
  // 6. ZERO-SLIDE WORLD-SPACE FOOT-LOCKED GAIT + 2-BONE IK ANIMATION
  // ============================================================================
  const computeFootTargets = (z: ZombieRig, time: number) => {
    const tSteps = time / z.stepDuration + z.phaseOffset;
    const n = Math.floor(tSteps);
    const f = tSteps - n;
    const stepWorld = z.stepDistance * z.scale;
    const hipLatWorld = HIP_X * z.scale;

    // Double-support contact pause in [0, 0.16] before foot lifts -> natural grounded weight shift
    const swingFrac = f <= 0.16 ? 0 : (f - 0.16) / 0.84;
    const isLeftSwing = ((n % 2) + 2) % 2 === 0;

    // Symmetrical stride: at f=0 pelvis is halfway between trailing foot (n-0.5) & heel-strike stance foot (n+0.5);
    // at f=0.5 pelvis passes over stance foot (n+0.5); at f=1 pelvis reaches midpoint before next step (n+1.0).
    const lurchProgress = f + Math.sin(f * Math.PI * 2) * 0.04;
    const bodyArc = (n + lurchProgress) * stepWorld;

    let leftLift = 0;
    let rightLift = 0;
    let leftPitch = 0;
    let rightPitch = 0;

    if (z.cachedStepN !== n) {
      z.cachedStepN = n;
      if (isLeftSwing) {
        sampleCurveOffset(z.curveLut, z.curveLen, (n + 0.5) * stepWorld, hipLatWorld, terrainHeightAt, z.cachedStanceWorld);
        sampleCurveOffset(z.curveLut, z.curveLen, (n - 0.5) * stepWorld, -hipLatWorld, terrainHeightAt, z.cachedSwingPrev);
        sampleCurveOffset(z.curveLut, z.curveLen, (n + 1.5) * stepWorld, -hipLatWorld, terrainHeightAt, z.cachedSwingNext);
      } else {
        sampleCurveOffset(z.curveLut, z.curveLen, (n + 0.5) * stepWorld, -hipLatWorld, terrainHeightAt, z.cachedStanceWorld);
        sampleCurveOffset(z.curveLut, z.curveLen, (n - 0.5) * stepWorld, hipLatWorld, terrainHeightAt, z.cachedSwingPrev);
        sampleCurveOffset(z.curveLut, z.curveLen, (n + 1.5) * stepWorld, hipLatWorld, terrainHeightAt, z.cachedSwingNext);
      }
    }

    if (isLeftSwing) {
      // RIGHT FOOT IS LOCKED AT FIXED STEP INDEX `n` -> ZERO SLIDING!
      _rWorld.copy(z.cachedStanceWorld);

      // LEFT FOOT SWINGS FROM STEP `n - 1` TO STEP `n + 1`
      const swSmooth = smoothstep01(swingFrac);
      const isLeftInjured = z.injuredSide === 'left';
      const horizBlend = isLeftInjured ? Math.pow(swSmooth, 1.35) : swSmooth;
      _lWorld.lerpVectors(z.cachedSwingPrev, z.cachedSwingNext, horizBlend);
      const clearance = (isLeftInjured ? 0.065 : 0.135) * z.scale;
      leftLift = Math.sin(swingFrac * Math.PI) * clearance;
      _lWorld.y = terrainHeightAt(_lWorld.x, _lWorld.z) + leftLift;
      leftPitch = Math.sin(swingFrac * Math.PI * 2) * (isLeftInjured ? 0.16 : 0.28);
    } else {
      // LEFT FOOT IS LOCKED AT FIXED STEP INDEX `n` -> ZERO SLIDING!
      _lWorld.copy(z.cachedStanceWorld);

      // RIGHT FOOT SWINGS FROM STEP `n - 1` TO STEP `n + 1`
      const swSmooth = smoothstep01(swingFrac);
      const isRightInjured = z.injuredSide === 'right';
      const horizBlend = isRightInjured ? Math.pow(swSmooth, 1.35) : swSmooth;
      _rWorld.lerpVectors(z.cachedSwingPrev, z.cachedSwingNext, horizBlend);
      const clearance = (isRightInjured ? 0.065 : 0.135) * z.scale;
      rightLift = Math.sin(swingFrac * Math.PI) * clearance;
      _rWorld.y = terrainHeightAt(_rWorld.x, _rWorld.z) + rightLift;
      rightPitch = Math.sin(swingFrac * Math.PI * 2) * (isRightInjured ? 0.16 : 0.28);
    }

    return { tSteps, bodyArc, isLeftSwing, swingFrac, leftPitch, rightPitch };
  };

  const applyPose = (time: number) => {
    for (let i = 0; i < rigs.length; i++) {
      const z = rigs[i];
      const { tSteps, bodyArc, isLeftSwing, swingFrac, leftPitch, rightPitch } = computeFootTargets(z, time);

      const u = (((bodyArc % z.curveLen) + z.curveLen) % z.curveLen) / z.curveLen;
      sampleCurveLut(z.curveLut, u, _pos, _tan);

      const rootYaw = Math.atan2(_tan.x, _tan.z);
      const groundY = terrainHeightAt(_pos.x, _pos.z);

      z.root.position.set(_pos.x, groundY, _pos.z);
      z.root.rotation.y = rootYaw;

      // Pelvis waddle synced to stride phase
      const gaitAngle = tSteps * Math.PI; // PI per step
      const stride = Math.sin(gaitAngle);
      const halfStep = Math.sin(gaitAngle * 2.0);
      const plantedInjured =
        (z.injuredSide === 'left' && !isLeftSwing) || (z.injuredSide === 'right' && isLeftSwing);
      const limpDip = plantedInjured ? Math.sin(swingFrac * Math.PI) * 0.055 * z.limpAsymmetry : 0;

      // Adjust pelvis Y dynamically so both 2-bone legs always reach planted ankles without overextending
      const maxLegReachWorld = (THIGH_LEN + SHIN_LEN) * 0.98 * z.scale;
      const lAnkleY = _lWorld.y + ANKLE_SOLE_OFFSET * z.scale;
      const rAnkleY = _rWorld.y + ANKLE_SOLE_OFFSET * z.scale;

      const dHorizL = Math.hypot(_lWorld.x - _pos.x, _lWorld.z - _pos.z);
      const dHorizR = Math.hypot(_rWorld.x - _pos.x, _rWorld.z - _pos.z);
      const maxHipWorldYL = lAnkleY + Math.sqrt(Math.max(0.04, maxLegReachWorld * maxLegReachWorld - dHorizL * dHorizL));
      const maxHipWorldYR = rAnkleY + Math.sqrt(Math.max(0.04, maxLegReachWorld * maxLegReachWorld - dHorizR * dHorizR));

      const desiredHipWorldY = groundY + (NATURAL_PELVIS_Y + HIP_Y - limpDip - Math.abs(halfStep) * 0.022) * z.scale;
      const clampedHipWorldY = Math.min(desiredHipWorldY, maxHipWorldYL, maxHipWorldYR);
      const pelvisLocalY = (clampedHipWorldY - groundY) / z.scale - HIP_Y;

      z.pelvis.position.set(0, pelvisLocalY, 0);
      z.pelvis.rotation.set(0, Math.cos(gaitAngle) * 0.12, stride * 0.08);

      // Convert world ankle targets into pelvis-local coordinates for exact 2-bone IK
      _pelvisPos.set(_pos.x, groundY + pelvisLocalY * z.scale, _pos.z);
      _pelvisEuler.set(z.pelvis.rotation.x, rootYaw + z.pelvis.rotation.y, z.pelvis.rotation.z, 'YXZ');
      _invPelvisQuat.setFromEuler(_pelvisEuler).invert();

      // Left leg IK
      _hipWorld.set(-HIP_X * z.scale, HIP_Y * z.scale, 0).applyEuler(_pelvisEuler).add(_pelvisPos);
      _deltaVec.set(_lWorld.x - _hipWorld.x, lAnkleY - _hipWorld.y, _lWorld.z - _hipWorld.z);
      _deltaVec.applyQuaternion(_invPelvisQuat).divideScalar(z.scale);
      solveLegIK(z.leftHip, z.leftKnee, z.leftAnkle, _deltaVec, leftPitch);

      // Right leg IK
      _hipWorld.set(HIP_X * z.scale, HIP_Y * z.scale, 0).applyEuler(_pelvisEuler).add(_pelvisPos);
      _deltaVec.set(_rWorld.x - _hipWorld.x, rAnkleY - _hipWorld.y, _rWorld.z - _hipWorld.z);
      _deltaVec.applyQuaternion(_invPelvisQuat).divideScalar(z.scale);
      solveLegIK(z.rightHip, z.rightKnee, z.rightAnkle, _deltaVec, rightPitch);

      // Hunched forward spine lurch & counter-twist
      z.spine.rotation.x = 0.30 + halfStep * 0.06;
      z.spine.rotation.z = -stride * 0.14 + Math.sin(gaitAngle * 0.5) * 0.04;
      z.spine.rotation.y = -Math.cos(gaitAngle) * 0.16;

      // Armless shoulder stumps hunching asynchronously
      for (let s = 0; s < z.stumps.length; s++) {
        z.stumps[s].rotation.x = (s % 2 === 0 ? 1 : -1) * Math.sin(gaitAngle + 0.4) * 0.22;
      }

      // Articulated Reaching Arms counter-swaying with eerie zombie bend
      for (let a = 0; a < z.arms.length; a++) {
        const arm = z.arms[a];
        const reachPhase = gaitAngle + (arm.side < 0 ? 0.3 : Math.PI + 0.3);
        arm.shoulder.rotation.x = -0.92 + Math.sin(reachPhase) * 0.26;
        arm.shoulder.rotation.z = arm.side * (0.14 + Math.cos(reachPhase * 0.5) * 0.06);
        arm.elbow.rotation.x = -0.52 + Math.sin(reachPhase + 0.8) * 0.18;
        arm.wrist.rotation.x = -0.25 + Math.cos(time * 2.4 + z.cycleOffset + arm.side) * 0.18;
      }

      // Lolling crooked neck & erratic head twitch + groaning jaw
      const twitch = Math.pow(Math.max(0, Math.sin(time * 2.1 + z.cycleOffset * 2.3)), 10) * 0.18;
      z.neck.rotation.x = -0.14 + Math.sin(gaitAngle * 0.5) * 0.06;
      z.head.rotation.z = 0.24 * (i % 2 === 0 ? 1 : -1) + Math.sin(gaitAngle * 0.5) * 0.10 + twitch;
      z.head.rotation.x = 0.10 + Math.cos(gaitAngle) * 0.08;
      z.head.rotation.y = Math.sin(time * 1.1 + z.cycleOffset) * 0.22;
      z.jaw.rotation.x = 0.28 + Math.max(0, Math.sin(time * 2.6 + z.cycleOffset)) * 0.22;

      // Beating heart pulse & swaying intestines / coat hem
      if (z.heart) {
        const beat = 1.0 + Math.pow(Math.max(0, Math.sin(time * 5.2 + z.cycleOffset)), 6) * 0.22;
        z.heart.scale.setScalar(beat);
      }
      z.gutGroup.rotation.z = Math.sin(gaitAngle) * 0.09;
      z.gutGroup.rotation.x = 0.05 + Math.abs(halfStep) * 0.06;
      z.tatterBack.rotation.x = 0.22 + Math.abs(stride) * 0.16;
    }
  };

  applyPose(0);

  return {
    update: (_deltaTime: number, time: number) => {
      applyPose(time);
    },
    getSamplePositions: () => {
      const samples: Array<{ x: number; z: number; r: number }> = [];
      for (const z of rigs) {
        for (let k = 0; k < 24; k++) {
          const p = z.curve.getPointAt(k / 24);
          samples.push({ x: p.x, z: p.z, r: 0.48 });
        }
      }
      return samples;
    },
    measureMaxStanceFootSlide: (durationSec = 4.0, dt = 0.016) => {
      let maxDrift = 0;
      const tmpFoot = new THREE.Vector3();
      for (const z of rigs) {
        let prevStep = -1;
        let lockedFootX = 0;
        let lockedFootZ = 0;
        let lockedSide: 'left' | 'right' = 'right';
        for (let t = 0; t <= durationSec; t += dt) {
          applyPose(t);
          z.root.updateMatrixWorld(true);
          const tSteps = t / z.stepDuration + z.phaseOffset;
          const n = Math.floor(tSteps);
          const isLeftSwing = ((n % 2) + 2) % 2 === 0;
          const stanceSide: 'left' | 'right' = isLeftSwing ? 'right' : 'left';
          const stanceAnkle = stanceSide === 'left' ? z.leftAnkle : z.rightAnkle;
          stanceAnkle.getWorldPosition(tmpFoot);

          if (n !== prevStep || stanceSide !== lockedSide) {
            prevStep = n;
            lockedSide = stanceSide;
            lockedFootX = tmpFoot.x;
            lockedFootZ = tmpFoot.z;
          } else {
            const drift = Math.hypot(tmpFoot.x - lockedFootX, tmpFoot.z - lockedFootZ);
            if (drift > maxDrift) maxDrift = drift;
          }
        }
      }
      return maxDrift;
    },
  };
}
