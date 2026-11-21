import * as THREE from 'three';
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
 * 8. REAL CARTOON FIRE TEXTURES (AUTHENTIC ANIME / COMIC STYLIZED EXPLOSIONS)
 */
export function getCartoonFlameTexture(): THREE.CanvasTexture {
  return createCachedTexture('cartoon_fire_flame', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Layer 1: Outermost Crimson/Dark Ruby Fire Silhouette with Bold Comic Contour
    ctx.save();
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.05); // Top center flame peak
    // Right flame tongues
    ctx.bezierCurveTo(w * 0.65, h * 0.12, w * 0.72, h * 0.22, w * 0.68, h * 0.32);
    ctx.bezierCurveTo(w * 0.85, h * 0.35, w * 0.94, h * 0.52, w * 0.86, h * 0.68);
    ctx.bezierCurveTo(w * 0.88, h * 0.82, w * 0.75, h * 0.94, w * 0.5, h * 0.96); // Bottom center
    // Left flame tongues
    ctx.bezierCurveTo(w * 0.25, h * 0.94, w * 0.12, h * 0.82, w * 0.14, h * 0.68);
    ctx.bezierCurveTo(w * 0.06, h * 0.52, w * 0.15, h * 0.35, w * 0.32, h * 0.32);
    ctx.bezierCurveTo(w * 0.28, h * 0.22, w * 0.35, h * 0.12, w * 0.5, h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layer 2: Blazing Cadmium Orange Flame Body
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.14);
    ctx.bezierCurveTo(w * 0.62, h * 0.22, w * 0.68, h * 0.32, w * 0.64, h * 0.40);
    ctx.bezierCurveTo(w * 0.78, h * 0.44, w * 0.84, h * 0.58, w * 0.78, h * 0.72);
    ctx.bezierCurveTo(w * 0.75, h * 0.84, w * 0.65, h * 0.90, w * 0.5, h * 0.91);
    ctx.bezierCurveTo(w * 0.35, h * 0.90, w * 0.25, h * 0.84, w * 0.22, h * 0.72);
    ctx.bezierCurveTo(w * 0.16, h * 0.58, w * 0.22, h * 0.44, w * 0.36, h * 0.40);
    ctx.bezierCurveTo(w * 0.32, h * 0.32, w * 0.38, h * 0.22, w * 0.5, h * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layer 3: Vibrant Radiant Yellow Heart & Swirling Tendrils
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.24);
    ctx.bezierCurveTo(w * 0.58, h * 0.32, w * 0.62, h * 0.44, w * 0.58, h * 0.54);
    ctx.bezierCurveTo(w * 0.70, h * 0.60, w * 0.70, h * 0.75, w * 0.5, h * 0.86);
    ctx.bezierCurveTo(w * 0.30, h * 0.75, w * 0.30, h * 0.60, w * 0.42, h * 0.54);
    ctx.bezierCurveTo(w * 0.38, h * 0.44, w * 0.42, h * 0.32, w * 0.5, h * 0.24);
    ctx.closePath();
    ctx.fill();

    // Layer 4: Incandescent White-Hot Core Plasma
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.65, w * 0.16, h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Extra white-hot tongue licking upward
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.36);
    ctx.lineTo(w * 0.55, h * 0.58);
    ctx.lineTo(w * 0.45, h * 0.58);
    ctx.closePath();
    ctx.fill();

    // Layer 5: Floating Sparks & Embers Orbiting the Flame
    const emberDots = [
      { x: w * 0.22, y: h * 0.25, r: 12, c: '#fde047' },
      { x: w * 0.78, y: h * 0.22, r: 14, c: '#fde047' },
      { x: w * 0.88, y: h * 0.42, r: 10, c: '#ea580c' },
      { x: w * 0.12, y: h * 0.45, r: 11, c: '#ea580c' },
      { x: w * 0.48, y: h * 0.02, r: 9, c: '#ffffff' },
      { x: w * 0.62, y: h * 0.08, r: 8, c: '#fde047' },
      { x: w * 0.36, y: h * 0.09, r: 8, c: '#fde047' },
    ];
    for (const em of emberDots) {
      ctx.beginPath();
      ctx.arc(em.x, em.y, em.r, 0, Math.PI * 2);
      ctx.fillStyle = em.c;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#7f1d1d';
      ctx.stroke();
    }
    ctx.restore();
  });
}

/**
 * 9. Billowing Volumetric Cartoon Fire Puff Texture
 */
export function getCartoonFirePuffTexture(): THREE.CanvasTexture {
  return createCachedTexture('cartoon_fire_puff', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Billowing fire cloud cluster with bold outline
    const center = { x: w * 0.5, y: h * 0.5 };
    const lobes = [
      { x: 0.5, y: 0.42, r: 0.38, c: '#ea580c' },
      { x: 0.32, y: 0.55, r: 0.32, c: '#ea580c' },
      { x: 0.68, y: 0.55, r: 0.32, c: '#ea580c' },
      { x: 0.40, y: 0.68, r: 0.28, c: '#dc2626' },
      { x: 0.60, y: 0.68, r: 0.28, c: '#dc2626' },
      { x: 0.5, y: 0.28, r: 0.24, c: '#f97316' },
    ];

    // Dark red outline pass
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#7f1d1d';
    for (const l of lobes) {
      ctx.beginPath();
      ctx.arc(l.x * w, l.y * h, l.r * w, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Outer flame fill
    for (const l of lobes) {
      ctx.beginPath();
      ctx.arc(l.x * w, l.y * h, l.r * w, 0, Math.PI * 2);
      ctx.fillStyle = l.c;
      ctx.fill();
    }

    // Inner bright yellow flame burst
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(center.x, center.y - 10, w * 0.26, 0, Math.PI * 2);
    ctx.fill();

    // Incandescent white core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(center.x - 12, center.y - 20, w * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Cartoon glossy highlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(center.x + 30, center.y - 60, 45, 16, -0.4, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * 10. Expanding Cartoon Blast Ground Shockwave Ring Texture
 */
export function getCartoonShockwaveRingTexture(): THREE.CanvasTexture {
  return createCachedTexture('cartoon_shockwave_ring', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;

    // Glowing fiery radial gradient shockwave
    const rad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 230);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    rad.addColorStop(0.25, 'rgba(250, 204, 21, 0.9)');
    rad.addColorStop(0.55, 'rgba(234, 88, 12, 0.8)');
    rad.addColorStop(0.85, 'rgba(220, 38, 38, 0.4)');
    rad.addColorStop(1, 'rgba(127, 29, 29, 0)');

    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, 230, 0, Math.PI * 2);
    ctx.fill();

    // Stylized cartoon flame teeth along perimeter ring
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 4;
    const teeth = 18;
    for (let i = 0; i < teeth; i++) {
      const a = (i * Math.PI * 2) / teeth;
      const rOuter = 210 + (i % 2 === 0 ? 30 : 10);
      const rInner = 175;
      const x1 = cx + Math.cos(a) * rOuter;
      const y1 = cy + Math.sin(a) * rOuter;
      const x2 = cx + Math.cos(a + 0.15) * rInner;
      const y2 = cy + Math.sin(a + 0.15) * rInner;
      const x3 = cx + Math.cos(a - 0.15) * rInner;
      const y3 = cy + Math.sin(a - 0.15) * rInner;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  });
}

/**
 * 10.5 SB2 Style Center Explosion Texture (Centro da explosão)
 * Connects to all points in the 2 axes forming a 4-way cross with explosive core.
 */
export function getSB2CenterCrossTexture(): THREE.CanvasTexture {
  return createCachedTexture('sb2_flame_center_cross_v2', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const beamHalf = 92; // 184px thick conduit

    // 1. Horizontal conduit (Left to Right)
    // Red outer glow
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, cy - beamHalf, w, beamHalf * 2);
    // Orange inner body
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, cy - beamHalf * 0.68, w, beamHalf * 1.36);
    // Yellow hot stream
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, cy - beamHalf * 0.38, w, beamHalf * 0.76);
    // White core filament
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, cy - beamHalf * 0.16, w, beamHalf * 0.32);

    // 2. Vertical conduit (Top to Bottom)
    // Red outer glow
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(cx - beamHalf, 0, beamHalf * 2, h);
    // Orange inner body
    ctx.fillStyle = '#f97316';
    ctx.fillRect(cx - beamHalf * 0.68, 0, beamHalf * 1.36, h);
    // Yellow hot stream
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cx - beamHalf * 0.38, 0, beamHalf * 0.76, h);
    // White core filament
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - beamHalf * 0.16, 0, beamHalf * 0.32, h);

    // 3. Smooth diagonal gussets between perpendicular arms (eliminates harsh right angles)
    const drawGusset = (signX: number, signY: number) => {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(cx + signX * beamHalf, cy + signY * beamHalf);
      ctx.lineTo(cx + signX * (beamHalf + 48), cy + signY * beamHalf);
      ctx.quadraticCurveTo(
        cx + signX * (beamHalf * 0.8), cy + signY * (beamHalf * 0.8),
        cx + signX * beamHalf, cy + signY * (beamHalf + 48)
      );
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(cx + signX * (beamHalf * 0.68), cy + signY * (beamHalf * 0.68));
      ctx.lineTo(cx + signX * (beamHalf + 24), cy + signY * (beamHalf * 0.68));
      ctx.quadraticCurveTo(
        cx + signX * (beamHalf * 0.6), cy + signY * (beamHalf * 0.6),
        cx + signX * (beamHalf * 0.68), cy + signY * (beamHalf + 24)
      );
      ctx.closePath();
      ctx.fill();
    };

    drawGusset(1, 1);
    drawGusset(-1, 1);
    drawGusset(1, -1);
    drawGusset(-1, -1);

    // 4. Central Explosion Nexus (Star core + blazing circular blast)
    // Red outer blast
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, cy, 148, 0, Math.PI * 2);
    ctx.fill();

    // 8-pointed explosive starburst in red
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x1 = cx + Math.cos(a) * 175;
      const y1 = cy + Math.sin(a) * 175;
      const x2 = cx + Math.cos(a + 0.35) * 120;
      const y2 = cy + Math.sin(a + 0.35) * 120;
      const x3 = cx + Math.cos(a - 0.35) * 120;
      const y3 = cy + Math.sin(a - 0.35) * 120;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
    }

    // Orange mid blast
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.fill();

    // Yellow hot core
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, 76, 0, Math.PI * 2);
    ctx.fill();

    // 4-pointed yellow diamond flash
    ctx.beginPath();
    ctx.moveTo(cx, cy - 105);
    ctx.lineTo(cx + 45, cy);
    ctx.lineTo(cx, cy + 105);
    ctx.lineTo(cx - 45, cy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 105, cy);
    ctx.lineTo(cx, cy + 45);
    ctx.lineTo(cx + 105, cy);
    ctx.lineTo(cx, cy - 45);
    ctx.closePath();
    ctx.fill();

    // Blinding white center star
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx, cy - 65);
    ctx.lineTo(cx + 20, cy);
    ctx.lineTo(cx, cy + 65);
    ctx.lineTo(cx - 20, cy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 65, cy);
    ctx.lineTo(cx, cy + 20);
    ctx.lineTo(cx + 65, cy);
    ctx.lineTo(cx, cy - 20);
    ctx.closePath();
    ctx.fill();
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
 * Seamless linear fiery conduit running from edge to edge with matching 184px profile.
 */
export function getSB2TrailTexture(): THREE.CanvasTexture {
  return createCachedTexture('sb2_fire_trail_v2', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cy = h / 2;
    const beamHalf = 92; // 184px thick conduit

    // 1. Red Outer Body & Glow with dynamic flame licking along borders
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf);
    // Top border wavy flame tongues
    for (let x = 0; x <= w; x += 32) {
      const wave = Math.sin((x / w) * Math.PI * 4) * 12 + Math.cos((x / w) * Math.PI * 8) * 6;
      ctx.lineTo(x, cy - beamHalf - Math.abs(wave));
    }
    ctx.lineTo(w, cy + beamHalf);
    // Bottom border wavy flame tongues
    for (let x = w; x >= 0; x -= 32) {
      const wave = Math.sin((x / w) * Math.PI * 4 + 1.5) * 12 + Math.cos((x / w) * Math.PI * 8) * 6;
      ctx.lineTo(x, cy + beamHalf + Math.abs(wave));
    }
    ctx.closePath();
    ctx.fill();

    // 2. Orange Inner Flaming Body
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf * 0.68);
    for (let x = 0; x <= w; x += 32) {
      const wave = Math.sin((x / w) * Math.PI * 6) * 8;
      ctx.lineTo(x, cy - beamHalf * 0.68 - wave);
    }
    ctx.lineTo(w, cy + beamHalf * 0.68);
    for (let x = w; x >= 0; x -= 32) {
      const wave = Math.sin((x / w) * Math.PI * 6 + 2.0) * 8;
      ctx.lineTo(x, cy + beamHalf * 0.68 + wave);
    }
    ctx.closePath();
    ctx.fill();

    // 3. Golden Yellow High-Energy Stream
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf * 0.38);
    for (let x = 0; x <= w; x += 24) {
      const wave = Math.sin((x / w) * Math.PI * 8) * 5;
      ctx.lineTo(x, cy - beamHalf * 0.38 - wave);
    }
    ctx.lineTo(w, cy + beamHalf * 0.38);
    for (let x = w; x >= 0; x -= 24) {
      const wave = Math.sin((x / w) * Math.PI * 8 + 1.0) * 5;
      ctx.lineTo(x, cy + beamHalf * 0.38 + wave);
    }
    ctx.closePath();
    ctx.fill();

    // 4. Pure White-Hot Laser Filament along center
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf * 0.16);
    for (let x = 0; x <= w; x += 24) {
      const wave = Math.sin((x / w) * Math.PI * 10) * 3;
      ctx.lineTo(x, cy - beamHalf * 0.16 - wave);
    }
    ctx.lineTo(w, cy + beamHalf * 0.16);
    for (let x = w; x >= 0; x -= 24) {
      const wave = Math.sin((x / w) * Math.PI * 10 + 2.0) * 3;
      ctx.lineTo(x, cy + beamHalf * 0.16 + wave);
    }
    ctx.closePath();
    ctx.fill();

    // Enforce exact border cross-section at x=0 and x=w so adjacent tiles merge with 0 seam
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, cy - beamHalf, 8, beamHalf * 2);
    ctx.fillRect(w - 8, cy - beamHalf, 8, beamHalf * 2);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, cy - beamHalf * 0.68, 8, beamHalf * 1.36);
    ctx.fillRect(w - 8, cy - beamHalf * 0.68, 8, beamHalf * 1.36);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, cy - beamHalf * 0.38, 8, beamHalf * 0.76);
    ctx.fillRect(w - 8, cy - beamHalf * 0.38, 8, beamHalf * 0.76);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, cy - beamHalf * 0.16, 8, beamHalf * 0.32);
    ctx.fillRect(w - 8, cy - beamHalf * 0.16, 8, beamHalf * 0.32);
  });
}

/**
 * 10.7 SB2 Style Tip Texture (Ponta de chama)
 * Defines the last block of reach. Base at x=0 matches trail profile, tapering into a rounded flame cap.
 */
export function getSB2TipTexture(): THREE.CanvasTexture {
  return createCachedTexture('sb2_fire_tip_v2', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cy = h / 2;
    const beamHalf = 92;

    // 1. Red Outer Shell: Starts at x=0 with beamHalf, flares up to 125, then curves into rounded tip at x=485
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf);
    ctx.bezierCurveTo(120, cy - 130, 260, cy - 120, 390, cy - 75);
    ctx.bezierCurveTo(460, cy - 45, 495, cy - 25, 495, cy);
    ctx.bezierCurveTo(495, cy + 25, 460, cy + 45, 390, cy + 75);
    ctx.bezierCurveTo(260, cy + 120, 120, cy + 130, 0, cy + beamHalf);
    ctx.closePath();
    ctx.fill();

    // Dynamic trailing flame teeth on the tip
    for (let t = 0; t < 5; t++) {
      const tx = 160 + t * 55;
      const ty = cy - (90 - t * 14);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - 35, ty - 18);
      ctx.lineTo(tx - 15, ty + 12);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(tx, cy + (90 - t * 14));
      ctx.lineTo(tx - 35, cy + (90 - t * 14) + 18);
      ctx.lineTo(tx - 15, cy + (90 - t * 14) - 12);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Orange Inner Layer
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf * 0.68);
    ctx.bezierCurveTo(110, cy - 88, 240, cy - 82, 360, cy - 50);
    ctx.bezierCurveTo(420, cy - 30, 455, cy - 16, 455, cy);
    ctx.bezierCurveTo(455, cy + 16, 420, cy + 30, 360, cy + 50);
    ctx.bezierCurveTo(240, cy + 82, 110, cy + 88, 0, cy + beamHalf * 0.68);
    ctx.closePath();
    ctx.fill();

    // 3. Golden Yellow Blazing Core
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf * 0.38);
    ctx.bezierCurveTo(90, cy - 50, 200, cy - 46, 320, cy - 28);
    ctx.bezierCurveTo(370, cy - 18, 400, cy - 10, 400, cy);
    ctx.bezierCurveTo(400, cy + 10, 370, cy + 18, 320, cy + 28);
    ctx.bezierCurveTo(200, cy + 46, 90, cy + 50, 0, cy + beamHalf * 0.38);
    ctx.closePath();
    ctx.fill();

    // 4. White-Hot Filament & Tip Nucleus
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, cy - beamHalf * 0.16);
    ctx.bezierCurveTo(80, cy - 20, 180, cy - 18, 260, cy - 12);
    ctx.bezierCurveTo(300, cy - 8, 330, cy, 330, cy);
    ctx.bezierCurveTo(330, cy, 300, cy + 8, 260, cy + 12);
    ctx.bezierCurveTo(180, cy + 18, 80, cy + 20, 0, cy + beamHalf * 0.16);
    ctx.closePath();
    ctx.fill();

    // Glowing round nucleus glint inside tip head
    ctx.beginPath();
    ctx.arc(280, cy, 26, 0, Math.PI * 2);
    ctx.fill();

    // Enforce exact border cross-section at x=0 so it merges seamlessly with trail or center
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, cy - beamHalf, 8, beamHalf * 2);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, cy - beamHalf * 0.68, 8, beamHalf * 1.36);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, cy - beamHalf * 0.38, 8, beamHalf * 0.76);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, cy - beamHalf * 0.16, 8, beamHalf * 0.32);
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

    // 3. Glowing neon cyan energy conduits / circuit tracks
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#38bdf8';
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
    ctx.stroke();

    // Circuit solder nodes / terminals (glowing cyan dots)
    const nodes = [
      [w * 0.08, h * 0.15], [w * 0.22, h * 0.35], [w * 0.32, h * 0.10], [w * 0.42, h * 0.42],
      [w * 0.58, h * 0.42], [w * 0.68, h * 0.10], [w * 0.92, h * 0.15], [w * 0.08, h * 0.85],
      [w * 0.22, h * 0.60], [w * 0.45, h * 0.90], [w * 0.55, h * 0.90], [w * 0.92, h * 0.85],
    ];
    ctx.fillStyle = '#e0f2fe';
    for (const [nx, ny] of nodes) {
      ctx.beginPath();
      ctx.arc(nx, ny, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
    }

    // Secondary Amber Power Cores
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.48); ctx.lineTo(w * 0.34, h * 0.48);
    ctx.moveTo(w * 0.66, h * 0.48); ctx.lineTo(w * 0.72, h * 0.48);
    ctx.stroke();
    ctx.shadowBlur = 0;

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
