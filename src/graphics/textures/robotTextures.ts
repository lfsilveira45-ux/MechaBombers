import * as THREE from 'three';
import {
  makeTexRng,
  createCachedTexture,
  createCachedLinearTexture,
  createCachedNormalTexture,
  drawGoldenEmblemStar,
} from './textureCache';

/**
 * 5. Authentic Bomberman Anime Face Texture
 * Expressive anime faceplate with dual pill eyes, dual glossy catchlights, blushing cheeks, and mouth!
 */
export function getBombermanFaceTexture(charId: string): THREE.CanvasTexture {
  return createCachedTexture(`face_${charId}`, 256, 256, (ctx, w, h) => {
    // Faceplate base peach/ivory
    ctx.fillStyle = '#fff1ee';
    ctx.fillRect(0, 0, w, h);

    // Oval skin mask edge
    ctx.fillStyle = '#fde2db';
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w * 0.46, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    const isRival = charId === 'kurobon';
    const isHoney = charId === 'honey';
    const isKotetsu = charId === 'kotetsu';
    const isBoss =
      charId === 'hammer_bomber' ||
      charId === 'jet_bomber' ||
      charId === 'lady_bomber' ||
      charId === 'bazooka_bomber' ||
      charId === 'great_bomber';

    // Eyes: Classic vertical cartoon pills
    const eyeWidth = 24;
    const eyeHeight = 56;
    const eyeY = 88;
    const leftEyeX = 76;
    const rightEyeX = 156;

    // Eyeball fill
    ctx.fillStyle = isBoss ? '#dc2626' : isRival ? '#ef4444' : '#0f172a';

    const drawPillEye = (x: number, y: number) => {
      ctx.beginPath();
      ctx.roundRect(x, y, eyeWidth, eyeHeight, 14);
      ctx.fill();

      // Dual glossy catchlights (white shine reflections)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + 7, y + 14, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x + 15, y + 36, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isBoss ? '#dc2626' : isRival ? '#ef4444' : '#0f172a';
    };

    drawPillEye(leftEyeX, eyeY);
    drawPillEye(rightEyeX, eyeY);

    // Eyelashes for Honey & Lady Bomber
    if (isHoney || charId === 'lady_bomber') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      // Left lashes
      ctx.beginPath();
      ctx.moveTo(leftEyeX, eyeY + 4);
      ctx.lineTo(leftEyeX - 10, eyeY - 6);
      ctx.moveTo(leftEyeX + 12, eyeY + 2);
      ctx.lineTo(leftEyeX + 8, eyeY - 8);
      ctx.stroke();

      // Right lashes
      ctx.beginPath();
      ctx.moveTo(rightEyeX + eyeWidth, eyeY + 4);
      ctx.lineTo(rightEyeX + eyeWidth + 10, eyeY - 6);
      ctx.moveTo(rightEyeX + eyeWidth - 12, eyeY + 2);
      ctx.lineTo(rightEyeX + eyeWidth - 8, eyeY - 8);
      ctx.stroke();
    }

    // Rosy Pink Cheeks
    ctx.fillStyle = 'rgba(244, 114, 182, 0.65)';
    ctx.beginPath();
    ctx.ellipse(54, 154, 18, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(202, 154, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute Smile or Fierce Grin
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';

    if (isBoss || isKotetsu) {
      // Fierce determined mouth
      ctx.beginPath();
      ctx.moveTo(105, 172);
      ctx.lineTo(151, 172);
      ctx.stroke();
    } else {
      // Cheerful smiling curve
      ctx.beginPath();
      ctx.arc(128, 156, 22, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.stroke();
    }
  });
}

export type VisorExpression =
  | 'idle'
  | 'blink'
  | 'moving'
  | 'danger'
  | 'attacking'
  | 'riding'
  | 'special'
  | 'stunned'
  | 'cursed'
  | 'defeated'
  | 'victory'
  | 'crying';

export const CHARACTER_NEON_COLORS: Record<string, string> = {
  vektor: '#00efff',   // Luminous Tech Cyan
  bastion: '#ff7200',  // Volcanic Magma Orange
  sprout: '#4cff1f',   // Luminous Botanical Lime
  prism: '#e879f9',    // Radiant Magenta Crystal
  fuse: '#ff8c00',     // Hazard Digital Amber
  aegis: '#00e5ff',    // Paladin Cyan
  hopper: '#ff22aa',   // Hot Kinetic Magenta
  echo: '#00dfff',     // Sonar Cyan
  clamp: '#00e5ff',    // Industrial Crane Cyan
  nova: '#ff331a',     // Crimson Vanguard Red
};

export const CHARACTER_EYE_COLORS: Record<string, string> = {
  vektor: '#00efff',   // Luminous Tech Cyan
  bastion: '#ff7200',  // Volcanic Magma Orange
  sprout: '#4cff1f',   // Luminous Botanical Lime
  prism: '#00dfff',    // Luminous Crystalline Cyan (contrasting purple/pink armor)
  fuse: '#ffb000',     // High-Voltage Luminous Amber Yellow
  aegis: '#00e5ff',    // Bright Cyan
  hopper: '#ff33c8',   // Neon Magenta-Pink
  echo: '#00dfff',     // Sonar Cyan
  clamp: '#00e5ff',    // Industrial Cyan
  nova: '#ff2814',     // Fierce Fiery Crimson-Orange
};

export function getCharacterNeonColor(charId: string): string {
  return CHARACTER_NEON_COLORS[charId] || '#00e5ff';
}

export function getCharacterVisorEyeColor(charId: string): string {
  return CHARACTER_EYE_COLORS[charId] || '#00e5ff';
}

/**
 * 5.5 High-Definition Stylized Robot Visor Screen Face Generator
 * Faithfully matches the 10-hero reference artwork:
 * - Deep glossy black curved OLED visor screen with subtle top reflection
 * - Exact signature eye colors & shapes per hero:
 *   * Fuse: Digital segmented orange readout eyes (`[0] : [0]`)
 *   * Bastion & Nova: Fierce angled predatory combat visor eyes
 *   * Vektor, Sprout, Prism, Aegis, Hopper, Echo, Clamp: Iconic wide glowing LED lens eyes
 */
export function getRobotVisorTexture(charId: string, expression: VisorExpression = 'idle'): THREE.CanvasTexture {
  return createCachedTexture(`robot_visor_v2_${charId}_${expression}`, 256, 256, (ctx, actualW, actualH) => {
    const w = 512;
    const h = 512;
    ctx.save();
    ctx.scale(actualW / w, actualH / h);
    const cx = w / 2;
    const cy = h / 2;

    // 1. Deep Glossy Black Glass Visor Surface
    ctx.fillStyle = '#02040a';
    ctx.fillRect(0, 0, w, h);

    const glassCurvature = ctx.createRadialGradient(cx, cy * 0.85, 36, cx, cy, 270);
    glassCurvature.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    glassCurvature.addColorStop(0.7, 'rgba(2, 6, 23, 0.88)');
    glassCurvature.addColorStop(1, '#000000');
    ctx.fillStyle = glassCurvature;
    ctx.fillRect(0, 0, w, h);

    // Curved top glass highlight sheen
    const sheen = ctx.createLinearGradient(0, 20, 0, 110);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.ellipse(cx, 56, w * 0.42, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyeColor = getCharacterVisorEyeColor(charId);

    // Subtle colored ambient spill across visor surface
    const ambientGlow = ctx.createRadialGradient(cx, cy, 16, cx, cy, 210);
    ambientGlow.addColorStop(0, eyeColor);
    ambientGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = ambientGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    const lx = cx - 76;
    const rx = cx + 76;
    const ey = cy - 10;

    // Rounded rectangular / trapezoidal mecha LED eye
    const drawHeroEye = (
      ex: number,
      eyPos: number,
      ew: number,
      eh: number,
      er: number,
      rot = 0,
      slantCut = 0 // > 0 cuts top inner corner down for fierce look
    ) => {
      ctx.save();
      ctx.translate(ex, eyPos);
      if (rot !== 0) ctx.rotate(rot);

      const hw = ew / 2;
      const hh = eh / 2;

      const pathFn = () => {
        ctx.beginPath();
        if (slantCut !== 0) {
          // Fierce slanted eye polygon with rounded feel
          const innerSign = ex < cx ? 1 : -1;
          if (innerSign > 0) {
            ctx.moveTo(-hw + er, -hh);
            ctx.lineTo(hw - er, -hh + slantCut);
            ctx.quadraticCurveTo(hw, -hh + slantCut, hw, -hh + slantCut + er);
            ctx.lineTo(hw - 4, hh - er);
            ctx.quadraticCurveTo(hw - 4, hh, hw - 4 - er, hh);
            ctx.lineTo(-hw + er, hh);
            ctx.quadraticCurveTo(-hw, hh, -hw, hh - er);
            ctx.lineTo(-hw, -hh + er);
            ctx.quadraticCurveTo(-hw, -hh, -hw + er, -hh);
          } else {
            ctx.moveTo(-hw + er, -hh + slantCut);
            ctx.lineTo(hw - er, -hh);
            ctx.quadraticCurveTo(hw, -hh, hw, -hh + er);
            ctx.lineTo(hw, hh - er);
            ctx.quadraticCurveTo(hw, hh, hw - er, hh);
            ctx.lineTo(-hw + 4 + er, hh);
            ctx.quadraticCurveTo(-hw + 4, hh, -hw + 4, hh - er);
            ctx.lineTo(-hw, -hh + slantCut + er);
            ctx.quadraticCurveTo(-hw, -hh + slantCut, -hw + er, -hh + slantCut);
          }
        } else {
          ctx.roundRect(-hw, -hh, ew, eh, er);
        }
        ctx.closePath();
      };

      // Atmospheric bloom via multi-pass translucent scale halos (zero shadowBlur overhead)
      ctx.fillStyle = eyeColor;
      ctx.save();
      ctx.scale(1.26, 1.28);
      ctx.globalAlpha = 0.16;
      pathFn();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.scale(1.13, 1.15);
      ctx.globalAlpha = 0.32;
      pathFn();
      ctx.fill();
      ctx.restore();

      const coreColor = charId === 'bastion' ? '#ffd43b' : charId === 'nova' ? '#ff9f60' : '#ffffff';

      // Saturated body with subtle gradient
      const coreGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      coreGrad.addColorStop(0, coreColor);
      coreGrad.addColorStop(0.28, eyeColor);
      coreGrad.addColorStop(1, eyeColor);
      ctx.fillStyle = coreGrad;
      ctx.globalAlpha = 1.0;
      pathFn();
      ctx.fill();

      // Inner crisp bright core
      ctx.save();
      ctx.scale(0.64, 0.74);
      ctx.fillStyle = charId === 'nova' ? '#ffdcb4' : coreColor;
      ctx.globalAlpha = charId === 'bastion' ? 0.92 : charId === 'nova' ? 0.96 : 0.78;
      pathFn();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    const drawNeonStroke = (pathFn: () => void, color: string, lineWidth = 12) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth * 2.15;
      ctx.globalAlpha = 0.20;
      pathFn();
      ctx.stroke();

      ctx.lineWidth = lineWidth * 1.5;
      ctx.globalAlpha = 0.42;
      pathFn();
      ctx.stroke();

      ctx.lineWidth = lineWidth;
      ctx.globalAlpha = 1.0;
      pathFn();
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(3, lineWidth * 0.34);
      ctx.globalAlpha = 0.92;
      pathFn();
      ctx.stroke();

      ctx.restore();
    };

    // Fuse Exclusive Digital Segmented Display: `[ ] : [ ]` (compensated for ~3.58:1 panoramic visor UV)
    const drawFuseDigitalDisplay = (squint = false) => {
      const boxW = 54;
      const boxH = squint ? 88 : 144;
      const wallX = 9;
      const wallY = squint ? 20 : 28;
      const eyeY = ey + 6;

      for (const sx of [lx + 2, rx - 2]) {
        // Soft luminous outer halo
        ctx.save();
        ctx.fillStyle = eyeColor;
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.roundRect(sx - boxW / 2 - 6, eyeY - boxH / 2 - 18, boxW + 12, boxH + 36, 10);
        ctx.fill();

        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.roundRect(sx - boxW / 2 - 3, eyeY - boxH / 2 - 9, boxW + 6, boxH + 18, 8);
        ctx.fill();

        // Main amber segmented frame
        ctx.globalAlpha = 1.0;
        ctx.beginPath();
        ctx.roundRect(sx - boxW / 2, eyeY - boxH / 2, boxW, boxH, 7);
        ctx.fill();

        // Bright warm core edge highlight
        ctx.fillStyle = '#fff1a8';
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.roundRect(sx - boxW / 2 + 2.5, eyeY - boxH / 2 + 7, boxW - 5, boxH - 14, 5);
        ctx.fill();

        // Inner dark screen cutout with uniform-thickness borders on 3D mesh
        ctx.globalAlpha = 1.0;
        ctx.fillStyle = '#03050c';
        ctx.beginPath();
        ctx.roundRect(
          sx - boxW / 2 + wallX,
          eyeY - boxH / 2 + wallY,
          boxW - wallX * 2,
          boxH - wallY * 2,
          3
        );
        ctx.fill();
        ctx.restore();
      }

      // Center digital colon dots `:` (oval in UV so round in 3D view)
      ctx.save();
      for (const dy of [-28, 28]) {
        ctx.fillStyle = eyeColor;
        ctx.globalAlpha = 0.30;
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + dy, 9, 28, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1.0;
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + dy, 5.5, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fff5bd';
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + dy, 3, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const isBastion = charId === 'bastion';
    const isNova = charId === 'nova';
    const isFierceHero = isBastion || isNova;
    const isFuse = charId === 'fuse';

    switch (expression) {
      case 'idle': {
        if (isFuse) {
          drawFuseDigitalDisplay(false);
        } else if (isBastion) {
          // Fierce aggressive triangular volcanic magma eyes (#FF7200 + #FFD43B core)
          drawHeroEye(lx - 6, ey + 2, 102, 80, 9, 0.20, 48);
          drawHeroEye(rx + 6, ey + 2, 102, 80, 9, -0.20, 48);
        } else if (isNova) {
          // Sharp fierce fiery crimson wedge eyes positioned squarely inside visor cavity
          drawHeroEye(lx - 2, ey + 20, 96, 94, 7, 0.14, 50);
          drawHeroEye(rx + 2, ey + 20, 96, 94, 7, -0.14, 50);
        } else if (charId === 'hopper') {
          // Determined horizontal neon-pink rectangular cyber eyes compensated for ~2.55:1 visor UV span
          drawHeroEye(lx + 4, ey + 6, 80, 96, 12, 0.04, 12);
          drawHeroEye(rx - 4, ey + 6, 80, 96, 12, -0.04, 12);
        } else if (charId === 'sprout') {
          // Friendly luminous lime rounded-square bio-LED eyes compensated for ~2.2:1 visor UV span
          drawHeroEye(lx + 10, ey + 6, 62, 108, 13, 0, 0);
          drawHeroEye(rx - 10, ey + 6, 62, 108, 13, 0, 0);
        } else if (charId === 'prism') {
          // Sharp aggressive upward-slanted cyan lenses compensated for panoramic visor UV aspect
          drawHeroEye(lx + 6, ey + 6, 82, 92, 11, 0.16, 40);
          drawHeroEye(rx - 6, ey + 6, 82, 92, 11, -0.16, 40);
        } else if (charId === 'vektor') {
          // Reference-faithful bold angled luminous cyan hero visor eyes (taller for ~1.95:1 panoramic UV)
          drawHeroEye(lx + 4, ey + 6, 84, 108, 16, 0.08, 36);
          drawHeroEye(rx - 4, ey + 6, 84, 108, 16, -0.08, 36);
        } else if (charId === 'aegis') {
          // Determined noble guardian rectangular-trapezoid cyan cyber-eyes compensated for visor UV
          drawHeroEye(lx + 6, ey + 5, 82, 88, 15, 0.08, 22);
          drawHeroEye(rx - 6, ey + 5, 82, 88, 15, -0.08, 22);
        } else if (charId === 'echo') {
          // Crisp luminous cyan horizontal cyber lenses compensated for Echo's panoramic visor UV
          drawHeroEye(lx + 4, ey + 5, 80, 90, 14, 0.04, 12);
          drawHeroEye(rx - 4, ey + 5, 80, 90, 14, -0.04, 12);
        } else {
          // Clamp: focused horizontal cyan cyber-optics compensated for panoramic visor UV
          drawHeroEye(lx + 4, ey + 6, 82, 54, 14, 0, 0);
          drawHeroEye(rx - 4, ey + 6, 82, 54, 14, 0, 0);
        }
        break;
      }

      case 'blink': {
        drawHeroEye(lx, ey, 60, 11, 5, 0, 0);
        drawHeroEye(rx, ey, 60, 11, 5, 0, 0);
        break;
      }

      case 'moving': {
        if (isFuse) {
          drawFuseDigitalDisplay(false);
        } else if (isBastion) {
          drawHeroEye(lx - 4, ey + 2, 98, 72, 9, 0.24, 48);
          drawHeroEye(rx + 4, ey + 2, 98, 72, 9, -0.24, 48);
        } else if (isNova) {
          drawHeroEye(lx - 2, ey + 20, 92, 82, 7, 0.18, 48);
          drawHeroEye(rx + 2, ey + 20, 92, 82, 7, -0.18, 48);
        } else if (isFierceHero) {
          drawHeroEye(lx, ey + 2, 58, 62, 12, 0.18, 24);
          drawHeroEye(rx, ey + 2, 58, 62, 12, -0.18, 24);
        } else if (charId === 'vektor') {
          drawHeroEye(lx + 4, ey + 6, 82, 94, 14, 0.11, 38);
          drawHeroEye(rx - 4, ey + 6, 82, 94, 14, -0.11, 38);
        } else if (charId === 'sprout') {
          drawHeroEye(lx + 10, ey + 6, 62, 92, 12, -0.04, 6);
          drawHeroEye(rx - 10, ey + 6, 62, 92, 12, 0.04, 6);
        } else if (charId === 'prism') {
          drawHeroEye(lx + 6, ey + 6, 80, 82, 10, 0.20, 42);
          drawHeroEye(rx - 6, ey + 6, 80, 82, 10, -0.20, 42);
        } else if (charId === 'aegis') {
          drawHeroEye(lx + 6, ey + 5, 80, 82, 14, 0.11, 26);
          drawHeroEye(rx - 6, ey + 5, 80, 82, 14, -0.11, 26);
        } else if (charId === 'hopper') {
          drawHeroEye(lx + 4, ey + 6, 78, 90, 11, 0.07, 16);
          drawHeroEye(rx - 4, ey + 6, 78, 90, 11, -0.07, 16);
        } else if (charId === 'echo') {
          drawHeroEye(lx + 4, ey + 5, 78, 84, 13, 0.08, 16);
          drawHeroEye(rx - 4, ey + 5, 78, 84, 13, -0.08, 16);
        } else {
          drawHeroEye(lx + 4, ey + 6, 78, 50, 13, 0.03, 6);
          drawHeroEye(rx - 4, ey + 6, 78, 50, 13, -0.03, 6);
        }
        break;
      }

      case 'danger': {
        drawHeroEye(lx, ey - 4, 62, 74, 24, -0.05, 0);
        drawHeroEye(rx, ey - 4, 62, 74, 24, 0.05, 0);
        break;
      }

      case 'attacking': {
        if (isFuse) {
          drawFuseDigitalDisplay(true);
        } else if (charId === 'aegis') {
          drawHeroEye(lx + 6, ey + 5, 80, 80, 14, 0.16, 30);
          drawHeroEye(rx - 6, ey + 5, 80, 80, 14, -0.16, 30);
        } else if (charId === 'hopper') {
          drawHeroEye(lx + 4, ey + 6, 80, 88, 10, 0.12, 22);
          drawHeroEye(rx - 4, ey + 6, 80, 88, 10, -0.12, 22);
        } else if (charId === 'echo') {
          drawHeroEye(lx + 4, ey + 5, 78, 80, 12, 0.13, 24);
          drawHeroEye(rx - 4, ey + 5, 78, 80, 12, -0.13, 24);
        } else if (charId === 'clamp') {
          drawHeroEye(lx + 4, ey + 6, 80, 52, 12, 0.06, 10);
          drawHeroEye(rx - 4, ey + 6, 80, 52, 12, -0.06, 10);
        } else if (isNova) {
          drawHeroEye(lx - 2, ey + 20, 94, 80, 7, 0.22, 50);
          drawHeroEye(rx + 2, ey + 20, 94, 80, 7, -0.22, 50);
        } else {
          drawHeroEye(lx, ey + 2, 58, 64, 12, 0.20, 26);
          drawHeroEye(rx, ey + 2, 58, 64, 12, -0.20, 26);
        }
        break;
      }

      case 'victory': {
        drawNeonStroke(() => {
          ctx.beginPath();
          ctx.arc(lx, ey + 14, 30, Math.PI * 1.15, Math.PI * 1.85, false);
        }, eyeColor, 13);

        drawNeonStroke(() => {
          ctx.beginPath();
          ctx.arc(rx, ey + 14, 30, Math.PI * 1.15, Math.PI * 1.85, false);
        }, eyeColor, 13);
        break;
      }

      case 'defeated': {
        const drawCross = (sx: number, sy: number) => {
          drawNeonStroke(() => {
            ctx.beginPath();
            ctx.moveTo(sx - 22, sy - 22);
            ctx.lineTo(sx + 22, sy + 22);
            ctx.moveTo(sx + 22, sy - 22);
            ctx.lineTo(sx - 22, sy + 22);
          }, eyeColor, 12);
        };
        drawCross(lx, ey);
        drawCross(rx, ey);
        break;
      }

      case 'stunned': {
        const drawSpiral = (sx: number, sy: number) => {
          drawNeonStroke(() => {
            ctx.beginPath();
            for (let a = 0; a < Math.PI * 2 * 2.1; a += 0.25) {
              const r = 4 + a * 4.8;
              const px = sx + Math.cos(a) * r;
              const py = sy + Math.sin(a) * r;
              if (a === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
          }, eyeColor, 10);
        };
        drawSpiral(lx, ey);
        drawSpiral(rx, ey);
        break;
      }

      case 'crying': {
        drawNeonStroke(() => {
          ctx.beginPath();
          ctx.arc(lx, ey - 6, 26, Math.PI * 0.15, Math.PI * 0.85, false);
        }, eyeColor, 12);
        drawNeonStroke(() => {
          ctx.beginPath();
          ctx.arc(rx, ey - 6, 26, Math.PI * 0.15, Math.PI * 0.85, false);
        }, eyeColor, 12);
        break;
      }

      case 'special': {
        if (isFuse) {
          drawFuseDigitalDisplay(false);
        } else if (isNova) {
          drawHeroEye(lx - 2, ey + 19, 94, 88, 8, 0.16, 48);
          drawHeroEye(rx + 2, ey + 19, 94, 88, 8, -0.16, 48);
        } else {
          drawHeroEye(lx, ey, 60, 74, 18, 0, isFierceHero ? 20 : 6);
          drawHeroEye(rx, ey, 60, 74, 18, 0, isFierceHero ? 20 : 6);
        }
        const drawStarCore = (sx: number, sy: number) => {
          drawNeonStroke(() => {
            ctx.beginPath();
            ctx.moveTo(sx, sy - 22);
            ctx.lineTo(sx + 7, sy - 7);
            ctx.lineTo(sx + 22, sy);
            ctx.lineTo(sx + 7, sy + 7);
            ctx.lineTo(sx, sy + 22);
            ctx.lineTo(sx - 7, sy + 7);
            ctx.lineTo(sx - 22, sy);
            ctx.lineTo(sx - 7, sy - 7);
            ctx.closePath();
          }, '#ffffff', 7);
        };
        const starY = isNova ? ey + 19 : ey;
        drawStarCore(lx, starY);
        drawStarCore(rx, starY);
        break;
      }

      case 'riding': {
        if (isFuse) {
          drawFuseDigitalDisplay(false);
        } else if (charId === 'aegis') {
          drawHeroEye(lx + 6, ey + 5, 80, 84, 14, 0.10, 24);
          drawHeroEye(rx - 6, ey + 5, 80, 84, 14, -0.10, 24);
        } else if (charId === 'hopper') {
          drawHeroEye(lx + 4, ey + 6, 80, 92, 12, 0.06, 14);
          drawHeroEye(rx - 4, ey + 6, 80, 92, 12, -0.06, 14);
        } else if (charId === 'echo') {
          drawHeroEye(lx + 4, ey + 5, 80, 86, 13, 0.07, 14);
          drawHeroEye(rx - 4, ey + 5, 80, 86, 13, -0.07, 14);
        } else if (isNova) {
          drawHeroEye(lx - 2, ey + 20, 92, 84, 7, 0.15, 48);
          drawHeroEye(rx + 2, ey + 20, 92, 84, 7, -0.15, 48);
        } else if (isFierceHero) {
          drawHeroEye(lx, ey + 2, 58, 66, 12, 0.14, 22);
          drawHeroEye(rx, ey + 2, 58, 66, 12, -0.14, 22);
        } else {
          drawHeroEye(lx, ey, 58, 72, 16, -0.03, 6);
          drawHeroEye(rx, ey, 58, 72, 16, 0.03, 6);
        }
        break;
      }

      case 'cursed': {
        drawHeroEye(lx, ey, 50, 42, 16, -0.16, 0);
        drawHeroEye(rx, ey, 42, 74, 14, 0.18, 12);
        break;
      }

      default: {
        drawHeroEye(lx, ey, 56, 72, 16, -0.04, 0);
        drawHeroEye(rx, ey, 56, 72, 16, 0.04, 0);
        break;
      }
    }
    ctx.restore();
  });
}

export const ALL_VISOR_EXPRESSIONS: readonly VisorExpression[] = [
  'idle',
  'blink',
  'moving',
  'danger',
  'attacking',
  'riding',
  'special',
  'stunned',
  'cursed',
  'defeated',
  'victory',
  'crying',
];

export function preWarmCharacterVisorTextures(
  charId: string,
  renderer?: THREE.WebGLRenderer
): void {
  for (let i = 0; i < ALL_VISOR_EXPRESSIONS.length; i++) {
    const tex = getRobotVisorTexture(charId, ALL_VISOR_EXPRESSIONS[i]);
    if (renderer) {
      renderer.initTexture(tex);
    }
  }
}

/**
 * 5.6 High-Definition Procedural Armor Plating & Nanotech Surface Texture
 * Provides physical relief with panel seams, bevels, nanotech micro-mesh, and unit decals.
 */
/**
 * 5.6 Vibrant Cartoon Toy Surface Texture
 * Glossy figurine style:
 * Bright saturated toon colors, glossy toy vinyl sheen, bold cartoon panel outlines,
 * cheerful yellow star emblems, and shiny cartoon pill reflections.
 */
export function getRobotArmorTexture(charId: string, baseColorHex: number): THREE.CanvasTexture {
  return createCachedTexture(`nintendo_cartoon_armor_${charId}_${baseColorHex}`, 512, 512, (ctx, w, h) => {
    // 1. Saturated Nintendo Toy Base Color with Cel-Shaded Ambient Gradient
    const colorStr = `#${baseColorHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, w, h);

    // Warm radial cartoon light (gives soft toy volume)
    const radial = ctx.createRadialGradient(w * 0.4, h * 0.35, 20, w * 0.5, h * 0.5, w * 0.65);
    radial.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    radial.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
    radial.addColorStop(0.85, 'rgba(0, 0, 0, 0.0)');
    radial.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, w, h);

    // 2. Bold Cartoon Panel Framing with Rounded Toy Edges
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    const pad = 24;
    const r = 28;
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(w - pad - r, pad);
    ctx.quadraticCurveTo(w - pad, pad, w - pad, pad + r);
    ctx.lineTo(w - pad, h - pad - r);
    ctx.quadraticCurveTo(w - pad, h - pad, w - pad - r, h - pad);
    ctx.lineTo(pad + r, h - pad);
    ctx.quadraticCurveTo(pad, h - pad, pad, h - pad - r);
    ctx.lineTo(pad, pad + r);
    ctx.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx.closePath();
    ctx.stroke();

    // Inner bright cartoon rim line (classic Nintendo cel-shaded highlight)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const padIn = pad + 4;
    ctx.moveTo(padIn + r, padIn);
    ctx.lineTo(w - padIn - r, padIn);
    ctx.quadraticCurveTo(w - padIn, padIn, w - padIn, padIn + r);
    ctx.stroke();
    ctx.restore();

    // -----------------------------------------------------------------
    // 3. DEDICATED CHARACTER-SPECIFIC MECHANICAL & THEMATIC ARTWORK
    // -----------------------------------------------------------------
    if (charId === 'vektor') {
      // VEKTOR: Formula racing carbon weave, cyan supersonic chevrons, speed badge
      ctx.save();
      // Carbon weave micro-grid
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      for (let y = pad + 8; y < h - pad - 8; y += 12) {
        for (let x = pad + 8; x < w - pad - 8; x += 12) {
          if ((Math.floor(x / 12) + Math.floor(y / 12)) % 2 === 0) {
            ctx.fillRect(x, y, 6, 6);
          }
        }
      }

      // Supersonic Cyan Racing Chevrons along center flank
      ctx.fillStyle = '#00f0ff';
      for (let c = 0; c < 5; c++) {
        const cy = 130 + c * 52;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 - 40, cy);
        ctx.lineTo(w * 0.5, cy + 22);
        ctx.lineTo(w * 0.5 + 40, cy);
        ctx.lineTo(w * 0.5 + 40, cy + 14);
        ctx.lineTo(w * 0.5, cy + 36);
        ctx.lineTo(w * 0.5 - 40, cy + 14);
        ctx.closePath();
        ctx.fill();
      }

      // Aerodynamic Speed Vector Lines
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(56, 110); ctx.lineTo(160, 110);
      ctx.moveTo(56, 120); ctx.lineTo(130, 120);
      ctx.moveTo(w - 56, 110); ctx.lineTo(w - 160, 110);
      ctx.moveTo(w - 56, 120); ctx.lineTo(w - 130, 120);
      ctx.stroke();

      // Formula Racing Emblem: "V-01 HYPER"
      ctx.fillStyle = '#00f0ff';
      ctx.font = '900 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ V-01 SPEED ⚡', w / 2, 85);

      drawGoldenEmblemStar(ctx, 74, 74, 24, 11, '#00f0ff', '#0369a1');
      ctx.restore();

    } else if (charId === 'bastion') {
      // BASTION: Predominantly Dark Brown Armor with Sparse Clean Lava Fissures
      const bField = getBastionArmorField('torso');
      const fSize = bField.size;
      const off = document.createElement('canvas');
      off.width = fSize;
      off.height = fSize;
      const octx = off.getContext('2d')!;
      const img = octx.createImageData(fSize, fSize);
      paintBastionAlbedoPixels(img.data, bField.lavaArr, bField.heightArr, fSize);
      octx.putImageData(img, 0, 0);
      ctx.save();
      ctx.drawImage(off, pad, pad, w - pad * 2, h - pad * 2);
      ctx.restore();

    } else if (charId === 'sprout') {
      // SPROUT: Botanical bio-circuit chloroplast veins, solar cells, flower bud emblem
      ctx.save();
      // Chloroplast hexagonal solar lattice
      const hexR = 26;
      const hexH = Math.sqrt(3) * hexR;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
      ctx.lineWidth = 2.5;
      for (let row = 1; row < 7; row++) {
        for (let col = 1; col < 8; col++) {
          const cx = col * (hexR * 1.5);
          const cy = row * hexH + (col % 2 === 0 ? 0 : hexH / 2);
          if (cx < pad + 30 || cx > w - pad - 30 || cy < pad + 30 || cy > h - pad - 30) continue;
          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const angle = (a * Math.PI) / 3;
            const px = cx + Math.cos(angle) * (hexR - 4);
            const py = cy + Math.sin(angle) * (hexR - 4);
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Bioluminescent curling vine tracery
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h - 80);
      ctx.bezierCurveTo(w * 0.35, h * 0.6, w * 0.15, h * 0.4, w * 0.4, 90);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w * 0.8, h - 80);
      ctx.bezierCurveTo(w * 0.65, h * 0.6, w * 0.85, h * 0.4, w * 0.6, 90);
      ctx.stroke();

      // Dewdrop glints along the vines
      const dews = [[w * 0.3, h * 0.5], [w * 0.7, h * 0.5], [w * 0.4, 110], [w * 0.6, 110]];
      for (const [dx, dy] of dews) {
        ctx.fillStyle = '#bbf7d0';
        ctx.beginPath();
        ctx.arc(dx, dy, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Blooming Eco-Seed Badge
      drawGoldenEmblemStar(ctx, 74, 74, 26, 12, '#4ade80', '#14532d');
      ctx.fillStyle = '#14532d';
      ctx.font = '900 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('🌱 BIO-03 ECO 🌱', w / 2, h - 60);
      ctx.restore();

    } else if (charId === 'prism') {
      // PRISM: Gemstone faceted diamond cuts, spectrum beams, crystal starbursts
      ctx.save();
      // Triangular gemstone faceted grid
      const fSize = 44;
      for (let y = pad + 10; y < h - pad - 10; y += fSize) {
        for (let x = pad + 10; x < w - pad - 10; x += fSize) {
          ctx.fillStyle = 'rgba(192, 132, 252, 0.18)';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + fSize, y);
          ctx.lineTo(x + fSize / 2, y + fSize);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(233, 213, 255, 0.45)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Prismatic Spectrum Light Beam Diagonal
      const prismGrad = ctx.createLinearGradient(pad, pad, w - pad, h - pad);
      prismGrad.addColorStop(0, 'rgba(6, 182, 212, 0.35)');
      prismGrad.addColorStop(0.35, 'rgba(192, 132, 252, 0.4)');
      prismGrad.addColorStop(0.7, 'rgba(244, 114, 182, 0.35)');
      prismGrad.addColorStop(1, 'rgba(250, 204, 21, 0.35)');
      ctx.fillStyle = prismGrad;
      ctx.beginPath();
      ctx.moveTo(60, pad);
      ctx.lineTo(120, pad);
      ctx.lineTo(w - pad, h - 120);
      ctx.lineTo(w - pad, h - 60);
      ctx.closePath();
      ctx.fill();

      // Sparkling Diamond Starbursts
      const sparkles = [[80, 80], [w - 80, 80], [w / 2, h / 2], [80, h - 80], [w - 80, h - 80]];
      for (const [sx, sy] of sparkles) {
        drawGoldenEmblemStar(ctx, sx, sy, 22, 9, '#ffffff', '#7e22ce');
      }

      ctx.fillStyle = '#f5d0fe';
      ctx.font = '900 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('💎 PRISM-04 GEM 💎', w / 2, h - 60);
      ctx.restore();

    } else if (charId === 'fuse') {
      // FUSE: Demolition hazard stripes, electrical spark zigzags, explosive bomb insignia
      ctx.save();
      // Massive Warning Diagonal Hazard Stripes (Yellow & Black)
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad, pad, w - pad * 2, h - pad * 2);
      ctx.clip();
      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#facc15';
      const stripeW = 48;
      for (let x = -h; x < w + h; x += stripeW * 2) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + stripeW, 0);
        ctx.lineTo(x + stripeW + h, h);
        ctx.lineTo(x + h, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Center Demolition Blast Shield Insignia
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.stroke();

      // Incandescent Spark Zigzag
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(w / 2 + 10, h / 2 - 65);
      ctx.lineTo(w / 2 - 35, h / 2 + 5);
      ctx.lineTo(w / 2 - 5, h / 2 + 5);
      ctx.lineTo(w / 2 - 15, h / 2 + 65);
      ctx.lineTo(w / 2 + 40, h / 2 - 5);
      ctx.lineTo(w / 2 + 8, h / 2 - 5);
      ctx.closePath();
      ctx.fill();

      // Danger stencil
      ctx.fillStyle = '#18181b';
      ctx.font = '900 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DANGER 10,000V', w / 2, h - 55);
      ctx.restore();

    } else if (charId === 'aegis') {
      // AEGIS: Chivalric knight crusader cross, gold filigree, paladin shield crest
      ctx.save();
      // Royal Crusader Cross in center
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 5;

      // Vertical cross bar
      ctx.fillRect(cx - 24, pad + 30, 48, h - pad * 2 - 60);
      ctx.strokeRect(cx - 24, pad + 30, 48, h - pad * 2 - 60);

      // Horizontal cross bar
      ctx.fillRect(pad + 30, cy - 24, w - pad * 2 - 60, 48);
      ctx.strokeRect(pad + 30, cy - 24, w - pad * 2 - 60, 48);

      // Paladin Knight Shield Core
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.moveTo(cx - 40, cy - 45);
      ctx.lineTo(cx + 40, cy - 45);
      ctx.lineTo(cx + 40, cy + 10);
      ctx.lineTo(cx, cy + 50);
      ctx.lineTo(cx - 40, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Gold Filigree Corner Ornaments
      const drawCornerKnot = (kx: number, ky: number) => {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(kx, ky, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(kx, ky, 9, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCornerKnot(pad + 35, pad + 35);
      drawCornerKnot(w - pad - 35, pad + 35);
      drawCornerKnot(pad + 35, h - pad - 35);
      drawCornerKnot(w - pad - 35, h - pad - 35);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('🛡️ AEGIS-06 PALADIN 🛡️', w / 2, h - 45);
      ctx.restore();

    } else if (charId === 'hopper') {
      // HOPPER: Kinetic honeycomb lattice, coiled spring velocity arcs, kangaroo jump badge
      ctx.save();
      // Kinetic Hexagonal Agility Lattice
      const hR = 24;
      const hH = Math.sqrt(3) * hR;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 2.5;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const hx = c * (hR * 1.5);
          const hy = r * hH + (c % 2 === 0 ? 0 : hH / 2);
          if (hx < pad + 20 || hx > w - pad - 20 || hy < pad + 20 || hy > h - pad - 20) continue;
          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const angle = (a * Math.PI) / 3;
            const px = hx + Math.cos(angle) * (hR - 3);
            const py = hy + Math.sin(angle) * (hR - 3);
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Coiled Spring Arc Waves
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let y = 100; y < h - 100; y += 36) {
        ctx.arc(w / 2, y, 38, -0.4 * Math.PI, 0.4 * Math.PI);
      }
      ctx.stroke();

      // Kinetic Agility Badges in corners
      drawGoldenEmblemStar(ctx, 74, 74, 26, 12, '#fde047', '#854d0e');
      drawGoldenEmblemStar(ctx, w - 74, 74, 26, 12, '#fde047', '#854d0e');

      ctx.fillStyle = '#78350f';
      ctx.font = '900 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ HOPPER-07 BOOST ⚡', w / 2, h - 55);
      ctx.restore();

    } else if (charId === 'echo') {
      // ECHO: Concentric circular sonar radar ping waves, audio frequency waveform EQ
      ctx.save();
      const cx = w / 2;
      const cy = h / 2 - 20;

      // Concentric Sonar Waves
      ctx.lineWidth = 3;
      for (let r = 40; r <= 190; r += 32) {
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.85 - (r / 220) * 0.6})`;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Radar Crosshair Ticks
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 200, cy); ctx.lineTo(cx + 200, cy);
      ctx.moveTo(cx, cy - 180); ctx.lineTo(cx, cy + 180);
      ctx.stroke();

      // Rotating Radar Sweep Wedge
      const sweepGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 180);
      sweepGrad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 180, -0.25 * Math.PI, 0.15 * Math.PI);
      ctx.closePath();
      ctx.fill();

      // Audio Frequency EQ Spectrum Waveform at bottom
      ctx.fillStyle = '#38bdf8';
      const bars = 22;
      const bW = (w - pad * 2 - 60) / bars;
      for (let i = 0; i < bars; i++) {
        const bH = 14 + Math.sin(i * 0.6) * 24 + (i % 3 === 0 ? 18 : 6);
        ctx.fillRect(pad + 30 + i * bW, h - pad - 60 - bH, bW - 4, bH);
      }

      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('📡 SONAR-08 RADAR 📡', cx, h - 35);
      ctx.restore();

    } else if (charId === 'clamp') {
      // CLAMP: Steampunk brass cogs & gears, copper steam pipes, pressure manometer gauge
      ctx.save();
      // Interlocking Brass Gears
      const drawGear = (gx: number, gy: number, radius: number, teeth: number) => {
        ctx.save();
        ctx.fillStyle = '#b45309';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < teeth; i++) {
          const a = (i * Math.PI * 2) / teeth;
          const a2 = a + Math.PI / teeth;
          const rOut = radius + 12;
          const rIn = radius;
          const x1 = gx + Math.cos(a - 0.08) * rIn;
          const y1 = gy + Math.sin(a - 0.08) * rIn;
          const x2 = gx + Math.cos(a - 0.05) * rOut;
          const y2 = gy + Math.sin(a - 0.05) * rOut;
          const x3 = gx + Math.cos(a + 0.05) * rOut;
          const y3 = gy + Math.sin(a + 0.05) * rOut;
          const x4 = gx + Math.cos(a + 0.08) * rIn;
          const y4 = gy + Math.sin(a + 0.08) * rIn;
          if (i === 0) ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineTo(x3, y3);
          ctx.lineTo(x4, y4);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner axle hole
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(gx, gy, radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };

      drawGear(120, 140, 52, 12);
      drawGear(w - 120, 140, 44, 10);
      drawGear(w / 2, h - 140, 64, 14);

      // Steam Pressure Manometer Gauge in Center
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2 - 20, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Gauge dial ticks & needle
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2 - 20);
      ctx.lineTo(w / 2 + 28, h / 2 - 46);
      ctx.stroke();

      ctx.fillStyle = '#451a03';
      ctx.font = '900 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚙️ CLAMP-09 STEAM ⚙️', w / 2, h - 45);
      ctx.restore();

    } else {
      // NOVA: Tokamak magnetic fusion loop rings, solar flare tendrils, hyper-plasma core
      ctx.save();
      const cx = w / 2;
      const cy = h / 2;

      // Solar Corona Flare Tendrils
      ctx.fillStyle = 'rgba(255, 34, 85, 0.4)';
      for (let f = 0; f < 12; f++) {
        const a = (f * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a - 0.2) * 190, cy + Math.sin(a - 0.2) * 190);
        ctx.lineTo(cx + Math.cos(a) * 230, cy + Math.sin(a) * 230);
        ctx.lineTo(cx + Math.cos(a + 0.2) * 190, cy + Math.sin(a + 0.2) * 190);
        ctx.closePath();
        ctx.fill();
      }

      // Toroidal Tokamak Magnetic Confinement Loops
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 5;
      for (let rot = 0; rot < 3; rot++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((rot * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, 160, 55, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Incandescent Fusion Core Sphere
      const starGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 60);
      starGrad.addColorStop(0, '#ffffff');
      starGrad.addColorStop(0.4, '#facc15');
      starGrad.addColorStop(0.8, '#ff2255');
      starGrad.addColorStop(1, 'rgba(255, 34, 85, 0)');
      ctx.fillStyle = starGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 60, 0, Math.PI * 2);
      ctx.fill();

      // Stellar Stars
      drawGoldenEmblemStar(ctx, 74, 74, 26, 12, '#ffffff', '#ff2255');
      drawGoldenEmblemStar(ctx, w - 74, 74, 26, 12, '#ffffff', '#ff2255');

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('☀️ NOVA-10 HYPER-FUSION ☀️', cx, h - 45);
      ctx.restore();
    }

    // 4. Cheerful Cartoon Sparkle Crosses in Lower Corners
    const drawCartoonSparkle = (cx: number, cy: number, size: number) => {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - size, cy);
      ctx.lineTo(cx + size, cy);
      ctx.moveTo(cx, cy - size);
      ctx.lineTo(cx, cy + size);
      ctx.stroke();
      ctx.restore();
    };

    drawCartoonSparkle(w - 70, h - 70, 16);
    drawCartoonSparkle(w - 60, 80, 10);
    drawCartoonSparkle(80, h - 70, 11);

    // 5. Glossy Toy Pill Specular Highlights (Toy Vinyl / Plastic Shine)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(w * 0.42, 65, 90, 14, -0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(w * 0.44, 88, 50, 8, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. Cute Cartoon Toy Rivet Studs (Smooth, round & playful)
    const toyStuds = [
      [pad + 18, h - pad - 18],
      [w - pad - 18, pad + 18],
      [w / 2, h - pad - 14],
    ];
    for (const [sx, sy] of toyStuds) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx - 1, sy - 1, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fill();
      ctx.restore();
    }
  });
}

/**
 * 5.7 Cartoon Toy Surface Bump Map
 * Smooth rounded toy relief and embossed cartoon star.
 */
export function getRobotArmorBumpTexture(): THREE.CanvasTexture {
  return createCachedTexture('nintendo_cartoon_bump', 512, 512, (ctx, w, h) => {
    // Neutral mid-gray base
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    // Soft rounded cartoon panel border
    ctx.strokeStyle = '#404040';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    ctx.strokeStyle = '#c0c0c0';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, w - 56, h - 56);

    // Embossed star height
    const cx = 74;
    const cy = 74;
    ctx.fillStyle = '#e0e0e0';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * 5.8 Cartoon Toy Tangent-Space Normal Map
 * Rounded soft bevels for smooth, bubbly cartoon figurine lighting.
 */
export function getRobotArmorNormalTexture(): THREE.CanvasTexture {
  return createCachedTexture('robot_armor_normal_hd', 512, 512, (ctx, actualW, actualH) => {
    const w = 1024;
    const h = 1024;
    ctx.save();
    ctx.scale(actualW / w, actualH / h);
    // Normal map neutral flat surface (128, 128, 255)
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, w, h);

    // 1. Primary Outer Panel Bevel Recesses (creates deep chamfered armor plate seams)
    const pad = 36;
    ctx.strokeStyle = '#4848d0'; // Inward bevel shadow (facing light)
    ctx.lineWidth = 10;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    ctx.strokeStyle = '#b8b8ff'; // Outward bevel highlight
    ctx.lineWidth = 4;
    ctx.strokeRect(pad + 6, pad + 6, w - pad * 2 - 12, h - pad * 2 - 12);

    // 2. High-Tech Hexagonal Honeycomb & Panel Parting Grooves
    ctx.strokeStyle = '#5050e0';
    ctx.lineWidth = 6;
    // Central division seam
    ctx.beginPath();
    ctx.moveTo(w / 2, pad + 20); ctx.lineTo(w / 2, h - pad - 20);
    ctx.moveTo(pad + 20, h * 0.45); ctx.lineTo(w - pad - 20, h * 0.45);
    ctx.stroke();

    // 3. Stamped Mechanical Countersunk Screw Holes in 4 corners & edges
    const screwPoints = [
      [pad + 32, pad + 32],
      [w - pad - 32, pad + 32],
      [pad + 32, h - pad - 32],
      [w - pad - 32, h - pad - 32],
      [w / 2, pad + 32],
      [w / 2, h - pad - 32],
      [pad + 32, h * 0.45],
      [w - pad - 32, h * 0.45],
    ];

    for (const [sx, sy] of screwPoints) {
      // Outer recessed countersink ring
      ctx.fillStyle = '#4040d8';
      ctx.beginPath();
      ctx.arc(sx, sy, 18, 0, Math.PI * 2);
      ctx.fill();

      // Raised screw head dome
      ctx.fillStyle = '#9090ff';
      ctx.beginPath();
      ctx.arc(sx, sy, 12, 0, Math.PI * 2);
      ctx.fill();

      // Cross groove indentation
      ctx.strokeStyle = '#3030b0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx - 8, sy); ctx.lineTo(sx + 8, sy);
      ctx.moveTo(sx, sy - 8); ctx.lineTo(sx, sy + 8);
      ctx.stroke();
    }

    // 4. Stamped Ventilation Intake Slats (Subtle depth grooves)
    for (let y = h * 0.62; y < h - pad - 50; y += 28) {
      ctx.fillStyle = '#4444d0';
      ctx.fillRect(pad + 40, y, 160, 10);
      ctx.fillRect(w - pad - 200, y, 160, 10);

      ctx.fillStyle = '#a0a0ff';
      ctx.fillRect(pad + 40, y + 10, 160, 3);
      ctx.fillRect(w - pad - 200, y + 10, 160, 3);
    }
    ctx.restore();
  });
}

/**
 * 5.9 High-Definition PBR Roughness & Specular Variation Map
 * Multi-layer variation: Ultra-glossy automotive lacquer on armor face (~0.12 - 0.18),
 * matte micro-textures on recessed grooves and chamfers (~0.45 - 0.70),
 * and glistening specular highlights.
 */
export function getRobotArmorRoughnessTexture(): THREE.CanvasTexture {
  return createCachedTexture('robot_armor_roughness_hd', 512, 512, (ctx, actualW, actualH) => {
    const w = 1024;
    const h = 1024;
    ctx.save();
    ctx.scale(actualW / w, actualH / h);
    // Ultra-glossy base automotive lacquer (~0.16 roughness -> #292929)
    ctx.fillStyle = '#292929';
    ctx.fillRect(0, 0, w, h);

    // Matte bevels and edge recesses (~0.65 roughness -> #a6a6a6)
    const pad = 36;
    ctx.strokeStyle = '#909090';
    ctx.lineWidth = 14;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    // Recessed panel line grooves are rougher/matte
    ctx.strokeStyle = '#b0b0b0';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w / 2, pad + 20); ctx.lineTo(w / 2, h - pad - 20);
    ctx.moveTo(pad + 20, h * 0.45); ctx.lineTo(w - pad - 20, h * 0.45);
    ctx.stroke();

    // Mirror-like polished high-specular glossy medallions (~0.05 roughness -> #0d0d0d)
    ctx.fillStyle = '#0d0d0d';
    ctx.beginPath();
    ctx.arc(w * 0.35, h * 0.28, 55, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(w * 0.65, h * 0.70, 110, 32, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Screw holes are matte inside
    const screwPoints = [
      [pad + 32, pad + 32],
      [w - pad - 32, pad + 32],
      [pad + 32, h - pad - 32],
      [w - pad - 32, h - pad - 32],
    ];
    ctx.fillStyle = '#787878';
    for (const [sx, sy] of screwPoints) {
      ctx.beginPath();
      ctx.arc(sx, sy, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

/**
 * 5.10 Nintendo Cel-Shading Stepped Gradient Map (Toon Ramp)
 * Discrete 4-step cartoon lighting for genuine Nintendo Wind Waker / Mario Kart cel-shaded look.
 */
let toonRampTexture: THREE.CanvasTexture | null = null;
export function getToonGradientMap(): THREE.CanvasTexture {
  if (toonRampTexture) return toonRampTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 1;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#444444'; ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = '#777777'; ctx.fillRect(1, 0, 1, 1);
  ctx.fillStyle = '#bbbbbb'; ctx.fillRect(2, 0, 1, 1);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(3, 0, 1, 1);

  toonRampTexture = new THREE.CanvasTexture(canvas);
  toonRampTexture.minFilter = THREE.NearestFilter;
  toonRampTexture.magFilter = THREE.NearestFilter;
  toonRampTexture.wrapS = THREE.ClampToEdgeWrapping;
  toonRampTexture.wrapT = THREE.ClampToEdgeWrapping;
  return toonRampTexture;
}

/**
 * 5.11 Specialized Member-Specific Textures for All Characters
 * Mappings for Torso, Helmet, Gauntlets, Boots, and Detail Plates with unique aesthetics
 */
type BastionArmorMember = 'torso' | 'helmet' | 'gauntlet' | 'boot' | 'detail';

interface BastionArmorField {
  size: number;
  lavaArr: Float32Array;
  heightArr: Float32Array;
}

const bastionFieldCache = new Map<BastionArmorMember, BastionArmorField>();

function getBastionArmorField(member: BastionArmorMember): BastionArmorField {
  const cached = bastionFieldCache.get(member);
  if (cached) return cached;

  const size = 256;
  const seedOffset =
    member === 'torso' ? 1103 : member === 'helmet' ? 2309 : member === 'gauntlet' ? 3517 : 4721;

  const hash = (ix: number, iy: number) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7 + seedOffset * 0.13) * 43758.5453;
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
    noise(u * 4, v * 4, 4) * 0.56 +
    noise(u * 8, v * 8, 8) * 0.30 +
    noise(u * 16, v * 16, 16) * 0.14;

  // Tapered jagged fissure distance: returns [distance, normalizedWidth]
  const fissureSeg = (
    px: number,
    py: number,
    ax: number,
    ay: number,
    bx: number,
    by: number,
    halfWidth: number
  ) => {
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy || 1e-6;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    const d = Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
    // Natural pinch at tips of each fissure
    const taper = Math.sin(Math.max(0.05, Math.min(0.95, t)) * Math.PI);
    const w = halfWidth * (0.45 + 0.55 * taper);
    return w > 1e-5 ? d / w : 99;
  };

  // Moderate, clean tectonic magma fissures per armor member (predominantly deep dark brown surface)
  const fissures: Array<[number, number, number, number, number]> =
    member === 'torso'
      ? [
          [0.10, 0.18, 0.38, 0.44, 0.022],
          [0.90, 0.20, 0.62, 0.44, 0.022],
          [0.26, 0.32, 0.16, 0.56, 0.015],
          [0.74, 0.34, 0.84, 0.58, 0.015],
          [0.24, 0.68, 0.48, 0.88, 0.019],
          [0.78, 0.64, 0.56, 0.86, 0.018],
          [0.50, 0.54, 0.44, 0.72, 0.016],
        ]
      : member === 'helmet'
      ? [
          [0.14, 0.24, 0.36, 0.48, 0.018],
          [0.86, 0.24, 0.64, 0.48, 0.018],
          [0.24, 0.42, 0.14, 0.64, 0.014],
          [0.76, 0.42, 0.86, 0.64, 0.014],
          [0.22, 0.70, 0.40, 0.84, 0.015],
          [0.78, 0.70, 0.60, 0.84, 0.015],
        ]
      : [
          [0.14, 0.20, 0.46, 0.44, 0.020],
          [0.84, 0.26, 0.58, 0.48, 0.018],
          [0.28, 0.38, 0.18, 0.64, 0.015],
          [0.80, 0.56, 0.48, 0.78, 0.019],
          [0.20, 0.74, 0.44, 0.90, 0.016],
          [0.64, 0.68, 0.76, 0.88, 0.014],
        ];

  const lavaArr = new Float32Array(size * size);
  const heightArr = new Float32Array(size * size);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const w1 = fbm(u + 0.17, v + 0.43) - 0.5;
      const w2 = fbm(u + 0.61, v + 0.19) - 0.5;
      const su = u + w1 * 0.058;
      const sv = v + w2 * 0.058;

      let minNormDist = 99;
      for (let f = 0; f < fissures.length; f++) {
        const [ax, ay, bx, by, hw] = fissures[f];
        const nd = fissureSeg(su, sv, ax, ay, bx, by, hw);
        if (nd < minNormDist) minNormDist = nd;
      }

      // Sharp, crisp magma glow inside the volcanic fissures
      const lava = minNormDist < 1.0 ? Math.pow(1.0 - minNormDist, 1.3) : 0.0;

      // Subtle smooth dark-brown armor plate relief + crisp carved fissure groove
      const subtleWave = (noise(u * 6, v * 6, 6) - 0.5) * 0.08;
      const groove = minNormDist < 1.45 ? Math.max(0, 1.0 - minNormDist / 1.45) : 0.0;
      const hVal = Math.max(0.08, Math.min(0.96, 0.86 + subtleWave - groove * 0.68));

      const idx = py * size + px;
      lavaArr[idx] = lava;
      heightArr[idx] = hVal;
    }
  }

  const field = { size, lavaArr, heightArr };
  bastionFieldCache.set(member, field);
  return field;
}

function paintBastionAlbedoPixels(
  dst: Uint8ClampedArray,
  lavaArr: Float32Array,
  heightArr: Float32Array,
  size: number
): void {
  for (let i = 0; i < size * size; i++) {
    const lava = lavaArr[i];
    const hVal = heightArr[i];

    // Deep dark volcanic brown armor (#2d190e) with subtle height shading
    const shade = 0.78 + hVal * 0.26;
    const br = Math.min(255, Math.round(46 * shade));
    const bg = Math.min(255, Math.round(25 * shade));
    const bb = Math.min(255, Math.round(14 * shade));

    if (lava <= 0.01) {
      dst[i * 4] = br;
      dst[i * 4 + 1] = bg;
      dst[i * 4 + 2] = bb;
      dst[i * 4 + 3] = 255;
      continue;
    }

    // Crisp molten lava inside the sparse fissures: dark ember rim -> fiery orange -> bright amber-gold
    let mr = 0;
    let mg = 0;
    let mb = 0;
    if (lava < 0.35) {
      const t = lava / 0.35;
      mr = 135 + t * 105;
      mg = 28 + t * 44;
      mb = 8;
    } else if (lava < 0.75) {
      const t = (lava - 0.35) / 0.40;
      mr = 240 + t * 15;
      mg = 72 + t * 110;
      mb = 8 + t * 26;
    } else {
      const t = (lava - 0.75) / 0.25;
      mr = 255;
      mg = 182 + t * 58;
      mb = 34 + t * 105;
    }

    const mix = Math.min(1.0, lava * 1.45);
    dst[i * 4] = Math.round(br * (1 - mix) + mr * mix);
    dst[i * 4 + 1] = Math.round(bg * (1 - mix) + mg * mix);
    dst[i * 4 + 2] = Math.round(bb * (1 - mix) + mb * mix);
    dst[i * 4 + 3] = 255;
  }
}

/**
 * 5.11 Specialized Member-Specific Textures for All Characters
 * Mappings for Torso, Helmet, Gauntlets, Boots, and Detail Plates with unique aesthetics
 */
export function getMemberArmorTexture(
  charId: string,
  member: 'torso' | 'helmet' | 'gauntlet' | 'boot' | 'detail',
  baseColorHex: number
): THREE.CanvasTexture {
  return createCachedTexture(`member_tex_v5_${charId}_${member}_${baseColorHex}`, 256, 256, (ctx, w, h) => {
    // BASTION EXCLUSIVE: Predominantly Dark Brown Armor with Sparse Clean Lava Fissures
    if (charId === 'bastion') {
      const field = getBastionArmorField(member);
      const fSize = field.size;
      const off = document.createElement('canvas');
      off.width = fSize;
      off.height = fSize;
      const octx = off.getContext('2d')!;
      const img = octx.createImageData(fSize, fSize);
      paintBastionAlbedoPixels(img.data, field.lavaArr, field.heightArr, fSize);
      octx.putImageData(img, 0, 0);
      ctx.drawImage(off, 0, 0, w, h);
      return;
    }

    const colorStr = `#${baseColorHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, w, h);

    // Clean satin/glossy studio gradient for collectible toy curvature
    const radGrad = ctx.createRadialGradient(w * 0.42, h * 0.34, 16, w * 0.5, h * 0.5, w * 0.72);
    radGrad.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
    radGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
    radGrad.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, w, h);

    const pad = 12;

    // Subtle crisp mecha panel seam framing
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.lineWidth = 3;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad + 2, pad + 2, w - pad * 2 - 4, h - pad * 2 - 4);

    if (member === 'torso') {
      // Sleek chest panel seams and side vent louvers
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      for (let y = 36; y < h - 42; y += 16) {
        ctx.fillRect(20, y, 28, 5);
        ctx.fillRect(w - 48, y, 28, 5);
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.26)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, pad + 8);
      ctx.lineTo(w * 0.5, h - pad - 8);
      ctx.stroke();
    } else if (member === 'helmet') {
      // Crisp aerodynamic helmet panel seams
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.26, pad);
      ctx.lineTo(w * 0.26, h - pad);
      ctx.moveTo(w * 0.74, pad);
      ctx.lineTo(w * 0.74, h - pad);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.26 + 2, pad);
      ctx.lineTo(w * 0.26 + 2, h - pad);
      ctx.moveTo(w * 0.74 + 2, pad);
      ctx.lineTo(w * 0.74 + 2, h - pad);
      ctx.stroke();
    } else if (member === 'gauntlet') {
      // Segmented gauntlet plate lines & rivets
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
      for (let gy = 28; gy < h - 32; gy += 28) {
        ctx.fillRect(16, gy, w - 32, 4);
      }
    } else if (member === 'boot') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(w * 0.5 - 8, 18, 16, h - 52);
    }
  }, charId === 'bastion');
}

/**
 * Emissive Magma Fissures Map for Bastion's Sparse Glowing Lava Armor
 */
export function getBastionLavaEmissiveTexture(
  member: 'torso' | 'helmet' | 'gauntlet' | 'boot' | 'detail' = 'gauntlet'
): THREE.CanvasTexture {
  return createCachedTexture(`bastion_lava_emissive_v5_${member}`, 256, 256, (ctx, w, h) => {
    const field = getBastionArmorField(member);
    const fSize = field.size;
    const img = ctx.createImageData(fSize, fSize);
    const data = img.data;
    for (let i = 0; i < fSize * fSize; i++) {
      const glow = field.lavaArr[i];
      if (glow <= 0.02) {
        data[i * 4] = 0;
        data[i * 4 + 1] = 0;
        data[i * 4 + 2] = 0;
        data[i * 4 + 3] = 255;
        continue;
      }
      const r = Math.min(255, Math.round(Math.pow(glow, 0.75) * 260));
      const g = Math.min(255, Math.round(Math.pow(glow, 1.35) * 205));
      const b = Math.min(255, Math.round(Math.pow(glow, 2.2) * 120));
      data[i * 4] = r;
      data[i * 4 + 1] = g;
      data[i * 4 + 2] = b;
      data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (w !== fSize || h !== fSize) {
      ctx.drawImage(ctx.canvas, 0, 0, w, h);
    }
  }, true);
}

/**
 * Synchronized Tangent-Space Normal Map for Bastion's Carved Fissure Depth
 */
export function getBastionArmorNormalTexture(
  member: 'torso' | 'helmet' | 'gauntlet' | 'boot' | 'detail' = 'gauntlet'
): THREE.CanvasTexture {
  return createCachedNormalTexture(`bastion_armor_normal_v5_${member}`, 256, 256, (ctx) => {
    const field = getBastionArmorField(member);
    const fSize = field.size;
    const img = ctx.createImageData(fSize, fSize);
    const data = img.data;
    for (let i = 0; i < fSize * fSize; i++) {
      const val = Math.round(field.heightArr[i] * 255);
      data[i * 4] = val;
      data[i * 4 + 1] = val;
      data[i * 4 + 2] = val;
      data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 2.0, true);
}

/**
 * Glowing Bio-Spore Canister Texture for Sprout's Backpack Tank
 */
export function getSproutBioTankTexture(): THREE.CanvasTexture {
  return createCachedTexture('sprout_bio_tank_v1', 128, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#14532d');
    grad.addColorStop(0.25, '#22c55e');
    grad.addColorStop(0.55, '#bbf7d0');
    grad.addColorStop(0.8, '#22c55e');
    grad.addColorStop(1, '#14532d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Rising glowing bio bubbles
    for (let i = 0; i < 16; i++) {
      const bx = 18 + ((i * 37) % (w - 36));
      const by = 24 + ((i * 53) % (h - 48));
      const br = 4 + (i % 4) * 3;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Measurement ticks
    ctx.fillStyle = 'rgba(20, 83, 45, 0.75)';
    for (let y = 32; y < h - 32; y += 24) {
      ctx.fillRect(w * 0.5 - 12, y, 24, 3);
    }
  });
}

/**
 * 5.12 Tactile Vulcanized Rubber Joint Texture (Sanfona / Bellows)
 * Real ribbed accordion rubber for neck, shoulders, elbows, hips, and knees.
 */
export function getRubberJointBellowsTexture(): THREE.CanvasTexture {
  return createCachedTexture('joint_rubber_bellows_hd', 512, 512, (ctx, w, h) => {
    // Deep vulcanized black rubber base
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);

    // Accordion bellows horizontal convolutions
    const ribHeight = 24;
    for (let y = 0; y < h; y += ribHeight) {
      // Crest highlight
      const ribGrad = ctx.createLinearGradient(0, y, 0, y + ribHeight);
      ribGrad.addColorStop(0, '#09090b'); // deep shadow fold
      ribGrad.addColorStop(0.35, '#3f3f46'); // raised rubber crest
      ribGrad.addColorStop(0.65, '#52525b'); // specular sheen
      ribGrad.addColorStop(1, '#09090b'); // next valley
      ctx.fillStyle = ribGrad;
      ctx.fillRect(0, y, w, ribHeight);

      // Micro flex seams
      ctx.strokeStyle = '#27272a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y + ribHeight * 0.5);
      ctx.lineTo(w, y + ribHeight * 0.5);
      ctx.stroke();
    }

    // Microscopic rubber dust / particulate texture
    for (let i = 0; i < 400; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.6 ? '#71717a' : '#27272a';
      ctx.fillRect(rx, ry, 1.5, 1.5);
    }
  });
}

/**
 * 5.13 Braided Electrical Wiring Bundle Texture
 * Intertwined high-voltage copper and nylon conduits for exposed joint conduits.
 */
export function getBraidedWiringTexture(): THREE.CanvasTexture {
  return createCachedTexture('joint_braided_wiring_hd', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Diagonal braided nylon and copper weave
    const strandW = 16;
    for (let x = -h; x < w + h; x += strandW * 2) {
      // Right-leaning strand
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + strandW, 0);
      ctx.lineTo(x + strandW + h, h); ctx.lineTo(x + h, h);
      ctx.closePath();
      ctx.fill();

      // Left-leaning strand
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(x + h, 0); ctx.lineTo(x + strandW + h, 0);
      ctx.lineTo(x + strandW, h); ctx.lineTo(x, h);
      ctx.closePath();
      ctx.fill();

      // Fine copper thread highlights
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + strandW / 2, 0);
      ctx.lineTo(x + strandW / 2 + h, h);
      ctx.stroke();
    }

    // Metallic clamp collars across the bundle
    for (let cy = 60; cy < h; cy += 120) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, cy, w, 14);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, cy + 3, w, 8);
    }
  });
}

/**
 * 5.14 High-Traction Diamond Boot Tread Sole Texture
 * Stomp boots with industrial anti-slip pattern and hazard edges.
 */
export function getBootTreadSoleTexture(): THREE.CanvasTexture {
  return createCachedTexture('boot_tread_sole_hd', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);

    // Heavy Diamond Tread Lug Grid
    const lugSize = 36;
    ctx.fillStyle = '#27272a';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;

    for (let y = 0; y < h; y += lugSize) {
      for (let x = 0; x < w; x += lugSize) {
        const ox = (y / lugSize) % 2 === 0 ? 0 : lugSize / 2;
        ctx.beginPath();
        ctx.moveTo(x + ox + lugSize / 2, y + 4);
        ctx.lineTo(x + ox + lugSize - 4, y + lugSize / 2);
        ctx.lineTo(x + ox + lugSize / 2, y + lugSize - 4);
        ctx.lineTo(x + ox + 4, y + lugSize / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tread grip dot
        ctx.fillStyle = '#3f3f46';
        ctx.beginPath();
        ctx.arc(x + ox + lugSize / 2, y + lugSize / 2, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#27272a';
      }
    }

    // Clean dark rubber perimeter bevel
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  });
}

/**
 * 5.15 Brushed Chrome / Stainless Steel Hydraulic Piston Texture
 */
export function getHydraulicPistonTexture(): THREE.CanvasTexture {
  return createCachedTexture('hydraulic_piston_chrome_hd', 512, 512, (ctx, w, h) => {
    // Vertical chrome gradient
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.2, '#94a3b8');
    grad.addColorStop(0.45, '#f8fafc');
    grad.addColorStop(0.55, '#ffffff');
    grad.addColorStop(0.8, '#cbd5e1');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Fine vertical micro-brushing striations
    for (let x = 0; x < w; x += 3) {
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // High-pressure brass seal rings
    for (const y of [40, 80, h - 80, h - 40]) {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, y, w, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, y + 2, w, 4);
    }
  });
}

/**
 * 5.16 Demonic Volcanic Scorched Basalt & Flowing Lava Fissures (Bastion Exclusive)
 */
export function getDemonicLavaBasaltTexture(member: 'chest' | 'skull' | 'limb' | 'horn'): THREE.CanvasTexture {
  return createCachedTexture(`demonic_lava_basalt_${member}`, 512, 512, (ctx, w, h) => {
    // Scorched demonic earth / porous dark basalt rock base
    const basaltGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, 30, w * 0.5, h * 0.5, w * 0.75);
    basaltGrad.addColorStop(0, '#381e0f');
    basaltGrad.addColorStop(0.7, '#241208');
    basaltGrad.addColorStop(1, '#150904');
    ctx.fillStyle = basaltGrad;
    ctx.fillRect(0, 0, w, h);

    // Volcanic ash pores & rough crumbly stone grain
    for (let i = 0; i < 900; i++) {
      const px = Math.random() * w;
      const py = Math.random() * h;
      ctx.fillStyle = Math.random() > 0.4 ? '#4a2815' : '#1a0b04';
      ctx.fillRect(px, py, 2 + Math.random() * 4, 2 + Math.random() * 3);
    }

    // Helper for incandescent molten lava veins
    const drawLavaRiver = (pts: [number, number][], thickness: number) => {
      // Magma subterranean heat halo
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.lineWidth = thickness + 14;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
      ctx.stroke();

      // Flowing orange lava stream
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = thickness + 6;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
      ctx.stroke();

      // White-hot core fissure
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(2, thickness);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
      ctx.stroke();
    };

    if (member === 'chest') {
      // Heart magma fissure branching outward
      drawLavaRiver([[w * 0.5, 30], [w * 0.48, 160], [w * 0.38, 280], [w * 0.22, 480]], 7);
      drawLavaRiver([[w * 0.48, 160], [w * 0.62, 300], [w * 0.78, 480]], 6);
      drawLavaRiver([[w * 0.38, 280], [w * 0.52, 380], [w * 0.50, 490]], 5);

    } else if (member === 'skull') {
      // Cranial magma veins flowing from crown down to temple
      drawLavaRiver([[w * 0.5, 40], [w * 0.35, 180], [w * 0.18, 380]], 6);
      drawLavaRiver([[w * 0.5, 40], [w * 0.65, 180], [w * 0.82, 380]], 6);
      drawLavaRiver([[w * 0.5, 140], [w * 0.5, 320]], 5);

    } else if (member === 'horn') {
      // Obsidian horn growth rings & glowing magma spiral
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 4;
      for (let y = 30; y < h; y += 45) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(w / 2, y + 25, w, y);
        ctx.stroke();
      }

    } else {
      // Limb/gauntlet longitudinal lava river
      drawLavaRiver([[w * 0.42, 20], [w * 0.48, 220], [w * 0.55, 480]], 6);
      drawLavaRiver([[w * 0.48, 220], [w * 0.28, 380]], 4);
    }
  });
}
