import * as THREE from 'three';
import { CHARACTER_BOMB_COLORS } from '../../game/constants';
import { CharacterId } from '../../game/types';
import {
  makeTexRng,
  createCachedTexture,
  createCachedNormalTexture,
} from './textureCache';

/**
 * 6. Bomb Gloss Specular Texture (Authentic SNES Arcade High-Gloss Finish)
 */
export function getBombSurfaceTexture(): THREE.CanvasTexture {
  return createCachedTexture('bomb_surface_solid_hd', 256, 256, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.35, h * 0.35, 10, w * 0.5, h * 0.5, w * 0.55);
    grad.addColorStop(0, '#2e2e36');
    grad.addColorStop(0.55, '#1e1e24');
    grad.addColorStop(1, '#121217');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle specular curvature catchlight without any star emblem
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(w * 0.35, h * 0.25, w * 0.22, h * 0.09, -Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();
  });
}

export type BombTextureKey = CharacterId | 'default';

const BOMB_HEX_TO_CHAR = new Map<string, CharacterId>(
  (Object.entries(CHARACTER_BOMB_COLORS) as Array<[CharacterId, string]>).map(([id, hex]) => [
    hex.toLowerCase(),
    id,
  ])
);

export function resolveCharacterBombId(charOrColor?: string): BombTextureKey {
  if (!charOrColor) return 'default';
  const norm = charOrColor.trim().toLowerCase();
  if (norm in CHARACTER_BOMB_COLORS) return norm as CharacterId;
  const byHex = BOMB_HEX_TO_CHAR.get(norm);
  if (byHex) return byHex;
  return 'default';
}

export interface BombTextureBundle {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

const CHARACTER_BOMB_PALETTES: Record<
  BombTextureKey,
  { c1: string; c2: string; band: string; accent: string; glow: string }
> = {
  vektor: { c1: '#3b82f6', c2: '#1e3a8a', band: '#f8fafc', accent: '#38bdf8', glow: '#00f0ff' },
  bastion: { c1: '#362621', c2: '#170e0b', band: '#451a03', accent: '#f97316', glow: '#ff7b00' },
  sprout: { c1: '#22c55e', c2: '#14532d', band: '#dcfce7', accent: '#86efac', glow: '#4ade80' },
  prism: { c1: '#9333ea', c2: '#3b0764', band: '#facc15', accent: '#e879f9', glow: '#67e8f9' },
  fuse: { c1: '#27272a', c2: '#09090b', band: '#f59e0b', accent: '#fbbf24', glow: '#ff8c00' },
  aegis: { c1: '#f8fafc', c2: '#0f766e', band: '#14b8a6', accent: '#facc15', glow: '#2dd4bf' },
  hopper: { c1: '#facc15', c2: '#a16207', band: '#1e293b', accent: '#fef08a', glow: '#fde047' },
  echo: { c1: '#0c4a6e', c2: '#082f49', band: '#00d2ff', accent: '#7dd3fc', glow: '#38bdf8' },
  clamp: { c1: '#d97706', c2: '#78350f', band: '#451a03', accent: '#fde68a', glow: '#f59e0b' },
  nova: { c1: '#ef4444', c2: '#7f1d1d', band: '#fbbf24', accent: '#fde047', glow: '#ff5500' },
  default: { c1: '#334155', c2: '#0f172a', band: '#475569', accent: '#94a3b8', glow: '#f59e0b' },
};

function drawBombSeamRivets(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  y: number,
  count: number,
  color: string,
  radius: number
) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const rx = ((i + 0.5) / count) * w;
    ctx.beginPath();
    ctx.arc(rx, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * High-Definition Character-Specific PBR Bomb Textures (Albedo + Normal + Emissive)
 * Equirectangular sphere UV layout (equator around y = 0.5*h, 4 quadrants around x).
 */
export function getCharacterBombTextures(charOrColor?: string): BombTextureBundle {
  const key = resolveCharacterBombId(charOrColor);
  const pal = CHARACTER_BOMB_PALETTES[key];

  const map = createCachedTexture(
    `char_bomb_albedo_v2_${key}`,
    512,
    512,
    (ctx, w, h) => {
      const rng = makeTexRng(4201 + key.charCodeAt(0) * 97 + (key.charCodeAt(1) || 0) * 31);

      // 1. Spherical gradient shading (rich top-to-bottom material depth)
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, pal.c1);
      bg.addColorStop(0.5, pal.c1);
      bg.addColorStop(1, pal.c2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle brushed metallic / mineral grain
      for (let i = 0; i < 420; i++) {
        const gx = rng() * w;
        const gy = rng() * h;
        const len = 10 + rng() * 34;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(gx, gy, len, 1.5);
      }

      // 2. Character-tailored hull plating & motif
      if (key === 'bastion') {
        // Dark obsidian plates with jagged magma veins and forged bronze belt
        const hash = (ix: number, iy: number) => {
          const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
          return n - Math.floor(n);
        };
        const img = ctx.getImageData(0, 0, w, h);
        const d = img.data;
        for (let py = 0; py < h; py++) {
          const v = py / h;
          const eqDist = Math.abs(v - 0.5);
          for (let px = 0; px < w; px++) {
            const u = px / w;
            const warpX = Math.sin(v * Math.PI * 4) * 0.25 + Math.cos(u * Math.PI * 6) * 0.15;
            const warpY = Math.cos(u * Math.PI * 4) * 0.22;
            const gx = (u * 6 + warpX);
            const gy = (v * 5 + warpY);
            const ix = Math.floor(gx);
            const iy = Math.floor(gy);
            let d1 = 99, d2 = 99;
            for (let oy = -1; oy <= 1; oy++) {
              for (let ox = -1; ox <= 1; ox++) {
                const cx = ((ix + ox) % 6 + 6) % 6;
                const cy = ((iy + oy) % 5 + 5) % 5;
                const jx = ix + ox + 0.2 + hash(cx, cy) * 0.6;
                const jy = iy + oy + 0.2 + hash(cy + 13, cx + 7) * 0.6;
                const dist = Math.hypot(gx - jx, gy - jy);
                if (dist < d1) { d2 = d1; d1 = dist; } else if (dist < d2) { d2 = dist; }
              }
            }
            const crack = d2 - d1;
            const seamHeat = Math.max(0, 1.0 - eqDist / 0.045);
            const rockHeat = Math.max(0, 1.0 - crack / 0.13);
            const heat = Math.min(1, Math.max(seamHeat * 0.95, rockHeat));
            const idx = (py * w + px) * 4;
            if (heat > 0.15) {
              const t = (heat - 0.15) / 0.85;
              d[idx] = Math.round(45 + t * 210);
              d[idx + 1] = Math.round(18 + t * t * 185);
              d[idx + 2] = Math.round(8 + t * t * t * 90);
            } else {
              const shade = 0.72 + (hash(px * 0.12, py * 0.12) - 0.5) * 0.25;
              d[idx] = Math.round(44 * shade);
              d[idx + 1] = Math.round(31 * shade);
              d[idx + 2] = Math.round(28 * shade);
            }
          }
        }
        ctx.putImageData(img, 0, 0);
      } else if (key === 'vektor') {
        // Aerodynamic carbon weave top/bottom + crisp white racing belt + cyan chevrons
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        for (let y = 0; y < h; y += 16) {
          for (let x = ((y / 16) % 2) * 8; x < w; x += 16) {
            ctx.fillRect(x, y, 7, 7);
          }
        }
        ctx.fillStyle = pal.band;
        ctx.fillRect(0, h * 0.44, w, h * 0.12);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(0, h * 0.47, w, h * 0.06);
        for (let c = 0; c < 4; c++) {
          const cx = ((c + 0.5) / 4) * w;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(cx - 26, h * 0.30);
          ctx.lineTo(cx, h * 0.22);
          ctx.lineTo(cx + 26, h * 0.30);
          ctx.lineTo(cx + 14, h * 0.30);
          ctx.lineTo(cx, h * 0.25);
          ctx.lineTo(cx - 14, h * 0.30);
          ctx.closePath();
          ctx.fill();
        }
      } else if (key === 'sprout') {
        // Botanical spore-pod armor with leaf rib arcs & glowing lime pores
        ctx.strokeStyle = 'rgba(20, 83, 45, 0.65)';
        ctx.lineWidth = 6;
        for (let q = 0; q < 4; q++) {
          const qx = ((q + 0.5) / 4) * w;
          ctx.beginPath();
          ctx.moveTo(qx, h * 0.14);
          ctx.lineTo(qx, h * 0.86);
          ctx.stroke();
          for (let v = -2; v <= 2; v++) {
            const vy = h * 0.5 + v * 52;
            ctx.beginPath();
            ctx.moveTo(qx, vy);
            ctx.quadraticCurveTo(qx + 32, vy - 18, qx + 54, vy - 30);
            ctx.moveTo(qx, vy);
            ctx.quadraticCurveTo(qx - 32, vy - 18, qx - 54, vy - 30);
            ctx.stroke();
          }
        }
        ctx.fillStyle = pal.glow;
        for (let i = 0; i < 28; i++) {
          ctx.beginPath();
          ctx.arc(rng() * w, h * 0.2 + rng() * h * 0.6, 4 + rng() * 5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (key === 'prism') {
        // Faceted amethyst crystal lattice & golden ribs
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 8; c++) {
            const x0 = (c / 8) * w;
            const y0 = (r / 6) * h;
            const fw = w / 8;
            const fh = h / 6;
            ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(232, 121, 249, 0.24)' : 'rgba(59, 7, 100, 0.35)';
            ctx.beginPath();
            ctx.moveTo(x0, y0 + fh * 0.5);
            ctx.lineTo(x0 + fw * 0.5, y0);
            ctx.lineTo(x0 + fw, y0 + fh * 0.5);
            ctx.lineTo(x0 + fw * 0.5, y0 + fh);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }
        ctx.fillStyle = pal.band;
        ctx.fillRect(0, h * 0.475, w, h * 0.05);
      } else if (key === 'fuse') {
        // Industrial charcoal demolition shell + hazard chevron belt + digital timer ticks
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, h * 0.42, w, h * 0.16);
        ctx.fillStyle = pal.band;
        for (let x = -32; x < w + 32; x += 40) {
          ctx.beginPath();
          ctx.moveTo(x, h * 0.42);
          ctx.lineTo(x + 20, h * 0.42);
          ctx.lineTo(x + 36, h * 0.58);
          ctx.lineTo(x + 16, h * 0.58);
          ctx.closePath();
          ctx.fill();
        }
        // glowing capacitor ticks
        ctx.fillStyle = pal.glow;
        for (let i = 0; i < 16; i++) {
          ctx.fillRect((i / 16) * w + 6, h * 0.31, 18, 10);
        }
      } else if (key === 'aegis') {
        // White & teal paladin armor plates + gold filigree crest
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(0, h * 0.38, w, h * 0.24);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(0, h * 0.37, w, 6);
        ctx.fillRect(0, h * 0.61, w, 6);
        for (let q = 0; q < 4; q++) {
          const cx = ((q + 0.5) / 4) * w;
          ctx.fillStyle = '#2dd4bf';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(cx, h * 0.32);
          ctx.lineTo(cx + 28, h * 0.44);
          ctx.lineTo(cx + 20, h * 0.64);
          ctx.lineTo(cx, h * 0.72);
          ctx.lineTo(cx - 20, h * 0.64);
          ctx.lineTo(cx - 28, h * 0.44);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (key === 'hopper') {
        // High-vis yellow kinetic honeycomb & dark spring band
        ctx.strokeStyle = 'rgba(113, 63, 18, 0.35)';
        ctx.lineWidth = 3;
        for (let y = 32; y < h - 32; y += 36) {
          for (let x = 16; x < w; x += 42) {
            const ox = x + ((Math.round(y / 36) % 2) * 21);
            ctx.beginPath();
            for (let a = 0; a < 6; a++) {
              const ang = (a * Math.PI) / 3;
              const px = ox + Math.cos(ang) * 14;
              const py = y + Math.sin(ang) * 14;
              if (a === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.fillStyle = pal.band;
        ctx.fillRect(0, h * 0.45, w, h * 0.10);
        ctx.fillStyle = pal.glow;
        ctx.fillRect(0, h * 0.485, w, h * 0.03);
      } else if (key === 'echo') {
        // Acoustic radar concentric rings & glowing cyan soundwaves
        ctx.fillStyle = '#075985';
        ctx.fillRect(0, h * 0.44, w, h * 0.12);
        for (let q = 0; q < 4; q++) {
          const cx = ((q + 0.5) / 4) * w;
          for (let r = 18; r <= 54; r += 16) {
            ctx.strokeStyle = r === 18 ? '#e0f2fe' : '#00d2ff';
            ctx.lineWidth = r === 18 ? 4 : 2.5;
            ctx.beginPath();
            ctx.arc(cx, h * 0.5, r, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (key === 'clamp') {
        // Steampunk riveted bronze boiler plates & welded dark iron straps
        ctx.fillStyle = '#451a03';
        ctx.fillRect(0, h * 0.44, w, h * 0.12);
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 5;
        for (let q = 0; q < 4; q++) {
          const x = (q / 4) * w;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        drawBombSeamRivets(ctx, w, h, h * 0.41, 16, '#fef3c7', 4.5);
        drawBombSeamRivets(ctx, w, h, h * 0.59, 16, '#fef3c7', 4.5);
      } else if (key === 'nova') {
        // Crimson & gold solar containment rings + blazing star cores
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(0, h * 0.43, w, h * 0.14);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(0, h * 0.45, w, 6);
        ctx.fillRect(0, h * 0.54, w, 6);
        for (let q = 0; q < 4; q++) {
          const cx = ((q + 0.5) / 4) * w;
          const sg = ctx.createRadialGradient(cx, h * 0.5, 4, cx, h * 0.5, 44);
          sg.addColorStop(0, '#ffffff');
          sg.addColorStop(0.35, '#fde047');
          sg.addColorStop(0.75, '#f97316');
          sg.addColorStop(1, 'rgba(220,38,38,0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(cx, h * 0.5, 44, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Classic gunmetal cast-iron shell with machined equator seam & subtle rivets
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, h * 0.47, w, h * 0.06);
        drawBombSeamRivets(ctx, w, h, h * 0.44, 16, '#94a3b8', 3.5);
        drawBombSeamRivets(ctx, w, h, h * 0.56, 16, '#94a3b8', 3.5);
      }

      // 3. Universal machined panel seams + top specular sheen for spherical readability
      if (key !== 'bastion') {
        ctx.strokeStyle = 'rgba(5, 8, 18, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.25); ctx.lineTo(w, h * 0.25);
        ctx.moveTo(0, h * 0.75); ctx.lineTo(w, h * 0.75);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, h * 0.25 + 3); ctx.lineTo(w, h * 0.25 + 3);
        ctx.moveTo(0, h * 0.75 - 3); ctx.lineTo(w, h * 0.75 - 3);
        ctx.stroke();
      }
    },
    true
  );

  const normalMap = createCachedNormalTexture(
    `char_bomb_norm_v2_${key}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a6a6a6';
      ctx.fillRect(0, 0, w, h);

      // Equator seam groove + raised collar belt
      ctx.fillStyle = '#d8d8d8';
      ctx.fillRect(0, h * 0.44, w, h * 0.12);
      ctx.fillStyle = '#383838';
      ctx.fillRect(0, h * 0.49, w, h * 0.02);

      // Quarter panel seams
      ctx.strokeStyle = '#363636';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.25); ctx.lineTo(w, h * 0.25);
      ctx.moveTo(0, h * 0.75); ctx.lineTo(w, h * 0.75);
      for (let q = 0; q < 4; q++) {
        ctx.moveTo((q / 4) * w, 0); ctx.lineTo((q / 4) * w, h);
      }
      ctx.stroke();

      if (key === 'bastion') {
        // Rough Voronoi basalt fissures carved deep into heightmap
        const rng = makeTexRng(9091);
        for (let i = 0; i < 65; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#d2d2d2' : '#707070';
          ctx.beginPath();
          ctx.arc(rng() * w, rng() * h, 4 + rng() * 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = '#181818';
        ctx.lineWidth = 5;
        for (let c = 0; c < 12; c++) {
          const sx = rng() * w;
          const sy = rng() * h;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (rng() - 0.5) * 70, sy + (rng() - 0.5) * 70);
          ctx.stroke();
        }
      } else if (key === 'prism') {
        for (let r = 0; r < 6; r++) {
          for (let c = 0; c < 8; c++) {
            const x0 = (c / 8) * w;
            const y0 = (r / 6) * h;
            const fw = w / 8;
            const fh = h / 6;
            ctx.fillStyle = (r + c) % 2 === 0 ? '#e6e6e6' : '#808080';
            ctx.beginPath();
            ctx.moveTo(x0, y0 + fh * 0.5);
            ctx.lineTo(x0 + fw * 0.5, y0);
            ctx.lineTo(x0 + fw, y0 + fh * 0.5);
            ctx.lineTo(x0 + fw * 0.5, y0 + fh);
            ctx.closePath();
            ctx.fill();
          }
        }
      } else {
        // Raised rivets along seam belts
        drawBombSeamRivets(ctx, w, h, h * 0.42, 16, '#f2f2f2', 3.5);
        drawBombSeamRivets(ctx, w, h, h * 0.58, 16, '#f2f2f2', 3.5);
      }
    },
    2.4,
    true
  );

  const hasGlow =
    key === 'bastion' ||
    key === 'vektor' ||
    key === 'sprout' ||
    key === 'prism' ||
    key === 'fuse' ||
    key === 'echo' ||
    key === 'nova';

  const emissiveMap = hasGlow
    ? createCachedTexture(
        `char_bomb_emissive_v2_${key}`,
        256,
        256,
        (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          if (key === 'bastion') {
            ctx.fillStyle = '#ff6a00';
            ctx.fillRect(0, h * 0.47, w, h * 0.06);
            ctx.fillStyle = '#fde047';
            ctx.fillRect(0, h * 0.49, w, h * 0.02);
          } else if (key === 'vektor') {
            ctx.fillStyle = '#00f0ff';
            ctx.fillRect(0, h * 0.48, w, h * 0.04);
          } else if (key === 'sprout') {
            const rng = makeTexRng(4201 + key.charCodeAt(0) * 97 + key.charCodeAt(1) * 31);
            // Skip albedo grain RNG consumption by using consistent deterministic spore positions
            ctx.fillStyle = '#4ade80';
            for (let i = 0; i < 16; i++) {
              ctx.beginPath();
              ctx.arc(((i + 0.5) / 16) * w, h * (0.28 + (i % 3) * 0.22), 4, 0, Math.PI * 2);
              ctx.fill();
            }
            void rng;
          } else if (key === 'prism') {
            ctx.strokeStyle = '#67e8f9';
            ctx.lineWidth = 3;
            ctx.strokeRect(0, h * 0.475, w, h * 0.05);
          } else if (key === 'fuse') {
            ctx.fillStyle = '#ff8c00';
            for (let i = 0; i < 16; i++) {
              ctx.fillRect((i / 16) * w + 3, h * 0.31, 9, 5);
            }
          } else if (key === 'echo') {
            for (let q = 0; q < 4; q++) {
              const cx = ((q + 0.5) / 4) * w;
              ctx.strokeStyle = '#00d2ff';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.arc(cx, h * 0.5, 14, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (key === 'nova') {
            for (let q = 0; q < 4; q++) {
              const cx = ((q + 0.5) / 4) * w;
              const sg = ctx.createRadialGradient(cx, h * 0.5, 2, cx, h * 0.5, 22);
              sg.addColorStop(0, '#fffbeb');
              sg.addColorStop(0.5, '#f97316');
              sg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = sg;
              ctx.beginPath();
              ctx.arc(cx, h * 0.5, 22, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        },
        true
      )
    : undefined;

  return { map, normalMap, emissiveMap };
}

/**
 * Realistic Volcano Cone Slope Textures (Basalt rock ridges, ash strata & molten lava rivulets)
 */
export function getVolcanoBombTextures(): BombTextureBundle {
  const size = 256;
  const buildSlopeField = () => {
    const hash = (ix: number, iy: number) => {
      const n = Math.sin(ix * 127.1 + iy * 311.7 + 19.3) * 43758.5453;
      return n - Math.floor(n);
    };
    const noise = (x: number, y: number, pxPeriod: number) => {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const fx = x - ix;
      const fy = y - iy;
      const ux = fx * fx * (3 - 2 * fx);
      const uy = fy * fy * (3 - 2 * fy);
      const wx0 = ((ix % pxPeriod) + pxPeriod) % pxPeriod;
      const wx1 = (((ix + 1) % pxPeriod) + pxPeriod) % pxPeriod;
      const a = hash(wx0, iy);
      const b = hash(wx1, iy);
      const c = hash(wx0, iy + 1);
      const d = hash(wx1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
    const lavaArr = new Float32Array(size * size);
    const heightArr = new Float32Array(size * size);

    // 7 main radial lava gullies meandering down from crater (v=0) to base (v=1)
    for (let py = 0; py < size; py++) {
      const v = py / size; // 0 = top crater rim, 1 = volcano foot
      for (let px = 0; px < size; px++) {
        const u = px / size;
        const n1 = noise(u * 8, v * 6, 8);
        const n2 = noise(u * 18, v * 14, 18);
        const strata = Math.sin(v * Math.PI * 12 + n1 * 2.2) * 0.5 + 0.5;

        // Fluted volcanic ridges (radial flutes around cone)
        const ridgeWave = Math.sin((u * 7 + n1 * 0.45) * Math.PI * 2);
        const gullyMask = Math.max(0, -ridgeWave); // troughs between ridges

        // Lava spills from crater top (v < 0.25) and runs down gullies with branching cracks
        const meander = u + (n1 - 0.5) * 0.075 + (n2 - 0.5) * 0.025;
        const gullyWave = Math.abs(((meander * 5) % 1 + 1) % 1 - 0.5) * 2;
        const channelWidth = 0.22 * (1.0 - v * 0.55);
        const streamLava = Math.max(0, 1.0 - gullyWave / Math.max(0.06, channelWidth)) * (1.0 - v * 0.42);
        const rimOverflow = Math.max(0, 1.0 - v / 0.22) * (0.55 + n2 * 0.45);
        const fissureBranches =
          gullyMask > 0.45 && n2 > 0.68 ? (n2 - 0.68) * 2.1 * (1.0 - v * 0.5) : 0;

        const lava = Math.min(1.0, Math.max(streamLava, rimOverflow * 0.9, fissureBranches));
        const rockHeight =
          0.38 +
          Math.max(0, ridgeWave) * 0.34 +
          strata * 0.14 +
          n2 * 0.18 -
          lava * 0.32;

        const idx = py * size + px;
        lavaArr[idx] = lava;
        heightArr[idx] = Math.max(0.02, Math.min(1.0, rockHeight));
      }
    }
    return { lavaArr, heightArr };
  };

  const field = buildSlopeField();

  const map = createCachedTexture(
    'volcano_bomb_albedo_v2',
    256,
    256,
    (ctx, w, h) => {
      const img = ctx.createImageData(size, size);
      const d = img.data;
      for (let py = 0; py < size; py++) {
        const v = py / size;
        for (let px = 0; px < size; px++) {
          const i = py * size + px;
          const lava = field.lavaArr[i];
          const hv = field.heightArr[i];
          // Stratified volcanic basalt + warm mineral ash near base, scorched obsidian near crater
          const ashMix = Math.max(0, v - 0.45) * 0.4;
          const baseR = 32 + hv * 42 + ashMix * 26;
          const baseG = 22 + hv * 26 + ashMix * 18;
          const baseB = 19 + hv * 20 + ashMix * 14;

          if (lava <= 0.08) {
            d[i * 4] = Math.round(baseR);
            d[i * 4 + 1] = Math.round(baseG);
            d[i * 4 + 2] = Math.round(baseB);
            d[i * 4 + 3] = 255;
          } else {
            const t = (lava - 0.08) / 0.92;
            const mr = 140 + t * 115;
            const mg = 24 + t * t * 195;
            const mb = 6 + t * t * t * 120;
            const mix = Math.min(1.0, t * 1.3);
            d[i * 4] = Math.round(baseR * (1 - mix) + mr * mix);
            d[i * 4 + 1] = Math.round(baseG * (1 - mix) + mg * mix);
            d[i * 4 + 2] = Math.round(baseB * (1 - mix) + mb * mix);
            d[i * 4 + 3] = 255;
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      if (w !== size || h !== size) ctx.drawImage(ctx.canvas, 0, 0, w, h);
    },
    true
  );

  const normalMap = createCachedNormalTexture(
    'volcano_bomb_norm_v2',
    256,
    256,
    (ctx) => {
      const img = ctx.createImageData(size, size);
      const d = img.data;
      for (let i = 0; i < size * size; i++) {
        const val = Math.round(field.heightArr[i] * 255);
        d[i * 4] = val;
        d[i * 4 + 1] = val;
        d[i * 4 + 2] = val;
        d[i * 4 + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    },
    3.6,
    true
  );

  const emissiveMap = createCachedTexture(
    'volcano_bomb_emissive_v2',
    256,
    256,
    (ctx) => {
      const img = ctx.createImageData(size, size);
      const d = img.data;
      for (let i = 0; i < size * size; i++) {
        const lava = field.lavaArr[i];
        if (lava <= 0.12) {
          d[i * 4] = 0;
          d[i * 4 + 1] = 0;
          d[i * 4 + 2] = 0;
          d[i * 4 + 3] = 255;
        } else {
          const t = (lava - 0.12) / 0.88;
          d[i * 4] = Math.min(255, Math.round(Math.pow(t, 0.7) * 260));
          d[i * 4 + 1] = Math.min(255, Math.round(Math.pow(t, 1.3) * 215));
          d[i * 4 + 2] = Math.min(255, Math.round(Math.pow(t, 2.2) * 140));
          d[i * 4 + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    true
  );

  return { map, normalMap, emissiveMap };
}

/**
 * Fuse Shock Bomb High-Voltage Capacitor PBR Textures
 */
export function getShockBombTextures(): BombTextureBundle {
  const map = createCachedTexture(
    'shock_bomb_albedo_v2',
    256,
    256,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0ea5e9');
      grad.addColorStop(0.5, '#0284c7');
      grad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, h * 0.44, w, h * 0.12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, h * 0.47, w, h * 0.06);

      // Glowing arc zigzags around equator
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y = h * 0.5 + (x % 32 === 0 ? -9 : 9);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      drawBombSeamRivets(ctx, w, h, h * 0.40, 12, '#7dd3fc', 3);
      drawBombSeamRivets(ctx, w, h, h * 0.60, 12, '#7dd3fc', 3);
    },
    true
  );

  const normalMap = createCachedNormalTexture(
    'shock_bomb_norm_v2',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#a0a0a0';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d0d0d0';
      ctx.fillRect(0, h * 0.44, w, h * 0.12);
      ctx.fillStyle = '#383838';
      ctx.fillRect(0, h * 0.49, w, h * 0.02);
      drawBombSeamRivets(ctx, w, h, h * 0.40, 12, '#f0f0f0', 3.2);
      drawBombSeamRivets(ctx, w, h, h * 0.60, 12, '#f0f0f0', 3.2);
    },
    2.4,
    true
  );

  const emissiveMap = createCachedTexture(
    'shock_bomb_emissive_v2',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(0, h * 0.47, w, h * 0.06);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const y = h * 0.5 + (x % 32 === 0 ? -9 : 9);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    },
    true
  );

  return { map, normalMap, emissiveMap };
}

/**
 * Sprout Mine Soil Mound & Botanical Leaf Textures
 */
export function getSproutTurfTextures(): BombTextureBundle {
  const map = createCachedTexture(
    'sprout_turf_albedo_v2',
    256,
    256,
    (ctx, w, h) => {
      const rng = makeTexRng(3319);
      ctx.fillStyle = '#3a2214';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 480; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 1.5 + rng() * 4.5;
        ctx.fillStyle = i % 5 === 0 ? '#166534' : i % 2 === 0 ? '#4e2f1d' : '#24140a';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    true
  );

  const normalMap = createCachedNormalTexture(
    'sprout_turf_norm_v2',
    256,
    256,
    (ctx, w, h) => {
      const rng = makeTexRng(3320);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#c8c8c8' : '#424242';
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 2 + rng() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    2.6,
    true
  );

  return { map, normalMap };
}

export function getSproutLeafTexture(): THREE.CanvasTexture {
  return createCachedTexture('sprout_leaf_vein_v2', 128, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#86efac');
    g.addColorStop(0.5, '#22c55e');
    g.addColorStop(1, '#15803d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#dcfce7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();

    ctx.lineWidth = 2;
    for (let y = 18; y < h - 10; y += 22) {
      ctx.beginPath();
      ctx.moveTo(w / 2, y);
      ctx.lineTo(14, y - 14);
      ctx.moveTo(w / 2, y);
      ctx.lineTo(w - 14, y - 14);
      ctx.stroke();
    }
  });
}

export function getRubberBombNormalTexture(): THREE.CanvasTexture {
  return createCachedNormalTexture(
    'rubber_bomb_norm_v2',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#909090';
      ctx.fillRect(0, 0, w, h);
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#dcdcdc';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.35);
      ctx.quadraticCurveTo(w * 0.5, h * 0.42, w, h * 0.35);
      ctx.moveTo(0, h * 0.65);
      ctx.quadraticCurveTo(w * 0.5, h * 0.58, w, h * 0.65);
      ctx.stroke();
    },
    2.0,
    true
  );
}

/**
 * 7. Arcade Power-Up Token Texture (Bomb, Fire, Skate, Heart, etc.)
 */
export function getPowerUpIconTexture(type: string): THREE.CanvasTexture {
  return createCachedTexture(`powerup_${type}`, 256, 256, (ctx, w, h) => {
    // Background gradient circle
    let colA = '#f59e0b';
    let colB = '#b45309';

    if (type === 'fire_up' || type === 'full_fire') {
      colA = '#ef4444';
      colB = '#991b1b';
    } else if (type === 'speed_up') {
      colA = '#3b82f6';
      colB = '#1d4ed8';
    } else if (type === 'heart') {
      colA = '#ec4899';
      colB = '#be185d';
    } else if (type === 'bomb_kick') {
      colA = '#10b981';
      colB = '#047857';
    } else if (type === 'remote_bomb') {
      colA = '#8b5cf6';
      colB = '#6d28d9';
    } else if (type === 'pierce_bomb') {
      colA = '#0284c7';
      colB = '#0369a1';
    } else if (type === 'vest') {
      colA = '#eab308';
      colB = '#ca8a04';
    } else if (type === 'skull') {
      colA = '#64748b';
      colB = '#334155';
    }

    const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, 120);
    grad.addColorStop(0, colA);
    grad.addColorStop(1, colB);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 115, 0, Math.PI * 2);
    ctx.fill();

    // Crisp gold rim
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 12;
    ctx.stroke();

    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 3;
    ctx.stroke();

    const cx = w / 2;
    const cy = h / 2;

    // Vector Drawings for all MechaBombers items
    if (type === 'bomb_up') {
      // Classic Black Bomb with shiny highlight & red flame fuse
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(cx, cy + 10, 48, 0, Math.PI * 2);
      ctx.fill();

      // Shiny curved reflection
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx - 16, cy - 6, 14, 8, -Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();

      // Collar
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 14, cy - 46, 28, 14);

      // Fuse and spark
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 46);
      ctx.quadraticCurveTo(cx + 20, cy - 65, cx + 12, cy - 80);
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx + 12, cy - 80, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx + 12, cy - 80, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'fire_up') {
      // Fiery explosion flame
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 65);
      ctx.bezierCurveTo(cx + 50, cy - 30, cx + 55, cy + 30, cx, cy + 60);
      ctx.bezierCurveTo(cx - 55, cy + 30, cx - 50, cy - 30, cx, cy - 65);
      ctx.fill();

      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 40);
      ctx.bezierCurveTo(cx + 32, cy - 15, cx + 35, cy + 25, cx, cy + 46);
      ctx.bezierCurveTo(cx - 35, cy + 25, cx - 32, cy - 15, cx, cy - 40);
      ctx.fill();
    } else if (type === 'full_fire') {
      // Golden Crown with raging sunfire
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx, cy, 52, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ea580c';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MAX', cx, cy - 2);

      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 22px monospace';
      ctx.fillText('FIRE', cx, cy + 28);
    } else if (type === 'speed_up') {
      // Roller Skate with wings
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cx - 40, cy - 25, 65, 40, 10);
      ctx.fill();
      ctx.fillRect(cx + 10, cy - 35, 25, 45);

      // Red Skate Accent
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 40, cy + 5, 75, 10);

      // Wheels
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx - 25, cy + 32, 14, 0, Math.PI * 2);
      ctx.arc(cx + 20, cy + 32, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx - 25, cy + 32, 6, 0, Math.PI * 2);
      ctx.arc(cx + 20, cy + 32, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'bomb_kick') {
      // Kick boot kicking bomb
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - 35, cy - 35);
      ctx.lineTo(cx - 10, cy - 35);
      ctx.lineTo(cx - 10, cy + 5);
      ctx.lineTo(cx + 35, cy + 5);
      ctx.lineTo(cx + 35, cy + 32);
      ctx.lineTo(cx - 35, cy + 32);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#10b981';
      ctx.fillRect(cx - 35, cy + 18, 70, 14);

      // Speed kick lines
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 42, cy - 10);
      ctx.lineTo(cx + 62, cy - 2);
      ctx.moveTo(cx + 40, cy + 15);
      ctx.lineTo(cx + 64, cy + 22);
      ctx.stroke();
    } else if (type === 'heart') {
      // Glossy pink/red heart shield
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 45);
      ctx.bezierCurveTo(cx - 55, cy + 10, cx - 60, cy - 45, cx - 24, cy - 45);
      ctx.bezierCurveTo(cx - 5, cy - 45, cx, cy - 25, cx, cy - 20);
      ctx.bezierCurveTo(cx, cy - 25, cx + 5, cy - 45, cx + 24, cy - 45);
      ctx.bezierCurveTo(cx + 60, cy - 45, cx + 55, cy + 10, cx, cy + 45);
      ctx.fill();

      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 38);
      ctx.bezierCurveTo(cx - 45, cy + 8, cx - 50, cy - 36, cx - 20, cy - 36);
      ctx.bezierCurveTo(cx - 4, cy - 36, cx, cy - 18, cx, cy - 14);
      ctx.bezierCurveTo(cx, cy - 18, cx + 4, cy - 36, cx + 20, cy - 36);
      ctx.bezierCurveTo(cx + 50, cy - 36, cx + 45, cy + 8, cx, cy + 38);
      ctx.fill();
    } else if (type === 'punch') {
      // Boxing punch glove
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx - 10, cy, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 10, cy + 15, 45, 30);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx + 15, cy + 25, 18, 22);
    } else if (type === 'bomb_throw') {
      // Power throw glove
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UP', cx, cy);
    } else if (type === 'remote_bomb') {
      // Remote control detonator
      ctx.fillStyle = '#ffffff';
      ctx.roundRect(cx - 26, cy - 20, 52, 65, 8);
      ctx.fill();
      // Antenna
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 20);
      ctx.lineTo(cx, cy - 60);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy - 60, 8, 0, Math.PI * 2);
      ctx.fill();
      // Detonator button
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 16, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'pierce_bomb') {
      // Spike / Pierce Bomb
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, Math.PI * 2);
      ctx.fill();
      // Sharp spikes
      ctx.fillStyle = '#f8fafc';
      for (let s = 0; s < 6; s++) {
        const ang = (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang - 0.2) * 36, cy + Math.sin(ang - 0.2) * 36);
        ctx.lineTo(cx + Math.cos(ang) * 58, cy + Math.sin(ang) * 58);
        ctx.lineTo(cx + Math.cos(ang + 0.2) * 36, cy + Math.sin(ang + 0.2) * 36);
        ctx.fill();
      }
    } else if (type === 'vest') {
      // Golden Knight Armor Shield
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(cx - 38, cy - 40);
      ctx.lineTo(cx + 38, cy - 40);
      ctx.lineTo(cx + 38, cy + 10);
      ctx.lineTo(cx, cy + 50);
      ctx.lineTo(cx - 38, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.font = 'bold 36px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', cx, cy - 4);
    } else if (type === 'skull') {
      // Grinning cartoon curse skull
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 20, cy + 15, 40, 24);
      // Dark hollow eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(cx - 15, cy - 10, 12, 0, Math.PI * 2);
      ctx.arc(cx + 15, cy - 10, 12, 0, Math.PI * 2);
      ctx.fill();
      // Teeth lines
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 15);
      ctx.lineTo(cx - 10, cy + 39);
      ctx.moveTo(cx, cy + 15);
      ctx.lineTo(cx, cy + 39);
      ctx.moveTo(cx + 10, cy + 15);
      ctx.lineTo(cx + 10, cy + 39);
      ctx.stroke();
    } else if (type === 'rubber_bomb') {
      // Bouncy Emerald Jelly Rubber Bomb
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 42, 36, 0, 0, Math.PI * 2);
      ctx.fill();

      // Translucent jelly luster & gloss sheen
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6, 32, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - 14, cy - 14, 12, 6, -Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();

      // Brass fuse cap
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - 10, cy - 38, 20, 10);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 50px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', cx, cy);
    }
  });
}

/**
 * 8. LUMINOUS VOLUMETRIC EXPLOSION & FLAME TEXTURES
 */
export function getCartoonFlameTexture(): THREE.CanvasTexture {
  return createCachedTexture('cartoon_fire_flame_v2', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = makeTexRng(5512);

    // Soft radiant outer heat bloom
    const outerBloom = ctx.createRadialGradient(w * 0.5, h * 0.60, 20, w * 0.5, h * 0.55, w * 0.46);
    outerBloom.addColorStop(0, 'rgba(251, 146, 60, 0.62)');
    outerBloom.addColorStop(0.55, 'rgba(220, 38, 38, 0.34)');
    outerBloom.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = outerBloom;
    ctx.fillRect(0, 0, w, h);

    // Outer deep ruby/scarlet plasma silhouette with soft gradient
    const gOuter = ctx.createLinearGradient(0, h * 0.04, 0, h * 0.96);
    gOuter.addColorStop(0, '#fb923c');
    gOuter.addColorStop(0.45, '#ef4444');
    gOuter.addColorStop(1, '#991b1b');
    ctx.fillStyle = gOuter;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.05);
    ctx.bezierCurveTo(w * 0.64, h * 0.14, w * 0.72, h * 0.25, w * 0.66, h * 0.36);
    ctx.bezierCurveTo(w * 0.85, h * 0.40, w * 0.92, h * 0.56, w * 0.84, h * 0.72);
    ctx.bezierCurveTo(w * 0.82, h * 0.86, w * 0.70, h * 0.94, w * 0.5, h * 0.95);
    ctx.bezierCurveTo(w * 0.30, h * 0.94, w * 0.18, h * 0.86, w * 0.16, h * 0.72);
    ctx.bezierCurveTo(w * 0.08, h * 0.56, w * 0.15, h * 0.40, w * 0.34, h * 0.36);
    ctx.bezierCurveTo(w * 0.28, h * 0.25, w * 0.36, h * 0.14, w * 0.5, h * 0.05);
    ctx.closePath();
    ctx.fill();

    // Swirling molten amber/orange flame tongues
    const gMid = ctx.createRadialGradient(w * 0.5, h * 0.64, 14, w * 0.5, h * 0.52, w * 0.36);
    gMid.addColorStop(0, '#fef08a');
    gMid.addColorStop(0.55, '#fb923c');
    gMid.addColorStop(1, '#ea580c');
    ctx.fillStyle = gMid;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.15);
    ctx.bezierCurveTo(w * 0.61, h * 0.24, w * 0.66, h * 0.35, w * 0.62, h * 0.44);
    ctx.bezierCurveTo(w * 0.76, h * 0.48, w * 0.80, h * 0.62, w * 0.72, h * 0.76);
    ctx.bezierCurveTo(w * 0.66, h * 0.86, w * 0.58, h * 0.90, w * 0.5, h * 0.90);
    ctx.bezierCurveTo(w * 0.42, h * 0.90, w * 0.34, h * 0.86, w * 0.28, h * 0.76);
    ctx.bezierCurveTo(w * 0.20, h * 0.62, w * 0.24, h * 0.48, w * 0.38, h * 0.44);
    ctx.bezierCurveTo(w * 0.34, h * 0.35, w * 0.39, h * 0.24, w * 0.5, h * 0.15);
    ctx.closePath();
    ctx.fill();

    // Incandescent gold-white inner core plasma
    const gCore = ctx.createRadialGradient(w * 0.5, h * 0.65, 8, w * 0.5, h * 0.60, w * 0.22);
    gCore.addColorStop(0, '#ffffff');
    gCore.addColorStop(0.45, '#fef9c3');
    gCore.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = gCore;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.62, w * 0.22, h * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Luminous rising plasma filaments & floating glowing sparks
    for (let i = 0; i < 22; i++) {
      const sx = w * (0.20 + rng() * 0.60);
      const sy = h * (0.06 + rng() * 0.62);
      const sr = 3 + rng() * 7;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 2.2);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.4, '#fde047');
      sg.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * 9. Billowing Volumetric Fire Puff Texture
 */
export function getCartoonFirePuffTexture(): THREE.CanvasTexture {
  return createCachedTexture('cartoon_fire_puff_v2', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = makeTexRng(7712);

    // Soft outer fiery smoke halo
    const baseHalo = ctx.createRadialGradient(w * 0.5, h * 0.5, 24, w * 0.5, h * 0.5, w * 0.48);
    baseHalo.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    baseHalo.addColorStop(0.35, 'rgba(249, 115, 22, 0.85)');
    baseHalo.addColorStop(0.7, 'rgba(185, 28, 28, 0.55)');
    baseHalo.addColorStop(1, 'rgba(69, 10, 10, 0)');
    ctx.fillStyle = baseHalo;
    ctx.fillRect(0, 0, w, h);

    // Overlapping billowing volumetric plasma clouds
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + rng() * 0.4;
      const dist = (0.08 + rng() * 0.22) * w;
      const px = w * 0.5 + Math.cos(ang) * dist;
      const py = h * 0.5 + Math.sin(ang) * dist;
      const pr = (0.14 + rng() * 0.14) * w;
      const g = ctx.createRadialGradient(px, py, pr * 0.1, px, py, pr);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(254, 240, 138, 0.78)' : 'rgba(251, 146, 60, 0.72)');
      g.addColorStop(0.6, 'rgba(220, 38, 38, 0.42)');
      g.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Incandescent flash nucleus
    const core = ctx.createRadialGradient(w * 0.5, h * 0.48, 4, w * 0.5, h * 0.48, w * 0.24);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.45, 'rgba(254, 249, 195, 0.85)');
    core.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.48, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * 10. Expanding Luminous Blast Ground Shockwave Ring Texture
 */
export function getCartoonShockwaveRingTexture(): THREE.CanvasTexture {
  return createCachedTexture('cartoon_shockwave_ring_v2', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Multi-layered plasma shockwave ring with crisp hot corona
    const rad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 244);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    rad.addColorStop(0.24, 'rgba(254, 240, 138, 0.82)');
    rad.addColorStop(0.48, 'rgba(249, 115, 22, 0.65)');
    rad.addColorStop(0.68, 'rgba(251, 191, 36, 0.88)');
    rad.addColorStop(0.78, 'rgba(239, 68, 68, 0.72)');
    rad.addColorStop(0.90, 'rgba(185, 28, 28, 0.25)');
    rad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, 244, 0, Math.PI * 2);
    ctx.fill();

    // Radial supersonic plasma streaks
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 36; i++) {
      const ang = (i * Math.PI * 2) / 36;
      const rIn = 115 + (i % 3) * 14;
      const rOut = 215 + (i % 2) * 28;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 251, 235, 0.75)' : 'rgba(251, 146, 60, 0.65)';
      ctx.lineWidth = i % 2 === 0 ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
      ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
      ctx.stroke();
    }
    ctx.restore();
  });
}

/**
 * Neutral / Warm Luminance Plasma Turbulence Stream Texture for 3D Flame Meshes
 * Tinted dynamically by each character/ability colorTheme in flameModels.ts.
 */
export function getFlamePlasmaStreamTexture(): THREE.CanvasTexture {
  return createCachedTexture(
    'flame_plasma_stream_v2',
    256,
    256,
    (ctx, w, h) => {
      const hash = (ix: number, iy: number) => {
        const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
        return n - Math.floor(n);
      };
      const noise = (x: number, y: number, period: number) => {
        const ix = Math.floor(x);
        const iy = Math.floor(y);
        const fx = x - ix;
        const fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const wrap = (v: number) => ((v % period) + period) % period;
        const a = hash(wrap(ix), wrap(iy));
        const b = hash(wrap(ix + 1), wrap(iy));
        const c = hash(wrap(ix), wrap(iy + 1));
        const d = hash(wrap(ix + 1), wrap(iy + 1));
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
      };

      const img = ctx.createImageData(w, h);
      const d = img.data;
      for (let py = 0; py < h; py++) {
        const v = py / h;
        for (let px = 0; px < w; px++) {
          const u = px / w;
          const n =
            noise(u * 6, v * 3, 6) * 0.52 +
            noise(u * 12 + 0.3, v * 6, 12) * 0.30 +
            noise(u * 24, v * 12, 24) * 0.18;
          const streak = Math.pow(n, 0.82);
          const lum = Math.min(255, 195 + Math.round(streak * 60));
          const idx = (py * w + px) * 4;
          d[idx] = lum;
          d[idx + 1] = lum;
          d[idx + 2] = lum;
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    },
    true
  );
}

/**
 * Luminous Neutral Ground Shockwave Texture (Tinted by explosion colorTheme)
 */
export function getExplosionFloorShockwaveTexture(): THREE.CanvasTexture {
  return createCachedTexture('explosion_floor_shockwave_v1', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 124);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.28, 'rgba(255, 255, 255, 0.72)');
    g.addColorStop(0.56, 'rgba(255, 255, 255, 0.22)');
    g.addColorStop(0.76, 'rgba(255, 255, 255, 0.75)');
    g.addColorStop(0.88, 'rgba(255, 255, 255, 0.28)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
      ctx.lineTo(Math.cos(a) * (102 + (i % 3) * 8), Math.sin(a) * (102 + (i % 3) * 8));
      ctx.stroke();
    }
    ctx.restore();
  });
}

/**
 * Neutral Billowing Flame Plume Billboard Texture (Additive glow tongues tinted per theme)
 */
export function getExplosionPlumeBillboardTexture(): THREE.CanvasTexture {
  return createCachedTexture('explosion_plume_billboard_v2', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.58, 8, w * 0.5, h * 0.52, w * 0.46);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.32, 'rgba(255, 255, 255, 0.82)');
    g.addColorStop(0.65, 'rgba(255, 255, 255, 0.35)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.06);
    ctx.bezierCurveTo(w * 0.74, h * 0.24, w * 0.90, h * 0.56, w * 0.72, h * 0.84);
    ctx.bezierCurveTo(w * 0.60, h * 0.96, w * 0.40, h * 0.96, w * 0.28, h * 0.84);
    ctx.bezierCurveTo(w * 0.10, h * 0.56, w * 0.26, h * 0.24, w * 0.5, h * 0.06);
    ctx.closePath();
    ctx.fill();

    // Inner bright flame wisps
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 6; i++) {
      const ox = (i - 2.5) * 18;
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + ox, h * (0.48 + (i % 2) * 0.10), 14, 48, ox * 0.008, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * Soft Volumetric Smoke Puff & Death Flash Textures for ParticleSystem
 */
export function getSmokePuffSoftTexture(): THREE.CanvasTexture {
  return createCachedTexture('particle_smoke_puff_soft_v1', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.42, h * 0.38, 6, w * 0.5, h * 0.5, w * 0.48);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#e2e8f0');
    g.addColorStop(1, '#94a3b8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function getDeathFlashStarTexture(): THREE.CanvasTexture {
  return createCachedTexture('particle_death_flash_v1', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#fef08a');
    g.addColorStop(1, '#f97316');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * 10.5 SB2 Style Center Explosion Texture (Centro da explosão)
 */
export function getSB2CenterCrossTexture(): THREE.CanvasTexture {
  return createCachedTexture('sb2_flame_center_cross_v3', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const beamHalf = 92;

    const paintConduit = (horiz: boolean) => {
      const grad = horiz
        ? ctx.createLinearGradient(0, cy - beamHalf, 0, cy + beamHalf)
        : ctx.createLinearGradient(cx - beamHalf, 0, cx + beamHalf, 0);
      grad.addColorStop(0, 'rgba(185, 28, 28, 0.92)');
      grad.addColorStop(0.18, '#ef4444');
      grad.addColorStop(0.32, '#f97316');
      grad.addColorStop(0.44, '#fde047');
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(0.56, '#fde047');
      grad.addColorStop(0.68, '#f97316');
      grad.addColorStop(0.82, '#ef4444');
      grad.addColorStop(1, 'rgba(185, 28, 28, 0.92)');
      ctx.fillStyle = grad;
      if (horiz) ctx.fillRect(0, cy - beamHalf, w, beamHalf * 2);
      else ctx.fillRect(cx - beamHalf, 0, beamHalf * 2, h);
    };

    paintConduit(true);
    paintConduit(false);

    // Central plasma nexus burst
    const coreGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 190);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.28, '#fef08a');
    coreGrad.addColorStop(0.56, '#f97316');
    coreGrad.addColorStop(0.85, 'rgba(220, 38, 38, 0.85)');
    coreGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 190, 0, Math.PI * 2);
    ctx.fill();

    // 8 radiant flare spikes
    ctx.fillStyle = 'rgba(255, 251, 235, 0.72)';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165);
      ctx.lineTo(cx + Math.cos(a + 0.16) * 48, cy + Math.sin(a + 0.16) * 48);
      ctx.lineTo(cx + Math.cos(a - 0.16) * 48, cy + Math.sin(a - 0.16) * 48);
      ctx.closePath();
      ctx.fill();
    }
  });
}

/**
 * Backward compatibility alias for center flame texture
 */
export function getSB2FlameTexture(isCenter: boolean = false): THREE.CanvasTexture {
  if (isCenter) return getSB2CenterCrossTexture();
  return getSB2TrailTexture();
}

/**
 * 10.6 SB2 Style Fire Trail Texture (Rastro de chama)
 */
export function getSB2TrailTexture(): THREE.CanvasTexture {
  return createCachedTexture('sb2_fire_trail_v3', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cy = h / 2;
    const beamHalf = 92;

    const grad = ctx.createLinearGradient(0, cy - beamHalf - 16, 0, cy + beamHalf + 16);
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(0.14, '#dc2626');
    grad.addColorStop(0.28, '#f97316');
    grad.addColorStop(0.42, '#fde047');
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.58, '#fde047');
    grad.addColorStop(0.72, '#f97316');
    grad.addColorStop(0.86, '#dc2626');
    grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, cy - beamHalf - 16, w, (beamHalf + 16) * 2);

    // Luminous turbulent filaments
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 5;
    for (let f = -1; f <= 1; f++) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 24) {
        const y = cy + f * 26 + Math.sin((x / w) * Math.PI * 6 + f * 1.4) * 10;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
}

/**
 * 10.7 SB2 Style Tip Texture (Ponta de chama)
 */
export function getSB2TipTexture(): THREE.CanvasTexture {
  return createCachedTexture('sb2_fire_tip_v3', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cy = h / 2;
    const beamHalf = 92;

    const grad = ctx.createRadialGradient(220, cy, 18, 250, cy, 250);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, '#fef08a');
    grad.addColorStop(0.62, '#f97316');
    grad.addColorStop(0.88, '#dc2626');
    grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf);
    ctx.bezierCurveTo(130, cy - 135, 280, cy - 115, 410, cy - 68);
    ctx.bezierCurveTo(475, cy - 40, 498, cy - 18, 498, cy);
    ctx.bezierCurveTo(498, cy + 18, 475, cy + 40, 410, cy + 68);
    ctx.bezierCurveTo(280, cy + 115, 130, cy + 135, 0, cy + beamHalf);
    ctx.closePath();
    ctx.fill();

    // Seam-matched base profile at x=0
    const seamGrad = ctx.createLinearGradient(0, cy - beamHalf, 0, cy + beamHalf);
    seamGrad.addColorStop(0, '#dc2626');
    seamGrad.addColorStop(0.25, '#f97316');
    seamGrad.addColorStop(0.42, '#fde047');
    seamGrad.addColorStop(0.5, '#ffffff');
    seamGrad.addColorStop(0.58, '#fde047');
    seamGrad.addColorStop(0.75, '#f97316');
    seamGrad.addColorStop(1, '#dc2626');
    ctx.fillStyle = seamGrad;
    ctx.fillRect(0, cy - beamHalf, 12, beamHalf * 2);
  });
}

/**
 * High-Definition Sci-Fi Robotic Egg Texture:
 * Segmented titanium armor plating, glowing cyan/amber circuitry conduits,
 * microchip nodes, industrial hazard accents, and mechanical seams.
 */
export function getRoboticEggTexture(): THREE.CanvasTexture {
  return createCachedTexture('robotic_egg_texture', 512, 512, (ctx, w, h) => {
    // 1. Brushed titanium alloy base gradient
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#475569');
    baseGrad.addColorStop(0.25, '#94a3b8');
    baseGrad.addColorStop(0.5, '#cbd5e1');
    baseGrad.addColorStop(0.75, '#64748b');
    baseGrad.addColorStop(1, '#334155');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Micro brushed metal grain
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let i = 0; i < 400; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      ctx.fillRect(rx, ry, Math.random() * 40 + 10, 1.5);
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let i = 0; i < 300; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      ctx.fillRect(rx, ry, Math.random() * 30 + 10, 1.5);
    }

    // 2. Heavy mechanical hull panel seams (carved dark channels with bevel highlights)
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    // Horizontal equator seam
    ctx.moveTo(0, h * 0.48); ctx.lineTo(w, h * 0.48);
    ctx.moveTo(0, h * 0.52); ctx.lineTo(w, h * 0.52);
    // Vertical longitudinal panel divisions
    ctx.moveTo(w * 0.25, 0); ctx.lineTo(w * 0.25, h);
    ctx.moveTo(w * 0.50, 0); ctx.lineTo(w * 0.50, h);
    ctx.moveTo(w * 0.75, 0); ctx.lineTo(w * 0.75, h);
    // Angular interlocking plates
    ctx.moveTo(w * 0.12, h * 0.25); ctx.lineTo(w * 0.38, h * 0.25); ctx.lineTo(w * 0.45, h * 0.38);
    ctx.moveTo(w * 0.62, h * 0.25); ctx.lineTo(w * 0.88, h * 0.25);
    ctx.moveTo(w * 0.12, h * 0.75); ctx.lineTo(w * 0.38, h * 0.75);
    ctx.moveTo(w * 0.62, h * 0.75); ctx.lineTo(w * 0.88, h * 0.75);
    ctx.stroke();

    // Seam highlights
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.47); ctx.lineTo(w, h * 0.47);
    ctx.moveTo(0, h * 0.53); ctx.lineTo(w, h * 0.53);
    ctx.moveTo(w * 0.26, 0); ctx.lineTo(w * 0.26, h);
    ctx.moveTo(w * 0.51, 0); ctx.lineTo(w * 0.51, h);
    ctx.moveTo(w * 0.76, 0); ctx.lineTo(w * 0.76, h);
    ctx.stroke();

    // 3. Glowing neon cyan energy conduits / circuit tracks (halo pass + crisp core, zero shadowBlur overhead)
    const traceCyanCircuits = () => {
      ctx.beginPath();
      // Upper quadrant circuits
      ctx.moveTo(w * 0.08, h * 0.15); ctx.lineTo(w * 0.18, h * 0.15); ctx.lineTo(w * 0.22, h * 0.35);
      ctx.moveTo(w * 0.32, h * 0.10); ctx.lineTo(w * 0.42, h * 0.18); ctx.lineTo(w * 0.42, h * 0.42);
      ctx.moveTo(w * 0.58, h * 0.42); ctx.lineTo(w * 0.58, h * 0.18); ctx.lineTo(w * 0.68, h * 0.10);
      ctx.moveTo(w * 0.78, h * 0.35); ctx.lineTo(w * 0.82, h * 0.15); ctx.lineTo(w * 0.92, h * 0.15);
      // Lower quadrant circuits
      ctx.moveTo(w * 0.08, h * 0.85); ctx.lineTo(w * 0.20, h * 0.85); ctx.lineTo(w * 0.22, h * 0.60);
      ctx.moveTo(w * 0.35, h * 0.58); ctx.lineTo(w * 0.35, h * 0.82); ctx.lineTo(w * 0.45, h * 0.90);
      ctx.moveTo(w * 0.65, h * 0.58); ctx.lineTo(w * 0.65, h * 0.82); ctx.lineTo(w * 0.55, h * 0.90);
      ctx.moveTo(w * 0.78, h * 0.60); ctx.lineTo(w * 0.80, h * 0.85); ctx.lineTo(w * 0.92, h * 0.85);
    };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.28)';
    traceCyanCircuits();
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#38bdf8';
    traceCyanCircuits();
    ctx.stroke();

    // Circuit solder nodes / terminals (glowing cyan dots)
    const nodes = [
      [w * 0.08, h * 0.15], [w * 0.22, h * 0.35], [w * 0.32, h * 0.10], [w * 0.42, h * 0.42],
      [w * 0.58, h * 0.42], [w * 0.68, h * 0.10], [w * 0.92, h * 0.15], [w * 0.08, h * 0.85],
      [w * 0.22, h * 0.60], [w * 0.45, h * 0.90], [w * 0.55, h * 0.90], [w * 0.92, h * 0.85],
    ];
    for (const [nx, ny] of nodes) {
      ctx.fillStyle = 'rgba(0, 240, 255, 0.32)';
      ctx.beginPath();
      ctx.arc(nx, ny, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(nx, ny, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Secondary Amber Power Cores
    const traceAmberCores = () => {
      ctx.beginPath();
      ctx.moveTo(w * 0.28, h * 0.48); ctx.lineTo(w * 0.34, h * 0.48);
      ctx.moveTo(w * 0.66, h * 0.48); ctx.lineTo(w * 0.72, h * 0.48);
    };
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 8;
    traceAmberCores();
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    traceAmberCores();
    ctx.stroke();
    ctx.restore();

    // 4. Industrial caution chevrons on equator band
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, h * 0.485, w, h * 0.03);
    ctx.fillStyle = '#f59e0b';
    for (let c = 0; c < w; c += 24) {
      ctx.beginPath();
      ctx.moveTo(c, h * 0.485);
      ctx.lineTo(c + 10, h * 0.485);
      ctx.lineTo(c + 18, h * 0.515);
      ctx.lineTo(c + 8, h * 0.515);
      ctx.closePath();
      ctx.fill();
    }

    // 5. High-tech stencil typography & logos
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('CYBER-EGG // MK-4', w * 0.28, h * 0.38);
    ctx.font = 'bold 11px monospace';
    ctx.fillText('SN: 884-BIOMECH', w * 0.28, h * 0.42);

    ctx.fillText('BIO-CONTAINMENT', w * 0.55, h * 0.68);
    ctx.font = '9px monospace';
    ctx.fillText('PRESSURE SEAL: 100%', w * 0.55, h * 0.72);

    // Hex-bolt fasteners along panel edges
    ctx.fillStyle = '#1e293b';
    for (let y = 30; y < h - 30; y += 45) {
      for (const x of [w * 0.25 - 10, w * 0.25 + 10, w * 0.50 - 10, w * 0.50 + 10, w * 0.75 - 10, w * 0.75 + 10]) {
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(x - 1, y - 1, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
      }
    }
  });
}

/**
 * Seamless Cellular Magma Field Generator (Shared by Diffuse, Emissive & Normal maps)
 */
function buildMagmaFieldData(size: number) {
  const rng = makeTexRng(77419);
  const gridN = 6;
  const cells: Array<{ x: number; y: number }> = [];
  for (let gy = 0; gy < gridN; gy++) {
    for (let gx = 0; gx < gridN; gx++) {
      cells.push({
        x: gx + 0.15 + rng() * 0.7,
        y: gy + 0.15 + rng() * 0.7,
      });
    }
  }

  const hash = (ix: number, iy: number) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const noise = (x: number, y: number, period: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const wrap = (v: number) => ((v % period) + period) % period;
    const a = hash(wrap(ix), wrap(iy));
    const b = hash(wrap(ix + 1), wrap(iy));
    const c = hash(wrap(ix), wrap(iy + 1));
    const d = hash(wrap(ix + 1), wrap(iy + 1));
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const fbm = (u: number, v: number) =>
    noise(u * 4, v * 4, 4) * 0.55 +
    noise(u * 8, v * 8, 8) * 0.30 +
    noise(u * 16, v * 16, 16) * 0.15;

  const heatArr = new Float32Array(size * size);
  const crustArr = new Float32Array(size * size);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      // Domain-warped organic coordinates
      const wx = u * gridN + (fbm(u + 0.13, v + 0.41) - 0.5) * 1.15;
      const wy = v * gridN + (fbm(u + 0.67, v + 0.19) - 0.5) * 1.15;

      const baseCellX = Math.floor(wx);
      const baseCellY = Math.floor(wy);

      let d1 = 99;
      let d2 = 99;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const cx = ((baseCellX + ox) % gridN + gridN) % gridN;
          const cy = ((baseCellY + oy) % gridN + gridN) % gridN;
          const pt = cells[cy * gridN + cx];
          const pxCell = baseCellX + ox + (pt.x - cx);
          const pyCell = baseCellY + oy + (pt.y - cy);
          const dist = Math.hypot(wx - pxCell, wy - pyCell);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      // Edge ridge between plates = incandescent lava cracks; interior = cooling basalt crust
      const crackDist = d2 - d1;
      const swirl = fbm(u * 1.5 + 0.3, v * 1.5 + 0.7);
      const fine = noise(u * 24, v * 24, 24);

      const crackHeat = Math.max(0, 1.0 - crackDist / 0.24);
      const innerMagma = Math.max(0, swirl - 0.42) * 1.45;
      const totalHeat = Math.min(1.0, Math.max(crackHeat, innerMagma * 0.85) + fine * 0.08);
      const isCrust = crackDist > 0.145 && swirl < 0.64 ? Math.min(1.0, (crackDist - 0.145) / 0.10) : 0.0;

      const idx = py * size + px;
      heatArr[idx] = totalHeat;
      crustArr[idx] = isCrust;
    }
  }
  return { heatArr, crustArr };
}

let cachedMagmaData: { size: number; heatArr: Float32Array; crustArr: Float32Array } | null = null;
function getMagmaField() {
  if (!cachedMagmaData) {
    const size = 256;
    const { heatArr, crustArr } = buildMagmaFieldData(size);
    cachedMagmaData = { size, heatArr, crustArr };
  }
  return cachedMagmaData;
}

/**
 * Realistic Volcanic Magma / Lava Texture (Used by both Bastion & Volcano Eruptions)
 */
export function getLavaFlowTexture(): THREE.CanvasTexture {
  return createCachedTexture('lava_photoreal_crackle_v5', 512, 512, (ctx, w, h) => {
    const { size, heatArr, crustArr } = getMagmaField();
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const octx = off.getContext('2d')!;
    const img = octx.createImageData(size, size);
    const data = img.data;

    for (let i = 0; i < size * size; i++) {
      const heat = heatArr[i];
      const crust = crustArr[i];

      // Molten magma ramp: deep crimson -> blazing orange -> golden amber -> white-hot
      let mr = 0;
      let mg = 0;
      let mb = 0;
      if (heat < 0.32) {
        const t = heat / 0.32;
        mr = 95 + t * 135;
        mg = 10 + t * 26;
        mb = 4;
      } else if (heat < 0.64) {
        const t = (heat - 0.32) / 0.32;
        mr = 230 + t * 25;
        mg = 36 + t * 94;
        mb = 4 + t * 14;
      } else if (heat < 0.86) {
        const t = (heat - 0.64) / 0.22;
        mr = 255;
        mg = 130 + t * 92;
        mb = 18 + t * 72;
      } else {
        const t = (heat - 0.86) / 0.14;
        mr = 255;
        mg = 222 + t * 30;
        mb = 90 + t * 130;
      }

      // Dark rough basaltic/obsidian crust plates floating in the molten stream
      const cr = 28 + (i % 7) * 2;
      const cg = 16 + (i % 5) * 2;
      const cb = 12;

      const mix = 1.0 - crust * 0.92;
      data[i * 4] = Math.round(cr * (1 - mix) + mr * mix);
      data[i * 4 + 1] = Math.round(cg * (1 - mix) + mg * mix);
      data[i * 4 + 2] = Math.round(cb * (1 - mix) + mb * mix);
      data[i * 4 + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, 0, 0, w, h);

    // Extra fine glowing micro-sparks & crust fracture details at 512px
    const rng = makeTexRng(77420);
    for (let i = 0; i < 160; i++) {
      const sx = rng() * w;
      const sy = rng() * h;
      const r = 1 + rng() * 2.5;
      ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 244, 179, 0.65)' : 'rgba(255, 115, 20, 0.55)';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, true);
}

/**
 * Matching Emissive Glow Map for Molten Lava (Hot fissures glow vividly, cooling crust stays dark)
 */
export function getLavaFlowEmissiveTexture(): THREE.CanvasTexture {
  return createCachedTexture('lava_photoreal_emissive_v5', 256, 256, (ctx, w, h) => {
    const { size, heatArr, crustArr } = getMagmaField();
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let i = 0; i < size * size; i++) {
      const glow = Math.max(0, heatArr[i] * (1.0 - crustArr[i] * 0.96));
      const r = Math.min(255, Math.round(glow * 285));
      const g = Math.min(255, Math.round(Math.pow(glow, 1.35) * 210));
      const b = Math.min(255, Math.round(Math.pow(glow, 2.2) * 140));
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (w !== size || h !== size) {
      ctx.drawImage(ctx.canvas, 0, 0, w, h);
    }
  }, true);
}

/**
 * Matching Normal Map for Cooling Basalt Crust vs Recessed Molten Lava Channels
 */
export function getLavaFlowNormalTexture(): THREE.CanvasTexture {
  return createCachedNormalTexture('lava_photoreal_norm_v5', 256, 256, (ctx) => {
    const { size, crustArr, heatArr } = getMagmaField();
    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let i = 0; i < size * size; i++) {
      const heightVal = Math.round(64 + crustArr[i] * 175 + (1 - heatArr[i]) * 16);
      data[i * 4] = heightVal;
      data[i * 4 + 1] = heightVal;
      data[i * 4 + 2] = heightVal;
      data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 2.4, true);
}

/**
 * High-Definition Rubber / Jelly Bomb Texture:
 * Glossy emerald gelatin with bubbly depth, specular curves, and bouncy rubber banding.
 */
export function getRubberBombTexture(): THREE.CanvasTexture {
  return createCachedTexture('rubber_bomb_texture', 512, 512, (ctx, w, h) => {
    // 1. Emerald green jelly gradient
    const jellyGrad = ctx.createRadialGradient(w * 0.35, h * 0.35, 30, w * 0.5, h * 0.5, w * 0.5);
    jellyGrad.addColorStop(0, '#6ee7b7');
    jellyGrad.addColorStop(0.3, '#10b981');
    jellyGrad.addColorStop(0.7, '#059669');
    jellyGrad.addColorStop(1, '#064e3b');
    ctx.fillStyle = jellyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Translucent internal bubbly sparkles
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 45; i++) {
      const bx = Math.random() * w;
      const by = Math.random() * h;
      const br = Math.random() * 8 + 3;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();

      // Inner highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    }

    // 3. Elastic rubber ribbed bands
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(6, 78, 59, 0.45)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.35); ctx.quadraticCurveTo(w * 0.5, h * 0.42, w, h * 0.35);
    ctx.moveTo(0, h * 0.65); ctx.quadraticCurveTo(w * 0.5, h * 0.58, w, h * 0.65);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.6)';
    ctx.stroke();

    // 4. Large glossy specular reflection highlight arc
    const specGrad = ctx.createLinearGradient(w * 0.2, h * 0.15, w * 0.4, h * 0.4);
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.32, h * 0.28, w * 0.16, h * 0.10, -Math.PI / 6, 0, Math.PI * 2);
    ctx.fill();
  });
}
