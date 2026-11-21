import * as THREE from 'three';
import type { ArenaBackgroundController } from './types';
import { mergeStaticGroupMeshes } from '../outlineUtils';

const candyCanvasCache = new Map<string, HTMLCanvasElement>();
const candyTexCache = new Map<string, THREE.CanvasTexture>();

function makeCandyRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getCandyTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  key: string,
  srgb = true,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const fullKey = `${key}_${repeatX}_${repeatY}`;
  const existing = candyTexCache.get(fullKey);
  if (existing) return existing;

  let canvas = candyCanvasCache.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    draw(ctx, w, h);
    candyCanvasCache.set(key, canvas);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  candyTexCache.set(fullKey, tex);
  return tex;
}

function getCandyNormTex(
  w: number,
  h: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number,
  key: string,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const fullKey = `${key}_${repeatX}_${repeatY}`;
  const existing = candyTexCache.get(fullKey);
  if (existing) return existing;

  let nCanvas = candyCanvasCache.get(key);
  if (!nCanvas) {
    const hCanvas = document.createElement('canvas');
    hCanvas.width = w;
    hCanvas.height = h;
    const hCtx = hCanvas.getContext('2d')!;
    drawHeight(hCtx, w, h);
    const src = hCtx.getImageData(0, 0, w, h).data;

    nCanvas = document.createElement('canvas');
    nCanvas.width = w;
    nCanvas.height = h;
    const nCtx = nCanvas.getContext('2d')!;
    const dst = nCtx.createImageData(w, h);
    const out = dst.data;

    const inv255 = 1 / 255;
    for (let y = 0; y < h; y++) {
      const ym1 = y === 0 ? h - 1 : y - 1;
      const yp1 = y === h - 1 ? 0 : y + 1;
      const rowM1 = ym1 * w;
      const row0 = y * w;
      const rowP1 = yp1 * w;
      for (let x = 0; x < w; x++) {
        const xm1 = x === 0 ? w - 1 : x - 1;
        const xp1 = x === w - 1 ? 0 : x + 1;

        const tl = src[(rowM1 + xm1) * 4] * inv255;
        const t = src[(rowM1 + x) * 4] * inv255;
        const tr = src[(rowM1 + xp1) * 4] * inv255;
        const l = src[(row0 + xm1) * 4] * inv255;
        const r = src[(row0 + xp1) * 4] * inv255;
        const bl = src[(rowP1 + xm1) * 4] * inv255;
        const b = src[(rowP1 + x) * 4] * inv255;
        const br = src[(rowP1 + xp1) * 4] * inv255;

        const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const dz = 1.0;
        const invLen = 1 / Math.hypot(dx, dy, dz);

        const idx = (row0 + x) * 4;
        out[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
        out[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
        out[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
        out[idx + 3] = 255;
      }
    }
    nCtx.putImageData(dst, 0, 0);
    candyCanvasCache.set(key, nCanvas);
  }

  const tex = new THREE.CanvasTexture(nCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  candyTexCache.set(fullKey, tex);
  return tex;
}

/**
 * Generates an accurate Archimedean spiral swirl lollipop texture (sRGB)
 */
function createSpiralSwirlTexture(colorA: string, colorB: string, key: string): THREE.CanvasTexture {
  return getCandyTex(
    512,
    512,
    (ctx, w, h) => {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const invCx = 1 / cx;
      const invCy = 1 / cy;
      const img = ctx.createImageData(w, h);
      const data = img.data;

      const parseHex = (hex: string): [number, number, number] => {
        const clean = hex.replace('#', '');
        return [
          parseInt(clean.slice(0, 2), 16),
          parseInt(clean.slice(2, 4), 16),
          parseInt(clean.slice(4, 6), 16),
        ];
      };
      const [rA, gA, bA] = parseHex(colorA);
      const [rB, gB, bB] = parseHex(colorB);

      const twoPi = Math.PI * 2;
      const armsOverTwoPi = 2 / twoPi;
      const twistOverTwoPi = 13.5 / twoPi;
      const edge = 0.035;
      const invTwoEdge = 1 / (2 * edge);
      const halfMinusEdge = 0.5 - edge;
      const halfPlusEdge = 0.5 + edge;
      const oneMinusEdge = 1.0 - edge;

      for (let py = 0; py < h; py++) {
        const dy = (py - cy) * invCy;
        const dySheen = dy + 0.28;
        const rowOff = py * w * 4;
        for (let px = 0; px < w; px++) {
          const dx = (px - cx) * invCx;
          const r = Math.hypot(dx, dy);
          const theta = Math.atan2(dy, dx);

          const phase = theta * armsOverTwoPi + r * twistOverTwoPi;
          const frac = phase - Math.floor(phase);
          let blend = 0;
          if (frac < halfMinusEdge) {
            blend = 0;
          } else if (frac < halfPlusEdge) {
            blend = (frac - halfMinusEdge) * invTwoEdge;
          } else if (frac < oneMinusEdge) {
            blend = 1;
          } else {
            blend = 1 - (frac - oneMinusEdge) * invTwoEdge;
          }

          const sheen = Math.max(0, 1 - Math.hypot(dx + 0.25, dySheen) * 1.45) * 28;
          const invBlend = 1 - blend;

          const idx = rowOff + px * 4;
          data[idx] = Math.min(255, Math.round(rA * invBlend + rB * blend + sheen));
          data[idx + 1] = Math.min(255, Math.round(gA * invBlend + gB * blend + sheen));
          data[idx + 2] = Math.min(255, Math.round(bA * invBlend + bB * blend + sheen));
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    key,
    true
  );
}

/**
 * Generates fluted pleated baking cup geometry with real 3D vertical ribs
 */
function createPleatedCupGeometry(
  rBottom: number,
  rTop: number,
  height: number,
  pleats = 24
): THREE.CylinderGeometry {
  const radialSegs = pleats * 2;
  const geom = new THREE.CylinderGeometry(rTop, rBottom, height, radialSegs, 4, false);
  const pos = geom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.05) {
      const angle = Math.atan2(z, x);
      const t = (y + height * 0.5) / height;
      const amp = 0.045 + t * 0.04;
      const rib = Math.cos(angle * pleats) * amp;
      const scale = (r + rib) / r;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Generates domed bell-shaped sugared gumdrop LatheGeometry
 */
function createGumdropGeometry(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.94, 0),
    new THREE.Vector2(radius, height * 0.08),
    new THREE.Vector2(radius * 0.96, height * 0.34),
    new THREE.Vector2(radius * 0.80, height * 0.68),
    new THREE.Vector2(radius * 0.48, height * 0.92),
    new THREE.Vector2(0, height),
  ];
  const geom = new THREE.LatheGeometry(pts, 20);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Generates fluted whipped-cream meringue swirl LatheGeometry
 */
function createWhippedCreamGeometry(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius, 0.02),
    new THREE.Vector2(radius * 0.95, height * 0.16),
    new THREE.Vector2(radius * 0.72, height * 0.32),
    new THREE.Vector2(radius * 0.78, height * 0.44),
    new THREE.Vector2(radius * 0.50, height * 0.62),
    new THREE.Vector2(radius * 0.54, height * 0.72),
    new THREE.Vector2(radius * 0.24, height * 0.88),
    new THREE.Vector2(0, height),
  ];
  const geom = new THREE.LatheGeometry(pts, 20);
  geom.computeVertexNormals();
  return geom;
}

export function createCandyBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number
): ArenaBackgroundController {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const animatedObjects = new Set<THREE.Object3D>();

  const trackGeom = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // ============================================================================
  // 1. HIGH-DEFINITION PROCEDURAL TEXTURES & PBR MATERIALS
  // ============================================================================

  // Smooth creamy strawberry-pink frosting terrain (rich pastel rose, zero harsh stripes)
  const strawberryGroundTex = getCandyTex(
    512,
    512,
    (ctx, w, h) => {
      const rng = makeCandyRng(9012);
      ctx.fillStyle = '#f49ac4';
      ctx.fillRect(0, 0, w, h);

      // Soft painterly frosting mottling instead of repetitive stripes
      for (let i = 0; i < 28; i++) {
        const cx = rng() * w;
        const cy = rng() * h;
        const r = 45 + rng() * 90;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, rng() > 0.5 ? 'rgba(253, 212, 232, 0.28)' : 'rgba(225, 85, 152, 0.16)');
        grad.addColorStop(1, 'rgba(244, 154, 196, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle sugar sprinkles scattered lightly
      const flecks = ['#fef08a', '#bae6fd', '#fda4af', '#a7f3d0', '#fff1f2'];
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = flecks[i % flecks.length];
        ctx.save();
        ctx.translate(rng() * w, rng() * h);
        ctx.rotate(rng() * Math.PI);
        ctx.fillRect(-3.5, -1.2, 7, 2.4);
        ctx.restore();
      }
    },
    'candy_v3_ground_tex',
    true,
    12,
    12
  );

  const frostingNorm = getCandyNormTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeCandyRng(9013);
      ctx.fillStyle = '#888888';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        const cx = rng() * w;
        const cy = rng() * h;
        const r = 24 + rng() * 44;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, '#9e9e9e');
        g.addColorStop(1, 'rgba(136,136,136,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1.1,
    'candy_v3_frosting_norm',
    12,
    12
  );

  // Rich Golden-Amber Butter Biscuit Paver Texture (chunky rounded cookies + dark pink frosting seams + sprinkles)
  const drawBiscuitCanvas = (ctx: CanvasRenderingContext2D, w: number, h: number, isHeight: boolean) => {
    const rng = makeCandyRng(9044);
    ctx.fillStyle = isHeight ? '#2e2e2e' : '#e879aa';
    ctx.fillRect(0, 0, w, h);

    const tileW = w / 2;
    const tileH = h / 2;
    const pad = 11;

    const roundRect = (x: number, y: number, rw: number, rh: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + rw - r, y);
      ctx.quadraticCurveTo(x + rw, y, x + rw, y + r);
      ctx.lineTo(x + rw, y + rh - r);
      ctx.quadraticCurveTo(x + rw, y + rh, x + rw - r, y + rh);
      ctx.lineTo(x + r, y + rh);
      ctx.quadraticCurveTo(x, y + rh, x, y + rh - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const bx = col * tileW + pad;
        const by = row * tileH + pad;
        const bw = tileW - pad * 2;
        const bh = tileH - pad * 2;

        if (isHeight) {
          ctx.fillStyle = '#d4d4d4';
          roundRect(bx, by, bw, bh, 24);
          ctx.fill();
          ctx.strokeStyle = '#808080';
          ctx.lineWidth = 10;
          ctx.stroke();
        } else {
          const bGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
          bGrad.addColorStop(0, '#f8cc7c');
          bGrad.addColorStop(0.55, '#ebac52');
          bGrad.addColorStop(1, '#c97e2a');
          ctx.fillStyle = bGrad;
          roundRect(bx, by, bw, bh, 24);
          ctx.fill();

          // Warm toasted cookie crust & upper catchlight
          ctx.strokeStyle = '#a85d18';
          ctx.lineWidth = 8;
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255, 244, 210, 0.50)';
          ctx.lineWidth = 4;
          roundRect(bx + 10, by + 10, bw - 20, bh - 20, 17);
          ctx.stroke();
        }

        // Biscuit docking pinholes (3x3 neat grid)
        for (let py = 0; py < 3; py++) {
          for (let px = 0; px < 3; px++) {
            const hx = bx + bw * (0.25 + px * 0.25);
            const hy = by + bh * (0.25 + py * 0.25);
            ctx.fillStyle = isHeight ? '#484848' : '#964f12';
            ctx.beginPath();
            ctx.arc(hx, hy, 4.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Baked crumb grain
        for (let s = 0; s < 55; s++) {
          ctx.fillStyle = isHeight
            ? rng() > 0.5
              ? '#e0e0e0'
              : '#b0b0b0'
            : rng() > 0.5
            ? 'rgba(255, 246, 220, 0.32)'
            : 'rgba(130, 62, 12, 0.26)';
          ctx.fillRect(bx + 18 + rng() * (bw - 36), by + 18 + rng() * (bh - 36), 3.2, 2.6);
        }
      }
    }

    // Colorful sugar sprinkles baked onto the cookie tiles & seams
    if (!isHeight) {
      const sprColors = ['#f43f5e', '#facc15', '#38bdf8', '#4ade80', '#ffffff'];
      for (let i = 0; i < 36; i++) {
        ctx.save();
        ctx.translate(rng() * w, rng() * h);
        ctx.rotate(rng() * Math.PI);
        ctx.fillStyle = sprColors[i % sprColors.length];
        ctx.fillRect(-5, -1.8, 10, 3.6);
        ctx.restore();
      }
    }
  };

  // Diagonal Pink & White Candy Cane Stripe Texture
  const candyCaneStripeTex = getCandyTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#fff5f8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f43f7e';
      const stripeW = 36;
      for (let d = -w * 2; d < w * 3; d += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d + stripeW, 0);
        ctx.lineTo(d + stripeW + h, h);
        ctx.lineTo(d + h, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#fb719c';
      for (let d = -w * 2; d < w * 3; d += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(d + stripeW, 0);
        ctx.lineTo(d + stripeW + 6, 0);
        ctx.lineTo(d + stripeW + 6 + h, h);
        ctx.lineTo(d + stripeW + h, h);
        ctx.closePath();
        ctx.fill();
      }
    },
    'candy_v3_cane_stripe',
    true,
    1,
    3
  );

  // Gingerbread Cookie Wall Texture & Normal Map
  const gingerbreadTex = getCandyTex(
    512,
    512,
    (ctx, w, h) => {
      const rng = makeCandyRng(9077);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#c26d2c');
      g.addColorStop(0.5, '#a8571e');
      g.addColorStop(1, '#7c3a0f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 950; i++) {
        ctx.fillStyle = rng() > 0.45 ? 'rgba(255, 224, 174, 0.14)' : 'rgba(64, 24, 6, 0.28)';
        ctx.fillRect(rng() * w, rng() * h, 4, 3);
      }

      ctx.strokeStyle = 'rgba(64, 24, 6, 0.38)';
      ctx.lineWidth = 4;
      for (let y = 64; y < h; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    'candy_v3_gingerbread_tex',
    true
  );

  const gingerbreadNorm = getCandyNormTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeCandyRng(9078);
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 480; i++) {
        ctx.fillStyle = rng() > 0.5 ? '#bdbdbd' : '#737373';
        ctx.fillRect(rng() * w, rng() * h, 4, 3);
      }
      ctx.strokeStyle = '#525252';
      ctx.lineWidth = 3;
      for (let y = 32; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    1.9,
    'candy_v3_gingerbread_norm'
  );

  // Baked Golden Donut Dough Texture
  const donutDoughTex = getCandyTex(
    512,
    512,
    (ctx, w, h) => {
      const rng = makeCandyRng(9088);
      const dg = ctx.createLinearGradient(0, 0, 0, h);
      dg.addColorStop(0, '#f2af54');
      dg.addColorStop(0.5, '#dd8d30');
      dg.addColorStop(1, '#bd6c1a');
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 800; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 240, 198, 0.15)' : 'rgba(120, 58, 10, 0.20)';
        ctx.fillRect(rng() * w, rng() * h, 4, 3);
      }
    },
    'candy_v3_donut_dough_tex',
    true
  );

  // Sugar-coated crystal bump normal map for gumdrops
  const sugarCrystalNorm = getCandyNormTex(
    128,
    128,
    (ctx, w, h) => {
      const rng = makeCandyRng(9099);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) {
        const v = 80 + Math.floor(rng() * 165);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rng() * w, rng() * h, 2, 2);
      }
    },
    2.8,
    'candy_v3_sugar_norm',
    3,
    3
  );

  // Pleated Cupcake Paper Striped Texture
  const makeCupcakePaperMat = (colorMain: string, colorStripe: string, key: string) => {
    const tex = getCandyTex(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = colorMain;
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 24) {
          ctx.fillStyle = colorStripe;
          ctx.fillRect(x, 0, 10, h);
          ctx.fillStyle = 'rgba(255,255,255,0.24)';
          ctx.fillRect(x + 10, 0, 5, h);
        }
      },
      key,
      true,
      3,
      1
    );
    return trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.58,
        metalness: 0.04,
      })
    );
  };

  // Core Shared PBR Materials
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: strawberryGroundTex,
      normalMap: frostingNorm,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.52,
      metalness: 0.03,
      envMapIntensity: 0.34,
    })
  );

  const createBiscuitPathMat = (repX: number, repY: number) => {
    const tex = getCandyTex(
      512,
      512,
      (ctx, w, h) => drawBiscuitCanvas(ctx, w, h, false),
      'candy_v3_biscuit_path',
      true,
      repX,
      repY
    );
    const norm = getCandyNormTex(
      512,
      512,
      (ctx, w, h) => drawBiscuitCanvas(ctx, w, h, true),
      2.3,
      'candy_v3_biscuit_norm',
      repX,
      repY
    );
    return trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        normalMap: norm,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.58,
        metalness: 0.04,
        envMapIntensity: 0.30,
      })
    );
  };

  const candyCaneRailMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: candyCaneStripeTex,
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.88,
      clearcoatRoughness: 0.09,
      envMapIntensity: 0.52,
    })
  );

  const candyCanePoleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: getCandyTex(
        256,
        256,
        (ctx, w, h) => {
          ctx.fillStyle = '#fff5f8';
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#f43f7e';
          for (let d = -w * 2; d < w * 3; d += 72) {
            ctx.beginPath();
            ctx.moveTo(d, 0);
            ctx.lineTo(d + 36, 0);
            ctx.lineTo(d + 36 + h, h);
            ctx.lineTo(d + h, h);
            ctx.closePath();
            ctx.fill();
          }
        },
        'candy_v3_cane_stripe_vert',
        true,
        1,
        2
      ),
      roughness: 0.16,
      metalness: 0.05,
      clearcoat: 0.88,
      clearcoatRoughness: 0.09,
    })
  );

  const royalIcingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff6fa,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.36,
    })
  );

  const pinkFrostingBankMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf9a8cf,
      roughness: 0.42,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.34,
    })
  );

  const pinkGlazeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xff4d9a,
      roughness: 0.12,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 0.68,
    })
  );

  const donutDoughMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: donutDoughTex,
      normalMap: gingerbreadNorm,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.64,
      metalness: 0.04,
      envMapIntensity: 0.28,
    })
  );

  const gingerbreadWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: gingerbreadTex,
      normalMap: gingerbreadNorm,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.68,
      metalness: 0.04,
      envMapIntensity: 0.28,
    })
  );

  const darkChocolateMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b1507,
      roughness: 0.20,
      metalness: 0.08,
      clearcoat: 0.62,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.58,
    })
  );

  const milkChocolateMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x6b2c12,
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: 0.52,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.54,
    })
  );

  const warmWindowGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff2a8,
      emissive: 0xff9d12,
      emissiveIntensity: 2.35,
      roughness: 0.18,
    })
  );

  const spongeCakeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeeb65a,
      roughness: 0.72,
      metalness: 0.02,
    })
  );

  const buttercreamWhiteMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfff5f9,
      roughness: 0.30,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.22,
    })
  );

  const buttercreamPinkMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfd8cc1,
      roughness: 0.30,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.22,
    })
  );

  const buttercreamYellowMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xfde047,
      roughness: 0.30,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.22,
    })
  );

  const cherryGlossMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd90429,
      roughness: 0.07,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 0.85,
    })
  );

  const cherryStemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b1302,
      roughness: 0.65,
    })
  );

  const sprinkleMats = [
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.2, clearcoat: 0.8 })),
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.2, clearcoat: 0.8 })),
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0xf43f5e, roughness: 0.2, clearcoat: 0.8 })),
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0x4ade80, roughness: 0.2, clearcoat: 0.8 })),
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0xf97316, roughness: 0.2, clearcoat: 0.8 })),
    trackMat(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, clearcoat: 0.8 })),
  ];

  const gumdropMats = {
    green: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x22c55e,
        normalMap: sugarCrystalNorm,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.32,
        clearcoat: 0.52,
        clearcoatRoughness: 0.32,
      })
    ),
    orange: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf97316,
        normalMap: sugarCrystalNorm,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.32,
        clearcoat: 0.52,
        clearcoatRoughness: 0.32,
      })
    ),
    purple: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xa855f7,
        normalMap: sugarCrystalNorm,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.32,
        clearcoat: 0.52,
        clearcoatRoughness: 0.32,
      })
    ),
    magenta: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xec4899,
        normalMap: sugarCrystalNorm,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.32,
        clearcoat: 0.52,
        clearcoatRoughness: 0.32,
      })
    ),
    yellow: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfacc15,
        normalMap: sugarCrystalNorm,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughness: 0.32,
        clearcoat: 0.52,
        clearcoatRoughness: 0.32,
      })
    ),
  };

  // ============================================================================
  // 2. GROUND & BUTTER-BISCUIT WALKWAYS + CANDY-CANE FENCES + ICING BANKS
  // ============================================================================

  const baseGroundGeom = trackGeom(new THREE.PlaneGeometry(cols + 120, rows + 120));
  const baseGround = new THREE.Mesh(baseGroundGeom, groundMat);
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.set(centerX, -0.08, centerZ);
  baseGround.receiveShadow = true;
  group.add(baseGround);

  // Sunlit golden biscuit walkways framing the arena perimeter (West, East, North Plaza, South Walkway)
  const pathThickness = 0.09;
  const pathTopY = -0.015;
  const westPathX = -2.85;
  const eastPathX = cols + 1.85;
  const pathSideW = 2.95;
  const pathSideLen = rows + 7.2;

  const addBiscuitStrip = (x: number, z: number, w: number, d: number, repX: number, repZ: number) => {
    const geom = trackGeom(new THREE.BoxGeometry(w, pathThickness, d));
    const mesh = new THREE.Mesh(geom, createBiscuitPathMat(repX, repZ));
    mesh.position.set(x, pathTopY - pathThickness * 0.5, z);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // West & East Side Biscuit Promenades
  addBiscuitStrip(westPathX, centerZ - 0.1, pathSideW, pathSideLen, 1.5, Math.max(4, Math.round(pathSideLen / 2.2)));
  addBiscuitStrip(eastPathX, centerZ - 0.1, pathSideW, pathSideLen, 1.5, Math.max(4, Math.round(pathSideLen / 2.2)));
  // North Plaza (under central Donut Arch & connecting West-East)
  addBiscuitStrip(centerX, -3.15, cols + 6.4, 3.8, Math.max(4, Math.round((cols + 6.4) / 2.2)), 1.8);
  // South Foreground Walkway
  addBiscuitStrip(centerX, rows + 1.65, cols + 6.4, 2.5, Math.max(4, Math.round((cols + 6.4) / 2.2)), 1.3);

  // Candy Cane Curb Fences lining the outer edges of the Biscuit Walkways
  const addCandyCanePost = (x: number, z: number, h = 0.84, r = 0.21) => {
    const postGeom = trackGeom(new THREE.CylinderGeometry(r, r * 1.1, h, 14));
    const post = new THREE.Mesh(postGeom, candyCanePoleMat);
    post.position.set(x, h * 0.5, z);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);

    const knobGeom = trackGeom(new THREE.SphereGeometry(r * 1.28, 14, 12));
    const knob = new THREE.Mesh(knobGeom, royalIcingMat);
    knob.position.set(x, h + r * 0.65, z);
    knob.castShadow = true;
    group.add(knob);
  };

  const addCandyCaneRail = (x1: number, z1: number, x2: number, z2: number, y = 0.36, r = 0.25) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const railGeom = trackGeom(new THREE.CylinderGeometry(r, r, len, 14));
    const rail = new THREE.Mesh(railGeom, candyCaneRailMat);
    rail.position.set((x1 + x2) * 0.5, y, (z1 + z2) * 0.5);
    rail.rotation.z = Math.PI / 2;
    rail.rotation.y = -Math.atan2(dz, dx);
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);
  };

  const westRailX = westPathX - pathSideW * 0.5;
  const eastRailX = eastPathX + pathSideW * 0.5;
  const railZStart = -2.0;
  const railZEnd = rows + 2.8;

  addCandyCaneRail(westRailX, railZStart, westRailX, railZEnd);
  addCandyCaneRail(eastRailX, railZStart, eastRailX, railZEnd);
  for (let z = railZStart; z <= railZEnd + 0.1; z += 2.3) {
    addCandyCanePost(westRailX, z, 0.80, 0.19);
    addCandyCanePost(eastRailX, z, 0.80, 0.19);
  }

  // Secondary outer diagonal candy-cane borders in lower corners (framing SW/SE cottages cleanly)
  const addSecRailWithPosts = (x1: number, z1: number, x2: number, z2: number) => {
    addCandyCaneRail(x1, z1, x2, z2, 0.36, 0.25);
    addCandyCanePost(x1, z1, 0.78, 0.19);
    addCandyCanePost((x1 + x2) * 0.5, (z1 + z2) * 0.5, 0.78, 0.19);
    addCandyCanePost(x2, z2, 0.78, 0.19);
  };
  addSecRailWithPosts(-6.9, rows - 0.8, -7.5, rows + 3.4);
  addSecRailWithPosts(cols + 5.9, rows - 0.8, cols + 6.5, rows + 3.4);

  // Curved candy-cane rails at NW and NE corners curving smoothly toward the Giant Donut Arch legs
  const donutArchZ = -4.25;
  const archR = 3.45;
  const archTube = 0.92;

  const buildCurvedCandyRail = (pts: Array<[number, number]>, r = 0.25) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0.36, z)));
    const tubeGeom = trackGeom(new THREE.TubeGeometry(curve, 20, r, 12, false));
    const mesh = new THREE.Mesh(tubeGeom, candyCaneRailMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  buildCurvedCandyRail([
    [westRailX, railZStart],
    [westRailX + 0.3, -3.1],
    [westRailX + 1.4, -3.85],
    [centerX - (archR + 0.5), donutArchZ + 0.45],
  ]);
  buildCurvedCandyRail([
    [eastRailX, railZStart],
    [eastRailX - 0.3, -3.1],
    [eastRailX - 1.4, -3.85],
    [centerX + (archR + 0.5), donutArchZ + 0.45],
  ]);

  // Sculpted Creamy White/Pink Icing Dunes cradling the outer edges of the candy-cane rails (eliminates flat floor edges!)
  const icingMoundGeom = trackGeom(new THREE.SphereGeometry(1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const addIcingBank = (x: number, z: number, rx: number, ry: number, rz: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(icingMoundGeom, mat);
    m.position.set(x, -0.05, z);
    m.scale.set(rx, ry, rz);
    m.receiveShadow = true;
    group.add(m);
  };

  for (let z = -3.5; z <= rows + 2.5; z += 3.2) {
    addIcingBank(westRailX - 1.2, z, 1.8, 0.36, 2.2, royalIcingMat);
    addIcingBank(eastRailX + 1.2, z, 1.8, 0.36, 2.2, royalIcingMat);
    addIcingBank(westRailX - 6.8, z, 4.8, 0.55, 2.8, pinkFrostingBankMat);
    addIcingBank(eastRailX + 5.8, z, 4.8, 0.55, 2.8, pinkFrostingBankMat);
  }
  // Rear plaza snow/icing bed behind houses & arch
  for (let x = -15; x <= cols + 14; x += 3.6) {
    addIcingBank(x, -5.6, 2.8, 0.48, 2.4, royalIcingMat);
  }

  // ============================================================================
  // 3. MONUMENTAL REAR CENTRAL DONUT ARCH + WARM PORTAL + CANDY HILLS
  // ============================================================================
  const archGroup = new THREE.Group();
  archGroup.position.set(centerX, 0.10, donutArchZ);

  // Baked golden donut arch core (large bold semi-torus matching Image 2)
  const doughArchGeom = trackGeom(new THREE.TorusGeometry(archR, archTube, 28, 60, Math.PI));
  const doughArch = new THREE.Mesh(doughArchGeom, donutDoughMat);
  doughArch.castShadow = true;
  doughArch.receiveShadow = true;
  archGroup.add(doughArch);

  // Frosted pink icing bases grounding the arch legs cleanly into the biscuit plaza
  for (const side of [-1, 1]) {
    const legCollarGeom = trackGeom(new THREE.CylinderGeometry(archTube * 1.18, archTube * 1.32, 0.42, 22));
    const legCollar = new THREE.Mesh(legCollarGeom, royalIcingMat);
    legCollar.position.set(side * archR, 0.10, 0);
    legCollar.castShadow = true;
    legCollar.receiveShadow = true;
    archGroup.add(legCollar);
  }

  // Glossy hot-pink strawberry icing draping over the upper 82% of the donut arch
  const glazeArchGeom = trackGeom(new THREE.TorusGeometry(archR + 0.04, archTube * 1.05, 24, 52, Math.PI * 0.82));
  const glazeArch = new THREE.Mesh(glazeArchGeom, pinkGlazeMat);
  glazeArch.rotation.z = Math.PI * 0.09;
  glazeArch.position.z = 0.08;
  glazeArch.castShadow = true;
  glazeArch.receiveShadow = true;
  archGroup.add(glazeArch);

  // Sculpted glossy pink icing drip blobs along the front frosting edge
  const dripGeom = trackGeom(new THREE.SphereGeometry(0.28, 12, 10));
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (0.11 + (i / 14) * 0.78);
    const dripR = archR - (i % 2 === 0 ? 0.72 : 0.56);
    const drip = new THREE.Mesh(dripGeom, pinkGlazeMat);
    drip.position.set(Math.cos(a) * dripR, Math.sin(a) * dripR - 0.12, 0.72);
    drip.scale.set(0.88, 1.42 + (i % 3) * 0.34, 0.78);
    archGroup.add(drip);
  }

  // 3D Colorful Sprinkles across the Giant Donut Arch
  const archSprinkleGeom = trackGeom(new THREE.CapsuleGeometry(0.075, 0.25, 4, 8));
  const sprinkleRng = makeCandyRng(9121);
  for (let s = 0; s < 58; s++) {
    const theta = Math.PI * (0.10 + (s / 58) * 0.80);
    const phi = (sprinkleRng() - 0.5) * 1.45;
    const ringDist = archR + Math.cos(phi) * (archTube * 1.03);
    const sx = Math.cos(theta) * ringDist;
    const sy = Math.sin(theta) * ringDist;
    const sz = Math.sin(phi) * (archTube * 1.03) + 0.08;
    if (sz < -0.3) continue;
    const sp = new THREE.Mesh(archSprinkleGeom, sprinkleMats[s % sprinkleMats.length]);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(sprinkleRng() * Math.PI, sprinkleRng() * Math.PI, theta + sprinkleRng() * 1.2);
    archGroup.add(sp);
  }

  group.add(archGroup);

  // Soft warm golden light emanating cleanly through the Donut Arch portal (1 of 3 max PointLights)
  const archSunLight = new THREE.PointLight(0xffdca0, 4.2, 16, 1.5);
  archSunLight.position.set(centerX, 1.7, donutArchZ + 0.6);
  group.add(archSunLight);

  // Warm sunlit golden-peach floor glow disc inside the arch opening (matches Image 2 warm portal light!)
  const portalGlowTex = getCandyTex(
    256,
    256,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255, 226, 152, 0.92)');
      g.addColorStop(0.45, 'rgba(255, 196, 128, 0.50)');
      g.addColorStop(1, 'rgba(255, 196, 128, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    'candy_v3_portal_glow',
    true
  );
  const portalGlowGeom = trackGeom(new THREE.PlaneGeometry(archR * 2.1, archR * 1.6));
  const portalGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: portalGlowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const portalGlow = new THREE.Mesh(portalGlowGeom, portalGlowMat);
  portalGlow.rotation.x = -Math.PI / 2;
  portalGlow.position.set(centerX, 0.04, donutArchZ - 0.5);
  group.add(portalGlow);

  // Soft distant candy hills & misty sugar horizon behind arch & houses (cleanly layered across full width)
  const hillMats = [
    trackMat(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.72 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.74 })),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xfde2e4, roughness: 0.74 })),
  ];
  const hillSpots = [
    { x: centerX - 24, z: -13.5, r: 9.0, h: 4.5, m: 0 },
    { x: centerX - 14, z: -14.0, r: 8.5, h: 5.0, m: 1 },
    { x: centerX - 4.5, z: -15.0, r: 7.5, h: 3.6, m: 2 },
    { x: centerX + 5.0, z: -14.8, r: 7.5, h: 3.8, m: 1 },
    { x: centerX + 14.5, z: -14.0, r: 8.5, h: 5.1, m: 0 },
    { x: centerX + 24, z: -13.5, r: 9.0, h: 4.6, m: 2 },
  ];
  const hillSphereGeom = trackGeom(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
  for (const h of hillSpots) {
    const hill = new THREE.Mesh(hillSphereGeom, hillMats[h.m]);
    hill.position.set(h.x, -0.4, h.z);
    hill.scale.set(h.r, h.h, h.r * 0.65);
    group.add(hill);
  }

  // ============================================================================
  // 4. GINGERBREAD COOKIE HOUSES (Large NW, NE + Foreground SW, SE + Outer Wings)
  // ============================================================================
  const buildGingerbreadHouse = (
    x: number,
    z: number,
    rotY: number,
    scale: number,
    withPointLight: boolean,
    pinkRoof = false
  ) => {
    const house = new THREE.Group();
    house.position.set(x, 0, z);
    house.rotation.y = rotY;
    house.scale.setScalar(scale);

    // Frosted snow-icing ground plinth
    const plinthGeom = trackGeom(new THREE.CylinderGeometry(2.55, 2.85, 0.24, 20));
    const plinth = new THREE.Mesh(plinthGeom, pinkRoof ? pinkFrostingBankMat : royalIcingMat);
    plinth.position.y = 0.12;
    plinth.receiveShadow = true;
    house.add(plinth);

    // Cookie main body + upper gable triangle
    const bodyW = 3.8;
    const bodyH = 2.35;
    const bodyD = 3.35;
    const bodyGeom = trackGeom(new THREE.BoxGeometry(bodyW, bodyH, bodyD));
    const body = new THREE.Mesh(bodyGeom, gingerbreadWallMat);
    body.position.y = bodyH * 0.5 + 0.2;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // Extruded triangular gable walls front & back
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-bodyW * 0.5, 0);
    gableShape.lineTo(bodyW * 0.5, 0);
    gableShape.lineTo(0, 1.55);
    gableShape.closePath();
    const gableGeom = trackGeom(
      new THREE.ExtrudeGeometry(gableShape, { depth: bodyD, bevelEnabled: false })
    );
    gableGeom.translate(0, 0, -bodyD * 0.5);
    const gable = new THREE.Mesh(gableGeom, gingerbreadWallMat);
    gable.position.y = bodyH + 0.18;
    gable.castShadow = true;
    gable.receiveShadow = true;
    house.add(gable);

    // Corner candy-cane trim pillars
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const trimGeom = trackGeom(new THREE.CylinderGeometry(0.16, 0.18, bodyH + 0.15, 10));
        const trim = new THREE.Mesh(trimGeom, candyCanePoleMat);
        trim.position.set(sx * (bodyW * 0.5 + 0.04), bodyH * 0.5 + 0.22, sz * (bodyD * 0.5 + 0.04));
        trim.castShadow = true;
        house.add(trim);
      }
    }

    // Pitched roof slopes coated in thick puffy royal-icing snow (or pink glaze for corner cottages) + sprinkles
    const roofIcingMat = pinkRoof ? buttercreamPinkMat : royalIcingMat;
    const roofSlopeLen = 2.85;
    const roofSlopeAngle = Math.atan2(1.55, bodyW * 0.5);
    const roofSprinkleGeom = trackGeom(new THREE.CapsuleGeometry(0.055, 0.16, 4, 6));
    const hSprRng = makeCandyRng(Math.round((x + 50) * 11));
    for (const side of [-1, 1]) {
      const roofCookieGeom = trackGeom(new THREE.BoxGeometry(roofSlopeLen, 0.22, bodyD + 0.58));
      const roofCookie = new THREE.Mesh(roofCookieGeom, gingerbreadWallMat);
      roofCookie.position.set(side * 1.04, bodyH + 0.92, 0);
      roofCookie.rotation.z = -side * roofSlopeAngle;
      roofCookie.castShadow = true;
      house.add(roofCookie);

      const icingRoofGeom = trackGeom(new THREE.BoxGeometry(roofSlopeLen + 0.16, 0.28, bodyD + 0.72));
      const icingRoof = new THREE.Mesh(icingRoofGeom, roofIcingMat);
      icingRoof.position.set(side * 1.04, bodyH + 1.10, 0);
      icingRoof.rotation.z = -side * roofSlopeAngle;
      icingRoof.castShadow = true;
      icingRoof.receiveShadow = true;
      house.add(icingRoof);

      // Sprinkles embedded on icing roof
      for (let sp = 0; sp < 10; sp++) {
        const u = 0.18 + (sp / 10) * 0.72;
        const zOff = (hSprRng() - 0.5) * (bodyD * 0.85);
        const sMesh = new THREE.Mesh(roofSprinkleGeom, sprinkleMats[sp % sprinkleMats.length]);
        sMesh.position.set(
          side * (0.35 + u * 1.65),
          bodyH + 1.72 - u * 1.25,
          zOff
        );
        sMesh.rotation.set(hSprRng() * Math.PI, hSprRng() * Math.PI, -side * roofSlopeAngle);
        house.add(sMesh);
      }

      // Scalloped snow icing drips along roof eaves
      const eaveOrbGeom = trackGeom(new THREE.SphereGeometry(0.24, 10, 8));
      for (let e = -3; e <= 3; e++) {
        const orb = new THREE.Mesh(eaveOrbGeom, royalIcingMat);
        orb.position.set(side * (bodyW * 0.5 + 0.34), bodyH + 0.24, e * 0.48);
        house.add(orb);
      }
    }

    // Thick white icing ridge cap along top peak
    const ridgeGeom = trackGeom(new THREE.CylinderGeometry(0.26, 0.26, bodyD + 0.78, 12));
    ridgeGeom.rotateX(Math.PI / 2);
    const ridge = new THREE.Mesh(ridgeGeom, royalIcingMat);
    ridge.position.set(0, bodyH + 1.90, 0);
    house.add(ridge);

    // Colorful gumdrops decorating roof ridge
    const roofDrops = [gumdropMats.magenta, gumdropMats.orange, gumdropMats.green, gumdropMats.yellow];
    const roofDropGeom = trackGeom(createGumdropGeometry(0.18, 0.24));
    for (let i = -2; i <= 2; i++) {
      const rd = new THREE.Mesh(roofDropGeom, roofDrops[(i + 4) % roofDrops.length]);
      rd.position.set(0, bodyH + 2.06, i * 0.72);
      house.add(rd);
    }

    // Chimney with icing snow collar
    const chimGeom = trackGeom(new THREE.BoxGeometry(0.68, 1.35, 0.68));
    const chim = new THREE.Mesh(chimGeom, gingerbreadWallMat);
    chim.position.set(1.05, bodyH + 1.68, -0.75);
    chim.castShadow = true;
    house.add(chim);

    const chimCapGeom = trackGeom(new THREE.CylinderGeometry(0.46, 0.44, 0.22, 12));
    const chimCap = new THREE.Mesh(chimCapGeom, royalIcingMat);
    chimCap.position.set(1.05, bodyH + 2.38, -0.75);
    house.add(chimCap);

    // Dark Chocolate Front Door + Icing Arch Frame
    const doorFrameGeom = trackGeom(new THREE.BoxGeometry(1.08, 1.50, 0.18));
    const doorFrame = new THREE.Mesh(doorFrameGeom, royalIcingMat);
    doorFrame.position.set(0, 0.96, bodyD * 0.5 + 0.04);
    house.add(doorFrame);

    const doorGeom = trackGeom(new THREE.BoxGeometry(0.84, 1.34, 0.22));
    const door = new THREE.Mesh(doorGeom, darkChocolateMat);
    door.position.set(0, 0.90, bodyD * 0.5 + 0.06);
    house.add(door);

    const knobGeom = trackGeom(new THREE.SphereGeometry(0.11, 10, 8));
    const knob = new THREE.Mesh(knobGeom, gumdropMats.yellow);
    knob.position.set(0.24, 0.92, bodyD * 0.5 + 0.18);
    house.add(knob);

    // Warm Glowing Amber Windows
    const addGlowWindow = (wx: number, wy: number, wz: number, rotYWin: number, ww: number, wh: number) => {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, wy, wz);
      wGroup.rotation.y = rotYWin;

      const frameG = trackGeom(new THREE.BoxGeometry(ww + 0.20, wh + 0.20, 0.14));
      const frameM = new THREE.Mesh(frameG, royalIcingMat);
      wGroup.add(frameM);

      const paneG = trackGeom(new THREE.BoxGeometry(ww, wh, 0.18));
      const paneM = new THREE.Mesh(paneG, warmWindowGlowMat);
      wGroup.add(paneM);

      const mVG = trackGeom(new THREE.BoxGeometry(0.07, wh + 0.04, 0.22));
      wGroup.add(new THREE.Mesh(mVG, darkChocolateMat));
      const mHG = trackGeom(new THREE.BoxGeometry(ww + 0.04, 0.07, 0.22));
      wGroup.add(new THREE.Mesh(mHG, darkChocolateMat));

      house.add(wGroup);
    };

    addGlowWindow(-1.15, 1.35, bodyD * 0.5 + 0.05, 0, 0.64, 0.74);
    addGlowWindow(1.15, 1.35, bodyD * 0.5 + 0.05, 0, 0.64, 0.74);
    addGlowWindow(0, bodyH + 0.72, bodyD * 0.5 + 0.05, 0, 0.58, 0.58);

    addGlowWindow(-bodyW * 0.5 - 0.05, 1.42, 0.65, -Math.PI / 2, 0.76, 0.80);
    addGlowWindow(-bodyW * 0.5 - 0.05, 1.42, -0.65, -Math.PI / 2, 0.76, 0.80);
    addGlowWindow(bodyW * 0.5 + 0.05, 1.42, 0.65, Math.PI / 2, 0.76, 0.80);
    addGlowWindow(bodyW * 0.5 + 0.05, 1.42, -0.65, Math.PI / 2, 0.76, 0.80);

    group.add(house);

    if (withPointLight) {
      const hLight = new THREE.PointLight(0xffb340, 2.5, 10, 1.5);
      hLight.position.set(x, 1.5, z + 2.0);
      group.add(hLight);
    }
  };

  // Large NW and NE Gingerbread Houses closely flanking the Giant Donut Arch (zero collision across 13/15/17)
  const rearHouseX = Math.max(8.0, cols * 0.50);
  buildGingerbreadHouse(centerX - rearHouseX, -4.5, 0.38, 0.96, true, false);
  buildGingerbreadHouse(centerX + rearHouseX, -4.5, -0.38, 0.96, true, false);

  // Foreground SW and SE Pink-Frosted Sugar Cottages framing lower corners (matching Image 2!)
  buildGingerbreadHouse(-9.9, rows + 0.4, 0.56, 0.86, false, true);
  buildGingerbreadHouse(cols + 8.9, rows + 0.4, -0.56, 0.86, false, true);

  // Secondary Outer-Wing Cottages for wide 2.25:1 mobile landscape immersion
  buildGingerbreadHouse(-14.8, -4.6, 0.46, 0.94, false, false);
  buildGingerbreadHouse(cols + 13.8, -4.6, -0.46, 0.94, false, false);

  // ============================================================================
  // 5. MONUMENTAL GOURMET CUPCAKES (Large Sky-Blue Left, Royal-Purple Right + Wings)
  // ============================================================================
  const cupcakeBaseCupGeom = trackGeom(createPleatedCupGeometry(1.42, 1.98, 1.88, 22));
  const cupcakeSpongeGeom = trackGeom(new THREE.SphereGeometry(2.04, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const cupcakeCoreGeom = trackGeom(new THREE.ConeGeometry(1.80, 2.38, 20));
  const cupcakeSwirlTurns = 3.3;
  const cupcakeSwirlGeom = (() => {
    const swirlPts: THREE.Vector3[] = [];
    const steps = 64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * Math.PI * 2 * cupcakeSwirlTurns;
      const rad = THREE.MathUtils.lerp(1.72, 0.14, t);
      const py = 2.30 + t * 2.18;
      swirlPts.push(new THREE.Vector3(Math.cos(a) * rad, py, Math.sin(a) * rad));
    }
    return trackGeom(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swirlPts), 64, 0.42, 12, false));
  })();
  const cupcakeSprGeom = trackGeom(new THREE.CapsuleGeometry(0.06, 0.22, 4, 6));
  const cupcakeCherryGeom = trackGeom(new THREE.SphereGeometry(0.62, 18, 14));
  const cupcakeStemGeom = trackGeom(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 5.20, 0),
        new THREE.Vector3(0.11, 5.62, 0.05),
        new THREE.Vector3(0.34, 5.92, 0.08),
      ]),
      10,
      0.048,
      6,
      false
    )
  );

  const buildGourmetCupcake = (
    x: number,
    z: number,
    cupColor: string,
    cupStripe: string,
    frostMat: THREE.Material,
    scale: number,
    key: string
  ) => {
    const cake = new THREE.Group();
    cake.position.set(x, 0, z);
    cake.scale.setScalar(scale);

    // Fluted Pleated Paper Baking Cup
    const cupMat = makeCupcakePaperMat(cupColor, cupStripe, key);
    const cup = new THREE.Mesh(cupcakeBaseCupGeom, cupMat);
    cup.position.y = 0.94;
    cup.castShadow = true;
    cup.receiveShadow = true;
    cake.add(cup);

    // Golden Baked Sponge Muffin Collar overflowing the cup lip
    const sponge = new THREE.Mesh(cupcakeSpongeGeom, spongeCakeMat);
    sponge.position.y = 1.80;
    sponge.scale.set(1, 0.38, 1);
    sponge.castShadow = true;
    sponge.receiveShadow = true;
    cake.add(sponge);

    // Rich Smooth Buttercream Swirl Core + Chunky Helical Piped Buttercream
    const core = new THREE.Mesh(cupcakeCoreGeom, frostMat);
    core.position.y = 3.16;
    core.castShadow = true;
    cake.add(core);

    const swirl = new THREE.Mesh(cupcakeSwirlGeom, frostMat);
    swirl.castShadow = true;
    swirl.receiveShadow = true;
    cake.add(swirl);

    // Rainbow Sprinkles nested on frosting swirls
    const cRng = makeCandyRng(Math.round((x + 40) * 13 + (z + 40) * 7));
    for (let s = 0; s < 30; s++) {
      const t = 0.08 + (s / 30) * 0.72;
      const a = t * Math.PI * 2 * cupcakeSwirlTurns + cRng() * 1.4;
      const rad = THREE.MathUtils.lerp(1.80, 0.55, t) + 0.14;
      const py = 2.38 + t * 1.98;
      const sp = new THREE.Mesh(cupcakeSprGeom, sprinkleMats[s % sprinkleMats.length]);
      sp.position.set(Math.cos(a) * rad, py, Math.sin(a) * rad);
      sp.rotation.set(cRng() * Math.PI, cRng() * Math.PI, cRng() * Math.PI);
      cake.add(sp);
    }

    // Large Juicy Glossy Clearcoat Red Cherry & Curved Stem
    const cherry = new THREE.Mesh(cupcakeCherryGeom, cherryGlossMat);
    cherry.position.set(0, 4.74, 0);
    cherry.scale.set(1.06, 0.96, 1.06);
    cherry.castShadow = true;
    cake.add(cherry);

    const stem = new THREE.Mesh(cupcakeStemGeom, cherryStemMat);
    cake.add(stem);

    group.add(cake);
  };

  // Hero West Sky-Blue Cupcake & East Royal-Purple Cupcake (cleanly outside candy-cane rails!)
  buildGourmetCupcake(-7.1, centerZ - 2.8, '#0ea5e9', '#0369a1', buttercreamWhiteMat, 1.12, 'candy_v3_cup_blue');
  buildGourmetCupcake(cols + 6.1, centerZ - 2.8, '#9333ea', '#6b21a8', buttercreamWhiteMat, 1.12, 'candy_v3_cup_purple');

  // Outer-wing & rear flank cupcakes filling wide horizontal wings cleanly
  buildGourmetCupcake(-15.8, centerZ - 0.2, '#fb7185', '#be123c', buttercreamYellowMat, 1.02, 'candy_v3_cup_wing_pink');
  buildGourmetCupcake(cols + 14.8, centerZ - 0.2, '#34d399', '#047857', buttercreamPinkMat, 1.02, 'candy_v3_cup_wing_mint');
  buildGourmetCupcake(centerX - rearHouseX - 4.7, -5.4, '#f472b6', '#db2777', buttercreamWhiteMat, 0.84, 'candy_v3_cup_rear_pink');
  buildGourmetCupcake(centerX + rearHouseX + 4.7, -5.4, '#38bdf8', '#0284c7', buttercreamYellowMat, 0.84, 'candy_v3_cup_rear_blue');

  // ============================================================================
  // 6. DENSE LAYERED CHOCOLATE BAR CLIFFS & TERRACES (Continuous Left & Right Banks)
  // ============================================================================
  const buildChocolateBarBlock = (
    x: number,
    y: number,
    z: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    chocoMat: THREE.Material,
    colsSquares: number,
    rowsSquares: number
  ) => {
    const bar = new THREE.Group();
    bar.position.set(x, y, z);
    bar.rotation.set(rotX, rotY, rotZ);

    const slabW = colsSquares * 1.14 + 0.32;
    const slabD = rowsSquares * 1.14 + 0.32;
    const slabH = 0.72;

    const baseGeom = trackGeom(new THREE.BoxGeometry(slabW, slabH, slabD));
    const base = new THREE.Mesh(baseGeom, chocoMat);
    base.castShadow = true;
    base.receiveShadow = true;
    bar.add(base);

    // Raised beveled chocolate squares (frustum pyramid tiles)
    const sqGeom = trackGeom(new THREE.CylinderGeometry(0.38, 0.52, 0.25, 4));
    sqGeom.rotateY(Math.PI / 4);
    for (let cx = 0; cx < colsSquares; cx++) {
      for (let cz = 0; cz < rowsSquares; cz++) {
        const sq = new THREE.Mesh(sqGeom, chocoMat);
        sq.position.set(
          (cx - (colsSquares - 1) * 0.5) * 1.14,
          slabH * 0.5 + 0.125,
          (cz - (rowsSquares - 1) * 0.5) * 1.14
        );
        sq.castShadow = true;
        sq.receiveShadow = true;
        bar.add(sq);
      }
    }

    group.add(bar);
  };

  // Continuous multi-tiered Dark & Milk Chocolate Bar cliffs framing BOTH flanks (zero collisions!)
  // Inner & stepped midground bank (West)
  buildChocolateBarBlock(-8.0, 0.45, centerZ + 2.7, 0.12, 0.12, -0.22, darkChocolateMat, 3, 3);
  buildChocolateBarBlock(-11.7, 1.25, centerZ + 3.9, 0.10, -0.06, -0.25, milkChocolateMat, 3, 3);
  buildChocolateBarBlock(-11.4, 0.56, centerZ - 2.9, 0.08, 0.14, -0.18, darkChocolateMat, 3, 2);
  // Outer-wing chocolate cliffs (West)
  buildChocolateBarBlock(-15.2, 1.32, centerZ - 4.3, 0.10, 0.14, -0.24, milkChocolateMat, 3, 3);
  buildChocolateBarBlock(-15.5, 0.62, centerZ + 4.4, 0.12, -0.14, -0.18, darkChocolateMat, 3, 3);

  // Inner & stepped midground bank (East)
  buildChocolateBarBlock(cols + 7.0, 0.45, centerZ + 2.7, 0.12, -0.12, 0.22, darkChocolateMat, 3, 3);
  buildChocolateBarBlock(cols + 10.7, 1.25, centerZ + 3.9, 0.10, 0.06, 0.25, milkChocolateMat, 3, 3);
  buildChocolateBarBlock(cols + 10.4, 0.56, centerZ - 2.9, 0.08, -0.14, 0.18, darkChocolateMat, 3, 2);
  // Outer-wing chocolate cliffs (East)
  buildChocolateBarBlock(cols + 14.2, 1.32, centerZ - 4.3, 0.10, -0.14, 0.24, milkChocolateMat, 3, 3);
  buildChocolateBarBlock(cols + 14.5, 0.62, centerZ + 4.4, 0.12, 0.14, 0.18, darkChocolateMat, 3, 3);

  // ============================================================================
  // 7. GIANT SPIRAL SWIRL LOLLIPOPS (Bold Oversized Heads Framing Edges & Wings)
  // ============================================================================
  const discRimMatCache = new Map<number, THREE.MeshPhysicalMaterial>();
  const getDiscRimMat = (rimColor: number) => {
    let mat = discRimMatCache.get(rimColor);
    if (!mat) {
      mat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: rimColor,
          roughness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
        })
      );
      discRimMatCache.set(rimColor, mat);
    }
    return mat;
  };
  const lollipopMoundGeom = trackGeom(new THREE.SphereGeometry(0.65, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const lollipopCollarGeom = trackGeom(new THREE.TorusGeometry(0.32, 0.11, 10, 16));
  lollipopCollarGeom.rotateX(Math.PI / 2);

  const buildSwirlLollipop = (
    x: number,
    z: number,
    radius: number,
    height: number,
    colorA: string,
    colorB: string,
    rimColor: number,
    rotY: number,
    tiltZ: number,
    key: string
  ) => {
    const pop = new THREE.Group();
    pop.position.set(x, 0, z);
    pop.rotation.set(0.16, rotY, tiltZ);

    // Diagonal striped candy stem
    const stemGeom = trackGeom(new THREE.CylinderGeometry(0.24, 0.28, height, 16));
    const stem = new THREE.Mesh(stemGeom, candyCanePoleMat);
    stem.position.y = height * 0.5;
    stem.castShadow = true;
    stem.receiveShadow = true;
    pop.add(stem);

    // Sugar icing base mound anchoring stem cleanly
    const mound = new THREE.Mesh(lollipopMoundGeom, royalIcingMat);
    mound.scale.set(1.1, 0.52, 1.1);
    pop.add(mound);

    // Glossy Swirl Disc (Cylinder oriented upright with crisp spiral texture on faces)
    const swirlTex = createSpiralSwirlTexture(colorA, colorB, key);
    const discFaceMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: swirlTex,
        roughness: 0.09,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 0.72,
      })
    );
    const discRimMat = getDiscRimMat(rimColor);

    const discGeom = trackGeom(new THREE.CylinderGeometry(radius, radius, 0.56, 36));
    const disc = new THREE.Mesh(discGeom, [discRimMat, discFaceMat, discFaceMat]);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = height + radius * 0.88;
    disc.castShadow = true;
    disc.receiveShadow = true;
    pop.add(disc);

    // Beveled outer candy rim torus for volumetric rounded thickness
    const rimTorusGeom = trackGeom(new THREE.TorusGeometry(radius * 0.98, 0.20, 12, 36));
    const rimTorus = new THREE.Mesh(rimTorusGeom, discRimMat);
    rimTorus.position.y = height + radius * 0.88;
    rimTorus.castShadow = true;
    pop.add(rimTorus);

    // Glossy sugar collar knot where stick meets candy head
    const collar = new THREE.Mesh(lollipopCollarGeom, royalIcingMat);
    collar.position.y = height - 0.06;
    pop.add(collar);

    group.add(pop);
  };

  // Hero Framing Lollipops (oversized & angled right into camera view with clean stick separation!)
  // Left side: Giant Purple/White (Upper) + Mint/White (Lower) + Rose/White & Orange/Cream Outer Wings
  buildSwirlLollipop(-10.3, centerZ - 5.2, 2.70, 3.6, '#9333ea', '#ffffff', 0xa855f7, 0.26, 0.14, 'candy_v3_swirl_purple');
  buildSwirlLollipop(-5.8, rows - 0.6, 2.10, 2.5, '#2dd4bf', '#ffffff', 0x5eead4, 0.34, 0.18, 'candy_v3_swirl_mint');
  buildSwirlLollipop(-11.4, centerZ + 0.3, 2.40, 3.5, '#ec4899', '#ffffff', 0xf472b6, 0.30, 0.14, 'candy_v3_swirl_wing_pink');
  buildSwirlLollipop(-14.6, rows - 0.2, 2.05, 2.7, '#fb923c', '#fffbeb', 0xf97316, 0.28, 0.14, 'candy_v3_swirl_wing_orange');

  // Right side: Giant Gold/Orange (Upper) + Sky-Blue/White (Lower) + Lime/White & Lilac/White Outer Wings
  buildSwirlLollipop(cols + 9.3, centerZ - 5.2, 2.75, 3.6, '#facc15', '#fb923c', 0xfbbf24, -0.26, -0.14, 'candy_v3_swirl_gold');
  buildSwirlLollipop(cols + 4.8, rows - 0.6, 2.10, 2.5, '#0ea5e9', '#ffffff', 0x38bdf8, -0.34, -0.18, 'candy_v3_swirl_cyan');
  buildSwirlLollipop(cols + 10.4, centerZ + 0.3, 2.40, 3.5, '#84cc16', '#ffffff', 0xa3e635, -0.30, -0.14, 'candy_v3_swirl_wing_lime');
  buildSwirlLollipop(cols + 13.6, rows - 0.2, 2.05, 2.7, '#a855f7', '#ffffff', 0xc084fc, -0.28, -0.14, 'candy_v3_swirl_wing_lilac');

  // Rear Horizon Lollipops peeking closely behind Donut Arch & Gingerbread Houses
  buildSwirlLollipop(centerX - 5.2, -7.2, 1.55, 3.2, '#facc15', '#fffbeb', 0xfbbf24, 0.12, -0.04, 'candy_v3_swirl_yellow');
  buildSwirlLollipop(centerX + 5.2, -7.2, 1.55, 3.2, '#0284c7', '#e0f2fe', 0x38bdf8, -0.12, 0.04, 'candy_v3_swirl_blue');
  buildSwirlLollipop(centerX - rearHouseX - 2.4, -7.6, 1.75, 3.5, '#f43f5e', '#ffffff', 0xfb7185, 0.20, 0.08, 'candy_v3_swirl_red');
  buildSwirlLollipop(centerX + rearHouseX + 2.4, -7.6, 1.75, 3.5, '#ec4899', '#ffffff', 0xf472b6, -0.20, -0.08, 'candy_v3_swirl_pink');
  buildSwirlLollipop(-16.5, -7.6, 1.85, 3.8, '#38bdf8', '#ffffff', 0x7dd3fc, 0.22, 0.08, 'candy_v3_swirl_wing_rear_l');
  buildSwirlLollipop(cols + 15.5, -7.6, 1.85, 3.8, '#facc15', '#ffffff', 0xfde047, -0.22, -0.08, 'candy_v3_swirl_wing_rear_r');

  // Tall Decorative Candy Canes flanking the Donut Arch & Houses (matching Image 2 striped vertical pillars)
  const buildTallCandyCane = (x: number, z: number, height: number, hookSide: number, rotY: number) => {
    const cane = new THREE.Group();
    cane.position.set(x, 0, z);
    cane.rotation.y = rotY;

    const shaftG = trackGeom(new THREE.CylinderGeometry(0.26, 0.28, height, 14));
    const shaft = new THREE.Mesh(shaftG, candyCanePoleMat);
    shaft.position.y = height * 0.5;
    shaft.castShadow = true;
    cane.add(shaft);

    const hookG = trackGeom(new THREE.TorusGeometry(0.65, 0.26, 12, 18, Math.PI));
    const hook = new THREE.Mesh(hookG, candyCaneRailMat);
    hook.position.set(hookSide * 0.65, height, 0);
    hook.castShadow = true;
    cane.add(hook);

    const tipG = trackGeom(new THREE.SphereGeometry(0.26, 12, 10));
    const tip = new THREE.Mesh(tipG, candyCaneRailMat);
    tip.position.set(hookSide * 1.30, height, 0);
    cane.add(tip);

    group.add(cane);
  };

  buildTallCandyCane(centerX - 4.9, -6.7, 4.2, -1, 0.18);
  buildTallCandyCane(centerX + 4.9, -6.7, 4.2, 1, -0.18);
  buildTallCandyCane(centerX - rearHouseX + 2.2, -7.1, 3.8, -1, 0.35);
  buildTallCandyCane(centerX + rearHouseX - 2.2, -7.1, 3.8, 1, -0.35);
  buildTallCandyCane(-11.4, -6.9, 3.9, 1, 0.25);
  buildTallCandyCane(cols + 10.4, -6.9, 3.9, -1, -0.25);

  // ============================================================================
  // 8. SUGARED GUMDROPS, WHIPPED-CREAM KISSES, MACARONS & WING CONFECTIONS
  // ============================================================================
  const gumdropGeoStd = trackGeom(createGumdropGeometry(0.76, 1.15));
  const creamGeoStd = trackGeom(createWhippedCreamGeometry(0.68, 0.98));

  const gumdropSpots = [
    // Left side flanking path & chocolate terrace (matching Image 2, zero overlaps!)
    { x: -5.4, z: centerZ + 3.4, s: 1.04, m: gumdropMats.orange },
    { x: -5.6, z: centerZ + 4.95, s: 1.08, m: gumdropMats.purple },
    { x: -5.35, z: centerZ + 0.45, s: 0.92, m: gumdropMats.green },
    { x: -5.3, z: centerZ - 5.4, s: 0.90, m: gumdropMats.magenta },
    { x: -13.4, z: centerZ + 2.1, s: 1.18, m: gumdropMats.yellow },
    { x: -13.6, z: centerZ + 6.4, s: 1.14, m: gumdropMats.green },
    // Right side flanking path & chocolate terrace
    { x: cols + 4.4, z: centerZ + 3.4, s: 1.04, m: gumdropMats.magenta },
    { x: cols + 4.6, z: centerZ + 4.95, s: 1.08, m: gumdropMats.green },
    { x: cols + 4.35, z: centerZ + 0.45, s: 0.92, m: gumdropMats.orange },
    { x: cols + 4.3, z: centerZ - 5.4, s: 0.90, m: gumdropMats.purple },
    { x: cols + 12.4, z: centerZ + 2.1, s: 1.18, m: gumdropMats.purple },
    { x: cols + 12.6, z: centerZ + 6.4, s: 1.14, m: gumdropMats.orange },
    // Rear plaza flanking Donut Arch & Houses
    { x: centerX - 4.9, z: -5.1, s: 1.02, m: gumdropMats.green },
    { x: centerX - 5.8, z: -5.8, s: 0.86, m: gumdropMats.orange },
    { x: centerX + 4.9, z: -5.1, s: 1.02, m: gumdropMats.green },
    { x: centerX + 5.8, z: -5.8, s: 0.86, m: gumdropMats.orange },
  ];

  for (const gd of gumdropSpots) {
    const drop = new THREE.Mesh(gumdropGeoStd, gd.m);
    drop.position.set(gd.x, 0, gd.z);
    drop.scale.setScalar(gd.s);
    drop.castShadow = true;
    drop.receiveShadow = true;
    group.add(drop);
  }

  // Piped Whipped-Cream Kisses beside gumdrops, paths & outer wings
  const creamSpots = [
    { x: -5.35, z: centerZ + 1.85, s: 0.94 },
    { x: -5.2, z: centerZ + 6.4, s: 0.82 },
    { x: -9.8, z: centerZ + 6.2, s: 1.02 },
    { x: cols + 4.35, z: centerZ + 1.85, s: 0.94 },
    { x: cols + 4.2, z: centerZ + 6.4, s: 0.82 },
    { x: cols + 8.8, z: centerZ + 6.2, s: 1.02 },
    { x: centerX - 4.1, z: -3.4, s: 0.82 },
    { x: centerX + 4.1, z: -3.4, s: 0.82 },
  ];
  for (const cs of creamSpots) {
    const cream = new THREE.Mesh(creamGeoStd, buttercreamWhiteMat);
    cream.position.set(cs.x, 0, cs.z);
    cream.scale.setScalar(cs.s);
    cream.castShadow = true;
    cream.receiveShadow = true;
    group.add(cream);
  }

  // Giant Pastel Macarons stacked/tilted in outer wings & corners
  const macaronShellGeom = trackGeom(new THREE.CylinderGeometry(0.75, 0.80, 0.28, 18));
  const macaronFillGeom = trackGeom(new THREE.CylinderGeometry(0.70, 0.70, 0.22, 18));
  const macaronSpots = [
    { x: -12.6, z: centerZ - 6.8, mat: buttercreamPinkMat, s: 1.15 },
    { x: cols + 11.6, z: centerZ - 6.8, mat: buttercreamYellowMat, s: 1.15 },
    { x: -13.6, z: rows + 2.2, mat: gumdropMats.green, s: 1.18 },
    { x: cols + 12.6, z: rows + 2.2, mat: buttercreamPinkMat, s: 1.18 },
  ];
  for (const mc of macaronSpots) {
    const mGroup = new THREE.Group();
    mGroup.position.set(mc.x, 0.08, mc.z);
    mGroup.scale.setScalar(mc.s);
    const bot = new THREE.Mesh(macaronShellGeom, mc.mat);
    bot.position.y = 0.14;
    bot.castShadow = true;
    const fill = new THREE.Mesh(macaronFillGeom, royalIcingMat);
    fill.position.y = 0.38;
    const top = new THREE.Mesh(macaronShellGeom, mc.mat);
    top.position.y = 0.62;
    top.castShadow = true;
    mGroup.add(bot, fill, top);
    group.add(mGroup);
  }

  // Soft cotton-candy clouds & floating sunlit sugar clouds on horizon
  const cloudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff5f9,
      roughness: 0.88,
      metalness: 0,
      emissive: 0xfbcfe8,
      emissiveIntensity: 0.14,
    })
  );
  const cloudGeo = trackGeom(new THREE.SphereGeometry(1, 14, 10));
  const cloudClusters = [
    { x: centerX - 17, y: 6.4, z: -12.5, s: 1.6 },
    { x: centerX - 5, y: 7.2, z: -13.5, s: 1.8 },
    { x: centerX + 7, y: 6.8, z: -13.0, s: 1.7 },
    { x: centerX + 18, y: 6.2, z: -12.0, s: 1.5 },
  ];
  const driftingClouds: Array<{ mesh: THREE.Object3D; baseX: number; phase: number }> = [];
  cloudClusters.forEach((cc, idx) => {
    const cGrp = new THREE.Group();
    cGrp.position.set(cc.x, cc.y, cc.z);
    for (let k = -1; k <= 1; k++) {
      const puff = new THREE.Mesh(cloudGeo, cloudMat);
      const rScale = k === 0 ? cc.s : cc.s * 0.72;
      puff.position.set(k * cc.s * 0.95, k === 0 ? 0.25 : -0.08, 0);
      puff.scale.set(rScale * 1.35, rScale * 0.82, rScale * 0.9);
      cGrp.add(puff);
    }
    animatedObjects.add(cGrp);
    driftingClouds.push({ mesh: cGrp, baseX: cc.x, phase: idx * 1.6 });
    group.add(cGrp);
  });

  // Pastel Sky Horizon Backdrop behind the Candy Kingdom
  const candySkyTex = getCandyTex(
    1024,
    384,
    (ctx, w, h) => {
      const rng = makeCandyRng(9022);
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(0.50, '#fce7f3');
      g.addColorStop(1, '#f49ac4');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 20; i++) {
        const cx = rng() * w;
        const cy = h * (0.26 + rng() * 0.42);
        const r = 36 + rng() * 64;
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        cg.addColorStop(0, 'rgba(255, 250, 245, 0.72)');
        cg.addColorStop(1, 'rgba(255, 250, 245, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'candy_v3_sky_grad',
    true
  );
  candySkyTex.wrapS = THREE.ClampToEdgeWrapping;
  candySkyTex.wrapT = THREE.ClampToEdgeWrapping;

  const candySkyGeom = trackGeom(new THREE.PlaneGeometry(160, 40));
  const candySkyMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: candySkyTex,
      fog: false,
      depthWrite: false,
    })
  );
  const candySky = new THREE.Mesh(candySkyGeom, candySkyMat);
  candySky.position.set(centerX, 8.5, -24.0);
  group.add(candySky);

  // Merge static non-animated geometry by material for rock-solid 60 FPS draw-call efficiency
  mergeStaticGroupMeshes(group, animatedObjects, geometries);

  return {
    group,
    update: (_deltaTime: number, time: number) => {
      for (let i = 0; i < driftingClouds.length; i++) {
        const dc = driftingClouds[i];
        dc.mesh.position.x = dc.baseX + Math.sin(time * 0.14 + dc.phase) * 0.65;
      }
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
