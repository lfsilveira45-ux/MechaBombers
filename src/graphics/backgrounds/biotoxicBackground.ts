import * as THREE from 'three';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import {
  createTexture,
  createLinearDataTexture,
  createNormalMapTexture,
} from './backgroundTextureUtils';
import {
  bakeFakeLightsIntoGroup,
  cleanupMergedVertexClones,
  consolidateSolidMaterialsForBatching,
  createStylizedMaterial,
  type FakeColoredLight,
} from '../stylizedLighting';
import { TOXIC_CANAL_TRENCHES } from '../../game/story/storyWorldLayout';

function makeLabRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getLabTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  key: string,
  srgb = true
): THREE.Texture {
  const scopedKey = `bio_${key}`;
  return srgb
    ? createTexture(w, h, draw, scopedKey)
    : createLinearDataTexture(w, h, draw, scopedKey);
}

function getLabNormTex(
  w: number,
  h: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number,
  key: string
): THREE.Texture {
  return createNormalMapTexture(w, h, drawHeight, strength, `bio_${key}`);
}

function drawBiohazardSymbol(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  bgCut: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.14;
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
    const ox = cx + Math.cos(a) * r * 0.42;
    const oy = cy + Math.sin(a) * r * 0.42;
    ctx.beginPath();
    ctx.arc(ox, oy, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = bgCut;
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
    const ix = cx + Math.cos(a) * r * 0.68;
    const iy = cy + Math.sin(a) * r * 0.68;
    ctx.beginPath();
    ctx.arc(ix, iy, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = bgCut;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.055;
  ctx.stroke();
  ctx.restore();
}

function drawHazardStripesRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  stripeW = 24
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#eab308';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#0b0f14';
  for (let sx = x - h - stripeW; sx < x + w + h + stripeW; sx += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(sx, y + h);
    ctx.lineTo(sx + stripeW, y + h);
    ctx.lineTo(sx + stripeW + h, y);
    ctx.lineTo(sx + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function createStoryToxicComplexBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number
): ArenaBackgroundController {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. Deep Recessed Industrial Sump Sub-Floor beneath the entire Lodo-9 facility (Y = -0.40)
  const sumpFloorTex = getLabTex(256, 256, (ctx, w, h) => {
    const rng = makeLabRng(9051);
    ctx.fillStyle = '#09100d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#122019';
    ctx.lineWidth = 4;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(74, 222, 128, 0.04)' : 'rgba(0, 0, 0, 0.25)';
      ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 6, 4 + rng() * 6);
    }
  }, 'story_sump_floor_v1');
  sumpFloorTex.repeat.set(36, 22);

  const sumpFloorGeo = new THREE.PlaneGeometry(cols + 140, rows + 140);
  const sumpFloorMat = new THREE.MeshStandardMaterial({
    map: sumpFloorTex,
    roughness: 0.88,
    metalness: 0.14,
  });
  const sumpFloor = new THREE.Mesh(sumpFloorGeo, sumpFloorMat);
  sumpFloor.rotation.x = -Math.PI / 2;
  sumpFloor.position.set(centerX, -0.4, centerZ);
  sumpFloor.receiveShadow = true;
  group.add(sumpFloor);
  geometries.push(sumpFloorGeo);
  materials.push(sumpFloorMat);

  // 2. Animated GLSL Flowing Toxic Sludge Liquid Surface inside Recessed Canal Trenches (Y = -0.17)
  const sludgeUniforms = {
    uTime: { value: 0 },
  };
  const sludgeShaderMat = new THREE.ShaderMaterial({
    uniforms: sludgeUniforms,
    vertexShader: `
      varying vec2 vWorldXZ;
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldXZ = wp.xz;
        float swell = sin(wp.x * 1.15 + uTime * 2.1) * 0.016 + cos(wp.z * 1.35 - uTime * 1.7) * 0.014;
        wp.y += swell;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vWorldXZ;
      varying vec2 vUv;
      uniform float uTime;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        v += 0.52 * noise2(p);
        v += 0.30 * noise2(p * 2.15 + vec2(2.3, 1.7));
        v += 0.18 * noise2(p * 4.4 - vec2(1.1, 3.4));
        return v;
      }

      void main() {
        vec2 flow = vWorldXZ * 0.48 + vec2(-uTime * 0.42, sin(vWorldXZ.x * 0.25 + uTime * 0.5) * 0.15);
        float n1 = fbm(flow);
        float n2 = fbm(vWorldXZ * 0.85 + vec2(uTime * 0.26, -uTime * 0.34));
        float swirl = smoothstep(0.28, 0.78, n1 * 0.62 + n2 * 0.38);

        // Edge chemical foam along recessed canal walls
        float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float foam = smoothstep(0.16, 0.02, edgeDist) * (0.45 + 0.55 * n2);

        // Pulsing acid bubbles
        vec2 bCell = floor(vWorldXZ * 1.45 + vec2(-uTime * 0.35, 0.0));
        vec2 bLocal = fract(vWorldXZ * 1.45 + vec2(-uTime * 0.35, 0.0)) - 0.5;
        float bRand = hash2(bCell);
        float bCycle = fract(uTime * (0.45 + bRand * 0.5) + bRand * 6.28);
        float bRad = 0.08 + 0.16 * bCycle;
        float bubble = step(0.76, bRand) * smoothstep(bRad + 0.04, bRad - 0.02, length(bLocal)) * (1.0 - bCycle * 0.65);

        vec3 deepSludge = vec3(0.055, 0.24, 0.075);
        vec3 toxicGreen = vec3(0.24, 0.68, 0.11);
        vec3 neonAcid = vec3(0.62, 0.94, 0.18);
        vec3 foamBright = vec3(0.86, 0.99, 0.58);

        vec3 col = mix(deepSludge, toxicGreen, smoothstep(0.2, 0.65, swirl));
        col = mix(col, neonAcid, smoothstep(0.55, 0.92, swirl + foam * 0.25));
        col = mix(col, foamBright, clamp(foam * 0.68 + bubble * 0.85, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  materials.push(sludgeShaderMat);

  for (let i = 0; i < TOXIC_CANAL_TRENCHES.length; i++) {
    const c = TOXIC_CANAL_TRENCHES[i];
    const w = c.x1 - c.x0 + 1;
    const d = c.z1 - c.z0 + 1;
    const cx = (c.x0 + c.x1) * 0.5;
    const cz = (c.z0 + c.z1) * 0.5;
    const canalGeo = new THREE.PlaneGeometry(w, d, Math.max(4, Math.round(w * 0.5)), Math.max(4, Math.round(d * 0.5)));
    canalGeo.rotateX(-Math.PI / 2);
    const canalMesh = new THREE.Mesh(canalGeo, sludgeShaderMat);
    canalMesh.position.set(cx, -0.17, cz);
    canalMesh.matrixAutoUpdate = false;
    canalMesh.updateMatrix();
    group.add(canalMesh);
    geometries.push(canalGeo);
  }

  // Animated Central Estação de Purificação Bio-Vortex Core & Spinning Turbine Rotor at (84, 52)
  const vortexGeo = new THREE.CircleGeometry(2.65, 24);
  vortexGeo.rotateX(-Math.PI / 2);
  const vortexMesh = new THREE.Mesh(vortexGeo, sludgeShaderMat);
  vortexMesh.position.set(84, -0.09, 52);
  vortexMesh.matrixAutoUpdate = false;
  vortexMesh.updateMatrix();
  group.add(vortexMesh);
  geometries.push(vortexGeo);

  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(84, 1.42, 52);
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.84,
    roughness: 0.26,
  });
  const bladeGeo = new THREE.BoxGeometry(1.72, 0.14, 0.22);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(bladeGeo, rotorMat);
    blade.rotation.y = (b * Math.PI) / 4;
    blade.rotation.z = 0.24;
    rotorGroup.add(blade);
  }
  group.add(rotorGroup);
  geometries.push(bladeGeo);
  materials.push(rotorMat);

  // Localized Rising Chemical Vapor Plumes hovering softly above sludge junctions & Estação de Purificação
  const vaporTex = getLabTex(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0.0, 'rgba(163, 230, 53, 0.55)');
    grad.addColorStop(0.45, 'rgba(74, 222, 128, 0.22)');
    grad.addColorStop(1.0, 'rgba(16, 40, 20, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'story_toxic_vapor_v1');

  const vaporSpots: Array<[number, number, number]> = [
    [36, 41.5, 0.1],
    [36, 62.5, 1.4],
    [54, 41.5, 2.2],
    [54, 62.5, 0.8],
    [84, 52.0, 1.9],
    [104, 41.5, 2.9],
    [104, 62.5, 0.4],
    [122.5, 52.0, 1.1],
    [17, 28.5, 2.5],
    [17, 76.5, 0.6],
    [152, 32.0, 1.7],
    [152, 72.0, 2.8],
  ];
  const vaporGeo = new THREE.PlaneGeometry(2.6, 2.6);
  const vaporMat = new THREE.MeshBasicMaterial({
    map: vaporTex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const vaporMeshes: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  for (let i = 0; i < vaporSpots.length; i++) {
    const [vx, vz, ph] = vaporSpots[i];
    const m = new THREE.Mesh(vaporGeo, vaporMat);
    m.rotation.x = -Math.PI * 0.35;
    m.position.set(vx, 0.45, vz);
    group.add(m);
    vaporMeshes.push({ mesh: m, baseX: vx, baseZ: vz, phase: ph });
  }
  geometries.push(vaporGeo);
  materials.push(vaporMat);

  // Floating glowing toxic embers/spores drifting above canals
  const sporeCount = 110;
  const sporePositions = new Float32Array(sporeCount * 3);
  const sporeBase = new Float32Array(sporeCount * 3);
  const rngS = makeLabRng(8842);
  for (let i = 0; i < sporeCount; i++) {
    const trench = TOXIC_CANAL_TRENCHES[i % TOXIC_CANAL_TRENCHES.length];
    const sx = trench.x0 + rngS() * (trench.x1 - trench.x0 + 1);
    const sz = trench.z0 + rngS() * (trench.z1 - trench.z0 + 1);
    const sy = 0.25 + rngS() * 1.45;
    sporePositions[i * 3] = sx;
    sporePositions[i * 3 + 1] = sy;
    sporePositions[i * 3 + 2] = sz;
    sporeBase[i * 3] = sx;
    sporeBase[i * 3 + 1] = sy;
    sporeBase[i * 3 + 2] = sz;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePositions, 3));
  const sporeMat = new THREE.PointsMaterial({
    color: 0xbef264,
    size: 0.22,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  group.add(sporePoints);
  geometries.push(sporeGeo);
  materials.push(sporeMat);

  return {
    group,
    update: (_deltaTime: number, time: number) => {
      sludgeUniforms.uTime.value = time;
      rotorGroup.rotation.y = time * 1.65;
      for (let i = 0; i < vaporMeshes.length; i++) {
        const vp = vaporMeshes[i];
        const cyc = (time * 0.28 + vp.phase) % 1;
        vp.mesh.position.set(
          vp.baseX + Math.sin(time * 0.6 + vp.phase) * 0.32,
          0.18 + cyc * 1.35,
          vp.baseZ + Math.cos(time * 0.5 + vp.phase) * 0.22
        );
        vp.mesh.scale.setScalar(0.75 + cyc * 0.85);
      }
      const attr = sporeGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < sporeCount; i++) {
        const idx = i * 3;
        const ph = i * 0.37;
        arr[idx] = sporeBase[idx] + Math.sin(time * 0.7 + ph) * 0.35;
        arr[idx + 1] = 0.2 + ((sporeBase[idx + 1] + time * 0.32 + ph * 0.2) % 1.6);
        arr[idx + 2] = sporeBase[idx + 2] + Math.cos(time * 0.6 + ph) * 0.28;
      }
      attr.needsUpdate = true;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function createBiotoxicBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  if (options?.isStoryOpenWorld) {
    return createStoryToxicComplexBackground(group, cols, rows, centerX, centerZ);
  }
  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const westEdge = -1.35;
  const eastEdge = cols + 0.35;
  const northEdge = -1.35;
  const southEdge = rows + 0.35;

  // Frustum-tuned room enclosure (fits cleanly inside overview & preview framing at 13x13, 15x15, 17x17)
  const wallBackZ = northEdge - (2.65 + rows * 0.075);
  const wallFrontZ = southEdge + 2.15;
  const wallSideDist = 5.45 + cols * 0.045;
  const wallLeftX = westEdge - wallSideDist;
  const wallRightX = eastEdge + wallSideDist;
  const wallH = 2.65 + rows * 0.05;
  const roomW = wallRightX - wallLeftX;
  const roomL = wallFrontZ - wallBackZ;
  const trackLeftX = westEdge - 2.3;
  const trackRightX = eastEdge + 2.3;
  const trackHeight = 3.25 + rows * 0.03;

  // ============================================================================
  // 1. PROCEDURAL HIGH-DEFINITION LAB TEXTURES & NORMAL MAPS
  // ============================================================================
  const crateTex = getLabTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#15191f';
    ctx.fillRect(0, 0, w, h);

    // Outer steel reinforcement border + corner gussets
    ctx.strokeStyle = '#333b46';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, w - 18, h - 18);

    // Hazard stripe bands top & bottom
    drawHazardStripesRect(ctx, 18, 18, w - 36, 68, 28);
    drawHazardStripesRect(ctx, 18, h - 86, w - 36, 68, 28);

    // Recessed armor center plate
    ctx.fillStyle = '#0d1216';
    ctx.fillRect(28, 96, w - 56, h - 192);
    ctx.strokeStyle = '#2b333d';
    ctx.lineWidth = 8;
    ctx.strokeRect(28, 96, w - 56, h - 192);

    // Central Radioactive Tri-Foil Emblem
    const cx = w / 2;
    const cy = h / 2;
    const glow = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
    glow.addColorStop(0, 'rgba(132, 204, 22, 0.34)');
    glow.addColorStop(0.7, 'rgba(34, 197, 94, 0.10)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#070b0e';
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.fillStyle = '#a3e635';
    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI * 2) / 3 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 82, ang - 0.44, ang + 0.44);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#070b0e';
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#bef264';
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();

    // Side status LED bars + metallic corner rivets
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(42, cy - 26, 12, 52);
    ctx.fillRect(w - 54, cy - 26, 12, 52);

    ctx.fillStyle = '#64748b';
    for (const [rx, ry] of [[34, 104], [w - 34, 104], [34, h - 104], [w - 34, h - 104]]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 'biotoxic_crate_tex_v2');

  const crateNorm = getLabNormTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#dcdcdc';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.fillStyle = '#585858';
    ctx.fillRect(14, 48, w - 28, h - 96);
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 48, 0, Math.PI * 2);
    ctx.stroke();
  }, 2.4, 'biotoxic_crate_norm_v2');

  const wallPanelTex = getLabTex(512, 512, (ctx, w, h) => {
    const rng = makeLabRng(4011);
    ctx.fillStyle = '#141a1e';
    ctx.fillRect(0, 0, w, h);

    // Modular armored bulkhead recesses
    for (let py = 0; py < h; py += 128) {
      for (let px = 0; px < w; px += 128) {
        const g = ctx.createLinearGradient(px, py, px + 128, py + 128);
        g.addColorStop(0, '#1e262b');
        g.addColorStop(1, '#101518');
        ctx.fillStyle = g;
        ctx.fillRect(px + 6, py + 6, 116, 116);
        ctx.strokeStyle = '#090c0e';
        ctx.lineWidth = 4;
        ctx.strokeRect(px + 6, py + 6, 116, 116);
        ctx.fillStyle = '#33414a';
        ctx.fillRect(px + 8, py + 8, 112, 4);
      }
    }

    // Subtle vents & industrial rivets
    for (let vx = 32; vx < w; vx += 128) {
      ctx.fillStyle = '#080b0d';
      for (let s = 0; s < 5; s++) {
        ctx.fillRect(vx, 34 + s * 10, 64, 5);
      }
    }
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(148,163,184,0.05)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(rng() * w, rng() * h, 4, 2);
    }
  }, 'biotoxic_wall_armor_v2');

  const wallPanelNorm = getLabNormTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, w, h);
    for (let py = 0; py < h; py += 64) {
      for (let px = 0; px < w; px += 64) {
        ctx.fillStyle = '#b4b4b4';
        ctx.fillRect(px + 3, py + 3, 58, 58);
        ctx.strokeStyle = '#282828';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 3, py + 3, 58, 58);
      }
    }
  }, 2.3, 'biotoxic_wall_armor_norm_v2');

  const deckFloorTex = getLabTex(512, 512, (ctx, w, h) => {
    const rng = makeLabRng(4012);
    ctx.fillStyle = '#111619';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128) {
      for (let x = 0; x < w; x += 128) {
        ctx.fillStyle = '#182024';
        ctx.fillRect(x + 4, y + 4, 120, 120);
        ctx.strokeStyle = '#0a0e10';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 4, y + 4, 120, 120);
        // Subtle diamond tread ticks
        ctx.fillStyle = '#222d33';
        for (let ty = y + 20; ty < y + 112; ty += 22) {
          for (let tx = x + 20; tx < x + 112; tx += 22) {
            ctx.fillRect(tx, ty, 7, 3);
          }
        }
      }
    }
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(74,222,128,0.03)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(rng() * w, rng() * h, 3, 3);
    }
  }, 'biotoxic_outer_deck_v2');
  const deckRep = options?.isStoryOpenWorld ? 16 : 8;
  deckFloorTex.repeat.set(deckRep, deckRep);

  const deckFloorNorm = getLabNormTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = '#b0b0b0';
        ctx.fillRect(x + 2, y + 2, 60, 60);
        ctx.strokeStyle = '#242424';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, 60, 60);
      }
    }
  }, 2.2, 'biotoxic_outer_deck_norm_v2');
  deckFloorNorm.repeat.set(deckRep, deckRep);

  const corridorGrateTex = getLabTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#07120c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b2822';
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 5, h);
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 5);
    ctx.strokeStyle = '#2b3e34';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  }, 'biotoxic_corridor_grate_v2');
  corridorGrateTex.repeat.set(2, 10);

  const hazardStripeTex = getLabTex(256, 64, (ctx, w, h) => {
    drawHazardStripesRect(ctx, 0, 0, w, h, 26);
  }, 'biotoxic_hazard_stripe_v2');
  hazardStripeTex.repeat.set(4, 1);

  const chevronArrowTex = getLabTex(128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Crisp glowing lime-green directional chevrons pointing toward -V (multi-pass glow, zero shadowBlur)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < 3; k++) {
      const cy = 44 + k * 76;
      ctx.beginPath();
      ctx.moveTo(22, cy + 28);
      ctx.lineTo(w / 2, cy - 12);
      ctx.lineTo(w - 22, cy + 28);

      ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.lineWidth = 30;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
      ctx.lineWidth = 22;
      ctx.stroke();

      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 14;
      ctx.stroke();
    }
    ctx.restore();
  }, 'biotoxic_chevron_arrow_v3');

  const centerBiohazardScreenTex = getLabTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#031209';
    ctx.fillRect(0, 0, w, h);

    // Subtle sci-fi telemetry grid
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.20)';
    ctx.lineWidth = 1.5;
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Glowing halo behind giant central Biohazard symbol
    const cx = w / 2;
    const cy = h / 2 - 4;
    const halo = ctx.createRadialGradient(cx, cy, 12, cx, cy, 118);
    halo.addColorStop(0, 'rgba(163, 230, 53, 0.55)');
    halo.addColorStop(0.55, 'rgba(34, 197, 94, 0.22)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, 118, 0, Math.PI * 2); ctx.fill();

    drawBiohazardSymbol(ctx, cx, cy, 78, '#bef264', '#031209');

    // Flanking telemetry bar charts & wave monitors
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('BIO-LVL 4', 18, 30);
    ctx.fillText('CONTAINMENT', w - 118, 30);

    for (let b = 0; b < 7; b++) {
      const barH = 14 + ((b * 19) % 44);
      ctx.fillStyle = b > 4 ? '#facc15' : '#4ade80';
      ctx.fillRect(22 + b * 14, 110 - barH, 9, barH);
      ctx.fillRect(w - 114 + b * 14, 110 - barH, 9, barH);
    }

    // Waveforms bottom corners
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let wx = 18; wx <= 128; wx += 4) {
      const wy = 195 + Math.sin(wx * 0.22) * 18;
      if (wx === 18) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    ctx.beginPath();
    for (let wx = w - 128; wx <= w - 18; wx += 4) {
      const wy = 195 + Math.cos(wx * 0.25) * 18;
      if (wx === w - 128) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  }, 'biotoxic_center_hud_v2');

  const dnaScreenTex = getLabTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#03140b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < w; i += 24) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    // Double helix DNA strand
    for (let y = 28; y < h - 28; y += 12) {
      const x1 = w * 0.34 + Math.sin(y * 0.065) * 34;
      const x2 = w * 0.34 - Math.sin(y * 0.065) * 34;
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      ctx.fillStyle = '#bef264';
      ctx.beginPath(); ctx.arc(x1, y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.arc(x2, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    // Side sequence bars & waveform
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = k % 3 === 0 ? '#a3e635' : '#22c55e';
      ctx.fillRect(156, 36 + k * 14, 32 + ((k * 23) % 44), 8);
    }
    ctx.strokeStyle = '#bef264';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 148; x < 238; x += 4) {
      const y = 205 + Math.sin(x * 0.3) * 16;
      if (x === 148) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }, 'biotoxic_dna_screen_v2');

  const bioScanScreenTex = getLabTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#03140b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.22)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < w; i += 24) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }
    // Glowing cyan/green anatomical silhouette or viral cell scan
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(82, 54, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(58, 76, 48, 76, 12);
    ctx.fill(); ctx.stroke();
    ctx.fillRect(63, 152, 14, 62);
    ctx.fillRect(87, 152, 14, 62);

    // Viral spore ring on right half
    ctx.strokeStyle = '#a3e635';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(186, 92, 30, 0, Math.PI * 2); ctx.stroke();
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(186 + Math.cos(a) * 30, 92 + Math.sin(a) * 30);
      ctx.lineTo(186 + Math.cos(a) * 44, 92 + Math.sin(a) * 44);
      ctx.stroke();
    }
    // ECG line
    ctx.strokeStyle = '#bef264';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(138, 198);
    ctx.lineTo(162, 198);
    ctx.lineTo(172, 168);
    ctx.lineTo(184, 224);
    ctx.lineTo(196, 182);
    ctx.lineTo(206, 198);
    ctx.lineTo(238, 198);
    ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }, 'biotoxic_bioscan_screen_v2');

  const toxicVaporTex = getLabTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(134, 239, 172, 0.55)');
    g.addColorStop(0.5, 'rgba(34, 197, 94, 0.22)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'biotoxic_vapor_puff_v2');

  const glowPoolTex = getLabTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(132, 204, 22, 0.55)');
    g.addColorStop(0.5, 'rgba(34, 197, 94, 0.20)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'biotoxic_floor_pool_v2');

  // ============================================================================
  // 2. TYPED STYLIZED MATERIALS (METALLIC ARMOR, HAZARD YELLOW, TOXIC GLASS, LEDS)
  // ============================================================================
  const deckFloorMat = createStylizedMaterial('metal', {
    map: deckFloorTex,
    normalMap: deckFloorNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.42,
    metalness: 0.62,
  });
  const wallArmorMat = createStylizedMaterial('metal', {
    map: wallPanelTex,
    normalMap: wallPanelNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.46,
    metalness: 0.72,
  });
  const grateMat = createStylizedMaterial('metal', {
    map: corridorGrateTex,
    roughness: 0.36,
    metalness: 0.82,
  });
  const steelDarkMat = createStylizedMaterial('metal', {
    color: 0x161c20,
    roughness: 0.38,
    metalness: 0.84,
  });
  const steelMidMat = createStylizedMaterial('metal', {
    color: 0x2a353d,
    roughness: 0.32,
    metalness: 0.86,
  });
  const hazardYellowMat = createStylizedMaterial('painted_armor', {
    color: 0xfacc15,
    roughness: 0.36,
    metalness: 0.28,
  });
  const hazardStripeMat = createStylizedMaterial('matte', {
    map: hazardStripeTex,
    roughness: 0.44,
    metalness: 0.22,
  });
  const crateMat = createStylizedMaterial('metal', {
    map: crateTex,
    normalMap: crateNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    emissive: 0x4ade80,
    emissiveMap: crateTex,
    emissiveIntensity: 0.48,
    roughness: 0.36,
    metalness: 0.54,
  });
  const greenPipeMat = createStylizedMaterial('painted_armor', {
    color: 0x15803d,
    roughness: 0.28,
    metalness: 0.64,
  });
  const toxicGlowMat = createStylizedMaterial('gloss_candy', {
    color: 0xbef264,
    emissive: 0x4ade80,
    emissiveIntensity: 1.95,
    roughness: 0.14,
  });
  const toxicLiquidCoreMat = createStylizedMaterial('gloss_candy', {
    color: 0xa3e635,
    emissive: 0x22c55e,
    emissiveIntensity: 1.65,
    roughness: 0.16,
    transparent: true,
    opacity: 0.86,
  });
  const vatGlassMat = createStylizedMaterial('crystal', {
    color: 0xdcfce7,
    roughness: 0.10,
    metalness: 0.08,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const redAlertMat = createStylizedMaterial('gloss_candy', {
    color: 0xff6b6b,
    emissive: 0xef4444,
    emissiveIntensity: 2.35,
    roughness: 0.18,
  });
  const arrowDecalMat = new THREE.MeshBasicMaterial({
    map: chevronArrowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const centerScreenMat = createStylizedMaterial('gloss_candy', {
    map: centerBiohazardScreenTex,
    emissiveMap: centerBiohazardScreenTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.35,
    roughness: 0.22,
  });
  const dnaScreenMat = createStylizedMaterial('gloss_candy', {
    map: dnaScreenTex,
    emissiveMap: dnaScreenTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.30,
    roughness: 0.22,
  });
  const scanScreenMat = createStylizedMaterial('gloss_candy', {
    map: bioScanScreenTex,
    emissiveMap: bioScanScreenTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.30,
    roughness: 0.22,
  });
  const brassValveMat = createStylizedMaterial('chrome_gold', {
    color: 0xd97706,
    roughness: 0.28,
    metalness: 0.84,
  });
  const redValveMat = createStylizedMaterial('painted_armor', {
    color: 0xdc2626,
    roughness: 0.36,
    metalness: 0.35,
  });
  const tunnelDarkMat = createStylizedMaterial('matte', {
    color: 0x020704,
    roughness: 0.96,
  });
  const glowPoolMat = new THREE.MeshBasicMaterial({
    map: glowPoolTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const vaporPuffMat = new THREE.MeshBasicMaterial({
    map: toxicVaporTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  materials.push(
    deckFloorMat, wallArmorMat, grateMat, steelDarkMat, steelMidMat,
    hazardYellowMat, hazardStripeMat, crateMat, greenPipeMat,
    toxicGlowMat, toxicLiquidCoreMat, vatGlassMat, redAlertMat,
    arrowDecalMat, centerScreenMat, dnaScreenMat, scanScreenMat,
    brassValveMat, redValveMat, tunnelDarkMat, glowPoolMat, vaporPuffMat
  );

  // ============================================================================
  // 3. INDUSTRIAL DECK FLOOR, GRATING CORRIDORS & GLOWING GREEN ARROWS
  // ============================================================================
  const outerDeckGeom = new THREE.PlaneGeometry(roomW + 18, roomL + 14);
  geometries.push(outerDeckGeom);
  const outerDeck = new THREE.Mesh(outerDeckGeom, deckFloorMat);
  outerDeck.rotation.x = -Math.PI / 2;
  outerDeck.position.set(centerX, -0.05, centerZ);
  outerDeck.receiveShadow = true;
  group.add(outerDeck);

  // Grating transport corridors on left & right flanks + glowing LED edge strips + chevron arrows
  const corridorLen = wallFrontZ - wallBackZ;
  const corridorGeom = new THREE.PlaneGeometry(2.1, corridorLen);
  const corridorTrimGeom = new THREE.BoxGeometry(0.14, 0.04, corridorLen);
  const ledStripGeom = new THREE.BoxGeometry(0.08, 0.03, corridorLen);
  const arrowStripGeom = new THREE.PlaneGeometry(1.15, 2.3);
  const thresholdStripeGeom = new THREE.PlaneGeometry(2.2, 0.45);
  geometries.push(corridorGeom, corridorTrimGeom, ledStripGeom, arrowStripGeom, thresholdStripeGeom);

  for (const side of [-1, 1] as const) {
    const cx = side < 0 ? trackLeftX : trackRightX;
    const corridor = new THREE.Mesh(corridorGeom, grateMat);
    corridor.rotation.x = -Math.PI / 2;
    corridor.position.set(cx, -0.025, (wallBackZ + wallFrontZ) * 0.5);
    corridor.receiveShadow = true;
    group.add(corridor);

    // Hazard stripe borders flanking each corridor
    for (const edgeOff of [-1.1, 1.1]) {
      const trim = new THREE.Mesh(corridorTrimGeom, hazardStripeMat);
      trim.position.set(cx + edgeOff, -0.015, (wallBackZ + wallFrontZ) * 0.5);
      group.add(trim);
    }

    // Continuous glowing green floor LED strips bordering arena flanks
    const led = new THREE.Mesh(ledStripGeom, toxicGlowMat);
    led.position.set(cx + (side < 0 ? 1.24 : -1.24), -0.01, (wallBackZ + wallFrontZ) * 0.5);
    group.add(led);

    // Yellow/black threshold hazard mats at front & rear corridor ends
    for (const tz of [wallBackZ + 0.55, southEdge - 0.1]) {
      const th = new THREE.Mesh(thresholdStripeGeom, hazardStripeMat);
      th.rotation.x = -Math.PI / 2;
      th.position.set(cx, -0.012, tz);
      group.add(th);
    }

    // Directional glowing green floor arrows:
    // Left side: front -> back (-Z), Right side: back -> front (+Z)
    const arrowZs = [northEdge + 1.5, centerZ - 1.5, centerZ + 3.2];
    for (const az of arrowZs) {
      const arr = new THREE.Mesh(arrowStripGeom, arrowDecalMat);
      arr.rotation.x = -Math.PI / 2;
      arr.rotation.z = side < 0 ? 0 : Math.PI;
      arr.position.set(cx, -0.004, az);
      group.add(arr);
    }
  }

  // Green floor LED perimeter halo hugging the arena surround curb
  const perimeterLedHGeom = new THREE.BoxGeometry(cols + 2.4, 0.04, 0.12);
  const perimeterLedVGeom = new THREE.BoxGeometry(0.12, 0.04, rows + 2.4);
  geometries.push(perimeterLedHGeom, perimeterLedVGeom);
  for (const pz of [-1.36, rows + 0.36]) {
    const strip = new THREE.Mesh(perimeterLedHGeom, toxicGlowMat);
    strip.position.set(centerX, 0.01, pz);
    group.add(strip);
  }
  for (const px of [-1.36, cols + 0.36]) {
    const strip = new THREE.Mesh(perimeterLedVGeom, toxicGlowMat);
    strip.position.set(px, 0.01, centerZ);
    group.add(strip);
  }

  // 4 Floor Steam Ventilation Grates with rising toxic green vapor plumes
  interface VaporPlume {
    mesh: THREE.Mesh;
    baseY: number;
    phase: number;
  }
  const vaporPlumes: VaporPlume[] = [];
  const ventFrameGeom = new THREE.BoxGeometry(1.15, 0.08, 1.15);
  const ventCoreGeom = new THREE.PlaneGeometry(0.88, 0.88);
  const ventGlowPoolGeom = new THREE.PlaneGeometry(3.2, 3.2);
  const vaporPlaneGeom = new THREE.PlaneGeometry(0.95, 0.95);
  geometries.push(ventFrameGeom, ventCoreGeom, ventGlowPoolGeom, vaporPlaneGeom);

  const ventSpots = [
    { x: westEdge - 0.95, z: southEdge + 0.65 },
    { x: eastEdge + 0.95, z: southEdge + 0.65 },
    { x: westEdge - 0.85, z: northEdge - 1.1 },
    { x: eastEdge + 0.85, z: northEdge - 1.1 },
  ];
  ventSpots.forEach((vs, vi) => {
    const frame = new THREE.Mesh(ventFrameGeom, steelMidMat);
    frame.position.set(vs.x, 0.0, vs.z);
    group.add(frame);

    const core = new THREE.Mesh(ventCoreGeom, toxicGlowMat);
    core.rotation.x = -Math.PI / 2;
    core.position.set(vs.x, 0.045, vs.z);
    group.add(core);

    const pool = new THREE.Mesh(ventGlowPoolGeom, glowPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(vs.x, 0.005, vs.z);
    group.add(pool);

    for (let p = 0; p < 2; p++) {
      const puff = new THREE.Mesh(vaporPlaneGeom, vaporPuffMat);
      puff.position.set(vs.x, 0.4 + p * 0.45, vs.z);
      puff.rotation.x = -0.35;
      group.add(puff);
      vaporPlumes.push({ mesh: puff, baseY: 0.25, phase: vi * 1.4 + p * 1.6 });
    }
  });

  // ============================================================================
  // 4. ENCLOSED ARCHITECTURAL WALLS (NORTH CENTRAL + WEST/EAST MODULAR BAYS)
  // ============================================================================
  const backWallGeom = new THREE.BoxGeometry(roomW + 14, wallH + 2.2, 0.8);
  const sideWallGeom = new THREE.BoxGeometry(0.8, wallH + 2.2, roomL + 10);
  const colRibGeom = new THREE.BoxGeometry(0.55, wallH + 1.8, 0.65);
  const beamHeaderGeom = new THREE.BoxGeometry(roomW + 8, 0.55, 0.85);
  const sideHeaderGeom = new THREE.BoxGeometry(0.85, 0.55, roomL + 4);
  geometries.push(backWallGeom, sideWallGeom, colRibGeom, beamHeaderGeom, sideHeaderGeom);

  const backWall = new THREE.Mesh(backWallGeom, wallArmorMat);
  backWall.position.set(centerX, (wallH + 2.2) * 0.5 - 0.1, wallBackZ - 0.45);
  backWall.receiveShadow = true;
  group.add(backWall);

  const westWall = new THREE.Mesh(sideWallGeom, wallArmorMat);
  westWall.position.set(wallLeftX - 0.45, (wallH + 2.2) * 0.5 - 0.1, (wallBackZ + wallFrontZ) * 0.5);
  westWall.receiveShadow = true;
  group.add(westWall);

  const eastWall = new THREE.Mesh(sideWallGeom, wallArmorMat);
  eastWall.position.set(wallRightX + 0.45, (wallH + 2.2) * 0.5 - 0.1, (wallBackZ + wallFrontZ) * 0.5);
  eastWall.receiveShadow = true;
  group.add(eastWall);

  // Structural Overhead Steel Header Beams & Vertical Reinforced Columns
  const backHeader = new THREE.Mesh(beamHeaderGeom, steelDarkMat);
  backHeader.position.set(centerX, wallH + 0.25, wallBackZ + 0.1);
  group.add(backHeader);

  for (const sx of [wallLeftX + 0.15, wallRightX - 0.15]) {
    const sh = new THREE.Mesh(sideHeaderGeom, steelDarkMat);
    sh.position.set(sx, wallH + 0.25, (wallBackZ + wallFrontZ) * 0.5);
    group.add(sh);
  }

  for (let bx = wallLeftX + 1.2; bx <= wallRightX - 1.0; bx += 4.2) {
    const col = new THREE.Mesh(colRibGeom, steelDarkMat);
    col.position.set(bx, (wallH + 1.6) * 0.5, wallBackZ + 0.12);
    group.add(col);
  }
  for (let bz = wallBackZ + 1.4; bz <= wallFrontZ - 1.0; bz += 3.8) {
    for (const sx of [wallLeftX + 0.15, wallRightX - 0.15]) {
      const col = new THREE.Mesh(colRibGeom, steelDarkMat);
      col.position.set(sx, (wallH + 1.6) * 0.5, bz);
      group.add(col);
    }
  }

  // ============================================================================
  // 5. REAR CENTRAL CONTAINMENT STATION: BIOHAZARD MONITOR + 2 STASIS VATS
  // ============================================================================
  const centralGroup = new THREE.Group();
  centralGroup.position.set(centerX, 0, wallBackZ + 0.55);

  const plinthW = 7.4;
  const plinthGeom = new THREE.BoxGeometry(plinthW, 0.52, 1.35);
  const plinthTrimGeom = new THREE.BoxGeometry(plinthW + 0.1, 0.14, 1.38);
  const plinthLedGeom = new THREE.BoxGeometry(plinthW - 0.4, 0.08, 0.16);
  const mainFrameGeom = new THREE.BoxGeometry(3.6, 2.05, 0.45);
  const mainScreenGeom = new THREE.PlaneGeometry(3.2, 1.72);
  const sideMonitorFrameGeom = new THREE.BoxGeometry(1.75, 1.45, 0.36);
  const sideMonitorScreenGeom = new THREE.PlaneGeometry(1.48, 1.22);
  geometries.push(
    plinthGeom, plinthTrimGeom, plinthLedGeom,
    mainFrameGeom, mainScreenGeom, sideMonitorFrameGeom, sideMonitorScreenGeom
  );

  const cPlinth = new THREE.Mesh(plinthGeom, steelDarkMat);
  cPlinth.position.set(0, 0.26, 0.15);
  cPlinth.castShadow = true;
  cPlinth.receiveShadow = true;
  centralGroup.add(cPlinth);

  const cHazardTrim = new THREE.Mesh(plinthTrimGeom, hazardStripeMat);
  cHazardTrim.position.set(0, 0.46, 0.17);
  centralGroup.add(cHazardTrim);

  const cLedBar = new THREE.Mesh(plinthLedGeom, toxicGlowMat);
  cLedBar.position.set(0, 0.08, 0.82);
  centralGroup.add(cLedBar);

  const screenY = Math.min(wallH * 0.58, 1.72);
  const mainFrame = new THREE.Mesh(mainFrameGeom, steelMidMat);
  mainFrame.position.set(0, screenY, 0);
  mainFrame.castShadow = true;
  centralGroup.add(mainFrame);

  const mainScreen = new THREE.Mesh(mainScreenGeom, centerScreenMat);
  mainScreen.position.set(0, screenY, 0.24);
  centralGroup.add(mainScreen);

  // Flanking Side Scientific Screens (DNA & Cellular Biomorph Scan)
  [-2.85, 2.85].forEach((mx, idx) => {
    const sf = new THREE.Mesh(sideMonitorFrameGeom, steelMidMat);
    sf.position.set(mx, screenY - 0.12, -0.04);
    sf.rotation.y = mx < 0 ? 0.14 : -0.14;
    centralGroup.add(sf);

    const scr = new THREE.Mesh(sideMonitorScreenGeom, idx === 0 ? dnaScreenMat : scanScreenMat);
    scr.position.set(0, 0, 0.19);
    sf.add(scr);
  });

  // Glowing green light bar header over central station
  const topBarGeom = new THREE.BoxGeometry(6.8, 0.14, 0.26);
  geometries.push(topBarGeom);
  const topBar = new THREE.Mesh(topBarGeom, toxicGlowMat);
  topBar.position.set(0, screenY + 1.15, 0.15);
  centralGroup.add(topBar);

  group.add(centralGroup);

  // Two Giant Transparent Experimentation Stasis Vats Flanking Center Station
  const vatH = Math.min(wallH * 0.90, 2.85);
  const vatR = 0.88;
  const vatBaseGeom = new THREE.CylinderGeometry(vatR + 0.18, vatR + 0.28, 0.48, 20);
  const vatHazardCollarGeom = new THREE.CylinderGeometry(vatR + 0.14, vatR + 0.16, 0.16, 20);
  const vatGlassGeom = new THREE.CylinderGeometry(vatR, vatR, vatH, 24, 1, true);
  const vatLiquidGeom = new THREE.CylinderGeometry(vatR * 0.84, vatR * 0.84, vatH * 0.92, 20);
  const vatCapGeom = new THREE.CylinderGeometry(vatR + 0.20, vatR + 0.16, 0.36, 20);
  const vatRingGeom = new THREE.TorusGeometry(vatR + 0.06, 0.055, 8, 24);
  vatRingGeom.rotateX(Math.PI / 2);
  const vatStrutGeom = new THREE.CylinderGeometry(0.045, 0.045, vatH + 0.2, 8);
  const biomorphCoreGeom = new THREE.IcosahedronGeometry(0.32, 1);
  const biomorphHaloGeom = new THREE.TorusGeometry(0.42, 0.04, 6, 16);
  const bubbleGeom = new THREE.SphereGeometry(0.055, 8, 6);
  const vatFeedPipeGeom = new THREE.CylinderGeometry(0.14, 0.14, 1.3, 10);
  geometries.push(
    vatBaseGeom, vatHazardCollarGeom, vatGlassGeom, vatLiquidGeom, vatCapGeom,
    vatRingGeom, vatStrutGeom, biomorphCoreGeom, biomorphHaloGeom, bubbleGeom, vatFeedPipeGeom
  );

  interface AnimatedVatSpecimen {
    core: THREE.Group;
    baseY: number;
    bubbles: Array<{ mesh: THREE.Mesh; speed: number; minY: number; maxY: number; phase: number }>;
  }
  const vatSpecimens: AnimatedVatSpecimen[] = [];
  const glassMeshes: THREE.Mesh[] = [];

  const vatXOffset = Math.min(4.75, Math.max(4.15, cols * 0.31));
  [-vatXOffset, vatXOffset].forEach((vxOff, vi) => {
    const vatGroup = new THREE.Group();
    vatGroup.position.set(centerX + vxOff, 0, wallBackZ + 1.05);

    const base = new THREE.Mesh(vatBaseGeom, steelDarkMat);
    base.position.y = 0.24;
    base.castShadow = true;
    base.receiveShadow = true;
    vatGroup.add(base);

    const collar = new THREE.Mesh(vatHazardCollarGeom, hazardStripeMat);
    collar.position.y = 0.54;
    vatGroup.add(collar);

    const liquid = new THREE.Mesh(vatLiquidGeom, toxicLiquidCoreMat);
    liquid.position.y = 0.56 + vatH * 0.46;
    vatGroup.add(liquid);

    const glass = new THREE.Mesh(vatGlassGeom, vatGlassMat);
    glass.position.y = 0.56 + vatH * 0.5;
    glass.renderOrder = 3;
    vatGroup.add(glass);
    glassMeshes.push(glass);

    const cap = new THREE.Mesh(vatCapGeom, steelDarkMat);
    cap.position.y = 0.56 + vatH + 0.16;
    cap.castShadow = true;
    vatGroup.add(cap);

    // Retaining steel rings & glowing green status rings
    for (const ry of [0.68, 0.56 + vatH * 0.5, 0.56 + vatH - 0.12]) {
      const ring = new THREE.Mesh(vatRingGeom, steelMidMat);
      ring.position.y = ry;
      vatGroup.add(ring);
    }

    // 4 External reinforcing tie-rods connecting base to cap
    for (let s = 0; s < 4; s++) {
      const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
      const strut = new THREE.Mesh(vatStrutGeom, steelMidMat);
      strut.position.set(Math.cos(ang) * (vatR + 0.08), 0.56 + vatH * 0.5, Math.sin(ang) * (vatR + 0.08));
      vatGroup.add(strut);
    }

    // Overhead feed pipes linking vat cap into back wall
    const topPipe = new THREE.Mesh(vatFeedPipeGeom, greenPipeMat);
    topPipe.rotation.x = Math.PI / 2;
    topPipe.position.set(0, 0.56 + vatH + 0.18, -0.75);
    vatGroup.add(topPipe);

    const floorPool = new THREE.Mesh(ventGlowPoolGeom, glowPoolMat);
    floorPool.rotation.x = -Math.PI / 2;
    floorPool.scale.setScalar(1.3);
    floorPool.position.set(0, 0.008, 0);
    vatGroup.add(floorPool);

    // Floating Experimental Organic Biomorph Specimen + Rising Bubbles inside vat!
    const coreGroup = new THREE.Group();
    const coreBaseY = 0.56 + vatH * 0.52;
    coreGroup.position.set(0, coreBaseY, 0);

    const bioOrb = new THREE.Mesh(biomorphCoreGeom, toxicGlowMat);
    coreGroup.add(bioOrb);

    const halo1 = new THREE.Mesh(biomorphHaloGeom, acidMatFallback(toxicGlowMat));
    halo1.rotation.x = Math.PI * 0.35;
    coreGroup.add(halo1);

    const halo2 = new THREE.Mesh(biomorphHaloGeom, toxicGlowMat);
    halo2.rotation.y = Math.PI * 0.4;
    halo2.scale.setScalar(0.8);
    coreGroup.add(halo2);

    // Tendrils hanging below biomorph
    for (let t = 0; t < 4; t++) {
      const a = (t / 4) * Math.PI * 2;
      const tendril = new THREE.Mesh(vatStrutGeom, toxicGlowMat);
      tendril.scale.set(0.7, 0.32, 0.7);
      tendril.position.set(Math.cos(a) * 0.18, -0.42, Math.sin(a) * 0.18);
      tendril.rotation.z = Math.cos(a) * 0.18;
      coreGroup.add(tendril);
    }
    mergeStaticGroupMeshes(coreGroup, undefined, geometries);
    vatGroup.add(coreGroup);

    const bubbles: AnimatedVatSpecimen['bubbles'] = [];
    for (let b = 0; b < 6; b++) {
      const bm = new THREE.Mesh(bubbleGeom, toxicGlowMat);
      const a = b * 1.1;
      bm.position.set(Math.cos(a) * 0.42, 0.8 + b * 0.3, Math.sin(a) * 0.42);
      bm.scale.setScalar(0.7 + (b % 3) * 0.3);
      vatGroup.add(bm);
      bubbles.push({
        mesh: bm,
        speed: 0.45 + (b % 3) * 0.18,
        minY: 0.72,
        maxY: 0.56 + vatH - 0.25,
        phase: vi * 2.1 + b * 0.9,
      });
    }

    vatSpecimens.push({ core: coreGroup, baseY: coreBaseY, bubbles });
    group.add(vatGroup);
  });

  // ============================================================================
  // 6. SIDE WALL INDUSTRIAL SYSTEMS, PIPES, PUMPS & ARCHED CONTAINMENT AIRLOCKS
  // ============================================================================
  const hPipeLongGeom = new THREE.CylinderGeometry(0.16, 0.16, roomL + 2, 12);
  const vPipeGeom = new THREE.CylinderGeometry(0.14, 0.14, wallH + 0.5, 10);
  const backPipeGeom = new THREE.CylinderGeometry(0.15, 0.15, roomW + 2, 12);
  const valveWheelGeom = new THREE.TorusGeometry(0.24, 0.045, 6, 14);
  const wallBoxGeom = new THREE.BoxGeometry(0.65, 1.35, 1.45);
  const alertBeaconGeom = new THREE.BoxGeometry(0.28, 0.22, 0.48);
  const greenBarWallGeom = new THREE.BoxGeometry(0.16, 0.14, 1.35);
  const pumpTankGeom = new THREE.CylinderGeometry(0.42, 0.42, 1.65, 14);
  geometries.push(
    hPipeLongGeom, vPipeGeom, backPipeGeom, valveWheelGeom,
    wallBoxGeom, alertBeaconGeom, greenBarWallGeom, pumpTankGeom
  );

  // Horizontal & vertical industrial pipes along North, West, East walls
  [wallH * 0.72, wallH * 0.86].forEach((py, pi) => {
    const bp = new THREE.Mesh(backPipeGeom, pi === 0 ? greenPipeMat : hazardYellowMat);
    bp.rotation.z = Math.PI / 2;
    bp.position.set(centerX, py, wallBackZ + 0.22);
    group.add(bp);

    for (const sx of [wallLeftX + 0.25, wallRightX - 0.25]) {
      const sp = new THREE.Mesh(hPipeLongGeom, pi === 0 ? greenPipeMat : steelMidMat);
      sp.rotation.x = Math.PI / 2;
      sp.position.set(sx, py, (wallBackZ + wallFrontZ) * 0.5);
      group.add(sp);
    }
  });

  // Side Wall Equipment Modules, Red Warning Lights, Electrical Cabinets & Circulation Pumps
  const alertBeacons: THREE.Mesh[] = [];
  const sideBayZs = [northEdge + 0.6, northEdge + 4.4, centerZ + 4.2];
  for (const side of [-1, 1] as const) {
    const wx = side < 0 ? wallLeftX : wallRightX;
    const inDir = side < 0 ? 1 : -1;

    sideBayZs.forEach((bz, bi) => {
      // Industrial control cabinet + vertical feed pipe + valve handwheel
      const cab = new THREE.Mesh(wallBoxGeom, steelDarkMat);
      cab.position.set(wx + inDir * 0.32, 0.85, bz);
      cab.castShadow = true;
      group.add(cab);

      const vp = new THREE.Mesh(vPipeGeom, bi % 2 === 0 ? greenPipeMat : steelMidMat);
      vp.position.set(wx + inDir * 0.26, wallH * 0.5, bz + 1.05);
      group.add(vp);

      const wheel = new THREE.Mesh(valveWheelGeom, bi % 2 === 0 ? redValveMat : brassValveMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(wx + inDir * 0.45, 1.45, bz + 1.05);
      group.add(wheel);

      // Green LED status bar on cabinet + Red Alert Wall Sconce
      const gBar = new THREE.Mesh(greenBarWallGeom, toxicGlowMat);
      gBar.position.set(wx + inDir * 0.66, 1.25, bz);
      group.add(gBar);

      const alert = new THREE.Mesh(alertBeaconGeom, redAlertMat);
      alert.position.set(wx + inDir * 0.35, wallH * 0.62, bz);
      group.add(alert);
      alertBeacons.push(alert);

      // Chemical Filter Reservoir Cylinder beside cabinet
      const tank = new THREE.Mesh(pumpTankGeom, steelMidMat);
      tank.position.set(wx + inDir * 0.48, 0.82, bz - 1.1);
      tank.castShadow = true;
      group.add(tank);

      const tankBand = new THREE.Mesh(vatRingGeom, toxicGlowMat);
      tankBand.scale.setScalar(0.48);
      tankBand.position.set(wx + inDir * 0.48, 1.38, bz - 1.1);
      group.add(tankBand);
    });
  }

  // Prominent Arched Yellow/Black Containment Airlock Doors on West & East Side Walls (Reference Image 2)
  const airlockZ = centerZ + 1.5;
  const airlockArchGeom = new THREE.BoxGeometry(0.75, 2.35, 2.75);
  const airlockStripGeom = new THREE.BoxGeometry(0.79, 2.25, 2.65);
  const airlockGlowGeom = new THREE.BoxGeometry(0.45, 1.85, 1.85);
  geometries.push(airlockArchGeom, airlockStripGeom, airlockGlowGeom);

  for (const side of [-1, 1] as const) {
    const wx = side < 0 ? wallLeftX : wallRightX;
    const inDir = side < 0 ? 1 : -1;

    const arch = new THREE.Mesh(airlockArchGeom, steelDarkMat);
    arch.position.set(wx + inDir * 0.24, 1.18, airlockZ);
    group.add(arch);

    const stripeFrame = new THREE.Mesh(airlockStripGeom, hazardStripeMat);
    stripeFrame.position.set(wx + inDir * 0.28, 1.18, airlockZ);
    group.add(stripeFrame);

    const innerGlow = new THREE.Mesh(airlockGlowGeom, toxicGlowMat);
    innerGlow.position.set(wx + inDir * 0.48, 0.96, airlockZ);
    group.add(innerGlow);

    const lockAlert = new THREE.Mesh(alertBeaconGeom, redAlertMat);
    lockAlert.position.set(wx + inDir * 0.56, 2.48, airlockZ);
    group.add(lockAlert);
    alertBeacons.push(lockAlert);
  }

  // ============================================================================
  // 7. SUSPENDED OVERHEAD MONORAIL TRANSPORT + 4 TRANSFER BLAST DOORS + CRATES
  // ============================================================================
  // Left track: crates travel FRONT -> BACK (+Z -> -Z)
  // Right track: crates travel BACK -> FRONT (-Z -> +Z)
  const doorZNorth = wallBackZ + 0.35;
  const doorZSouth = wallFrontZ + 0.15;
  const trackSpan = doorZSouth - doorZNorth;

  interface BlastDoor {
    portalX: number;
    portalZ: number;
    doorL: THREE.Mesh;
    doorR: THREE.Mesh;
  }
  const blastDoors: BlastDoor[] = [];

  const portalFrameGeom = new THREE.BoxGeometry(2.8, 3.05, 0.65);
  const portalStripeGeom = new THREE.BoxGeometry(2.85, 0.38, 0.68);
  const portalTunnelGeom = new THREE.BoxGeometry(2.25, 2.65, 1.8);
  const portalPanelGeom = new THREE.BoxGeometry(1.02, 2.45, 0.22);
  const portalGlowBarGeom = new THREE.BoxGeometry(1.9, 0.14, 0.14);
  geometries.push(portalFrameGeom, portalStripeGeom, portalTunnelGeom, portalPanelGeom, portalGlowBarGeom);

  const createTransferPortal = (px: number, pz: number, rotY: number) => {
    const portal = new THREE.Group();
    portal.position.set(px, 0, pz);
    portal.rotation.y = rotY;

    const tunnel = new THREE.Mesh(portalTunnelGeom, tunnelDarkMat);
    tunnel.position.set(0, 1.35, -0.9);
    portal.add(tunnel);

    const frame = new THREE.Mesh(portalFrameGeom, steelDarkMat);
    frame.position.set(0, 1.52, 0);
    portal.add(frame);

    const stripe = new THREE.Mesh(portalStripeGeom, hazardStripeMat);
    stripe.position.set(0, 2.95, 0.02);
    portal.add(stripe);

    const authGlow = new THREE.Mesh(portalGlowBarGeom, toxicGlowMat);
    authGlow.position.set(0, 2.62, 0.35);
    portal.add(authGlow);

    const doorL = new THREE.Mesh(portalPanelGeom, wallArmorMat);
    doorL.position.set(-0.52, 1.32, 0.14);
    portal.add(doorL);

    const doorR = new THREE.Mesh(portalPanelGeom, wallArmorMat);
    doorR.position.set(0.52, 1.32, 0.14);
    portal.add(doorR);

    group.add(portal);
    blastDoors.push({ portalX: px, portalZ: pz, doorL, doorR });
  };

  createTransferPortal(trackLeftX, doorZNorth, 0);
  createTransferPortal(trackLeftX, doorZSouth, Math.PI);
  createTransferPortal(trackRightX, doorZNorth, 0);
  createTransferPortal(trackRightX, doorZSouth, Math.PI);

  // Suspended Yellow I-Beam Monorail Tracks Anchored by Cantilever Brackets to Side Walls
  const railBeamGeom = new THREE.BoxGeometry(0.32, 0.38, trackSpan + 1.2);
  const railYellowCapGeom = new THREE.BoxGeometry(0.38, 0.12, trackSpan + 1.2);
  geometries.push(railBeamGeom, railYellowCapGeom);

  for (const side of [-1, 1] as const) {
    const tx = side < 0 ? trackLeftX : trackRightX;
    const wx = side < 0 ? wallLeftX : wallRightX;
    const bracketSpan = Math.abs(wx - tx) + 0.3;

    const beam = new THREE.Mesh(railBeamGeom, steelDarkMat);
    beam.position.set(tx, trackHeight, (doorZNorth + doorZSouth) * 0.5);
    beam.castShadow = true;
    group.add(beam);

    const yellowTop = new THREE.Mesh(railYellowCapGeom, hazardYellowMat);
    yellowTop.position.set(tx, trackHeight + 0.22, (doorZNorth + doorZSouth) * 0.5);
    group.add(yellowTop);

    const armGeom = new THREE.BoxGeometry(bracketSpan, 0.24, 0.26);
    const braceGeom = new THREE.BoxGeometry(bracketSpan * 1.08, 0.14, 0.16);
    geometries.push(armGeom, braceGeom);

    for (let rz = doorZNorth + 1.6; rz <= doorZSouth - 1.2; rz += 4.4) {
      const arm = new THREE.Mesh(armGeom, hazardYellowMat);
      arm.position.set((tx + wx) * 0.5, trackHeight + 0.22, rz);
      arm.castShadow = true;
      group.add(arm);

      const brace = new THREE.Mesh(braceGeom, steelMidMat);
      brace.position.set((tx + wx) * 0.5, trackHeight - 0.38, rz);
      brace.rotation.z = side < 0 ? 0.36 : -0.36;
      group.add(brace);
    }
  }

  // Suspended Motorized Trolley, Hoist Cable, Hook Block & Radioactive Cubic Crate
  interface MovingCrate {
    groupNode: THREE.Group;
    dangleNode: THREE.Group;
    side: 'left' | 'right';
    offset: number;
    currentZ: number;
  }
  const movingCrates: MovingCrate[] = [];

  const trolleyGeom = new THREE.BoxGeometry(0.68, 0.34, 0.96);
  const trolleyBeaconGeom = new THREE.CylinderGeometry(0.10, 0.10, 0.14, 10);
  const cableGeom = new THREE.CylinderGeometry(0.04, 0.04, 1.35, 8);
  const pulleyGeom = new THREE.BoxGeometry(0.46, 0.44, 0.46);
  const clawGeom = new THREE.TorusGeometry(0.22, 0.06, 8, 12, Math.PI * 1.25);
  const crateBodyGeom = new THREE.BoxGeometry(1.42, 1.42, 1.42);
  const crateCornerGeom = new THREE.BoxGeometry(1.50, 0.24, 1.50);
  geometries.push(trolleyGeom, trolleyBeaconGeom, cableGeom, pulleyGeom, clawGeom, crateBodyGeom, crateCornerGeom);

  const spawnSuspendedCrate = (side: 'left' | 'right', offset: number) => {
    const crateGroup = new THREE.Group();

    const trolley = new THREE.Mesh(trolleyGeom, steelMidMat);
    trolley.position.y = trackHeight;
    crateGroup.add(trolley);

    const tLed = new THREE.Mesh(trolleyBeaconGeom, toxicGlowMat);
    tLed.position.set(0, trackHeight + 0.22, 0);
    crateGroup.add(tLed);

    const dangle = new THREE.Group();
    dangle.position.set(0, trackHeight, 0);

    const cable = new THREE.Mesh(cableGeom, steelMidMat);
    cable.position.y = -0.68;
    dangle.add(cable);

    const pulley = new THREE.Mesh(pulleyGeom, hazardYellowMat);
    pulley.position.y = -1.35;
    dangle.add(pulley);

    const claw = new THREE.Mesh(clawGeom, steelMidMat);
    claw.rotation.y = Math.PI / 2;
    claw.position.set(0, -1.62, 0);
    dangle.add(claw);

    const body = new THREE.Mesh(crateBodyGeom, crateMat);
    body.position.y = -2.42;
    body.castShadow = true;
    dangle.add(body);

    for (const cy of [-1.82, -3.02]) {
      const capRing = new THREE.Mesh(crateCornerGeom, hazardYellowMat);
      capRing.position.y = cy;
      dangle.add(capRing);
    }

    crateGroup.add(dangle);
    attachInvertedHullOutline(crateGroup, 1.035, 0x05080b);
    const dangleClones = consolidateSolidMaterialsForBatching(dangle);
    mergeStaticGroupMeshes(dangle, undefined, geometries);
    cleanupMergedVertexClones(dangleClones, geometries);
    const crateExclude = new Set([dangle]);
    const crateClones = consolidateSolidMaterialsForBatching(crateGroup, crateExclude);
    mergeStaticGroupMeshes(crateGroup, crateExclude, geometries);
    cleanupMergedVertexClones(crateClones, geometries);
    group.add(crateGroup);

    movingCrates.push({
      groupNode: crateGroup,
      dangleNode: dangle,
      side,
      offset,
      currentZ: side === 'left' ? doorZSouth : doorZNorth,
    });
  };

  for (let i = 0; i < 3; i++) {
    spawnSuspendedCrate('left', i / 3);
    spawnSuspendedCrate('right', i / 3);
  }

  // ============================================================================
  // 8. LOWER-LEFT & LOWER-RIGHT SCIENTIFIC CONTROL TERMINALS
  // ============================================================================
  const consoleZ = southEdge - 0.45;
  const consoleXOff = 3.8 + cols * 0.04;
  const deskBaseGeom = new THREE.BoxGeometry(2.45, 0.85, 1.25);
  const deskSlopeGeom = new THREE.BoxGeometry(2.35, 0.16, 0.92);
  const monFrameGeom = new THREE.BoxGeometry(1.12, 0.86, 0.14);
  const monScreenGeom = new THREE.PlaneGeometry(0.96, 0.72);
  const keyboardGeom = new THREE.BoxGeometry(0.95, 0.06, 0.36);
  const vialPedestalGeom = new THREE.CylinderGeometry(0.18, 0.22, 0.36, 12);
  const vialGlassGeom = new THREE.CylinderGeometry(0.14, 0.14, 0.68, 12, 1, true);
  const vialLiquidGeom = new THREE.CylinderGeometry(0.11, 0.11, 0.56, 10);
  const vialCapGeom = new THREE.CylinderGeometry(0.16, 0.15, 0.10, 12);
  geometries.push(
    deskBaseGeom, deskSlopeGeom, monFrameGeom, monScreenGeom,
    keyboardGeom, vialPedestalGeom, vialGlassGeom, vialLiquidGeom, vialCapGeom
  );

  [-1, 1].forEach((side, ci) => {
    const consoleGroup = new THREE.Group();
    const cx = side < 0 ? westEdge - consoleXOff : eastEdge + consoleXOff;
    consoleGroup.position.set(cx, 0, consoleZ);
    consoleGroup.rotation.y = side < 0 ? 0.52 : -0.52;

    const desk = new THREE.Mesh(deskBaseGeom, steelDarkMat);
    desk.position.y = 0.42;
    desk.castShadow = true;
    desk.receiveShadow = true;
    consoleGroup.add(desk);

    const trim = new THREE.Mesh(deskSlopeGeom, hazardStripeMat);
    trim.position.set(0, 0.86, 0.08);
    trim.rotation.x = 0.12;
    consoleGroup.add(trim);

    // Dual Scientific Monitors (DNA & Anatomical Biometric Scan)
    [-0.58, 0.58].forEach((mx, mi) => {
      const mf = new THREE.Mesh(monFrameGeom, steelMidMat);
      mf.position.set(mx, 1.32, -0.22);
      mf.rotation.x = -0.32;
      mf.rotation.y = mx < 0 ? 0.10 : -0.10;
      mf.castShadow = true;
      consoleGroup.add(mf);

      const ms = new THREE.Mesh(monScreenGeom, (ci + mi) % 2 === 0 ? dnaScreenMat : scanScreenMat);
      ms.position.set(0, 0, 0.08);
      mf.add(ms);
    });

    // Illuminated Keyboard + Status Buttons
    const kb = new THREE.Mesh(keyboardGeom, steelMidMat);
    kb.position.set(0, 0.96, 0.25);
    kb.rotation.x = 0.15;
    consoleGroup.add(kb);

    const ledStrip = new THREE.Mesh(vialCapGeom, toxicGlowMat);
    ledStrip.scale.set(3.2, 0.5, 0.35);
    ledStrip.position.set(0, 0.99, 0.08);
    consoleGroup.add(ledStrip);

    // Cluster of 3 Glowing Green Sample Cylinders beside the Terminal
    const vialOffsets = [
      { vx: side < 0 ? 1.48 : -1.48, vz: -0.12, s: 1.0 },
      { vx: side < 0 ? 1.84 : -1.84, vz: 0.18, s: 0.86 },
      { vx: side < 0 ? 1.42 : -1.42, vz: 0.38, s: 0.92 },
    ];
    vialOffsets.forEach((vo) => {
      const ped = new THREE.Mesh(vialPedestalGeom, steelDarkMat);
      ped.position.set(vo.vx, 0.18, vo.vz);
      consoleGroup.add(ped);

      const liq = new THREE.Mesh(vialLiquidGeom, toxicLiquidCoreMat);
      liq.scale.setScalar(vo.s);
      liq.position.set(vo.vx, 0.36 + 0.28 * vo.s, vo.vz);
      consoleGroup.add(liq);

      const gl = new THREE.Mesh(vialGlassGeom, vatGlassMat);
      gl.scale.setScalar(vo.s);
      gl.position.set(vo.vx, 0.36 + 0.34 * vo.s, vo.vz);
      gl.renderOrder = 3;
      consoleGroup.add(gl);
      glassMeshes.push(gl);

      const cap = new THREE.Mesh(vialCapGeom, steelMidMat);
      cap.scale.setScalar(vo.s);
      cap.position.set(vo.vx, 0.36 + 0.68 * vo.s, vo.vz);
      consoleGroup.add(cap);
    });

    group.add(consoleGroup);
  });

  // ============================================================================
  // 9. BAKED CONTAINMENT GREEN FAKE LIGHTS + STATIC ARCHITECTURE MERGE
  // ============================================================================
  const bioFakeLights: FakeColoredLight[] = [
    { x: centerX, y: 3.4, z: wallBackZ + 2.0, color: 0x4ade80, radius: 18, intensity: 0.72 },
    { x: trackLeftX, y: 3.2, z: centerZ, color: 0x22c55e, radius: 16, intensity: 0.65 },
    { x: trackRightX, y: 3.2, z: centerZ, color: 0x22c55e, radius: 16, intensity: 0.65 },
  ];

  const exclude = new Set<THREE.Object3D>();
  movingCrates.forEach((mc) => exclude.add(mc.groupNode));
  blastDoors.forEach((bd) => {
    exclude.add(bd.doorL);
    exclude.add(bd.doorR);
  });
  vatSpecimens.forEach((vs) => {
    exclude.add(vs.core);
    vs.bubbles.forEach((b) => exclude.add(b.mesh));
  });
  vaporPlumes.forEach((vp) => exclude.add(vp.mesh));

  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }

  const bioClones = consolidateSolidMaterialsForBatching(group, exclude);
  bakeFakeLightsIntoGroup(group, bioFakeLights, exclude);
  mergeStaticGroupMeshes(group, exclude, geometries);
  cleanupMergedVertexClones(bioClones, geometries);
  group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.material === vatGlassMat) {
      m.renderOrder = 3;
    }
  });

  // Freeze static transform matrices across lab hierarchy (keep moving crates, doors, specimens, bubbles, vapor dynamic)
  const dynamicSet = new Set<THREE.Object3D>();
  movingCrates.forEach((mc) => {
    dynamicSet.add(mc.groupNode);
    dynamicSet.add(mc.dangleNode);
  });
  blastDoors.forEach((bd) => {
    dynamicSet.add(bd.doorL);
    dynamicSet.add(bd.doorR);
  });
  vatSpecimens.forEach((vs) => {
    dynamicSet.add(vs.core);
    vs.bubbles.forEach((b) => dynamicSet.add(b.mesh));
  });
  vaporPlumes.forEach((vp) => dynamicSet.add(vp.mesh));

  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group && !dynamicSet.has(obj)) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  const cycleDuration = 16.0;
  const pauseDuration = 2.4;
  const pauseInterval = 8.0;

  const update = (deltaTime: number, time: number) => {
    const dt = Math.min(0.1, deltaTime > 0 ? deltaTime : 0.016);
    const swayDamp = Math.exp(-dt * 8.0);
    // 1. Suspended Radioactive Crates:
    // Left side travels FRONT (+Z) -> BACK (-Z); Right side travels BACK (-Z) -> FRONT (+Z)
    for (let i = 0; i < movingCrates.length; i++) {
      const mc = movingCrates[i];
      const trackX = mc.side === 'left' ? trackLeftX : trackRightX;
      const crateTime = time + mc.offset * cycleDuration;
      const cycleTime = crateTime % pauseInterval;
      const isPaused = cycleTime < pauseDuration;

      const totalPauses = Math.floor(crateTime / pauseInterval);
      const activeTravel = totalPauses * (pauseInterval - pauseDuration) + (isPaused ? 0 : cycleTime - pauseDuration);
      const speed = trackSpan / (cycleDuration - (cycleDuration / pauseInterval) * pauseDuration);
      const rawDist = (activeTravel * speed) % trackSpan;

      mc.currentZ = mc.side === 'left' ? doorZSouth - rawDist : doorZNorth + rawDist;
      mc.groupNode.position.set(trackX, 0, mc.currentZ);

      if (isPaused) {
        const pFrac = cycleTime / pauseDuration;
        const decay = Math.exp(-pFrac * 2.1);
        const sway = Math.sin(cycleTime * 6.2) * 0.20 * decay;
        mc.dangleNode.rotation.z = mc.side === 'left' ? sway : -sway;
        mc.dangleNode.rotation.x = Math.cos(cycleTime * 5.0) * 0.11 * decay;
      } else {
        mc.dangleNode.rotation.z *= swayDamp;
        mc.dangleNode.rotation.x *= swayDamp;
      }
    }

    // 2. Proximity-Driven Sliding Containment Blast Doors
    for (let i = 0; i < blastDoors.length; i++) {
      const bd = blastDoors[i];
      let minDist = 999;
      for (let j = 0; j < movingCrates.length; j++) {
        const mc = movingCrates[j];
        const mcX = mc.side === 'left' ? trackLeftX : trackRightX;
        if (Math.abs(mcX - bd.portalX) < 0.5) {
          const d = Math.abs(mc.currentZ - bd.portalZ);
          if (d < minDist) minDist = d;
        }
      }
      const openRadius = 2.8;
      let openFactor = 0;
      if (minDist < openRadius) {
        const u = 1 - minDist / openRadius;
        openFactor = u * u * (3 - 2 * u);
      }
      const slide = openFactor * 0.88;
      bd.doorL.position.x = -0.52 - slide;
      bd.doorR.position.x = 0.52 + slide;
    }

    // 3. Stasis Vat Floating Biomorphs & Rising Bubbles
    for (let i = 0; i < vatSpecimens.length; i++) {
      const vs = vatSpecimens[i];
      vs.core.position.y = vs.baseY + Math.sin(time * 1.4 + i * 2.1) * 0.12;
      vs.core.rotation.y = time * 0.65 * (i === 0 ? 1 : -1);
      vs.core.rotation.z = Math.sin(time * 1.1 + i) * 0.12;

      for (let b = 0; b < vs.bubbles.length; b++) {
        const bub = vs.bubbles[b];
        const span = Math.max(0.4, bub.maxY - bub.minY);
        const prog = ((time * bub.speed + bub.phase) % span) / span;
        bub.mesh.position.y = bub.minY + prog * span;
      }
    }

    // 4. Floor Vent Steam Plumes
    for (let i = 0; i < vaporPlumes.length; i++) {
      const vp = vaporPlumes[i];
      const cyc = (time * 0.48 + vp.phase) % 1;
      vp.mesh.position.y = vp.baseY + cyc * 1.1;
      vp.mesh.scale.setScalar(0.65 + cyc * 0.85);
      vp.mesh.rotation.z = time * 0.35 + vp.phase;
    }

    // 5. Emergency Alert Light Pulse
    const pulse = 1.4 + Math.max(0, Math.sin(time * 4.2)) * 1.45;
    redAlertMat.emissiveIntensity = pulse;
  };

  return {
    group,
    update,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

function acidMatFallback(mat: THREE.Material): THREE.Material {
  return mat;
}
