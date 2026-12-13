/**
 * Shared High-Fidelity Sculptural Geometry & Glossy PBR Material Toolkit
 * for all 8 Mountable 3D Models.
 *
 * Key Architectural Upgrades:
 * - True geodesic / surface-projected curved scutes for turtle carapace (zero protruding box corners)
 * - Continuous CatmullRomCurve3 spline tails with tangent-aligned interlocking armor rings (zero floating gaps)
 * - Full-perimeter 3D tank tread loops with chamfered armored shrouds & glowing multi-ring roadwheels
 * - Tapered beveled lofted hulls, skulls, snouts, and curved armor shrouds
 */

import * as THREE from 'three';
import { createSobelNormalMapCanvas } from '../textures/normalMapHelper';
import { createStylizedMaterial } from '../stylizedLighting';

// ---------------------------------------------------------------------------
// 1. CACHED PROCEDURAL TEXTURES
// ---------------------------------------------------------------------------

let _armorNormalTex: THREE.CanvasTexture | null = null;
let _armorRoughnessTex: THREE.CanvasTexture | null = null;
let _treadTex: THREE.CanvasTexture | null = null;
let _drillTex: THREE.CanvasTexture | null = null;
let _crystalNormalTex: THREE.CanvasTexture | null = null;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function getMountArmorNormalTex(): THREE.CanvasTexture {
  if (_armorNormalTex) return _armorNormalTex;
  const [hc, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#929292';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal surface micro-variation
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
    ctx.fillRect(0, y, 512, 3);
  }

  // Main CNC mecha plate groove + inner bevel frame
  ctx.strokeStyle = '#383838';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 476, 476);

  ctx.strokeStyle = '#c4c4c4';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 464, 464);

  // Cross-subdivision seam lines + angled corner chamfers
  ctx.strokeStyle = '#404040';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(18, 256);
  ctx.lineTo(494, 256);
  ctx.moveTo(256, 18);
  ctx.lineTo(256, 494);
  ctx.moveTo(24, 88);
  ctx.lineTo(88, 24);
  ctx.moveTo(424, 24);
  ctx.lineTo(488, 88);
  ctx.stroke();

  // Machined hex bolts / flush rivets
  const rivets = [
    [46, 46], [466, 46], [46, 234], [234, 46], [278, 46], [466, 234],
    [46, 278], [234, 234], [278, 234], [466, 278], [46, 466], [234, 466],
    [278, 466], [466, 466],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#505050';
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0e0e0';
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const srcData = ctx.getImageData(0, 0, 512, 512).data;
  _armorNormalTex = new THREE.CanvasTexture(createSobelNormalMapCanvas(srcData, 512, 512, 0.85));
  _armorNormalTex.colorSpace = THREE.NoColorSpace;
  _armorNormalTex.wrapS = THREE.RepeatWrapping;
  _armorNormalTex.wrapT = THREE.RepeatWrapping;
  _armorNormalTex.needsUpdate = true;
  _armorNormalTex.userData.isSharedCache = true;
  return _armorNormalTex;
}

export function getMountArmorRoughnessTex(): THREE.CanvasTexture {
  if (_armorRoughnessTex) return _armorRoughnessTex;
  const [c, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#323232';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#989898';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 476, 476);
  ctx.beginPath();
  ctx.moveTo(18, 256);
  ctx.lineTo(494, 256);
  ctx.moveTo(256, 18);
  ctx.lineTo(256, 494);
  ctx.stroke();

  _armorRoughnessTex = new THREE.CanvasTexture(c);
  _armorRoughnessTex.colorSpace = THREE.NoColorSpace;
  _armorRoughnessTex.wrapS = THREE.RepeatWrapping;
  _armorRoughnessTex.wrapT = THREE.RepeatWrapping;
  _armorRoughnessTex.needsUpdate = true;
  _armorRoughnessTex.userData.isSharedCache = true;
  return _armorRoughnessTex;
}

export function getMountTreadTex(): THREE.CanvasTexture {
  if (_treadTex) return _treadTex;
  const [c, ctx] = createCanvas(128, 256);
  ctx.fillStyle = '#151b26';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 22) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(6, y + 2, 116, 11);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(8, y + 13, 112, 6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(16, y + 4, 28, 7);
    ctx.fillRect(84, y + 4, 28, 7);
  }
  _treadTex = new THREE.CanvasTexture(c);
  _treadTex.colorSpace = THREE.SRGBColorSpace;
  _treadTex.wrapS = THREE.RepeatWrapping;
  _treadTex.wrapT = THREE.RepeatWrapping;
  _treadTex.repeat.set(1, 3);
  _treadTex.needsUpdate = true;
  _treadTex.userData.isSharedCache = true;
  return _treadTex;
}

export function getMountDrillTex(): THREE.CanvasTexture {
  if (_drillTex) return _drillTex;
  const [c, ctx] = createCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, '#64748b');
  grad.addColorStop(0.28, '#cbd5e1');
  grad.addColorStop(0.50, '#f8fafc');
  grad.addColorStop(0.74, '#94a3b8');
  grad.addColorStop(1.0, '#475569');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Fine radial CNC lathe brushed steel lines
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(0, y, 512, 2);
  }

  // Helical steel edge machining highlight grooves
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.30)';
  ctx.lineWidth = 4;
  for (let i = -512; i < 1024; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 512, 512);
    ctx.stroke();
  }
  _drillTex = new THREE.CanvasTexture(c);
  _drillTex.colorSpace = THREE.SRGBColorSpace;
  _drillTex.wrapS = THREE.RepeatWrapping;
  _drillTex.wrapT = THREE.RepeatWrapping;
  _drillTex.needsUpdate = true;
  _drillTex.userData.isSharedCache = true;
  return _drillTex;
}

export function getCrystalNormalTex(): THREE.CanvasTexture {
  if (_crystalNormalTex) return _crystalNormalTex;
  const [hc, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d8d8d8' : '#383838';
    ctx.beginPath();
    const x = (i * 113) % 512;
    const y = (i * 211) % 512;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 86, y + 32);
    ctx.lineTo(x + 36, y + 116);
    ctx.closePath();
    ctx.fill();
  }
  const srcData = ctx.getImageData(0, 0, 512, 512).data;
  _crystalNormalTex = new THREE.CanvasTexture(createSobelNormalMapCanvas(srcData, 512, 512, 1.05));
  _crystalNormalTex.colorSpace = THREE.NoColorSpace;
  _crystalNormalTex.wrapS = THREE.RepeatWrapping;
  _crystalNormalTex.wrapT = THREE.RepeatWrapping;
  _crystalNormalTex.needsUpdate = true;
  _crystalNormalTex.userData.isSharedCache = true;
  return _crystalNormalTex;
}

// ---------------------------------------------------------------------------
// 2. SHARED LED & GLOSSY PBR MATERIAL TOOLKIT
// ---------------------------------------------------------------------------

/**
 * Saturated LED emitter material calibrated for ACESFilmicToneMapping:
 * dark rich base + intense saturated emissive + low roughness glass lens finish.
 */
export function createLedMaterial(
  baseHex: number,
  emissiveHex: number,
  emissiveIntensity = 1.65
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: baseHex,
    emissive: emissiveHex,
    emissiveIntensity,
    roughness: 0.14,
    metalness: 0.08,
  });
  mat.userData.isSharedCache = true;
  return mat;
}

/**
 * Translucent AdditiveBlending LED Bloom Halo Material (zero outline, depthWrite: false).
 */
export function createLedHaloMaterial(
  haloHex: number,
  opacity = 0.24
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: haloHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mat.userData.isSharedCache = true;
  return mat;
}

/**
 * Builds a recessed 3-layer LED strip module:
 * dark steel housing -> vivid saturated outer LED bar -> crisp bright inner filament core (+ optional halo).
 */
export function createLedBar(opts: {
  width: number;
  height: number;
  depth: number;
  frameMat: THREE.Material;
  ledMat: THREE.Material;
  hotMat: THREE.Material;
  haloMat?: THREE.Material;
  partName?: string;
}): THREE.Group {
  const g = new THREE.Group();
  const { width, height, depth, frameMat, ledMat, hotMat, haloMat, partName } = opts;

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.008, height + 0.008, depth * 0.85),
    frameMat
  );
  frame.userData.noOutline = true;
  g.add(frame);

  const ledOuter = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), ledMat);
  ledOuter.position.z = depth * 0.16;
  ledOuter.userData.noOutline = true;
  if (partName) ledOuter.name = partName;
  g.add(ledOuter);

  const filament = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.78, height * 0.42, depth * 0.55),
    hotMat
  );
  filament.position.z = depth * 0.36;
  filament.userData.noOutline = true;
  if (partName) filament.name = partName;
  g.add(filament);

  if (haloMat) {
    const halo = new THREE.Mesh(
      new THREE.BoxGeometry(width * 1.24, height * 1.65, depth * 1.35),
      haloMat
    );
    halo.position.z = depth * 0.28;
    halo.userData.noOutline = true;
    g.add(halo);
  }

  return g;
}

export interface MountMaterialSet {
  primary: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  ivory: THREE.MeshStandardMaterial;
  graphite: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  tread: THREE.MeshStandardMaterial;
  eyeGlow: THREE.MeshStandardMaterial;
  energyGlow: THREE.MeshStandardMaterial;
  eyeFrame: THREE.MeshStandardMaterial;
}

const mountMaterialSetCache = new Map<string, MountMaterialSet>();

function markMatShared<T extends THREE.Material>(m: T): T {
  m.userData.isSharedCache = true;
  return m;
}

export function createMountMaterialSet(opts: {
  primaryColor: number;
  secondaryColor: number;
  accentColor: number;
  eyeColor: number;
  energyColor: number;
  ivoryColor?: number;
  goldColor?: number;
  eyeFrameColor?: number;
  primaryMetalness?: number;
  primaryRoughness?: number;
  secondaryMetalness?: number;
  secondaryRoughness?: number;
  clearcoat?: number;
}): MountMaterialSet {
  const key = [
    opts.primaryColor,
    opts.secondaryColor,
    opts.accentColor,
    opts.eyeColor,
    opts.energyColor,
    opts.ivoryColor ?? 0xf4f7fb,
    opts.goldColor ?? 0xf59e0b,
    opts.eyeFrameColor ?? 0x0a1120,
    opts.primaryMetalness ?? 0.34,
    opts.primaryRoughness ?? 0.18,
    opts.secondaryMetalness ?? 0.42,
    opts.secondaryRoughness ?? 0.20,
    opts.clearcoat ?? 0.88,
  ].join('_');

  const cached = mountMaterialSetCache.get(key);
  if (cached) return cached;

  const norm = getMountArmorNormalTex();

  const matSet: MountMaterialSet = {
    primary: markMatShared(createStylizedMaterial('painted_armor', {
      color: opts.primaryColor,
      normalMap: norm,
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughness: opts.primaryRoughness ?? 0.18,
      metalness: opts.primaryMetalness ?? 0.34,
    })),
    secondary: markMatShared(createStylizedMaterial('painted_armor', {
      color: opts.secondaryColor,
      normalMap: norm,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughness: opts.secondaryRoughness ?? 0.20,
      metalness: opts.secondaryMetalness ?? 0.42,
    })),
    accent: markMatShared(createStylizedMaterial('chrome_gold', {
      color: opts.accentColor,
      roughness: 0.14,
      metalness: 0.56,
    })),
    ivory: markMatShared(createStylizedMaterial('painted_armor', {
      color: opts.ivoryColor ?? 0xf4f7fb,
      normalMap: norm,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.14,
      metalness: 0.22,
    })),
    graphite: markMatShared(createStylizedMaterial('metal', {
      color: 0x1b2230,
      roughness: 0.42,
      metalness: 0.74,
    })),
    darkSteel: markMatShared(createStylizedMaterial('metal', {
      color: 0x0d1320,
      roughness: 0.34,
      metalness: 0.86,
    })),
    chrome: markMatShared(createStylizedMaterial('chrome_gold', {
      color: 0xe2e8f0,
      map: getMountDrillTex(),
      roughness: 0.12,
      metalness: 0.94,
    })),
    gold: markMatShared(createStylizedMaterial('chrome_gold', {
      color: opts.goldColor ?? 0xf59e0b,
      roughness: 0.15,
      metalness: 0.90,
    })),
    tread: markMatShared(createStylizedMaterial('matte', {
      color: 0x262f3f,
      map: getMountTreadTex(),
      roughness: 0.76,
      metalness: 0.20,
    })),
    eyeGlow: markMatShared(createLedMaterial(0x0c1a30, opts.eyeColor, 1.85)),
    energyGlow: markMatShared(createLedMaterial(0x0c1a30, opts.energyColor, 1.80)),
    eyeFrame: markMatShared(createStylizedMaterial('metal', {
      color: opts.eyeFrameColor ?? 0x0a1120,
      roughness: 0.28,
      metalness: 0.62,
    })),
  };

  mountMaterialSetCache.set(key, matSet);
  return matSet;
}

// ---------------------------------------------------------------------------
// 3. CUSTOM SCULPTURAL GEOMETRY BUILDERS
// ---------------------------------------------------------------------------

/**
 * Beveled polygon / curved armor plate built from 2D contour points
 */
export function createBeveledPlateGeom(
  points: Array<[number, number]>,
  depth: number,
  bevelSize = 0.008
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geom.center();
  geom.computeVertexNormals();
  return geom;
}

/**
 * Curved blade / crest / mane tine / wing horn with sharp bevels
 */
export function createSculptedBladeGeom(
  width: number,
  length: number,
  thickness: number,
  curveBias = 0.18
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw * 0.65, 0);
  shape.quadraticCurveTo(hw * (0.95 + curveBias), length * 0.35, curveBias * width, length);
  shape.quadraticCurveTo(-hw * (0.95 - curveBias * 0.3), length * 0.42, -hw * 0.65, 0);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.45,
    bevelSize: Math.min(width, thickness) * 0.22,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geom.translate(0, 0, -thickness * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Sharp faceted crystal shard (Borealis horns, dorsal spikes, tail cluster)
 */
export function createFacetedCrystalGeom(
  radius: number,
  length: number,
  sides = 5
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.85, length * 0.14),
    new THREE.Vector2(radius, length * 0.42),
    new THREE.Vector2(radius * 0.42, length * 0.82),
    new THREE.Vector2(0, length),
  ];
  const geom = new THREE.LatheGeometry(pts, sides);
  geom.computeVertexNormals();
  return geom;
}

/**
 * True surface-projected curved scute patch on an ellipsoid turtle dome!
 * Generates a closed, chamfered polygonal scute tile strictly conforming to
 * the ellipsoid (rx, ry, rz) surface — ZERO protruding flat boxes or overlap artifacts.
 */
export function createSurfaceProjectedScuteGeom(opts: {
  rx: number;
  ry: number;
  rz: number;
  centerTheta: number; // azimuth around Y (0 = +Z rear, PI = -Z front)
  centerPhi: number;   // polar angle from top Y+ (0 = crown, PI/2 = equator)
  angularRadiusPhi: number;
  angularRadiusTheta: number;
  sides: number;
  thickness: number;
  rotationOffset?: number;
}): THREE.BufferGeometry {
  const {
    rx,
    ry,
    rz,
    centerTheta,
    centerPhi,
    angularRadiusPhi,
    angularRadiusTheta,
    sides,
    thickness,
    rotationOffset = 0,
  } = opts;

  // Center unit vector on unit sphere
  const sp0 = Math.sin(centerPhi);
  const cp0 = Math.cos(centerPhi);
  const st0 = Math.sin(centerTheta);
  const ct0 = Math.cos(centerTheta);
  const C = new THREE.Vector3(sp0 * st0, cp0, sp0 * ct0).normalize();

  // Singularity-free right-handed tangent basis (T1 x T2 = C)
  let T1: THREE.Vector3;
  let T2: THREE.Vector3;
  if (centerPhi < 0.05) {
    T1 = new THREE.Vector3(1, 0, 0);
    T2 = new THREE.Vector3(0, 0, -1); // T1 x T2 = (0, 1, 0) = C!
  } else {
    const up = new THREE.Vector3(0, 1, 0);
    T1 = new THREE.Vector3().crossVectors(up, C).normalize();
    T2 = new THREE.Vector3().crossVectors(C, T1).normalize();
  }

  const projectUnitDir = (dir: THREE.Vector3, lift: number): THREE.Vector3 => {
    const bx = rx * dir.x;
    const by = ry * Math.max(0.0, dir.y);
    const bz = rz * dir.z;
    const nx = dir.x / rx;
    const ny = Math.max(0.0, dir.y) / ry;
    const nz = dir.z / rz;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    return new THREE.Vector3(
      bx + (nx / nLen) * lift,
      by + (ny / nLen) * lift,
      bz + (nz / nLen) * lift
    );
  };

  const positions: number[] = [];
  const indices: number[] = [];

  const pushV = (v: THREE.Vector3) => {
    positions.push(v.x, v.y, v.z);
    return positions.length / 3 - 1;
  };

  const ringBase: number[] = [];
  const ringBevel: number[] = [];
  const ringTop: number[] = [];

  for (let i = 0; i < sides; i++) {
    const a = rotationOffset + (i / sides) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    const pBase = C.clone()
      .addScaledVector(T1, ca * angularRadiusTheta)
      .addScaledVector(T2, sa * angularRadiusPhi)
      .normalize();
    const pBevel = C.clone()
      .addScaledVector(T1, ca * angularRadiusTheta * 0.90)
      .addScaledVector(T2, sa * angularRadiusPhi * 0.90)
      .normalize();
    const pTop = C.clone()
      .addScaledVector(T1, ca * angularRadiusTheta * 0.68)
      .addScaledVector(T2, sa * angularRadiusPhi * 0.68)
      .normalize();

    ringBase.push(pushV(projectUnitDir(pBase, -0.004)));
    ringBevel.push(pushV(projectUnitDir(pBevel, thickness * 0.65)));
    ringTop.push(pushV(projectUnitDir(pTop, thickness)));
  }

  const centerIdx = pushV(projectUnitDir(C, thickness * 1.12));

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    // Outward side walls (CCW from outside)
    indices.push(ringBase[i], ringBase[next], ringBevel[next]);
    indices.push(ringBase[i], ringBevel[next], ringBevel[i]);
    indices.push(ringBevel[i], ringBevel[next], ringTop[next]);
    indices.push(ringBevel[i], ringTop[next], ringTop[i]);
    // Outward top cap
    indices.push(ringTop[i], ringTop[next], centerIdx);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Continuous Seamless Spline Tail Builder!
 * Uses CatmullRomCurve3 + TubeGeometry for an unbroken mechanical/organic spine,
 * wrapped in tangent-aligned tapered armor sleeve rings (ZERO floating spheres!).
 */
export function createContinuousSplineTail(opts: {
  points: THREE.Vector3[];
  baseRadius: number;
  tipRadius: number;
  ringCount: number;
  coreMat: THREE.Material;
  ringMatA: THREE.Material;
  ringMatB?: THREE.Material;
  glowBandMat?: THREE.Material;
  radialSegs?: number;
}): THREE.Group {
  const g = new THREE.Group();
  const {
    points,
    baseRadius,
    tipRadius,
    ringCount,
    coreMat,
    ringMatA,
    ringMatB,
    glowBandMat,
    radialSegs = 8,
  } = opts;

  const curve = new THREE.CatmullRomCurve3(points);
  const tubularSegs = 18;
  const tubeGeom = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);

  // Taper TubeGeometry vertices continuously from baseRadius -> tipRadius along curve!
  const pos = tubeGeom.attributes.position;
  const ringStride = radialSegs + 1;
  for (let s = 0; s <= tubularSegs; s++) {
    const t = s / tubularSegs;
    const center = curve.getPointAt(t);
    const targetR = baseRadius * (1 - t) + tipRadius * t;
    for (let r = 0; r < ringStride; r++) {
      const idx = s * ringStride + r;
      const vx = pos.getX(idx) - center.x;
      const vy = pos.getY(idx) - center.y;
      const vz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + vx * targetR, center.y + vy * targetR, center.z + vz * targetR);
    }
  }
  tubeGeom.computeVertexNormals();
  g.add(new THREE.Mesh(tubeGeom, coreMat));

  // Add clean interlocking armor sleeve cuffs strictly tangent-aligned along the spline!
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < ringCount; i++) {
    const t = (i + 0.5) / (ringCount + 0.35);
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const r = (baseRadius * (1 - t) + tipRadius * t) * 1.24;
    const segLen = (curve.getLength() / ringCount) * 0.62;

    const cuffGeom = new THREE.CylinderGeometry(r * 0.90, r * 1.06, segLen, 8);
    const mat = ringMatB && i % 2 === 1 ? ringMatB : ringMatA;
    const cuff = new THREE.Mesh(cuffGeom, mat);
    cuff.position.copy(pt);
    cuff.quaternion.setFromUnitVectors(up, tangent);
    g.add(cuff);

    if (glowBandMat && i < ringCount - 1) {
      const bandPt = curve.getPointAt(Math.min(0.98, t + 0.04));
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.92, r * 0.15, 6, 12),
        glowBandMat
      );
      band.position.copy(bandPt);
      band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      g.add(band);
    }
  }

  return g;
}

/**
 * True 3D Spiral Helical Mining Drill Geometry (Mogumogu)
 */
export function createHelicalDrillGeometry(
  baseRadius: number,
  length: number,
  turns = 4.5,
  radialSegs = 26,
  heightSegs = 24
): THREE.BufferGeometry {
  const geom = new THREE.CylinderGeometry(0.005, baseRadius, length, radialSegs, heightSegs, false);
  const pos = geom.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.002) continue;

    const t = (y + length * 0.5) / length;
    const angle = Math.atan2(z, x);
    const ogive = Math.pow(Math.max(0.02, 1 - t), 0.76);
    const phase = angle * 2 + t * Math.PI * 2 * turns;
    const fluteWave = Math.sin(phase);
    const ridgeBoost = 1.0 + (fluteWave > 0 ? fluteWave * 0.25 : fluteWave * 0.13) * (1 - t * 0.40);

    const targetR = baseRadius * ogive * ridgeBoost;
    pos.setXYZ(i, Math.cos(angle) * targetR, y, Math.sin(angle) * targetR);
  }

  geom.rotateX(-Math.PI / 2);
  geom.translate(0, 0, -length * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Tapered Lofted Hull / Snout / Skull Geometry built from cross-section stations along Z
 */
export function createLoftedHullGeom(
  stations: Array<{ z: number; y: number; rx: number; ry: number }>,
  radialSegs = 12
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const st = stations[s];
    for (let r = 0; r <= radialSegs; r++) {
      const a = (r / radialSegs) * Math.PI * 2;
      positions.push(Math.cos(a) * st.rx, st.y + Math.sin(a) * st.ry, st.z);
    }
  }

  const stride = radialSegs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * stride + r;
      const b = a + 1;
      const c = (s + 1) * stride + r;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Cap front & back ends
  const firstCenter = positions.length / 3;
  positions.push(0, stations[0].y, stations[0].z);
  for (let r = 0; r < radialSegs; r++) {
    indices.push(firstCenter, r, r + 1);
  }

  const last = stations.length - 1;
  const lastCenter = positions.length / 3;
  positions.push(0, stations[last].y, stations[last].z);
  const lastStart = last * stride;
  for (let r = 0; r < radialSegs; r++) {
    indices.push(lastCenter, lastStart + r + 1, lastStart + r);
  }

  // Verify positive signed volume so normals always point outward regardless of station order
  let signedVol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const i0 = indices[i] * 3;
    const i1 = indices[i + 1] * 3;
    const i2 = indices[i + 2] * 3;
    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const bx = positions[i1], by = positions[i1 + 1], bz = positions[i1 + 2];
    const cx = positions[i2], cy = positions[i2 + 1], cz = positions[i2 + 2];
    signedVol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (signedVol < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const tmp = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = tmp;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

// ---------------------------------------------------------------------------
// 4. SHARED MECHANICAL SUB-ASSEMBLIES
// ---------------------------------------------------------------------------

export function createJointHub(
  radius: number,
  thickness: number,
  drumMat: THREE.Material,
  ringMat: THREE.Material,
  coreMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, thickness, 12),
    drumMat
  );
  drum.rotation.z = Math.PI / 2;
  g.add(drum);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.92, radius * 0.16, 6, 14),
    ringMat
  );
  ring.rotation.y = Math.PI / 2;
  ring.position.x = thickness * 0.45;
  g.add(ring);

  const ringOpp = ring.clone();
  ringOpp.position.x = -thickness * 0.45;
  g.add(ringOpp);

  if (coreMat) {
    const stud = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.48, 8, 6), coreMat);
    stud.scale.set(0.45, 1, 1);
    stud.position.x = thickness * 0.48;
    g.add(stud);

    const studOpp = stud.clone();
    studOpp.position.x = -thickness * 0.48;
    g.add(studOpp);
  }
  return g;
}

export function createDetailedCannonAssembly(opts: {
  length: number;
  baseRadius: number;
  muzzleRadius: number;
  bodyMat: THREE.Material;
  ringMat: THREE.Material;
  darkMat: THREE.Material;
  glowMat: THREE.Material;
  rings?: number;
}): THREE.Group {
  const g = new THREE.Group();
  const { length, baseRadius, muzzleRadius, bodyMat, ringMat, darkMat, glowMat, rings = 3 } = opts;

  const breech = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 1.18, baseRadius * 1.18, length * 0.28, 12),
    darkMat
  );
  breech.rotation.x = Math.PI / 2;
  breech.position.z = -length * 0.10;
  g.add(breech);

  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius * 0.88, baseRadius * 0.96, length * 0.72, 14),
    bodyMat
  );
  tube.rotation.x = Math.PI / 2;
  tube.position.z = -length * 0.50;
  g.add(tube);

  for (let i = 0; i < rings; i++) {
    const t = 0.24 + (i / Math.max(1, rings)) * 0.44;
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(baseRadius * 1.14, baseRadius * 1.14, length * 0.075, 14),
      i % 2 === 0 ? ringMat : darkMat
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.z = -length * t;
    g.add(collar);
  }

  const muzzleOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(muzzleRadius * 1.18, baseRadius * 0.98, length * 0.22, 14),
    ringMat
  );
  muzzleOuter.rotation.x = Math.PI / 2;
  muzzleOuter.position.z = -length * 0.88;
  g.add(muzzleOuter);

  const muzzleLip = new THREE.Mesh(
    new THREE.TorusGeometry(muzzleRadius * 0.98, muzzleRadius * 0.22, 8, 14),
    ringMat
  );
  muzzleLip.position.z = -length * 0.99;
  g.add(muzzleLip);

  const innerRim = new THREE.Mesh(
    new THREE.CylinderGeometry(muzzleRadius * 0.78, muzzleRadius * 0.78, length * 0.08, 14),
    darkMat
  );
  innerRim.rotation.x = Math.PI / 2;
  innerRim.position.z = -length * 0.96;
  g.add(innerRim);

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(muzzleRadius * 0.65, 10, 8),
    glowMat
  );
  core.scale.set(1, 1, 0.55);
  core.position.z = -length * 0.98;
  g.add(core);

  return g;
}

export function createClawedFoot(opts: {
  toeCount: 3 | 4;
  width: number;
  length: number;
  armorMat: THREE.Material;
  clawMat: THREE.Material;
  soleMat: THREE.Material;
}): THREE.Group {
  const g = new THREE.Group();
  const { toeCount, width, length, armorMat, clawMat, soleMat } = opts;

  // Heavy dark rubber grip pad resting strictly flush on ground y = 0
  const sole = new THREE.Mesh(
    new THREE.CylinderGeometry(width * 0.50, width * 0.56, 0.030, 10),
    soleMat
  );
  sole.scale.set(1, 1, (length / width) * 0.80);
  sole.position.set(0, 0.015, -length * 0.05);
  g.add(sole);

  // Sculpted armored instep bridge
  const bridge = new THREE.Mesh(
    new THREE.SphereGeometry(width * 0.48, 10, 8),
    armorMat
  );
  bridge.scale.set(1.04, 0.68, (length / width) * 0.78);
  bridge.position.set(0, 0.046, -length * 0.02);
  g.add(bridge);

  // Curved sculpted claw geometry (tapered talons instead of flat cones)
  const clawBaseR = width * 0.125;
  const clawLen = length * 0.48;
  const clawPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(clawBaseR, clawLen * 0.16),
    new THREE.Vector2(clawBaseR * 0.82, clawLen * 0.52),
    new THREE.Vector2(clawBaseR * 0.36, clawLen * 0.84),
    new THREE.Vector2(0, clawLen),
  ];
  const clawGeom = new THREE.LatheGeometry(clawPts, 7);
  clawGeom.rotateX(-Math.PI * 0.52);

  // Chunky separated toes + curved metallic claws
  const span = width * 0.92;
  for (let i = 0; i < toeCount; i++) {
    const frac = i / (toeCount - 1) - 0.5;
    const tx = frac * span;
    const angleY = -frac * 0.46;
    const toeGroup = new THREE.Group();
    toeGroup.position.set(tx, 0.028, -length * 0.30);
    toeGroup.rotation.y = angleY;

    const knuckle = new THREE.Mesh(
      new THREE.SphereGeometry(width * 0.178, 8, 6),
      armorMat
    );
    knuckle.scale.set(0.96, 0.82, 1.52);
    knuckle.position.z = -length * 0.11;
    toeGroup.add(knuckle);

    const claw = new THREE.Mesh(clawGeom, clawMat);
    claw.position.set(0, 0.004, -length * 0.21);
    toeGroup.add(claw);

    g.add(toeGroup);
  }
  return g;
}

/**
 * Cohesive Sculpted Quadruped / Biped Biomechanical Limb (Aoba, Pakupaku, Bazooka, Solleon, Borealis, Umbra)
 * Built vertically with true 3D radial Lathe volume, curved outer armor flank shield,
 * circular mechanical joint hubs, trig-compensated lower shin, and bold clawed paw at y = -hipHeight.
 */
export function createSculptedBeastLeg(opts: {
  hipHeight: number;
  sideSign: number;
  isFront: boolean;
  upperRadius: number;
  lowerRadius: number;
  toeCount: 3 | 4;
  footWidth: number;
  footLength: number;
  upperMat: THREE.Material;
  lowerMat: THREE.Material;
  shieldMat: THREE.Material;
  jointDrumMat: THREE.Material;
  jointRingMat: THREE.Material;
  jointCoreMat?: THREE.Material;
  clawMat: THREE.Material;
  soleMat: THREE.Material;
  upperTiltX?: number;
  lowerTiltX?: number;
}): THREE.Group {
  const {
    hipHeight,
    sideSign,
    isFront,
    upperRadius,
    lowerRadius,
    toeCount,
    footWidth,
    footLength,
    upperMat,
    lowerMat,
    shieldMat,
    jointDrumMat,
    jointRingMat,
    jointCoreMat,
    clawMat,
    soleMat,
    upperTiltX = isFront ? -0.12 : 0.28,
    lowerTiltX = isFront ? 0.14 : -0.32,
  } = opts;

  const leg = new THREE.Group();

  // 1. Hip / Shoulder Mechanical Hub (proud on outer face)
  const hipHub = createJointHub(
    upperRadius * 0.82,
    upperRadius * 1.15,
    jointDrumMat,
    jointRingMat,
    jointCoreMat
  );
  hipHub.position.x = sideSign * upperRadius * 0.12;
  leg.add(hipHub);

  // 2. Sculpted Vertical Muscular Upper Thigh / Shoulder (LatheGeometry with anatomical taper!)
  const upperLen = hipHeight * 0.54;
  const thighPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(upperRadius * 0.98, upperLen * 0.16),
    new THREE.Vector2(upperRadius * 1.12, upperLen * 0.44),
    new THREE.Vector2(upperRadius * 0.90, upperLen * 0.80),
    new THREE.Vector2(lowerRadius * 1.08, upperLen),
  ];
  const thighGeom = new THREE.LatheGeometry(thighPts, 11);
  thighGeom.rotateX(Math.PI); // Extend downward along -Y from 0 to -upperLen
  thighGeom.computeVertexNormals();

  const upperPivot = new THREE.Group();
  upperPivot.rotation.x = upperTiltX;
  leg.add(upperPivot);

  const upperMesh = new THREE.Mesh(thighGeom, upperMat);
  upperMesh.scale.set(0.92, 1, 1.22);
  upperPivot.add(upperMesh);

  // Curved outer armor shield / shoulder pauldron hugging the upper limb
  const armorGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(upperRadius * 1.10, lowerRadius * 1.16, upperLen * 0.76, 8, 1, false, -0.88, 1.76),
    shieldMat
  );
  armorGuard.position.set(sideSign * upperRadius * 0.18, -upperLen * 0.44, 0);
  armorGuard.rotation.y = sideSign < 0 ? -Math.PI / 2 : Math.PI / 2;
  upperPivot.add(armorGuard);

  // Compute knee world position in leg-local space
  const kneeY = -Math.cos(upperTiltX) * upperLen;
  const kneeZ = -Math.sin(upperTiltX) * upperLen;

  // 3. Articulated Knee / Elbow Hub
  const kneeHub = createJointHub(
    lowerRadius * 1.02,
    lowerRadius * 1.55,
    jointDrumMat,
    jointRingMat,
    jointCoreMat
  );
  kneeHub.position.set(0, kneeY, kneeZ);
  leg.add(kneeHub);

  // 4. Trig-Compensated Lower Forearm / Shin down to Ankle (zero gap regardless of tilt!)
  const verticalSpan = Math.max(0.04, hipHeight + kneeY - 0.032);
  const lowerLen = verticalSpan / Math.max(0.58, Math.cos(lowerTiltX));
  const shinGeom = new THREE.CylinderGeometry(lowerRadius * 1.08, lowerRadius * 0.94, lowerLen, 10);
  const lowerPivot = new THREE.Group();
  lowerPivot.position.set(0, kneeY, kneeZ);
  lowerPivot.rotation.x = lowerTiltX;
  leg.add(lowerPivot);

  const shinMesh = new THREE.Mesh(shinGeom, lowerMat);
  shinMesh.position.y = -lowerLen * 0.5;
  lowerPivot.add(shinMesh);

  // Lower shin front guard plate
  const shinGuard = new THREE.Mesh(
    new THREE.BoxGeometry(lowerRadius * 1.35, lowerLen * 0.66, lowerRadius * 0.72),
    shieldMat
  );
  shinGuard.position.set(0, -lowerLen * 0.48, -lowerRadius * 0.52);
  lowerPivot.add(shinGuard);

  // Ankle armor cuff
  const ankleZ = kneeZ - Math.sin(lowerTiltX) * lowerLen;
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(lowerRadius * 1.08, lowerRadius * 0.26, 6, 12),
    jointRingMat
  );
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, -hipHeight + 0.052, ankleZ);
  leg.add(cuff);

  // 5. Bold Clawed Paw strictly flush at y = -hipHeight (world y = 0!)
  const foot = createClawedFoot({
    toeCount,
    width: footWidth,
    length: footLength,
    armorMat: upperMat,
    clawMat,
    soleMat,
  });
  foot.position.set(0, -hipHeight, ankleZ - 0.014);
  leg.add(foot);

  return leg;
}

/**
 * Full-Perimeter 3D Crawler Tank Tread Assembly (Mogumogu / Overdrive)
 * Wraps real 3D track teeth around the entire stadium perimeter, with beveled angled
 * armor mudguards and deeply recessed glowing multi-spoke roadwheels!
 */
export function createTankTreadAssembly(opts: {
  length: number;
  height: number;
  width: number;
  wheelCount: number;
  treadMat: THREE.Material;
  armorMat: THREE.Material;
  darkMat: THREE.Material;
  wheelRingMat: THREE.Material;
  wheelGlowMat: THREE.Material;
  sideSign: number;
}): THREE.Group {
  const g = new THREE.Group();
  const {
    length,
    height,
    width,
    wheelCount,
    treadMat,
    armorMat,
    darkMat,
    wheelRingMat,
    wheelGlowMat,
    sideSign,
  } = opts;

  const r = height * 0.48;
  const span = length - height;

  // Inner dark track housing
  const trackShape = new THREE.Shape();
  trackShape.moveTo(-span * 0.5, -r);
  trackShape.lineTo(span * 0.5, -r);
  trackShape.absarc(span * 0.5, 0, r, -Math.PI / 2, Math.PI / 2, false);
  trackShape.lineTo(-span * 0.5, r);
  trackShape.absarc(-span * 0.5, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);

  const trackGeom = new THREE.ExtrudeGeometry(trackShape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 8,
  });
  trackGeom.center();
  trackGeom.rotateY(Math.PI / 2);
  const trackBelt = new THREE.Mesh(trackGeom, treadMat);
  trackBelt.position.y = r + 0.008;
  g.add(trackBelt);

  // 3D Tread cleats wrapping continuously around ALL of the perimeter (top, bottom, front & back arcs)
  const cleatGeom = new THREE.BoxGeometry(width + 0.018, 0.013, 0.022);
  const perimCount = 16;
  const halfSpan = span * 0.5;
  const straightLen = span;
  const arcLen = Math.PI * r;
  const totalPerim = 2 * straightLen + 2 * arcLen;

  for (let i = 0; i < perimCount; i++) {
    let d = (i / perimCount) * totalPerim;
    let cz = 0;
    let cy = 0;
    let rx = 0;
    if (d < straightLen) {
      // Top run
      cz = -halfSpan + d;
      cy = r * 2 + 0.01;
      rx = 0;
    } else if (d < straightLen + arcLen) {
      // Rear arc
      const a = ((d - straightLen) / arcLen) * Math.PI;
      cz = halfSpan + Math.sin(a) * (r + 0.006);
      cy = r + 0.008 + Math.cos(a) * (r + 0.006);
      rx = a;
    } else if (d < 2 * straightLen + arcLen) {
      // Bottom run
      cz = halfSpan - (d - straightLen - arcLen);
      cy = 0.006;
      rx = Math.PI;
    } else {
      // Front arc
      const a = ((d - 2 * straightLen - arcLen) / arcLen) * Math.PI;
      cz = -halfSpan - Math.sin(a) * (r + 0.006);
      cy = r + 0.008 - Math.cos(a) * (r + 0.006);
      rx = -a;
    }
    const cleat = new THREE.Mesh(cleatGeom, darkMat);
    cleat.position.set(0, cy, cz);
    cleat.rotation.x = rx;
    g.add(cleat);
  }

  // Chamfered angled armored mudguard shroud
  const fenderProfile = createBeveledPlateGeom(
    [
      [-span * 0.56, -0.024],
      [-span * 0.42, 0.022],
      [span * 0.42, 0.022],
      [span * 0.56, -0.024],
    ],
    width + 0.022,
    0.008
  );
  fenderProfile.rotateY(Math.PI / 2);
  const fender = new THREE.Mesh(fenderProfile, armorMat);
  fender.position.set(sideSign * 0.005, height * 0.96, 0);
  g.add(fender);

  // Recessed multi-ring illuminated roadwheels
  const wheelRadius = r * 0.72;
  for (let w = 0; w < wheelCount; w++) {
    const wz = -span * 0.44 + (w / Math.max(1, wheelCount - 1)) * span * 0.88;
    const wheelGroup = new THREE.Group();
    wheelGroup.name = `roadWheel_${w}`;
    wheelGroup.position.set(sideSign * (width * 0.5 + 0.006), r + 0.008, wz);

    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.02, 12),
      darkMat
    );
    tire.rotation.z = Math.PI / 2;
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius * 0.76, 0.011, 6, 12),
      wheelRingMat
    );
    rim.rotation.y = Math.PI / 2;
    rim.position.x = sideSign * 0.009;
    wheelGroup.add(rim);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(wheelRadius * 0.48, 0.009, 6, 12),
      wheelGlowMat
    );
    glowRing.rotation.y = Math.PI / 2;
    glowRing.position.x = sideSign * 0.011;
    wheelGroup.add(glowRing);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(wheelRadius * 0.30, wheelRadius * 0.30, 0.024, 8),
      wheelGlowMat
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideSign * 0.007;
    wheelGroup.add(hub);

    g.add(wheelGroup);
  }

  return g;
}

export interface SaddleOptions {
  /** Horizontal half-spread for footrest stirrups in mount-local space (default 0.172) */
  stirrupSpreadX?: number;
  /** Vertical drop from saddle seat top to footrest pads in mount-local space (default 0.128) */
  stirrupDropY?: number;
  /** Forward Z offset from seat center to footrest pads in mount-local -Z (default -0.165) */
  stirrupForwardZ?: number;
  /** Optional twin side-arch pylons straddling a centered weapon/cannon underneath */
  archClearanceHeight?: number;
  /** Overall scale multiplier (default 1.0) */
  scale?: number;
}

/**
 * Ergonomic Cyber-Rider Mech Saddle Assembly
 * - Seat cushion top surface sits strictly at local y = +0.016
 * - Includes wide bucket cushion, thigh bolsters, front grab handles, low lumbar support,
 *   and cantilevered armored footrest stirrups aligned to the seated robot's boots.
 */
let _saddleLeatherMat: THREE.MeshStandardMaterial | null = null;
let _saddlePadMat: THREE.MeshStandardMaterial | null = null;
let _saddleFrameMat: THREE.MeshStandardMaterial | null = null;
const saddleTrimMatCache = new Map<number, THREE.MeshStandardMaterial>();

function getSaddleMats(accentColor: number) {
  if (!_saddleLeatherMat) {
    _saddleLeatherMat = markMatShared(createStylizedMaterial('matte', {
      color: 0x1e293b,
      roughness: 0.40,
      metalness: 0.14,
    }));
  }
  if (!_saddlePadMat) {
    _saddlePadMat = markMatShared(createStylizedMaterial('matte', {
      color: 0x334155,
      roughness: 0.56,
      metalness: 0.10,
    }));
  }
  if (!_saddleFrameMat) {
    _saddleFrameMat = markMatShared(createStylizedMaterial('metal', {
      color: 0x0f172a,
      roughness: 0.32,
      metalness: 0.82,
    }));
  }
  let trimMat = saddleTrimMatCache.get(accentColor);
  if (!trimMat) {
    trimMat = markMatShared(createStylizedMaterial('chrome_gold', {
      color: accentColor,
      roughness: 0.16,
      metalness: 0.72,
    }));
    saddleTrimMatCache.set(accentColor, trimMat);
  }
  return {
    leatherMat: _saddleLeatherMat,
    padMat: _saddlePadMat,
    frameMat: _saddleFrameMat,
    trimMat,
  };
}

export function createSculptedSaddle(accentColor: number, opts?: SaddleOptions): THREE.Group {
  const g = new THREE.Group();
  const s = opts?.scale ?? 1.0;
  const stirrupX = (opts?.stirrupSpreadX ?? 0.172) / s;
  const stirrupY = -(opts?.stirrupDropY ?? 0.128) / s + 0.016;
  const stirrupZ = (opts?.stirrupForwardZ ?? -0.165) / s;

  const { leatherMat, padMat, frameMat, trimMat } = getSaddleMats(accentColor);

  // 1. Optional Twin Side Arch Pylons (straddling Pakupaku's cannon or high mount spine)
  if (opts?.archClearanceHeight && opts.archClearanceHeight > 0) {
    const h = opts.archClearanceHeight / s;
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, h, 0.14),
        frameMat
      );
      pylon.position.set(side * 0.098, -h * 0.5 - 0.008, 0.01);
      g.add(pylon);

      const pylonTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, h * 0.65, 0.045),
        trimMat
      );
      pylonTrim.position.set(side * 0.100, -h * 0.48 - 0.008, -0.02);
      g.add(pylonTrim);
    }
  }

  // 2. Structural Armored Seat Chassis Plate
  const chassisPlate = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.122, 0.105], [0.122, 0.105], [0.102, -0.105], [-0.102, -0.105]],
      0.022,
      0.006
    ),
    frameMat
  );
  chassisPlate.rotation.x = -Math.PI / 2;
  chassisPlate.position.set(0, -0.006, 0);
  g.add(chassisPlate);

  // 3. Contoured Bucket Seat Cushion (Top surface flush at local y = +0.016!)
  const cushion = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.106, 0.092], [0.106, 0.092], [0.086, -0.092], [-0.086, -0.092]],
      0.020,
      0.006
    ),
    leatherMat
  );
  cushion.rotation.x = -Math.PI / 2;
  cushion.position.set(0, 0.006, 0);
  g.add(cushion);

  // Soft center seat insert pad (flush at y = +0.016)
  const centerPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.135, 0.012, 0.14),
    padMat
  );
  centerPad.position.set(0, 0.010, 0.005);
  g.add(centerPad);

  // 4. Sculpted Front Pommel & Twin Handgrip Bars (for rider arms)
  const pommel = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.072, 0.026], [0.072, 0.026], [0.052, -0.020], [-0.052, -0.020]],
      0.026,
      0.005
    ),
    trimMat
  );
  pommel.position.set(0, 0.026, -0.098);
  pommel.rotation.x = 0.34;
  g.add(pommel);

  for (const side of [-1, 1]) {
    const gripMount = new THREE.Mesh(
      new THREE.CylinderGeometry(0.010, 0.012, 0.042, 8),
      frameMat
    );
    gripMount.position.set(side * 0.078, 0.036, -0.095);
    gripMount.rotation.z = -side * 0.45;
    gripMount.rotation.x = 0.25;
    g.add(gripMount);

    const handleBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.048, 10),
      trimMat
    );
    handleBar.rotation.z = Math.PI / 2;
    handleBar.position.set(side * 0.102, 0.048, -0.104);
    g.add(handleBar);
  }

  // 5. Low Contoured Lumbar Backrest (clears robot backpacks/dishes/wings!)
  const backrest = new THREE.Mesh(
    createBeveledPlateGeom(
      [[-0.095, 0.042], [0.095, 0.042], [0.078, -0.032], [-0.078, -0.032]],
      0.022,
      0.005
    ),
    trimMat
  );
  backrest.position.set(0, 0.048, 0.108);
  backrest.rotation.x = -0.32;
  g.add(backrest);

  const backPad = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.052, 0.016),
    leatherMat
  );
  backPad.position.set(0, 0.048, 0.096);
  backPad.rotation.x = -0.32;
  g.add(backPad);

  // 6. Side Thigh Bolsters & Cantilevered Armored Stirrup Footrests
  for (const side of [-1, 1]) {
    const bolster = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.040, 0.155),
      trimMat
    );
    bolster.position.set(side * 0.122, 0.020, 0.005);
    bolster.rotation.z = side * 0.28;
    g.add(bolster);

    // Strut connecting saddle frame cleanly down & forward to foot-pedal
    const startV = new THREE.Vector3(side * 0.118, -0.004, -0.048);
    const endV = new THREE.Vector3(side * stirrupX, stirrupY + 0.006, stirrupZ + 0.035);
    const strutLen = startV.distanceTo(endV);
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.010, strutLen, 8),
      frameMat
    );
    strut.position.copy(startV).lerp(endV, 0.5);
    strut.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      endV.clone().sub(startV).normalize()
    );
    g.add(strut);

    // Armored Footrest Pedal Pad + Heel Guard
    const footPedal = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.016, 0.088),
      frameMat
    );
    footPedal.position.set(side * stirrupX, stirrupY, stirrupZ);
    footPedal.rotation.x = 0.12;
    g.add(footPedal);

    const pedalTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.010, 0.022),
      trimMat
    );
    pedalTrim.position.set(side * stirrupX, stirrupY + 0.008, stirrupZ - 0.036);
    pedalTrim.rotation.x = 0.12;
    g.add(pedalTrim);
  }

  g.scale.setScalar(s);
  return g;
}
