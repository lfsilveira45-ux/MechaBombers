import * as THREE from 'three';
import { buildNormalTextureFromHeightDraw } from '../textures/normalMapHelper';

// ---------------------------------------------------------------------------
// 1. SHARED CACHED CHARACTER PROCEDURAL PBR MAPS (Linear Normal / Roughness)
// ---------------------------------------------------------------------------

let _charArmorNormalTex: THREE.CanvasTexture | null = null;
let _charArmorRoughnessTex: THREE.CanvasTexture | null = null;
let _charCarbonNormalTex: THREE.CanvasTexture | null = null;
let _charCarbonRoughnessTex: THREE.CanvasTexture | null = null;
let _charCrystalNormalTex: THREE.CanvasTexture | null = null;
let _ledHaloTex: THREE.CanvasTexture | null = null;

const decalTextureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function finalizeSrgbTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tex.userData.isSharedCache = true;
  return tex;
}

function finalizeLinearTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  tex.userData.isSharedCache = true;
  return tex;
}

/**
 * Crisp CNC-machined armor plate normal map with fine brushed grain,
 * panel seams, corner bevel chamfers, and countersunk rivets.
 */
export function getCharArmorNormalTex(): THREE.CanvasTexture {
  if (_charArmorNormalTex) return _charArmorNormalTex;
  _charArmorNormalTex = buildNormalTextureFromHeightDraw(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#8e8e8e';
      ctx.fillRect(0, 0, w, h);

      // Subtle brushed CNC alloy striations
      for (let y = 0; y < h; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
        ctx.fillRect(0, y, w, 2);
      }

      // Main beveled armor plate seam & highlight lip
      ctx.strokeStyle = '#363636';
      ctx.lineWidth = 5;
      ctx.strokeRect(20, 20, w - 40, h - 40);

      ctx.strokeStyle = '#c8c8c8';
      ctx.lineWidth = 2;
      ctx.strokeRect(25, 25, w - 50, h - 50);

      // Clean cross panel parting lines & angled corner chamfers
      ctx.strokeStyle = '#424242';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(20, h * 0.5);
      ctx.lineTo(w - 20, h * 0.5);
      ctx.moveTo(w * 0.5, 20);
      ctx.lineTo(w * 0.5, h - 20);
      ctx.moveTo(24, 84);
      ctx.lineTo(84, 24);
      ctx.moveTo(w - 84, 24);
      ctx.lineTo(w - 24, 84);
      ctx.stroke();

      // Countersunk flush hex rivets
      const rivets = [
        [46, 46], [w - 46, 46], [46, h * 0.5 - 24], [w - 46, h * 0.5 - 24],
        [46, h * 0.5 + 24], [w - 46, h * 0.5 + 24], [46, h - 46], [w - 46, h - 46],
        [w * 0.5 - 24, 46], [w * 0.5 + 24, 46], [w * 0.5 - 24, h - 46], [w * 0.5 + 24, h - 46],
      ];
      for (const [rx, ry] of rivets) {
        ctx.fillStyle = '#404040';
        ctx.beginPath();
        ctx.arc(rx, ry, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#dedede';
        ctx.beginPath();
        ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    0.72
  );
  return _charArmorNormalTex;
}

/**
 * Synchronized armor roughness map: satin painted/metallic panels with matte panel seams.
 */
export function getCharArmorRoughnessTex(): THREE.CanvasTexture {
  if (_charArmorRoughnessTex) return _charArmorRoughnessTex;
  const [c, ctx] = createCanvas(512, 512);
  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, 512, 3);
  }

  ctx.strokeStyle = '#9e9e9e';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 472, 472);
  ctx.beginPath();
  ctx.moveTo(20, 256);
  ctx.lineTo(492, 256);
  ctx.moveTo(256, 20);
  ctx.lineTo(256, 492);
  ctx.stroke();

  _charArmorRoughnessTex = finalizeLinearTex(c);
  return _charArmorRoughnessTex;
}

/**
 * Woven micro-carbon / dark tactical chassis normal map.
 */
export function getCharCarbonNormalTex(): THREE.CanvasTexture {
  if (_charCarbonNormalTex) return _charCarbonNormalTex;
  _charCarbonNormalTex = buildNormalTextureFromHeightDraw(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#7c7c7c';
      ctx.fillRect(0, 0, w, h);
      const cell = 16;
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const even = ((x / cell + y / cell) & 1) === 0;
          ctx.fillStyle = even ? '#a8a8a8' : '#666666';
          ctx.fillRect(x + 1, y + 1, cell - 2, cell / 2 - 1);
          ctx.fillStyle = even ? '#666666' : '#a8a8a8';
          ctx.fillRect(x + 1, y + cell / 2 + 1, cell - 2, cell / 2 - 2);
        }
      }
    },
    0.55
  );
  _charCarbonNormalTex.repeat.set(3, 3);
  return _charCarbonNormalTex;
}

export function getCharCarbonRoughnessTex(): THREE.CanvasTexture {
  if (_charCarbonRoughnessTex) return _charCarbonRoughnessTex;
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#525252';
  ctx.fillRect(0, 0, 256, 256);
  const cell = 16;
  for (let y = 0; y < 256; y += cell) {
    for (let x = 0; x < 256; x += cell) {
      const even = ((x / cell + y / cell) & 1) === 0;
      ctx.fillStyle = even ? '#363636' : '#6c6c6c';
      ctx.fillRect(x, y, cell, cell);
    }
  }
  _charCarbonRoughnessTex = finalizeLinearTex(c, 3, 3);
  return _charCarbonRoughnessTex;
}

/**
 * Faceted crystal normal map for Prism, Aegis shield crystal, Hopper diamond, Bastion spikes.
 */
export function getCharCrystalNormalTex(): THREE.CanvasTexture {
  if (_charCrystalNormalTex) return _charCrystalNormalTex;
  _charCrystalNormalTex = buildNormalTextureFromHeightDraw(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 48; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#dadada' : '#3a3a3a';
        const x = (i * 107) % w;
        const y = (i * 193) % h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 88, y + 34);
        ctx.lineTo(x + 34, y + 114);
        ctx.closePath();
        ctx.fill();
      }
    },
    0.95
  );
  return _charCrystalNormalTex;
}

// ---------------------------------------------------------------------------
// 2. LED BLOOM HALO TEXTURES & VOLUMETRIC HALO BUILDERS
// ---------------------------------------------------------------------------

export function getLedHaloTexture(): THREE.CanvasTexture {
  if (_ledHaloTex) return _ledHaloTex;
  const [c, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.18, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.44, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(0.75, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  _ledHaloTex = finalizeSrgbTex(c);
  _ledHaloTex.wrapS = THREE.ClampToEdgeWrapping;
  _ledHaloTex.wrapT = THREE.ClampToEdgeWrapping;
  return _ledHaloTex;
}

let _sharedUnitPlaneGeom: THREE.PlaneGeometry | null = null;
function getSharedUnitPlaneGeom(): THREE.PlaneGeometry {
  if (!_sharedUnitPlaneGeom) {
    _sharedUnitPlaneGeom = new THREE.PlaneGeometry(1, 1);
    _sharedUnitPlaneGeom.userData.isSharedCache = true;
  }
  return _sharedUnitPlaneGeom;
}

/**
 * Creates a soft radial AdditiveBlending LED bloom quad for flat emitters, vents, ear rings, and cores.
 * Uses a per-character material (not isSharedCache) so CharacterAnimator dissolve opacity works cleanly,
 * while `userData.isAdditiveHalo` lets `finalizeCharacterModel` batch same-limb halos into one draw call.
 */
export function createCharacterLedDiscHalo(
  colorHex: number,
  radius: number,
  opacity = 0.42,
  name = 'led_halo_disc'
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    map: getLedHaloTexture(),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.userData.isAdditiveHalo = true;
  const mesh = new THREE.Mesh(getSharedUnitPlaneGeom(), mat);
  mesh.scale.set(radius * 2, radius * 2, 1);
  mesh.name = name;
  mesh.userData.noOutline = true;
  mesh.renderOrder = 8;
  return mesh;
}

/**
 * Creates three crossed orthogonal radial LED bloom quads for omnidirectional 3D volumetric glow
 * around spherical cores, beacons, crystals, and coils without Sprite billboarding matrix issues.
 */
export function createCharacterLedOrbHalo(
  colorHex: number,
  radius: number,
  opacity = 0.34,
  name = 'led_halo_orb'
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  grp.userData.noOutline = true;
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    map: getLedHaloTexture(),
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.userData.isAdditiveHalo = true;
  const geom = getSharedUnitPlaneGeom();
  const s = radius * 2;
  const pXY = new THREE.Mesh(geom, mat);
  pXY.scale.set(s, s, 1);
  pXY.userData.noOutline = true;
  pXY.renderOrder = 8;

  const pZY = new THREE.Mesh(geom, mat);
  pZY.scale.set(s, s, 1);
  pZY.rotation.y = Math.PI / 2;
  pZY.userData.noOutline = true;
  pZY.renderOrder = 8;

  const pXZ = new THREE.Mesh(geom, mat);
  pXZ.scale.set(s, s, 1);
  pXZ.rotation.x = Math.PI / 2;
  pXZ.userData.noOutline = true;
  pXZ.renderOrder = 8;

  grp.add(pXY, pZY, pXZ);
  return grp;
}

/**
 * Invisible placeholder visor glass material so no glass reflection, haze, or glare
 * ever obscures the pure matte pitch-black OLED visor screen and sharp emissive eyes.
 */
export function createCleanVisorGlassMaterial(_tintHex = 0x000000): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    visible: false,
  });
}

/**
 * Pure matte pitch-black (#000000) zero-reflection visor screen material.
 * Uses lightweight MeshLambertMaterial with pure black albedo and self-lit emissive map.
 */
export function createPureBlackVisorScreenMaterial(
  visorTex: THREE.Texture,
  emissiveIntensity = 3.35
): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({
    color: 0x000000,
    map: visorTex,
    emissive: 0xffffff,
    emissiveMap: visorTex,
    emissiveIntensity,
    side: THREE.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

// ---------------------------------------------------------------------------
// 3. CHARACTER-SPECIFIC HIGH-DEFINITION DECALS & TEXTURES
// ---------------------------------------------------------------------------

/**
 * Sprout: Lush botanical leaf blade albedo with midrib, lateral veins, cellular sheen, & dew highlights.
 */
export function getSproutLeafSurfaceTexture(): THREE.CanvasTexture {
  const key = 'sprout_leaf_surface_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0.0, '#1e8a0e');
  grad.addColorStop(0.45, '#3fe316');
  grad.addColorStop(0.85, '#72ff2e');
  grad.addColorStop(1.0, '#a6ff58');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Midrib stem & diagonal botanical leaf veins
  ctx.strokeStyle = 'rgba(18, 86, 12, 0.55)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(256, 512);
  ctx.lineTo(256, 20);
  ctx.stroke();

  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const y0 = 440 - i * 68;
    ctx.strokeStyle = 'rgba(18, 86, 12, 0.42)';
    ctx.beginPath();
    ctx.moveTo(256, y0);
    ctx.quadraticCurveTo(160, y0 - 24, 52, y0 - 66);
    ctx.moveTo(256, y0);
    ctx.quadraticCurveTo(352, y0 - 24, 460, y0 - 66);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(205, 255, 160, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(256, y0 - 3);
    ctx.quadraticCurveTo(160, y0 - 27, 52, y0 - 69);
    ctx.moveTo(256, y0 - 3);
    ctx.quadraticCurveTo(352, y0 - 27, 460, y0 - 69);
    ctx.stroke();
    ctx.lineWidth = 4;
  }

  const tex = finalizeSrgbTex(c);
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Bastion: Forged dark volcanic bronze horn rings with crisp glowing magma cracks.
 */
export function getBastionHornTextures(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const keyM = 'bastion_horn_map_v2';
  const keyE = 'bastion_horn_emis_v2';
  if (decalTextureCache.has(keyM) && decalTextureCache.has(keyE)) {
    return {
      map: decalTextureCache.get(keyM)!,
      emissiveMap: decalTextureCache.get(keyE)!,
    };
  }

  const [cm, ctxM] = createCanvas(256, 256);
  const [ce, ctxE] = createCanvas(256, 256);

  ctxM.fillStyle = '#140c0a';
  ctxM.fillRect(0, 0, 256, 256);
  ctxE.fillStyle = '#000000';
  ctxE.fillRect(0, 0, 256, 256);

  // Subtle dark forged metallic ring shading
  const g = ctxM.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(6, 4, 4, 0.45)');
  g.addColorStop(0.5, 'rgba(110, 62, 44, 0.14)');
  g.addColorStop(1, 'rgba(6, 4, 4, 0.45)');
  ctxM.fillStyle = g;
  ctxM.fillRect(0, 0, 256, 256);

  // Jagged branching molten magma veins running vertically/diagonally along horn
  const veins: Array<Array<[number, number]>> = [
    [[48, 0], [64, 72], [44, 152], [68, 256]],
    [[148, 0], [166, 86], [136, 174], [156, 256]],
    [[64, 72], [116, 112], [166, 86]],
    [[44, 152], [96, 188], [136, 174]],
  ];

  for (const pts of veins) {
    ctxM.strokeStyle = '#ff7b00';
    ctxM.lineWidth = 12;
    ctxM.lineCap = 'round';
    ctxM.lineJoin = 'round';
    ctxM.beginPath();
    ctxM.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctxM.lineTo(pts[i][0], pts[i][1]);
    ctxM.stroke();

    ctxE.strokeStyle = '#ff5e00';
    ctxE.lineWidth = 14;
    ctxE.lineCap = 'round';
    ctxE.lineJoin = 'round';
    ctxE.beginPath();
    ctxE.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctxE.lineTo(pts[i][0], pts[i][1]);
    ctxE.stroke();

    ctxE.strokeStyle = '#fff176';
    ctxE.lineWidth = 6;
    ctxE.beginPath();
    ctxE.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctxE.lineTo(pts[i][0], pts[i][1]);
    ctxE.stroke();
  }

  const map = finalizeSrgbTex(cm);
  const emissiveMap = finalizeSrgbTex(ce);
  decalTextureCache.set(keyM, map);
  decalTextureCache.set(keyE, emissiveMap);
  return { map, emissiveMap };
}

/**
 * Bastion: Seamless tileable flowing volcanic magma texture with glowing yellow-orange rivers and cooled crust eddies.
 */
export function getBastionFlowingLavaTexture(): THREE.CanvasTexture {
  const key = 'bastion_flowing_lava_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [c, ctx] = createCanvas(size, size);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, '#c72600');
  grad.addColorStop(0.5, '#ff5900');
  grad.addColorStop(1.0, '#c72600');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Seamless wrapping molten streaks & dark crust islands
  const drawWrapped = (fn: (ox: number, oy: number) => void) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        fn(ox, oy);
      }
    }
  };

  for (let i = 0; i < 18; i++) {
    const x = (i * 73) % size;
    const y = (i * 139) % size;
    const rx = 14 + (i % 5) * 6;
    const ry = 8 + ((i * 3) % 5) * 4;
    const rot = ((i * 37) % 100) * 0.0314;
    drawWrapped((ox, oy) => {
      ctx.save();
      ctx.translate(x + ox, y + oy);
      ctx.rotate(rot);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(42, 8, 2, 0.72)' : 'rgba(92, 16, 2, 0.52)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  for (let i = 0; i < 10; i++) {
    const x0 = (i * 53) % size;
    const y0 = (i * 97) % size;
    drawWrapped((ox, oy) => {
      ctx.strokeStyle = i % 2 === 0 ? '#ffae19' : '#fff37a';
      ctx.lineWidth = i % 2 === 0 ? 7 : 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0 + ox, y0 + oy);
      ctx.bezierCurveTo(
        x0 + ox + 44,
        y0 + oy + 28,
        x0 + ox + 96,
        y0 + oy - 22,
        x0 + ox + 148,
        y0 + oy + 36
      );
      ctx.stroke();
    });
  }

  const tex = finalizeSrgbTex(c, 3.2, 3.2);
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Clamp: Crisp Industrial Caution Hazard Diagonal Stripes Texture (#ffb619 & #141722).
 */
export function getClampHazardStripeTexture(): THREE.CanvasTexture {
  const key = 'clamp_hazard_stripes_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#ffb619';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#141722';
  const sw = 32;
  for (let x = -256; x < 512; x += sw * 2) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + sw, 0);
    ctx.lineTo(x + sw + 256, 256);
    ctx.lineTo(x + 256, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle brushed metal highlight + corner wear
  const sheen = ctx.createLinearGradient(0, 0, 256, 256);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, 256, 256);

  const tex = finalizeSrgbTex(c);
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Echo: Glowing Cyan Acoustic Sound-Wave Speaker Icon (( • )) for Ear Discs.
 */
export function getEchoSoundWaveHubTexture(): THREE.CanvasTexture {
  const key = 'echo_ear_soundwave_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#071429';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle radial backdrop glow
  const bg = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
  bg.addColorStop(0, 'rgba(0, 234, 255, 0.34)');
  bg.addColorStop(0.6, 'rgba(0, 140, 255, 0.12)');
  bg.addColorStop(1, 'rgba(7, 20, 41, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Outer glowing cyan ring
  ctx.strokeStyle = '#00eeff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Concentric wireless sound-wave arcs (( o ))
  ctx.lineCap = 'round';
  for (const [r, lw] of [[46, 12], [74, 10]]) {
    ctx.strokeStyle = '#7ef9ff';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(128, 128, r, -Math.PI * 0.30, Math.PI * 0.30);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 128, r, Math.PI * 0.70, Math.PI * 1.30);
    ctx.stroke();
  }

  // Center luminous node
  ctx.fillStyle = '#d8fdff';
  ctx.beginPath();
  ctx.arc(128, 128, 18, 0, Math.PI * 2);
  ctx.fill();

  const tex = finalizeSrgbTex(c);
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Hopper: Glowing Neon-Pink Rabbit Silhouette Emblem for Ear Discs.
 */
export function getHopperBunnyHubTexture(): THREE.CanvasTexture {
  const key = 'hopper_bunny_hub_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#18051a';
  ctx.fillRect(0, 0, 256, 256);

  const bg = ctx.createRadialGradient(128, 134, 14, 128, 128, 114);
  bg.addColorStop(0, 'rgba(255, 42, 198, 0.42)');
  bg.addColorStop(0.65, 'rgba(255, 20, 160, 0.14)');
  bg.addColorStop(1, 'rgba(24, 5, 26, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Outer pink LED ring
  ctx.strokeStyle = '#ff28c4';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 104, 0, Math.PI * 2);
  ctx.stroke();

  // Cute glowing bunny silhouette (ears + round head)
  ctx.fillStyle = '#ff72dc';
  ctx.save();
  ctx.translate(128, 146);
  // Head
  ctx.beginPath();
  ctx.ellipse(0, 12, 34, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  // Left & Right rabbit ears
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 16, -24);
    ctx.rotate(s * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = finalizeSrgbTex(c);
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Fuse: High-Voltage Amber Lightning Emblem for Ear Discs & Chest Core.
 */
export function getFuseLightningHubTexture(): THREE.CanvasTexture {
  const key = 'fuse_lightning_hub_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#120e08';
  ctx.fillRect(0, 0, 256, 256);

  const bg = ctx.createRadialGradient(128, 128, 14, 128, 128, 114);
  bg.addColorStop(0, 'rgba(255, 192, 0, 0.45)');
  bg.addColorStop(0.65, 'rgba(255, 140, 0, 0.14)');
  bg.addColorStop(1, 'rgba(18, 14, 8, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#ffae00';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Sharp jagged lightning bolt
  ctx.fillStyle = '#ffe566';
  ctx.beginPath();
  ctx.moveTo(142, 48);
  ctx.lineTo(86, 134);
  ctx.lineTo(126, 134);
  ctx.lineTo(106, 208);
  ctx.lineTo(172, 118);
  ctx.lineTo(132, 118);
  ctx.closePath();
  ctx.fill();

  const tex = finalizeSrgbTex(c);
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Aegis: Metallic Teal & Cyan Faceted Energy Shield Faceplate Texture.
 */
export function getAegisShieldFaceTexture(): THREE.CanvasTexture {
  const key = 'aegis_shield_face_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(256, 256);
  const bg = ctx.createRadialGradient(128, 128, 16, 128, 128, 160);
  bg.addColorStop(0.0, '#10a8bc');
  bg.addColorStop(0.55, '#0b5c72');
  bg.addColorStop(1.0, '#062f40');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle geometric energy lines radiating from center diamond
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.moveTo(28, 28);
  ctx.lineTo(228, 228);
  ctx.moveTo(228, 28);
  ctx.lineTo(28, 228);
  ctx.stroke();

  // Diamond inner border
  ctx.strokeStyle = 'rgba(130, 252, 255, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 36);
  ctx.lineTo(212, 128);
  ctx.lineTo(128, 220);
  ctx.lineTo(44, 128);
  ctx.closePath();
  ctx.stroke();

  const tex = finalizeSrgbTex(c);
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Echo: Metallic Slate-Blue Parabolic Dish Telemetry Grid & Concentric Rings.
 */
export function getEchoDishGridTexture(): THREE.CanvasTexture {
  const key = 'echo_dish_grid_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(512, 512);
  const bg = ctx.createRadialGradient(256, 256, 12, 256, 256, 256);
  bg.addColorStop(0.0, '#092344');
  bg.addColorStop(0.45, '#123e72');
  bg.addColorStop(0.85, '#195596');
  bg.addColorStop(1.0, '#00c8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Concentric radar / telemetry dish rings
  ctx.strokeStyle = 'rgba(0, 232, 255, 0.55)';
  ctx.lineWidth = 3;
  for (const r of [56, 108, 162, 214]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radial truss spokes
  ctx.strokeStyle = 'rgba(110, 238, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * 24, 256 + Math.sin(a) * 24);
    ctx.lineTo(256 + Math.cos(a) * 246, 256 + Math.sin(a) * 246);
    ctx.stroke();
  }

  // Outer glowing cyan lip
  ctx.strokeStyle = '#5cf6ff';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 246, 0, Math.PI * 2);
  ctx.stroke();

  const tex = finalizeSrgbTex(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  decalTextureCache.set(key, tex);
  return tex;
}

/**
 * Nova: High-Energy Solar Plasma Core Texture with Radial Flare Rays.
 */
export function getNovaSolarCoreTexture(): THREE.CanvasTexture {
  const key = 'nova_solar_core_v1';
  const hit = decalTextureCache.get(key);
  if (hit) return hit;

  const [c, ctx] = createCanvas(256, 256);
  const bg = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  bg.addColorStop(0.0, '#fff7cc');
  bg.addColorStop(0.28, '#ffb81c');
  bg.addColorStop(0.65, '#ff5a00');
  bg.addColorStop(1.0, '#4d1200');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255, 242, 168, 0.65)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 20);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }

  ctx.strokeStyle = '#ffd24d';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  const tex = finalizeSrgbTex(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  decalTextureCache.set(key, tex);
  return tex;
}

