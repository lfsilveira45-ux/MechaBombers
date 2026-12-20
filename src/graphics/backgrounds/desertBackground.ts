import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStaticGroupMeshes } from '../outlineUtils';
import {
  createStylizedMaterial,
  consolidateSolidMaterialsForBatching,
  bakeFakeLightsIntoGroup,
  cleanupMergedVertexClones,
  type FakeColoredLight,
} from '../stylizedLighting';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import { makeRng, createTexture, createNormalMapTexture } from './backgroundTextureUtils';

export function createRuinsBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const ruinsExclude = new Set<THREE.Object3D>();
  const texRng = makeRng(4419);

  // Parametric clearance bounds + expansion deltas for grids larger than 17x17
  const sx = Math.max(0, cols / 2 - 8.5);
  const sz = Math.max(0, rows / 2 - 8.5);
  const pxCoord = (dx: number) => centerX + (dx === 0 ? 0 : dx > 0 ? dx + sx : dx - sx);
  const pzCoord = (dz: number) => centerZ + (dz === 0 ? 0 : dz > 0 ? dz + sz : dz - sz);

  const fountWestX = pxCoord(-13.8);
  const fountWestZ = pzCoord(5.2);
  const fountEastX = pxCoord(13.8);
  const fountEastZ = pzCoord(5.2);

  // Ground elevation helper: flat inside courtyard + oasis canals, sculpted desert dunes outside
  const groundYAt = (wx: number, wz: number): number => {
    const px = wx - centerX;
    const py = -(wz - centerZ);
    // Flat level courtyard terrace footprint around arena
    if (Math.abs(px) < cols / 2 + 15.5 + sx && py > -(rows / 2 + 11.5 + sz) && py < rows / 2 + 15.0 + sz) {
      return -0.04;
    }
    // Flat level foundation pad beneath the deep North Sanctuary Temple complex
    if (Math.abs(px) < 13.8 + sx && py >= 0 && py < rows / 2 + 27.5 + sz) {
      return -0.04;
    }
    // Flat around outer Nile canals
    if (wz < pzCoord(-17.5) && wz > pzCoord(-29.5) && Math.abs(px) > 10.0) {
      return -0.06;
    }
    const dune =
      Math.sin(px * 0.12 + 0.5) * Math.cos(py * 0.12) * 0.65 +
      Math.sin(px * 0.25 - py * 0.18) * 0.22;
    return -0.04 + Math.max(0, dune);
  };

  // ============================================================================
  // 1. STYLIZED HIGH-DEFINITION PROCEDURAL TEXTURES & NORMAL MAPS
  // ============================================================================

  // 1.1 Smooth Golden Desert Sand with Soft Wind-Sculpted Ripples
  const sandTex = createTexture(512, 512, (ctx, w, h) => {
    const rng = makeRng(4421);
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#f2c772');
    baseGrad.addColorStop(0.5, '#e8b355');
    baseGrad.addColorStop(1, '#dfa444');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 22) {
      ctx.fillStyle = 'rgba(255, 236, 178, 0.26)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + 6, w * 0.7, y - 6, w, y + 2);
      ctx.lineTo(w, y + 9);
      ctx.bezierCurveTo(w * 0.7, y + 1, w * 0.3, y + 13, 0, y + 9);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(182, 114, 34, 0.13)';
      ctx.beginPath();
      ctx.moveTo(0, y + 10);
      ctx.bezierCurveTo(w * 0.3, y + 14, w * 0.7, y + 3, w, y + 11);
      ctx.lineTo(w, y + 16);
      ctx.bezierCurveTo(w * 0.7, y + 8, w * 0.3, y + 19, 0, y + 16);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = 0; i < 1100; i++) {
      ctx.fillStyle = rng() > 0.48 ? 'rgba(255, 246, 214, 0.20)' : 'rgba(168, 102, 28, 0.12)';
      ctx.fillRect(rng() * w, rng() * h, 2.0, 1.5);
    }
  }, 'ruins_sand_texture_v3');
  sandTex.repeat.set(14, 14);

  const sandNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = '#b4b4b4';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + 4, w * 0.7, y - 4, w, y + 2);
      ctx.lineTo(w, y + 6);
      ctx.bezierCurveTo(w * 0.7, y, w * 0.3, y + 8, 0, y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }, 1.3, 'ruins_sand_norm_v3');
  sandNorm.repeat.set(14, 14);

  // 1.2 Courtyard Warm Sandstone Paving Slabs Texture
  const courtyardPavingTex = createTexture(512, 512, (ctx, w, h) => {
    const rng = makeRng(4433);
    ctx.fillStyle = '#e7c48b';
    ctx.fillRect(0, 0, w, h);

    const tile = 128;
    for (let r = 0; r < 4; r++) {
      const ox = (r % 2) * 64;
      for (let c = -1; c < 5; c++) {
        const x = c * tile + ox;
        const y = r * tile;
        const shade = ((c + r * 2) % 3 + 3) % 3;
        ctx.fillStyle = shade === 0 ? '#edd09f' : shade === 1 ? '#e2bd80' : '#d8af6d';
        ctx.fillRect(x + 4, y + 4, tile - 8, tile - 8);

        ctx.fillStyle = 'rgba(255, 248, 226, 0.28)';
        ctx.fillRect(x + 5, y + 5, tile - 10, 5);
        ctx.fillStyle = 'rgba(130, 86, 38, 0.22)';
        ctx.fillRect(x + 5, y + tile - 10, tile - 10, 5);
      }
    }

    ctx.strokeStyle = '#996c38';
    ctx.lineWidth = 4;
    for (let y = 0; y <= h; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const ox = ((y / tile) % 2) * 64;
      for (let x = ox; x <= w; x += tile) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + tile);
        ctx.stroke();
      }
    }

    // Fine sandstone speckle & subtle wind-blown sand dust
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 244, 210, 0.16)' : 'rgba(145, 96, 40, 0.12)';
      ctx.fillRect(rng() * w, rng() * h, 2.5, 2);
    }
  }, 'ruins_courtyard_paving_v1');
  const courtRepX = options?.isStoryOpenWorld ? 18 : 9;
  const courtRepY = options?.isStoryOpenWorld ? 13 : 8;
  courtyardPavingTex.repeat.set(courtRepX, courtRepY);

  const courtyardPavingNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#bababa';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#404040';
    ctx.lineWidth = 3;
    const tile = 64;
    for (let y = 0; y <= h; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const ox = ((y / tile) % 2) * 32;
      for (let x = ox; x <= w; x += tile) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + tile);
        ctx.stroke();
      }
    }
  }, 1.8, 'ruins_courtyard_paving_norm_v1');
  courtyardPavingNorm.repeat.set(courtRepX, courtRepY);

  // 1.3 Chiseled Warm Egyptian Sandstone Ashlar Blocks Texture
  const sandstoneBlockTex = createTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#dec08e';
    ctx.fillRect(0, 0, w, h);

    const rowH = 64;
    for (let y = 0; y < h; y += rowH) {
      const offset = (y / rowH) % 2 === 0 ? 0 : 64;
      for (let x = -64; x < w + 64; x += 128) {
        const bx = x + offset;
        const shade = ((Math.floor(x / 128) + Math.floor(y / rowH)) % 3 + 3) % 3;
        ctx.fillStyle = shade === 0 ? '#e6cba0' : shade === 1 ? '#dbb882' : '#d2ab72';
        ctx.fillRect(bx + 3, y + 3, 122, rowH - 6);

        ctx.fillStyle = 'rgba(255, 245, 224, 0.32)';
        ctx.fillRect(bx + 4, y + 4, 120, 4);
        ctx.fillStyle = 'rgba(116, 78, 36, 0.28)';
        ctx.fillRect(bx + 4, y + rowH - 7, 120, 4);
      }
    }

    ctx.strokeStyle = '#8b6236';
    ctx.lineWidth = 4;
    for (let y = 0; y <= h; y += rowH) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();

      const offset = (y / rowH) % 2 === 0 ? 0 : 64;
      for (let x = offset; x <= w; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }

    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = texRng() > 0.5 ? 'rgba(130, 86, 40, 0.14)' : 'rgba(255, 248, 232, 0.18)';
      ctx.fillRect(texRng() * w, texRng() * h, 2.5, 2);
    }
  }, 'ruins_sandstone_block_v3');
  sandstoneBlockTex.repeat.set(2, 2);

  const sandstoneNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#bababa';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 4;
    for (let y = 0; y <= h; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      const offset = (y / 32) % 2 === 0 ? 0 : 32;
      for (let x = offset; x <= w; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
  }, 2.1, 'ruins_sandstone_norm_v3');
  sandstoneNorm.repeat.set(2, 2);

  // 1.4 Carved Egyptian Hieroglyphics Relief Texture
  const hieroglyphTex = createTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e4c798';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#8b5e2d';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.strokeStyle = '#9c6e38';
    ctx.lineWidth = 3;
    for (let y = 128; y < h; y += 128) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(w - 16, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#6c441c';
    ctx.fillStyle = '#6c441c';
    ctx.lineWidth = 4;

    const drawAnkh = (x: number, y: number, s: number) => {
      ctx.beginPath();
      ctx.arc(x, y - 16 * s, 10 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 14 * s, y - 4 * s);
      ctx.lineTo(x + 14 * s, y - 4 * s);
      ctx.moveTo(x, y - 4 * s);
      ctx.lineTo(x, y + 22 * s);
      ctx.stroke();
    };

    const drawEye = (x: number, y: number, s: number) => {
      ctx.beginPath();
      ctx.moveTo(x - 20 * s, y);
      ctx.quadraticCurveTo(x, y - 13 * s, x + 20 * s, y);
      ctx.quadraticCurveTo(x, y + 13 * s, x - 20 * s, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 5.5 * s, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawSunScarab = (x: number, y: number, s: number) => {
      ctx.beginPath();
      ctx.arc(x, y, 11 * s, 0, Math.PI * 2);
      ctx.stroke();
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 14 * s, y + Math.sin(a) * 14 * s);
        ctx.lineTo(x + Math.cos(a) * 21 * s, y + Math.sin(a) * 21 * s);
        ctx.stroke();
      }
    };

    const drawCartouche = (x: number, y: number, s: number) => {
      ctx.beginPath();
      ctx.roundRect(x - 14 * s, y - 24 * s, 28 * s, 48 * s, 12 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 9 * s, 6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 7 * s, y + 4 * s, 14 * s, 5 * s);
    };

    for (let row = 0; row < 4; row++) {
      const y = 64 + row * 128;
      drawAnkh(76, y, 1.05);
      drawEye(192, y, 1.05);
      drawCartouche(316, y, 0.95);
      drawSunScarab(432, y, 1.0);
    }
  }, 'ruins_hieroglyphs_v3');

  const hieroglyphNorm = createNormalMapTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b8b8b8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    for (let row = 0; row < 4; row++) {
      const y = 32 + row * 64;
      ctx.strokeRect(24, y - 14, 26, 26);
      ctx.beginPath();
      ctx.arc(96, y, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(148, y - 18, 20, 36);
      ctx.beginPath();
      ctx.arc(216, y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, 2.2, 'ruins_hieroglyphs_norm_v3');

  // 1.5 Painted Egyptian Lapis-Blue & Gold Column Decorative Band Texture
  const colBandTex = createTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#f5b82e';
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 18, w, 18);

    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 18, w, 4);
    ctx.fillRect(0, h - 22, w, 4);

    ctx.strokeStyle = '#fbcf4d';
    ctx.fillStyle = '#fbcf4d';
    ctx.lineWidth = 4;
    for (let x = 32; x < w; x += 64) {
      if (Math.floor(x / 64) % 2 === 0) {
        ctx.beginPath();
        ctx.arc(x, h * 0.42, 11, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 14, h * 0.56);
        ctx.lineTo(x + 14, h * 0.56);
        ctx.moveTo(x, h * 0.54);
        ctx.lineTo(x, h * 0.78);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.28);
        ctx.lineTo(x + 16, h * 0.52);
        ctx.lineTo(x, h * 0.76);
        ctx.lineTo(x - 16, h * 0.52);
        ctx.closePath();
        ctx.fill();
      }
    }
  }, 'ruins_egypt_col_band_v2');

  // 1.6 Royal Lapis-Blue & Gold Nemes Striped Headdress Texture (for Colossal Pharaohs)
  const nemesStripeTex = createTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f5b82e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1e3a8a';
    for (let y = 0; y < h; y += 28) {
      ctx.fillRect(0, y, w, 14);
    }
    ctx.fillStyle = 'rgba(255, 240, 180, 0.25)';
    ctx.fillRect(0, 0, w * 0.12, h);
  }, 'ruins_nemes_stripe_v1');

  // 1.7 Royal Lapis-Blue & Gold Ankh Temple Banner Tapestry
  const bannerClothTex = createTexture(256, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.5, '#1d4ed8');
    grad.addColorStop(1, '#172554');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let x = 0; x < w; x += 8) {
      ctx.fillRect(x, 0, 2, h);
    }

    ctx.strokeStyle = '#f5b82e';
    ctx.lineWidth = 18;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, w - 44, h - 44);

    const cx = w * 0.5;
    const cy = h * 0.45;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 82, 42, 52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy - 16);
    ctx.lineTo(cx + 70, cy - 16);
    ctx.moveTo(cx, cy - 26);
    ctx.lineTo(cx, cy + 126);
    ctx.stroke();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 82, 42, 52, 0, 0, Math.PI * 2);
    ctx.moveTo(cx - 70, cy - 16);
    ctx.lineTo(cx + 70, cy - 16);
    ctx.moveTo(cx, cy - 26);
    ctx.lineTo(cx, cy + 126);
    ctx.stroke();
  }, 'ruins_egypt_blue_ankh_banner_v2');

  // 1.8 Ornate Egyptian Terracotta Amphora Texture
  const amphoraTex = createTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#cf6c2f';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#6c2e12';
    ctx.fillRect(0, 42, w, 24);
    ctx.fillRect(0, 134, w, 28);

    ctx.fillStyle = '#f5b82e';
    ctx.fillRect(0, 46, w, 5);
    ctx.fillRect(0, 60, w, 4);
    ctx.fillRect(0, 138, w, 5);

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      if (x === 0) ctx.moveTo(x, 152);
      else ctx.lineTo(x, (x / 24) % 2 === 0 ? 156 : 144);
    }
    ctx.stroke();
  }, 'ruins_egypt_amphora_v2');

  // 1.9 Diamond-Patterned Date Palm Bark Texture
  const barkPalmTex = createTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8b5732';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#4e2d15';
    ctx.lineWidth = 4;
    for (let y = -32; y < h + 32; y += 22) {
      for (let x = -32; x < w + 32; x += 32) {
        const ox = (Math.floor(y / 22) % 2) * 16;
        ctx.beginPath();
        ctx.moveTo(x + ox, y);
        ctx.lineTo(x + ox + 16, y + 11);
        ctx.lineTo(x + ox, y + 22);
        ctx.lineTo(x + ox - 16, y + 11);
        ctx.closePath();
        ctx.fillStyle = Math.floor(x / 32) % 2 === 0 ? '#9c643b' : '#7a4a28';
        ctx.fill();
        ctx.stroke();
      }
    }
  }, 'ruins_palm_bark_v3');
  barkPalmTex.repeat.set(2, 4);

  // ============================================================================
  // 2. DESERT SAND TERRAIN, OUTER PYRAMID HORIZON & BRIGHT SUNLIT AZURE SKY
  // ============================================================================
  const sandGeom = new THREE.PlaneGeometry(cols + 180, rows + 180, 76, 76);
  geometries.push(sandGeom);

  const posAttr = sandGeom.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const wx = centerX + px;
    const wz = centerZ - py;
    posAttr.setZ(i, groundYAt(wx, wz) + 0.04);
  }
  sandGeom.computeVertexNormals();

  const sandMat = createStylizedMaterial('matte', {
    map: sandTex,
    normalMap: sandNorm,
    normalScale: new THREE.Vector2(0.40, 0.40),
    roughness: 0.86,
    metalness: 0.03,
  });
  materials.push(sandMat);

  const sand = new THREE.Mesh(sandGeom, sandMat);
  sand.rotation.x = -Math.PI / 2;
  sand.position.set(centerX, -0.04, centerZ);
  sand.receiveShadow = true;
  sand.castShadow = false;
  group.add(sand);

  // Bright Sunlit Egyptian Sky Backdrop with Warm Horizon Haze & Soft Fluffy Clouds
  const desertSkyTex = createTexture(1024, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0ea5e9');
    grad.addColorStop(0.55, '#38bdf8');
    grad.addColorStop(0.84, '#bae6fd');
    grad.addColorStop(1, '#fef0c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Soft distant stylized desert mountain silhouettes along the bottom rim
    ctx.fillStyle = '#e9be78';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.85);
    const peaks = [0.08, 0.18, 0.30, 0.42, 0.56, 0.68, 0.80, 0.92, 1.0];
    const pHeights = [0.78, 0.84, 0.76, 0.83, 0.79, 0.85, 0.77, 0.82, 0.84];
    for (let i = 0; i < peaks.length; i++) {
      ctx.lineTo(w * peaks[i], h * pHeights[i]);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Fluffy sunlit clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    const cloudSpots = [
      { x: 110, y: 74, s: 1.0 },
      { x: 310, y: 58, s: 1.2 },
      { x: 540, y: 72, s: 0.95 },
      { x: 760, y: 54, s: 1.25 },
      { x: 940, y: 76, s: 0.9 },
    ];
    for (const c of cloudSpots) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 24 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 26 * c.s, c.y - 8 * c.s, 28 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x + 56 * c.s, c.y, 22 * c.s, 0, Math.PI * 2);
      ctx.arc(c.x - 24 * c.s, c.y + 4 * c.s, 18 * c.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 'ruins_desert_sky_v3');
  const desertSkyGeom = new THREE.PlaneGeometry(cols + 260, 74);
  geometries.push(desertSkyGeom);
  const desertSkyMat = new THREE.MeshBasicMaterial({ map: desertSkyTex });
  materials.push(desertSkyMat);
  const desertSky = new THREE.Mesh(desertSkyGeom, desertSkyMat);
  desertSky.position.set(centerX, 24, pzCoord(-68));
  ruinsExclude.add(desertSky);
  group.add(desertSky);

  // ============================================================================
  // 3. STYLIZED PBR ARCHAEOLOGICAL MATERIALS
  // ============================================================================
  const courtyardMat = createStylizedMaterial('matte', {
    map: courtyardPavingTex,
    normalMap: courtyardPavingNorm,
    normalScale: new THREE.Vector2(0.62, 0.62),
    color: 0xf6e6c8,
    roughness: 0.72,
    metalness: 0.05,
  });
  materials.push(courtyardMat);

  const sandstoneMat = createStylizedMaterial('matte', {
    map: sandstoneBlockTex,
    normalMap: sandstoneNorm,
    normalScale: new THREE.Vector2(0.70, 0.70),
    color: 0xf4e3c3,
    roughness: 0.68,
    metalness: 0.06,
  });
  materials.push(sandstoneMat);

  const weatheredSandstoneMat = createStylizedMaterial('matte', {
    map: sandstoneBlockTex,
    normalMap: sandstoneNorm,
    normalScale: new THREE.Vector2(0.72, 0.72),
    color: 0xd9b37c,
    roughness: 0.76,
    metalness: 0.05,
  });
  materials.push(weatheredSandstoneMat);

  const creamStoneMat = createStylizedMaterial('matte', {
    color: 0xebd9b8,
    roughness: 0.62,
    metalness: 0.06,
  });
  materials.push(creamStoneMat);

  const hieroglyphMat = createStylizedMaterial('matte', {
    map: hieroglyphTex,
    normalMap: hieroglyphNorm,
    normalScale: new THREE.Vector2(0.78, 0.78),
    roughness: 0.70,
    metalness: 0.05,
  });
  materials.push(hieroglyphMat);

  const columnBandMat = createStylizedMaterial('painted_armor', {
    map: colBandTex,
    roughness: 0.40,
    metalness: 0.26,
  });
  materials.push(columnBandMat);

  const nemesMat = createStylizedMaterial('painted_armor', {
    map: nemesStripeTex,
    roughness: 0.36,
    metalness: 0.32,
  });
  materials.push(nemesMat);

  const pharaohSkinMat = createStylizedMaterial('matte', {
    color: 0xe6b56c,
    roughness: 0.48,
    metalness: 0.14,
  });
  materials.push(pharaohSkinMat);

  const polishedGoldMat = createStylizedMaterial('chrome_gold', {
    color: 0xf5b82e,
    metalness: 0.85,
    roughness: 0.22,
  });
  materials.push(polishedGoldMat);

  const lapisLazuliMat = createStylizedMaterial('painted_armor', {
    color: 0x1d4ed8,
    roughness: 0.36,
    metalness: 0.22,
  });
  materials.push(lapisLazuliMat);

  const ceramicTealMat = createStylizedMaterial('gloss_candy', {
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.22,
  });
  materials.push(ceramicTealMat);

  const obsidianGuardianMat = createStylizedMaterial('painted_armor', {
    color: 0x1b1e24,
    roughness: 0.30,
    metalness: 0.28,
  });
  materials.push(obsidianGuardianMat);

  const terracottaMat = createStylizedMaterial('matte', {
    map: amphoraTex,
    roughness: 0.66,
    metalness: 0.08,
  });
  materials.push(terracottaMat);

  const bronzeMat = createStylizedMaterial('chrome_gold', {
    color: 0x9c5a25,
    metalness: 0.78,
    roughness: 0.34,
  });
  materials.push(bronzeMat);

  const bannerMat = createStylizedMaterial('matte', {
    map: bannerClothTex,
    roughness: 0.60,
    metalness: 0.10,
    side: THREE.DoubleSide,
  });
  materials.push(bannerMat);

  const sanctuaryGlowMat = createStylizedMaterial('gloss_candy', {
    color: 0xffe484,
    emissive: 0xff8c1a,
    emissiveIntensity: 2.45,
    roughness: 0.20,
  });
  materials.push(sanctuaryGlowMat);

  const emberMat = new THREE.MeshBasicMaterial({ color: 0xea580c });
  const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef3a8 });
  const fireOuterMat = new THREE.MeshBasicMaterial({ color: 0xff7b14 });
  materials.push(emberMat, fireCoreMat, fireOuterMat);

  const palmTrunkMat = createStylizedMaterial('matte', {
    map: barkPalmTex,
    roughness: 0.84,
  });
  const palmLeafMat = createStylizedMaterial('foliage', {
    color: 0x269a38,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });
  const palmLeafLightMat = createStylizedMaterial('foliage', {
    color: 0x4cc43f,
    roughness: 0.48,
    side: THREE.DoubleSide,
  });
  const agaveMat = createStylizedMaterial('foliage', {
    color: 0x359642,
    roughness: 0.56,
  });
  const vineLeafMat = createStylizedMaterial('foliage', {
    color: 0x3c8f2b,
    roughness: 0.58,
  });
  const reedTipMat = createStylizedMaterial('matte', {
    color: 0x925224,
    roughness: 0.78,
  });
  materials.push(palmTrunkMat, palmLeafMat, palmLeafLightMat, agaveMat, vineLeafMat, reedTipMat);

  const turquoiseWaterMat = createStylizedMaterial('crystal', {
    color: 0x1cd4e8,
    emissive: 0x0891b2,
    emissiveIntensity: 0.42,
    roughness: 0.12,
    metalness: 0.26,
    transparent: true,
    opacity: 0.92,
  });
  const waterFoamMat = createStylizedMaterial('crystal', {
    color: 0xe0fbff,
    emissive: 0x67e8f9,
    emissiveIntensity: 0.65,
    roughness: 0.22,
    transparent: true,
    opacity: 0.82,
  });
  const lotusPetalMat = createStylizedMaterial('foliage', {
    color: 0xf472b6,
    roughness: 0.42,
    emissive: 0x9d174d,
    emissiveIntensity: 0.14,
  });
  materials.push(turquoiseWaterMat, waterFoamMat, lotusPetalMat);

  const pyramidMat = createStylizedMaterial('matte', {
    map: sandstoneBlockTex,
    color: 0xf0c986,
    roughness: 0.76,
    metalness: 0.04,
  });
  materials.push(pyramidMat);

  const ruinsModelGroup = new THREE.Group();

  // ============================================================================
  // SPATIAL FOOTPRINT REGISTRY — GUARANTEES ZERO UNINTENDED OBJECT OVERLAP
  // ============================================================================
  interface Footprint {
    x: number;
    z: number;
    r: number;
  }
  const footprints: Footprint[] = [];

  const isClearOfArena = (x: number, z: number, r: number): boolean => {
    const hx = cols / 2 + 1.55 + r;
    const hz = rows / 2 + 1.55 + r;
    return Math.abs(x - centerX) >= hx || Math.abs(z - centerZ) >= hz;
  };

  const isClearOfAll = (x: number, z: number, r: number, minGap = 0.65): boolean => {
    if (!isClearOfArena(x, z, r)) return false;
    for (let i = 0; i < footprints.length; i++) {
      const f = footprints[i];
      const req = f.r + r + minGap;
      const dx = x - f.x;
      const dz = z - f.z;
      if (dx * dx + dz * dz < req * req) return false;
    }
    return true;
  };

  const reserveCircle = (x: number, z: number, r: number) => {
    footprints.push({ x, z, r });
  };

  const reserveBox = (x: number, z: number, halfW: number, halfD: number) => {
    const cellR = Math.max(1.15, Math.min(halfW, halfD) * 0.82);
    const stepX = Math.max(1.0, cellR * 1.15);
    const stepZ = Math.max(1.0, cellR * 1.15);
    for (let ox = -halfW + cellR * 0.35; ox <= halfW - cellR * 0.35 + 0.01; ox += stepX) {
      for (let oz = -halfD + cellR * 0.35; oz <= halfD - cellR * 0.35 + 0.01; oz += stepZ) {
        footprints.push({ x: x + ox, z: z + oz, r: cellR });
      }
    }
  };

  const tryReserve = (x: number, z: number, r: number, minGap = 0.65): boolean => {
    if (!isClearOfAll(x, z, r, minGap)) return false;
    footprints.push({ x, z, r });
    return true;
  };

  const tryReserveNearby = (
    x: number,
    z: number,
    r: number,
    minGap = 0.65
  ): { x: number; z: number } | null => {
    if (tryReserve(x, z, r, minGap)) return { x, z };
    for (let ring = 1; ring <= 4; ring++) {
      const dist = ring * 1.25;
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI * 2) / 8 + ring * 0.4;
        const nx = x + Math.cos(ang) * dist;
        const nz = z + Math.sin(ang) * dist;
        if (tryReserve(nx, nz, r, minGap)) return { x: nx, z: nz };
      }
    }
    return null;
  };

  // ============================================================================
  // BUILDER HELPERS
  // ============================================================================

  // Helper 1: Sculpted Egyptian Lotus/Papyrus Column with Royal Blue & Gold bands
  const buildEgyptianColumn = (
    parent: THREE.Object3D,
    lx: number,
    ly: number,
    lz: number,
    height = 5.4,
    radius = 0.64,
    broken = false,
    useHieroglyphShaft = false
  ) => {
    const colGrp = new THREE.Group();
    colGrp.position.set(lx, ly, lz);

    const plinthG = new THREE.BoxGeometry(radius * 2.8, 0.44, radius * 2.8);
    const baseTorusG = new THREE.CylinderGeometry(radius * 1.14, radius * 1.24, 0.34, 16);
    const shaftH = broken ? height * 0.55 : height - 1.15;
    const shaftG = new THREE.CylinderGeometry(radius * 0.90, radius * 1.0, shaftH, 18);
    const bandG = new THREE.CylinderGeometry(radius * 0.98, radius * 1.0, 0.48, 18);
    geometries.push(plinthG, baseTorusG, shaftG, bandG);

    const plinth = new THREE.Mesh(plinthG, creamStoneMat);
    plinth.position.y = 0.22;
    colGrp.add(plinth);

    const baseT = new THREE.Mesh(baseTorusG, lapisLazuliMat);
    baseT.position.y = 0.61;
    colGrp.add(baseT);

    const shaft = new THREE.Mesh(shaftG, useHieroglyphShaft ? hieroglyphMat : sandstoneMat);
    shaft.position.y = 0.78 + shaftH * 0.5;
    colGrp.add(shaft);

    const lowBand = new THREE.Mesh(bandG, columnBandMat);
    lowBand.position.y = 1.28;
    colGrp.add(lowBand);

    if (!broken) {
      const topBand = new THREE.Mesh(bandG, columnBandMat);
      topBand.position.y = 0.78 + shaftH - 0.36;
      colGrp.add(topBand);

      const capBellG = new THREE.CylinderGeometry(radius * 1.52, radius * 0.92, 0.74, 16);
      const abacusG = new THREE.BoxGeometry(radius * 2.95, 0.34, radius * 2.95);
      geometries.push(capBellG, abacusG);

      const capBell = new THREE.Mesh(capBellG, creamStoneMat);
      capBell.position.y = 0.78 + shaftH + 0.35;
      colGrp.add(capBell);

      const abacus = new THREE.Mesh(abacusG, creamStoneMat);
      abacus.position.y = 0.78 + shaftH + 0.87;
      colGrp.add(abacus);
    }

    parent.add(colGrp);
    return colGrp;
  };

  // Helper 2: Monumental Carved Egyptian Pylon / Gatehouse Tower with Optional Ankh Banners
  const buildPylonTower = (
    parent: THREE.Object3D,
    px: number,
    py: number,
    pz: number,
    w: number,
    h: number,
    d: number,
    rotY = 0,
    withBanner = false,
    bannerSide = 1,
    swayList?: Array<{ mesh: THREE.Mesh; baseRotX: number; phase: number }>,
    bannerPhase = 0
  ) => {
    const tGrp = new THREE.Group();
    tGrp.position.set(px, py, pz);
    tGrp.rotation.y = rotY;

    const baseG = new THREE.BoxGeometry(w + 0.6, 0.75, d + 0.6);
    const bodyG = new THREE.BoxGeometry(w, h - 1.2, d);
    const friezeG = new THREE.BoxGeometry(w + 0.25, 0.55, d + 0.25);
    const corniceG = new THREE.BoxGeometry(w + 0.75, 0.48, d + 0.75);
    geometries.push(baseG, bodyG, friezeG, corniceG);

    const base = new THREE.Mesh(baseG, creamStoneMat);
    base.position.y = 0.375;
    tGrp.add(base);

    const body = new THREE.Mesh(bodyG, hieroglyphMat);
    body.position.y = 0.75 + (h - 1.2) * 0.5;
    tGrp.add(body);

    const frieze = new THREE.Mesh(friezeG, columnBandMat);
    frieze.position.y = h - 0.68;
    tGrp.add(frieze);

    const cornice = new THREE.Mesh(corniceG, creamStoneMat);
    cornice.position.y = h - 0.24;
    tGrp.add(cornice);

    if (withBanner && swayList) {
      const bW = Math.min(1.5, w * 0.48);
      const bH = Math.min(3.1, h * 0.56);
      const barG = new THREE.CylinderGeometry(0.06, 0.06, bW + 0.3, 8);
      const banG = new THREE.PlaneGeometry(bW, bH, 2, 6);
      geometries.push(barG, banG);

      const bar = new THREE.Mesh(barG, polishedGoldMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, h * 0.64, bannerSide * (d * 0.5 + 0.22));
      tGrp.add(bar);

      const ban = new THREE.Mesh(banG, bannerMat);
      ban.position.set(0, h * 0.64 - bH * 0.5, bannerSide * (d * 0.5 + 0.24));
      ban.rotation.y = bannerSide < 0 ? Math.PI : 0;
      ruinsExclude.add(ban);
      swayList.push({ mesh: ban, baseRotX: 0.03, phase: bannerPhase });
      tGrp.add(ban);
    }

    parent.add(tGrp);
    return tGrp;
  };

  // Helper 3: Stepped Monumental Stone Staircase
  const buildStoneStaircase = (
    parent: THREE.Object3D,
    sxPos: number,
    syPos: number,
    szPos: number,
    width: number,
    steps: number,
    stepRise: number,
    stepRun: number,
    rotY = 0
  ) => {
    const sGrp = new THREE.Group();
    sGrp.position.set(sxPos, syPos, szPos);
    sGrp.rotation.y = rotY;

    const totalH = steps * stepRise;
    const totalD = steps * stepRun;

    for (let i = 0; i < steps; i++) {
      const stepG = new THREE.BoxGeometry(width, stepRise + 0.08, stepRun + 0.14);
      geometries.push(stepG);
      const m = new THREE.Mesh(stepG, i % 2 === 0 ? creamStoneMat : sandstoneMat);
      m.position.set(0, stepRise * 0.5 + i * stepRise, totalD * 0.5 - stepRun * 0.5 - i * stepRun);
      sGrp.add(m);
    }

    // Solid cheek walls framing staircase sides
    const cheekG = new THREE.BoxGeometry(0.68, totalH * 0.92, totalD + 0.35);
    geometries.push(cheekG);
    for (const side of [-1, 1]) {
      const ch = new THREE.Mesh(cheekG, sandstoneMat);
      ch.position.set(side * (width * 0.5 + 0.34), totalH * 0.46, 0);
      sGrp.add(ch);
    }

    parent.add(sGrp);
    return sGrp;
  };

  // ============================================================================
  // 4. CENTRAL COURTYARD PAVED TERRACES & FOREGROUND CEREMONIAL STAIRS
  // ============================================================================
  const courtW = cols + 27 + sx * 2;
  const courtD = rows + 18 + sz * 2;
  const courtFloorGeom = new THREE.BoxGeometry(courtW, 0.36, courtD);
  geometries.push(courtFloorGeom);
  const courtFloor = new THREE.Mesh(courtFloorGeom, courtyardMat);
  courtFloor.position.set(centerX, options?.isStoryOpenWorld ? -0.185 : -0.175, centerZ - 1.5);
  courtFloor.receiveShadow = shadowsEnabled;
  ruinsModelGroup.add(courtFloor);

  // Outer stepped stone border curbing around the courtyard platform
  const outerApronSouthGeom = new THREE.BoxGeometry(courtW + 1.8, 0.32, 1.4);
  geometries.push(outerApronSouthGeom);
  const southApronRim = new THREE.Mesh(outerApronSouthGeom, creamStoneMat);
  southApronRim.position.set(centerX, -0.22, centerZ + courtD * 0.5 - 1.1);
  ruinsModelGroup.add(southApronRim);

  // Carved Hieroglyphic Walkway Apron Strip along South side of Arena
  const walkwayPanelG = new THREE.BoxGeometry(2.8, 0.08, 1.55);
  geometries.push(walkwayPanelG);
  for (let wx = -4; wx <= 4; wx++) {
    const panel = new THREE.Mesh(walkwayPanelG, hieroglyphMat);
    panel.position.set(centerX + wx * 2.85, 0.02, pzCoord(10.65));
    ruinsModelGroup.add(panel);
  }

  // Grand South Ceremonial Staircase leading into the Central Courtyard
  const southStairZ = pzCoord(13.2);
  buildStoneStaircase(ruinsModelGroup, centerX, -0.58, southStairZ, 7.6, 5, 0.16, 0.52, 0);
  reserveBox(centerX, southStairZ, 4.6, 1.8);

  // Flanking Carved Hieroglyphic Stelae / Walkway Pillars along South Courtyard
  const stelaBaseG = new THREE.BoxGeometry(1.55, 0.42, 1.55);
  const stelaBodyG = new THREE.BoxGeometry(1.15, 2.35, 1.15);
  const stelaCapG = new THREE.BoxGeometry(1.42, 0.34, 1.42);
  geometries.push(stelaBaseG, stelaBodyG, stelaCapG);

  const buildHieroglyphStela = (x: number, z: number, heightScale = 1.0) => {
    reserveCircle(x, z, 1.15);
    const st = new THREE.Group();
    st.position.set(x, -0.02, z);
    const b = new THREE.Mesh(stelaBaseG, creamStoneMat);
    b.position.y = 0.21;
    st.add(b);
    const s = new THREE.Mesh(stelaBodyG, hieroglyphMat);
    s.scale.y = heightScale;
    s.position.y = 0.42 + 1.175 * heightScale;
    st.add(s);
    const c = new THREE.Mesh(stelaCapG, creamStoneMat);
    c.position.y = 0.42 + 2.35 * heightScale + 0.17;
    st.add(c);
    ruinsModelGroup.add(st);
  };

  buildHieroglyphStela(pxCoord(-4.4), pzCoord(12.2), 1.05);
  buildHieroglyphStela(pxCoord(4.4), pzCoord(12.2), 1.05);
  buildHieroglyphStela(pxCoord(-8.4), pzCoord(12.5), 0.85);
  buildHieroglyphStela(pxCoord(8.4), pzCoord(12.5), 0.85);

  // ============================================================================
  // 5. MONUMENTAL NORTH SANCTUARY TEMPLE + TWIN COLOSSAL PHARAOH GUARDIANS
  // ============================================================================
  const swayBanners: Array<{ mesh: THREE.Mesh; baseRotX: number; phase: number }> = [];
  const templeZ = pzCoord(-15.8);
  const templeGroup = new THREE.Group();
  templeGroup.position.set(centerX, 0, templeZ);

  // Wide sandstone podium terrace
  const podiumW = 24.4;
  const podiumGeom = new THREE.BoxGeometry(podiumW, 1.65, 7.6);
  geometries.push(podiumGeom);
  const podium = new THREE.Mesh(podiumGeom, sandstoneMat);
  podium.position.set(0, 0.825, 0);
  templeGroup.add(podium);

  // Wide 6-step central temple staircase
  buildStoneStaircase(templeGroup, 0, 0, 4.95, 6.8, 6, 0.275, 0.44, 0);

  reserveBox(centerX, templeZ, podiumW * 0.5 + 0.4, 4.0);
  reserveBox(centerX, templeZ + 4.95, 4.2, 1.65);

  // Flanking lower pylon walls with fire niches & blue/gold frieze
  const wingWallGeom = new THREE.BoxGeometry(8.6, 5.1, 2.2);
  const wingBandGeom = new THREE.BoxGeometry(8.8, 0.52, 2.35);
  const wingCorniceGeom = new THREE.BoxGeometry(9.1, 0.54, 2.65);
  const nicheFrameGeom = new THREE.BoxGeometry(2.1, 2.5, 0.6);
  const nicheGlowGeom = new THREE.PlaneGeometry(1.45, 2.0);
  geometries.push(wingWallGeom, wingBandGeom, wingCorniceGeom, nicheFrameGeom, nicheGlowGeom);

  for (const wxSide of [-7.5, 7.5]) {
    const wing = new THREE.Mesh(wingWallGeom, hieroglyphMat);
    wing.position.set(wxSide, 4.2, -0.65);
    templeGroup.add(wing);

    const wBand = new THREE.Mesh(wingBandGeom, columnBandMat);
    wBand.position.set(wxSide, 6.45, -0.65);
    templeGroup.add(wBand);

    const wCornice = new THREE.Mesh(wingCorniceGeom, creamStoneMat);
    wCornice.position.set(wxSide, 6.95, -0.65);
    templeGroup.add(wCornice);

    // Glowing torch-lit wall alcove below each Pharaoh pedestal
    const nFrame = new THREE.Mesh(nicheFrameGeom, sandstoneMat);
    nFrame.position.set(wxSide * 0.98, 2.85, 0.55);
    templeGroup.add(nFrame);

    const nGlow = new THREE.Mesh(nicheGlowGeom, sanctuaryGlowMat);
    nGlow.position.set(wxSide * 0.98, 2.75, 0.87);
    nGlow.userData.noShadow = true;
    templeGroup.add(nGlow);
  }

  // Central Monumental Sanctuary Portal + Glowing Fire Chamber + Winged Sun Lintel
  const portalPillarGeom = new THREE.BoxGeometry(1.35, 5.4, 2.1);
  const portalLintelGeom = new THREE.BoxGeometry(7.0, 1.15, 2.4);
  const portalCrownGeom = new THREE.BoxGeometry(7.7, 0.58, 2.8);
  const upperTierGeom = new THREE.BoxGeometry(13.6, 2.6, 4.2);
  const upperCorniceGeom = new THREE.BoxGeometry(14.4, 0.62, 4.8);
  const portalFireGeom = new THREE.PlaneGeometry(3.4, 4.5);
  const portalChamberGeom = new THREE.BoxGeometry(3.8, 4.8, 1.6);
  geometries.push(
    portalPillarGeom,
    portalLintelGeom,
    portalCrownGeom,
    upperTierGeom,
    upperCorniceGeom,
    portalFireGeom,
    portalChamberGeom
  );

  for (const pxSide of [-2.4, 2.4]) {
    const jamb = new THREE.Mesh(portalPillarGeom, hieroglyphMat);
    jamb.position.set(pxSide, 4.35, 0.35);
    templeGroup.add(jamb);
  }

  const lintel = new THREE.Mesh(portalLintelGeom, sandstoneMat);
  lintel.position.set(0, 7.25, 0.35);
  templeGroup.add(lintel);

  const crown = new THREE.Mesh(portalCrownGeom, creamStoneMat);
  crown.position.set(0, 8.08, 0.45);
  templeGroup.add(crown);

  // Towering Upper Clerestory Sanctuary Tier
  const upperTier = new THREE.Mesh(upperTierGeom, hieroglyphMat);
  upperTier.position.set(0, 8.85, -1.1);
  templeGroup.add(upperTier);

  const upperCornice = new THREE.Mesh(upperCorniceGeom, creamStoneMat);
  upperCornice.position.set(0, 10.35, -1.1);
  templeGroup.add(upperCornice);

  // Winged Sun Disc Emblem on Temple Lintel
  const sunDiscGeom = new THREE.CylinderGeometry(0.55, 0.55, 0.24, 16);
  const wingTriGeom = new THREE.BoxGeometry(1.8, 0.36, 0.20);
  geometries.push(sunDiscGeom, wingTriGeom);
  const sunDisc = new THREE.Mesh(sunDiscGeom, polishedGoldMat);
  sunDisc.rotation.x = Math.PI / 2;
  sunDisc.position.set(0, 7.28, 1.60);
  templeGroup.add(sunDisc);

  for (const wSide of [-1, 1]) {
    const wMesh = new THREE.Mesh(wingTriGeom, lapisLazuliMat);
    wMesh.position.set(wSide * 1.38, 7.28, 1.56);
    wMesh.rotation.z = wSide * -0.14;
    templeGroup.add(wMesh);
  }

  // Deep Sanctuary Chamber + Glowing Sacred Fire Hearth
  const backChamber = new THREE.Mesh(portalChamberGeom, sandstoneMat);
  backChamber.position.set(0, 4.05, -0.95);
  templeGroup.add(backChamber);

  const sanctuaryDoorGlow = new THREE.Mesh(portalFireGeom, sanctuaryGlowMat);
  sanctuaryDoorGlow.position.set(0, 3.85, -0.10);
  sanctuaryDoorGlow.userData.noShadow = true;
  templeGroup.add(sanctuaryDoorGlow);

  // 4 Grand Front Fluted Lotus Columns with Blue-Gold decorative bands
  [-10.2, -4.15, 4.15, 10.2].forEach((cx) => {
    buildEgyptianColumn(templeGroup, cx, 1.65, 2.05, 5.8, 0.64, false, true);
  });

  // TWO COLOSSAL SEATED PHARAOH STATUES FLANKING THE SANCTUARY PORTAL
  const phThroneBaseG = new THREE.BoxGeometry(3.4, 2.2, 3.2);
  const phThroneBackG = new THREE.BoxGeometry(2.8, 4.5, 0.85);
  const phLegsG = new THREE.BoxGeometry(1.75, 1.55, 1.85);
  const phFeetG = new THREE.BoxGeometry(1.65, 0.45, 0.95);
  const phTorsoG = new THREE.CylinderGeometry(0.88, 0.72, 2.1, 12);
  const phCollarG = new THREE.CylinderGeometry(0.96, 1.05, 0.36, 14);
  const phHeadG = new THREE.SphereGeometry(0.72, 14, 12);
  const phBeardG = new THREE.CylinderGeometry(0.14, 0.08, 0.65, 8);
  const phNemesTopG = new THREE.SphereGeometry(0.84, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const phNemesWingG = new THREE.BoxGeometry(0.55, 1.45, 0.72);
  const phUraeusG = new THREE.ConeGeometry(0.14, 0.42, 8);
  const phArmG = new THREE.BoxGeometry(0.42, 0.44, 1.35);
  geometries.push(
    phThroneBaseG,
    phThroneBackG,
    phLegsG,
    phFeetG,
    phTorsoG,
    phCollarG,
    phHeadG,
    phBeardG,
    phNemesTopG,
    phNemesWingG,
    phUraeusG,
    phArmG
  );

  for (const phSide of [-6.9, 6.9]) {
    const phGrp = new THREE.Group();
    phGrp.position.set(phSide, 1.65, 1.15);

    const tBase = new THREE.Mesh(phThroneBaseG, sandstoneMat);
    tBase.position.set(0, 1.1, 0);
    phGrp.add(tBase);

    const tBack = new THREE.Mesh(phThroneBackG, hieroglyphMat);
    tBack.position.set(0, 3.85, -1.05);
    phGrp.add(tBack);

    const legs = new THREE.Mesh(phLegsG, creamStoneMat);
    legs.position.set(0, 2.85, 0.25);
    phGrp.add(legs);

    const feet = new THREE.Mesh(phFeetG, pharaohSkinMat);
    feet.position.set(0, 2.38, 1.25);
    phGrp.add(feet);

    const torso = new THREE.Mesh(phTorsoG, pharaohSkinMat);
    torso.position.set(0, 4.45, -0.18);
    phGrp.add(torso);

    const collar = new THREE.Mesh(phCollarG, polishedGoldMat);
    collar.position.set(0, 5.36, -0.15);
    phGrp.add(collar);

    const head = new THREE.Mesh(phHeadG, pharaohSkinMat);
    head.scale.set(0.92, 1.08, 0.96);
    head.position.set(0, 6.18, -0.05);
    phGrp.add(head);

    const beard = new THREE.Mesh(phBeardG, polishedGoldMat);
    beard.position.set(0, 5.56, 0.56);
    beard.rotation.x = 0.15;
    phGrp.add(beard);

    // Striped Royal Blue & Gold Nemes Headdress
    const nemesCrown = new THREE.Mesh(phNemesTopG, nemesMat);
    nemesCrown.position.set(0, 6.26, -0.10);
    phGrp.add(nemesCrown);

    for (const nw of [-0.74, 0.74]) {
      const wing = new THREE.Mesh(phNemesWingG, nemesMat);
      wing.position.set(nw, 5.75, -0.08);
      wing.rotation.z = nw > 0 ? -0.18 : 0.18;
      phGrp.add(wing);

      const arm = new THREE.Mesh(phArmG, pharaohSkinMat);
      arm.position.set(nw * 1.15, 3.85, 0.35);
      phGrp.add(arm);
    }

    const uraeus = new THREE.Mesh(phUraeusG, polishedGoldMat);
    uraeus.position.set(0, 6.82, 0.58);
    phGrp.add(uraeus);

    templeGroup.add(phGrp);
  }

  // Twin Hanging Royal Ankh Banners on Outer Temple Wing Corners
  const tpBarG = new THREE.CylinderGeometry(0.07, 0.07, 2.0, 8);
  const tpBanG = new THREE.PlaneGeometry(1.65, 3.6, 2, 8);
  geometries.push(tpBarG, tpBanG);
  for (const bSide of [-1, 1]) {
    const bar = new THREE.Mesh(tpBarG, polishedGoldMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(bSide * 10.6, 6.55, 0.92);
    templeGroup.add(bar);

    const ban = new THREE.Mesh(tpBanG, bannerMat);
    ban.position.set(bSide * 10.6, 4.72, 0.96);
    ruinsExclude.add(ban);
    swayBanners.push({ mesh: ban, baseRotX: 0.04, phase: bSide > 0 ? 1.4 : 0.0 });
    templeGroup.add(ban);
  }

  // Sanctuary glow points baked cleanly into nearby vertex colors after geometry consolidation

  // ============================================================================
  // 5B. FULL BACKWARD TEMPLE EXTENSION: HYPOSTYLE HALL, CLERESTORY NAVE & INNER SANCTUM
  // ============================================================================
  // Stepped sandstone podium extending seamlessly behind the front facade
  const hallPodiumGeom = new THREE.BoxGeometry(22.6, 2.0, 7.6);
  const sanctumPodiumGeom = new THREE.BoxGeometry(17.4, 2.2, 6.6);
  const podiumTrimSideGeom = new THREE.BoxGeometry(0.45, 0.34, 7.8);
  geometries.push(hallPodiumGeom, sanctumPodiumGeom, podiumTrimSideGeom);

  const hallPodium = new THREE.Mesh(hallPodiumGeom, sandstoneMat);
  hallPodium.position.set(0, 0.65, -7.4);
  templeGroup.add(hallPodium);

  for (const sSide of [-1, 1]) {
    const pTrim = new THREE.Mesh(podiumTrimSideGeom, creamStoneMat);
    pTrim.position.set(sSide * 11.2, 1.68, -7.4);
    templeGroup.add(pTrim);
  }

  const sanctumPodium = new THREE.Mesh(sanctumPodiumGeom, sandstoneMat);
  sanctumPodium.position.set(0, 0.75, -14.3);
  templeGroup.add(sanctumPodium);

  reserveBox(centerX, templeZ - 7.4, 11.6, 3.9);
  reserveBox(centerX, templeZ - 14.3, 9.0, 3.4);

  // Hypostyle Hall Exterior Carved Side Walls, Buttress Pilasters & Glowing Torch Niches
  const hypSideWallGeom = new THREE.BoxGeometry(1.35, 5.2, 8.6);
  const hypSideFriezeGeom = new THREE.BoxGeometry(1.52, 0.50, 8.8);
  const hypPilasterGeom = new THREE.BoxGeometry(0.75, 5.35, 1.05);
  const hypSideWindowFrameGeom = new THREE.BoxGeometry(0.32, 2.1, 1.35);
  const hypSideWindowGlowGeom = new THREE.PlaneGeometry(1.05, 1.75);
  const hypSideRoofGeom = new THREE.BoxGeometry(6.2, 0.74, 8.9);
  const hypSideCorniceGeom = new THREE.BoxGeometry(6.7, 0.44, 9.4);
  geometries.push(
    hypSideWallGeom,
    hypSideFriezeGeom,
    hypPilasterGeom,
    hypSideWindowFrameGeom,
    hypSideWindowGlowGeom,
    hypSideRoofGeom,
    hypSideCorniceGeom
  );

  for (const side of [-1, 1]) {
    const sWall = new THREE.Mesh(hypSideWallGeom, hieroglyphMat);
    sWall.position.set(side * 10.25, 4.25, -6.5);
    templeGroup.add(sWall);

    const sFrieze = new THREE.Mesh(hypSideFriezeGeom, columnBandMat);
    sFrieze.position.set(side * 10.25, 6.72, -6.5);
    templeGroup.add(sFrieze);

    // Three projecting sandstone buttress pilasters along each exterior flank
    for (const pzOff of [-3.4, -6.5, -9.6]) {
      const pilaster = new THREE.Mesh(hypPilasterGeom, sandstoneMat);
      pilaster.position.set(side * 10.95, 4.32, pzOff);
      templeGroup.add(pilaster);
    }

    // Two warm glowing temple window niches recessed between exterior pilasters
    for (const wzOff of [-4.95, -8.05]) {
      const wFrame = new THREE.Mesh(hypSideWindowFrameGeom, creamStoneMat);
      wFrame.position.set(side * 10.95, 4.45, wzOff);
      templeGroup.add(wFrame);

      const wGlow = new THREE.Mesh(hypSideWindowGlowGeom, sanctuaryGlowMat);
      wGlow.position.set(side * 11.13, 4.45, wzOff);
      wGlow.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      wGlow.userData.noShadow = true;
      templeGroup.add(wGlow);
    }

    // Side aisle hypostyle roof + overhanging cream stone cavetto cornice
    const sideRoof = new THREE.Mesh(hypSideRoofGeom, sandstoneMat);
    sideRoof.position.set(side * 7.65, 7.22, -6.5);
    templeGroup.add(sideRoof);

    const sideCornice = new THREE.Mesh(hypSideCorniceGeom, creamStoneMat);
    sideCornice.position.set(side * 7.65, 7.72, -6.5);
    templeGroup.add(sideCornice);

    // Inner colonnade aisle columns supporting the side aisle roofs
    for (const czOff of [-4.2, -6.6, -9.0]) {
      buildEgyptianColumn(templeGroup, side * 5.25, 1.65, czOff, 4.95, 0.54, false, true);
    }
  }

  // Trailing oasis ivy along East side of the Hypostyle Temple roof
  const templeVineGeom = new THREE.DodecahedronGeometry(0.24, 0);
  geometries.push(templeVineGeom);
  for (const vz of [-3.8, -6.5, -9.2]) {
    for (let k = 0; k < 5; k++) {
      const leaf = new THREE.Mesh(templeVineGeom, k % 2 === 0 ? vineLeafMat : palmLeafLightMat);
      leaf.position.set(11.02 - k * 0.03, 7.68 - k * 0.38, vz + Math.sin(k) * 0.16);
      leaf.scale.setScalar(1.05 - k * 0.12);
      templeGroup.add(leaf);
    }
  }

  // Raised Central Clerestory Nave (columns, stone architrave beams, clerestory glow & upper nave roof)
  const naveArchitraveGeom = new THREE.BoxGeometry(1.45, 0.90, 8.2);
  const naveClerestoryWallGeom = new THREE.BoxGeometry(0.75, 2.05, 8.0);
  const naveClerestoryGlowGeom = new THREE.PlaneGeometry(6.4, 1.35);
  const naveMullionGeom = new THREE.BoxGeometry(0.92, 1.75, 0.42);
  const naveRoofGeom = new THREE.BoxGeometry(9.6, 0.76, 8.4);
  const naveFriezeGeom = new THREE.BoxGeometry(9.9, 0.42, 8.7);
  const naveCorniceGeom = new THREE.BoxGeometry(10.3, 0.48, 9.1);
  geometries.push(
    naveArchitraveGeom,
    naveClerestoryWallGeom,
    naveClerestoryGlowGeom,
    naveMullionGeom,
    naveRoofGeom,
    naveFriezeGeom,
    naveCorniceGeom
  );

  for (const side of [-1, 1]) {
    // Tall central nave hypostyle columns
    for (const nzOff of [-4.8, -8.2]) {
      buildEgyptianColumn(templeGroup, side * 3.1, 1.65, nzOff, 6.85, 0.60, false, true);
    }

    const archBeam = new THREE.Mesh(naveArchitraveGeom, sandstoneMat);
    archBeam.position.set(side * 3.1, 8.98, -6.7);
    templeGroup.add(archBeam);

    // Clerestory gallery band with glowing warm interior light behind carved stone mullions
    const clWall = new THREE.Mesh(naveClerestoryWallGeom, hieroglyphMat);
    clWall.position.set(side * 4.25, 8.55, -6.7);
    templeGroup.add(clWall);

    const clGlow = new THREE.Mesh(naveClerestoryGlowGeom, sanctuaryGlowMat);
    clGlow.position.set(side * 4.67, 8.65, -6.7);
    clGlow.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    clGlow.userData.noShadow = true;
    templeGroup.add(clGlow);

    for (const mzOff of [-4.1, -5.85, -7.55, -9.3]) {
      const mullion = new THREE.Mesh(naveMullionGeom, creamStoneMat);
      mullion.position.set(side * 4.42, 8.65, mzOff);
      templeGroup.add(mullion);
    }
  }

  const naveRoof = new THREE.Mesh(naveRoofGeom, sandstoneMat);
  naveRoof.position.set(0, 9.76, -6.7);
  templeGroup.add(naveRoof);

  const naveFrieze = new THREE.Mesh(naveFriezeGeom, columnBandMat);
  naveFrieze.position.set(0, 9.52, -6.7);
  templeGroup.add(naveFrieze);

  const naveCornice = new THREE.Mesh(naveCorniceGeom, creamStoneMat);
  naveCornice.position.set(0, 10.22, -6.7);
  templeGroup.add(naveCornice);

  // ============================================================================
  // INNER SANCTUM (HOLY OF HOLIES), REAR PYLONS & ROOFTOP SUN-ALTAR PAVILION
  // ============================================================================
  // Twin flanking Inner Sanctuary Pylon Towers framing the transition to the rear Naos
  const rearPylonBodyGeom = new THREE.BoxGeometry(3.8, 7.3, 3.0);
  const rearPylonFriezeGeom = new THREE.BoxGeometry(4.0, 0.50, 3.2);
  const rearPylonCorniceGeom = new THREE.BoxGeometry(4.45, 0.48, 3.6);
  geometries.push(rearPylonBodyGeom, rearPylonFriezeGeom, rearPylonCorniceGeom);

  for (const side of [-1, 1]) {
    const rPylon = new THREE.Mesh(rearPylonBodyGeom, hieroglyphMat);
    rPylon.position.set(side * 6.5, 5.45, -11.9);
    templeGroup.add(rPylon);

    const rFrieze = new THREE.Mesh(rearPylonFriezeGeom, columnBandMat);
    rFrieze.position.set(side * 6.5, 9.05, -11.9);
    templeGroup.add(rFrieze);

    const rCornice = new THREE.Mesh(rearPylonCorniceGeom, creamStoneMat);
    rCornice.position.set(side * 6.5, 9.50, -11.9);
    templeGroup.add(rCornice);
  }

  // Main Inner Sanctum (Naos) Hall with rear hieroglyphic walls, pilasters & glowing false-door apse
  const naosBodyGeom = new THREE.BoxGeometry(14.8, 6.7, 5.8);
  const naosFriezeGeom = new THREE.BoxGeometry(15.2, 0.52, 6.1);
  const naosCorniceGeom = new THREE.BoxGeometry(15.8, 0.56, 6.6);
  const naosCornerPilasterGeom = new THREE.BoxGeometry(1.15, 7.0, 1.15);
  const naosRearPortalGeom = new THREE.BoxGeometry(3.8, 4.8, 0.65);
  const naosRearGlowGeom = new THREE.PlaneGeometry(2.3, 3.7);
  geometries.push(
    naosBodyGeom,
    naosFriezeGeom,
    naosCorniceGeom,
    naosCornerPilasterGeom,
    naosRearPortalGeom,
    naosRearGlowGeom
  );

  const naosBody = new THREE.Mesh(naosBodyGeom, hieroglyphMat);
  naosBody.position.set(0, 5.2, -14.3);
  templeGroup.add(naosBody);

  const naosFrieze = new THREE.Mesh(naosFriezeGeom, columnBandMat);
  naosFrieze.position.set(0, 8.50, -14.3);
  templeGroup.add(naosFrieze);

  const naosCornice = new THREE.Mesh(naosCorniceGeom, creamStoneMat);
  naosCornice.position.set(0, 9.02, -14.3);
  templeGroup.add(naosCornice);

  // Corner sandstone pilasters on the Inner Sanctum
  for (const px of [-7.35, 7.35]) {
    for (const pz of [-11.55, -17.05]) {
      const pil = new THREE.Mesh(naosCornerPilasterGeom, sandstoneMat);
      pil.position.set(px, 5.3, pz);
      templeGroup.add(pil);
    }
  }

  // Rear Inner Sanctum Apse Portal + Golden Winged Sun Disc (complete 360° architecture)
  const rearPortal = new THREE.Mesh(naosRearPortalGeom, sandstoneMat);
  rearPortal.position.set(0, 4.25, -17.25);
  templeGroup.add(rearPortal);

  const rearPortalGlow = new THREE.Mesh(naosRearGlowGeom, sanctuaryGlowMat);
  rearPortalGlow.position.set(0, 4.10, -17.60);
  rearPortalGlow.rotation.y = Math.PI;
  rearPortalGlow.userData.noShadow = true;
  templeGroup.add(rearPortalGlow);

  const rearSunDisc = new THREE.Mesh(sunDiscGeom, polishedGoldMat);
  rearSunDisc.rotation.x = Math.PI / 2;
  rearSunDisc.position.set(0, 7.35, -17.32);
  templeGroup.add(rearSunDisc);

  for (const wSide of [-1, 1]) {
    const rWing = new THREE.Mesh(wingTriGeom, lapisLazuliMat);
    rWing.position.set(wSide * 1.38, 7.35, -17.28);
    rWing.rotation.z = wSide * 0.14;
    templeGroup.add(rWing);
  }

  // Stepped Rooftop Terrace + Sacred Sun-Altar Pavilion & Golden Pyramidion Crown
  const roofTerraceGeom = new THREE.BoxGeometry(11.4, 0.58, 4.6);
  const shrineRoofSlabGeom = new THREE.BoxGeometry(6.6, 0.56, 3.6);
  const shrineCorniceGeom = new THREE.BoxGeometry(7.1, 0.36, 4.0);
  const shrineCrownPyramidGeom = new THREE.ConeGeometry(1.95, 1.65, 4);
  const roofObeliskShaftGeom = new THREE.CylinderGeometry(0.24, 0.38, 1.9, 4);
  const roofObeliskTipGeom = new THREE.ConeGeometry(0.26, 0.65, 4);
  const roofAltarPedestalGeom = new THREE.CylinderGeometry(0.55, 0.72, 0.85, 10);
  const roofAltarFlameGeom = new THREE.ConeGeometry(0.36, 0.95, 8);
  geometries.push(
    roofTerraceGeom,
    shrineRoofSlabGeom,
    shrineCorniceGeom,
    shrineCrownPyramidGeom,
    roofObeliskShaftGeom,
    roofObeliskTipGeom,
    roofAltarPedestalGeom,
    roofAltarFlameGeom
  );

  const roofTerrace = new THREE.Mesh(roofTerraceGeom, sandstoneMat);
  roofTerrace.position.set(0, 9.58, -14.2);
  templeGroup.add(roofTerrace);

  // Four corner miniature obelisk finials framing the sanctum terrace
  for (const ox of [-5.8, 5.8]) {
    for (const oz of [-12.0, -16.4]) {
      const rShaft = new THREE.Mesh(roofObeliskShaftGeom, hieroglyphMat);
      rShaft.rotation.y = Math.PI / 4;
      rShaft.position.set(ox, 10.25, oz);
      templeGroup.add(rShaft);

      const rTip = new THREE.Mesh(roofObeliskTipGeom, polishedGoldMat);
      rTip.rotation.y = Math.PI / 4;
      rTip.position.set(ox, 11.52, oz);
      templeGroup.add(rTip);
    }
  }

  // 4-Column Open-Air Sacred Roof Shrine Pavilion atop the Inner Sanctum
  for (const sxOff of [-2.45, 2.45]) {
    for (const szOff of [-12.85, -15.35]) {
      buildEgyptianColumn(templeGroup, sxOff, 9.86, szOff, 2.05, 0.34, false, true);
    }
  }

  const shrineRoof = new THREE.Mesh(shrineRoofSlabGeom, sandstoneMat);
  shrineRoof.position.set(0, 12.84, -14.1);
  templeGroup.add(shrineRoof);

  const shrineCornice = new THREE.Mesh(shrineCorniceGeom, creamStoneMat);
  shrineCornice.position.set(0, 13.26, -14.1);
  templeGroup.add(shrineCornice);

  const shrineCrown = new THREE.Mesh(shrineCrownPyramidGeom, polishedGoldMat);
  shrineCrown.rotation.y = Math.PI / 4;
  shrineCrown.position.set(0, 14.22, -14.1);
  templeGroup.add(shrineCrown);

  // Sacred rooftop eternal brazier altar inside the Sun-Altar Pavilion
  const roofAltarCoreGeom = new THREE.ConeGeometry(0.18, 0.58, 8);
  geometries.push(roofAltarCoreGeom);

  const roofAltarPed = new THREE.Mesh(roofAltarPedestalGeom, bronzeMat);
  roofAltarPed.position.set(0, 10.28, -14.1);
  templeGroup.add(roofAltarPed);

  const roofAltarFlame = new THREE.Mesh(roofAltarFlameGeom, fireOuterMat);
  roofAltarFlame.position.set(0, 11.12, -14.1);
  ruinsExclude.add(roofAltarFlame);
  templeGroup.add(roofAltarFlame);

  const roofAltarCore = new THREE.Mesh(roofAltarCoreGeom, fireCoreMat);
  roofAltarCore.position.set(0, 11.02, -14.1);
  ruinsExclude.add(roofAltarCore);
  templeGroup.add(roofAltarCore);

  const roofBrazierFlame = { outer: roofAltarFlame, core: roofAltarCore, phase: 1.7 };

  ruinsModelGroup.add(templeGroup);

  // ============================================================================
  // 6. WEST & EAST HYPOSTYLE COLONNADE HALLS + SECONDARY OUTER PYLONS
  // ============================================================================
  const buildHypostyleWing = (wx: number, wz: number, faceDir: number, withVines: boolean) => {
    reserveBox(wx, wz, 2.9, 5.9);
    const wGrp = new THREE.Group();
    wGrp.position.set(wx, groundYAt(wx, wz), wz);

    // Elevated stepped sandstone terrace base
    const terrG = new THREE.BoxGeometry(5.2, 0.92, 11.4);
    const backWallG = new THREE.BoxGeometry(1.15, 5.4, 10.8);
    const roofG = new THREE.BoxGeometry(5.3, 0.98, 11.6);
    const corniceG = new THREE.BoxGeometry(5.8, 0.42, 12.1);
    const sconceG = new THREE.PlaneGeometry(1.1, 1.6);
    geometries.push(terrG, backWallG, roofG, corniceG, sconceG);

    const terr = new THREE.Mesh(terrG, sandstoneMat);
    terr.position.y = 0.46;
    wGrp.add(terr);

    // Outer back wall with hieroglyphic reliefs + warm glowing fire alcoves
    const backWall = new THREE.Mesh(backWallG, hieroglyphMat);
    backWall.position.set(-faceDir * 1.85, 3.62, 0);
    wGrp.add(backWall);

    for (const szOff of [-2.6, 2.6]) {
      const glow = new THREE.Mesh(sconceG, sanctuaryGlowMat);
      glow.position.set(-faceDir * 1.25, 3.2, szOff);
      glow.rotation.y = faceDir > 0 ? Math.PI / 2 : -Math.PI / 2;
      glow.userData.noShadow = true;
      wGrp.add(glow);
    }

    // 4 Monumental Egyptian columns facing the central courtyard
    [-4.3, -1.45, 1.45, 4.3].forEach((cz) => {
      buildEgyptianColumn(wGrp, faceDir * 1.45, 0.92, cz, 5.3, 0.62, false, true);
    });

    // Heavy stone architrave roof slab + cornice
    const roof = new THREE.Mesh(roofG, sandstoneMat);
    roof.position.set(0, 6.72, 0);
    wGrp.add(roof);

    const cornice = new THREE.Mesh(corniceG, creamStoneMat);
    cornice.position.set(0, 7.42, 0);
    wGrp.add(cornice);

    // Cascading emerald ivy vines along roof cornice on East pavilion
    if (withVines) {
      const vineLeafG = new THREE.DodecahedronGeometry(0.24, 0);
      geometries.push(vineLeafG);
      for (const vz of [-4.2, -1.8, 0.9, 3.5]) {
        for (let k = 0; k < 5; k++) {
          const leaf = new THREE.Mesh(vineLeafG, k % 2 === 0 ? vineLeafMat : palmLeafLightMat);
          leaf.position.set(faceDir * (2.68 - k * 0.04), 7.28 - k * 0.36, vz + Math.sin(k) * 0.18);
          leaf.scale.setScalar(1.05 - k * 0.12);
          wGrp.add(leaf);
        }
      }
    }

    ruinsModelGroup.add(wGrp);
  };

  buildHypostyleWing(pxCoord(-16.6), pzCoord(-4.2), 1, false);
  buildHypostyleWing(pxCoord(16.6), pzCoord(-4.2), -1, true);

  // Outer Flanking Pylon Gatehouses framing NW & NE back-corners (matching reference depth)
  const nwPylonX = pxCoord(-20.6);
  const nwPylonZ = pzCoord(-13.4);
  reserveBox(nwPylonX, nwPylonZ, 3.2, 2.8);
  buildPylonTower(
    ruinsModelGroup,
    nwPylonX,
    groundYAt(nwPylonX, nwPylonZ),
    nwPylonZ,
    5.4,
    7.2,
    4.6,
    0.34,
    true,
    1,
    swayBanners,
    0.9
  );

  const nePylonX = pxCoord(20.6);
  const nePylonZ = pzCoord(-13.4);
  reserveBox(nePylonX, nePylonZ, 3.2, 2.8);
  buildPylonTower(
    ruinsModelGroup,
    nePylonX,
    groundYAt(nePylonX, nePylonZ),
    nePylonZ,
    5.4,
    7.2,
    4.6,
    -0.34,
    true,
    1,
    swayBanners,
    2.4
  );

  // Mid-Outer West & East Colonnade Extensions (filling side frame edges cleanly!)
  const buildOuterSideRuins = (ox: number, oz: number, rotY: number) => {
    reserveBox(ox, oz, 3.4, 2.6);
    const oGrp = new THREE.Group();
    oGrp.position.set(ox, groundYAt(ox, oz), oz);
    oGrp.rotation.y = rotY;
    const baseG = new THREE.BoxGeometry(6.2, 0.85, 3.6);
    const lintG = new THREE.BoxGeometry(5.8, 0.92, 2.1);
    geometries.push(baseG, lintG);
    const b = new THREE.Mesh(baseG, weatheredSandstoneMat);
    b.position.y = 0.425;
    oGrp.add(b);
    buildEgyptianColumn(oGrp, -1.9, 0.85, 0, 4.9, 0.58, false, true);
    buildEgyptianColumn(oGrp, 1.9, 0.85, 0, 4.9, 0.58, false, true);
    const l = new THREE.Mesh(lintG, creamStoneMat);
    l.position.y = 6.2;
    oGrp.add(l);
    ruinsModelGroup.add(oGrp);
  };

  buildOuterSideRuins(pxCoord(-23.2), pzCoord(0.5), 1.38);
  buildOuterSideRuins(pxCoord(23.2), pzCoord(0.5), -1.38);

  // ============================================================================
  // 7. TWIN LARGE SEATED BLACK-GRANITE ANUBIS JACKAL GUARDIANS (MID-WEST & MID-EAST)
  // ============================================================================
  const anubBase1G = new THREE.BoxGeometry(3.4, 0.48, 3.6);
  const anubBase2G = new THREE.BoxGeometry(2.65, 1.25, 2.85);
  const anubCapG = new THREE.BoxGeometry(2.95, 0.28, 3.15);
  const anubHaunchG = new THREE.SphereGeometry(0.76, 14, 12);
  const anubTorsoG = new THREE.CylinderGeometry(0.46, 0.68, 1.75, 14);
  const anubHeadG = new THREE.SphereGeometry(0.42, 14, 12);
  const anubSnoutG = new THREE.CylinderGeometry(0.14, 0.24, 0.68, 10);
  const anubEarG = new THREE.ConeGeometry(0.16, 0.82, 4);
  const anubLegG = new THREE.CylinderGeometry(0.15, 0.13, 1.38, 10);
  const anubPawG = new THREE.SphereGeometry(0.19, 10, 8);
  const anubCollarG = new THREE.TorusGeometry(0.48, 0.10, 8, 16);
  const anubPectoralG = new THREE.BoxGeometry(0.38, 0.48, 0.12);
  const anubEyeG = new THREE.SphereGeometry(0.06, 8, 8);
  const anubTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.24, -0.68),
    new THREE.Vector3(0.54, 0.24, -0.50),
    new THREE.Vector3(0.72, 0.26, 0.08),
    new THREE.Vector3(0.52, 0.28, 0.64),
  ]);
  const anubTailG = new THREE.TubeGeometry(anubTailCurve, 14, 0.10, 8, false);
  geometries.push(
    anubBase1G,
    anubBase2G,
    anubCapG,
    anubHaunchG,
    anubTorsoG,
    anubHeadG,
    anubSnoutG,
    anubEarG,
    anubLegG,
    anubPawG,
    anubCollarG,
    anubPectoralG,
    anubEyeG,
    anubTailG
  );

  const buildAnubisGuardian = (cx: number, cz: number, rotY: number) => {
    reserveCircle(cx, cz, 2.35);
    const anubis = new THREE.Group();
    anubis.position.set(cx, groundYAt(cx, cz), cz);
    anubis.rotation.y = rotY;

    const p1 = new THREE.Mesh(anubBase1G, sandstoneMat);
    p1.position.y = 0.24;
    anubis.add(p1);

    const p2 = new THREE.Mesh(anubBase2G, hieroglyphMat);
    p2.position.y = 1.105;
    anubis.add(p2);

    const pCap = new THREE.Mesh(anubCapG, creamStoneMat);
    pCap.position.y = 1.87;
    anubis.add(pCap);

    const figure = new THREE.Group();
    figure.position.y = 2.01;

    const haunch = new THREE.Mesh(anubHaunchG, obsidianGuardianMat);
    haunch.scale.set(0.95, 0.84, 1.18);
    haunch.position.set(0, 0.48, -0.28);
    figure.add(haunch);

    const torso = new THREE.Mesh(anubTorsoG, obsidianGuardianMat);
    torso.position.set(0, 1.18, -0.05);
    torso.rotation.x = 0.12;
    figure.add(torso);

    const head = new THREE.Mesh(anubHeadG, obsidianGuardianMat);
    head.scale.set(0.90, 1.02, 1.12);
    head.position.set(0, 2.26, 0.16);
    figure.add(head);

    // Iconic Elongated Anubis Jackal Snout
    const snout = new THREE.Mesh(anubSnoutG, obsidianGuardianMat);
    snout.rotation.x = Math.PI / 2 + 0.10;
    snout.position.set(0, 2.18, 0.62);
    figure.add(snout);

    // Tall Upright Pointed Jackal Ears + Golden Eyes + Paws
    for (const ex of [-0.21, 0.21]) {
      const ear = new THREE.Mesh(anubEarG, obsidianGuardianMat);
      ear.position.set(ex, 2.94, 0.08);
      ear.rotation.z = ex > 0 ? -0.08 : 0.08;
      ear.rotation.y = Math.PI / 4;
      figure.add(ear);

      const eye = new THREE.Mesh(anubEyeG, polishedGoldMat);
      eye.position.set(ex * 0.78, 2.34, 0.48);
      figure.add(eye);

      const leg = new THREE.Mesh(anubLegG, obsidianGuardianMat);
      leg.position.set(ex * 1.32, 0.72, 0.46);
      figure.add(leg);

      const paw = new THREE.Mesh(anubPawG, obsidianGuardianMat);
      paw.scale.set(1.0, 0.65, 1.40);
      paw.position.set(ex * 1.32, 0.12, 0.62);
      figure.add(paw);
    }

    const tail = new THREE.Mesh(anubTailG, obsidianGuardianMat);
    figure.add(tail);

    // Ornate Gold Usekh Collar & Golden Pectoral Crest
    const collar = new THREE.Mesh(anubCollarG, polishedGoldMat);
    collar.rotation.x = Math.PI * 0.40;
    collar.position.set(0, 1.88, 0.16);
    figure.add(collar);

    const pectoral = new THREE.Mesh(anubPectoralG, polishedGoldMat);
    pectoral.position.set(0, 1.56, 0.56);
    figure.add(pectoral);

    anubis.add(figure);
    ruinsModelGroup.add(anubis);
  };

  buildAnubisGuardian(pxCoord(-13.4), pzCoord(-0.8), 0.78);
  buildAnubisGuardian(pxCoord(13.4), pzCoord(-0.8), -0.78);

  // ============================================================================
  // 8. TWIN SYMMETRICAL CIRCULAR TURQUOISE FOUNTAINS (MID-SW & MID-SE COURTYARD)
  // ============================================================================
  const animatedWaterSurfaces: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
  const animatedFountainJets: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];

  const lotusPadGeom = new THREE.CylinderGeometry(0.44, 0.44, 0.045, 12, 1, false, 0.28, Math.PI * 1.72);
  const lotusFlowerGeom = new THREE.ConeGeometry(0.24, 0.26, 6);
  const reedStalkGeom = new THREE.CylinderGeometry(0.032, 0.048, 1.55, 6);
  const reedTipGeom = new THREE.CylinderGeometry(0.055, 0.045, 0.30, 6);
  geometries.push(lotusPadGeom, lotusFlowerGeom, reedStalkGeom, reedTipGeom);

  const buildCircularFountain = (fx: number, fz: number, radius: number, phaseOffset: number) => {
    reserveCircle(fx, fz, radius + 0.85);
    const fGrp = new THREE.Group();
    fGrp.position.set(fx, groundYAt(fx, fz), fz);

    const outerStepG = new THREE.CylinderGeometry(radius + 0.55, radius + 0.72, 0.24, 24);
    const baseWallG = new THREE.CylinderGeometry(radius + 0.24, radius + 0.40, 0.56, 24);
    const rimG = new THREE.TorusGeometry(radius, 0.38, 10, 26);
    const blueRimG = new THREE.TorusGeometry(radius + 0.16, 0.11, 8, 26);
    const waterG = new THREE.CircleGeometry(radius - 0.15, 28);
    geometries.push(outerStepG, baseWallG, rimG, blueRimG, waterG);

    const step = new THREE.Mesh(outerStepG, sandstoneMat);
    step.position.y = 0.12;
    fGrp.add(step);

    const wall = new THREE.Mesh(baseWallG, creamStoneMat);
    wall.position.y = 0.30;
    fGrp.add(wall);

    const rim = new THREE.Mesh(rimG, creamStoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.56;
    fGrp.add(rim);

    // Egyptian blue ceramic decorative trim ring
    const blueTrim = new THREE.Mesh(blueRimG, ceramicTealMat);
    blueTrim.rotation.x = Math.PI / 2;
    blueTrim.position.y = 0.56;
    fGrp.add(blueTrim);

    const water = new THREE.Mesh(waterG, turquoiseWaterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.49;
    ruinsExclude.add(water);
    animatedWaterSurfaces.push({ mesh: water, baseY: 0.49, phase: phaseOffset });
    fGrp.add(water);

    // Central Spout Pedestal + Animated Water Jet Plume & Arcs
    const colG = new THREE.CylinderGeometry(0.32, 0.48, 1.65, 12);
    const bowlG = new THREE.CylinderGeometry(0.86, 0.34, 0.34, 14);
    const plumeG = new THREE.ConeGeometry(0.32, 1.30, 12);
    const splashRingG = new THREE.TorusGeometry(0.80, 0.085, 8, 18);
    geometries.push(colG, bowlG, plumeG, splashRingG);

    const spoutCol = new THREE.Mesh(colG, creamStoneMat);
    spoutCol.position.y = 0.84;
    fGrp.add(spoutCol);

    const spoutBowl = new THREE.Mesh(bowlG, creamStoneMat);
    spoutBowl.position.y = 1.62;
    fGrp.add(spoutBowl);

    const jetParts: THREE.BufferGeometry[] = [];
    const plumePart = plumeG.clone();
    plumePart.rotateX(Math.PI);
    plumePart.translate(0, 0.42, 0);
    jetParts.push(plumePart);

    for (let j = 0; j < 4; j++) {
      const ang = (j * Math.PI * 2) / 4 + 0.4;
      const arcCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.62, 0),
        new THREE.Vector3(Math.cos(ang) * 0.52, 0.42, Math.sin(ang) * 0.52),
        new THREE.Vector3(Math.cos(ang) * 0.90, -1.42, Math.sin(ang) * 0.90),
      ]);
      jetParts.push(new THREE.TubeGeometry(arcCurve, 10, 0.08, 6, false));
    }
    const mergedJetGeom = BufferGeometryUtils.mergeGeometries(jetParts, false)!;
    jetParts.forEach((p) => p.dispose());
    geometries.push(mergedJetGeom);

    const jetMesh = new THREE.Mesh(mergedJetGeom, waterFoamMat);
    jetMesh.position.y = 1.98;
    ruinsExclude.add(jetMesh);
    animatedFountainJets.push({ mesh: jetMesh, baseY: 1.98, phase: phaseOffset });
    fGrp.add(jetMesh);

    const splash = new THREE.Mesh(splashRingG, waterFoamMat);
    splash.rotation.x = Math.PI / 2;
    splash.position.y = 0.52;
    splash.userData.noShadow = true;
    fGrp.add(splash);

    // Floating Lily Pads & Pink Lotus Blossoms
    [
      { x: -radius * 0.48, z: -radius * 0.30, flower: true, r: 0.4 },
      { x: radius * 0.44, z: -radius * 0.36, flower: false, r: 1.8 },
      { x: -radius * 0.25, z: radius * 0.48, flower: true, r: 3.1 },
      { x: radius * 0.46, z: radius * 0.38, flower: true, r: 4.5 },
    ].forEach((ps) => {
      const pad = new THREE.Mesh(lotusPadGeom, vineLeafMat);
      pad.position.set(ps.x, 0.53, ps.z);
      pad.rotation.y = ps.r;
      fGrp.add(pad);

      if (ps.flower) {
        const fl = new THREE.Mesh(lotusFlowerGeom, lotusPetalMat);
        fl.rotation.x = Math.PI;
        fl.position.set(ps.x + 0.04, 0.65, ps.z - 0.03);
        fGrp.add(fl);
      }
    });

    // Edge reeds cluster on outer rim
    for (const rOff of [
      { x: -radius * 0.88, z: radius * 0.42 },
      { x: radius * 0.86, z: -radius * 0.46 },
    ]) {
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2;
        const rx = rOff.x + Math.cos(ang) * 0.24;
        const rz = rOff.z + Math.sin(ang) * 0.24;
        const stalk = new THREE.Mesh(reedStalkGeom, vineLeafMat);
        stalk.position.set(rx, 0.78, rz);
        stalk.rotation.set(Math.sin(ang) * 0.14, 0, Math.cos(ang) * 0.14);
        fGrp.add(stalk);

        const tip = new THREE.Mesh(reedTipGeom, reedTipMat);
        tip.position.set(rx - Math.cos(ang) * 0.10, 1.48, rz + Math.sin(ang) * 0.10);
        tip.rotation.copy(stalk.rotation);
        fGrp.add(tip);
      }
    }

    ruinsModelGroup.add(fGrp);
  };

  buildCircularFountain(fountWestX, fountWestZ, 3.05, 0.0);
  buildCircularFountain(fountEastX, fountEastZ, 3.05, 1.8);

  // ============================================================================
  // 9. DENSE FOREGROUND PYLONS, STEPPED TERRACES, COLUMNS & RUINS (SW & SE)
  // ============================================================================
  // SW Foreground Monumental Terrace + Staircase + Ankh Pylon Gatehouse
  const swPylonX = pxCoord(-19.2);
  const swPylonZ = pzCoord(8.4);
  reserveBox(swPylonX, swPylonZ, 3.3, 2.8);
  buildPylonTower(
    ruinsModelGroup,
    swPylonX,
    groundYAt(swPylonX, swPylonZ),
    swPylonZ,
    5.4,
    6.6,
    4.6,
    0.42,
    true,
    1,
    swayBanners,
    3.1
  );

  const swStairX = pxCoord(-19.2);
  const swStairZ = pzCoord(13.2);
  reserveBox(swStairX, swStairZ, 3.2, 2.3);
  buildStoneStaircase(ruinsModelGroup, swStairX, -0.54, swStairZ, 5.2, 6, 0.18, 0.56, 0.22);

  // SW Lower-Left Corner Monumental Pillar Ruin with Blue-Gold Band & Banner
  const swCornerPillarX = pxCoord(-23.2);
  const swCornerPillarZ = pzCoord(13.8);
  reserveBox(swCornerPillarX, swCornerPillarZ, 2.6, 2.6);
  buildPylonTower(
    ruinsModelGroup,
    swCornerPillarX,
    groundYAt(swCornerPillarX, swCornerPillarZ),
    swCornerPillarZ,
    4.2,
    6.4,
    4.2,
    0.25,
    true,
    1,
    swayBanners,
    4.0
  );

  // SE Foreground Monumental Terrace + Staircase + Ankh Pylon + Grand Column
  const sePylonX = pxCoord(19.2);
  const sePylonZ = pzCoord(8.4);
  reserveBox(sePylonX, sePylonZ, 3.3, 2.8);
  buildPylonTower(
    ruinsModelGroup,
    sePylonX,
    groundYAt(sePylonX, sePylonZ),
    sePylonZ,
    5.4,
    6.6,
    4.6,
    -0.42,
    true,
    1,
    swayBanners,
    4.7
  );

  const seStairX = pxCoord(19.2);
  const seStairZ = pzCoord(13.2);
  reserveBox(seStairX, seStairZ, 3.2, 2.3);
  buildStoneStaircase(ruinsModelGroup, seStairX, -0.54, seStairZ, 5.2, 6, 0.18, 0.56, -0.22);

  // Prominent SE Foreground Monumental Egyptian Column (bottom-right anchor)
  const seColX = pxCoord(23.0);
  const seColZ = pzCoord(13.8);
  reserveCircle(seColX, seColZ, 2.2);
  buildEgyptianColumn(ruinsModelGroup, seColX, groundYAt(seColX, seColZ), seColZ, 6.4, 0.92, false, true);

  // ============================================================================
  // 10. OUTER NILE OASIS CANALS, TALL HIEROGLYPHIC OBELISKS & MONUMENTAL PYRAMIDS
  // ============================================================================
  // Winding Nile Turquoise Oasis Canals curving behind NW and NE wings
  const canalWaterG = new THREE.PlaneGeometry(24, 5.8, 2, 1);
  const canalBankG = new THREE.BoxGeometry(25, 0.32, 0.65);
  geometries.push(canalWaterG, canalBankG);

  const buildOasisCanal = (cx: number, cz: number, rotY: number) => {
    const cGrp = new THREE.Group();
    cGrp.position.set(cx, -0.02, cz);
    cGrp.rotation.y = rotY;

    const wMesh = new THREE.Mesh(canalWaterG, turquoiseWaterMat);
    wMesh.rotation.x = -Math.PI / 2;
    wMesh.position.y = 0.03;
    ruinsExclude.add(wMesh);
    animatedWaterSurfaces.push({ mesh: wMesh, baseY: 0.03, phase: cx * 0.1 });
    cGrp.add(wMesh);

    for (const s of [-3.1, 3.1]) {
      const bank = new THREE.Mesh(canalBankG, weatheredSandstoneMat);
      bank.position.set(0, 0.08, s);
      cGrp.add(bank);
    }

    ruinsModelGroup.add(cGrp);
  };

  buildOasisCanal(pxCoord(-27.0), pzCoord(-22.5), -0.18);
  buildOasisCanal(pxCoord(27.0), pzCoord(-22.5), 0.18);

  // Tall Carved Hieroglyphic Obelisks with Metallic Gold Pyramidions
  const obBaseG = new THREE.BoxGeometry(2.6, 1.0, 2.6);
  const obShaftG = new THREE.CylinderGeometry(0.55, 0.96, 8.6, 4);
  const obTipG = new THREE.ConeGeometry(0.56, 1.45, 4);
  geometries.push(obBaseG, obShaftG, obTipG);

  const buildObelisk = (ox: number, oz: number, scale = 1.0) => {
    reserveCircle(ox, oz, 1.75 * scale);
    const ob = new THREE.Group();
    ob.position.set(ox, groundYAt(ox, oz), oz);
    ob.scale.setScalar(scale);

    const b = new THREE.Mesh(obBaseG, creamStoneMat);
    b.position.y = 0.5;
    ob.add(b);

    const shaft = new THREE.Mesh(obShaftG, hieroglyphMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 5.3;
    ob.add(shaft);

    const tip = new THREE.Mesh(obTipG, polishedGoldMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 10.32;
    ob.add(tip);

    ruinsModelGroup.add(ob);
  };

  buildObelisk(pxCoord(-25.5), pzCoord(-26.8), 1.05);
  buildObelisk(pxCoord(-15.5), pzCoord(-26.2), 0.92);
  buildObelisk(pxCoord(16.2), pzCoord(-26.2), 0.95);
  buildObelisk(pxCoord(26.5), pzCoord(-25.8), 1.08);

  // Monumental Desert Pyramids along Far North-West & North-East Horizon
  const buildPyramid = (px: number, pz: number, baseSize: number, height: number, rotY = 0) => {
    const pyrG = new THREE.ConeGeometry(baseSize * 0.71, height, 4);
    const capG = new THREE.ConeGeometry(baseSize * 0.13, height * 0.18, 4);
    geometries.push(pyrG, capG);

    const pGrp = new THREE.Group();
    pGrp.position.set(px, groundYAt(px, pz) - 0.15, pz);
    pGrp.rotation.y = rotY + Math.PI / 4;

    const pyr = new THREE.Mesh(pyrG, pyramidMat);
    pyr.position.y = height * 0.5;
    pyr.userData.noShadow = true;
    pGrp.add(pyr);

    const cap = new THREE.Mesh(capG, polishedGoldMat);
    cap.position.y = height * 0.92;
    cap.userData.noShadow = true;
    pGrp.add(cap);

    ruinsModelGroup.add(pGrp);
  };

  buildPyramid(pxCoord(-36.0), pzCoord(-42.0), 22.0, 15.5, 0.12);
  buildPyramid(pxCoord(-20.0), pzCoord(-46.0), 17.5, 12.2, -0.08);
  buildPyramid(pxCoord(24.0), pzCoord(-42.0), 23.5, 16.5, -0.14);
  buildPyramid(pxCoord(41.0), pzCoord(-40.0), 18.0, 12.6, 0.18);

  // Distant Outer Edge Temple Archway (NE & NW desert rim)
  const buildDistantArch = (ax: number, az: number, rotY: number) => {
    reserveCircle(ax, az, 2.2);
    const aGrp = new THREE.Group();
    aGrp.position.set(ax, groundYAt(ax, az), az);
    aGrp.rotation.y = rotY;
    const pG = new THREE.BoxGeometry(1.1, 3.6, 1.1);
    const lG = new THREE.BoxGeometry(4.2, 0.72, 1.3);
    geometries.push(pG, lG);
    for (const s of [-1.4, 1.4]) {
      const p = new THREE.Mesh(pG, weatheredSandstoneMat);
      p.position.set(s, 1.8, 0);
      aGrp.add(p);
    }
    const l = new THREE.Mesh(lG, creamStoneMat);
    l.position.set(0, 3.95, 0);
    aGrp.add(l);
    ruinsModelGroup.add(aGrp);
  };
  buildDistantArch(pxCoord(31.5), pzCoord(-15.2), -0.35);
  buildDistantArch(pxCoord(-31.0), pzCoord(-14.5), 0.38);

  // ============================================================================
  // 11. ORNATE BRONZE TRIPOD BRAZIERS (COLLISION-CHECKED, GOLDEN FLAMES)
  // ============================================================================
  const brazierBowlPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.18, 0),
    new THREE.Vector2(0.48, 0.14),
    new THREE.Vector2(0.84, 0.42),
    new THREE.Vector2(1.06, 0.74),
    new THREE.Vector2(1.12, 0.84),
    new THREE.Vector2(0.75, 0.46),
  ];
  const brazierBowlGeom = new THREE.LatheGeometry(brazierBowlPoints, 16);
  const tripodLegGeom = new THREE.CylinderGeometry(0.075, 0.105, 1.48, 8);
  const brazierRingGeom = new THREE.TorusGeometry(0.56, 0.055, 6, 14);
  const emberBedGeom = new THREE.SphereGeometry(0.58, 10, 6);
  const outerFlameGeom = new THREE.ConeGeometry(0.48, 1.32, 10);
  const coreFlameGeom = new THREE.ConeGeometry(0.24, 0.82, 8);
  geometries.push(
    brazierBowlGeom,
    tripodLegGeom,
    brazierRingGeom,
    emberBedGeom,
    outerFlameGeom,
    coreFlameGeom
  );

  const brazierFlames: Array<{ outer: THREE.Mesh; core: THREE.Mesh; phase: number }> = [
    roofBrazierFlame,
  ];

  const buildBrazier = (x: number, z: number, phase: number) => {
    const placed = tryReserveNearby(x, z, 1.15, 0.65);
    if (!placed) return;
    const brGroup = new THREE.Group();
    brGroup.position.set(placed.x, groundYAt(placed.x, placed.z), placed.z);

    for (let l = 0; l < 3; l++) {
      const ang = (l * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(tripodLegGeom, bronzeMat);
      leg.position.set(Math.cos(ang) * 0.42, 0.68, Math.sin(ang) * 0.42);
      leg.rotation.set(Math.sin(ang) * 0.22, 0, -Math.cos(ang) * 0.22);
      brGroup.add(leg);
    }

    const braceRing = new THREE.Mesh(brazierRingGeom, bronzeMat);
    braceRing.rotation.x = Math.PI / 2;
    braceRing.position.y = 0.60;
    brGroup.add(braceRing);

    const bowl = new THREE.Mesh(brazierBowlGeom, bronzeMat);
    bowl.position.y = 1.22;
    brGroup.add(bowl);

    const embers = new THREE.Mesh(emberBedGeom, emberMat);
    embers.scale.set(1, 0.34, 1);
    embers.position.y = 1.76;
    embers.userData.noShadow = true;
    brGroup.add(embers);

    const outerFlame = new THREE.Mesh(outerFlameGeom, fireOuterMat);
    outerFlame.position.y = 2.24;
    ruinsExclude.add(outerFlame);
    brGroup.add(outerFlame);

    const coreFlame = new THREE.Mesh(coreFlameGeom, fireCoreMat);
    coreFlame.position.y = 2.08;
    ruinsExclude.add(coreFlame);
    brGroup.add(coreFlame);

    brazierFlames.push({ outer: outerFlame, core: coreFlame, phase });
    ruinsModelGroup.add(brGroup);
  };

  buildBrazier(pxCoord(-11.4), pzCoord(-7.6), 0.0);
  buildBrazier(pxCoord(11.4), pzCoord(-7.6), 1.1);
  buildBrazier(pxCoord(-11.6), pzCoord(9.2), 2.2);
  buildBrazier(pxCoord(11.6), pzCoord(9.2), 3.3);
  buildBrazier(pxCoord(-4.6), pzCoord(-11.4), 0.7);
  buildBrazier(pxCoord(4.6), pzCoord(-11.4), 2.8);

  // ============================================================================
  // 12. LUSH TWO-TONE EMERALD DATE PALMS (AROUND COURTYARD, OASIS CANALS & FOREGROUND)
  // ============================================================================
  const buildFrondBladeGeom = (): THREE.BufferGeometry => {
    const geom = new THREE.PlaneGeometry(0.95, 3.1, 2, 7);
    const p = geom.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const ly = p.getY(i) + 1.55;
      const t = ly / 3.1;
      const taper = Math.sin(Math.min(1, t * 1.06) * Math.PI);
      const archZ = -t * t * 1.38;
      const midribLift = (1 - Math.abs(lx) * 1.4) * 0.14;
      p.setX(i, lx * (0.25 + taper * 0.95));
      p.setY(i, ly);
      p.setZ(i, archZ + midribLift);
    }
    geom.computeVertexNormals();
    return geom;
  };
  const curvedFrondGeom = buildFrondBladeGeom();
  const dateClusterGeom = new THREE.SphereGeometry(0.22, 8, 6);
  geometries.push(curvedFrondGeom, dateClusterGeom);

  const buildDatePalm = (x: number, z: number, h = 6.2, leanX = 0.75, leanZ = 0.3) => {
    const placed = tryReserveNearby(x, z, 1.30, 0.75);
    if (!placed) return;
    const palm = new THREE.Group();
    palm.position.set(placed.x, groundYAt(placed.x, placed.z) - 0.06, placed.z);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(leanX * 0.25, h * 0.35, leanZ * 0.25),
      new THREE.Vector3(leanX * 0.65, h * 0.72, leanZ * 0.65),
      new THREE.Vector3(leanX, h, leanZ),
    ]);
    const trunkGeom = new THREE.TubeGeometry(curve, 12, 0.28, 8, false);
    const tPos = trunkGeom.attributes.position;
    const tmpVec = new THREE.Vector3();
    const cPt = new THREE.Vector3();
    for (let i = 0; i < tPos.count; i++) {
      tmpVec.fromBufferAttribute(tPos, i);
      const frac = Math.min(1, Math.max(0, tmpVec.y / h));
      curve.getPointAt(frac, cPt);
      const scaleR = 1.30 - frac * 0.58;
      tmpVec.sub(cPt).multiplyScalar(scaleR).add(cPt);
      tPos.setXYZ(i, tmpVec.x, tmpVec.y, tmpVec.z);
    }
    trunkGeom.computeVertexNormals();
    geometries.push(trunkGeom);

    palm.add(new THREE.Mesh(trunkGeom, palmTrunkMat));

    const crown = new THREE.Group();
    crown.position.set(leanX, h - 0.08, leanZ);

    for (let d = 0; d < 4; d++) {
      const dang = (d * Math.PI * 2) / 4;
      const dates = new THREE.Mesh(dateClusterGeom, polishedGoldMat);
      dates.scale.set(0.85, 1.45, 0.85);
      dates.position.set(Math.cos(dang) * 0.32, -0.32, Math.sin(dang) * 0.32);
      crown.add(dates);
    }

    for (let f = 0; f < 14; f++) {
      const tier = f < 8 ? 0 : 1;
      const angle = (f * Math.PI * 2) / (tier === 0 ? 8 : 6) + tier * 0.4;
      const frond = new THREE.Mesh(curvedFrondGeom, tier === 0 ? palmLeafMat : palmLeafLightMat);
      frond.rotation.order = 'YXZ';
      frond.rotation.y = angle;
      frond.rotation.x = tier === 0 ? 1.12 : 0.60;
      frond.scale.setScalar(tier === 0 ? 1.0 : 0.78);
      crown.add(frond);
    }

    palm.add(crown);
    ruinsModelGroup.add(palm);
  };

  // Courtyard flanking & foreground framing date palms
  buildDatePalm(pxCoord(-15.5), pzCoord(10.5), 6.0, 0.80, -0.35);
  buildDatePalm(pxCoord(15.5), pzCoord(10.5), 6.0, -0.80, -0.35);
  buildDatePalm(pxCoord(-11.2), pzCoord(14.8), 5.6, 0.55, -0.45);
  buildDatePalm(pxCoord(11.2), pzCoord(14.8), 5.6, -0.55, -0.45);
  buildDatePalm(pxCoord(-23.8), pzCoord(7.4), 6.8, 0.85, 0.25);
  buildDatePalm(pxCoord(23.8), pzCoord(7.4), 6.8, -0.85, 0.25);
  buildDatePalm(pxCoord(-26.5), pzCoord(-6.5), 6.6, 0.65, 0.25);
  buildDatePalm(pxCoord(26.5), pzCoord(-6.5), 6.6, -0.65, 0.25);
  buildDatePalm(pxCoord(-13.8), pzCoord(-17.8), 6.5, 0.45, 0.30);
  buildDatePalm(pxCoord(13.8), pzCoord(-17.8), 6.5, -0.45, 0.30);
  buildDatePalm(pxCoord(-24.8), pzCoord(-18.5), 6.4, 0.50, 0.25);
  buildDatePalm(pxCoord(24.8), pzCoord(-18.5), 6.4, -0.50, 0.25);
  buildDatePalm(pxCoord(-31.5), pzCoord(-27.0), 6.8, 0.45, 0.20);
  buildDatePalm(pxCoord(31.5), pzCoord(-27.0), 6.8, -0.45, 0.20);
  buildDatePalm(pxCoord(-19.5), pzCoord(-28.0), 6.2, 0.35, 0.20);
  buildDatePalm(pxCoord(19.5), pzCoord(-28.0), 6.2, -0.35, 0.20);
  buildDatePalm(pxCoord(-27.5), pzCoord(13.2), 6.4, 0.60, -0.25);
  buildDatePalm(pxCoord(27.5), pzCoord(13.2), 6.4, -0.60, -0.25);
  buildDatePalm(pxCoord(-12.6), pzCoord(-30.5), 6.5, 0.45, 0.25);
  buildDatePalm(pxCoord(12.6), pzCoord(-30.5), 6.5, -0.45, 0.25);

  // ============================================================================
  // 13. FOREGROUND CARVED BOULDERS, RUIN BLOCKS, AMPHORAS & DESERT FLORA
  // ============================================================================
  const amphoraPoints: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.32, 0.04),
    new THREE.Vector2(0.26, 0.22),
    new THREE.Vector2(0.62, 0.72),
    new THREE.Vector2(0.68, 1.06),
    new THREE.Vector2(0.45, 1.44),
    new THREE.Vector2(0.30, 1.72),
    new THREE.Vector2(0.40, 1.92),
    new THREE.Vector2(0.32, 1.98),
  ];
  const amphoraGeom = new THREE.LatheGeometry(amphoraPoints, 16);
  const amphoraHandleGeom = new THREE.TorusGeometry(0.28, 0.055, 6, 12, Math.PI);
  geometries.push(amphoraGeom, amphoraHandleGeom);

  const jarSpots = [
    { x: pxCoord(-7.6), z: pzCoord(-11.4), s: 0.78, rotZ: 0.0 },
    { x: pxCoord(7.6), z: pzCoord(-11.4), s: 0.74, rotZ: 0.0 },
    { x: pxCoord(14.8), z: pzCoord(12.2), s: 0.85, rotZ: 0.0 },
    { x: pxCoord(16.2), z: pzCoord(12.9), s: 0.68, rotZ: 1.35 },
    { x: pxCoord(-13.4), z: pzCoord(12.6), s: 0.78, rotZ: 0.0 },
    { x: pxCoord(-5.8), z: pzCoord(14.4), s: 0.72, rotZ: 0.0 },
    { x: pxCoord(5.8), z: pzCoord(14.4), s: 0.72, rotZ: 0.0 },
  ];

  jarSpots.forEach((spot) => {
    const placed = tryReserveNearby(spot.x, spot.z, 0.72, 0.55);
    if (!placed) return;
    const jarGroup = new THREE.Group();
    const gy = groundYAt(placed.x, placed.z);
    jarGroup.position.set(
      placed.x,
      gy + (spot.rotZ > 0.5 || spot.rotZ < -0.5 ? 0.28 : 0.0),
      placed.z
    );
    jarGroup.scale.setScalar(spot.s);
    jarGroup.rotation.z = spot.rotZ;

    jarGroup.add(new THREE.Mesh(amphoraGeom, terracottaMat));
    for (const side of [-1, 1]) {
      const handle = new THREE.Mesh(amphoraHandleGeom, terracottaMat);
      handle.position.set(side * 0.39, 1.38, 0);
      handle.rotation.z = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      jarGroup.add(handle);
    }
    ruinsModelGroup.add(jarGroup);
  });

  // Large Foreground & Flank Carved Sandstone Ashlar Fragments & Ruined Boulders
  const fgBoulderG = new THREE.DodecahedronGeometry(1.55, 0);
  const fgBlock1G = new THREE.BoxGeometry(2.4, 1.25, 1.6);
  const fgBlock2G = new THREE.BoxGeometry(1.65, 1.05, 1.45);
  const drumGeom = new THREE.CylinderGeometry(0.70, 0.70, 1.35, 16);
  geometries.push(fgBoulderG, fgBlock1G, fgBlock2G, drumGeom);

  const fgRuins = [
    { x: pxCoord(-13.8), z: pzCoord(15.8), g: fgBoulderG, mat: weatheredSandstoneMat, ry: 0.42, r: 1.55 },
    { x: pxCoord(-7.2), z: pzCoord(16.6), g: fgBlock1G, mat: sandstoneMat, ry: -0.25, r: 1.45 },
    { x: pxCoord(-3.2), z: pzCoord(16.8), g: fgBlock2G, mat: hieroglyphMat, ry: 0.35, r: 1.25 },
    { x: pxCoord(3.4), z: pzCoord(16.8), g: fgBlock2G, mat: hieroglyphMat, ry: -0.32, r: 1.25 },
    { x: pxCoord(7.4), z: pzCoord(16.6), g: fgBlock1G, mat: sandstoneMat, ry: 0.22, r: 1.45 },
    { x: pxCoord(13.8), z: pzCoord(15.8), g: fgBoulderG, mat: weatheredSandstoneMat, ry: -0.45, r: 1.55 },
    { x: pxCoord(-18.2), z: pzCoord(16.8), g: fgBlock1G, mat: sandstoneMat, ry: 0.30, r: 1.45 },
    { x: pxCoord(18.2), z: pzCoord(16.8), g: fgBlock1G, mat: sandstoneMat, ry: -0.30, r: 1.45 },
    { x: pxCoord(-25.6), z: pzCoord(-11.0), g: fgBoulderG, mat: weatheredSandstoneMat, ry: 0.65, r: 1.55 },
    { x: pxCoord(25.6), z: pzCoord(-11.0), g: fgBoulderG, mat: weatheredSandstoneMat, ry: -0.65, r: 1.55 },
  ];

  fgRuins.forEach((rb) => {
    const placed = tryReserveNearby(rb.x, rb.z, rb.r, 0.65);
    if (!placed) return;
    const mesh = new THREE.Mesh(rb.g, rb.mat);
    mesh.position.set(placed.x, groundYAt(placed.x, placed.z) + (rb.g === fgBoulderG ? 0.58 : 0.48), placed.z);
    mesh.rotation.set(0.05, rb.ry, -0.04);
    ruinsModelGroup.add(mesh);
  });

  [
    { x: pxCoord(-16.2), z: pzCoord(1.8), rotX: 1.48, rotY: 0.35 },
    { x: pxCoord(16.2), z: pzCoord(1.8), rotX: 1.52, rotY: -0.45 },
  ].forEach((ds) => {
    const placed = tryReserveNearby(ds.x, ds.z, 0.95, 0.65);
    if (!placed) return;
    const drum = new THREE.Mesh(drumGeom, sandstoneMat);
    drum.position.set(placed.x, groundYAt(placed.x, placed.z) + 0.56, placed.z);
    drum.rotation.set(ds.rotX, ds.rotY, 0.15);
    ruinsModelGroup.add(drum);
  });

  // Desert Agave Rosettes & Lush Oasis Shrubs filling architectural gaps
  const agaveBladeGeom = new THREE.ConeGeometry(0.18, 1.05, 5);
  geometries.push(agaveBladeGeom);
  const floraRng = makeRng(4477);

  const buildAgaveCluster = (ax: number, az: number, scale = 1.0) => {
    if (!tryReserve(ax, az, 0.72 * scale, 0.55)) return;
    const ag = new THREE.Group();
    ag.position.set(ax, groundYAt(ax, az) - 0.03, az);
    ag.scale.setScalar(scale);

    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 7 : 5;
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + ring * 0.45;
        const blade = new THREE.Mesh(agaveBladeGeom, ring === 0 ? agaveMat : palmLeafLightMat);
        blade.rotation.order = 'YXZ';
        blade.rotation.y = ang;
        blade.rotation.x = ring === 0 ? 0.92 : 0.45;
        blade.position.set(Math.sin(ang) * 0.14, 0.26, Math.cos(ang) * 0.14);
        ag.add(blade);
      }
    }
    ruinsModelGroup.add(ag);
  };

  for (let i = 0; i < 46; i++) {
    const side = i % 4;
    let ax = centerX;
    let az = centerZ;
    if (side === 0) {
      ax = pxCoord(-12.2 - floraRng() * 14.0);
      az = centerZ + (floraRng() - 0.5) * (rows + 22);
    } else if (side === 1) {
      ax = pxCoord(12.2 + floraRng() * 14.0);
      az = centerZ + (floraRng() - 0.5) * (rows + 22);
    } else if (side === 2) {
      ax = centerX + (floraRng() - 0.5) * (cols + 32);
      az = pzCoord(11.4 + floraRng() * 6.5);
    } else {
      ax = centerX + (floraRng() - 0.5) * (cols + 32);
      az = pzCoord(-12.2 - floraRng() * 14.0);
    }
    buildAgaveCluster(ax, az, 0.80 + floraRng() * 0.38);
  }

  // ============================================================================
  // 14. SUBTLE DRIFTING GOLDEN SUNLIGHT MOTES
  // ============================================================================
  const moteCount = 65;
  const motePositions = new Float32Array(moteCount * 3);
  const moteParams = new Float32Array(moteCount * 2);
  const moteRng = makeRng(4488);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = centerX + (moteRng() - 0.5) * (cols + 34);
    motePositions[i * 3 + 1] = 0.8 + moteRng() * 7.5;
    motePositions[i * 3 + 2] = centerZ + (moteRng() - 0.5) * (rows + 28);
    moteParams[i * 2] = moteRng() * Math.PI * 2;
    moteParams[i * 2 + 1] = 0.25 + moteRng() * 0.45;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeom.setAttribute('aMoteData', new THREE.BufferAttribute(moteParams, 2));
  geometries.push(moteGeom);

  const desertTimeUniform = { value: 0 };
  const moteMat = new THREE.PointsMaterial({
    color: 0xfef08a,
    size: 0.14,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  moteMat.customProgramCacheKey = () => 'desert_motes_pts_v1';
  moteMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = desertTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec2 aMoteData;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y += sin(uTime * aMoteData.y + aMoteData.x) * 0.32;`
      );
  };
  materials.push(moteMat);
  const desertMotes = new THREE.Points(moteGeom, moteMat);
  group.add(desertMotes);

  // Enable clean shadows across volumetric architectural & oasis props inside shadow frustum (ZERO black outlines!)
  ruinsModelGroup.updateMatrixWorld(true);
  const shadowCheckPos = new THREE.Vector3();
  const shadowCullHalfX = cols * 0.5 + 5.5;
  const shadowCullHalfZ = rows * 0.5 + 5.5;
  ruinsModelGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      const isExcluded = ruinsExclude.has(m) || (m.parent ? ruinsExclude.has(m.parent) : false);
      const noShadow = Boolean(m.userData.noShadow);
      m.getWorldPosition(shadowCheckPos);
      const inShadowZone =
        Math.abs(shadowCheckPos.x - centerX) <= shadowCullHalfX &&
        Math.abs(shadowCheckPos.z - centerZ) <= shadowCullHalfZ;
      m.castShadow = shadowsEnabled && !isExcluded && !noShadow && inShadowZone;
      m.receiveShadow = shadowsEnabled && !isExcluded && !noShadow;
    }
  });
  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }
  group.add(ruinsModelGroup);

  const desertFakeLights: FakeColoredLight[] = [
    { x: centerX, y: 3.8, z: templeZ + 2.6, color: 0xff9c2a, radius: 15, intensity: 0.72 },
    { x: centerX, y: 10.6, z: templeZ - 13.6, color: 0xffa93a, radius: 16, intensity: 0.62 },
    { x: centerX - 7.35, y: 2.8, z: templeZ + 1.2, color: 0xff8c1a, radius: 9, intensity: 0.45 },
    { x: centerX + 7.35, y: 2.8, z: templeZ + 1.2, color: 0xff8c1a, radius: 9, intensity: 0.45 },
    { x: fountWestX, y: 1.5, z: fountWestZ, color: 0x1cd4e8, radius: 9, intensity: 0.34 },
    { x: fountEastX, y: 1.5, z: fountEastZ, color: 0x1cd4e8, radius: 9, intensity: 0.34 },
  ];
  const desertClones = consolidateSolidMaterialsForBatching(group, ruinsExclude);
  bakeFakeLightsIntoGroup(group, desertFakeLights, ruinsExclude);
  mergeStaticGroupMeshes(group, ruinsExclude, geometries);
  cleanupMergedVertexClones(desertClones, geometries);
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group && !ruinsExclude.has(obj)) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return {
    group,
    update: (_deltaTime: number, time: number) => {
      for (let i = 0; i < brazierFlames.length; i++) {
        const bf = brazierFlames[i];
        const s =
          0.92 +
          Math.sin(time * 9.5 + bf.phase) * 0.11 +
          Math.cos(time * 15.3 + bf.phase * 1.7) * 0.06;
        bf.outer.scale.set(0.95 + (s - 1) * 0.4, s, 0.95 + (s - 1) * 0.4);
        bf.core.scale.set(1.0, 0.94 + Math.sin(time * 12.0 + bf.phase) * 0.12, 1.0);
      }

      for (let i = 0; i < swayBanners.length; i++) {
        const sb = swayBanners[i];
        sb.mesh.rotation.x = sb.baseRotX + Math.sin(time * 2.0 + sb.phase) * 0.06;
        sb.mesh.rotation.z = Math.cos(time * 1.3 + sb.phase) * 0.035;
      }

      for (let i = 0; i < animatedWaterSurfaces.length; i++) {
        const ws = animatedWaterSurfaces[i];
        ws.mesh.position.y = ws.baseY + Math.sin(time * 1.8 + ws.phase) * 0.01;
      }
      for (let i = 0; i < animatedFountainJets.length; i++) {
        const fj = animatedFountainJets[i];
        const pulse = 0.94 + Math.sin(time * 7.2 + fj.phase) * 0.07;
        fj.mesh.scale.set(1.0, pulse, 1.0);
      }

      desertTimeUniform.value = time;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
