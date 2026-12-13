import * as THREE from 'three';
import {
  makeTexRng,
  createCachedTexture,
  drawGoldenEmblemStar,
} from './textureCache';

/**
 * 5.17 Biomechanical Mount Scale & Chitin Plate Texture
 */
export function getMountScaleChitinTexture(mountType: string, baseColorHex: number | string): THREE.CanvasTexture {
  return createCachedTexture(`mount_scale_chitin_hd_${mountType}_${baseColorHex}`, 512, 512, (ctx, w, h) => {
    const colorStr = typeof baseColorHex === 'number'
      ? `#${baseColorHex.toString(16).padStart(6, '0')}`
      : baseColorHex;
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, w, h);

    // Overlapping diamond scales with keratin bevels
    const scaleW = 32;
    const scaleH = 24;
    for (let y = 0; y < h + scaleH; y += scaleH) {
      for (let x = 0; x < w + scaleW; x += scaleW) {
        const ox = (y / scaleH) % 2 === 0 ? 0 : scaleW / 2;
        const sx = x + ox;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.beginPath();
        ctx.moveTo(sx, y - scaleH * 0.5);
        ctx.lineTo(sx + scaleW * 0.5, y);
        ctx.lineTo(sx, y + scaleH * 0.5);
        ctx.lineTo(sx - scaleW * 0.5, y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Biomechanical metallic seams & rivets
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    const rivets = [[35, 35], [w - 35, 35], [35, h - 35], [w - 35, h - 35]];
    for (const [rx, ry] of rivets) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(rx, ry, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * 5.18 Biomechanical Wing Leather Membrane Texture (Bazooka & Flying Mounts)
 */
export function getMountWingMembraneTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_wing_membrane_hd', 512, 512, (ctx, w, h) => {
    // Rich leathery burgundy/crimson membrane
    const mGrad = ctx.createLinearGradient(0, 0, 0, h);
    mGrad.addColorStop(0, '#7f1d1d');
    mGrad.addColorStop(0.5, '#991b1b');
    mGrad.addColorStop(1, '#450a0a');
    ctx.fillStyle = mGrad;
    ctx.fillRect(0, 0, w, h);

    // Organic vascular capillary tree branches
    ctx.strokeStyle = 'rgba(254, 202, 202, 0.28)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.bezierCurveTo(w * 0.45, h * 0.3, w * 0.3, h * 0.6, w * 0.15, h);
    ctx.moveTo(w * 0.5, 0);
    ctx.bezierCurveTo(w * 0.55, h * 0.3, w * 0.7, h * 0.6, w * 0.85, h);
    ctx.stroke();

    // Secondary tension creases
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 3;
    for (let c = 80; c < w; c += 90) {
      ctx.beginPath();
      ctx.moveTo(c, 0);
      ctx.lineTo(c + (c > w / 2 ? 60 : -60), h);
      ctx.stroke();
    }
  });
}

/**
 * 5.19 Polished Ivory Talon / Horn Bone Texture
 */
export function getMountTalonBoneTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_talon_bone_hd', 512, 512, (ctx, w, h) => {
    const ivoryGrad = ctx.createLinearGradient(0, 0, 0, h);
    ivoryGrad.addColorStop(0, '#fefce8');
    ivoryGrad.addColorStop(0.65, '#fef08a');
    ivoryGrad.addColorStop(1, '#713f12'); // Dark tip
    ctx.fillStyle = ivoryGrad;
    ctx.fillRect(0, 0, w, h);

    // Longitudinal growth striations
    for (let x = 0; x < w; x += 6) {
      ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(161, 98, 7, 0.22)' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
  });
}

/**
 * 5.20 Biomechanical Muscle Sinew & Fiber-Optic Conduit Texture
 */
export function getMountBioMechanicalWiringTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_biomech_wiring_hd', 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Glowing cyan/blue fiber optic muscle strands
    for (let y = 15; y < h; y += 22) {
      ctx.fillStyle = (y / 22) % 2 === 0 ? '#0284c7' : '#0369a1';
      ctx.fillRect(0, y, w, 14);

      // Core luminous fiber
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, y + 7);
      ctx.lineTo(w, y + 7);
      ctx.stroke();
    }
  });
}

/**
 * 11. GORGEOUS CUSTOM TEXTURES FOR ALL 7+ MOUNTS
 * Detailed scales, carapace hexagonal plates, velvet fur, feathers, lion mane, and cyber markings!
 */
export function getMountBodyTexture(mountType: string, baseColorHex: number | string): THREE.CanvasTexture {
  return createCachedTexture(`mount_skin_v2_${mountType}_${baseColorHex}`, 512, 512, (ctx, w, h) => {
    const colorStr = typeof baseColorHex === 'number'
      ? `#${baseColorHex.toString(16).padStart(6, '0')}`
      : baseColorHex;
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, w, h);

    if (mountType === 'blue_raptor') {
      // -------------------------------------------------------------
      // BLUE RAPTOR: Cerulean velociraptor scales & tiger racing stripes
      // -------------------------------------------------------------
      // Cream underbelly gradient
      const belly = ctx.createLinearGradient(0, 0, 0, h);
      belly.addColorStop(0, '#0284c7');
      belly.addColorStop(0.5, '#0369a1');
      belly.addColorStop(0.85, '#bae6fd');
      ctx.fillStyle = belly;
      ctx.fillRect(0, 0, w, h);

      // Distinctive Velociraptor Tiger Racing Stripes
      ctx.fillStyle = '#082f49';
      for (let i = 0; i < 7; i++) {
        const sx = 60 + i * 60;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + 35, 120);
        ctx.lineTo(sx + 20, 220);
        ctx.lineTo(sx - 15, 120);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp diamond dinosaur scales
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.strokeStyle = '#075985';
      ctx.lineWidth = 2;
      for (let y = 140; y < h; y += 28) {
        for (let x = 14; x < w; x += 28) {
          const ox = (y / 28) % 2 === 0 ? 0 : 14;
          ctx.beginPath();
          ctx.moveTo(x + ox, y - 8);
          ctx.lineTo(x + ox + 9, y);
          ctx.lineTo(x + ox, y + 8);
          ctx.lineTo(x + ox - 9, y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Golden Champion Star Badge on Raptor thigh
      drawGoldenEmblemStar(ctx, w * 0.76, h * 0.38, 32, 16);

    } else if (mountType === 'green_turtle') {
      // -------------------------------------------------------------
      // GREEN TURTLE: Pristine geometric hexagonal carapace plates & jade rim
      // -------------------------------------------------------------
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, w, h);

      // Carapace hexagonal tile network
      const hexR = 36;
      const hexH = Math.sqrt(3) * hexR;
      for (let row = -1; row < 10; row++) {
        for (let col = -1; col < 10; col++) {
          const cx = col * (hexR * 1.5);
          const cy = row * hexH + (col % 2 === 0 ? 0 : hexH / 2);

          // Plate fill gradient
          const hexGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, hexR);
          hexGrad.addColorStop(0, '#4ade80');
          hexGrad.addColorStop(0.7, '#16a34a');
          hexGrad.addColorStop(1, '#0f381e');
          ctx.fillStyle = hexGrad;

          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const angle = (a * Math.PI) / 3;
            const px = cx + Math.cos(angle) * (hexR - 3);
            const py = cy + Math.sin(angle) * (hexR - 3);
            if (a === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();

          // Golden carapace seam lines
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#facc15';
          ctx.stroke();

          // Center rosette dot
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(cx, cy, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Heavy golden margin border with brass rivets
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 14;
      ctx.strokeRect(10, 10, w - 20, h - 20);

    } else if (mountType === 'pink_digger') {
      // -------------------------------------------------------------
      // PINK DIGGER: Velvet mole stippling & rose-gold quilted back plates
      // -------------------------------------------------------------
      ctx.fillStyle = '#be185d';
      ctx.fillRect(0, 0, w, h);

      // Soft velvety fur stipple
      for (let i = 0; i < 800; i++) {
        const fx = Math.random() * w;
        const fy = Math.random() * h;
        ctx.fillStyle = Math.random() > 0.5 ? '#f472b6' : '#9d174d';
        ctx.beginPath();
        ctx.arc(fx, fy, Math.random() * 3 + 1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Quilted diamond back padding
      ctx.strokeStyle = '#fbcfe8';
      ctx.lineWidth = 3;
      for (let d = -w; d < w * 2; d += 44) {
        ctx.beginPath();
        ctx.moveTo(d, 0);
        ctx.lineTo(d + h, h);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(d, h);
        ctx.lineTo(d + h, 0);
        ctx.stroke();
      }

      // Golden diamond stitch crosses
      ctx.fillStyle = '#fde047';
      for (let py = 22; py < h; py += 44) {
        for (let px = 22; px < w; px += 44) {
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Cute star cheek mark
      drawGoldenEmblemStar(ctx, w * 0.78, h * 0.32, 26, 12);

    } else if (mountType === 'red_flyer') {
      // -------------------------------------------------------------
      // RED FLYER: Majestic crimson dragonbird plumage & golden wing fringe
      // -------------------------------------------------------------
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 0, w, h);

      // Layered feather vanes
      for (let row = 0; row < 12; row++) {
        const fy = row * 44;
        for (let col = 0; col < 14; col++) {
          const fx = col * 42 + (row % 2 === 0 ? 0 : 21);
          // Feather petal
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.bezierCurveTo(fx - 18, fy + 24, fx - 14, fy + 48, fx, fy + 52);
          ctx.bezierCurveTo(fx + 14, fy + 48, fx + 18, fy + 24, fx, fy);
          ctx.closePath();

          ctx.fillStyle = row % 2 === 0 ? '#dc2626' : '#ef4444';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#fbbf24'; // Golden feather tips
          ctx.stroke();

          // Feather spine quill
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(fx, fy + 4);
          ctx.lineTo(fx, fy + 46);
          ctx.stroke();
        }
      }

      // Golden phoenix sun emblem
      drawGoldenEmblemStar(ctx, w * 0.75, h * 0.35, 30, 15);

    } else if (mountType === 'golden_lion') {
      // -------------------------------------------------------------
      // GOLDEN LION: Radiant golden fur & swirling solar mane curls
      // -------------------------------------------------------------
      const lionGrad = ctx.createLinearGradient(0, 0, w, h);
      lionGrad.addColorStop(0, '#f59e0b');
      lionGrad.addColorStop(0.5, '#fbbf24');
      lionGrad.addColorStop(1, '#b45309');
      ctx.fillStyle = lionGrad;
      ctx.fillRect(0, 0, w, h);

      // Swirling golden flame fur curls
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      for (let y = 30; y < h; y += 46) {
        for (let x = 30; x < w; x += 55) {
          ctx.beginPath();
          ctx.arc(x, y, 22, 0.2, Math.PI * 1.6);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(x + 12, y + 8, 12, 0.4, Math.PI * 1.8);
          ctx.stroke();
        }
      }

      // Royal 8-point Solar Medallion
      const cx = w * 0.74;
      const cy = h * 0.36;
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let s = 0; s < 8; s++) {
        const outA = (s * Math.PI) / 4;
        const inA = outA + Math.PI / 8;
        const ox = cx + Math.cos(outA) * 36;
        const oy = cy + Math.sin(outA) * 36;
        const ix = cx + Math.cos(inA) * 18;
        const iy = cy + Math.sin(inA) * 18;
        if (s === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
        ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

    } else if (mountType === 'frost_dragon') {
      // -------------------------------------------------------------
      // FROST DRAGON: Diamond ice crystal facets & glowing arctic frost runes
      // -------------------------------------------------------------
      ctx.fillStyle = '#0e7490';
      ctx.fillRect(0, 0, w, h);

      // Crystalline triangular facets
      const fSize = 48;
      for (let y = 0; y < h + fSize; y += fSize) {
        for (let x = 0; x < w + fSize; x += fSize) {
          // Facet 1 (Top-Left)
          ctx.fillStyle = '#06b6d4';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + fSize, y);
          ctx.lineTo(x, y + fSize);
          ctx.closePath();
          ctx.fill();

          // Facet 2 (Bottom-Right)
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.moveTo(x + fSize, y);
          ctx.lineTo(x + fSize, y + fSize);
          ctx.lineTo(x, y + fSize);
          ctx.closePath();
          ctx.fill();

          // Crystal ice borders
          ctx.strokeStyle = '#cffafe';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x, y, fSize, fSize);
        }
      }

      // Frost Crystal Snowflake Star
      drawGoldenEmblemStar(ctx, w * 0.74, h * 0.36, 32, 14, '#ffffff', '#0891b2');

    } else if (mountType === 'shadow_panther') {
      // -------------------------------------------------------------
      // SHADOW PANTHER: Carbon weave & luminescent cyan/violet cyber traces
      // -------------------------------------------------------------
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, w, h);

      // Micro carbon-weave texture
      ctx.fillStyle = '#0f172a';
      for (let y = 0; y < h; y += 12) {
        for (let x = 0; x < w; x += 12) {
          if ((x / 12 + y / 12) % 2 === 0) {
            ctx.fillRect(x, y, 6, 6);
          }
        }
      }

      // Glowing Neon Cybernetic Circuit Lines
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(40, 80);
      ctx.lineTo(180, 80);
      ctx.lineTo(240, 160);
      ctx.lineTo(380, 160);
      ctx.lineTo(440, 240);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(60, 220);
      ctx.lineTo(160, 220);
      ctx.lineTo(220, 320);
      ctx.lineTo(360, 320);
      ctx.lineTo(420, 420);
      ctx.stroke();

      // Cyber node dots
      const nodes = [[180, 80], [240, 160], [380, 160], [160, 220], [220, 320], [360, 320]];
      for (const [nx, ny] of nodes) {
        ctx.fillStyle = '#f0abfc';
        ctx.beginPath();
        ctx.arc(nx, ny, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      drawGoldenEmblemStar(ctx, w * 0.75, h * 0.35, 28, 12, '#38bdf8', '#0284c7');

    } else {
      // -------------------------------------------------------------
      // PLASMA MECH: Cybernetic titanium plates & yellow hazard stripes
      // -------------------------------------------------------------
      ctx.fillStyle = '#581c87';
      ctx.fillRect(0, 0, w, h);

      // Yellow & black hazard chevron stripe banner
      ctx.save();
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 60, w, 60);
      ctx.fillStyle = '#18181b';
      for (let hx = -60; hx < w + 60; hx += 40) {
        ctx.beginPath();
        ctx.moveTo(hx, 60);
        ctx.lineTo(hx + 24, 60);
        ctx.lineTo(hx + 44, 120);
        ctx.lineTo(hx + 20, 120);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Titanium armor panel seams & rivets
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 150, w - 40, h - 170);

      const rivets = [[40, 170], [w - 40, 170], [40, h - 40], [w - 40, h - 40]];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(rx, ry, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Top Glossy Toy Highlight Band on all mounts for juicy Nintendo cartoon finish
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(w * 0.42, 60, 120, 18, -0.05, 0, Math.PI * 2);
    ctx.fill();
  });
}

/**
 * 12. High-Definition Cartoon Mount Saddle Texture (Tooled Leather & Embroidered Blanket)
 */
export function getMountSaddleTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_saddle_leather_v2', 512, 512, (ctx, w, h) => {
    // Rich tooled mahogany leather base
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#592507');
    grad.addColorStop(0.5, '#78350f');
    grad.addColorStop(1, '#451a03');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Embroidered colorful saddle blanket trim borders
    const borderH = 50;
    // Top border
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, w, borderH);
    // Bottom border
    ctx.fillRect(0, h - borderH, w, borderH);

    // Diamond embroidery stitches
    const dW = 32;
    for (let x = 0; x < w; x += dW) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(x + dW / 2, 8);
      ctx.lineTo(x + dW - 4, borderH / 2);
      ctx.lineTo(x + dW / 2, borderH - 8);
      ctx.lineTo(x + 4, borderH / 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.moveTo(x + dW / 2, h - borderH + 8);
      ctx.lineTo(x + dW - 4, h - borderH / 2);
      ctx.lineTo(x + dW / 2, h - 8);
      ctx.lineTo(x + 4, h - borderH / 2);
      ctx.closePath();
      ctx.fill();
    }

    // Double golden saddle-stitch seam along the leather center
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(24, 70, w - 48, h - 140);
    ctx.strokeRect(36, 82, w - 72, h - 164);
    ctx.setLineDash([]);

    // Golden stirrup brass rings & buckle plates
    const buckles = [[60, h / 2], [w - 60, h / 2], [w / 2, 110], [w / 2, h - 110]];
    for (const [bx, by] of buckles) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(bx, by, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#78350f';
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(bx, by, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

/**
 * 13. High-Definition Cartoon Mount Armor & Wing Plating Texture
 */
export function getMountArmorTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_armor_tex_v2', 512, 512, (ctx, w, h) => {
    // Polished dark metallic blue-grey base
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);

    // Armor plate border bevels
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 14;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // Golden corner rivet studs
    const rivets = [
      [42, 42],
      [w - 42, 42],
      [42, h - 42],
      [w - 42, h - 42],
      [w / 2, 42],
      [w / 2, h - 42],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(rx, ry, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#78350f';
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(rx - 3, ry - 3, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Specular diagonal armor shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(40, 50, w - 80, 24);
  });
}


/**
 * 14. High-Definition Tangent-Space Normal Map for all 8 Mounts
 * Provides authentic 3D tactile relief: dinosaur scales, carapace hexagonal grooves,
 * velvet fur stipples, feather vanes, swirling lion mane curls, crystal facets, and cyber paneling.
 */
export function getMountNormalTexture(mountType: string): THREE.CanvasTexture {
  return createCachedTexture(`mount_normal_map_${mountType}`, 512, 512, (ctx, w, h) => {
    // 1. Flat Tangent Normal Base (X=0 -> R=128, Y=0 -> G=128, Z=1 -> B=255)
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, w, h);

    if (mountType === 'blue_raptor') {
      // BLUE RAPTOR: Reptilian pebble scales & deep tiger muscle grooves
      // Scaled pebble field
      for (let y = 30; y < h - 30; y += 24) {
        for (let x = 30; x < w - 30; x += 24) {
          const ox = (y / 24) % 2 === 0 ? 0 : 12;
          const sx = x + ox;
          // Pebble normal gradient
          const grad = ctx.createLinearGradient(sx - 8, y - 8, sx + 8, y + 8);
          grad.addColorStop(0, 'rgb(70, 160, 240)');
          grad.addColorStop(0.5, 'rgb(128, 128, 255)');
          grad.addColorStop(1, 'rgb(180, 90, 240)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(sx, y, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Recessed Tiger Stripe Grooves
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgb(105, 105, 235)';
      for (let i = 0; i < 6; i++) {
        const sx = 80 + i * 65;
        ctx.beginPath();
        ctx.moveTo(sx, 10);
        ctx.lineTo(sx + 30, 140);
        ctx.lineTo(sx + 15, 260);
        ctx.stroke();
      }

    } else if (mountType === 'green_turtle') {
      // GREEN TURTLE: Deep carved hexagonal shell seams & raised scute pyramid domes
      const hexR = 36;
      const hexH = Math.sqrt(3) * hexR;

      for (let row = -1; row < 10; row++) {
        for (let col = -1; col < 10; col++) {
          const cx = col * (hexR * 1.5);
          const cy = row * hexH + (col % 2 === 0 ? 0 : hexH / 2);

          // Raised pyramidal normal lighting
          const pGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, hexR);
          pGrad.addColorStop(0, 'rgb(128, 128, 255)');
          pGrad.addColorStop(0.7, 'rgb(110, 140, 250)');
          pGrad.addColorStop(1, 'rgb(90, 90, 230)');
          ctx.fillStyle = pGrad;

          ctx.beginPath();
          for (let a = 0; a < 6; a++) {
            const angle = (a * Math.PI) / 3;
            const px = cx + Math.cos(angle) * (hexR - 4);
            const py = cy + Math.sin(angle) * (hexR - 4);
            if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();

          // Deep recessed groove
          ctx.strokeStyle = 'rgb(85, 85, 220)';
          ctx.lineWidth = 5;
          ctx.stroke();
        }
      }

      // Heavy rim normal bevel
      ctx.strokeStyle = 'rgb(70, 150, 250)';
      ctx.lineWidth = 12;
      ctx.strokeRect(16, 16, w - 32, h - 32);

    } else if (mountType === 'pink_digger') {
      // PINK DIGGER: Quilted leather padding seams & soft organic velvet fur stippling
      // Fur grain stipple
      for (let i = 0; i < 400; i++) {
        const fx = Math.random() * w;
        const fy = Math.random() * h;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgb(145, 115, 250)' : 'rgb(110, 140, 250)';
        ctx.fillRect(fx, fy, 2, 2);
      }

      // Quilted Diamond Seam Grooves
      ctx.strokeStyle = 'rgb(95, 95, 230)';
      ctx.lineWidth = 4;
      for (let d = -w; d < w * 2; d += 44) {
        ctx.beginPath();
        ctx.moveTo(d, 0); ctx.lineTo(d + h, h); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(d, h); ctx.lineTo(d + h, 0); ctx.stroke();
      }

      // Tufted Center Stud Relief
      for (let py = 22; py < h; py += 44) {
        for (let px = 22; px < w; px += 44) {
          const tGrad = ctx.createRadialGradient(px, py, 1, px, py, 6);
          tGrad.addColorStop(0, 'rgb(160, 160, 255)');
          tGrad.addColorStop(1, 'rgb(80, 80, 220)');
          ctx.fillStyle = tGrad;
          ctx.beginPath();
          ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

    } else if (mountType === 'red_flyer') {
      // RED FLYER: Layered overlapping flight feather vanes & aerodynamic quill ridges
      for (let row = 0; row < 12; row++) {
        const fy = row * 44;
        for (let col = 0; col < 14; col++) {
          const fx = col * 42 + (row % 2 === 0 ? 0 : 21);

          // Feather blade normal slope
          const fGrad = ctx.createLinearGradient(fx - 16, fy, fx + 16, fy + 48);
          fGrad.addColorStop(0, 'rgb(75, 155, 245)');
          fGrad.addColorStop(0.5, 'rgb(128, 128, 255)');
          fGrad.addColorStop(1, 'rgb(175, 95, 245)');
          ctx.fillStyle = fGrad;

          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.bezierCurveTo(fx - 18, fy + 24, fx - 14, fy + 48, fx, fy + 52);
          ctx.bezierCurveTo(fx + 14, fy + 48, fx + 18, fy + 24, fx, fy);
          ctx.closePath();
          ctx.fill();

          // Central quill ridge normal
          ctx.strokeStyle = 'rgb(170, 170, 255)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(fx, fy + 4);
          ctx.lineTo(fx, fy + 46);
          ctx.stroke();
        }
      }

    } else if (mountType === 'golden_lion') {
      // GOLDEN LION: Volumetric swirling flame mane curls & muscular flank definition
      ctx.lineWidth = 6;
      for (let y = 30; y < h; y += 46) {
        for (let x = 30; x < w; x += 55) {
          // Flame curl outer normal ridge
          ctx.strokeStyle = 'rgb(70, 160, 245)';
          ctx.beginPath();
          ctx.arc(x, y, 22, 0.2, Math.PI * 1.6);
          ctx.stroke();

          // Flame curl inner counter-slope
          ctx.strokeStyle = 'rgb(180, 90, 245)';
          ctx.beginPath();
          ctx.arc(x + 12, y + 8, 12, 0.4, Math.PI * 1.8);
          ctx.stroke();
        }
      }

      // Royal Solar Medallion Raised Relief
      const cx = w * 0.74;
      const cy = h * 0.36;
      const sGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 36);
      sGrad.addColorStop(0, 'rgb(170, 170, 255)');
      sGrad.addColorStop(0.7, 'rgb(128, 128, 255)');
      sGrad.addColorStop(1, 'rgb(80, 80, 220)');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, Math.PI * 2);
      ctx.fill();

    } else if (mountType === 'frost_dragon') {
      // FROST DRAGON: Sharp crystalline triangular facet slopes & jagged spine bevels
      const fSize = 48;
      for (let y = 0; y < h + fSize; y += fSize) {
        for (let x = 0; x < w + fSize; x += fSize) {
          // Top-Left Facet (Facing -X, -Y -> light normal)
          ctx.fillStyle = 'rgb(80, 150, 245)';
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + fSize, y);
          ctx.lineTo(x, y + fSize);
          ctx.closePath();
          ctx.fill();

          // Bottom-Right Facet (Facing +X, +Y -> shadow normal)
          ctx.fillStyle = 'rgb(170, 95, 245)';
          ctx.beginPath();
          ctx.moveTo(x + fSize, y);
          ctx.lineTo(x + fSize, y + fSize);
          ctx.lineTo(x, y + fSize);
          ctx.closePath();
          ctx.fill();

          // Razor crystal edge
          ctx.strokeStyle = 'rgb(200, 200, 255)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x + fSize, y);
          ctx.lineTo(x, y + fSize);
          ctx.stroke();
        }
      }

    } else if (mountType === 'shadow_panther') {
      // SHADOW PANTHER: Carbon weave micro-texture & angled stealth armor plate bevels
      // Carbon weave micro-indentations
      for (let y = 0; y < h; y += 12) {
        for (let x = 0; x < w; x += 12) {
          if ((x / 12 + y / 12) % 2 === 0) {
            ctx.fillStyle = 'rgb(115, 115, 245)';
            ctx.fillRect(x, y, 6, 6);
          }
        }
      }

      // Cyber panel seams with strong normal bevel
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgb(80, 80, 225)';
      ctx.beginPath();
      ctx.moveTo(40, 80); ctx.lineTo(180, 80); ctx.lineTo(240, 160); ctx.lineTo(380, 160);
      ctx.moveTo(60, 220); ctx.lineTo(160, 220); ctx.lineTo(220, 320); ctx.lineTo(360, 320);
      ctx.stroke();

      ctx.strokeStyle = 'rgb(180, 180, 255)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(42, 82); ctx.lineTo(182, 82); ctx.lineTo(242, 162); ctx.lineTo(382, 162);
      ctx.stroke();

    } else {
      // PLASMA MECH: CNC-milled titanium panel bevels, recessed screw holes, cooling louvers
      ctx.strokeStyle = 'rgb(75, 75, 220)';
      ctx.lineWidth = 8;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.strokeRect(60, 150, w - 120, h - 210);

      // Inner highlight bevel
      ctx.strokeStyle = 'rgb(185, 185, 255)';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, w - 48, h - 48);

      // Recessed Hex-Socket Screw Divots
      const screws = [
        [36, 36], [w - 36, 36], [36, h - 36], [w - 36, h - 36],
        [76, 166], [w - 76, 166], [76, h - 76], [w - 76, h - 76],
      ];
      for (const [sx, sy] of screws) {
        ctx.fillStyle = 'rgb(70, 70, 200)';
        ctx.beginPath();
        ctx.arc(sx, sy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgb(175, 175, 255)';
        ctx.beginPath();
        ctx.arc(sx - 2, sy - 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cooling air vent louvers
      for (let ly = 190; ly < 310; ly += 16) {
        ctx.fillStyle = 'rgb(80, 80, 215)';
        ctx.fillRect(90, ly, w - 180, 7);
        ctx.fillStyle = 'rgb(180, 180, 255)';
        ctx.fillRect(90, ly + 7, w - 180, 3);
      }
    }
  });
}

/**
 * 15. AOBA Biomechanical Raptor 3-Leaf Emblem Decal Texture
 * Matches the electric-blue triple-leaf crest on AOBA's white ceramic thigh plates.
 */
export function getAobaLeafEmblemTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_aoba_leaf_emblem_v2', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    const drawLeaf = (
      baseX: number,
      baseY: number,
      tipX: number,
      tipY: number,
      width: number,
      c1Offset: number,
      c2Offset: number
    ) => {
      const dx = tipX - baseX;
      const dy = tipY - baseY;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const grad = ctx.createLinearGradient(baseX, baseY, tipX, tipY);
      grad.addColorStop(0, '#08328c');
      grad.addColorStop(0.55, '#0f52d6');
      grad.addColorStop(1, '#1d8cf8');

      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(
        baseX + dx * 0.42 + nx * (width + c1Offset),
        baseY + dy * 0.42 + ny * (width + c1Offset),
        tipX,
        tipY
      );
      ctx.quadraticCurveTo(
        baseX + dx * 0.42 - nx * (width - c2Offset),
        baseY + dy * 0.42 - ny * (width - c2Offset),
        baseX,
        baseY
      );
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = '#06205c';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Subtle central vein notch
      ctx.strokeStyle = '#60d0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(baseX + dx * 0.14, baseY + dy * 0.14);
      ctx.lineTo(baseX + dx * 0.68, baseY + dy * 0.68);
      ctx.stroke();
    };

    // Central main upright blade-leaf
    drawLeaf(w * 0.50, h * 0.85, w * 0.50, h * 0.10, 30, 0, 0);
    // Left angled leaf
    drawLeaf(w * 0.47, h * 0.78, w * 0.17, h * 0.34, 22, 6, -4);
    // Right angled leaf
    drawLeaf(w * 0.53, h * 0.78, w * 0.83, h * 0.34, 22, -4, 6);

    // Tapered stem base
    ctx.beginPath();
    ctx.moveTo(w * 0.45, h * 0.78);
    ctx.lineTo(w * 0.50, h * 0.94);
    ctx.lineTo(w * 0.55, h * 0.78);
    ctx.closePath();
    ctx.fillStyle = '#08328c';
    ctx.fill();
  });
}

/**
 * 16. PAKUPAKU Armored Turtle Hex-Shell Emblem Decal Texture
 * Glowing lime-green hexagonal scute emblem embedded in Pakupaku's headrest medallion.
 */
export function getPakupakuShellEmblemTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_pakupaku_shell_emblem_v1', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;

    // Dark recessed circular disc background
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.44, 0, Math.PI * 2);
    ctx.fillStyle = '#091512';
    ctx.fill();

    ctx.lineWidth = 10;
    ctx.strokeStyle = '#65f522';
    ctx.stroke();

    const drawHex = (hx: number, hy: number, r: number, fill: string) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const px = hx + Math.cos(a) * r;
        const py = hy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    // Central glowing lime scute hexagon
    drawHex(cx, cy, 34, '#76ff03');

    // Surrounding 6 smaller lime-green armor scutes
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const sx = cx + Math.cos(a) * 62;
      const sy = cy + Math.sin(a) * 62;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ka = (k / 6) * Math.PI * 2 - Math.PI / 2;
        const px = sx + Math.cos(ka) * 20;
        const py = sy + Math.sin(ka) * 20;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#48e016';
      ctx.fill();
    }
  });
}

/**
 * 17. MOGUMOGU Mole Flank Mountain-Crag Emblem Decal Texture
 * Crisp dark-charcoal geometric fractured peak emblem printed on Mogumogu's white side flank armor shields.
 */
export function getMogumoguEmblemTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_mogumogu_emblem_v2', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#11141c';

    // Main central jagged mountain peak
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h * 0.80);
    ctx.lineTo(w * 0.44, h * 0.18);
    ctx.lineTo(w * 0.54, h * 0.38);
    ctx.lineTo(w * 0.66, h * 0.28);
    ctx.lineTo(w * 0.90, h * 0.80);
    ctx.closePath();
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = '#05070a';
    ctx.stroke();

    // Diagonal rock-fracture lightning slash across the peaks (transparent cutout)
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(w * 0.28, h * 0.78);
    ctx.lineTo(w * 0.56, h * 0.44);
    ctx.lineTo(w * 0.47, h * 0.44);
    ctx.lineTo(w * 0.64, h * 0.22);
    ctx.lineTo(w * 0.71, h * 0.27);
    ctx.lineTo(w * 0.55, h * 0.50);
    ctx.lineTo(w * 0.65, h * 0.50);
    ctx.lineTo(w * 0.36, h * 0.81);
    ctx.closePath();
    ctx.fill();

    // Secondary horizontal base crag notch
    ctx.beginPath();
    ctx.moveTo(w * 0.43, h * 0.69);
    ctx.lineTo(w * 0.76, h * 0.58);
    ctx.lineTo(w * 0.80, h * 0.64);
    ctx.lineTo(w * 0.46, h * 0.75);
    ctx.closePath();
    ctx.fill();

    ctx.globalCompositeOperation = 'source-over';
  });
}

/**
 * 18. BAZOOKA Mechanical Toad Headrest Frog-Face Emblem Texture
 * Crisp glowing neon-magenta frog silhouette icon mounted on Bazooka's seat headrest panel.
 */
export function getBazookaEmblemTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_bazooka_frog_emblem_v1', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Subtle dark backing pad
    ctx.fillStyle = '#0d0914';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.56;

    // Soft outer magenta aura glow
    const glow = ctx.createRadialGradient(cx, cy - 8, 12, cx, cy, w * 0.45);
    glow.addColorStop(0, 'rgba(232, 121, 249, 0.36)');
    glow.addColorStop(0.65, 'rgba(192, 38, 211, 0.14)');
    glow.addColorStop(1, 'rgba(192, 38, 211, 0.0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Frog head silhouette path (broad lower cheeks + two bulging upper eye domes)
    ctx.beginPath();
    ctx.moveTo(cx - 80, cy + 8);
    ctx.bezierCurveTo(cx - 88, cy + 44, cx - 50, cy + 56, cx, cy + 56);
    ctx.bezierCurveTo(cx + 50, cy + 56, cx + 88, cy + 44, cx + 80, cy + 8);
    ctx.bezierCurveTo(cx + 76, cy - 12, cx + 64, cy - 22, cx + 62, cy - 28);
    ctx.arc(cx + 42, cy - 34, 24, 0.25, Math.PI * 1.15, true);
    ctx.quadraticCurveTo(cx, cy - 26, cx - 22, cy - 42);
    ctx.arc(cx - 42, cy - 34, 24, -0.15, Math.PI * 0.78, true);
    ctx.bezierCurveTo(cx - 64, cy - 22, cx - 76, cy - 12, cx - 80, cy + 8);
    ctx.closePath();

    ctx.fillStyle = 'rgba(88, 28, 135, 0.45)';
    ctx.fill();

    ctx.lineWidth = 11;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e879f9';
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fdf4ff';
    ctx.stroke();

    // Two glowing eye pupils inside the frog icon
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + sx * 42, cy - 34, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = '#f5d0fe';
      ctx.fill();
    }

    // Wide smiling toad mouth arc
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy + 16);
    ctx.quadraticCurveTo(cx, cy + 32, cx + 42, cy + 16);
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#f0abfc';
    ctx.stroke();
  });
}

/**
 * 19. SOLLEON Solar Lion Headrest Sun Emblem Decal Texture
 * Crisp glowing 8-pointed solar sunburst icon mounted on Solleon's dark headrest panel.
 */
export function getSolleonEmblemTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_solleon_solar_emblem_v1', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Dark recessed steel backing
    ctx.fillStyle = '#0c1018';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;

    // Warm golden solar aura
    const glow = ctx.createRadialGradient(cx, cy, 14, cx, cy, w * 0.46);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.16)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0.0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // 8 sharp radiating solar flame rays around the inner gap ring
    const rays = 8;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 - Math.PI / 2;
      const tipX = cx + Math.cos(a) * 86;
      const tipY = cy + Math.sin(a) * 86;
      const leftA = a - 0.19;
      const rightA = a + 0.19;

      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(leftA) * 50, cy + Math.sin(leftA) * 50);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(cx + Math.cos(rightA) * 50, cy + Math.sin(rightA) * 50);
      ctx.closePath();

      const rayGrad = ctx.createLinearGradient(
        cx + Math.cos(a) * 48,
        cy + Math.sin(a) * 48,
        tipX,
        tipY
      );
      rayGrad.addColorStop(0, '#f59e0b');
      rayGrad.addColorStop(1, '#fef08a');
      ctx.fillStyle = rayGrad;
      ctx.fill();
    }

    // Crisp dark separation halo between sun disc & outer rays
    ctx.beginPath();
    ctx.arc(cx, cy, 43, 0, Math.PI * 2);
    ctx.fillStyle = '#0c1018';
    ctx.fill();

    // Glowing inner golden-yellow sun core orb
    const coreGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
    coreGrad.addColorStop(0, '#fef9c3');
    coreGrad.addColorStop(0.55, '#fde047');
    coreGrad.addColorStop(1, '#f59e0b');
    ctx.beginPath();
    ctx.arc(cx, cy, 33, 0, Math.PI * 2);
    ctx.fillStyle = coreGrad;
    ctx.fill();
  });
}

/**
 * 20. BOREALIS Frost Dragon 6-Branch Geometric Snowflake Emblem Texture
 * Crisp glowing icy-cyan snowflake emblem for Borealis's seat headrest panel & chest Glacial Core.
 */
export function getBorealisSnowflakeEmblemTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_borealis_snowflake_v1', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Deep icy-navy backing pad
    ctx.fillStyle = '#07152f';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;

    // Radiant cyan-blue frost aura
    const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.46);
    aura.addColorStop(0, 'rgba(121, 233, 255, 0.52)');
    aura.addColorStop(0.5, 'rgba(0, 223, 255, 0.22)');
    aura.addColorStop(1, 'rgba(0, 140, 229, 0.0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawSnowflakePass = (strokeColor: string, mainWidth: number, branchWidth: number) => {
      ctx.strokeStyle = strokeColor;
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);

        // Main radial crystal spine
        ctx.lineWidth = mainWidth;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -86);
        ctx.stroke();

        // Outer V-chevron
        ctx.lineWidth = branchWidth;
        ctx.beginPath();
        ctx.moveTo(-22, -70);
        ctx.lineTo(0, -50);
        ctx.lineTo(22, -70);
        ctx.stroke();

        // Mid V-chevron
        ctx.beginPath();
        ctx.moveTo(-16, -46);
        ctx.lineTo(0, -28);
        ctx.lineTo(16, -46);
        ctx.stroke();

        ctx.restore();
      }

      // Inner hexagonal crystal ring
      ctx.lineWidth = branchWidth;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        const px = Math.cos(a) * 20;
        const py = Math.sin(a) * 20;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    };

    // Outer cyan glow pass + crisp ice-white core pass
    drawSnowflakePass('#00dfff', 14, 10);
    drawSnowflakePass('#e9ffff', 6.5, 4.5);

    // Bright center hexagonal/circular core jewel
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    ctx.restore();
  });
}

/**
 * 21. BOREALIS Glacial Dragon Translucent Wing Membrane Texture
 * Luminous icy-blue gradient with crystalline fracture veins and frosted edge highlights.
 */
export function getBorealisWingMembraneTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_borealis_wing_v2', 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Rich glacial blue-to-cyan gradient (deep sapphire near ribs, vibrant icy cyan toward scalloped tips)
    const grad = ctx.createLinearGradient(0, 0, w * 0.95, h * 0.92);
    grad.addColorStop(0.0, '#073c8a');
    grad.addColorStop(0.32, '#0a70cf');
    grad.addColorStop(0.68, '#00b4f5');
    grad.addColorStop(1.0, '#5ce6ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Radial cyan energy blooms along rib channels
    const bloomCoords = [
      [w * 0.25, h * 0.22, w * 0.45],
      [w * 0.65, h * 0.48, w * 0.42],
      [w * 0.42, h * 0.78, w * 0.36],
    ];
    for (const [bx, by, br] of bloomCoords) {
      const rg = ctx.createRadialGradient(bx, by, 10, bx, by, br);
      rg.addColorStop(0, 'rgba(121, 233, 255, 0.44)');
      rg.addColorStop(0.6, 'rgba(0, 196, 255, 0.20)');
      rg.addColorStop(1, 'rgba(0, 110, 210, 0.0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }

    // Crisp crystalline ice fracture veins across membrane
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const veins: Array<Array<[number, number]>> = [
      [[0.08, 0.12], [0.22, 0.18], [0.38, 0.15], [0.56, 0.26], [0.76, 0.21], [0.92, 0.30]],
      [[0.12, 0.26], [0.29, 0.34], [0.47, 0.30], [0.64, 0.42], [0.85, 0.47]],
      [[0.18, 0.42], [0.35, 0.50], [0.52, 0.46], [0.70, 0.60], [0.88, 0.68]],
      [[0.14, 0.58], [0.28, 0.67], [0.45, 0.63], [0.62, 0.77], [0.78, 0.86]],
      [[0.10, 0.74], [0.24, 0.82], [0.40, 0.79], [0.55, 0.90]],
      [[0.22, 0.18], [0.29, 0.34], [0.35, 0.50], [0.28, 0.67], [0.24, 0.82]],
      [[0.47, 0.30], [0.52, 0.46], [0.45, 0.63], [0.40, 0.79]],
      [[0.56, 0.26], [0.64, 0.42], [0.70, 0.60], [0.62, 0.77]],
      [[0.76, 0.21], [0.72, 0.36], [0.85, 0.47], [0.80, 0.62]],
    ];

    for (const poly of veins) {
      ctx.beginPath();
      poly.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px * w, py * h);
        else ctx.lineTo(px * w, py * h);
      });
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(100, 225, 255, 0.52)';
      ctx.stroke();

      ctx.lineWidth = 1.9;
      ctx.strokeStyle = 'rgba(224, 252, 255, 0.88)';
      ctx.stroke();
    }

    // Subtle frosted rim highlight near U/V = 1 scalloped edge region
    const edgeRim = ctx.createLinearGradient(0, h * 0.70, 0, h);
    edgeRim.addColorStop(0, 'rgba(180, 248, 255, 0.0)');
    edgeRim.addColorStop(1, 'rgba(220, 252, 255, 0.44)');
    ctx.fillStyle = edgeRim;
    ctx.fillRect(0, h * 0.70, w, h * 0.30);
  });
}

/**
 * 22. UMBRA Shadow Panther Glowing Neon Feline Head Emblem Texture
 * Crisp glowing violet-magenta angular panther silhouette matching the reference backrest emblem.
 */
export function getUmbraPantherEmblemTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_umbra_panther_emblem_v1', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);

    // Deep obsidian-graphite headrest backing
    ctx.fillStyle = '#0e0c18';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.52;

    // Soft electric violet radial aura
    const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, w * 0.46);
    aura.addColorStop(0, 'rgba(232, 65, 255, 0.48)');
    aura.addColorStop(0.5, 'rgba(169, 44, 255, 0.20)');
    aura.addColorStop(1, 'rgba(80, 12, 130, 0.0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawPantherOutline = () => {
      ctx.beginPath();
      // Left ear tip -> brow -> right ear tip -> right cheek -> chin -> left cheek -> close
      ctx.moveTo(-58, -74);
      ctx.lineTo(-18, -48);
      ctx.lineTo(18, -48);
      ctx.lineTo(58, -74);
      ctx.lineTo(66, -12);
      ctx.lineTo(74, 14);
      ctx.lineTo(44, 52);
      ctx.lineTo(18, 66);
      ctx.lineTo(-18, 66);
      ctx.lineTo(-44, 52);
      ctx.lineTo(-74, 14);
      ctx.lineTo(-66, -12);
      ctx.closePath();
    };

    // Subtle dark violet fill inside emblem contour
    drawPantherOutline();
    ctx.fillStyle = 'rgba(130, 24, 196, 0.24)';
    ctx.fill();

    // Outer magenta glow pass
    drawPantherOutline();
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(227, 41, 255, 0.65)';
    ctx.stroke();

    // Crisp neon lilac-white core rim
    drawPantherOutline();
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = '#fbcfe8';
    ctx.stroke();

    // Minimalist glowing slanted eye slits inside panther emblem
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 14, 2);
      ctx.lineTo(s * 40, -10);
      ctx.lineTo(s * 34, 8);
      ctx.closePath();
      ctx.fillStyle = '#f5a3ff';
      ctx.fill();
    }

    ctx.restore();
  });
}

export function getPakupakuScuteSurfaceTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_pakupaku_scute_v1', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e8f5e9';
    ctx.fillRect(0, 0, w, h);

    // Subtle olive-moss ambient gradient and brushed composite grain
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#f4fbf4');
    grad.addColorStop(0.5, '#dcefdc');
    grad.addColorStop(1, '#c8e4c8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Hexagonal scute bevel seams & micro battle scuffs
    ctx.strokeStyle = 'rgba(20, 48, 28, 0.24)';
    ctx.lineWidth = 3;
    const step = 64;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        ctx.strokeRect(x + 6, y + 6, step - 12, step - 12);
        // Chamfer highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 8, y + 8, step - 16, step - 16);
        ctx.strokeStyle = 'rgba(20, 48, 28, 0.24)';
        ctx.lineWidth = 3;

        // Hex rivets in corners
        ctx.fillStyle = 'rgba(22, 42, 26, 0.36)';
        for (const [rx, ry] of [[x + 13, y + 13], [x + step - 13, y + 13], [x + 13, y + step - 13], [x + step - 13, y + step - 13]]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Subtle battle scratches
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.4;
    const scratches = [
      [34, 42, 68, 56], [148, 26, 174, 44], [88, 170, 122, 158], [194, 198, 224, 184],
    ];
    for (const [x1, y1, x2, y2] of scratches) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  });
}

export function getBazookaToadSkinTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_bazooka_toad_skin_v1', 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#eef7dc');
    grad.addColorStop(0.55, '#dcedc2');
    grad.addColorStop(1, '#c5de9e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Organic amphibian mottled freckles & pore clusters (no mechanical grid)
    let seed = 413;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 90; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 3 + rand() * 11;
      ctx.fillStyle = rand() > 0.35 ? 'rgba(64, 102, 20, 0.14)' : 'rgba(232, 248, 178, 0.24)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.72 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle toad wart bumps with upper-left rim highlight + lower shadow
    for (let i = 0; i < 36; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 2.2 + rand() * 4.5;
      ctx.fillStyle = 'rgba(48, 78, 14, 0.18)';
      ctx.beginPath();
      ctx.arc(x + 1, y + 1.2, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(244, 255, 205, 0.26)';
      ctx.beginPath();
      ctx.arc(x - 0.8, y - 0.8, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getBazookaBellyTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_bazooka_belly_v1', 256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#fcf8ea');
    grad.addColorStop(0.6, '#efe6cf');
    grad.addColorStop(1, '#dfd2b5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    let seed = 919;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Organic throat bumps and creamy mottled skin patches
    for (let i = 0; i < 65; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 4 + rand() * 10;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(176, 152, 114, 0.14)' : 'rgba(255, 252, 240, 0.30)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.8, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 28; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 2 + rand() * 4;
      ctx.fillStyle = 'rgba(155, 134, 98, 0.22)';
      ctx.beginPath();
      ctx.arc(x + 1, y + 1, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 242, 0.36)';
      ctx.beginPath();
      ctx.arc(x - 0.6, y - 0.6, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getMogumoguFurTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_mogumogu_fur_v1', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#323442';
    ctx.fillRect(0, 0, w, h);

    // Subtle velvety dark mole fur sheen + directional hair micro-strokes
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, 18, w * 0.5, h * 0.5, w * 0.65);
    grad.addColorStop(0, 'rgba(92, 96, 122, 0.30)');
    grad.addColorStop(1, 'rgba(18, 20, 28, 0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    let seed = 733;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 320; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const len = 6 + rand() * 10;
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(98, 102, 126, 0.22)' : 'rgba(14, 15, 22, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 3, y + len);
      ctx.stroke();
    }
  });
}

export function getUmbraCarbonTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_umbra_carbon_v1', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1b1d2b';
    ctx.fillRect(0, 0, w, h);

    // Fine carbon-fiber twill weave pattern
    const cell = 16;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        const shift = ((x / cell + y / cell) % 2) === 0;
        ctx.fillStyle = shift ? 'rgba(42, 46, 68, 0.48)' : 'rgba(15, 16, 26, 0.55)';
        ctx.fillRect(x, y, cell, cell * 0.5);
        ctx.fillStyle = shift ? 'rgba(20, 22, 34, 0.50)' : 'rgba(52, 56, 82, 0.42)';
        ctx.fillRect(x, y + cell * 0.5, cell, cell * 0.5);
      }
    }

    // Crisp dark armor panel dividers with violet-tinted specular edges
    ctx.strokeStyle = 'rgba(8, 9, 16, 0.52)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h);
    ctx.stroke();
  });
}

export function getSolleonSolarGradientTexture(): THREE.CanvasTexture {
  return createCachedTexture('mount_solleon_solar_grad_v1', 256, 256, (ctx, w, h) => {
    // Rich molten orange base -> vibrant solar amber -> luminous gold tips (saturated under ACES)
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0.0, '#b43403');
    grad.addColorStop(0.28, '#ea580c');
    grad.addColorStop(0.62, '#f59e0b');
    grad.addColorStop(0.90, '#facc15');
    grad.addColorStop(1.0, '#fef08a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle longitudinal solar energy striations
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 3;
    for (let x = 16; x < w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.quadraticCurveTo(x + 8, h * 0.5, x, 0);
      ctx.stroke();
    }
  });
}
