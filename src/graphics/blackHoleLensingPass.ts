import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { OutputFxaaShader, syncOutputFxaaPass } from './outputFxaaShader';
import { PostProcessingQuality } from '../game/types';

export interface BlackHoleLensingSource {
  worldPos: THREE.Vector3;
  horizonRadius: number;
  setBackgroundVisibleForMask: (visible: boolean) => void;
}

const GravitationalLensingShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tFgDepth: { value: null as THREE.Texture | null },
    uBhScreenPos: { value: new THREE.Vector2(0.5, 0.5) },
    uBhRadius: { value: 0.1 },
    uAspect: { value: 16 / 9 },
    uInvAspect: { value: new THREE.Vector2(9 / 16, 1.0) },
    uTime: { value: 0 },
    uActive: { value: 1.0 },
    uDispersion: { value: 1.0 },
    uDilationTaps: { value: 1.0 },
    uCamNear: { value: 0.25 },
    uCamFar: { value: 1400.0 },
    uMaskTexel: { value: new THREE.Vector2(1 / 480, 1 / 270) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tFgDepth;
    uniform vec2 uBhScreenPos;
    uniform float uBhRadius;
    uniform float uAspect;
    uniform vec2 uInvAspect;
    uniform float uTime;
    uniform float uActive;
    uniform float uDispersion;
    uniform float uDilationTaps;
    uniform float uCamNear;
    uniform float uCamFar;
    uniform vec2 uMaskTexel;
    varying vec2 vUv;

    float sampleForegroundMask(vec2 uv) {
      float rawD = texture2D(tFgDepth, uv).x;
      // Linearize depth so only near/midground objects (< 130m: rocket, arena, players, meteorites) mask out warping
      float zNdc = rawD * 2.0 - 1.0;
      float linearZ = (2.0 * uCamNear * uCamFar) / max(0.0001, uCamFar + uCamNear - zNdc * (uCamFar - uCamNear));
      return 1.0 - smoothstep(105.0, 135.0, linearZ);
    }

    float sampleDilatedFgMask(vec2 uv) {
      float m = sampleForegroundMask(uv);
      if (m > 0.98) return 1.0;
      vec2 stepUv = uMaskTexel * 2.0;
      m = max(m, sampleForegroundMask(clamp(uv + vec2(stepUv.x, 0.0), vec2(0.001), vec2(0.999))) * 0.85);
      m = max(m, sampleForegroundMask(clamp(uv - vec2(stepUv.x, 0.0), vec2(0.001), vec2(0.999))) * 0.85);
      if (uDilationTaps > 0.5) {
        m = max(m, sampleForegroundMask(clamp(uv + vec2(0.0, stepUv.y), vec2(0.001), vec2(0.999))) * 0.85);
        m = max(m, sampleForegroundMask(clamp(uv - vec2(0.0, stepUv.y), vec2(0.001), vec2(0.999))) * 0.85);
      }
      return m;
    }

    void main() {
      vec4 baseSample = texture2D(tDiffuse, vUv);
      if (uActive < 0.5 || uBhRadius <= 0.002) {
        gl_FragColor = baseSample;
        return;
      }

      // Fast squared-distance cull before sqrt/pow/depth fetches (~85% of screen pixels exit here)
      vec2 delta = (vUv - uBhScreenPos) * vec2(uAspect, 1.0);
      float distSq = dot(delta, delta);
      float rMin = uBhRadius * 0.92;
      float rMax = uBhRadius * 3.65;
      if (distSq < rMin * rMin || distSq > rMax * rMax) {
        gl_FragColor = baseSample;
        return;
      }

      float dist = sqrt(distSq);
      float normR = dist / uBhRadius;

      // Smooth Einstein lensing envelope: zero inside Event Horizon core, peaks cleanly outside rim, fades smoothly
      float innerFade = smoothstep(0.92, 1.12, normR);
      float outerFade = 1.0 - smoothstep(1.65, 3.60, normR);
      float invFalloff = 1.0 / pow(max(0.85, normR), 1.75);
      float bendWeight = innerFade * outerFade * invFalloff;

      vec2 radialDir = delta / max(1e-5, dist);
      vec2 tangentDir = vec2(-radialDir.y, radialDir.x);

      // Subtle relativistic light deflection + gentle Kerr frame-dragging swirl
      float radialPull = bendWeight * 0.022;
      float swirlPull = bendWeight * 0.0052 * (1.0 + 0.14 * sin(uTime * 1.3 - normR * 3.2));
      vec2 uvOffset = (radialDir * radialPull + tangentDir * swirlPull) * uInvAspect;

      vec2 warpedUv = clamp(vUv + uvOffset, vec2(0.001), vec2(0.999));

      // Prevent foreground geometry (rocket hull, arena, characters, meteorites) from ever warping or bleeding
      float fgHere = sampleDilatedFgMask(vUv);
      float fgAtSample = fgHere < 0.98 ? sampleDilatedFgMask(warpedUv) : 1.0;
      float safeBgFactor = clamp(1.0 - max(fgHere, fgAtSample), 0.0, 1.0);

      if (safeBgFactor <= 0.01) {
        gl_FragColor = baseSample;
        return;
      }
      vec2 finalUv = mix(vUv, warpedUv, safeBgFactor);

      vec3 lensedCol;
      float lensedAlpha;
      if (uDispersion > 0.5) {
        // Subtle sub-pixel relativistic chromatic dispersion on starlight grazing the photon sphere
        vec2 dispOffset = (radialDir * uInvAspect) * (bendWeight * 0.0018 * safeBgFactor);
        float rCh = texture2D(tDiffuse, clamp(finalUv + dispOffset, vec2(0.001), vec2(0.999))).r;
        vec4 gCenter = texture2D(tDiffuse, finalUv);
        float bCh = texture2D(tDiffuse, clamp(finalUv - dispOffset, vec2(0.001), vec2(0.999))).b;
        lensedCol = vec3(rCh, gCenter.g, bCh);
        lensedAlpha = gCenter.a;
      } else {
        vec4 cCenter = texture2D(tDiffuse, finalUv);
        lensedCol = cCenter.rgb;
        lensedAlpha = cCenter.a;
      }

      // Gentle gravitational magnification shimmer on background light skimming the horizon edge
      float starBoost = 1.0 + bendWeight * 0.075 * safeBgFactor;
      gl_FragColor = vec4(lensedCol * starBoost, lensedAlpha);
    }
  `,
};

export class BlackHoleLensingPipeline {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private lensingPass: ShaderPass;
  private outputPass: OutputPass;
  private outputFxaaPass: ShaderPass;
  private fgDepthTarget: THREE.WebGLRenderTarget;
  private readonly depthOnlyMaterial = new THREE.MeshBasicMaterial({ colorWrite: false });
  private width: number;
  private height: number;
  private pixelRatio: number;
  private msaaSamples: number;
  private quality: PostProcessingQuality = 'high';
  private fxaaEnabled = false;

  // Pre-allocated projection scratch vectors (zero per-frame GC)
  private readonly _projCenter = new THREE.Vector3();
  private readonly _camRight = new THREE.Vector3();
  private readonly _projEdge = new THREE.Vector3();

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    pixelRatio: number,
    msaaSamples?: number,
    fxaaEnabled = false,
    quality: PostProcessingQuality = 'high'
  ) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = Math.max(0.5, pixelRatio);
    this.fxaaEnabled = fxaaEnabled;
    this.quality = quality;

    const isWebGL2 = renderer.capabilities.isWebGL2;
    this.msaaSamples = isWebGL2 ? (msaaSamples !== undefined ? msaaSamples : 4) : 0;
    const rtW = Math.max(1, Math.round(this.width * this.pixelRatio));
    const rtH = Math.max(1, Math.round(this.height * this.pixelRatio));
    const composerRT = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: THREE.HalfFloatType,
      samples: this.msaaSamples,
    });
    composerRT.texture.name = 'BlackHoleLensing.composerRT';

    this.composer = new EffectComposer(renderer, composerRT);
    const comp = this.composer as unknown as {
      _width: number;
      _height: number;
      _pixelRatio: number;
    };
    comp._width = this.width;
    comp._height = this.height;
    comp._pixelRatio = this.pixelRatio;

    this.renderPass = new RenderPass(scene, camera);
    this.lensingPass = new ShaderPass(GravitationalLensingShader);
    this.lensingPass.uniforms.uDispersion.value = quality === 'high' ? 1.0 : 0.0;
    this.lensingPass.uniforms.uDilationTaps.value = quality === 'high' ? 1.0 : 0.0;
    this.outputPass = new OutputPass();
    this.outputPass.enabled = !fxaaEnabled;
    this.outputFxaaPass = new ShaderPass(OutputFxaaShader);
    this.outputFxaaPass.enabled = fxaaEnabled;
    this.outputFxaaPass.material.uniforms.resolution.value.set(1 / rtW, 1 / rtH);
    syncOutputFxaaPass(this.outputFxaaPass, renderer);

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.lensingPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.outputFxaaPass);

    const maskScale = quality === 'high' ? 0.4 : 0.3;
    const mw = Math.max(192, Math.floor(this.width * maskScale));
    const mh = Math.max(108, Math.floor(this.height * maskScale));
    const depthTex = new THREE.DepthTexture(mw, mh, THREE.UnsignedIntType);
    depthTex.minFilter = THREE.NearestFilter;
    depthTex.magFilter = THREE.NearestFilter;

    this.fgDepthTarget = new THREE.WebGLRenderTarget(mw, mh, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      depthTexture: depthTex,
    });
    this.fgDepthTarget.texture.name = 'BlackHoleLensing.fgDepth';
    this.lensingPass.uniforms.tFgDepth.value = depthTex;
    this.lensingPass.uniforms.uMaskTexel.value.set(1 / mw, 1 / mh);
  }

  public getMsaaSamples(): number {
    return this.msaaSamples;
  }

  public setFxaaEnabled(enabled: boolean): void {
    if (this.fxaaEnabled === enabled) return;
    this.fxaaEnabled = enabled;
    this.outputPass.enabled = !enabled;
    this.outputFxaaPass.enabled = enabled;
  }

  public setQuality(quality: PostProcessingQuality): void {
    if (this.quality === quality) return;
    this.quality = quality;
    this.lensingPass.uniforms.uDispersion.value = quality === 'high' ? 1.0 : 0.0;
    this.lensingPass.uniforms.uDilationTaps.value = quality === 'high' ? 1.0 : 0.0;
    this.updateMaskTargetSize();
  }

  private updateMaskTargetSize(): void {
    const maskScale = this.quality === 'high' ? 0.4 : 0.3;
    const mw = Math.max(192, Math.floor(this.width * maskScale));
    const mh = Math.max(108, Math.floor(this.height * maskScale));
    if (mw === this.fgDepthTarget.width && mh === this.fgDepthTarget.height) return;

    if (this.fgDepthTarget.depthTexture) {
      this.fgDepthTarget.depthTexture.image.width = mw;
      this.fgDepthTarget.depthTexture.image.height = mh;
    }
    this.fgDepthTarget.setSize(mw, mh);
    this.lensingPass.uniforms.uMaskTexel.value.set(1 / mw, 1 / mh);
  }

  public resize(width: number, height: number, pixelRatio: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const pr = Math.max(0.5, pixelRatio);
    const sizeChanged = w !== this.width || h !== this.height;
    const prChanged = Math.abs(pr - this.pixelRatio) >= 0.01;
    if (!sizeChanged && !prChanged) return;

    this.width = w;
    this.height = h;
    this.pixelRatio = pr;

    const comp = this.composer as unknown as { _width: number; _height: number };
    comp._width = w;
    comp._height = h;
    this.composer.setPixelRatio(pr);

    const effW = Math.max(1, Math.round(w * pr));
    const effH = Math.max(1, Math.round(h * pr));
    this.outputFxaaPass.material.uniforms.resolution.value.set(1 / effW, 1 / effH);

    if (sizeChanged) {
      this.updateMaskTargetSize();
    }
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    source: BlackHoleLensingSource,
    time: number
  ): { passes: number; maskCalls: number; postCalls: number } {
    camera.updateMatrixWorld();
    this.renderPass.camera = camera;

    // 1. Project Black Hole singularity center & horizon edge into screen UV coordinates
    this._projCenter.copy(source.worldPos).project(camera);
    const inFront = this._projCenter.z >= -1.0 && this._projCenter.z <= 1.05;
    let maskCalls = 0;

    if (inFront) {
      const uvX = this._projCenter.x * 0.5 + 0.5;
      const uvY = this._projCenter.y * 0.5 + 0.5;

      this._camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
      this._projEdge
        .copy(source.worldPos)
        .addScaledVector(this._camRight, source.horizonRadius)
        .project(camera);

      const edgeUvX = this._projEdge.x * 0.5 + 0.5;
      const edgeUvY = this._projEdge.y * 0.5 + 0.5;
      const aspect = this.width / Math.max(1, this.height);
      const radiusScreen = Math.hypot((edgeUvX - uvX) * aspect, edgeUvY - uvY);
      const maxExtent = radiusScreen * 3.65;
      const isVisibleOnScreen =
        radiusScreen >= 0.004 &&
        uvX + maxExtent >= -0.05 &&
        uvX - maxExtent <= 1.05 &&
        uvY + maxExtent >= -0.05 &&
        uvY - maxExtent <= 1.05;

      if (isVisibleOnScreen) {
        this.lensingPass.uniforms.uBhScreenPos.value.set(uvX, uvY);
        this.lensingPass.uniforms.uBhRadius.value = radiusScreen;
        this.lensingPass.uniforms.uAspect.value = aspect;
        this.lensingPass.uniforms.uInvAspect.value.set(1 / Math.max(0.1, aspect), 1.0);
        this.lensingPass.uniforms.uTime.value = time;
        this.lensingPass.uniforms.uCamNear.value = camera.near;
        this.lensingPass.uniforms.uCamFar.value = camera.far;
        this.lensingPass.uniforms.uActive.value = 1.0;

        // 2. Render lightweight foreground-only depth mask so rocket/arena/meteorites stay 100% undistorted
        const prevTarget = renderer.getRenderTarget();
        const prevOverride = scene.overrideMaterial;
        const prevBg = scene.background;
        source.setBackgroundVisibleForMask(false);
        scene.overrideMaterial = this.depthOnlyMaterial;
        scene.background = null;
        const callsBeforeMask = renderer.info.render.calls;
        try {
          renderer.setRenderTarget(this.fgDepthTarget);
          renderer.clear(true, true, false);
          renderer.render(scene, camera);
        } finally {
          maskCalls = Math.max(0, renderer.info.render.calls - callsBeforeMask);
          scene.overrideMaterial = prevOverride;
          scene.background = prevBg;
          renderer.setRenderTarget(prevTarget);
          source.setBackgroundVisibleForMask(true);
        }
      } else {
        this.lensingPass.uniforms.uActive.value = 0.0;
      }
    } else {
      this.lensingPass.uniforms.uActive.value = 0.0;
    }

    if (this.outputFxaaPass.enabled) {
      syncOutputFxaaPass(this.outputFxaaPass, renderer);
    }

    // 3. Render scene -> Gravitational Lensing ShaderPass -> ACESFilmic OutputPass / Fused OutputFXAA
    // Foreground mask render already updated scene world matrices when maskCalls > 0
    const prevWorldAuto = scene.matrixWorldAutoUpdate;
    if (maskCalls > 0) {
      scene.matrixWorldAutoUpdate = false;
    }
    try {
      this.composer.render();
    } finally {
      scene.matrixWorldAutoUpdate = prevWorldAuto;
    }
    const postCalls = 2;
    return {
      passes: (maskCalls > 0 ? 1 : 0) + 1 + postCalls,
      maskCalls,
      postCalls,
    };
  }

  public dispose(): void {
    this.renderPass.dispose();
    this.lensingPass.dispose();
    this.outputPass.dispose();
    this.outputFxaaPass.dispose();
    this.composer.dispose();
    this.depthOnlyMaterial.dispose();
    this.fgDepthTarget.depthTexture?.dispose();
    this.fgDepthTarget.dispose();
  }
}
