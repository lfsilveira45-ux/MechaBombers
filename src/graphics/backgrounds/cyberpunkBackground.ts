import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GameState } from '../../game/logic';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import type { OccluderBox } from '../occlusionCuller';
import { createNeoTokyoTrafficSystem } from './cyberpunkTraffic';
import { mergeStaticGroupMeshes } from '../outlineUtils';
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
  const scopedKey = `cyber_${key}`;
  return srgb
    ? createTexture(w, h, draw, scopedKey)
    : createLinearDataTexture(w, h, draw, scopedKey);
}

export function createNeoTokyoBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const isLowQuality = options?.graphicsPreset === 'performance' || Boolean(options?.isMobile);
  const enableLiveJumbotron = options?.graphicsPreset !== 'performance';
  const jumbotronIntervalSec = options?.isMobile
    ? 0.2
    : options?.graphicsPreset === 'ultra'
    ? 0.083
    : 0.14;
  const rtW = options?.isMobile ? 256 : 384;
  const rtH = options?.isMobile ? 188 : 280;
  // 1. PROCEDURAL ARCHITECTURAL TEXTURES (REAL CURTAIN-WALL GLASS, CLADDING & STOREFRONTS)
  const windowGridTex = getCachedTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#04070e';
    ctx.fillRect(0, 0, w, h);
    const colsN = 8;
    const rowsN = 8;
    const cellW = w / colsN;
    const cellH = h / rowsN;
    const padX = 8;
    const padY = 12;
    const winW = cellW - padX * 2;
    const winH = cellH - padY * 2;

    for (let y = 0; y < rowsN; y++) {
      for (let x = 0; x < colsN; x++) {
        const px = x * cellW + padX;
        const py = y * cellH + padY;
        const r = Math.abs((Math.sin(x * 23.17 + y * 61.93) * 43758.5453) % 1);

        if (r > 0.56) {
          // Warm lived-in office/apartment interior with subtle blinds & ceiling strip
          const warm = r < 0.80;
          const g = ctx.createLinearGradient(px, py, px, py + winH);
          if (warm) {
            g.addColorStop(0, '#fcd34d');
            g.addColorStop(0.35, '#d97706');
            g.addColorStop(1, '#451a03');
          } else if (r < 0.92) {
            g.addColorStop(0, '#bae6fd');
            g.addColorStop(0.4, '#0284c7');
            g.addColorStop(1, '#082f49');
          } else {
            g.addColorStop(0, '#f5d0fe');
            g.addColorStop(0.4, '#9333ea');
            g.addColorStop(1, '#2e1065');
          }
          ctx.fillStyle = g;
          ctx.fillRect(px, py, winW, winH);

          // Interior horizontal Venetian blinds / ceiling soffit shadow
          const blindFrac = 0.18 + ((r * 7) % 0.30);
          ctx.fillStyle = 'rgba(8, 12, 22, 0.52)';
          ctx.fillRect(px, py, winW, winH * blindFrac);
          ctx.fillStyle = 'rgba(6, 9, 16, 0.35)';
          for (let by = py + 4; by < py + winH * 0.55; by += 5) {
            ctx.fillRect(px, by, winW, 1.5);
          }
          // Subtle desk / shelving silhouette at bottom of window
          ctx.fillStyle = 'rgba(5, 8, 14, 0.72)';
          ctx.fillRect(px, py + winH * 0.76, winW * 0.55, winH * 0.24);
        } else {
          // Unlit dark architectural night glass (zero emissive blowout)
          ctx.fillStyle = '#03060c';
          ctx.fillRect(px, py, winW, winH);
        }
        // Aluminum window frame & center mullion
        ctx.fillStyle = '#03050a';
        ctx.fillRect(px + winW * 0.5 - 1.5, py, 3, winH);
      }
    }
  }, 'nt_archWindowGlow_v3');
  windowGridTex.repeat.set(1.0, 1.4);

  const darkTowerBaseTex = getCachedTex(512, 512, (ctx, w, h) => {
    // Structural architectural precast concrete & dark anodized curtain-wall mullions
    ctx.fillStyle = '#18202c';
    ctx.fillRect(0, 0, w, h);
    const colsN = 8;
    const rowsN = 8;
    const cellW = w / colsN;
    const cellH = h / rowsN;
    const padX = 8;
    const padY = 12;
    const winW = cellW - padX * 2;
    const winH = cellH - padY * 2;

    for (let y = 0; y < rowsN; y++) {
      // Floor spandrel panel band with subtle bevel highlight
      const sy = y * cellH;
      ctx.fillStyle = '#222c3c';
      ctx.fillRect(0, sy, w, padY);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.14)';
      ctx.fillRect(0, sy, w, 2);
      ctx.fillStyle = '#0d121b';
      ctx.fillRect(0, sy + padY - 3, w, 3);

      for (let x = 0; x < colsN; x++) {
        const px = x * cellW + padX;
        const py = sy + padY;
        // Recessed reflective night glass pane
        const gg = ctx.createLinearGradient(px, py, px + winW, py + winH);
        gg.addColorStop(0, '#0f1b2e');
        gg.addColorStop(0.55, '#09111f');
        gg.addColorStop(1, '#122238');
        ctx.fillStyle = gg;
        ctx.fillRect(px, py, winW, winH);
        // Subtle diagonal window glass sheen
        ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
        ctx.beginPath();
        ctx.moveTo(px, py + winH * 0.35);
        ctx.lineTo(px + winW * 0.6, py);
        ctx.lineTo(px + winW * 0.85, py);
        ctx.lineTo(px, py + winH * 0.60);
        ctx.closePath();
        ctx.fill();
        // Vertical aluminum frame bar
        ctx.fillStyle = '#0a0e16';
        ctx.fillRect(px + winW * 0.5 - 1.5, py, 3, winH);
      }
    }
  }, 'nt_archWindowAlbedo_v3');
  darkTowerBaseTex.repeat.set(1.0, 1.4);

  const facadeCladTex = getCachedTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#263040';
    ctx.fillRect(0, 0, w, h);
    const rng = makeRng(612);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(5,8,14,0.16)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
    const pW = 64;
    const pH = 42;
    for (let y = 0; y < h; y += pH) {
      for (let x = 0; x < w; x += pW) {
        const shade = ((x * 5 + y * 11) % 3) - 1;
        if (shade !== 0) {
          ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
          ctx.fillRect(x + 2, y + 2, pW - 4, pH - 4);
        }
        ctx.fillStyle = 'rgba(203, 213, 225, 0.12)';
        ctx.fillRect(x + 1, y + 1, pW - 2, 1.5);
        ctx.fillStyle = '#0e141f';
        ctx.fillRect(x, y + pH - 2, pW, 2);
        ctx.fillRect(x + pW - 2, y, 2, pH);
      }
    }
  }, 'nt_facadeCladding_v3');
  facadeCladTex.repeat.set(1.5, 2.5);

  const shopfrontTex = getCachedTex(512, 256, (ctx, w, h) => {
    // Ground-floor Tokyo commercial storefront: tiled knee-wall, glass display bays, double entry door
    ctx.fillStyle = '#141a26';
    ctx.fillRect(0, 0, w, h);
    // Warm-lit shop interior left & right display windows
    for (const [bx, bw] of [[18, 168], [326, 168]]) {
      const wg = ctx.createLinearGradient(bx, 22, bx, h - 42);
      wg.addColorStop(0, '#fef3c7');
      wg.addColorStop(0.45, '#d97706');
      wg.addColorStop(1, '#291509');
      ctx.fillStyle = wg;
      ctx.fillRect(bx, 22, bw, h - 64);
      // Interior shelves & merchandise silhouettes
      ctx.fillStyle = 'rgba(15, 12, 18, 0.65)';
      ctx.fillRect(bx + 10, 72, bw - 20, 10);
      ctx.fillRect(bx + 10, 118, bw - 20, 10);
      ctx.fillRect(bx + 10, 160, bw - 20, 14);
      // Hanging noren fabric banner at top of shop window
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, 22, bw, 28);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 4, 24, bw - 8, 22);
      // Dark metallic window sill & kickplate
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(bx - 4, h - 42, bw + 8, 42);
    }
    // Center sliding glass double-doors
    const dx = 204;
    const dw = 104;
    const dg = ctx.createLinearGradient(dx, 22, dx, h);
    dg.addColorStop(0, '#7dd3fc');
    dg.addColorStop(0.5, '#0369a1');
    dg.addColorStop(1, '#082f49');
    ctx.fillStyle = dg;
    ctx.fillRect(dx, 22, dw, h - 26);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(dx + dw / 2 - 3, 22, 6, h - 26);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(dx + dw / 2 - 12, 120, 4, 34);
    ctx.fillRect(dx + dw / 2 + 8, 120, 4, 34);
  }, 'nt_shopfrontGlass_v3');

  const shutterTex = getCachedTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#293242';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) {
      ctx.fillStyle = '#39465c';
      ctx.fillRect(0, y, w, 5);
      ctx.fillStyle = '#141a24';
      ctx.fillRect(0, y + 10, w, 4);
    }
    ctx.strokeStyle = '#0e131b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }, 'nt_rollShutter_v3');

  const makeShopSignTex = (bgHex: string, accentHex: string, title: string, sub: string, key: string) =>
    getCachedTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, w - 6, h - 6);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(title, w / 2, 24);
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(sub, w / 2, 48);
    }, key);

  const shopSignCyanTex = makeShopSignTex('#041e2e', '#00f0ff', '秋葉電器 • TECH', 'CYBER HARDWARE 24H', 'nt_shopSignCyan_v3');
  const shopSignMagentaTex = makeShopSignTex('#2e061a', '#ff2a85', '電脳ラーメン', 'NEO-TOKYO NOODLES', 'nt_shopSignMag_v3');
  const shopSignAmberTex = makeShopSignTex('#2b1503', '#fbbf24', '新東京珈琲店', 'ROASTERY & CAFE', 'nt_shopSignAmb_v3');

  const concreteRoofTex = getCachedTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#181e2a';
    ctx.fillRect(0, 0, w, h);
    const rng = makeRng(219);
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(4,6,10,0.20)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
    ctx.strokeStyle = 'rgba(7, 10, 16, 0.7)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  }, 'nt_roof_v2');

  const wetAsphaltTex = getCachedTex(512, 512, (ctx, w, h) => {
    const rng = makeRng(4242);
    ctx.fillStyle = '#1d222d';
    ctx.fillRect(0, 0, w, h);
    for (const ty of [h * 0.24, h * 0.44, h * 0.62, h * 0.80]) {
      const wg = ctx.createLinearGradient(0, ty - 22, 0, ty + 22);
      wg.addColorStop(0, 'rgba(10, 12, 18, 0)');
      wg.addColorStop(0.5, 'rgba(10, 12, 18, 0.34)');
      wg.addColorStop(1, 'rgba(10, 12, 18, 0)');
      ctx.fillStyle = wg;
      ctx.fillRect(0, ty - 22, w, 44);
    }
    for (let i = 0; i < 7500; i++) {
      const v = rng();
      ctx.fillStyle =
        v < 0.35
          ? 'rgba(54, 63, 78, 0.36)'
          : v < 0.72
          ? 'rgba(8, 10, 15, 0.58)'
          : 'rgba(82, 94, 114, 0.22)';
      const sz = rng() < 0.7 ? 1.5 : 2.5;
      ctx.fillRect(rng() * w, rng() * h, sz, sz);
    }
  }, 'nt_wetAsphalt_clean_v3');

  const asphaltRoughTex = getCachedTex(256, 256, (ctx, w, h) => {
    const rng = makeRng(777);
    ctx.fillStyle = '#767676';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(165,165,165,0.34)' : 'rgba(52,52,52,0.42)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
    for (const ty of [h * 0.25, h * 0.5, h * 0.75]) {
      const g = ctx.createLinearGradient(0, ty - 16, 0, ty + 16);
      g.addColorStop(0, 'rgba(56,56,56,0)');
      g.addColorStop(0.5, 'rgba(42,42,42,0.52)');
      g.addColorStop(1, 'rgba(56,56,56,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, ty - 16, w, 32);
    }
  }, 'nt_asphaltRough_clean_v3', false);

  const sidewalkTileTex = getCachedTex(256, 256, (ctx, w, h) => {
    const rng = makeRng(505);
    ctx.fillStyle = '#2d3546';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(180,195,220,0.06)' : 'rgba(6,8,12,0.18)';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
    const step = 32;
    for (let x = 0; x < w; x += step) {
      for (let y = 0; y < h; y += step) {
        const tint = ((x * 7 + y * 13) % 5) - 2;
        if (tint !== 0) {
          ctx.fillStyle = tint > 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.10)';
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        }
        ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.fillRect(x + 1, y + 1, step - 2, 2);
        ctx.fillRect(x + 1, y + 1, 2, step - 2);
        ctx.fillStyle = 'rgba(4, 6, 10, 0.65)';
        ctx.fillRect(x + 1, y + step - 3, step - 2, 2);
        ctx.fillRect(x + step - 3, y + 1, 2, step - 2);
      }
    }
    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  }, 'nt_sidewalkTile_v2');
  sidewalkTileTex.repeat.set(3.5, 3.5);

  const curbStoneTex = getCachedTex(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#3c4659';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0c1018';
    for (let x = 0; x < w; x += 64) {
      ctx.fillRect(x, 0, 3, h);
    }
    ctx.fillStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.fillRect(0, 0, w, 4);
  }, 'nt_curb_v2');
  curbStoneTex.repeat.set(6, 1);

  const stormDrainTex = getCachedTex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#18202c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#05070b';
    for (let x = 10; x < w - 10; x += 12) {
      ctx.fillRect(x, 10, 6, h - 20);
    }
  }, 'nt_stormDrain_v2');

  const manholeTex = getCachedTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#181e29';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#090d14';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 98, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#2d3748';
    ctx.lineWidth = 3;
    for (let x = 44; x <= w - 44; x += 22) {
      ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, h - 44); ctx.stroke();
    }
  }, 'nt_manhole_v2');

  const sakuraBarkTex = getCachedTex(128, 256, (ctx, w, h) => {
    ctx.fillStyle = '#241714';
    ctx.fillRect(0, 0, w, h);
    const rng = makeRng(314);
    for (let y = 0; y < h; y += 6) {
      ctx.fillStyle = rng() > 0.4 ? '#120b09' : '#3a251f';
      ctx.fillRect(rng() * 30, y, 28 + rng() * 50, 2);
    }
  }, 'nt_sakuraBark_v2');

  const glowPoolTex = getCachedTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.78)');
    g.addColorStop(0.38, 'rgba(255,255,255,0.32)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.06)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'nt_glowPool_v2');

  const makeKanjiBladeTex = (bgHex: string, borderHex: string, chars: string[], key: string) =>
    getCachedTex(128, 384, (ctx, w, h) => {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 54px sans-serif';
      chars.forEach((ch, idx) => ctx.fillText(ch, w / 2, 68 + idx * 82));
    }, key);

  const bladeCyanTex = makeKanjiBladeTex('#042f4b', '#00f0ff', ['電', '脳', '街', '東'], 'nt_bladeCyan_v2');
  const bladeMagentaTex = makeKanjiBladeTex('#500724', '#ff1a8c', ['新', '宿', '桜', '夜'], 'nt_bladeMagenta_v2');
  const bladeAmberTex = makeKanjiBladeTex('#451a03', '#f59e0b', ['酒', '処', '極', '上'], 'nt_bladeAmber_v2');

  // Unique per-instance standby texture for left screen (until live camera renders in match)
  const leftStandbyCanvas = document.createElement('canvas');
  leftStandbyCanvas.width = 256;
  leftStandbyCanvas.height = 256;
  const lsCtx = leftStandbyCanvas.getContext('2d')!;
  const lsGrad = lsCtx.createRadialGradient(128, 128, 12, 128, 128, 180);
  lsGrad.addColorStop(0, '#14081d');
  lsGrad.addColorStop(0.6, '#0a0411');
  lsGrad.addColorStop(1, '#1a0624');
  lsCtx.fillStyle = lsGrad;
  lsCtx.fillRect(0, 0, 256, 256);
  lsCtx.strokeStyle = 'rgba(255, 0, 128, 0.16)';
  lsCtx.lineWidth = 1;
  for (let y = 8; y < 256; y += 12) {
    lsCtx.beginPath(); lsCtx.moveTo(0, y); lsCtx.lineTo(256, y); lsCtx.stroke();
  }
  const leftStandbyTex = new THREE.CanvasTexture(leftStandbyCanvas);
  leftStandbyTex.colorSpace = THREE.SRGBColorSpace;

  // 2. MATERIALS
  const cyberSteelMat = new THREE.MeshStandardMaterial({ color: 0x263144, roughness: 0.38, metalness: 0.62, envMapIntensity: 0.18 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x131823, roughness: 0.34, metalness: 0.78, envMapIntensity: 0.14 });
  const facadeCladMat = new THREE.MeshStandardMaterial({ map: facadeCladTex, roughness: 0.56, metalness: 0.28, envMapIntensity: 0.12 });
  const shopfrontMat = new THREE.MeshStandardMaterial({
    map: shopfrontTex,
    emissiveMap: shopfrontTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.65,
    roughness: 0.16,
    metalness: 0.45,
    envMapIntensity: 0.18,
  });
  const shutterMat = new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.44, metalness: 0.68, envMapIntensity: 0.15 });
  const shopSignCyanMat = new THREE.MeshBasicMaterial({ map: shopSignCyanTex });
  const shopSignMagentaMat = new THREE.MeshBasicMaterial({ map: shopSignMagentaTex });
  const shopSignAmberMat = new THREE.MeshBasicMaterial({ map: shopSignAmberTex });
  const realisticRoofMat = new THREE.MeshLambertMaterial({ map: concreteRoofTex });
  const towerWindowMat = new THREE.MeshStandardMaterial({
    map: darkTowerBaseTex,
    emissiveMap: windowGridTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.92,
    roughness: 0.18,
    metalness: 0.78,
    envMapIntensity: 0.22,
  });
  const urbanFloorBaseMat = new THREE.MeshLambertMaterial({ color: 0x090b12 });
  const roadCorridorMat = new THREE.MeshStandardMaterial({
    map: wetAsphaltTex,
    roughnessMap: asphaltRoughTex,
    roughness: 0.42,
    metalness: 0.22,
    envMapIntensity: 0.0,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTileTex,
    roughness: 0.62,
    metalness: 0.14,
    envMapIntensity: 0.0,
  });
  const curbMat = new THREE.MeshLambertMaterial({ map: curbStoneTex });
  const stormDrainMat = new THREE.MeshLambertMaterial({ map: stormDrainTex });
  const manholeMat = new THREE.MeshLambertMaterial({ map: manholeTex });

  const roadLineAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const roadLineWhiteMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const roadArrowOrangeMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a });

  const makeGlowPoolMat = (hex: number, opacity: number) =>
    new THREE.MeshBasicMaterial({
      map: glowPoolTex,
      color: hex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  const lightPoolCyanMat = makeGlowPoolMat(0x38bdf8, 0.52);
  const lightPoolMagentaMat = makeGlowPoolMat(0xff1a8c, 0.48);
  const lightPoolAmberMat = makeGlowPoolMat(0xff921a, 0.52);

  const sakuraDeepMat = new THREE.MeshLambertMaterial({ color: 0xbe185d, emissive: 0x3b0724, emissiveIntensity: 0.12 });
  const sakuraBlossomMat = new THREE.MeshLambertMaterial({ color: 0xf472b6, emissive: 0x5c0c37, emissiveIntensity: 0.14 });
  const sakuraBlossomLightMat = new THREE.MeshLambertMaterial({ color: 0xfbcfe8, emissive: 0x6b1443, emissiveIntensity: 0.12 });
  const sakuraTrunkMat = new THREE.MeshLambertMaterial({ map: sakuraBarkTex });

  const bladeCyanMat = new THREE.MeshBasicMaterial({ map: bladeCyanTex });
  const bladeMagentaMat = new THREE.MeshBasicMaterial({ map: bladeMagentaTex });
  const bladeAmberMat = new THREE.MeshBasicMaterial({ map: bladeAmberTex });

  const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const neonMagentaMat = new THREE.MeshBasicMaterial({ color: 0xff1493 });
  const neonAmberMat = new THREE.MeshBasicMaterial({ color: 0xffa61a });
  const neonPurpleMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const neonRedMat = new THREE.MeshBasicMaterial({ color: 0xff1f4b });
  const neonWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // 3. NOCTURNAL COLORED POINT LIGHTS (Layer 1)
  const westMagentaLight = new THREE.PointLight(0xff1493, 128.0, 32, 1.32);
  westMagentaLight.position.set(-7.0, 4.8, centerZ + 1.0);
  const eastCyanLight = new THREE.PointLight(0x00e5ff, 125.0, 32, 1.32);
  eastCyanLight.position.set(cols + 6.0, 4.8, centerZ + 1.0);
  const northLeftPinkLight = new THREE.PointLight(0xff1a8c, 118.0, 28, 1.34);
  northLeftPinkLight.position.set(centerX - 6.4, 4.2, -5.0);
  const northRightCyanLight = new THREE.PointLight(0x00f0ff, 118.0, 28, 1.34);
  northRightCyanLight.position.set(centerX + 5.6, 4.2, -5.0);
  const swSakuraLight = new THREE.PointLight(0xff2a85, 86.0, 22, 1.36);
  swSakuraLight.position.set(-8.4, 3.6, rows - 0.5);
  const seSakuraLight = new THREE.PointLight(0x38bdf8, 86.0, 22, 1.36);
  seSakuraLight.position.set(cols + 7.4, 3.6, rows - 0.5);

  const realLights: THREE.Light[] = isLowQuality
    ? [
        westMagentaLight,
        eastCyanLight,
        northLeftPinkLight,
        northRightCyanLight,
      ]
    : [
        westMagentaLight,
        eastCyanLight,
        northLeftPinkLight,
        northRightCyanLight,
        swSakuraLight,
        seSakuraLight,
      ];
  realLights.forEach((l) => {
    l.layers.set(1);
    group.add(l);
  });

  // 4. MERGE BUFFERS
  const mergedGeometries: THREE.BufferGeometry[] = [];
  const roadCorridorGeoms: THREE.BufferGeometry[] = [];
  const stormDrainGeoms: THREE.BufferGeometry[] = [];
  const manholeGeoms: THREE.BufferGeometry[] = [];
  const roadAmberGeoms: THREE.BufferGeometry[] = [];
  const roadWhiteGeoms: THREE.BufferGeometry[] = [];
  const roadArrowGeoms: THREE.BufferGeometry[] = [];
  const poolCyanGeoms: THREE.BufferGeometry[] = [];
  const poolMagentaGeoms: THREE.BufferGeometry[] = [];
  const poolAmberGeoms: THREE.BufferGeometry[] = [];
  const steelGeoms: THREE.BufferGeometry[] = [];
  const darkIronGeoms: THREE.BufferGeometry[] = [];
  const facadeCladGeoms: THREE.BufferGeometry[] = [];
  const shopfrontGeoms: THREE.BufferGeometry[] = [];
  const shutterGeoms: THREE.BufferGeometry[] = [];
  const shopSignCyanGeoms: THREE.BufferGeometry[] = [];
  const shopSignMagentaGeoms: THREE.BufferGeometry[] = [];
  const shopSignAmberGeoms: THREE.BufferGeometry[] = [];
  const roofGeoms: THREE.BufferGeometry[] = [];
  const windowGeoms: THREE.BufferGeometry[] = [];
  const sidewalkGeoms: THREE.BufferGeometry[] = [];
  const curbGeoms: THREE.BufferGeometry[] = [];
  const sakuraDeepGeoms: THREE.BufferGeometry[] = [];
  const sakuraBlossomGeoms: THREE.BufferGeometry[] = [];
  const sakuraBlossomLightGeoms: THREE.BufferGeometry[] = [];
  const sakuraTrunkGeoms: THREE.BufferGeometry[] = [];
  const bladeCyanGeoms: THREE.BufferGeometry[] = [];
  const bladeMagentaGeoms: THREE.BufferGeometry[] = [];
  const bladeAmberGeoms: THREE.BufferGeometry[] = [];
  const neonCyanGeoms: THREE.BufferGeometry[] = [];
  const neonMagentaGeoms: THREE.BufferGeometry[] = [];
  const neonAmberGeoms: THREE.BufferGeometry[] = [];
  const neonPurpleGeoms: THREE.BufferGeometry[] = [];
  const neonRedGeoms: THREE.BufferGeometry[] = [];
  const neonWhiteGeoms: THREE.BufferGeometry[] = [];

  const addPart = (
    list: THREE.BufferGeometry[],
    geom: THREE.BufferGeometry,
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ) => {
    if (rx !== 0) geom.rotateX(rx);
    if (ry !== 0) geom.rotateY(ry);
    if (rz !== 0) geom.rotateZ(rz);
    geom.translate(px, py, pz);
    list.push(geom);
  };

  // 5. STREETS (4-WAY THROUGH-AVENUES), CROSSWALKS, SIDEWALKS & URBAN INFRASTRUCTURE
  const streetGeom = new THREE.PlaneGeometry(cols + 90, rows + 90);
  const streetMesh = new THREE.Mesh(streetGeom, urbanFloorBaseMat);
  streetMesh.rotation.x = -Math.PI / 2;
  streetMesh.position.set(centerX, -2.04, centerZ + 4);
  group.add(streetMesh);

  // Arena steel base plinth & narrow curb apron (y = -1.86 -> 0.0)
  addPart(darkIronGeoms, new THREE.BoxGeometry(cols + 2.6, 1.94, rows + 2.6), centerX, -0.99, centerZ);
  if (options?.isStoryOpenWorld) {
    const storyAsphaltW = cols + 2.6;
    const storyAsphaltD = rows + 2.6;
    const storyAsphaltGeom = new THREE.PlaneGeometry(storyAsphaltW, storyAsphaltD);
    const uvAttr = storyAsphaltGeom.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * (storyAsphaltW / 4.2), uvAttr.getY(i) * (storyAsphaltD / 4.2));
    }
    const storyAsphaltMesh = new THREE.Mesh(storyAsphaltGeom, roadCorridorMat);
    storyAsphaltMesh.rotation.x = -Math.PI / 2;
    storyAsphaltMesh.position.set(centerX, -0.012, centerZ);
    storyAsphaltMesh.receiveShadow = shadowsEnabled;
    storyAsphaltMesh.matrixAutoUpdate = false;
    storyAsphaltMesh.updateMatrix();
    group.add(storyAsphaltMesh);
    mergedGeometries.push(storyAsphaltGeom);
  }
  addPart(sidewalkGeoms, new THREE.BoxGeometry(cols + 3.0, 0.18, rows + 3.0), centerX, -1.95, centerZ);
  // Crisp beveled curb around inner arena island
  addPart(curbGeoms, new THREE.BoxGeometry(cols + 3.04, 0.20, 0.18), centerX, -1.93, -2.0);
  addPart(curbGeoms, new THREE.BoxGeometry(cols + 3.04, 0.20, 0.18), centerX, -1.93, rows + 1.0);
  addPart(curbGeoms, new THREE.BoxGeometry(0.18, 0.20, rows + 3.04), -2.0, -1.93, centerZ);
  addPart(curbGeoms, new THREE.BoxGeometry(0.18, 0.20, rows + 3.04), cols + 1.0, -1.93, centerZ);

  const roadW = 4.2;
  const westRoadX2 = -2.1;
  const westRoadX1 = westRoadX2 - roadW; // -6.3
  const westRoadX = (westRoadX1 + westRoadX2) / 2; // -4.2

  const eastRoadX1 = cols + 1.1;
  const eastRoadX2 = eastRoadX1 + roadW; // cols + 5.3
  const eastRoadX = (eastRoadX1 + eastRoadX2) / 2; // cols + 3.2

  const northRoadZ2 = -2.1;
  const northRoadZ1 = northRoadZ2 - roadW; // -6.3
  const northRoadZ = (northRoadZ1 + northRoadZ2) / 2; // -4.2

  const southRoadZ1 = rows + 1.1;
  const southRoadZ2 = southRoadZ1 + roadW; // rows + 5.3
  const southRoadZ = (southRoadZ1 + southRoadZ2) / 2; // rows + 3.2

  const addAsphaltCorridor = (cx: number, cz: number, w: number, d: number, rotUV90 = false) => {
    const geom = rotUV90 ? new THREE.PlaneGeometry(d, w) : new THREE.PlaneGeometry(w, d);
    const repU = rotUV90 ? d / 4.2 : w / 4.2;
    const repV = rotUV90 ? w / 4.2 : d / 4.2;
    const uvAttr = geom.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setXY(i, uvAttr.getX(i) * repU, uvAttr.getY(i) * repV);
    }
    geom.rotateX(-Math.PI / 2);
    if (rotUV90) geom.rotateY(Math.PI / 2);
    geom.translate(cx, -1.96, cz);
    roadCorridorGeoms.push(geom);
  };

  // Extended 4-way road grid running cleanly off-screen (zero overlapping intersection planes)
  const extSpan = 36.0;
  const fullExtX1 = westRoadX1 - extSpan;
  const fullExtX2 = eastRoadX2 + extSpan;
  const fullExtZ1 = northRoadZ1 - extSpan;
  const fullExtZ2 = southRoadZ2 + extSpan;
  const fullRoadSpanX = fullExtX2 - fullExtX1;
  const innerSpanZ = southRoadZ1 - northRoadZ2;

  addAsphaltCorridor((fullExtX1 + fullExtX2) / 2, northRoadZ, fullRoadSpanX, roadW, false);
  addAsphaltCorridor((fullExtX1 + fullExtX2) / 2, southRoadZ, fullRoadSpanX, roadW, false);
  for (const vx of [westRoadX, eastRoadX]) {
    addAsphaltCorridor(vx, (fullExtZ1 + northRoadZ1) / 2, roadW, extSpan, true);
    addAsphaltCorridor(vx, centerZ, roadW, innerSpanZ, true);
    addAsphaltCorridor(vx, (southRoadZ2 + fullExtZ2) / 2, roadW, extSpan, true);
  }

  // Road Markings: Solid amber curb edge lines + white dashed centerlines + crosswalks + stop bars + orange >> arrows
  const addRoadStripe = (list: THREE.BufferGeometry[], x: number, z: number, w: number, d: number) => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, -1.954, z);
    list.push(g);
  };

  const innerSpanX = eastRoadX1 - westRoadX2;
  // Solid amber edge lines split neatly at the 4 intersections
  for (const rz of [northRoadZ1 + 0.22, northRoadZ2 - 0.22, southRoadZ1 + 0.22, southRoadZ2 - 0.22]) {
    addRoadStripe(roadAmberGeoms, westRoadX1 - extSpan / 2, rz, extSpan, 0.11);
    addRoadStripe(roadAmberGeoms, centerX, rz, innerSpanX, 0.11);
    addRoadStripe(roadAmberGeoms, eastRoadX2 + extSpan / 2, rz, extSpan, 0.11);
  }
  for (const rx of [westRoadX1 + 0.22, westRoadX2 - 0.22, eastRoadX1 + 0.22, eastRoadX2 - 0.22]) {
    addRoadStripe(roadAmberGeoms, rx, northRoadZ1 - extSpan / 2, 0.11, extSpan);
    addRoadStripe(roadAmberGeoms, rx, centerZ, 0.11, innerSpanZ);
    addRoadStripe(roadAmberGeoms, rx, southRoadZ2 + extSpan / 2, 0.11, extSpan);
  }

  // Crisp white dashed center lane lines (skipping intersection boxes)
  const addDashedX = (xStart: number, xEnd: number, zPos: number) => {
    for (let x = xStart + 1.2; x <= xEnd - 1.2; x += 2.2) {
      addRoadStripe(roadWhiteGeoms, x, zPos, 1.05, 0.12);
    }
  };
  const addDashedZ = (zStart: number, zEnd: number, xPos: number) => {
    for (let z = zStart + 1.2; z <= zEnd - 1.2; z += 2.2) {
      addRoadStripe(roadWhiteGeoms, xPos, z, 0.12, 1.05);
    }
  };
  for (const rz of [northRoadZ, southRoadZ]) {
    addDashedX(westRoadX1 - 24, westRoadX1 - 1.0, rz);
    addDashedX(westRoadX2 + 1.0, eastRoadX1 - 1.0, rz);
    addDashedX(eastRoadX2 + 1.0, eastRoadX2 + 24, rz);
  }
  for (const rx of [westRoadX, eastRoadX]) {
    addDashedZ(northRoadZ1 - 24, northRoadZ1 - 1.0, rx);
    addDashedZ(northRoadZ2 + 1.0, southRoadZ1 - 1.0, rx);
    addDashedZ(southRoadZ2 + 1.0, southRoadZ2 + 24, rx);
  }

  // White Zebra Crosswalks & Stop Bars at all 4 Intersections (NW, NE, SW, SE)
  const addCrosswalkAndStop = (ix: number, iz: number) => {
    const zebraOffset = roadW * 0.5 + 0.36; // 2.46 from center
    const stopOffset = roadW * 0.5 + 0.76; // 2.86 from center
    const zebraOffsets = [-1.45, -0.72, 0, 0.72, 1.45];

    // North & South approaches of intersection
    for (const dirZ of [-1, 1]) {
      const zCross = iz + dirZ * zebraOffset;
      for (const xo of zebraOffsets) {
        addRoadStripe(roadWhiteGeoms, ix + xo, zCross, 0.34, 0.54);
      }
      // Incoming right-hand lane stop bar
      const stopLaneX = dirZ === -1 ? ix - 1.02 : ix + 1.02;
      addRoadStripe(roadWhiteGeoms, stopLaneX, iz + dirZ * stopOffset, 1.78, 0.14);
    }

    // West & East approaches of intersection
    for (const dirX of [-1, 1]) {
      const xCross = ix + dirX * zebraOffset;
      for (const zo of zebraOffsets) {
        addRoadStripe(roadWhiteGeoms, xCross, iz + zo, 0.54, 0.34);
      }
      const stopLaneZ = dirX === -1 ? iz + 1.02 : iz - 1.02;
      addRoadStripe(roadWhiteGeoms, ix + dirX * stopOffset, stopLaneZ, 0.14, 1.78);
    }
  };
  addCrosswalkAndStop(westRoadX, northRoadZ);
  addCrosswalkAndStop(eastRoadX, northRoadZ);
  addCrosswalkAndStop(westRoadX, southRoadZ);
  addCrosswalkAndStop(eastRoadX, southRoadZ);

  // Glowing amber/orange double-chevron directional arrows (>>)
  const addDoubleChevron = (cx: number, cz: number, angleY: number) => {
    for (const offset of [-0.42, 0.34]) {
      const m = new THREE.Matrix4().makeRotationY(angleY);
      m.setPosition(cx, -1.953, cz);
      for (const side of [-1, 1]) {
        const seg = new THREE.PlaneGeometry(0.68, 0.16);
        seg.rotateX(-Math.PI / 2);
        seg.rotateY(side * 0.58);
        seg.translate(offset, 0, side * 0.24);
        seg.applyMatrix4(m);
        roadArrowGeoms.push(seg);
      }
    }
  };
  addDoubleChevron(centerX - 6.0, northRoadZ, Math.PI); // North road pointing West (<<)
  addDoubleChevron(westRoadX, centerZ + 1.6, Math.PI / 2); // West road pointing South (vv)
  addDoubleChevron(westRoadX, centerZ - 4.4, Math.PI / 2);
  addDoubleChevron(eastRoadX, centerZ + 1.6, -Math.PI / 2); // East road pointing North (^^)
  addDoubleChevron(eastRoadX, centerZ - 4.4, -Math.PI / 2);

  // Outer Sidewalk Quadrants (extended cleanly so all blocks sit on city pavement with zero black void cutoff)
  const addSidewalkSlab = (cx: number, cz: number, w: number, d: number) => {
    addPart(sidewalkGeoms, new THREE.BoxGeometry(w, 0.18, d), cx, -1.95, cz);
  };
  const outerSidewalkW = 15.5;
  const outerNorthD = 24.0;
  const outerSouthD = 24.0;
  // Mid sidewalk strips along West, East, North, South of arena loop
  addSidewalkSlab(westRoadX1 - outerSidewalkW / 2, centerZ, outerSidewalkW, innerSpanZ);
  addSidewalkSlab(eastRoadX2 + outerSidewalkW / 2, centerZ, outerSidewalkW, innerSpanZ);
  addSidewalkSlab(centerX, northRoadZ1 - outerNorthD / 2, innerSpanX, outerNorthD);
  addSidewalkSlab(centerX, southRoadZ2 + outerSouthD / 2, innerSpanX, outerSouthD);
  // 4 Corner Sidewalk Quadrants (NW, NE, SW, SE)
  addSidewalkSlab(westRoadX1 - outerSidewalkW / 2, northRoadZ1 - outerNorthD / 2, outerSidewalkW, outerNorthD);
  addSidewalkSlab(eastRoadX2 + outerSidewalkW / 2, northRoadZ1 - outerNorthD / 2, outerSidewalkW, outerNorthD);
  addSidewalkSlab(westRoadX1 - outerSidewalkW / 2, southRoadZ2 + outerSouthD / 2, outerSidewalkW, outerSouthD);
  addSidewalkSlab(eastRoadX2 + outerSidewalkW / 2, southRoadZ2 + outerSouthD / 2, outerSidewalkW, outerSouthD);

  // Granite Curb Borders along sidewalks (leaving open crosswalk transitions at intersections)
  const addCurbLine = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const horizontal = Math.abs(dx) >= Math.abs(dz);
    const geom = horizontal ? new THREE.BoxGeometry(len, 0.20, 0.22) : new THREE.BoxGeometry(0.22, 0.20, len);
    addPart(curbGeoms, geom, (x1 + x2) / 2, -1.93, (z1 + z2) / 2);
  };
  addCurbLine(westRoadX2, northRoadZ1, eastRoadX1, northRoadZ1);
  addCurbLine(westRoadX2, southRoadZ2, eastRoadX1, southRoadZ2);
  addCurbLine(westRoadX1, northRoadZ2, westRoadX1, southRoadZ1);
  addCurbLine(eastRoadX2, northRoadZ2, eastRoadX2, southRoadZ1);
  // Outer corner curb edges facing extended avenues
  addCurbLine(westRoadX1 - outerSidewalkW, northRoadZ1, westRoadX1, northRoadZ1);
  addCurbLine(eastRoadX2, northRoadZ1, eastRoadX2 + outerSidewalkW, northRoadZ1);
  addCurbLine(westRoadX1, northRoadZ1 - outerNorthD, westRoadX1, northRoadZ1);
  addCurbLine(eastRoadX2, northRoadZ1 - outerNorthD, eastRoadX2, northRoadZ1);
  addCurbLine(westRoadX1 - outerSidewalkW, southRoadZ2, westRoadX1, southRoadZ2);
  addCurbLine(eastRoadX2, southRoadZ2, eastRoadX2 + outerSidewalkW, southRoadZ2);
  addCurbLine(westRoadX1, southRoadZ2, westRoadX1, southRoadZ2 + outerSouthD);
  addCurbLine(eastRoadX2, southRoadZ2, eastRoadX2, southRoadZ2 + outerSouthD);

  // Embedded rectangular slotted storm drain grates on sidewalks (matching Image 1)
  const addStormDrain = (dx: number, dz: number, rotY = 0) => {
    const g = new THREE.BoxGeometry(1.15, 0.03, 0.56);
    if (rotY !== 0) g.rotateY(rotY);
    g.translate(dx, -1.855, dz);
    stormDrainGeoms.push(g);
  };
  addStormDrain(westRoadX1 - 0.88, centerZ - 4.2, Math.PI / 2);
  addStormDrain(westRoadX1 - 0.88, centerZ + 4.0, Math.PI / 2);
  addStormDrain(eastRoadX2 + 0.88, centerZ - 4.2, Math.PI / 2);
  addStormDrain(eastRoadX2 + 0.88, centerZ + 4.0, Math.PI / 2);
  addStormDrain(centerX - 6.8, northRoadZ1 - 0.88);
  addStormDrain(centerX + 6.8, northRoadZ1 - 0.88);

  // Cast iron street manholes
  const addManhole = (mx: number, mz: number) => {
    const g = new THREE.CylinderGeometry(0.52, 0.52, 0.025, 14);
    g.translate(mx, -1.954, mz);
    manholeGeoms.push(g);
  };
  addManhole(centerX - 8.4, northRoadZ + 0.85);
  addManhole(centerX + 7.6, northRoadZ - 0.80);
  addManhole(westRoadX - 0.45, centerZ - 1.2);
  addManhole(eastRoadX + 0.45, centerZ - 1.2);

  // Recessed Neon Sidewalk Floor Light Strips (vivid magenta & cyan edge bounce matching Image 1)
  addPart(neonMagentaGeoms, new THREE.BoxGeometry(0.14, 0.03, innerSpanZ - 1.6), westRoadX1 - 3.65, -1.848, centerZ);
  addPart(neonMagentaGeoms, new THREE.BoxGeometry(0.14, 0.03, innerSpanZ * 0.48), eastRoadX2 + 3.65, -1.848, centerZ + 3.2);
  addPart(neonCyanGeoms, new THREE.BoxGeometry(0.14, 0.03, innerSpanZ * 0.42), eastRoadX2 + 3.65, -1.848, centerZ - 3.5);
  addPart(neonMagentaGeoms, new THREE.BoxGeometry(innerSpanX * 0.44, 0.03, 0.14), centerX - 4.4, -1.848, northRoadZ1 - 2.35);
  addPart(neonCyanGeoms, new THREE.BoxGeometry(innerSpanX * 0.44, 0.03, 0.14), centerX + 4.4, -1.848, northRoadZ1 - 2.35);

  // Dark metallic pedestrian guardrails + glowing warm amber square lantern bollards (stopping cleanly before crosswalks)
  const addGuardrailSegment = (cx: number, cz: number, len: number, alongZ = false) => {
    const gMat = new THREE.Matrix4();
    if (alongZ) gMat.makeRotationY(Math.PI / 2);
    gMat.setPosition(cx, -1.86, cz);
    const pushG = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
      const m = new THREE.Matrix4().makeTranslation(lx, ly, lz);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(gMat, m));
      list.push(g);
    };
    const count = Math.max(2, Math.round(len / 1.8) + 1);
    for (let i = 0; i < count; i++) {
      const px = -len / 2 + (i / (count - 1)) * len;
      pushG(darkIronGeoms, new THREE.BoxGeometry(0.08, 0.58, 0.08), px, 0.29, 0);
    }
    pushG(steelGeoms, new THREE.BoxGeometry(len, 0.065, 0.06), 0, 0.54, 0);
    pushG(darkIronGeoms, new THREE.BoxGeometry(len, 0.045, 0.045), 0, 0.28, 0);
  };
  addGuardrailSegment(centerX, northRoadZ1 - 0.24, innerSpanX - 1.6, false);
  addGuardrailSegment(westRoadX1 - 0.24, centerZ, innerSpanZ - 1.8, true);
  addGuardrailSegment(eastRoadX2 + 0.24, centerZ, innerSpanZ - 1.8, true);

  const addWarmLanternBollard = (lx: number, lz: number) => {
    addPart(darkIronGeoms, new THREE.BoxGeometry(0.32, 0.42, 0.32), lx, -1.65, lz);
    addPart(neonAmberGeoms, new THREE.BoxGeometry(0.24, 0.38, 0.24), lx, -1.25, lz);
    addPart(darkIronGeoms, new THREE.BoxGeometry(0.40, 0.08, 0.40), lx, -1.03, lz);
    const pg = new THREE.PlaneGeometry(3.4, 3.4);
    pg.rotateX(-Math.PI / 2);
    pg.translate(lx, -1.852, lz);
    poolAmberGeoms.push(pg);
  };
  for (const lx of [centerX - 7.8, centerX - 3.0, centerX + 2.2, centerX + 7.2]) {
    addWarmLanternBollard(lx, northRoadZ1 - 0.35);
  }
  addWarmLanternBollard(westRoadX1 - 0.35, centerZ - 5.0);
  addWarmLanternBollard(westRoadX1 - 0.35, centerZ + 4.4);
  addWarmLanternBollard(westRoadX1 - 0.35, rows - 0.9);
  addWarmLanternBollard(eastRoadX2 + 0.35, centerZ - 5.0);
  addWarmLanternBollard(eastRoadX2 + 0.35, centerZ + 4.4);
  addWarmLanternBollard(eastRoadX2 + 0.35, rows - 0.9);

  // Lower-left angled Transformer / Power Equipment Crates (matching Image 1 bottom-left sidewalk)
  const addTransformerUnit = (tx: number, tz: number, rotY: number, scale = 1.0) => {
    const tMat = new THREE.Matrix4().makeRotationY(rotY);
    tMat.setPosition(tx, -1.86, tz);
    const pushT = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
      const m = new THREE.Matrix4().makeTranslation(lx * scale, ly * scale, lz * scale);
      g.scale(scale, scale, scale);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(tMat, m));
      list.push(g);
    };
    pushT(steelGeoms, new THREE.BoxGeometry(0.86, 0.72, 0.64), 0, 0.36, 0);
    pushT(darkIronGeoms, new THREE.BoxGeometry(0.92, 0.10, 0.70), 0, 0.75, 0);
    pushT(darkIronGeoms, new THREE.BoxGeometry(0.68, 0.34, 0.05), 0, 0.34, 0.33);
    pushT(neonCyanGeoms, new THREE.BoxGeometry(0.42, 0.10, 0.05), 0, 0.56, 0.33);
  };
  addTransformerUnit(westRoadX1 - 2.1, rows - 4.4, 0.55, 0.96);
  addTransformerUnit(westRoadX1 - 2.6, rows - 3.3, 0.52, 0.92);
  addTransformerUnit(westRoadX1 - 1.5, rows - 3.5, 0.58, 0.78);

  // Glowing Cyan Utility Terminal Cubes near lower-left & lower-right guardrails (matching Image 1)
  const addCyanTerminalCube = (ux: number, uz: number, isCyan: boolean) => {
    addPart(steelGeoms, new THREE.BoxGeometry(0.76, 0.68, 0.76), ux, -1.52, uz);
    addPart(darkIronGeoms, new THREE.BoxGeometry(0.80, 0.08, 0.80), ux, -1.16, uz);
    addPart(isCyan ? neonCyanGeoms : neonMagentaGeoms, new THREE.BoxGeometry(0.66, 0.54, 0.66), ux, -1.50, uz);
    addPart(darkIronGeoms, new THREE.BoxGeometry(0.26, 0.10, 0.26), ux, -1.08, uz);
    const pg = new THREE.PlaneGeometry(3.0, 3.0);
    pg.rotateX(-Math.PI / 2);
    pg.translate(ux, -1.852, uz);
    (isCyan ? poolCyanGeoms : poolMagentaGeoms).push(pg);
  };
  addCyanTerminalCube(westRoadX1 - 1.05, rows - 2.4, true);
  addCyanTerminalCube(eastRoadX2 + 1.05, rows - 2.4, true);

  // Japanese Cyber Vending Machines along North & Sidewalk Storefronts
  const addCyberVendingMachine = (vx: number, vz: number, rotY: number, isCyan: boolean) => {
    const vMat = new THREE.Matrix4().makeRotationY(rotY);
    vMat.setPosition(vx, -1.86, vz);
    const pushVM = (list: THREE.BufferGeometry[], g: THREE.BufferGeometry, lx: number, ly: number, lz: number) => {
      const m = new THREE.Matrix4().makeTranslation(lx, ly, lz);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(vMat, m));
      list.push(g);
    };
    pushVM(darkIronGeoms, new THREE.BoxGeometry(0.72, 1.48, 0.52), 0, 0.74, 0);
    pushVM(isCyan ? neonCyanGeoms : neonMagentaGeoms, new THREE.BoxGeometry(0.58, 0.72, 0.04), 0, 0.96, 0.27);
    pushVM(neonWhiteGeoms, new THREE.BoxGeometry(0.52, 0.08, 0.05), 0, 0.84, 0.28);
    pushVM(steelGeoms, new THREE.BoxGeometry(0.56, 0.26, 0.05), 0, 0.32, 0.27);
  };
  addCyberVendingMachine(centerX - 5.2, northRoadZ1 - 2.35, 0, true);
  addCyberVendingMachine(centerX - 4.3, northRoadZ1 - 2.35, 0, false);
  addCyberVendingMachine(eastRoadX2 + 3.4, centerZ + 4.6, -Math.PI / 2, true);
  addCyberVendingMachine(westRoadX1 - 3.4, centerZ + 4.8, Math.PI / 2, false);

  // Neon light pools along Wet Roads from surrounding storefronts
  const addRoadPool = (list: THREE.BufferGeometry[], px: number, pz: number, w: number, d: number) => {
    const pg = new THREE.PlaneGeometry(w, d);
    pg.rotateX(-Math.PI / 2);
    pg.translate(px, -1.950, pz);
    list.push(pg);
  };
  addRoadPool(poolMagentaGeoms, westRoadX, centerZ - 1.5, 6.5, 9.5);
  addRoadPool(poolMagentaGeoms, centerX - 6.0, northRoadZ, 8.0, 5.8);
  addRoadPool(poolCyanGeoms, eastRoadX, centerZ - 1.2, 6.5, 9.5);
  addRoadPool(poolCyanGeoms, centerX + 5.5, northRoadZ, 8.0, 5.8);

  // 7. LUSH MULTI-LAYERED SAKURA CHERRY BLOSSOM TREES & FALLEN PETALS
  const buildSakuraTree = (x: number, y: number, z: number, scale = 1.0, rotY = 0) => {
    const sMat = new THREE.Matrix4().makeRotationY(rotY);
    sMat.setPosition(x, y, z);

    const addSakuraPart = (
      list: THREE.BufferGeometry[],
      geom: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0,
      sx = 1,
      sy = 1,
      sz = 1
    ) => {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(lx * scale, ly * scale, lz * scale),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(scale * sx, scale * sy, scale * sz)
      );
      geom.applyMatrix4(new THREE.Matrix4().multiplyMatrices(sMat, m));
      list.push(geom);
    };

    // Square urban stone planter + soil bed
    addSakuraPart(curbGeoms, new THREE.BoxGeometry(1.55, 0.26, 1.55), 0, 0.13, 0);
    addSakuraPart(darkIronGeoms, new THREE.BoxGeometry(1.28, 0.28, 1.28), 0, 0.14, 0);

    // Sculpted sinuous trunk + 4 primary branches
    addSakuraPart(sakuraTrunkGeoms, new THREE.CylinderGeometry(0.24, 0.36, 1.55, 8), 0, 0.85, 0, 0.04, 0, -0.05);
    addSakuraPart(sakuraTrunkGeoms, new THREE.CylinderGeometry(0.16, 0.24, 1.35, 7), 0.08, 1.95, 0.04, -0.05, 0, 0.08);
    const limbs = [
      { lx: 0.48, ly: 2.55, lz: 0.32, rx: 0.35, rz: -0.58, len: 1.55 },
      { lx: -0.50, ly: 2.48, lz: -0.26, rx: -0.32, rz: 0.60, len: 1.50 },
      { lx: 0.20, ly: 2.68, lz: -0.48, rx: -0.58, rz: -0.22, len: 1.42 },
      { lx: -0.22, ly: 2.64, lz: 0.48, rx: 0.56, rz: 0.26, len: 1.40 },
    ];
    for (const b of limbs) {
      addSakuraPart(sakuraTrunkGeoms, new THREE.CylinderGeometry(0.08, 0.15, b.len, 6), b.lx, b.ly, b.lz, b.rx, 0, b.rz);
    }

    // Smooth dense layered blossom clusters (12x9 sphere segments -> zero boxy facets)
    const clusters: Array<[number, number, number, number, number, 0 | 1 | 2]> = [
      [0.0, 3.15, 0.0, 1.15, 0.72, 0],
      [0.85, 2.95, 0.45, 0.92, 0.58, 0],
      [-0.85, 2.92, -0.38, 0.94, 0.60, 0],
      [0.25, 3.05, -0.78, 0.88, 0.56, 0],
      [-0.32, 3.08, 0.78, 0.88, 0.56, 0],
      [0.05, 3.72, 0.05, 1.24, 0.76, 1],
      [1.22, 3.28, 0.58, 0.98, 0.62, 1],
      [-1.18, 3.24, -0.52, 0.98, 0.62, 1],
      [0.44, 3.38, -1.14, 0.94, 0.60, 1],
      [-0.48, 3.40, 1.10, 0.94, 0.60, 1],
      [1.04, 3.48, -0.72, 0.84, 0.54, 1],
      [-1.00, 3.44, 0.68, 0.86, 0.54, 1],
      [1.56, 3.02, 0.14, 0.72, 0.48, 1],
      [-1.52, 2.98, -0.12, 0.72, 0.48, 1],
      [0.0, 4.24, 0.0, 0.96, 0.58, 2],
      [0.78, 3.96, 0.36, 0.78, 0.50, 2],
      [-0.76, 3.92, -0.32, 0.78, 0.50, 2],
      [0.28, 4.00, -0.72, 0.74, 0.48, 2],
      [-0.30, 4.02, 0.68, 0.74, 0.48, 2],
      [1.36, 3.56, 0.64, 0.68, 0.44, 2],
      [-1.34, 3.54, -0.60, 0.68, 0.44, 2],
      [0.64, 3.60, -1.22, 0.64, 0.42, 2],
      [-0.66, 3.62, 1.20, 0.64, 0.42, 2],
    ];
    clusters.forEach(([lx, ly, lz, rx, ry, tier], idx) => {
      const target = tier === 0 ? sakuraDeepGeoms : tier === 1 ? sakuraBlossomGeoms : sakuraBlossomLightGeoms;
      addSakuraPart(target, new THREE.SphereGeometry(1.0, 12, 9), lx, ly, lz, (idx % 3) * 0.12, idx * 0.5, 0, rx, ry, rx * 0.92);
    });

    // Fallen pink petals around planter & sidewalk
    for (let p = 0; p < 16; p++) {
      const ang = p * 0.42 + rotY;
      const dist = 0.95 + (p % 5) * 0.38;
      addSakuraPart(
        p % 2 === 0 ? sakuraBlossomLightGeoms : sakuraBlossomGeoms,
        new THREE.BoxGeometry(0.18, 0.025, 0.12),
        Math.cos(ang) * dist,
        0.02,
        Math.sin(ang) * dist,
        0,
        ang * 1.4,
        0
      );
    }
  };

  // SW, SE, NW & NE hero sakura placement matching Image 1 (clear of extended 4-way avenues)
  buildSakuraTree(-8.3, -1.86, rows - 1.8, 1.12, 0.4);
  buildSakuraTree(-9.2, -1.86, rows + 0.15, 1.02, -0.5);
  buildSakuraTree(cols + 7.3, -1.86, rows - 1.8, 1.12, -0.4);
  buildSakuraTree(cols + 8.2, -1.86, rows + 0.15, 1.02, 0.5);
  buildSakuraTree(-8.4, -1.86, -7.6, 1.06, 0.8);
  buildSakuraTree(cols + 7.4, -1.86, -7.6, 1.06, -0.8);

  // Extra scattered sakura petals along SW/SE/West/East sidewalk edges
  const petalRng = makeRng(8844);
  for (let i = 0; i < 48; i++) {
    const isLeft = i % 2 === 0;
    const px = isLeft ? westRoadX1 - 0.5 - petalRng() * 3.0 : eastRoadX2 + 0.5 + petalRng() * 3.0;
    const pz = rows - 3.5 + petalRng() * 7.2;
    addPart(
      i % 3 === 0 ? sakuraBlossomGeoms : sakuraBlossomLightGeoms,
      new THREE.BoxGeometry(0.17, 0.022, 0.11),
      px,
      -1.845,
      pz,
      0,
      petalRng() * Math.PI,
      0
    );
  }

  // 8. REALISTIC 3D TOKYO ARCHITECTURAL BUILDINGS (ZERO ROAD OVERLAP)
  const addKanjiBladeSign = (
    bx: number,
    by: number,
    bz: number,
    rotY: number,
    w: number,
    h: number,
    bladeGeoms: THREE.BufferGeometry[]
  ) => {
    const bMat = new THREE.Matrix4().makeRotationY(rotY);
    bMat.setPosition(bx, by, bz);
    const gBox = new THREE.BoxGeometry(w, h, 0.14);
    gBox.applyMatrix4(bMat);
    bladeGeoms.push(gBox);
    const b1 = new THREE.BoxGeometry(0.32, 0.08, 0.08);
    b1.translate(-w * 0.52, h * 0.30, 0);
    b1.applyMatrix4(bMat);
    darkIronGeoms.push(b1);
    const b2 = new THREE.BoxGeometry(0.32, 0.08, 0.08);
    b2.translate(-w * 0.52, -h * 0.30, 0);
    b2.applyMatrix4(bMat);
    darkIronGeoms.push(b2);
  };

  const addRealisticRooftop = (rx: number, ry: number, rz: number, rw: number, rd: number, hasAntenna = false) => {
    addPart(roofGeoms, new THREE.BoxGeometry(rw, 0.14, rd), rx, ry + 0.07, rz);
    const pH = 0.42;
    const pT = 0.20;
    addPart(facadeCladGeoms, new THREE.BoxGeometry(rw + pT, pH, pT), rx, ry + pH / 2, rz + rd / 2);
    addPart(facadeCladGeoms, new THREE.BoxGeometry(rw + pT, pH, pT), rx, ry + pH / 2, rz - rd / 2);
    addPart(facadeCladGeoms, new THREE.BoxGeometry(pT, pH, rd + pT), rx - rw / 2, ry + pH / 2, rz);
    addPart(facadeCladGeoms, new THREE.BoxGeometry(pT, pH, rd + pT), rx + rw / 2, ry + pH / 2, rz);

    // Rooftop staircase penthouse, HVAC chillers & water tower tank
    addPart(facadeCladGeoms, new THREE.BoxGeometry(rw * 0.36, 1.15, rd * 0.32), rx - rw * 0.18, ry + 0.58, rz - rd * 0.18);
    addPart(darkIronGeoms, new THREE.BoxGeometry(rw * 0.26, 0.52, rd * 0.24), rx + rw * 0.20, ry + 0.32, rz + rd * 0.16);
    addPart(steelGeoms, new THREE.CylinderGeometry(0.32, 0.34, 0.92, 10), rx + rw * 0.18, ry + 0.52, rz - rd * 0.18);
    if (hasAntenna) {
      addPart(steelGeoms, new THREE.CylinderGeometry(0.05, 0.14, 3.4, 6), rx - rw * 0.18, ry + 2.8, rz - rd * 0.18);
      addPart(neonRedGeoms, new THREE.SphereGeometry(0.16, 8, 8), rx - rw * 0.18, ry + 4.5, rz - rd * 0.18);
    }
  };

  interface TowerSpec {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    face: 'east' | 'west' | 'south' | 'north';
    storeNeon: 'magenta' | 'cyan' | 'amber' | 'purple';
    blade?: 'cyan' | 'magenta' | 'amber';
    hasAntenna?: boolean;
  }

  const addUrbanBuilding = (b: TowerSpec) => {
    const baseY = -1.86; // Rests flush on sidewalk surface
    const hPodium = 3.35;
    const isXFace = b.face === 'east' || b.face === 'west';
    const fDir = b.face === 'east' || b.face === 'south' ? 1 : -1;

    const neonList =
      b.storeNeon === 'magenta'
        ? neonMagentaGeoms
        : b.storeNeon === 'cyan'
        ? neonCyanGeoms
        : b.storeNeon === 'amber'
        ? neonAmberGeoms
        : neonPurpleGeoms;

    const signList =
      b.storeNeon === 'cyan'
        ? shopSignCyanGeoms
        : b.storeNeon === 'amber'
        ? shopSignAmberGeoms
        : shopSignMagentaGeoms;

    // 1) Ground-Floor Commercial Podium (concrete cladding + corner columns + granite plinth)
    addPart(facadeCladGeoms, new THREE.BoxGeometry(b.w, hPodium, b.d), b.x, baseY + hPodium / 2, b.z);
    addPart(darkIronGeoms, new THREE.BoxGeometry(b.w + 0.16, 0.24, b.d + 0.16), b.x, baseY + hPodium + 0.04, b.z);

    // Street-facing realistic storefront facade: recessed glass display windows, entrance doors, steel shutters, sloped awning, framed signboard & AC units
    const faceW = isXFace ? b.d : b.w;
    const localRotY =
      b.face === 'south' ? 0 : b.face === 'north' ? Math.PI : b.face === 'east' ? Math.PI / 2 : -Math.PI / 2;
    const faceDist = (isXFace ? b.w : b.d) * 0.5;

    const addFacePart = (
      list: THREE.BufferGeometry[],
      geom: THREE.BufferGeometry,
      lx: number,
      ly: number,
      lz: number,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const mParent = new THREE.Matrix4().makeRotationY(localRotY);
      mParent.setPosition(b.x, baseY, b.z);
      const mLocal = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, faceDist + lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)
      );
      geom.applyMatrix4(new THREE.Matrix4().multiplyMatrices(mParent, mLocal));
      list.push(geom);
    };

    // Concrete entrance step & storefront threshold
    addFacePart(curbGeoms, new THREE.BoxGeometry(faceW * 0.72, 0.12, 0.34), 0, 0.06, 0.16);
    // Main illuminated Tokyo glass storefront bay (interior shelves, noren & sliding doors)
    addFacePart(shopfrontGeoms, new THREE.BoxGeometry(faceW * 0.60, 2.05, 0.06), -faceW * 0.12, 1.12, 0.02);
    // Flanking corrugated steel roll-up security shutter bay
    addFacePart(shutterGeoms, new THREE.BoxGeometry(faceW * 0.22, 1.95, 0.05), faceW * 0.30, 1.07, 0.02);
    // Structural dark architectural piers framing storefront bays
    for (const px of [-faceW * 0.45, faceW * 0.18, faceW * 0.45]) {
      addFacePart(facadeCladGeoms, new THREE.BoxGeometry(0.26, hPodium, 0.14), px, hPodium / 2, 0.04);
    }
    // Sloped metal shop awning canopy + thin accent edge
    addFacePart(darkIronGeoms, new THREE.BoxGeometry(faceW * 0.88, 0.10, 0.68), 0, 2.34, 0.32, 0.24, 0, 0);
    addFacePart(neonList, new THREE.BoxGeometry(faceW * 0.86, 0.05, 0.05), 0, 2.26, 0.64);
    // Framed Japanese shop marquee signboard mounted cleanly above the awning
    addFacePart(darkIronGeoms, new THREE.BoxGeometry(faceW * 0.64, 0.62, 0.10), -faceW * 0.06, 2.84, 0.08);
    addFacePart(signList, new THREE.BoxGeometry(faceW * 0.60, 0.54, 0.04), -faceW * 0.06, 2.84, 0.13);
    // Exterior galvanized conduit pipe & wall-mounted AC condenser unit beside shutter bay
    addFacePart(steelGeoms, new THREE.CylinderGeometry(0.04, 0.04, hPodium, 6), faceW * 0.42, hPodium / 2, 0.09);
    addFacePart(steelGeoms, new THREE.BoxGeometry(0.42, 0.32, 0.24), faceW * 0.31, 2.75, 0.12);

    // 2) Stepped Mid & Upper Tower Body (recessed glazed curtain-wall + 3D structural concrete piers, cornices & balconies)
    const hasPenthouseTier = b.h >= 16.5;
    const mainTowerH = hasPenthouseTier ? b.h - hPodium - 2.4 : b.h - hPodium;
    const bodyW = b.w * 0.90;
    const bodyD = b.d * 0.90;

    // Recessed architectural glass core
    addPart(windowGeoms, new THREE.BoxGeometry(bodyW, mainTowerH, bodyD), b.x, baseY + hPodium + mainTowerH / 2, b.z);

    // 3D Solid Concrete/Metal Corner Columns (deep shadow relief so tower isn't a flat glass box!)
    for (const cx of [-bodyW / 2, bodyW / 2]) {
      for (const cz of [-bodyD / 2, bodyD / 2]) {
        addPart(facadeCladGeoms, new THREE.BoxGeometry(0.46, mainTowerH, 0.46), b.x + cx, baseY + hPodium + mainTowerH / 2, b.z + cz);
      }
    }
    // Vertical mid-facade structural mullions & horizontal projecting floor cornices
    const midSpan = isXFace ? bodyD : bodyW;
    addFacePart(facadeCladGeoms, new THREE.BoxGeometry(0.28, mainTowerH, 0.16), 0, hPodium + mainTowerH / 2, -(isXFace ? b.w - bodyW : b.d - bodyD) * 0.5 + 0.04);
    for (let fy = hPodium + 3.6; fy < hPodium + mainTowerH - 0.6; fy += 3.6) {
      addPart(facadeCladGeoms, new THREE.BoxGeometry(bodyW + 0.26, 0.22, bodyD + 0.26), b.x, baseY + fy, b.z);
      // Exterior 3D balcony deck + steel guardrail + AC condenser on street-facing side
      if (fy < hPodium + mainTowerH - 2.0) {
        const zOff = -(isXFace ? b.w - bodyW : b.d - bodyD) * 0.5 + 0.22;
        addFacePart(steelGeoms, new THREE.BoxGeometry(midSpan * 0.46, 0.10, 0.44), -midSpan * 0.16, fy, zOff);
        addFacePart(darkIronGeoms, new THREE.BoxGeometry(midSpan * 0.46, 0.05, 0.05), -midSpan * 0.16, fy + 0.42, zOff + 0.19);
        addFacePart(darkIronGeoms, new THREE.BoxGeometry(0.05, 0.42, 0.05), -midSpan * 0.37, fy + 0.21, zOff + 0.19);
        addFacePart(darkIronGeoms, new THREE.BoxGeometry(0.05, 0.42, 0.05), midSpan * 0.05, fy + 0.21, zOff + 0.19);
        addFacePart(steelGeoms, new THREE.BoxGeometry(0.36, 0.28, 0.22), midSpan * 0.24, fy + 0.18, zOff - 0.06);
      }
    }

    // Subtle thin architectural neon cornice line near top of main shaft
    addPart(neonList, new THREE.BoxGeometry(bodyW + 0.30, 0.06, bodyD + 0.30), b.x, baseY + hPodium + mainTowerH - 0.14, b.z);

    // 3) Upper Setback Penthouse Tier (for taller buildings) + Rooftop Equipment
    if (hasPenthouseTier) {
      const pentH = 2.4;
      const pentW = bodyW * 0.72;
      const pentD = bodyD * 0.72;
      addPart(roofGeoms, new THREE.BoxGeometry(bodyW + 0.10, 0.14, bodyD + 0.10), b.x, baseY + hPodium + mainTowerH + 0.07, b.z);
      addPart(facadeCladGeoms, new THREE.BoxGeometry(pentW, pentH, pentD), b.x, baseY + hPodium + mainTowerH + pentH / 2, b.z);
      addPart(shutterGeoms, new THREE.BoxGeometry(pentW * 0.56, pentH * 0.55, pentD + 0.04), b.x, baseY + hPodium + mainTowerH + pentH * 0.5, b.z);
      addRealisticRooftop(b.x, baseY + hPodium + mainTowerH + pentH, b.z, pentW, pentD, b.hasAntenna);
    } else {
      addRealisticRooftop(b.x, baseY + hPodium + mainTowerH, b.z, bodyW, bodyD, b.hasAntenna);
    }

    if (b.blade) {
      const bList = b.blade === 'cyan' ? bladeCyanGeoms : b.blade === 'magenta' ? bladeMagentaGeoms : bladeAmberGeoms;
      const bladeOff = faceDist + 0.58;
      if (b.face === 'east') addKanjiBladeSign(b.x + bladeOff * fDir, 4.3, b.z + b.d * 0.24, Math.PI / 2, 0.80, 2.9, bList);
      else if (b.face === 'west') addKanjiBladeSign(b.x + bladeOff * fDir, 4.3, b.z + b.d * 0.24, -Math.PI / 2, 0.80, 2.9, bList);
      else if (b.face === 'south') addKanjiBladeSign(b.x + b.w * 0.28, 4.3, b.z + bladeOff * fDir, 0, 0.80, 2.9, bList);
    }
  };

  // West Mid-Block Buildings (strictly West of West Road & cleanly spaced along innerSpanZ)
  const westTowerX = westRoadX1 - 7.1; // -13.4
  const midSideD1 = Math.min(5.0, innerSpanZ * 0.22);
  const midSideD2 = Math.min(5.4, innerSpanZ * 0.24);
  const midSideOffsetZ = innerSpanZ * 0.305;
  [
    { z: centerZ - midSideOffsetZ, d: midSideD1, h: 18.2, storeNeon: 'purple' as const, blade: 'magenta' as const, hasAntenna: true },
    { z: centerZ, d: midSideD2, h: 19.0, storeNeon: 'magenta' as const },
    { z: centerZ + midSideOffsetZ, d: midSideD1, h: 16.0, storeNeon: 'cyan' as const, blade: 'amber' as const },
  ].forEach((t) =>
    addUrbanBuilding({ x: westTowerX, z: t.z, w: 5.6, d: t.d, h: t.h, face: 'east', storeNeon: t.storeNeon, blade: t.blade, hasAntenna: t.hasAntenna })
  );

  // East Mid-Block Buildings (strictly East of East Road & cleanly spaced along innerSpanZ)
  const eastTowerX = eastRoadX2 + 7.1; // cols + 12.4
  [
    { z: centerZ - midSideOffsetZ, d: midSideD1, h: 18.2, storeNeon: 'cyan' as const, blade: 'cyan' as const, hasAntenna: true },
    { z: centerZ, d: midSideD2, h: 19.0, storeNeon: 'magenta' as const },
    { z: centerZ + midSideOffsetZ, d: midSideD1, h: 16.0, storeNeon: 'purple' as const, blade: 'magenta' as const },
  ].forEach((t) =>
    addUrbanBuilding({ x: eastTowerX, z: t.z, w: 5.6, d: t.d, h: t.h, face: 'west', storeNeon: t.storeNeon, blade: t.blade, hasAntenna: t.hasAntenna })
  );

  // North Cyber Street Front + NW & NE Corner Blocks (strictly North of North Road z < northRoadZ1 - 3.0)
  const northFrontZ = northRoadZ1 - 5.8; // -12.1
  const northFrontW1 = Math.min(5.0, innerSpanX * 0.22);
  const northFrontW2 = Math.min(5.4, innerSpanX * 0.24);
  const northOffsetX = innerSpanX * 0.305;
  [
    { x: westTowerX, w: 5.6, h: 17.0, storeNeon: 'magenta' as const, blade: 'magenta' as const },
    { x: centerX - northOffsetX, w: northFrontW1, h: 15.2, storeNeon: 'amber' as const, blade: 'cyan' as const },
    { x: centerX, w: northFrontW2, h: 19.2, storeNeon: 'magenta' as const, hasAntenna: true },
    { x: centerX + northOffsetX, w: northFrontW1, h: 15.8, storeNeon: 'cyan' as const, blade: 'cyan' as const },
    { x: eastTowerX, w: 5.6, h: 17.0, storeNeon: 'cyan' as const, blade: 'amber' as const },
  ].forEach((t) =>
    addUrbanBuilding({ x: t.x, z: northFrontZ, w: t.w, d: 5.6, h: t.h, face: 'south', storeNeon: t.storeNeon, blade: t.blade, hasAntenna: t.hasAntenna })
  );

  // Second-Row North Skyline Towers (strictly inside North Mid-Block & NW/NE corner quadrants — NEVER overlapping West or East Road!)
  const northBackZ = northRoadZ1 - 13.5; // -19.8
  const northBackW1 = Math.min(5.0, innerSpanX * 0.22);
  const northBackW2 = Math.min(5.6, innerSpanX * 0.24);
  [
    { x: westRoadX1 - 8.2, w: 6.4, d: 6.0, h: 22.5, storeNeon: 'cyan' as const, hasAntenna: true },
    { x: centerX - northOffsetX, w: northBackW1, d: 5.8, h: 23.0, storeNeon: 'purple' as const, hasAntenna: true },
    { x: centerX, w: northBackW2, d: 6.0, h: 26.5, storeNeon: 'cyan' as const, hasAntenna: true },
    { x: centerX + northOffsetX, w: northBackW1, d: 5.8, h: 22.8, storeNeon: 'amber' as const, hasAntenna: true },
    { x: eastRoadX2 + 8.2, w: 6.4, d: 6.0, h: 22.5, storeNeon: 'magenta' as const, hasAntenna: true },
  ].forEach((t) =>
    addUrbanBuilding({ x: t.x, z: northBackZ, w: t.w, d: t.d, h: t.h, face: 'south', storeNeon: t.storeNeon, hasAntenna: t.hasAntenna })
  );

  // SW & SE Outer Corner Framing Towers (strictly South of South Avenue z > southRoadZ2 + 3.0)
  [
    { x: westTowerX, z: southRoadZ2 + 6.1, storeNeon: 'cyan' as const },
    { x: eastTowerX, z: southRoadZ2 + 6.1, storeNeon: 'magenta' as const },
  ].forEach((t) =>
    addUrbanBuilding({ x: t.x, z: t.z, w: 5.6, d: 5.6, h: 15.5, face: 'north', storeNeon: t.storeNeon })
  );

  // 9. MERGE STATIC CITY BUFFERS
  const mergeChunkList = (list: THREE.BufferGeometry[], mat: THREE.Material) => {
    if (list.length === 0) return;
    const hasUv = list.some((g) => !!g.attributes.uv);
    const hasNormal = list.some((g) => !!g.attributes.normal);
    const sanitized: THREE.BufferGeometry[] = [];
    for (const g of list) {
      const nonIdx = g.index ? g.toNonIndexed() : g.clone();
      if (hasNormal && !nonIdx.attributes.normal) nonIdx.computeVertexNormals();
      if (hasUv && !nonIdx.attributes.uv) {
        nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nonIdx.attributes.position.count * 2), 2));
      }
      sanitized.push(nonIdx);
      g.dispose();
    }
    const merged = BufferGeometryUtils.mergeGeometries(sanitized, false);
    sanitized.forEach((g) => g.dispose());
    if (!merged) return;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    group.add(new THREE.Mesh(merged, mat));
    mergedGeometries.push(merged);
  };

  const buildMerged = (list: THREE.BufferGeometry[], mat: THREE.Material) => {
    if (list.length === 0) return;
    const splitThreshold = isLowQuality ? 48 : 24;
    if (list.length > splitThreshold) {
      const quads: [THREE.BufferGeometry[], THREE.BufferGeometry[], THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], [], [], []];
      for (const g of list) {
        g.computeBoundingBox();
        const bb = g.boundingBox!;
        const qIdx = ((bb.min.x + bb.max.x) * 0.5 > centerX ? 1 : 0) + ((bb.min.z + bb.max.z) * 0.5 > centerZ ? 2 : 0);
        quads[qIdx].push(g);
      }
      for (let q = 0; q < 4; q++) mergeChunkList(quads[q], mat);
      return;
    }
    mergeChunkList(list, mat);
  };

  buildMerged(roadCorridorGeoms, roadCorridorMat);
  buildMerged(stormDrainGeoms, stormDrainMat);
  buildMerged(manholeGeoms, manholeMat);
  buildMerged(roadAmberGeoms, roadLineAmberMat);
  buildMerged(roadWhiteGeoms, roadLineWhiteMat);
  buildMerged(roadArrowGeoms, roadArrowOrangeMat);
  buildMerged(poolCyanGeoms, lightPoolCyanMat);
  buildMerged(poolMagentaGeoms, lightPoolMagentaMat);
  buildMerged(poolAmberGeoms, lightPoolAmberMat);
  buildMerged(steelGeoms, cyberSteelMat);
  buildMerged(darkIronGeoms, darkIronMat);
  buildMerged(facadeCladGeoms, facadeCladMat);
  buildMerged(shopfrontGeoms, shopfrontMat);
  buildMerged(shutterGeoms, shutterMat);
  buildMerged(shopSignCyanGeoms, shopSignCyanMat);
  buildMerged(shopSignMagentaGeoms, shopSignMagentaMat);
  buildMerged(shopSignAmberGeoms, shopSignAmberMat);
  buildMerged(roofGeoms, realisticRoofMat);
  buildMerged(windowGeoms, towerWindowMat);
  buildMerged(sidewalkGeoms, sidewalkMat);
  buildMerged(curbGeoms, curbMat);
  buildMerged(sakuraDeepGeoms, sakuraDeepMat);
  buildMerged(sakuraBlossomGeoms, sakuraBlossomMat);
  buildMerged(sakuraBlossomLightGeoms, sakuraBlossomLightMat);
  buildMerged(sakuraTrunkGeoms, sakuraTrunkMat);
  buildMerged(bladeCyanGeoms, bladeCyanMat);
  buildMerged(bladeMagentaGeoms, bladeMagentaMat);
  buildMerged(bladeAmberGeoms, bladeAmberMat);
  buildMerged(neonCyanGeoms, neonCyanMat);
  buildMerged(neonMagentaGeoms, neonMagentaMat);
  buildMerged(neonAmberGeoms, neonAmberMat);
  buildMerged(neonPurpleGeoms, neonPurpleMat);
  buildMerged(neonRedGeoms, neonRedMat);
  buildMerged(neonWhiteGeoms, neonWhiteMat);

  // 10. WALL-MOUNTED LEFT & RIGHT JUMBOTRONS (ZERO LEGS OR POLES ON STREETS OR SIDEWALKS)
  const leftW = 7.4;
  const leftH = 5.4;
  const rightW = 8.4;
  const rightH = 5.6;

  const closeUpRenderTarget = enableLiveJumbotron
    ? new THREE.WebGLRenderTarget(rtW, rtH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        colorSpace: THREE.SRGBColorSpace,
        depthBuffer: true,
        stencilBuffer: false,
        generateMipmaps: false,
      })
    : null;
  const closeUpCamera = new THREE.PerspectiveCamera(44, rtW / rtH, 0.1, 11.5);

  const buildFourSidedNeonFrame = (
    parent: THREE.Group,
    w: number,
    h: number,
    outerMat: THREE.Material,
    innerMat: THREE.Material,
    disposables: THREE.BufferGeometry[]
  ) => {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w + 0.56, h + 0.56, 0.44), cyberSteelMat);
    chassis.position.z = -0.16;
    parent.add(chassis);
    disposables.push(chassis.geometry);

    // 4-sided outer neon frame
    const bars: Array<[number, number, number, number, number]> = [
      [w + 0.42, 0.16, 0, h / 2 + 0.16, 0.10],
      [w + 0.42, 0.16, 0, -h / 2 - 0.16, 0.10],
      [0.16, h + 0.16, -w / 2 - 0.16, 0, 0.10],
      [0.16, h + 0.16, w / 2 + 0.16, 0, 0.10],
    ];
    for (const [bw, bh, bx, by, bz] of bars) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.14), outerMat);
      m.position.set(bx, by, bz);
      parent.add(m);
      disposables.push(m.geometry);
    }

    // Inner accent neon rim (top & left edge)
    const innerTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.07, 0.16), innerMat);
    innerTop.position.set(0, h / 2 + 0.03, 0.10);
    const innerLeft = new THREE.Mesh(new THREE.BoxGeometry(0.07, h + 0.08, 0.16), innerMat);
    innerLeft.position.set(-w / 2 - 0.03, 0, 0.10);
    parent.add(innerTop, innerLeft);
    disposables.push(innerTop.geometry, innerLeft.geometry);

    // Horizontal rear wall-mount steel cantilever arms (extending straight back into flanking building wall!)
    for (const bx of [-w * 0.28, w * 0.28]) {
      for (const by of [-h * 0.26, h * 0.26]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 3.6), darkIronMat);
        arm.position.set(bx, by, -2.0);
        parent.add(arm);
        disposables.push(arm.geometry);
      }
    }
  };

  const jumbotronGeoms: THREE.BufferGeometry[] = [];

  // Left Jumbotron (mounted on West building facade overhanging outer West sidewalk)
  const leftJumbotronGroup = new THREE.Group();
  leftJumbotronGroup.position.set(-8.9, 2.25, centerZ - 1.2);
  leftJumbotronGroup.rotation.y = 0.86;
  leftJumbotronGroup.rotation.x = -0.05;
  buildFourSidedNeonFrame(leftJumbotronGroup, leftW, leftH, neonMagentaMat, neonCyanMat, jumbotronGeoms);
  const leftScreenMat = new THREE.MeshBasicMaterial({ map: leftStandbyTex });
  const leftScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(leftW, leftH), leftScreenMat);
  leftScreenMesh.position.z = 0.12;
  leftJumbotronGroup.add(leftScreenMesh);
  jumbotronGeoms.push(leftScreenMesh.geometry);
  mergeStaticGroupMeshes(leftJumbotronGroup, new Set([leftScreenMesh]), jumbotronGeoms);
  group.add(leftJumbotronGroup);

  // Right Jumbotron (mounted on East building facade overhanging outer East sidewalk)
  const rightJumbotronGroup = new THREE.Group();
  rightJumbotronGroup.position.set(cols + 7.9, 2.25, centerZ - 1.0);
  rightJumbotronGroup.rotation.y = -0.86;
  rightJumbotronGroup.rotation.x = -0.05;
  buildFourSidedNeonFrame(rightJumbotronGroup, rightW, rightH, neonCyanMat, neonMagentaMat, jumbotronGeoms);

  const rightJumbotronCanvas = document.createElement('canvas');
  rightJumbotronCanvas.width = 512;
  rightJumbotronCanvas.height = 384;
  const rjCtx = rightJumbotronCanvas.getContext('2d')!;
  const rightJumbotronTex = new THREE.CanvasTexture(rightJumbotronCanvas);
  rightJumbotronTex.colorSpace = THREE.SRGBColorSpace;
  rightJumbotronTex.minFilter = THREE.LinearFilter;
  rightJumbotronTex.magFilter = THREE.LinearFilter;

  const rightScreenMat = new THREE.MeshBasicMaterial({ map: rightJumbotronTex });
  const rightScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(rightW, rightH), rightScreenMat);
  rightScreenMesh.position.z = 0.12;
  rightJumbotronGroup.add(rightScreenMesh);
  jumbotronGeoms.push(rightScreenMesh.geometry);
  mergeStaticGroupMeshes(rightJumbotronGroup, new Set([rightScreenMesh]), jumbotronGeoms);
  group.add(rightJumbotronGroup);

  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group) obj.matrixAutoUpdate = false;
  });

  // 10B. DYNAMIC FUTURISTIC TRAFFIC, SYNCHRONIZED SIGNALS & STREET SIGNS
  // Added after static freeze so moving vehicles keep matrixAutoUpdate = true
  const trafficSystem = createNeoTokyoTrafficSystem({
    cols,
    rows,
    centerX,
    centerZ,
    roadW,
    westRoadX,
    eastRoadX,
    northRoadZ,
    southRoadZ,
    roadY: -1.96,
    sidewalkY: -1.86,
  });
  group.add(trafficSystem.group);

  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }

  // 11. LIVE SURVEILLANCE CAMERA & TELEMETRY HUD CONTROLLERS
  let currentCamPlayerId = -1;
  let lastPlayerSwitchTime = 0;
  let lastCamRenderTime = 0;
  let lastItemSig = '';
  let lastItemUpdate = 0;

  const updateCameraTarget = (time: number, state?: GameState | null) => {
    const players = state?.players;
    if (!players || players.length === 0) {
      currentCamPlayerId = -1;
      closeUpCamera.position.set(centerX, 7.5, centerZ + 6.0);
      closeUpCamera.up.set(0, 1, 0);
      closeUpCamera.lookAt(centerX, 0.45, centerZ);
      return;
    }
    let aliveCount = 0;
    let currentAliveOrdinal = -1;
    let targetPlayer = players[0];
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.isAlive) {
        if (p.id === currentCamPlayerId) {
          currentAliveOrdinal = aliveCount;
          targetPlayer = p;
        }
        aliveCount++;
      }
    }
    if (aliveCount > 0) {
      if (time - lastPlayerSwitchTime > 3.5 || currentAliveOrdinal === -1) {
        const nextOrdinal = currentAliveOrdinal === -1 ? 0 : (currentAliveOrdinal + 1) % aliveCount;
        let seen = 0;
        for (let i = 0; i < players.length; i++) {
          if (players[i].isAlive) {
            if (seen === nextOrdinal) {
              currentCamPlayerId = players[i].id;
              targetPlayer = players[i];
              break;
            }
            seen++;
          }
        }
        lastPlayerSwitchTime = time;
      }
    } else {
      currentCamPlayerId = -1;
    }
    const camDist = 4.2;
    const pitchRad = 0.82;
    closeUpCamera.position.set(targetPlayer.x, 0.5 + camDist * Math.sin(pitchRad), targetPlayer.y + camDist * Math.cos(pitchRad));
    closeUpCamera.up.set(0, 1, 0);
    closeUpCamera.lookAt(targetPlayer.x, 0.45, targetPlayer.y);
  };

  const rjIconSprites = new Map<string, HTMLCanvasElement>();
  for (const sym of ['💣', '🔥', '⚡', '🥊', '❤️']) {
    const ic = document.createElement('canvas');
    ic.width = 48;
    ic.height = 48;
    const ictx = ic.getContext('2d');
    if (ictx) {
      ictx.font = '36px sans-serif';
      ictx.textAlign = 'center';
      ictx.textBaseline = 'middle';
      ictx.fillText(sym, 24, 26);
    }
    rjIconSprites.set(sym, ic);
  }

  const updateItemTelemetry = (time: number, state?: GameState | null, force = false) => {
    if (!force && time - lastItemUpdate < 0.25) return;
    lastItemUpdate = time;
    let bombUp = 0, fireUp = 0, speedUp = 0, glove = 0, special = 0, ground = 0, block = 0;
    if (state?.grid) {
      for (let y = 0; y < state.grid.length; y++) {
        const row = state.grid[y];
        if (!row) continue;
        for (let x = 0; x < row.length; x++) {
          const cell = row[x];
          if (!cell || !cell.item) continue;
          if (cell.type === 'empty') ground++;
          else if (cell.type === 'soft_block') block++;
          const it = cell.item;
          if (it === 'bomb_up') bombUp++;
          else if (it === 'fire_up' || it === 'full_fire') fireUp++;
          else if (it === 'speed_up') speedUp++;
          else if (it === 'bomb_kick' || it === 'bomb_throw' || it === 'punch') glove++;
          else special++;
        }
      }
    }
    const sig = `${bombUp}_${fireUp}_${speedUp}_${glove}_${special}_${ground}_${block}`;
    if (!force && sig === lastItemSig) return;
    lastItemSig = sig;

    const total = bombUp + fireUp + speedUp + glove + special;
    const w = 512;
    const h = 384;
    rjCtx.fillStyle = '#03030c';
    rjCtx.fillRect(0, 0, w, h);
    rjCtx.strokeStyle = '#00f0ff';
    rjCtx.lineWidth = 5;
    rjCtx.strokeRect(4, 4, w - 8, h - 8);
    rjCtx.fillStyle = '#ff1493';
    rjCtx.fillRect(6, 6, w - 12, 38);
    rjCtx.fillStyle = '#ffffff';
    rjCtx.font = 'bold 16px monospace';
    rjCtx.textAlign = 'left';
    rjCtx.fillText('⚡ BATTLEFIELD ITEM INVENTORY', 18, 30);
    rjCtx.fillStyle = '#4ade80';
    rjCtx.beginPath();
    rjCtx.arc(w - 150, 25, 5, 0, Math.PI * 2);
    rjCtx.fill();
    rjCtx.fillStyle = '#ffffff';
    rjCtx.font = 'bold 13px monospace';
    rjCtx.textAlign = 'right';
    rjCtx.fillText('SCANNER: ONLINE', w - 18, 30);

    rjCtx.fillStyle = '#08061a';
    rjCtx.fillRect(16, 52, w - 32, 68);
    rjCtx.strokeStyle = '#00f0ff';
    rjCtx.lineWidth = 2;
    rjCtx.strokeRect(16, 52, w - 32, 68);
    rjCtx.fillStyle = '#facc15';
    rjCtx.font = 'bold 30px monospace';
    rjCtx.textAlign = 'left';
    rjCtx.fillText(`${total}`, 34, 98);
    rjCtx.fillStyle = '#ffffff';
    rjCtx.font = 'bold 16px monospace';
    rjCtx.fillText('ITEMS REMAINING IN ARENA', 95, 82);
    rjCtx.fillStyle = '#38bdf8';
    rjCtx.font = '13px monospace';
    rjCtx.fillText(`[ ${ground} ON GROUND  •  ${block} IN SOFT BLOCKS ]`, 95, 104);

    const cards: Array<[string, number, string, string]> = [
      ['BOMB UP', bombUp, '💣', '#00f0ff'],
      ['FIRE UP', fireUp, '🔥', '#f97316'],
      ['SPEED', speedUp, '⚡', '#facc15'],
      ['GLOVES', glove, '🥊', '#ff1493'],
      ['SPECIAL', special, '❤️', '#c084fc'],
    ];
    for (let i = 0; i < cards.length; i++) {
      const [name, count, icon, color] = cards[i];
      const cx = 16 + i * 98;
      rjCtx.fillStyle = '#070514';
      rjCtx.fillRect(cx, 130, 90, 180);
      rjCtx.strokeStyle = color;
      rjCtx.lineWidth = 2;
      rjCtx.strokeRect(cx, 130, 90, 180);
      rjCtx.fillStyle = color;
      rjCtx.fillRect(cx, 130, 90, 24);
      rjCtx.fillStyle = '#000000';
      rjCtx.font = 'bold 11px monospace';
      rjCtx.textAlign = 'center';
      rjCtx.fillText(name, cx + 45, 146);
      const sprite = rjIconSprites.get(icon);
      if (sprite) {
        rjCtx.drawImage(sprite, cx + 21, 166);
      } else {
        rjCtx.font = '36px sans-serif';
        rjCtx.fillText(icon, cx + 45, 200);
      }
      rjCtx.fillStyle = count > 0 ? '#ffffff' : '#64748b';
      rjCtx.font = 'bold 28px monospace';
      rjCtx.fillText(`${count}`, cx + 45, 245);
      rjCtx.fillStyle = count > 0 ? color : '#475569';
      rjCtx.font = 'bold 11px monospace';
      rjCtx.fillText(count > 0 ? 'AVAILABLE' : 'DEPLETED', cx + 45, 270);
    }

    rjCtx.fillStyle = '#050312';
    rjCtx.fillRect(16, 318, w - 32, 54);
    rjCtx.strokeStyle = '#334155';
    rjCtx.lineWidth = 1.5;
    rjCtx.strokeRect(16, 318, w - 32, 54);
    rjCtx.strokeStyle = '#00f0ff';
    rjCtx.lineWidth = 2;
    rjCtx.beginPath();
    for (let x = 20; x < w - 20; x += 6) {
      const waveY = 345 + Math.sin(x * 0.08) * 12.0 * Math.sin(x * 0.02);
      if (x === 20) rjCtx.moveTo(x, waveY);
      else rjCtx.lineTo(x, waveY);
    }
    rjCtx.stroke();
    rjCtx.fillStyle = '#facc15';
    rjCtx.font = 'bold 11px monospace';
    rjCtx.textAlign = 'right';
    rjCtx.fillText('NEO-TOKYO SATELLITE RADAR • LIVE GRID SYNC', w - 24, 364);
    rightJumbotronTex.needsUpdate = true;
  };

  updateItemTelemetry(0, null, true);

  const northOccluderHalfW = Math.max(16, northOffsetX + northFrontW1 * 0.5 + 0.5);
  const occluders: OccluderBox[] = [
    { minX: westTowerX - 2.9, minY: -2.0, minZ: -10, maxX: westTowerX + 2.9, maxY: 16, maxZ: rows + 6 },
    { minX: eastTowerX - 2.9, minY: -2.0, minZ: -10, maxX: eastTowerX + 2.9, maxY: 16, maxZ: rows + 6 },
    { minX: centerX - northOccluderHalfW, minY: -2.0, minZ: northFrontZ - 2.8, maxX: centerX + northOccluderHalfW, maxY: 14, maxZ: northFrontZ + 2.8 },
  ];

  return {
    group,
    occluders,
    update: (deltaTime: number, time: number, state?: GameState | null) => {
      trafficSystem.update(deltaTime, time);
      updateItemTelemetry(time, state);
    },
    preRender: (renderer: THREE.WebGLRenderer, scene: THREE.Scene, state?: GameState | null, time?: number) => {
      if (!enableLiveJumbotron || !closeUpRenderTarget) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const curTime = time || performance.now() * 0.001;
      if (curTime - lastCamRenderTime < jumbotronIntervalSec) return;
      lastCamRenderTime = curTime;
      if (leftScreenMat.map !== closeUpRenderTarget.texture) {
        leftScreenMat.map = closeUpRenderTarget.texture;
        leftScreenMat.needsUpdate = true;
      }
      updateCameraTarget(curTime, state);
      group.visible = false;
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(closeUpRenderTarget);
      renderer.render(scene, closeUpCamera);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      group.visible = true;
    },
    dispose: () => {
      trafficSystem.dispose();
      leftStandbyTex.dispose();
      rightJumbotronTex.dispose();
      closeUpRenderTarget?.dispose();
      [
        cyberSteelMat,
        darkIronMat,
        facadeCladMat,
        shopfrontMat,
        shutterMat,
        shopSignCyanMat,
        shopSignMagentaMat,
        shopSignAmberMat,
        realisticRoofMat,
        towerWindowMat,
        urbanFloorBaseMat,
        roadCorridorMat,
        sidewalkMat,
        curbMat,
        stormDrainMat,
        manholeMat,
        roadLineAmberMat,
        roadLineWhiteMat,
        roadArrowOrangeMat,
        lightPoolCyanMat,
        lightPoolMagentaMat,
        lightPoolAmberMat,
        sakuraDeepMat,
        sakuraBlossomMat,
        sakuraBlossomLightMat,
        sakuraTrunkMat,
        bladeCyanMat,
        bladeMagentaMat,
        bladeAmberMat,
        neonCyanMat,
        neonMagentaMat,
        neonAmberMat,
        neonPurpleMat,
        neonRedMat,
        neonWhiteMat,
        leftScreenMat,
        rightScreenMat,
      ].forEach((m) => m.dispose());
      streetGeom.dispose();
      jumbotronGeoms.forEach((g) => g.dispose());
      mergedGeometries.forEach((g) => g.dispose());
      realLights.forEach((l) => l.dispose());
    },
  };
}
