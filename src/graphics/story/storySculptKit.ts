/**
 * MechaBombers - Procedural 3D Sculpting Kit & Cached PBR Detail Textures
 * Shared high-detail anatomical, organic, and hard-surface modeling helpers for
 * Story Mode enemy bots (10 species) and towering 4x Sector Bosses (10 colossi).
 *
 * 100% procedural geometries & CanvasTextures — zero external assets.
 */

import * as THREE from 'three';

export type SculptSurfaceKind =
  | 'scales'
  | 'bark'
  | 'magma'
  | 'gold_carved'
  | 'candy_sugar'
  | 'riveted_iron'
  | 'toxic_ooze'
  | 'ice_crystal'
  | 'fabric_tatter'
  | 'cyber_carbon'
  | 'imperial_alloy'
  | 'bone_carved'
  | 'dark_slate'
  | 'foliage_leaf'
  | 'pine_needles'
  | 'sakura_blossom'
  | 'moss_turf'
  | 'snow_drift'
  | 'rock_stratified'
  | 'volcanic_scoria'
  | 'wood_crate'
  | 'terracotta_clay'
  | 'sandstone_carved';

export interface SculptTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

const textureCache = new Map<SculptSurfaceKind, SculptTextureSet>();

const HIGH_RES_SURFACES = new Set<SculptSurfaceKind>([
  'scales',
  'bark',
  'magma',
  'gold_carved',
  'candy_sugar',
  'riveted_iron',
  'toxic_ooze',
  'ice_crystal',
  'fabric_tatter',
  'cyber_carbon',
  'imperial_alloy',
  'bone_carved',
]);

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size = 256): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat = 2
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates & caches paired PBR bump/roughness/emissive detail maps per surface style.
 */
export function getSculptTextures(kind: SculptSurfaceKind): SculptTextureSet {
  const existing = textureCache.get(kind);
  if (existing) return existing;

  const size = HIGH_RES_SURFACES.has(kind) ? 512 : 256;
  const sc = size / 256;
  const rng = seededRand(kind.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 17));
  const diff = makeCanvas(size);
  const dCtx = diff.ctx;
  dCtx.fillStyle = '#e6e6e6';
  dCtx.fillRect(0, 0, size, size);

  const bump = makeCanvas(size);
  const bCtx = bump.ctx;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let emissiveCanvas: HTMLCanvasElement | null = null;
  let roughCanvas: HTMLCanvasElement | null = null;
  let metalCanvas: HTMLCanvasElement | null = null;

  if (kind === 'scales') {
    const r = 18 * sc;
    dCtx.fillStyle = '#383838';
    dCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#cfcfcf';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    for (let row = -1; row < size / (r * 0.85) + 2; row++) {
      const oy = row * r * 0.82;
      const oxOff = (row & 1) ? r * 0.9 : 0;
      for (let col = -1; col < size / (r * 1.75) + 2; col++) {
        const cx = col * r * 1.75 + oxOff;
        const grad = bCtx.createRadialGradient(cx, oy - 3 * sc, 2 * sc, cx, oy, r);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.62, '#a8a8a8');
        grad.addColorStop(1, '#1a1a1a');
        bCtx.fillStyle = grad;
        bCtx.beginPath();
        bCtx.arc(cx, oy, r * 0.95, 0, Math.PI * 2);
        bCtx.fill();

        const dGrad = dCtx.createRadialGradient(cx - 2 * sc, oy - 5 * sc, 2 * sc, cx, oy, r);
        dGrad.addColorStop(0, '#ffffff');
        dGrad.addColorStop(0.45, '#e2e2e2');
        dGrad.addColorStop(0.82, '#8c8c8c');
        dGrad.addColorStop(1, '#363636');
        dCtx.fillStyle = dGrad;
        dCtx.beginPath();
        dCtx.arc(cx, oy, r * 0.94, 0, Math.PI * 2);
        dCtx.fill();

        // Central keratin keel ridge
        bCtx.strokeStyle = '#ffffff';
        bCtx.lineWidth = 2.2 * sc;
        bCtx.beginPath();
        bCtx.moveTo(cx, oy - r * 0.65);
        bCtx.lineTo(cx, oy + r * 0.55);
        bCtx.stroke();

        // Glossy crown vs matte gap
        const rGrad = rm.ctx.createRadialGradient(cx, oy - 3 * sc, 1, cx, oy, r);
        rGrad.addColorStop(0, '#363636');
        rGrad.addColorStop(0.65, '#686868');
        rGrad.addColorStop(1, '#d8d8d8');
        rm.ctx.fillStyle = rGrad;
        rm.ctx.beginPath();
        rm.ctx.arc(cx, oy, r * 0.92, 0, Math.PI * 2);
        rm.ctx.fill();

        // Subtle glowing scale rim veins
        em.ctx.strokeStyle = 'rgba(255,255,255,0.42)';
        em.ctx.lineWidth = 1.6 * sc;
        em.ctx.beginPath();
        em.ctx.arc(cx, oy, r * 0.88, Math.PI * 0.15, Math.PI * 0.85);
        em.ctx.stroke();
      }
    }
  } else if (kind === 'bark') {
    dCtx.fillStyle = '#bfb8ae';
    dCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#c8c8c8';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    for (let i = 0; i < 110; i++) {
      const x = rng() * size;
      const w = (3 + rng() * 11) * sc;
      const shade = Math.floor(45 + rng() * 155);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      bCtx.fillRect(x, 0, w, size);
      const dShade = Math.floor(110 + rng() * 135);
      dCtx.fillStyle = `rgb(${dShade},${dShade},${Math.max(96, dShade - 12)})`;
      dCtx.fillRect(x, 0, w, size);
    }
    for (let i = 0; i < 64; i++) {
      const dark = rng() > 0.42;
      bCtx.strokeStyle = dark ? '#161616' : '#efefef';
      bCtx.lineWidth = (1.5 + rng() * 3.2) * sc;
      dCtx.strokeStyle = dark ? '#4e463e' : '#faf5ec';
      dCtx.lineWidth = (1.4 + rng() * 2.4) * sc;
      bCtx.beginPath();
      dCtx.beginPath();
      const x = rng() * size;
      const c1 = x + (rng() - 0.5) * 32 * sc;
      const c2 = x + (rng() - 0.5) * 32 * sc;
      bCtx.moveTo(x, 0);
      bCtx.bezierCurveTo(c1, size * 0.33, c2, size * 0.66, x, size);
      bCtx.stroke();
      dCtx.moveTo(x, 0);
      dCtx.bezierCurveTo(c1, size * 0.33, c2, size * 0.66, x, size);
      dCtx.stroke();

      // Bioluminescent sap veins in select deep bark crevices
      if (dark && i % 4 === 0) {
        em.ctx.strokeStyle = '#d4ff66';
        em.ctx.lineWidth = 2.2 * sc;
        em.ctx.beginPath();
        em.ctx.moveTo(x, 0);
        em.ctx.bezierCurveTo(c1, size * 0.33, c2, size * 0.66, x, size);
        em.ctx.stroke();

        rm.ctx.strokeStyle = '#383838';
        rm.ctx.lineWidth = 3.5 * sc;
        rm.ctx.beginPath();
        rm.ctx.moveTo(x, 0);
        rm.ctx.bezierCurveTo(c1, size * 0.33, c2, size * 0.66, x, size);
        rm.ctx.stroke();
      }
    }
    // Knot rings & lichen flecks
    for (let i = 0; i < 12; i++) {
      const kx = rng() * size;
      const ky = rng() * size;
      const kr = (6 + rng() * 10) * sc;
      dCtx.strokeStyle = '#5c5247';
      dCtx.lineWidth = 2 * sc;
      dCtx.beginPath();
      dCtx.ellipse(kx, ky, kr * 0.6, kr * 1.4, 0, 0, Math.PI * 2);
      dCtx.stroke();
      bCtx.strokeStyle = '#242424';
      bCtx.lineWidth = 2.5 * sc;
      bCtx.beginPath();
      bCtx.ellipse(kx, ky, kr * 0.6, kr * 1.4, 0, 0, Math.PI * 2);
      bCtx.stroke();
    }
  } else if (kind === 'magma') {
    dCtx.fillStyle = '#928884';
    dCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 140; i++) {
      const v = Math.floor(88 + rng() * 120);
      dCtx.fillStyle = `rgb(${v + 8},${v},${v - 4})`;
      dCtx.beginPath();
      dCtx.arc(rng() * size, rng() * size, (5 + rng() * 16) * sc, 0, Math.PI * 2);
      dCtx.fill();
    }
    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#9a9a9a';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const mm = makeCanvas(size);
    mm.ctx.fillStyle = '#3c3c3c';
    mm.ctx.fillRect(0, 0, size, size);
    metalCanvas = mm.canvas;

    const em = makeCanvas(size);
    const eCtx = em.ctx;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    // Sharp obsidian facets
    for (let i = 0; i < 40; i++) {
      const fx = rng() * size;
      const fy = rng() * size;
      const fw = (16 + rng() * 44) * sc;
      const fh = (12 + rng() * 34) * sc;
      rm.ctx.fillStyle = rng() > 0.45 ? '#303030' : '#c6c6c6';
      rm.ctx.fillRect(fx, fy, fw, fh);
      mm.ctx.fillStyle = rng() > 0.5 ? '#888888' : '#242424';
      mm.ctx.fillRect(fx, fy, fw, fh);
    }

    // Multi-layered glowing molten fissures (wide crimson halo + orange glow + white-hot core)
    for (let i = 0; i < 32; i++) {
      const pts: Array<[number, number]> = [];
      let x = rng() * size;
      let y = rng() * size;
      pts.push([x, y]);
      for (let s = 0; s < 6; s++) {
        x += (rng() - 0.5) * 64 * sc;
        y += (rng() - 0.5) * 64 * sc;
        pts.push([x, y]);
      }
      const lw = (2.2 + rng() * 4.5) * sc;
      const strokePath = (ctx: CanvasRenderingContext2D, color: string, width: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.stroke();
      };
      strokePath(bCtx, '#0c0c0c', lw + 4 * sc);
      strokePath(dCtx, '#ffedd5', lw + 2 * sc);
      strokePath(eCtx, '#dc2626', lw + 3.2 * sc);
      strokePath(eCtx, '#ff7700', lw * 1.15);
      strokePath(eCtx, '#fef08a', Math.max(1.5, lw * 0.45));
      strokePath(rm.ctx, '#202020', lw);
    }
  } else if (kind === 'gold_carved') {
    dCtx.fillStyle = '#f5f2e8';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#bcbcbc';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#383838';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const mm = makeCanvas(size);
    mm.ctx.fillStyle = '#f0f0f0';
    mm.ctx.fillRect(0, 0, size, size);
    metalCanvas = mm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    // Fine anisotropic brushed gold grain
    for (let y = 0; y < size; y += 2) {
      const gShade = Math.floor(228 + (rng() - 0.5) * 26);
      dCtx.fillStyle = `rgb(${gShade},${gShade - 3},${gShade - 10})`;
      dCtx.fillRect(0, y, size, 1.5);
    }

    const band = 64 * sc;
    for (let y = 0; y < size; y += band) {
      bCtx.strokeStyle = '#202020';
      bCtx.lineWidth = 5 * sc;
      bCtx.strokeRect(4 * sc, y + 4 * sc, size - 8 * sc, band - 8 * sc);
      dCtx.strokeStyle = '#6c5a2c';
      dCtx.lineWidth = 5 * sc;
      dCtx.strokeRect(4 * sc, y + 4 * sc, size - 8 * sc, band - 8 * sc);
      rm.ctx.strokeStyle = '#b4b4b4';
      rm.ctx.lineWidth = 6 * sc;
      rm.ctx.strokeRect(4 * sc, y + 4 * sc, size - 8 * sc, band - 8 * sc);
      mm.ctx.strokeStyle = '#404040';
      mm.ctx.lineWidth = 5 * sc;
      mm.ctx.strokeRect(4 * sc, y + 4 * sc, size - 8 * sc, band - 8 * sc);

      // Glowing inlaid arcane border line
      em.ctx.strokeStyle = '#7dd3fc';
      em.ctx.lineWidth = 2.2 * sc;
      em.ctx.strokeRect(10 * sc, y + 10 * sc, size - 20 * sc, band - 20 * sc);

      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 2.5 * sc;
      dCtx.strokeStyle = '#ffffff';
      dCtx.lineWidth = 2.5 * sc;
      for (let x = 22 * sc; x < size - 16 * sc; x += 36 * sc) {
        const cy = y + band * 0.5;
        const dx = 12 * sc;
        const dy = 18 * sc;
        for (const c of [bCtx, dCtx]) {
          c.beginPath();
          c.moveTo(x, cy - dy);
          c.lineTo(x + dx, cy);
          c.lineTo(x, cy + dy);
          c.lineTo(x - dx, cy);
          c.closePath();
          c.stroke();
        }
        // Glowing gem inlay inside every carved diamond
        em.ctx.fillStyle = '#38bdf8';
        em.ctx.beginPath();
        em.ctx.moveTo(x, cy - dy * 0.48);
        em.ctx.lineTo(x + dx * 0.48, cy);
        em.ctx.lineTo(x, cy + dy * 0.48);
        em.ctx.lineTo(x - dx * 0.48, cy);
        em.ctx.closePath();
        em.ctx.fill();
      }
    }
  } else if (kind === 'candy_sugar') {
    dCtx.fillStyle = '#ffffff';
    dCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#242424';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    const step = 44 * sc;
    for (let i = -size; i < size * 2; i += step) {
      const even = (Math.round(i / step) & 1) === 0;
      dCtx.fillStyle = even ? '#ffffff' : '#bcbcbc';
      dCtx.beginPath();
      dCtx.moveTo(i, 0);
      dCtx.lineTo(i + 20 * sc, 0);
      dCtx.lineTo(i + 20 * sc + size, size);
      dCtx.lineTo(i + size, size);
      dCtx.closePath();
      dCtx.fill();

      // Glossy glaze contrast stripes
      rm.ctx.fillStyle = even ? '#1c1c1c' : '#585858';
      rm.ctx.beginPath();
      rm.ctx.moveTo(i, 0);
      rm.ctx.lineTo(i + 20 * sc, 0);
      rm.ctx.lineTo(i + 20 * sc + size, size);
      rm.ctx.lineTo(i + size, size);
      rm.ctx.closePath();
      rm.ctx.fill();
    }
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 820; i++) {
      const shade = Math.floor(145 + rng() * 110);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      dCtx.fillStyle = 'rgba(255,255,255,0.8)';
      const s = (1.2 + rng() * 2.8) * sc;
      const sx = rng() * size;
      const sy = rng() * size;
      bCtx.fillRect(sx, sy, s, s);
      if ((i & 1) === 0) dCtx.fillRect(sx, sy, s, s);
      if (i % 7 === 0) {
        em.ctx.fillStyle = i % 14 === 0 ? '#ffffff' : '#fde047';
        em.ctx.fillRect(sx, sy, s * 1.1, s * 1.1);
        rm.ctx.fillStyle = '#ffffff';
        rm.ctx.fillRect(sx, sy, s, s);
      }
    }
  } else if (kind === 'riveted_iron') {
    dCtx.fillStyle = '#dcdcdc';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#929292';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#7c7c7c';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const mm = makeCanvas(size);
    mm.ctx.fillStyle = '#d4d4d4';
    mm.ctx.fillRect(0, 0, size, size);
    metalCanvas = mm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    for (let i = 0; i < 360; i++) {
      const shade = Math.floor(95 + rng() * 75);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      const x = rng() * size;
      const y = rng() * size;
      const w = (32 + rng() * 85) * sc;
      bCtx.fillRect(x, y, w, 1.5 * sc);
      const dShade = Math.floor(175 + rng() * 75);
      dCtx.fillStyle = `rgba(${dShade},${dShade},${dShade},0.42)`;
      dCtx.fillRect(x, y, w, 1.5 * sc);
      rm.ctx.fillStyle = rng() > 0.5 ? '#484848' : '#b2b2b2';
      rm.ctx.fillRect(x, y, w * 0.7, 2 * sc);
    }

    const pH = 64 * sc;
    const pW = 128 * sc;
    for (let py = 0; py < size; py += pH) {
      for (let px = 0; px < size; px += pW) {
        bCtx.strokeStyle = '#141414';
        bCtx.lineWidth = 4.5 * sc;
        bCtx.strokeRect(px + 2 * sc, py + 2 * sc, pW - 4 * sc, pH - 4 * sc);
        dCtx.strokeStyle = '#5c6472';
        dCtx.lineWidth = 4.5 * sc;
        dCtx.strokeRect(px + 2 * sc, py + 2 * sc, pW - 4 * sc, pH - 4 * sc);
        dCtx.strokeStyle = '#ffffff';
        dCtx.lineWidth = 1.8 * sc;
        dCtx.strokeRect(px + 6 * sc, py + 6 * sc, pW - 12 * sc, pH - 12 * sc);
        rm.ctx.strokeStyle = '#303030';
        rm.ctx.lineWidth = 2.5 * sc;
        rm.ctx.strokeRect(px + 6 * sc, py + 6 * sc, pW - 12 * sc, pH - 12 * sc);

        // Glowing internal forge/circuit seam slit
        if ((Math.round(py / pH) + Math.round(px / pW)) % 2 === 0) {
          em.ctx.fillStyle = '#fb923c';
          em.ctx.fillRect(px + 28 * sc, py + pH * 0.5 - 2 * sc, pW - 56 * sc, 4 * sc);
          dCtx.fillStyle = '#ffffff';
          dCtx.fillRect(px + 28 * sc, py + pH * 0.5 - 2 * sc, pW - 56 * sc, 4 * sc);
        }

        const rivets = [
          [px + 11 * sc, py + 11 * sc],
          [px + pW - 11 * sc, py + 11 * sc],
          [px + 11 * sc, py + pH - 11 * sc],
          [px + pW - 11 * sc, py + pH - 11 * sc],
          [px + pW * 0.5, py + 11 * sc],
          [px + pW * 0.5, py + pH - 11 * sc],
        ];
        for (const [rx, ry] of rivets) {
          const g = bCtx.createRadialGradient(rx - 1.2 * sc, ry - 1.2 * sc, 1, rx, ry, 5.2 * sc);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(1, '#242424');
          bCtx.fillStyle = g;
          bCtx.beginPath();
          bCtx.arc(rx, ry, 4.8 * sc, 0, Math.PI * 2);
          bCtx.fill();

          dCtx.fillStyle = '#ffffff';
          dCtx.beginPath();
          dCtx.arc(rx, ry, 4.0 * sc, 0, Math.PI * 2);
          dCtx.fill();

          rm.ctx.fillStyle = '#242424';
          rm.ctx.beginPath();
          rm.ctx.arc(rx, ry, 4.2 * sc, 0, Math.PI * 2);
          rm.ctx.fill();

          mm.ctx.fillStyle = '#ffffff';
          mm.ctx.beginPath();
          mm.ctx.arc(rx, ry, 4.2 * sc, 0, Math.PI * 2);
          mm.ctx.fill();
        }
      }
    }
  } else if (kind === 'toxic_ooze') {
    dCtx.fillStyle = '#8fa47a';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#555555';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#484848';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const em = makeCanvas(size);
    const eCtx = em.ctx;
    eCtx.fillStyle = '#0f3004';
    eCtx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    for (let i = 0; i < 68; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const r = (7 + rng() * 24) * sc;
      const bg = bCtx.createRadialGradient(cx, cy, 1, cx, cy, r);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.68, '#9c9c9c');
      bg.addColorStop(1, '#1d1d1d');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(cx, cy, r, 0, Math.PI * 2);
      bCtx.fill();

      const dg = dCtx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 1, cx, cy, r);
      dg.addColorStop(0, '#ffffff');
      dg.addColorStop(0.5, '#d9f99d');
      dg.addColorStop(1, '#4d6138');
      dCtx.fillStyle = dg;
      dCtx.beginPath();
      dCtx.arc(cx, cy, r, 0, Math.PI * 2);
      dCtx.fill();

      const eg = eCtx.createRadialGradient(cx, cy, 1, cx, cy, r * 0.92);
      eg.addColorStop(0, '#f7fee7');
      eg.addColorStop(0.45, '#bef264');
      eg.addColorStop(0.75, '#65a30d');
      eg.addColorStop(1, '#0f3004');
      eCtx.fillStyle = eg;
      eCtx.beginPath();
      eCtx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
      eCtx.fill();

      // Mirror-wet bubble tops
      rm.ctx.fillStyle = '#141414';
      rm.ctx.beginPath();
      rm.ctx.arc(cx, cy, r * 0.65, 0, Math.PI * 2);
      rm.ctx.fill();
    }
  } else if (kind === 'ice_crystal') {
    dCtx.fillStyle = '#c4e3f8';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#303030';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#041e30';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    for (let i = 0; i < 64; i++) {
      const shade = Math.floor(65 + rng() * 190);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      const x = rng() * size;
      const y = rng() * size;
      const dx1 = (rng() - 0.5) * 98 * sc;
      const dy1 = (rng() - 0.5) * 98 * sc;
      const dx2 = (rng() - 0.5) * 98 * sc;
      const dy2 = (rng() - 0.5) * 98 * sc;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + dx1, y + dy1);
      bCtx.lineTo(x + dx2, y + dy2);
      bCtx.closePath();
      bCtx.fill();

      const dShade = Math.floor(160 + rng() * 95);
      dCtx.fillStyle = `rgba(${dShade},${Math.min(255, dShade + 18)},255,0.68)`;
      dCtx.beginPath();
      dCtx.moveTo(x, y);
      dCtx.lineTo(x + dx1, y + dy1);
      dCtx.lineTo(x + dx2, y + dy2);
      dCtx.closePath();
      dCtx.fill();

      rm.ctx.fillStyle = rng() > 0.35 ? '#181818' : '#787878';
      rm.ctx.beginPath();
      rm.ctx.moveTo(x, y);
      rm.ctx.lineTo(x + dx1, y + dy1);
      rm.ctx.lineTo(x + dx2, y + dy2);
      rm.ctx.closePath();
      rm.ctx.fill();
    }
    dCtx.strokeStyle = 'rgba(255,255,255,0.85)';
    dCtx.lineWidth = 2.0 * sc;
    em.ctx.strokeStyle = '#67e8f9';
    em.ctx.lineWidth = 2.2 * sc;
    for (let i = 0; i < 28; i++) {
      const x1 = rng() * size;
      const y1 = rng() * size;
      const x2 = x1 + (rng() - 0.5) * 140 * sc;
      const y2 = y1 + (rng() - 0.5) * 140 * sc;
      dCtx.beginPath();
      dCtx.moveTo(x1, y1);
      dCtx.lineTo(x2, y2);
      dCtx.stroke();

      em.ctx.beginPath();
      em.ctx.moveTo(x1, y1);
      em.ctx.lineTo(x2, y2);
      em.ctx.stroke();
    }
  } else if (kind === 'fabric_tatter') {
    dCtx.fillStyle = '#c4bed0';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#686868';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#b4b4b4';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    const step = 4 * sc;
    for (let i = 0; i < size; i += step) {
      const alt = Math.round(i / step) % 2 === 0;
      bCtx.strokeStyle = alt ? '#969696' : '#3c3c3c';
      bCtx.lineWidth = 2 * sc;
      dCtx.strokeStyle = alt ? '#ece6f6' : '#7b7189';
      dCtx.lineWidth = 1.6 * sc;
      for (const c of [bCtx, dCtx]) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i, size);
        c.stroke();
        c.beginPath();
        c.moveTo(0, i);
        c.lineTo(size, i);
        c.stroke();
      }
    }
    // Glowing arcane sigil embroidery bands
    for (let y = 32 * sc; y < size; y += 96 * sc) {
      em.ctx.strokeStyle = '#67e8f9';
      em.ctx.lineWidth = 2.4 * sc;
      em.ctx.strokeRect(12 * sc, y, size - 24 * sc, 24 * sc);
      dCtx.strokeStyle = '#ffffff';
      dCtx.lineWidth = 2 * sc;
      dCtx.strokeRect(12 * sc, y, size - 24 * sc, 24 * sc);
      for (let x = 28 * sc; x < size - 20 * sc; x += 40 * sc) {
        em.ctx.beginPath();
        em.ctx.moveTo(x, y + 4 * sc);
        em.ctx.lineTo(x + 10 * sc, y + 12 * sc);
        em.ctx.lineTo(x, y + 20 * sc);
        em.ctx.lineTo(x - 10 * sc, y + 12 * sc);
        em.ctx.closePath();
        em.ctx.stroke();
      }
    }
  } else if (kind === 'cyber_carbon') {
    dCtx.fillStyle = '#8d9bb2';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#565656';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const mm = makeCanvas(size);
    mm.ctx.fillStyle = '#909090';
    mm.ctx.fillRect(0, 0, size, size);
    metalCanvas = mm.canvas;

    const cell = 8 * sc;
    for (let y = 0; y < size; y += cell) {
      for (let x = 0; x < size; x += cell) {
        const alt = (Math.round((x + y) / cell)) & 1;
        bCtx.fillStyle = alt ? '#969696' : '#262626';
        bCtx.fillRect(x, y, cell - sc, cell - sc);
        dCtx.fillStyle = alt ? '#edf2f7' : '#64748b';
        dCtx.fillRect(x, y, cell - sc, cell - sc);
        rm.ctx.fillStyle = alt ? '#2e2e2e' : '#8e8e8e';
        rm.ctx.fillRect(x, y, cell - sc, cell - sc);
      }
    }

    // Crisp metallic hex seam grid
    dCtx.strokeStyle = '#cbd5e1';
    dCtx.lineWidth = 2.5 * sc;
    dCtx.strokeRect(4 * sc, 4 * sc, size - 8 * sc, size * 0.5 - 8 * sc);
    dCtx.strokeRect(4 * sc, size * 0.5 + 4 * sc, size - 8 * sc, size * 0.5 - 8 * sc);
    mm.ctx.strokeStyle = '#ffffff';
    mm.ctx.lineWidth = 4 * sc;
    mm.ctx.strokeRect(4 * sc, 4 * sc, size - 8 * sc, size * 0.5 - 8 * sc);
    mm.ctx.strokeRect(4 * sc, size * 0.5 + 4 * sc, size - 8 * sc, size * 0.5 - 8 * sc);

    const em = makeCanvas(size);
    const eCtx = em.ctx;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
    eCtx.strokeStyle = '#38bdf8';
    eCtx.lineWidth = 2.6 * sc;
    dCtx.strokeStyle = '#ffffff';
    dCtx.lineWidth = 2.0 * sc;
    for (let i = 0; i < 24; i++) {
      let x = Math.floor(rng() * 16) * 16 * sc;
      let y = Math.floor(rng() * 16) * 16 * sc;
      eCtx.beginPath();
      dCtx.beginPath();
      eCtx.moveTo(x, y);
      dCtx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        if (rng() > 0.5) x += (rng() > 0.5 ? 1 : -1) * 32 * sc;
        else y += (rng() > 0.5 ? 1 : -1) * 32 * sc;
        eCtx.lineTo(x, y);
        dCtx.lineTo(x, y);
      }
      eCtx.stroke();
      dCtx.stroke();
      eCtx.fillStyle = '#ffffff';
      eCtx.beginPath();
      eCtx.arc(x, y, 3.2 * sc, 0, Math.PI * 2);
      eCtx.fill();
    }
    emissiveCanvas = em.canvas;
  } else if (kind === 'imperial_alloy') {
    dCtx.fillStyle = '#eef2f7';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#a8a8a8';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#383838';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const mm = makeCanvas(size);
    mm.ctx.fillStyle = '#eaeaea';
    mm.ctx.fillRect(0, 0, size, size);
    metalCanvas = mm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    for (let y = 0; y < size; y += 2) {
      const shade = Math.floor(150 + (rng() - 0.5) * 34);
      bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      bCtx.fillRect(0, y, size, 1.5);
      const dShade = Math.floor(222 + (rng() - 0.5) * 30);
      dCtx.fillStyle = `rgb(${dShade},${dShade},${dShade})`;
      dCtx.fillRect(0, y, size, 1.5);
    }

    // Distinct tonal sub-panels for dramatic contrast
    dCtx.fillStyle = 'rgba(130, 148, 172, 0.42)';
    dCtx.fillRect(0, size * 0.5, size * 0.5, size * 0.5);
    dCtx.fillRect(size * 0.5, 0, size * 0.5, size * 0.5);
    rm.ctx.fillStyle = '#5e5e5e';
    rm.ctx.fillRect(0, size * 0.5, size * 0.5, size * 0.5);
    rm.ctx.fillRect(size * 0.5, 0, size * 0.5, size * 0.5);

    bCtx.strokeStyle = '#1a1a1a';
    bCtx.lineWidth = 4 * sc;
    bCtx.strokeRect(2 * sc, 2 * sc, size - 4 * sc, size / 2 - 4 * sc);
    bCtx.strokeRect(2 * sc, size / 2 + 2 * sc, size - 4 * sc, size / 2 - 4 * sc);
    bCtx.beginPath();
    bCtx.moveTo(size / 2, 0);
    bCtx.lineTo(size / 2, size);
    bCtx.stroke();

    dCtx.strokeStyle = '#526074';
    dCtx.lineWidth = 4 * sc;
    dCtx.strokeRect(2 * sc, 2 * sc, size - 4 * sc, size / 2 - 4 * sc);
    dCtx.strokeRect(2 * sc, size / 2 + 2 * sc, size - 4 * sc, size / 2 - 4 * sc);
    dCtx.beginPath();
    dCtx.moveTo(size / 2, 0);
    dCtx.lineTo(size / 2, size);
    dCtx.stroke();

    // Glowing imperial energy seam channels + micro-bolts
    em.ctx.strokeStyle = '#ffffff';
    em.ctx.lineWidth = 2.4 * sc;
    em.ctx.strokeRect(14 * sc, 14 * sc, size * 0.5 - 28 * sc, size * 0.5 - 28 * sc);
    em.ctx.strokeRect(size * 0.5 + 14 * sc, size * 0.5 + 14 * sc, size * 0.5 - 28 * sc, size * 0.5 - 28 * sc);
  } else if (kind === 'bone_carved') {
    dCtx.fillStyle = '#f5f0e4';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#bcbcbc';
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#5c5c5c';
    rm.ctx.fillRect(0, 0, size, size);
    roughCanvas = rm.canvas;

    const em = makeCanvas(size);
    em.ctx.fillStyle = '#000000';
    em.ctx.fillRect(0, 0, size, size);
    emissiveCanvas = em.canvas;

    for (let i = 0; i < 48; i++) {
      bCtx.strokeStyle = i % 3 === 0 ? '#2b2b2b' : '#585858';
      bCtx.lineWidth = (1 + rng() * 2.4) * sc;
      dCtx.strokeStyle = i % 3 === 0 ? '#8c806e' : '#bfb39f';
      dCtx.lineWidth = (1 + rng() * 1.8) * sc;
      bCtx.beginPath();
      dCtx.beginPath();
      const x = rng() * size;
      const y = rng() * size;
      const ex = x + (rng() - 0.5) * 62 * sc;
      const ey = y + (rng() - 0.5) * 62 * sc;
      bCtx.moveTo(x, y);
      bCtx.lineTo(ex, ey);
      bCtx.stroke();
      dCtx.moveTo(x, y);
      dCtx.lineTo(ex, ey);
      dCtx.stroke();

      if (i % 6 === 0) {
        em.ctx.strokeStyle = '#67e8f9';
        em.ctx.lineWidth = 1.8 * sc;
        em.ctx.beginPath();
        em.ctx.moveTo(x, y);
        em.ctx.lineTo(ex, ey);
        em.ctx.stroke();
      }
    }
  } else if (kind === 'dark_slate') {
    dCtx.fillStyle = '#b8bec8';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 24) {
      dCtx.fillStyle = (y / 24) % 2 === 0 ? '#8a92a0' : '#d2d7df';
      dCtx.fillRect(0, y, size, 10);
      bCtx.fillStyle = (y / 24) % 2 === 0 ? '#323232' : '#c8c8c8';
      bCtx.fillRect(0, y, size, 10);
    }
  } else if (kind === 'foliage_leaf') {
    // Minimalist botanical leaf: rich lamina gradient + raised central midrib + curved lateral veins
    const grad = dCtx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, '#c6e2ba');
    grad.addColorStop(0.5, '#f4fced');
    grad.addColorStop(1, '#c6e2ba');
    dCtx.fillStyle = grad;
    dCtx.fillRect(0, 0, size, size);

    const bGrad = bCtx.createLinearGradient(0, 0, size, 0);
    bGrad.addColorStop(0, '#6a6a6a');
    bGrad.addColorStop(0.5, '#d6d6d6');
    bGrad.addColorStop(1, '#6a6a6a');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(0, 0, size, size);

    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#888888';
    rm.ctx.fillRect(0, 0, size, size);

    // Subtle cellular micro-texture
    for (let i = 0; i < 240; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 2 + rng() * 6;
      const a = 0.04 + rng() * 0.07;
      dCtx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(80,120,60,${a})`;
      dCtx.beginPath();
      dCtx.arc(x, y, r, 0, Math.PI * 2);
      dCtx.fill();
    }

    // Angled lateral veins branching from center spine (x = size/2)
    const cx = size * 0.5;
    for (let y = 14; y < size - 10; y += 22) {
      for (const dir of [-1, 1]) {
        dCtx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        dCtx.lineWidth = 2.2;
        bCtx.strokeStyle = '#ececec';
        bCtx.lineWidth = 2.6;
        rm.ctx.strokeStyle = '#bcbcbc';
        rm.ctx.lineWidth = 2.6;
        for (const c of [dCtx, bCtx, rm.ctx]) {
          c.beginPath();
          c.moveTo(cx, y);
          c.quadraticCurveTo(cx + dir * 48, y - 8, cx + dir * 118, y - 28);
          c.stroke();
        }
      }
    }
    // Crisp central midrib spine
    dCtx.strokeStyle = '#ffffff';
    dCtx.lineWidth = 6;
    bCtx.strokeStyle = '#ffffff';
    bCtx.lineWidth = 7;
    rm.ctx.strokeStyle = '#d4d4d4';
    rm.ctx.lineWidth = 6;
    for (const c of [dCtx, bCtx, rm.ctx]) {
      c.beginPath();
      c.moveTo(cx, 0);
      c.lineTo(cx, size);
      c.stroke();
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'pine_needles') {
    dCtx.fillStyle = '#bccfc6';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#585858';
    bCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#9c9c9c';
    rm.ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 360; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const len = 14 + rng() * 20;
      const ang = (rng() - 0.5) * 0.9 + Math.PI * 0.5;
      const ex = x + Math.cos(ang) * len;
      const ey = y + Math.sin(ang) * len;
      const bright = Math.floor(160 + rng() * 90);
      dCtx.strokeStyle = `rgb(${Math.floor(bright * 0.85)},${bright},${Math.floor(bright * 0.92)})`;
      dCtx.lineWidth = 1.8;
      bCtx.strokeStyle = `rgb(${bright},${bright},${bright})`;
      bCtx.lineWidth = 2.0;
      rm.ctx.strokeStyle = rng() > 0.4 ? '#787878' : '#b8b8b8';
      rm.ctx.lineWidth = 2;
      for (const c of [dCtx, bCtx, rm.ctx]) {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(ex, ey);
        c.stroke();
      }
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'sakura_blossom') {
    dCtx.fillStyle = '#f5dce8';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#6c6c6c';
    bCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#888888';
    rm.ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 58; i++) {
      const cx = rng() * size;
      const cy = rng() * size;
      const pr = 9 + rng() * 11;
      const rot = rng() * Math.PI * 2;
      for (let p = 0; p < 5; p++) {
        const a = rot + (p / 5) * Math.PI * 2;
        const px = cx + Math.cos(a) * pr * 0.62;
        const py = cy + Math.sin(a) * pr * 0.62;
        dCtx.fillStyle = p % 2 === 0 ? '#ffffff' : '#fce7f3';
        dCtx.beginPath();
        dCtx.arc(px, py, pr * 0.46, 0, Math.PI * 2);
        dCtx.fill();

        bCtx.fillStyle = '#dcdcdc';
        bCtx.beginPath();
        bCtx.arc(px, py, pr * 0.44, 0, Math.PI * 2);
        bCtx.fill();
      }
      dCtx.fillStyle = '#f9a8d4';
      dCtx.beginPath();
      dCtx.arc(cx, cy, pr * 0.25, 0, Math.PI * 2);
      dCtx.fill();
      rm.ctx.fillStyle = '#a4a4a4';
      rm.ctx.beginPath();
      rm.ctx.arc(cx, cy, pr * 0.35, 0, Math.PI * 2);
      rm.ctx.fill();
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'moss_turf') {
    dCtx.fillStyle = '#cad8ba';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#5c5c5c';
    bCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#cfcfcf';
    rm.ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 320; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 3 + rng() * 9;
      const v = Math.floor(130 + rng() * 115);
      const bg = bCtx.createRadialGradient(x, y, 0.5, x, y, r);
      bg.addColorStop(0, '#f2f2f2');
      bg.addColorStop(1, '#444444');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();

      dCtx.fillStyle = `rgb(${Math.floor(v * 0.9)},${v},${Math.floor(v * 0.85)})`;
      dCtx.beginPath();
      dCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      dCtx.fill();
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'snow_drift') {
    dCtx.fillStyle = '#eef6ff';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#848484';
    bCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#9e9e9e';
    rm.ctx.fillRect(0, 0, size, size);
    // Soft wind-carved sastrugi drift streaks
    for (let i = 0; i < 40; i++) {
      const y = rng() * size;
      const w = 40 + rng() * 140;
      const x = rng() * size;
      const h = 4 + rng() * 12;
      const shade = rng() > 0.5 ? '#ffffff' : '#d8e8f8';
      dCtx.fillStyle = shade;
      dCtx.globalAlpha = 0.42;
      dCtx.beginPath();
      dCtx.ellipse(x, y, w * 0.5, h * 0.5, 0.08, 0, Math.PI * 2);
      dCtx.fill();
      bCtx.fillStyle = rng() > 0.5 ? '#c6c6c6' : '#585858';
      bCtx.globalAlpha = 0.38;
      bCtx.beginPath();
      bCtx.ellipse(x, y, w * 0.5, h * 0.5, 0.08, 0, Math.PI * 2);
      bCtx.fill();
    }
    dCtx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
    // Sparkling ice crystal flecks in roughness map
    for (let i = 0; i < 240; i++) {
      rm.ctx.fillStyle = rng() > 0.6 ? '#2a2a2a' : '#d4d4d4';
      rm.ctx.fillRect(rng() * size, rng() * size, 2, 2);
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'rock_stratified') {
    dCtx.fillStyle = '#cfcbc4';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#888888';
    bCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#b4b4b4';
    rm.ctx.fillRect(0, 0, size, size);
    // Sedimentary strata bands + mineral grain + sharp fracture seams
    for (let y = 0; y < size; y += 16) {
      const bandH = 8 + rng() * 14;
      const v = Math.floor(170 + rng() * 68);
      dCtx.fillStyle = `rgb(${v},${Math.floor(v * 0.98)},${Math.floor(v * 0.94)})`;
      dCtx.fillRect(0, y, size, bandH);
      const bv = Math.floor(90 + rng() * 110);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, bandH);
    }
    for (let i = 0; i < 280; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1.5 + rng() * 4.5;
      const dark = rng() > 0.5;
      dCtx.fillStyle = dark ? 'rgba(90,85,78,0.22)' : 'rgba(255,252,245,0.22)';
      dCtx.beginPath();
      dCtx.arc(x, y, r, 0, Math.PI * 2);
      dCtx.fill();
      bCtx.fillStyle = dark ? 'rgba(30,30,30,0.35)' : 'rgba(240,240,240,0.3)';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
    for (let i = 0; i < 18; i++) {
      let x = rng() * size;
      let y = rng() * size;
      bCtx.strokeStyle = '#222222';
      bCtx.lineWidth = 2;
      dCtx.strokeStyle = 'rgba(72,68,62,0.55)';
      dCtx.lineWidth = 1.5;
      rm.ctx.strokeStyle = '#e0e0e0';
      rm.ctx.lineWidth = 2;
      for (const c of [bCtx, dCtx, rm.ctx]) {
        c.beginPath();
        c.moveTo(x, y);
      }
      for (let s = 0; s < 4; s++) {
        x += (rng() - 0.5) * 60;
        y += (rng() - 0.5) * 28;
        bCtx.lineTo(x, y);
        dCtx.lineTo(x, y);
        rm.ctx.lineTo(x, y);
      }
      bCtx.stroke();
      dCtx.stroke();
      rm.ctx.stroke();
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'volcanic_scoria') {
    dCtx.fillStyle = '#a89c98';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#c4c4c4';
    rm.ctx.fillRect(0, 0, size, size);
    // Basalt fracture facets + porous volcanic vesicles + subtle ember soot
    for (let i = 0; i < 45; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const w = 16 + rng() * 38;
      const h = 10 + rng() * 24;
      const v = Math.floor(110 + rng() * 90);
      dCtx.fillStyle = `rgb(${v + 12},${v},${Math.max(80, v - 6)})`;
      dCtx.fillRect(x, y, w, h);
      const bv = Math.floor(80 + rng() * 140);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 340; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const pr = 1 + rng() * 3.8;
      bCtx.fillStyle = '#1d1d1d';
      bCtx.beginPath();
      bCtx.arc(px, py, pr, 0, Math.PI * 2);
      bCtx.fill();
      dCtx.fillStyle = rng() > 0.88 ? 'rgba(210,115,65,0.45)' : 'rgba(42,36,34,0.42)';
      dCtx.beginPath();
      dCtx.arc(px, py, pr, 0, Math.PI * 2);
      dCtx.fill();
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'wood_crate') {
    dCtx.fillStyle = '#dfbe8f';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#9a9a9a';
    bCtx.fillRect(0, 0, size, size);
    const rm = makeCanvas(size);
    rm.ctx.fillStyle = '#a6a6a6';
    rm.ctx.fillRect(0, 0, size, size);
    // 4 planed horizontal timber planks with crisp bevel gaps, grain lines, and corner pegs
    const plankH = size / 4;
    for (let p = 0; p < 4; p++) {
      const py = p * plankH;
      const tint = p % 2 === 0 ? '#ead0a8' : '#d8b482';
      dCtx.fillStyle = tint;
      dCtx.fillRect(0, py + 2, size, plankH - 4);
      bCtx.fillStyle = p % 2 === 0 ? '#b8b8b8' : '#a4a4a4';
      bCtx.fillRect(0, py + 2, size, plankH - 4);
      // Dark plank groove seam
      dCtx.fillStyle = '#7c5832';
      dCtx.fillRect(0, py, size, 3);
      bCtx.fillStyle = '#1a1a1a';
      bCtx.fillRect(0, py, size, 3);
      rm.ctx.fillStyle = '#dedede';
      rm.ctx.fillRect(0, py, size, 3);
      // Fine woodgrain fibers
      for (let g = 0; g < 18; g++) {
        const gy = py + 5 + rng() * (plankH - 10);
        dCtx.strokeStyle = rng() > 0.5 ? 'rgba(130,86,44,0.28)' : 'rgba(255,244,224,0.25)';
        dCtx.lineWidth = 1 + rng() * 1.4;
        bCtx.strokeStyle = rng() > 0.5 ? '#7a7a7a' : '#d0d0d0';
        bCtx.lineWidth = 1;
        dCtx.beginPath();
        dCtx.moveTo(0, gy);
        dCtx.bezierCurveTo(size * 0.33, gy + (rng() - 0.5) * 6, size * 0.66, gy + (rng() - 0.5) * 6, size, gy);
        dCtx.stroke();
        bCtx.beginPath();
        bCtx.moveTo(0, gy);
        bCtx.lineTo(size, gy);
        bCtx.stroke();
      }
      // Peg rivets near plank ends
      for (const nx of [14, size - 14]) {
        for (const ny of [py + 14, py + plankH - 14]) {
          bCtx.fillStyle = '#363636';
          bCtx.beginPath();
          bCtx.arc(nx, ny, 3.2, 0, Math.PI * 2);
          bCtx.fill();
          dCtx.fillStyle = '#6f4e2a';
          dCtx.beginPath();
          dCtx.arc(nx, ny, 2.8, 0, Math.PI * 2);
          dCtx.fill();
        }
      }
    }
    roughCanvas = rm.canvas;
  } else if (kind === 'terracotta_clay') {
    dCtx.fillStyle = '#e49f7b';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 6) {
      const shade = Math.floor(185 + Math.sin(y * 0.28) * 28 + (rng() - 0.5) * 16);
      dCtx.fillStyle = `rgb(${Math.min(255, shade + 24)},${Math.floor(shade * 0.72)},${Math.floor(shade * 0.54)})`;
      dCtx.fillRect(0, y, size, 4);
      const bShade = Math.floor(125 + Math.sin(y * 0.28) * 42);
      bCtx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
      bCtx.fillRect(0, y, size, 4);
    }
    for (let i = 0; i < 160; i++) {
      dCtx.fillStyle = rng() > 0.5 ? 'rgba(255,235,215,0.22)' : 'rgba(95,38,18,0.22)';
      dCtx.beginPath();
      dCtx.arc(rng() * size, rng() * size, 1 + rng() * 3, 0, Math.PI * 2);
      dCtx.fill();
    }
  } else if (kind === 'sandstone_carved') {
    dCtx.fillStyle = '#ecd5a8';
    dCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#989898';
    bCtx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 14) {
      const v = Math.floor(205 + (rng() - 0.5) * 32);
      dCtx.fillStyle = `rgb(${v},${Math.floor(v * 0.88)},${Math.floor(v * 0.66)})`;
      dCtx.fillRect(0, y, size, 11);
      const bv = Math.floor(130 + (rng() - 0.5) * 38);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 11);
    }
    // Carved geometric frieze lines
    for (let y = 32; y < size; y += 64) {
      bCtx.strokeStyle = '#363636';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(4, y, size - 8, 22);
      dCtx.strokeStyle = '#b68f56';
      dCtx.lineWidth = 2.5;
      dCtx.strokeRect(4, y, size - 8, 22);
    }
  }

  const set: SculptTextureSet = {
    map: finalizeTexture(diff.canvas, true, 2),
    bumpMap: finalizeTexture(bump.canvas, false, 2),
    ...(roughCanvas ? { roughnessMap: finalizeTexture(roughCanvas, false, 2) } : {}),
    ...(metalCanvas ? { metalnessMap: finalizeTexture(metalCanvas, false, 2) } : {}),
    ...(emissiveCanvas ? { emissiveMap: finalizeTexture(emissiveCanvas, true, 2) } : {}),
  };
  textureCache.set(kind, set);
  return set;
}

/**
 * Helper to create a richly textured MeshStandardMaterial with proper PBR diffuse + bump + roughness/metalness/emissive maps.
 */
export function makeSculptMat(
  color: THREE.ColorRepresentation,
  surface: SculptSurfaceKind | null,
  roughness: number,
  metalness: number,
  bumpScale = 0.025,
  emissive?: THREE.ColorRepresentation,
  emissiveIntensity = 0,
  extra?: Partial<THREE.MeshStandardMaterialParameters>
): THREE.MeshStandardMaterial {
  const tex = surface ? getSculptTextures(surface) : null;
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 1.25,
    map: tex?.map ?? null,
    bumpMap: tex?.bumpMap ?? null,
    bumpScale: tex ? bumpScale : 0,
    ...(tex?.roughnessMap ? { roughnessMap: tex.roughnessMap } : {}),
    ...(tex?.metalnessMap ? { metalnessMap: tex.metalnessMap } : {}),
    ...(tex?.emissiveMap && emissive ? { emissiveMap: tex.emissiveMap } : {}),
    emissive: emissive ?? 0x000000,
    emissiveIntensity,
    ...extra,
  });
}

/**
 * Helper to create a studio-grade MeshPhysicalMaterial with clearcoat, iridescence, sheen, anisotropy & full PBR texture maps.
 */
export function makePhysicalSculptMat(
  color: THREE.ColorRepresentation,
  surface: SculptSurfaceKind | null,
  roughness: number,
  metalness: number,
  bumpScale = 0.036,
  emissive?: THREE.ColorRepresentation,
  emissiveIntensity = 0,
  extra?: Partial<THREE.MeshPhysicalMaterialParameters>
): THREE.MeshPhysicalMaterial {
  const tex = surface ? getSculptTextures(surface) : null;
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 1.55,
    map: tex?.map ?? null,
    bumpMap: tex?.bumpMap ?? null,
    bumpScale: tex ? bumpScale : 0,
    ...(tex?.roughnessMap ? { roughnessMap: tex.roughnessMap } : {}),
    ...(tex?.metalnessMap ? { metalnessMap: tex.metalnessMap } : {}),
    ...(tex?.emissiveMap && emissive ? { emissiveMap: tex.emissiveMap } : {}),
    emissive: emissive ?? 0x000000,
    emissiveIntensity,
    ...extra,
  });
}

/**
 * Generates a sculpted faceted crystalline prism spire (for power cores, ice shards, phylactery gems).
 */
export function makeCrystalShardGeo(radius = 0.14, height = 0.36, facets = 6): THREE.BufferGeometry {
  const h = height * 0.5;
  return makeLatheHullGeo(
    [
      [0.004, -h],
      [radius * 0.72, -h * 0.45],
      [radius, 0.0],
      [radius * 0.72, h * 0.45],
      [0.004, h],
    ],
    facets
  );
}

/**
 * Generates a smooth, organically sculpted variable-radius tapered tube along any 3D curve.
 * Perfect for curved horns, tails, whip vines, necks, claws, hoses, tentacles & fangs.
 */
export function makeTaperedTubeGeo(
  points: THREE.Vector3[],
  radiusStart: number,
  radiusEnd: number,
  tubularSegments = 20,
  radialSegments = 10,
  ridgeAmp = 0,
  ridgeFreq = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const vertex = new THREE.Vector3();
  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const center = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(u, 0.85));
    const ridge = ridgeAmp > 0 ? 1 + Math.sin(u * Math.PI * 2 * ridgeFreq) * ridgeAmp : 1;
    const r = Math.max(0.004, baseR * ridge);

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      vertex.x = center.x + r * (cos * N.x + sin * B.x);
      vertex.y = center.y + r * (cos * N.y + sin * B.y);
      vertex.z = center.z + r * (cos * N.z + sin * B.z);
      positions.push(vertex.x, vertex.y, vertex.z);
      uvs.push(u * 2, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an anatomical curved ram/demon/beetle horn with realistic growth ridges.
 */
export function makeCurvedHornGeo(
  length: number,
  baseR: number,
  side: -1 | 1,
  curlBack = 0.7,
  curlUp = 0.85,
  ridgeAmp = 0.12
): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * length * 0.32, length * 0.30, -length * 0.10),
    new THREE.Vector3(side * length * 0.54, length * 0.62 * curlUp, -length * 0.38 * curlBack),
    new THREE.Vector3(side * length * 0.42, length * 0.92 * curlUp, -length * 0.62 * curlBack),
  ];
  return makeTaperedTubeGeo(pts, baseR, baseR * 0.08, 16, 8, ridgeAmp, 6);
}

/**
 * Generates a curved razor claw or fang geometry.
 */
export function makeCurvedClawGeo(length: number, baseR: number, curl = 0.55): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, length * 0.32, length * 0.18 * curl),
    new THREE.Vector3(0, length * 0.68, length * 0.48 * curl),
    new THREE.Vector3(0, length * 0.94, length * 0.88 * curl),
  ];
  return makeTaperedTubeGeo(pts, baseR, baseR * 0.05, 10, 6);
}

/**
 * Generates a sculpted anatomical Lathe torso/hull from [radius, y] control points.
 */
export function makeLatheHullGeo(
  profile: ReadonlyArray<[number, number]>,
  segments = 18,
  scaleX = 1,
  scaleZ = 1
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a deeply ribbed carved Jack-o'-Lantern / pumpkin geometry with top & bottom dimples.
 */
export function makeRibbedPumpkinGeo(radius: number, ribs = 10): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(radius, ribs * 4, 18);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const rXZ = Math.hypot(x, z);
    const normY = y / radius;
    const lobe = 1.0 + 0.14 * Math.abs(Math.cos(angle * ribs * 0.5)) * (1 - normY * normY * 0.7);
    const squashY = y * 0.84;
    // Indent crown and base slightly like a real pumpkin
    const dimple = Math.abs(normY) > 0.82 ? Math.sign(normY) * radius * -0.10 * ((Math.abs(normY) - 0.82) / 0.18) : 0;
    const scale = rXZ > 0.001 ? lobe : 1;
    pos.setXYZ(i, x * scale, squashY + dimple, z * scale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a sculpted organic cranium/snout head with brow ridge & tapered jaw.
 */
export function makeOrganicSkullGeo(
  width: number,
  height: number,
  depth: number,
  snoutPull = 0.25,
  cheekFlare = 0.12
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 20, 16);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Taper lower jaw & pull snout forward (+Z)
    if (y < 0) {
      x *= 1 + y * 0.26;
      z *= 1 + y * 0.12;
    }
    if (z > 0.15) {
      const f = (z - 0.15) / 0.85;
      z += snoutPull * f * (1 - Math.abs(y) * 0.35);
      x *= 1 - f * 0.22;
    }
    // Slight cheekbone flare & brow shelf
    if (y > -0.15 && y < 0.25 && z > -0.2 && z < 0.55) {
      x *= 1 + cheekFlare;
    }
    if (y > 0.22 && y < 0.55 && z > 0.35) {
      z += 0.11;
    }
    pos.setXYZ(i, x * width, y * height, z * depth);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a beveled curved armor plate (chestplate, pauldron, greave, shield).
 */
export function makeBeveledArmorPlateGeo(
  width: number,
  height: number,
  depth = 0.04,
  taperBottom = 0.72
): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const bw = hw * taperBottom;
  const s = new THREE.Shape();
  s.moveTo(-hw, hh * 0.65);
  s.lineTo(0, hh);
  s.lineTo(hw, hh * 0.65);
  s.quadraticCurveTo(hw * 0.92, -hh * 0.15, bw, -hh * 0.68);
  s.lineTo(0, -hh);
  s.lineTo(-bw, -hh * 0.68);
  s.quadraticCurveTo(-hw * 0.92, -hh * 0.15, -hw, hh * 0.65);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.45,
    bevelSize: Math.min(width, height) * 0.055,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Generates a spoked beveled steampunk cogwheel with central hub bore.
 */
export function makeSpokedGearGeo(
  outerR: number,
  innerR: number,
  teeth: number,
  thickness = 0.05
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const rMid = outerR * 0.80;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const fn = i === 0 ? s.moveTo.bind(s) : s.lineTo.bind(s);
    fn(Math.cos(a) * rMid, Math.sin(a) * rMid);
    s.lineTo(Math.cos(a + step * 0.16) * outerR, Math.sin(a + step * 0.16) * outerR);
    s.lineTo(Math.cos(a + step * 0.48) * outerR, Math.sin(a + step * 0.48) * outerR);
    s.lineTo(Math.cos(a + step * 0.66) * rMid, Math.sin(a + step * 0.66) * rMid);
  }
  s.closePath();
  // Carve decorative radial spoke cutouts
  const spokeCount = Math.min(6, Math.max(4, Math.floor(teeth / 2)));
  const rOutCut = rMid * 0.78;
  const rInCut = innerR * 1.38;
  if (rOutCut > rInCut + 0.02) {
    const seg = (Math.PI * 2) / spokeCount;
    for (let i = 0; i < spokeCount; i++) {
      const a0 = i * seg + 0.18;
      const a1 = (i + 1) * seg - 0.18;
      const hole = new THREE.Path();
      hole.absarc(0, 0, rInCut, a0, a1, false);
      hole.absarc(0, 0, rOutCut, a1, a0, true);
      hole.closePath();
      s.holes.push(hole);
    }
  } else {
    const bore = new THREE.Path();
    bore.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    s.holes.push(bore);
  }
  return new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.28,
    bevelSize: outerR * 0.025,
    bevelSegments: 2,
  });
}

/**
 * Generates a curved serrated blade (Khopesh greatsword, Reaper crescent scythe, Cyber Odachi).
 */
export function makeCurvedBladeGeo(
  length: number,
  width: number,
  curveAmt: number,
  thickness = 0.032,
  crescentMode = false
): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  if (crescentMode) {
    // Wicked curved Reaper Scythe blade
    s.moveTo(0, 0);
    s.quadraticCurveTo(length * 0.45, width * 0.95, length, -width * 0.55);
    s.quadraticCurveTo(length * 0.50, width * 0.22, 0, -width * 0.36);
    s.closePath();
  } else {
    // Sweeping Khopesh / Katana curved sword
    s.moveTo(-width * 0.45, 0);
    s.lineTo(width * 0.45, 0);
    s.quadraticCurveTo(width * 0.55 + curveAmt * 0.7, length * 0.52, curveAmt * 0.2, length);
    s.quadraticCurveTo(-width * 0.45 + curveAmt * 0.45, length * 0.58, -width * 0.45, 0);
    s.closePath();
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.45,
    bevelSize: thickness * 0.5,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/**
 * Builds a complete sculpted membrane bat/dragon wing with skeletal finger-ribs & scalloped web.
 */
export function makeSculptedBatWing(
  frameMat: THREE.Material,
  memMat: THREE.Material,
  accentMat: THREE.Material | null,
  side: -1 | 1,
  span = 0.65,
  height = 0.42
): THREE.Group {
  const g = new THREE.Group();

  // Leading arm bone + elbow + wrist talon
  const armCurve = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * span * 0.32, height * 0.45, 0.02),
    new THREE.Vector3(side * span * 0.68, height * 0.88, -0.02),
  ];
  g.add(new THREE.Mesh(makeTaperedTubeGeo(armCurve, 0.036 * span * 1.4, 0.018 * span * 1.4, 10, 6), frameMat));

  // Wrist claw spur pointing upward
  const thumbClaw = new THREE.Mesh(makeCurvedClawGeo(height * 0.28, 0.02 * span * 1.5, 0.4), accentMat || frameMat);
  thumbClaw.position.set(side * span * 0.66, height * 0.85, 0);
  thumbClaw.rotation.z = -side * 0.25;
  g.add(thumbClaw);

  // Scalloped translucent/obsidian membrane shape
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(side * span * 0.32, height * 0.46, side * span * 0.68, height * 0.88);
  s.lineTo(side * span * 1.08, height * 0.46);
  s.quadraticCurveTo(side * span * 0.86, height * 0.14, side * span * 0.88, -height * 0.28);
  s.quadraticCurveTo(side * span * 0.64, -height * 0.02, side * span * 0.56, -height * 0.42);
  s.quadraticCurveTo(side * span * 0.34, -height * 0.06, side * span * 0.24, -height * 0.38);
  s.quadraticCurveTo(side * span * 0.10, -height * 0.14, 0, -height * 0.14);
  s.closePath();

  const memGeo = applyTriplanarUVs(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.014,
      bevelEnabled: false,
    }),
    1.8
  );
  const mem = new THREE.Mesh(memGeo, memMat);
  mem.position.z = -0.007;
  g.add(mem);

  // 3 radiating curved finger ribs supporting the membrane
  const wrist = new THREE.Vector3(side * span * 0.68, height * 0.88, 0.005);
  const tips = [
    new THREE.Vector3(side * span * 1.08, height * 0.46, -0.02),
    new THREE.Vector3(side * span * 0.88, -height * 0.28, -0.03),
    new THREE.Vector3(side * span * 0.56, -height * 0.42, -0.02),
  ];
  for (const tip of tips) {
    const mid = wrist.clone().lerp(tip, 0.5);
    mid.y += height * 0.06;
    mid.z += 0.02;
    g.add(new THREE.Mesh(makeTaperedTubeGeo([wrist, mid, tip], 0.018 * span * 1.4, 0.006, 8, 5), accentMat || frameMat));
  }

  return g;
}

/**
 * Builds a realistic socketed eye with recessed orbital rim, glowing iris/cornea, pupil & angry brow ridge.
 */
export function makeSocketedEye(
  socketMat: THREE.Material,
  irisMat: THREE.Material,
  pupilMat: THREE.Material | null,
  browMat: THREE.Material | null,
  radius: number,
  side: -1 | 1,
  angryTilt = 0.24,
  slitPupil = false
): THREE.Group {
  const g = new THREE.Group();
  // Dark orbital rim ring
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.05, radius * 0.24, 6, 14), socketMat);
  g.add(rim);
  // Recessed glowing eyeball (skip dark outline so eyes blaze brightly)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.96, 12, 10), irisMat);
  ball.position.z = -radius * 0.14;
  ball.userData.noOutline = true;
  g.add(ball);
  if (pupilMat) {
    const pupil = new THREE.Mesh(
      slitPupil
        ? new THREE.BoxGeometry(radius * 0.24, radius * 0.92, radius * 0.35)
        : new THREE.SphereGeometry(radius * 0.42, 8, 6),
      pupilMat
    );
    pupil.position.z = radius * 0.62;
    g.add(pupil);
  }
  if (browMat) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.5, radius * 0.48, radius * 0.9), browMat);
    brow.position.set(0, radius * 0.92, radius * 0.22);
    brow.rotation.z = -side * angryTilt;
    g.add(brow);
  }
  return g;
}

/**
 * Builds a multi-bar iron cage Soul Lantern with glowing inner core and hanging ring.
 */
export function makeCageLantern(
  ironMat: THREE.Material,
  flameMat: THREE.Material,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const s = scale;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032 * s, 0.008 * s, 6, 10), ironMat);
  ring.position.y = 0.12 * s;
  g.add(ring);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.095 * s, 0.075 * s, 6), ironMat);
  roof.position.y = 0.075 * s;
  g.add(roof);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * s, 0.056 * s, 0.04 * s, 6), ironMat);
  base.position.y = -0.10 * s;
  g.add(base);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009 * s, 0.009 * s, 0.16 * s, 5), ironMat);
    bar.position.set(Math.cos(a) * 0.068 * s, -0.015 * s, Math.sin(a) * 0.068 * s);
    g.add(bar);
  }
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.048 * s, 1), flameMat);
  core.position.y = -0.02 * s;
  core.scale.set(0.85, 1.35, 0.85);
  g.add(core);
  return g;
}

/**
 * Builds an articulated hand with sculpted wrist cuff, contoured palm, and curved individual claws/fingers.
 */
export function makeArticulatedHand(
  palmMat: THREE.Material,
  cuffMat: THREE.Material,
  clawMat: THREE.Material,
  side: -1 | 1,
  fingers = 3,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.062 * scale, 0.018 * scale, 6, 12), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.y = 0.03 * scale;
  g.add(cuff);
  const palm = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068 * scale, 1), palmMat);
  palm.scale.set(1.08, 0.92, 0.78);
  palm.position.y = -0.035 * scale;
  g.add(palm);

  for (let i = 0; i < fingers; i++) {
    const frac = fingers === 1 ? 0 : (i / (fingers - 1)) - 0.5;
    const claw = new THREE.Mesh(makeCurvedClawGeo(0.115 * scale, 0.018 * scale, 0.65), clawMat);
    claw.position.set(frac * 0.095 * scale, -0.065 * scale, 0.028 * scale);
    claw.rotation.x = Math.PI * 0.92;
    claw.rotation.z = side * frac * 0.25;
    g.add(claw);
  }
  // Opposable thumb claw
  const thumb = new THREE.Mesh(makeCurvedClawGeo(0.082 * scale, 0.016 * scale, 0.55), clawMat);
  thumb.position.set(-side * 0.068 * scale, -0.04 * scale, 0.035 * scale);
  thumb.rotation.x = Math.PI * 0.75;
  thumb.rotation.z = -side * 0.55;
  g.add(thumb);
  return g;
}

/**
 * Enables crisp shadow casting on every child mesh inside a procedural rig.
 */
export function enableGroupShadows(obj: THREE.Object3D): void {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

/**
 * Projects clean box/triplanar UVs onto any sculpted, clipped, or extruded geometry
 * so procedural PBR textures wrap evenly without stretching or pole pinching.
 */
export function applyTriplanarUVs(geom: THREE.BufferGeometry, tileScale = 1): THREE.BufferGeometry {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const norm = g.getAttribute('normal');
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * tileScale;
    const y = pos.getY(i) * tileScale;
    const z = pos.getZ(i) * tileScale;
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * 0.5 + 0.5;
      uvs[i * 2 + 1] = z * 0.5 + 0.5;
    } else if (nx >= nz) {
      uvs[i * 2] = z * 0.5 + 0.5;
      uvs[i * 2 + 1] = y * 0.5 + 0.5;
    } else {
      uvs[i * 2] = x * 0.5 + 0.5;
      uvs[i * 2 + 1] = y * 0.5 + 0.5;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return g;
}

/**
 * Generates a minimalist yet hyper-detailed 3D leaf blade with central V-fold,
 * raised midrib spine, organic parabolic droop, lateral twist, optional serrated edges,
 * and clean spine-aligned UVs for `foliage_leaf`.
 */
export function makeSculptedLeafGeo(
  length: number,
  width: number,
  arch = 0.28,
  twist = 0.14,
  serrations = 0,
  uSegs = 9
): THREE.BufferGeometry {
  const cols = 5; // -1, -0.5, 0 (midrib), +0.5, +1
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    // Tapered organic leaf envelope: short petiole -> broad belly -> graceful tip
    const env =
      u < 0.08
        ? 0.08 + (u / 0.08) * 0.32
        : Math.sin(Math.pow(u, 0.72) * Math.PI) * (1 - 0.12 * u);
    const serr =
      serrations > 0 && u > 0.14 && u < 0.94
        ? 1 + 0.11 * Math.sin(u * serrations * Math.PI * 2)
        : 1;
    const halfW = Math.max(0.004, width * 0.5 * env * serr);

    const spineZ = u * length;
    const spineY = Math.sin(u * Math.PI * 0.85) * length * 0.12 - Math.pow(u, 1.85) * length * arch;
    const roll = twist * Math.sin(u * Math.PI * 0.75);
    const cosR = Math.cos(roll);
    const sinR = Math.sin(roll);

    for (let iv = 0; iv < cols; iv++) {
      const vNorm = (iv / (cols - 1)) * 2 - 1; // -1 .. 1
      const localX = vNorm * halfW;
      // V-channel trough + subtle midrib keel bump at center
      const vFoldY = Math.abs(vNorm) * halfW * 0.24 - (iv === 2 ? width * 0.028 * (1 - u * 0.65) : 0);
      const rx = localX * cosR - vFoldY * sinR;
      const ry = localX * sinR + vFoldY * cosR;
      positions.push(rx, spineY + ry, spineZ);
      uvs.push(vNorm * 0.46 + 0.5, u);
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < cols - 1; iv++) {
      const a = iu * cols + iv;
      const b = (iu + 1) * cols + iv;
      const c = (iu + 1) * cols + (iv + 1);
      const d = iu * cols + (iv + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic feather/pinnate botanical frond (curved rachis spine + asymmetric
 * staggered V-folded leaflets) batched into a single clean BufferGeometry.
 */
export function makePinnateFrondGeo(
  length: number,
  width: number,
  leafletPairs = 6,
  arch = 0.34,
  seed = 1
): THREE.BufferGeometry {
  const rng = seededRand(Math.floor(seed * 9973) + 41);
  const parts: THREE.BufferGeometry[] = [];

  // 1. Curved central rachis midrib spine
  const rachis = makeTaperedTubeGeo(
    [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, length * 0.10, length * 0.34),
      new THREE.Vector3(0, length * (0.04 - arch * 0.35), length * 0.68),
      new THREE.Vector3(0, -length * arch, length),
    ],
    Math.max(0.012, width * 0.048),
    0.005,
    8,
    5
  );
  parts.push(rachis.index ? rachis.toNonIndexed() : rachis);

  // 2. Staggered arched leaflets along both sides with organic pitch/twist variance
  for (let i = 0; i < leafletPairs; i++) {
    const tBase = 0.16 + (i / Math.max(1, leafletPairs)) * 0.78;
    const envelope = Math.sin(Math.pow(tBase, 0.75) * Math.PI);
    const leafLen = width * (0.48 + envelope * 0.56);
    const leafW = leafLen * 0.28;

    for (const side of [-1, 1] as const) {
      const t = Math.min(0.96, tBase + (side === 1 ? 0.028 : 0) + (rng() - 0.5) * 0.018);
      const sy =
        t < 0.34
          ? (t / 0.34) * length * 0.10
          : length * 0.10 * (1 - (t - 0.34) / 0.66) - Math.pow(t, 1.85) * length * arch;
      const sz = t * length;
      const lf = makeSculptedLeafGeo(
        leafLen * (0.9 + rng() * 0.2),
        leafW,
        0.22 + rng() * 0.15,
        side * (0.16 + rng() * 0.12),
        0,
        5
      );
      lf.rotateX(0.16 + rng() * 0.12);
      lf.rotateY(side * (0.95 - t * 0.36 + (rng() - 0.5) * 0.14));
      lf.translate(side * width * 0.025, sy, sz);
      parts.push(lf.index ? lf.toNonIndexed() : lf);
    }
  }

  // Terminal tip leaflet
  const tip = makeSculptedLeafGeo(width * 0.42, width * 0.14, 0.25, 0.08, 0, 5);
  tip.rotateX(0.22);
  tip.translate(0, -length * arch * 0.96, length * 0.96);
  parts.push(tip.index ? tip.toNonIndexed() : tip);

  // Merge into one single-material BufferGeometry
  let totalVerts = 0;
  for (const p of parts) totalVerts += p.getAttribute('position').count;
  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  let off = 0;
  for (const p of parts) {
    if (!p.getAttribute('normal')) p.computeVertexNormals();
    const pos = p.getAttribute('position');
    const norm = p.getAttribute('normal');
    const uv = p.getAttribute('uv');
    const c = pos.count;
    for (let k = 0; k < c; k++) {
      const vi = off + k;
      posArr[vi * 3] = pos.getX(k);
      posArr[vi * 3 + 1] = pos.getY(k);
      posArr[vi * 3 + 2] = pos.getZ(k);
      normArr[vi * 3] = norm.getX(k);
      normArr[vi * 3 + 1] = norm.getY(k);
      normArr[vi * 3 + 2] = norm.getZ(k);
      uvArr[vi * 2] = uv ? uv.getX(k) : 0.5;
      uvArr[vi * 2 + 1] = uv ? uv.getY(k) : 0.5;
    }
    off += c;
    p.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  return merged;
}

/**
 * Generates a chiseled, planar-clipped geological stone boulder with crisp natural strata,
 * broken asymmetry, flat-grounded base, and triplanar UV mapping (zero sine-blob spheres).
 */
export function makeFracturedRockGeo(
  radius: number,
  seed: number,
  flattenY = 0.64,
  cuts = 6
): THREE.BufferGeometry {
  const rng = seededRand(Math.floor(seed * 4999) + 13);
  const raw = new THREE.IcosahedronGeometry(radius, 2);
  const g = raw.toNonIndexed();
  raw.dispose();

  // Generate asymmetric fracture planes
  const planes: Array<{ nx: number; ny: number; nz: number; d: number }> = [];
  for (let c = 0; c < cuts; c++) {
    const theta = rng() * Math.PI * 2;
    const phi = 0.25 + rng() * 1.15;
    const nx = Math.sin(phi) * Math.cos(theta);
    const ny = Math.cos(phi);
    const nz = Math.sin(phi) * Math.sin(theta);
    const d = radius * (0.52 + rng() * 0.30);
    planes.push({ nx, ny, nz, d });
  }

  const sx = 0.88 + rng() * 0.36;
  const sz = 0.86 + rng() * 0.36;
  const skewX = (rng() - 0.5) * 0.24;

  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Chisel planar facets
    for (const pl of planes) {
      const dot = x * pl.nx + y * pl.ny + z * pl.nz;
      if (dot > pl.d) {
        const excess = dot - pl.d;
        x -= pl.nx * excess * 0.88;
        y -= pl.ny * excess * 0.88;
        z -= pl.nz * excess * 0.88;
      }
    }

    // Subtle stratified shelf step
    const strata = Math.sin((y / Math.max(0.1, radius)) * 4.5 + seed) * 0.055 * radius;
    x = (x + y * skewX + strata * 0.4) * sx;
    z = (z + strata * 0.3) * sz;
    y = Math.max(-radius * 0.08, y * flattenY + radius * flattenY * 0.52);
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return applyTriplanarUVs(g, 0.9 / Math.max(0.25, radius));
}

/**
 * Generates an irregular polygonal basalt column with diagonal fractured crystal crown top.
 */
export function makeChippedBasaltColumnGeo(
  radius: number,
  height: number,
  sides = 6,
  seed = 1
): THREE.BufferGeometry {
  const rng = seededRand(Math.floor(seed * 7919) + 7);
  const raw = new THREE.CylinderGeometry(radius * 0.92, radius * 1.04, height, sides, 3);
  const g = raw.toNonIndexed();
  raw.dispose();

  // Slightly irregular polygonal radii per vertex angle
  const angleRadii: number[] = [];
  for (let s = 0; s < sides; s++) {
    angleRadii.push(0.84 + rng() * 0.32);
  }
  const slopeX = (rng() - 0.5) * 0.38;
  const slopeZ = (rng() - 0.5) * 0.38;

  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ang = (Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2);
    const sector = Math.floor((ang / (Math.PI * 2)) * sides) % sides;
    const rm = angleRadii[sector];
    x *= rm;
    z *= rm;

    const normY = (y + height * 0.5) / height;
    if (normY > 0.72) {
      const topMix = (normY - 0.72) / 0.28;
      y += (x * slopeX + z * slopeZ) * topMix * 1.35;
    }
    // Subtle middle cleavage notch
    if (normY > 0.35 && normY < 0.65) {
      const shelf = 1 - Math.abs(normY - 0.5) * 0.14;
      x *= shelf;
      z *= shelf;
    }
    pos.setXYZ(i, x, y + height * 0.5, z);
  }
  g.computeVertexNormals();
  return applyTriplanarUVs(g, 0.8);
}

/**
 * Generates an asymmetric, fluted volcanic caldera cone with ravine ridges, jagged broken rim,
 * carved spillway notch, and sunken inner crater bowl.
 */
export function makeSculptedVolcanoGeo(
  baseR: number,
  rimR: number,
  height: number,
  seed = 1
): THREE.BufferGeometry {
  const rng = seededRand(Math.floor(seed * 6131) + 29);
  const radSegs = 20;
  const ringProfile: Array<[number, number]> = [
    [baseR, 0],
    [baseR * 0.86, height * 0.24],
    [baseR * 0.68, height * 0.52],
    [rimR * 1.12, height * 0.82],
    [rimR, height],
    [rimR * 0.72, height * 0.86],
    [rimR * 0.52, height * 0.72],
  ];
  const raw = makeLatheHullGeo(ringProfile, radSegs);
  const g = raw.toNonIndexed();
  raw.dispose();

  const phaseA = rng() * Math.PI * 2;
  const phaseB = rng() * Math.PI * 2;
  const spillAngle = 0.38; // aligns lava spillway channel facing front-right

  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const ang = Math.atan2(z, x);
    const hNorm = THREE.MathUtils.clamp(y / height, 0, 1);

    // Fluted volcanic ribs radiating down the flanks
    const rib =
      Math.sin(ang * 5 + phaseA) * 0.11 +
      Math.cos(ang * 9 - phaseB) * 0.065;
    const radialScale = 1 + rib * (1 - hNorm * 0.35);
    x *= radialScale;
    z *= radialScale;

    // Jagged broken caldera teeth on rim
    if (hNorm > 0.78 && r > rimR * 0.68) {
      const tooth = (Math.sin(ang * 7 + phaseA) * 0.10 + Math.cos(ang * 11) * 0.06) * height;
      y += tooth;
    }

    // Carve an organic lava spillway notch along `spillAngle`
    const dAng = Math.atan2(Math.sin(ang - spillAngle), Math.cos(ang - spillAngle));
    if (Math.abs(dAng) < 0.42 && hNorm > 0.55) {
      const notch = (1 - Math.abs(dAng) / 0.42) * 0.24 * height * ((hNorm - 0.55) / 0.45);
      y -= notch;
    }

    pos.setXYZ(i, x, Math.max(0, y), z);
  }
  g.computeVertexNormals();
  return applyTriplanarUVs(g, 0.7);
}

/**
 * Generates an organic jagged branching lava fissure channel (replaces flat rectangular planes).
 */
export function makeJaggedFissureGeo(
  length: number,
  width: number,
  seed = 1,
  yHeight = 0.025
): THREE.BufferGeometry {
  const rng = seededRand(Math.floor(seed * 3571) + 5);
  const segs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const spine: Array<{ x: number; z: number; hw: number }> = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = (t - 0.5) * length;
    const jag = i === 0 || i === segs ? 0 : (rng() - 0.5) * width * 2.2;
    const taper = Math.sin(t * Math.PI);
    const hw = Math.max(0.015, width * 0.5 * (0.28 + 0.85 * taper) * (0.8 + rng() * 0.4));
    spine.push({ x, z: jag, hw });
  }

  for (let i = 0; i < segs; i++) {
    const a = spine[i];
    const b = spine[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;

    const aL = [a.x + px * a.hw, yHeight, a.z + pz * a.hw];
    const aR = [a.x - px * a.hw, yHeight, a.z - pz * a.hw];
    const bL = [b.x + px * b.hw, yHeight, b.z + pz * b.hw];
    const bR = [b.x - px * b.hw, yHeight, b.z - pz * b.hw];

    positions.push(...aL, ...bL, ...aR, ...bL, ...bR, ...aR);
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    uvs.push(u0, 0, u1, 0, u0, 1, u1, 0, u1, 1, u0, 1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/**
 * Generates a chamfered/beveled box with clean triplanar UVs (replaces harsh sharp `BoxGeometry` cubes).
 */
export function makeBeveledBoxGeo(
  w: number,
  h: number,
  d: number,
  bevel = 0.028
): THREE.BufferGeometry {
  const b = Math.min(bevel, w * 0.18, h * 0.18, d * 0.18);
  const hw = w * 0.5 - b;
  const hh = h * 0.5 - b;
  const s = new THREE.Shape();
  s.moveTo(-hw, -hh);
  s.lineTo(hw, -hh);
  s.lineTo(hw, hh);
  s.lineTo(-hw, hh);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.01, d - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -(d - b * 2) * 0.5);
  return applyTriplanarUVs(geo, 1 / Math.max(0.35, Math.min(w, h, d)));
}

