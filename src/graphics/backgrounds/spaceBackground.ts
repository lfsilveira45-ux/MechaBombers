import * as THREE from 'three';
import type { ArenaBackgroundController, BackgroundBuildOptions } from './types';
import { attachInvertedHullOutline, mergeStaticGroupMeshes } from '../outlineUtils';
import {
  createTexture as bgCreateTexture,
  createLinearDataTexture as bgCreateLinearDataTexture,
  createNormalMapTexture as bgCreateNormalMapTexture,
} from './backgroundTextureUtils';

const nebulaCubeCache = new WeakMap<THREE.WebGLRenderer, THREE.WebGLCubeRenderTarget>();
const _savedViewport = new THREE.Vector4();
const _savedScissor = new THREE.Vector4();
let sharedSpaceNoiseTex: THREE.DataTexture | null = null;

function makeSpaceRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getSharedSpaceNoiseTex(): THREE.DataTexture {
  if (sharedSpaceNoiseTex) return sharedSpaceNoiseTex;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const lattice = new Float32Array(size * size);
  const rng = makeSpaceRng(918273);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rng();

  const sampleTile = (x: number, y: number, period: number): number => {
    const px = ((x % period) + period) % period;
    const py = ((y % period) + period) % period;
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const fx = px - x0;
    const fy = py - y0;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = lattice[(y0 & 255) * size + (x0 & 255)];
    const b = lattice[(y0 & 255) * size + (x1 & 255)];
    const c = lattice[(y1 & 255) * size + (x0 & 255)];
    const d = lattice[(y1 & 255) * size + (x1 & 255)];
    return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(sampleTile(x * 0.0625, y * 0.0625, 16) * 255);
      data[idx + 1] = Math.round(sampleTile((x + 41) * 0.125, (y + 19) * 0.125, 32) * 255);
      data[idx + 2] = Math.round(sampleTile((x + 97) * 0.25, (y + 73) * 0.25, 64) * 255);
      data[idx + 3] = Math.round(sampleTile((x + 151) * 0.5, (y + 131) * 0.5, 128) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  tex.userData.isSharedCache = true;
  sharedSpaceNoiseTex = tex;
  return tex;
}

function getSpaceTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  cacheKey: string,
  srgb = true
): THREE.Texture {
  const scopedKey = `space_${cacheKey}`;
  return srgb
    ? bgCreateTexture(width, height, draw, scopedKey)
    : bgCreateLinearDataTexture(width, height, draw, scopedKey);
}

function getSpaceNormalMap(
  width: number,
  height: number,
  drawHeight: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  strength: number,
  cacheKey: string
): THREE.Texture {
  return bgCreateNormalMapTexture(width, height, drawHeight, strength, `space_${cacheKey}`);
}

export function createCosmosSpaceBackground(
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

  // Camera overview basis at default 56-deg pitch:
  // Forward F = (0, -sin(56), -cos(56)) = (0, -0.8290, -0.5592)
  // Up      U = (0,  cos(56), -sin(56)) = (0,  0.5592, -0.8290)
  // Right   R = (1, 0, 0)
  const pitchRad = (56 * Math.PI) / 180;
  const sinPitch = Math.sin(pitchRad);
  const cosPitch = Math.cos(pitchRad);

  const cosmosUniforms = {
    uTime: { value: 0 },
  };

  // ============================================================================
  // 1. TRUE 360° SEAMLESS DEEP SPACE NEBULA & MILKY-WAY CELESTIAL SPHERE
  // Zero flat planes or rectangular edges from any angle or portrait/landscape ratio.
  // ============================================================================
  const skyDomeGeom = new THREE.SphereGeometry(680, 72, 48);
  geometries.push(skyDomeGeom);

  // Baked Sky Dome Material (samples static 3D nebula cubemap + renders crisp live native-res stars)
  const nebulaCubeUniform = { value: null as THREE.CubeTexture | null };
  const skyDomeBakedMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: cosmosUniforms.uTime,
      uNebulaCube: nebulaCubeUniform,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform samplerCube uNebulaCube;
      varying vec3 vDir;

      float hash31(vec3 p) {
        p = fract(p * vec3(443.8975, 397.2973, 491.1871));
        p += dot(p, p.yxz + 19.19);
        return fract((p.x + p.y) * p.z);
      }

      vec3 deepPinpointStars(vec3 d, float freq, float thresh) {
        vec3 cell = floor(d * freq);
        vec3 f = fract(d * freq) - 0.5;
        float r = hash31(cell);
        if (r < thresh) return vec3(0.0);
        vec3 jitter = vec3(
          hash31(cell + vec3(11.3, 3.1, 7.7)),
          hash31(cell + vec3(23.7, 19.1, 2.3)),
          hash31(cell + vec3(41.9, 5.7, 31.1))
        ) - 0.5;
        float dist = length(f - jitter * 0.65);
        float radius = 0.09 + 0.14 * fract(r * 73.1);
        float core = pow(smoothstep(radius, 0.0, dist), 2.2);
        float twinkle = 0.85 + 0.15 * sin(uTime * (1.2 + fract(r * 19.3) * 2.0) + r * 62.8);
        float mag = (0.35 + 0.65 * fract(r * 137.5)) * twinkle;

        float temp = fract(r * 53.7);
        vec3 tint = temp < 0.38
          ? vec3(0.68, 0.86, 1.0)
          : temp < 0.72
          ? vec3(0.98, 0.98, 1.0)
          : temp < 0.90
          ? vec3(0.84, 0.74, 1.0)
          : vec3(1.0, 0.92, 0.78);
        return tint * core * mag;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec4 baked = textureCube(uNebulaCube, d);
        vec3 col = baked.rgb;
        float starWeight = baked.a;

        vec3 stars = vec3(0.0);
        stars += deepPinpointStars(d, 155.0, 0.945) * 1.15;
        stars += deepPinpointStars(d + vec3(0.17, 0.31, 0.09), 245.0, 0.955) * 0.88;
        ${isLowQuality ? '' : 'stars += deepPinpointStars(d + vec3(0.61, 0.13, 0.47), 360.0, 0.962) * 0.65;'}
        col += stars * starWeight;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  materials.push(skyDomeBakedMat);

  const ensureNebulaCubeBaked = (renderer: THREE.WebGLRenderer) => {
    let cubeRT = nebulaCubeCache.get(renderer);
    if (!cubeRT) {
      const cubeRes = isLowQuality ? 256 : 512;
      cubeRT = new THREE.WebGLCubeRenderTarget(cubeRes, {
        type: THREE.HalfFloatType,
        generateMipmaps: false,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });

      const bakeGeom = new THREE.SphereGeometry(10, 32, 24);
      const bakeMat = new THREE.ShaderMaterial({
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;

          float hash31(vec3 p) {
            p = fract(p * vec3(443.8975, 397.2973, 491.1871));
            p += dot(p, p.yxz + 19.19);
            return fract((p.x + p.y) * p.z);
          }

          float noise3(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            vec3 u = f * f * (3.0 - 2.0 * f);
            float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
            float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
            float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
            float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
            float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
            float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
            float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
            float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
            return mix(
              mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
              mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
              u.z
            );
          }

          float fbm3(vec3 p) {
            float sum = 0.0;
            float amp = 0.5;
            for (int i = 0; i < 5; i++) {
              sum += amp * noise3(p);
              p = p * 2.04 + vec3(13.1, 29.7, 7.3);
              amp *= 0.5;
            }
            return sum;
          }

          float ridged3(vec3 p) {
            float sum = 0.0;
            float amp = 0.5;
            for (int i = 0; i < 4; i++) {
              float n = 1.0 - abs(noise3(p) * 2.0 - 1.0);
              sum += amp * n * n;
              p = p * 2.12 + vec3(5.7, 17.3, 23.9);
              amp *= 0.5;
            }
            return sum;
          }

          void main() {
            vec3 d = normalize(vDir);
            vec3 gDir = normalize(vec3(
              d.x * 0.92 + d.y * 0.39,
              -d.x * 0.39 + d.y * 0.92,
              d.z
            ));

            vec3 warp = vec3(
              fbm3(gDir * 2.6 + vec3(1.2, 3.4, 0.0)),
              fbm3(gDir * 2.6 + vec3(7.5, 2.1, 5.8)),
              fbm3(gDir * 2.6 + vec3(4.3, 9.2, 3.7))
            ) - 0.5;

            vec3 q = gDir * 3.1 + warp * 1.35;
            float gasBody = fbm3(q);
            float filaments = ridged3(q * 1.55 + warp * 0.65);
            float fineWisps = fbm3(q * 3.2 - warp * 0.9);
            float dustLane = smoothstep(0.42, 0.72, fbm3(gDir * 4.4 + warp * 0.85 + vec3(15.2, 6.1, 9.4)));

            vec3 camF = vec3(0.0, -0.8290, -0.5592);
            vec3 camU = vec3(0.0,  0.5592, -0.8290);
            float vx = d.x;
            float vy = dot(d, camU);
            float vz = dot(d, camF);

            float galacticBand = exp(-pow(gDir.y * 2.15 + warp.y * 0.75, 2.0));
            float frontWeight = smoothstep(-0.4, 0.45, vz);
            float leftPocket = exp(-dot(vec2(vx + 0.52, vy * 1.1), vec2(vx + 0.52, vy * 1.1)) * 4.2) * frontWeight;
            float rightSweep = exp(-dot(vec2(vx - 0.42, vy + 0.24), vec2(vx - 0.42, vy + 0.24)) * 3.8) * frontWeight;
            float upperVeil = exp(-pow((vy - 0.36) * 3.0, 2.0)) * frontWeight * smoothstep(0.9, 0.2, abs(vx));

            float regionMask = clamp(0.28 * galacticBand + leftPocket * 0.92 + rightSweep * 0.88 + upperVeil * 0.62, 0.0, 1.25);

            float cloudShape = smoothstep(0.36, 0.84, gasBody * 0.68 + filaments * 0.44 + fineWisps * 0.20);
            float dustExtinction = exp(-dustLane * 2.25);
            float nebIntensity = regionMask * cloudShape * dustExtinction;

            vec3 pitchVoid = vec3(0.0010, 0.0005, 0.0045);
            vec3 deepIndigo = vec3(0.04, 0.02, 0.16);
            vec3 cobaltBlue = vec3(0.05, 0.28, 0.84);
            vec3 royalViolet = vec3(0.44, 0.08, 0.86);
            vec3 magentaGlow = vec3(0.88, 0.11, 0.60);
            vec3 ionCyan = vec3(0.14, 0.70, 1.0);

            vec3 gasCol = mix(deepIndigo, cobaltBlue, smoothstep(0.22, 0.62, warp.x + 0.45));
            gasCol = mix(gasCol, royalViolet, smoothstep(0.32, 0.74, gasBody));
            gasCol = mix(gasCol, magentaGlow, smoothstep(0.46, 0.86, filaments) * (0.48 + 0.52 * rightSweep));
            gasCol = mix(gasCol, ionCyan, clamp(leftPocket * smoothstep(0.46, 0.85, filaments) * 0.76, 0.0, 0.78));

            float ionEdge = pow(clamp(filaments * cloudShape * dustExtinction, 0.0, 1.0), 3.1) * regionMask;
            gasCol += vec3(0.92, 0.68, 1.0) * ionEdge * 0.42;

            vec3 col = pitchVoid + gasCol * nebIntensity * 0.78;
            float clusterWeight = 0.55 + 0.85 * clamp(regionMask * (0.4 + cloudShape), 0.0, 1.0);
            float starWeight = clusterWeight * mix(0.42, 1.0, dustExtinction);

            gl_FragColor = vec4(col, starWeight);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      });

      const bakeScene = new THREE.Scene();
      const bakeSphere = new THREE.Mesh(bakeGeom, bakeMat);
      bakeScene.add(bakeSphere);
      const cubeCamera = new THREE.CubeCamera(0.1, 30, cubeRT);

      const prevTarget = renderer.getRenderTarget();
      const prevAutoClear = renderer.autoClear;
      const prevScissorTest = renderer.getScissorTest();
      const prevXr = renderer.xr.enabled;
      renderer.getViewport(_savedViewport);
      renderer.getScissor(_savedScissor);

      renderer.xr.enabled = false;
      renderer.autoClear = true;
      renderer.setScissorTest(false);
      cubeCamera.update(renderer, bakeScene);

      renderer.setRenderTarget(prevTarget);
      renderer.setViewport(_savedViewport);
      renderer.setScissor(_savedScissor);
      renderer.setScissorTest(prevScissorTest);
      renderer.autoClear = prevAutoClear;
      renderer.xr.enabled = prevXr;

      bakeGeom.dispose();
      bakeMat.dispose();
      nebulaCubeCache.set(renderer, cubeRT);
    }

    if (nebulaCubeUniform.value !== cubeRT.texture) {
      nebulaCubeUniform.value = cubeRT.texture;
      skyDomeMesh.material = skyDomeBakedMat;
    }
  };

  const skyDomeMesh = new THREE.Mesh(skyDomeGeom, skyDomeBakedMat);
  skyDomeMesh.name = 'cosmos_celestial_sky_dome';
  skyDomeMesh.position.set(centerX, 0, centerZ);
  skyDomeMesh.renderOrder = -12;
  skyDomeMesh.matrixAutoUpdate = false;
  skyDomeMesh.updateMatrix();
  skyDomeMesh.onBeforeRender = (renderer) => {
    ensureNebulaCubeBaked(renderer);
  };
  group.add(skyDomeMesh);

  // Subtle concentric volumetric inner gas veil sphere (r = 560m, additive) for 3D parallax depth on camera orbit
  const spaceNoiseUniform = { value: getSharedSpaceNoiseTex() };
  const innerVeilGeom = new THREE.SphereGeometry(560, 56, 36);
  geometries.push(innerVeilGeom);
  const innerVeilMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: cosmosUniforms.uTime,
      uNoiseTex: spaceNoiseUniform,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uNoiseTex;
      varying vec3 vDir;

      float fastVeilNoise(vec3 p) {
        vec4 s1 = texture2D(uNoiseTex, p.xy * 0.08 + vec2(p.z * 0.06, -p.z * 0.04));
        vec4 s2 = texture2D(uNoiseTex, p.yz * 0.16 - vec2(p.x * 0.07, p.x * 0.05));
        return s1.r * 0.35 + s1.g * 0.25 + s2.b * 0.25 + s2.a * 0.15;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 camF = vec3(0.0, -0.8290, -0.5592);
        vec3 camU = vec3(0.0,  0.5592, -0.8290);
        float vx = d.x;
        float vy = dot(d, camU);
        float frontWeight = smoothstep(-0.35, 0.5, dot(d, camF));

        vec3 q = d * 4.2 + vec3(uTime * 0.008, -uTime * 0.005, 2.4);
        float wisp = smoothstep(0.42, 0.82, fastVeilNoise(q)) * fastVeilNoise(q * 1.9 + vec3(3.1, 8.7, 1.9));
        float leftGlow = exp(-dot(vec2(vx + 0.52, vy), vec2(vx + 0.52, vy)) * 4.8);
        float rightGlow = exp(-dot(vec2(vx - 0.44, vy + 0.24), vec2(vx - 0.44, vy + 0.24)) * 4.2);

        float alpha = wisp * (0.14 + (leftGlow + rightGlow) * 0.55 * frontWeight) * 0.36;
        vec3 col = mix(vec3(0.24, 0.14, 0.72), vec3(0.76, 0.14, 0.58), clamp(rightGlow * 0.9 + wisp * 0.35, 0.0, 1.0));
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  materials.push(innerVeilMat);

  const innerVeilMesh = new THREE.Mesh(innerVeilGeom, innerVeilMat);
  innerVeilMesh.name = 'cosmos_inner_nebula_veil';
  innerVeilMesh.position.set(centerX, 0, centerZ);
  innerVeilMesh.renderOrder = -11;
  innerVeilMesh.matrixAutoUpdate = false;
  innerVeilMesh.updateMatrix();
  group.add(innerVeilMesh);

  // ============================================================================
  // 2. CRISP 3D PARALLAX PINPOINT STARS & HERO DIFFRACTION-SPIKE STARS
  // ============================================================================
  // Tight pinpoint star sprite (tiny razor-bright core, zero giant blurry snow circles!)
  const pinpointStarTex = getSpaceTexture(64, 64, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.46);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.12, 'rgba(240, 249, 255, 0.92)');
    g.addColorStop(0.32, 'rgba(147, 197, 253, 0.22)');
    g.addColorStop(0.62, 'rgba(139, 92, 246, 0.04)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 'cosmos_pinpoint_star_tex_v3');

  // Crisp 4-point cross optical diffraction-spike sprite
  const diffractionSpikeTex = getSpaceTexture(256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.30);
    halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
    halo.addColorStop(0.14, 'rgba(216, 180, 254, 0.42)');
    halo.addColorStop(0.45, 'rgba(96, 165, 250, 0.08)');
    halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    const hRay = ctx.createLinearGradient(0, cy, w, cy);
    hRay.addColorStop(0.0, 'rgba(147, 197, 253, 0)');
    hRay.addColorStop(0.32, 'rgba(196, 181, 253, 0.28)');
    hRay.addColorStop(0.47, 'rgba(255, 255, 255, 0.95)');
    hRay.addColorStop(0.50, 'rgba(255, 255, 255, 1.0)');
    hRay.addColorStop(0.53, 'rgba(255, 255, 255, 0.95)');
    hRay.addColorStop(0.68, 'rgba(196, 181, 253, 0.28)');
    hRay.addColorStop(1.0, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = hRay;
    ctx.beginPath();
    ctx.moveTo(8, cy);
    ctx.quadraticCurveTo(cx, cy - 4.2, w - 8, cy);
    ctx.quadraticCurveTo(cx, cy + 4.2, 8, cy);
    ctx.fill();

    const vRay = ctx.createLinearGradient(cx, 0, cx, h);
    vRay.addColorStop(0.0, 'rgba(147, 197, 253, 0)');
    vRay.addColorStop(0.32, 'rgba(196, 181, 253, 0.28)');
    vRay.addColorStop(0.47, 'rgba(255, 255, 255, 0.95)');
    vRay.addColorStop(0.50, 'rgba(255, 255, 255, 1.0)');
    vRay.addColorStop(0.53, 'rgba(255, 255, 255, 0.95)');
    vRay.addColorStop(0.68, 'rgba(196, 181, 253, 0.28)');
    vRay.addColorStop(1.0, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = vRay;
    ctx.beginPath();
    ctx.moveTo(cx, 8);
    ctx.quadraticCurveTo(cx - 4.2, cy, cx, h - 8);
    ctx.quadraticCurveTo(cx + 4.2, cy, cx, 8);
    ctx.fill();

    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 14);
    core.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    core.addColorStop(0.45, 'rgba(240, 249, 255, 0.88)');
    core.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
  }, 'cosmos_diffraction_spike_tex_v3');

  // Distribute parallax pinpoint stars across a 3D spherical shell (r = 260..460m)
  const parallaxStarCount = isLowQuality ? 1650 : 2600;
  const parallaxStarGeom = new THREE.BufferGeometry();
  geometries.push(parallaxStarGeom);
  const pStarPos = new Float32Array(parallaxStarCount * 3);
  const pStarCol = new Float32Array(parallaxStarCount * 3);
  const pStarSize = new Float32Array(parallaxStarCount);
  const pStarPhase = new Float32Array(parallaxStarCount);
  const starRng = makeSpaceRng(7141);

  for (let i = 0; i < parallaxStarCount; i++) {
    const theta = starRng() * Math.PI * 2;
    const cosPhi = starRng() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const rad = 260 + starRng() * 220;

    pStarPos[i * 3] = centerX + rad * sinPhi * Math.cos(theta);
    pStarPos[i * 3 + 1] = rad * cosPhi;
    pStarPos[i * 3 + 2] = centerZ + rad * sinPhi * Math.sin(theta);

    const tint = starRng();
    if (tint < 0.35) {
      pStarCol[i * 3] = 0.70;
      pStarCol[i * 3 + 1] = 0.88;
      pStarCol[i * 3 + 2] = 1.0;
    } else if (tint < 0.72) {
      pStarCol[i * 3] = 0.98;
      pStarCol[i * 3 + 1] = 0.98;
      pStarCol[i * 3 + 2] = 1.0;
    } else if (tint < 0.90) {
      pStarCol[i * 3] = 0.86;
      pStarCol[i * 3 + 1] = 0.76;
      pStarCol[i * 3 + 2] = 1.0;
    } else {
      pStarCol[i * 3] = 1.0;
      pStarCol[i * 3 + 1] = 0.93;
      pStarCol[i * 3 + 2] = 0.80;
    }

    // Restrained crisp pinpoint sizing (no chunky blurry dots)
    const rSize = starRng();
    pStarSize[i] = rSize > 0.94 ? 3.2 + starRng() * 1.8 : rSize > 0.70 ? 1.8 + starRng() * 1.1 : 1.0 + starRng() * 0.8;
    pStarPhase[i] = starRng() * Math.PI * 2;
  }

  parallaxStarGeom.setAttribute('position', new THREE.BufferAttribute(pStarPos, 3));
  parallaxStarGeom.setAttribute('color', new THREE.BufferAttribute(pStarCol, 3));
  parallaxStarGeom.setAttribute('aSize', new THREE.BufferAttribute(pStarSize, 1));
  parallaxStarGeom.setAttribute('aPhase', new THREE.BufferAttribute(pStarPhase, 1));

  const parallaxStarMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: cosmosUniforms.uTime,
      uSprite: { value: pinpointStarTex },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = color;
        vTwinkle = 0.78 + 0.22 * sin(uTime * 1.9 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (340.0 / max(1.0, -mvPos.z)), 1.2, 6.2);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float a = tex.a * vTwinkle;
        if (a < 0.02) discard;
        gl_FragColor = vec4(vColor * tex.rgb * (0.95 + vTwinkle * 0.25), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  materials.push(parallaxStarMat);

  const parallaxStarPoints = new THREE.Points(parallaxStarGeom, parallaxStarMat);
  parallaxStarPoints.name = 'cosmos_parallax_stars';
  parallaxStarPoints.renderOrder = -8;
  parallaxStarPoints.matrixAutoUpdate = false;
  parallaxStarPoints.updateMatrix();
  group.add(parallaxStarPoints);

  // Camera-basis helper strictly for placing hero spike stars in the visible celestial hemisphere + around full sphere
  const camPlaneToWorld = (sx: number, sy: number, forwardDepth: number): THREE.Vector3 => {
    return new THREE.Vector3(
      centerX + sx,
      -forwardDepth * sinPitch + sy * cosPitch,
      centerZ - forwardDepth * cosPitch - sy * sinPitch
    );
  };

  const heroStarRng = makeSpaceRng(7209);
  const heroStarSpecs: Array<{ pos: THREE.Vector3; size: number; col: [number, number, number] }> = [];

  // Key bright spike stars visible in upper sky, left thruster nebula & lower-right nebula (like Image 1)
  const visibleHeroCoords: Array<{ sx: number; sy: number; size: number; col: [number, number, number] }> = [
    { sx: -110, sy: 96, size: 18.0, col: [0.86, 0.94, 1.0] },
    { sx: -52, sy: 92, size: 15.0, col: [0.92, 0.86, 1.0] },
    { sx: -10, sy: 98, size: 21.0, col: [0.96, 0.98, 1.0] },
    { sx: 42, sy: 90, size: 16.0, col: [0.80, 0.92, 1.0] },
    { sx: -158, sy: 54, size: 17.5, col: [0.82, 0.92, 1.0] },
    { sx: -136, sy: 14, size: 15.5, col: [0.95, 0.86, 1.0] },
    { sx: -162, sy: -24, size: 19.0, col: [0.78, 0.92, 1.0] },
    { sx: -124, sy: -68, size: 16.5, col: [0.90, 0.84, 1.0] },
    { sx: 148, sy: -62, size: 18.0, col: [0.96, 0.86, 1.0] },
    { sx: 106, sy: -80, size: 17.0, col: [0.84, 0.94, 1.0] },
  ];
  visibleHeroCoords.forEach((vc, idx) => {
    heroStarSpecs.push({
      pos: camPlaneToWorld(vc.sx, vc.sy, 260 + (idx % 4) * 14),
      size: vc.size,
      col: vc.col,
    });
  });

  // Additional 34 medium spike stars distributed seamlessly across the 360-deg sphere
  for (let i = 0; i < 34; i++) {
    const theta = heroStarRng() * Math.PI * 2;
    const cosPhi = heroStarRng() * 2 - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
    const rad = 290 + heroStarRng() * 140;
    const wp = new THREE.Vector3(
      centerX + rad * sinPhi * Math.cos(theta),
      rad * cosPhi,
      centerZ + rad * sinPhi * Math.sin(theta)
    );
    const cPick = heroStarRng();
    const col: [number, number, number] =
      cPick < 0.4 ? [0.82, 0.92, 1.0] : cPick < 0.78 ? [0.96, 0.98, 1.0] : [0.92, 0.84, 1.0];
    heroStarSpecs.push({ pos: wp, size: 9.5 + heroStarRng() * 6.0, col });
  }

  const heroStarCount = heroStarSpecs.length;
  const heroStarGeom = new THREE.BufferGeometry();
  geometries.push(heroStarGeom);
  const hPos = new Float32Array(heroStarCount * 3);
  const hCol = new Float32Array(heroStarCount * 3);
  const hSize = new Float32Array(heroStarCount);
  const hPhase = new Float32Array(heroStarCount);

  heroStarSpecs.forEach((st, i) => {
    hPos[i * 3] = st.pos.x;
    hPos[i * 3 + 1] = st.pos.y;
    hPos[i * 3 + 2] = st.pos.z;
    hCol[i * 3] = st.col[0];
    hCol[i * 3 + 1] = st.col[1];
    hCol[i * 3 + 2] = st.col[2];
    hSize[i] = st.size;
    hPhase[i] = heroStarRng() * Math.PI * 2;
  });

  heroStarGeom.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  heroStarGeom.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
  heroStarGeom.setAttribute('aSize', new THREE.BufferAttribute(hSize, 1));
  heroStarGeom.setAttribute('aPhase', new THREE.BufferAttribute(hPhase, 1));

  const heroStarMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: cosmosUniforms.uTime,
      uSprite: { value: diffractionSpikeTex },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 color;
      uniform float uTime;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        vColor = color;
        vPulse = 0.88 + 0.12 * sin(uTime * 1.7 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (360.0 / max(1.0, -mvPos.z)), 8.0, 48.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      varying vec3 vColor;
      varying float vPulse;
      void main() {
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        float a = tex.a * vPulse;
        if (a < 0.015) discard;
        gl_FragColor = vec4(vColor * tex.rgb * (1.15 * vPulse), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  materials.push(heroStarMat);

  const heroStarPoints = new THREE.Points(heroStarGeom, heroStarMat);
  heroStarPoints.name = 'cosmos_diffraction_stars';
  heroStarPoints.renderOrder = -7;
  heroStarPoints.matrixAutoUpdate = false;
  heroStarPoints.updateMatrix();
  group.add(heroStarPoints);

  if (options?.isStoryInterior) {
    return {
      group,
      preRender: (renderer: THREE.WebGLRenderer) => {
        ensureNebulaCubeBaked(renderer);
      },
      update: (_deltaTime: number, time: number) => {
        cosmosUniforms.uTime.value = time;
      },
      dispose: () => {
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
      },
    };
  }

  if (options?.isStoryOpenWorld) {
    // ========================================================================
    // STORY MODE: ESTAÇÃO ORBITAL COSMOS (SETOR FINAL — PLANETA DRONEX)
    // True organic, multi-tiered orbital station floating in deep space:
    // - Concentric Core Ring Platform (92, 52) + Circular Arena Orbital Ring (150, 52)
    // - Rounded/octagonal module foundation pods + sweeping curved truss bridges
    // - Detailed 3D clouded planet (bottom-left) + cratered moon & ships (top-right)
    // Zero flat rectangular slab! Classic Arena Battlecruiser path stays untouched.
    // ========================================================================
    const stationDeckTex = getSpaceTexture(512, 512, (ctx, w, h) => {
      const rng = makeSpaceRng(88421);
      ctx.fillStyle = '#1b263b';
      ctx.fillRect(0, 0, w, h);
      for (let py = 0; py < h; py += 64) {
        for (let px = 0; px < w; px += 64) {
          const shade = rng();
          ctx.fillStyle = shade < 0.35 ? '#22314a' : shade < 0.7 ? '#1d2b42' : '#172235';
          ctx.fillRect(px + 2, py + 2, 60, 60);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 2, py + 2, 60, 60);
          ctx.fillStyle = 'rgba(203, 213, 225, 0.32)';
          ctx.fillRect(px + 5, py + 5, 3, 3);
          ctx.fillRect(px + 56, py + 5, 3, 3);
          ctx.fillRect(px + 5, py + 56, 3, 3);
          ctx.fillRect(px + 56, py + 56, 3, 3);
        }
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.20)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.moveTo(w * 0.5, 0);
      ctx.lineTo(w * 0.5, h);
      ctx.stroke();
    }, 'orbital_station_deck_v1');
    stationDeckTex.wrapS = THREE.RepeatWrapping;
    stationDeckTex.wrapT = THREE.RepeatWrapping;
    stationDeckTex.repeat.set(4, 4);

    const hullTex = getSpaceTexture(512, 512, (ctx, w, h) => {
      const rng = makeSpaceRng(91204);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const pw = 24 + rng() * 90;
        const ph = 18 + rng() * 70;
        ctx.fillStyle = rng() > 0.5 ? '#1e293b' : '#141e30';
        ctx.fillRect(x, y, pw, ph);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, pw, ph);
      }
    }, 'orbital_underhull_v1');
    hullTex.wrapS = THREE.RepeatWrapping;
    hullTex.wrapT = THREE.RepeatWrapping;
    hullTex.repeat.set(3, 2);

    const deckMat = new THREE.MeshStandardMaterial({
      map: stationDeckTex,
      color: 0xd0dced,
      metalness: 0.72,
      roughness: 0.34,
    });
    const hullDarkMat = new THREE.MeshStandardMaterial({
      map: hullTex,
      color: 0x1e293b,
      metalness: 0.78,
      roughness: 0.42,
    });
    const strutMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      metalness: 0.84,
      roughness: 0.28,
    });
    const cyanRailMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.85,
      roughness: 0.18,
      metalness: 0.25,
    });
    const violetRailMat = new THREE.MeshStandardMaterial({
      color: 0xe9d5ff,
      emissive: 0x9333ea,
      emissiveIntensity: 1.55,
      roughness: 0.2,
      metalness: 0.25,
    });
    const beaconGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const thrusterPlumeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.push(deckMat, hullDarkMat, strutMat, cyanRailMat, violetRailMat, beaconGlowMat, thrusterPlumeMat);

    const addStationPod = (
      x: number,
      z: number,
      rx: number,
      rz: number,
      depth: number,
      sides: number,
      railMat: THREE.Material
    ) => {
      const topGeo = new THREE.CylinderGeometry(1, 0.94, 0.85, sides);
      geometries.push(topGeo);
      const top = new THREE.Mesh(topGeo, deckMat);
      top.position.set(x, -0.46, z);
      top.scale.set(rx, 1, rz);
      top.receiveShadow = shadowsEnabled;
      group.add(top);

      const collarGeo = new THREE.TorusGeometry(1, 0.032, 6, Math.max(12, sides));
      geometries.push(collarGeo);
      const collar = new THREE.Mesh(collarGeo, railMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(x, -0.06, z);
      collar.scale.set(rx * 1.01, rz * 1.01, 1);
      group.add(collar);

      const underGeo = new THREE.CylinderGeometry(0.92, 0.42, depth, Math.max(8, sides));
      geometries.push(underGeo);
      const under = new THREE.Mesh(underGeo, hullDarkMat);
      under.position.set(x, -0.88 - depth * 0.5, z);
      under.scale.set(rx * 0.96, 1, rz * 0.96);
      group.add(under);
    };

    const addCurvedTrussBridge = (
      pts: THREE.Vector3[],
      width: number,
      railMat: THREE.Material,
      tubularSteps = 32
    ) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const spineGeo = new THREE.TubeGeometry(curve, tubularSteps, width * 0.5, 6, false);
      geometries.push(spineGeo);
      const spine = new THREE.Mesh(spineGeo, hullDarkMat);
      spine.scale.set(1, 0.24, 1);
      spine.position.y = -0.35;
      group.add(spine);

      const railGeo = new THREE.TubeGeometry(curve, tubularSteps, 0.16, 6, false);
      geometries.push(railGeo);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.y = -0.02;
      group.add(rail);

      const keelGeo = new THREE.TubeGeometry(curve, tubularSteps, 0.26, 5, false);
      geometries.push(keelGeo);
      const keel = new THREE.Mesh(keelGeo, strutMat);
      keel.position.y = -1.6;
      group.add(keel);
    };

    // 1. Giant Concentric Central Core Substructure at (92, 52)
    addStationPod(92, 52, 26, 20, 14, 24, cyanRailMat);
    const coreRingSpecs: Array<[number, number, number, THREE.Material]> = [
      [29, 0.55, -0.25, strutMat],
      [21.5, 0.28, -0.04, cyanRailMat],
      [14.2, 0.24, -0.02, violetRailMat],
      [33.5, 0.34, -3.6, hullDarkMat],
      [24, 0.2, -7.2, cyanRailMat],
    ];
    for (const [rad, tube, ry, mat] of coreRingSpecs) {
      const rGeo = new THREE.TorusGeometry(rad, tube, 8, 48);
      geometries.push(rGeo);
      const rMesh = new THREE.Mesh(rGeo, mat);
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.set(92, ry, 52);
      group.add(rMesh);
    }
    const spokeGeo = new THREE.BoxGeometry(36, 1.15, 0.85);
    geometries.push(spokeGeo);
    for (let i = 0; i < 6; i++) {
      const spoke = new THREE.Mesh(spokeGeo, strutMat);
      spoke.position.set(92, -1.6, 52);
      spoke.rotation.y = (i / 6) * Math.PI;
      group.add(spoke);
    }
    const reactorDomeGeo = new THREE.SphereGeometry(9.5, 20, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    geometries.push(reactorDomeGeo);
    const reactorDome = new THREE.Mesh(reactorDomeGeo, cyanRailMat);
    reactorDome.position.set(92, -10.5, 52);
    group.add(reactorDome);

    // 2. Circular / Octagonal Battle Arena Orbital Ring Platform (PRESERVED bounds 132..168, 36..68 -> center 150, 52)
    addStationPod(150, 52, 24.5, 21.5, 11.5, 16, violetRailMat);
    const arenaRingOuterGeo = new THREE.TorusGeometry(25.2, 0.65, 8, 36);
    geometries.push(arenaRingOuterGeo);
    const arenaRingOuter = new THREE.Mesh(arenaRingOuterGeo, strutMat);
    arenaRingOuter.rotation.x = Math.PI / 2;
    arenaRingOuter.scale.set(1.02, 0.88, 1);
    arenaRingOuter.position.set(150, -0.35, 52);
    group.add(arenaRingOuter);

    const arenaGlowRingGeo = new THREE.TorusGeometry(22.6, 0.22, 6, 36);
    geometries.push(arenaGlowRingGeo);
    const arenaGlowRing = new THREE.Mesh(arenaGlowRingGeo, cyanRailMat);
    arenaGlowRing.rotation.x = Math.PI / 2;
    arenaGlowRing.scale.set(1.02, 0.88, 1);
    arenaGlowRing.position.set(150, -0.04, 52);
    group.add(arenaGlowRing);

    // 3. Bomber-One Arrival Dock (X:4..28, Z:44..64) + Secret Vault Pod (30,88)
    addStationPod(16, 54, 15.5, 13, 8.5, 14, cyanRailMat);
    addStationPod(30, 88, 8.5, 7.5, 6.5, 10, violetRailMat);

    // 4. Rounded / Octagonal Foundation Pods for ALL 9 Orbital Modules
    const modulePods: Array<[number, number, number, number, number, number, THREE.Material]> = [
      [31, 17.5, 13.5, 8.5, 6.5, 12, cyanRailMat],
      [62, 14, 15, 10.5, 6.0, 10, cyanRailMat],
      [102, 14, 13, 10.5, 7.5, 8, violetRailMat],
      [138, 14, 15, 10.5, 7.2, 12, cyanRailMat],
      [169, 15, 12.5, 11.5, 7.0, 8, violetRailMat],
      [48.5, 84, 12.5, 11.5, 6.8, 16, cyanRailMat],
      [74, 84, 13, 11.5, 6.5, 12, violetRailMat],
      [110, 84, 13, 11.5, 6.5, 10, cyanRailMat],
      [140, 84, 15, 11.5, 6.2, 10, cyanRailMat],
    ];
    for (const [px, pz, rx, rz, d, sides, mat] of modulePods) {
      addStationPod(px, pz, rx, rz, d, sides, mat);
    }

    // 5. Sweeping Organic Curved & Diagonal Elevated Truss Bridges
    addCurvedTrussBridge(
      [new THREE.Vector3(24, 0, 52), new THREE.Vector3(60, 0, 52), new THREE.Vector3(92, 0, 52), new THREE.Vector3(124, 0, 52), new THREE.Vector3(148, 0, 52)],
      8.2,
      cyanRailMat,
      36
    );
    addCurvedTrussBridge(
      [
        new THREE.Vector3(14, 0, 46),
        new THREE.Vector3(26, 0, 22),
        new THREE.Vector3(62, 0, 14),
        new THREE.Vector3(102, 0, 14),
        new THREE.Vector3(140, 0, 15),
        new THREE.Vector3(172, 0, 22),
        new THREE.Vector3(172, 0, 46),
      ],
      6.8,
      cyanRailMat,
      48
    );
    addCurvedTrussBridge(
      [
        new THREE.Vector3(14, 0, 62),
        new THREE.Vector3(28, 0, 86),
        new THREE.Vector3(49, 0, 85),
        new THREE.Vector3(76, 0, 85),
        new THREE.Vector3(110, 0, 85),
        new THREE.Vector3(142, 0, 85),
        new THREE.Vector3(172, 0, 72),
        new THREE.Vector3(172, 0, 58),
      ],
      6.8,
      violetRailMat,
      48
    );
    addCurvedTrussBridge([new THREE.Vector3(62, 0, 18), new THREE.Vector3(64, 0, 44), new THREE.Vector3(84, 0, 50)], 4.8, cyanRailMat, 24);
    addCurvedTrussBridge([new THREE.Vector3(102, 0, 18), new THREE.Vector3(96, 0, 36), new THREE.Vector3(92, 0, 48)], 4.8, violetRailMat, 24);
    addCurvedTrussBridge([new THREE.Vector3(138, 0, 20), new THREE.Vector3(120, 0, 44), new THREE.Vector3(100, 0, 50)], 4.8, cyanRailMat, 24);
    addCurvedTrussBridge([new THREE.Vector3(48, 0, 80), new THREE.Vector3(64, 0, 68), new THREE.Vector3(84, 0, 56)], 4.8, violetRailMat, 24);
    addCurvedTrussBridge([new THREE.Vector3(92, 0, 58), new THREE.Vector3(92, 0, 72), new THREE.Vector3(108, 0, 82)], 4.8, cyanRailMat, 24);
    addCurvedTrussBridge([new THREE.Vector3(102, 0, 58), new THREE.Vector3(124, 0, 68), new THREE.Vector3(140, 0, 78)], 4.8, violetRailMat, 24);
    addCurvedTrussBridge([new THREE.Vector3(24, 0, 44), new THREE.Vector3(46, 0, 29), new THREE.Vector3(92, 0, 27), new THREE.Vector3(140, 0, 29), new THREE.Vector3(168, 0, 40)], 4.2, strutMat, 40);
    addCurvedTrussBridge([new THREE.Vector3(24, 0, 60), new THREE.Vector3(46, 0, 72), new THREE.Vector3(92, 0, 73), new THREE.Vector3(140, 0, 72), new THREE.Vector3(168, 0, 64)], 4.2, strutMat, 40);

    // 6. Outer Stabilizer Arms, Thruster Nacelles, Pulsing Beacons & Ion Plumes
    const thrusterPlumes: Array<{ mesh: THREE.Mesh; seed: number }> = [];
    const armSpecs: Array<[number, number, number, number, number]> = [
      [-10, 54, 1, 0, 0.3],
      [194, 52, -1, 0, 1.1],
      [102, -8, 0, 1, 2.0],
      [108, 114, 0, -1, 3.2],
      [182, 16, -0.7, 0.7, 4.0],
      [182, 86, -0.7, -0.7, 5.1],
    ];
    const nacelleGeo = new THREE.CylinderGeometry(2.1, 2.8, 5.2, 10);
    const plumeGeo = new THREE.ConeGeometry(1.9, 10.5, 12, 1, true);
    const beaconGeo = new THREE.SphereGeometry(0.65, 10, 8);
    geometries.push(nacelleGeo, plumeGeo, beaconGeo);

    for (const [ax, az, dx, dz, seed] of armSpecs) {
      const ang = Math.atan2(dx, dz);
      const nacelle = new THREE.Mesh(nacelleGeo, hullDarkMat);
      nacelle.position.set(ax, -2.2, az);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.rotation.z = -ang;
      group.add(nacelle);

      const plume = new THREE.Mesh(plumeGeo, thrusterPlumeMat);
      plume.position.set(ax - dx * 7.2, -2.2, az - dz * 7.2);
      plume.rotation.x = -Math.PI / 2;
      plume.rotation.z = ang;
      group.add(plume);
      thrusterPlumes.push({ mesh: plume, seed });

      const beacon = new THREE.Mesh(beaconGeo, beaconGlowMat);
      beacon.position.set(ax, 0.85, az);
      group.add(beacon);
    }

    // 7. Detailed 3D Blue/Clouded Planet Partially Visible in Bottom-Left
    const planetTex = getSpaceTexture(1024, 512, (ctx, w, h) => {
      const rng = makeSpaceRng(51902);
      const ocean = ctx.createLinearGradient(0, 0, 0, h);
      ocean.addColorStop(0.0, '#cfe8ff');
      ocean.addColorStop(0.14, '#1d4ed8');
      ocean.addColorStop(0.5, '#0284c7');
      ocean.addColorStop(0.86, '#1e3a8a');
      ocean.addColorStop(1.0, '#dbeafe');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, w, h);
      for (let c = 0; c < 18; c++) {
        const cx = rng() * w;
        const cy = h * 0.18 + rng() * h * 0.64;
        const rx = 38 + rng() * 95;
        const ry = 22 + rng() * 54;
        ctx.fillStyle = rng() > 0.35 ? '#15803d' : '#65a30d';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, (rng() - 0.5) * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = rng() > 0.4 ? '#ca8a04' : '#16a34a';
        ctx.beginPath();
        ctx.ellipse(cx + (rng() - 0.5) * rx * 0.4, cy, rx * 0.55, ry * 0.52, (rng() - 0.5) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.25;
      for (let s = 0; s < 24; s++) {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, 18 + rng() * 50, 10 + rng() * 28, rng() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }, 'orbital_planet_surface_v1');

    const cloudTex = getSpaceTexture(1024, 512, (ctx, w, h) => {
      const rng = makeSpaceRng(71239);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 65; i++) {
        const cx = rng() * w;
        const cy = rng() * h;
        const rx = 28 + rng() * 88;
        const ry = 8 + rng() * 22;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
        g.addColorStop(0, 'rgba(255,255,255,0.62)');
        g.addColorStop(0.55, 'rgba(224,242,254,0.34)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }, 'orbital_planet_clouds_v1');

    const planetGeo = new THREE.SphereGeometry(58, 48, 36);
    const cloudGeo = new THREE.SphereGeometry(59.2, 40, 30);
    const atmoGeo = new THREE.SphereGeometry(62.8, 40, 30);
    geometries.push(planetGeo, cloudGeo, atmoGeo);

    const planetMat = new THREE.MeshStandardMaterial({
      map: planetTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    const cloudMat = new THREE.MeshStandardMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      roughness: 0.9,
    });
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewPos))), 2.6);
          vec3 col = mix(vec3(0.08, 0.45, 0.98), vec3(0.55, 0.90, 1.0), fresnel);
          gl_FragColor = vec4(col, fresnel * 0.72);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    materials.push(planetMat, cloudMat, atmoMat);

    const planetGroup = new THREE.Group();
    planetGroup.position.set(-28, -56, rows + 32);
    const planetMesh = new THREE.Mesh(planetGeo, planetMat);
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    planetGroup.add(planetMesh, cloudMesh, atmoMesh);
    group.add(planetGroup);

    // 8. Small Cratered Moon + Distant Patrol Cruisers (Top-Right Sky)
    const moonTex = getSpaceTexture(512, 256, (ctx, w, h) => {
      const rng = makeSpaceRng(33019);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        const cx = rng() * w;
        const cy = rng() * h;
        const r = 6 + rng() * 24;
        ctx.fillStyle = rng() > 0.45 ? 'rgba(71,85,105,0.55)' : 'rgba(100,116,139,0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(226,232,240,0.28)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }, 'orbital_moon_v1');

    const moonGeo = new THREE.SphereGeometry(15.5, 28, 22);
    const moonMat = new THREE.MeshStandardMaterial({
      map: moonTex,
      roughness: 0.92,
      metalness: 0.05,
    });
    geometries.push(moonGeo);
    materials.push(moonMat);
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(cols + 18, -42, -24);
    group.add(moonMesh);

    const patrolShips: Array<{ grp: THREE.Group; baseX: number; baseY: number; baseZ: number; speed: number; amp: number; phase: number }> = [];
    const shipBodyGeo = new THREE.ConeGeometry(0.95, 5.2, 6);
    const shipWingGeo = new THREE.BoxGeometry(4.6, 0.25, 1.4);
    const shipGlowGeo = new THREE.SphereGeometry(0.55, 8, 6);
    geometries.push(shipBodyGeo, shipWingGeo, shipGlowGeo);
    for (let i = 0; i < 3; i++) {
      const sg = new THREE.Group();
      const sb = new THREE.Mesh(shipBodyGeo, strutMat);
      sb.rotation.z = -Math.PI / 2;
      const sw = new THREE.Mesh(shipWingGeo, hullDarkMat);
      sw.position.x = -0.7;
      const sglow = new THREE.Mesh(shipGlowGeo, beaconGlowMat);
      sglow.position.x = -2.75;
      sg.add(sb, sw, sglow);
      const scale = 0.72 + i * 0.24;
      sg.scale.setScalar(scale);
      const bx = cols - 12 + i * 18;
      const by = -22 - i * 8;
      const bz = -18 - i * 10;
      sg.position.set(bx, by, bz);
      group.add(sg);
      patrolShips.push({ grp: sg, baseX: bx, baseY: by, baseZ: bz, speed: 0.14 + i * 0.05, amp: 5 + i * 2.5, phase: i * 1.9 });
    }

    const planetRimLight = new THREE.DirectionalLight(0x93c5fd, 1.25);
    planetRimLight.position.set(centerX - 60, 48, centerZ + 80);
    planetRimLight.matrixAutoUpdate = false;
    planetRimLight.updateMatrix();
    group.add(planetRimLight);

    const dynamicSet = new Set<THREE.Object3D>([planetMesh, cloudMesh, moonMesh, reactorDome]);
    thrusterPlumes.forEach((p) => dynamicSet.add(p.mesh));
    patrolShips.forEach((s) => dynamicSet.add(s.grp));
    group.updateMatrixWorld(true);
    group.traverse((obj) => {
      if (obj !== group && !dynamicSet.has(obj)) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
      }
    });

    return {
      group,
      preRender: (renderer: THREE.WebGLRenderer) => {
        ensureNebulaCubeBaked(renderer);
      },
      update: (_deltaTime: number, time: number) => {
        cosmosUniforms.uTime.value = time;
        planetMesh.rotation.y = time * 0.018;
        cloudMesh.rotation.y = time * 0.026;
        moonMesh.rotation.y = -time * 0.012;
        const pulse = 1.0 + Math.sin(time * 2.6) * 0.04;
        reactorDome.scale.set(pulse, 1, pulse);
        for (let i = 0; i < thrusterPlumes.length; i++) {
          const p = thrusterPlumes[i];
          const flicker = 0.92 + Math.sin(time * 18 + p.seed) * 0.14;
          p.mesh.scale.set(1, flicker, 1);
        }
        for (let i = 0; i < patrolShips.length; i++) {
          const s = patrolShips[i];
          s.grp.position.x = s.baseX + Math.sin(time * s.speed + s.phase) * s.amp;
          s.grp.position.y = s.baseY + Math.cos(time * s.speed * 1.4 + s.phase) * 0.9;
        }
      },
      dispose: () => {
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        planetRimLight.dispose();
      },
    };
  }

  // ============================================================================
  // 3. PRESERVED BATTLECRUISER SHIP HULL (DARK NAVY ZIGZAG ARMOR + CLEAN ENDCAPS)
  // ============================================================================
  const hullAlbedoTex = getSpaceTexture(1024, 1024, (ctx, w, h) => {
    const rng = makeSpaceRng(7482);

    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0.0, '#222f47');
    baseGrad.addColorStop(0.14, '#1a253b');
    baseGrad.addColorStop(0.28, '#131c2e');
    baseGrad.addColorStop(0.50, '#0a101d');
    baseGrad.addColorStop(0.72, '#131c2e');
    baseGrad.addColorStop(0.86, '#1a253b');
    baseGrad.addColorStop(1.0, '#222f47');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 3) {
      const alpha = 0.02 + rng() * 0.03;
      ctx.fillStyle = rng() > 0.5 ? `rgba(148, 163, 184, ${alpha})` : `rgba(2, 6, 23, ${alpha})`;
      ctx.fillRect(0, y, w, 1.5);
    }

    for (let i = 0; i < 36; i++) {
      const px = rng() * w;
      const py = rng() * h;
      const pw = 45 + rng() * 110;
      const ph = 28 + rng() * 68;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(56, 78, 114, 0.14)' : 'rgba(6, 11, 24, 0.22)';
      ctx.fillRect(px, py, pw, ph);
    }

    const drawZigzagSeam = (xCenter: number, amplitude: number) => {
      const steps = 16;
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'square';

      const tracePath = (dxOffset: number) => {
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const y = (s / steps) * h;
          const x = xCenter + (s % 2 === 0 ? -1 : 1) * amplitude + dxOffset;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };

      ctx.strokeStyle = 'rgba(3, 7, 18, 0.92)';
      ctx.lineWidth = 6.5;
      tracePath(0);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 2.0;
      tracePath(3.2);
      ctx.stroke();
    };

    drawZigzagSeam(w * 0.16, 26);
    drawZigzagSeam(w * 0.34, 24);
    drawZigzagSeam(w * 0.52, 26);
    drawZigzagSeam(w * 0.70, 24);
    drawZigzagSeam(w * 0.86, 26);

    for (let j = 1; j < 14; j++) {
      const ry = (j / 14) * h;
      ctx.strokeStyle = 'rgba(4, 8, 20, 0.75)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(w, ry);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, ry + 2.0);
      ctx.lineTo(w, ry + 2.0);
      ctx.stroke();
    }

    // Subtle crisp gold & cyan edge trim bands along upper shoulder only
    for (const bandY of [h * 0.048, h * 0.952]) {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(w * 0.08, bandY - 5, w * 0.84, 5);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(w * 0.08, bandY + 2, w * 0.84, 3.5);
    }
  }, 'cosmos_ship_zigzag_hull_albedo_v4');

  const hullEmissiveTex = getSpaceTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    for (const bandY of [h * 0.048, h * 0.952]) {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(w * 0.08, bandY - 2.5, w * 0.84, 2.5);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(w * 0.08, bandY + 1.0, w * 0.84, 1.8);
    }
  }, 'cosmos_ship_zigzag_hull_emissive_v4');

  const hullNormalTex = getSpaceNormalMap(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    const drawGroove = (xCenter: number, amp: number) => {
      ctx.strokeStyle = '#202020';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      for (let s = 0; s <= 16; s++) {
        const y = (s / 16) * h;
        const x = xCenter + (s % 2 === 0 ? -1 : 1) * amp;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    drawGroove(w * 0.16, 26);
    drawGroove(w * 0.34, 24);
    drawGroove(w * 0.52, 26);
    drawGroove(w * 0.70, 24);
    drawGroove(w * 0.86, 26);

    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 2.4;
    for (let j = 1; j < 14; j++) {
      const ry = (j / 14) * h;
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(w, ry);
      ctx.stroke();
    }
  }, 2.4, 'cosmos_ship_zigzag_hull_norm_v4');

  const hullRoughTex = getSpaceTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#5c5c5c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3e3e3e';
    ctx.fillRect(0, h * 0.08, w, h * 0.18);
    ctx.fillRect(0, h * 0.74, w, h * 0.18);
  }, 'cosmos_ship_zigzag_hull_rough_v4', false);

  const turbineAlloyTex = getSpaceTexture(512, 512, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0.0, '#0f172a');
    grad.addColorStop(0.35, '#334155');
    grad.addColorStop(0.75, '#475569');
    grad.addColorStop(0.95, '#1e3a8a');
    grad.addColorStop(1.0, '#94a3b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(x, 0, 2.5, h);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
      ctx.fillRect(x + 4, 0, 3, h);
    }
    for (const ry of [h * 0.28, h * 0.56, h * 0.80]) {
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, ry - 4, w, 8);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(0, ry - 1.5, w, 2.5);
    }
  }, 'cosmos_turbine_alloy_tex_v2');

  const turbineAlloyNorm = getSpaceNormalMap(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = '#c8c8c8';
      ctx.fillRect(x, 0, 3, h);
      ctx.fillStyle = '#383838';
      ctx.fillRect(x + 4, 0, 3, h);
    }
  }, 2.2, 'cosmos_turbine_alloy_norm_v2');

  const flightDeckTex = getSpaceTexture(512, 512, (ctx, w, h) => {
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#141d2e');
    baseGrad.addColorStop(0.5, '#1e293b');
    baseGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 4;
    for (let g = 0; g <= w; g += 128) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(w, g); ctx.stroke();
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 8, w, 6);
    ctx.fillRect(0, h - 14, w, 6);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(0, 18, w, 3);
    ctx.fillRect(0, h - 21, w, 3);
  }, 'cosmos_flight_deck_tex_v2');

  const flightDeckNorm = getSpaceNormalMap(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#242424';
    ctx.lineWidth = 3;
    for (let g = 0; g <= w; g += 64) {
      ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(w, g); ctx.stroke();
    }
  }, 1.8, 'cosmos_flight_deck_norm_v2');

  // Heavy armored bulkhead plating texture (no pinched radial UVs at +X / -X endcaps!)
  const bulkheadPlateTex = getSpaceTexture(512, 512, (ctx, w, h) => {
    const rng = makeSpaceRng(7691);
    const g = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.55);
    g.addColorStop(0.0, '#1e293b');
    g.addColorStop(0.55, '#151e30');
    g.addColorStop(1.0, '#0b1120');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(3, 7, 18, 0.85)';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 8; i++) {
      const pos = (i / 8) * w;
      ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(w, pos); ctx.stroke();
    }
    for (let k = 0; k < 24; k++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(56, 78, 114, 0.16)' : 'rgba(2, 6, 23, 0.25)';
      ctx.fillRect(rng() * w, rng() * h, 40 + rng() * 90, 30 + rng() * 70);
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.32, 0, Math.PI * 2);
    ctx.stroke();
  }, 'cosmos_bulkhead_plate_tex_v1');

  const shipHullMat = new THREE.MeshStandardMaterial({
    map: hullAlbedoTex,
    normalMap: hullNormalTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: hullRoughTex,
    emissiveMap: hullEmissiveTex,
    emissive: 0xffffff,
    emissiveIntensity: 1.05,
    metalness: 0.72,
    roughness: 0.34,
  });
  materials.push(shipHullMat);

  const bulkheadMat = new THREE.MeshStandardMaterial({
    map: bulkheadPlateTex,
    normalMap: flightDeckNorm,
    normalScale: new THREE.Vector2(0.65, 0.65),
    metalness: 0.80,
    roughness: 0.32,
  });
  materials.push(bulkheadMat);

  const darkTrimMetalMat = new THREE.MeshStandardMaterial({
    color: 0x162033,
    normalMap: flightDeckNorm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    metalness: 0.86,
    roughness: 0.28,
  });
  materials.push(darkTrimMetalMat);

  const goldTrimGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
    metalness: 0.45,
    roughness: 0.24,
  });
  materials.push(goldTrimGlowMat);

  const cyanTrimGlowMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.35,
    metalness: 0.35,
    roughness: 0.20,
  });
  materials.push(cyanTrimGlowMat);

  const chromeAlloyMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.18,
  });
  materials.push(chromeAlloyMat);

  const turbineMetalMat = new THREE.MeshStandardMaterial({
    map: turbineAlloyTex,
    normalMap: turbineAlloyNorm,
    normalScale: new THREE.Vector2(1.0, 1.0),
    metalness: 0.88,
    roughness: 0.28,
  });
  materials.push(turbineMetalMat);

  const flightDeckMat = new THREE.MeshStandardMaterial({
    map: flightDeckTex,
    normalMap: flightDeckNorm,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.76,
    roughness: 0.36,
  });
  materials.push(flightDeckMat);

  const sensorBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
  });
  materials.push(sensorBeaconMat);

  const shipGroup = new THREE.Group();
  shipGroup.position.set(centerX, 0, centerZ);

  const deckHalfX = cols * 0.5 + 0.95;
  const deckHalfZ = rows * 0.5 + 1.15;
  const deckY = -0.025;

  const cutDist = deckHalfZ * 0.54;
  const cylRadius = Math.hypot(deckHalfZ, cutDist);
  const axisY = deckY - cutDist;

  // Gentle balanced curved hull envelope on both sides (r stays >= 0.72 * cylRadius so UVs NEVER pinch!)
  // Ends terminate cleanly in heavy recessed armored bulkhead endcaps
  const xTail = -deckHalfX - 2.45;
  const xAftShoulder = -deckHalfX - 0.55;
  const xNoseCollar = deckHalfX + 0.55;
  const bowLen = 2.45;
  const xNoseTip = xNoseCollar + bowLen;
  const totalHullLen = xNoseTip - xTail;

  const evalStation = (x: number): { r: number; cy: number; flatBlend: number } => {
    if (x < xAftShoulder) {
      const t = Math.max(0, Math.min(1, (x - xTail) / (xAftShoulder - xTail)));
      const smooth = t * t * (3 - 2 * t);
      return {
        r: cylRadius * (0.76 + 0.24 * smooth),
        cy: axisY - (1 - smooth) * 0.22,
        flatBlend: 0.84 + 0.16 * smooth,
      };
    }
    if (x <= xNoseCollar) {
      return { r: cylRadius, cy: axisY, flatBlend: 1.0 };
    }
    const t = Math.max(0, Math.min(1, (x - xNoseCollar) / bowLen));
    const smoothBow = 1.0 - 0.26 * (t * t * (3 - 2 * t));
    return {
      r: cylRadius * smoothBow,
      cy: axisY - t * 0.20,
      flatBlend: 1.0 - 0.18 * t,
    };
  };

  const xStations: number[] = [];
  for (let i = 0; i <= 6; i++) xStations.push(xTail + (i / 6) * (xAftShoulder - xTail));
  for (let i = 1; i <= 10; i++) xStations.push(xAftShoulder + (i / 10) * (xNoseCollar - xAftShoulder));
  for (let i = 1; i <= 6; i++) xStations.push(xNoseCollar + (i / 6) * bowLen);

  const arcSegs = 36;
  const hullPos: number[] = [];
  const hullUv: number[] = [];
  const hullIdx: number[] = [];

  for (let si = 0; si < xStations.length; si++) {
    const x = xStations[si];
    const st = evalStation(x);
    const u = (x - xTail) / totalHullLen;

    const dyCut = deckY - st.cy;
    const clampedCos = Math.max(-0.95, Math.min(0.95, dyCut / Math.max(0.06, st.r)));
    const phiEdgeFull = Math.acos(clampedCos);
    const phiStart = phiEdgeFull * st.flatBlend;
    const phiEnd = Math.PI * 2 - phiStart;

    for (let ai = 0; ai <= arcSegs; ai++) {
      const vFrac = ai / arcSegs;
      const phi = phiStart + vFrac * (phiEnd - phiStart);
      hullPos.push(x, st.cy + Math.cos(phi) * st.r, Math.sin(phi) * st.r);
      hullUv.push(u, vFrac);
    }
  }

  const ringStride = arcSegs + 1;
  for (let si = 0; si < xStations.length - 1; si++) {
    for (let ai = 0; ai < arcSegs; ai++) {
      const a = si * ringStride + ai;
      const b = (si + 1) * ringStride + ai;
      const c = (si + 1) * ringStride + (ai + 1);
      const d = si * ringStride + (ai + 1);
      hullIdx.push(a, c, b, a, d, c);
    }
  }

  const hullGeom = new THREE.BufferGeometry();
  hullGeom.setAttribute('position', new THREE.Float32BufferAttribute(hullPos, 3));
  hullGeom.setAttribute('uv', new THREE.Float32BufferAttribute(hullUv, 2));
  hullGeom.setIndex(hullIdx);
  hullGeom.computeVertexNormals();
  geometries.push(hullGeom);

  const mainHullMesh = new THREE.Mesh(hullGeom, shipHullMat);
  mainHullMesh.name = 'cosmos_cruiser_armored_hull';
  shipGroup.add(mainHullMesh);

  // Build exact flat armored upper flight deck + clean planar bulkhead endcaps at xTail and xNoseTip
  const deckPos: number[] = [];
  const deckUv: number[] = [];
  const deckIdx: number[] = [];
  for (let si = 0; si < xStations.length; si++) {
    const x = xStations[si];
    const st = evalStation(x);
    const dyCut = deckY - st.cy;
    const clampedCos = Math.max(-0.95, Math.min(0.95, dyCut / Math.max(0.06, st.r)));
    const phiEdge = Math.acos(clampedCos) * st.flatBlend;
    const topY = st.cy + Math.cos(phiEdge) * st.r;
    const halfZ = Math.sin(phiEdge) * st.r;
    const u = (x - xTail) / totalHullLen;
    const uRep = options?.isStoryOpenWorld ? Math.max(4.2, cols / 4.5) : 4.2;
    deckPos.push(x, topY, -halfZ, x, topY, halfZ);
    deckUv.push(u * uRep, 0, u * uRep, 1);
  }
  for (let si = 0; si < xStations.length - 1; si++) {
    const n0 = si * 2;
    const s0 = n0 + 1;
    const n1 = (si + 1) * 2;
    const s1 = n1 + 1;
    deckIdx.push(n0, s0, s1, n0, s1, n1);
  }
  const deckGeom = new THREE.BufferGeometry();
  deckGeom.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
  deckGeom.setAttribute('uv', new THREE.Float32BufferAttribute(deckUv, 2));
  deckGeom.setIndex(deckIdx);
  deckGeom.computeVertexNormals();
  geometries.push(deckGeom);

  const flatDeckMesh = new THREE.Mesh(deckGeom, flightDeckMat);
  flatDeckMesh.name = 'cosmos_cruiser_flight_deck';
  flatDeckMesh.receiveShadow = shadowsEnabled;
  shipGroup.add(flatDeckMesh);

  // Helper builds a watertight planar-UV armored bulkhead cap matching exact hull cross-section at xEnd
  const buildArmoredEndcap = (xEnd: number, outwardSign: -1 | 1) => {
    const st = evalStation(xEnd);
    const dyCut = deckY - st.cy;
    const clampedCos = Math.max(-0.95, Math.min(0.95, dyCut / Math.max(0.06, st.r)));
    const phiStart = Math.acos(clampedCos) * st.flatBlend;
    const phiEnd = Math.PI * 2 - phiStart;

    const topCenterY = st.cy + Math.cos(phiStart) * st.r;
    const centerPtY = (st.cy + topCenterY) * 0.5;
    const cPos: number[] = [xEnd, centerPtY, 0];
    const cUv: number[] = [0.5, 0.5];
    for (let ai = 0; ai <= arcSegs; ai++) {
      const phi = phiStart + (ai / arcSegs) * (phiEnd - phiStart);
      const py = st.cy + Math.cos(phi) * st.r;
      const pz = Math.sin(phi) * st.r;
      cPos.push(xEnd, py, pz);
      cUv.push(0.5 + pz / (st.r * 2.1), 0.5 + (py - centerPtY) / (st.r * 2.1));
    }
    const cIdx: number[] = [];
    for (let ai = 1; ai <= arcSegs; ai++) {
      if (outwardSign > 0) cIdx.push(0, ai, ai + 1);
      else cIdx.push(0, ai + 1, ai);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    g.setIndex(cIdx);
    g.computeVertexNormals();
    geometries.push(g);
    const m = new THREE.Mesh(g, bulkheadMat);
    shipGroup.add(m);
  };

  buildArmoredEndcap(xTail, -1);
  buildArmoredEndcap(xNoseTip, 1);

  // Subtle armored starboard prow cowling ribs + recessed cyan sensor bar on +X cap (no purple circle or ugly cone!)
  const prowSt = evalStation(xNoseTip);
  const prowBezelGeom = new THREE.BoxGeometry(0.32, prowSt.r * 0.42, prowSt.r * 1.12);
  geometries.push(prowBezelGeom);
  const prowBezel = new THREE.Mesh(prowBezelGeom, darkTrimMetalMat);
  prowBezel.position.set(xNoseTip + 0.08, prowSt.cy + 1.25, 0);
  shipGroup.add(prowBezel);

  const prowSlitGeom = new THREE.BoxGeometry(0.14, 0.18, prowSt.r * 0.78);
  geometries.push(prowSlitGeom);
  const prowSlit = new THREE.Mesh(prowSlitGeom, cyanTrimGlowMat);
  prowSlit.position.set(xNoseTip + 0.22, prowSt.cy + 1.35, 0);
  shipGroup.add(prowSlit);

  // Recessed armored arena bed trim directly under the curb
  const arenaBedGeom = new THREE.BoxGeometry(cols + 1.9, 0.03, rows + 1.9);
  geometries.push(arenaBedGeom);
  const arenaBedMesh = new THREE.Mesh(arenaBedGeom, darkTrimMetalMat);
  arenaBedMesh.position.set(0, -0.02, 0);
  shipGroup.add(arenaBedMesh);

  // North & South armored gunwale rails
  const railProfile = new THREE.Shape();
  railProfile.moveTo(-0.32, 0);
  railProfile.lineTo(0.32, 0);
  railProfile.lineTo(0.24, 0.14);
  railProfile.lineTo(-0.24, 0.14);
  railProfile.closePath();

  const railLen = xNoseCollar - xAftShoulder;
  const railGeom = new THREE.ExtrudeGeometry(railProfile, {
    depth: railLen,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  railGeom.rotateY(Math.PI / 2);
  railGeom.center();
  geometries.push(railGeom);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeom, darkTrimMetalMat);
    rail.position.set((xAftShoulder + xNoseCollar) * 0.5, deckY + 0.055, side * (deckHalfZ - 0.14));
    shipGroup.add(rail);
  }

  // Sleek precision Gold & Cyan Edge Trim Ribbons hugging North/South shoulders
  const trimStations = [-deckHalfX - 1.45, -deckHalfX - 0.35, -cols * 0.25, 0, cols * 0.25, deckHalfX + 0.35, deckHalfX + 1.45];
  for (const side of [-1, 1]) {
    const goldPts: THREE.Vector3[] = [];
    const cyanPts: THREE.Vector3[] = [];
    trimStations.forEach((tx) => {
      const st = evalStation(tx);
      const phiEdge = Math.acos(Math.max(-0.95, Math.min(0.95, (deckY - st.cy) / st.r))) * st.flatBlend;
      const phiGold = Math.max(0.08, phiEdge + 0.04);
      const phiCyan = Math.max(0.11, phiEdge + 0.09);
      goldPts.push(new THREE.Vector3(tx, st.cy + Math.cos(phiGold) * (st.r + 0.04), side * Math.sin(phiGold) * (st.r + 0.04)));
      cyanPts.push(new THREE.Vector3(tx, st.cy + Math.cos(phiCyan) * (st.r + 0.035), side * Math.sin(phiCyan) * (st.r + 0.035)));
    });
    const goldTubeGeom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(goldPts), 24, 0.042, 6, false);
    const cyanTubeGeom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cyanPts), 24, 0.032, 6, false);
    geometries.push(goldTubeGeom, cyanTubeGeom);
    shipGroup.add(new THREE.Mesh(goldTubeGeom, goldTrimGlowMat));
    shipGroup.add(new THREE.Mesh(cyanTubeGeom, cyanTrimGlowMat));
  }

  // Curved Lateral Armor Collar Ribs
  const collarXs = [xAftShoulder + 0.12, -cols * 0.28, cols * 0.28, xNoseCollar - 0.12];
  collarXs.forEach((rx) => {
    const st = evalStation(rx);
    const phiEdge = Math.acos(Math.max(-0.95, Math.min(0.95, (deckY - st.cy) / st.r))) * st.flatBlend;
    const arcSpan = Math.PI * 2 - phiEdge * 2;
    const bandPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 24; k++) {
      const phi = phiEdge + 0.04 + (k / 24) * (arcSpan - 0.08);
      bandPts.push(new THREE.Vector3(rx, st.cy + Math.cos(phi) * (st.r + 0.04), Math.sin(phi) * (st.r + 0.04)));
    }
    const bandGeom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bandPts), 24, 0.10, 8, false);
    geometries.push(bandGeom);
    shipGroup.add(new THREE.Mesh(bandGeom, darkTrimMetalMat));
  });

  // Subtle starboard sensor mast tip (+X)
  const spireGeom = new THREE.CylinderGeometry(0.02, 0.08, 0.72, 10);
  spireGeom.rotateZ(-Math.PI / 2);
  geometries.push(spireGeom);
  const spireMesh = new THREE.Mesh(spireGeom, chromeAlloyMat);
  spireMesh.position.set(xNoseTip + 0.45, prowSt.cy + 1.35, 0);
  shipGroup.add(spireMesh);

  const spireTipGeom = new THREE.SphereGeometry(0.06, 8, 8);
  geometries.push(spireTipGeom);
  const spireTip = new THREE.Mesh(spireTipGeom, sensorBeaconMat);
  spireTip.position.set(xNoseTip + 0.82, prowSt.cy + 1.35, 0);
  shipGroup.add(spireTip);

  // ============================================================================
  // 4. EXACTLY 3 MAIN LUMINOUS BLUE-WHITE THRUSTERS ON THE LEFT FLANK (-X)
  // ============================================================================
  const createDeLavalBellGeometry = (throatR: number, exitR: number, length: number): THREE.BufferGeometry => {
    const wall = Math.max(0.08, exitR * 0.085);
    const pts: THREE.Vector2[] = [
      new THREE.Vector2(throatR * 1.18, 0.0),
      new THREE.Vector2(throatR * 0.88, length * 0.18),
      new THREE.Vector2(throatR * 0.82, length * 0.28),
      new THREE.Vector2(exitR * 0.72, length * 0.56),
      new THREE.Vector2(exitR * 0.94, length * 0.82),
      new THREE.Vector2(exitR, length),
      new THREE.Vector2(exitR - wall * 0.45, length + 0.04),
      new THREE.Vector2(exitR - wall, length * 0.96),
      new THREE.Vector2(exitR * 0.66 - wall, length * 0.56),
      new THREE.Vector2(throatR * 0.68, length * 0.24),
      new THREE.Vector2(0.0, length * 0.24),
    ];
    const g = new THREE.LatheGeometry(pts, 24);
    g.rotateZ(Math.PI / 2);
    g.computeVertexNormals();
    geometries.push(g);
    return g;
  };

  const createMachPlumeGeometry = (throatR: number, maxR: number, plumeLen: number): THREE.BufferGeometry => {
    const pts: THREE.Vector2[] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bulge = Math.sin(t * Math.PI) * 0.20 * maxR;
      const r =
        t < 0.16
          ? throatR + ((maxR - throatR) * t) / 0.16
          : Math.max(0.03, (maxR + bulge) * Math.pow(Math.max(0, 1 - (t - 0.16) / 0.84), 0.78));
      pts.push(new THREE.Vector2(r, t * plumeLen));
    }
    const g = new THREE.LatheGeometry(pts, 22);
    g.rotateZ(Math.PI / 2);
    geometries.push(g);
    return g;
  };

  const plasmaUniforms = {
    uTime: { value: 0 },
  };

  const createPlasmaShaderMaterial = (opacityBoost: number, isCore: boolean) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: plasmaUniforms.uTime,
        uOpacityBoost: { value: opacityBoost },
        uIsCore: { value: isCore ? 1.0 : 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacityBoost;
        uniform float uIsCore;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;

        void main() {
          float axial = clamp(vUv.y, 0.0, 1.0);
          float angle = vUv.x * 6.2831853;

          vec3 vDir = normalize(vViewPos);
          float fresnel = abs(dot(normalize(vNormalView), vDir));
          float radialMask = pow(clamp(fresnel, 0.0, 1.0), uIsCore > 0.5 ? 1.05 : 0.80);

          float machWave = pow(max(0.0, sin(axial * 24.0 - uTime * 26.0)), 4.0) * (1.0 - axial * 0.85);
          float streaks = 0.76 + 0.24 * sin(angle * 7.0 + axial * 11.0 - uTime * 34.0)
                               * cos(angle * 4.0 - axial * 8.0 + uTime * 21.0);

          float axialFade = smoothstep(0.0, 0.05, axial) * pow(smoothstep(1.0, 0.06, axial), 1.12);

          vec3 whiteHot = vec3(1.0, 0.99, 1.0);
          vec3 skyBlue = vec3(0.22, 0.78, 1.0);
          vec3 cobaltBlue = vec3(0.16, 0.42, 0.98);

          vec3 col = mix(whiteHot, skyBlue, smoothstep(0.04, 0.42, axial));
          col = mix(col, cobaltBlue, smoothstep(0.38, 0.92, axial));
          col += whiteHot * machWave * 0.72;

          float alpha = axialFade * radialMask * streaks * uOpacityBoost;
          alpha += machWave * axialFade * 0.38 * uOpacityBoost;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    materials.push(mat);
    return mat;
  };

  const plasmaCoreShaderMat = createPlasmaShaderMaterial(1.08, true);
  const plasmaSheathShaderMat = createPlasmaShaderMaterial(0.82, false);

  const throatCoreMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
  });
  materials.push(throatCoreMat);

  interface ThrusterSpec {
    x: number;
    y: number;
    z: number;
    yawOffset: number;
    throatR: number;
    exitR: number;
    bellLen: number;
    plumeLen: number;
  }

  const thrusters: ThrusterSpec[] = [
    { x: xTail + 0.25, y: axisY + 2.45, z: -2.95, yawOffset: 0.09, throatR: 0.78, exitR: 1.44, bellLen: 2.0, plumeLen: 6.4 },
    { x: xTail + 0.05, y: axisY + 2.10, z: 0.0, yawOffset: 0.0, throatR: 0.88, exitR: 1.62, bellLen: 2.2, plumeLen: 7.4 },
    { x: xTail + 0.25, y: axisY + 2.45, z: 2.95, yawOffset: -0.09, throatR: 0.78, exitR: 1.44, bellLen: 2.0, plumeLen: 6.4 },
  ];

  const plasmaPlumeAnchors: Array<{ core: THREE.Mesh; sheath: THREE.Mesh; seed: number }> = [];
  const nozzleExitPoints: Array<{ x: number; y: number; z: number; radius: number; yawOffset: number }> = [];

  thrusters.forEach((tb, idx) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tb.x, tb.y, tb.z);
    tGroup.rotation.y = tb.yawOffset;

    const collarGeom = new THREE.CylinderGeometry(tb.throatR * 1.36, tb.throatR * 1.26, 0.5, 20);
    collarGeom.rotateZ(Math.PI / 2);
    geometries.push(collarGeom);
    const collar = new THREE.Mesh(collarGeom, darkTrimMetalMat);
    collar.position.x = -0.15;
    tGroup.add(collar);

    const bellGeom = createDeLavalBellGeometry(tb.throatR, tb.exitR, tb.bellLen);
    tGroup.add(new THREE.Mesh(bellGeom, turbineMetalMat));

    for (const frac of [0.46, 0.74, 0.94]) {
      const hoopR = tb.throatR * 0.85 + (tb.exitR - tb.throatR * 0.85) * frac + 0.04;
      const hoopGeom = new THREE.TorusGeometry(hoopR, 0.055, 8, 22);
      hoopGeom.rotateY(Math.PI / 2);
      geometries.push(hoopGeom);
      const hoop = new THREE.Mesh(hoopGeom, frac > 0.9 ? cyanTrimGlowMat : chromeAlloyMat);
      hoop.position.x = -tb.bellLen * frac;
      tGroup.add(hoop);
    }

    const throatCoreGeom = new THREE.SphereGeometry(tb.throatR * 0.66, 14, 10);
    geometries.push(throatCoreGeom);
    const throatCore = new THREE.Mesh(throatCoreGeom, throatCoreMat);
    throatCore.position.x = -tb.bellLen * 0.36;
    throatCore.scale.set(0.65, 1.0, 1.0);
    tGroup.add(throatCore);

    const plumeAnchor = new THREE.Group();
    plumeAnchor.position.x = -tb.bellLen * 0.38;

    const corePlumeGeom = createMachPlumeGeometry(tb.throatR * 0.58, tb.exitR * 0.78, tb.plumeLen * 0.88);
    const corePlume = new THREE.Mesh(corePlumeGeom, plasmaCoreShaderMat);
    plumeAnchor.add(corePlume);

    const sheathPlumeGeom = createMachPlumeGeometry(tb.throatR * 0.80, tb.exitR * 1.12, tb.plumeLen);
    const sheathPlume = new THREE.Mesh(sheathPlumeGeom, plasmaSheathShaderMat);
    plumeAnchor.add(sheathPlume);

    tGroup.add(plumeAnchor);
    plasmaPlumeAnchors.push({ core: corePlume, sheath: sheathPlume, seed: idx * 2.1 });

    nozzleExitPoints.push({
      x: centerX + tb.x - Math.cos(tb.yawOffset) * tb.bellLen * 0.88,
      y: tb.y,
      z: centerZ + tb.z + Math.sin(tb.yawOffset) * tb.bellLen * 0.88,
      radius: tb.exitR * 0.68,
      yawOffset: tb.yawOffset,
    });

    shipGroup.add(tGroup);
  });

  // Streaming Blue-White Ion Exhaust Sparks from the 3 left thrusters
  const sparkCount = 150;
  const sparkRng = makeSpaceRng(7523);
  const sparkData: Array<{
    nIdx: number;
    t: number;
    speed: number;
    offY: number;
    offZ: number;
    spreadY: number;
    spreadZ: number;
  }> = [];
  for (let i = 0; i < sparkCount; i++) {
    const nIdx = i % nozzleExitPoints.length;
    const nr = nozzleExitPoints[nIdx].radius;
    const ang = sparkRng() * Math.PI * 2;
    const rad = Math.sqrt(sparkRng()) * nr;
    sparkData.push({
      nIdx,
      t: sparkRng(),
      speed: 1.55 + sparkRng() * 1.1,
      offY: Math.cos(ang) * rad,
      offZ: Math.sin(ang) * rad,
      spreadY: Math.cos(ang) * (0.28 + sparkRng() * 0.7),
      spreadZ: Math.sin(ang) * (0.28 + sparkRng() * 0.7),
    });
  }
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkColors = new Float32Array(sparkCount * 3);
  const sparkOffsetAttr = new Float32Array(sparkCount * 4);
  const sparkParamAttr = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const sd = sparkData[i];
    const ep = nozzleExitPoints[sd.nIdx];
    sparkPositions[i * 3] = ep.x;
    sparkPositions[i * 3 + 1] = ep.y;
    sparkPositions[i * 3 + 2] = ep.z;
    sparkOffsetAttr[i * 4] = sd.offY;
    sparkOffsetAttr[i * 4 + 1] = sd.offZ;
    sparkOffsetAttr[i * 4 + 2] = sd.spreadY;
    sparkOffsetAttr[i * 4 + 3] = sd.spreadZ;
    sparkParamAttr[i * 3] = sd.t;
    sparkParamAttr[i * 3 + 1] = sd.speed;
    sparkParamAttr[i * 3 + 2] = ep.yawOffset;

    const tint = sparkRng();
    if (tint < 0.45) {
      sparkColors[i * 3] = 0.88;
      sparkColors[i * 3 + 1] = 0.97;
      sparkColors[i * 3 + 2] = 1.0;
    } else if (tint < 0.85) {
      sparkColors[i * 3] = 0.22;
      sparkColors[i * 3 + 1] = 0.82;
      sparkColors[i * 3 + 2] = 1.0;
    } else {
      sparkColors[i * 3] = 0.52;
      sparkColors[i * 3 + 1] = 0.44;
      sparkColors[i * 3 + 2] = 1.0;
    }
  }
  const sparkGeom = new THREE.BufferGeometry();
  sparkGeom.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeom.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  sparkGeom.setAttribute('aSparkOffset', new THREE.BufferAttribute(sparkOffsetAttr, 4));
  sparkGeom.setAttribute('aSparkParam', new THREE.BufferAttribute(sparkParamAttr, 3));
  geometries.push(sparkGeom);

  const sparkMat = new THREE.PointsMaterial({
    map: pinpointStarTex,
    size: 0.36,
    vertexColors: true,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  sparkMat.customProgramCacheKey = () => 'space_sparks_pts_v1';
  sparkMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = plasmaUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec4 aSparkOffset;
        attribute vec3 aSparkParam;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float spCycle = mod(aSparkParam.x + uTime * aSparkParam.y, 1.0);
        float spDist = spCycle * 11.0;
        transformed.x -= cos(aSparkParam.z) * spDist;
        transformed.y += aSparkOffset.x + aSparkOffset.z * spCycle * 0.78;
        transformed.z += sin(aSparkParam.z) * spDist + aSparkOffset.y + aSparkOffset.w * spCycle * 0.78;`
      );
  };
  materials.push(sparkMat);
  const plasmaSparks = new THREE.Points(sparkGeom, sparkMat);
  plasmaSparks.frustumCulled = false;
  group.add(plasmaSparks);

  const portThrusterLight = new THREE.PointLight(0x38bdf8, 10.2, 34, 1.3);
  portThrusterLight.position.set(xTail - 3.4, axisY + 2.2, 0);
  shipGroup.add(portThrusterLight);

  const starboardAccretionLight = new THREE.PointLight(0xff7a45, 7.2, 28, 1.35);
  starboardAccretionLight.position.set(xNoseTip + 3.0, 1.6, -1.0);
  shipGroup.add(starboardAccretionLight);

  const spaceExclude = new Set<THREE.Object3D>();
  plasmaPlumeAnchors.forEach((p) => {
    spaceExclude.add(p.core);
    spaceExclude.add(p.sheath);
  });

  attachInvertedHullOutline(shipGroup, 1.028, 0x04040a);
  group.add(shipGroup);

  // ============================================================================
  // 5. HERO BLACK HOLE TO THE RIGHT SIDE OF THE SHIP (LARGE & CLEARLY SEPARATED)
  // ============================================================================
  // Placed clearly in the open right sky beside the ship's right flank:
  // ndcX ~ +0.725 (2.25:1) / +0.917 (16:9), ndcY ~ +0.19, horizon diameter ~ 31% viewport height,
  // with crisp open-space gap (+0.061 NDC) outside the starboard flank and tilted accretion oval.
  const blackHoleGroup = new THREE.Group();
  blackHoleGroup.name = 'cosmos_hero_black_hole';
  blackHoleGroup.position.set(centerX + 102.0 + cols * 0.42, -103.0, centerZ - 85.0);
  blackHoleGroup.rotation.set(-0.628, -0.173, 0.521);
  blackHoleGroup.scale.setScalar(10.7);
  blackHoleGroup.updateMatrixWorld(true);

  const bhUniforms = {
    uTime: { value: 0 },
    uDiskNormal: {
      value: new THREE.Vector3(0, 1, 0).applyEuler(blackHoleGroup.rotation).normalize(),
    },
  };

  const eventHorizonR = 1.95;

  const eventHorizonGeom = new THREE.SphereGeometry(eventHorizonR, 48, 36);
  geometries.push(eventHorizonGeom);
  const eventHorizonMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    fog: false,
    toneMapped: false,
  });
  materials.push(eventHorizonMat);
  const eventHorizonMesh = new THREE.Mesh(eventHorizonGeom, eventHorizonMat);
  eventHorizonMesh.name = 'black_hole_event_horizon';
  eventHorizonMesh.renderOrder = 2;
  blackHoleGroup.add(eventHorizonMesh);

  const lensHaloR = 3.45;
  const lensHaloGeom = new THREE.SphereGeometry(lensHaloR, 56, 40);
  geometries.push(lensHaloGeom);
  const lensHaloMat = new THREE.ShaderMaterial({
    uniforms: bhUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDiskNormal;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 n = normalize(vWorldNormal);
        float ndotv = clamp(abs(dot(n, viewDir)), 0.0, 1.0);
        float sinTheta = sqrt(max(0.0, 1.0 - ndotv * ndotv));

        float horizonEdge = 0.565;
        float outsideMask = smoothstep(horizonEdge - 0.012, horizonEdge + 0.010, sinTheta);
        float photonRing = exp(-pow((sinTheta - (horizonEdge + 0.015)) / 0.020, 2.0));

        float polarFactor = pow(clamp(abs(dot(n, normalize(uDiskNormal))), 0.0, 1.0), 0.68);
        float radialFade = exp(-max(0.0, sinTheta - horizonEdge) * 4.8);
        float angleAround = atan(n.y, n.x);
        float lensedFlow = 0.78 + 0.22 * sin(angleAround * 7.0 - uTime * 3.1 + sinTheta * 16.0);
        float secondaryWave = 0.84 + 0.16 * cos(angleAround * 11.0 + uTime * 2.2 - sinTheta * 22.0);
        float einsteinArch = radialFade * (0.30 + 0.98 * polarFactor) * lensedFlow * secondaryWave;

        float outerVioletHalo = pow(clamp(1.0 - sinTheta, 0.0, 1.0), 1.55) * smoothstep(horizonEdge, 0.74, sinTheta) * 0.58;

        vec3 photonCol = vec3(1.0, 0.96, 1.0) * photonRing * 2.35;
        vec3 warmArch = mix(vec3(1.0, 0.32, 0.62), vec3(1.0, 0.82, 0.42), polarFactor * 0.65 + photonRing * 0.35);
        vec3 archCol = mix(warmArch, vec3(0.68, 0.24, 0.98), smoothstep(0.58, 0.94, sinTheta)) * einsteinArch * 1.55;
        vec3 coronaCol = vec3(0.72, 0.16, 0.92) * outerVioletHalo;

        vec3 finalCol = (photonCol + archCol + coronaCol) * outsideMask;
        float alpha = clamp((photonRing * 1.45 + einsteinArch * 0.96 + outerVioletHalo * 0.55) * outsideMask, 0.0, 1.0);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    toneMapped: false,
  });
  materials.push(lensHaloMat);
  const lensHaloMesh = new THREE.Mesh(lensHaloGeom, lensHaloMat);
  lensHaloMesh.name = 'black_hole_lensing_glow';
  lensHaloMesh.renderOrder = 4;
  blackHoleGroup.add(lensHaloMesh);

  const diskInnerR = 2.08;
  const diskOuterR = 5.45;
  const accretionDiskGeom = new THREE.RingGeometry(diskInnerR, diskOuterR, 144, 32);
  accretionDiskGeom.rotateX(-Math.PI / 2);
  geometries.push(accretionDiskGeom);

  const accretionDiskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: bhUniforms.uTime,
      uNoiseTex: spaceNoiseUniform,
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uNoiseTex;
      varying vec3 vLocalPos;

      float fastFbm(vec2 p) {
        vec4 s1 = texture2D(uNoiseTex, p * 0.045);
        vec4 s2 = texture2D(uNoiseTex, p * 0.135 + vec2(0.37, 0.71));
        return s1.r * 0.50 + s1.g * 0.25 + s2.b * 0.15 + s2.a * 0.10;
      }

      void main() {
        float r = length(vLocalPos.xz);
        float theta = atan(vLocalPos.z, vLocalPos.x);
        float t = clamp((r - ${diskInnerR.toFixed(2)}) / ${(diskOuterR - diskInnerR).toFixed(2)}, 0.0, 1.0);

        float omega = 1.9 / pow(0.30 + t, 1.15);
        float spiralAngle = theta + uTime * omega - 9.2 * log(0.36 + t);
        float cAng = cos(spiralAngle);
        float sAng = sin(spiralAngle);
        float c2Ang = 2.0 * cAng * cAng - 1.0;
        float s2Ang = 2.0 * sAng * cAng;

        vec2 uvA = vec2(cAng * 2.8 + r * 0.72, sAng * 2.8 - uTime * 0.42);
        vec2 uvB = vec2(c2Ang * 3.6 - r * 1.1, s2Ang * 3.6 + uTime * 0.30);
        float plasma = fastFbm(uvA * 1.6) * 0.65 + fastFbm(uvB * 2.3) * 0.35;

        float rings = 0.56 + 0.44 * sin(r * 8.2 - uTime * 2.4 + plasma * 5.8);
        float fineArcs = 0.62 + 0.38 * cos(spiralAngle * 5.0 + r * 4.5 - uTime * 1.8);
        float filaments = smoothstep(0.20, 0.88, plasma * 0.68 + rings * 0.30 + fineArcs * 0.18);

        float innerEdge = smoothstep(0.0, 0.045, t);
        float innerPeak = exp(-t * 6.0) * 1.55;
        float outerFade = 1.0 - smoothstep(0.48, 1.0, t);

        float doppler = 0.76 + 0.44 * cos(theta + 2.35);

        vec3 whiteHot = vec3(1.0, 0.98, 0.94);
        vec3 brightGold = vec3(1.0, 0.78, 0.24);
        vec3 solarOrange = vec3(1.0, 0.40, 0.12);
        vec3 hotPink = vec3(1.0, 0.18, 0.56);
        vec3 deepViolet = vec3(0.46, 0.12, 0.78);

        vec3 baseCol = mix(whiteHot, brightGold, smoothstep(0.02, 0.22, t));
        baseCol = mix(baseCol, solarOrange, smoothstep(0.18, 0.46, t));
        baseCol = mix(baseCol, hotPink, smoothstep(0.40, 0.72, t));
        baseCol = mix(baseCol, deepViolet, smoothstep(0.66, 0.98, t));

        float energy = (filaments * 1.18 + innerPeak * 0.95) * innerEdge * outerFade * doppler;
        vec3 col = baseCol * (0.48 + energy * 1.65);
        float alpha = clamp((filaments * 0.92 + innerPeak * 0.80) * innerEdge * outerFade, 0.0, 0.97);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  materials.push(accretionDiskMat);
  const accretionDiskMesh = new THREE.Mesh(accretionDiskGeom, accretionDiskMat);
  accretionDiskMesh.name = 'black_hole_accretion_disk_glow';
  accretionDiskMesh.renderOrder = 3;
  blackHoleGroup.add(accretionDiskMesh);

  const coronaDiskGeom = new THREE.RingGeometry(2.15, 7.0, 96, 8);
  coronaDiskGeom.rotateX(-Math.PI / 2);
  geometries.push(coronaDiskGeom);
  const coronaDiskMat = new THREE.ShaderMaterial({
    uniforms: bhUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vLocalPos;
      void main() {
        float r = length(vLocalPos.xz);
        float theta = atan(vLocalPos.z, vLocalPos.x);
        float t = clamp((r - 2.15) / 4.85, 0.0, 1.0);
        float swirl = 0.62 + 0.38 * sin(theta * 4.0 + uTime * 1.3 - r * 1.7);
        float mask = smoothstep(0.0, 0.14, t) * pow(1.0 - t, 1.75);
        vec3 hazeCol = mix(vec3(1.0, 0.28, 0.56), vec3(0.56, 0.14, 0.88), smoothstep(0.18, 0.92, t));
        float alpha = mask * swirl * 0.42;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(hazeCol * 1.35, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  materials.push(coronaDiskMat);
  const coronaDiskMesh = new THREE.Mesh(coronaDiskGeom, coronaDiskMat);
  coronaDiskMesh.name = 'black_hole_corona_glow';
  coronaDiskMesh.rotation.z = 0.04;
  coronaDiskMesh.renderOrder = 1;
  blackHoleGroup.add(coronaDiskMesh);

  const bhEmberCount = isLowQuality ? 150 : 240;
  const bhEmberPos = new Float32Array(bhEmberCount * 3);
  const bhEmberCol = new Float32Array(bhEmberCount * 3);
  const bhEmberData: Array<{
    radius: number;
    angle: number;
    speed: number;
    yOffset: number;
    yAmp: number;
    phase: number;
  }> = [];
  const bhEmberRng = makeSpaceRng(7903);
  for (let i = 0; i < bhEmberCount; i++) {
    const radius = 2.18 + Math.pow(bhEmberRng(), 1.25) * 4.2;
    const angle = bhEmberRng() * Math.PI * 2;
    const speed = 1.9 / Math.pow(radius * 0.35, 1.25);
    bhEmberData.push({
      radius,
      angle,
      speed,
      yOffset: (bhEmberRng() - 0.5) * 0.36,
      yAmp: 0.04 + bhEmberRng() * 0.10,
      phase: bhEmberRng() * Math.PI * 2,
    });
    const hot = 1.0 - Math.min(1.0, (radius - 2.18) / 4.2);
    if (hot > 0.68) {
      bhEmberCol[i * 3] = 1.0;
      bhEmberCol[i * 3 + 1] = 0.94;
      bhEmberCol[i * 3 + 2] = 0.72;
    } else if (hot > 0.32) {
      bhEmberCol[i * 3] = 1.0;
      bhEmberCol[i * 3 + 1] = 0.36;
      bhEmberCol[i * 3 + 2] = 0.54;
    } else {
      bhEmberCol[i * 3] = 0.82;
      bhEmberCol[i * 3 + 1] = 0.24;
      bhEmberCol[i * 3 + 2] = 0.96;
    }
  }
  const bhEmberOrbitAttr = new Float32Array(bhEmberCount * 4);
  const bhEmberOscAttr = new Float32Array(bhEmberCount * 2);
  for (let i = 0; i < bhEmberCount; i++) {
    const eb = bhEmberData[i];
    bhEmberPos[i * 3] = Math.cos(eb.angle) * eb.radius;
    bhEmberPos[i * 3 + 1] = eb.yOffset;
    bhEmberPos[i * 3 + 2] = Math.sin(eb.angle) * eb.radius;
    bhEmberOrbitAttr[i * 4] = eb.radius;
    bhEmberOrbitAttr[i * 4 + 1] = eb.angle;
    bhEmberOrbitAttr[i * 4 + 2] = eb.speed;
    bhEmberOrbitAttr[i * 4 + 3] = eb.yOffset;
    bhEmberOscAttr[i * 2] = eb.yAmp;
    bhEmberOscAttr[i * 2 + 1] = eb.phase;
  }
  const bhEmberGeom = new THREE.BufferGeometry();
  bhEmberGeom.setAttribute('position', new THREE.BufferAttribute(bhEmberPos, 3));
  bhEmberGeom.setAttribute('color', new THREE.BufferAttribute(bhEmberCol, 3));
  bhEmberGeom.setAttribute('aEmberOrbit', new THREE.BufferAttribute(bhEmberOrbitAttr, 4));
  bhEmberGeom.setAttribute('aEmberOsc', new THREE.BufferAttribute(bhEmberOscAttr, 2));
  geometries.push(bhEmberGeom);

  const bhEmberMat = new THREE.PointsMaterial({
    map: pinpointStarTex,
    size: 1.25,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  bhEmberMat.customProgramCacheKey = () => 'space_bh_embers_pts_v1';
  bhEmberMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = bhUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        attribute vec4 aEmberOrbit;
        attribute vec2 aEmberOsc;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float curAng = aEmberOrbit.y + uTime * aEmberOrbit.z;
        float curY = aEmberOrbit.w + sin(uTime * 2.2 + aEmberOsc.y) * aEmberOsc.x;
        transformed = vec3(cos(curAng) * aEmberOrbit.x, curY, sin(curAng) * aEmberOrbit.x);`
      );
  };
  materials.push(bhEmberMat);
  const bhEmberPoints = new THREE.Points(bhEmberGeom, bhEmberMat);
  bhEmberPoints.frustumCulled = false;
  bhEmberPoints.renderOrder = 5;
  blackHoleGroup.add(bhEmberPoints);

  spaceExclude.add(skyDomeMesh);
  spaceExclude.add(innerVeilMesh);
  spaceExclude.add(parallaxStarPoints);
  spaceExclude.add(heroStarPoints);
  spaceExclude.add(blackHoleGroup);
  group.add(blackHoleGroup);

  const spaceLight = new THREE.DirectionalLight(0xd8b4fe, 1.45);
  spaceLight.position.set(centerX + 18, 30, centerZ + 18);
  spaceLight.matrixAutoUpdate = false;
  spaceLight.updateMatrix();
  group.add(spaceLight);

  if (!shadowsEnabled) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.InstancedMesh).isInstancedMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
  }

  mergeStaticGroupMeshes(group, spaceExclude, geometries);

  // Freeze static transform matrices on un-animated elements (keeping plasma plumes dynamic)
  const dynamicSpaceSet = new Set<THREE.Object3D>();
  plasmaPlumeAnchors.forEach((p) => {
    dynamicSpaceSet.add(p.core);
    dynamicSpaceSet.add(p.sheath);
  });
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    if (obj !== group && !dynamicSpaceSet.has(obj)) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  return {
    group,
    preRender: (renderer: THREE.WebGLRenderer) => {
      ensureNebulaCubeBaked(renderer);
    },
    blackHoleLensing: {
      worldPos: blackHoleGroup.position.clone(),
      horizonRadius: eventHorizonR * blackHoleGroup.scale.x,
      setBackgroundVisibleForMask: (visible: boolean) => {
        skyDomeMesh.visible = visible;
        innerVeilMesh.visible = visible;
        parallaxStarPoints.visible = visible;
        heroStarPoints.visible = visible;
        blackHoleGroup.visible = visible;
      },
    },
    update: (_deltaTime: number, time: number) => {
      cosmosUniforms.uTime.value = time;
      plasmaUniforms.uTime.value = time;
      bhUniforms.uTime.value = time;

      for (let i = 0; i < plasmaPlumeAnchors.length; i++) {
        const p = plasmaPlumeAnchors[i];
        const lenFlicker = 1.0 + Math.sin(time * 28.0 + p.seed) * 0.085 + Math.cos(time * 47.0 + p.seed) * 0.045;
        const radFlicker = 1.0 + Math.cos(time * 33.0 + p.seed) * 0.055;
        p.core.scale.set(lenFlicker, radFlicker, radFlicker);
        p.sheath.scale.set(lenFlicker * 1.04, radFlicker * 1.04, radFlicker * 1.04);
      }

      portThrusterLight.intensity = 10.0 + Math.sin(time * 28.0) * 1.6;
      starboardAccretionLight.intensity = 7.0 + Math.sin(time * 4.5) * 0.6;
    },
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      spaceLight.dispose();
      portThrusterLight.dispose();
      starboardAccretionLight.dispose();
    },
  };
}
