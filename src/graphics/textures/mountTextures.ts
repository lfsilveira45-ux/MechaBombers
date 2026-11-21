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
