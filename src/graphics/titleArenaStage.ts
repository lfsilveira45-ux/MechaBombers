/**
 * MechaBombers - Title Screen Grand Sky-Citadel Arena Stage
 * High-performance, high-craft floating Colosseum Arena featuring:
 * - Procedural PBR texture suites (albedo, normal, roughness) for tactical deck,
 *   machined armor plating, brushed gold/steel hardware, and striated cliff stone
 * - InstancedMesh batching for towers, balustrades, islands, clouds & sparks
 * - Frozen static matrices & opaque stylized cloud strata (zero transparent overdraw)
 * - Real-time shadow casting & receiving support + Light/Dark atmosphere switching
 */

import * as THREE from 'three';
import {
  getSharedPillarMaterials,
  getSharedSoftBlockMaterial,
  getHighDefPillarGeometry,
  getHighDefPillarOutlineGeometry,
  getHighDefSoftBlockGeometry,
  getHighDefSoftBlockOutlineGeometry,
  getOutlineMaterial,
} from './models';

export interface TitleArenaStageHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  setTheme: (isDark: boolean) => void;
  getContactShadowTexture: () => THREE.CanvasTexture;
  dispose: () => void;
}

const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();

function buildNormalMapFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const bCtx = heightCanvas.getContext('2d');
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d');

  if (bCtx && nCtx) {
    const src = bCtx.getImageData(0, 0, w, h).data;
    const dstImg = nCtx.createImageData(w, h);
    const dst = dstImg.data;
    for (let y = 0; y < h; y++) {
      const yUp = y === 0 ? h - 1 : y - 1;
      const yDn = y === h - 1 ? 0 : y + 1;
      for (let x = 0; x < w; x++) {
        const xLt = x === 0 ? w - 1 : x - 1;
        const xRt = x === w - 1 ? 0 : x + 1;
        const hL = src[(y * w + xLt) * 4] / 255;
        const hR = src[(y * w + xRt) * 4] / 255;
        const hU = src[(yUp * w + x) * 4] / 255;
        const hD = src[(yDn * w + x) * 4] / 255;
        const dx = (hL - hR) * strength;
        const dy = (hU - hD) * strength;
        const dz = 1.0;
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        const idx = (y * w + x) * 4;
        dst[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    nCtx.putImageData(dstImg, 0, 0);
  }

  const tex = new THREE.CanvasTexture(normalCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

let cachedDeckMaps: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} | null = null;
let cachedStonePlateMaps: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} | null = null;
let cachedDarkArmorMaps: {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} | null = null;
let cachedBrushedMetalMaps: {
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} | null = null;
let cachedCliffMaps: {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} | null = null;
let cachedBannerBlue: THREE.CanvasTexture | null = null;
let cachedBannerRed: THREE.CanvasTexture | null = null;
let cachedContactShadowTex: THREE.CanvasTexture | null = null;

function createGrandDeckMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  if (cachedDeckMaps) return cachedDeckMaps;

  const size = 512;
  const bumpSize = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpSize;
  bumpCanvas.height = bumpSize;
  const bCtx = bumpCanvas.getContext('2d');

  const cols = 16;
  const rows = 14;
  const cellW = size / cols;
  const cellH = size / rows;

  if (ctx && rCtx && bCtx) {
    const bgGrad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.68
    );
    bgGrad.addColorStop(0, '#eef6ff');
    bgGrad.addColorStop(0.55, '#d2dfee');
    bgGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    rCtx.fillStyle = '#858585';
    rCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, bumpSize, bumpSize);
    const bCellW = bumpSize / cols;
    const bCellH = bumpSize / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cellW;
        const y = r * cellH;
        const bx = c * bCellW;
        const by = r * bCellH;
        const isAlt = (r + c) % 2 === 0;
        const isEdge = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;

        if (isEdge) {
          ctx.fillStyle = isAlt ? '#334155' : '#1e293b';
          rCtx.fillStyle = isAlt ? '#545454' : '#4a4a4a';
        } else {
          ctx.fillStyle = isAlt ? '#e8eff7' : '#cfdae8';
          rCtx.fillStyle = isAlt ? '#8c8c8c' : '#6c6c6c';
        }

        ctx.fillRect(x + 1.2, y + 1.2, cellW - 2.4, cellH - 2.4);
        rCtx.fillRect(x + 1.2, y + 1.2, cellW - 2.4, cellH - 2.4);

        // Subtle stone grain speckle per tile
        ctx.fillStyle = isEdge ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.035)';
        ctx.fillRect(x + 4, y + 4, cellW * 0.35, cellH * 0.25);

        // Recessed bevel seam in 256px bump map
        bCtx.fillStyle = '#a4a4a4';
        bCtx.fillRect(bx + 1, by + 1, bCellW - 2, bCellH - 2);
        bCtx.strokeStyle = '#323232';
        bCtx.lineWidth = 1.5;
        bCtx.strokeRect(bx + 0.5, by + 0.5, bCellW - 1, bCellH - 1);

        ctx.strokeStyle = isEdge
          ? 'rgba(148, 163, 184, 0.22)'
          : 'rgba(255, 255, 255, 0.52)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2.5, y + 2.5, cellW - 5, cellH - 5);
      }
    }

    // Golden & Sapphire perimeter inlay track
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(cellW * 0.92, cellH * 0.92, size - cellW * 1.84, size - cellH * 1.84);

    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(cellW * 1.12, cellH * 1.12, size - cellW * 2.24, size - cellH * 2.24);

    // Corner Tactical Medallions
    const cornerCenters = [
      [cellW * 1.8, cellH * 1.8],
      [size - cellW * 1.8, cellH * 1.8],
      [cellW * 1.8, size - cellH * 1.8],
      [size - cellW * 1.8, size - cellH * 1.8],
    ];
    for (const [cx, cy] of cornerCenters) {
      ctx.beginPath();
      ctx.arc(cx, cy, cellW * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 132, 199, 0.16)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#0284c7';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, cellW * 0.34, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#eab308';
      ctx.stroke();
    }

    // Central Grand Championship Blast Crest
    const midX = size * 0.5;
    const midY = size * 0.51;
    ctx.save();
    ctx.translate(midX, midY);

    ctx.beginPath();
    ctx.arc(0, 0, size * 0.195, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(30, 58, 138, 0.16)';
    ctx.fill();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#1e3a8a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, size * 0.168, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#facc15';
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? size * 0.145 : size * 0.068;
      const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ca8a04';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, size * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0284c7';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
    ctx.lineWidth = 2.5;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(dx * size * 0.195, dy * size * 0.195);
      ctx.lineTo(dx * size * 0.39, dy * size * 0.36);
      ctx.stroke();
    }
    ctx.restore();

    // Specular sheen contrast inside medallion
    rCtx.save();
    rCtx.translate(midX, midY);
    rCtx.beginPath();
    rCtx.arc(0, 0, size * 0.195, 0, Math.PI * 2);
    rCtx.fillStyle = '#383838';
    rCtx.fill();
    rCtx.restore();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeightCanvas(bumpCanvas, 2.2, maxAnisotropy);

  cachedDeckMaps = { map, roughnessMap, normalMap };
  return cachedDeckMaps;
}

/**
 * Machined Titanium / Architectural Stone Panel PBR Maps (256x256 tileable)
 */
function createArmorPlateMaps(
  baseHex: string,
  seamHex: string,
  highlightHex: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && rCtx && bCtx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);

    rCtx.fillStyle = '#787878';
    rCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#909090';
    bCtx.fillRect(0, 0, size, size);

    // Subtle directional machined brush grain
    for (let y = 0; y < size; y += 3) {
      const alpha = ((y * 37) % 13) / 220;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.fillRect(0, y, size, 1.5);
      rCtx.fillStyle = `rgba(0,0,0,${(alpha * 1.4).toFixed(3)})`;
      rCtx.fillRect(0, y, size, 1.5);
    }

    // Quad panel seams + chamfered ribs
    const half = size / 2;
    const panels = [
      [0, 0, half, half],
      [half, 0, half, half],
      [0, half, half, half],
      [half, half, half, half],
    ];
    for (const [px, py, pw, ph] of panels) {
      ctx.strokeStyle = seamHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

      ctx.strokeStyle = highlightHex;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 6, py + 6, pw - 12, ph - 12);

      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 4;
      bCtx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

      rCtx.strokeStyle = '#a8a8a8';
      rCtx.lineWidth = 4;
      rCtx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

      // Corner rivets
      const inset = 14;
      for (const [rx, ry] of [
        [px + inset, py + inset],
        [px + pw - inset, py + inset],
        [px + inset, py + ph - inset],
        [px + pw - inset, py + ph - inset],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fillStyle = highlightHex;
        ctx.fill();

        bCtx.beginPath();
        bCtx.arc(rx, ry, 3.2, 0, Math.PI * 2);
        bCtx.fillStyle = '#cfcfcf';
        bCtx.fill();
      }
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeightCanvas(bCanvas, 2.0, maxAnisotropy);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);

  return { map, roughnessMap, normalMap };
}

/**
 * Brushed Aerospace Gold / Steel Finish Maps (256x256 tileable)
 */
function createBrushedMetalMaps(maxAnisotropy: number): {
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (rCtx && bCtx) {
    rCtx.fillStyle = '#484848';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 2) {
      const v = 54 + ((y * 29 + 11) % 32);
      rCtx.fillStyle = `rgb(${v},${v},${v})`;
      rCtx.fillRect(0, y, size, 1.5);

      const bv = 120 + ((y * 17) % 18);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 1);
    }
  }

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3, 3);
  roughnessMap.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeightCanvas(bCanvas, 1.1, maxAnisotropy);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(3, 3);

  return { roughnessMap, normalMap };
}

/**
 * Striated Geological Rock PBR Maps for Sky-Islands (256x256)
 */
function createCliffStoneMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d');

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d');

  if (ctx && bCtx) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 6) {
      const shade = 75 + ((y * 19) % 44);
      ctx.fillStyle = `rgb(${shade},${shade + 12},${shade + 26})`;
      ctx.fillRect(0, y, size, 5);

      const bh = 95 + ((y * 23) % 60);
      bCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
      bCtx.fillRect(0, y, size, 5);
    }

    // Vertical cliff fractures
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
    bCtx.strokeStyle = '#383838';
    for (let x = 24; x < size; x += 48) {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 12, size * 0.5);
      ctx.lineTo(x - 6, size);
      ctx.stroke();

      bCtx.lineWidth = 2.5;
      bCtx.beginPath();
      bCtx.moveTo(x, 0);
      bCtx.lineTo(x + 12, size * 0.5);
      bCtx.lineTo(x - 6, size);
      bCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const normalMap = buildNormalMapFromHeightCanvas(bCanvas, 2.1, maxAnisotropy);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;

  return { map, normalMap };
}

function createHeraldicBannerTexture(
  primaryHex: string,
  secondaryHex: string,
  emblemColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(0.7, secondaryHex);
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = emblemColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 24);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(w * 0.43, 14, w * 0.14, h - 38);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.42);
    ctx.beginPath();
    ctx.arc(0, 10, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = emblemColor;
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 18 : 7;
      const a = (i / 8) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = -24 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = emblemColor;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(16, h - 46);
    ctx.lineTo(w * 0.5, h - 22);
    ctx.lineTo(w - 16, h - 46);
    ctx.strokeStyle = emblemColor;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(6, 12, 28, 0.52)');
    grad.addColorStop(0.55, 'rgba(10, 20, 44, 0.20)');
    grad.addColorStop(1.0, 'rgba(10, 20, 44, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTitleArenaStage(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  initialIsDark: boolean
): TitleArenaStageHandle {
  const group = new THREE.Group();
  group.name = 'title_sky_citadel_stage';

  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy() || 4);
  const disposableTextures: THREE.Texture[] = [];
  const disposableGeoms: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const disposableInstanced: THREE.InstancedMesh[] = [];

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeoms.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMats.push(m);
    return m;
  };
  const trackInst = (inst: THREE.InstancedMesh): THREE.InstancedMesh => {
    disposableInstanced.push(inst);
    return inst;
  };

  // 1. Atmospheric Sky Dome Shader
  const skyUniforms = {
    uZenith: { value: new THREE.Color(initialIsDark ? 0x030816 : 0x1d4ed8) },
    uMid: { value: new THREE.Color(initialIsDark ? 0x0f204a : 0x60a5fa) },
    uHorizon: { value: new THREE.Color(initialIsDark ? 0x1e3a8a : 0xdbeafe) },
  };

  const skyDomeMat = trackMat(
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp((vWorldPos.y + 4.0) / 36.0, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.42, h));
          col = mix(col, uZenith, smoothstep(0.38, 1.0, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(trackGeom(new THREE.SphereGeometry(68, 24, 16)), skyDomeMat);
  skyDome.matrixAutoUpdate = false;
  skyDome.updateMatrix();
  group.add(skyDome);

  // 2. High-Standard Cached Textured PBR Material Library (generated once per session)
  const deckMaps = createGrandDeckMaps(maxAniso);

  if (!cachedStonePlateMaps) {
    cachedStonePlateMaps = createArmorPlateMaps(
      '#e2e8f0',
      'rgba(51,65,85,0.45)',
      'rgba(255,255,255,0.65)',
      2,
      2,
      maxAniso
    );
  }
  const stonePlateMaps = cachedStonePlateMaps;

  if (!cachedDarkArmorMaps) {
    cachedDarkArmorMaps = createArmorPlateMaps(
      '#334155',
      'rgba(15,23,42,0.72)',
      'rgba(148,163,184,0.38)',
      2,
      2,
      maxAniso
    );
  }
  const darkArmorMaps = cachedDarkArmorMaps;

  if (!cachedBrushedMetalMaps) {
    cachedBrushedMetalMaps = createBrushedMetalMaps(maxAniso);
  }
  const brushedMetalMaps = cachedBrushedMetalMaps;

  if (!cachedCliffMaps) {
    cachedCliffMaps = createCliffStoneMaps(maxAniso);
  }
  const cliffMaps = cachedCliffMaps;

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: deckMaps.map,
      normalMap: deckMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: deckMaps.roughnessMap,
      roughness: 0.42,
      metalness: 0.16,
      envMapIntensity: 0.9,
      color: initialIsDark ? 0x94a3b8 : 0xffffff,
    })
  );

  const citadelStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stonePlateMaps.map,
      normalMap: stonePlateMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: stonePlateMaps.roughnessMap,
      roughness: 0.48,
      metalness: 0.22,
      color: initialIsDark ? 0x475569 : 0xf1f5f9,
    })
  );

  const darkArmorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkArmorMaps.map,
      normalMap: darkArmorMaps.normalMap,
      normalScale: new THREE.Vector2(0.50, 0.50),
      roughnessMap: darkArmorMaps.roughnessMap,
      roughness: 0.34,
      metalness: 0.65,
      envMapIntensity: 1.05,
      color: initialIsDark ? 0x64748b : 0x94a3b8,
    })
  );

  const brushedSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughnessMap: brushedMetalMaps.roughnessMap,
      normalMap: brushedMetalMaps.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.24,
      metalness: 0.88,
      envMapIntensity: 1.15,
    })
  );

  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughnessMap: brushedMetalMaps.roughnessMap,
      normalMap: brushedMetalMaps.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      roughness: 0.20,
      metalness: 0.90,
      emissive: 0x854d0e,
      emissiveIntensity: 0.20,
      envMapIntensity: 1.25,
    })
  );

  const energyCyanMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: initialIsDark ? 0x38bdf8 : 0x0ea5e9,
    })
  );

  const energyGoldMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
    })
  );

  const barrierGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.38,
      roughness: 0.14,
      metalness: 0.2,
      side: THREE.DoubleSide,
    })
  );

  // 3. Multi-Tiered Floating Citadel Deck (top surface strictly at Y = 0)
  const arenaW = 16.0;
  const arenaD = 13.6;
  const deckGeo = trackGeom(new THREE.PlaneGeometry(arenaW, arenaD));
  const deckMesh = new THREE.Mesh(deckGeo, floorMat);
  deckMesh.rotation.x = -Math.PI / 2;
  deckMesh.position.set(0, 0, 0);
  deckMesh.receiveShadow = true;
  deckMesh.matrixAutoUpdate = false;
  deckMesh.updateMatrix();
  group.add(deckMesh);

  // Beveled perimeter gold trim band
  const gN = trackGeom(new THREE.BoxGeometry(arenaW + 0.65, 0.22, 0.42));
  const gW = trackGeom(new THREE.BoxGeometry(0.42, 0.22, arenaD + 0.65));
  const mN = new THREE.Mesh(gN, goldTrimMat);
  mN.position.set(0, -0.10, -(arenaD + 0.65) * 0.5);
  const mS = new THREE.Mesh(gN, goldTrimMat);
  mS.position.set(0, -0.10, (arenaD + 0.65) * 0.5);
  const mW = new THREE.Mesh(gW, goldTrimMat);
  mW.position.set(-(arenaW + 0.65) * 0.5, -0.10, 0);
  const mE = new THREE.Mesh(gW, goldTrimMat);
  mE.position.set((arenaW + 0.65) * 0.5, -0.10, 0);
  [mN, mS, mW, mE].forEach((m) => {
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    group.add(m);
  });

  const hullTier1 = new THREE.Mesh(
    trackGeom(new THREE.BoxGeometry(arenaW + 0.8, 0.48, arenaD + 0.8)),
    darkArmorMat
  );
  hullTier1.position.set(0, -0.26, 0);
  hullTier1.matrixAutoUpdate = false;
  hullTier1.updateMatrix();
  group.add(hullTier1);

  const hullTier2 = new THREE.Mesh(
    trackGeom(new THREE.BoxGeometry(arenaW - 0.6, 0.58, arenaD - 0.6)),
    citadelStoneMat
  );
  hullTier2.position.set(0, -0.78, 0);
  hullTier2.matrixAutoUpdate = false;
  hullTier2.updateMatrix();
  group.add(hullTier2);

  const hullKeel = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(7.2, 3.6, 1.35, 8)),
    darkArmorMat
  );
  hullKeel.rotation.y = Math.PI / 8;
  hullKeel.position.set(0, -1.72, 0);
  hullKeel.matrixAutoUpdate = false;
  hullKeel.updateMatrix();
  group.add(hullKeel);

  const stripNorth = new THREE.Mesh(
    trackGeom(new THREE.BoxGeometry(arenaW - 2.4, 0.08, 0.08)),
    energyCyanMat
  );
  stripNorth.position.set(0, -0.18, -arenaD * 0.5 - 0.42);
  stripNorth.matrixAutoUpdate = false;
  stripNorth.updateMatrix();
  group.add(stripNorth);

  // 4 Corner Under-Deck Sky-Turbine Thruster Pods (Instanced static housings + spinning rotors)
  const podBodyGeo = trackGeom(new THREE.CylinderGeometry(0.92, 0.72, 0.72, 12));
  const podRimGeo = trackGeom(new THREE.TorusGeometry(0.86, 0.08, 8, 24));
  const thrusterFlameGeo = trackGeom(new THREE.ConeGeometry(0.55, 1.25, 10, 1, true));
  const thrusterMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const rotorBladeGeo = trackGeom(new THREE.BoxGeometry(1.4, 0.05, 0.16));

  const turbineCoords = [
    [-7.4, -5.9],
    [7.4, -5.9],
    [-7.4, 5.9],
    [7.4, 5.9],
  ];
  const podCowlingInst = trackInst(new THREE.InstancedMesh(podBodyGeo, darkArmorMat, 4));
  const podRimInst = trackInst(new THREE.InstancedMesh(podRimGeo, goldTrimMat, 4));
  const podJetInst = trackInst(new THREE.InstancedMesh(thrusterFlameGeo, thrusterMat, 4));
  const rotorBladeInst = trackInst(
    new THREE.InstancedMesh(rotorBladeGeo, brushedSteelMat, turbineCoords.length * 3)
  );
  rotorBladeInst.frustumCulled = false;

  turbineCoords.forEach(([tx, tz], idx) => {
    _tmpPos.set(tx, -0.68, tz);
    _tmpQuat.identity();
    _tmpScale.set(1, 1, 1);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    podCowlingInst.setMatrixAt(idx, _tmpMat4);

    _tmpPos.set(tx, -0.43, tz);
    _tmpEuler.set(Math.PI / 2, 0, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    podRimInst.setMatrixAt(idx, _tmpMat4);

    _tmpPos.set(tx, -1.63, tz);
    _tmpEuler.set(Math.PI, 0, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    podJetInst.setMatrixAt(idx, _tmpMat4);
  });
  [podCowlingInst, podRimInst, podJetInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });
  group.add(rotorBladeInst);

  // 4. Instanced Segmented Perimeter Balustrades
  const buttressGeo = trackGeom(new THREE.BoxGeometry(0.46, 0.76, 0.46));
  const railGeoH = trackGeom(new THREE.BoxGeometry(2.15, 0.12, 0.18));
  const barrierGlassGeoH = trackGeom(new THREE.PlaneGeometry(2.05, 0.42));

  const buttressTransforms: Array<{ x: number; z: number; rotY: number }> = [];
  const railTransforms: Array<{ x: number; y: number; z: number; rotY: number }> = [];

  for (const sx of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      buttressTransforms.push({ x: sx * 7.85, z: i * 2.4, rotY: 0 });
    }
    for (let i = -2; i < 2; i++) {
      railTransforms.push({ x: sx * 7.85, y: 0.56, z: i * 2.4 + 1.2, rotY: Math.PI / 2 });
    }
    buttressTransforms.push({ x: sx * 5.6, z: -6.65, rotY: 0 });
    railTransforms.push({ x: sx * 6.72, y: 0.56, z: -6.65, rotY: 0 });
  }

  const lowLipGeo = trackGeom(new THREE.BoxGeometry(2.3, 0.22, 0.34));
  for (const sx of [-1, 1]) {
    const lip = new THREE.Mesh(lowLipGeo, citadelStoneMat);
    lip.position.set(sx * 6.65, 0.11, 6.65);
    lip.castShadow = true;
    lip.receiveShadow = true;
    lip.matrixAutoUpdate = false;
    lip.updateMatrix();
    group.add(lip);
  }

  const buttressInst = trackInst(
    new THREE.InstancedMesh(buttressGeo, citadelStoneMat, buttressTransforms.length)
  );
  buttressInst.castShadow = true;
  buttressInst.receiveShadow = true;
  buttressTransforms.forEach((b, idx) => {
    _tmpPos.set(b.x, 0.38, b.z);
    _tmpEuler.set(0, b.rotY, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(1, 1, 1);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    buttressInst.setMatrixAt(idx, _tmpMat4);
  });

  const railInst = trackInst(
    new THREE.InstancedMesh(railGeoH, brushedSteelMat, railTransforms.length)
  );
  railInst.castShadow = true;
  const glassInst = trackInst(
    new THREE.InstancedMesh(barrierGlassGeoH, barrierGlassMat, railTransforms.length)
  );
  railTransforms.forEach((rt, idx) => {
    _tmpEuler.set(0, rt.rotY, 0);
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpScale.set(1, 1, 1);

    _tmpPos.set(rt.x, rt.y, rt.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    railInst.setMatrixAt(idx, _tmpMat4);

    _tmpPos.set(rt.x, 0.28, rt.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    glassInst.setMatrixAt(idx, _tmpMat4);
  });

  [buttressInst, railInst, glassInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });

  // 5. Four Composite Monumental Corner Bastion Towers (Instanced static parts + animated halos)
  const towerPlinthGeo = trackGeom(new THREE.CylinderGeometry(0.68, 0.82, 0.38, 8));
  const towerShaftGeo = trackGeom(new THREE.CylinderGeometry(0.36, 0.48, 2.55, 8));
  const towerCollarGeo = trackGeom(new THREE.CylinderGeometry(0.52, 0.52, 0.18, 8));
  const hoodGeo = trackGeom(new THREE.BoxGeometry(0.68, 0.36, 0.34));
  const lensGeo = trackGeom(new THREE.PlaneGeometry(0.56, 0.24));
  const haloGeo = trackGeom(new THREE.TorusGeometry(0.46, 0.036, 8, 24));
  const finialGeo = trackGeom(new THREE.OctahedronGeometry(0.24, 0));

  const towerCoords = [
    { x: -8.05, z: -6.65 },
    { x: 8.05, z: -6.65 },
    { x: -8.05, z: 6.65 },
    { x: 8.05, z: 6.65 },
  ];

  const tPlinthInst = trackInst(new THREE.InstancedMesh(towerPlinthGeo, darkArmorMat, 4));
  const tShaftInst = trackInst(new THREE.InstancedMesh(towerShaftGeo, citadelStoneMat, 4));
  const tCollarInst = trackInst(new THREE.InstancedMesh(towerCollarGeo, goldTrimMat, 4));
  const tHoodInst = trackInst(new THREE.InstancedMesh(hoodGeo, darkArmorMat, 4));
  const tLensInst = trackInst(new THREE.InstancedMesh(lensGeo, energyGoldMat, 4));
  const tFinialInst = trackInst(new THREE.InstancedMesh(finialGeo, energyCyanMat, 4));

  tShaftInst.castShadow = true;
  tShaftInst.receiveShadow = true;
  tPlinthInst.castShadow = true;

  const towerBeaconHalos: THREE.Mesh[] = [];

  towerCoords.forEach((tc, idx) => {
    const yawToCenter = Math.atan2(-tc.x, -tc.z);
    _tmpQuat.identity();
    _tmpScale.set(1, 1, 1);

    _tmpPos.set(tc.x, 0.19, tc.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    tPlinthInst.setMatrixAt(idx, _tmpMat4);

    _tmpPos.set(tc.x, 1.62, tc.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    tShaftInst.setMatrixAt(idx, _tmpMat4);

    _tmpPos.set(tc.x, 2.86, tc.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    tCollarInst.setMatrixAt(idx, _tmpMat4);

    _tmpEuler.set(0.28, yawToCenter, 0, 'YXZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    _tmpPos.set(tc.x, 3.12, tc.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    tHoodInst.setMatrixAt(idx, _tmpMat4);

    const sinY = Math.sin(yawToCenter);
    const cosY = Math.cos(yawToCenter);
    _tmpPos.set(tc.x + sinY * 0.175, 3.10, tc.z + cosY * 0.175);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    tLensInst.setMatrixAt(idx, _tmpMat4);

    _tmpQuat.identity();
    _tmpScale.set(0.85, 1.35, 0.85);
    _tmpPos.set(tc.x, 3.66, tc.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    tFinialInst.setMatrixAt(idx, _tmpMat4);

    const halo = new THREE.Mesh(haloGeo, energyCyanMat);
    halo.position.set(tc.x, 3.56, tc.z);
    halo.rotation.x = Math.PI / 2.6;
    halo.userData.phase = idx * 1.1;
    group.add(halo);
    towerBeaconHalos.push(halo);
  });

  [tPlinthInst, tShaftInst, tCollarInst, tHoodInst, tLensInst, tFinialInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });

  // 6. Grand North Championship Gate & Gyroscopic 3D Bomb Crest (Z = -6.55)
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, -6.55);

  const gatePylonBaseGeo = trackGeom(new THREE.BoxGeometry(0.95, 0.45, 0.95));
  const gatePylonBodyGeo = trackGeom(new THREE.BoxGeometry(0.68, 2.75, 0.68));
  const gateStripGeo = trackGeom(new THREE.BoxGeometry(0.14, 2.35, 0.08));
  const gateCapGeo = trackGeom(new THREE.BoxGeometry(0.84, 0.22, 0.84));

  for (const sx of [-1, 1]) {
    const px = sx * 3.35;
    const base = new THREE.Mesh(gatePylonBaseGeo, darkArmorMat);
    base.position.set(px, 0.225, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    base.matrixAutoUpdate = false;
    base.updateMatrix();
    archGroup.add(base);

    const body = new THREE.Mesh(gatePylonBodyGeo, citadelStoneMat);
    body.position.set(px, 1.78, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    body.matrixAutoUpdate = false;
    body.updateMatrix();
    archGroup.add(body);

    const strip = new THREE.Mesh(gateStripGeo, energyCyanMat);
    strip.position.set(px, 1.78, 0.35);
    strip.matrixAutoUpdate = false;
    strip.updateMatrix();
    archGroup.add(strip);

    const cap = new THREE.Mesh(gateCapGeo, goldTrimMat);
    cap.position.set(px, 3.22, 0);
    cap.castShadow = true;
    cap.matrixAutoUpdate = false;
    cap.updateMatrix();
    archGroup.add(cap);
  }

  const outerArch = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(3.35, 0.16, 10, 36, Math.PI)),
    goldTrimMat
  );
  outerArch.position.set(0, 3.26, 0);
  outerArch.castShadow = true;
  outerArch.matrixAutoUpdate = false;
  outerArch.updateMatrix();
  archGroup.add(outerArch);

  const innerArch = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(3.04, 0.055, 8, 36, Math.PI)),
    energyCyanMat
  );
  innerArch.position.set(0, 3.26, 0.08);
  innerArch.matrixAutoUpdate = false;
  innerArch.updateMatrix();
  archGroup.add(innerArch);

  archGroup.matrixAutoUpdate = false;
  archGroup.updateMatrix();

  const crestGroup = new THREE.Group();
  crestGroup.position.set(0, 6.45, 0.14);
  const bombCore = new THREE.Mesh(
    trackGeom(new THREE.SphereGeometry(0.42, 14, 12)),
    darkArmorMat
  );
  bombCore.matrixAutoUpdate = false;
  bombCore.updateMatrix();
  crestGroup.add(bombCore);
  const bombCollar = new THREE.Mesh(
    trackGeom(new THREE.CylinderGeometry(0.16, 0.18, 0.16, 10)),
    goldTrimMat
  );
  bombCollar.position.y = 0.42;
  bombCollar.matrixAutoUpdate = false;
  bombCollar.updateMatrix();
  crestGroup.add(bombCollar);
  const bombSpark = new THREE.Mesh(
    trackGeom(new THREE.OctahedronGeometry(0.16, 0)),
    energyGoldMat
  );
  bombSpark.position.y = 0.62;
  crestGroup.add(bombSpark);

  const gyroOuter = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(0.74, 0.045, 8, 24)),
    goldTrimMat
  );
  crestGroup.add(gyroOuter);
  const gyroInner = new THREE.Mesh(
    trackGeom(new THREE.TorusGeometry(0.58, 0.032, 8, 24)),
    energyCyanMat
  );
  gyroInner.rotation.x = Math.PI / 3;
  crestGroup.add(gyroInner);
  archGroup.add(crestGroup);
  group.add(archGroup);

  // 7. Two Ornamental Energy Braziers Flanking the Triumph Gate
  const brazierFlames: THREE.Mesh[] = [];
  const brazierPedGeo = trackGeom(new THREE.CylinderGeometry(0.28, 0.40, 0.62, 8));
  const brazierBowlGeo = trackGeom(new THREE.CylinderGeometry(0.46, 0.22, 0.28, 8));
  const flameConeGeo = trackGeom(new THREE.ConeGeometry(0.24, 0.62, 7));
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
    })
  );

  for (const sx of [-1, 1]) {
    const bz = new THREE.Group();
    bz.position.set(sx * 4.55, 0, -5.85);
    bz.matrixAutoUpdate = false;
    bz.updateMatrix();
    const ped = new THREE.Mesh(brazierPedGeo, darkArmorMat);
    ped.position.y = 0.31;
    ped.castShadow = true;
    ped.receiveShadow = true;
    ped.matrixAutoUpdate = false;
    ped.updateMatrix();
    bz.add(ped);
    const bowl = new THREE.Mesh(brazierBowlGeo, goldTrimMat);
    bowl.position.y = 0.76;
    bowl.castShadow = true;
    bowl.matrixAutoUpdate = false;
    bowl.updateMatrix();
    bz.add(bowl);

    const flame = new THREE.Mesh(flameConeGeo, flameMat);
    flame.position.y = 1.12;
    flame.userData.phase = sx * 1.4;
    bz.add(flame);
    brazierFlames.push(flame);
    group.add(bz);
  }

  // 8. Curved Background Colosseum Colonnade & Heraldic Banners
  const colonnadeRadius = 11.4;
  const colPositions: Array<{ x: number; z: number }> = [];
  const pillarColGeo = trackGeom(new THREE.CylinderGeometry(0.26, 0.34, 4.4, 10));
  const pillarCapGeo = trackGeom(new THREE.CylinderGeometry(0.40, 0.28, 0.24, 10));

  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const angle = -Math.PI * 0.42 + t * (Math.PI * 0.84);
    const px = Math.sin(angle) * colonnadeRadius;
    const pz = -Math.cos(angle) * colonnadeRadius - 0.6;
    if (Math.abs(px) < 3.6) continue;
    colPositions.push({ x: px, z: pz });
  }

  const colInst = trackInst(new THREE.InstancedMesh(pillarColGeo, citadelStoneMat, colPositions.length));
  const colCapInst = trackInst(new THREE.InstancedMesh(pillarCapGeo, goldTrimMat, colPositions.length));
  colPositions.forEach((cp, idx) => {
    _tmpPos.set(cp.x, 1.4, cp.z);
    _tmpQuat.identity();
    _tmpScale.set(1, 1, 1);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    colInst.setMatrixAt(idx, _tmpMat4);

    _tmpPos.set(cp.x, 3.72, cp.z);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    colCapInst.setMatrixAt(idx, _tmpMat4);
  });
  [colInst, colCapInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });

  const colonnadeArchWall = new THREE.Mesh(
    trackGeom(
      new THREE.CylinderGeometry(
        colonnadeRadius + 0.22,
        colonnadeRadius + 0.35,
        0.95,
        32,
        1,
        true,
        Math.PI * 0.58,
        Math.PI * 0.84
      )
    ),
    darkArmorMat
  );
  colonnadeArchWall.material.side = THREE.DoubleSide;
  colonnadeArchWall.position.set(0, -0.35, -0.6);
  colonnadeArchWall.matrixAutoUpdate = false;
  colonnadeArchWall.updateMatrix();
  group.add(colonnadeArchWall);

  if (!cachedBannerBlue) {
    cachedBannerBlue = createHeraldicBannerTexture('#1d4ed8', '#1e3a8a', '#facc15', maxAniso);
  }
  if (!cachedBannerRed) {
    cachedBannerRed = createHeraldicBannerTexture('#dc2626', '#7f1d1d', '#fde047', maxAniso);
  }
  const bannerTexBlue = cachedBannerBlue;
  const bannerTexRed = cachedBannerRed;

  const bannerGeo = trackGeom(new THREE.PlaneGeometry(0.88, 1.95));
  bannerGeo.translate(0, -0.975, 0);
  const bannerMatBlue = trackMat(
    new THREE.MeshLambertMaterial({
      map: bannerTexBlue,
      side: THREE.DoubleSide,
    })
  );
  const bannerMatRed = trackMat(
    new THREE.MeshLambertMaterial({
      map: bannerTexRed,
      side: THREE.DoubleSide,
    })
  );

  const bannerMeshes: THREE.Mesh[] = [];
  colPositions.slice(0, 4).forEach((cp, idx) => {
    const bMesh = new THREE.Mesh(bannerGeo, idx % 2 === 0 ? bannerMatBlue : bannerMatRed);
    bMesh.rotation.order = 'YXZ';
    bMesh.position.set(cp.x * 0.96, 3.45, cp.z * 0.96 + 0.32);
    bMesh.lookAt(0, 3.45, 0.5);
    bMesh.userData.phase = idx * 1.15;
    group.add(bMesh);
    bannerMeshes.push(bMesh);
  });

  // 9. Authentic Arena Pillars & Soft-Block Crates in Flanks
  const pillarMats = getSharedPillarMaterials('meadow');
  const pillarGeom = getHighDefPillarGeometry();
  const pillarOutlineGeom = getHighDefPillarOutlineGeometry();
  const outlineMat = getOutlineMaterial(0x05050b);

  const flankPillars = [
    { x: -5.85, z: -4.15 },
    { x: 5.85, z: -4.15 },
    { x: -6.15, z: -1.45 },
    { x: 6.15, z: -1.45 },
    { x: -5.85, z: 1.55 },
    { x: 5.85, z: 1.55 },
  ];
  const flankPillarInst = trackInst(
    new THREE.InstancedMesh(pillarGeom, pillarMats.mat, flankPillars.length)
  );
  flankPillarInst.castShadow = true;
  flankPillarInst.receiveShadow = true;
  const flankPillarOutlineInst = trackInst(
    new THREE.InstancedMesh(pillarOutlineGeom, outlineMat, flankPillars.length)
  );
  flankPillars.forEach((fp, idx) => {
    _tmpPos.set(fp.x, 0.47, fp.z);
    _tmpQuat.identity();
    _tmpScale.set(1, 1, 1);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    flankPillarInst.setMatrixAt(idx, _tmpMat4);
    flankPillarOutlineInst.setMatrixAt(idx, _tmpMat4);
  });
  [flankPillarInst, flankPillarOutlineInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });

  const softMat = getSharedSoftBlockMaterial('meadow');
  const softGeom = getHighDefSoftBlockGeometry(true);
  const softOutlineGeom = getHighDefSoftBlockOutlineGeometry(true);
  const flankCrates = [
    { x: -5.95, z: -2.95 },
    { x: 5.95, z: -2.95 },
    { x: -6.15, z: 0.15 },
    { x: 6.15, z: 0.15 },
    { x: -6.05, z: 2.85 },
    { x: 6.05, z: 2.85 },
  ];
  const flankCrateInst = trackInst(new THREE.InstancedMesh(softGeom, softMat, flankCrates.length));
  flankCrateInst.castShadow = true;
  flankCrateInst.receiveShadow = true;
  const flankCrateOutlineInst = trackInst(
    new THREE.InstancedMesh(softOutlineGeom, outlineMat, flankCrates.length)
  );
  flankCrates.forEach((fc, idx) => {
    _tmpPos.set(fc.x, 0.48, fc.z);
    _tmpQuat.identity();
    _tmpScale.set(1, 1, 1);
    _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
    flankCrateInst.setMatrixAt(idx, _tmpMat4);
    flankCrateOutlineInst.setMatrixAt(idx, _tmpMat4);
  });
  [flankCrateInst, flankCrateOutlineInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    inst.updateMatrix();
    group.add(inst);
  });

  // 10. Instanced Floating Sky-Islands & Opaque Stylized Clouds (Lightweight Lambert + Cached Textures)
  const rockMat = trackMat(
    new THREE.MeshLambertMaterial({
      map: cliffMaps.map,
      color: initialIsDark ? 0x64748b : 0xcbd5e1,
    })
  );
  const islandCapMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: initialIsDark ? 0x0f4c5c : 0x22c55e,
    })
  );

  const islandBaseGeo = trackGeom(new THREE.ConeGeometry(1.8, 3.2, 7));
  const islandCrownGeo = trackGeom(new THREE.CylinderGeometry(1.9, 1.7, 0.55, 7));
  const islandCrystalGeo = trackGeom(new THREE.OctahedronGeometry(0.42, 0));

  const islandSpecs = [
    { x: -16.5, y: 0.2, z: -14.5, s: 1.35 },
    { x: 16.5, y: 0.8, z: -15.0, s: 1.45 },
    { x: -22.0, y: 2.2, z: -22.0, s: 1.95 },
    { x: 22.0, y: 2.6, z: -22.5, s: 1.85 },
    { x: -10.5, y: 1.9, z: -25.0, s: 1.55 },
    { x: 10.5, y: 1.4, z: -24.5, s: 1.6 },
    { x: -18.5, y: -2.2, z: -5.5, s: 1.1 },
    { x: 18.5, y: -2.0, z: -5.5, s: 1.15 },
  ];

  const islCliffInst = trackInst(
    new THREE.InstancedMesh(islandBaseGeo, rockMat, islandSpecs.length)
  );
  const islCrownInst = trackInst(
    new THREE.InstancedMesh(islandCrownGeo, islandCapMat, islandSpecs.length)
  );
  const islCrystalInst = trackInst(
    new THREE.InstancedMesh(islandCrystalGeo, energyCyanMat, islandSpecs.length)
  );
  [islCliffInst, islCrownInst, islCrystalInst].forEach((inst) => {
    inst.frustumCulled = false;
    group.add(inst);
  });

  // Opaque low-poly cloud strata (single InstancedMesh, detail=0)
  const cloudMat = trackMat(
    new THREE.MeshLambertMaterial({
      color: initialIsDark ? 0x1e3a6e : 0xf8fafc,
    })
  );
  const cloudPuffGeo = trackGeom(new THREE.DodecahedronGeometry(1.0, 0));
  const cloudSeeds: Array<{
    baseX: number;
    baseY: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    speed: number;
    phase: number;
  }> = [];

  for (let i = 0; i < 9; i++) {
    const bx = -24 + i * 5.8;
    const by = -1.1 + (i % 4) * 1.3;
    const bz = -17.5 - (i % 3) * 5.0;
    const speed = 0.30 + (i % 3) * 0.11;
    for (let p = 0; p < 3; p++) {
      cloudSeeds.push({
        baseX: bx + (p - 1) * 1.15,
        baseY: by + (p % 2) * 0.28,
        z: bz + (p % 3) * 0.22,
        sx: 1.25 - p * 0.14,
        sy: 0.62,
        sz: 0.85,
        speed,
        phase: i * 0.9 + p * 0.3,
      });
    }
  }
  const cloudInst = trackInst(
    new THREE.InstancedMesh(cloudPuffGeo, cloudMat, cloudSeeds.length)
  );
  cloudInst.frustumCulled = false;
  group.add(cloudInst);

  // 11. Rising Perimeter Arena Energy Sparks (InstancedMesh)
  const sparkCount = 28;
  const sparkGeo = trackGeom(new THREE.OctahedronGeometry(0.06, 0));
  const sparkInst = trackInst(new THREE.InstancedMesh(sparkGeo, energyGoldMat, sparkCount));
  sparkInst.frustumCulled = false;
  const sparkSeeds = Array.from({ length: sparkCount }, (_, i) => {
    const angle = (i / sparkCount) * Math.PI * 2;
    const rad = 6.3 + (i % 3) * 0.95;
    return {
      x: Math.cos(angle) * rad,
      z: Math.sin(angle) * (rad * 0.82),
      yOffset: (i * 0.42) % 4.5,
      speed: 0.42 + (i % 4) * 0.12,
      phase: i * 0.7,
    };
  });
  group.add(sparkInst);

  if (!cachedContactShadowTex) {
    cachedContactShadowTex = createContactShadowTexture();
  }
  const contactShadowTex = cachedContactShadowTex;

  scene.add(group);

  const update = (_dt: number, elapsed: number) => {
    // Batched corner turbine rotors (single InstancedMesh = 1 draw call)
    _tmpScale.set(1, 1, 1);
    let bladeIdx = 0;
    for (let i = 0; i < turbineCoords.length; i++) {
      const [tx, tz] = turbineCoords[i];
      const baseAngle = elapsed * 5.2 + i;
      _tmpPos.set(tx, -1.03, tz);
      for (let b = 0; b < 3; b++) {
        _tmpEuler.set(0, baseAngle + (b / 3) * Math.PI, 0);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        rotorBladeInst.setMatrixAt(bladeIdx++, _tmpMat4);
      }
    }
    rotorBladeInst.instanceMatrix.needsUpdate = true;

    // Corner bastion halos
    for (let i = 0; i < towerBeaconHalos.length; i++) {
      const h = towerBeaconHalos[i];
      const ph = h.userData.phase as number;
      h.rotation.z = elapsed * 1.35 + ph;
      h.position.y = 3.56 + Math.sin(elapsed * 2.0 + ph) * 0.05;
    }

    // Gyroscopic Grand Arch Bomb Crest
    crestGroup.rotation.y = elapsed * 0.72;
    crestGroup.position.y = 6.45 + Math.sin(elapsed * 1.6) * 0.08;
    gyroOuter.rotation.x = elapsed * 1.05;
    gyroOuter.rotation.y = elapsed * 0.58;
    gyroInner.rotation.z = -elapsed * 1.3;
    bombSpark.scale.setScalar(0.85 + Math.sin(elapsed * 14) * 0.25);

    // Braziers flame dance
    for (let i = 0; i < brazierFlames.length; i++) {
      const fl = brazierFlames[i];
      const ph = fl.userData.phase as number;
      fl.scale.set(1.0, 0.92 + Math.sin(elapsed * 8.2 + ph) * 0.14, 1.0);
      fl.rotation.y = elapsed * 2.4 + ph;
    }

    // Banners soft breeze flutter
    for (let i = 0; i < bannerMeshes.length; i++) {
      const b = bannerMeshes[i];
      b.rotation.x = Math.sin(elapsed * 1.35 + (b.userData.phase as number)) * 0.06;
    }

    // Instanced floating sky-islands gentle bob
    for (let i = 0; i < islandSpecs.length; i++) {
      const sp = islandSpecs[i];
      const hoverY = sp.y + Math.sin(elapsed * (0.55 + (i % 3) * 0.15) + i * 1.3) * 0.22;
      _tmpEuler.set(Math.PI, i * 0.75, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.setScalar(sp.s);
      _tmpPos.set(sp.x, hoverY - 1.6 * sp.s, sp.z);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      islCliffInst.setMatrixAt(i, _tmpMat4);

      _tmpEuler.set(0, i * 0.75, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpPos.set(sp.x, hoverY + 0.2 * sp.s, sp.z);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      islCrownInst.setMatrixAt(i, _tmpMat4);

      _tmpScale.set(0.8 * sp.s, 1.4 * sp.s, 0.8 * sp.s);
      _tmpPos.set(sp.x, hoverY - 3.35 * sp.s, sp.z);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      islCrystalInst.setMatrixAt(i, _tmpMat4);
    }
    islCliffInst.instanceMatrix.needsUpdate = true;
    islCrownInst.instanceMatrix.needsUpdate = true;
    islCrystalInst.instanceMatrix.needsUpdate = true;

    // Instanced drifting sky clouds
    _tmpQuat.identity();
    for (let i = 0; i < cloudSeeds.length; i++) {
      const cl = cloudSeeds[i];
      let x = cl.baseX + ((elapsed * cl.speed) % 52);
      if (x > 28) x -= 52;
      const y = cl.baseY + Math.sin(elapsed * 0.45 + cl.phase) * 0.14;
      _tmpPos.set(x, y, cl.z);
      _tmpScale.set(cl.sx, cl.sy, cl.sz);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      cloudInst.setMatrixAt(i, _tmpMat4);
    }
    cloudInst.instanceMatrix.needsUpdate = true;

    // Instanced rising arena sparks
    for (let i = 0; i < sparkCount; i++) {
      const sp = sparkSeeds[i];
      const y = ((sp.yOffset + elapsed * sp.speed) % 4.6) + 0.15;
      const sx = sp.x + Math.sin(elapsed * 1.3 + sp.phase) * 0.18;
      const sz = sp.z + Math.cos(elapsed * 1.1 + sp.phase) * 0.18;
      const scale = Math.sin((y / 4.75) * Math.PI) * 1.05;
      _tmpPos.set(sx, y, sz);
      _tmpEuler.set(elapsed + sp.phase, elapsed * 1.4, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.setScalar(Math.max(0.05, scale));
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      sparkInst.setMatrixAt(i, _tmpMat4);
    }
    sparkInst.instanceMatrix.needsUpdate = true;
  };

  const setTheme = (isDark: boolean) => {
    skyUniforms.uZenith.value.setHex(isDark ? 0x030816 : 0x1d4ed8);
    skyUniforms.uMid.value.setHex(isDark ? 0x0f204a : 0x60a5fa);
    skyUniforms.uHorizon.value.setHex(isDark ? 0x1e3a8a : 0xdbeafe);

    floorMat.color.setHex(isDark ? 0x94a3b8 : 0xffffff);
    citadelStoneMat.color.setHex(isDark ? 0x475569 : 0xf1f5f9);
    darkArmorMat.color.setHex(isDark ? 0x64748b : 0x94a3b8);
    energyCyanMat.color.setHex(isDark ? 0x38bdf8 : 0x0ea5e9);
    rockMat.color.setHex(isDark ? 0x64748b : 0xcbd5e1);
    islandCapMat.color.setHex(isDark ? 0x0f4c5c : 0x22c55e);
    cloudMat.color.setHex(isDark ? 0x1e3a6e : 0xf8fafc);
  };

  const dispose = () => {
    disposableInstanced.forEach((inst) => inst.dispose());
    disposableTextures.forEach((t) => t.dispose());
    disposableGeoms.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  };

  return {
    group,
    update,
    setTheme,
    getContactShadowTexture: () => contactShadowTex,
    dispose,
  };
}
