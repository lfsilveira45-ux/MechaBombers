import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import type { OccluderBox } from '../occlusionCuller';
import { mergeStaticGroupMeshes } from '../outlineUtils';
import {
  createStylizedMaterial,
  consolidateSolidMaterialsForBatching,
  bakeFakeLightsIntoGroup,
  cleanupMergedVertexClones,
  type FakeColoredLight,
} from '../stylizedLighting';
import { createRoamingGraveyardZombies } from './graveyardZombies';
import { createTexture, createLinearDataTexture } from './backgroundTextureUtils';

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getCachedTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  key: string,
  srgb = true
): THREE.Texture {
  const scopedKey = `grave_${key}`;
  return srgb
    ? createTexture(w, h, draw, scopedKey)
    : createLinearDataTexture(w, h, draw, scopedKey);
}

export function createGraveyardBackground(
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
  const graveyardFakeLights: FakeColoredLight[] = [];
  const occluders: OccluderBox[] = [];
  const animatedExclude = new Set<THREE.Object3D>();

  const westEdge = -1.35;
  const eastEdge = cols + 0.35;
  const northEdge = -1.35;
  const southEdge = rows + 0.35;
  const shadowCullX = cols * 0.5 + 5.5;
  const shadowCullZ = rows * 0.5 + 5.5;

  // ============================================================================
  // 1. PROCEDURAL TEXTURES (REALISTIC DARK MOSS, ASH-STONE, BARK, IRON, SKY)
  // ============================================================================
  const groundGrassTex = getCachedTex(
    512,
    512,
    (ctx, w, h) => {
      const rng = makeRng(options?.isStoryOpenWorld ? 77188 : 77101);
      if (options?.isStoryOpenWorld) {
        // Nocturnal weathered cemetery earth, withered turf & slate-ash patches (never bright green!)
        ctx.fillStyle = '#1b1d26';
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 420; i++) {
          const pick = rng();
          ctx.fillStyle =
            pick < 0.34
              ? 'rgba(24, 24, 34, 0.50)'
              : pick < 0.68
              ? 'rgba(46, 38, 32, 0.42)'
              : 'rgba(40, 50, 42, 0.34)';
          ctx.beginPath();
          ctx.ellipse(rng() * w, rng() * h, 10 + rng() * 28, 7 + rng() * 18, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }

        // Withered dry blades, ash grit & dark gravel speckles
        for (let i = 0; i < 2400; i++) {
          const x = rng() * w;
          const y = rng() * h;
          ctx.fillStyle = rng() > 0.46 ? 'rgba(66, 74, 62, 0.34)' : 'rgba(20, 18, 24, 0.48)';
          ctx.fillRect(x, y, 2, 3.2);
        }

        // Sparse fallen dead leaves & bone grit
        for (let i = 0; i < 200; i++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(92, 62, 36, 0.42)' : 'rgba(68, 72, 84, 0.36)';
          ctx.fillRect(rng() * w, rng() * h, 3.2, 2.0);
        }
      } else {
        ctx.fillStyle = '#1b3118';
        ctx.fillRect(0, 0, w, h);

        // Organic mottled dark moss & damp forest soil patches
        for (let i = 0; i < 380; i++) {
          const pick = rng();
          ctx.fillStyle =
            pick < 0.35
              ? 'rgba(18, 36, 17, 0.45)'
              : pick < 0.72
              ? 'rgba(42, 68, 30, 0.38)'
              : 'rgba(54, 42, 26, 0.32)';
          ctx.beginPath();
          ctx.ellipse(rng() * w, rng() * h, 10 + rng() * 28, 7 + rng() * 18, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }

        // Grass blade & dry leaf micro-texture
        for (let i = 0; i < 2400; i++) {
          const x = rng() * w;
          const y = rng() * h;
          ctx.fillStyle = rng() > 0.42 ? 'rgba(74, 108, 48, 0.40)' : 'rgba(20, 28, 16, 0.45)';
          ctx.fillRect(x, y, 2, 3.5);
        }

        // Dry autumn leaves specks
        for (let i = 0; i < 180; i++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(110, 74, 38, 0.55)' : 'rgba(84, 58, 30, 0.50)';
          ctx.fillRect(rng() * w, rng() * h, 3.5, 2.2);
        }
      }
    },
    options?.isStoryOpenWorld ? 'graveyard_story_nocturnal_soil_v1' : 'graveyard_lawn_moss_v3'
  );
  const mossRep = options?.isStoryOpenWorld ? 30 : 16;
  groundGrassTex.repeat.set(mossRep, mossRep);

  const groundNormTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77102);
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 6 + rng() * 14;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(162, 162, 255, 0.42)');
        g.addColorStop(1, 'rgba(128, 128, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'graveyard_lawn_norm_v3',
    false
  );
  groundNormTex.repeat.set(mossRep, mossRep);

  const ashlarStoneTex = getCachedTex(
    512,
    512,
    (ctx, w, h) => {
      const rng = makeRng(77103);
      ctx.fillStyle = '#202832';
      ctx.fillRect(0, 0, w, h);

      const rowsN = 6;
      const rowH = h / rowsN;
      for (let r = 0; r < rowsN; r++) {
        const y = r * rowH + 4;
        const bh = rowH - 8;
        const colsN = 3;
        const bw = w / colsN;
        const off = r % 2 === 1 ? bw * 0.5 : 0;
        for (let c = -1; c <= colsN; c++) {
          const bx = c * bw + off + 4;
          const v = 72 + Math.floor(rng() * 28);
          ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
          ctx.fillRect(bx, y, bw - 8, bh);

          // Bevel highlight & mortar shadow
          ctx.fillStyle = 'rgba(205, 220, 238, 0.16)';
          ctx.fillRect(bx, y, bw - 8, 5);
          ctx.fillRect(bx, y, 5, bh);

          ctx.fillStyle = 'rgba(12, 16, 22, 0.42)';
          ctx.fillRect(bx, y + bh - 5, bw - 8, 5);
          ctx.fillRect(bx + bw - 13, y, 5, bh);

          // Stone pitting
          for (let p = 0; p < 24; p++) {
            ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
            ctx.fillRect(bx + 8 + rng() * (bw - 20), y + 6 + rng() * (bh - 14), 3, 2.5);
          }
        }
      }

      // Damp green moss staining creeping near lower mortar seams
      for (let i = 0; i < 110; i++) {
        ctx.fillStyle = 'rgba(46, 86, 38, 0.30)';
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 5 + rng() * 14, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'graveyard_ashlar_stone_v3'
  );
  ashlarStoneTex.repeat.set(2, 2);

  const tombGraniteTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77104);
      ctx.fillStyle = '#6c7785';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = rng() > 0.48 ? 'rgba(220, 232, 245, 0.16)' : 'rgba(24, 30, 38, 0.24)';
        ctx.fillRect(rng() * w, rng() * h, 2.5, 2.5);
      }
      // Weathering hairline cracks
      ctx.strokeStyle = 'rgba(20, 26, 34, 0.55)';
      ctx.lineWidth = 2.0;
      for (let c = 0; c < 4; c++) {
        let cx = rng() * w;
        let cy = rng() * h;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) {
          cx += (rng() - 0.5) * 44;
          cy += 14 + rng() * 24;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      // Moss patches
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = 'rgba(44, 84, 38, 0.34)';
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 4 + rng() * 10, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'graveyard_tomb_granite_v3'
  );

  const slateRoofTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77105);
      ctx.fillStyle = '#242d38';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 28) {
        ctx.fillStyle = '#181f28';
        ctx.fillRect(0, y, w, 4);
        const off = ((y / 28) % 2) * 32;
        for (let x = -32; x < w + 32; x += 64) {
          ctx.strokeStyle = '#141a22';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + off, y + 4, 64, 24);
        }
      }
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = 'rgba(54, 96, 42, 0.32)';
        ctx.beginPath();
        ctx.arc(rng() * w, rng() * h, 4 + rng() * 11, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'graveyard_slate_roof_v3'
  );
  slateRoofTex.repeat.set(2, 2);

  const deadBarkTex = getCachedTex(
    256,
    512,
    (ctx, w, h) => {
      const rng = makeRng(77106);
      ctx.fillStyle = '#2d1e15';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#140c07';
      ctx.lineWidth = 4.5;
      for (let x = 0; x <= w; x += 16) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y <= h; y += 22) {
          ctx.lineTo(x + Math.sin(y * 0.07 + x * 0.4) * 5, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(92, 66, 44, 0.28)' : 'rgba(18, 12, 8, 0.35)';
        ctx.fillRect(rng() * w, rng() * h, 3, 8);
      }
    },
    'graveyard_gnarled_bark_v3'
  );
  deadBarkTex.repeat.set(2, 3);

  const woodPlankTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77107);
      ctx.fillStyle = '#5c3e26';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 42) {
        ctx.fillStyle = '#2b1b0f';
        ctx.fillRect(0, y, w, 4);
        ctx.fillStyle = rng() > 0.5 ? '#6b4a2f' : '#4f3520';
        ctx.fillRect(0, y + 4, w, 38);
      }
      ctx.strokeStyle = 'rgba(26, 15, 8, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const y = rng() * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + (rng() - 0.5) * 6);
        ctx.stroke();
      }
    },
    'graveyard_weathered_wood_v3'
  );

  const skullSignTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a3922';
      ctx.fillRect(0, 0, w, h);
      // Plank seams & border
      ctx.strokeStyle = '#2d1a0d';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#331e10';
      ctx.fillRect(0, h * 0.33, w, 5);
      ctx.fillRect(0, h * 0.66, w, 5);

      // Bold painted danger skull + crossbones
      const cx = w / 2;
      const cy = h * 0.46;
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineCap = 'round';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy + 28);
      ctx.lineTo(cx + 56, cy + 72);
      ctx.moveTo(cx + 56, cy + 28);
      ctx.lineTo(cx - 56, cy + 72);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 24, cy + 12, 48, 30);

      // Eye sockets & nose
      ctx.fillStyle = '#1e1108';
      ctx.beginPath();
      ctx.arc(cx - 16, cy - 8, 10, 0, Math.PI * 2);
      ctx.arc(cx + 16, cy - 8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy + 4);
      ctx.lineTo(cx - 7, cy + 18);
      ctx.lineTo(cx + 7, cy + 18);
      ctx.closePath();
      ctx.fill();

      // Teeth
      ctx.strokeStyle = '#1e1108';
      ctx.lineWidth = 4;
      for (let tx = -14; tx <= 14; tx += 9.5) {
        ctx.beginPath();
        ctx.moveTo(cx + tx, cy + 26);
        ctx.lineTo(cx + tx, cy + 41);
        ctx.stroke();
      }
    },
    'graveyard_skull_warning_sign_v3'
  );
  skullSignTex.wrapS = THREE.ClampToEdgeWrapping;
  skullSignTex.wrapT = THREE.ClampToEdgeWrapping;

  const wroughtIronTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77108);
      ctx.fillStyle = '#171e26';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rng() > 0.72 ? 'rgba(134, 68, 34, 0.34)' : 'rgba(54, 68, 84, 0.25)';
        ctx.fillRect(rng() * w, rng() * h, 4, 3);
      }
    },
    'graveyard_rusted_iron_v3'
  );

  // Normal Maps for Ashlar Stone, Granite Tombs, Slate Shingles, Bark, Wood & Rippled Puddle
  const ashlarNormTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77113);
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      const rowsN = 6;
      const rowH = h / rowsN;
      for (let r = 0; r < rowsN; r++) {
        const y = r * rowH;
        ctx.fillStyle = '#4848ff';
        ctx.fillRect(0, y, w, 5);
        const bw = w / 3;
        const off = r % 2 === 1 ? bw * 0.5 : 0;
        for (let c = -1; c <= 3; c++) {
          ctx.fillRect(c * bw + off, y, 5, rowH);
        }
      }
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(165, 165, 255, 0.35)' : 'rgba(95, 95, 255, 0.35)';
        ctx.fillRect(rng() * w, rng() * h, 4, 3);
      }
    },
    'graveyard_ashlar_norm_v1',
    false
  );
  ashlarNormTex.repeat.set(2, 2);

  const tombNormTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77114);
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(155, 155, 255, 0.35)' : 'rgba(105, 105, 255, 0.35)';
        ctx.fillRect(rng() * w, rng() * h, 3, 3);
      }
      ctx.strokeStyle = '#5050ff';
      ctx.lineWidth = 2;
      for (let c = 0; c < 4; c++) {
        let cx = rng() * w;
        let cy = rng() * h;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 4; s++) {
          cx += (rng() - 0.5) * 40;
          cy += 14 + rng() * 24;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
    },
    'graveyard_tomb_norm_v1',
    false
  );

  const slateNormTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 28) {
        ctx.fillStyle = '#5252ff';
        ctx.fillRect(0, y, w, 5);
        ctx.fillStyle = '#a4a4ff';
        ctx.fillRect(0, y + 5, w, 3);
      }
    },
    'graveyard_slate_norm_v1',
    false
  );
  slateNormTex.repeat.set(2, 2);

  const barkNormTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x <= w; x += 16) {
        ctx.strokeStyle = '#4a4aff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y <= h; y += 22) {
          ctx.lineTo(x + Math.sin(y * 0.08 + x * 0.4) * 5, y);
        }
        ctx.stroke();
        ctx.strokeStyle = '#b4b4ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 4, 0);
        for (let y = 0; y <= h; y += 22) {
          ctx.lineTo(x + 4 + Math.sin(y * 0.08 + x * 0.4) * 5, y);
        }
        ctx.stroke();
      }
    },
    'graveyard_bark_norm_v1',
    false
  );
  barkNormTex.repeat.set(2, 3);

  const woodNormTex = getCachedTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(77117);
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 42) {
        ctx.fillStyle = '#4c4cff';
        ctx.fillRect(0, y, w, 4);
      }
      ctx.strokeStyle = 'rgba(105, 105, 255, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 65; i++) {
        const y = rng() * h;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y + (rng() - 0.5) * 6);
        ctx.stroke();
      }
    },
    'graveyard_wood_norm_v1',
    false
  );

  const puddleNormTex = getCachedTex(
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, w, h);
      for (let r = 12; r < 56; r += 12) {
        ctx.strokeStyle = 'rgba(155, 155, 255, 0.42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w * 0.48, h * 0.52, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    'graveyard_puddle_norm_v1',
    false
  );

  // ============================================================================
  // 2. MATERIALS PALETTE
  // ============================================================================
  const terrainMat = createStylizedMaterial('matte', {
    map: groundGrassTex,
    normalMap: groundNormTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  const cobbleMat = createStylizedMaterial('matte', {
    map: tombGraniteTex,
    normalMap: tombNormTex,
    normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0xffffff,
    roughness: 0.80,
    metalness: 0.08,
  });
  const ashlarMat = createStylizedMaterial('matte', {
    map: ashlarStoneTex,
    normalMap: ashlarNormTex,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.80,
    metalness: 0.10,
  });
  const tombStoneMat = createStylizedMaterial('matte', {
    map: tombGraniteTex,
    normalMap: tombNormTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0x8e98a6,
    roughness: 0.82,
    metalness: 0.06,
  });
  const darkStoneMat = createStylizedMaterial('matte', {
    map: tombGraniteTex,
    normalMap: tombNormTex,
    normalScale: new THREE.Vector2(0.50, 0.50),
    color: 0x525d6b,
    roughness: 0.84,
    metalness: 0.08,
  });
  const slateRoofMat = createStylizedMaterial('matte', {
    map: slateRoofTex,
    normalMap: slateNormTex,
    normalScale: new THREE.Vector2(0.60, 0.60),
    roughness: 0.72,
    metalness: 0.12,
  });
  const mossVineMat = createStylizedMaterial('foliage', {
    color: 0x356129,
    roughness: 0.88,
    metalness: 0.02,
  });
  const darkBushMat = createStylizedMaterial('foliage', {
    color: 0x224220,
    roughness: 0.86,
    metalness: 0.02,
  });
  const ironMat = createStylizedMaterial('metal', {
    map: wroughtIronTex,
    color: 0x202731,
    roughness: 0.48,
    metalness: 0.72,
  });
  const brassTrimMat = createStylizedMaterial('chrome_gold', {
    color: 0xb07c38,
    roughness: 0.38,
    metalness: 0.74,
  });
  const deadBarkMat = createStylizedMaterial('matte', {
    map: deadBarkTex,
    normalMap: barkNormTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x6a4e3b,
    roughness: 0.90,
    metalness: 0.04,
  });
  const woodPlankMat = createStylizedMaterial('matte', {
    map: woodPlankTex,
    normalMap: woodNormTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.86,
    metalness: 0.04,
  });
  const skullSignMat = createStylizedMaterial('matte', {
    map: skullSignTex,
    roughness: 0.80,
    metalness: 0.04,
  });
  const dirtMoundMat = createStylizedMaterial('matte', {
    normalMap: groundNormTex,
    normalScale: new THREE.Vector2(0.6, 0.6),
    color: 0x3b281a,
    roughness: 0.94,
    metalness: 0.02,
  });
  const zombieSkinMat = createStylizedMaterial('matte', {
    color: 0x7ea463,
    roughness: 0.64,
    metalness: 0.05,
    emissive: 0x163310,
    emissiveIntensity: 0.18,
  });
  const zombieTatterMat = createStylizedMaterial('matte', {
    color: 0x3d3c36,
    roughness: 0.90,
  });
  const boneMat = createStylizedMaterial('matte', {
    color: 0xe6dfd0,
    roughness: 0.65,
    metalness: 0.04,
  });
  const amberGlassMat = createStylizedMaterial('gloss_candy', {
    color: 0xffe49e,
    emissive: 0xff8a18,
    emissiveIntensity: 2.35,
    roughness: 0.18,
  });
  const emeraldGlowMat = createStylizedMaterial('gloss_candy', {
    color: 0x99f6c6,
    emissive: 0x10b981,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });
  const puddleWaterMat = createStylizedMaterial('crystal', {
    normalMap: puddleNormTex,
    normalScale: new THREE.Vector2(0.28, 0.28),
    color: 0x18324a,
    roughness: 0.06,
    metalness: 0.38,
  });
  const ravenMat = createStylizedMaterial('painted_armor', {
    color: 0x12161e,
    roughness: 0.55,
    metalness: 0.22,
  });
  const reedMat = createStylizedMaterial('matte', {
    color: 0x4b3822,
    roughness: 0.88,
  });
  const leafMat = createStylizedMaterial('foliage', {
    color: 0xffffff,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  materials.push(ravenMat, reedMat, leafMat);

  materials.push(
    terrainMat,
    cobbleMat,
    ashlarMat,
    tombStoneMat,
    darkStoneMat,
    slateRoofMat,
    mossVineMat,
    darkBushMat,
    ironMat,
    brassTrimMat,
    deadBarkMat,
    woodPlankMat,
    skullSignMat,
    dirtMoundMat,
    zombieSkinMat,
    zombieTatterMat,
    boneMat,
    amberGlassMat,
    emeraldGlowMat,
    puddleWaterMat
  );

  // ============================================================================
  // 3. SCULPTED GRAVEYARD TERRAIN WITH DIRT PATHS, MOUNDS & PUDDLE
  // ============================================================================
  const groundW = cols + 96;
  const groundH = rows + 96;
  const terrainGeom = new THREE.PlaneGeometry(groundW, groundH, 136, 136);
  terrainGeom.rotateX(-Math.PI / 2);
  geometries.push(terrainGeom);

  const pathDistAt = (wx: number, wz: number): number => {
    // Winding cobblestone lane around west/east mausoleums & north gate
    const dWestLane =
      wz > northEdge - 1.5 && wz < southEdge + 4.5
        ? Math.abs(wx - (westEdge - 2.35 + Math.sin((wz - centerZ) * 0.25) * 0.35))
        : 99;
    const dEastLane =
      wz > northEdge - 1.5 && wz < southEdge + 4.5
        ? Math.abs(wx - (eastEdge + 2.35 - Math.sin((wz - centerZ) * 0.25) * 0.35))
        : 99;
    const dNorthLane =
      wx > westEdge - 5.2 && wx < eastEdge + 5.2
        ? Math.abs(wz - (northEdge - 2.4))
        : 99;
    const dGateSpur =
      wz < northEdge - 2.0 && wz > northEdge - 14.0
        ? Math.abs(wx - centerX)
        : 99;
    return Math.min(dWestLane, dEastLane, dNorthLane, dGateSpur);
  };

  const puddleX = westEdge - 3.8;
  const puddleZ = southEdge + 0.95;

  const leftMausX = westEdge - 5.1;
  const leftMausZ = northEdge + 0.9;
  const rightMausX = eastEdge + 5.1;
  const rightMausZ = northEdge + 0.9;
  const fenceZ = northEdge - 5.2;

  const rearLeftCryptX = centerX - 10.8;
  const rearLeftCryptZ = fenceZ - 5.2;
  const rearRightCryptX = centerX + 11.2;
  const rearRightCryptZ = fenceZ - 5.2;
  const rearCenterCryptX = centerX - 0.2;
  const rearCenterCryptZ = fenceZ - 9.4;

  const terrainHeightAt = (wx: number, wz: number): number => {
    const inArena =
      wx >= westEdge - 0.1 &&
      wx <= eastEdge + 0.1 &&
      wz >= northEdge - 0.1 &&
      wz <= southEdge + 0.1;
    if (inArena) return -0.08;

    const dPuddle = Math.hypot((wx - puddleX) / 1.45, (wz - puddleZ) / 0.95);
    const dPath = pathDistAt(wx, wz);

    const roll =
      Math.sin(wx * 0.28 + 0.4) * Math.cos(wz * 0.26 - 0.3) * 0.20 +
      Math.sin(wx * 0.65 - wz * 0.5) * 0.06;
    const dxArena = Math.max(0, Math.abs(wx - centerX) - (cols * 0.5 + 1.8));
    const dzArena = Math.max(0, Math.abs(wz - centerZ) - (rows * 0.5 + 1.8));
    const edgeDist = Math.hypot(dxArena, dzArena);
    const outerRise = Math.min(2.0, Math.max(0, edgeDist - 12.0) * 0.09);

    let y = 0.02 + Math.max(-0.04, roll * Math.min(1, edgeDist * 0.28)) + outerRise;

    // Gentle hill rise behind North Fence
    if (wz < fenceZ - 1.5) {
      y += Math.min(1.35, (fenceZ - 1.5 - wz) * 0.075);
    }

    // Flatten slightly along cobblestone lanes & mausoleum thresholds
    if (dPath < 1.35) {
      const pBlend = THREE.MathUtils.smoothstep(1.35 - dPath, 0, 0.9);
      y = THREE.MathUtils.lerp(y, 0.02, pBlend);
    }

    // Level building pads under hero mausoleums & rear crypts so plinths never float or bury
    const cryptPads: Array<[number, number, number]> = [
      [leftMausX, leftMausZ, 0.02],
      [rightMausX, rightMausZ, 0.02],
      [rearLeftCryptX, rearLeftCryptZ, 0.34],
      [rearRightCryptX, rearRightCryptZ, 0.34],
      [rearCenterCryptX, rearCenterCryptZ, 0.68],
    ];
    for (const [px, pz, py] of cryptPads) {
      const d = Math.hypot(wx - px, wz - pz);
      if (d < 4.2) {
        const blend = THREE.MathUtils.smoothstep(4.2 - d, 0, 1.8);
        y = THREE.MathUtils.lerp(y, py, blend);
      }
    }

    // Depress mud puddle basin
    if (dPuddle < 1.25) {
      const wDepth = THREE.MathUtils.smoothstep(1.25 - dPuddle, 0, 0.8);
      y = THREE.MathUtils.lerp(y, -0.14, wDepth);
    }

    return y;
  };

  const tPos = terrainGeom.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);
  const cMossDark = new THREE.Color(options?.isStoryOpenWorld ? 0x3b404c : 0x5d7a4f);
  const cMossBright = new THREE.Color(options?.isStoryOpenWorld ? 0x545d58 : 0x88ab6e);
  const cSoil = new THREE.Color(options?.isStoryOpenWorld ? 0x4b3b34 : 0x6e543d);
  const cMud = new THREE.Color(options?.isStoryOpenWorld ? 0x262129 : 0x3a2c20);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const wx = tPos.getX(i) + centerX;
    const wz = tPos.getZ(i) + centerZ;

    const inArena =
      wx >= westEdge - 0.1 &&
      wx <= eastEdge + 0.1 &&
      wz >= northEdge - 0.1 &&
      wz <= southEdge + 0.1;
    if (inArena) {
      if (options?.isStoryOpenWorld) {
        const grassTone = THREE.MathUtils.clamp(0.45 + Math.sin(wx * 0.37 + wz * 0.31) * 0.42, 0, 1);
        const soilBlend = THREE.MathUtils.clamp(Math.cos(wx * 0.19 - wz * 0.23) * 0.5 + 0.5, 0, 1);
        tmpCol.copy(cMossDark).lerp(cMossBright, grassTone).lerp(cSoil, soilBlend * 0.45);
        tPos.setY(i, -0.04);
        tColors[i * 3] = tmpCol.r;
        tColors[i * 3 + 1] = tmpCol.g;
        tColors[i * 3 + 2] = tmpCol.b;
      } else {
        tPos.setY(i, -0.08);
        tColors[i * 3] = 0.25;
        tColors[i * 3 + 1] = 0.28;
        tColors[i * 3 + 2] = 0.25;
      }
      continue;
    }

    const dPuddle = Math.hypot((wx - puddleX) / 1.45, (wz - puddleZ) / 0.95);
    const dPath = pathDistAt(wx, wz);
    const y = terrainHeightAt(wx, wz);

    const grassTone = THREE.MathUtils.clamp(0.45 + Math.sin(wx * 0.45 + wz * 0.38) * 0.42, 0, 1);
    tmpCol.copy(cMossDark).lerp(cMossBright, grassTone);

    if (dPath < 1.45) {
      const soilFactor = THREE.MathUtils.smoothstep(1.45 - dPath, 0, 1.0);
      tmpCol.lerp(cSoil, soilFactor * 0.85);
    }
    if (dPuddle < 1.45) {
      tmpCol.lerp(cMud, THREE.MathUtils.smoothstep(1.45 - dPuddle, 0, 0.9) * 0.9);
    }

    tPos.setY(i, y);
    tColors[i * 3] = tmpCol.r;
    tColors[i * 3 + 1] = tmpCol.g;
    tColors[i * 3 + 2] = tmpCol.b;
  }

  terrainGeom.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeom.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat);
  terrainMesh.position.set(centerX, 0, centerZ);
  terrainMesh.receiveShadow = true;
  terrainMesh.matrixAutoUpdate = false;
  terrainMesh.updateMatrix();
  group.add(terrainMesh);

  // Mud Puddle Water Surface + Organic Rim Stones & Cattail Reeds (foreground-left)
  const puddleGeom = new THREE.CircleGeometry(1.15, 26);
  puddleGeom.rotateX(-Math.PI / 2);
  puddleGeom.scale(1.22, 1, 0.78);
  geometries.push(puddleGeom);
  const puddleMesh = new THREE.Mesh(puddleGeom, puddleWaterMat);
  puddleMesh.position.set(puddleX, -0.025, puddleZ);
  puddleMesh.receiveShadow = true;
  puddleMesh.matrixAutoUpdate = false;
  puddleMesh.updateMatrix();
  group.add(puddleMesh);

  // Cattail reeds & rim pebbles hugging puddle shore
  const reedRng = makeRng(77288);
  for (let r = 0; r < 6; r++) {
    const ang = -1.2 + r * 0.48;
    const rx = puddleX - Math.cos(ang) * 1.32;
    const rz = puddleZ - Math.sin(ang) * 0.85;
    const rh = 0.65 + reedRng() * 0.35;
    const stalkG = new THREE.CylinderGeometry(0.02, 0.028, rh, 5);
    geometries.push(stalkG);
    const stalk = new THREE.Mesh(stalkG, mossVineMat);
    stalk.position.set(rx, terrainHeightAt(rx, rz) + rh * 0.45, rz);
    stalk.rotation.set((reedRng() - 0.5) * 0.22, 0, (reedRng() - 0.5) * 0.22);
    group.add(stalk);
    if (r % 2 === 0) {
      const catG = new THREE.CapsuleGeometry(0.042, 0.14, 4, 6);
      geometries.push(catG);
      const cat = new THREE.Mesh(catG, reedMat);
      cat.position.set(rx, terrainHeightAt(rx, rz) + rh * 0.78, rz);
      group.add(cat);
    }
  }

  // ============================================================================
  // 4. INSTANCED ORGANIC 3D FIELDSTONE COBBLESTONES WITH VARIATION
  // ============================================================================
  const cobbleCoords: Array<{ x: number; z: number; sx: number; sz: number; rot: number }> = [];
  const rngCob = makeRng(77201);
  const pushCobbleCluster = (cx: number, cz: number, count = 2) => {
    for (let k = 0; k < count; k++) {
      cobbleCoords.push({
        x: cx + (rngCob() - 0.5) * 0.95,
        z: cz + (rngCob() - 0.5) * 0.65,
        sx: 0.34 + rngCob() * 0.28,
        sz: 0.28 + rngCob() * 0.24,
        rot: rngCob() * Math.PI,
      });
    }
  };
  for (let z = northEdge - 2.3; z <= southEdge + 3.2; z += 0.65) {
    const wx = westEdge - 2.35 + Math.sin((z - centerZ) * 0.25) * 0.35;
    const ex = eastEdge + 2.35 - Math.sin((z - centerZ) * 0.25) * 0.35;
    pushCobbleCluster(wx, z, 2);
    pushCobbleCluster(ex, z, 2);
  }
  for (let x = westEdge - 4.4; x <= eastEdge + 4.4; x += 0.68) {
    pushCobbleCluster(x, northEdge - 2.4, 2);
  }
  for (let z = northEdge - 5.4; z <= northEdge - 2.6; z += 0.62) {
    pushCobbleCluster(centerX, z, 3);
  }

  if (cobbleCoords.length > 0) {
    // Organic sculpted squashed fieldstone instead of uniform hex cylinder
    const cobGeom = new THREE.DodecahedronGeometry(0.48, 0);
    cobGeom.scale(1.0, 0.22, 0.88);
    const cPos = cobGeom.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < cPos.count; v++) {
      const vx = cPos.getX(v);
      const vy = cPos.getY(v);
      const vz = cPos.getZ(v);
      const jitter = 0.92 + Math.sin(vx * 7.1 + vz * 5.3) * 0.10;
      cPos.setXYZ(v, vx * jitter, vy, vz * jitter);
    }
    cobGeom.computeVertexNormals();
    geometries.push(cobGeom);

    const cobInst = new THREE.InstancedMesh(cobGeom, cobbleMat, cobbleCoords.length);
    cobInst.receiveShadow = true;
    const cDummy = new THREE.Object3D();
    const stoneTints = [new THREE.Color(0x8c96a4), new THREE.Color(0x6e7886), new THREE.Color(0x74856e)];
    for (let i = 0; i < cobbleCoords.length; i++) {
      const c = cobbleCoords[i];
      cDummy.position.set(c.x, 0.015, c.z);
      cDummy.rotation.set((rngCob() - 0.5) * 0.06, c.rot, (rngCob() - 0.5) * 0.06);
      cDummy.scale.set(c.sx, 0.85 + rngCob() * 0.35, c.sz);
      cDummy.updateMatrix();
      cobInst.setMatrixAt(i, cDummy.matrix);
      cobInst.setColorAt(i, stoneTints[i % stoneTints.length]);
    }
    cobInst.instanceMatrix.needsUpdate = true;
    if (cobInst.instanceColor) cobInst.instanceColor.needsUpdate = true;
    cobInst.matrixAutoUpdate = false;
    cobInst.updateMatrix();
    cobInst.computeBoundingSphere();
    group.add(cobInst);
  }

  // ============================================================================
  // HELPER: ANIMATED WARM AMBER LANTERNS + STATIC BOX HELPER
  // ============================================================================
  const addBox = (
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

  const glowPoolTex = getCachedTex(
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255, 178, 64, 0.72)');
      g.addColorStop(0.45, 'rgba(249, 115, 22, 0.28)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    'graveyard_amber_glow_pool_v3'
  );
  const amberPoolMat = new THREE.MeshBasicMaterial({
    map: glowPoolTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  materials.push(amberPoolMat);

  interface AnimatedLantern {
    glass: THREE.Mesh;
    phase: number;
  }
  const lanterns: AnimatedLantern[] = [];

  const attachIronLantern = (
    parent: THREE.Object3D,
    lx: number,
    ly: number,
    lz: number,
    scale = 1.0,
    withLight = false,
    poolWorldPos?: [number, number],
    phase = 0
  ) => {
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, ly, lz);
    lGroup.scale.setScalar(scale);

    // Base plate
    addBox(lGroup, 0.44, 0.08, 0.44, 0, 0.04, 0, ironMat);
    // Warm amber glowing core
    const glassG = new THREE.CylinderGeometry(0.16, 0.13, 0.38, 6);
    geometries.push(glassG);
    const glass = new THREE.Mesh(glassG, amberGlassMat.clone());
    materials.push(glass.material as THREE.Material);
    glass.position.y = 0.27;
    lGroup.add(glass);
    animatedExclude.add(glass);

    // Corner vertical iron ribs
    for (const [rx, rz] of [
      [-0.16, -0.16],
      [0.16, -0.16],
      [-0.16, 0.16],
      [0.16, 0.16],
    ]) {
      addBox(lGroup, 0.04, 0.42, 0.04, rx, 0.27, rz, ironMat, false);
    }

    // Sloped cap & finial
    const capG = new THREE.ConeGeometry(0.32, 0.24, 4);
    capG.rotateY(Math.PI / 4);
    geometries.push(capG);
    const cap = new THREE.Mesh(capG, ironMat);
    cap.position.y = 0.56;
    cap.castShadow = true;
    lGroup.add(cap);

    const finG = new THREE.SphereGeometry(0.06, 8, 6);
    geometries.push(finG);
    const fin = new THREE.Mesh(finG, brassTrimMat);
    fin.position.y = 0.70;
    lGroup.add(fin);

    if (withLight && poolWorldPos) {
      graveyardFakeLights.push({
        x: poolWorldPos[0],
        y: ly + 0.35 * scale,
        z: poolWorldPos[1],
        color: 0xff9d3b,
        radius: 9.0,
        intensity: 0.72,
      });
    }

    parent.add(lGroup);
    lanterns.push({ glass, phase });

    if (poolWorldPos) {
      const pG = new THREE.PlaneGeometry(4.4, 4.4);
      geometries.push(pG);
      const pMesh = new THREE.Mesh(pG, amberPoolMat);
      pMesh.rotation.x = -Math.PI / 2;
      pMesh.position.set(poolWorldPos[0], 0.045, poolWorldPos[1]);
      group.add(pMesh);
    }
  };

  // ============================================================================
  // 5. MONUMENTAL NORTH CEMETERY GATE & STONE-PIERED WROUGHT-IRON FENCE
  // ============================================================================
  const gateGroup = new THREE.Group();
  gateGroup.position.set(centerX, 0, fenceZ);

  // Twin Hero Stone Gate Piers with Moss Plinths, Shields & Glowing Lanterns
  for (const side of [-1, 1]) {
    const px = side * 3.25;
    addBox(gateGroup, 1.75, 0.52, 1.75, px, 0.26, 0, darkStoneMat);
    addBox(gateGroup, 1.68, 0.16, 1.68, px, 0.55, 0, mossVineMat, false);
    addBox(gateGroup, 1.38, 3.15, 1.38, px, 2.15, 0, ashlarMat);
    addBox(gateGroup, 1.65, 0.34, 1.65, px, 3.85, 0, darkStoneMat);
    addBox(gateGroup, 1.25, 0.26, 1.25, px, 4.14, 0, tombStoneMat);

    // Carved brass/stone crest plaque facing arena
    addBox(gateGroup, 0.68, 0.85, 0.12, px, 2.35, 0.72, darkStoneMat);
    addBox(gateGroup, 0.44, 0.58, 0.08, px, 2.35, 0.78, brassTrimMat, false);

    // Warm Amber Gate Pier Lanterns
    attachIronLantern(gateGroup, px, 4.26, 0, 1.15, true, [centerX + px, fenceZ + 0.4], side * 1.4);
  }

  // Ornate Double Wrought-Iron Gate Leaves (slightly ajar for mystery!)
  const buildIronGateLeaf = (width: number, height: number, hingeX: number, openAngle: number, dir: number) => {
    const leaf = new THREE.Group();
    leaf.position.set(hingeX, 0, 0);
    leaf.rotation.y = openAngle;

    const midX = dir * width * 0.5;
    addBox(leaf, width, 0.14, 0.12, midX, 0.48, 0, ironMat);
    addBox(leaf, width, 0.12, 0.10, midX, height * 0.56, 0, ironMat);
    addBox(leaf, width, 0.14, 0.12, midX, height, 0, ironMat);

    const bars = 7;
    for (let b = 0; b <= bars; b++) {
      const bx = dir * (0.14 + (b / bars) * (width - 0.28));
      const archLift = Math.sin((b / bars) * Math.PI) * 0.95;
      const barH = height + archLift;
      addBox(leaf, 0.08, barH, 0.08, bx, barH * 0.5 + 0.18, 0, ironMat);

      const spearG = new THREE.ConeGeometry(0.085, 0.32, 4);
      geometries.push(spearG);
      const spear = new THREE.Mesh(spearG, ironMat);
      spear.position.set(bx, barH + 0.32, 0);
      leaf.add(spear);
    }

    // Ornate circular iron scroll rings
    for (const rxFrac of [0.3, 0.7]) {
      const ringG = new THREE.TorusGeometry(0.24, 0.04, 6, 14);
      geometries.push(ringG);
      const ring = new THREE.Mesh(ringG, ironMat);
      ring.position.set(dir * width * rxFrac, height * 0.78, 0);
      leaf.add(ring);
    }
    return leaf;
  };

  gateGroup.add(buildIronGateLeaf(2.45, 3.35, -2.52, -0.18, 1));
  gateGroup.add(buildIronGateLeaf(2.45, 3.35, 2.52, 0.14, -1));

  // Ornate Wrought-Iron Overhead Arch Span above Gate
  const archSpanSegs = 10;
  for (let i = 0; i < archSpanSegs; i++) {
    const t0 = i / archSpanSegs;
    const t1 = (i + 1) / archSpanSegs;
    const x0 = THREE.MathUtils.lerp(-3.2, 3.2, t0);
    const x1 = THREE.MathUtils.lerp(-3.2, 3.2, t1);
    const y0 = 4.1 + Math.sin(t0 * Math.PI) * 1.35;
    const y1 = 4.1 + Math.sin(t1 * Math.PI) * 1.35;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const barG = new THREE.BoxGeometry(len + 0.05, 0.12, 0.12);
    geometries.push(barG);
    const bar = new THREE.Mesh(barG, ironMat);
    bar.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
    bar.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    gateGroup.add(bar);

    if (i > 1 && i < archSpanSegs - 1) {
      const spG = new THREE.ConeGeometry(0.08, 0.34, 4);
      geometries.push(spG);
      const sp = new THREE.Mesh(spG, ironMat);
      sp.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.22, 0);
      gateGroup.add(sp);
    }
  }
  group.add(gateGroup);

  // Continuous Stone-Piered Wrought-Iron Rear Fence extending far Left & Right (with angled wings)
  const buildFenceSegment = (
    xStart: number,
    zStart: number,
    xEnd: number,
    zEnd: number,
    withPierLantern = false
  ) => {
    const fGroup = new THREE.Group();
    const midX = (xStart + xEnd) * 0.5;
    const midZ = (zStart + zEnd) * 0.5;
    const dx = xEnd - xStart;
    const dz = zEnd - zStart;
    const span = Math.hypot(dx, dz);
    const angle = -Math.atan2(dz, dx);

    const railGroup = new THREE.Group();
    railGroup.position.set(midX, 0, midZ);
    railGroup.rotation.y = angle;

    // Low mossy stone curb wall
    addBox(railGroup, span, 0.62, 0.58, 0, 0.31, 0, ashlarMat);
    addBox(railGroup, span + 0.08, 0.16, 0.66, 0, 0.66, 0, darkStoneMat);

    // Iron rails
    addBox(railGroup, span, 0.08, 0.08, 0, 1.15, 0, ironMat, false);
    addBox(railGroup, span, 0.08, 0.08, 0, 2.35, 0, ironMat, false);

    const step = 0.62;
    const picketG = new THREE.CylinderGeometry(0.036, 0.04, 1.9, 6);
    const spearG = new THREE.ConeGeometry(0.07, 0.26, 4);
    geometries.push(picketG, spearG);
    for (let px = -span * 0.5 + 0.4; px <= span * 0.5 - 0.4; px += step) {
      const pM = new THREE.Mesh(picketG, ironMat);
      pM.position.set(px, 1.62, 0);
      railGroup.add(pM);

      const sM = new THREE.Mesh(spearG, ironMat);
      sM.position.set(px, 2.66, 0);
      railGroup.add(sM);
    }
    fGroup.add(railGroup);

    // End stone pier grounded on terrain
    const pierY = Math.max(0, terrainHeightAt(xEnd, zEnd) - 0.04);
    addBox(fGroup, 0.92, 2.85, 0.92, xEnd, pierY + 1.42, zEnd, ashlarMat);
    addBox(fGroup, 1.12, 0.24, 1.12, xEnd, pierY + 2.94, zEnd, darkStoneMat);
    if (withPierLantern) {
      attachIronLantern(fGroup, xEnd, pierY + 3.06, zEnd, 0.78, false);
    }

    group.add(fGroup);
  };

  const fenceOuterWestX = Math.min(centerX - 25.0, westEdge - 15.65);
  const fenceOuterEastX = Math.max(centerX + 25.0, eastEdge + 15.65);
  const fenceMidWestX = THREE.MathUtils.lerp(centerX - 3.9, fenceOuterWestX, 0.34);
  const fenceTurnWestX = THREE.MathUtils.lerp(centerX - 3.9, fenceOuterWestX, 0.67);
  const fenceMidEastX = THREE.MathUtils.lerp(centerX + 3.9, fenceOuterEastX, 0.34);
  const fenceTurnEastX = THREE.MathUtils.lerp(centerX + 3.9, fenceOuterEastX, 0.67);

  buildFenceSegment(centerX - 3.9, fenceZ, fenceMidWestX, fenceZ, true);
  buildFenceSegment(fenceMidWestX, fenceZ, fenceTurnWestX, fenceZ + 0.8, false);
  buildFenceSegment(fenceTurnWestX, fenceZ + 0.8, fenceOuterWestX, fenceZ + 2.8, false);
  buildFenceSegment(centerX + 3.9, fenceZ, fenceMidEastX, fenceZ, true);
  buildFenceSegment(fenceMidEastX, fenceZ, fenceTurnEastX, fenceZ + 0.8, false);
  buildFenceSegment(fenceTurnEastX, fenceZ + 0.8, fenceOuterEastX, fenceZ + 2.8, false);

  const fenceOccluderHalfW = Math.max(18, cols * 0.5 + 9.5);
  occluders.push({
    minX: centerX - fenceOccluderHalfW,
    minY: 0,
    minZ: fenceZ - 0.8,
    maxX: centerX + fenceOccluderHalfW,
    maxY: 3.5,
    maxZ: fenceZ + 0.8,
  });

  // ============================================================================
  // 6. GOTHIC STONE MAUSOLEUMS, FUNERARY CHAPELS & DISTANT CRYPTS
  // ============================================================================
  const buildGothicMausoleum = (
    mx: number,
    mz: number,
    rotY: number,
    scale: number,
    interiorVariant: 'amber' | 'emerald' | 'dark'
  ) => {
    const mGroup = new THREE.Group();
    const baseY = terrainHeightAt(mx, mz) - 0.03;
    mGroup.position.set(mx, baseY, mz);
    mGroup.rotation.y = rotY;
    mGroup.scale.setScalar(scale);

    // Two-stepped stone plinth & moss rim
    addBox(mGroup, 4.9, 0.32, 5.4, 0, 0.16, 0, darkStoneMat);
    addBox(mGroup, 4.5, 0.26, 5.0, 0, 0.45, 0, ashlarMat);
    addBox(mGroup, 4.65, 0.12, 0.55, 0, 0.34, 2.55, darkStoneMat); // Threshold step

    // Main stone walls (split around doorway front so open interior has genuine depth)
    addBox(mGroup, 3.85, 2.75, 3.6, 0, 1.92, -0.55, ashlarMat); // Rear vault chamber
    addBox(mGroup, 1.15, 2.75, 1.05, -1.35, 1.92, 1.55, ashlarMat); // Left front pier
    addBox(mGroup, 1.15, 2.75, 1.05, 1.35, 1.92, 1.55, ashlarMat); // Right front pier
    addBox(mGroup, 3.85, 0.65, 1.05, 0, 2.98, 1.55, ashlarMat); // Lintel header

    // Flanking Engaged Stone Columns & Capitals
    for (const side of [-1, 1]) {
      const colG = new THREE.CylinderGeometry(0.22, 0.25, 2.65, 10);
      geometries.push(colG);
      const col = new THREE.Mesh(colG, tombStoneMat);
      col.position.set(side * 1.15, 1.90, 2.08);
      col.castShadow = true;
      col.receiveShadow = true;
      mGroup.add(col);
      addBox(mGroup, 0.58, 0.24, 0.58, side * 1.15, 3.22, 2.08, darkStoneMat);
    }

    // Recessed Open Doorway Interior (Candlelit Amber / Eerie Emerald / Dark Shadow)
    const interiorMat =
      interiorVariant === 'amber'
        ? amberGlassMat
        : interiorVariant === 'emerald'
        ? emeraldGlowMat
        : ironMat;
    addBox(mGroup, 1.45, 2.25, 0.16, 0, 1.72, 1.28, interiorMat, false);

    // Heavy Ajar Timber Door Panels with Iron Straps
    for (const side of [-1, 1]) {
      const door = new THREE.Group();
      door.position.set(side * 0.72, 0.58, 1.95);
      door.rotation.y = side * (interiorVariant === 'dark' ? 0.08 : -0.92);
      addBox(door, 0.68, 2.15, 0.12, -side * 0.34, 1.08, 0, woodPlankMat);
      addBox(door, 0.64, 0.10, 0.15, -side * 0.34, 0.65, 0, ironMat, false);
      addBox(door, 0.64, 0.10, 0.15, -side * 0.34, 1.55, 0, ironMat, false);
      mGroup.add(door);
    }

    // Pitched Gable Roof + Stone Cornice + Pediment Crest Medallion + Cross Apex
    addBox(mGroup, 4.35, 0.26, 4.85, 0, 3.42, 0.02, darkStoneMat);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-2.3, 0);
    roofShape.lineTo(2.3, 0);
    roofShape.lineTo(0, 1.75);
    roofShape.closePath();
    const roofGeom = new THREE.ExtrudeGeometry(roofShape, {
      depth: 4.85,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelThickness: 0.10,
      bevelSize: 0.08,
    });
    roofGeom.center();
    geometries.push(roofGeom);
    const roof = new THREE.Mesh(roofGeom, slateRoofMat);
    roof.position.set(0, 4.38, 0.02);
    roof.castShadow = true;
    roof.receiveShadow = true;
    mGroup.add(roof);

    // Carved circular brass-stone crest medallion on front gable
    const crestG = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 14);
    crestG.rotateX(Math.PI / 2);
    geometries.push(crestG);
    const crest = new THREE.Mesh(crestG, darkStoneMat);
    crest.position.set(0, 4.18, 2.46);
    mGroup.add(crest);
    const innerCrestG = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12);
    innerCrestG.rotateX(Math.PI / 2);
    geometries.push(innerCrestG);
    const innerCrest = new THREE.Mesh(innerCrestG, brassTrimMat);
    innerCrest.position.set(0, 4.18, 2.48);
    mGroup.add(innerCrest);

    // Stone Cross Finial atop front roof ridge
    addBox(mGroup, 0.22, 1.05, 0.22, 0, 5.65, 2.15, tombStoneMat);
    addBox(mGroup, 0.68, 0.20, 0.22, 0, 5.82, 2.15, tombStoneMat);

    // Pointed Gothic Arch Doorway Frame (ExtrudeGeometry) + Side Buttresses
    const archOuter = new THREE.Shape();
    archOuter.moveTo(-0.98, 0.56);
    archOuter.lineTo(-0.98, 2.25);
    archOuter.quadraticCurveTo(-0.92, 2.85, 0, 3.18);
    archOuter.quadraticCurveTo(0.92, 2.85, 0.98, 2.25);
    archOuter.lineTo(0.98, 0.56);
    archOuter.lineTo(0.74, 0.56);
    archOuter.lineTo(0.74, 2.22);
    archOuter.quadraticCurveTo(0.66, 2.68, 0, 2.94);
    archOuter.quadraticCurveTo(-0.66, 2.68, -0.74, 2.22);
    archOuter.lineTo(-0.74, 0.56);
    archOuter.closePath();
    const archGeom = new THREE.ExtrudeGeometry(archOuter, {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelThickness: 0.04,
      bevelSize: 0.04,
    });
    geometries.push(archGeom);
    const archMesh = new THREE.Mesh(archGeom, darkStoneMat);
    archMesh.position.set(0, 0, 1.98);
    archMesh.castShadow = true;
    mGroup.add(archMesh);

    // Side Stone Buttresses & Front Plinth Urn Finials
    for (const side of [-1, 1]) {
      addBox(mGroup, 0.38, 2.55, 0.45, side * 2.02, 1.75, -1.45, darkStoneMat);
      addBox(mGroup, 0.38, 2.55, 0.45, side * 2.02, 1.75, 0.35, darkStoneMat);

      const urnG = new THREE.CylinderGeometry(0.18, 0.12, 0.44, 8);
      geometries.push(urnG);
      const urn = new THREE.Mesh(urnG, tombStoneMat);
      urn.position.set(side * 2.05, 0.68, 2.25);
      urn.castShadow = false;
      mGroup.add(urn);
    }

    // Creeping Moss Clusters + Curved Organic Hanging Ivy Tendrils (TubeGeometry)
    const vineCoords: Array<[number, number, number, number]> = [
      [-1.75, 3.65, 1.9, 0.46],
      [-1.15, 4.25, 2.2, 0.36],
      [1.65, 3.55, 1.5, 0.42],
      [1.85, 0.65, 1.8, 0.38],
      [-1.95, 0.62, -0.8, 0.40],
    ];
    for (const [vx, vy, vz, vr] of vineCoords) {
      const vG = new THREE.DodecahedronGeometry(vr, 0);
      geometries.push(vG);
      const vM = new THREE.Mesh(vG, mossVineMat);
      vM.position.set(vx, vy, vz);
      vM.scale.set(1.25, 0.72, 1.15);
      mGroup.add(vM);
    }

    const ivyTendrils: THREE.Vector3[][] = [
      [
        new THREE.Vector3(-1.82, 3.65, 1.95),
        new THREE.Vector3(-1.92, 2.75, 2.05),
        new THREE.Vector3(-1.78, 1.85, 2.02),
        new THREE.Vector3(-1.88, 1.15, 1.92),
      ],
      [
        new THREE.Vector3(1.68, 3.62, 1.78),
        new THREE.Vector3(1.85, 2.85, 1.85),
        new THREE.Vector3(1.74, 2.05, 1.92),
      ],
      [
        new THREE.Vector3(-0.75, 4.65, 2.42),
        new THREE.Vector3(-1.25, 3.95, 2.38),
        new THREE.Vector3(-1.45, 3.35, 2.22),
      ],
    ];
    for (const pts of ivyTendrils) {
      const iCurve = new THREE.CatmullRomCurve3(pts);
      const iG = new THREE.TubeGeometry(iCurve, 10, 0.055, 5, false);
      geometries.push(iG);
      const iM = new THREE.Mesh(iG, mossVineMat);
      mGroup.add(iM);
    }

    // Side slit gothic windows (warm/emerald glow if lit)
    for (const side of [-1, 1]) {
      addBox(mGroup, 0.14, 1.05, 0.45, side * 1.95, 2.05, -0.65, interiorVariant === 'dark' ? ironMat : interiorMat, false);
    }

    // Flickering Votive Candles & Localized Light Spilling onto Threshold
    if (interiorVariant !== 'dark') {
      const candleMat = interiorVariant === 'amber' ? amberGlassMat : emeraldGlowMat;
      for (const [cx, cz] of [
        [-0.95, 2.48],
        [0.92, 2.52],
        [1.12, 2.36],
      ]) {
        const waxG = new THREE.CylinderGeometry(0.06, 0.07, 0.24, 7);
        const flameG = new THREE.SphereGeometry(0.045, 6, 6);
        geometries.push(waxG, flameG);
        const wax = new THREE.Mesh(waxG, boneMat);
        wax.position.set(cx, 0.50, cz);
        mGroup.add(wax);
        const flame = new THREE.Mesh(flameG, candleMat);
        flame.position.set(cx, 0.65, cz);
        flame.scale.set(0.8, 1.4, 0.8);
        mGroup.add(flame);
      }

      graveyardFakeLights.push({
        x: mx + Math.sin(rotY) * 2.55 * scale,
        y: terrainHeightAt(mx, mz) + 1.5 * scale,
        z: mz + Math.cos(rotY) * 2.55 * scale,
        color: interiorVariant === 'amber' ? 0xff932e : 0x34d399,
        radius: 8.5,
        intensity: 0.68,
      });
    }

    if (Math.abs(mx - centerX) > shadowCullX || Math.abs(mz - centerZ) > shadowCullZ) {
      mGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) child.castShadow = false;
      });
    }
    group.add(mGroup);
  };

  // Left & Right Hero Gothic Mausoleums flanking the North-West & North-East arena flanks
  buildGothicMausoleum(leftMausX, leftMausZ, 0.46, 1.04, 'amber');
  buildGothicMausoleum(rightMausX, rightMausZ, -0.46, 1.04, 'emerald');

  // Distant Background Crypts & Funerary Chapels behind the Rear Iron Fence (depth layers)
  buildGothicMausoleum(rearLeftCryptX, rearLeftCryptZ, 0.18, 0.86, 'dark');
  buildGothicMausoleum(rearRightCryptX, rearRightCryptZ, -0.15, 0.88, 'dark');
  buildGothicMausoleum(rearCenterCryptX, rearCenterCryptZ, 0.02, 0.92, 'dark');

  // Stone Sarcophagus with Shifted Lid & Subterranean Crypt Mound (Mid-Rear Left/Right, clear of lane & fence)
  const buildSarcophagus = (sx: number, sz: number, rotY: number) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(sx, terrainHeightAt(sx, sz) - 0.02, sz);
    sGroup.rotation.y = rotY;
    addBox(sGroup, 2.35, 0.22, 1.35, 0, 0.11, 0, darkStoneMat);
    addBox(sGroup, 1.95, 0.68, 0.98, 0, 0.56, 0, ashlarMat);
    const lid = addBox(sGroup, 2.08, 0.20, 1.06, 0.14, 0.98, 0.16, tombStoneMat);
    lid.rotation.y = 0.18;
    group.add(sGroup);
  };
  buildSarcophagus(centerX - 5.4, fenceZ + 1.85, 0.14);
  buildSarcophagus(centerX + 5.4, fenceZ + 1.85, -0.16);

  // ============================================================================
  // 7. VARIED GOTHIC TOMBSTONES, CROSSES, OBELISKS & ANGEL MONUMENTS
  // ============================================================================
  type TombVariant =
    | 'gothic_cross_slab'
    | 'celtic_cross'
    | 'rounded_rip'
    | 'crooked_cracked'
    | 'obelisk'
    | 'angel_pedestal'
    | 'twin_family';

  // Shared tombstone sub-geometries
  const tombSlabArchTopG = new THREE.CylinderGeometry(0.46, 0.46, 0.26, 14, 1, false, 0, Math.PI);
  tombSlabArchTopG.rotateZ(Math.PI / 2);
  tombSlabArchTopG.rotateY(Math.PI / 2);
  const tombCelticRingG = new THREE.TorusGeometry(0.36, 0.065, 6, 16);
  const tombRoundedTopG = new THREE.CylinderGeometry(0.49, 0.49, 0.26, 14, 1, false, 0, Math.PI);
  tombRoundedTopG.rotateZ(Math.PI / 2);
  tombRoundedTopG.rotateY(Math.PI / 2);
  const tombObeliskShaftG = new THREE.CylinderGeometry(0.18, 0.32, 2.1, 4);
  tombObeliskShaftG.rotateY(Math.PI / 4);
  const tombObeliskTipG = new THREE.ConeGeometry(0.18, 0.38, 4);
  tombObeliskTipG.rotateY(Math.PI / 4);
  const tombAngelBodyG = new THREE.CylinderGeometry(0.20, 0.28, 0.88, 8);
  const tombAngelHeadG = new THREE.SphereGeometry(0.16, 8, 8);
  const tombTwinTopG = new THREE.CylinderGeometry(0.25, 0.25, 0.24, 10, 1, false, 0, Math.PI);
  tombTwinTopG.rotateZ(Math.PI / 2);
  tombTwinTopG.rotateY(Math.PI / 2);
  geometries.push(
    tombSlabArchTopG, tombCelticRingG, tombRoundedTopG,
    tombObeliskShaftG, tombObeliskTipG, tombAngelBodyG, tombAngelHeadG, tombTwinTopG
  );

  const buildTombstone = (tx: number, tz: number, variant: TombVariant, rotY: number, tiltZ = 0, scale = 1.0) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, terrainHeightAt(tx, tz) - 0.03, tz);
    tGroup.rotation.set(0, rotY, tiltZ);
    tGroup.scale.setScalar(scale);

    // Base plinth
    addBox(tGroup, 1.18, 0.26, 0.78, 0, 0.13, 0, darkStoneMat);

    if (variant === 'gothic_cross_slab') {
      addBox(tGroup, 0.92, 1.35, 0.26, 0, 0.92, 0, tombStoneMat);
      const top = new THREE.Mesh(tombSlabArchTopG, tombStoneMat);
      top.position.y = 1.60;
      top.castShadow = true;
      tGroup.add(top);
      // Relief carved cross on front face
      addBox(tGroup, 0.14, 0.68, 0.08, 0, 1.15, 0.15, darkStoneMat, false);
      addBox(tGroup, 0.44, 0.14, 0.08, 0, 1.28, 0.15, darkStoneMat, false);
    } else if (variant === 'celtic_cross') {
      addBox(tGroup, 0.28, 1.95, 0.22, 0, 1.22, 0, tombStoneMat);
      addBox(tGroup, 1.02, 0.24, 0.22, 0, 1.62, 0, tombStoneMat);
      const ring = new THREE.Mesh(tombCelticRingG, darkStoneMat);
      ring.position.set(0, 1.62, 0);
      tGroup.add(ring);
    } else if (variant === 'rounded_rip') {
      addBox(tGroup, 0.98, 1.18, 0.26, 0, 0.85, 0, tombStoneMat);
      const top = new THREE.Mesh(tombRoundedTopG, tombStoneMat);
      top.position.y = 1.44;
      tGroup.add(top);
      addBox(tGroup, 0.62, 0.34, 0.06, 0, 1.05, 0.15, darkStoneMat, false);
    } else if (variant === 'crooked_cracked') {
      addBox(tGroup, 0.88, 1.42, 0.24, 0, 0.95, 0, darkStoneMat);
      addBox(tGroup, 0.42, 0.22, 0.28, -0.22, 1.68, 0, tombStoneMat);
      addBox(tGroup, 0.48, 0.28, 0.12, -0.22, 0.45, 0.14, mossVineMat, false);
    } else if (variant === 'obelisk') {
      addBox(tGroup, 0.84, 0.45, 0.84, 0, 0.46, 0, ashlarMat);
      const shaft = new THREE.Mesh(tombObeliskShaftG, tombStoneMat);
      shaft.position.y = 1.72;
      shaft.castShadow = true;
      tGroup.add(shaft);
      const tip = new THREE.Mesh(tombObeliskTipG, darkStoneMat);
      tip.position.y = 2.96;
      tGroup.add(tip);
    } else if (variant === 'angel_pedestal') {
      addBox(tGroup, 0.92, 1.15, 0.82, 0, 0.82, 0, ashlarMat);
      // Weathered stone funerary figure + wings
      const body = new THREE.Mesh(tombAngelBodyG, tombStoneMat);
      body.position.y = 1.82;
      tGroup.add(body);
      const head = new THREE.Mesh(tombAngelHeadG, tombStoneMat);
      head.position.y = 2.38;
      tGroup.add(head);
      for (const s of [-1, 1]) {
        const wing = addBox(tGroup, 0.45, 0.62, 0.08, s * 0.28, 1.98, -0.14, darkStoneMat);
        wing.rotation.set(0, -s * 0.35, s * 0.35);
      }
    } else {
      for (const s of [-1, 1]) {
        addBox(tGroup, 0.50, 1.25, 0.24, s * 0.32, 0.85, 0, tombStoneMat);
        const top = new THREE.Mesh(tombTwinTopG, tombStoneMat);
        top.position.set(s * 0.32, 1.48, 0);
        tGroup.add(top);
      }
    }

    if (Math.abs(tx - centerX) > shadowCullX || Math.abs(tz - centerZ) > shadowCullZ) {
      tGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) child.castShadow = false;
      });
    }
    group.add(tGroup);
  };

  const tombSpecs: Array<[number, number, TombVariant, number, number, number]> = [
    // Left Cemetery Plots (visible mid & foreground)
    [westEdge - 3.8, centerZ - 2.1, 'gothic_cross_slab', 1.35, 0.0, 1.04],
    [westEdge - 7.1, centerZ - 1.5, 'celtic_cross', 1.22, -0.06, 1.0],
    [westEdge - 6.0, centerZ + 3.8, 'gothic_cross_slab', 0.42, 0.05, 1.06],
    [westEdge - 3.2, centerZ + 5.1, 'crooked_cracked', 1.15, -0.14, 0.96],
    [westEdge - 8.2, centerZ + 4.4, 'rounded_rip', 0.85, 0.08, 0.95],
    [westEdge - 2.4, northEdge - 3.8, 'obelisk', 0.15, 0.0, 0.95],
    [westEdge - 4.5, northEdge - 3.9, 'rounded_rip', 0.24, -0.05, 0.92],

    // Right Cemetery Plots (visible mid & foreground)
    [eastEdge + 3.8, centerZ - 2.1, 'celtic_cross', -1.30, 0.04, 1.04],
    [eastEdge + 7.1, centerZ - 1.4, 'angel_pedestal', -1.15, 0.0, 1.0],
    [eastEdge + 6.0, centerZ + 3.8, 'gothic_cross_slab', -0.45, -0.04, 1.06],
    [eastEdge + 3.2, centerZ + 5.1, 'twin_family', -1.10, 0.0, 0.95],
    [eastEdge + 8.2, centerZ + 4.4, 'crooked_cracked', -0.82, 0.13, 0.98],
    [eastEdge + 2.4, northEdge - 3.8, 'obelisk', -0.15, 0.0, 0.95],
    [eastEdge + 4.5, northEdge - 3.9, 'rounded_rip', -0.22, 0.06, 0.92],

    // Background Cemetery Beyond the Fence (visible through gate & railings!)
    [centerX - 1.5, fenceZ - 3.8, 'celtic_cross', 0.1, -0.04, 0.98],
    [centerX + 1.6, fenceZ - 4.2, 'gothic_cross_slab', -0.12, 0.05, 0.95],
    [centerX - 5.2, fenceZ - 3.0, 'angel_pedestal', 0.18, 0.0, 0.96],
    [centerX + 5.4, fenceZ - 3.1, 'obelisk', -0.15, 0.0, 1.0],
    [centerX - 8.4, fenceZ - 2.4, 'crooked_cracked', 0.25, -0.12, 0.92],
    [centerX + 8.6, fenceZ - 2.4, 'rounded_rip', -0.22, 0.08, 0.94],
  ];

  for (const [tx, tz, variant, rotY, tiltZ, sc] of tombSpecs) {
    buildTombstone(tx, tz, variant, rotY, tiltZ, sc);
  }

  // ============================================================================
  // 8. ZOMBIE HANDS EMERGING FROM VIOLATED GRAVES + SKULLS, BONES & WOOD SIGN
  // ============================================================================
  const emergingHands: Array<{ pivot: THREE.Group; phase: number }> = [];

  const buildZombieHandGrave = (zx: number, zz: number, rotY: number, scale = 1.0, phase = 0) => {
    const zGroup = new THREE.Group();
    zGroup.position.set(zx, terrainHeightAt(zx, zz) - 0.02, zz);
    zGroup.rotation.y = rotY;
    zGroup.scale.setScalar(scale);

    // Churned dark earth burial mound + dirt clods
    const moundG = new THREE.SphereGeometry(1.15, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.46);
    moundG.scale(1.22, 0.42, 0.92);
    geometries.push(moundG);
    const mound = new THREE.Mesh(moundG, dirtMoundMat);
    mound.position.y = 0.02;
    mound.castShadow = true;
    mound.receiveShadow = true;
    zGroup.add(mound);

    const rngZ = makeRng(Math.floor(Math.abs(zx * 37 + zz * 53)) + 901);
    for (let c = 0; c < 8; c++) {
      const ang = (c / 8) * Math.PI * 2 + rngZ() * 0.4;
      const dist = 0.45 + rngZ() * 0.65;
      const clodG = new THREE.DodecahedronGeometry(0.11 + rngZ() * 0.08, 0);
      geometries.push(clodG);
      const clod = new THREE.Mesh(clodG, dirtMoundMat);
      clod.position.set(Math.cos(ang) * dist, 0.08, Math.sin(ang) * dist * 0.8);
      zGroup.add(clod);
    }

    // Broken wooden coffin plank jutting out of violated grave
    const plank = addBox(zGroup, 0.72, 0.08, 0.24, -0.45, 0.24, 0.28, woodPlankMat);
    plank.rotation.set(0.2, 0.35, 0.42);

    // Sculpted Stylized 3D Zombie Arm + Hand Reaching Skyward
    const armPivot = new THREE.Group();
    armPivot.name = 'zombie_emerging_hand';
    armPivot.position.set(0.06, 0.22, 0.02);
    armPivot.rotation.set(0.08, 0.15, -0.08);
    animatedExclude.add(armPivot);
    emergingHands.push({ pivot: armPivot, phase });

    // Tattered sleeve cuff at dirt break
    const cuffG = new THREE.CylinderGeometry(0.16, 0.20, 0.26, 8);
    geometries.push(cuffG);
    const cuff = new THREE.Mesh(cuffG, zombieTatterMat);
    cuff.position.y = 0.12;
    cuff.castShadow = false;
    armPivot.add(cuff);

    // Forearm + wrist
    const foreG = new THREE.CylinderGeometry(0.10, 0.13, 0.62, 8);
    geometries.push(foreG);
    const forearm = new THREE.Mesh(foreG, zombieSkinMat);
    forearm.position.y = 0.48;
    forearm.castShadow = true;
    armPivot.add(forearm);

    // Sculpted palm
    const palmG = new THREE.BoxGeometry(0.28, 0.24, 0.12);
    geometries.push(palmG);
    const palm = new THREE.Mesh(palmG, zombieSkinMat);
    palm.position.y = 0.86;
    palm.castShadow = false;
    armPivot.add(palm);

    // 4 Clawed Curled Zombie Fingers + Thumb
    for (let f = 0; f < 4; f++) {
      const fx = -0.105 + f * 0.07;
      const fBase = new THREE.Group();
      fBase.position.set(fx, 0.96, 0);
      fBase.rotation.set(0.28 + (f % 2) * 0.12, 0, (f - 1.5) * -0.10);

      const seg1G = new THREE.CylinderGeometry(0.025, 0.032, 0.16, 6);
      geometries.push(seg1G);
      const seg1 = new THREE.Mesh(seg1G, zombieSkinMat);
      seg1.position.y = 0.08;
      fBase.add(seg1);

      const seg2G = new THREE.CylinderGeometry(0.016, 0.024, 0.13, 6);
      geometries.push(seg2G);
      const seg2 = new THREE.Mesh(seg2G, zombieSkinMat);
      seg2.position.set(0, 0.19, 0.03);
      seg2.rotation.x = 0.55;
      fBase.add(seg2);

      armPivot.add(fBase);
    }

    const thumbG = new THREE.CylinderGeometry(0.024, 0.032, 0.18, 6);
    geometries.push(thumbG);
    const thumb = new THREE.Mesh(thumbG, zombieSkinMat);
    thumb.position.set(0.17, 0.86, 0.05);
    thumb.rotation.set(0.35, 0, -0.68);
    armPivot.add(thumb);

    zGroup.add(armPivot);

    // Small weathered headstone right behind the violated grave
    buildTombstone(zx - Math.sin(rotY) * 1.15, zz - Math.cos(rotY) * 1.15, 'crooked_cracked', rotY, 0.10, 0.82);

    group.add(zGroup);
  };

  // Hero Left & Right Emerging Zombie-Hand Graves (matching Image 1 left & right mid-ground!)
  buildZombieHandGrave(westEdge - 4.8, centerZ + 1.35, 0.35, 1.08, 0.0);
  buildZombieHandGrave(eastEdge + 4.8, centerZ + 1.25, -0.38, 1.08, 2.3);

  // Stylized Sculpted Skulls & Crossed Bones Scattered on Ground
  const buildSkullAndBones = (sx: number, sz: number, rotY: number, scale = 1.0) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(sx, terrainHeightAt(sx, sz) - 0.01, sz);
    sGroup.rotation.y = rotY;
    sGroup.scale.setScalar(scale);

    const craniumG = new THREE.SphereGeometry(0.24, 10, 8);
    geometries.push(craniumG);
    const cranium = new THREE.Mesh(craniumG, boneMat);
    cranium.position.set(0, 0.22, 0);
    cranium.scale.set(0.95, 1.05, 1.08);
    cranium.castShadow = true;
    sGroup.add(cranium);

    addBox(sGroup, 0.22, 0.15, 0.22, 0, 0.11, 0.14, boneMat);

    // Dark recessed eye sockets
    const eyeG = new THREE.SphereGeometry(0.06, 6, 6);
    geometries.push(eyeG);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeG, ironMat);
      eye.position.set(side * 0.085, 0.23, 0.21);
      sGroup.add(eye);
    }

    // Scattered femur bone nearby
    const boneG = new THREE.CylinderGeometry(0.04, 0.04, 0.56, 6);
    boneG.rotateZ(Math.PI / 2);
    geometries.push(boneG);
    const bone = new THREE.Mesh(boneG, boneMat);
    bone.position.set(0.36, 0.06, 0.22);
    bone.rotation.y = 0.55;
    sGroup.add(bone);

    group.add(sGroup);
  };
  buildSkullAndBones(eastEdge + 2.7, southEdge + 1.15, -0.35, 1.05);
  buildSkullAndBones(westEdge - 3.2, centerZ + 3.8, 0.65, 0.92);

  // ============================================================================
  // 9. WOODEN BARRELS, COFFIN CRATES, SKULL WARNING SIGN & PICKET FENCES
  // ============================================================================
  const buildWoodenBarrel = (bx: number, bz: number, scale = 1.0) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, terrainHeightAt(bx, bz) - 0.02, bz);
    bGroup.scale.setScalar(scale);

    const bodyG = new THREE.CylinderGeometry(0.36, 0.34, 0.92, 10);
    geometries.push(bodyG);
    const body = new THREE.Mesh(bodyG, woodPlankMat);
    body.position.y = 0.46;
    body.castShadow = true;
    body.receiveShadow = true;
    bGroup.add(body);

    const bulgeG = new THREE.CylinderGeometry(0.41, 0.41, 0.42, 10);
    geometries.push(bulgeG);
    const bulge = new THREE.Mesh(bulgeG, woodPlankMat);
    bulge.position.y = 0.46;
    bGroup.add(bulge);

    for (const hy of [0.20, 0.72]) {
      const hoopG = new THREE.TorusGeometry(0.39, 0.032, 6, 14);
      hoopG.rotateX(Math.PI / 2);
      geometries.push(hoopG);
      const hoop = new THREE.Mesh(hoopG, ironMat);
      hoop.position.y = hy;
      bGroup.add(hoop);
    }

    group.add(bGroup);
  };

  buildWoodenBarrel(westEdge - 2.1, northEdge + 2.9, 0.95);
  buildWoodenBarrel(eastEdge + 2.1, northEdge + 2.9, 0.95);
  buildWoodenBarrel(eastEdge + 7.5, centerZ + 0.6, 0.90);
  buildWoodenBarrel(westEdge - 7.3, centerZ + 1.9, 0.92);

  // Wooden Grave-Digger Crate + Coil of Rope + Leaning Rusty Shovel near left mid-ground barrel
  const crateGroup = new THREE.Group();
  const crateX = westEdge - 7.3;
  const crateZ = centerZ + 0.7;
  crateGroup.position.set(crateX, terrainHeightAt(crateX, crateZ) - 0.02, crateZ);
  crateGroup.rotation.y = 0.28;
  addBox(crateGroup, 0.85, 0.72, 0.68, 0, 0.36, 0, woodPlankMat);
  addBox(crateGroup, 0.90, 0.10, 0.72, 0, 0.66, 0, woodPlankMat);
  addBox(crateGroup, 0.88, 0.08, 0.70, 0, 0.14, 0, ironMat, false);

  // Coiled rope atop crate
  const ropeG = new THREE.TorusGeometry(0.18, 0.042, 6, 14);
  ropeG.rotateX(Math.PI / 2);
  geometries.push(ropeG);
  const rope = new THREE.Mesh(ropeG, reedMat);
  rope.position.set(0.05, 0.75, 0.02);
  crateGroup.add(rope);

  // Leaning wooden-handled grave-digger shovel
  const shovelPivot = new THREE.Group();
  shovelPivot.position.set(0.56, 0.02, 0.12);
  shovelPivot.rotation.set(-0.18, 0.15, 0.24);
  const handleG = new THREE.CylinderGeometry(0.028, 0.032, 1.35, 6);
  const bladeG = new THREE.BoxGeometry(0.24, 0.30, 0.03);
  geometries.push(handleG, bladeG);
  const handle = new THREE.Mesh(handleG, woodPlankMat);
  handle.position.y = 0.68;
  handle.castShadow = true;
  shovelPivot.add(handle);
  const blade = new THREE.Mesh(bladeG, ironMat);
  blade.position.y = 0.14;
  blade.castShadow = true;
  shovelPivot.add(blade);
  crateGroup.add(shovelPivot);
  group.add(crateGroup);

  // Sculpted Organic Mossy Fieldstone Boulders & Stone Clusters
  const rockRng = makeRng(77315);
  const baseRockG = new THREE.IcosahedronGeometry(0.52, 1);
  const rPos = baseRockG.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rPos.count; i++) {
    const rx = rPos.getX(i);
    const ry = rPos.getY(i);
    const rz = rPos.getZ(i);
    const n = 0.84 + Math.sin(rx * 5.2 + ry * 3.7 + rz * 4.4) * 0.18;
    rPos.setXYZ(i, rx * n, ry * 0.72 * n, rz * n);
  }
  baseRockG.computeVertexNormals();
  geometries.push(baseRockG);

  const rockSpots: Array<[number, number, number]> = [
    [westEdge - 5.9, southEdge + 1.65, 0.72],
    [westEdge - 2.1, southEdge + 1.65, 0.56],
    [eastEdge + 3.4, southEdge + 2.45, 0.65],
    [eastEdge + 6.5, southEdge + 2.55, 0.72],
    [westEdge - 8.6, northEdge + 2.8, 0.78],
    [eastEdge + 8.6, northEdge + 2.8, 0.78],
    [westEdge - 6.8, northEdge - 5.8, 0.76],
    [eastEdge + 6.8, northEdge - 5.8, 0.76],
  ];
  for (const [bx, bz, bs] of rockSpots) {
    const rMesh = new THREE.Mesh(baseRockG, darkStoneMat);
    rMesh.position.set(bx, terrainHeightAt(bx, bz) + 0.14 * bs, bz);
    rMesh.rotation.set(rockRng() * 0.4, rockRng() * Math.PI * 2, rockRng() * 0.4);
    rMesh.scale.set(bs * (1.0 + rockRng() * 0.35), bs * 0.85, bs * (0.9 + rockRng() * 0.3));
    rMesh.castShadow = true;
    rMesh.receiveShadow = true;
    group.add(rMesh);
  }

  // Bottom-Right Foreground Danger Sign with Skull Emblem (explicitly requested in prompt!)
  const signGroup = new THREE.Group();
  const signX = eastEdge + 4.7;
  const signZ = southEdge + 1.05;
  signGroup.position.set(signX, terrainHeightAt(signX, signZ) - 0.02, signZ);
  signGroup.rotation.set(0.08, -0.36, -0.06);

  addBox(signGroup, 0.14, 1.55, 0.14, -0.45, 0.75, 0, woodPlankMat);
  addBox(signGroup, 0.14, 1.55, 0.14, 0.45, 0.75, 0, woodPlankMat);
  const board = addBox(signGroup, 1.38, 1.15, 0.10, 0, 1.15, 0.06, woodPlankMat);
  const signFaceG = new THREE.PlaneGeometry(1.26, 1.04);
  geometries.push(signFaceG);
  const signFace = new THREE.Mesh(signFaceG, skullSignMat);
  signFace.position.set(0, 1.15, 0.12);
  signGroup.add(signFace);
  void board;
  group.add(signGroup);

  // Low Deteriorated Wooden Picket Fences Framing Foreground Left & Right Corners
  const buildBrokenWoodFence = (fx: number, fz: number, rotY: number, pickets = 6) => {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx, terrainHeightAt(fx, fz) - 0.02, fz);
    fGroup.rotation.y = rotY;
    const span = pickets * 0.72;
    addBox(fGroup, span, 0.12, 0.08, 0, 0.45, 0, woodPlankMat);
    addBox(fGroup, span, 0.12, 0.08, 0, 1.05, 0, woodPlankMat);

    for (let i = 0; i < pickets; i++) {
      const px = -span * 0.5 + 0.36 + i * 0.72;
      const pH = 1.25 + ((i * 7) % 3) * 0.16;
      const p = addBox(fGroup, 0.22, pH, 0.10, px, pH * 0.5, 0.04, woodPlankMat);
      p.rotation.z = ((i % 3) - 1) * 0.06;

      const tipG = new THREE.ConeGeometry(0.14, 0.26, 4);
      tipG.rotateY(Math.PI / 4);
      geometries.push(tipG);
      const tip = new THREE.Mesh(tipG, woodPlankMat);
      tip.position.set(px, pH + 0.12, 0.04);
      fGroup.add(tip);
    }
    group.add(fGroup);
  };
  buildBrokenWoodFence(westEdge - 5.2, southEdge + 4.05, 0.24, 6);
  buildBrokenWoodFence(eastEdge + 5.2, southEdge + 4.05, -0.24, 6);

  // ============================================================================
  // 10. SCULPTED GNARLED DEAD TREES WITH TWISTED BRANCHES & SURFACE ROOTS
  // ============================================================================
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 1.8, 0.12),
    new THREE.Vector3(-0.32, 3.8, -0.18),
    new THREE.Vector3(0.18, 5.8, 0.10),
    new THREE.Vector3(-0.15, 7.6, -0.05),
  ]);
  const sharedTreeTrunkG = new THREE.TubeGeometry(trunkCurve, 14, 0.52, 8, false);
  const tTrunkPos = sharedTreeTrunkG.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tTrunkPos.count; i++) {
    const y = tTrunkPos.getY(i);
    const t = THREE.MathUtils.clamp(y / 7.6, 0, 1);
    const taper = THREE.MathUtils.lerp(1.45, 0.22, Math.pow(t, 0.78));
    const cPt = trunkCurve.getPoint(t);
    tTrunkPos.setX(i, cPt.x + (tTrunkPos.getX(i) - cPt.x) * taper);
    tTrunkPos.setZ(i, cPt.z + (tTrunkPos.getZ(i) - cPt.z) * taper);
  }
  sharedTreeTrunkG.computeVertexNormals();
  geometries.push(sharedTreeTrunkG);

  const sharedTreeLimbGeoms: THREE.BufferGeometry[] = [];
  const treeLimbSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-0.18, 4.1, 0.05, -2.1, 6.2, 0.7, 0.22],
    [0.12, 4.5, -0.10, 2.3, 6.5, -0.5, 0.21],
    [-0.08, 5.5, 0.08, -1.6, 7.8, -0.9, 0.16],
    [0.14, 5.9, 0.10, 1.8, 8.1, 0.85, 0.15],
    [-0.15, 6.8, -0.05, -0.9, 8.9, 0.4, 0.11],
    [0.05, 7.1, 0.02, 1.1, 9.1, -0.35, 0.10],
  ];
  for (const [x0, y0, z0, x1, y1, z1, rad] of treeLimbSpecs) {
    const xm = (x0 + x1) * 0.5 + (x1 > x0 ? -0.35 : 0.35);
    const ym = (y0 + y1) * 0.5 + 0.42;
    const zm = (z0 + z1) * 0.5;
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x0, y0, z0),
      new THREE.Vector3(xm, ym, zm),
      new THREE.Vector3(x1, y1, z1),
    ]);
    const bG = new THREE.TubeGeometry(bCurve, 8, rad, 6, false);
    const bPos = bG.attributes.position as THREE.BufferAttribute;
    const segLen = Math.max(0.5, Math.hypot(x1 - x0, y1 - y0, z1 - z0));
    for (let i = 0; i < bPos.count; i++) {
      const dFrac = THREE.MathUtils.clamp(
        Math.hypot(bPos.getX(i) - x0, bPos.getY(i) - y0, bPos.getZ(i) - z0) / segLen,
        0,
        1
      );
      const s = 1.0 - dFrac * 0.78;
      const pt = bCurve.getPoint(dFrac);
      bPos.setXYZ(
        i,
        pt.x + (bPos.getX(i) - pt.x) * s,
        pt.y + (bPos.getY(i) - pt.y) * s,
        pt.z + (bPos.getZ(i) - pt.z) * s
      );
    }
    bG.computeVertexNormals();
    geometries.push(bG);
    sharedTreeLimbGeoms.push(bG);
  }

  const sharedTreeRootGeoms: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 5; r++) {
    const ang = (r / 5) * Math.PI * 2 + 0.3;
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.22, 0.92, Math.sin(ang) * 0.22),
      new THREE.Vector3(Math.cos(ang) * 0.92, 0.28, Math.sin(ang) * 0.92),
      new THREE.Vector3(Math.cos(ang) * 1.68, -0.06, Math.sin(ang) * 1.68),
    ]);
    const rG = new THREE.TubeGeometry(rCurve, 8, 0.22, 6, false);
    const rPos = rG.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const radDist = Math.hypot(rPos.getX(i), rPos.getZ(i));
      const t = THREE.MathUtils.clamp((radDist - 0.22) / 1.46, 0, 1);
      const s = 1.0 - t * 0.72;
      const pt = rCurve.getPoint(t);
      rPos.setXYZ(
        i,
        pt.x + (rPos.getX(i) - pt.x) * s,
        pt.y + (rPos.getY(i) - pt.y) * s,
        pt.z + (rPos.getZ(i) - pt.z) * s
      );
    }
    rG.computeVertexNormals();
    geometries.push(rG);
    sharedTreeRootGeoms.push(rG);
  }

  const sharedTreeMossGeoms: THREE.BufferGeometry[] = [];
  for (const [vx, vy, vz, vLen] of [
    [-1.4, 5.8, 0.45, 1.35],
    [1.6, 6.1, -0.32, 1.45],
    [-0.9, 7.2, -0.55, 1.15],
  ]) {
    const mCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(vx, vy, vz),
      new THREE.Vector3(vx + 0.08, vy - vLen * 0.5, vz + 0.05),
      new THREE.Vector3(vx - 0.04, vy - vLen, vz - 0.03),
    ]);
    const mG = new THREE.TubeGeometry(mCurve, 6, 0.045, 4, false);
    geometries.push(mG);
    sharedTreeMossGeoms.push(mG);
  }

  const buildGnarledDeadTree = (tx: number, tz: number, rotY: number, scale = 1.0) => {
    const castTreeShadow = Math.abs(tx - centerX) <= shadowCullX && Math.abs(tz - centerZ) <= shadowCullZ;
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, terrainHeightAt(tx, tz) - 0.05, tz);
    tGroup.rotation.y = rotY;
    tGroup.scale.setScalar(scale);

    const trunk = new THREE.Mesh(sharedTreeTrunkG, deadBarkMat);
    trunk.castShadow = castTreeShadow;
    trunk.receiveShadow = true;
    tGroup.add(trunk);

    for (let i = 0; i < sharedTreeLimbGeoms.length; i++) {
      const bMesh = new THREE.Mesh(sharedTreeLimbGeoms[i], deadBarkMat);
      bMesh.castShadow = castTreeShadow;
      tGroup.add(bMesh);
    }

    for (let i = 0; i < sharedTreeRootGeoms.length; i++) {
      const rMesh = new THREE.Mesh(sharedTreeRootGeoms[i], deadBarkMat);
      rMesh.castShadow = castTreeShadow;
      tGroup.add(rMesh);
    }

    for (let i = 0; i < sharedTreeMossGeoms.length; i++) {
      const mMesh = new THREE.Mesh(sharedTreeMossGeoms[i], mossVineMat);
      tGroup.add(mMesh);
    }

    group.add(tGroup);
  };

  const deadTreeSpecs: Array<[number, number, number, number]> = [
    // Foreground left & right hero framing dead trees
    [westEdge - 8.4, southEdge + 0.9, 0.4, 1.16],
    [eastEdge + 8.4, southEdge + 0.9, -0.5, 1.16],
    // Midground outer trees
    [westEdge - 9.8, centerZ - 1.2, 1.1, 1.10],
    [eastEdge + 9.8, centerZ - 1.2, -1.2, 1.10],
    [westEdge - 9.2, northEdge - 2.2, 0.7, 1.15],
    [eastEdge + 9.2, northEdge - 2.2, -0.8, 1.15],
    // Rear cemetery silhouette dead trees behind iron fence
    [centerX - 16.5, fenceZ - 3.4, 0.2, 1.12],
    [centerX + 16.5, fenceZ - 3.4, -0.3, 1.12],
    [centerX - 6.8, fenceZ - 7.6, 1.6, 1.22],
    [centerX + 6.8, fenceZ - 7.6, -1.4, 1.22],
  ];
  for (const [tx, tz, rY, sc] of deadTreeSpecs) {
    buildGnarledDeadTree(tx, tz, rY, sc);
  }

  // ============================================================================
  // 11. PATH-SIDE SHEPHERD HOOK LANTERNS (WARM AMBER LIGHTING CONTRAST)
  // ============================================================================
  const buildPathLanternPost = (lx: number, lz: number, hookDirX: number, phase: number, withLight: boolean) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(lx, terrainHeightAt(lx, lz) - 0.02, lz);

    addBox(pGroup, 0.42, 0.28, 0.42, 0, 0.14, 0, darkStoneMat);
    const postG = new THREE.CylinderGeometry(0.055, 0.08, 2.55, 8);
    geometries.push(postG);
    const post = new THREE.Mesh(postG, ironMat);
    post.position.y = 1.42;
    post.castShadow = true;
    pGroup.add(post);

    const arm = addBox(pGroup, 0.56, 0.06, 0.06, hookDirX * 0.26, 2.66, 0, ironMat, false);
    arm.rotation.z = hookDirX * 0.12;

    attachIronLantern(pGroup, hookDirX * 0.48, 2.04, 0, 0.92, withLight, [lx + hookDirX * 0.48, lz], phase);
    group.add(pGroup);
  };

  buildPathLanternPost(westEdge - 5.2, southEdge - 0.8, 1, 0.5, true);
  buildPathLanternPost(eastEdge + 5.2, southEdge - 0.8, -1, 1.9, true);
  buildPathLanternPost(westEdge - 2.3, northEdge - 1.7, -1, 3.1, false);
  buildPathLanternPost(eastEdge + 2.3, northEdge - 1.7, 1, 4.4, false);

  // ============================================================================
  // 12. INSTANCED DARK MOSSY BUSHES & 3D GRASS TUFTS (ZERO BLACK HULLS)
  // ============================================================================
  const bushSpots: Array<[number, number, number]> = [
    [westEdge - 6.8, northEdge - 3.4, 0.92],
    [eastEdge + 6.8, northEdge - 3.4, 0.92],
    [westEdge - 8.2, centerZ - 4.2, 1.0],
    [eastEdge + 8.2, centerZ - 4.2, 1.0],
    [westEdge - 8.2, southEdge + 3.6, 0.92],
    [eastEdge + 8.2, southEdge + 3.6, 0.92],
    [centerX - 8.2, fenceZ + 1.1, 0.88],
    [centerX + 8.2, fenceZ + 1.1, 0.88],
    [centerX - 13.8, fenceZ - 2.0, 0.92],
    [centerX + 13.8, fenceZ - 2.0, 0.92],
  ];
  const bushG = new THREE.DodecahedronGeometry(0.58, 1);
  geometries.push(bushG);
  const bushInst = new THREE.InstancedMesh(bushG, darkBushMat, bushSpots.length);
  bushInst.castShadow = true;
  bushInst.receiveShadow = true;
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < bushSpots.length; i++) {
    const [bx, bz, bs] = bushSpots[i];
    bDummy.position.set(bx, terrainHeightAt(bx, bz) + 0.24 * bs, bz);
    bDummy.scale.set(bs * 1.28, bs * 0.78, bs * 1.18);
    bDummy.rotation.set(0, i * 1.1, 0);
    bDummy.updateMatrix();
    bushInst.setMatrixAt(i, bDummy.matrix);
  }
  bushInst.instanceMatrix.needsUpdate = true;
  bushInst.matrixAutoUpdate = false;
  bushInst.updateMatrix();
  bushInst.computeBoundingSphere();
  group.add(bushInst);

  // Volumetric 3D Grass Tufts (merged 5-blade tuft geometry instanced 64 times)
  const rngTuft = makeRng(77401);
  const bladeParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2;
    const h = 0.28 + (b % 2) * 0.10;
    const bg = new THREE.ConeGeometry(0.045, h, 4);
    bg.translate(0, h * 0.5, 0);
    bg.rotateZ((b % 2 === 0 ? 1 : -1) * 0.22);
    bg.rotateY(ang);
    bg.translate(Math.cos(ang) * 0.06, 0, Math.sin(ang) * 0.06);
    bladeParts.push(bg);
  }
  const mergedTuftG = BufferGeometryUtils.mergeGeometries(bladeParts, false);
  for (const bp of bladeParts) bp.dispose();
  geometries.push(mergedTuftG);

  const tuftCoords: Array<[number, number, number]> = [];
  for (let i = 0; i < 64; i++) {
    const side = i % 4;
    let gx = 0;
    let gz = 0;
    if (side === 0) {
      gx = westEdge - 1.6 - rngTuft() * 7.5;
      gz = northEdge - 3.0 + rngTuft() * (rows + 7.5);
    } else if (side === 1) {
      gx = eastEdge + 1.6 + rngTuft() * 7.5;
      gz = northEdge - 3.0 + rngTuft() * (rows + 7.5);
    } else if (side === 2) {
      gx = westEdge - 5.0 + rngTuft() * (cols + 10.0);
      gz = northEdge - 1.4 - rngTuft() * 3.5;
    } else {
      gx = westEdge - 6.0 + rngTuft() * (cols + 12.0);
      gz = southEdge + 0.8 + rngTuft() * 3.2;
    }
    if (Math.hypot(gx - puddleX, gz - puddleZ) < 1.55) continue;
    tuftCoords.push([gx, gz, 0.78 + rngTuft() * 0.55]);
  }
  if (tuftCoords.length > 0) {
    const tuftInst = new THREE.InstancedMesh(mergedTuftG, mossVineMat, tuftCoords.length);
    tuftInst.receiveShadow = true;
    const tDummy = new THREE.Object3D();
    for (let i = 0; i < tuftCoords.length; i++) {
      const [tx, tz, ts] = tuftCoords[i];
      tDummy.position.set(tx, terrainHeightAt(tx, tz) - 0.01, tz);
      tDummy.rotation.set(0, i * 0.9, 0);
      tDummy.scale.setScalar(ts);
      tDummy.updateMatrix();
      tuftInst.setMatrixAt(i, tDummy.matrix);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    tuftInst.matrixAutoUpdate = false;
    tuftInst.updateMatrix();
    tuftInst.computeBoundingSphere();
    group.add(tuftInst);
  }

  // ============================================================================
  // 13. FULL-MOON MIDNIGHT SKY, CLOUDS, PERIMETER GROUND MIST & FLOATING MOTES
  // ============================================================================
  const skyTex = getCachedTex(
    1024,
    384,
    (ctx, w, h) => {
      const rng = makeRng(77501);
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#040b18');
      grad.addColorStop(0.55, '#0b1b32');
      grad.addColorStop(1, '#142a3a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle night stars
      for (let i = 0; i < 190; i++) {
        ctx.fillStyle = `rgba(219, 234, 254, ${0.22 + rng() * 0.55})`;
        ctx.fillRect(rng() * w, rng() * h * 0.65, 1.5, 1.5);
      }

      // Luminous Large Full Moon (centered slightly right behind the iron gate, like Image 1!)
      const mx = w * 0.54;
      const my = h * 0.36;
      const halo = ctx.createRadialGradient(mx, my, 20, mx, my, 155);
      halo.addColorStop(0, 'rgba(235, 246, 255, 0.85)');
      halo.addColorStop(0.28, 'rgba(147, 197, 253, 0.34)');
      halo.addColorStop(0.65, 'rgba(56, 130, 196, 0.10)');
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, 155, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#eff6ff';
      ctx.beginPath();
      ctx.arc(mx, my, 44, 0, Math.PI * 2);
      ctx.fill();

      // Subtle moon craters
      ctx.fillStyle = 'rgba(148, 178, 212, 0.25)';
      ctx.beginPath();
      ctx.arc(mx - 14, my - 10, 10, 0, Math.PI * 2);
      ctx.arc(mx + 16, my + 8, 12, 0, Math.PI * 2);
      ctx.arc(mx - 4, my + 18, 7, 0, Math.PI * 2);
      ctx.fill();

      // Wispy night clouds drifting across the sky
      for (let c = 0; c < 18; c++) {
        const cx = rng() * w;
        const cy = 50 + rng() * (h * 0.52);
        const cw = 85 + rng() * 145;
        const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, cw);
        cg.addColorStop(0, 'rgba(30, 58, 86, 0.42)');
        cg.addColorStop(0.6, 'rgba(16, 36, 58, 0.22)');
        cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw, 22 + rng() * 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    'graveyard_full_moon_sky_v3'
  );
  skyTex.wrapS = THREE.ClampToEdgeWrapping;
  skyTex.wrapT = THREE.ClampToEdgeWrapping;

  const skyGeom = new THREE.PlaneGeometry(
    options?.isStoryOpenWorld ? 310 : 210,
    options?.isStoryOpenWorld ? 96 : 68
  );
  geometries.push(skyGeom);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false });
  materials.push(skyMat);
  const skyMesh = new THREE.Mesh(skyGeom, skyMat);
  skyMesh.position.set(
    centerX,
    options?.isStoryOpenWorld ? 34.0 : 22.0,
    northEdge - (options?.isStoryOpenWorld ? 66.0 : 52.0)
  );
  skyMesh.matrixAutoUpdate = false;
  skyMesh.updateMatrix();
  group.add(skyMesh);

  // Ground-Hugging Translucent Mist Planes Along Cemetery Outer Paths & Gate (never covering battle arena!)
  const mistTex = getCachedTex(
    128,
    128,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(186, 218, 238, 0.24)');
      g.addColorStop(0.55, 'rgba(148, 192, 218, 0.10)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    'graveyard_ground_mist_v3'
  );
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  materials.push(mistMat);

  interface MistPatch {
    mesh: THREE.Mesh;
    baseX: number;
    baseZ: number;
    phase: number;
  }
  const mistPatches: MistPatch[] = [];
  const mistSpots: Array<[number, number, number]> = [
    [westEdge - 5.2, southEdge + 1.8, 8.5],
    [eastEdge + 5.2, southEdge + 1.8, 8.5],
    [westEdge - 6.0, centerZ - 0.5, 9.0],
    [eastEdge + 6.0, centerZ - 0.5, 9.0],
    [centerX - 6.0, fenceZ - 1.5, 11.0],
    [centerX + 6.0, fenceZ - 1.5, 11.0],
    [centerX, fenceZ - 3.2, 12.0],
  ];
  const mistGeom = new THREE.PlaneGeometry(1, 1);
  geometries.push(mistGeom);
  for (let i = 0; i < mistSpots.length; i++) {
    const [mx, mz, mSize] = mistSpots[i];
    const mMesh = new THREE.Mesh(mistGeom, mistMat);
    mMesh.rotation.x = -Math.PI / 2;
    mMesh.position.set(mx, terrainHeightAt(mx, mz) + 0.12, mz);
    mMesh.scale.set(mSize, mSize * 0.65, 1);
    group.add(mMesh);
    animatedExclude.add(mMesh);
    mistPatches.push({ mesh: mMesh, baseX: mx, baseZ: mz, phase: i * 1.1 });
  }

  // Subtle Floating Atmospheric Night Motes Around Cemetery Perimeter
  const moteCount = 90;
  const motePositions = new Float32Array(moteCount * 3);
  const moteIdxAttr = new Float32Array(moteCount);
  const moteSeed = makeRng(77601);
  for (let i = 0; i < moteCount; i++) {
    // Distribute around outer perimeter ring (leaving central arena completely clean)
    const ang = moteSeed() * Math.PI * 2;
    const rx = cols * 0.5 + 2.4 + moteSeed() * 8.0;
    const rz = rows * 0.5 + 2.4 + moteSeed() * 8.0;
    motePositions[i * 3] = centerX + Math.cos(ang) * rx;
    motePositions[i * 3 + 1] = 0.5 + moteSeed() * 4.5;
    motePositions[i * 3 + 2] = centerZ + Math.sin(ang) * rz;
    moteIdxAttr[i] = i;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeom.setAttribute('aMoteIdx', new THREE.BufferAttribute(moteIdxAttr, 1));
  geometries.push(moteGeom);

  const moteDotTex = getCachedTex(
    64,
    64,
    (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
      g.addColorStop(0.5, 'rgba(186, 230, 253, 0.35)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    'graveyard_mote_dot_v3'
  );
  const graveyardTimeUniform = { value: 0 };
  const moteMat = new THREE.PointsMaterial({
    map: moteDotTex,
    size: 0.22,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  moteMat.customProgramCacheKey = () => 'graveyard_motes_pts_v1';
  moteMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = graveyardTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute float aMoteIdx;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.x += (-cos(uTime * 0.65 + aMoteIdx) + cos(aMoteIdx)) * 0.33846;
        transformed.y += (sin(uTime * 0.85 + aMoteIdx * 0.7) - sin(aMoteIdx * 0.7)) * 0.21176;`
      );
  };
  materials.push(moteMat);
  const motePoints = new THREE.Points(moteGeom, moteMat);
  motePoints.frustumCulled = false;
  group.add(motePoints);

  // ============================================================================
  // 14. PERCHING RAVENS, FALLEN AUTUMN LEAVES & ROAMING SCULPTED ARMLESS ZOMBIES
  // ============================================================================
  interface AnimatedRaven {
    head: THREE.Group;
    phase: number;
    baseYaw: number;
  }
  const ravens: AnimatedRaven[] = [];
  const ravenBodyG = new THREE.SphereGeometry(0.14, 10, 8);
  ravenBodyG.scale(0.85, 0.95, 1.45);
  const ravenHeadG = new THREE.SphereGeometry(0.085, 8, 8);
  const ravenBeakG = new THREE.ConeGeometry(0.032, 0.13, 5);
  ravenBeakG.rotateX(Math.PI / 2);
  const ravenTailG = new THREE.ConeGeometry(0.08, 0.24, 4);
  ravenTailG.rotateX(-Math.PI * 0.65);
  geometries.push(ravenBodyG, ravenHeadG, ravenBeakG, ravenTailG);

  const spawnRaven = (rx: number, ry: number, rz: number, yaw: number, phase: number) => {
    const rGroup = new THREE.Group();
    rGroup.position.set(rx, ry, rz);
    rGroup.rotation.y = yaw;

    const body = new THREE.Mesh(ravenBodyG, ravenMat);
    body.rotation.x = -0.32;
    body.castShadow = true;
    rGroup.add(body);

    const tail = new THREE.Mesh(ravenTailG, ravenMat);
    tail.position.set(0, -0.06, -0.22);
    rGroup.add(tail);

    const head = new THREE.Group();
    head.position.set(0, 0.14, 0.14);
    const hMesh = new THREE.Mesh(ravenHeadG, ravenMat);
    head.add(hMesh);
    const beak = new THREE.Mesh(ravenBeakG, darkStoneMat);
    beak.position.set(0, -0.01, 0.11);
    head.add(beak);
    rGroup.add(head);

    mergeStaticGroupMeshes(rGroup, new Set([head]), geometries);
    animatedExclude.add(rGroup);
    group.add(rGroup);
    ravens.push({ head, phase, baseYaw: 0 });
  };
  spawnRaven(
    centerX - 5.4,
    terrainHeightAt(centerX - 5.4, fenceZ + 1.85) + 1.15,
    fenceZ + 1.85,
    0.42,
    0.2
  );
  spawnRaven(
    westEdge - 3.8,
    terrainHeightAt(westEdge - 3.8, centerZ - 2.1) + 2.18,
    centerZ - 2.1,
    1.35,
    1.8
  );
  spawnRaven(
    eastEdge + 3.8,
    terrainHeightAt(eastEdge + 3.8, centerZ - 2.1) + 2.34,
    centerZ - 2.1,
    -1.25,
    3.1
  );

  // Scattered Fallen Dry Leaves Around Cemetery Grounds (InstancedMesh)
  const leafCount = isLowQuality ? 90 : 130;
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.08);
  leafShape.quadraticCurveTo(0.06, 0, 0, 0.10);
  leafShape.quadraticCurveTo(-0.06, 0, 0, -0.08);
  const leafG = new THREE.ShapeGeometry(leafShape);
  leafG.rotateX(-Math.PI / 2);
  geometries.push(leafG);
  const leafInst = new THREE.InstancedMesh(leafG, leafMat, leafCount);
  const lDummy = new THREE.Object3D();
  const leafRng = makeRng(77701);
  const leafTints = [new THREE.Color(0x9a6434), new THREE.Color(0x7c4824), new THREE.Color(0x6b6032)];
  let placedLeaves = 0;
  for (let i = 0; i < leafCount * 2 && placedLeaves < leafCount; i++) {
    const lx = westEdge - 9.0 + leafRng() * (cols + 18.0);
    const lz = northEdge - 5.0 + leafRng() * (rows + 9.0);
    if (lx >= westEdge - 0.3 && lx <= eastEdge + 0.3 && lz >= northEdge - 0.3 && lz <= southEdge + 0.3) {
      continue;
    }
    if (Math.hypot(lx - puddleX, lz - puddleZ) < 1.35) continue;
    lDummy.position.set(lx, terrainHeightAt(lx, lz) + 0.03, lz);
    lDummy.rotation.set((leafRng() - 0.5) * 0.25, leafRng() * Math.PI * 2, (leafRng() - 0.5) * 0.25);
    lDummy.scale.setScalar(0.85 + leafRng() * 0.85);
    lDummy.updateMatrix();
    leafInst.setMatrixAt(placedLeaves, lDummy.matrix);
    leafInst.setColorAt(placedLeaves, leafTints[placedLeaves % leafTints.length]);
    placedLeaves++;
  }
  leafInst.count = placedLeaves;
  leafInst.instanceMatrix.needsUpdate = true;
  if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
  leafInst.matrixAutoUpdate = false;
  leafInst.updateMatrix();
  leafInst.computeBoundingSphere();
  group.add(leafInst);

  // Roaming Sculpted Armless Exposed-Organ Zombies Patrolling Cemetery Lanes
  const zombieCtrl = createRoamingGraveyardZombies(
    group,
    cols,
    rows,
    centerX,
    centerZ,
    terrainHeightAt,
    animatedExclude,
    geometries,
    materials
  );

  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }

  const graveClones = consolidateSolidMaterialsForBatching(group, animatedExclude);
  bakeFakeLightsIntoGroup(group, graveyardFakeLights, animatedExclude);
  mergeStaticGroupMeshes(group, animatedExclude, geometries);
  cleanupMergedVertexClones(graveClones, geometries);

  // Freeze static transform matrices across graveyard hierarchy (keep moving mists, raven heads, zombies dynamic)
  const dynamicGraveSet = new Set<THREE.Object3D>();
  mistPatches.forEach((mp) => dynamicGraveSet.add(mp.mesh));
  ravens.forEach((rv) => dynamicGraveSet.add(rv.head));
  animatedExclude.forEach((obj) => {
    if (obj.name && obj.name.includes('zombie')) {
      dynamicGraveSet.add(obj);
      obj.traverse((zChild) => dynamicGraveSet.add(zChild));
    }
  });
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group && !dynamicGraveSet.has(obj)) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return {
    group,
    occluders,
    update: (deltaTime: number, time: number) => {
      const dt = Math.min(deltaTime, 0.05);

      for (let i = 0; i < lanterns.length; i++) {
        const l = lanterns[i];
        const flicker = Math.sin(time * 7.2 + l.phase) * 0.14 + Math.cos(time * 13.5 + l.phase * 1.4) * 0.08;
        const gMat = l.glass.material as THREE.MeshLambertMaterial;
        gMat.emissiveIntensity = 2.25 + flicker * 1.4;
      }

      for (let i = 0; i < mistPatches.length; i++) {
        const mp = mistPatches[i];
        mp.mesh.position.x = mp.baseX + Math.sin(time * 0.24 + mp.phase) * 0.85;
      }

      for (let i = 0; i < ravens.length; i++) {
        const rv = ravens[i];
        rv.head.rotation.y = rv.baseYaw + Math.sin(time * 1.6 + rv.phase) * 0.42;
        rv.head.rotation.x = Math.pow(Math.max(0, Math.sin(time * 2.4 + rv.phase * 1.7)), 6) * 0.24;
      }

      graveyardTimeUniform.value = time;

      for (let i = 0; i < emergingHands.length; i++) {
        const eh = emergingHands[i];
        const twitch = Math.pow(Math.max(0, Math.sin(time * 2.3 + eh.phase)), 8) * 0.09;
        eh.pivot.rotation.x = 0.08 + Math.sin(time * 1.45 + eh.phase) * 0.08 + twitch;
        eh.pivot.rotation.y = 0.15 + Math.cos(time * 0.95 + eh.phase) * 0.14;
        eh.pivot.rotation.z = -0.08 + Math.sin(time * 1.85 + eh.phase * 1.3) * 0.07;
      }

      zombieCtrl.update(dt, time);
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
