import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import {
  createStylizedMaterial,
  consolidateSolidMaterialsForBatching,
  cleanupMergedVertexClones,
} from '../stylizedLighting';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import { makeRng, createTexture, createNormalMapTexture } from './backgroundTextureUtils';

export function createMeadowBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const isLowQuality = options?.graphicsPreset === 'performance' || Boolean(options?.isMobile);
  // Opaque woody/stone/fossil meshes receive cartoon silhouette outlines;
  // double-sided alpha-cutout leaf fronds/canopies sit in foliageGroup so undersides render cleanly.
  const outlineGroup = new THREE.Group();
  const farTrunkGroup = new THREE.Group();
  const foliageGroup = new THREE.Group();
  const mergedGeoms: THREE.BufferGeometry[] = [];
  const customGeoms: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  // -------------------------------------------------------------------------
  // 1. HIGH-DEFINITION PROCEDURAL TEXTURES & NORMAL MAPS (CACHED & DETERMINISTIC)
  // -------------------------------------------------------------------------

  // 1.1 Rich Saturated Prehistoric Prairie Grass Floor with Micro Blades & Clovers
  const forestFloorTex = createTexture(512, 512, (ctx, w, h) => {
    const rng = makeRng(1109);
    // Deep saturated lush meadow emerald base (no whitish haze)
    ctx.fillStyle = '#387e1b';
    ctx.fillRect(0, 0, w, h);

    // Organic forest shadow & sun-dappled turf patches
    for (let i = 0; i < 110; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const rx = 18 + rng() * 44;
      const ry = 14 + rng() * 34;
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(84, 166, 36, 0.34)'
          : i % 3 === 1
          ? 'rgba(28, 78, 14, 0.36)'
          : 'rgba(116, 198, 44, 0.24)';
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rich earth/pebble micro specks beneath grass roots
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(38, 30, 14, 0.26)' : 'rgba(88, 72, 38, 0.18)';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 0.8 + rng() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Three-leaf micro clover sprigs
    for (let i = 0; i < 130; i++) {
      const cx0 = rng() * w;
      const cy0 = rng() * h;
      const r = 2.0 + rng() * 1.5;
      ctx.fillStyle = rng() > 0.4 ? 'rgba(86, 168, 38, 0.60)' : 'rgba(42, 114, 22, 0.54)';
      for (let l = 0; l < 3; l++) {
        const ang = (l * Math.PI * 2) / 3 + rng() * 0.4;
        ctx.beginPath();
        ctx.arc(cx0 + Math.cos(ang) * r, cy0 + Math.sin(ang) * r, r * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hand-drawn curved multi-blade grass tufts (wrap-aware near edges)
    const drawMicroGrassTuft = (bx: number, by: number, scale: number) => {
      const blades = 3 + Math.floor(rng() * 3);
      for (let b = 0; b < blades; b++) {
        const spread = (b - (blades - 1) * 0.5) * 2.8 * scale;
        const bh = (6 + rng() * 6.5) * scale;
        const lean = spread * 1.5 + (rng() - 0.5) * 3.0;
        const colPick = rng();
        ctx.strokeStyle =
          colPick < 0.36 ? '#1f5410' : colPick < 0.74 ? '#4fa826' : '#7dd834';
        ctx.lineWidth = (1.1 + rng() * 0.7) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx + spread * 0.35, by);
        ctx.quadraticCurveTo(bx + spread * 0.7, by - bh * 0.52, bx + lean, by - bh);
        ctx.stroke();
      }
    };

    for (let i = 0; i < 660; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const sc = 0.72 + rng() * 0.65;
      drawMicroGrassTuft(gx, gy, sc);
      if (gx < 16) drawMicroGrassTuft(gx + w, gy, sc);
      if (gx > w - 16) drawMicroGrassTuft(gx - w, gy, sc);
      if (gy < 16) drawMicroGrassTuft(gx, gy + h, sc);
      if (gy > h - 16) drawMicroGrassTuft(gx, gy - h, sc);
    }

    // Tiny golden & cream prairie blossoms
    for (let i = 0; i < 42; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      ctx.fillStyle = i % 3 === 0 ? '#fef9c3' : i % 3 === 1 ? '#fde047' : '#f8fafc';
      for (let p = 0; p < 5; p++) {
        const a = (p * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 2.5, fy + Math.sin(a) * 2.5, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 'meadow_forest_floor_tex_v4');
  const floorRep = options?.isStoryOpenWorld ? 28 : 16;
  forestFloorTex.repeat.set(floorRep, floorRep);

  const forestFloorNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1110);
    ctx.fillStyle = '#868686';
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    for (let i = 0; i < 420; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      ctx.strokeStyle = rng() > 0.45 ? '#cbcbcb' : '#585858';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + (rng() - 0.5) * 4, gy - 4, gx + (rng() - 0.5) * 6, gy - 8);
      ctx.stroke();
    }
  }, 2.1, 'meadow_forest_floor_norm_v3');
  forestFloorNorm.repeat.set(floorRep, floorRep);

  // 1.2 Painted Botanical Foliage Textures (High-Contrast Layered Leaves + Alpha Leaf Sprig Cutout)
  const coniferBoughTex = createTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1121);
    ctx.fillStyle = '#144918';
    ctx.fillRect(0, 0, w, h);
    for (let s = 0; s < 170; s++) {
      const cx0 = rng() * w;
      const cy0 = rng() * h;
      const baseAngle = rng() * Math.PI * 2;
      const darkSpray = rng() < 0.42;
      for (let n = -4; n <= 4; n++) {
        const ang = baseAngle + n * 0.22;
        const len = 10 + rng() * 14;
        ctx.strokeStyle = darkSpray
          ? '#0d3612'
          : n % 2 === 0
          ? '#2c7d22'
          : '#58b832';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx0 + Math.cos(ang) * len, cy0 + Math.sin(ang) * len);
        ctx.stroke();
      }
      ctx.fillStyle = '#7be334';
      ctx.beginPath();
      ctx.arc(cx0, cy0, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 'meadow_conifer_bough_tex_v2');
  coniferBoughTex.repeat.set(2, 2);

  const coniferBoughNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1122);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let s = 0; s < 140; s++) {
      const cx0 = rng() * w;
      const cy0 = rng() * h;
      const baseAngle = rng() * Math.PI * 2;
      for (let n = -3; n <= 3; n++) {
        const ang = baseAngle + n * 0.25;
        ctx.strokeStyle = n % 2 === 0 ? '#d8d8d8' : '#444444';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx0 + Math.cos(ang) * 14, cy0 + Math.sin(ang) * 14);
        ctx.stroke();
      }
    }
  }, 2.4, 'meadow_conifer_bough_norm_v1');
  coniferBoughNorm.repeat.set(2, 2);

  const broadleafCanopyTex = createTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1123);
    ctx.fillStyle = '#184e18';
    ctx.fillRect(0, 0, w, h);

    // Rich dark interior leaf pockets + crisp sunlit sculpted leaves
    for (let i = 0; i < 270; i++) {
      const lx = rng() * w;
      const ly = rng() * h;
      const ang = rng() * Math.PI * 2;
      const sz = 9 + rng() * 10;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(ang);
      const tone = rng();
      ctx.fillStyle =
        tone < 0.30 ? '#113c12' : tone < 0.65 ? '#26781f' : tone < 0.88 ? '#49ad2b' : '#7ae032';
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.62);
      ctx.quadraticCurveTo(sz * 0.76, 0, 0, -sz * 0.78);
      ctx.quadraticCurveTo(-sz * 0.76, 0, 0, sz * 0.62);
      ctx.fill();
      // Subtle dark outline separating adjacent leaves + bright midrib
      ctx.strokeStyle = 'rgba(10, 42, 10, 0.45)';
      ctx.lineWidth = 1.0;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(163, 240, 82, 0.38)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.45);
      ctx.lineTo(0, -sz * 0.62);
      ctx.stroke();
      ctx.restore();
    }
  }, 'meadow_broadleaf_canopy_tex_v2');
  broadleafCanopyTex.repeat.set(2, 2);

  const broadleafCanopyNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1124);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) {
      const lx = rng() * w;
      const ly = rng() * h;
      const sz = 8 + rng() * 9;
      ctx.fillStyle = rng() > 0.45 ? '#cccccc' : '#525252';
      ctx.beginPath();
      ctx.ellipse(lx, ly, sz * 0.65, sz * 0.45, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 2.4, 'meadow_broadleaf_canopy_norm_v1');
  broadleafCanopyNorm.repeat.set(2, 2);

  // Alpha-cutout multi-leaf botanical sprig card for rich layered canopy silhouettes
  const leafSprigTex = createTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const drawSprigLeaf = (
      cx0: number,
      cy0: number,
      ang: number,
      len: number,
      wid: number,
      cDark: string,
      cMid: string,
      cTip: string
    ) => {
      ctx.save();
      ctx.translate(cx0, cy0);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(0, 0, 0, -len);
      grad.addColorStop(0, cDark);
      grad.addColorStop(0.55, cMid);
      grad.addColorStop(1, cTip);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid, -len * 0.25, -wid * 0.85, -len * 0.78, 0, -len);
      ctx.bezierCurveTo(wid * 0.85, -len * 0.78, wid, -len * 0.25, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 42, 10, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 245, 92, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -len * 0.82);
      ctx.stroke();
      ctx.restore();
    };

    // Fan of 7 overlapping crisp stylized leaves
    drawSprigLeaf(w * 0.5, h * 0.88, -1.05, 86, 30, '#144914', '#26781f', '#4fb32b');
    drawSprigLeaf(w * 0.5, h * 0.88, 1.05, 86, 30, '#144914', '#26781f', '#4fb32b');
    drawSprigLeaf(w * 0.5, h * 0.78, -0.62, 102, 34, '#185418', '#338f24', '#69cf30');
    drawSprigLeaf(w * 0.5, h * 0.78, 0.62, 102, 34, '#185418', '#338f24', '#69cf30');
    drawSprigLeaf(w * 0.5, h * 0.66, -0.26, 114, 36, '#1f661d', '#44a62a', '#7fe636');
    drawSprigLeaf(w * 0.5, h * 0.66, 0.26, 114, 36, '#1f661d', '#44a62a', '#7fe636');
    drawSprigLeaf(w * 0.5, h * 0.60, 0.0, 120, 38, '#24721f', '#52b830', '#8ef03c');
  }, 'meadow_leaf_sprig_cutout_v1');
  leafSprigTex.wrapS = THREE.ClampToEdgeWrapping;
  leafSprigTex.wrapT = THREE.ClampToEdgeWrapping;

  // Transparent-cutout pinnate palm & fern frond texture (richer, denser overlapping leaflets)
  const palmFrondTex = createTexture(256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const midX = w * 0.5;
    const stalkGrad = ctx.createLinearGradient(0, h, 0, 14);
    stalkGrad.addColorStop(0, '#3a6e1a');
    stalkGrad.addColorStop(1, '#7fd42e');
    ctx.strokeStyle = stalkGrad;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(midX, h - 4);
    ctx.lineTo(midX, 16);
    ctx.stroke();

    const pairs = 30;
    for (let i = 0; i < pairs; i++) {
      const t = i / (pairs - 1);
      const y = h - 20 - t * (h - 42);
      const envelope = Math.sin(Math.pow(t, 0.70) * Math.PI * 0.94 + 0.16);
      const leafLen = w * 0.46 * Math.max(0.22, envelope);
      const leafWidth = 13.5 * (1 - t * 0.40);
      const sweepUp = -16 - t * 14;

      for (const side of [-1, 1]) {
        const tipX = midX + side * leafLen;
        const tipY = y + sweepUp;
        const grad = ctx.createLinearGradient(midX, y, tipX, tipY);
        grad.addColorStop(0, i % 2 === 0 ? '#185414' : '#216919');
        grad.addColorStop(0.62, '#3d9926');
        grad.addColorStop(1, '#79dc32');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(midX, y + leafWidth * 0.45);
        ctx.quadraticCurveTo(
          midX + side * leafLen * 0.55,
          y + sweepUp * 0.35 - leafWidth * 0.38,
          tipX,
          tipY
        );
        ctx.quadraticCurveTo(
          midX + side * leafLen * 0.45,
          y + sweepUp * 0.55 + leafWidth * 0.78,
          midX,
          y - leafWidth * 0.40
        );
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(12, 42, 10, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(176, 240, 82, 0.46)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(midX + side * 3, y);
        ctx.quadraticCurveTo(
          midX + side * leafLen * 0.5,
          y + sweepUp * 0.45,
          tipX - side * 4,
          tipY + 1
        );
        ctx.stroke();
      }
    }
  }, 'meadow_palm_frond_cutout_v2');
  palmFrondTex.wrapS = THREE.ClampToEdgeWrapping;
  palmFrondTex.wrapT = THREE.ClampToEdgeWrapping;

  // 1.3 Detailed Warm Chestnut Bark Textures & Normal Relief
  const cycadBarkTex = createTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#3f2414';
    ctx.fillRect(0, 0, w, h);
    const rowsCount = 28;
    const colsCount = 8;
    const rhW = w / colsCount;
    const rhH = h / rowsCount;
    for (let r = 0; r < rowsCount; r++) {
      const offsetX = (r % 2) * (rhW / 2);
      for (let c = -1; c <= colsCount; c++) {
        const x = c * rhW + offsetX;
        const y = r * rhH;
        ctx.beginPath();
        ctx.moveTo(x + rhW / 2, y + 1);
        ctx.lineTo(x + rhW - 1, y + rhH / 2);
        ctx.lineTo(x + rhW / 2, y + rhH - 1);
        ctx.lineTo(x + 1, y + rhH / 2);
        ctx.closePath();
        ctx.fillStyle = (r + c) % 3 === 0 ? '#694024' : (r + c) % 2 === 0 ? '#54321c' : '#432715';
        ctx.fill();
        ctx.strokeStyle = '#1f0f06';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(204, 158, 110, 0.25)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x + 3, y + rhH / 2);
        ctx.lineTo(x + rhW / 2, y + 3);
        ctx.lineTo(x + rhW - 3, y + rhH / 2);
        ctx.stroke();
      }
    }
  }, 'meadow_cycad_bark_tex_v3');
  cycadBarkTex.repeat.set(2, 3);

  const giantBarkTex = createTexture(256, 512, (ctx, w, h) => {
    const rng = makeRng(1125);
    ctx.fillStyle = '#52301b';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 9) {
      ctx.strokeStyle = x % 18 === 0 ? '#2b160a' : '#724426';
      ctx.lineWidth = x % 18 === 0 ? 3.4 : 2.4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 28) {
        ctx.lineTo(x + Math.sin(y * 0.05 + x * 0.3) * 3.8, y);
      }
      ctx.stroke();
    }
    for (let k = 0; k < 14; k++) {
      ctx.strokeStyle = '#241208';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(rng() * w, rng() * h * 0.85, 5 + rng() * 5, 10 + rng() * 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const mossGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
    mossGrad.addColorStop(0, 'rgba(54, 128, 30, 0.0)');
    mossGrad.addColorStop(1, 'rgba(54, 128, 30, 0.72)');
    ctx.fillStyle = mossGrad;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }, 'meadow_giant_bark_tex_v3');
  giantBarkTex.repeat.set(2, 2);

  const giantBarkNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 4;
    for (let x = 0; x < w; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      for (let y = 0; y <= h; y += 28) {
        ctx.lineTo(x + Math.sin(y * 0.06 + x * 0.3) * 3.8, y);
      }
      ctx.stroke();
    }
  }, 2.6, 'meadow_giant_bark_norm_v2');
  giantBarkNorm.repeat.set(2, 2);

  const treeFernTrunkTex = createTexture(128, 256, (ctx, w, h) => {
    const rng = makeRng(1126);
    ctx.fillStyle = '#3f2213';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#62381e';
    for (let i = 0; i < 850; i++) {
      ctx.fillRect(rng() * w, rng() * h, 2, 5);
    }
    ctx.fillStyle = '#3c8524';
    for (let i = 0; i < 420; i++) {
      ctx.fillRect(rng() * w, rng() * h, 2.5, 2.5);
    }
  }, 'meadow_fern_trunk_tex_v3');
  treeFernTrunkTex.repeat.set(1, 3);

  // 1.4 Stratified Cool-Slate Mossy Boulders, Golden Sand Mounds & Sculpted Ivory Fossils
  const mossyRockTex = createTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1127);
    ctx.fillStyle = '#516176';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = (y / 16) % 2 === 0 ? 'rgba(38, 49, 64, 0.56)' : 'rgba(136, 152, 174, 0.38)';
      ctx.fillRect(0, y, w, 10);
    }
    ctx.strokeStyle = 'rgba(20, 29, 41, 0.72)';
    ctx.lineWidth = 1.8;
    for (let c = 0; c < 20; c++) {
      const cx0 = rng() * w;
      const cy0 = rng() * h;
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx0 + (rng() - 0.5) * 48, cy0 + (rng() - 0.5) * 28);
      ctx.stroke();
    }
    for (let i = 0; i < 55; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(122, 206, 40, 0.38)' : 'rgba(54, 132, 28, 0.56)';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, 4 + rng() * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 'meadow_mossy_rock_tex_v3');

  const mossyRockNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1128);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 18) {
      ctx.fillStyle = (y / 18) % 2 === 0 ? '#aeaeae' : '#525252';
      ctx.fillRect(0, y, w, 9);
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = rng() > 0.5 ? '#cacaca' : '#3c3c3c';
      ctx.fillRect(rng() * w, rng() * h, 7, 5);
    }
  }, 2.6, 'meadow_mossy_rock_norm_v2');

  const fossilBoneTex = createTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1129);
    ctx.fillStyle = '#ede3cc';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rng() > 0.45 ? '#cbb996' : '#f7f2e6';
      ctx.fillRect(rng() * w, rng() * h, 2.5, 3.5);
    }
    ctx.strokeStyle = '#9c8663';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 14; c++) {
      const fx = rng() * w;
      const fy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + (rng() - 0.5) * 36, fy + (rng() - 0.5) * 36);
      ctx.stroke();
    }
  }, 'meadow_fossil_bone_tex_v3');

  const sandstoneSlabTex = createTexture(256, 256, (ctx, w, h) => {
    const rng = makeRng(1130);
    // Warm golden-ochre excavation sand bed matching reference
    ctx.fillStyle = '#c89b52';
    ctx.fillRect(0, 0, w, h);
    // Concentric sedimentary contour ripples
    ctx.strokeStyle = 'rgba(136, 94, 34, 0.36)';
    ctx.lineWidth = 2.2;
    for (let r = 20; r < 150; r += 18) {
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.5, r * 0.95, r * 0.72, 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 520; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(130, 92, 38, 0.42)' : 'rgba(232, 198, 132, 0.34)';
      ctx.fillRect(rng() * w, rng() * h, 3.5, 2.5);
    }
  }, 'meadow_sandstone_slab_tex_v2');

  // Soft Ground Contact Shadow radial sprite texture
  const contactShadowTex = createTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0.0, 'rgba(6, 26, 8, 0.72)');
    grad.addColorStop(0.42, 'rgba(8, 32, 10, 0.45)');
    grad.addColorStop(0.76, 'rgba(10, 36, 12, 0.16)');
    grad.addColorStop(1.0, 'rgba(10, 36, 12, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'meadow_contact_shadow_v1');

  // 1.5 Warm Primeval Forest Canopy Sky Backdrop
  const meadowSkyTex = createTexture(512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0f361c');
    grad.addColorStop(0.55, '#1c592c');
    grad.addColorStop(0.88, '#2d7a3c');
    grad.addColorStop(1, '#1c4d21');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(186, 240, 100, 0.08)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(w * (0.08 + i * 0.16), 0);
      ctx.lineTo(w * (0.16 + i * 0.16), 0);
      ctx.lineTo(w * (0.28 + i * 0.16), h);
      ctx.lineTo(w * (0.14 + i * 0.16), h);
      ctx.closePath();
      ctx.fill();
    }
  }, 'meadow_sky_backdrop_grad_v3');

  // -------------------------------------------------------------------------
  // 2. TERRAIN & BACKDROP (NO SOUTH PATH/TRAIL)
  // -------------------------------------------------------------------------
  const terrainGeom = new THREE.PlaneGeometry(cols + 92, rows + 92, 2, 2);
  const terrainMat = createStylizedMaterial('matte', {
    map: forestFloorTex,
    normalMap: forestFloorNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xffffff,
    roughness: 0.90,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(terrainGeom, terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.set(centerX, -0.05, centerZ);
  terrain.receiveShadow = true;
  terrain.castShadow = false;
  group.add(terrain);

  const skyGeom = new THREE.PlaneGeometry(cols + 120, 44);
  const skyMat = new THREE.MeshBasicMaterial({ map: meadowSkyTex });
  const skyBackdrop = new THREE.Mesh(skyGeom, skyMat);
  skyBackdrop.position.set(centerX, 17, -28);
  group.add(skyBackdrop);

  // -------------------------------------------------------------------------
  // 3. SHARED SCENERY MATERIALS
  // -------------------------------------------------------------------------
  const coniferBoughMat = createStylizedMaterial('foliage', {
    map: coniferBoughTex,
    normalMap: coniferBoughNorm,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0,
  });
  disposableMaterials.push(coniferBoughMat);

  const broadleafMat = createStylizedMaterial('foliage', {
    map: broadleafCanopyTex,
    normalMap: broadleafCanopyNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.0,
  });
  disposableMaterials.push(broadleafMat);

  const leafSprigMat = createStylizedMaterial('foliage', {
    map: leafSprigTex,
    color: 0xffffff,
    vertexColors: true,
    alphaTest: 0.44,
    side: THREE.DoubleSide,
    roughness: 0.66,
    metalness: 0.0,
  });
  disposableMaterials.push(leafSprigMat);

  const frondMat = createStylizedMaterial('foliage', {
    map: palmFrondTex,
    color: 0xffffff,
    vertexColors: true,
    alphaTest: 0.40,
    side: THREE.DoubleSide,
    roughness: 0.64,
    metalness: 0.0,
  });
  disposableMaterials.push(frondMat);

  const foliageTintHexes = [0xffffff, 0xe8f7c4, 0xc8ee8c];
  const tintedGeomCache = new Map<string, THREE.BufferGeometry>();
  const getTintedFoliageGeom = (src: THREE.BufferGeometry, tintIdx: number): THREE.BufferGeometry => {
    const idx = ((tintIdx % foliageTintHexes.length) + foliageTintHexes.length) % foliageTintHexes.length;
    const key = `${src.uuid}_${idx}`;
    const existing = tintedGeomCache.get(key);
    if (existing) return existing;
    const g = src.clone();
    const pos = g.attributes.position as THREE.BufferAttribute;
    const tint = new THREE.Color(foliageTintHexes[idx]);
    const existingCol = g.attributes.color as THREE.BufferAttribute | undefined;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      if (existingCol) {
        colors[i * 3] = existingCol.getX(i) * tint.r;
        colors[i * 3 + 1] = existingCol.getY(i) * tint.g;
        colors[i * 3 + 2] = existingCol.getZ(i) * tint.b;
      } else {
        colors[i * 3] = tint.r;
        colors[i * 3 + 1] = tint.g;
        colors[i * 3 + 2] = tint.b;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    customGeoms.push(g);
    tintedGeomCache.set(key, g);
    return g;
  };

  const trunkMat = createStylizedMaterial('matte', {
    map: giantBarkTex,
    normalMap: giantBarkNorm,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.88,
    metalness: 0.0,
  });
  const cycadTrunkMat = createStylizedMaterial('matte', {
    map: cycadBarkTex,
    normalMap: giantBarkNorm,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.86,
    metalness: 0.0,
  });
  const treeFernTrunkMat = createStylizedMaterial('matte', {
    map: treeFernTrunkTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const cycadConeMat = createStylizedMaterial('matte', {
    color: 0xd97706,
    roughness: 0.56,
    metalness: 0.05,
  });
  const boulderMat = createStylizedMaterial('matte', {
    map: mossyRockTex,
    normalMap: mossyRockNorm,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.86,
    metalness: 0.04,
  });
  const fossilMat = createStylizedMaterial('matte', {
    map: fossilBoneTex,
    color: 0xf4ecd8,
    roughness: 0.56,
    metalness: 0.02,
  });
  const slabMat = createStylizedMaterial('matte', {
    map: sandstoneSlabTex,
    normalMap: mossyRockNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.90,
    metalness: 0.0,
  });
  const ammoniteMat = createStylizedMaterial('matte', {
    map: fossilBoneTex,
    color: 0xd4ba8a,
    roughness: 0.56,
    metalness: 0.05,
  });
  disposableMaterials.push(
    trunkMat,
    cycadTrunkMat,
    treeFernTrunkMat,
    cycadConeMat,
    boulderMat,
    fossilMat,
    slabMat,
    ammoniteMat
  );

  // -------------------------------------------------------------------------
  // 4. CUSTOM SCULPTED FOLIAGE, ROCK & PREHISTORIC TREE BUILDERS
  // -------------------------------------------------------------------------

  // Curved V-ribbed 3D frond geometry (pivot at base stem = (0,0,0), arching out +Z)
  const createArchedFrondGeom = (length: number, width: number, archHeight: number, droop: number) => {
    const segZ = 8;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iz = 0; iz <= segZ; iz++) {
      const t = iz / segZ;
      const z = t * length;
      const y = Math.sin(t * Math.PI * 0.78) * archHeight - Math.pow(t, 2.2) * droop;
      const halfW = width * 0.5 * (0.35 + 0.65 * Math.sin(Math.pow(t, 0.75) * Math.PI * 0.92 + 0.1));
      const v = t; // 0 = stem base -> 1 = frond tip

      // 3 vertices across width for crisp V-fold midrib profile
      positions.push(-halfW, y - halfW * 0.14, z);
      uvs.push(0, v);

      positions.push(0, y, z);
      uvs.push(0.5, v);

      positions.push(halfW, y - halfW * 0.14, z);
      uvs.push(1, v);
    }

    for (let iz = 0; iz < segZ; iz++) {
      const r0 = iz * 3;
      const r1 = (iz + 1) * 3;
      indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
      indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    customGeoms.push(geom);
    return geom;
  };

  // Sculpted organic rounded canopy cluster with baked height ambient occlusion
  const createBoughPadGeom = (radius: number, thickness: number, seed: number) => {
    const raw = new THREE.IcosahedronGeometry(radius, 1);
    const geom = raw.index ? raw.toNonIndexed() : raw;
    if (geom !== raw) raw.dispose();
    const pos = geom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const bump = 1 + 0.14 * Math.sin(ang * 5 + seed) + 0.08 * Math.cos(vy * 3.5 + seed * 1.3);
      const flatY = vy > 0 ? vy * (thickness / radius) * 0.98 : vy * (thickness / radius) * 0.46;
      pos.setXYZ(i, vx * bump, flatY, vz * bump);
      if (flatY < minY) minY = flatY;
      if (flatY > maxY) maxY = flatY;
    }
    const spanY = Math.max(0.001, maxY - minY);
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) - minY) / spanY;
      // Rich dark forest underside AO (0.42) up to bright sunlit crown top (1.08)
      const ao = 0.42 + Math.pow(t, 0.85) * 0.66;
      colors[i * 3] = Math.min(1.0, ao * 0.96);
      colors[i * 3 + 1] = Math.min(1.05, ao * 1.04);
      colors[i * 3 + 2] = Math.min(1.0, ao * 0.90);
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    customGeoms.push(geom);
    return geom;
  };

  // Multi-angle crisp leaf-sprig crown cap geometry (adds individually legible leaves around canopy lobes)
  const createLeafSprigCrownGeom = (radius: number, sprigCount = 10, seed = 1.0) => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < sprigCount; i++) {
      const phi = (i * 2.39996 + seed) % (Math.PI * 2);
      const elev = 0.18 + ((i + 0.5) / sprigCount) * 0.72;
      const rRing = radius * Math.cos(elev * 1.1);
      const yRing = radius * 0.55 * Math.sin(elev * 1.15);
      const sprigSz = radius * (0.68 + ((i * 7) % 3) * 0.11);

      const card = new THREE.PlaneGeometry(sprigSz, sprigSz);
      card.translate(0, sprigSz * 0.25, 0);
      card.rotateX(-0.55 + (i % 3) * 0.22);
      card.rotateZ(((i % 2) * 2 - 1) * 0.18);
      card.rotateY(phi);
      card.translate(Math.cos(phi) * rRing * 0.72, yRing, Math.sin(phi) * rRing * 0.72);

      const g = card.index ? card.toNonIndexed() : card;
      if (g !== card) card.dispose();
      const pos = g.attributes.position as THREE.BufferAttribute;
      const cols = new Float32Array(pos.count * 3);
      const shade = 0.65 + elev * 0.42;
      for (let v = 0; v < pos.count; v++) {
        cols[v * 3] = Math.min(1.0, shade * 0.95);
        cols[v * 3 + 1] = Math.min(1.05, shade * 1.04);
        cols[v * 3 + 2] = Math.min(1.0, shade * 0.88);
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      parts.push(g);
    }
    const merged = BufferGeometryUtils.mergeGeometries(parts, false)!;
    parts.forEach((p) => p.dispose());
    merged.computeVertexNormals();
    customGeoms.push(merged);
    return merged;
  };

  // Sculpted stratified irregular boulder geometry
  const createStratifiedRockGeom = (radius: number, seed: number) => {
    const geom = new THREE.IcosahedronGeometry(radius, 1);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);
      const n1 = Math.sin(vx * 3.1 + seed) * Math.cos(vz * 2.7 - seed);
      const n2 = Math.sin((vx + vz) * 4.5 + seed * 1.7);
      // Horizontal sedimentary strata shelves + angular flattening on bottom
      const strata = Math.sin(vy * 6.5 + seed) * 0.08;
      const factor = 1.0 + n1 * 0.22 + n2 * 0.10 + strata;
      vx *= factor * 1.15;
      vz *= factor * 1.08;
      vy = vy < 0 ? vy * 0.58 : vy * (0.82 + n1 * 0.18);
      pos.setXYZ(i, vx, vy, vz);
    }
    geom.computeVertexNormals();
    customGeoms.push(geom);
    return geom;
  };

  const sharedFrondLarge = createArchedFrondGeom(2.05, 1.06, 0.56, 0.78);
  const sharedFrondMedium = createArchedFrondGeom(1.48, 0.82, 0.42, 0.52);
  const sharedFrondFern = createArchedFrondGeom(1.08, 0.64, 0.32, 0.36);

  const sharedAraucariaPads = [
    createBoughPadGeom(1.28, 0.68, 1.1),
    createBoughPadGeom(1.08, 0.58, 2.7),
    createBoughPadGeom(0.88, 0.48, 4.3),
  ];
  const sharedSprigCrownMedium = createLeafSprigCrownGeom(1.12, 10, 1.4);
  const sharedSprigCrownLarge = createLeafSprigCrownGeom(1.45, 12, 2.9);

  const sharedAraucariaRootGeom = new THREE.ConeGeometry(0.18, 0.85, 6);
  const sharedAraucariaLimbUnitGeom = new THREE.CylinderGeometry(0.055, 0.085, 1, 6);
  const sharedCycadSeedConeGeom = new THREE.SphereGeometry(0.18, 8, 6);
  const sharedFernCollarGeom = new THREE.ConeGeometry(0.32, 0.45, 7);
  const sharedFernStemGeom = new THREE.CylinderGeometry(0.03, 0.045, 0.36, 5);
  const sharedFernCurlGeom = new THREE.TorusGeometry(0.065, 0.024, 5, 10, Math.PI * 1.45);
  const sharedButtressGeom = new THREE.ConeGeometry(0.22, 1.05, 6);
  const sharedCalamitesUnitGeom = new THREE.CylinderGeometry(0.06, 0.10, 1, 6);
  customGeoms.push(
    sharedAraucariaRootGeom,
    sharedAraucariaLimbUnitGeom,
    sharedCycadSeedConeGeom,
    sharedFernCollarGeom,
    sharedFernStemGeom,
    sharedFernCurlGeom,
    sharedButtressGeom,
    sharedCalamitesUnitGeom
  );

  const outlineCullHalfX = cols * 0.5 + 8.5;
  const outlineCullHalfZ = rows * 0.5 + 8.5;
  const pickTrunkParent = (x: number, z: number) =>
    Math.abs(x - centerX) <= outlineCullHalfX && Math.abs(z - centerZ) <= outlineCullHalfZ
      ? outlineGroup
      : farTrunkGroup;

  // Type 1: Prehistoric Araucaria (Flared buttress roots, curved trunk, lush tiered boughs + crisp leaf sprigs)
  const buildPrehistoricAraucaria = (x: number, z: number, height: number, tintIdx: number, rotY = 0) => {
    const trunkGroup = new THREE.Group();
    trunkGroup.position.set(x, 0, z);
    trunkGroup.rotation.y = rotY;

    const leavesGroup = new THREE.Group();
    leavesGroup.position.set(x, 0, z);
    leavesGroup.rotation.y = rotY;

    const lathePts = [
      new THREE.Vector2(0.46, 0),
      new THREE.Vector2(0.32, height * 0.08),
      new THREE.Vector2(0.24, height * 0.35),
      new THREE.Vector2(0.18, height * 0.68),
      new THREE.Vector2(0.10, height * 0.94),
      new THREE.Vector2(0.02, height),
    ];
    const trunkGeom = new THREE.LatheGeometry(lathePts, 8);
    customGeoms.push(trunkGeom);
    const trunkMesh = new THREE.Mesh(trunkGeom, trunkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    trunkGroup.add(trunkMesh);

    for (let r = 0; r < 4; r++) {
      const ra = (r * Math.PI) / 2 + 0.4;
      const rootMesh = new THREE.Mesh(sharedAraucariaRootGeom, trunkMat);
      rootMesh.position.set(Math.cos(ra) * 0.34, 0.22, Math.sin(ra) * 0.34);
      rootMesh.rotation.z = -Math.cos(ra) * 0.68;
      rootMesh.rotation.x = Math.sin(ra) * 0.68;
      rootMesh.castShadow = true;
      trunkGroup.add(rootMesh);
    }

    const tiers = 4;
    for (let t = 0; t < tiers; t++) {
      const ty = height * (0.44 + t * 0.145);
      const armCount = t === tiers - 1 ? 3 : 5;
      const armLen = (1.15 - t * 0.22) * (height * 0.18);
      for (let a = 0; a < armCount; a++) {
        const ang = (a * Math.PI * 2) / armCount + t * 0.65;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);

        const limb = new THREE.Mesh(sharedAraucariaLimbUnitGeom, trunkMat);
        limb.scale.set(1, armLen, 1);
        limb.position.set(dx * armLen * 0.45, ty + 0.10, dz * armLen * 0.45);
        limb.rotation.z = -dx * 1.15;
        limb.rotation.x = dz * 1.15;
        limb.castShadow = true;
        trunkGroup.add(limb);

        const padScale = (1.05 - t * 0.16) * (height / 5.5);
        const padGeom = getTintedFoliageGeom(sharedAraucariaPads[t % sharedAraucariaPads.length], tintIdx);
        const pad = new THREE.Mesh(padGeom, coniferBoughMat);
        pad.position.set(dx * armLen * 0.88, ty + 0.22, dz * armLen * 0.88);
        pad.scale.setScalar(padScale);
        pad.rotation.y = ang;
        pad.castShadow = true;
        pad.receiveShadow = true;
        leavesGroup.add(pad);

        if (t >= 1) {
          const sprigs = new THREE.Mesh(sharedSprigCrownMedium, leafSprigMat);
          sprigs.position.set(dx * armLen * 0.88, ty + 0.24, dz * armLen * 0.88);
          sprigs.scale.setScalar(padScale * 0.85);
          sprigs.rotation.y = ang;
          leavesGroup.add(sprigs);
        }
      }
    }

    const crown = new THREE.Mesh(getTintedFoliageGeom(sharedAraucariaPads[0], tintIdx), coniferBoughMat);
    crown.position.set(0, height * 0.99, 0);
    crown.scale.setScalar(0.92 * (height / 5.5));
    crown.castShadow = true;
    crown.receiveShadow = true;
    leavesGroup.add(crown);

    const crownSprigs = new THREE.Mesh(sharedSprigCrownLarge, leafSprigMat);
    crownSprigs.position.set(0, height * 1.0, 0);
    crownSprigs.scale.setScalar(0.88 * (height / 5.5));
    leavesGroup.add(crownSprigs);

    pickTrunkParent(x, z).add(trunkGroup);
    foliageGroup.add(leavesGroup);
  };

  // Type 2: Giant Prehistoric Cycad Palm (Lush full frond crown so palms never look like bare brown sticks)
  const buildGiantCycadPalm = (x: number, z: number, height: number, tintIdx: number, rotY = 0) => {
    const trunkGroup = new THREE.Group();
    trunkGroup.position.set(x, 0, z);
    trunkGroup.rotation.y = rotY;

    const leavesGroup = new THREE.Group();
    leavesGroup.position.set(x, 0, z);
    leavesGroup.rotation.y = rotY;

    const h = Math.max(2.6, height * 0.62);
    const cycadPts = [
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.35, h * 0.14),
      new THREE.Vector2(0.37, h * 0.48),
      new THREE.Vector2(0.32, h * 0.82),
      new THREE.Vector2(0.25, h),
    ];
    const trunkGeom = new THREE.LatheGeometry(cycadPts, 8);
    customGeoms.push(trunkGeom);
    const trunkMesh = new THREE.Mesh(trunkGeom, cycadTrunkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    trunkGroup.add(trunkMesh);

    const seedCone = new THREE.Mesh(sharedCycadSeedConeGeom, cycadConeMat);
    seedCone.scale.set(0.85, 1.25, 0.85);
    seedCone.position.set(0, h + 0.12, 0);
    trunkGroup.add(seedCone);

    const frondLargeGeom = getTintedFoliageGeom(sharedFrondLarge, tintIdx);
    const frondMediumGeom = getTintedFoliageGeom(sharedFrondMedium, tintIdx);
    // Dense lower ring of 10 wide spreading fronds + upper whorl of 8 fuller fronds + central leaf crown
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI * 2) / 10;
      const frond = new THREE.Mesh(frondLargeGeom, frondMat);
      frond.position.set(0, h - 0.04, 0);
      frond.rotation.y = ang;
      frond.rotation.x = 0.10;
      frond.castShadow = false;
      leavesGroup.add(frond);
    }
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8 + 0.28;
      const frond = new THREE.Mesh(frondMediumGeom, frondMat);
      frond.position.set(0, h + 0.06, 0);
      frond.rotation.y = ang;
      frond.rotation.x = -0.28;
      frond.castShadow = false;
      leavesGroup.add(frond);
    }
    const crownRosette = new THREE.Mesh(sharedSprigCrownMedium, leafSprigMat);
    crownRosette.position.set(0, h + 0.18, 0);
    crownRosette.scale.setScalar(0.88);
    leavesGroup.add(crownRosette);

    pickTrunkParent(x, z).add(trunkGroup);
    foliageGroup.add(leavesGroup);
  };

  // Type 3: Giant Tree Fern (Curved fibrous S-trunk, spiral fiddleheads, sweeping pinnate crown)
  const buildPrehistoricTreeFern = (x: number, z: number, height: number, tintIdx: number, rotY = 0) => {
    const trunkGroup = new THREE.Group();
    trunkGroup.position.set(x, 0, z);
    trunkGroup.rotation.y = rotY;

    const leavesGroup = new THREE.Group();
    leavesGroup.position.set(x, 0, z);
    leavesGroup.rotation.y = rotY;

    const h = Math.max(2.4, height * 0.60);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.14, h * 0.36, 0.06),
      new THREE.Vector3(-0.08, h * 0.72, -0.04),
      new THREE.Vector3(0.05, h, 0.02),
    ]);
    const trunkGeom = new THREE.TubeGeometry(curve, 10, 0.18, 7, false);
    customGeoms.push(trunkGeom);
    const trunkMesh = new THREE.Mesh(trunkGeom, treeFernTrunkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    trunkGroup.add(trunkMesh);

    const collar = new THREE.Mesh(sharedFernCollarGeom, treeFernTrunkMat);
    collar.position.y = 0.22;
    collar.castShadow = true;
    trunkGroup.add(collar);

    for (let f = 0; f < 3; f++) {
      const fa = (f * Math.PI * 2) / 3;
      const stem = new THREE.Mesh(sharedFernStemGeom, cycadConeMat);
      stem.position.set(0.05 + Math.cos(fa) * 0.08, h + 0.14, 0.02 + Math.sin(fa) * 0.08);
      stem.rotation.z = -Math.cos(fa) * 0.22;
      trunkGroup.add(stem);

      const curl = new THREE.Mesh(sharedFernCurlGeom, cycadConeMat);
      curl.position.set(0.05 + Math.cos(fa) * 0.12, h + 0.30, 0.02 + Math.sin(fa) * 0.12);
      curl.rotation.y = fa;
      trunkGroup.add(curl);
    }

    const frondMedGeom = getTintedFoliageGeom(sharedFrondMedium, tintIdx + 1);
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI * 2) / 12;
      const frond = new THREE.Mesh(frondMedGeom, frondMat);
      frond.position.set(0.05, h - 0.02, 0.02);
      frond.rotation.y = ang;
      frond.rotation.x = i % 2 === 0 ? 0.10 : -0.18;
      frond.castShadow = false;
      leavesGroup.add(frond);
    }

    pickTrunkParent(x, z).add(trunkGroup);
    foliageGroup.add(leavesGroup);
  };

  // Type 4: Ancient Buttressed Canopy Tree (Flared roots, gnarled limbs, layered leaf-sprig crowns)
  const sharedLeafCushions = [
    createBoughPadGeom(1.42, 0.94, 0.7),
    createBoughPadGeom(1.16, 0.80, 2.2),
    createBoughPadGeom(0.98, 0.72, 3.8),
  ];

  const buildAncientGinkgoTree = (x: number, z: number, height: number, tintIdx: number, rotY = 0) => {
    const trunkGroup = new THREE.Group();
    trunkGroup.position.set(x, 0, z);
    trunkGroup.rotation.y = rotY;

    const leavesGroup = new THREE.Group();
    leavesGroup.position.set(x, 0, z);
    leavesGroup.rotation.y = rotY;

    const trunkH = height * 0.56;
    const pts = [
      new THREE.Vector2(0.56, 0),
      new THREE.Vector2(0.38, trunkH * 0.16),
      new THREE.Vector2(0.29, trunkH * 0.58),
      new THREE.Vector2(0.24, trunkH),
    ];
    const mainTrunkGeom = new THREE.LatheGeometry(pts, 8);
    customGeoms.push(mainTrunkGeom);
    const trunkMesh = new THREE.Mesh(mainTrunkGeom, trunkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    trunkGroup.add(trunkMesh);

    for (let r = 0; r < 5; r++) {
      const ra = (r * Math.PI * 2) / 5;
      const buttress = new THREE.Mesh(sharedButtressGeom, trunkMat);
      buttress.position.set(Math.cos(ra) * 0.42, 0.30, Math.sin(ra) * 0.42);
      buttress.rotation.z = -Math.cos(ra) * 0.74;
      buttress.rotation.x = Math.sin(ra) * 0.74;
      buttress.castShadow = true;
      trunkGroup.add(buttress);
    }

    const scaleFactor = height / 5.4;
    for (let b = 0; b < 4; b++) {
      const ba = (b * Math.PI) / 2 + 0.35;
      const bx = Math.cos(ba) * 0.95 * scaleFactor;
      const bz = Math.sin(ba) * 0.95 * scaleFactor;
      const by = trunkH + 1.15 * scaleFactor;

      const branchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, trunkH * 0.86, 0),
        new THREE.Vector3(bx * 0.5, trunkH + 0.55 * scaleFactor, bz * 0.5),
        new THREE.Vector3(bx, by, bz),
      ]);
      const branchGeom = new THREE.TubeGeometry(branchCurve, 5, 0.11, 5, false);
      customGeoms.push(branchGeom);
      const bMesh = new THREE.Mesh(branchGeom, trunkMat);
      bMesh.castShadow = true;
      trunkGroup.add(bMesh);

      const cScale = scaleFactor * (0.98 + (b % 2) * 0.16);
      const cushion = new THREE.Mesh(
        getTintedFoliageGeom(sharedLeafCushions[b % sharedLeafCushions.length], tintIdx),
        broadleafMat
      );
      cushion.position.set(bx * 1.08, by + 0.15, bz * 1.08);
      cushion.scale.setScalar(cScale);
      cushion.rotation.y = ba;
      cushion.castShadow = true;
      cushion.receiveShadow = true;
      leavesGroup.add(cushion);

      const sprigs = new THREE.Mesh(sharedSprigCrownMedium, leafSprigMat);
      sprigs.position.set(bx * 1.08, by + 0.18, bz * 1.08);
      sprigs.scale.setScalar(cScale * 1.02);
      sprigs.rotation.y = ba + 0.4;
      leavesGroup.add(sprigs);
    }

    const crownMain = new THREE.Mesh(getTintedFoliageGeom(sharedLeafCushions[0], tintIdx), broadleafMat);
    crownMain.position.set(0, trunkH + 1.55 * scaleFactor, 0);
    crownMain.scale.setScalar(scaleFactor * 1.22);
    crownMain.castShadow = true;
    crownMain.receiveShadow = true;
    leavesGroup.add(crownMain);

    const crownPeak = new THREE.Mesh(getTintedFoliageGeom(sharedLeafCushions[1], tintIdx + 1), broadleafMat);
    crownPeak.position.set(0.18 * scaleFactor, trunkH + 2.05 * scaleFactor, -0.15 * scaleFactor);
    crownPeak.scale.setScalar(scaleFactor * 0.92);
    crownPeak.castShadow = true;
    crownPeak.receiveShadow = true;
    leavesGroup.add(crownPeak);

    const crownSprigs = new THREE.Mesh(sharedSprigCrownLarge, leafSprigMat);
    crownSprigs.position.set(0, trunkH + 1.85 * scaleFactor, 0);
    crownSprigs.scale.setScalar(scaleFactor * 1.18);
    leavesGroup.add(crownSprigs);

    pickTrunkParent(x, z).add(trunkGroup);
    foliageGroup.add(leavesGroup);
  };

  // Ground Prehistoric Fern Rosette Geometry (7-frond lush cluster for high-density InstancedMesh)
  const createFernRosetteGeom = () => {
    const parts: THREE.BufferGeometry[] = [];
    const count = 7;
    for (let i = 0; i < count; i++) {
      const ang = (i * Math.PI * 2) / count + (i % 2) * 0.18;
      const g = sharedFrondFern.clone();
      g.rotateX(i % 2 === 0 ? -0.14 : 0.08);
      g.rotateY(ang);
      parts.push(g);
    }
    const merged = BufferGeometryUtils.mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged!;
  };

  // Sculpted Prehistoric Leafy Bush / Zamites Shrub Mound Geometry (for InstancedMesh)
  const createLeafyBushGeom = () => {
    const parts: THREE.BufferGeometry[] = [];
    const offsets = [
      { x: 0, y: 0.34, z: 0, s: 0.52 },
      { x: 0.36, y: 0.24, z: 0.18, s: 0.38 },
      { x: -0.34, y: 0.25, z: 0.22, s: 0.36 },
      { x: 0.12, y: 0.24, z: -0.34, s: 0.38 },
      { x: -0.22, y: 0.20, z: -0.26, s: 0.32 },
    ];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const pad = createBoughPadGeom(o.s, o.s * 0.78, i * 1.9 + 0.5);
      pad.translate(o.x, o.y, o.z);
      parts.push(pad);
    }
    const merged = BufferGeometryUtils.mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged!;
  };

  // Prehistoric Horsetail / Calamites Reed Clump Geometry (segmented stalks + needle whorls)
  const createHorsetailClumpGeom = () => {
    const parts: THREE.BufferGeometry[] = [];
    const stalks = [
      { x: 0, z: 0, h: 1.05, tiltX: 0.04, tiltZ: -0.05 },
      { x: 0.16, z: 0.10, h: 0.85, tiltX: 0.14, tiltZ: 0.12 },
      { x: -0.14, z: 0.12, h: 0.78, tiltX: 0.12, tiltZ: -0.15 },
      { x: 0.06, z: -0.16, h: 0.92, tiltX: -0.14, tiltZ: 0.08 },
    ];
    for (const st of stalks) {
      const stem = new THREE.CylinderGeometry(0.022, 0.04, st.h, 5);
      stem.translate(0, st.h * 0.5, 0);
      stem.rotateX(st.tiltX);
      stem.rotateZ(st.tiltZ);
      stem.translate(st.x, 0, st.z);
      parts.push(stem);

      for (let w = 0; w < 3; w++) {
        const wy = st.h * (0.42 + w * 0.24);
        const radius = (0.19 - w * 0.042) * (st.h / 1.0);
        const whorl = new THREE.ConeGeometry(radius, 0.14, 6);
        whorl.rotateX(Math.PI);
        whorl.translate(0, wy, 0);
        whorl.rotateX(st.tiltX);
        whorl.rotateZ(st.tiltZ);
        whorl.translate(st.x, 0, st.z);
        parts.push(whorl);
      }
    }
    const merged = BufferGeometryUtils.mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged!;
  };

  // Wildflower Stem & Blossom Head Geometries (3 flowers per clump)
  const createWildflowerStemGeom = () => {
    const parts: THREE.BufferGeometry[] = [];
    const offsets = [
      { x: 0, z: 0, h: 0.34, rx: 0.08, rz: -0.06 },
      { x: 0.10, z: 0.07, h: 0.27, rx: 0.18, rz: 0.15 },
      { x: -0.09, z: 0.06, h: 0.29, rx: 0.12, rz: -0.18 },
    ];
    for (const o of offsets) {
      const s = new THREE.CylinderGeometry(0.012, 0.018, o.h, 4);
      s.translate(0, o.h * 0.5, 0);
      s.rotateX(o.rx);
      s.rotateZ(o.rz);
      s.translate(o.x, 0, o.z);
      parts.push(s);
    }
    const merged = BufferGeometryUtils.mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged!;
  };

  const createWildflowerBlossomGeom = () => {
    const parts: THREE.BufferGeometry[] = [];
    const offsets = [
      { x: 0, y: 0.34, z: 0, s: 0.075 },
      { x: 0.14, y: 0.26, z: 0.11, s: 0.062 },
      { x: -0.13, y: 0.28, z: 0.09, s: 0.066 },
    ];
    for (const o of offsets) {
      const head = new THREE.DodecahedronGeometry(o.s, 0);
      head.scale(1.25, 0.62, 1.25);
      head.translate(o.x, o.y, o.z);
      parts.push(head);
    }
    const merged = BufferGeometryUtils.mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged!;
  };

  // Tall Prehistoric Calamites Tree-Reed Stand (iconic Jurassic lakeside/meadow reed grove)
  const buildCalamitesStand = (x: number, z: number, height: number, tintIdx: number, rotY = 0) => {
    const trunkGroup = new THREE.Group();
    trunkGroup.position.set(x, 0, z);
    trunkGroup.rotation.y = rotY;

    const leavesGroup = new THREE.Group();
    leavesGroup.position.set(x, 0, z);
    leavesGroup.rotation.y = rotY;

    const culmOffsets = [
      { ox: 0, oz: 0, h: height, r: 0.09 },
      { ox: 0.32, oz: 0.18, h: height * 0.82, r: 0.075 },
      { ox: -0.28, oz: 0.24, h: height * 0.74, r: 0.07 },
    ];
    for (const c of culmOffsets) {
      const stalk = new THREE.Mesh(sharedCalamitesUnitGeom, treeFernTrunkMat);
      stalk.scale.set(c.r / 0.1, c.h, c.r / 0.1);
      stalk.position.set(c.ox, c.h * 0.5, c.oz);
      trunkGroup.add(stalk);

      for (let tier = 0; tier < 4; tier++) {
        const ty = c.h * (0.45 + tier * 0.16);
        const padGeom = getTintedFoliageGeom(sharedAraucariaPads[(tier + 1) % sharedAraucariaPads.length], tintIdx);
        const pad = new THREE.Mesh(padGeom, coniferBoughMat);
        pad.position.set(c.ox, ty, c.oz);
        pad.scale.setScalar((0.52 - tier * 0.08) * (c.h / 3.2));
        pad.rotation.y = tier * 0.9;
        leavesGroup.add(pad);
      }
    }

    pickTrunkParent(x, z).add(trunkGroup);
    foliageGroup.add(leavesGroup);
  };

  // -------------------------------------------------------------------------
  // 5. SCULPTED ROCKS & PREHISTORIC FOSSILS (OUTLINE GROUP)
  // -------------------------------------------------------------------------

  // 5.1 Stratified Mossy Boulder Outcrop Cluster
  const rockGeomPresets = [
    createStratifiedRockGeom(1.0, 1.3),
    createStratifiedRockGeom(0.75, 3.9),
    createStratifiedRockGeom(0.52, 6.4),
  ];

  const buildStratifiedRockCluster = (x: number, z: number, scale: number, rotY = 0) => {
    const cluster = new THREE.Group();
    cluster.position.set(x, 0, z);
    cluster.rotation.y = rotY;
    cluster.scale.setScalar(scale);

    const mainRock = new THREE.Mesh(rockGeomPresets[0], boulderMat);
    mainRock.position.set(0, 0.42, 0);
    mainRock.castShadow = true;
    mainRock.receiveShadow = true;
    cluster.add(mainRock);

    const sideRock = new THREE.Mesh(rockGeomPresets[1], boulderMat);
    sideRock.position.set(0.88, 0.30, 0.32);
    sideRock.rotation.y = 1.1;
    sideRock.castShadow = true;
    sideRock.receiveShadow = true;
    cluster.add(sideRock);

    const smallRock = new THREE.Mesh(rockGeomPresets[2], boulderMat);
    smallRock.position.set(-0.78, 0.20, 0.48);
    smallRock.rotation.y = 2.4;
    smallRock.castShadow = true;
    smallRock.receiveShadow = true;
    cluster.add(smallRock);

    outlineGroup.add(cluster);
  };

  // 5.2 Detailed Theropod Skull Fossil (Sedimentary Rock Bed + Upper Skull + Teeth + Lower Jaw)
  const buildTheropodSkull = (x: number, y: number, z: number, scale = 1.0, rotY = 0) => {
    const skullGroup = new THREE.Group();
    skullGroup.position.set(x, y, z);
    skullGroup.rotation.y = rotY;
    skullGroup.scale.setScalar(scale);

    // Sedimentary rock matrix bed cradling the skull
    const rockBed = new THREE.Mesh(rockGeomPresets[0], slabMat);
    rockBed.scale.set(2.3, 0.35, 1.25);
    rockBed.position.set(0.1, -0.32, 0);
    skullGroup.add(rockBed);

    const craniumShape = new THREE.Shape();
    craniumShape.moveTo(0, 0.35);
    craniumShape.bezierCurveTo(0.2, 0.85, 0.6, 1.15, 1.2, 1.25);
    craniumShape.bezierCurveTo(1.6, 1.25, 2.2, 1.18, 2.6, 0.98);
    craniumShape.bezierCurveTo(3.1, 0.88, 3.7, 0.7, 4.2, 0.45);
    craniumShape.bezierCurveTo(4.5, 0.32, 4.75, 0.15, 4.65, -0.12);
    craniumShape.bezierCurveTo(4.45, -0.28, 4.05, -0.32, 3.65, -0.28);
    craniumShape.bezierCurveTo(3.0, -0.28, 2.3, -0.35, 1.7, -0.25);
    craniumShape.bezierCurveTo(1.2, -0.18, 0.7, -0.32, 0.25, -0.35);
    craniumShape.bezierCurveTo(0.05, -0.22, -0.05, 0.05, 0, 0.35);

    const orbitHole = new THREE.Path();
    orbitHole.moveTo(1.5, 0.52);
    orbitHole.bezierCurveTo(1.38, 0.82, 1.65, 0.98, 1.92, 0.98);
    orbitHole.bezierCurveTo(2.15, 0.95, 2.18, 0.7, 2.08, 0.52);
    orbitHole.bezierCurveTo(1.9, 0.42, 1.65, 0.42, 1.5, 0.52);
    craniumShape.holes.push(orbitHole);

    const antorbitalHole = new THREE.Path();
    antorbitalHole.moveTo(2.5, 0.35);
    antorbitalHole.bezierCurveTo(2.45, 0.62, 2.75, 0.72, 3.05, 0.62);
    antorbitalHole.bezierCurveTo(3.2, 0.48, 3.05, 0.25, 2.75, 0.25);
    antorbitalHole.bezierCurveTo(2.58, 0.25, 2.52, 0.28, 2.5, 0.35);
    craniumShape.holes.push(antorbitalHole);

    const craniumGeom = new THREE.ExtrudeGeometry(craniumShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.10,
      bevelSegments: 2,
    });
    craniumGeom.center();
    customGeoms.push(craniumGeom);
    const cranium = new THREE.Mesh(craniumGeom, fossilMat);
    cranium.position.set(0, 0.32, 0);
    cranium.rotation.z = -0.12;
    skullGroup.add(cranium);

    // Conical ivory theropod teeth along upper maxilla
    const toothGeom = new THREE.ConeGeometry(0.065, 0.26, 6);
    for (let t = 0; t < 7; t++) {
      const tx = 0.05 + t * 0.30;
      for (const side of [-0.26, 0.26]) {
        const tooth = new THREE.Mesh(toothGeom, fossilMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(tx, -0.06 - t * 0.03, side);
        skullGroup.add(tooth);
      }
    }

    // Half-buried lower jawbone resting beside skull
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.24, 0.56), fossilMat);
    lowerJaw.position.set(0.35, -0.18, 0.55);
    lowerJaw.rotation.set(0.18, 0.22, -0.06);
    skullGroup.add(lowerJaw);

    outlineGroup.add(skullGroup);
  };

  // 5.3 Sculpted Sauropod Spine & Sweeping Curved Ribcage
  const buildSauropodRibCage = (x: number, y: number, z: number, scale = 1.0, rotY = 0) => {
    const cage = new THREE.Group();
    cage.position.set(x, y, z);
    cage.rotation.y = rotY;
    cage.scale.setScalar(scale);

    // S-curved spinal column
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.1, 0.45, -0.18),
      new THREE.Vector3(-0.7, 0.92, 0.06),
      new THREE.Vector3(0.7, 0.98, 0.12),
      new THREE.Vector3(2.1, 0.52, -0.10),
    ]);
    const spineGeom = new THREE.TubeGeometry(spineCurve, 14, 0.16, 8, false);
    customGeoms.push(spineGeom);
    cage.add(new THREE.Mesh(spineGeom, fossilMat));

    // Articulated vertebrae discs, neural spines & sweeping paired ribs
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const pt = spineCurve.getPoint(t);
      const neuralSpine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.12), fossilMat);
      neuralSpine.position.set(pt.x, pt.y + 0.22, pt.z);
      neuralSpine.rotation.z = -0.15;
      cage.add(neuralSpine);

      const archFactor = 1.0 - Math.abs(t - 0.5) * 0.65;
      for (const side of [-1, 1]) {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pt.x, pt.y, pt.z),
          new THREE.Vector3(pt.x + 0.08, pt.y - 0.15, pt.z + side * 0.95 * archFactor),
          new THREE.Vector3(pt.x + 0.12, 0.04, pt.z + side * 1.15 * archFactor),
        ]);
        const ribGeom = new THREE.TubeGeometry(ribCurve, 8, 0.075, 6, false);
        customGeoms.push(ribGeom);
        cage.add(new THREE.Mesh(ribGeom, fossilMat));
      }
    }
    outlineGroup.add(cage);
  };

  // 5.4 Giant Coiled Spiral Ammonite Fossil Embedded in Limestone Slab
  const buildAmmoniteFossilSlab = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const fg = new THREE.Group();
    fg.position.set(x, 0, z);
    fg.rotation.y = rotY;
    fg.scale.setScalar(scale);

    const slab = new THREE.Mesh(rockGeomPresets[0], slabMat);
    slab.scale.set(1.35, 0.38, 1.15);
    slab.position.set(0, 0.14, 0);
    slab.rotation.x = 0.28;
    fg.add(slab);

    // Coiled ammonite shell rings (2.2 spiral turns)
    const spiralPts: THREE.Vector3[] = [];
    const turns = 2.2;
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const theta = t * turns * Math.PI * 2;
      const r = 0.08 + t * 0.52;
      spiralPts.push(new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, 0));
    }
    const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);
    const spiralGeom = new THREE.TubeGeometry(spiralCurve, 32, 0.11, 8, false);
    customGeoms.push(spiralGeom);

    const shellHolder = new THREE.Group();
    shellHolder.position.set(0, 0.42, 0.05);
    shellHolder.rotation.x = -Math.PI * 0.34;
    shellHolder.add(new THREE.Mesh(spiralGeom, ammoniteMat));

    // Outer ribbed chamber collar rings
    for (let r = 0; r < 10; r++) {
      const t = 0.25 + (r / 10) * 0.72;
      const pt = spiralCurve.getPoint(t);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 6, 10), fossilMat);
      rib.position.copy(pt);
      rib.rotation.y = Math.PI / 2;
      rib.rotation.x = t * turns * Math.PI * 2;
      shellHolder.add(rib);
    }

    fg.add(shellHolder);
    outlineGroup.add(fg);
  };

  // 5.5 Dinosaur Footprint Stone Slab with 3-Toed Track Impression
  const buildDinoFootprintSlab = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const fg = new THREE.Group();
    fg.position.set(x, 0, z);
    fg.rotation.y = rotY;
    fg.scale.setScalar(scale);

    const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.98, 0.24, 7), slabMat);
    slab.position.y = 0.10;
    slab.scale.set(1.15, 1, 0.92);
    fg.add(slab);

    // Raised sedimentary track rim + 3 sculpted fossil toe impressions
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.06, 8), ammoniteMat);
    pad.position.set(0, 0.22, 0.18);
    fg.add(pad);

    for (const ang of [-0.46, 0, 0.46]) {
      const toe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.46), ammoniteMat);
      toe.position.set(Math.sin(ang) * 0.26, 0.22, 0.02 - Math.cos(ang) * 0.24);
      toe.rotation.y = -ang;
      fg.add(toe);
    }

    outlineGroup.add(fg);
  };

  // 5.6 Fallen Hollow Mossy Petrified Log
  const buildPetrifiedLog = (x: number, z: number, length: number, rotY = 0) => {
    const lg = new THREE.Group();
    lg.position.set(x, 0.24, z);
    lg.rotation.y = rotY;

    const outerLog = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, length, 9), trunkMat);
    outerLog.rotation.z = Math.PI / 2;
    lg.add(outerLog);

    const mossGeom = new THREE.BoxGeometry(length * 0.72, 0.14, 0.36);
    customGeoms.push(mossGeom);
    const mossCap = new THREE.Mesh(getTintedFoliageGeom(mossGeom, 1), coniferBoughMat);
    mossCap.position.set(0, 0.30, 0);
    lg.add(mossCap);

    outlineGroup.add(lg);
  };

  // 5.7 Full Articulated Theropod Dinosaur Skeleton (T-Rex / Allosaurus)
  const buildFullTheropodSkeleton = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const sk = new THREE.Group();
    sk.position.set(x, 0, z);
    sk.rotation.y = rotY;
    sk.scale.setScalar(scale);

    // Sandstone excavation plinth beneath feet
    const mound = new THREE.Mesh(rockGeomPresets[0], slabMat);
    mound.scale.set(2.4, 0.24, 1.35);
    mound.position.set(0.1, 0.06, 0);
    sk.add(mound);

    // S-curved full spine from tail tip (-2.1) -> pelvis (-0.45) -> ribcage (0.45) -> neck (1.35)
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.15, 1.38, 0.14),
      new THREE.Vector3(-1.30, 1.30, -0.05),
      new THREE.Vector3(-0.45, 1.42, 0),
      new THREE.Vector3(0.45, 1.62, 0),
      new THREE.Vector3(1.12, 1.92, 0),
      new THREE.Vector3(1.52, 2.26, 0),
    ]);
    const spineGeom = new THREE.TubeGeometry(spineCurve, 22, 0.085, 7, false);
    customGeoms.push(spineGeom);
    sk.add(new THREE.Mesh(spineGeom, fossilMat));

    // Vertebrae discs & neural spines along full spine
    for (let i = 1; i <= 15; i++) {
      const t = i / 16;
      const pt = spineCurve.getPoint(t);
      const vDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 7), fossilMat);
      vDisc.rotation.z = Math.PI / 2;
      vDisc.position.copy(pt);
      sk.add(vDisc);

      const nSpine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22 - t * 0.06, 0.05), fossilMat);
      nSpine.position.set(pt.x, pt.y + 0.12, pt.z);
      sk.add(nSpine);
    }

    // Sweeping dorsal ribcage (7 pairs)
    for (let r = 0; r < 7; r++) {
      const t = 0.48 + (r / 6) * 0.26;
      const pt = spineCurve.getPoint(t);
      const ribSize = 0.44 + Math.sin(((r + 0.5) / 7) * Math.PI) * 0.24;
      for (const side of [-1, 1]) {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pt.x, pt.y, pt.z),
          new THREE.Vector3(pt.x + 0.04, pt.y - ribSize * 0.45, pt.z + side * ribSize * 0.72),
          new THREE.Vector3(pt.x + 0.08, pt.y - ribSize * 1.15, pt.z + side * ribSize * 0.25),
        ]);
        const ribGeom = new THREE.TubeGeometry(ribCurve, 7, 0.036, 5, false);
        customGeoms.push(ribGeom);
        sk.add(new THREE.Mesh(ribGeom, fossilMat));
      }
    }

    // Pelvic ilium hip blades
    for (const side of [-0.22, 0.22]) {
      const ilium = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.08), fossilMat);
      ilium.position.set(-0.38, 1.44, side);
      ilium.rotation.z = 0.12;
      sk.add(ilium);
    }

    // Powerful articulated bipedal hind legs (femur -> tibia -> ankle -> 3-toed clawed feet)
    for (const side of [-1, 1]) {
      const hip = new THREE.Vector3(-0.35, 1.38, side * 0.26);
      const knee = new THREE.Vector3(-0.08, 0.86, side * 0.28);
      const ankle = new THREE.Vector3(-0.32, 0.44, side * 0.26);
      const foot = new THREE.Vector3(-0.08, 0.16, side * 0.26);

      const legCurve = new THREE.CatmullRomCurve3([hip, knee, ankle, foot]);
      const legGeom = new THREE.TubeGeometry(legCurve, 12, 0.075, 6, false);
      customGeoms.push(legGeom);
      sk.add(new THREE.Mesh(legGeom, fossilMat));

      for (const toeAng of [-0.36, 0, 0.36]) {
        const toe = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 5), fossilMat);
        toe.rotation.z = -Math.PI / 2;
        toe.rotation.y = toeAng;
        toe.position.set(foot.x + Math.cos(toeAng) * 0.16, 0.14, foot.z - Math.sin(toeAng) * 0.16);
        sk.add(toe);
      }
    }

    // Short 2-fingered clawed forelimbs
    for (const side of [-1, 1]) {
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.88, 1.48, side * 0.24),
        new THREE.Vector3(1.06, 1.18, side * 0.28),
        new THREE.Vector3(1.26, 1.06, side * 0.24),
      ]);
      const armGeom = new THREE.TubeGeometry(armCurve, 6, 0.04, 5, false);
      customGeoms.push(armGeom);
      sk.add(new THREE.Mesh(armGeom, fossilMat));
    }

    // Large sculpted Theropod Skull + open toothed lower jaw
    const skullHolder = new THREE.Group();
    skullHolder.position.set(1.62, 2.34, 0);
    skullHolder.rotation.z = -0.18;

    const headShape = new THREE.Shape();
    headShape.moveTo(0, 0.16);
    headShape.bezierCurveTo(0.18, 0.42, 0.55, 0.48, 0.92, 0.34);
    headShape.lineTo(1.28, 0.18);
    headShape.bezierCurveTo(1.36, 0.06, 1.28, -0.06, 1.12, -0.08);
    headShape.lineTo(0.12, -0.10);
    headShape.closePath();

    const eyeHole = new THREE.Path();
    eyeHole.absellipse(0.32, 0.18, 0.11, 0.09, 0, Math.PI * 2, false, 0);
    headShape.holes.push(eyeHole);
    const snoutHole = new THREE.Path();
    snoutHole.absellipse(0.68, 0.14, 0.14, 0.08, 0, Math.PI * 2, false, 0);
    headShape.holes.push(snoutHole);

    const skullGeom = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.32,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    skullGeom.translate(-0.15, 0, -0.16);
    customGeoms.push(skullGeom);
    skullHolder.add(new THREE.Mesh(skullGeom, fossilMat));

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.11, 0.26), fossilMat);
    jaw.position.set(0.45, -0.22, 0);
    jaw.rotation.z = -0.22;
    skullHolder.add(jaw);

    const fToothGeom = new THREE.ConeGeometry(0.025, 0.11, 5);
    for (let t = 0; t < 6; t++) {
      for (const s of [-0.10, 0.10]) {
        const tooth = new THREE.Mesh(fToothGeom, fossilMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(0.28 + t * 0.14, -0.10, s);
        skullHolder.add(tooth);
      }
    }
    sk.add(skullHolder);

    outlineGroup.add(sk);
  };

  // 5.8 Towering Long-Necked Sauropod Skeleton (Brachiosaurus / Diplodocus)
  const buildFullSauropodSkeleton = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const sk = new THREE.Group();
    sk.position.set(x, 0, z);
    sk.rotation.y = rotY;
    sk.scale.setScalar(scale);

    const mound = new THREE.Mesh(rockGeomPresets[0], slabMat);
    mound.scale.set(2.8, 0.24, 1.45);
    mound.position.set(0, 0.06, 0);
    sk.add(mound);

    // Sweeping tail -> high hip -> barrel dorsal -> tall S-curved neck
    const fullSpine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.65, 0.65, 0.25),
      new THREE.Vector3(-1.55, 1.25, -0.05),
      new THREE.Vector3(-0.55, 1.72, 0),
      new THREE.Vector3(0.55, 2.02, 0),
      new THREE.Vector3(1.25, 2.58, 0),
      new THREE.Vector3(1.78, 3.35, 0),
      new THREE.Vector3(2.25, 3.68, 0),
    ]);
    const spineGeom = new THREE.TubeGeometry(fullSpine, 28, 0.095, 7, false);
    customGeoms.push(spineGeom);
    sk.add(new THREE.Mesh(spineGeom, fossilMat));

    // Distinct vertebrae discs & neural ridges
    for (let i = 1; i <= 18; i++) {
      const t = i / 19;
      const pt = fullSpine.getPoint(t);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 7), fossilMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.copy(pt);
      sk.add(disc);
      if (t > 0.22 && t < 0.85) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.05), fossilMat);
        sp.position.set(pt.x, pt.y + 0.14, pt.z);
        sk.add(sp);
      }
    }

    // Massive barrel ribcage (8 pairs)
    for (let r = 0; r < 8; r++) {
      const t = 0.34 + (r / 7) * 0.24;
      const pt = fullSpine.getPoint(t);
      const span = 0.52 + Math.sin(((r + 0.5) / 8) * Math.PI) * 0.36;
      for (const side of [-1, 1]) {
        const ribCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pt.x, pt.y, pt.z),
          new THREE.Vector3(pt.x + 0.04, pt.y - span * 0.45, pt.z + side * span * 0.78),
          new THREE.Vector3(pt.x + 0.06, pt.y - span * 1.18, pt.z + side * span * 0.26),
        ]);
        const ribGeom = new THREE.TubeGeometry(ribCurve, 7, 0.04, 5, false);
        customGeoms.push(ribGeom);
        sk.add(new THREE.Mesh(ribGeom, fossilMat));
      }
    }

    // 4 Pillar-like Sauropod legs (front taller than rear)
    const legSpecs = [
      { top: new THREE.Vector3(0.62, 1.92, -0.32), bot: new THREE.Vector3(0.66, 0.12, -0.34) },
      { top: new THREE.Vector3(0.62, 1.92, 0.32), bot: new THREE.Vector3(0.66, 0.12, 0.34) },
      { top: new THREE.Vector3(-0.62, 1.65, -0.30), bot: new THREE.Vector3(-0.66, 0.12, -0.32) },
      { top: new THREE.Vector3(-0.62, 1.65, 0.30), bot: new THREE.Vector3(-0.66, 0.12, 0.32) },
    ];
    for (const ls of legSpecs) {
      const mid = ls.top.clone().lerp(ls.bot, 0.5);
      mid.x += 0.06;
      const lc = new THREE.CatmullRomCurve3([ls.top, mid, ls.bot]);
      const lg = new THREE.TubeGeometry(lc, 8, 0.088, 6, false);
      customGeoms.push(lg);
      sk.add(new THREE.Mesh(lg, fossilMat));

      const footPad = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.12, 7), fossilMat);
      footPad.position.copy(ls.bot);
      sk.add(footPad);
    }

    // Sauropod skull perched high at neck tip
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.30, 0.28), fossilMat);
    head.position.set(2.44, 3.64, 0);
    head.rotation.z = -0.18;
    sk.add(head);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 6), fossilMat);
    crest.position.set(2.36, 3.84, 0);
    crest.rotation.z = -0.3;
    sk.add(crest);

    outlineGroup.add(sk);
  };

  // 5.9 Horned Triceratops Skeleton (Wide Scalloped Frill, 3 Horns & Sturdy Quadruped Frame)
  const buildTriceratopsSkeleton = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const sk = new THREE.Group();
    sk.position.set(x, 0, z);
    sk.rotation.y = rotY;
    sk.scale.setScalar(scale);

    const mound = new THREE.Mesh(rockGeomPresets[0], slabMat);
    mound.scale.set(2.2, 0.24, 1.4);
    mound.position.set(0, 0.06, 0);
    sk.add(mound);

    // Wide flared bone neck frill with twin parietal fenestrae holes
    const frillShape = new THREE.Shape();
    frillShape.moveTo(0, -0.36);
    frillShape.bezierCurveTo(-0.52, -0.38, -0.68, 0.12, -0.52, 0.56);
    frillShape.bezierCurveTo(-0.24, 0.84, 0.24, 0.84, 0.52, 0.56);
    frillShape.bezierCurveTo(0.68, 0.12, 0.52, -0.38, 0, -0.36);

    for (const side of [-0.24, 0.24]) {
      const fHole = new THREE.Path();
      fHole.absellipse(side, 0.26, 0.14, 0.19, 0, Math.PI * 2, false, 0);
      frillShape.holes.push(fHole);
    }

    const frillGeom = new THREE.ExtrudeGeometry(frillShape, {
      depth: 0.10,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    customGeoms.push(frillGeom);

    const headGroup = new THREE.Group();
    headGroup.position.set(0.95, 1.18, 0);

    const frill = new THREE.Mesh(frillGeom, fossilMat);
    frill.rotation.y = Math.PI / 2;
    frill.rotation.x = -0.38;
    frill.position.set(-0.08, 0.22, 0);
    headGroup.add(frill);

    // Frill crest spikes
    const epGeom = new THREE.ConeGeometry(0.055, 0.16, 5);
    for (let e = -3; e <= 3; e++) {
      const ang = e * 0.34;
      const spike = new THREE.Mesh(epGeom, fossilMat);
      spike.position.set(-0.26, 0.45 + Math.cos(ang) * 0.46, Math.sin(ang) * 0.52);
      spike.rotation.z = 0.45;
      spike.rotation.x = ang;
      headGroup.add(spike);
    }

    // Snout + Beak
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.38, 0.44), fossilMat);
    snout.position.set(0.42, -0.06, 0);
    snout.rotation.z = -0.14;
    headGroup.add(snout);

    // Twin long forward-curving brow horns + nasal horn
    const hornGeom = new THREE.ConeGeometry(0.065, 0.72, 6);
    for (const side of [-0.18, 0.18]) {
      const horn = new THREE.Mesh(hornGeom, fossilMat);
      horn.rotation.z = -Math.PI * 0.42;
      horn.position.set(0.62, 0.24, side);
      headGroup.add(horn);
    }
    const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.28, 6), fossilMat);
    noseHorn.rotation.z = -0.25;
    noseHorn.position.set(0.80, 0.16, 0);
    headGroup.add(noseHorn);
    sk.add(headGroup);

    // Body spine, tail, barrel ribs & 4 sturdy legs
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.85, 0.48, 0.10),
      new THREE.Vector3(-1.05, 0.92, 0),
      new THREE.Vector3(-0.15, 1.15, 0),
      new THREE.Vector3(0.75, 1.12, 0),
    ]);
    const spineGeom = new THREE.TubeGeometry(spineCurve, 16, 0.085, 7, false);
    customGeoms.push(spineGeom);
    sk.add(new THREE.Mesh(spineGeom, fossilMat));

    for (let r = 0; r < 6; r++) {
      const t = 0.42 + (r / 5) * 0.40;
      const pt = spineCurve.getPoint(t);
      const span = 0.46 + Math.sin(((r + 0.5) / 6) * Math.PI) * 0.20;
      for (const side of [-1, 1]) {
        const rc = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pt.x, pt.y, 0),
          new THREE.Vector3(pt.x, pt.y - span * 0.42, side * span * 0.85),
          new THREE.Vector3(pt.x, pt.y - span * 1.05, side * span * 0.30),
        ]);
        const rg = new THREE.TubeGeometry(rc, 6, 0.036, 5, false);
        customGeoms.push(rg);
        sk.add(new THREE.Mesh(rg, fossilMat));
      }
    }

    for (const [lx, lz] of [
      [0.48, -0.32],
      [0.48, 0.32],
      [-0.58, -0.30],
      [-0.58, 0.30],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.95, 6), fossilMat);
      leg.position.set(lx, 0.56, lz);
      sk.add(leg);
    }

    outlineGroup.add(sk);
  };

  // 5.10 Plated Stegosaurus Skeleton (Twin Alternating Dorsal Plates + Spiked Tail Thagomizer)
  const buildStegosaurSkeleton = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const sk = new THREE.Group();
    sk.position.set(x, 0, z);
    sk.rotation.y = rotY;
    sk.scale.setScalar(scale);

    const mound = new THREE.Mesh(rockGeomPresets[0], slabMat);
    mound.scale.set(2.3, 0.22, 1.25);
    mound.position.set(0, 0.05, 0);
    sk.add(mound);

    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.95, 0.82, 0.08),
      new THREE.Vector3(-0.95, 1.18, 0),
      new THREE.Vector3(0.0, 1.38, 0),
      new THREE.Vector3(0.92, 1.02, 0),
      new THREE.Vector3(1.62, 0.68, 0),
    ]);
    const spineGeom = new THREE.TubeGeometry(spineCurve, 18, 0.075, 7, false);
    customGeoms.push(spineGeom);
    sk.add(new THREE.Mesh(spineGeom, fossilMat));

    // Twin alternating rows of sculpted diamond dorsal plates
    const plateShape = new THREE.Shape();
    plateShape.moveTo(-0.18, 0);
    plateShape.lineTo(-0.26, 0.34);
    plateShape.lineTo(0, 0.62);
    plateShape.lineTo(0.26, 0.34);
    plateShape.lineTo(0.18, 0);
    plateShape.closePath();

    const plateGeom = new THREE.ExtrudeGeometry(plateShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    customGeoms.push(plateGeom);

    for (let p = 0; p < 8; p++) {
      const t = 0.24 + (p / 7) * 0.56;
      const pt = spineCurve.getPoint(t);
      const plateScale = 0.55 + Math.sin(((p + 0.5) / 8) * Math.PI) * 0.65;
      const plate = new THREE.Mesh(plateGeom, fossilMat);
      plate.position.set(pt.x, pt.y + 0.04, (p % 2 === 0 ? -1 : 1) * 0.09);
      plate.scale.setScalar(plateScale);
      sk.add(plate);
    }

    // 4 Tail Thagomizer Spikes
    const spikeGeom = new THREE.ConeGeometry(0.042, 0.48, 5);
    for (let s = 0; s < 2; s++) {
      const pt = spineCurve.getPoint(0.06 + s * 0.08);
      for (const side of [-1, 1]) {
        const sp = new THREE.Mesh(spikeGeom, fossilMat);
        sp.position.set(pt.x, pt.y + 0.16, side * 0.14);
        sp.rotation.x = side * 0.85;
        sp.rotation.z = 0.35;
        sk.add(sp);
      }
    }

    // Ribs, small head & 4 limbs
    for (let r = 0; r < 6; r++) {
      const t = 0.34 + (r / 5) * 0.36;
      const pt = spineCurve.getPoint(t);
      const span = 0.42 + Math.sin(((r + 0.5) / 6) * Math.PI) * 0.18;
      for (const side of [-1, 1]) {
        const rc = new THREE.CatmullRomCurve3([
          new THREE.Vector3(pt.x, pt.y, 0),
          new THREE.Vector3(pt.x, pt.y - span * 0.45, side * span * 0.82),
          new THREE.Vector3(pt.x, pt.y - span * 1.05, side * span * 0.28),
        ]);
        const rg = new THREE.TubeGeometry(rc, 6, 0.032, 5, false);
        customGeoms.push(rg);
        sk.add(new THREE.Mesh(rg, fossilMat));
      }
    }

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.20, 0.22), fossilMat);
    head.position.set(1.82, 0.65, 0);
    head.rotation.z = -0.2;
    sk.add(head);

    for (const [lx, lz, h] of [
      [0.68, -0.26, 0.88],
      [0.68, 0.26, 0.88],
      [-0.36, -0.28, 1.15],
      [-0.36, 0.28, 1.15],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, h, 6), fossilMat);
      leg.position.set(lx, h * 0.5 + 0.08, lz);
      sk.add(leg);
    }

    outlineGroup.add(sk);
  };

  // 5.11 Fossilized Dinosaur Egg Nest (Cratered Rim + 6 Textured Oval Fossil Eggs)
  const buildDinoEggNestFossil = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const ng = new THREE.Group();
    ng.position.set(x, 0, z);
    ng.rotation.y = rotY;
    ng.scale.setScalar(scale);

    const nestRim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.24, 7, 14), slabMat);
    nestRim.rotation.x = Math.PI / 2;
    nestRim.position.y = 0.14;
    ng.add(nestRim);

    const nestBase = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 0.16, 10), slabMat);
    nestBase.position.y = 0.06;
    ng.add(nestBase);

    const eggGeom = new THREE.SphereGeometry(0.18, 9, 8);
    eggGeom.scale(0.88, 1.38, 0.88);
    customGeoms.push(eggGeom);

    const eggCoords = [
      { x: 0, z: 0, rx: 0.2, rz: 0.1 },
      { x: 0.32, z: 0.12, rx: -0.35, rz: 0.28 },
      { x: -0.30, z: 0.18, rx: 0.28, rz: -0.35 },
      { x: 0.14, z: -0.30, rx: 0.42, rz: 0.18 },
      { x: -0.22, z: -0.24, rx: -0.25, rz: -0.25 },
      { x: -0.02, z: 0.34, rx: -0.38, rz: 0.08 },
    ];
    for (const ec of eggCoords) {
      const egg = new THREE.Mesh(eggGeom, ammoniteMat);
      egg.position.set(ec.x, 0.24, ec.z);
      egg.rotation.set(ec.rx, 0, ec.rz);
      ng.add(egg);
    }

    outlineGroup.add(ng);
  };

  // 5.12 Giant Raptor Sickle Claw Fossil Embedded in Tilted Sandstone Slab
  const buildFossilClawSlab = (x: number, z: number, scale = 1.0, rotY = 0) => {
    const cg = new THREE.Group();
    cg.position.set(x, 0, z);
    cg.rotation.y = rotY;
    cg.scale.setScalar(scale);

    const slab = new THREE.Mesh(rockGeomPresets[0], slabMat);
    slab.scale.set(1.25, 0.32, 1.05);
    slab.position.set(0, 0.12, 0);
    slab.rotation.x = 0.24;
    cg.add(slab);

    const clawShape = new THREE.Shape();
    clawShape.moveTo(-0.45, 0.18);
    clawShape.bezierCurveTo(0.05, 0.44, 0.55, 0.22, 0.78, -0.32);
    clawShape.bezierCurveTo(0.45, -0.02, 0.05, 0.08, -0.38, -0.08);
    clawShape.closePath();

    const clawGeom = new THREE.ExtrudeGeometry(clawShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    clawGeom.center();
    customGeoms.push(clawGeom);

    const claw = new THREE.Mesh(clawGeom, fossilMat);
    claw.position.set(0.05, 0.36, 0);
    claw.rotation.x = -Math.PI * 0.35;
    cg.add(claw);

    // Articulated toe bone phalanx behind the claw
    const phalanx = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.46, 7), fossilMat);
    phalanx.rotation.z = Math.PI / 2;
    phalanx.rotation.y = 0.25;
    phalanx.position.set(-0.42, 0.32, 0.12);
    cg.add(phalanx);

    outlineGroup.add(cg);
  };

  // -------------------------------------------------------------------------
  // 6. PLACE FOSSILS, DINOSAUR SKELETONS, ROCKS & MASSIVE INSTANCED VEGETATION
  // -------------------------------------------------------------------------
  // Battle arena + stadium perimeter walls & corner pylons occupy:
  //   X in [-1.5, cols + 0.5], Z in [-1.5, rows + 0.5]
  // Helper guarantees zero vegetation/fossils touch or overlap the battle arena!
  const isOutsideArena = (x: number, z: number, margin: number) =>
    x < -1.5 - margin || x > cols + 0.5 + margin || z < -1.5 - margin || z > rows + 0.5 + margin;

  // Clear zones around every dinosaur skeleton and fossil so bushes, ferns & trees
  // frame around them instead of burying or hiding the bones!
  const fossilClearZones: Array<{ x: number; z: number; r: number }> = [];
  const isClearOfFossils = (x: number, z: number, extraPad = 0) => {
    for (let i = 0; i < fossilClearZones.length; i++) {
      const fz = fossilClearZones[i];
      const dx = x - fz.x;
      const dz = z - fz.z;
      const rad = fz.r + extraPad;
      if (dx * dx + dz * dz < rad * rad) return false;
    }
    return true;
  };

  // 6.A Articulated Full Dinosaur Skeletons (Hero Landmarks around West, East & North rims)
  buildFullTheropodSkeleton(-4.9, centerZ - 1.2, 0.96, 0.38);
  fossilClearZones.push({ x: -4.9, z: centerZ - 1.2, r: 2.35 });

  buildFullSauropodSkeleton(cols + 4.8, centerZ - 0.9, 0.94, -2.55);
  fossilClearZones.push({ x: cols + 4.8, z: centerZ - 0.9, r: 2.65 });

  buildTriceratopsSkeleton(-4.6, rows + 2.2, 0.88, 0.62);
  fossilClearZones.push({ x: -4.6, z: rows + 2.2, r: 2.10 });

  buildStegosaurSkeleton(cols + 4.0, rows + 2.3, 0.88, -0.58);
  fossilClearZones.push({ x: cols + 4.0, z: rows + 2.3, r: 2.15 });

  buildStegosaurSkeleton(centerX - 5.2, -3.9, 0.88, 0.16);
  fossilClearZones.push({ x: centerX - 5.2, z: -3.9, r: 2.20 });

  buildTriceratopsSkeleton(centerX + 5.2, -3.9, 0.86, -0.35);
  fossilClearZones.push({ x: centerX + 5.2, z: -3.9, r: 2.10 });

  // 6.B Hero Dinosaur Skulls, Ribcages, Egg Nests, Raptor Claws, Ammonites & Footprint Tracks
  buildTheropodSkull(centerX, 0.56, -3.35, 0.74, -0.25);
  fossilClearZones.push({ x: centerX, z: -3.35, r: 1.55 });

  buildTheropodSkull(-4.2, 0.52, 0.6, 0.68, 0.42);
  fossilClearZones.push({ x: -4.2, z: 0.6, r: 1.45 });

  buildTheropodSkull(centerX - 6.4, 0.46, rows + 3.6, 0.60, 0.48);
  fossilClearZones.push({ x: centerX - 6.4, z: rows + 3.6, r: 1.4 });

  buildTheropodSkull(centerX + 6.4, 0.46, rows + 3.6, 0.60, -2.45);
  fossilClearZones.push({ x: centerX + 6.4, z: rows + 3.6, r: 1.4 });

  buildSauropodRibCage(centerX - 3.6, 0.04, rows + 2.7, 0.98, 0.25);
  fossilClearZones.push({ x: centerX - 3.6, z: rows + 2.7, r: 1.7 });

  buildSauropodRibCage(centerX + 3.8, 0.04, rows + 2.8, 0.95, -0.28);
  fossilClearZones.push({ x: centerX + 3.8, z: rows + 2.8, r: 1.7 });

  buildSauropodRibCage(cols + 3.7, 0.04, rows - 1.4, 0.90, -0.45);
  fossilClearZones.push({ x: cols + 3.7, z: rows - 1.4, r: 1.65 });

  // Dinosaur Egg Nests & Giant Raptor Sickle Claws
  buildDinoEggNestFossil(centerX - 1.3, rows + 2.45, 0.98, 0.22);
  fossilClearZones.push({ x: centerX - 1.3, z: rows + 2.45, r: 1.15 });

  buildDinoEggNestFossil(cols + 3.1, 0.85, 1.05, -0.4);
  fossilClearZones.push({ x: cols + 3.1, z: 0.85, r: 1.2 });

  buildFossilClawSlab(centerX + 1.3, rows + 2.5, 0.98, -0.32);
  fossilClearZones.push({ x: centerX + 1.3, z: rows + 2.5, r: 1.1 });

  buildFossilClawSlab(-3.7, -1.9, 1.08, 0.48);
  fossilClearZones.push({ x: -3.7, z: -1.9, r: 1.15 });

  // Coiled Ammonite Slabs & Walking Dinosaur Footprint Trackways
  const ammoniteSpots = [
    { x: centerX - 5.4, z: rows + 2.2, s: 1.08, r: 0.25 },
    { x: centerX + 5.5, z: rows + 2.3, s: 1.02, r: -0.35 },
    { x: -3.4, z: -3.2, s: 1.15, r: 0.65 },
    { x: cols + 2.8, z: -2.9, s: 1.10, r: -0.55 },
  ];
  ammoniteSpots.forEach((am) => {
    buildAmmoniteFossilSlab(am.x, am.z, am.s, am.r);
    fossilClearZones.push({ x: am.x, z: am.z, r: 1.05 });
  });

  const footprintSpots = [
    { x: centerX - 2.3, z: rows + 3.5, s: 0.95, r: 0.32 },
    { x: centerX - 0.1, z: rows + 3.3, s: 0.95, r: 0.18 },
    { x: centerX + 2.2, z: rows + 3.5, s: 0.95, r: -0.22 },
    { x: -3.1, z: centerZ + 2.6, s: 1.0, r: 0.45 },
    { x: cols + 2.5, z: centerZ + 2.4, s: 1.0, r: -0.48 },
  ];
  footprintSpots.forEach((fp) => {
    buildDinoFootprintSlab(fp.x, fp.z, fp.s, fp.r);
    fossilClearZones.push({ x: fp.x, z: fp.z, r: 0.95 });
  });

  // Fallen Petrified Logs
  buildPetrifiedLog(centerX - 8.2, -3.1, 3.2, 0.28);
  fossilClearZones.push({ x: centerX - 8.2, z: -3.1, r: 1.5 });
  buildPetrifiedLog(cols + 3.4, centerZ + 3.8, 2.8, 1.25);
  fossilClearZones.push({ x: cols + 3.4, z: centerZ + 3.8, r: 1.4 });

  // Sculpted Stratified Rock Clusters (North, West, East & South Foreground framing)
  const rockClusters = [
    { x: centerX - 3.6, z: rows + 4.6, s: 0.95, r: 0.4 },
    { x: centerX + 3.6, z: rows + 4.7, s: 0.90, r: 2.1 },
    { x: centerX + 0.2, z: rows + 5.1, s: 0.82, r: 1.1 },
    { x: -3.4, z: rows + 4.2, s: 1.18, r: 0.8 },
    { x: cols + 2.5, z: rows + 4.0, s: 1.12, r: -0.7 },
    { x: -3.8, z: 2.4, s: 1.15, r: 1.5 },
    { x: cols + 2.9, z: 2.6, s: 1.10, r: 2.6 },
    { x: centerX - 9.4, z: -3.6, s: 1.25, r: 0.2 },
    { x: centerX + 9.4, z: -3.6, s: 1.25, r: 1.9 },
  ];
  rockClusters.forEach((rc) => {
    buildStratifiedRockCluster(rc.x, rc.z, rc.s, rc.r);
    fossilClearZones.push({ x: rc.x, z: rc.z, r: 1.1 });
  });

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  // 6.1 Dense 3D Ground Fern Rosettes (280+ ferns via 1 InstancedMesh)
  const fernRosetteGeom = createFernRosetteGeom();
  customGeoms.push(fernRosetteGeom);
  const instFernMat = createStylizedMaterial('foliage', {
    map: palmFrondTex,
    color: 0xffffff,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.56,
  });
  disposableMaterials.push(instFernMat);

  const fernSpots: Array<{ x: number; z: number; s: number; r: number }> = [];
  const fernRng = makeRng(1155);
  // Ring hugging outside the arena perimeter with safe 1.15u clearance from stadium curbs
  for (let x = -5.5; x <= cols + 4.5; x += 1.45) {
    const sx1 = x + (fernRng() - 0.5) * 0.45;
    const sz1 = rows + 1.65 + fernRng() * 1.6;
    if (isClearOfFossils(sx1, sz1, 0.15)) {
      fernSpots.push({ x: sx1, z: sz1, s: 0.65 + fernRng() * 0.42, r: fernRng() * Math.PI * 2 });
    }
    const sx2 = x + (fernRng() - 0.5) * 0.45;
    const sz2 = -2.65 - fernRng() * 1.8;
    if (isClearOfFossils(sx2, sz2, 0.15)) {
      fernSpots.push({ x: sx2, z: sz2, s: 0.78 + fernRng() * 0.50, r: fernRng() * Math.PI * 2 });
    }
  }
  for (let z = -2.2; z <= rows + 1.8; z += 1.55) {
    const wx = -2.65 - fernRng() * 1.8;
    const wz = z + (fernRng() - 0.5) * 0.45;
    if (isClearOfFossils(wx, wz, 0.15)) {
      fernSpots.push({ x: wx, z: wz, s: 0.75 + fernRng() * 0.48, r: fernRng() * Math.PI * 2 });
    }
    const ex = cols + 1.65 + fernRng() * 1.8;
    const ez = z + (fernRng() - 0.5) * 0.45;
    if (isClearOfFossils(ex, ez, 0.15)) {
      fernSpots.push({ x: ex, z: ez, s: 0.75 + fernRng() * 0.48, r: fernRng() * Math.PI * 2 });
    }
  }
  // Abundant scatter throughout the outer meadow & forest floor
  for (let i = 0; i < 240; i++) {
    const fx = -21 + fernRng() * (cols + 42);
    const fz = -17 + fernRng() * (rows + 30);
    if (!isOutsideArena(fx, fz, 1.15) || !isClearOfFossils(fx, fz, 0.25)) continue;
    fernSpots.push({
      x: fx,
      z: fz,
      s: 0.62 + fernRng() * 0.72,
      r: fernRng() * Math.PI * 2,
    });
  }

  const fernInst = new THREE.InstancedMesh(fernRosetteGeom, instFernMat, fernSpots.length);
  fernInst.name = 'meadow_3d_fern_rosettes';
  const fernPalette = [0xffffff, 0xcbe896, 0x9be04a, 0x6ec942];
  for (let i = 0; i < fernSpots.length; i++) {
    const fp = fernSpots[i];
    dummy.position.set(fp.x, 0.01, fp.z);
    dummy.rotation.set(0, fp.r, 0);
    dummy.scale.setScalar(fp.s);
    dummy.updateMatrix();
    fernInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHex(fernPalette[i % fernPalette.length]);
    fernInst.setColorAt(i, tintColor);
  }
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  fernInst.computeBoundingSphere();
  group.add(fernInst);

  // 6.2 Lush Leafy Prehistoric Bushes / Shrubs (210+ shrubs via 1 InstancedMesh)
  const bushGeom = createLeafyBushGeom();
  customGeoms.push(bushGeom);
  const instBushMat = createStylizedMaterial('foliage', {
    map: broadleafCanopyTex,
    normalMap: broadleafCanopyNorm,
    normalScale: new THREE.Vector2(0.72, 0.72),
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.0,
  });
  disposableMaterials.push(instBushMat);

  const bushSpots: Array<{ x: number; z: number; sx: number; sy: number; r: number }> = [];
  const bushRng = makeRng(1163);
  for (let i = 0; i < 260; i++) {
    const bx = -22 + bushRng() * (cols + 44);
    const bz = -18 + bushRng() * (rows + 31);
    if (!isOutsideArena(bx, bz, 1.25) || !isClearOfFossils(bx, bz, 0.35)) continue;
    // Keep south-center immediate foreground low so it never crowds front curb
    const inSouthCenter = bx > -2.0 && bx < cols + 1.0 && bz > rows + 0.5 && bz < rows + 4.8;
    const baseScale = inSouthCenter ? 0.55 + bushRng() * 0.35 : 0.75 + bushRng() * 0.85;
    bushSpots.push({
      x: bx,
      z: bz,
      sx: baseScale * (0.9 + bushRng() * 0.3),
      sy: baseScale * (0.8 + bushRng() * 0.35),
      r: bushRng() * Math.PI * 2,
    });
  }

  const bushInst = new THREE.InstancedMesh(bushGeom, instBushMat, bushSpots.length);
  bushInst.name = 'meadow_3d_leafy_bushes';
  bushInst.castShadow = false;
  bushInst.receiveShadow = shadowsEnabled;
  const bushPalette = [0xffffff, 0xcbe896, 0x9de046, 0x72cc42, 0xb2e466];
  for (let i = 0; i < bushSpots.length; i++) {
    const bp = bushSpots[i];
    dummy.position.set(bp.x, -0.02, bp.z);
    dummy.rotation.set(0, bp.r, 0);
    dummy.scale.set(bp.sx, bp.sy, bp.sx);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHex(bushPalette[i % bushPalette.length]);
    bushInst.setColorAt(i, tintColor);
  }
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  group.add(bushInst);

  // 6.3 Prehistoric Horsetail / Calamites Reed Clumps (180+ reed clumps via 1 InstancedMesh)
  const horsetailGeom = createHorsetailClumpGeom();
  customGeoms.push(horsetailGeom);
  const instHorsetailMat = createStylizedMaterial('foliage', {
    color: 0xffffff,
    roughness: 0.62,
  });
  disposableMaterials.push(instHorsetailMat);

  const horsetailSpots: Array<{ x: number; z: number; s: number; r: number }> = [];
  const reedRng = makeRng(1169);
  for (let i = 0; i < 230; i++) {
    const rx = -21 + reedRng() * (cols + 42);
    const rz = -17 + reedRng() * (rows + 29);
    if (!isOutsideArena(rx, rz, 0.85) || !isClearOfFossils(rx, rz, 0.25)) continue;
    const inSouthCenter = rx > -1.8 && rx < cols + 0.8 && rz > rows + 0.5 && rz < rows + 5.2;
    const s = inSouthCenter ? 0.58 + reedRng() * 0.35 : 0.78 + reedRng() * 0.75;
    horsetailSpots.push({ x: rx, z: rz, s, r: reedRng() * Math.PI * 2 });
  }

  const horsetailInst = new THREE.InstancedMesh(horsetailGeom, instHorsetailMat, horsetailSpots.length);
  horsetailInst.name = 'meadow_3d_horsetail_reeds';
  const reedPalette = [0x4d9426, 0x65a30d, 0x3b8c32, 0x84cc16];
  for (let i = 0; i < horsetailSpots.length; i++) {
    const hp = horsetailSpots[i];
    dummy.position.set(hp.x, -0.02, hp.z);
    dummy.rotation.set(0, hp.r, 0);
    dummy.scale.setScalar(hp.s);
    dummy.updateMatrix();
    horsetailInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHex(reedPalette[i % reedPalette.length]);
    horsetailInst.setColorAt(i, tintColor);
  }
  horsetailInst.instanceMatrix.needsUpdate = true;
  if (horsetailInst.instanceColor) horsetailInst.instanceColor.needsUpdate = true;
  horsetailInst.computeBoundingSphere();
  group.add(horsetailInst);

  // 6.4 Wildflower Clumps (360+ sunlit prehistoric meadow blossoms via 2 InstancedMeshes)
  const wfStemGeom = createWildflowerStemGeom();
  const wfPetalGeom = createWildflowerBlossomGeom();
  customGeoms.push(wfStemGeom, wfPetalGeom);
  const wfStemMat = createStylizedMaterial('foliage', { color: 0x4d9426, roughness: 0.65 });
  const wfPetalMat = createStylizedMaterial('matte', { color: 0xffffff, roughness: 0.45 });
  disposableMaterials.push(wfStemMat, wfPetalMat);

  const flowerSpots: Array<{ x: number; z: number; s: number; r: number }> = [];
  const wfRng = makeRng(1173);
  for (let i = 0; i < 420; i++) {
    const wx = -20 + wfRng() * (cols + 40);
    const wz = -16 + wfRng() * (rows + 28);
    if (!isOutsideArena(wx, wz, 0.48) || !isClearOfFossils(wx, wz, -0.1)) continue;
    flowerSpots.push({
      x: wx,
      z: wz,
      s: 0.72 + wfRng() * 0.72,
      r: wfRng() * Math.PI * 2,
    });
  }

  const wfStemInst = new THREE.InstancedMesh(wfStemGeom, wfStemMat, flowerSpots.length);
  const wfPetalInst = new THREE.InstancedMesh(wfPetalGeom, wfPetalMat, flowerSpots.length);
  wfStemInst.name = 'meadow_3d_wildflower_stems';
  wfPetalInst.name = 'meadow_3d_wildflower_petals';
  const flowerPalette = [0xfef08a, 0xfde047, 0xffffff, 0xfdba74, 0xfef9c3, 0xbae6fd];
  for (let i = 0; i < flowerSpots.length; i++) {
    const fp = flowerSpots[i];
    dummy.position.set(fp.x, -0.02, fp.z);
    dummy.rotation.set(0, fp.r, 0);
    dummy.scale.setScalar(fp.s);
    dummy.updateMatrix();
    wfStemInst.setMatrixAt(i, dummy.matrix);
    wfPetalInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHex(flowerPalette[i % flowerPalette.length]);
    wfPetalInst.setColorAt(i, tintColor);
  }
  wfStemInst.instanceMatrix.needsUpdate = true;
  wfPetalInst.instanceMatrix.needsUpdate = true;
  if (wfPetalInst.instanceColor) wfPetalInst.instanceColor.needsUpdate = true;
  wfStemInst.computeBoundingSphere();
  wfPetalInst.computeBoundingSphere();
  group.add(wfStemInst);
  group.add(wfPetalInst);

  // 6.5 Dense 3D Instanced Grass Tufts across entire surrounding prairie (1,650+ tufts in 1 draw call!)
  const create3DTuftGeometry = () => {
    const bladeGeoms: THREE.BufferGeometry[] = [];
    for (let b = 0; b < 4; b++) {
      const bg = new THREE.ConeGeometry(0.058, 0.40 + (b % 2) * 0.12, 4);
      bg.translate(0, 0.21, 0);
      bg.rotateZ((b - 1.5) * 0.28);
      bg.rotateY((b * Math.PI * 2) / 4 + 0.3);
      bg.translate(((b % 2) - 0.5) * 0.06, 0, (b > 1 ? 1 : -1) * 0.03);
      bladeGeoms.push(bg);
    }
    const merged = BufferGeometryUtils.mergeGeometries(bladeGeoms, false);
    bladeGeoms.forEach((g) => g.dispose());
    return merged!;
  };

  const grassTuftGeom = create3DTuftGeometry();
  customGeoms.push(grassTuftGeom);
  const grassTuftMat = createStylizedMaterial('foliage', {
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.0,
  });
  disposableMaterials.push(grassTuftMat);

  const tuftPositions: Array<{ x: number; z: number; sx: number; sy: number; r: number }> = [];
  const tuftRng = makeRng(1177);
  const tuftCount = isLowQuality ? 1320 : 1850;
  const tuftScaleBoost = isLowQuality ? 1.12 : 1.0;
  for (let i = 0; i < tuftCount; i++) {
    const gx = -22 + tuftRng() * (cols + 44);
    const gz = -18 + tuftRng() * (rows + 32);
    // Strict clearance outside arena floor + stadium perimeter walls & corner pylons
    if (!isOutsideArena(gx, gz, 0.42) || !isClearOfFossils(gx, gz, -0.25)) continue;
    const sc = (0.68 + tuftRng() * 0.92) * tuftScaleBoost;
    tuftPositions.push({
      x: gx,
      z: gz,
      sx: sc,
      sy: sc * (0.85 + tuftRng() * 0.45),
      r: tuftRng() * Math.PI * 2,
    });
  }

  const grassTuftInst = new THREE.InstancedMesh(grassTuftGeom, grassTuftMat, tuftPositions.length);
  grassTuftInst.name = 'meadow_3d_grass_tufts';
  const grassPalette = [0x4c9a1a, 0x6ec224, 0x357c16, 0x5db428, 0x84d936];
  for (let i = 0; i < tuftPositions.length; i++) {
    const tp = tuftPositions[i];
    dummy.position.set(tp.x, -0.02, tp.z);
    dummy.rotation.set(0, tp.r, 0);
    dummy.scale.set(tp.sx, tp.sy, tp.sx);
    dummy.updateMatrix();
    grassTuftInst.setMatrixAt(i, dummy.matrix);
    tintColor.setHex(grassPalette[i % grassPalette.length]);
    grassTuftInst.setColorAt(i, tintColor);
  }
  grassTuftInst.instanceMatrix.needsUpdate = true;
  if (grassTuftInst.instanceColor) grassTuftInst.instanceColor.needsUpdate = true;
  grassTuftInst.computeBoundingSphere();
  group.add(grassTuftInst);

  // -------------------------------------------------------------------------
  // 7. POPULATE SURROUNDING MEADOW WITH LUSH DENSE PREHISTORIC FOREST
  // -------------------------------------------------------------------------
  const treeRng = makeRng(1199);
  const contactShadowSpots: Array<{ x: number; z: number; sx: number; sz: number; rot: number }> = [];
  for (const fz of fossilClearZones) {
    contactShadowSpots.push({ x: fz.x, z: fz.z, sx: fz.r * 2.15, sz: fz.r * 1.55, rot: 0.25 });
  }
  for (const bp of bushSpots) {
    contactShadowSpots.push({ x: bp.x, z: bp.z, sx: bp.sx * 1.65, sz: bp.sx * 1.55, rot: bp.r });
  }

  const spawnPrehistoricTree = (x: number, z: number, height: number, typeIdx: number, tintIdx: number) => {
    // Safety guard: trees never encroach on the battle arena or obscure hero skeletons
    if (!isOutsideArena(x, z, 2.0) || !isClearOfFossils(x, z, 1.0)) return;
    const rotY = treeRng() * Math.PI * 2;
    const t = typeIdx % 5;
    if (t === 0) buildPrehistoricAraucaria(x, z, height, tintIdx, rotY);
    else if (t === 1) buildGiantCycadPalm(x, z, height, tintIdx, rotY);
    else if (t === 2) buildPrehistoricTreeFern(x, z, height, tintIdx, rotY);
    else if (t === 3) buildAncientGinkgoTree(x, z, height, tintIdx, rotY);
    else buildCalamitesStand(x, z, Math.max(2.6, height * 0.58), tintIdx, rotY);

    const shadowSpan = t === 3 ? height * 0.85 : t === 0 ? height * 0.72 : height * 0.55;
    contactShadowSpots.push({ x, z, sx: shadowSpan, sz: shadowSpan * 0.88, rot: rotY });
  };

  // North Perimeter Forest (4 dense lush staggered rows stretching to horizon)
  const northSpan = Math.max(28, cols * 0.5 + 16);
  let tIdx = 0;
  for (let x = centerX - northSpan; x <= centerX + northSpan; x += 2.15) {
    const zDepth = -3.8 - Math.abs(Math.sin(x * 0.85)) * 2.8;
    const h = 4.4 + treeRng() * 2.8;
    spawnPrehistoricTree(x + (treeRng() - 0.5) * 0.65, zDepth, h, tIdx++, Math.floor(treeRng() * 3));
  }
  for (let x = centerX - northSpan; x <= centerX + northSpan; x += 2.35) {
    const zDepth = -7.6 - Math.abs(Math.cos(x * 0.72)) * 3.4;
    const h = 5.2 + treeRng() * 3.0;
    spawnPrehistoricTree(x + (treeRng() - 0.5) * 0.75, zDepth, h, (tIdx++) + 1, Math.floor(treeRng() * 3));
  }
  for (let x = centerX - northSpan; x <= centerX + northSpan; x += 2.65) {
    const zDepth = -12.4 - Math.abs(Math.sin(x * 0.55)) * 3.8;
    const h = 5.8 + treeRng() * 3.2;
    spawnPrehistoricTree(x + (treeRng() - 0.5) * 0.85, zDepth, h, (tIdx++) + 2, Math.floor(treeRng() * 3));
  }
  for (let x = centerX - (northSpan - 2); x <= centerX + (northSpan - 2); x += 3.2) {
    const zDepth = -17.8 - Math.abs(Math.cos(x * 0.45)) * 3.2;
    const h = 6.4 + treeRng() * 3.0;
    spawnPrehistoricTree(x + (treeRng() - 0.5) * 0.9, zDepth, h, (tIdx++) + 3, Math.floor(treeRng() * 3));
  }

  // West Flank Prehistoric Forest (3 lush staggered columns)
  for (let z = -3.0; z <= rows + 9.0; z += 2.2) {
    const xDist = -4.2 - Math.abs(Math.sin(z * 0.85)) * 3.0;
    const h = 4.3 + treeRng() * 2.6;
    spawnPrehistoricTree(xDist, z + (treeRng() - 0.5) * 0.6, h, tIdx++, Math.floor(treeRng() * 3));
  }
  for (let z = -6.0; z <= rows + 10.0; z += 2.55) {
    const xDist = -8.6 - Math.abs(Math.cos(z * 0.72)) * 3.4;
    const h = 5.0 + treeRng() * 2.8;
    spawnPrehistoricTree(xDist, z + (treeRng() - 0.5) * 0.7, h, (tIdx++) + 2, Math.floor(treeRng() * 3));
  }
  for (let z = -9.0; z <= rows + 11.0; z += 3.0) {
    const xDist = -13.8 - Math.abs(Math.sin(z * 0.6)) * 3.6;
    const h = 5.6 + treeRng() * 2.8;
    spawnPrehistoricTree(xDist, z + (treeRng() - 0.5) * 0.8, h, (tIdx++) + 1, Math.floor(treeRng() * 3));
  }

  // East Flank Prehistoric Forest (3 lush staggered columns)
  for (let z = -3.0; z <= rows + 9.0; z += 2.2) {
    const xDist = cols + 3.2 + Math.abs(Math.cos(z * 0.85)) * 3.0;
    const h = 4.3 + treeRng() * 2.6;
    spawnPrehistoricTree(xDist, z + (treeRng() - 0.5) * 0.6, h, tIdx++, Math.floor(treeRng() * 3));
  }
  for (let z = -6.0; z <= rows + 10.0; z += 2.55) {
    const xDist = cols + 7.6 + Math.abs(Math.sin(z * 0.72)) * 3.4;
    const h = 5.0 + treeRng() * 2.8;
    spawnPrehistoricTree(xDist, z + (treeRng() - 0.5) * 0.7, h, (tIdx++) + 1, Math.floor(treeRng() * 3));
  }
  for (let z = -9.0; z <= rows + 11.0; z += 3.0) {
    const xDist = cols + 12.8 + Math.abs(Math.cos(z * 0.6)) * 3.6;
    const h = 5.6 + treeRng() * 2.8;
    spawnPrehistoricTree(xDist, z + (treeRng() - 0.5) * 0.8, h, (tIdx++) + 3, Math.floor(treeRng() * 3));
  }

  // South-West & South-East Corner Framing Groves (leaving direct south-center arena sightline completely clear!)
  for (const fx of [-10.5, -7.8, -5.2, -3.4, cols + 2.4, cols + 4.4, cols + 7.0, cols + 9.8]) {
    const h = 4.2 + treeRng() * 2.2;
    spawnPrehistoricTree(fx, rows + 4.5 + treeRng() * 2.4, h, tIdx++, Math.floor(treeRng() * 3));
    spawnPrehistoricTree(fx + (treeRng() - 0.5) * 1.2, rows + 8.0 + treeRng() * 2.5, h + 0.8, tIdx++, Math.floor(treeRng() * 3));
  }
  // Low prehistoric tree-ferns, cycads & Calamites reed stands framing south foreground flanks below camera ray
  buildPrehistoricTreeFern(centerX - 8.2, rows + 6.4, 3.3, 0, 0.4);
  contactShadowSpots.push({ x: centerX - 8.2, z: rows + 6.4, sx: 2.0, sz: 1.8, rot: 0.4 });
  buildGiantCycadPalm(centerX + 8.2, rows + 6.4, 3.4, 2, -0.5);
  contactShadowSpots.push({ x: centerX + 8.2, z: rows + 6.4, sx: 2.0, sz: 1.8, rot: -0.5 });
  buildCalamitesStand(centerX - 5.6, rows + 6.2, 2.5, 1, 0.2);
  contactShadowSpots.push({ x: centerX - 5.6, z: rows + 6.2, sx: 1.6, sz: 1.5, rot: 0.2 });
  buildCalamitesStand(centerX + 5.6, rows + 6.2, 2.5, 0, -0.3);
  contactShadowSpots.push({ x: centerX + 5.6, z: rows + 6.2, sx: 1.6, sz: 1.5, rot: -0.3 });

  // Ground contact shadow discs for all trees, rocks, fossils & shrubs in 1 batched draw call
  if (contactShadowSpots.length > 0) {
    const shadowPlaneGeom = new THREE.PlaneGeometry(1, 1);
    shadowPlaneGeom.rotateX(-Math.PI / 2);
    customGeoms.push(shadowPlaneGeom);

    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposableMaterials.push(contactShadowMat);

    const contactShadowInst = new THREE.InstancedMesh(
      shadowPlaneGeom,
      contactShadowMat,
      contactShadowSpots.length
    );
    contactShadowInst.name = 'meadow_contact_shadows';
    contactShadowInst.castShadow = false;
    contactShadowInst.receiveShadow = false;
    contactShadowInst.renderOrder = 0;

    for (let i = 0; i < contactShadowSpots.length; i++) {
      const cs = contactShadowSpots[i];
      dummy.position.set(cs.x, -0.032, cs.z);
      dummy.rotation.set(0, cs.rot, 0);
      dummy.scale.set(cs.sx, 1, cs.sz);
      dummy.updateMatrix();
      contactShadowInst.setMatrixAt(i, dummy.matrix);
    }
    contactShadowInst.instanceMatrix.needsUpdate = true;
    contactShadowInst.computeBoundingSphere();
    group.add(contactShadowInst);
  }

  // -------------------------------------------------------------------------
  // 8. ATTACH TOON OUTLINES TO TRUNKS/ROCKS/FOSSILS & MERGE STATIC BATCHES
  // -------------------------------------------------------------------------
  attachInvertedHullOutline(outlineGroup, 1.038, 0x05050b);
  outlineGroup.updateMatrixWorld(true);
  foliageGroup.updateMatrixWorld(true);
  const shadowCheckPos = new THREE.Vector3();
  const shadowCullHalfX = cols * 0.5 + 5.5;
  const shadowCullHalfZ = rows * 0.5 + 5.5;
  const applyTightShadow = (root: THREE.Object3D) => {
    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        if (child.userData.isOutline || !shadowsEnabled) {
          child.castShadow = false;
          child.receiveShadow = !child.userData.isOutline && shadowsEnabled;
          return;
        }
        child.getWorldPosition(shadowCheckPos);
        const inShadowZone =
          Math.abs(shadowCheckPos.x - centerX) <= shadowCullHalfX &&
          Math.abs(shadowCheckPos.z - centerZ) <= shadowCullHalfZ;
        child.castShadow = child.castShadow && inShadowZone;
        child.receiveShadow = shadowsEnabled;
      }
    });
  };
  applyTightShadow(outlineGroup);
  applyTightShadow(foliageGroup);
  farTrunkGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = false;
      child.receiveShadow = shadowsEnabled;
    }
  });
  if (!shadowsEnabled) {
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh || (child as THREE.InstancedMesh).isInstancedMesh) {
        child.castShadow = false;
        child.receiveShadow = false;
      }
    });
  }
  group.add(outlineGroup);
  group.add(farTrunkGroup);
  group.add(foliageGroup);
  const outlineClones = consolidateSolidMaterialsForBatching(outlineGroup);
  const farTrunkClones = consolidateSolidMaterialsForBatching(farTrunkGroup);
  const foliageClones = consolidateSolidMaterialsForBatching(foliageGroup);
  mergeStaticGroupMeshes(outlineGroup, undefined, mergedGeoms);
  mergeStaticGroupMeshes(farTrunkGroup, undefined, mergedGeoms);
  mergeStaticGroupMeshes(foliageGroup, undefined, mergedGeoms);
  cleanupMergedVertexClones(outlineClones, mergedGeoms);
  cleanupMergedVertexClones(farTrunkClones, mergedGeoms);
  cleanupMergedVertexClones(foliageClones, mergedGeoms);
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return {
    group,
    update: () => {},
    dispose: () => {
      mergedGeoms.forEach((g) => g.dispose());
      customGeoms.forEach((g) => g.dispose());
      terrainGeom.dispose();
      terrainMat.dispose();
      skyGeom.dispose();
      skyMat.dispose();
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}
