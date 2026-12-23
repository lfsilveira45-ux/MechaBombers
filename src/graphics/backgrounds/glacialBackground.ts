import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import type { OccluderBox } from '../occlusionCuller';
import { mergeStaticGroupMeshes } from '../outlineUtils';
import { createTexture, createLinearDataTexture } from './backgroundTextureUtils';

let cachedConiferGeoms: {
  trunk: THREE.BufferGeometry;
  mound: THREE.BufferGeometry;
  tiersFoliage: THREE.BufferGeometry[];
  tiersSnow: THREE.BufferGeometry[];
} | null = null;

function getCachedConiferGeoms() {
  if (!cachedConiferGeoms) {
    const trunk = new THREE.CylinderGeometry(0.16, 0.36, 1.5, 7);
    const mound = new THREE.SphereGeometry(0.65, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.48);
    mound.scale(1.0, 0.38, 1.0);
    const tiersFoliage = [
      buildFlutedConiferTierGeom(1.56, 1.80, 10, false),
      buildFlutedConiferTierGeom(1.26, 1.54, 9, false),
      buildFlutedConiferTierGeom(0.95, 1.32, 8, false),
      buildFlutedConiferTierGeom(0.60, 1.06, 7, false),
    ];
    const tiersSnow = [
      buildFlutedConiferTierGeom(1.52, 1.64, 10, true),
      buildFlutedConiferTierGeom(1.22, 1.42, 9, true),
      buildFlutedConiferTierGeom(0.91, 1.22, 8, true),
      buildFlutedConiferTierGeom(0.57, 0.98, 7, true),
    ];
    for (const g of [trunk, mound, ...tiersFoliage, ...tiersSnow]) {
      g.userData.isSharedCache = true;
    }
    cachedConiferGeoms = { trunk, mound, tiersFoliage, tiersSnow };
  }
  return cachedConiferGeoms;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const hash = (px: number, pz: number) => {
    const h = Math.sin(px * 127.1 + pz * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  };

  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, ux), THREE.MathUtils.lerp(c, d, ux), uz);
}

function ridgedFbm(x: number, z: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 1.0;
  let weight = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2D(x * freq, z * freq) * 2.0 - 1.0;
    let ridge = 1.0 - Math.abs(n);
    ridge = ridge * ridge * weight;
    weight = THREE.MathUtils.clamp(ridge * 1.6, 0.25, 1.0);
    sum += ridge * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

function getCachedTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  key: string,
  srgb = true
): THREE.Texture {
  const scopedKey = `glacial_${key}`;
  return srgb
    ? createTexture(w, h, draw, scopedKey)
    : createLinearDataTexture(w, h, draw, scopedKey);
}

function drawSnowflakeCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  lineWidth: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    const c1 = radius * 0.65;
    const w1 = radius * 0.25;
    ctx.beginPath();
    ctx.moveTo(-w1, -c1 + w1 * 0.65);
    ctx.lineTo(0, -c1);
    ctx.lineTo(w1, -c1 + w1 * 0.65);
    ctx.stroke();

    const c2 = radius * 0.36;
    const w2 = radius * 0.16;
    ctx.beginPath();
    ctx.moveTo(-w2, -c2 + w2 * 0.65);
    ctx.lineTo(0, -c2);
    ctx.lineTo(w2, -c2 + w2 * 0.65);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -radius, lineWidth * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const r = radius * 0.15;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function buildFlutedConiferTierGeom(
  bottomRadius: number,
  height: number,
  lobes = 10,
  isSnowBlanket = false
): THREE.BufferGeometry {
  const radialSegs = lobes * 2;
  const heightSegs = 3;
  const raw = new THREE.ConeGeometry(bottomRadius, height, radialSegs, heightSegs, isSnowBlanket);
  const pos = raw.attributes.position as THREE.BufferAttribute;
  const halfH = height * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const rHoriz = Math.hypot(x, z);
    if (rHoriz < 0.0001) continue;

    const t = THREE.MathUtils.clamp((halfH - y) / height, 0, 1);
    const angle = Math.atan2(z, x);

    const lobeWave = Math.cos(angle * lobes);
    const secondaryWave = Math.sin(angle * (lobes * 2) + t * 2.2) * 0.28;
    const radialStretch = 1.0 + (lobeWave * 0.15 + secondaryWave * 0.05) * Math.pow(t, 0.82);
    const droop = -0.15 * height * Math.pow(t, 2.15) * (0.75 + 0.25 * lobeWave);

    if (isSnowBlanket) {
      const snowLift = 0.058 * height * (1.0 - t * 0.44) + 0.03 * lobeWave * t;
      pos.setXYZ(
        i,
        x * radialStretch * 0.96,
        y * 0.82 + halfH * 0.18 + droop * 0.8 + snowLift,
        z * radialStretch * 0.96
      );
    } else {
      pos.setXYZ(i, x * radialStretch, y + droop, z * radialStretch);
    }
  }

  raw.computeVertexNormals();
  return raw;
}

function createRiverRibbonGeom(
  centerFn: (z: number) => number,
  zMin: number,
  zMax: number,
  steps: number,
  halfWidthFn: (z: number) => number,
  yOffset: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const z = THREE.MathUtils.lerp(zMin, zMax, frac);
    const cx = centerFn(z);
    const hw = halfWidthFn(z);

    const dz = 0.25;
    const dx = centerFn(z + dz) - centerFn(z - dz);
    const tx = dx;
    const tz = dz * 2;
    const tLen = Math.hypot(tx, tz) || 1;
    const nx = tz / tLen;
    const nz = -tx / tLen;

    positions.push(cx - nx * hw, yOffset, z - nz * hw);
    normals.push(0, 1, 0);
    uvs.push(0, frac * 11);

    positions.push(cx + nx * hw, yOffset, z + nz * hw);
    normals.push(0, 1, 0);
    uvs.push(1, frac * 11);

    if (i < steps) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  return geom;
}

function buildRealisticAlpineRangeGeom(
  centerX: number,
  northEdge: number,
  centerZ: number,
  isLowQuality = false
): THREE.BufferGeometry {
  const spanX = 230;
  const spanZ = 62;
  const segX = isLowQuality ? 112 : 148;
  const segZ = isLowQuality ? 30 : 40;
  const geom = new THREE.PlaneGeometry(spanX, spanZ, segX, segZ);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position as THREE.BufferAttribute;
  const baseNorthZ = northEdge - 34;

  // Step 1: Sculpt realistic multi-peak alpine massif with sharp ridged multifractal valleys
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);

    // Curve the range slightly forward on the left/right wings so wide cameras never see flat cutoffs
    const wingBend = Math.pow(Math.abs(lx) / 115, 2.0) * 14.0;
    const wx = centerX + lx;
    const wz = baseNorthZ + lz + wingBend;
    pos.setX(i, wx);
    pos.setZ(i, wz);

    // Taper smoothly down to ground level near front foot (lz -> +spanZ/2) and far edge (lz -> -spanZ/2)
    const zNorm = (lz + spanZ * 0.5) / spanZ; // 0 = far back, 1 = front foot
    const frontFootFade = THREE.MathUtils.smoothstep(1.0 - zNorm, 0.04, 0.42);
    const backFade = THREE.MathUtils.smoothstep(zNorm, 0.0, 0.18);
    const xEdgeFade = THREE.MathUtils.smoothstep(1.0 - Math.abs(lx) / (spanX * 0.5), 0.0, 0.12);
    const envelope = frontFootFade * backFade * xEdgeFade;

    // Dramatic alpine ridge spires + glacial cirque saddle behind the Citadel center
    const ridgeMain = ridgedFbm((wx - centerX) * 0.048 + 4.2, wz * 0.055 - 2.1, 5);
    const cragDetail = ridgedFbm((wx - centerX) * 0.14 - 1.7, wz * 0.14 + 3.4, 3);
    const macroPeak = Math.pow(
      0.55 + 0.45 * Math.sin((wx - centerX) * 0.085 + 0.6) * Math.cos(wz * 0.06),
      1.3
    );

    // Subtle saddle right behind central Citadel spire so Citadel roof silhouette pops cleanly against snowy peaks
    const centerSaddle = 1.0 - 0.24 * Math.exp(-Math.pow((wx - centerX) / 14.0, 2));

    const elev =
      envelope *
      centerSaddle *
      (4.5 + ridgeMain * 23.5 * macroPeak + cragDetail * 4.2);

    pos.setY(i, elev - 0.2);
  }

  geom.computeVertexNormals();

  // Step 2: Assign slope- and altitude-driven rock/granite vs alpine snow vertex colors
  const norm = geom.attributes.normal as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cGraniteDark = new THREE.Color(0x1f304a);
  const cGraniteSlate = new THREE.Color(0x415b80);
  const cSnowShadow = new THREE.Color(0xa6c6ea);
  const cSnowBright = new THREE.Color(0xf4f9ff);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);

    const snowSlopeFactor = THREE.MathUtils.smoothstep(ny, 0.48, 0.80);
    const altSnowBonus = THREE.MathUtils.smoothstep(y, 12.0, 24.0) * 0.28;
    const snowAmount = THREE.MathUtils.clamp(snowSlopeFactor + altSnowBonus, 0.04, 1.0);

    const rockTone = THREE.MathUtils.clamp(valueNoise2D(x * 0.18, z * 0.18), 0, 1);
    tmp.copy(cGraniteDark).lerp(cGraniteSlate, rockTone);

    const snowShade = THREE.MathUtils.clamp(
      0.45 + 0.55 * THREE.MathUtils.smoothstep(y, 3.0, 18.0) - (1.0 - ny) * 0.3,
      0.15,
      1.0
    );
    const snowCol = cSnowShadow.clone().lerp(cSnowBright, snowShade);
    tmp.lerp(snowCol, snowAmount);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Keep reference to centerZ unused warning clean
  void centerZ;
  return geom;
}

export function createGlacialBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const isLowQuality = options?.graphicsPreset === 'performance' || Boolean(options?.isMobile);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const occluders: OccluderBox[] = [];
  const animatedExclude = new Set<THREE.Object3D>();
  const glacialBanners: Array<{ mesh: THREE.Mesh; phase: number }> = [];

  const westEdge = -1.35;
  const eastEdge = cols + 0.35;
  const northEdge = -1.35;
  const southEdge = rows + 0.35;

  // Serpentine Frozen Rivers (West & East) with clean inner & outer snowbanks
  const riverWestX = (z: number) => {
    const t = z - centerZ;
    return westEdge - 5.05 + Math.sin(t * 0.24 + 0.95) * 1.05 - Math.max(0, t - 2.6) * 0.40;
  };
  const riverEastX = (z: number) => {
    const t = z - centerZ;
    return eastEdge + 4.95 - Math.sin(t * 0.23 - 0.55) * 1.25 + Math.max(0, t - 2.2) * 0.40;
  };
  const riverHalfWidth = (z: number) => {
    const t = z - centerZ;
    return 1.26 + 0.20 * Math.sin(t * 0.31 + 1.2) + Math.max(0, t - 4.0) * 0.05;
  };

  // Safe placement for the Ruined Stone Archway strictly WEST of the West River (zero overlap)
  const archX = westEdge - 9.85;
  const archZ = centerZ - 2.2;
  const archRotY = 0.32;

  // ============================================================================
  // 1. PROCEDURAL TEXTURES
  // ============================================================================
  const snowTex = getCachedTex(512, 512, (ctx, w, h) => {
    const rng = makeRng(2101);
    ctx.fillStyle = '#edf5ff';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rng() > 0.45 ? 'rgba(204, 224, 248, 0.48)' : 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h, 12 + rng() * 28, 6 + rng() * 14, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.65)' : 'rgba(186,214,244,0.35)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
  }, 'glacial_tundra_snow_v4');
  const snowRep = options?.isStoryOpenWorld ? 28 : 16;
  snowTex.repeat.set(snowRep, snowRep);

  const snowNorm = getCachedTex(256, 256, (ctx, w, h) => {
    const rng = makeRng(2102);
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const r = 8 + rng() * 18;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(165, 165, 255, 0.45)');
      g.addColorStop(1, 'rgba(128, 128, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 'glacial_tundra_snow_norm_v4', false);
  snowNorm.repeat.set(snowRep, snowRep);

  const nordicStoneTex = getCachedTex(512, 512, (ctx, w, h) => {
    const rng = makeRng(2103);
    ctx.fillStyle = '#18273e';
    ctx.fillRect(0, 0, w, h);

    const rowsN = 5;
    const rowH = h / rowsN;
    for (let r = 0; r < rowsN; r++) {
      const y = r * rowH + 4;
      const bh = rowH - 8;
      const colsN = 3;
      const bw = w / colsN;
      const offset = r % 2 === 1 ? bw * 0.5 : 0;
      for (let c = -1; c <= colsN; c++) {
        const bx = c * bw + offset + 4;
        const shade = 48 + Math.floor(rng() * 26);
        ctx.fillStyle = `rgb(${shade}, ${shade + 18}, ${shade + 44})`;
        ctx.fillRect(bx, y, bw - 8, bh);

        ctx.fillStyle = 'rgba(186, 226, 255, 0.18)';
        ctx.fillRect(bx, y, bw - 8, 5);
        ctx.fillRect(bx, y, 5, bh);

        ctx.fillStyle = 'rgba(8, 18, 34, 0.45)';
        ctx.fillRect(bx, y + bh - 5, bw - 8, 5);
        ctx.fillRect(bx + bw - 13, y, 5, bh);

        for (let k = 0; k < 26; k++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(4,10,20,0.20)';
          ctx.fillRect(bx + 6 + rng() * (bw - 20), y + 6 + rng() * (bh - 14), 4, 3);
        }
      }
    }
    ctx.fillStyle = 'rgba(219, 234, 254, 0.14)';
    for (let i = 0; i < 200; i++) {
      ctx.fillRect(rng() * w, rng() * h, 6, 2);
    }
  }, 'glacial_nordic_stone_v4');
  nordicStoneTex.repeat.set(2, 2);

  const nordicTrimTex = getCachedTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#253c5e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#476a96';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillStyle = '#111f33';
    ctx.fillRect(0, h - 14, w, 14);
    for (let x = 0; x < w; x += 64) {
      ctx.strokeStyle = '#6ec8f5';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 12, 26, 40, h - 52);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillRect(x + 28, 38, 8, h - 76);
    }
  }, 'glacial_nordic_rune_trim_v4');

  const barkTex = getCachedTex(256, 512, (ctx, w, h) => {
    const rng = makeRng(2104);
    ctx.fillStyle = '#2d1c13';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#180e08';
    ctx.lineWidth = 4;
    for (let x = 0; x <= w; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 26) {
        ctx.lineTo(x + Math.sin(y * 0.08 + x) * 4, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(226, 240, 255, 0.28)';
    for (let i = 0; i < 160; i++) {
      ctx.fillRect(rng() * w, rng() * h, 3, 2);
    }
  }, 'glacial_pine_bark_v4');
  barkTex.repeat.set(2, 3);

  const pineTex = getCachedTex(256, 256, (ctx, w, h) => {
    const rng = makeRng(2105);
    ctx.fillStyle = '#0c3b28';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 950; i++) {
      const x = rng() * w;
      const y = rng() * h;
      const len = 6 + rng() * 11;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle = rng() > 0.35 ? '#124e35' : '#1b6645';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = 'rgba(224, 244, 255, 0.26)';
      ctx.fillRect(rng() * w, rng() * h, 2.5, 2.5);
    }
  }, 'glacial_pine_needles_v4');
  pineTex.repeat.set(3, 2);

  const riverWaterTex = getCachedTex(512, 512, (ctx, w, h) => {
    const rng = makeRng(2106);
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, '#063d73');
    bg.addColorStop(0.25, '#0975bd');
    bg.addColorStop(0.5, '#1ac7ff');
    bg.addColorStop(0.75, '#0975bd');
    bg.addColorStop(1, '#063d73');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 42; i++) {
      const x = 40 + rng() * (w - 80);
      const y = rng() * h;
      const g = ctx.createLinearGradient(x, y - 60, x, y + 60);
      g.addColorStop(0, 'rgba(165, 243, 252, 0)');
      g.addColorStop(0.5, 'rgba(165, 243, 252, 0.45)');
      g.addColorStop(1, 'rgba(165, 243, 252, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 3 + rng() * 5;
      ctx.beginPath();
      ctx.moveTo(x, y - 60);
      ctx.quadraticCurveTo(x + (rng() - 0.5) * 28, y, x, y + 60);
      ctx.stroke();
    }
  }, 'glacial_river_water_v4');

  const riverIceCrackTex = getCachedTex(512, 512, (ctx, w, h) => {
    const rng = makeRng(2107);
    ctx.clearRect(0, 0, w, h);

    const leftEdge = ctx.createLinearGradient(0, 0, 96, 0);
    leftEdge.addColorStop(0, 'rgba(240, 249, 255, 0.92)');
    leftEdge.addColorStop(0.6, 'rgba(186, 230, 253, 0.45)');
    leftEdge.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = leftEdge;
    ctx.fillRect(0, 0, 96, h);

    const rightEdge = ctx.createLinearGradient(w - 96, 0, w, 0);
    rightEdge.addColorStop(0, 'rgba(186, 230, 253, 0)');
    rightEdge.addColorStop(0.4, 'rgba(186, 230, 253, 0.45)');
    rightEdge.addColorStop(1, 'rgba(240, 249, 255, 0.92)');
    ctx.fillStyle = rightEdge;
    ctx.fillRect(w - 96, 0, 96, h);

    ctx.strokeStyle = 'rgba(236, 254, 255, 0.90)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 38; i++) {
      let cx = 48 + rng() * (w - 96);
      let cy = rng() * h;
      ctx.lineWidth = 1.6 + rng() * 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 4; seg++) {
        cx += (rng() - 0.5) * 90;
        cy += (rng() - 0.2) * 75;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }, 'glacial_river_ice_cracks_v4');

  const bannerTex = getCachedTex(256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    ctx.moveTo(14, 12);
    ctx.lineTo(w - 14, 12);
    ctx.lineTo(w - 14, h - 18);
    ctx.lineTo(w * 0.5, h - 92);
    ctx.lineTo(14, h - 18);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f3f8c');
    grad.addColorStop(0.5, '#195bbd');
    grad.addColorStop(1, '#0b2b63');
    ctx.fillStyle = grad;
    ctx.fill();

    const drape = ctx.createLinearGradient(0, 0, w, 0);
    drape.addColorStop(0, 'rgba(0,0,0,0.28)');
    drape.addColorStop(0.3, 'rgba(255,255,255,0.10)');
    drape.addColorStop(0.6, 'rgba(0,0,0,0.14)');
    drape.addColorStop(0.85, 'rgba(255,255,255,0.08)');
    drape.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = drape;
    ctx.fill();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(28, 28);
    ctx.lineTo(w - 28, 28);
    ctx.lineTo(w - 28, h - 46);
    ctx.lineTo(w * 0.5, h - 112);
    ctx.lineTo(28, h - 46);
    ctx.closePath();
    ctx.stroke();

    drawSnowflakeCrest(ctx, w * 0.5, h * 0.44, 72, '#ffffff', 6.5);
  }, 'glacial_snowflake_banner_v4');
  bannerTex.wrapS = THREE.ClampToEdgeWrapping;
  bannerTex.wrapT = THREE.ClampToEdgeWrapping;

  const mountainDetailTex = getCachedTex(512, 512, (ctx, w, h) => {
    const rng = makeRng(2108);
    ctx.fillStyle = '#e2ebf7';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng() > 0.48 ? 'rgba(255,255,255,0.18)' : 'rgba(20,38,66,0.16)';
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 6, 10 + rng() * 20);
    }
  }, 'glacial_mountain_detail_v4');
  mountainDetailTex.repeat.set(14, 6);

  const runeCarvingTex = getCachedTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#253752';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#122036';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    // Glowing Nordic rune engraving
    ctx.strokeStyle = '#67e8f9';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 68);
    ctx.lineTo(w * 0.5, h - 68);
    ctx.moveTo(w * 0.5, 130);
    ctx.lineTo(w * 0.78, 178);
    ctx.lineTo(w * 0.5, 224);
    ctx.moveTo(w * 0.5, 250);
    ctx.lineTo(w * 0.24, 304);
    ctx.moveTo(w * 0.5, 315);
    ctx.lineTo(w * 0.76, 368);
    ctx.stroke();

    drawSnowflakeCrest(ctx, w * 0.5, 110, 28, '#ecfeff', 4.0);
  }, 'glacial_nordic_runestone_v4');

  // ============================================================================
  // 2. SHARED MATERIALS
  // ============================================================================
  const stoneMat = new THREE.MeshStandardMaterial({
    map: nordicStoneTex,
    roughness: 0.76,
    metalness: 0.12,
    envMapIntensity: 0.36,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    map: nordicTrimTex,
    roughness: 0.55,
    metalness: 0.22,
    envMapIntensity: 0.42,
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: 0x354863,
    roughness: 0.86,
    metalness: 0.08,
    envMapIntensity: 0.28,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    color: 0x8f7460,
    roughness: 0.88,
    metalness: 0.06,
  });
  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x1a3457,
    roughness: 0.62,
    metalness: 0.18,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    map: snowTex,
    normalMap: snowNorm,
    normalScale: new THREE.Vector2(0.35, 0.35),
    color: 0xf4f9ff,
    roughness: 0.56,
    metalness: 0.04,
    envMapIntensity: 0.42,
  });
  const pineBarkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    roughness: 0.92,
    metalness: 0.04,
  });
  const pineNeedleMat = new THREE.MeshStandardMaterial({
    map: pineTex,
    color: 0xdcfce7,
    roughness: 0.72,
    metalness: 0.04,
  });
  const treeSnowMat = new THREE.MeshStandardMaterial({
    color: 0xf2f8ff,
    roughness: 0.52,
    metalness: 0.04,
    envMapIntensity: 0.45,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x8aeaff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.95,
    roughness: 0.12,
    metalness: 0.22,
    transparent: true,
    opacity: 0.92,
    envMapIntensity: 0.85,
  });
  const crystalCoreMat = new THREE.MeshStandardMaterial({
    color: 0xe0fbff,
    emissive: 0x38d6ff,
    emissiveIntensity: 1.55,
    roughness: 0.10,
    metalness: 0.15,
  });
  const icicleMat = new THREE.MeshStandardMaterial({
    color: 0xdff6ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.12,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.08,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e2b3e,
    roughness: 0.38,
    metalness: 0.76,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc89d4c,
    roughness: 0.32,
    metalness: 0.78,
  });
  const runeStoneMat = new THREE.MeshStandardMaterial({
    map: runeCarvingTex,
    emissiveMap: runeCarvingTex,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.42,
    roughness: 0.72,
  });
  const flameOuterMat = new THREE.MeshStandardMaterial({
    color: 0xffb732,
    emissive: 0xff6200,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });
  const flameInnerMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffae00,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });

  materials.push(
    stoneMat,
    trimMat,
    darkRockMat,
    timberMat,
    slateRoofMat,
    snowCapMat,
    pineBarkMat,
    pineNeedleMat,
    treeSnowMat,
    crystalMat,
    crystalCoreMat,
    icicleMat,
    bannerMat,
    ironMat,
    brassMat,
    runeStoneMat,
    flameOuterMat,
    flameInnerMat
  );

  // ============================================================================
  // 3. SCULPTED TUNDRA SNOW GROUND & FROZEN RIVER CHANNELS
  // ============================================================================
  const groundW = cols + 100;
  const groundH = rows + 100;
  const terrainSegs = isLowQuality ? 96 : 120;
  const terrainGeom = new THREE.PlaneGeometry(groundW, groundH, terrainSegs, terrainSegs);
  terrainGeom.rotateX(-Math.PI / 2);
  geometries.push(terrainGeom);

  const tPos = terrainGeom.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);
  const cWhite = new THREE.Color(0xf2f7ff);
  const cShadow = new THREE.Color(0xb4d1f2);
  const cPath = new THREE.Color(0x7699c2);
  const cBed = new THREE.Color(0x0c3463);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const lx = tPos.getX(i);
    const lz = tPos.getZ(i);
    const wx = lx + centerX;
    const wz = lz + centerZ;

    const inArenaBox =
      wx >= westEdge - 0.1 &&
      wx <= eastEdge + 0.1 &&
      wz >= northEdge - 0.1 &&
      wz <= southEdge + 0.1;

    if (inArenaBox) {
      if (options?.isStoryOpenWorld) {
        const drift =
          Math.sin(wx * 0.34) * Math.cos(wz * 0.31) * 0.30 +
          Math.sin(wx * 0.75 + wz * 0.55) * 0.10;
        const shadeAmt = THREE.MathUtils.clamp(0.32 - drift * 0.7, 0.08, 0.52);
        tmpColor.copy(cWhite).lerp(cShadow, shadeAmt);
        tPos.setY(i, -0.04);
        tColors[i * 3] = tmpColor.r;
        tColors[i * 3 + 1] = tmpColor.g;
        tColors[i * 3 + 2] = tmpColor.b;
      } else {
        tPos.setY(i, -0.08);
        tColors[i * 3] = 0.72;
        tColors[i * 3 + 1] = 0.86;
        tColors[i * 3 + 2] = 0.98;
      }
      continue;
    }

    const dWest = Math.abs(wx - riverWestX(wz));
    const dEast = Math.abs(wx - riverEastX(wz));
    const rHalf = riverHalfWidth(wz);
    const dRiver = Math.min(dWest, dEast);

    let y = 0.04;
    tmpColor.copy(cWhite);

    if (dRiver < rHalf + 0.95) {
      if (dRiver < rHalf) {
        const depthT = 1.0 - Math.pow(dRiver / rHalf, 2);
        y = -0.34 - depthT * 0.56;
        tmpColor.copy(cBed).lerp(cShadow, Math.pow(dRiver / rHalf, 1.5) * 0.55);
      } else {
        const bankT = (dRiver - rHalf) / 0.95;
        y = THREE.MathUtils.lerp(-0.32, 0.24, Math.sin(bankT * Math.PI * 0.5));
        tmpColor.copy(cShadow).lerp(cWhite, bankT);
      }
    } else {
      const dxArena = Math.max(0, Math.abs(wx - centerX) - (cols * 0.5 + 1.5));
      const dzArena = Math.max(0, Math.abs(wz - centerZ) - (rows * 0.5 + 1.5));
      const edgeDist = Math.hypot(dxArena, dzArena);

      const drift =
        Math.sin(wx * 0.34) * Math.cos(wz * 0.31) * 0.30 +
        Math.sin(wx * 0.75 + wz * 0.55) * 0.10;
      const outerRise = Math.min(2.6, Math.max(0, edgeDist - 7.5) * 0.12);

      y = 0.06 + Math.max(-0.04, drift * Math.min(1, edgeDist * 0.35)) + outerRise;

      // Gently raise flat stone-snow terrace under the safely placed Ruined Archway (west of river)
      const distArch = Math.hypot(wx - archX, wz - archZ);
      if (distArch < 4.2) {
        const archRamp = THREE.MathUtils.smoothstep(4.2 - distArch, 0.0, 2.2);
        y = THREE.MathUtils.lerp(y, 0.26, archRamp);
      }

      // Gently raise Citadel north plaza
      if (wz < northEdge - 1.5 && Math.abs(wx - centerX) < 14) {
        const cRamp = THREE.MathUtils.clamp((northEdge - 1.5 - wz) / 6.0, 0, 1);
        y = Math.max(y, cRamp * 1.15);
      }

      const shadeAmt = THREE.MathUtils.clamp(0.45 - drift * 0.85, 0, 0.68);
      tmpColor.copy(cWhite).lerp(cShadow, shadeAmt);

      const onCitadelApproach = Math.abs(wx - centerX) < 4.0 && wz < northEdge && wz > northEdge - 3.2;
      const onWestPath = Math.hypot(wx - (westEdge - 1.6), wz - (centerZ + 0.5)) < 1.8;
      if (onCitadelApproach || onWestPath) {
        tmpColor.lerp(cPath, 0.36);
      }
    }

    tPos.setY(i, y);
    tColors[i * 3] = tmpColor.r;
    tColors[i * 3 + 1] = tmpColor.g;
    tColors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeom.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeom.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: snowTex,
    normalMap: snowNorm,
    normalScale: new THREE.Vector2(0.45, 0.45),
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.05,
    envMapIntensity: 0.38,
  });
  materials.push(terrainMat);

  const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
  terrainMesh.position.set(centerX, 0, centerZ);
  terrainMesh.receiveShadow = true;
  terrainMesh.matrixAutoUpdate = false;
  terrainMesh.updateMatrix();
  group.add(terrainMesh);

  // Winding Frozen River Subsurface Water + Cracked Translucent Ice Sheet (West & East)
  const riverWaterMat = new THREE.MeshStandardMaterial({
    map: riverWaterTex,
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveMap: riverWaterTex,
    emissiveIntensity: 1.05,
    roughness: 0.16,
    metalness: 0.25,
  });
  const riverIceMat = new THREE.MeshStandardMaterial({
    map: riverIceCrackTex,
    color: 0xe0f9ff,
    emissive: 0x7dd3fc,
    emissiveMap: riverIceCrackTex,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.86,
    roughness: 0.12,
    metalness: 0.18,
    depthWrite: false,
  });
  materials.push(riverWaterMat, riverIceMat);

  const riverZMin = centerZ - 26;
  const riverZMax = centerZ + 26;
  for (const rFn of [riverWestX, riverEastX]) {
    const waterGeom = createRiverRibbonGeom(rFn, riverZMin, riverZMax, 88, (z) => riverHalfWidth(z) * 0.94, -0.34);
    const iceGeom = createRiverRibbonGeom(rFn, riverZMin, riverZMax, 88, (z) => riverHalfWidth(z) * 0.98, -0.22);
    geometries.push(waterGeom, iceGeom);

    const waterMesh = new THREE.Mesh(waterGeom, riverWaterMat);
    waterMesh.matrixAutoUpdate = false;
    waterMesh.updateMatrix();
    group.add(waterMesh);

    const iceMesh = new THREE.Mesh(iceGeom, riverIceMat);
    iceMesh.receiveShadow = true;
    iceMesh.matrixAutoUpdate = false;
    iceMesh.updateMatrix();
    group.add(iceMesh);
  }

  // ============================================================================
  // 4. MONUMENTAL FROZEN CITADEL (ENHANCED GRAND NORDIC FORTRESS)
  // ============================================================================
  const citadelGroup = new THREE.Group();
  citadelGroup.position.set(centerX, 0, northEdge - 2.35);

  const addStaticBox = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = true
  ) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geometries.push(g);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // Grand 8-Step Stone Stairway with Carved Step Nosings
  const numSteps = 8;
  for (let s = 0; s < numSteps; s++) {
    const stepW = 8.2 - s * 0.18;
    const stepD = 3.8 - s * 0.38;
    const stepY = 0.09 + s * 0.18;
    addStaticBox(citadelGroup, stepW, 0.18, Math.max(0.55, stepD), 0, stepY, -0.30 - s * 0.38, stoneMat);
    addStaticBox(citadelGroup, stepW + 0.08, 0.05, 0.14, 0, stepY + 0.09, -0.30 - s * 0.38 + Math.max(0.55, stepD) * 0.5, trimMat, false);
  }

  // Flanking Stepped Balustrades + Newel Posts with Snow Caps
  for (const side of [-1, 1]) {
    addStaticBox(citadelGroup, 0.92, 1.45, 3.6, side * 4.2, 0.72, -1.5, stoneMat);
    addStaticBox(citadelGroup, 0.98, 0.16, 3.68, side * 4.2, 1.50, -1.5, snowCapMat, false);

    // Front Newel Pillar at foot of stairs
    addStaticBox(citadelGroup, 1.15, 1.85, 1.15, side * 4.25, 0.92, 0.35, stoneMat);
    addStaticBox(citadelGroup, 1.28, 0.22, 1.28, side * 4.25, 1.90, 0.35, trimMat);
    addStaticBox(citadelGroup, 1.22, 0.16, 1.22, side * 4.25, 2.06, 0.35, snowCapMat, false);
  }

  // Raised Citadel Plaza Deck
  addStaticBox(citadelGroup, 32.0, 1.55, 11.0, 0, 0.72, -7.2, stoneMat);
  addStaticBox(citadelGroup, 32.2, 0.16, 11.1, 0, 1.54, -7.2, snowCapMat, false);

  // Twin Hero Gate Bastion Piers + Stepped Buttresses + Battlements + Snowflake Banners
  for (const side of [-1, 1]) {
    const px = side * 3.85;
    addStaticBox(citadelGroup, 2.4, 7.2, 2.6, px, 4.7, -3.7, stoneMat);
    addStaticBox(citadelGroup, 2.65, 0.45, 2.85, px, 8.45, -3.7, trimMat);
    addStaticBox(citadelGroup, 2.75, 0.22, 2.95, px, 8.75, -3.7, snowCapMat, false);

    // Ornate corner merlons atop Gate Piers
    for (const mx of [-0.95, 0, 0.95]) {
      addStaticBox(citadelGroup, 0.56, 0.65, 0.56, px + mx, 9.15, -2.6, stoneMat);
      addStaticBox(citadelGroup, 0.60, 0.18, 0.60, px + mx, 9.52, -2.6, snowCapMat, false);
    }

    // Sloped outer stone buttresses with slanted snow roofs
    addStaticBox(citadelGroup, 0.78, 5.4, 1.1, side * 5.25, 3.8, -3.7, stoneMat);
    addStaticBox(citadelGroup, 0.84, 0.22, 1.18, side * 5.25, 6.56, -3.7, snowCapMat, false);
    addStaticBox(citadelGroup, 0.68, 3.6, 0.9, side * 5.85, 2.9, -3.7, stoneMat);
    addStaticBox(citadelGroup, 0.74, 0.20, 0.98, side * 5.85, 4.76, -3.7, snowCapMat, false);

    // Iron & Brass Crossbar + Royal-Blue Snowflake Banner
    const rodG = new THREE.CylinderGeometry(0.055, 0.055, 1.75, 8);
    rodG.rotateZ(Math.PI / 2);
    geometries.push(rodG);
    const rod = new THREE.Mesh(rodG, ironMat);
    rod.position.set(px, 6.95, -2.28);
    citadelGroup.add(rod);

    for (const endS of [-1, 1]) {
      const finG = new THREE.SphereGeometry(0.10, 8, 6);
      geometries.push(finG);
      const fin = new THREE.Mesh(finG, brassMat);
      fin.position.set(px + endS * 0.92, 6.95, -2.28);
      citadelGroup.add(fin);
    }

    const bGeom = new THREE.PlaneGeometry(1.55, 3.15);
    bGeom.translate(0, -1.575, 0);
    geometries.push(bGeom);
    const banner = new THREE.Mesh(bGeom, bannerMat);
    banner.position.set(px, 6.895, -2.25);
    animatedExclude.add(banner);
    glacialBanners.push({ mesh: banner, phase: px * 0.45 });
    citadelGroup.add(banner);
  }

  // Grand Double-Ringed Vaulted Stone Portal Arch + Keystone + Hanging Icicles
  const archRadius = 2.85;
  const archBaseY = 4.65;
  const numArchStones = 15;
  for (let i = 0; i < numArchStones; i++) {
    const t = i / (numArchStones - 1);
    const ang = THREE.MathUtils.lerp(Math.PI * 0.05, Math.PI * 0.95, t);
    const ax = Math.cos(ang) * archRadius;
    const ay = archBaseY + Math.sin(ang) * archRadius;
    const isKeystone = i === Math.floor(numArchStones / 2);

    const vGeom = new THREE.BoxGeometry(isKeystone ? 0.92 : 0.76, isKeystone ? 1.05 : 0.85, 1.75);
    geometries.push(vGeom);
    const vStone = new THREE.Mesh(vGeom, isKeystone ? trimMat : stoneMat);
    vStone.position.set(ax, ay, -3.6);
    vStone.rotation.z = ang - Math.PI / 2;
    vStone.castShadow = true;
    vStone.receiveShadow = true;
    citadelGroup.add(vStone);

    // Outer snow blanket atop arch voussoirs
    const sGeom = new THREE.BoxGeometry(0.84, 0.24, 1.82);
    geometries.push(sGeom);
    const sStone = new THREE.Mesh(sGeom, snowCapMat);
    sStone.position.set(Math.cos(ang) * (archRadius + 0.44), archBaseY + Math.sin(ang) * (archRadius + 0.44), -3.6);
    sStone.rotation.z = ang - Math.PI / 2;
    citadelGroup.add(sStone);

    // Hanging faceted icicles inside upper portal arch
    if (i >= 3 && i <= 11 && i % 2 === 1) {
      const icG = new THREE.ConeGeometry(0.08, 0.54, 6);
      icG.rotateX(Math.PI);
      geometries.push(icG);
      const ic = new THREE.Mesh(icG, icicleMat);
      ic.position.set(Math.cos(ang) * (archRadius - 0.48), archBaseY + Math.sin(ang) * (archRadius - 0.48) - 0.22, -3.15);
      citadelGroup.add(ic);
    }
  }

  // Portal Crest Pediment Wall & Glowing Crest Crown above the Arch
  addStaticBox(citadelGroup, 5.8, 1.45, 1.6, 0, 8.15, -3.85, stoneMat);
  addStaticBox(citadelGroup, 6.2, 0.28, 1.78, 0, 8.95, -3.85, snowCapMat, false);

  // Luminous Cyan Ice Portal Backdrop & Multi-Layered 3D Radiant Snowflake Crest
  const portalTex = getCachedTex(256, 256, (pCtx, w, h) => {
    const pBg = pCtx.createRadialGradient(w * 0.5, h * 0.5, 14, w * 0.5, h * 0.5, 132);
    pBg.addColorStop(0, '#ecfeff');
    pBg.addColorStop(0.32, '#22d3ee');
    pBg.addColorStop(0.70, '#0284c7');
    pBg.addColorStop(1, '#07224a');
    pCtx.fillStyle = pBg;
    pCtx.fillRect(0, 0, w, h);
  }, 'glacial_portal_glow_v4');
  portalTex.wrapS = THREE.ClampToEdgeWrapping;
  portalTex.wrapT = THREE.ClampToEdgeWrapping;
  const portalMat = new THREE.MeshBasicMaterial({ map: portalTex });
  materials.push(portalMat);

  const portalShape = new THREE.Shape();
  portalShape.moveTo(-2.75, 0);
  portalShape.lineTo(2.75, 0);
  portalShape.lineTo(2.75, 3.15);
  portalShape.absarc(0, 3.15, 2.75, 0, Math.PI, false);
  portalShape.lineTo(-2.75, 0);
  const portalGeom = new THREE.ShapeGeometry(portalShape, 26);
  const pUv = portalGeom.attributes.uv as THREE.BufferAttribute;
  const pVert = portalGeom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pVert.count; i++) {
    pUv.setXY(i, (pVert.getX(i) + 2.75) / 5.5, pVert.getY(i) / 5.9);
  }
  pUv.needsUpdate = true;
  geometries.push(portalGeom);

  const portalMesh = new THREE.Mesh(portalGeom, portalMat);
  portalMesh.position.set(0, 1.5, -3.92);
  citadelGroup.add(portalMesh);

  // Hero 3D Sculpted Radiant Snowflake Emblem + Outer Crystalline Halo Ring
  const heroFlakeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x9bf4ff,
    emissiveIntensity: 2.05,
    roughness: 0.12,
    metalness: 0.1,
  });
  materials.push(heroFlakeMat);

  const flakeParts: THREE.BufferGeometry[] = [];
  const hubG = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 6);
  hubG.rotateX(Math.PI / 2);
  flakeParts.push(hubG);

  const ringG = new THREE.TorusGeometry(0.95, 0.055, 6, 18);
  flakeParts.push(ringG);

  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3;
    const arm = new THREE.BoxGeometry(0.15, 1.92, 0.14);
    arm.translate(0, 0.96, 0);
    arm.rotateZ(ang);
    flakeParts.push(arm);

    for (const [bY, bLen] of [
      [0.70, 0.46],
      [1.24, 0.62],
      [1.62, 0.34],
    ]) {
      for (const side of [-1, 1]) {
        const branch = new THREE.BoxGeometry(0.10, bLen, 0.10);
        branch.translate(0, bLen * 0.5, 0);
        branch.rotateZ(side * 0.65);
        branch.translate(0, bY, 0);
        branch.rotateZ(ang);
        flakeParts.push(branch);
      }
    }
  }
  const mergedFlakeGeom = BufferGeometryUtils.mergeGeometries(flakeParts, false);
  for (const fp of flakeParts) fp.dispose();
  geometries.push(mergedFlakeGeom);

  const heroFlake = new THREE.Mesh(mergedFlakeGeom, heroFlakeMat);
  heroFlake.position.set(0, 4.55, -3.65);
  citadelGroup.add(heroFlake);

  // Flanking Interior Ice Crystals Framing the Portal Base
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const cH = 1.85 - k * 0.30;
      const cGeom = new THREE.ConeGeometry(0.30 - k * 0.035, cH, 6);
      geometries.push(cGeom);
      const cMesh = new THREE.Mesh(cGeom, k < 2 ? crystalCoreMat : crystalMat);
      cMesh.position.set(side * (2.15 - k * 0.42), 1.55 + cH * 0.45, -3.45 + k * 0.22);
      cMesh.rotation.z = side * (0.20 + k * 0.12);
      citadelGroup.add(cMesh);
    }
  }

  // Flanking Fortress Curtain Walls, Recessed Arched Niches, Crenellations & Multi-Tiered Watchtowers
  for (const side of [-1, 1]) {
    // Inner & Outer Curtain Walls with Crenelated Battlements
    addStaticBox(citadelGroup, 10.5, 5.6, 2.6, side * 9.8, 4.0, -5.1, stoneMat);
    addStaticBox(citadelGroup, 10.7, 0.32, 2.75, side * 9.8, 6.9, -5.1, trimMat);
    addStaticBox(citadelGroup, 10.8, 0.22, 2.82, side * 9.8, 7.16, -5.1, snowCapMat, false);

    // Wall Battlement Merlons + Snow Caps
    for (let m = 0; m < 5; m++) {
      const mx = side * (6.2 + m * 1.9);
      addStaticBox(citadelGroup, 0.78, 0.68, 0.62, mx, 7.52, -3.95, stoneMat);
      addStaticBox(citadelGroup, 0.84, 0.18, 0.68, mx, 7.92, -3.95, snowCapMat, false);
    }

    // Recessed Wall Buttress Columns & Glowing Cyan Lancet Windows
    for (let w = 0; w < 3; w++) {
      const wxPos = side * (6.4 + w * 2.5);
      addStaticBox(citadelGroup, 0.55, 5.2, 0.55, wxPos - side * 0.9, 4.1, -3.72, trimMat);

      const winFrame = new THREE.BoxGeometry(0.75, 1.85, 0.26);
      geometries.push(winFrame);
      const wfM = new THREE.Mesh(winFrame, trimMat);
      wfM.position.set(wxPos, 4.65, -3.76);
      citadelGroup.add(wfM);

      const winG = new THREE.BoxGeometry(0.42, 1.48, 0.18);
      geometries.push(winG);
      const winM = new THREE.Mesh(winG, crystalCoreMat);
      winM.position.set(wxPos, 4.65, -3.66);
      citadelGroup.add(winM);
    }

    // Hero Tall 3-Stage Watchtower with Timber-Stone Gallery & Steep Snow-Laden Stave Roof
    const tx = side * 10.2;
    const tz = -5.8;
    // Lower stone shaft
    addStaticBox(citadelGroup, 3.8, 8.8, 3.8, tx, 5.4, tz, stoneMat);
    addStaticBox(citadelGroup, 4.1, 0.5, 4.1, tx, 9.9, tz, trimMat);

    // Overhanging Upper Belfry Gallery (Nordic timber + stone)
    addStaticBox(citadelGroup, 4.4, 2.2, 4.4, tx, 11.2, tz, timberMat);
    addStaticBox(citadelGroup, 4.6, 0.35, 4.6, tx, 12.4, tz, trimMat);

    // Glowing tower windows (front & side)
    const tWinG = new THREE.BoxGeometry(0.65, 1.75, 0.24);
    geometries.push(tWinG);
    const tWin = new THREE.Mesh(tWinG, crystalCoreMat);
    tWin.position.set(tx, 7.6, tz + 1.92);
    citadelGroup.add(tWin);

    const belfryWinG = new THREE.BoxGeometry(0.58, 1.15, 0.22);
    geometries.push(belfryWinG);
    for (const bxOff of [-0.95, 0.95]) {
      const bw = new THREE.Mesh(belfryWinG, crystalCoreMat);
      bw.position.set(tx + bxOff, 11.2, tz + 2.22);
      citadelGroup.add(bw);
    }

    // Steep Pyramidal Roof + Layered Snow Blanket + Spire Finial
    const slateRoofG = new THREE.ConeGeometry(3.55, 4.2, 4);
    slateRoofG.rotateY(Math.PI / 4);
    geometries.push(slateRoofG);
    const slateRoof = new THREE.Mesh(slateRoofG, slateRoofMat);
    slateRoof.position.set(tx, 14.55, tz);
    slateRoof.castShadow = true;
    citadelGroup.add(slateRoof);

    const snowRoofG = new THREE.ConeGeometry(3.42, 3.6, 4);
    snowRoofG.rotateY(Math.PI / 4);
    geometries.push(snowRoofG);
    const snowRoof = new THREE.Mesh(snowRoofG, snowCapMat);
    snowRoof.position.set(tx, 14.92, tz);
    citadelGroup.add(snowRoof);

    const spireG = new THREE.ConeGeometry(0.18, 1.35, 6);
    geometries.push(spireG);
    const spire = new THREE.Mesh(spireG, crystalCoreMat);
    spire.position.set(tx, 17.2, tz);
    citadelGroup.add(spire);

    // Outer Wing Flanking Turret extending fortress cleanly into forest
    const ox = side * 15.6;
    const oz = -6.4;
    addStaticBox(citadelGroup, 3.0, 6.8, 3.0, ox, 4.4, oz, stoneMat);
    const oRoofG = new THREE.ConeGeometry(2.6, 3.0, 4);
    oRoofG.rotateY(Math.PI / 4);
    geometries.push(oRoofG);
    const oRoof = new THREE.Mesh(oRoofG, snowCapMat);
    oRoof.position.set(ox, 9.3, oz);
    oRoof.castShadow = true;
    citadelGroup.add(oRoof);
  }

  group.add(citadelGroup);

  occluders.push({
    minX: centerX - 15.5,
    minY: 0,
    minZ: northEdge - 10.5,
    maxX: centerX + 15.5,
    maxY: 7.2,
    maxZ: northEdge - 3.6,
  });

  // ============================================================================
  // 5. ANCIENT NORDIC RUINS (SAFELY WEST OF RIVER, ZERO OVERLAPS)
  // ============================================================================
  const buildRuinedStoneArch = (ax: number, az: number, rotY: number) => {
    const archGroup = new THREE.Group();
    archGroup.position.set(ax, 0.2, az);
    archGroup.rotation.y = rotY;

    // Stepped stone ruin plinth + snow drifts at base
    addStaticBox(archGroup, 5.1, 0.58, 2.35, 0, 0.22, 0, stoneMat);
    addStaticBox(archGroup, 5.3, 0.16, 2.5, 0, 0.56, 0, snowCapMat, false);

    // Left & Right weathered masonry piers with stone trim caps
    addStaticBox(archGroup, 1.18, 3.15, 1.28, -1.58, 2.02, 0, stoneMat);
    addStaticBox(archGroup, 1.32, 0.24, 1.42, -1.58, 3.65, 0, trimMat);
    addStaticBox(archGroup, 1.18, 2.95, 1.28, 1.58, 1.92, 0, stoneMat);
    addStaticBox(archGroup, 1.32, 0.24, 1.42, 1.58, 3.45, 0, trimMat);

    // Crumbling voussoir arch crown + snow blanket + hanging soffit icicles
    const rArch = 1.58;
    const yArch = 3.35;
    for (let i = 0; i < 9; i++) {
      if (i === 7) continue; // Intentional ruined gap on upper-right arch
      const t = i / 8;
      const ang = THREE.MathUtils.lerp(Math.PI * 0.08, Math.PI * 0.92, t);
      const isKey = i === 4;
      const vG = new THREE.BoxGeometry(isKey ? 0.78 : 0.66, isKey ? 0.82 : 0.68, 1.22);
      geometries.push(vG);
      const vM = new THREE.Mesh(vG, isKey ? trimMat : stoneMat);
      vM.position.set(Math.cos(ang) * rArch, yArch + Math.sin(ang) * rArch, 0);
      vM.rotation.z = ang - Math.PI / 2;
      vM.castShadow = true;
      vM.receiveShadow = true;
      archGroup.add(vM);

      const sG = new THREE.BoxGeometry(0.74, 0.22, 1.28);
      geometries.push(sG);
      const sM = new THREE.Mesh(sG, snowCapMat);
      sM.position.set(Math.cos(ang) * (rArch + 0.36), yArch + Math.sin(ang) * (rArch + 0.36), 0);
      sM.rotation.z = ang - Math.PI / 2;
      archGroup.add(sM);

      if (i >= 2 && i <= 6 && i % 2 === 0) {
        const icG = new THREE.ConeGeometry(0.065, 0.42, 6);
        icG.rotateX(Math.PI);
        geometries.push(icG);
        const ic = new THREE.Mesh(icG, icicleMat);
        ic.position.set(Math.cos(ang) * (rArch - 0.38), yArch + Math.sin(ang) * (rArch - 0.38) - 0.16, 0.42);
        archGroup.add(ic);
      }
    }

    // Dual royal-blue snowflake banners with brass finials
    for (const side of [-1, 1]) {
      const barG = new THREE.CylinderGeometry(0.04, 0.04, 1.02, 8);
      barG.rotateZ(Math.PI / 2);
      geometries.push(barG);
      const bar = new THREE.Mesh(barG, ironMat);
      bar.position.set(side * 1.58, 3.05, 0.72);
      archGroup.add(bar);

      for (const endS of [-1, 1]) {
        const finG = new THREE.SphereGeometry(0.075, 8, 6);
        geometries.push(finG);
        const fin = new THREE.Mesh(finG, brassMat);
        fin.position.set(side * 1.58 + endS * 0.54, 3.05, 0.72);
        archGroup.add(fin);
      }

      const banG = new THREE.PlaneGeometry(0.88, 1.82);
      banG.translate(0, -0.91, 0);
      geometries.push(banG);
      const ban = new THREE.Mesh(banG, bannerMat);
      ban.position.set(side * 1.58, 3.01, 0.74);
      animatedExclude.add(ban);
      glacialBanners.push({ mesh: ban, phase: side * 1.1 + ax * 0.25 + az * 0.17 });
      archGroup.add(ban);
    }

    // Fallen carved stone rubble & broken column drum
    addStaticBox(archGroup, 0.78, 0.48, 0.68, -2.38, 0.42, 0.68, stoneMat);
    addStaticBox(archGroup, 0.68, 0.40, 0.58, 2.25, 0.35, -0.58, stoneMat);
    const drumG = new THREE.CylinderGeometry(0.32, 0.34, 0.92, 10);
    drumG.rotateZ(Math.PI * 0.44);
    geometries.push(drumG);
    const drum = new THREE.Mesh(drumG, stoneMat);
    drum.position.set(2.35, 0.42, 0.65);
    drum.castShadow = true;
    archGroup.add(drum);

    group.add(archGroup);
  };

  // Placed safely on solid snow terrace WEST of West River (zero river or prop collision)
  buildRuinedStoneArch(archX, archZ, archRotY);

  // Secondary weathered ruins & carved Nordic Runestones
  const buildRuinedPillarStump = (rx: number, rz: number, h: number, tilt = 0) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(rx, 0, rz);
    pGroup.rotation.z = tilt;

    addStaticBox(pGroup, 1.32, 0.44, 1.32, 0, 0.22, 0, stoneMat);
    addStaticBox(pGroup, 0.92, h, 0.92, 0, 0.44 + h * 0.5, 0, stoneMat);
    addStaticBox(pGroup, 0.98, 0.18, 0.98, 0, 0.44 + h + 0.08, 0, snowCapMat, false);
    group.add(pGroup);
  };
  buildRuinedPillarStump(eastEdge + 8.3, centerZ - 4.4, 2.25, 0.05);
  buildRuinedPillarStump(eastEdge + 9.9, centerZ - 3.4, 1.65, -0.06);
  buildRuinedPillarStump(westEdge - 8.5, northEdge - 0.8, 1.95, 0.04);

  const buildRunestone = (rx: number, rz: number, rotY: number, scale = 1.0) => {
    const rGroup = new THREE.Group();
    rGroup.position.set(rx, 0, rz);
    rGroup.rotation.y = rotY;
    rGroup.scale.setScalar(scale);

    addStaticBox(rGroup, 1.15, 0.28, 0.95, 0, 0.14, 0, darkRockMat);
    const slabG = new THREE.BoxGeometry(0.78, 1.85, 0.34);
    geometries.push(slabG);
    const slab = new THREE.Mesh(slabG, runeStoneMat);
    slab.position.y = 1.12;
    slab.castShadow = true;
    slab.receiveShadow = true;
    rGroup.add(slab);

    addStaticBox(rGroup, 0.82, 0.14, 0.38, 0, 2.08, 0, snowCapMat, false);
    group.add(rGroup);
  };

  buildRunestone(westEdge - 1.35, centerZ + 4.0, 0.42, 0.95);
  buildRunestone(eastEdge + 1.55, centerZ - 3.8, -0.45, 0.95);
  buildRunestone(eastEdge + 8.8, southEdge - 1.4, -0.65, 1.05);
  buildRunestone(westEdge - 9.4, centerZ + 2.3, 0.55, 1.02);

  // ============================================================================
  // 6. FROSTED CLIFF BOULDERS WITH HANGING ICICLES & ICE FLOES
  // ============================================================================
  const buildSnowyBoulder = (bx: number, bz: number, sx: number, sy: number, sz: number, withIcicles = false, icicleDirX = 0) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);

    const rockGeom = new THREE.DodecahedronGeometry(1.0, 1);
    const rPos = rockGeom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const n = 1.0 + Math.sin(vx * 3.1 + vz * 2.7) * 0.14;
      rPos.setXYZ(i, vx * n, vy * (vy > 0 ? 0.88 : 0.72), vz * n);
    }
    rockGeom.computeVertexNormals();
    geometries.push(rockGeom);

    const rock = new THREE.Mesh(rockGeom, darkRockMat);
    rock.scale.set(sx, sy, sz);
    rock.position.y = sy * 0.36;
    rock.castShadow = true;
    rock.receiveShadow = true;
    bGroup.add(rock);

    const snowTopGeom = new THREE.SphereGeometry(0.96, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.48);
    geometries.push(snowTopGeom);
    const snowTop = new THREE.Mesh(snowTopGeom, snowCapMat);
    snowTop.scale.set(sx * 0.96, sy * 0.52, sz * 0.96);
    snowTop.position.y = sy * 0.62;
    snowTop.receiveShadow = true;
    bGroup.add(snowTop);

    if (withIcicles) {
      const icG = new THREE.ConeGeometry(0.08, 0.54, 6);
      icG.rotateX(Math.PI);
      geometries.push(icG);
      for (let k = -2; k <= 2; k++) {
        const ic = new THREE.Mesh(icG, icicleMat);
        const hScale = 0.75 + Math.cos(k * 1.1) * 0.42;
        ic.scale.set(0.9, hScale, 0.9);
        ic.position.set(icicleDirX * sx * 0.72, sy * 0.42 - 0.18 * hScale, k * sz * 0.25);
        bGroup.add(ic);
      }
    }

    group.add(bGroup);
  };

  buildSnowyBoulder(westEdge - 7.1, centerZ + 3.6, 1.15, 0.95, 1.05, true, 1);
  buildSnowyBoulder(westEdge - 10.6, southEdge - 0.3, 1.0, 0.82, 0.95);
  buildSnowyBoulder(westEdge - 2.1, southEdge + 1.8, 0.85, 0.65, 0.8);
  buildSnowyBoulder(eastEdge + 9.1, centerZ - 0.8, 1.45, 1.25, 1.32, true, -1);
  buildSnowyBoulder(eastEdge + 8.6, centerZ + 3.4, 1.15, 0.92, 1.10, true, -1);
  buildSnowyBoulder(eastEdge + 3.5, southEdge + 1.4, 0.95, 0.72, 0.9);
  buildSnowyBoulder(eastEdge + 1.6, northEdge - 0.6, 1.05, 0.8, 0.95);

  // ============================================================================
  // 7. FACETED TRANSLUCENT ICE CRYSTAL CLUSTERS
  // ============================================================================
  const buildCrystalCluster = (cx: number, cz: number, scale = 1.0, rotY = 0) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, 0, cz);
    cGroup.rotation.y = rotY;

    const specs = [
      { x: 0, z: 0, r: 0.26, h: 1.62, rx: 0.06, rz: -0.05 },
      { x: -0.28, z: 0.14, r: 0.20, h: 1.18, rx: 0.24, rz: 0.34 },
      { x: 0.26, z: 0.12, r: 0.21, h: 1.28, rx: 0.18, rz: -0.32 },
      { x: 0.08, z: -0.25, r: 0.18, h: 1.02, rx: -0.28, rz: -0.14 },
      { x: -0.16, z: -0.20, r: 0.15, h: 0.88, rx: -0.22, rz: 0.28 },
    ];

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const shaftH = sp.h * scale * 0.72;
      const tipH = sp.h * scale * 0.28;
      const r = sp.r * scale;

      const shaftG = new THREE.CylinderGeometry(r * 0.78, r, shaftH, 6);
      const tipG = new THREE.ConeGeometry(r * 0.78, tipH, 6);
      tipG.translate(0, shaftH * 0.5 + tipH * 0.5, 0);
      const spireG = BufferGeometryUtils.mergeGeometries([shaftG, tipG], false);
      shaftG.dispose();
      tipG.dispose();
      geometries.push(spireG);

      const spire = new THREE.Mesh(spireG, i === 0 ? crystalCoreMat : crystalMat);
      spire.position.set(sp.x * scale, shaftH * 0.42, sp.z * scale);
      spire.rotation.set(sp.rx, i * 0.7, sp.rz);
      spire.castShadow = true;
      cGroup.add(spire);
    }
    group.add(cGroup);
  };

  buildCrystalCluster(westEdge - 2.2, southEdge - 0.5, 1.24, 0.35);
  buildCrystalCluster(eastEdge + 2.5, centerZ + 2.7, 1.28, -0.45);
  buildCrystalCluster(eastEdge + 1.6, southEdge + 0.1, 1.04, 0.25);
  buildCrystalCluster(westEdge - 7.1, centerZ + 0.9, 0.90, 0.9);
  buildCrystalCluster(eastEdge + 8.2, northEdge + 1.2, 0.94, -0.8);
  buildCrystalCluster(westEdge - 1.7, northEdge + 0.8, 0.82, 0.2);

  // ============================================================================
  // 8. WARM STONE BRAZIERS WITH ANIMATED FIRE & CITADEL STAIR TORCHES
  // ============================================================================
  const flamePoolTex = getCachedTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255, 190, 66, 0.78)');
    g.addColorStop(0.45, 'rgba(249, 115, 22, 0.32)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'glacial_brazier_snow_glow_v4');

  const flamePoolMat = new THREE.MeshBasicMaterial({
    map: flamePoolTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  materials.push(flamePoolMat);

  interface AnimatedBrazier {
    outerFlame: THREE.Mesh;
    innerFlame: THREE.Mesh;
    light?: THREE.PointLight;
    phase: number;
  }
  const braziers: AnimatedBrazier[] = [];

  const buildStoneBrazier = (bx: number, by: number, bz: number, addLight: boolean, phase: number, scale = 1.0) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);
    bGroup.scale.setScalar(scale);

    addStaticBox(bGroup, 1.08, 0.28, 1.08, 0, 0.14, 0, stoneMat);
    addStaticBox(bGroup, 0.84, 0.72, 0.84, 0, 0.62, 0, stoneMat);
    addStaticBox(bGroup, 1.04, 0.16, 1.04, 0, 1.02, 0, stoneMat);

    const bowlG = new THREE.CylinderGeometry(0.54, 0.36, 0.32, 8);
    geometries.push(bowlG);
    const bowl = new THREE.Mesh(bowlG, ironMat);
    bowl.position.y = 1.24;
    bowl.castShadow = true;
    bGroup.add(bowl);

    const fOuterG = new THREE.ConeGeometry(0.30, 0.68, 7);
    const fInnerG = new THREE.ConeGeometry(0.18, 0.48, 7);
    geometries.push(fOuterG, fInnerG);

    const outerFlame = new THREE.Mesh(fOuterG, flameOuterMat);
    outerFlame.position.y = 1.62;
    bGroup.add(outerFlame);
    animatedExclude.add(outerFlame);

    const innerFlame = new THREE.Mesh(fInnerG, flameInnerMat);
    innerFlame.position.y = 1.56;
    bGroup.add(innerFlame);
    animatedExclude.add(innerFlame);

    const poolG = new THREE.PlaneGeometry(4.6, 4.6);
    geometries.push(poolG);
    const pool = new THREE.Mesh(poolG, flamePoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.08;
    bGroup.add(pool);

    let light: THREE.PointLight | undefined;
    if (addLight) {
      light = new THREE.PointLight(0xff8c28, 2.8, 7.5, 1.7);
      light.position.set(0, 1.85, 0);
      bGroup.add(light);
    }

    group.add(bGroup);
    braziers.push({ outerFlame, innerFlame, light, phase });
  };

  // Flanking snowbank braziers + Citadel stairway newel braziers
  buildStoneBrazier(westEdge - 1.15, 0, centerZ + 0.6, true, 0.0, 1.0);
  buildStoneBrazier(eastEdge + 1.35, 0, centerZ + 0.8, true, 2.1, 1.0);
  buildStoneBrazier(centerX - 4.25, 1.48, northEdge - 2.0, false, 1.1, 0.68);
  buildStoneBrazier(centerX + 4.25, 1.48, northEdge - 2.0, false, 3.4, 0.68);

  // ============================================================================
  // 9. REALISTIC STYLIZED 3D FROSTED CONIFER FOREST + SNOWY ALPINE SHRUBS
  // ============================================================================
  const shrubSpots: Array<[number, number, number]> = [
    [westEdge - 9.4, centerZ - 6.0, 0.95],
    [westEdge - 3.6, southEdge + 1.1, 0.85],
    [westEdge - 11.4, centerZ + 1.0, 1.0],
    [eastEdge + 1.5, southEdge + 2.3, 0.88],
    [eastEdge + 11.4, centerZ - 2.0, 0.96],
    [eastEdge + 10.6, centerZ + 1.8, 0.92],
    [eastEdge + 2.4, northEdge - 2.4, 0.88],
    [westEdge - 2.8, northEdge - 1.5, 0.92],
  ];

  // Clear-zone circles for all ground props so conifer trunks/branches never clip boulders, ruins, crystals, braziers, or shrubs
  const propExclusions: Array<[number, number, number]> = [
    [archX, archZ, 4.4],
    [westEdge - 1.15, centerZ + 0.6, 2.2],
    [eastEdge + 1.35, centerZ + 0.8, 2.2],
    [westEdge - 2.2, southEdge - 0.5, 2.3],
    [eastEdge + 2.5, centerZ + 2.7, 2.4],
    [eastEdge + 1.6, southEdge + 0.1, 2.2],
    [westEdge - 7.1, centerZ + 0.9, 2.1],
    [eastEdge + 8.2, northEdge + 1.2, 2.1],
    [westEdge - 1.7, northEdge + 0.8, 2.0],
    [westEdge - 7.1, centerZ + 3.6, 2.6],
    [westEdge - 10.6, southEdge - 0.3, 2.4],
    [westEdge - 2.1, southEdge + 1.8, 2.2],
    [eastEdge + 9.1, centerZ - 0.8, 2.9],
    [eastEdge + 8.6, centerZ + 3.4, 2.5],
    [eastEdge + 3.5, southEdge + 1.4, 2.3],
    [eastEdge + 1.6, northEdge - 0.6, 2.4],
    [eastEdge + 8.3, centerZ - 4.4, 2.1],
    [eastEdge + 9.9, centerZ - 3.4, 2.1],
    [westEdge - 8.5, northEdge - 0.8, 2.1],
    [westEdge - 1.35, centerZ + 4.0, 2.0],
    [eastEdge + 1.55, centerZ - 3.8, 2.0],
    [eastEdge + 8.8, southEdge - 1.4, 2.1],
    [westEdge - 9.4, centerZ + 2.3, 2.1],
  ];
  for (const [sx, sz, ss] of shrubSpots) {
    propExclusions.push([sx, sz, 1.8 + ss * 0.4]);
  }

  const treePositions: Array<{ x: number; z: number; scale: number; rotY: number }> = [];
  const rngTree = makeRng(44921);

  const canPlaceTree = (px: number, pz: number): boolean => {
    if (px > westEdge - 1.9 && px < eastEdge + 1.9 && pz > northEdge - 1.9 && pz < southEdge + 1.9) {
      return false;
    }
    if (Math.abs(px - centerX) < 16.5 && pz < northEdge + 0.5 && pz > northEdge - 14.5) {
      return false;
    }
    if (Math.abs(px - riverWestX(pz)) < 2.95 || Math.abs(px - riverEastX(pz)) < 2.95) {
      return false;
    }
    for (let i = 0; i < propExclusions.length; i++) {
      const [ex, ez, er] = propExclusions[i];
      if (Math.hypot(px - ex, pz - ez) < er) return false;
    }

    for (let i = 0; i < treePositions.length; i++) {
      const other = treePositions[i];
      if (Math.hypot(px - other.x, pz - other.z) < 2.35) {
        return false;
      }
    }
    return true;
  };

  const curatedSpots: Array<[number, number, number]> = [
    [westEdge - 8.2, southEdge + 2.2, 1.18],
    [westEdge - 11.4, southEdge - 1.8, 1.10],
    [westEdge - 11.6, centerZ + 3.8, 1.12],
    [westEdge - 9.2, centerZ - 6.4, 1.16],
    [westEdge - 4.2, northEdge - 2.0, 1.12],
    [westEdge - 7.8, northEdge - 3.6, 1.22],
    [eastEdge + 8.6, southEdge + 2.0, 1.20],
    [eastEdge + 11.4, southEdge - 1.2, 1.12],
    [eastEdge + 11.2, centerZ + 2.4, 1.10],
    [eastEdge + 11.4, centerZ - 4.4, 1.16],
    [eastEdge + 4.2, northEdge - 2.2, 1.12],
    [eastEdge + 7.6, northEdge - 3.8, 1.24],
  ];
  for (const [cx, cz, cs] of curatedSpots) {
    if (canPlaceTree(cx, cz)) {
      treePositions.push({ x: cx, z: cz, scale: cs, rotY: rngTree() * Math.PI * 2 });
    }
  }

  const targetMaxTrees = 265;
  for (let ring = 0; ring < 7 && treePositions.length < targetMaxTrees; ring++) {
    const rx = cols * 0.5 + 3.8 + ring * 3.5;
    const rz = rows * 0.5 + 3.8 + ring * 3.5;
    const count = 36 + ring * 12;
    for (let i = 0; i < count && treePositions.length < targetMaxTrees; i++) {
      const ang = (i / count) * Math.PI * 2 + ring * 0.37 + (rngTree() - 0.5) * 0.14;
      const radJitter = 0.9 + rngTree() * 2.2;
      const px = centerX + Math.cos(ang) * (rx + radJitter);
      const pz = centerZ + Math.sin(ang) * (rz + radJitter);
      if (canPlaceTree(px, pz)) {
        treePositions.push({
          x: px,
          z: pz,
          scale: 0.85 + rngTree() * 0.45,
          rotY: rngTree() * Math.PI * 2,
        });
      }
    }
  }

  const treeCount = treePositions.length;
  if (treeCount > 0) {
    const pineGeoms = getCachedConiferGeoms();
    const shadowTrees: Array<{ x: number; z: number; scale: number; rotY: number }> = [];
    const farTrees: Array<{ x: number; z: number; scale: number; rotY: number }> = [];
    const shadowFrustumMargin = Math.max(12.5, Math.max(cols, rows) * 0.5 + 5.5);
    for (let i = 0; i < treeCount; i++) {
      const tp = treePositions[i];
      if (Math.abs(tp.x - centerX) <= shadowFrustumMargin && Math.abs(tp.z - centerZ) <= shadowFrustumMargin) {
        shadowTrees.push(tp);
      } else {
        farTrees.push(tp);
      }
    }

    const populateConiferBatch = (
      batch: Array<{ x: number; z: number; scale: number; rotY: number }>,
      castShadow: boolean
    ) => {
      const count = batch.length;
      if (count === 0) return;

      const trunkInst = new THREE.InstancedMesh(pineGeoms.trunk, pineBarkMat, count);
      const moundInst = new THREE.InstancedMesh(pineGeoms.mound, treeSnowMat, count);
      const f1Inst = new THREE.InstancedMesh(pineGeoms.tiersFoliage[0], pineNeedleMat, count);
      const s1Inst = new THREE.InstancedMesh(pineGeoms.tiersSnow[0], treeSnowMat, count);
      const f2Inst = new THREE.InstancedMesh(pineGeoms.tiersFoliage[1], pineNeedleMat, count);
      const s2Inst = new THREE.InstancedMesh(pineGeoms.tiersSnow[1], treeSnowMat, count);
      const f3Inst = new THREE.InstancedMesh(pineGeoms.tiersFoliage[2], pineNeedleMat, count);
      const s3Inst = new THREE.InstancedMesh(pineGeoms.tiersSnow[2], treeSnowMat, count);
      const f4Inst = new THREE.InstancedMesh(pineGeoms.tiersFoliage[3], pineNeedleMat, count);
      const s4Inst = new THREE.InstancedMesh(pineGeoms.tiersSnow[3], treeSnowMat, count);

      const dummy = new THREE.Object3D();
      for (let i = 0; i < count; i++) {
        const tp = batch[i];
        const sc = tp.scale;
        dummy.rotation.set(0, tp.rotY, 0);
        dummy.scale.set(sc, sc, sc);

        dummy.position.set(tp.x, 0.02, tp.z);
        dummy.updateMatrix();
        moundInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tp.x, 0.72 * sc, tp.z);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tp.x, 1.85 * sc, tp.z);
        dummy.updateMatrix();
        f1Inst.setMatrixAt(i, dummy.matrix);
        s1Inst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tp.x, 2.75 * sc, tp.z);
        dummy.updateMatrix();
        f2Inst.setMatrixAt(i, dummy.matrix);
        s2Inst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tp.x, 3.55 * sc, tp.z);
        dummy.updateMatrix();
        f3Inst.setMatrixAt(i, dummy.matrix);
        s3Inst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(tp.x, 4.28 * sc, tp.z);
        dummy.updateMatrix();
        f4Inst.setMatrixAt(i, dummy.matrix);
        s4Inst.setMatrixAt(i, dummy.matrix);
      }

      for (const inst of [trunkInst, moundInst, f1Inst, s1Inst, f2Inst, s2Inst, f3Inst, s3Inst, f4Inst, s4Inst]) {
        inst.castShadow = castShadow && shadowsEnabled;
        inst.receiveShadow = shadowsEnabled;
        inst.instanceMatrix.needsUpdate = true;
        inst.matrixAutoUpdate = false;
        inst.updateMatrix();
        inst.computeBoundingSphere();
        group.add(inst);
      }
    };

    populateConiferBatch(shadowTrees, shadowsEnabled);
    populateConiferBatch(farTrees, false);
  }

  // Frosted Evergreen Juniper Shrubs tucked along snowbanks (instanced using shrubSpots declared above)
  const shrubG = new THREE.DodecahedronGeometry(0.55, 1);
  const shrubSnowG = new THREE.SphereGeometry(0.48, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.45);
  geometries.push(shrubG, shrubSnowG);
  const shrubInst = new THREE.InstancedMesh(shrubG, pineNeedleMat, shrubSpots.length);
  const shrubSnowInst = new THREE.InstancedMesh(shrubSnowG, treeSnowMat, shrubSpots.length);
  const sDummy = new THREE.Object3D();
  for (let i = 0; i < shrubSpots.length; i++) {
    const [sx, sz, ss] = shrubSpots[i];
    sDummy.position.set(sx, 0.25 * ss, sz);
    sDummy.scale.set(ss * 1.2, ss * 0.78, ss * 1.1);
    sDummy.rotation.set(0, i * 1.1, 0);
    sDummy.updateMatrix();
    shrubInst.setMatrixAt(i, sDummy.matrix);

    sDummy.position.set(sx, 0.42 * ss, sz);
    sDummy.scale.set(ss * 1.05, ss * 0.52, ss * 0.98);
    sDummy.updateMatrix();
    shrubSnowInst.setMatrixAt(i, sDummy.matrix);
  }
  for (const inst of [shrubInst, shrubSnowInst]) {
    inst.castShadow = shadowsEnabled;
    inst.receiveShadow = shadowsEnabled;
    inst.instanceMatrix.needsUpdate = true;
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // ============================================================================
  // 10. REALISTIC SCULPTED ALPINE MOUNTAIN RANGE & AURORA TWILIGHT SKY
  // ============================================================================
  const mountainGeom = buildRealisticAlpineRangeGeom(centerX, northEdge, centerZ, isLowQuality);
  geometries.push(mountainGeom);

  const mountainMat = new THREE.MeshStandardMaterial({
    map: mountainDetailTex,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.05,
    envMapIntensity: 0.36,
  });
  materials.push(mountainMat);

  const mountainMesh = new THREE.Mesh(mountainGeom, mountainMat);
  mountainMesh.receiveShadow = true;
  mountainMesh.matrixAutoUpdate = false;
  mountainMesh.updateMatrix();
  group.add(mountainMesh);

  const auroraTex = getCachedTex(1024, 384, (ctx, w, h) => {
    const rng = makeRng(2109);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#071329');
    sky.addColorStop(0.55, '#0f284d');
    sky.addColorStop(1, '#1b4170');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = `rgba(224, 242, 254, ${0.3 + rng() * 0.6})`;
      ctx.fillRect(rng() * w, rng() * h * 0.68, 1.6, 1.6);
    }

    const drawRibbon = (baseY: number, amp: number, c1: string, c2: string) => {
      const g = ctx.createLinearGradient(0, baseY - 80, 0, baseY + 60);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.45, c1);
      g.addColorStop(0.8, c2);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 60);
      for (let x = 0; x <= w; x += 24) {
        ctx.lineTo(x, baseY + Math.sin(x * 0.011 + baseY) * amp - 52);
      }
      ctx.lineTo(w, baseY + 60);
      ctx.closePath();
      ctx.fill();
    };
    drawRibbon(h * 0.42, 24, 'rgba(56, 210, 255, 0.28)', 'rgba(52, 211, 153, 0.14)');
    drawRibbon(h * 0.30, 18, 'rgba(147, 197, 253, 0.20)', 'rgba(34, 211, 238, 0.10)');
  }, 'glacial_aurora_backdrop_v4');
  auroraTex.wrapS = THREE.ClampToEdgeWrapping;
  auroraTex.wrapT = THREE.ClampToEdgeWrapping;

  const skyGeom = new THREE.PlaneGeometry(240, 74);
  geometries.push(skyGeom);
  const skyMat = new THREE.MeshBasicMaterial({ map: auroraTex, depthWrite: false });
  materials.push(skyMat);
  const skyMesh = new THREE.Mesh(skyGeom, skyMat);
  skyMesh.position.set(centerX, 24.0, northEdge - 66.0);
  skyMesh.matrixAutoUpdate = false;
  skyMesh.updateMatrix();
  group.add(skyMesh);

  // ============================================================================
  // 11. GENTLE ANIMATED SNOWFALL PARTICLES
  // ============================================================================
  const flakeCount = options?.isStoryOpenWorld
    ? isLowQuality
      ? 420
      : 780
    : isLowQuality
    ? 145
    : 220;
  const flakePositions = new Float32Array(flakeCount * 3);
  const flakeDataAttr = new Float32Array(flakeCount * 2);
  const flakeSeed = makeRng(9931);
  const spanX = cols + 26;
  const spanZ = rows + 24;

  for (let i = 0; i < flakeCount; i++) {
    flakePositions[i * 3] = centerX + (flakeSeed() - 0.5) * spanX;
    flakePositions[i * 3 + 1] = 0.5 + flakeSeed() * 14.5;
    flakePositions[i * 3 + 2] = centerZ + (flakeSeed() - 0.5) * spanZ;
    flakeDataAttr[i * 2] = 1.15 + flakeSeed() * 1.1;
    flakeDataAttr[i * 2 + 1] = i;
  }

  const snowPartGeom = new THREE.BufferGeometry();
  snowPartGeom.setAttribute('position', new THREE.BufferAttribute(flakePositions, 3));
  snowPartGeom.setAttribute('aFlakeData', new THREE.BufferAttribute(flakeDataAttr, 2));
  geometries.push(snowPartGeom);

  const snowFlakeDotTex = getCachedTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.55, 'rgba(224, 249, 255, 0.72)');
    g.addColorStop(1, 'rgba(224, 249, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'glacial_snow_particle_dot_v4');

  const glacialTimeUniform = { value: 0 };
  const snowPartMat = new THREE.PointsMaterial({
    map: snowFlakeDotTex,
    size: isLowQuality ? 0.27 : 0.24,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  snowPartMat.customProgramCacheKey = () => 'glacial_snow_pts_v1';
  snowPartMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = glacialTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec2 aFlakeData;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y = 0.2 + mod(position.y - 0.2 - uTime * aFlakeData.x, 14.3);
        transformed.x += (-cos(uTime * 0.7 + aFlakeData.y) + cos(aFlakeData.y)) * 0.5;`
      );
  };
  materials.push(snowPartMat);

  const snowPoints = new THREE.Points(snowPartGeom, snowPartMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }

  mergeStaticGroupMeshes(group, animatedExclude, geometries);
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group && !animatedExclude.has(obj)) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return {
    group,
    occluders,
    update: (deltaTime: number, time: number) => {
      const dt = Math.min(deltaTime, 0.05);

      riverWaterTex.offset.y = (riverWaterTex.offset.y - dt * 0.22) % 1;

      for (let i = 0; i < braziers.length; i++) {
        const b = braziers[i];
        const wave = Math.sin(time * 9.5 + b.phase) * 0.14 + Math.cos(time * 16.0 + b.phase * 1.7) * 0.08;
        b.outerFlame.scale.set(1.0 + wave * 0.35, 1.0 + wave, 1.0 - wave * 0.3);
        b.innerFlame.scale.set(1.0 - wave * 0.25, 1.0 + wave * 1.1, 1.0 + wave * 0.25);
        if (b.light) {
          b.light.intensity = 2.6 + wave * 1.4;
        }
      }

      for (let i = 0; i < glacialBanners.length; i++) {
        const gb = glacialBanners[i];
        gb.mesh.rotation.x = 0.04 + Math.sin(time * 2.1 + gb.phase) * 0.065;
        gb.mesh.rotation.z = Math.cos(time * 1.45 + gb.phase) * 0.03;
      }

      glacialTimeUniform.value = time;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      for (let i = 0; i < braziers.length; i++) {
        braziers[i].light?.dispose();
      }
    },
  };
}
