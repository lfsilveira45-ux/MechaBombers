import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getLavaVolcanoPositions } from '../../game/constants';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import { makeRng, createTexture, createNormalMapTexture } from './backgroundTextureUtils';
import { mergeStaticGroupMeshes } from '../outlineUtils';
import {
  bakeFakeLightsIntoGroup,
  cleanupMergedVertexClones,
  consolidateSolidMaterialsForBatching,
  createStylizedMaterial,
  type FakeColoredLight,
} from '../stylizedLighting';

function createStoryLavaOceanBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const isLowQuality = options?.graphicsPreset === 'performance' || Boolean(options?.isMobile);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const oceanUniforms = { uTime: { value: 0 } };

  // 1. VAST ANIMATED OCEAN OF MAGMA (Y = -0.44 beneath the 7 sculpted volcanic rock islands)
  const oceanW = cols + 165;
  const oceanD = rows + 150;
  const segX = isLowQuality ? 64 : 112;
  const segZ = isLowQuality ? 48 : 80;
  const oceanGeom = new THREE.PlaneGeometry(oceanW, oceanD, segX, segZ);
  oceanGeom.rotateX(-Math.PI / 2);
  oceanGeom.translate(centerX, -0.44, centerZ);
  geometries.push(oceanGeom);

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: oceanUniforms.uTime,
      uCenter: { value: new THREE.Vector2(centerX, centerZ) },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveH;
      void main() {
        vec3 pos = position;
        float swell = sin(pos.x * 0.24 + uTime * 1.15) * cos(pos.z * 0.21 - uTime * 0.92) * 0.048
                    + sin((pos.x + pos.z) * 0.42 - uTime * 1.65) * 0.024;
        pos.y += swell;
        vWaveH = swell;
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uCenter;
      varying vec3 vWorldPos;
      varying float vWaveH;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise2(p);
          p = p * 2.07 + vec2(13.1, 7.7);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        vec2 flow1 = vec2(uTime * 0.12, -uTime * 0.08);
        vec2 flow2 = vec2(-uTime * 0.07, uTime * 0.11);

        // Domain-warped magma convection & drifting cooled crust plates
        vec2 warp = vec2(
          fbm(wp * 0.14 + flow1),
          fbm(wp * 0.14 + flow2 + vec2(5.2, 1.3))
        );
        float magmaCell = fbm(wp * 0.22 + warp * 2.25 + flow1 * 0.65);
        float crustSignal = fbm(wp * 0.36 - warp * 1.45 + flow2 * 0.5);

        // Sharp incandescent cracks + broad molten rivers around floating basalt crust
        float crack = smoothstep(0.46, 0.64, magmaCell) + smoothstep(0.60, 0.78, crustSignal) * 0.55;
        float heat = clamp(crack * 0.85 + vWaveH * 1.8 + 0.12, 0.0, 1.25);

        // Bubbling lava eruption hotspots
        float bubbleNoise = noise2(wp * 0.65 + vec2(uTime * 0.25, -uTime * 0.2));
        float bubblePulse = pow(max(0.0, sin(bubbleNoise * 12.0 + uTime * 2.8)), 10.0) * 0.65;
        heat = clamp(heat + bubblePulse, 0.0, 1.35);

        vec3 darkCrust = vec3(0.10, 0.04, 0.04);
        vec3 deepCrimson = vec3(0.62, 0.10, 0.02);
        vec3 moltenOrange = vec3(1.00, 0.36, 0.03);
        vec3 incandescent = vec3(1.00, 0.86, 0.28);

        vec3 col = mix(darkCrust, deepCrimson, smoothstep(0.15, 0.45, heat));
        col = mix(col, moltenOrange, smoothstep(0.40, 0.74, heat));
        col = mix(col, incandescent, smoothstep(0.76, 1.15, heat));

        // Distance haze blending cleanly into dark crimson volcanic horizon
        float dist = length((wp - uCenter) * vec2(0.72, 1.0));
        float haze = smoothstep(76.0, 148.0, dist);
        vec3 horizonCol = vec3(0.12, 0.03, 0.025);
        col = mix(col, horizonCol, haze * 0.82);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  materials.push(oceanMat);
  const oceanMesh = new THREE.Mesh(oceanGeom, oceanMat);
  oceanMesh.renderOrder = 0;
  oceanMesh.matrixAutoUpdate = false;
  oceanMesh.updateMatrix();
  group.add(oceanMesh);

  // 2. DISTANT JAGGED VOLCANIC MOUNTAIN PEAKS & OUTER SEA STACKS FRAMING THE CALDERA OCEAN
  const rng = makeRng(88412);
  const peakMat = createStylizedMaterial('matte', {
    color: 0x261a1c,
    roughness: 0.92,
    metalness: 0.08,
  });
  const magmaSpillMat = new THREE.MeshStandardMaterial({
    color: 0xff6b1a,
    emissive: 0xff4500,
    emissiveIntensity: 1.95,
    roughness: 0.22,
  });
  materials.push(peakMat, magmaSpillMat);

  const peakGeoms: THREE.BufferGeometry[] = [];
  const rimSpillGeoms: THREE.BufferGeometry[] = [];
  const addOuterMountain = (mx: number, mz: number, radius: number, height: number, hasCraterGlow: boolean) => {
    const segs = 7;
    const cone = new THREE.ConeGeometry(radius, height, segs, 3);
    const pos = cone.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const hFrac = (py + height * 0.5) / height;
      const jitter = 1 + (Math.sin(px * 0.7 + mx) * 0.18 + Math.cos(pz * 0.7 + mz) * 0.18) * (1.1 - hFrac * 0.5);
      pos.setXYZ(i, px * jitter, py, pz * jitter);
    }
    cone.computeVertexNormals();
    cone.translate(mx, -0.5 + height * 0.45, mz);
    peakGeoms.push(cone.toNonIndexed());
    cone.dispose();

    if (hasCraterGlow) {
      const glowRing = new THREE.CylinderGeometry(radius * 0.22, radius * 0.14, 0.35, 8);
      glowRing.translate(mx, height * 0.85 - 0.5, mz);
      rimSpillGeoms.push(glowRing.toNonIndexed());
      glowRing.dispose();
    }
  };

  // Ring of distant volcanic silhouettes & sea stacks outside playable boundaries
  for (let i = 0; i < 42; i++) {
    const side = i % 4;
    let mx = centerX;
    let mz = centerZ;
    if (side === 0) {
      mx = -16 + rng() * (cols + 32);
      mz = -14 - rng() * 24;
    } else if (side === 1) {
      mx = -16 + rng() * (cols + 32);
      mz = rows + 13 + rng() * 22;
    } else if (side === 2) {
      mx = -13 - rng() * 26;
      mz = -10 + rng() * (rows + 20);
    } else {
      mx = cols + 13 + rng() * 26;
      mz = -10 + rng() * (rows + 20);
    }
    const rad = 4.2 + rng() * 5.8;
    const h = 5.5 + rng() * 9.5;
    addOuterMountain(mx, mz, rad, h, i % 3 === 0);
  }
  if (peakGeoms.length > 0) {
    const mergedPeaks = BufferGeometryUtils.mergeGeometries(peakGeoms, false);
    peakGeoms.forEach((g) => g.dispose());
    geometries.push(mergedPeaks);
    const peaksMesh = new THREE.Mesh(mergedPeaks, peakMat);
    peaksMesh.receiveShadow = shadowsEnabled;
    peaksMesh.matrixAutoUpdate = false;
    peaksMesh.updateMatrix();
    group.add(peaksMesh);
  }
  if (rimSpillGeoms.length > 0) {
    const mergedSpills = BufferGeometryUtils.mergeGeometries(rimSpillGeoms, false);
    rimSpillGeoms.forEach((g) => g.dispose());
    geometries.push(mergedSpills);
    const spillMesh = new THREE.Mesh(mergedSpills, magmaSpillMat);
    spillMesh.matrixAutoUpdate = false;
    spillMesh.updateMatrix();
    group.add(spillMesh);
  }

  // 3. VOLCANIC ASH-EMBER HORIZON SKY BACKDROP
  const skyTex = createTexture(512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a0406');
    grad.addColorStop(0.45, '#1e0809');
    grad.addColorStop(0.82, '#5c1408');
    grad.addColorStop(1, '#c93a09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'lava_story_sky_v2');
  const skyGeom = new THREE.PlaneGeometry(cols + 200, 62);
  geometries.push(skyGeom);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex });
  materials.push(skyMat);
  const skyMesh = new THREE.Mesh(skyGeom, skyMat);
  skyMesh.position.set(centerX, 24, -46);
  skyMesh.matrixAutoUpdate = false;
  skyMesh.updateMatrix();
  group.add(skyMesh);

  // 4. RISING VOLCANIC EMBER SPARKS & BILLOWING CALDERA SMOKE PLUMES
  const emberDotTex = createTexture(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(255, 252, 210, 1.0)');
    grad.addColorStop(0.35, 'rgba(255, 155, 38, 0.88)');
    grad.addColorStop(1, 'rgba(255, 65, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'lava_story_ember_dot_v1');

  const emberCount = isLowQuality ? 130 : 260;
  const emberPos = new Float32Array(emberCount * 3);
  const emberParams = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = -6 + rng() * (cols + 12);
    emberPos[i * 3 + 1] = 0.25 + rng() * 5.2;
    emberPos[i * 3 + 2] = -6 + rng() * (rows + 12);
    emberParams[i * 3] = rng() * Math.PI * 2;
    emberParams[i * 3 + 1] = 0.14 + rng() * 0.26;
    emberParams[i * 3 + 2] = 0.35 + rng() * 0.65;
  }
  const emberGeom = new THREE.BufferGeometry();
  emberGeom.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  emberGeom.setAttribute('aEmber', new THREE.BufferAttribute(emberParams, 3));
  geometries.push(emberGeom);

  const emberMat = new THREE.PointsMaterial({
    map: emberDotTex,
    color: 0xffb340,
    size: 0.34,
    transparent: true,
    opacity: 0.86,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  emberMat.customProgramCacheKey = () => 'lava_story_embers_v1';
  emberMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec3 aEmber;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float cycle = mod(aEmber.x * 0.17 + uTime * aEmber.y, 1.0);
        transformed.x += sin(uTime * 1.1 + aEmber.x) * aEmber.z;
        transformed.y = -0.15 + mod(position.y + cycle * 5.4, 5.8);
        transformed.z += cos(uTime * 0.85 + aEmber.x) * aEmber.z;`
      );
  };
  materials.push(emberMat);
  const emberPoints = new THREE.Points(emberGeom, emberMat);
  emberPoints.frustumCulled = false;
  group.add(emberPoints);

  // Caldera smoke puffs over volcanoes & NW lava waterfall
  const smokeTex = createTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
    grad.addColorStop(0, 'rgba(130, 96, 92, 0.55)');
    grad.addColorStop(0.5, 'rgba(84, 58, 58, 0.32)');
    grad.addColorStop(1, 'rgba(42, 26, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'lava_story_smoke_v1');

  const smokeAnchors: Array<[number, number, number]> = [
    [28, 13, 2.2], [42, 14, 3.3], [119, 14, 3.4], [4, 24, 3.0],
    [5, 82, 3.0], [39, 88, 3.2], [84, 52, 2.4], [167, 81, 3.2],
  ];
  const smokeTotal = smokeAnchors.length * 6;
  const smokePos = new Float32Array(smokeTotal * 3);
  const smokeAttr = new Float32Array(smokeTotal * 4);
  let si = 0;
  for (const [ax, az, baseY] of smokeAnchors) {
    for (let k = 0; k < 6; k++) {
      smokePos[si * 3] = ax + (rng() - 0.5) * 1.1;
      smokePos[si * 3 + 1] = baseY;
      smokePos[si * 3 + 2] = az + (rng() - 0.5) * 1.1;
      smokeAttr[si * 4] = k / 6 + rng() * 0.14;
      smokeAttr[si * 4 + 1] = 0.14 + rng() * 0.08;
      smokeAttr[si * 4 + 2] = (rng() - 0.5) * 1.6;
      smokeAttr[si * 4 + 3] = 3.2 + rng() * 2.2;
      si++;
    }
  }
  const smokeGeom = new THREE.BufferGeometry();
  smokeGeom.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  smokeGeom.setAttribute('aSmoke', new THREE.BufferAttribute(smokeAttr, 4));
  geometries.push(smokeGeom);

  const smokeMat = new THREE.PointsMaterial({
    map: smokeTex,
    color: 0xb8a3a0,
    size: 4.2,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  smokeMat.customProgramCacheKey = () => 'lava_story_smoke_pts_v1';
  smokeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec4 aSmoke;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sC = mod(aSmoke.x + uTime * aSmoke.y, 1.0);
        transformed.x += aSmoke.z * sC + sin(uTime * 1.2 + aSmoke.x * 6.0) * 0.45 * sC;
        transformed.y += sC * aSmoke.w;
        transformed.z += cos(uTime * 0.9 + aSmoke.x * 5.0) * 0.35 * sC;`
      );
  };
  materials.push(smokeMat);
  const smokePoints = new THREE.Points(smokeGeom, smokeMat);
  smokePoints.frustumCulled = false;
  group.add(smokePoints);

  return {
    group,
    update: (_deltaTime: number, time: number) => {
      oceanUniforms.uTime.value = time;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function createLavaBackground(
  group: THREE.Group,
  cols: number,
  rows: number,
  centerX: number,
  centerZ: number,
  options?: BackgroundBuildOptions
): ArenaBackgroundController {
  if (options?.isStoryOpenWorld) {
    return createStoryLavaOceanBackground(group, cols, rows, centerX, centerZ, options);
  }
  const shadowsEnabled = options?.shadowsEnabled ?? true;
  const isLowQuality = options?.graphicsPreset === 'performance' || Boolean(options?.isMobile);
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Battle arena + stadium curbs + corner pylons occupy X in [-1.5, cols + 0.5], Z in [-1.5, rows + 0.5]
  const ARENA_MIN_X = -1.5;
  const ARENA_MAX_X = cols + 0.5;
  const ARENA_MIN_Z = -1.5;
  const ARENA_MAX_Z = rows + 0.5;

  const isOutsideArena = (x: number, z: number, pad = 0.25) =>
    x < ARENA_MIN_X - pad || x > ARENA_MAX_X + pad || z < ARENA_MIN_Z - pad || z > ARENA_MAX_Z + pad;

  // Two meandering eroded lava river centerlines & organic varying half-widths
  const getWestRiverX = (z: number) =>
    -7.85 + Math.sin(z * 0.21 + 0.5) * 0.72 + Math.cos(z * 0.105 - 0.35) * 0.42;
  const getWestRiverHalfW = (z: number) => {
    const crucibleWiden = Math.exp(-Math.pow((z - 5.6) / 2.2, 2)) * 0.95;
    return 1.62 + Math.sin(z * 0.34 + 0.9) * 0.24 + Math.cos(z * 0.18) * 0.16 + crucibleWiden;
  };

  const getEastRiverX = (z: number) =>
    cols + 6.85 + Math.cos(z * 0.20 + 0.85) * 0.72 - Math.sin(z * 0.115 + 0.2) * 0.42;
  const getEastRiverHalfW = (z: number) =>
    1.62 + Math.cos(z * 0.32 + 1.3) * 0.24 + Math.sin(z * 0.19) * 0.16;

  const volcanoes = getLavaVolcanoPositions(cols, rows);

  const isInsideAnyRiver = (x: number, z: number, extraPad = 0) => {
    const wx = getWestRiverX(z);
    const whw = getWestRiverHalfW(z) + extraPad;
    if (Math.abs(x - wx) <= whw) return true;
    const ex = getEastRiverX(z);
    const ehw = getEastRiverHalfW(z) + extraPad;
    if (Math.abs(x - ex) <= ehw) return true;
    return false;
  };

  const isNearVolcano = (x: number, z: number, pad = 0.35) => {
    for (let i = 0; i < volcanoes.length; i++) {
      const v = volcanoes[i];
      const dx = x - v.x;
      const dz = z - v.z;
      const r = v.radius * 1.18 + pad;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  };

  const hash2D = (ix: number, iz: number) => {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const noise2D = (x: number, z: number) => {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2D(ix, iz);
    const b = hash2D(ix + 1, iz);
    const c = hash2D(ix, iz + 1);
    const d = hash2D(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  };
  const fbm2D = (x: number, z: number) =>
    noise2D(x, z) * 0.55 + noise2D(x * 2.13, z * 2.13) * 0.30 + noise2D(x * 4.41, z * 4.41) * 0.15;

  // Terrain elevation: flat beneath arena, sunken eroded river canyons, raised industrial side banks & north foothills
  const getTerrainHeight = (x: number, z: number): number => {
    if (!isOutsideArena(x, z, 0.15)) {
      return -0.05;
    }

    const wx = getWestRiverX(z);
    const whw = getWestRiverHalfW(z);
    const ex = getEastRiverX(z);
    const ehw = getEastRiverHalfW(z);

    const dWest = Math.abs(x - wx) - whw;
    const dEast = Math.abs(x - ex) - ehw;
    const dRiver = Math.min(dWest, dEast);

    const baseRoll = (fbm2D(x * 0.16 + 3.1, z * 0.16 - 1.7) - 0.45) * 0.52;
    const grit = (fbm2D(x * 0.72, z * 0.72) - 0.5) * 0.12;
    let h = -0.04 + baseRoll + grit;

    // Raised basalt terraces outside the East & West lava rivers (foundry & smelter foundations)
    if (x < wx - whw - 0.8) {
      const bankW = Math.min(1.0, (wx - whw - 0.8 - x) / 3.4);
      h += bankW * 0.82;
    } else if (x > ex + ehw + 0.8) {
      const bankE = Math.min(1.0, (x - (ex + ehw + 0.8)) / 3.4);
      h += bankE * 0.74;
    }

    // Far North rugged foothills & volcano apron
    if (z < -10.5) {
      const northT = Math.min(1.0, (-10.5 - z) / 14.0);
      h += northT * northT * (1.35 + fbm2D(x * 0.22, z * 0.22) * 1.95);
    }

    // Smoothly blend down near arena edge so ground meets stadium curb cleanly
    const distArenaX = Math.max(0, Math.max(ARENA_MIN_X - x, x - ARENA_MAX_X));
    const distArenaZ = Math.max(0, Math.max(ARENA_MIN_Z - z, z - ARENA_MAX_Z));
    const distArena = Math.hypot(distArenaX, distArenaZ);
    if (distArena < 1.35) {
      const blend = distArena / 1.35;
      h = -0.05 * (1 - blend) + h * blend;
    }

    // Carve eroded riverbed channels + slightly upturned rocky rim shoulder
    if (dRiver < 0.0) {
      const depthT = Math.min(1.0, -dRiver / 0.65);
      return -0.68 * depthT + grit * 0.20;
    } else if (dRiver < 1.15) {
      const bankT = dRiver / 1.15;
      const bankLip = Math.sin(bankT * Math.PI) * (0.16 + fbm2D(x * 1.4, z * 1.4) * 0.12);
      const carve = (1.0 - bankT) * -0.10;
      return h + bankLip + carve;
    }

    return h;
  };

  // --------------------------------------------------------------------------
  // 1. CHARCOAL BASALT CANYON SOIL TEXTURE & NORMAL MAP
  // --------------------------------------------------------------------------
  const rockySoilTex = createTexture(512, 512, (ctx, w, h) => {
    const rng = makeRng(21905);

    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#27262e');
    baseGrad.addColorStop(0.5, '#1e1e25');
    baseGrad.addColorStop(1, '#2a262c');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Volcanic ash & dark basalt mineral patches
    for (let i = 0; i < 180; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const rx = 18 + rng() * 54;
      const ry = 14 + rng() * 44;
      const shade = rng();
      const fill =
        shade < 0.35
          ? 'rgba(14, 14, 18, 0.42)'
          : shade < 0.72
            ? 'rgba(54, 52, 62, 0.30)'
            : 'rgba(72, 62, 60, 0.22)';
      ctx.fillStyle = fill;
      for (const ox of [-w, 0, w]) {
        for (const oy of [-h, 0, h]) {
          if (px + ox < -rx || px + ox > w + rx || py + oy < -ry || py + oy > h + ry) continue;
          ctx.beginPath();
          ctx.ellipse(px + ox, py + oy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Basalt gravel clasts & slate pebbles
    for (let i = 0; i < 1500; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const sz = 2 + rng() * 8.5;
      const tone = rng();
      ctx.fillStyle =
        tone < 0.30
          ? '#121217'
          : tone < 0.62
            ? '#33313b'
            : tone < 0.86
              ? '#433f4a'
              : '#574e4e';
      ctx.beginPath();
      ctx.ellipse(px, py, sz * 0.65, sz * 0.45, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp hairline rock fractures
    ctx.strokeStyle = 'rgba(8, 8, 12, 0.65)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 42; c++) {
      let cx = rng() * w;
      let cy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rng() - 0.5) * 42;
        cy += (rng() - 0.5) * 42;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }, 'lava_basalt_soil_v5');
  const soilRep = options?.isStoryOpenWorld ? 18 : 9;
  rockySoilTex.repeat.set(soilRep, soilRep);

  const rockySoilNorm = createNormalMapTexture(512, 512, (ctx, w, h) => {
    const rng = makeRng(21902);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 1500; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const sz = 2 + rng() * 10;
      ctx.fillStyle = rng() > 0.48 ? '#c8c8c8' : '#424242';
      ctx.beginPath();
      ctx.ellipse(px, py, sz * 0.6, sz * 0.45, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#1e1e1e';
    ctx.lineWidth = 2;
    for (let c = 0; c < 42; c++) {
      let cx = rng() * w;
      let cy = rng() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rng() - 0.5) * 42;
        cy += (rng() - 0.5) * 42;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }, 2.9, 'lava_basalt_norm_v5');
  rockySoilNorm.repeat.set(soilRep, soilRep);

  // Subdivided Charcoal-Basalt Ground Mesh
  const groundW = cols + 76;
  const groundD = rows + 72;
  const groundCenterZ = centerZ + 2;
  const groundGeom = new THREE.PlaneGeometry(groundW, groundD, 114, 102);
  groundGeom.rotateX(-Math.PI / 2);
  groundGeom.translate(centerX, 0, groundCenterZ);

  const gPos = groundGeom.attributes.position as THREE.BufferAttribute;
  const gColors = new Float32Array(gPos.count * 3);
  const cBasaltLight = new THREE.Color(0x524c58);
  const cBasaltDark = new THREE.Color(0x282730);
  const cEmberBank = new THREE.Color(0x5a2410);
  const cTmp = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const vx = gPos.getX(i);
    const vz = gPos.getZ(i);
    const vy = getTerrainHeight(vx, vz);
    gPos.setY(i, vy);

    const wx = getWestRiverX(vz);
    const ex = getEastRiverX(vz);
    const dRiv = Math.min(
      Math.abs(vx - wx) - getWestRiverHalfW(vz),
      Math.abs(vx - ex) - getEastRiverHalfW(vz)
    );
    const shadeNoise = fbm2D(vx * 0.35 + 9.2, vz * 0.35 - 4.1);
    cTmp.copy(cBasaltLight).lerp(cBasaltDark, Math.min(1, Math.max(0, 1.0 - shadeNoise * 1.15)));
    if (dRiv < 0.95) {
      const glowT = Math.min(1, Math.max(0, (0.95 - dRiv) / 1.25));
      cTmp.lerp(cEmberBank, glowT * 0.72);
    }
    gColors[i * 3] = cTmp.r;
    gColors[i * 3 + 1] = cTmp.g;
    gColors[i * 3 + 2] = cTmp.b;
  }
  groundGeom.setAttribute('color', new THREE.BufferAttribute(gColors, 3));
  groundGeom.computeVertexNormals();
  geometries.push(groundGeom);

  const groundMat = createStylizedMaterial('matte', {
    map: rockySoilTex,
    normalMap: rockySoilNorm,
    normalScale: new THREE.Vector2(1.05, 1.05),
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.10,
  });
  materials.push(groundMat);

  const groundMesh = new THREE.Mesh(groundGeom, groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.matrixAutoUpdate = false;
  groundMesh.updateMatrix();
  group.add(groundMesh);

  // Shared Stylized Charcoal Basalt Rock Material + Warm Iron Material
  const basaltRockMat = createStylizedMaterial('matte', {
    color: 0x33323b,
    normalMap: rockySoilNorm,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.80,
    metalness: 0.14,
  });
  materials.push(basaltRockMat);

  const ironDarkMat = createStylizedMaterial('metal', {
    color: 0x2c282b,
    normalMap: rockySoilNorm,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.44,
    metalness: 0.68,
  });
  materials.push(ironDarkMat);

  const bronzeTrimMat = createStylizedMaterial('chrome_gold', {
    color: 0x5c4738,
    roughness: 0.36,
    metalness: 0.62,
  });
  materials.push(bronzeTrimMat);

  const furnaceGlowMat = createStylizedMaterial('gloss_candy', {
    color: 0xffd24c,
    emissive: 0xff7b00,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });
  materials.push(furnaceGlowMat);

  const timberRailMat = createStylizedMaterial('matte', {
    color: 0x3f2a1d,
    roughness: 0.86,
    metalness: 0.05,
  });
  materials.push(timberRailMat);

  const railSteelMat = createStylizedMaterial('metal', {
    color: 0x9ca3af,
    roughness: 0.25,
    metalness: 0.85,
  });
  materials.push(railSteelMat);

  // --------------------------------------------------------------------------
  // 2. LIVE ANIMATED MOLTEN LAVA SHADER MATERIAL (Rivers, Fissures, Craters, Cascades)
  // --------------------------------------------------------------------------
  const lavaShaderUniforms = {
    uTime: { value: 0 },
  };

  const createLiveLavaShaderMaterial = (
    flowSpeedX: number,
    flowSpeedZ: number,
    noiseScale: number,
    crustThreshold: number,
    heatBoost: number
  ) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: lavaShaderUniforms.uTime,
        uFlowVel: { value: new THREE.Vector2(flowSpeedX, flowSpeedZ) },
        uScale: { value: noiseScale },
        uCrustThreshold: { value: crustThreshold },
        uHeatBoost: { value: heatBoost },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec2 uFlowVel;
        uniform float uScale;
        uniform float uCrustThreshold;
        uniform float uHeatBoost;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbmWarp(vec2 p) {
          float v = 0.0;
          float amp = 0.52;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < 2; i++) {
            v += amp * vnoise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            amp *= 0.5;
          }
          return v;
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.52;
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          for (int i = 0; i < ${isLowQuality ? 3 : 4}; i++) {
            v += amp * vnoise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            amp *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 p = vWorldPos.xz * uScale + uFlowVel * uTime;

          vec2 q = vec2(
            fbmWarp(p + vec2(0.0, uTime * 0.14)),
            fbmWarp(p + vec2(5.2, -uTime * 0.11))
          );
          float n = fbm(p + 2.15 * q + vec2(0.0, uTime * 0.18));
          float ridge = 1.0 - abs(vnoise(p * 1.45 + q * 2.4 - uTime * 0.12) * 2.0 - 1.0);
          float heat = clamp(mix(n, ridge * ridge, 0.45) * uHeatBoost, 0.0, 1.30);

          float crustMask = smoothstep(uCrustThreshold - 0.08, uCrustThreshold + 0.10, heat);

          vec3 cCrust   = vec3(0.09, 0.04, 0.03);
          vec3 cCrimson = vec3(0.82, 0.11, 0.01);
          vec3 cOrange  = vec3(1.00, 0.42, 0.03);
          vec3 cGold    = vec3(1.00, 0.82, 0.18);
          vec3 cWhite   = vec3(1.00, 0.97, 0.78);

          vec3 magma = mix(cCrimson, cOrange, smoothstep(0.24, 0.52, heat));
          magma = mix(magma, cGold, smoothstep(0.52, 0.78, heat));
          magma = mix(magma, cWhite, smoothstep(0.82, 1.04, heat));

          float pulse = 0.95 + 0.07 * sin(uTime * 3.1 + vWorldPos.x * 1.3 + vWorldPos.z * 1.1);
          vec3 col = mix(cCrust, magma * pulse, crustMask);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.DoubleSide,
    });
    materials.push(mat);
    return mat;
  };

  const riverLavaMat = createLiveLavaShaderMaterial(0.03, -0.48, 0.54, 0.34, 1.24);
  const fissureLavaMat = createLiveLavaShaderMaterial(0.06, 0.09, 1.15, 0.18, 1.34);

  // --------------------------------------------------------------------------
  // 3. TWO ERODED LAVA RIVERS + TERRACED BASALT CLIFF BANKS (West & East)
  // --------------------------------------------------------------------------
  const buildErodedLavaRiver = (
    getRiverX: (z: number) => number,
    getHalfW: (z: number) => number,
    seed: number
  ) => {
    const rng = makeRng(seed);
    const zStart = -24;
    const zEnd = rows + 18;
    const steps = 68;

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= steps; i++) {
      const v = i / steps;
      const z = zStart + (zEnd - zStart) * v;
      const rx = getRiverX(z);
      const hw = getHalfW(z) + 0.28;

      positions.push(rx - hw, -0.16, z);
      positions.push(rx + hw, -0.16, z);
      uvs.push(0, v * 8);
      uvs.push(1, v * 8);

      if (i < steps) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1);
        indices.push(base + 1, base + 2, base + 3);
      }
    }

    const riverGeom = new THREE.BufferGeometry();
    riverGeom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    riverGeom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    riverGeom.setIndex(indices);
    riverGeom.computeVertexNormals();
    geometries.push(riverGeom);

    const riverMesh = new THREE.Mesh(riverGeom, riverLavaMat);
    riverMesh.matrixAutoUpdate = false;
    riverMesh.updateMatrix();
    group.add(riverMesh);

    // Stylized faceted basalt bank ledges & slabs framing both river edges
    const bankRockGeoms: THREE.BufferGeometry[] = [];
    for (let i = 0; i <= 54; i++) {
      const z = zStart + 1.2 + ((zEnd - zStart - 2.4) * i) / 54;
      const rx = getRiverX(z);
      const hw = getHalfW(z);

      for (const side of [-1, 1]) {
        const jitterX = (rng() - 0.5) * 0.30;
        const jitterZ = (rng() - 0.5) * 0.52;
        const bx = rx + side * (hw + 0.14) + jitterX;
        const bz = z + jitterZ;
        if (!isOutsideArena(bx, bz, 0.32) || isNearVolcano(bx, bz, 0.18)) continue;

        const rRad = 0.42 + rng() * 0.48;
        const rHeight = 0.42 + rng() * 0.58;
        const cliff = new THREE.CylinderGeometry(rRad * 0.72, rRad, rHeight, 6);
        cliff.rotateY(rng() * Math.PI);
        cliff.scale(1.15, 1.0, 1.22);
        const by = getTerrainHeight(bx, bz) + rHeight * 0.12;
        cliff.translate(bx, by, bz);
        cliff.computeVertexNormals();
        bankRockGeoms.push(cliff.toNonIndexed());
        cliff.dispose();
      }

      // Occasional cooled basalt crust slab island emerging inside the molten river
      if (i % 8 === 4 && Math.abs(z - 5.6) > 2.2) {
        const ix = rx + (rng() - 0.5) * hw * 0.65;
        const iz = z + (rng() - 0.5) * 0.4;
        const ir = 0.42 + rng() * 0.34;
        const slab = new THREE.CylinderGeometry(ir * 0.85, ir * 1.08, 0.24, 6);
        slab.scale(1.25, 0.7, 1.45);
        slab.rotateY(rng() * Math.PI);
        slab.translate(ix, -0.10, iz);
        slab.computeVertexNormals();
        bankRockGeoms.push(slab.toNonIndexed());
        slab.dispose();
      }
    }

    if (bankRockGeoms.length > 0) {
      const mergedBankRocks = BufferGeometryUtils.mergeGeometries(bankRockGeoms, false);
      bankRockGeoms.forEach((g) => g.dispose());
      geometries.push(mergedBankRocks);
      const bankMesh = new THREE.Mesh(mergedBankRocks, basaltRockMat);
      bankMesh.castShadow = true;
      bankMesh.receiveShadow = true;
      bankMesh.matrixAutoUpdate = false;
      bankMesh.updateMatrix();
      group.add(bankMesh);
    }
  };

  buildErodedLavaRiver(getWestRiverX, getWestRiverHalfW, 4401);
  buildErodedLavaRiver(getEastRiverX, getEastRiverHalfW, 4402);

  // --------------------------------------------------------------------------
  // 3b. WEST CRUCIBLE POOL (Underneath Giant Overhead Pouring Pipe)
  // --------------------------------------------------------------------------
  const crucibleX = getWestRiverX(5.6);
  const crucibleZ = 5.6;
  const crucibleGroup = new THREE.Group();
  crucibleGroup.position.set(crucibleX, -0.13, crucibleZ);

  const crucibleRimGeom = new THREE.TorusGeometry(2.05, 0.36, 10, 24);
  crucibleRimGeom.rotateX(Math.PI / 2);
  geometries.push(crucibleRimGeom);
  const crucibleRim = new THREE.Mesh(crucibleRimGeom, basaltRockMat);
  crucibleRim.scale.set(1, 1, 0.72);
  crucibleRim.castShadow = true;
  crucibleRim.receiveShadow = true;
  crucibleGroup.add(crucibleRim);

  const crucibleLavaGeom = new THREE.CircleGeometry(1.92, 24);
  crucibleLavaGeom.rotateX(-Math.PI / 2);
  crucibleLavaGeom.translate(0, 0.04, 0);
  geometries.push(crucibleLavaGeom);
  const crucibleLava = new THREE.Mesh(crucibleLavaGeom, fissureLavaMat);
  crucibleGroup.add(crucibleLava);

  // Glowing concentric golden splash ripple rings
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xffe478,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  materials.push(rippleMat);
  const rippleGeoms = [
    new THREE.RingGeometry(0.45, 0.56, 24),
    new THREE.RingGeometry(0.95, 1.06, 24),
    new THREE.RingGeometry(1.42, 1.52, 24),
  ];
  rippleGeoms.forEach((rg, rIdx) => {
    rg.rotateX(-Math.PI / 2);
    rg.translate(0, 0.065 + rIdx * 0.005, 0);
    geometries.push(rg);
    const rMesh = new THREE.Mesh(rg, rippleMat);
    crucibleGroup.add(rMesh);
  });

  crucibleGroup.matrixAutoUpdate = false;
  crucibleGroup.updateMatrix();
  group.add(crucibleGroup);

  // --------------------------------------------------------------------------
  // 4. ASYMMETRIC GROUND LAVA FISSURES
  // --------------------------------------------------------------------------
  const fissureLavaGeoms: THREE.BufferGeometry[] = [];
  const fissureLipGeoms: THREE.BufferGeometry[] = [];

  const appendFissureBranch = (
    startX: number,
    startZ: number,
    baseAngle: number,
    segmentCount: number,
    stepLen: number,
    maxHalfWidth: number,
    seed: number,
    allowSubBranch: boolean
  ) => {
    const rng = makeRng(seed);
    const pts: Array<{ x: number; z: number; hw: number }> = [];
    let cx = startX;
    let cz = startZ;
    let ang = baseAngle;

    for (let i = 0; i <= segmentCount; i++) {
      const t = i / segmentCount;
      const env = Math.sin(t * Math.PI);
      const hw = Math.max(0.03, maxHalfWidth * Math.pow(env, 0.58) * (0.72 + rng() * 0.56));
      pts.push({ x: cx, z: cz, hw });

      ang += (rng() - 0.5) * 0.85;
      const nx = cx + Math.cos(ang) * stepLen * (0.75 + rng() * 0.5);
      const nz = cz + Math.sin(ang) * stepLen * (0.75 + rng() * 0.5);

      if (!isOutsideArena(nx, nz, 0.35) || isInsideAnyRiver(nx, nz, 0.15) || isNearVolcano(nx, nz, 0.05)) {
        break;
      }
      cx = nx;
      cz = nz;
    }

    if (pts.length < 3) return;

    const lPos: number[] = [];
    const lUv: number[] = [];
    const lIdx: number[] = [];
    const rimPos: number[] = [];
    const rimIdx: number[] = [];

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;

      const groundY = getTerrainHeight(p.x, p.z);
      const lavaY = groundY + 0.03;

      lPos.push(p.x - nx * p.hw, lavaY, p.z - nz * p.hw);
      lPos.push(p.x + nx * p.hw, lavaY, p.z + nz * p.hw);
      lUv.push(0, i / pts.length);
      lUv.push(1, i / pts.length);

      if (i < pts.length - 1) {
        const b = i * 2;
        lIdx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }

      const lipOut = p.hw + 0.12 + rng() * 0.14;
      const lipPeak = groundY + 0.06 + (i > 0 && i < pts.length - 1 ? rng() * 0.05 : 0.01);

      rimPos.push(p.x - nx * (p.hw * 0.92), groundY + 0.01, p.z - nz * (p.hw * 0.92));
      rimPos.push(p.x - nx * (p.hw + 0.06), lipPeak, p.z - nz * (p.hw + 0.06));
      rimPos.push(p.x - nx * lipOut, groundY - 0.01, p.z - nz * lipOut);

      rimPos.push(p.x + nx * (p.hw * 0.92), groundY + 0.01, p.z + nz * (p.hw * 0.92));
      rimPos.push(p.x + nx * (p.hw + 0.06), lipPeak, p.z + nz * (p.hw + 0.06));
      rimPos.push(p.x + nx * lipOut, groundY - 0.01, p.z + nz * lipOut);

      if (i < pts.length - 1) {
        const rb = i * 6;
        rimIdx.push(rb, rb + 6, rb + 1, rb + 1, rb + 6, rb + 7);
        rimIdx.push(rb + 1, rb + 7, rb + 2, rb + 2, rb + 7, rb + 8);
        rimIdx.push(rb + 3, rb + 4, rb + 9, rb + 4, rb + 10, rb + 9);
        rimIdx.push(rb + 4, rb + 5, rb + 10, rb + 5, rb + 11, rb + 10);
      }
    }

    const lavaGeom = new THREE.BufferGeometry();
    lavaGeom.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
    lavaGeom.setAttribute('uv', new THREE.Float32BufferAttribute(lUv, 2));
    lavaGeom.setIndex(lIdx);
    lavaGeom.computeVertexNormals();
    fissureLavaGeoms.push(lavaGeom);

    const lipGeom = new THREE.BufferGeometry();
    lipGeom.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
    lipGeom.setIndex(rimIdx);
    lipGeom.computeVertexNormals();
    fissureLipGeoms.push(lipGeom);

    if (allowSubBranch && pts.length >= 5) {
      const forkIdx = Math.floor(pts.length * (0.35 + rng() * 0.3));
      const forkPt = pts[forkIdx];
      const forkAngle = baseAngle + (rng() > 0.5 ? 1 : -1) * (0.65 + rng() * 0.55);
      appendFissureBranch(
        forkPt.x,
        forkPt.z,
        forkAngle,
        Math.max(4, Math.floor(segmentCount * 0.55)),
        stepLen * 0.85,
        maxHalfWidth * 0.7,
        seed + 97,
        false
      );
    }
  };

  const fissureSeeds: Array<{ x: number; z: number; ang: number; segs: number; step: number; w: number; s: number }> = [
    { x: centerX - 6.8, z: rows + 2.8, ang: 0.35, segs: 9, step: 0.75, w: 0.22, s: 701 },
    { x: centerX - 1.5, z: rows + 4.1, ang: -0.22, segs: 8, step: 0.8, w: 0.25, s: 702 },
    { x: centerX + 5.2, z: rows + 3.0, ang: 2.65, segs: 9, step: 0.72, w: 0.21, s: 703 },
    { x: centerX + 2.4, z: rows + 6.4, ang: 0.52, segs: 7, step: 0.85, w: 0.19, s: 704 },
    { x: centerX - 2.2, z: -5.4, ang: 0.18, segs: 8, step: 0.78, w: 0.24, s: 705 },
    { x: centerX + 1.8, z: -8.2, ang: -0.45, segs: 9, step: 0.82, w: 0.26, s: 706 },
    { x: centerX - 8.4, z: -6.8, ang: 0.68, segs: 8, step: 0.76, w: 0.20, s: 707 },
    { x: centerX + 8.6, z: -6.4, ang: 2.48, segs: 8, step: 0.76, w: 0.22, s: 708 },
    { x: -4.9, z: centerZ - 0.8, ang: 1.48, segs: 7, step: 0.65, w: 0.17, s: 709 },
    { x: -4.8, z: rows - 1.0, ang: 1.92, segs: 7, step: 0.68, w: 0.19, s: 710 },
    { x: cols + 3.9, z: centerZ + 0.5, ang: 1.65, segs: 7, step: 0.65, w: 0.18, s: 711 },
    { x: cols + 3.8, z: rows - 1.4, ang: 1.25, segs: 7, step: 0.68, w: 0.19, s: 712 },
  ];

  fissureSeeds.forEach((fs) => {
    appendFissureBranch(fs.x, fs.z, fs.ang, fs.segs, fs.step, fs.w, fs.s, true);
  });

  if (fissureLavaGeoms.length > 0) {
    const mergedFissures = BufferGeometryUtils.mergeGeometries(fissureLavaGeoms, false);
    fissureLavaGeoms.forEach((g) => g.dispose());
    geometries.push(mergedFissures);
    const fissuresMesh = new THREE.Mesh(mergedFissures, fissureLavaMat);
    fissuresMesh.matrixAutoUpdate = false;
    fissuresMesh.updateMatrix();
    group.add(fissuresMesh);
  }

  if (fissureLipGeoms.length > 0) {
    const mergedLips = BufferGeometryUtils.mergeGeometries(fissureLipGeoms, false);
    fissureLipGeoms.forEach((g) => g.dispose());
    geometries.push(mergedLips);
    const lipsMesh = new THREE.Mesh(mergedLips, basaltRockMat);
    lipsMesh.receiveShadow = true;
    lipsMesh.matrixAutoUpdate = false;
    lipsMesh.updateMatrix();
    group.add(lipsMesh);
  }

  // --------------------------------------------------------------------------
  // 5. VOLCANIC SCULPTING HELPER (Colossal North Volcano + 6 Gameplay Volcanoes)
  // --------------------------------------------------------------------------
  const volcanoRockMat = createStylizedMaterial('matte', {
    map: rockySoilTex,
    normalMap: rockySoilNorm,
    normalScale: new THREE.Vector2(1.1, 1.1),
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.12,
  });
  materials.push(volcanoRockMat);

  const craterEmbersData: Array<{
    x: number;
    baseY: number;
    z: number;
    phase: number;
    speed: number;
    driftX: number;
    driftZ: number;
  }> = [];

  const smokeData: Array<{
    x: number;
    baseY: number;
    z: number;
    phase: number;
    speed: number;
    driftX: number;
    driftZ: number;
    riseH: number;
  }> = [];

  const buildSculptedVolcano = (
    vx: number,
    vz: number,
    radius: number,
    height: number,
    craterY: number,
    seed: number,
    numFlankStreams: number,
    isHeroNorth: boolean
  ) => {
    const rng = makeRng(seed * 73 + 19);
    const vGroup = new THREE.Group();
    vGroup.position.set(vx, 0, vz);

    const groundBaseY = getTerrainHeight(vx, vz);
    const radialSegs = isHeroNorth ? 36 : 26;
    const heightSegs = isHeroNorth ? 16 : 13;
    const rimFrac = 0.74;

    const notchAngles = isHeroNorth
      ? [Math.PI * 0.22, Math.PI * 0.42, Math.PI * 0.56, Math.PI * 0.72, Math.PI * 0.86]
      : [rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2];
    const phaseA = rng() * Math.PI * 2;
    const phaseB = rng() * Math.PI * 2;

    const vPositions: number[] = [];
    const vUvs: number[] = [];
    const vColors: number[] = [];
    const vIndices: number[] = [];

    const colSkirt = new THREE.Color(0x3a3742);
    const colSlope = new THREE.Color(0x26252d);
    const colScorched = new THREE.Color(0x16151b);
    const colInnerRim = new THREE.Color(0x6b260b);
    const colTmp = new THREE.Color();

    for (let hIdx = 0; hIdx <= heightSegs; hIdx++) {
      const s = hIdx / heightSegs;
      for (let rIdx = 0; rIdx <= radialSegs; rIdx++) {
        const theta = (rIdx / radialSegs) * Math.PI * 2;

        const flute =
          Math.sin(theta * 5 + phaseA) * 0.11 +
          Math.cos(theta * 3 - phaseB) * 0.10 +
          Math.sin(theta * 9 + seed) * 0.04;

        let notchCut = 0;
        for (let ni = 0; ni < notchAngles.length; ni++) {
          const da = Math.atan2(Math.sin(theta - notchAngles[ni]), Math.cos(theta - notchAngles[ni]));
          notchCut += Math.exp(-(da * da) / 0.10) * 0.12;
        }

        let rad: number;
        let y: number;

        if (s <= rimFrac) {
          const t = Math.max(0, Math.min(1, s / rimFrac));
          const profileR = Math.pow(Math.max(0, 1 - t), 1.38) * 0.72 + (1 - t) * 0.12 + 0.30;
          const skirtFlare = t < 0.25 ? (1 - t / 0.25) * 0.16 : 0;
          rad = radius * (profileR + skirtFlare) * (1.0 + flute * (1.0 - t * 0.35));

          const rimJagged = Math.sin(theta * 7 + phaseA) * 0.07 + Math.cos(theta * 4 + phaseB) * 0.05;
          const elevationCurve = Math.pow(t, 0.86);
          y =
            (groundBaseY - 0.08) * (1 - elevationCurve) +
            (height * (1.0 + rimJagged * t - notchCut * t * t)) * elevationCurve;

          if (t < 0.32) {
            colTmp.copy(colSkirt).lerp(colSlope, t / 0.32);
          } else {
            colTmp.copy(colSlope).lerp(colScorched, (t - 0.32) / 0.68);
          }
        } else {
          const ct = (s - rimFrac) / (1.0 - rimFrac);
          const rimR = radius * 0.30 * (1.0 + flute * 0.65);
          rad = Math.max(0.05, rimR * (1.0 - ct * 0.88));
          const rimJagged = Math.sin(theta * 7 + phaseA) * 0.07 + Math.cos(theta * 4 + phaseB) * 0.05;
          const rimY = height * (1.0 + rimJagged - notchCut);
          const bowlBottomY = craterY - 0.25;
          y = rimY * (1.0 - ct) + bowlBottomY * ct;
          colTmp.copy(colScorched).lerp(colInnerRim, ct * 0.90);
        }

        vPositions.push(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
        vUvs.push((rIdx / radialSegs) * 2.5, s * 1.8);
        vColors.push(colTmp.r, colTmp.g, colTmp.b);
      }
    }

    const rowStride = radialSegs + 1;
    for (let hIdx = 0; hIdx < heightSegs; hIdx++) {
      for (let rIdx = 0; rIdx < radialSegs; rIdx++) {
        const a = hIdx * rowStride + rIdx;
        const b = a + 1;
        const c = (hIdx + 1) * rowStride + rIdx;
        const d = c + 1;
        vIndices.push(a, c, b, b, c, d);
      }
    }

    const coneGeom = new THREE.BufferGeometry();
    coneGeom.setAttribute('position', new THREE.Float32BufferAttribute(vPositions, 3));
    coneGeom.setAttribute('uv', new THREE.Float32BufferAttribute(vUvs, 2));
    coneGeom.setAttribute('color', new THREE.Float32BufferAttribute(vColors, 3));
    coneGeom.setIndex(vIndices);
    coneGeom.computeVertexNormals();
    geometries.push(coneGeom);

    const volcanoMesh = new THREE.Mesh(coneGeom, volcanoRockMat);
    volcanoMesh.castShadow = true;
    volcanoMesh.receiveShadow = true;
    vGroup.add(volcanoMesh);

    const calderaGeom = new THREE.CircleGeometry(radius * 0.29, 20);
    calderaGeom.rotateX(-Math.PI / 2);
    calderaGeom.translate(0, craterY - 0.02, 0);
    geometries.push(calderaGeom);
    const calderaMesh = new THREE.Mesh(calderaGeom, fissureLavaMat);
    vGroup.add(calderaMesh);

    for (let ni = 0; ni < numFlankStreams; ni++) {
      const ang = notchAngles[ni % notchAngles.length];
      const streamPts: THREE.Vector3[] = [];
      for (let st = 0; st <= 6; st++) {
        const frac = st / 6;
        const rr = radius * (0.24 + frac * 0.66);
        const yy = (craterY - 0.04) * (1 - frac * 0.80) + groundBaseY * (frac * 0.80) + (isHeroNorth ? 0.14 : 0.04);
        const wAng = ang + Math.sin(frac * Math.PI * 1.5 + ni) * 0.13;
        streamPts.push(new THREE.Vector3(Math.cos(wAng) * rr, yy, Math.sin(wAng) * rr));
      }
      const streamCurve = new THREE.CatmullRomCurve3(streamPts);
      const tubeR = isHeroNorth ? 0.18 : 0.06;
      const rivGeom = new THREE.TubeGeometry(streamCurve, 12, tubeR, 6, false);
      geometries.push(rivGeom);
      const rivMesh = new THREE.Mesh(rivGeom, fissureLavaMat);
      vGroup.add(rivMesh);
    }

    // Talus basalt blocks around base
    const talusCount = isHeroNorth ? 14 : 7;
    for (let st = 0; st < talusCount; st++) {
      const sang = (st / talusCount) * Math.PI * 2 + rng() * 0.45;
      const sr = radius * (0.86 + rng() * 0.22);
      const sx = Math.cos(sang) * sr;
      const sz = Math.sin(sang) * sr;
      if (!isOutsideArena(vx + sx, vz + sz, 0.2)) continue;
      const rRad = (isHeroNorth ? 0.55 : 0.16) + rng() * (isHeroNorth ? 0.5 : 0.14);
      const stoneGeom = new THREE.CylinderGeometry(rRad * 0.72, rRad, rRad * 0.85, 6);
      stoneGeom.rotateY(rng() * Math.PI);
      stoneGeom.translate(sx, getTerrainHeight(vx + sx, vz + sz) + rRad * 0.18, sz);
      const sCount = stoneGeom.attributes.position.count;
      const sCols = new Float32Array(sCount * 3);
      for (let k = 0; k < sCount; k++) {
        sCols[k * 3] = 0.75;
        sCols[k * 3 + 1] = 0.74;
        sCols[k * 3 + 2] = 0.82;
      }
      stoneGeom.setAttribute('color', new THREE.BufferAttribute(sCols, 3));
      geometries.push(stoneGeom);
      const stoneMesh = new THREE.Mesh(stoneGeom, volcanoRockMat);
      stoneMesh.castShadow = true;
      stoneMesh.receiveShadow = true;
      vGroup.add(stoneMesh);
    }

    const eCount = isHeroNorth ? 22 : 10;
    for (let e = 0; e < eCount; e++) {
      craterEmbersData.push({
        x: vx + (rng() - 0.5) * (isHeroNorth ? 1.8 : 0.36),
        baseY: craterY + 0.08,
        z: vz + (rng() - 0.5) * (isHeroNorth ? 1.8 : 0.36),
        phase: rng(),
        speed: 0.26 + rng() * 0.24,
        driftX: (rng() - 0.5) * (isHeroNorth ? 1.4 : 0.42),
        driftZ: (rng() - 0.5) * (isHeroNorth ? 1.4 : 0.42),
      });
    }

    if (isHeroNorth) {
      for (let sm = 0; sm < 24; sm++) {
        smokeData.push({
          x: vx + (rng() - 0.5) * 1.4,
          baseY: craterY + 0.5,
          z: vz + (rng() - 0.5) * 1.4,
          phase: rng(),
          speed: 0.10 + rng() * 0.08,
          driftX: (rng() - 0.5) * 2.2,
          driftZ: -0.6 - rng() * 1.2,
          riseH: 5.5 + rng() * 2.5,
        });
      }
    }

    vGroup.matrixAutoUpdate = false;
    vGroup.updateMatrix();
    group.add(vGroup);
  };

  // Colossal North Central Volcano Peak directly behind the north rim (IMAGEM 1 centerpiece!)
  buildSculptedVolcano(centerX, -18.8, 7.6, 8.8, 7.8, 901, 5, true);

  // All 6 exact gameplay volcanoes at exact `getLavaVolcanoPositions(cols, rows)` coordinates
  volcanoes.forEach((v) => {
    buildSculptedVolcano(v.x, v.z, v.radius, v.height, v.craterY, v.seed, 2, false);
  });

  // --------------------------------------------------------------------------
  // 5b. WEST INDUSTRIAL BLAST FURNACE, GIANT POURING PIPE & WALKWAY
  // --------------------------------------------------------------------------
  const buildWestFoundryComplex = () => {
    const furnaceX = -12.6;
    const furnaceZ = 0.2;
    const fy = getTerrainHeight(furnaceX, furnaceZ);
    const fGroup = new THREE.Group();
    fGroup.position.set(furnaceX, fy - 0.15, furnaceZ);

    // Massive terraced basalt plinth
    const plinthGeom = new THREE.CylinderGeometry(3.1, 3.6, 1.4, 8);
    geometries.push(plinthGeom);
    const plinth = new THREE.Mesh(plinthGeom, basaltRockMat);
    plinth.position.y = 0.6;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    fGroup.add(plinth);

    // Cylindrical stone & dark-iron blast tower
    const towerGeom = new THREE.CylinderGeometry(2.15, 2.55, 3.6, 12);
    geometries.push(towerGeom);
    const tower = new THREE.Mesh(towerGeom, ironDarkMat);
    tower.position.y = 2.9;
    tower.castShadow = true;
    tower.receiveShadow = true;
    fGroup.add(tower);

    // Heavy bronze reinforcing bands
    const bandGeom = new THREE.TorusGeometry(2.34, 0.16, 8, 24);
    bandGeom.rotateX(Math.PI / 2);
    geometries.push(bandGeom);
    for (const by of [1.85, 3.25, 4.45]) {
      const band = new THREE.Mesh(bandGeom, bronzeTrimMat);
      band.position.y = by;
      fGroup.add(band);
    }

    // Glowing arched furnace hearth facing south-east toward the arena & crucible
    const hearthAng = Math.PI * 0.28;
    const hearthFrameGeom = new THREE.BoxGeometry(1.55, 1.85, 0.75);
    const hearthCoreGeom = new THREE.BoxGeometry(1.02, 1.35, 0.55);
    geometries.push(hearthFrameGeom, hearthCoreGeom);
    const hearthGroup = new THREE.Group();
    hearthGroup.position.set(Math.sin(hearthAng) * 2.15, 1.85, Math.cos(hearthAng) * 2.15);
    hearthGroup.rotation.y = hearthAng;
    const hearthFrame = new THREE.Mesh(hearthFrameGeom, bronzeTrimMat);
    const hearthCore = new THREE.Mesh(hearthCoreGeom, furnaceGlowMat);
    hearthCore.position.z = 0.16;
    hearthGroup.add(hearthFrame, hearthCore);
    fGroup.add(hearthGroup);

    // Conical riveted dome cap + smokestack chimney
    const capGeom = new THREE.ConeGeometry(2.45, 1.45, 12);
    const stackGeom = new THREE.CylinderGeometry(0.62, 0.78, 2.6, 10);
    geometries.push(capGeom, stackGeom);
    const cap = new THREE.Mesh(capGeom, ironDarkMat);
    cap.position.y = 5.3;
    cap.castShadow = true;
    const stack = new THREE.Mesh(stackGeom, ironDarkMat);
    stack.position.y = 6.7;
    stack.castShadow = true;
    fGroup.add(cap, stack);

    // Side glowing furnace vent windows
    const ventGeom = new THREE.BoxGeometry(0.44, 0.85, 0.25);
    geometries.push(ventGeom);
    for (const vAng of [hearthAng + 0.9, hearthAng - 0.9]) {
      const vMesh = new THREE.Mesh(ventGeom, furnaceGlowMat);
      vMesh.position.set(Math.sin(vAng) * 2.28, 3.6, Math.cos(vAng) * 2.28);
      vMesh.rotation.y = vAng;
      fGroup.add(vMesh);
    }

    // Smoke puffs from West blast furnace chimney
    const rng = makeRng(4510);
    for (let s = 0; s < 10; s++) {
      smokeData.push({
        x: furnaceX + (rng() - 0.5) * 0.4,
        baseY: fy + 7.9,
        z: furnaceZ + (rng() - 0.5) * 0.4,
        phase: rng(),
        speed: 0.16 + rng() * 0.10,
        driftX: (rng() - 0.5) * 1.1,
        driftZ: -0.4 - rng() * 0.6,
        riseH: 3.4 + rng() * 1.2,
      });
    }

    fGroup.matrixAutoUpdate = false;
    fGroup.updateMatrix();
    group.add(fGroup);

    // Giant Overhead Riveted Iron Pipe pouring molten lava directly into crucible (x ~ -7.8, z ~ 5.6)
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-15.8, fy + 4.9, 3.6),
      new THREE.Vector3(-12.8, fy + 4.1, 4.4),
      new THREE.Vector3(-10.4, fy + 3.0, 5.1),
      new THREE.Vector3(crucibleX - 1.15, 2.25, crucibleZ),
    ]);
    const mainPipeGeom = new THREE.TubeGeometry(pipeCurve, 22, 0.72, 12, false);
    geometries.push(mainPipeGeom);
    const mainPipe = new THREE.Mesh(mainPipeGeom, ironDarkMat);
    mainPipe.castShadow = true;
    mainPipe.receiveShadow = true;
    mainPipe.matrixAutoUpdate = false;
    mainPipe.updateMatrix();
    group.add(mainPipe);

    // Reinforced bronze collar flanges along the giant pipe
    const flangeGeom = new THREE.TorusGeometry(0.78, 0.12, 8, 16);
    geometries.push(flangeGeom);
    for (const t of [0.22, 0.55, 0.82, 0.99]) {
      const pt = pipeCurve.getPoint(t);
      const tan = pipeCurve.getTangent(t);
      const flange = new THREE.Mesh(flangeGeom, t > 0.95 ? bronzeTrimMat : ironDarkMat);
      flange.position.copy(pt);
      flange.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      flange.matrixAutoUpdate = false;
      flange.updateMatrix();
      group.add(flange);
    }

    // Glowing molten nozzle lip + 3D cascading lava waterfall straight into the crucible!
    const mouthGlowGeom = new THREE.CircleGeometry(0.58, 16);
    geometries.push(mouthGlowGeom);
    const endPt = pipeCurve.getPoint(1);
    const endTan = pipeCurve.getTangent(1);
    const mouthGlow = new THREE.Mesh(mouthGlowGeom, furnaceGlowMat);
    mouthGlow.position.copy(endPt);
    mouthGlow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), endTan);
    mouthGlow.matrixAutoUpdate = false;
    mouthGlow.updateMatrix();
    group.add(mouthGlow);

    const streamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(endPt.x, endPt.y - 0.08, endPt.z),
      new THREE.Vector3(endPt.x + 0.55, 1.75, crucibleZ),
      new THREE.Vector3(crucibleX - 0.15, 0.85, crucibleZ),
      new THREE.Vector3(crucibleX, -0.10, crucibleZ),
    ]);
    const pourGeom = new THREE.TubeGeometry(streamCurve, 16, 0.42, 10, false);
    geometries.push(pourGeom);
    const pourMesh = new THREE.Mesh(pourGeom, fissureLavaMat);
    pourMesh.matrixAutoUpdate = false;
    pourMesh.updateMatrix();
    group.add(pourMesh);

    // Stone stone-step catwalks & iron safety railings on West bank (matching IMAGEM 1 lower-left!)
    const walkX = -11.4;
    for (let s = 0; s < 5; s++) {
      const wz = rows - 1.2 + s * 0.95;
      const wy = getTerrainHeight(walkX, wz) + 0.15 - s * 0.12;
      const stepGeom = new THREE.BoxGeometry(2.4, 0.35, 0.9);
      geometries.push(stepGeom);
      const step = new THREE.Mesh(stepGeom, basaltRockMat);
      step.position.set(walkX + s * 0.12, wy, wz);
      step.castShadow = true;
      step.receiveShadow = true;
      step.matrixAutoUpdate = false;
      step.updateMatrix();
      group.add(step);
    }
    const postGeom = new THREE.CylinderGeometry(0.06, 0.08, 0.95, 6);
    const railBarGeom = new THREE.CylinderGeometry(0.045, 0.045, 4.4, 6);
    railBarGeom.rotateX(Math.PI / 2);
    geometries.push(postGeom, railBarGeom);
    for (let p = 0; p < 4; p++) {
      const pz = rows - 1.0 + p * 1.25;
      const px = walkX + 1.0 + p * 0.15;
      const py = getTerrainHeight(px, pz) + 0.55;
      const post = new THREE.Mesh(postGeom, ironDarkMat);
      post.position.set(px, py, pz);
      post.matrixAutoUpdate = false;
      post.updateMatrix();
      group.add(post);
    }
    const topRail = new THREE.Mesh(railBarGeom, bronzeTrimMat);
    topRail.position.set(walkX + 1.22, getTerrainHeight(walkX + 1.2, rows + 0.8) + 0.95, rows + 0.8);
    topRail.rotation.x = 0.12;
    topRail.matrixAutoUpdate = false;
    topRail.updateMatrix();
    group.add(topRail);
  };
  buildWestFoundryComplex();

  // --------------------------------------------------------------------------
  // 5c. EAST DOMED INDUSTRIAL SMELTER & CURVED MINE CART TRACKS + ORE CART
  // --------------------------------------------------------------------------
  const buildEastFoundryComplex = () => {
    const smelterX = cols + 11.4;
    const smelterZ = 2.0;
    const sy = getTerrainHeight(smelterX, smelterZ);
    const sGroup = new THREE.Group();
    sGroup.position.set(smelterX, sy - 0.12, smelterZ);

    // Octagonal stone retaining wall base
    const baseGeom = new THREE.CylinderGeometry(2.9, 3.35, 1.65, 12);
    geometries.push(baseGeom);
    const base = new THREE.Mesh(baseGeom, ironDarkMat);
    base.position.y = 0.8;
    base.castShadow = true;
    base.receiveShadow = true;
    sGroup.add(base);

    // Hemispherical riveted iron dome (matching IMAGEM 1 right side!)
    const domeGeom = new THREE.SphereGeometry(2.85, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    geometries.push(domeGeom);
    const dome = new THREE.Mesh(domeGeom, ironDarkMat);
    dome.position.y = 1.55;
    dome.castShadow = true;
    dome.receiveShadow = true;
    sGroup.add(dome);

    // Top cupola bronze collar
    const cupolaGeom = new THREE.CylinderGeometry(0.95, 1.25, 0.55, 12);
    geometries.push(cupolaGeom);
    const cupola = new THREE.Mesh(cupolaGeom, bronzeTrimMat);
    cupola.position.y = 4.35;
    sGroup.add(cupola);

    // 7 glowing vertical orange furnace vents curving over the iron dome ribs
    const ventSlitGeom = new THREE.BoxGeometry(0.28, 1.35, 0.32);
    geometries.push(ventSlitGeom);
    for (let i = 0; i < 7; i++) {
      const ang = -0.35 + (i / 6) * (Math.PI * 1.35);
      const r = 2.48;
      const vx = Math.cos(ang) * r;
      const vz = Math.sin(ang) * r;
      const vent = new THREE.Mesh(ventSlitGeom, furnaceGlowMat);
      vent.position.set(vx, 2.35, vz);
      vent.rotation.y = -ang + Math.PI / 2;
      vent.rotation.x = -0.42;
      sGroup.add(vent);
    }

    // Blazing arched mine entrance facing south-southwest toward the curved track!
    const doorAng = Math.PI * 0.62;
    const doorArchGeom = new THREE.BoxGeometry(1.7, 1.8, 0.9);
    const doorGlowGeom = new THREE.BoxGeometry(1.18, 1.38, 0.6);
    geometries.push(doorArchGeom, doorGlowGeom);
    const doorFrame = new THREE.Mesh(doorArchGeom, bronzeTrimMat);
    doorFrame.position.set(Math.cos(doorAng) * 2.55, 0.95, Math.sin(doorAng) * 2.55);
    doorFrame.rotation.y = -doorAng + Math.PI / 2;
    const doorGlow = new THREE.Mesh(doorGlowGeom, furnaceGlowMat);
    doorGlow.position.set(Math.cos(doorAng) * 2.72, 0.85, Math.sin(doorAng) * 2.72);
    doorGlow.rotation.y = -doorAng + Math.PI / 2;
    sGroup.add(doorFrame, doorGlow);

    // Twin vertical iron exhaust chimneys behind the smelter
    const chimGeom = new THREE.CylinderGeometry(0.42, 0.54, 4.6, 10);
    geometries.push(chimGeom);
    const chimOffsets = [
      { ox: 2.3, oz: -2.0 },
      { ox: 3.3, oz: -0.9 },
    ];
    const sRng = makeRng(8210);
    for (const co of chimOffsets) {
      const chim = new THREE.Mesh(chimGeom, ironDarkMat);
      chim.position.set(co.ox, 2.8, co.oz);
      chim.castShadow = true;
      sGroup.add(chim);

      for (let sm = 0; sm < 7; sm++) {
        smokeData.push({
          x: smelterX + co.ox + (sRng() - 0.5) * 0.3,
          baseY: sy + 5.1,
          z: smelterZ + co.oz + (sRng() - 0.5) * 0.3,
          phase: sRng(),
          speed: 0.16 + sRng() * 0.09,
          driftX: 0.3 + sRng() * 0.7,
          driftZ: -0.5 - sRng() * 0.6,
          riseH: 3.1 + sRng() * 1.1,
        });
      }
    }

    sGroup.matrixAutoUpdate = false;
    sGroup.updateMatrix();
    group.add(sGroup);

    // Curved Steel Mine Cart Railway running out of smelter portal down the East ridge
    const portalWorldX = smelterX + Math.cos(doorAng) * 2.8;
    const portalWorldZ = smelterZ + Math.sin(doorAng) * 2.8;
    const trackNodes = [
      new THREE.Vector3(portalWorldX, getTerrainHeight(portalWorldX, portalWorldZ) + 0.06, portalWorldZ),
      new THREE.Vector3(cols + 10.2, getTerrainHeight(cols + 10.2, 6.2) + 0.06, 6.2),
      new THREE.Vector3(cols + 9.7, getTerrainHeight(cols + 9.7, 8.8) + 0.06, 8.8),
      new THREE.Vector3(cols + 10.6, getTerrainHeight(cols + 10.6, 11.6) + 0.06, 11.6),
      new THREE.Vector3(cols + 13.0, getTerrainHeight(cols + 13.0, 14.5) + 0.06, 14.5),
    ];
    const trackCurve = new THREE.CatmullRomCurve3(trackNodes);

    // Wooden railway sleepers (24 ties)
    const tieGeom = new THREE.BoxGeometry(0.95, 0.09, 0.20);
    geometries.push(tieGeom);
    const upVec = new THREE.Vector3(0, 1, 0);
    const tieMatrix = new THREE.Matrix4();
    const tieQuat = new THREE.Quaternion();
    const tieScale = new THREE.Vector3(1, 1, 1);
    const tieCount = 24;
    const tiesInst = new THREE.InstancedMesh(tieGeom, timberRailMat, tieCount);
    tiesInst.castShadow = true;
    tiesInst.receiveShadow = true;
    for (let i = 0; i < tieCount; i++) {
      const t = i / (tieCount - 1);
      const pt = trackCurve.getPointAt(t);
      const tan = trackCurve.getTangentAt(t);
      const yaw = Math.atan2(tan.x, tan.z);
      tieQuat.setFromAxisAngle(upVec, yaw);
      tieMatrix.compose(pt, tieQuat, tieScale);
      tiesInst.setMatrixAt(i, tieMatrix);
    }
    tiesInst.instanceMatrix.needsUpdate = true;
    tiesInst.matrixAutoUpdate = false;
    tiesInst.updateMatrix();
    group.add(tiesInst);

    // Twin steel rails offset ±0.30 from center spline
    for (const side of [-0.30, 0.30]) {
      const railPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const pt = trackCurve.getPointAt(t);
        const tan = trackCurve.getTangentAt(t);
        const normX = -tan.z;
        const normZ = tan.x;
        const nLen = Math.hypot(normX, normZ) || 1;
        railPts.push(
          new THREE.Vector3(
            pt.x + (normX / nLen) * side,
            pt.y + 0.07,
            pt.z + (normZ / nLen) * side
          )
        );
      }
      const railCurve = new THREE.CatmullRomCurve3(railPts);
      const railGeom = new THREE.TubeGeometry(railCurve, 32, 0.048, 6, false);
      geometries.push(railGeom);
      const railMesh = new THREE.Mesh(railGeom, railSteelMat);
      railMesh.castShadow = true;
      railMesh.matrixAutoUpdate = false;
      railMesh.updateMatrix();
      group.add(railMesh);
    }

    // 3D Steel Mining Cart Filled with Glowing Golden Ore resting squarely on the rails!
    const cartT = 0.34;
    const cartPt = trackCurve.getPointAt(cartT);
    const cartTan = trackCurve.getTangentAt(cartT);
    const cartGroup = new THREE.Group();
    cartGroup.position.set(cartPt.x, cartPt.y + 0.11, cartPt.z);
    cartGroup.rotation.y = Math.atan2(cartTan.x, cartTan.z);

    // Wheels
    const wheelGeom = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12);
    wheelGeom.rotateZ(Math.PI / 2);
    geometries.push(wheelGeom);
    for (const wx of [-0.30, 0.30]) {
      for (const wz of [-0.38, 0.38]) {
        const wheel = new THREE.Mesh(wheelGeom, ironDarkMat);
        wheel.position.set(wx, 0.15, wz);
        wheel.castShadow = true;
        cartGroup.add(wheel);
      }
    }

    // Flared steel cart body + bronze rim trim
    const cartBodyGeom = new THREE.CylinderGeometry(0.58, 0.44, 0.62, 4);
    cartBodyGeom.rotateY(Math.PI / 4);
    cartBodyGeom.scale(0.95, 1.0, 1.32);
    geometries.push(cartBodyGeom);
    const cartBody = new THREE.Mesh(cartBodyGeom, ironDarkMat);
    cartBody.position.y = 0.52;
    cartBody.castShadow = true;
    cartBody.receiveShadow = true;
    cartGroup.add(cartBody);

    // Heap of faceted glowing golden-amber ore chunks inside the mine cart!
    const oreMat = createStylizedMaterial('crystal', {
      color: 0xffd23f,
      emissive: 0xff8c00,
      emissiveIntensity: 1.65,
      roughness: 0.22,
      metalness: 0.30,
    });
    materials.push(oreMat);
    const oreChunkGeom = new THREE.DodecahedronGeometry(0.18, 0);
    geometries.push(oreChunkGeom);
    const oreOffsets = [
      [0, 0.88, 0, 1.15],
      [-0.18, 0.82, 0.24, 0.85],
      [0.20, 0.80, -0.22, 0.90],
      [-0.15, 0.82, -0.24, 0.80],
      [0.18, 0.82, 0.22, 0.82],
      [0, 0.94, 0.14, 0.72],
      [0, 0.92, -0.15, 0.72],
    ];
    for (const [ox, oy, oz, sc] of oreOffsets) {
      const ore = new THREE.Mesh(oreChunkGeom, oreMat);
      ore.position.set(ox, oy, oz);
      ore.scale.setScalar(sc);
      ore.rotation.set(ox * 3, oy * 2, oz * 3);
      cartGroup.add(ore);
    }

    cartGroup.matrixAutoUpdate = false;
    cartGroup.updateMatrix();
    group.add(cartGroup);
  };
  buildEastFoundryComplex();

  // --------------------------------------------------------------------------
  // 5d. INDUSTRIAL OVERHEAD MAGMA PIPES & IRON BRAZIER TORCHES
  // --------------------------------------------------------------------------
  const addOverheadConduit = (pts: THREE.Vector3[]) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const pGeom = new THREE.TubeGeometry(curve, 16, 0.24, 8, false);
    geometries.push(pGeom);
    const pMesh = new THREE.Mesh(pGeom, ironDarkMat);
    pMesh.castShadow = true;
    pMesh.matrixAutoUpdate = false;
    pMesh.updateMatrix();
    group.add(pMesh);

    const flangeG = new THREE.TorusGeometry(0.28, 0.055, 6, 12);
    geometries.push(flangeG);
    for (const t of [0.25, 0.5, 0.75]) {
      const pt = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const fl = new THREE.Mesh(flangeG, bronzeTrimMat);
      fl.position.copy(pt);
      fl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
      fl.matrixAutoUpdate = false;
      fl.updateMatrix();
      group.add(fl);
    }
  };
  // Northwest elevated refinery pipe feeding into West furnace ridge
  addOverheadConduit([
    new THREE.Vector3(-13.8, getTerrainHeight(-13.8, -8.5) + 1.8, -8.5),
    new THREE.Vector3(-12.8, getTerrainHeight(-12.8, -4.5) + 2.2, -4.5),
    new THREE.Vector3(-12.6, getTerrainHeight(-12.6, -0.5) + 2.5, -0.5),
  ]);
  // Northeast elevated refinery pipe feeding East smelter
  addOverheadConduit([
    new THREE.Vector3(cols + 13.0, getTerrainHeight(cols + 13.0, -7.2) + 2.0, -7.2),
    new THREE.Vector3(cols + 11.8, getTerrainHeight(cols + 11.8, -3.0) + 2.4, -3.0),
    new THREE.Vector3(cols + 11.4, getTerrainHeight(cols + 11.4, 1.2) + 2.6, 1.2),
  ]);

  // Glowing Iron Brazier Torches flanking stairs, smelters, and canyon edges
  const brazierSpots: Array<{ x: number; z: number }> = [
    { x: -10.2, z: -1.4 },
    { x: -10.1, z: rows - 0.8 },
    { x: -10.5, z: rows + 1.8 },
    { x: cols + 8.8, z: 3.6 },
    { x: cols + 12.6, z: 13.8 },
    { x: -4.2, z: -2.0 },
    { x: cols + 3.2, z: -2.0 },
  ];
  const brazierPoleG = new THREE.CylinderGeometry(0.07, 0.11, 1.05, 8);
  const brazierBowlG = new THREE.CylinderGeometry(0.24, 0.14, 0.22, 8);
  const brazierFlameG = new THREE.OctahedronGeometry(0.18, 0);
  geometries.push(brazierPoleG, brazierBowlG, brazierFlameG);
  for (const bs of brazierSpots) {
    if (!isOutsideArena(bs.x, bs.z, 0.35) || isInsideAnyRiver(bs.x, bs.z, 0.25)) continue;
    const by = getTerrainHeight(bs.x, bs.z);
    const bg = new THREE.Group();
    bg.position.set(bs.x, by, bs.z);
    const pole = new THREE.Mesh(brazierPoleG, ironDarkMat);
    pole.position.y = 0.5;
    pole.castShadow = true;
    const bowl = new THREE.Mesh(brazierBowlG, bronzeTrimMat);
    bowl.position.y = 1.05;
    const flame = new THREE.Mesh(brazierFlameG, furnaceGlowMat);
    flame.position.y = 1.24;
    flame.scale.set(0.95, 1.45, 0.95);
    bg.add(pole, bowl, flame);
    bg.matrixAutoUpdate = false;
    bg.updateMatrix();
    group.add(bg);
  }

  // Rising embers Points (crater sparks)
  const emberDotTex = createTexture(64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255, 250, 200, 1)');
    grad.addColorStop(0.35, 'rgba(255, 175, 45, 0.95)');
    grad.addColorStop(0.75, 'rgba(255, 80, 0, 0.45)');
    grad.addColorStop(1, 'rgba(255, 40, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'lava_ember_dot_v1');

  const emberCount = Math.max(1, craterEmbersData.length);
  const emberPositions = new Float32Array(emberCount * 3);
  const emberDataAttr = new Float32Array(emberCount * 4);
  const emberIdxAttr = new Float32Array(emberCount);
  for (let i = 0; i < craterEmbersData.length; i++) {
    const ed = craterEmbersData[i];
    emberPositions[i * 3] = ed.x;
    emberPositions[i * 3 + 1] = ed.baseY;
    emberPositions[i * 3 + 2] = ed.z;
    emberDataAttr[i * 4] = ed.phase;
    emberDataAttr[i * 4 + 1] = ed.speed;
    emberDataAttr[i * 4 + 2] = ed.driftX;
    emberDataAttr[i * 4 + 3] = ed.driftZ;
    emberIdxAttr[i] = i;
  }
  const emberGeom = new THREE.BufferGeometry();
  emberGeom.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  emberGeom.setAttribute('aEmberData', new THREE.BufferAttribute(emberDataAttr, 4));
  emberGeom.setAttribute('aEmberIdx', new THREE.BufferAttribute(emberIdxAttr, 1));
  geometries.push(emberGeom);

  const emberMat = new THREE.PointsMaterial({
    map: emberDotTex,
    color: 0xffaa30,
    size: 0.30,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  emberMat.customProgramCacheKey = () => 'lava_ember_pts_v1';
  emberMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = lavaShaderUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec4 aEmberData;
        attribute float aEmberIdx;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float eCycle = mod(aEmberData.x + uTime * aEmberData.y, 1.0);
        float eSway = sin(uTime * 3.5 + aEmberIdx) * 0.16 * eCycle;
        transformed.x += aEmberData.z * eCycle + eSway;
        transformed.y += eCycle * 2.25;
        transformed.z += aEmberData.w * eCycle;`
      );
  };
  materials.push(emberMat);
  const emberPoints = new THREE.Points(emberGeom, emberMat);
  emberPoints.frustumCulled = false;
  group.add(emberPoints);

  // --------------------------------------------------------------------------
  // 6. SCATTERED CHARCOAL BASALT CLIFF OUTCROPS & HORIZON PEAKS
  // --------------------------------------------------------------------------
  const scatterRng = makeRng(88421);
  const baseBoulderGeom = new THREE.CylinderGeometry(0.76, 1.04, 1.0, 7);
  const bPos = baseBoulderGeom.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < bPos.count; i++) {
    const px = bPos.getX(i);
    const py = bPos.getY(i);
    const pz = bPos.getZ(i);
    const jitter = 0.80 + hash2D(px * 4.1, pz * 5.7) * 0.40;
    bPos.setXYZ(i, px * jitter, py, pz * jitter);
  }
  baseBoulderGeom.computeVertexNormals();
  geometries.push(baseBoulderGeom);

  const boulderMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < 120; i++) {
    const bx = centerX + (scatterRng() - 0.5) * (cols + 34);
    const bz = centerZ + (scatterRng() - 0.5) * (rows + 28) - 2;
    if (!isOutsideArena(bx, bz, 0.80)) continue;
    if (isInsideAnyRiver(bx, bz, 0.65)) continue;
    if (isNearVolcano(bx, bz, 0.45)) continue;
    if (Math.hypot(bx - centerX, bz + 18.8) < 7.2) continue;
    if (Math.hypot(bx + 12.6, bz - 0.2) < 3.6) continue;
    if (Math.hypot(bx - (cols + 11.4), bz - 2.0) < 3.8) continue;

    const sc = 0.28 + scatterRng() * 0.48;
    const sy = sc * (0.62 + scatterRng() * 0.58);
    const by = getTerrainHeight(bx, bz) + sy * 0.25;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(scatterRng() * 0.16, scatterRng() * Math.PI * 2, scatterRng() * 0.16);
    dummy.scale.set(sc * (0.9 + scatterRng() * 0.4), sy, sc * (0.9 + scatterRng() * 0.4));
    dummy.updateMatrix();
    boulderMatrices.push(dummy.matrix.clone());
  }

  // Far-north craggy mountain ridges framing left & right of central hero volcano
  for (let i = 0; i < 20; i++) {
    const rx = centerX - 24 + (i / 19) * (cols + 46) + (scatterRng() - 0.5) * 2.2;
    if (Math.abs(rx - centerX) < 6.4) continue; // Keep central hero volcano clear
    const rz = -17.5 - scatterRng() * 6.5;
    const scX = 2.5 + scatterRng() * 2.4;
    const scY = 2.8 + scatterRng() * 3.6;
    const scZ = 2.1 + scatterRng() * 2.0;
    dummy.position.set(rx, getTerrainHeight(rx, rz) + scY * 0.35, rz);
    dummy.rotation.set(0, scatterRng() * Math.PI * 2, 0);
    dummy.scale.set(scX, scY, scZ);
    dummy.updateMatrix();
    boulderMatrices.push(dummy.matrix.clone());
  }

  if (boulderMatrices.length > 0) {
    const instancedBoulders = new THREE.InstancedMesh(baseBoulderGeom, basaltRockMat, boulderMatrices.length);
    for (let i = 0; i < boulderMatrices.length; i++) {
      instancedBoulders.setMatrixAt(i, boulderMatrices[i]);
    }
    instancedBoulders.castShadow = true;
    instancedBoulders.receiveShadow = true;
    instancedBoulders.instanceMatrix.needsUpdate = true;
    instancedBoulders.matrixAutoUpdate = false;
    instancedBoulders.updateMatrix();
    group.add(instancedBoulders);
  }

  // --------------------------------------------------------------------------
  // 6c. GLOWING AMBER-GOLD CRYSTAL CLUSTERS (IMAGEM 1 Signature Asset!)
  // --------------------------------------------------------------------------
  const crystalMat = createStylizedMaterial('crystal', {
    color: 0xffc633,
    emissive: 0xff7b00,
    emissiveIntensity: 1.55,
    roughness: 0.16,
    metalness: 0.22,
  });
  materials.push(crystalMat);

  const crystalSpots: Array<{ x: number; z: number; count: number; hMax: number; seed: number }> = [
    // Prominent SW & SE foreground corner clusters flanking the south arena wall
    { x: -3.2, z: rows + 2.4, count: 6, hMax: 1.85, seed: 511 },
    { x: cols + 2.2, z: rows + 2.4, count: 6, hMax: 1.85, seed: 512 },
    // Left foreground canyon ledge & beside West furnace/river
    { x: -9.8, z: rows - 1.2, count: 6, hMax: 2.05, seed: 513 },
    { x: -4.2, z: 3.4, count: 5, hMax: 1.65, seed: 514 },
    // Right canyon ledge near mine track & smelter
    { x: cols + 8.6, z: rows - 0.6, count: 6, hMax: 2.05, seed: 515 },
    { x: cols + 3.4, z: 12.2, count: 5, hMax: 1.65, seed: 516 },
    { x: cols + 11.4, z: 4.8, count: 5, hMax: 1.75, seed: 517 },
    // Upper flanks & NW/NE ridges
    { x: cols + 3.5, z: -2.4, count: 5, hMax: 1.80, seed: 518 },
    { x: -4.5, z: -2.5, count: 5, hMax: 1.75, seed: 519 },
    { x: centerX + 7.2, z: -9.5, count: 5, hMax: 1.95, seed: 520 },
    { x: centerX - 7.4, z: -9.8, count: 5, hMax: 1.95, seed: 521 },
  ];

  const crystalGeoms: THREE.BufferGeometry[] = [];
  const socketGeoms: THREE.BufferGeometry[] = [];

  crystalSpots.forEach((spot) => {
    if (!isOutsideArena(spot.x, spot.z, 0.55) || isInsideAnyRiver(spot.x, spot.z, 0.35)) {
      return;
    }
    const cRng = makeRng(spot.seed);
    const groundY = getTerrainHeight(spot.x, spot.z);

    // Dark basalt rock bed socket anchoring the crystal cluster
    const bedGeom = new THREE.CylinderGeometry(0.65, 0.85, 0.36, 7);
    bedGeom.translate(spot.x, groundY + 0.08, spot.z);
    bedGeom.computeVertexNormals();
    socketGeoms.push(bedGeom.toNonIndexed());
    bedGeom.dispose();

    for (let k = 0; k < spot.count; k++) {
      const ang = (k / spot.count) * Math.PI * 2 + cRng() * 0.55;
      const dist = k === 0 ? 0 : 0.22 + cRng() * 0.34;
      const h = k === 0 ? spot.hMax : spot.hMax * (0.45 + cRng() * 0.45);
      const rBot = 0.16 + cRng() * 0.12;

      const shaftH = h * 0.68;
      const tipH = h * 0.32;
      const shaft = new THREE.CylinderGeometry(rBot * 0.92, rBot, shaftH, 6);
      shaft.translate(0, shaftH * 0.5, 0);
      const tip = new THREE.ConeGeometry(rBot * 0.92, tipH, 6);
      tip.translate(0, shaftH + tipH * 0.5, 0);

      const spire = BufferGeometryUtils.mergeGeometries([shaft.toNonIndexed(), tip.toNonIndexed()], false);
      shaft.dispose();
      tip.dispose();

      const tilt = k === 0 ? 0.10 : 0.26 + cRng() * 0.34;
      spire.rotateX(Math.sin(ang) * tilt);
      spire.rotateZ(-Math.cos(ang) * tilt);
      spire.rotateY(cRng() * Math.PI * 2);
      spire.translate(
        spot.x + Math.cos(ang) * dist,
        groundY + 0.12,
        spot.z + Math.sin(ang) * dist
      );
      spire.computeVertexNormals();
      crystalGeoms.push(spire);
    }
  });

  if (socketGeoms.length > 0) {
    const mergedSockets = BufferGeometryUtils.mergeGeometries(socketGeoms, false);
    socketGeoms.forEach((g) => g.dispose());
    geometries.push(mergedSockets);
    const sockMesh = new THREE.Mesh(mergedSockets, basaltRockMat);
    sockMesh.castShadow = true;
    sockMesh.receiveShadow = true;
    sockMesh.matrixAutoUpdate = false;
    sockMesh.updateMatrix();
    group.add(sockMesh);
  }

  if (crystalGeoms.length > 0) {
    const mergedCrystals = BufferGeometryUtils.mergeGeometries(crystalGeoms, false);
    crystalGeoms.forEach((g) => g.dispose());
    geometries.push(mergedCrystals);
    const cryMesh = new THREE.Mesh(mergedCrystals, crystalMat);
    cryMesh.castShadow = true;
    cryMesh.matrixAutoUpdate = false;
    cryMesh.updateMatrix();
    group.add(cryMesh);
  }

  // --------------------------------------------------------------------------
  // 6d. SOFT VOLUMETRIC VOLCANIC SMOKE PLUMES (North Volcano + Smelter Stacks)
  // --------------------------------------------------------------------------
  const smokePuffTex = createTexture(128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.48);
    grad.addColorStop(0, 'rgba(175, 165, 175, 0.72)');
    grad.addColorStop(0.45, 'rgba(130, 122, 134, 0.44)');
    grad.addColorStop(0.80, 'rgba(90, 82, 95, 0.14)');
    grad.addColorStop(1, 'rgba(60, 52, 65, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'lava_smoke_puff_v1');

  const smokeCount = Math.max(1, smokeData.length);
  const smokePositions = new Float32Array(smokeCount * 3);
  const smokeDataAttr = new Float32Array(smokeCount * 4);
  const smokeExtraAttr = new Float32Array(smokeCount * 2);
  for (let i = 0; i < smokeData.length; i++) {
    const sd = smokeData[i];
    smokePositions[i * 3] = sd.x;
    smokePositions[i * 3 + 1] = sd.baseY;
    smokePositions[i * 3 + 2] = sd.z;
    smokeDataAttr[i * 4] = sd.phase;
    smokeDataAttr[i * 4 + 1] = sd.speed;
    smokeDataAttr[i * 4 + 2] = sd.driftX;
    smokeDataAttr[i * 4 + 3] = sd.driftZ;
    smokeExtraAttr[i * 2] = sd.riseH;
    smokeExtraAttr[i * 2 + 1] = i;
  }
  const smokeGeom = new THREE.BufferGeometry();
  smokeGeom.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
  smokeGeom.setAttribute('aSmokeData', new THREE.BufferAttribute(smokeDataAttr, 4));
  smokeGeom.setAttribute('aSmokeExtra', new THREE.BufferAttribute(smokeExtraAttr, 2));
  geometries.push(smokeGeom);

  const smokeMat = new THREE.PointsMaterial({
    map: smokePuffTex,
    color: 0xd0c8d2,
    size: 3.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  smokeMat.customProgramCacheKey = () => 'lava_smoke_pts_v1';
  smokeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = lavaShaderUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec4 aSmokeData;
        attribute vec2 aSmokeExtra;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sCycle = mod(aSmokeData.x + uTime * aSmokeData.y, 1.0);
        transformed.x += aSmokeData.z * sCycle + sin(uTime * 1.4 + aSmokeExtra.y) * 0.25 * sCycle;
        transformed.y += sCycle * aSmokeExtra.x;
        transformed.z += aSmokeData.w * sCycle;`
      );
  };
  materials.push(smokeMat);
  const smokePoints = new THREE.Points(smokeGeom, smokeMat);
  smokePoints.frustumCulled = false;
  group.add(smokePoints);

  // --------------------------------------------------------------------------
  // 6e. AMBIENT FLOATING EMBER MOTES & LAVA WATERFALLS
  // --------------------------------------------------------------------------
  const waterfallSpots = [centerX - 12.2, centerX + 12.5];
  const waterfallGeoms: THREE.BufferGeometry[] = [];
  waterfallSpots.forEach((wx, idx) => {
    const wz = -17.5 - (idx % 2) * 1.8;
    const baseY = getTerrainHeight(wx, wz + 1.8);
    const fallCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.6, -0.5),
      new THREE.Vector3((idx === 0 ? -0.25 : 0.25), 2.1, 0.4),
      new THREE.Vector3(0, 0.6, 1.2),
      new THREE.Vector3(0, baseY + 0.04, 1.8),
    ]);
    const fallGeom = new THREE.TubeGeometry(fallCurve, 12, 0.30, 7, false);
    fallGeom.scale(1.35, 1.0, 0.6);
    fallGeom.translate(wx, 0, wz);
    waterfallGeoms.push(fallGeom.toNonIndexed());
    fallGeom.dispose();

    const splashGeom = new THREE.CircleGeometry(0.95, 14);
    splashGeom.rotateX(-Math.PI / 2);
    splashGeom.translate(wx, baseY + 0.05, wz + 1.8);
    waterfallGeoms.push(splashGeom.toNonIndexed());
    splashGeom.dispose();
  });
  if (waterfallGeoms.length > 0) {
    const mergedWf = BufferGeometryUtils.mergeGeometries(waterfallGeoms, false);
    waterfallGeoms.forEach((g) => g.dispose());
    geometries.push(mergedWf);
    const wfMesh = new THREE.Mesh(mergedWf, fissureLavaMat);
    wfMesh.matrixAutoUpdate = false;
    wfMesh.updateMatrix();
    group.add(wfMesh);
  }

  const ambientEmberRng = makeRng(9931);
  const ambientEmberCount = 95;
  const ambientEmberData: Array<{
    x: number;
    y: number;
    z: number;
    phase: number;
    speed: number;
    amp: number;
  }> = [];
  for (let i = 0; i < ambientEmberCount; i++) {
    ambientEmberData.push({
      x: centerX + (ambientEmberRng() - 0.5) * (cols + 26),
      y: 0.4 + ambientEmberRng() * 4.5,
      z: centerZ + (ambientEmberRng() - 0.5) * (rows + 22) - 2,
      phase: ambientEmberRng() * Math.PI * 2,
      speed: 0.16 + ambientEmberRng() * 0.24,
      amp: 0.25 + ambientEmberRng() * 0.45,
    });
  }
  const ambientPositions = new Float32Array(ambientEmberCount * 3);
  const ambientParams = new Float32Array(ambientEmberCount * 3);
  for (let i = 0; i < ambientEmberCount; i++) {
    const ad = ambientEmberData[i];
    ambientPositions[i * 3] = ad.x;
    ambientPositions[i * 3 + 1] = ad.y;
    ambientPositions[i * 3 + 2] = ad.z;
    ambientParams[i * 3] = ad.phase;
    ambientParams[i * 3 + 1] = ad.speed;
    ambientParams[i * 3 + 2] = ad.amp;
  }
  const ambientGeom = new THREE.BufferGeometry();
  ambientGeom.setAttribute('position', new THREE.BufferAttribute(ambientPositions, 3));
  ambientGeom.setAttribute('aAmbientData', new THREE.BufferAttribute(ambientParams, 3));
  geometries.push(ambientGeom);
  const ambientMat = new THREE.PointsMaterial({
    map: emberDotTex,
    color: 0xffba42,
    size: 0.24,
    transparent: true,
    opacity: 0.80,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  ambientMat.customProgramCacheKey = () => 'lava_ambient_pts_v1';
  ambientMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = lavaShaderUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec3 aAmbientData;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float aCycle = mod(aAmbientData.x * 0.15 + uTime * aAmbientData.y, 1.0);
        transformed.x += sin(uTime * 0.9 + aAmbientData.x) * aAmbientData.z;
        transformed.y = 0.35 + mod(position.y + aCycle * 3.8, 4.6);
        transformed.z += cos(uTime * 0.75 + aAmbientData.x) * aAmbientData.z;`
      );
  };
  materials.push(ambientMat);
  const ambientPoints = new THREE.Points(ambientGeom, ambientMat);
  ambientPoints.frustumCulled = false;
  group.add(ambientPoints);

  // --------------------------------------------------------------------------
  // 7. ATMOSPHERIC VOLCANIC SKY BACKDROP & CINEMATIC LAVA LIGHTS
  // --------------------------------------------------------------------------
  const lavaSkyTex = createTexture(512, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a0714');
    grad.addColorStop(0.42, '#220b16');
    grad.addColorStop(0.78, '#6e1b0a');
    grad.addColorStop(1, '#d9480b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }, 'lava_sky_grad_v5');
  const skyGeom = new THREE.PlaneGeometry(cols + 130, 42);
  geometries.push(skyGeom);
  const skyMat = new THREE.MeshBasicMaterial({ map: lavaSkyTex });
  materials.push(skyMat);
  const skyBackdrop = new THREE.Mesh(skyGeom, skyMat);
  skyBackdrop.position.set(centerX, 17, -30);
  skyBackdrop.matrixAutoUpdate = false;
  skyBackdrop.updateMatrix();
  group.add(skyBackdrop);

  // Baked colored magma light pools replacing real-time PointLights
  const lavaFakeLights: FakeColoredLight[] = [
    { x: crucibleX, y: 2.8, z: crucibleZ, color: 0xff7718, radius: 22, intensity: 0.72 },
    { x: cols + 10.2, y: 3.0, z: 3.6, color: 0xff8420, radius: 22, intensity: 0.72 },
    { x: centerX, y: 8.8, z: -10.5, color: 0xff6214, radius: 26, intensity: 0.75 },
  ];

  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }

  const lavaExclude = new Set<THREE.Object3D>([emberPoints, smokePoints, ambientPoints]);
  const lavaClones = consolidateSolidMaterialsForBatching(group, lavaExclude);
  bakeFakeLightsIntoGroup(group, lavaFakeLights, lavaExclude);
  mergeStaticGroupMeshes(group, lavaExclude, geometries);
  cleanupMergedVertexClones(lavaClones, geometries);
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return {
    group,
    update: (_deltaTime: number, time: number) => {
      lavaShaderUniforms.uTime.value = time;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
