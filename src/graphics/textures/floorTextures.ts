import * as THREE from 'three';
import {
  ProceduralPBRMaps,
  makeTexRng,
  createCachedTexture,
  createCachedLinearTexture,
  createCachedNormalTexture,
  drawGeometricSnowflake,
} from './textureCache';

/**
 * 1. Checkered Prehistoric Grass Floor Texture (Single tile fallback)
 */
export function getGrassFloorTexture(isDark: boolean): THREE.CanvasTexture {
  return createCachedTexture(`grass_tile_vivid_${isDark}`, 256, 256, (ctx, w, h) => {
    const rng = makeTexRng(isDark ? 101 : 202);
    ctx.fillStyle = isDark ? '#3f7116' : '#92ca31';
    ctx.fillRect(0, 0, w, h);

    ctx.lineWidth = 6;
    ctx.strokeStyle = isDark ? '#173109' : '#3f7116';
    ctx.strokeRect(3, 3, w - 6, h - 6);

    ctx.lineWidth = 3;
    ctx.strokeStyle = isDark ? '#92ca31' : '#bae378';
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = isDark ? '#173109' : '#bae378';
    for (let i = 0; i < 65; i++) {
      const gx = 12 + rng() * (w - 24);
      const gy = 12 + rng() * (h - 24);
      ctx.fillRect(gx, gy, 3, 6);
      ctx.fillRect(gx + 2, gy - 2, 2, 4);
    }

    if (isDark) {
      const fx = 45;
      const fy = 50;
      ctx.fillStyle = '#bae378';
      ctx.beginPath();
      ctx.arc(fx - 4, fy, 4, 0, Math.PI * 2);
      ctx.arc(fx + 4, fy, 4, 0, Math.PI * 2);
      ctx.arc(fx, fy - 4, 4, 0, Math.PI * 2);
      ctx.arc(fx, fy + 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const fx = 210;
      const fy = 200;
      ctx.fillStyle = '#bae378';
      ctx.beginPath();
      ctx.arc(fx, fy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx, fy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * 1.0 Meadow 2x2 Checkered Battle Turf Sheet (512x512 -> 1 draw call alternating grass checkerboard!)
 */
export function getMeadowCheckeredFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('meadow_checkered_floor_v4', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(42077);
    const cell = w / 2;

    const drawGrassTuft = (bx: number, by: number, scale: number, baseCol: string, tipCol: string) => {
      const blades = 3 + Math.floor(rng() * 3);
      for (let b = 0; b < blades; b++) {
        const spread = (b - (blades - 1) * 0.5) * 3.4 * scale;
        const bh = (7 + rng() * 7) * scale;
        const lean = spread * 1.45 + (rng() - 0.5) * 3.5;
        ctx.strokeStyle = b % 2 === 0 ? baseCol : tipCol;
        ctx.lineWidth = (1.3 + rng() * 0.9) * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx + spread * 0.35, by);
        ctx.quadraticCurveTo(bx + spread * 0.7, by - bh * 0.55, bx + lean, by - bh);
        ctx.stroke();
      }
    };

    const drawCloverSprig = (cx0: number, cy0: number, r: number, col: string) => {
      ctx.fillStyle = col;
      for (let l = 0; l < 3; l++) {
        const ang = (l * Math.PI * 2) / 3 + rng() * 0.5;
        ctx.beginPath();
        ctx.arc(cx0 + Math.cos(ang) * r * 1.05, cy0 + Math.sin(ang) * r * 1.05, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    for (let cy = 0; cy < 2; cy++) {
      for (let cx = 0; cx < 2; cx++) {
        const isDark = (cx + cy) % 2 === 1;
        const ox = cx * cell;
        const oy = cy * cell;

        // Rich, saturated emerald vs vibrant apple-green turf (no chalky cream tint)
        ctx.fillStyle = isDark ? '#3a8216' : '#79cb28';
        ctx.fillRect(ox, oy, cell, cell);

        // Subtle inner sun-dappled turf gradient preserving saturated color depth
        const grad = ctx.createRadialGradient(
          ox + cell * 0.45,
          oy + cell * 0.40,
          14,
          ox + cell * 0.5,
          oy + cell * 0.5,
          cell * 0.76
        );
        grad.addColorStop(0, isDark ? 'rgba(92, 168, 34, 0.34)' : 'rgba(158, 224, 62, 0.32)');
        grad.addColorStop(1, isDark ? 'rgba(22, 62, 8, 0.34)' : 'rgba(64, 130, 18, 0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(ox, oy, cell, cell);

        // Organic mossy / sunlit turf blotches
        for (let p = 0; p < 18; p++) {
          const px = ox + 14 + rng() * (cell - 28);
          const py = oy + 14 + rng() * (cell - 28);
          ctx.fillStyle = isDark ? 'rgba(72, 146, 24, 0.22)' : 'rgba(132, 206, 46, 0.24)';
          ctx.beginPath();
          ctx.ellipse(px, py, 8 + rng() * 14, 5 + rng() * 10, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp chamfered turf border seam
        ctx.strokeStyle = isDark ? 'rgba(18, 52, 6, 0.58)' : 'rgba(54, 110, 14, 0.44)';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(ox + 2, oy + 2, cell - 4, cell - 4);

        ctx.strokeStyle = isDark ? 'rgba(118, 194, 42, 0.32)' : 'rgba(180, 236, 86, 0.38)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(ox + 6, oy + 6, cell - 12, cell - 12);

        // Micro clover sprigs nestled in turf
        for (let c = 0; c < 14; c++) {
          const clX = ox + 14 + rng() * (cell - 28);
          const clY = oy + 14 + rng() * (cell - 28);
          drawCloverSprig(
            clX,
            clY,
            2.4 + rng() * 1.3,
            isDark ? 'rgba(98, 174, 34, 0.48)' : 'rgba(56, 128, 18, 0.36)'
          );
        }

        // Rich curved micro grass blade tufts
        for (let i = 0; i < 72; i++) {
          const gx = ox + 10 + rng() * (cell - 20);
          const gy = oy + 16 + rng() * (cell - 24);
          const baseCol = isDark ? '#20520c' : '#4a9814';
          const tipCol = isDark ? '#68bf28' : '#a6e84c';
          drawGrassTuft(gx, gy, 0.8 + rng() * 0.55, baseCol, tipCol);
        }

        // Delicate micro wildflowers on staggered corners
        const fx = ox + (isDark ? 48 : cell - 48);
        const fy = oy + (isDark ? 52 : cell - 52);
        ctx.fillStyle = isDark ? '#eef7cf' : '#fef9c3';
        for (let p = 0; p < 5; p++) {
          const ang = (p * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(ang) * 4.0, fy + Math.sin(ang) * 4.0, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, true);
}

/**
 * 1.1 Volcanic Fitted Massive Dark-Brown Stone Bricks Floor Texture (Lava Theme - 1024px 2x2 Bricks)
 * Every 512x512 quadrant is a 1x1 arena tile shaped like a heavy chiseled brown stone block fitted tightly in place.
 */
export function getLavaFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('lava_floor_tile_v5', 1024, 1024, (ctx, w, h) => {
    const rng = makeTexRng(90118);
    const tile = w / 2; // 512px per 1x1 arena plate

    // Deep scorched charcoal recess bed between dark metallic deck plates
    ctx.fillStyle = '#090708';
    ctx.fillRect(0, 0, w, h);

    // Dark charcoal-slate metallic plate shades (matching IMAGEM 1 clean industrial steel deck)
    const blockShades = [
      ['#2d323b', '#22262e', '#171a20'],
      ['#282c35', '#1e222a', '#14171d'],
      ['#2b3039', '#20242c', '#16191f'],
      ['#30353f', '#252932', '#191c23'],
    ];

    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const bx = gx * tile;
        const by = gy * tile;
        const idx = gy * 2 + gx;
        const shades = blockShades[idx];
        const pad = 10;

        // Subtle warm orange-amber ember trace inside the dark plate joints
        ctx.strokeStyle = 'rgba(240, 96, 18, 0.58)';
        ctx.lineWidth = 4;
        ctx.strokeRect(bx + 3, by + 3, tile - 6, tile - 6);

        // Dark outer shadow groove
        ctx.fillStyle = '#0b0a0c';
        ctx.fillRect(bx + pad - 3, by + pad - 3, tile - pad * 2 + 6, tile - pad * 2 + 6);

        // Main dark metallic forged deck plate
        const plateGrad = ctx.createLinearGradient(bx + pad, by + pad, bx + tile - pad, by + tile - pad);
        plateGrad.addColorStop(0, shades[0]);
        plateGrad.addColorStop(0.55, shades[1]);
        plateGrad.addColorStop(1, shades[2]);
        ctx.fillStyle = plateGrad;
        ctx.fillRect(bx + pad, by + pad, tile - pad * 2, tile - pad * 2);

        // Subtle brushed forged steel horizontal micro-grain
        for (let y = by + pad + 4; y < by + tile - pad - 4; y += 4) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 236, 210, 0.025)' : 'rgba(6, 7, 10, 0.09)';
          ctx.fillRect(bx + pad + 4, y, tile - pad * 2 - 8, 1.5);
        }

        // Machined chamfer bevels (cool steel highlight top/left, deep slate shadow bottom/right)
        const bevel = 13;
        ctx.fillStyle = '#484f5c';
        ctx.beginPath();
        ctx.moveTo(bx + pad, by + pad);
        ctx.lineTo(bx + tile - pad, by + pad);
        ctx.lineTo(bx + tile - pad - bevel, by + pad + bevel);
        ctx.lineTo(bx + pad + bevel, by + pad + bevel);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#3c424e';
        ctx.beginPath();
        ctx.moveTo(bx + pad, by + pad);
        ctx.lineTo(bx + pad + bevel, by + pad + bevel);
        ctx.lineTo(bx + pad + bevel, by + tile - pad - bevel);
        ctx.lineTo(bx + pad, by + tile - pad);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#0d0f13';
        ctx.beginPath();
        ctx.moveTo(bx + pad, by + tile - pad);
        ctx.lineTo(bx + pad + bevel, by + tile - pad - bevel);
        ctx.lineTo(bx + tile - pad - bevel, by + tile - pad - bevel);
        ctx.lineTo(bx + tile - pad, by + tile - pad);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#12151b';
        ctx.beginPath();
        ctx.moveTo(bx + tile - pad, by + pad);
        ctx.lineTo(bx + tile - pad, by + tile - pad);
        ctx.lineTo(bx + tile - pad - bevel, by + tile - pad - bevel);
        ctx.lineTo(bx + tile - pad - bevel, by + pad + bevel);
        ctx.closePath();
        ctx.fill();

        // Recessed inner deck groove & warm bronze seam accent
        ctx.strokeStyle = 'rgba(12, 14, 18, 0.65)';
        ctx.lineWidth = 3;
        ctx.strokeRect(bx + pad + bevel + 12, by + pad + bevel + 12, tile - (pad + bevel + 12) * 2, tile - (pad + bevel + 12) * 2);

        // Subtle heat-scorch soot patina & metallic wear flecks
        for (let m = 0; m < 28; m++) {
          const mx = bx + pad + 20 + rng() * (tile - pad * 2 - 40);
          const my = by + pad + 20 + rng() * (tile - pad * 2 - 40);
          const rx = 14 + rng() * 38;
          const ry = 10 + rng() * 26;
          ctx.fillStyle = rng() > 0.45 ? 'rgba(8, 9, 12, 0.22)' : 'rgba(92, 68, 50, 0.09)';
          ctx.beginPath();
          ctx.ellipse(mx, my, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }

        // Corner forged industrial hex rivets
        const rOff = pad + bevel + 18;
        const corners = [
          [bx + rOff, by + rOff],
          [bx + tile - rOff, by + rOff],
          [bx + rOff, by + tile - rOff],
          [bx + tile - rOff, by + tile - rOff],
        ];
        for (const [rx, ry] of corners) {
          ctx.fillStyle = '#090b0f';
          ctx.beginPath();
          ctx.arc(rx + 1.5, ry + 2, 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#535b6a';
          ctx.beginPath();
          ctx.arc(rx, ry, 8.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#7e889b';
          ctx.beginPath();
          ctx.arc(rx - 2, ry - 2, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }, true);
}

/**
 * 1.2 Industrial Steel Treadplate & Hazard Floor Texture (Factory Theme - 512px)
 */
export function getFactoryFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('factory_floor_tile_v3', 1024, 1024, (ctx, w, h) => {
    const rng = makeTexRng(31415);
    const tile = w / 2;

    // Deep dark panel seams
    ctx.fillStyle = '#090f18';
    ctx.fillRect(0, 0, w, h);

    const plateTones = [
      ['#233144', '#1b2636', '#141d2b'],
      ['#1e2b3c', '#182231', '#121a27'],
      ['#202d3f', '#192434', '#131b28'],
      ['#253448', '#1c2838', '#151e2c'],
    ];

    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const bx = gx * tile;
        const by = gy * tile;
        const pad = 10;
        const idx = gy * 2 + gx;
        const tones = plateTones[idx];

        // Machined brushed steel plate gradient
        const grad = ctx.createLinearGradient(bx, by, bx + tile, by + tile);
        grad.addColorStop(0, tones[0]);
        grad.addColorStop(0.55, tones[1]);
        grad.addColorStop(1, tones[2]);
        ctx.fillStyle = grad;
        ctx.fillRect(bx + pad, by + pad, tile - pad * 2, tile - pad * 2);

        // Subtle brushed horizontal grain
        for (let y = by + 16; y < by + tile - 16; y += 3) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(203, 213, 225, 0.045)' : 'rgba(2, 6, 23, 0.12)';
          ctx.fillRect(bx + 16, y, tile - 32, 1.5);
        }

        // Crisp machined edge bevel highlights
        ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
        ctx.fillRect(bx + pad + 2, by + pad + 2, tile - (pad + 2) * 2, 5);
        ctx.fillRect(bx + pad + 2, by + pad + 2, 5, tile - (pad + 2) * 2);

        ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
        ctx.fillRect(bx + pad + 2, by + tile - pad - 7, tile - (pad + 2) * 2, 5);
        ctx.fillRect(bx + tile - pad - 7, by + pad + 2, 5, tile - (pad + 2) * 2);

        // Subtle inner technical deck seam
        ctx.strokeStyle = 'rgba(10, 16, 26, 0.65)';
        ctx.lineWidth = 3;
        ctx.strokeRect(bx + 44, by + 44, tile - 88, tile - 88);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 47, by + 47, tile - 94, tile - 94);

        // Four subtle machined hex bolts at panel corners
        const rOff = 30;
        for (const [rx, ry] of [
          [bx + rOff, by + rOff],
          [bx + tile - rOff, by + rOff],
          [bx + rOff, by + tile - rOff],
          [bx + tile - rOff, by + tile - rOff],
        ]) {
          ctx.fillStyle = '#070b12';
          ctx.beginPath();
          ctx.arc(rx + 1, ry + 1.5, 9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.arc(rx, ry, 7.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(rx - 1.5, ry - 1.5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }, true);
}

/**
 * 1.3 Clean 2x2 Golden Sandstone Slabs Floor Texture (Desert Theme - 1024px)
 */
export function getDesertFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('desert_floor_tile_v3', 1024, 1024, (ctx, w, h) => {
    const rng = makeTexRng(77229);
    const tile = w / 2;

    // Warm recessed mortar seam base
    ctx.fillStyle = '#8b5e2b';
    ctx.fillRect(0, 0, w, h);

    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const bx = gx * tile;
        const by = gy * tile;
        const pad = 7;
        const isAlt = (gx + gy) % 2 === 1;

        const slabGrad = ctx.createLinearGradient(bx, by, bx + tile, by + tile);
        if (isAlt) {
          slabGrad.addColorStop(0, '#ecc174');
          slabGrad.addColorStop(0.55, '#dfb05e');
          slabGrad.addColorStop(1, '#ce9b48');
        } else {
          slabGrad.addColorStop(0, '#f2ca82');
          slabGrad.addColorStop(0.55, '#e6b868');
          slabGrad.addColorStop(1, '#d6a452');
        }
        ctx.fillStyle = slabGrad;
        ctx.fillRect(bx + pad, by + pad, tile - pad * 2, tile - pad * 2);

        // Soft chamfered top-left rim & bottom-right bevel shadow
        ctx.fillStyle = 'rgba(255, 244, 214, 0.42)';
        ctx.fillRect(bx + pad, by + pad, tile - pad * 2, 7);
        ctx.fillRect(bx + pad, by + pad, 7, tile - pad * 2);

        ctx.fillStyle = 'rgba(116, 72, 22, 0.34)';
        ctx.fillRect(bx + pad, by + tile - pad - 7, tile - pad * 2, 7);
        ctx.fillRect(bx + tile - pad - 7, by + pad, 7, tile - pad * 2);

        // Subtle recessed inner slab frame
        ctx.strokeStyle = 'rgba(128, 84, 32, 0.24)';
        ctx.lineWidth = 3;
        ctx.strokeRect(bx + 28, by + 28, tile - 56, tile - 56);

        // Fine natural sandstone grain
        for (let i = 0; i < 240; i++) {
          ctx.fillStyle =
            rng() > 0.5 ? 'rgba(142, 92, 34, 0.12)' : 'rgba(255, 245, 214, 0.18)';
          ctx.fillRect(
            bx + 18 + rng() * (tile - 36),
            by + 18 + rng() * (tile - 36),
            2 + rng() * 3.5,
            2
          );
        }

        // Small crisp gold inlay studs at slab corners
        const rOff = 22;
        for (const [rx, ry] of [
          [bx + rOff, by + rOff],
          [bx + tile - rOff, by + rOff],
          [bx + rOff, by + tile - rOff],
          [bx + tile - rOff, by + tile - rOff],
        ]) {
          ctx.fillStyle = '#9e6a24';
          ctx.fillRect(rx - 5, ry - 5, 10, 10);
          ctx.fillStyle = '#fbcf4d';
          ctx.fillRect(rx - 3.5, ry - 3.5, 7, 7);
        }
      }
    }
  }, true);
}

/**
 * Universal Floor Texture Provider for Any Theme
 */
export function getArenaFloorTexture(theme: string): THREE.CanvasTexture {
  if (theme === 'lava') return getLavaFloorTexture();
  if (theme === 'factory') return getFactoryFloorTexture();
  if (theme === 'desert') return getDesertFloorTexture();
  if (theme === 'cyberpunk') return getCyberpunkFloorTexture();
  if (theme === 'ice_castle') return getIceCastleFloorTexture();
  if (theme === 'space_station') return getSpaceStationFloorTexture();
  if (theme === 'toxic_sewer') return getToxicSewerFloorTexture();
  if (theme === 'candy_park') return getCandyParkFloorTexture();
  if (theme === 'haunted_graveyard') return getHauntedGraveyardFloorTexture();
  if (theme === 'test_room') return getTestRoomFloorTexture();
  return getMeadowCheckeredFloorTexture();
}

/**
 * Universal Floor PBR Maps (map + normalMap + roughnessMap) for crisp 3D surface light response
 */
export function getArenaFloorMaps(theme: string): ProceduralPBRMaps {
  const map = getArenaFloorTexture(theme);

  if (theme === 'lava') {
    const normalMap = createCachedNormalTexture('lava_floor_norm_v5', 1024, 1024, (ctx, w, h) => {
      const tile = w / 2;
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, w, h);

      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const bx = gx * tile;
          const by = gy * tile;
          const pad = 10;
          const bevel = 13;

          ctx.fillStyle = '#a8a8a8';
          ctx.fillRect(bx + pad, by + pad, tile - pad * 2, tile - pad * 2);

          ctx.fillStyle = '#dedede';
          ctx.fillRect(bx + pad + bevel, by + pad + bevel, tile - (pad + bevel) * 2, tile - (pad + bevel) * 2);

          // Recessed inner deck groove
          ctx.strokeStyle = '#626262';
          ctx.lineWidth = 4;
          ctx.strokeRect(bx + pad + bevel + 12, by + pad + bevel + 12, tile - (pad + bevel + 12) * 2, tile - (pad + bevel + 12) * 2);

          // Embossed hex bolts
          const rOff = pad + bevel + 18;
          for (const [rx, ry] of [
            [bx + rOff, by + rOff],
            [bx + tile - rOff, by + rOff],
            [bx + rOff, by + tile - rOff],
            [bx + tile - rOff, by + tile - rOff],
          ]) {
            ctx.fillStyle = '#f2f2f2';
            ctx.beginPath();
            ctx.arc(rx, ry, 8.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }, 2.6);

    const roughnessMap = createCachedLinearTexture('lava_floor_rough_v5', 512, 512, (ctx, w, h) => {
      const rng = makeTexRng(90120);
      const tile = w / 2;
      ctx.fillStyle = '#dedede';
      ctx.fillRect(0, 0, w, h);
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const bx = gx * tile;
          const by = gy * tile;
          ctx.fillStyle = '#707070';
          ctx.fillRect(bx + 6, by + 6, tile - 12, tile - 12);
          for (let i = 0; i < 160; i++) {
            ctx.fillStyle = rng() > 0.5 ? '#848484' : '#5e5e5e';
            ctx.fillRect(bx + 10 + rng() * (tile - 20), by + 10 + rng() * (tile - 20), 6, 3);
          }
        }
      }
    });

    const emissiveMap = createCachedTexture('lava_floor_emissive_v5', 512, 512, (ctx, w, h) => {
      const tile = w / 2;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c84b0c';
      ctx.lineWidth = 3;
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          ctx.strokeRect(gx * tile + 2, gy * tile + 2, tile - 4, tile - 4);
        }
      }
    }, true);

    return { map, normalMap, roughnessMap, emissiveMap };
  }

  if (theme === 'factory') {
    const normalMap = createCachedNormalTexture('factory_floor_norm_v3', 1024, 1024, (ctx, w, h) => {
      const tile = w / 2;
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, w, h);

      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const bx = gx * tile;
          const by = gy * tile;
          const pad = 10;
          const bevel = 10;

          ctx.fillStyle = '#9a9a9a';
          ctx.fillRect(bx + pad, by + pad, tile - pad * 2, tile - pad * 2);

          ctx.fillStyle = '#d4d4d4';
          ctx.fillRect(bx + pad + bevel, by + pad + bevel, tile - (pad + bevel) * 2, tile - (pad + bevel) * 2);

          // Recessed inner deck seam
          ctx.strokeStyle = '#606060';
          ctx.lineWidth = 4;
          ctx.strokeRect(bx + 44, by + 44, tile - 88, tile - 88);

          // Corner bolt relief
          const rOff = 30;
          for (const [rx, ry] of [
            [bx + rOff, by + rOff],
            [bx + tile - rOff, by + rOff],
            [bx + rOff, by + tile - rOff],
            [bx + tile - rOff, by + tile - rOff],
          ]) {
            ctx.fillStyle = '#f2f2f2';
            ctx.beginPath();
            ctx.arc(rx, ry, 7.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }, 2.4);

    const roughnessMap = createCachedLinearTexture('factory_floor_rough_v3', 512, 512, (ctx, w, h) => {
      const rng = makeTexRng(31419);
      const tile = w / 2;
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(0, 0, w, h);
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const bx = gx * tile;
          const by = gy * tile;
          ctx.fillStyle = '#686868';
          ctx.fillRect(bx + 5, by + 5, tile - 10, tile - 10);
          for (let i = 0; i < 140; i++) {
            ctx.fillStyle = rng() > 0.5 ? '#7c7c7c' : '#565656';
            ctx.fillRect(bx + 8 + rng() * (tile - 16), by + 8 + rng() * (tile - 16), 8, 2);
          }
        }
      }
    });
    return { map, normalMap, roughnessMap };
  }

  if (theme === 'desert') {
    const normalMap = createCachedNormalTexture('desert_floor_norm_v3', 1024, 1024, (ctx, w, h) => {
      const rng = makeTexRng(77231);
      const tile = w / 2;
      ctx.fillStyle = '#242424';
      ctx.fillRect(0, 0, w, h);

      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const bx = gx * tile;
          const by = gy * tile;
          const pad = 7;

          ctx.fillStyle = '#b4b4b4';
          ctx.fillRect(bx + pad, by + pad, tile - pad * 2, tile - pad * 2);

          ctx.fillStyle = '#cbcbcb';
          ctx.fillRect(bx + pad + 8, by + pad + 8, tile - (pad + 8) * 2, tile - (pad + 8) * 2);

          ctx.strokeStyle = '#707070';
          ctx.lineWidth = 3;
          ctx.strokeRect(bx + 28, by + 28, tile - 56, tile - 56);

          for (let i = 0; i < 160; i++) {
            ctx.fillStyle = rng() > 0.5 ? '#d4d4d4' : '#aeaeae';
            ctx.fillRect(bx + 18 + rng() * (tile - 36), by + 18 + rng() * (tile - 36), 3, 2);
          }

          const rOff = 22;
          for (const [rx, ry] of [
            [bx + rOff, by + rOff],
            [bx + tile - rOff, by + rOff],
            [bx + rOff, by + tile - rOff],
            [bx + tile - rOff, by + tile - rOff],
          ]) {
            ctx.fillStyle = '#ededed';
            ctx.fillRect(rx - 4, ry - 4, 8, 8);
          }
        }
      }
    }, 2.0);

    const roughnessMap = createCachedLinearTexture('desert_floor_rough_v3', 512, 512, (ctx, w, h) => {
      const rng = makeTexRng(77232);
      const tile = w / 2;
      ctx.fillStyle = '#d6d6d6';
      ctx.fillRect(0, 0, w, h);
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const bx = gx * tile;
          const by = gy * tile;
          ctx.fillStyle = '#929292';
          ctx.fillRect(bx + 5, by + 5, tile - 10, tile - 10);
          for (let i = 0; i < 120; i++) {
            ctx.fillStyle = rng() > 0.5 ? '#a2a2a2' : '#808080';
            ctx.fillRect(bx + 8 + rng() * (tile - 16), by + 8 + rng() * (tile - 16), 5, 3);
          }
        }
      }
    });
    return { map, normalMap, roughnessMap };
  }

  if (theme === 'cyberpunk') {
    const normalMap = createCachedNormalTexture('cyberpunk_floor_norm_v3', 512, 512, (ctx, w, h) => {
      const rng = makeTexRng(4243);
      ctx.fillStyle = '#8e8e8e';
      ctx.fillRect(0, 0, w, h);

      // 2x2 arena cell grid; each cell divided into 2x2 brushed steel plates
      const subSize = w / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const px = c * subSize;
          const py = r * subSize;
          const isMajorLeft = c % 2 === 0;
          const isMajorTop = r % 2 === 0;

          ctx.fillStyle = '#b4b4b4';
          ctx.fillRect(px + 3, py + 3, subSize - 6, subSize - 6);

          // Recessed seam border
          ctx.strokeStyle = isMajorLeft || isMajorTop ? '#242424' : '#3e3e3e';
          ctx.lineWidth = isMajorLeft || isMajorTop ? 4 : 2.5;
          ctx.strokeRect(px + 1.5, py + 1.5, subSize - 3, subSize - 3);

          // Corner plate rivets
          const ins = 14;
          for (const [rx, ry] of [
            [px + ins, py + ins],
            [px + subSize - ins, py + ins],
            [px + ins, py + subSize - ins],
            [px + subSize - ins, py + subSize - ins],
          ]) {
            ctx.fillStyle = '#dcdcdc';
            ctx.beginPath();
            ctx.arc(rx, ry, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Fine brushed micro-grain
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.10)';
        ctx.fillRect(rng() * w, rng() * h, 6, 1.5);
      }
    }, 2.1);

    const roughnessMap = createCachedLinearTexture('cyberpunk_floor_rough_v3', 256, 256, (ctx, w, h) => {
      const rng = makeTexRng(4244);
      ctx.fillStyle = '#606060'; // Satin metallic sheen catching magenta/cyan reflections
      ctx.fillRect(0, 0, w, h);

      const subSize = w / 4;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const px = c * subSize;
          const py = r * subSize;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#545454' : '#646464';
          ctx.fillRect(px + 2, py + 2, subSize - 4, subSize - 4);
          ctx.strokeStyle = '#b8b8b8'; // Matte dark joints
          ctx.lineWidth = 2;
          ctx.strokeRect(px + 1, py + 1, subSize - 2, subSize - 2);
        }
      }
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(rng() * w, rng() * h, 5, 1.5);
      }
    });
    return { map, normalMap, roughnessMap };
  }

  if (theme === 'ice_castle') {
    const normalMap = createCachedNormalTexture('ice_castle_floor_norm_v4', 512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#323232';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#a8a8a8';
      ctx.fillRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(22, 22, w - 44, h - 44);
      ctx.strokeStyle = '#686868';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(52, 46);
      ctx.lineTo(186, 174);
      ctx.lineTo(330, 114);
      ctx.lineTo(454, 248);
      ctx.moveTo(186, 174);
      ctx.lineTo(222, 392);
      ctx.stroke();
    }, 1.85);

    const roughnessMap = createCachedLinearTexture('ice_castle_floor_rough_v4', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#484848';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#7e7e7e';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = '#525252';
      ctx.fillRect(16, 16, w - 32, h - 32);
    });

    const emissiveMap = createCachedTexture('ice_castle_floor_emissive_v4', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#b8d4ee';
      ctx.fillRect(0, 0, w, h);
      const centerGlow = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.65);
      centerGlow.addColorStop(0, '#ffffff');
      centerGlow.addColorStop(0.75, '#e8f3ff');
      centerGlow.addColorStop(1, '#c7e0f8');
      ctx.fillStyle = centerGlow;
      ctx.fillRect(10, 10, w - 20, h - 20);

      ctx.strokeStyle = '#8cc8ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    }, true);

    return { map, normalMap, roughnessMap, emissiveMap };
  }

  if (theme === 'space_station') {
    const normalMap = createCachedNormalTexture('space_station_floor_norm_v2', 512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#9c9c9c';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#242424';
      ctx.lineWidth = 12;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.strokeStyle = '#484848';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(w / 2, 16);
      ctx.lineTo(w / 2, h - 16);
      ctx.moveTo(16, h / 2);
      ctx.lineTo(w - 16, h / 2);
      ctx.stroke();
      ctx.fillStyle = '#e0e0e0';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 30, 0, Math.PI * 2);
      ctx.fill();
    }, 2.3);

    const roughnessMap = createCachedLinearTexture('space_station_floor_rough_v2', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5a5a5a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#a8a8a8';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#303030';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
      ctx.fill();
    });
    return { map, normalMap, roughnessMap };
  }

  if (theme === 'toxic_sewer') {
    const normalMap = createCachedNormalTexture('toxic_sewer_floor_norm_v3', 512, 512, (ctx, w, h) => {
      const rng = makeTexRng(66028);
      ctx.fillStyle = '#303030';
      ctx.fillRect(0, 0, w, h);

      // Raised beveled steel deck plate
      ctx.fillStyle = '#a4a4a4';
      ctx.fillRect(14, 14, w - 28, h - 28);
      ctx.strokeStyle = '#c8c8c8';
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 20, w - 40, h - 40);

      // Subtle inner recessed plate seam
      ctx.strokeStyle = '#585858';
      ctx.lineWidth = 4;
      ctx.strokeRect(56, 56, w - 112, h - 112);

      // Corner machined bolts
      for (const [bx, by] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) {
        ctx.fillStyle = '#dedede';
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle brushed steel grain
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = rng() > 0.5 ? '#aeaeae' : '#969696';
        ctx.fillRect(36 + rng() * (w - 72), 36 + rng() * (h - 72), 10, 2);
      }
    }, 2.0);

    const roughnessMap = createCachedLinearTexture('toxic_sewer_floor_rough_v3', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#929292';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#5a5a5a'; // Satin steel deck plate
      ctx.fillRect(8, 8, w - 16, h - 16);
      ctx.strokeStyle = '#b4b4b4';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
    });

    const emissiveMap = createCachedTexture('toxic_sewer_floor_emissive_v3', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
      // Tiny glowing green corner micro-LEDs on each deck tile
      for (const [lx, ly] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) {
        const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 10);
        g.addColorStop(0, '#ecfccb');
        g.addColorStop(0.45, '#4ade80');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }, true);

    return { map, normalMap, roughnessMap, emissiveMap };
  }

  if (theme === 'candy_park') {
    const normalMap = createCachedNormalTexture('candy_park_floor_norm_v3', 512, 512, (ctx, w, h) => {
      const rng = makeTexRng(9210);
      ctx.fillStyle = '#b4b4b4';
      ctx.fillRect(0, 0, w, h);
      const cellW = w / 2;
      const cellH = h / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const x = c * cellW;
          const y = r * cellH;
          ctx.strokeStyle = '#383838';
          ctx.lineWidth = 14;
          ctx.strokeRect(x + 7, y + 7, cellW - 14, cellH - 14);
          ctx.strokeStyle = '#d8d8d8';
          ctx.lineWidth = 6;
          ctx.strokeRect(x + 17, y + 17, cellW - 34, cellH - 34);
        }
      }
      for (let i = 0; i < 400; i++) {
        ctx.fillStyle = rng() > 0.5 ? '#c6c6c6' : '#a2a2a2';
        ctx.fillRect(rng() * w, rng() * h, 3, 2);
      }
    }, 1.6);

    const roughnessMap = createCachedLinearTexture('candy_park_floor_rough_v3', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#5a5a5a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#9a9a9a';
      ctx.lineWidth = 10;
      const cw = w / 2;
      const ch = h / 2;
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.strokeRect(c * cw + 4, r * ch + 4, cw - 8, ch - 8);
        }
      }
    });
    return { map, normalMap, roughnessMap };
  }

  if (theme === 'haunted_graveyard') {
    const normalMap = createCachedNormalTexture('haunted_floor_norm_v3', 512, 512, (ctx, w, h) => {
      const rng = makeTexRng(88101);
      ctx.fillStyle = '#9e9e9e';
      ctx.fillRect(0, 0, w, h);
      // Recessed stone grout channel + beveled flagstone border
      ctx.strokeStyle = '#242424';
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, w - 22, h - 22);
      ctx.strokeStyle = '#c8c8c8';
      ctx.lineWidth = 8;
      ctx.strokeRect(26, 26, w - 52, h - 52);
      // Subtle weathered slate surface pitting
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rng() > 0.5 ? '#b4b4b4' : '#7a7a7a';
        ctx.fillRect(28 + rng() * (w - 56), 28 + rng() * (h - 56), 4, 3);
      }
      // Fine diagonal stone hairline crack
      ctx.strokeStyle = '#484848';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(64, 82);
      ctx.lineTo(175, 198);
      ctx.lineTo(310, 165);
      ctx.moveTo(175, 198);
      ctx.lineTo(240, 360);
      ctx.stroke();
    }, 1.9);

    const roughnessMap = createCachedLinearTexture('haunted_floor_rough_v3', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#b6b6b6';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#dcdcdc';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, w - 12, h - 12);
    });
    return { map, normalMap, roughnessMap };
  }

  if (theme === 'test_room') {
    const normalMap = createCachedNormalTexture('test_room_floor_norm_v1', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#b8b8b8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#707070';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    }, 0.85);

    const roughnessMap = createCachedLinearTexture('test_room_floor_rough_v1', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#626262';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#9a9a9a';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    });
    return { map, normalMap, roughnessMap };
  }

  // Default: Meadow 2x2 checkered turf maps with curved grass-blade relief
  const normalMap = createCachedNormalTexture('meadow_floor_norm_v3', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(42078);
    const cell = w / 2;
    ctx.fillStyle = '#929292';
    ctx.fillRect(0, 0, w, h);
    for (let cy = 0; cy < 2; cy++) {
      for (let cx = 0; cx < 2; cx++) {
        const ox = cx * cell;
        const oy = cy * cell;
        ctx.strokeStyle = '#505050';
        ctx.lineWidth = 5;
        ctx.strokeRect(ox + 2, oy + 2, cell - 4, cell - 4);
        ctx.lineCap = 'round';
        for (let i = 0; i < 130; i++) {
          const gx = ox + 10 + rng() * (cell - 20);
          const gy = oy + 14 + rng() * (cell - 22);
          ctx.strokeStyle = rng() > 0.45 ? '#c6c6c6' : '#6e6e6e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.quadraticCurveTo(gx + (rng() - 0.5) * 4, gy - 5, gx + (rng() - 0.5) * 6, gy - 9);
          ctx.stroke();
        }
      }
    }
  }, 1.55);

  const roughnessMap = createCachedLinearTexture('meadow_floor_rough_v3', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c2c2c2';
    ctx.fillRect(0, 0, w / 2, h / 2);
    ctx.fillRect(w / 2, h / 2, w / 2, h / 2);
  });

  return { map, normalMap, roughnessMap };
}

/**
 * 1.4 Urban Pavement, Sidewalk & Asphalt Floor Texture (Cyberpunk / Urban Theme)
 * Chão cinza escuro predominantemente com pavimentação urbana real:
 * lajotas de calçada de concreto grafite, juntas de argamassa, meio-fio e asfalto com agregados minerais.
 */
export function getCyberpunkFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('urban_pavement_dark_grey_v5', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(1989);
    // Modular dark brushed gunmetal-steel arena deck (2x2 arena cells, each with 2x2 riveted steel plates)
    ctx.fillStyle = '#141923';
    ctx.fillRect(0, 0, w, h);

    const subSize = w / 4; // 128px per quarter-cell plate (256px per 1x1 arena cell)
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const px = c * subSize;
        const py = r * subSize;
        const cellParity = (Math.floor(r / 2) + Math.floor(c / 2)) % 2;
        const subParity = (r + c) % 2;

        const baseHex =
          cellParity === 0
            ? subParity === 0
              ? '#242d3e'
              : '#1f2737'
            : subParity === 0
            ? '#1d2433'
            : '#222b3b';

        const grad = ctx.createLinearGradient(px, py, px + subSize, py + subSize);
        grad.addColorStop(0, baseHex);
        grad.addColorStop(1, '#181f2c');
        ctx.fillStyle = grad;
        ctx.fillRect(px + 2, py + 2, subSize - 4, subSize - 4);

        // Top-left brushed bevel highlight & bottom-right shadow bevel
        ctx.fillStyle = 'rgba(148, 175, 210, 0.14)';
        ctx.fillRect(px + 2, py + 2, subSize - 4, 2);
        ctx.fillRect(px + 2, py + 2, 2, subSize - 4);

        ctx.fillStyle = 'rgba(5, 8, 14, 0.72)';
        ctx.fillRect(px + 2, py + subSize - 4, subSize - 4, 2);
        ctx.fillRect(px + subSize - 4, py + 2, 2, subSize - 4);

        // Micro-anodized horizontal brushing lines
        for (let b = 0; b < 16; b++) {
          ctx.fillStyle = rng() > 0.5 ? 'rgba(203, 213, 225, 0.045)' : 'rgba(4, 6, 12, 0.12)';
          ctx.fillRect(px + 6 + rng() * (subSize - 24), py + 6 + rng() * (subSize - 12), 14, 1.5);
        }

        // Subtle inner technical square inlay
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 22, py + 22, subSize - 44, subSize - 44);

        // Precision machined corner rivets
        const ins = 14;
        for (const [rx, ry] of [
          [px + ins, py + ins],
          [px + subSize - ins, py + ins],
          [px + ins, py + subSize - ins],
          [px + subSize - ins, py + subSize - ins],
        ]) {
          ctx.fillStyle = '#090d14';
          ctx.beginPath();
          ctx.arc(rx, ry, 5.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#475569';
          ctx.beginPath();
          ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Dark expansion joint seam
        ctx.strokeStyle = '#090c12';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 0.5, py + 0.5, subSize - 1, subSize - 1);
      }
    }

    // Stronger primary 1x1 cell border grooves
    ctx.strokeStyle = '#05070b';
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, w / 2, h / 2);
    ctx.strokeRect(w / 2, 0, w / 2, h / 2);
    ctx.strokeRect(0, h / 2, w / 2, h / 2);
    ctx.strokeRect(w / 2, h / 2, w / 2, h / 2);
  }, true);
}

/**
 * 1.5 Glacial Crystal White-Ice Floor Texture (Ice Castle Theme - 512px)
 */
export function getIceCastleFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('ice_castle_floor_tile_v4', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(33011);

    // Crisp cool silver-blue grout joint around white tile
    ctx.fillStyle = '#8dbbe6';
    ctx.fillRect(0, 0, w, h);

    // Crisp frosted white-marble / glacier-snow tile gradient
    const iceGrad = ctx.createRadialGradient(w * 0.44, h * 0.40, 24, w * 0.5, h * 0.5, w * 0.72);
    iceGrad.addColorStop(0, '#ffffff');
    iceGrad.addColorStop(0.52, '#f3f8ff');
    iceGrad.addColorStop(0.88, '#e3effc');
    iceGrad.addColorStop(1, '#d2e5fa');
    ctx.fillStyle = iceGrad;
    ctx.fillRect(10, 10, w - 20, h - 20);

    // Beveled outer ice frame + bright specular inner rim
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#b6d8f7';
    ctx.strokeRect(7, 7, w - 14, h - 14);

    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Subtle internal crystalline frost facets
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(28, 28);
    ctx.lineTo(240, 48);
    ctx.lineTo(130, 210);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(147, 197, 253, 0.16)';
    ctx.beginPath();
    ctx.moveTo(484, 484);
    ctx.lineTo(240, 464);
    ctx.lineTo(395, 290);
    ctx.closePath();
    ctx.fill();

    // Delicate pale-ice subsurface fracture veins
    ctx.strokeStyle = 'rgba(108, 176, 238, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(52, 46);
    ctx.lineTo(186, 174);
    ctx.lineTo(330, 114);
    ctx.lineTo(454, 248);
    ctx.moveTo(186, 174);
    ctx.lineTo(222, 392);
    ctx.moveTo(118, 360);
    ctx.lineTo(222, 392);
    ctx.lineTo(380, 444);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(54, 48);
    ctx.lineTo(188, 176);
    ctx.lineTo(332, 116);
    ctx.stroke();

    // Soft frost sparkles
    for (let i = 0; i < 75; i++) {
      ctx.fillStyle = rng() > 0.35 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(147, 197, 253, 0.42)';
      ctx.fillRect(24 + rng() * (w - 48), 24 + rng() * (h - 48), 2.5, 2.5);
    }
  }, true);
}

/**
 * 1.6 Orbital Space Deck Floor Texture (Space Station Theme - 512px)
 */
export function getSpaceStationFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('space_station_floor_tile_v2', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(55019);

    ctx.fillStyle = '#0b101b';
    ctx.fillRect(0, 0, w, h);

    const metalGrad = ctx.createLinearGradient(0, 0, w, h);
    metalGrad.addColorStop(0, '#273244');
    metalGrad.addColorStop(0.5, '#1f2937');
    metalGrad.addColorStop(1, '#111827');
    ctx.fillStyle = metalGrad;
    ctx.fillRect(10, 10, w - 20, h - 20);

    // Subtle brushed hull lines
    for (let y = 16; y < h - 16; y += 4) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(16, y, w - 32, 1.5);
    }

    ctx.strokeStyle = '#4b5563';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    // Plasma energy conduits
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(w / 2, 14); ctx.lineTo(w / 2, h - 14);
    ctx.moveTo(14, h / 2); ctx.lineTo(w - 14, h / 2);
    ctx.stroke();

    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(w / 2, 14); ctx.lineTo(w / 2, h - 14);
    ctx.moveTo(14, h / 2); ctx.lineTo(w - 14, h / 2);
    ctx.stroke();

    // Central orbital core socket
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 9, 0, Math.PI * 2);
    ctx.fill();

    // Recessed Titanium Hex Rivets
    ctx.fillStyle = '#9ca3af';
    for (const [rx, ry] of [[28, 28], [w - 28, 28], [28, h - 28], [w - 28, h - 28]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }, true);
}

/**
 * 1.7 Biohazard Research Deck Floor Texture (Toxic Sewer Theme - 512px)
 */
export function getToxicSewerFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('toxic_sewer_floor_tile_v3', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(66027);

    // Recessed dark seam border
    ctx.fillStyle = '#090f0c';
    ctx.fillRect(0, 0, w, h);

    // Sleek dark graphite-steel modular deck plate
    const plateGrad = ctx.createLinearGradient(0, 0, w, h);
    plateGrad.addColorStop(0, '#222d26');
    plateGrad.addColorStop(0.5, '#18211c');
    plateGrad.addColorStop(1, '#111814');
    ctx.fillStyle = plateGrad;
    ctx.fillRect(14, 14, w - 28, h - 28);

    // Subtle specular top-left bevel highlight & bottom-right edge shadow
    ctx.fillStyle = 'rgba(134, 239, 172, 0.09)';
    ctx.fillRect(14, 14, w - 28, 7);
    ctx.fillRect(14, 14, 7, h - 28);
    ctx.fillStyle = 'rgba(2, 6, 4, 0.45)';
    ctx.fillRect(14, h - 21, w - 28, 7);
    ctx.fillRect(w - 21, 14, 7, h - 28);

    // Subtle inner plate seam
    ctx.strokeStyle = '#0d1410';
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, w - 112, h - 112);

    // Brushed metallic micro-grain
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(167, 243, 208, 0.04)' : 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(24 + rng() * (w - 48), 24 + rng() * (h - 48), 10, 2);
    }

    // Corner machined micro-LED sockets (subtle toxic green pinpoints matching Reference Image 2)
    for (const [rx, ry] of [[36, 36], [w - 36, 36], [36, h - 36], [w - 36, h - 36]]) {
      ctx.fillStyle = '#050806';
      ctx.beginPath();
      ctx.arc(rx, ry, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }, true);
}

/**
 * 1.8 Pressed-Sugar Checkerboard Candy Floor Texture (Candy Park Theme - 512px)
 */
export function getCandyParkFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('candy_park_floor_tile_v3', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(9211);
    const cellW = w / 2;
    const cellH = h / 2;

    // Pressed-sugar pink grout seam
    ctx.fillStyle = '#e879a9';
    ctx.fillRect(0, 0, w, h);

    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        const x = c * cellW;
        const y = r * cellH;
        const isLight = (r + c) % 2 === 0;

        const pad = 10;
        const tw = cellW - pad * 2;
        const th = cellH - pad * 2;
        const grad = ctx.createLinearGradient(x + pad, y + pad, x + pad + tw, y + pad + th);
        if (isLight) {
          grad.addColorStop(0, '#fff0f7');
          grad.addColorStop(0.55, '#fde2ef');
          grad.addColorStop(1, '#fbcbe2');
        } else {
          grad.addColorStop(0, '#fbcfe8');
          grad.addColorStop(0.55, '#f7a7cf');
          grad.addColorStop(1, '#f28bc0');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x + pad, y + pad, tw, th);

        // Top-left sugar glaze catchlight & bottom-right bevel shadow
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(x + pad, y + pad, tw, 8);
        ctx.fillRect(x + pad, y + pad, 8, th);

        ctx.fillStyle = 'rgba(190, 24, 93, 0.14)';
        ctx.fillRect(x + pad, y + pad + th - 8, tw, 8);
        ctx.fillRect(x + pad + tw - 8, y + pad, 8, th);

        // Delicate sugar crystal specks
        for (let s = 0; s < 90; s++) {
          ctx.fillStyle = rng() > 0.4 ? 'rgba(255, 255, 255, 0.34)' : 'rgba(244, 114, 182, 0.12)';
          ctx.fillRect(x + pad + 12 + rng() * (tw - 24), y + pad + 12 + rng() * (th - 24), 3, 2.5);
        }
      }
    }
  }, true);
}

/**
 * 1.9 Haunted Cobblestone Graveyard Floor Texture (Haunted Graveyard Theme - 512px)
 */
export function getHauntedGraveyardFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('haunted_graveyard_floor_tile_v3', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(88100);

    // Recessed dark mossy-slate grout border
    ctx.fillStyle = '#1b261d';
    ctx.fillRect(0, 0, w, h);

    // Weathered moss-stone flagstone slab face
    const slabGrad = ctx.createLinearGradient(0, 0, w, h);
    slabGrad.addColorStop(0, '#5a7846');
    slabGrad.addColorStop(0.45, '#466139');
    slabGrad.addColorStop(1, '#31472c');
    ctx.fillStyle = slabGrad;
    ctx.fillRect(18, 18, w - 36, h - 36);

    // Subtle top-left bevel catchlight & bottom-right stone edge shadow
    ctx.fillStyle = 'rgba(154, 188, 122, 0.24)';
    ctx.fillRect(18, 18, w - 36, 10);
    ctx.fillRect(18, 18, 10, h - 36);
    ctx.fillStyle = 'rgba(14, 22, 16, 0.38)';
    ctx.fillRect(18, h - 28, w - 36, 10);
    ctx.fillRect(w - 28, 18, 10, h - 36);

    // Organic damp moss mottling & stone grain (clean & uncluttered)
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = rng() > 0.45 ? 'rgba(42, 68, 36, 0.22)' : 'rgba(98, 126, 74, 0.16)';
      ctx.beginPath();
      ctx.ellipse(36 + rng() * (w - 72), 36 + rng() * (h - 72), 14 + rng() * 34, 10 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 620; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(210, 228, 192, 0.08)' : 'rgba(16, 26, 18, 0.18)';
      ctx.fillRect(24 + rng() * (w - 48), 24 + rng() * (h - 48), 3, 2.5);
    }

    // Subtle hairline stone crack
    ctx.strokeStyle = 'rgba(20, 30, 22, 0.48)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(64, 82);
    ctx.lineTo(175, 198);
    ctx.lineTo(310, 165);
    ctx.moveTo(175, 198);
    ctx.lineTo(240, 360);
    ctx.stroke();
  }, true);
}

/**
 * 1.10 White Illuminated Studio Test Room Floor Texture (512px)
 */
export function getTestRoomFloorTexture(): THREE.CanvasTexture {
  return createCachedTexture('test_room_floor_tile_v1', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    // Subtle crisp tile border seam
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    // Inner studio tile frame highlight
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(14, 14, w - 28, h - 28);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Corner calibration crosshairs
    ctx.fillStyle = '#94a3b8';
    const ins = 18;
    for (const [cx, cy] of [
      [ins, ins],
      [w - ins, ins],
      [ins, h - ins],
      [w - ins, h - ins],
    ]) {
      ctx.fillRect(cx - 5, cy - 1, 10, 2);
      ctx.fillRect(cx - 1, cy - 5, 2, 10);
    }
  }, true);
}
