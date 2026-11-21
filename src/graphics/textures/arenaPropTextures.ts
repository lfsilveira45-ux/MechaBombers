import * as THREE from 'three';
import {
  ProceduralPBRMaps,
  makeTexRng,
  createCachedTexture,
  createCachedLinearTexture,
  createCachedNormalTexture,
  drawGeometricSnowflake,
} from './textureCache';

function getThemePalette(theme: string) {
  let base = '#62738a';
  let dark = '#263244';
  let light = '#9eb0c4';
  let emblemColor = '#e3ebf5';

  if (theme === 'lava') {
    base = '#4c3b32';
    dark = '#1a1412';
    light = '#876b56';
    emblemColor = '#ffb52e';
  } else if (theme === 'factory') {
    base = '#182436';
    dark = '#080e18';
    light = '#3e526d';
    emblemColor = '#38e8ff';
  } else if (theme === 'desert') {
    base = '#d6c1a2';
    dark = '#826a4b';
    light = '#efe3cf';
    emblemColor = '#f5b82e';
  } else if (theme === 'cyberpunk') {
    base = '#1e1b4b';
    dark = '#0f172a';
    light = '#4338ca';
    emblemColor = '#06b6d4';
  } else if (theme === 'ice_castle') {
    base = '#1a68a8';
    dark = '#0b325c';
    light = '#7be0ff';
    emblemColor = '#ecfeff';
  } else if (theme === 'space_station') {
    base = '#1f2937';
    dark = '#111827';
    light = '#4b5563';
    emblemColor = '#a855f7';
  } else if (theme === 'toxic_sewer') {
    base = '#1a2e05';
    dark = '#052e16';
    light = '#4d7c0f';
    emblemColor = '#a3e635';
  } else if (theme === 'candy_park') {
    base = '#881337';
    dark = '#4c0519';
    light = '#e11d48';
    emblemColor = '#fbbf24';
  } else if (theme === 'haunted_graveyard') {
    base = '#2e3846';
    dark = '#141a22';
    light = '#526174';
    emblemColor = '#fbbf24';
  } else if (theme === 'test_room') {
    base = '#e2e8f0';
    dark = '#94a3b8';
    light = '#ffffff';
    emblemColor = '#38bdf8';
  }

  return { base, dark, light, emblemColor };
}

/**
 * 2. Carved Stone Indestructible Pillar Texture (512px)
 */
export function getPillarTexture(theme: string): THREE.CanvasTexture {
  const key =
    theme === 'cyberpunk'
      ? 'pillar_v4_cyberpunk'
      : theme === 'ice_castle'
      ? 'pillar_v4_ice_castle'
      : theme === 'haunted_graveyard'
      ? 'pillar_v4_haunted_graveyard'
      : theme === 'toxic_sewer'
      ? 'pillar_v4_toxic_sewer'
      : theme === 'candy_park'
      ? 'pillar_v4_candy_park'
      : `pillar_v3_${theme}`;
  return createCachedTexture(key, 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(700 + theme.length * 31);

    if (theme === 'ice_castle') {
      // Sculpted glacial ice & Nordic stone block with crystalline bevels + radiant snowflake crest
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#72dbff');
      grad.addColorStop(0.28, '#2889cc');
      grad.addColorStop(0.75, '#135791');
      grad.addColorStop(1, '#09315c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle crystalline ice grain
      for (let i = 0; i < 550; i++) {
        ctx.fillStyle = rng() > 0.45 ? 'rgba(224,249,255,0.10)' : 'rgba(6,28,58,0.16)';
        ctx.fillRect(rng() * w, rng() * h, 4, 2.5);
      }

      // Frosted carved bevel frame
      ctx.strokeStyle = '#0a335e';
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, w - 18, h - 18);

      // Luminous icy top-left specular bevel highlight
      ctx.fillStyle = '#c4f4ff';
      ctx.fillRect(18, 18, w - 36, 12);
      ctx.fillRect(18, 18, 12, h - 36);

      // Inner carved ice border
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5;
      ctx.strokeRect(46, 46, w - 92, h - 92);

      // Subtle ice fractures
      ctx.strokeStyle = 'rgba(224, 249, 255, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(64, 90);
      ctx.lineTo(148, 154);
      ctx.moveTo(432, 396);
      ctx.lineTo(356, 338);
      ctx.stroke();

      // Radiant icy center glow + crisp geometric 6-pointed snowflake emblem
      const cx = w / 2;
      const cy = h / 2;
      const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, 128);
      halo.addColorStop(0, 'rgba(224, 252, 255, 0.72)');
      halo.addColorStop(0.5, 'rgba(56, 210, 255, 0.36)');
      halo.addColorStop(1, 'rgba(12, 74, 110, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 128, 0, Math.PI * 2);
      ctx.fill();

      drawGeometricSnowflake(ctx, cx, cy, 112, '#0b3866', 14);
      drawGeometricSnowflake(ctx, cx, cy, 108, '#ecfeff', 8.5);
      return;
    }

    if (theme === 'cyberpunk') {
      // Sleek dark gunmetal-navy metallic cube with chamfered bevels & crisp circular cyan LED center emitter
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#2a364f');
      grad.addColorStop(0.25, '#171f30');
      grad.addColorStop(0.80, '#101624');
      grad.addColorStop(1, '#090d16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(148,163,184,0.06)' : 'rgba(2,6,14,0.22)';
        ctx.fillRect(rng() * w, rng() * h, 4, 2);
      }

      // Outer chamfer armor frame
      ctx.strokeStyle = '#070a12';
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, w - 18, h - 18);

      // Top-left metallic specular highlight bevel
      ctx.fillStyle = '#3b4c6e';
      ctx.fillRect(18, 18, w - 36, 10);
      ctx.fillRect(18, 18, 10, h - 36);

      // Subtle inner recessed plate border
      ctx.strokeStyle = '#0a0f1c';
      ctx.lineWidth = 6;
      ctx.strokeRect(58, 58, w - 116, h - 116);

      // Corner machined bolts
      for (const [rx, ry] of [
        [42, 42],
        [w - 42, 42],
        [42, h - 42],
        [w - 42, h - 42],
      ]) {
        ctx.fillStyle = '#060a12';
        ctx.beginPath();
        ctx.arc(rx, ry, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Center recessed emitter socket + bright cyan LED dot
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillStyle = '#050811';
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.stroke();

      const ledGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
      ledGrad.addColorStop(0, '#ecfeff');
      ledGrad.addColorStop(0.55, '#22e6ff');
      ledGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = ledGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (theme === 'haunted_graveyard') {
      // Dark weathered deep-purple slate cube with subtle bevel frame & small glowing warm-amber center dot (Image 1)
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#4a3d72');
      grad.addColorStop(0.28, '#322952');
      grad.addColorStop(0.78, '#231c3d');
      grad.addColorStop(1, '#151026');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle weathered granite pitting
      for (let i = 0; i < 650; i++) {
        ctx.fillStyle = rng() > 0.45 ? 'rgba(186, 174, 230, 0.08)' : 'rgba(10, 8, 20, 0.24)';
        ctx.fillRect(rng() * w, rng() * h, 4, 3);
      }

      // Outer carved stone seam & bevel highlight
      ctx.strokeStyle = '#120e21';
      ctx.lineWidth = 16;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      ctx.fillStyle = '#5c4e8a';
      ctx.fillRect(16, 16, w - 32, 10);
      ctx.fillRect(16, 16, 10, h - 32);

      // Recessed inner frame
      ctx.strokeStyle = '#1b1530';
      ctx.lineWidth = 6;
      ctx.strokeRect(48, 48, w - 96, h - 96);

      // Subtle stone hairline fracture
      ctx.strokeStyle = 'rgba(15, 11, 28, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(76, 94);
      ctx.lineTo(148, 152);
      ctx.moveTo(418, 390);
      ctx.lineTo(352, 342);
      ctx.stroke();

      // Small luminous pale-gold / cream center dot matching Reference Image 1
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillStyle = '#110d1f';
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();

      const dotHalo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40);
      dotHalo.addColorStop(0, '#fffbeb');
      dotHalo.addColorStop(0.42, '#fde68a');
      dotHalo.addColorStop(0.75, 'rgba(245, 158, 11, 0.45)');
      dotHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dotHalo;
      ctx.beginPath();
      ctx.arc(cx, cy, 40, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (theme === 'toxic_sewer') {
      // Sleek dark metallic containment cube with chamfered steel frame & glowing lime-green center indicator dot
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#27342c');
      grad.addColorStop(0.28, '#17201b');
      grad.addColorStop(0.80, '#101713');
      grad.addColorStop(1, '#090d0b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 550; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(134, 239, 172, 0.05)' : 'rgba(2, 6, 4, 0.24)';
        ctx.fillRect(rng() * w, rng() * h, 4, 2);
      }

      // Outer steel bevel frame
      ctx.strokeStyle = '#070a08';
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, w - 18, h - 18);

      // Specular top-left chamfer catchlight
      ctx.fillStyle = '#384b40';
      ctx.fillRect(18, 18, w - 36, 10);
      ctx.fillRect(18, 18, 10, h - 36);

      // Inner recessed containment plate border
      ctx.strokeStyle = '#0b120e';
      ctx.lineWidth = 6;
      ctx.strokeRect(56, 56, w - 112, h - 112);

      // Corner machined bolts
      for (const [rx, ry] of [[42, 42], [w - 42, 42], [42, h - 42], [w - 42, h - 42]]) {
        ctx.fillStyle = '#050806';
        ctx.beginPath();
        ctx.arc(rx, ry, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4b6355';
        ctx.beginPath();
        ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Central recessed socket + luminous radioactive lime-green LED indicator dot
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillStyle = '#050907';
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2e4236';
      ctx.lineWidth = 4;
      ctx.stroke();

      const ledGrad = ctx.createRadialGradient(cx, cy, 3, cx, cy, 30);
      ledGrad.addColorStop(0, '#f7fee7');
      ledGrad.addColorStop(0.45, '#a3e635');
      ledGrad.addColorStop(0.85, '#22c55e');
      ledGrad.addColorStop(1, '#14532d');
      ctx.fillStyle = ledGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (theme === 'candy_park') {
      // Glossy cherry-red hard candy cube with chamfered highlight & glowing yellow candy center dot (Image 1)
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#fb7185');
      grad.addColorStop(0.22, '#e11d48');
      grad.addColorStop(0.75, '#be123c');
      grad.addColorStop(1, '#881337');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Smooth outer cherry bevel frame
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);

      // Glossy top-left sugar catchlight bevel
      ctx.fillStyle = 'rgba(255, 228, 236, 0.52)';
      ctx.fillRect(16, 16, w - 32, 11);
      ctx.fillRect(16, 16, 11, h - 32);

      // Subtle inner recessed candy panel seam
      ctx.strokeStyle = 'rgba(136, 19, 55, 0.45)';
      ctx.lineWidth = 5;
      ctx.strokeRect(48, 48, w - 96, h - 96);

      // Center bright yellow circular candy dot
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillStyle = 'rgba(127, 29, 29, 0.55)';
      ctx.beginPath();
      ctx.arc(cx, cy + 3, 38, 0, Math.PI * 2);
      ctx.fill();

      const dotGrad = ctx.createRadialGradient(cx - 5, cy - 5, 3, cx, cy, 34);
      dotGrad.addColorStop(0, '#fef9c3');
      dotGrad.addColorStop(0.55, '#facc15');
      dotGrad.addColorStop(1, '#ca8a04');
      ctx.fillStyle = dotGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const { base, dark, light, emblemColor } = getThemePalette(theme);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, light);
    grad.addColorStop(0.18, base);
    grad.addColorStop(0.82, base);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle stone/metal micro-grain & granite variation
    for (let i = 0; i < 820; i++) {
      ctx.fillStyle = rng() > 0.45 ? 'rgba(255,255,255,0.08)' : 'rgba(10,18,30,0.20)';
      ctx.fillRect(rng() * w, rng() * h, 3.5, 2.8);
    }

    // Carved outer frame seam + recessed bevel shadow
    ctx.strokeStyle = dark;
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Central horizontal masonry/metal seam
    ctx.fillStyle = dark;
    ctx.fillRect(0, h * 0.482, w, 16);

    // Highlight top-left chamfer bevel
    ctx.fillStyle = light;
    ctx.fillRect(16, 16, w - 32, 11);
    ctx.fillRect(16, 16, 11, h - 32);

    // Subtle bottom-right inner shadow edge for crisp carved depth
    ctx.fillStyle = 'rgba(10, 18, 30, 0.42)';
    ctx.fillRect(16, h - 27, w - 32, 11);
    ctx.fillRect(w - 27, 16, 11, h - 32);

    // Corner rivets / carved brackets
    for (const [rx, ry] of [[38, 38], [w - 38, 38], [38, h - 38], [w - 38, h - 38]]) {
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(rx + 2, ry + 3, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(rx, ry, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Center Carved Medallion with recessed shadow socket
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = 'rgba(10, 18, 30, 0.55)';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = emblemColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = dark;
    ctx.lineWidth = 9;
    ctx.stroke();

    ctx.fillStyle = dark;
    ctx.fillRect(cx - 10, cy - 38, 20, 76);
    ctx.fillRect(cx - 38, cy - 10, 76, 20);
  });
}

/**
 * Cached Pillar PBR Maps (map + normalMap + roughnessMap)
 */
export function getPillarMaps(theme: string): ProceduralPBRMaps {
  const map = getPillarTexture(theme);
  const isIcePillar = theme === 'ice_castle';
  const isGraveyardPillar = theme === 'haunted_graveyard';
  const isToxicPillar = theme === 'toxic_sewer';
  const isCandyPillar = theme === 'candy_park';
  const normalMap = createCachedNormalTexture(
    isIcePillar
      ? 'pillar_ice_norm_v4'
      : isGraveyardPillar
      ? 'pillar_graveyard_norm_v4'
      : isToxicPillar
      ? 'pillar_toxic_norm_v4'
      : isCandyPillar
      ? 'pillar_candy_norm_v4'
      : 'pillar_shared_norm_v2',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#a8a8a8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#202020';
      ctx.lineWidth = 14;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      if (isIcePillar) {
        ctx.strokeStyle = '#484848';
        ctx.lineWidth = 6;
        ctx.strokeRect(46, 46, w - 92, h - 92);
        drawGeometricSnowflake(ctx, w / 2, h / 2, 108, '#f0f0f0', 11);
      } else if (isGraveyardPillar || isToxicPillar || isCandyPillar) {
        ctx.strokeStyle = '#444444';
        ctx.lineWidth = 6;
        ctx.strokeRect(48, 48, w - 96, h - 96);
        ctx.fillStyle = '#303030';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, isToxicPillar ? 40 : isCandyPillar ? 38 : 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8e8e8';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, isToxicPillar ? 26 : isCandyPillar ? 30 : 17, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#282828';
        ctx.fillRect(0, h * 0.485, w, 14);
        for (const [rx, ry] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) {
          ctx.fillStyle = '#ececec';
          ctx.beginPath();
          ctx.arc(rx, ry, 8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#e0e0e0';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#404040';
        ctx.fillRect(w / 2 - 10, h / 2 - 38, 20, 76);
        ctx.fillRect(w / 2 - 38, h / 2 - 10, 76, 20);
      }
    },
    2.4,
    false
  );

  const roughnessMap = createCachedLinearTexture(
    isIcePillar
      ? 'pillar_ice_rough_v4'
      : isGraveyardPillar
      ? 'pillar_graveyard_rough_v4'
      : isToxicPillar
      ? 'pillar_toxic_rough_v4'
      : isCandyPillar
      ? 'pillar_candy_rough_v4'
      : 'pillar_shared_rough_v2',
    256,
    256,
    (ctx, w, h) => {
      if (isIcePillar) {
        ctx.fillStyle = '#424242';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#888888';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        drawGeometricSnowflake(ctx, w / 2, h / 2, 54, '#242424', 5);
      } else if (isGraveyardPillar) {
        ctx.fillStyle = '#a4a4a4';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#282828';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
        ctx.fill();
      } else if (isToxicPillar) {
        ctx.fillStyle = '#606060';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#9c9c9c';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#262626';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
        ctx.fill();
      } else if (isCandyPillar) {
        ctx.fillStyle = '#383838';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#646464';
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = '#202020';
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#848484';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#c8c8c8';
        ctx.fillRect(0, h * 0.48, w, 8);
        ctx.fillStyle = '#383838'; // Glossy emblem core
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 31, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    false
  );

  const emissiveMap =
    theme === 'lava'
      ? createCachedTexture('pillar_lava_emissive_v1', 256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const cx = w / 2;
          const cy = h / 2;
          const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
          glow.addColorStop(0, '#fff4b8');
          glow.addColorStop(0.42, '#ffaa1d');
          glow.addColorStop(0.68, '#ff5200');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 52, 0, Math.PI * 2);
          ctx.fill();
          // Subtle glowing corner pin accents
          for (const [rx, ry] of [
            [19, 19],
            [w - 19, 19],
            [19, h - 19],
            [w - 19, h - 19],
          ]) {
            ctx.fillStyle = '#ff771a';
            ctx.beginPath();
            ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        })
      : theme === 'factory'
      ? createCachedTexture('pillar_factory_emissive_v1', 256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const cx = w / 2;
          const cy = h / 2;
          const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 48);
          glow.addColorStop(0, '#e6fcff');
          glow.addColorStop(0.42, '#22e6ff');
          glow.addColorStop(0.68, '#0284c7');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 48, 0, Math.PI * 2);
          ctx.fill();
          for (const [rx, ry] of [
            [19, 19],
            [w - 19, 19],
            [19, h - 19],
            [w - 19, h - 19],
          ]) {
            ctx.fillStyle = '#0ea5e9';
            ctx.beginPath();
            ctx.arc(rx, ry, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
        })
      : theme === 'cyberpunk'
      ? createCachedTexture('pillar_cyberpunk_emissive_v1', 256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const cx = w / 2;
          const cy = h / 2;
          const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
          glow.addColorStop(0, '#ffffff');
          glow.addColorStop(0.45, '#22e6ff');
          glow.addColorStop(0.76, '#0284c7');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 26, 0, Math.PI * 2);
          ctx.fill();
        })
      : theme === 'ice_castle'
      ? createCachedTexture('pillar_ice_emissive_v4', 256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#041d38';
          ctx.fillRect(0, 0, w, h);
          // Subtle glowing crystalline edge trim
          ctx.strokeStyle = '#1d9bf0';
          ctx.lineWidth = 4;
          ctx.strokeRect(12, 12, w - 24, h - 24);
          // Soft radial cyan glow + luminous white-cyan snowflake crest
          const glow = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, 68);
          glow.addColorStop(0, '#9bf0ff');
          glow.addColorStop(0.45, '#1ebeff');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, 68, 0, Math.PI * 2);
          ctx.fill();
          drawGeometricSnowflake(ctx, w / 2, h / 2, 54, '#ffffff', 4.5);
        })
      : theme === 'haunted_graveyard'
      ? createCachedTexture('pillar_graveyard_emissive_v1', 256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const cx = w / 2;
          const cy = h / 2;
          const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
          glow.addColorStop(0, '#fffbeb');
          glow.addColorStop(0.45, '#fde68a');
          glow.addColorStop(0.8, '#f59e0b');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.fill();
        })
      : theme === 'toxic_sewer'
      ? createCachedTexture('pillar_toxic_emissive_v4', 256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const cx = w / 2;
          const cy = h / 2;
          const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 24);
          glow.addColorStop(0, '#f7fee7');
          glow.addColorStop(0.42, '#a3e635');
          glow.addColorStop(0.76, '#22c55e');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 24, 0, Math.PI * 2);
          ctx.fill();
        })
      : theme === 'candy_park'
      ? createCachedTexture('pillar_candy_emissive_v4', 256, 256, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const cx = w / 2;
          const cy = h / 2;
          const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 20);
          glow.addColorStop(0, '#fef9c3');
          glow.addColorStop(0.5, '#facc15');
          glow.addColorStop(0.82, '#eab308');
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, 20, 0, Math.PI * 2);
          ctx.fill();
        })
      : undefined;

  return { map, normalMap, roughnessMap, emissiveMap };
}

/**
 * 3. Soft Destructible Block Texture: Authentic Masonry Brick Cubes (512px deterministic)
 */
export function getSoftBlockTexture(theme: string): THREE.CanvasTexture {
  const key =
    theme === 'haunted_graveyard'
      ? 'soft_block_gray_bricks_v3_haunted_graveyard'
      : `soft_block_gray_bricks_v2_${theme}`;
  return createCachedTexture(key, 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(303 + theme.length * 41);

    let mortarColor = '#182230';
    let brickBase = '#5b6c82';
    let brickLight = '#96a8be';
    let brickDark = '#2d3b4e';
    let accentTint = 'rgba(104, 184, 38, 0.14)';

    if (theme === 'lava') {
      mortarColor = '#120804';
      brickBase = '#45342b';
      brickLight = '#6b5344';
      brickDark = '#241a15';
      accentTint = 'rgba(255, 115, 24, 0.16)';
    } else if (theme === 'factory') {
      mortarColor = '#090e17';
      brickBase = '#3b4a5e';
      brickLight = '#64748b';
      brickDark = '#1e293b';
      accentTint = 'rgba(34, 211, 238, 0.14)';
    } else if (theme === 'desert') {
      mortarColor = '#5c4328';
      brickBase = '#c29b68';
      brickLight = '#e3c496';
      brickDark = '#946d40';
      accentTint = 'rgba(245, 184, 46, 0.16)';
    } else if (theme === 'cyberpunk') {
      mortarColor = '#0f172a';
      brickBase = '#312e81';
      brickLight = '#4f46e5';
      brickDark = '#1e1b4b';
      accentTint = 'rgba(236, 72, 153, 0.14)';
    } else if (theme === 'ice_castle') {
      mortarColor = '#0c3a66';
      brickBase = '#1c72b8';
      brickLight = '#9ee8ff';
      brickDark = '#0f4c81';
      accentTint = 'rgba(207, 250, 254, 0.24)';
    } else if (theme === 'space_station') {
      mortarColor = '#030712';
      brickBase = '#1f2937';
      brickLight = '#4b5563';
      brickDark = '#111827';
      accentTint = 'rgba(168, 85, 247, 0.16)';
    } else if (theme === 'toxic_sewer') {
      mortarColor = '#052e16';
      brickBase = '#14532d';
      brickLight = '#22c55e';
      brickDark = '#0f391b';
      accentTint = 'rgba(163, 230, 53, 0.16)';
    } else if (theme === 'candy_park') {
      mortarColor = '#4c0519';
      brickBase = '#be185d';
      brickLight = '#fb7185';
      brickDark = '#881337';
      accentTint = 'rgba(251, 191, 36, 0.16)';
    } else if (theme === 'haunted_graveyard') {
      mortarColor = '#0d0b14';
      brickBase = '#2f2945';
      brickLight = '#4b426b';
      brickDark = '#1b1729';
      accentTint = 'rgba(139, 92, 246, 0.08)';
    } else if (theme === 'test_room') {
      mortarColor = '#94a3b8';
      brickBase = '#e2e8f0';
      brickLight = '#ffffff';
      brickDark = '#cbd5e1';
      accentTint = 'rgba(56, 189, 248, 0.08)';
    }

    ctx.fillStyle = mortarColor;
    ctx.fillRect(0, 0, w, h);

    const numRows = 4;
    const rowHeight = h / numRows;
    const mortarGap = 12;

    for (let r = 0; r < numRows; r++) {
      const y = r * rowHeight + mortarGap / 2;
      const bHeight = rowHeight - mortarGap;
      const isShifted = r % 2 === 1;

      const brickWidth = (w - mortarGap * 2) / 2;
      const startX = isShifted ? -brickWidth / 2 : 0;

      for (let c = -1; c <= 3; c++) {
        const bx = startX + c * (brickWidth + mortarGap) + mortarGap / 2;
        if (bx + brickWidth < 0 || bx > w) continue;

        ctx.save();
        ctx.beginPath();
        ctx.rect(bx, y, brickWidth, bHeight);
        ctx.clip();

        ctx.fillStyle = brickBase;
        ctx.fillRect(bx, y, brickWidth, bHeight);

        // Top-left chiseled stone highlight bevel
        ctx.fillStyle = brickLight;
        ctx.fillRect(bx, y, brickWidth, 8);
        ctx.fillRect(bx, y, 8, bHeight);

        // Bottom-right mortar shadow bevel
        ctx.fillStyle = brickDark;
        ctx.fillRect(bx, y + bHeight - 8, brickWidth, 8);
        ctx.fillRect(bx + brickWidth - 8, y, 8, bHeight);

        // Deterministic stone grain
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        for (let s = 0; s < 22; s++) {
          const sx = bx + 8 + rng() * (brickWidth - 16);
          const sy = y + 8 + rng() * (bHeight - 16);
          ctx.fillRect(sx, sy, 3 + rng() * 4, 3 + rng() * 3);
        }

        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        for (let s = 0; s < 14; s++) {
          const sx = bx + 8 + rng() * (brickWidth - 16);
          const sy = y + 8 + rng() * (bHeight - 16);
          ctx.fillRect(sx, sy, 3, 2.5);
        }

        ctx.fillStyle = accentTint;
        ctx.fillRect(bx, y, brickWidth, bHeight);

        ctx.restore();
      }
    }
  });
}

/**
 * Cached Soft Block PBR Maps (shared mortar/brick normalMap + roughnessMap across themes)
 */
export function getSoftBlockMaps(theme: string): ProceduralPBRMaps {
  const map = getSoftBlockTexture(theme);
  const normalMap = createCachedNormalTexture('soft_block_shared_norm_v2', 512, 512, (ctx, w, h) => {
    const rng = makeTexRng(309);
    ctx.fillStyle = '#202020'; // Deep mortar recessed
    ctx.fillRect(0, 0, w, h);

    const numRows = 4;
    const rowHeight = h / numRows;
    const mortarGap = 12;
    for (let r = 0; r < numRows; r++) {
      const y = r * rowHeight + mortarGap / 2;
      const bHeight = rowHeight - mortarGap;
      const isShifted = r % 2 === 1;
      const brickWidth = (w - mortarGap * 2) / 2;
      const startX = isShifted ? -brickWidth / 2 : 0;

      for (let c = -1; c <= 3; c++) {
        const bx = startX + c * (brickWidth + mortarGap) + mortarGap / 2;
        if (bx + brickWidth < 0 || bx > w) continue;
        ctx.fillStyle = '#cfcfcf';
        ctx.fillRect(bx, y, brickWidth, bHeight);
        for (let s = 0; s < 20; s++) {
          ctx.fillStyle = rng() > 0.5 ? '#dedede' : '#b8b8b8';
          ctx.fillRect(bx + 8 + rng() * (brickWidth - 16), y + 8 + rng() * (bHeight - 16), 5, 4);
        }
      }
    }
  }, 2.4, false);

  const roughnessMap = createCachedLinearTexture('soft_block_shared_rough_v2', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#dcdcdc'; // Matte recessed mortar
    ctx.fillRect(0, 0, w, h);
    const numRows = 4;
    const rowHeight = h / numRows;
    const mortarGap = 6;
    for (let r = 0; r < numRows; r++) {
      const y = r * rowHeight + mortarGap / 2;
      const bHeight = rowHeight - mortarGap;
      const isShifted = r % 2 === 1;
      const brickWidth = (w - mortarGap * 2) / 2;
      const startX = isShifted ? -brickWidth / 2 : 0;
      for (let c = -1; c <= 3; c++) {
        const bx = startX + c * (brickWidth + mortarGap) + mortarGap / 2;
        if (bx + brickWidth < 0 || bx > w) continue;
        ctx.fillStyle = '#8e8e8e';
        ctx.fillRect(bx, y, brickWidth, bHeight);
      }
    }
  }, false);

  return { map, normalMap, roughnessMap };
}

/**
 * 3.5 Stadium Perimeter Curb PBR Maps (Theme-Matched Masonry / Armor Trim)
 */
export function getStadiumCurbMaps(theme: string): ProceduralPBRMaps {
  const curbKey =
    theme === 'cyberpunk'
      ? 'stadium_curb_v5_cyberpunk'
      : theme === 'ice_castle'
      ? 'stadium_curb_v5_ice_castle'
      : theme === 'haunted_graveyard'
      ? 'stadium_curb_v5_haunted_graveyard'
      : theme === 'toxic_sewer'
      ? 'stadium_curb_v5_toxic_sewer'
      : theme === 'candy_park'
      ? 'stadium_curb_v5_candy_park'
      : `stadium_curb_v4_${theme}`;
  const map = createCachedTexture(curbKey, 512, 128, (ctx, w, h) => {
    const rng = makeTexRng(912 + theme.length * 17);
    const palette =
      theme === 'meadow'
        ? { base: '#3d7b14', dark: '#1c4206', light: '#65b828', emblemColor: '#9ae842' }
        : theme === 'cyberpunk'
        ? { base: '#161e2e', dark: '#070b12', light: '#33425c', emblemColor: '#22e6ff' }
        : theme === 'ice_castle'
        ? { base: '#2c5885', dark: '#0e2440', light: '#7dc9ed', emblemColor: '#ecfeff' }
        : theme === 'toxic_sewer'
        ? { base: '#151e18', dark: '#070b08', light: '#2c3d32', emblemColor: '#4ade80' }
        : theme === 'candy_park'
        ? { base: '#e11d5c', dark: '#9f1239', light: '#fb719c', emblemColor: '#facc15' }
        : getThemePalette(theme);
    const { base, dark, light, emblemColor } = palette;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, light);
    grad.addColorStop(0.18, base);
    grad.addColorStop(0.85, base);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Top coping highlight & bottom shadow grounding
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, 12);
    ctx.fillStyle = dark;
    ctx.fillRect(0, h - 14, w, 14);

    // Architectural panel/stone dividers along curb length
    const segW = 128;
    for (let x = 0; x < w; x += segW) {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 6;
      ctx.strokeRect(x + 3, 8, segW - 6, h - 16);

      if (theme === 'lava') {
        // Recessed forge-lamp socket + glowing circular molten light per cell (IMAGEM 1)
        const lx = x + segW * 0.5;
        const ly = h * 0.5;
        ctx.fillStyle = '#120b09';
        ctx.beginPath();
        ctx.arc(lx, ly, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = light;
        ctx.lineWidth = 3;
        ctx.stroke();

        const lampGlow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 19);
        lampGlow.addColorStop(0, '#fff7c2');
        lampGlow.addColorStop(0.5, '#ffaa1d');
        lampGlow.addColorStop(1, '#e64d00');
        ctx.fillStyle = lampGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, 19, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'factory' || theme === 'cyberpunk') {
        // Machined armor frame studded with glowing circular cyan LED emitters
        const lx = x + segW * 0.5;
        const ly = h * 0.5;
        ctx.fillStyle = '#070b14';
        ctx.beginPath();
        ctx.arc(lx, ly, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = light;
        ctx.lineWidth = 3;
        ctx.stroke();

        const ledGlow = ctx.createRadialGradient(lx, ly, 3, lx, ly, 19);
        ledGlow.addColorStop(0, '#ffffff');
        ledGlow.addColorStop(0.52, '#22e6ff');
        ledGlow.addColorStop(1, '#0284c7');
        ctx.fillStyle = ledGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, 19, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'ice_castle') {
        // Carved Nordic stone-ice border tile embossed with crisp glowing snowflake emblem
        const lx = x + segW * 0.5;
        const ly = h * 0.5;
        ctx.fillStyle = '#153a61';
        ctx.fillRect(x + 14, 16, segW - 28, h - 32);
        ctx.strokeStyle = '#60cbf7';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x + 14, 16, segW - 28, h - 32);

        const frostGlow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 34);
        frostGlow.addColorStop(0, 'rgba(224, 252, 255, 0.72)');
        frostGlow.addColorStop(0.6, 'rgba(56, 189, 248, 0.28)');
        frostGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = frostGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, 34, 0, Math.PI * 2);
        ctx.fill();

        drawGeometricSnowflake(ctx, lx, ly, 31, '#0c2d52', 5);
        drawGeometricSnowflake(ctx, lx, ly, 30, '#f0fdff', 3);
      } else if (theme === 'desert') {
        // Cream-sandstone masonry block with raised warm golden circular stud on center/top
        const lx = x + segW * 0.5;
        const ly = h * 0.5;
        ctx.fillStyle = 'rgba(92, 67, 40, 0.45)';
        ctx.beginPath();
        ctx.arc(lx + 1, ly + 2, 20, 0, Math.PI * 2);
        ctx.fill();

        const goldGrad = ctx.createRadialGradient(lx - 4, ly - 4, 2, lx, ly, 18);
        goldGrad.addColorStop(0, '#fef08a');
        goldGrad.addColorStop(0.55, '#f5b82e');
        goldGrad.addColorStop(1, '#b47b16');
        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.arc(lx, ly, 17.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = dark;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (theme === 'haunted_graveyard') {
        // Dark weathered charcoal-slate stone curb studded with warm glowing amber emitters (Reference Image 1)
        const lx = x + segW * 0.5;
        const ly = h * 0.5;
        ctx.fillStyle = '#0d1117';
        ctx.beginPath();
        ctx.arc(lx, ly, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = light;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const amberDot = ctx.createRadialGradient(lx, ly, 2, lx, ly, 15);
        amberDot.addColorStop(0, '#fffbeb');
        amberDot.addColorStop(0.5, '#fcd34d');
        amberDot.addColorStop(1, '#d97706');
        ctx.fillStyle = amberDot;
        ctx.beginPath();
        ctx.arc(lx, ly, 15, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'toxic_sewer') {
        // Dark steel containment border curb studded with bright lime-green circular LED emitters per cell
        const lx = x + segW * 0.5;
        const ly = h * 0.5;
        ctx.fillStyle = '#060a08';
        ctx.beginPath();
        ctx.arc(lx, ly, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = light;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const greenLed = ctx.createRadialGradient(lx, ly, 2, lx, ly, 17);
        greenLed.addColorStop(0, '#f7fee7');
        greenLed.addColorStop(0.48, '#a3e635');
        greenLed.addColorStop(1, '#16a34a');
        ctx.fillStyle = greenLed;
        ctx.beginPath();
        ctx.arc(lx, ly, 17, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'candy_park') {
        // Vibrant cherry-pink confectionery curb studded with bright glowing golden-yellow circular dots per cell (Image 1)
        const lx = x + segW * 0.5;
        const ly = h * 0.5;
        ctx.fillStyle = '#881337';
        ctx.beginPath();
        ctx.arc(lx, ly, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = light;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        const yellowDot = ctx.createRadialGradient(lx - 3, ly - 3, 2, lx, ly, 17);
        yellowDot.addColorStop(0, '#fef9c3');
        yellowDot.addColorStop(0.5, '#facc15');
        yellowDot.addColorStop(1, '#ca8a04');
        ctx.fillStyle = yellowDot;
        ctx.beginPath();
        ctx.arc(lx, ly, 16.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Center accent trim bar
        ctx.fillStyle = emblemColor;
        ctx.globalAlpha = theme === 'meadow' ? 0.26 : 0.35;
        ctx.fillRect(x + 22, h * 0.44, segW - 44, 10);
        ctx.globalAlpha = 1.0;
      }
    }

    // Subtle surface weathering
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(rng() * w, rng() * h, 3, 2);
    }
  }, true);

  const isDesertCurb = theme === 'desert';
  const isIceCurb = theme === 'ice_castle';
  const isGraveyardCurb = theme === 'haunted_graveyard';
  const isToxicCurb = theme === 'toxic_sewer';
  const isCandyCurb = theme === 'candy_park';
  const normalMap = createCachedNormalTexture(
    isDesertCurb
      ? 'stadium_curb_norm_desert_v1'
      : isIceCurb
      ? 'stadium_curb_norm_ice_v2'
      : isGraveyardCurb
      ? 'stadium_curb_norm_graveyard_v1'
      : isToxicCurb
      ? 'stadium_curb_norm_toxic_v1'
      : isCandyCurb
      ? 'stadium_curb_norm_candy_v1'
      : 'stadium_curb_norm_v2',
    512,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#9c9c9c';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#cfcfcf';
      ctx.fillRect(0, 0, w, 12);
      const segW = 128;
      for (let x = 0; x < w; x += segW) {
        ctx.strokeStyle = '#303030';
        ctx.lineWidth = 6;
        ctx.strokeRect(x + 3, 8, segW - 6, h - 16);
        if (isDesertCurb || isGraveyardCurb || isToxicCurb || isCandyCurb) {
          ctx.fillStyle = '#eaeaea';
          ctx.beginPath();
          ctx.arc(x + segW * 0.5, h * 0.5, isGraveyardCurb ? 15 : 17, 0, Math.PI * 2);
          ctx.fill();
        } else if (isIceCurb) {
          ctx.fillStyle = '#787878';
          ctx.fillRect(x + 14, 16, segW - 28, h - 32);
          drawGeometricSnowflake(ctx, x + segW * 0.5, h * 0.5, 30, '#f2f2f2', 3.5);
        } else {
          ctx.fillStyle = '#d8d8d8';
          ctx.fillRect(x + 22, h * 0.44, segW - 44, 10);
        }
      }
    },
    2.0,
    true
  );

  const roughnessMap = createCachedLinearTexture(
    isDesertCurb
      ? 'stadium_curb_rough_desert_v1'
      : isGraveyardCurb
      ? 'stadium_curb_rough_graveyard_v1'
      : isToxicCurb
      ? 'stadium_curb_rough_toxic_v1'
      : isCandyCurb
      ? 'stadium_curb_rough_candy_v1'
      : 'stadium_curb_rough_v2',
    256,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = isGraveyardCurb ? '#a2a2a2' : isToxicCurb ? '#626262' : isCandyCurb ? '#424242' : '#888888';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#505050';
      ctx.fillRect(0, 0, w, 8);
      if (isDesertCurb || isGraveyardCurb || isToxicCurb || isCandyCurb) {
        const segW = 64;
        for (let x = 0; x < w; x += segW) {
          ctx.fillStyle = '#2c2c2c';
          ctx.beginPath();
          ctx.arc(x + segW * 0.5, h * 0.5, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    true
  );

  const emissiveMap =
    theme === 'lava'
      ? createCachedTexture('stadium_curb_emissive_lava_v1', 512, 128, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const segW = 128;
          for (let x = 0; x < w; x += segW) {
            const lx = x + segW * 0.5;
            const ly = h * 0.5;
            const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
            glow.addColorStop(0, '#fff7c4');
            glow.addColorStop(0.55, '#ff981a');
            glow.addColorStop(0.85, '#c93a00');
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx, ly, 26, 0, Math.PI * 2);
            ctx.fill();
          }
        }, true)
      : theme === 'factory' || theme === 'cyberpunk'
      ? createCachedTexture(
          theme === 'cyberpunk' ? 'stadium_curb_emissive_cyberpunk_v1' : 'stadium_curb_emissive_factory_v1',
          512,
          128,
          (ctx, w, h) => {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, w, h);
            const segW = 128;
            for (let x = 0; x < w; x += segW) {
              const lx = x + segW * 0.5;
              const ly = h * 0.5;
              const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 27);
              glow.addColorStop(0, '#ffffff');
              glow.addColorStop(0.52, '#22e6ff');
              glow.addColorStop(0.84, '#0284c7');
              glow.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = glow;
              ctx.beginPath();
              ctx.arc(lx, ly, 27, 0, Math.PI * 2);
              ctx.fill();
            }
          },
          true
        )
      : theme === 'ice_castle'
      ? createCachedTexture('stadium_curb_emissive_ice_v2', 512, 128, (ctx, w, h) => {
          ctx.fillStyle = '#031529';
          ctx.fillRect(0, 0, w, h);
          const segW = 128;
          for (let x = 0; x < w; x += segW) {
            const lx = x + segW * 0.5;
            const ly = h * 0.5;
            ctx.strokeStyle = '#1583c9';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 14, 16, segW - 28, h - 32);
            const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
            glow.addColorStop(0, '#cffafe');
            glow.addColorStop(0.5, '#22d3ee');
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx, ly, 30, 0, Math.PI * 2);
            ctx.fill();
            drawGeometricSnowflake(ctx, lx, ly, 29, '#ffffff', 3);
          }
        }, true)
      : theme === 'haunted_graveyard'
      ? createCachedTexture('stadium_curb_emissive_graveyard_v1', 512, 128, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const segW = 128;
          for (let x = 0; x < w; x += segW) {
            const lx = x + segW * 0.5;
            const ly = h * 0.5;
            const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 20);
            glow.addColorStop(0, '#fffbeb');
            glow.addColorStop(0.48, '#fcd34d');
            glow.addColorStop(0.84, '#d97706');
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx, ly, 20, 0, Math.PI * 2);
            ctx.fill();
          }
        }, true)
      : theme === 'toxic_sewer'
      ? createCachedTexture('stadium_curb_emissive_toxic_v1', 512, 128, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const segW = 128;
          for (let x = 0; x < w; x += segW) {
            const lx = x + segW * 0.5;
            const ly = h * 0.5;
            const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 24);
            glow.addColorStop(0, '#f7fee7');
            glow.addColorStop(0.48, '#a3e635');
            glow.addColorStop(0.85, '#16a34a');
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx, ly, 24, 0, Math.PI * 2);
            ctx.fill();
          }
        }, true)
      : theme === 'candy_park'
      ? createCachedTexture('stadium_curb_emissive_candy_v1', 512, 128, (ctx, w, h) => {
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, w, h);
          const segW = 128;
          for (let x = 0; x < w; x += segW) {
            const lx = x + segW * 0.5;
            const ly = h * 0.5;
            const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 22);
            glow.addColorStop(0, '#fef9c3');
            glow.addColorStop(0.5, '#facc15');
            glow.addColorStop(0.85, '#eab308');
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(lx, ly, 22, 0, Math.PI * 2);
            ctx.fill();
          }
        }, true)
      : undefined;

  return { map, normalMap, roughnessMap, emissiveMap };
}

/**
 * 4. Animated Conveyor Belt Texture (512px crisp with RepeatWrapping for smooth belt scroll)
 */
export function getConveyorTexture(dir: string): THREE.CanvasTexture {
  return createCachedTexture(`conveyor_v2_${dir}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Vulcanized rubber slats oriented perpendicular to travel direction
    const isHoriz = dir === 'left' || dir === 'right';
    ctx.fillStyle = '#273549';
    if (isHoriz) {
      for (let x = 0; x < w; x += 64) {
        ctx.fillRect(x, 0, 30, h);
      }
    } else {
      for (let y = 0; y < h; y += 64) {
        ctx.fillRect(0, y, w, 30);
      }
    }

    // Side hazard chevron rails along belt travel borders
    const stripeWidth = 28;
    ctx.fillStyle = '#facc15';
    if (isHoriz) {
      ctx.fillRect(0, 0, w, stripeWidth);
      ctx.fillRect(0, h - stripeWidth, w, stripeWidth);
      ctx.fillStyle = '#090d16';
      for (let x = -48; x < w + 48; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0); ctx.lineTo(x + 24, 0);
        ctx.lineTo(x + 42, stripeWidth); ctx.lineTo(x + 18, stripeWidth);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(x, h - stripeWidth); ctx.lineTo(x + 24, h - stripeWidth);
        ctx.lineTo(x + 42, h); ctx.lineTo(x + 18, h);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillRect(0, 0, stripeWidth, h);
      ctx.fillRect(w - stripeWidth, 0, stripeWidth, h);
      ctx.fillStyle = '#090d16';
      for (let y = -48; y < h + 48; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y); ctx.lineTo(stripeWidth, y + 24);
        ctx.lineTo(stripeWidth, y + 48); ctx.lineTo(0, y + 24);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(w - stripeWidth, y); ctx.lineTo(w, y + 24);
        ctx.lineTo(w, y + 48); ctx.lineTo(w - stripeWidth, y + 24);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Direction arrows in center
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 5;

    const drawArrow = (cx: number, cy: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      if (dir === 'left') ctx.rotate(Math.PI);
      else if (dir === 'up') ctx.rotate(-Math.PI / 2);
      else if (dir === 'down') ctx.rotate(Math.PI / 2);

      ctx.beginPath();
      ctx.moveTo(-32, -22);
      ctx.lineTo(14, -22);
      ctx.lineTo(14, -38);
      ctx.lineTo(48, 0);
      ctx.lineTo(14, 38);
      ctx.lineTo(14, 22);
      ctx.lineTo(-32, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    if (isHoriz) {
      drawArrow(w * 0.25, h / 2);
      drawArrow(w * 0.75, h / 2);
    } else {
      drawArrow(w / 2, h * 0.25);
      drawArrow(w / 2, h * 0.75);
    }
  }, true);
}

/**
 * Conveyor PBR Maps (map + normalMap + roughnessMap)
 */
export function getConveyorMaps(dir: string): ProceduralPBRMaps {
  const map = getConveyorTexture(dir);
  const isHoriz = dir === 'left' || dir === 'right';
  const normalMap = createCachedNormalTexture(`conveyor_norm_v2_${isHoriz ? 'h' : 'v'}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d4d4d4';
    if (isHoriz) {
      for (let x = 0; x < w; x += 32) {
        ctx.fillRect(x, 0, 14, h);
      }
    } else {
      for (let y = 0; y < h; y += 32) {
        ctx.fillRect(0, y, w, 14);
      }
    }
  }, 2.0, true);

  const roughnessMap = createCachedLinearTexture('conveyor_rough_v2', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#a0a0a0';
    ctx.fillRect(0, 0, w, h);
  }, true);

  return { map, normalMap, roughnessMap };
}
