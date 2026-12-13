import React, { useEffect, useMemo, useRef } from 'react';
import { DefenseCoinFace, DefenseCoinTossState } from '../game/deathmatch';
import { Coins, Shield, Sparkles } from 'lucide-react';

interface DefenseCoinTossOverlayProps {
  coinToss: DefenseCoinTossState;
  isPt: boolean;
  canTrigger: boolean;
  onTriggerToss?: () => void;
}

const COIN_CANVAS_SIZE = 360;

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<[number, number]>,
  close = true
) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  if (close) ctx.closePath();
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Draws the shared ultra-detailed embossed solid golden coin disc with milled reeding,
 * rope bead rim, inner recessed dish, and layered metallic specular lighting.
 */
function drawEmbossedGoldenDisc(ctx: CanvasRenderingContext2D, size: number) {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.46;

  ctx.clearRect(0, 0, size, size);

  // Outer drop shadow halo
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 4, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20, 10, 0, 0.45)';
  ctx.fill();
  ctx.restore();

  // Outer beveled coin rim (bright gold highlight top-left to deep bronze bottom-right)
  const outerRimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  outerRimGrad.addColorStop(0, '#FFFBEB');
  outerRimGrad.addColorStop(0.22, '#FDE047');
  outerRimGrad.addColorStop(0.55, '#D97706');
  outerRimGrad.addColorStop(0.85, '#92400E');
  outerRimGrad.addColorStop(1, '#F59E0B');

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = outerRimGrad;
  ctx.fill();

  // Crisp gold rim edge line
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#78350F';
  ctx.stroke();

  // Reeded / notched metallic coin border around circumference (56 raised notches)
  const notchCount = 56;
  const notchOuter = r - 3;
  const notchInner = r - 12;
  for (let i = 0; i < notchCount; i++) {
    const a = (i / notchCount) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * notchInner;
    const y1 = cy + Math.sin(a) * notchInner;
    const x2 = cx + Math.cos(a) * notchOuter;
    const y2 = cy + Math.sin(a) * notchOuter;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(113, 63, 18, 0.72)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x1 - 0.8, y1 - 0.8);
    ctx.lineTo(x2 - 0.8, y2 - 0.8);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
    ctx.stroke();
  }

  // Raised golden ring step separating rim and recessed center dish
  const ringR = r * 0.875;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.lineWidth = 7;
  const ringGrad = ctx.createLinearGradient(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
  ringGrad.addColorStop(0, '#FFF7CC');
  ringGrad.addColorStop(0.45, '#FACC15');
  ringGrad.addColorStop(0.85, '#B45309');
  ringGrad.addColorStop(1, '#FDE047');
  ctx.strokeStyle = ringGrad;
  ctx.stroke();

  // Dark inner shadow edge of the recessed dish (creates deep coin basin relief)
  const dishR = r * 0.835;
  const dishBaseGrad = ctx.createRadialGradient(
    cx - dishR * 0.28,
    cy - dishR * 0.3,
    dishR * 0.08,
    cx,
    cy,
    dishR
  );
  dishBaseGrad.addColorStop(0, '#FEF08A');
  dishBaseGrad.addColorStop(0.32, '#FACC15');
  dishBaseGrad.addColorStop(0.72, '#D97706');
  dishBaseGrad.addColorStop(1, '#9A5B08');

  ctx.beginPath();
  ctx.arc(cx, cy, dishR, 0, Math.PI * 2);
  ctx.fillStyle = dishBaseGrad;
  ctx.fill();

  // Inner cast rim groove (top-left dark recess, bottom-right highlight catch)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, dishR - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx + 3, cy + 3, dishR, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(92, 42, 4, 0.65)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 2.5, cy - 2.5, dishR, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.55)';
  ctx.stroke();
  ctx.restore();

  // Delicate inner pearl/bead border (32 embossed golden studs)
  const beadR = dishR * 0.915;
  const beadCount = 32;
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    const bx = cx + Math.cos(a) * beadR;
    const by = cy + Math.sin(a) * beadR;

    ctx.beginPath();
    ctx.arc(bx + 0.9, by + 1.1, 2.7, 0, Math.PI * 2);
    ctx.fillStyle = '#78350F';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
    const bGrad = ctx.createRadialGradient(bx - 0.8, by - 0.8, 0.2, bx, by, 2.5);
    bGrad.addColorStop(0, '#FFFBEB');
    bGrad.addColorStop(0.6, '#FACC15');
    bGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = bGrad;
    ctx.fill();
  }

  // Subtle concentric engraved filigree hairline ring
  ctx.beginPath();
  ctx.arc(cx, cy, dishR * 0.82, 0, Math.PI * 2);
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 0.6, cy - 0.6, dishR * 0.82, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.45)';
  ctx.stroke();
}

function drawEmbossedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  maxWidth: number
) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Deep dark bronze drop shadow (embossed recess underneath)
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = '#5C2A04';
  ctx.fillStyle = '#5C2A04';
  ctx.strokeText(text, x + 2.5, y + 3.2, maxWidth);
  ctx.fillText(text, x + 2.5, y + 3.2, maxWidth);

  // Top-left bright specular lip highlight
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#FFFBEB';
  ctx.fillStyle = '#FFFBEB';
  ctx.strokeText(text, x - 1.4, y - 1.5, maxWidth);
  ctx.fillText(text, x - 1.4, y - 1.5, maxWidth);

  // Rich sculpted metallic gold main face
  const tGrad = ctx.createLinearGradient(x, y - 24, x, y + 24);
  tGrad.addColorStop(0, '#FEF9C3');
  tGrad.addColorStop(0.35, '#FACC15');
  tGrad.addColorStop(0.75, '#EAB308');
  tGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = tGrad;
  ctx.fillText(text, x, y, maxWidth);

  ctx.restore();
}

/**
 * Draws a raised 3D-embossed golden polygon/path (recessed shadow + top-left bevel + gold gradient).
 */
function fillEmbossedGoldShape(
  ctx: CanvasRenderingContext2D,
  drawPath: (ox: number, oy: number) => void,
  tone: 'bright' | 'mid' | 'deep' | 'recess' = 'mid',
  bounds?: { top: number; bottom: number }
) {
  const topY = bounds?.top ?? 40;
  const botY = bounds?.bottom ?? 320;

  if (tone === 'recess') {
    ctx.save();
    drawPath(0, 0);
    const rGrad = ctx.createLinearGradient(0, topY, 0, botY);
    rGrad.addColorStop(0, '#78350F');
    rGrad.addColorStop(0.55, '#92400E');
    rGrad.addColorStop(1, '#B45309');
    ctx.fillStyle = rGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#5C2A04';
    ctx.stroke();

    // Inner bottom catch light
    drawPath(-1.2, -1.2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.5)';
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.save();
  // 1) Cast shadow beneath raised relief
  drawPath(2.6, 3.0);
  ctx.fillStyle = 'rgba(72, 30, 3, 0.88)';
  ctx.fill();

  // 2) Specular upper-left bevel highlight
  drawPath(-1.5, -1.6);
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();

  // 3) Main sculpted gold surface
  drawPath(0, 0);
  const g = ctx.createLinearGradient(0, topY, 0, botY);
  if (tone === 'bright') {
    g.addColorStop(0, '#FFFBEB');
    g.addColorStop(0.45, '#FEF08A');
    g.addColorStop(1, '#EAB308');
  } else if (tone === 'deep') {
    g.addColorStop(0, '#FDE047');
    g.addColorStop(0.5, '#D97706');
    g.addColorStop(1, '#92400E');
  } else {
    g.addColorStop(0, '#FEF9C3');
    g.addColorStop(0.4, '#FACC15');
    g.addColorStop(1, '#B45309');
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
  ctx.stroke();
  ctx.restore();
}

function drawSmallGoldStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.44;
    pts.push([x + Math.cos(a) * rad, y + Math.sin(a) * rad]);
  }
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      drawPolygon(
        ctx,
        pts.map(([px, py]) => [px + ox, py + oy])
      );
    },
    'bright',
    { top: y - r, bottom: y + r }
  );
}

function drawMechaBombersCoinFace(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = COIN_CANVAS_SIZE;
  const cx = s * 0.5;
  const cy = s * 0.5;

  drawEmbossedGoldenDisc(ctx, s);

  // Embossed decorative crest lines flanking center bomb icon
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      roundedRectPath(ctx, cx - 94 + ox, cy - 3 + oy, 46, 6, 3);
    },
    'bright',
    { top: cy - 6, bottom: cy + 6 }
  );
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      roundedRectPath(ctx, cx + 48 + ox, cy - 3 + oy, 46, 6, 3);
    },
    'bright',
    { top: cy - 6, bottom: cy + 6 }
  );

  // Center embossed miniature golden bomb emblem
  // Bomb fuse stem
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(cx + 6 + ox, cy - 22 + oy);
      ctx.quadraticCurveTo(cx + 18 + ox, cy - 38 + oy, cx + 29 + ox, cy - 31 + oy);
      ctx.lineTo(cx + 26 + ox, cy - 25 + oy);
      ctx.quadraticCurveTo(cx + 16 + ox, cy - 31 + oy, cx + 11 + ox, cy - 19 + oy);
      ctx.closePath();
    },
    'bright',
    { top: cy - 40, bottom: cy - 16 }
  );
  // Bomb collar
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      roundedRectPath(ctx, cx - 10 + ox, cy - 26 + oy, 20, 8, 3);
    },
    'deep',
    { top: cy - 26, bottom: cy - 18 }
  );
  // Bomb body sphere
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + 4 + oy, 25, 0, Math.PI * 2);
    },
    'mid',
    { top: cy - 21, bottom: cy + 29 }
  );
  // Bomb highlight crescent
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx - 8, cy - 5, 7.5, Math.PI * 0.9, Math.PI * 1.75);
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#FFFBEB';
  ctx.stroke();
  ctx.restore();
  // Fuse spark star
  drawSmallGoldStar(ctx, cx + 31, cy - 29, 8.5);

  // Flanking embossed heraldic stars
  drawSmallGoldStar(ctx, cx - 106, cy, 8);
  drawSmallGoldStar(ctx, cx + 106, cy, 8);

  // Top "MECHA" and Bottom "BOMBERS" embossed typography in arcade font
  drawEmbossedText(
    ctx,
    'MECHA',
    cx,
    cy - 64,
    '900 39px "Bungee", "Silkscreen", sans-serif',
    210
  );
  drawEmbossedText(
    ctx,
    'BOMBERS',
    cx,
    cy + 65,
    '900 34px "Bungee", "Silkscreen", sans-serif',
    225
  );

  // Small crown accent star at top & bottom of inner emblem
  drawSmallGoldStar(ctx, cx, cy - 106, 7);
  drawSmallGoldStar(ctx, cx, cy + 105, 7);
}

/**
 * Draws Vektor's 2D front portrait in sculpted 100% golden relief, strictly faithful
 * to src/graphics/characters/vektorModel.ts (dome helmet, vertical forehead fin,
 * arched brow band, curved wrap-around visor with angular slanted eyes, angled cheek
 * plates, pointed 6-sided chin guard, cylindrical ear pods, upper ear blades & lower wings).
 */
function drawVektorCoinFace(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const s = COIN_CANVAS_SIZE;
  const cx = s * 0.5;
  const cy = s * 0.5 + 10;

  drawEmbossedGoldenDisc(ctx, s);

  // Scale helper matching vektorModel head proportions (head radius ~0.31 -> ~58px)
  const sc = 178;
  const px = (x: number) => cx + x * sc;
  const py = (y: number) => cy - y * sc;

  // 1. Lower swept ear wings (drawn behind ear pods & dome)
  for (const side of [-1, 1]) {
    const lowerWingPts: [number, number][] = [
      [px(side * 0.28), py(0.06)],
      [px(side * 0.48), py(0.04)],
      [px(side * 0.62), py(0.20)],
      [px(side * 0.50), py(0.26)],
      [px(side * 0.30), py(0.14)],
    ];
    fillEmbossedGoldShape(
      ctx,
      (ox, oy) => {
        drawPolygon(
          ctx,
          lowerWingPts.map(([x, y]) => [x + ox, y + oy])
        );
      },
      'deep',
      { top: py(0.27), bottom: py(0.02) }
    );
  }

  // 2. Upper swept ear jet blades flanking the helmet
  for (const side of [-1, 1]) {
    const upperBladePts: [number, number][] = [
      [px(side * 0.27), py(0.14)],
      [px(side * 0.38), py(0.21)],
      [px(side * 0.51), py(0.51)],
      [px(side * 0.42), py(0.55)],
      [px(side * 0.29), py(0.32)],
    ];
    fillEmbossedGoldShape(
      ctx,
      (ox, oy) => {
        drawPolygon(
          ctx,
          upperBladePts.map(([x, y]) => [x + ox, y + oy])
        );
      },
      'bright',
      { top: py(0.56), bottom: py(0.14) }
    );
    // Blade inner engraving line
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(px(side * 0.33), py(0.24));
    ctx.lineTo(px(side * 0.45), py(0.49));
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.65)';
    ctx.stroke();
    ctx.restore();
  }

  // 3. Neck & subtle chest shoulder collar + iconic hexagonal chest core crest at bottom
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      drawPolygon(ctx, [
        [px(-0.28) + ox, py(-0.38) + oy],
        [px(-0.18) + ox, py(-0.25) + oy],
        [px(0.18) + ox, py(-0.25) + oy],
        [px(0.28) + ox, py(-0.38) + oy],
        [px(0.18) + ox, py(-0.49) + oy],
        [px(-0.18) + ox, py(-0.49) + oy],
      ]);
    },
    'deep',
    { top: py(-0.25), bottom: py(-0.49) }
  );

  // Tiny hexagonal Vektor chest core badge
  const hexPts: [number, number][] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    hexPts.push([px(Math.cos(a) * 0.068), py(-0.375 + Math.sin(a) * 0.068)]);
  }
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      drawPolygon(
        ctx,
        hexPts.map(([x, y]) => [x + ox, y + oy])
      );
    },
    'bright',
    { top: py(-0.30), bottom: py(-0.45) }
  );

  // 4. Cylindrical ear pods on left & right sides of head
  for (const side of [-1, 1]) {
    fillEmbossedGoldShape(
      ctx,
      (ox, oy) => {
        roundedRectPath(
          ctx,
          px(side < 0 ? -0.365 : 0.255) + ox,
          py(0.105) + oy,
          0.11 * sc,
          0.19 * sc,
          7
        );
      },
      'deep',
      { top: py(0.11), bottom: py(-0.09) }
    );
    // Ear pod outer flange ring
    fillEmbossedGoldShape(
      ctx,
      (ox, oy) => {
        roundedRectPath(
          ctx,
          px(side < 0 ? -0.378 : 0.318) + ox,
          py(0.08) + oy,
          0.06 * sc,
          0.14 * sc,
          5
        );
      },
      'bright',
      { top: py(0.08), bottom: py(-0.06) }
    );
  }

  // 5. Rounded Helmet Dome (0.96 width proportion)
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      ctx.beginPath();
      ctx.ellipse(px(0) + ox, py(0.03) + oy, 0.305 * sc, 0.302 * sc, 0, 0, Math.PI * 2);
    },
    'mid',
    { top: py(0.34), bottom: py(-0.28) }
  );

  // Dome subtle panel seam curve
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(px(0), py(0.08), 0.22 * sc, 0.20 * sc, 0, Math.PI * 1.12, Math.PI * 1.88);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.38)';
  ctx.stroke();
  ctx.restore();

  // 6. Wrap-around curved visor recess (characteristic wide horizontal Vektor visor)
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(px(-0.275) + ox, py(0.09) + oy);
      ctx.quadraticCurveTo(px(0) + ox, py(0.135) + oy, px(0.275) + ox, py(0.09) + oy);
      ctx.quadraticCurveTo(px(0.285) + ox, py(-0.04) + oy, px(0.235) + ox, py(-0.09) + oy);
      ctx.quadraticCurveTo(px(0) + ox, py(-0.125) + oy, px(-0.235) + ox, py(-0.09) + oy);
      ctx.quadraticCurveTo(px(-0.285) + ox, py(-0.04) + oy, px(-0.275) + ox, py(0.09) + oy);
      ctx.closePath();
    },
    'recess',
    { top: py(0.14), bottom: py(-0.13) }
  );

  // Embossed slanted mecha eyes inside visor (pure golden relief)
  for (const side of [-1, 1]) {
    const eyePts: [number, number][] = [
      [px(side * 0.055), py(0.005)],
      [px(side * 0.195), py(0.048)],
      [px(side * 0.215), py(-0.015)],
      [px(side * 0.075), py(-0.045)],
    ];
    fillEmbossedGoldShape(
      ctx,
      (ox, oy) => {
        drawPolygon(
          ctx,
          eyePts.map(([x, y]) => [x + ox, y + oy])
        );
      },
      'bright',
      { top: py(0.055), bottom: py(-0.05) }
    );
  }

  // 7. Arched symmetric brow band overhanging the visor
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(px(-0.305) + ox, py(0.085) + oy);
      ctx.quadraticCurveTo(px(0) + ox, py(0.185) + oy, px(0.305) + ox, py(0.085) + oy);
      ctx.lineTo(px(0.288) + ox, py(0.042) + oy);
      ctx.quadraticCurveTo(px(0) + ox, py(0.122) + oy, px(-0.288) + ox, py(0.042) + oy);
      ctx.closePath();
    },
    'deep',
    { top: py(0.19), bottom: py(0.04) }
  );

  // 8. Central tapered vertical forehead crest fin (foreFin)
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      drawPolygon(ctx, [
        [px(0) + ox, py(0.14) + oy],
        [px(0.068) + ox, py(0.21) + oy],
        [px(0.036) + ox, py(0.465) + oy],
        [px(-0.036) + ox, py(0.465) + oy],
        [px(-0.068) + ox, py(0.21) + oy],
      ]);
    },
    'bright',
    { top: py(0.47), bottom: py(0.14) }
  );

  // Center ridge line along foreFin for extra relief
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(px(0), py(0.16));
  ctx.lineTo(px(0), py(0.45));
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.85)';
  ctx.stroke();
  ctx.restore();

  // 9. Angled cheek armor plates flanking lower visor
  for (const side of [-1, 1]) {
    const cheekPts: [number, number][] = [
      [px(side * 0.13), py(-0.115)],
      [px(side * 0.255), py(-0.055)],
      [px(side * 0.285), py(-0.165)],
      [px(side * 0.195), py(-0.245)],
      [px(side * 0.115), py(-0.195)],
    ];
    fillEmbossedGoldShape(
      ctx,
      (ox, oy) => {
        drawPolygon(
          ctx,
          cheekPts.map(([x, y]) => [x + ox, y + oy])
        );
      },
      'mid',
      { top: py(-0.05), bottom: py(-0.25) }
    );
  }

  // 10. Pointed 6-sided central chin guard (chin cone)
  fillEmbossedGoldShape(
    ctx,
    (ox, oy) => {
      drawPolygon(ctx, [
        [px(-0.125) + ox, py(-0.11) + oy],
        [px(0.125) + ox, py(-0.11) + oy],
        [px(0.105) + ox, py(-0.205) + oy],
        [px(0) + ox, py(-0.275) + oy],
        [px(-0.105) + ox, py(-0.205) + oy],
      ]);
    },
    'bright',
    { top: py(-0.11), bottom: py(-0.28) }
  );

  // Subtle decorative embossed star accents left & right
  drawSmallGoldStar(ctx, px(-0.56), py(-0.26), 6.5);
  drawSmallGoldStar(ctx, px(0.56), py(-0.26), 6.5);
}

const CoinFaceCanvas: React.FC<{
  face: DefenseCoinFace;
  className?: string;
}> = React.memo(({ face, className }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (face === 'mechabombers') {
      drawMechaBombersCoinFace(canvas);
    } else {
      drawVektorCoinFace(canvas);
    }
  }, [face]);

  return (
    <canvas
      ref={canvasRef}
      width={COIN_CANVAS_SIZE}
      height={COIN_CANVAS_SIZE}
      className={className}
    />
  );
});

interface CoinBurstParticle {
  id: number;
  kind: 'orb' | 'star4';
  dx: number;
  dy: number;
  size: number;
  rot: number;
  delay: number;
  dur: number;
}

const GOLDEN_BURST_PARTICLES: CoinBurstParticle[] = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.06);
  const dist = 78 + ((i * 37) % 68);
  const kind: 'orb' | 'star4' = i % 2 === 0 ? 'star4' : 'orb';
  const size = kind === 'star4' ? 14 + (i % 4) * 4 : 7 + (i % 4) * 3;
  const delay = (i % 5) * 0.045;
  const dur = 1.95 - delay;
  return {
    id: i,
    kind,
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist),
    size,
    rot: (i % 2 === 0 ? 1 : -1) * (45 + ((i * 29) % 110)),
    delay,
    dur,
  };
});

export const DefenseCoinTossOverlay: React.FC<DefenseCoinTossOverlayProps> = ({
  coinToss,
  isPt,
  canTrigger,
  onTriggerToss,
}) => {
  const trueBlueFace = coinToss.faceAssignment.blue;
  const trueRedFace = coinToss.faceAssignment.red;

  const faceLabel = (face: DefenseCoinFace) =>
    face === 'mechabombers' ? 'MECHA BOMBERS' : 'VEKTOR';

  // Visual roulette before unlocking toss button: flips between sides and settles cleanly
  const { displayedBlueFace, displayedRedFace, drawLocked, drawPulseKey } = useMemo(() => {
    if (coinToss.phase !== 'assigning_faces') {
      return {
        displayedBlueFace: trueBlueFace,
        displayedRedFace: trueRedFace,
        drawLocked: true,
        drawPulseKey: -1,
      };
    }
    const total = Math.max(0.2, coinToss.assignDuration || 2.2);
    const elapsed = Math.max(0, Math.min(total, total - coinToss.phaseTimer));
    const p = elapsed / total;
    if (p >= 0.82) {
      return {
        displayedBlueFace: trueBlueFace,
        displayedRedFace: trueRedFace,
        drawLocked: true,
        drawPulseKey: 99,
      };
    }
    const step = Math.floor((1 - Math.pow(1 - p / 0.82, 1.85)) * 10);
    const flipped = step % 2 === 1;
    const blue: DefenseCoinFace = flipped
      ? trueBlueFace === 'mechabombers'
        ? 'vektor'
        : 'mechabombers'
      : trueBlueFace;
    const red: DefenseCoinFace = blue === 'mechabombers' ? 'vektor' : 'mechabombers';
    return {
      displayedBlueFace: blue,
      displayedRedFace: red,
      drawLocked: false,
      drawPulseKey: step,
    };
  }, [coinToss.phase, coinToss.phaseTimer, coinToss.assignDuration, trueBlueFace, trueRedFace]);

  // Vertical 3D coin flip (rotateX): rises up, shrinks toward apex, returns to original size
  const { rotateXDeg, liftY, scaleVal } = useMemo(() => {
    if (coinToss.phase === 'assigning_faces' || coinToss.phase === 'waiting_toss') {
      return { rotateXDeg: -10, liftY: 0, scaleVal: 1 };
    }
    if (coinToss.phase === 'spinning') {
      const total = Math.max(0.1, coinToss.spinDuration || 2.4);
      const elapsed = Math.max(0, Math.min(total, total - coinToss.phaseTimer));
      const p = elapsed / total;
      const eased = 1 - Math.pow(1 - p, 2.25);
      // rotateX flips vertically end-over-end; 180deg keeps Vektor face upright!
      const targetOffset = coinToss.winningFace === 'vektor' ? 180 : 0;
      const totalTurns = 6 * 360 + targetOffset;
      const arc = Math.sin(p * Math.PI);
      const upwardY = -arc * 82;
      const apexShrinkScale = 1 - arc * 0.44;
      return {
        rotateXDeg: eased * totalTurns,
        liftY: upwardY,
        scaleVal: apexShrinkScale,
      };
    }
    // Result locked cleanly on winningFace at original scale
    return {
      rotateXDeg: coinToss.winningFace === 'vektor' ? 180 : 0,
      liftY: 0,
      scaleVal: 1.0,
    };
  }, [coinToss.phase, coinToss.phaseTimer, coinToss.spinDuration, coinToss.winningFace]);

  const winnerTeamName =
    coinToss.winnerTeam === 'blue'
      ? isPt
        ? 'EQUIPE AZUL'
        : 'TEAM BLUE'
      : isPt
      ? 'EQUIPE VERMELHA'
      : 'TEAM RED';

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-2 sm:p-3 bg-[#030917]/64 pointer-events-auto overflow-hidden">
      <div className="relative w-full max-w-lg text-white flex flex-col items-center gap-2 sm:gap-2.5">
        {/* Compact Title & Rule Info */}
        <div className="text-center space-y-0.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
          <div className="inline-flex items-center gap-1 text-[#FDE047] font-ui font-black text-[9px] sm:text-[10px] uppercase tracking-wider">
            <Shield className="w-3 h-3 text-[#38BDF8]" />
            <span>{isPt ? 'MODO DEFENSIVO · SORTEIO INICIAL' : 'DEFENSIVE MODE · OPENING TOSS'}</span>
          </div>
          <h2 className="font-arcade text-base sm:text-xl tracking-wide text-[#FDE047] uppercase drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)] leading-tight">
            {isPt ? 'MOEDA REAL DOURADA' : 'GOLDEN COIN TOSS'}
          </h2>
          <p className="font-ui font-semibold text-[10px] sm:text-[11px] text-slate-200 max-w-sm mx-auto leading-snug">
            {isPt
              ? 'A face sorteada define qual torre abre o escudo primeiro (a cada 1 min, por 20s).'
              : 'Winning face decides which tower shield opens first (every 1 min, for 20s).'}
          </p>
        </div>

        {/* Team-to-Face Assignment Draw Row (frameless, compact) */}
        <div className="flex items-center justify-center gap-5 sm:gap-9 w-full drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
          {/* Blue Team Face */}
          <div
            className={`flex items-center gap-2 transition-transform duration-150 ${
              coinToss.phase === 'result' && coinToss.winnerTeam === 'blue'
                ? 'scale-105'
                : coinToss.phase === 'assigning_faces' && !drawLocked
                ? drawPulseKey % 2 === 0
                  ? 'scale-105'
                  : 'scale-95'
                : ''
            }`}
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0">
              <CoinFaceCanvas face={displayedBlueFace} className="w-full h-full" />
            </div>
            <div className="min-w-0">
              <div className="font-ui font-black text-[9px] sm:text-[10px] text-[#60A5FA] uppercase leading-tight">
                {isPt ? 'EQUIPE AZUL' : 'TEAM BLUE'}
              </div>
              <div className="font-arcade text-[11px] sm:text-xs text-[#FEF08A] leading-tight">
                {faceLabel(displayedBlueFace)}
              </div>
              {coinToss.phase === 'result' && coinToss.winnerTeam === 'blue' && (
                <div className="font-ui font-black text-[9px] text-[#4ADE80] uppercase leading-tight">
                  {isPt ? 'ABRE PRIMEIRO!' : 'OPENS FIRST!'}
                </div>
              )}
            </div>
          </div>

          {/* Red Team Face */}
          <div
            className={`flex items-center gap-2 transition-transform duration-150 ${
              coinToss.phase === 'result' && coinToss.winnerTeam === 'red'
                ? 'scale-105'
                : coinToss.phase === 'assigning_faces' && !drawLocked
                ? drawPulseKey % 2 === 1
                  ? 'scale-105'
                  : 'scale-95'
                : ''
            }`}
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0">
              <CoinFaceCanvas face={displayedRedFace} className="w-full h-full" />
            </div>
            <div className="min-w-0">
              <div className="font-ui font-black text-[9px] sm:text-[10px] text-[#F87171] uppercase leading-tight">
                {isPt ? 'EQUIPE VERMELHA' : 'TEAM RED'}
              </div>
              <div className="font-arcade text-[11px] sm:text-xs text-[#FEF08A] leading-tight">
                {faceLabel(displayedRedFace)}
              </div>
              {coinToss.phase === 'result' && coinToss.winnerTeam === 'red' && (
                <div className="font-ui font-black text-[9px] text-[#4ADE80] uppercase leading-tight">
                  {isPt ? 'ABRE PRIMEIRO!' : 'OPENS FIRST!'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Center 3D Vertical Toss Stage */}
        <div
          className="relative flex items-end justify-center w-44 h-44 sm:w-48 sm:h-48 pb-4"
          style={{ perspective: '900px' }}
        >
          {/* Ambient Golden Aura behind coin */}
          <div
            className="absolute left-1/2 bottom-2 -translate-x-1/2 w-36 h-36 rounded-full pointer-events-none z-0"
            style={{
              background:
                coinToss.phase === 'result'
                  ? 'radial-gradient(circle, rgba(250,204,21,0.52) 0%, rgba(234,179,8,0.16) 55%, rgba(0,0,0,0) 76%)'
                  : 'radial-gradient(circle, rgba(250,204,21,0.22) 0%, rgba(0,0,0,0) 70%)',
            }}
          />

          {/* 2-Second Golden Rounded + 4-Pointed Star Burst Behind Coin (Strictly post-decision on result face) */}
          {coinToss.phase === 'result' && (
            <div className="absolute left-1/2 bottom-[76px] sm:bottom-[84px] w-0 h-0 pointer-events-none z-0">
              {GOLDEN_BURST_PARTICLES.map((pt) => (
                <div
                  key={pt.id}
                  className="absolute left-0 top-0 mb-coin-burst-particle"
                  style={
                    {
                      '--dx': `${pt.dx}px`,
                      '--dy': `${pt.dy}px`,
                      '--rot': `${pt.rot}deg`,
                      '--delay': `${pt.delay}s`,
                      '--dur': `${pt.dur}s`,
                      width: `${pt.size}px`,
                      height: `${pt.size}px`,
                    } as React.CSSProperties
                  }
                >
                  {pt.kind === 'orb' ? (
                    <div
                      className="w-full h-full rounded-full"
                      style={{
                        background:
                          'radial-gradient(circle at 35% 35%, #FEF9C3 0%, #FACC15 55%, #D97706 100%)',
                        boxShadow: '0 0 10px rgba(250, 204, 21, 0.9)',
                      }}
                    />
                  ) : (
                    <svg
                      viewBox="0 0 32 32"
                      className="w-full h-full overflow-visible drop-shadow-[0_0_6px_rgba(250,204,21,0.95)]"
                    >
                      <path
                        d="M16 1 L19.6 12.4 L31 16 L19.6 19.6 L16 31 L12.4 19.6 L1 16 L12.4 12.4 Z"
                        fill="#FEF08A"
                        stroke="#D97706"
                        strokeWidth="1.2"
                      />
                    </svg>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Ground Contact Shadow */}
          <div
            className="absolute bottom-1 w-24 h-3.5 rounded-full bg-black/55 blur-[4px] pointer-events-none z-0"
            style={{
              transform: `scale(${Math.max(0.42, 1 + liftY * 0.006)})`,
              opacity: Math.max(0.18, 0.7 + liftY * 0.006),
            }}
          />

          {/* 3D Vertical Coin Flipper Container (z-10 sits cleanly in front of golden burst particles) */}
          <div
            className="relative z-10 w-32 h-32 sm:w-36 sm:h-36"
            style={{
              transformStyle: 'preserve-3d',
              transform: `translateY(${liftY}px) scale(${scaleVal}) rotateX(${rotateXDeg}deg)`,
            }}
          >
            {/* Front Face: MECHA BOMBERS */}
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                backfaceVisibility: 'hidden',
                transform: 'translateZ(4px)',
              }}
            >
              <CoinFaceCanvas face="mechabombers" className="w-full h-full" />
            </div>

            {/* Layered Metallic Edge Thickness for solid 3D vertical spin */}
            {[-2, 0, 2].map((zLayer) => (
              <div
                key={zLayer}
                className="absolute inset-[5px] rounded-full border-[4px] border-[#B45309] bg-[#92400E]"
                style={{ transform: `translateZ(${zLayer}px)` }}
              />
            ))}

            {/* Back Face: 2D Embossed Vektor (rotateX(180deg) keeps upright after vertical flip) */}
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateX(180deg) translateZ(4px)',
              }}
            >
              <CoinFaceCanvas face="vektor" className="w-full h-full" />
            </div>
          </div>
        </div>

        {/* Action Button / Draw / Spin / Result Text */}
        {coinToss.phase === 'assigning_faces' ? (
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1.5 font-ui font-black text-[11px] sm:text-xs text-[#BAE6FD] uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              <Sparkles className="w-3.5 h-3.5 animate-spin text-[#FACC15]" />
              <span>
                {drawLocked
                  ? isPt
                    ? 'LADOS DEFINIDOS!'
                    : 'SIDES LOCKED!'
                  : isPt
                  ? 'SORTEANDO CARA OU COROA...'
                  : 'DRAWING HEADS OR TAILS...'}
              </span>
            </div>
            <button
              type="button"
              disabled
              className="px-5 py-2.5 rounded-xl bg-slate-700/75 border border-slate-500/60 text-slate-300 font-ui font-black text-xs uppercase tracking-wider flex items-center gap-2 opacity-60 cursor-not-allowed"
            >
              <Coins className="w-4 h-4" />
              <span>{isPt ? 'LANÇAR MOEDA DOURADA' : 'TOSS GOLDEN COIN'}</span>
            </button>
          </div>
        ) : coinToss.phase === 'waiting_toss' ? (
          canTrigger ? (
            <button
              type="button"
              data-autofocus="true"
              onClick={onTriggerToss}
              className="px-5 py-2.5 rounded-xl mb-btn-gold font-ui font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-[0_6px_18px_rgba(250,204,21,0.42)]"
            >
              <Coins className="w-4 h-4 text-[#0A1D3B]" />
              <span>{isPt ? 'LANÇAR MOEDA DOURADA' : 'TOSS GOLDEN COIN'}</span>
            </button>
          ) : (
            <div className="font-ui font-black text-xs text-[#BAE6FD] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              {isPt
                ? 'Aguardando o Anfitrião lançar a moeda...'
                : 'Waiting for the Host to toss the coin...'}
            </div>
          )
        ) : coinToss.phase === 'spinning' ? (
          <div className="flex items-center gap-1.5 font-ui font-black text-xs text-[#FEF08A] uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
            <Sparkles className="w-4 h-4 animate-spin text-[#FACC15]" />
            <span>{isPt ? 'LANÇANDO MOEDA...' : 'TOSSING COIN...'}</span>
          </div>
        ) : (
          <div className="text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
            <div className="font-arcade text-sm sm:text-base text-[#FDE047] uppercase leading-tight">
              {faceLabel(coinToss.winningFace)}!
            </div>
            <div
              className={`font-ui font-black text-[11px] sm:text-xs uppercase mt-0.5 ${
                coinToss.winnerTeam === 'blue' ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
              }`}
            >
              {isPt
                ? `ESCUDO DA ${winnerTeamName} ABRE PRIMEIRO!`
                : `${winnerTeamName} SHIELD OPENS FIRST!`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
