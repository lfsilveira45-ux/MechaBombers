import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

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
    uTime: { value: 0 },
    uActive: { value: 1.0 },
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
    uniform float uTime;
    uniform float uActive;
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
      vec2 stepUv = uMaskTexel * 2.0;
      m = max(m, sampleForegroundMask(clamp(uv + vec2(stepUv.x, 0.0), vec2(0.001), vec2(0.999))) * 0.85);
      m = max(m, sampleForegroundMask(clamp(uv - vec2(stepUv.x, 0.0), vec2(0.001), vec2(0.999))) * 0.85);
      m = max(m, sampleForegroundMask(clamp(uv + vec2(0.0, stepUv.y), vec2(0.001), vec2(0.999))) * 0.85);
      m = max(m, sampleForegroundMask(clamp(uv - vec2(0.0, stepUv.y), vec2(0.001), vec2(0.999))) * 0.85);
      return m;
    }

    void main() {
      vec4 baseSample = texture2D(tDiffuse, vUv);
      if (uActive < 0.5 || uBhRadius <= 0.002) {
        gl_FragColor = baseSample;
        return;
      }

      // Circular aspect-corrected distance from Black Hole projected center
      vec2 delta = (vUv - uBhScreenPos) * vec2(uAspect, 1.0);
      float dist = length(delta);
      float normR = dist / uBhRadius;

      // Early exit outside gravitational lensing reach
      if (normR < 0.92 || normR > 3.65) {
        gl_FragColor = baseSample;
        return;
      }

      // Smooth Einstein lensing envelope: zero inside Event Horizon core, peaks cleanly outside rim, fades smoothly
      float innerFade = smoothstep(0.92, 1.12, normR);
      float outerFade = 1.0 - smoothstep(1.65, 3.60, normR);
      float invFalloff = 1.0 / pow(max(0.85, normR), 1.75);
      float bendWeight = innerFade * outerFade * invFalloff;

      vec2 radialDir = normalize(delta + vec2(1e-5));
      vec2 tangentDir = vec2(-radialDir.y, radialDir.x);

      // Subtle relativistic light deflection + gentle Kerr frame-dragging swirl
      float radialPull = bendWeight * 0.022;
      float swirlPull = bendWeight * 0.0052 * (1.0 + 0.14 * sin(uTime * 1.3 - normR * 3.2));
      vec2 uvOffset = (radialDir * radialPull + tangentDir * swirlPull) / vec2(uAspect, 1.0);

      vec2 warpedUv = clamp(vUv + uvOffset, vec2(0.001), vec2(0.999));

      // Prevent foreground geometry (rocket hull, arena, characters, meteorites) from ever warping or bleeding
      float fgHere = sampleDilatedFgMask(vUv);
      float fgAtSample = sampleDilatedFgMask(warpedUv);
      float safeBgFactor = clamp(1.0 - max(fgHere, fgAtSample), 0.0, 1.0);

      vec2 finalUv = mix(vUv, warpedUv, safeBgFactor);
      if (safeBgFactor <= 0.01) {
        gl_FragColor = baseSample;
        return;
      }

      // Subtle sub-pixel relativistic chromatic dispersion on starlight grazing the photon sphere
      vec2 dispOffset = (radialDir / vec2(uAspect, 1.0)) * (bendWeight * 0.0018 * safeBgFactor);
      float rCh = texture2D(tDiffuse, clamp(finalUv + dispOffset, vec2(0.001), vec2(0.999))).r;
      vec4 gCenter = texture2D(tDiffuse, finalUv);
      float bCh = texture2D(tDiffuse, clamp(finalUv - dispOffset, vec2(0.001), vec2(0.999))).b;

      vec3 lensedCol = vec3(rCh, gCenter.g, bCh);

      // Gentle gravitational magnification shimmer on background light skimming the horizon edge
      float starBoost = 1.0 + bendWeight * 0.075 * safeBgFactor;
      gl_FragColor = vec4(lensedCol * starBoost, gCenter.a);
    }
  `,
};

export class BlackHoleLensingPipeline {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private lensingPass: ShaderPass;
  private outputPass: OutputPass;
  private fgDepthTarget: THREE.WebGLRenderTarget;
  private readonly depthOnlyMaterial = new THREE.MeshBasicMaterial({ colorWrite: false });
  private width: number;
  private height: number;
  private pixelRatio: number;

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
    pixelRatio: number
  ) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = Math.max(0.5, pixelRatio);

    const isWebGL2 = renderer.capabilities.isWebGL2;
    const composerRT = new THREE.WebGLRenderTarget(this.width, this.height, {
      type: THREE.HalfFloatType,
      samples: isWebGL2 ? 4 : 0,
    });
    composerRT.texture.name = 'BlackHoleLensing.composerRT';

    this.composer = new EffectComposer(renderer, composerRT);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(this.width, this.height);

    this.renderPass = new RenderPass(scene, camera);
    this.lensingPass = new ShaderPass(GravitationalLensingShader);
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.lensingPass);
    this.composer.addPass(this.outputPass);

    const mw = Math.max(256, Math.floor(this.width * 0.4));
    const mh = Math.max(144, Math.floor(this.height * 0.4));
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

  public resize(width: number, height: number, pixelRatio: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const pr = Math.max(0.5, pixelRatio);
    if (w === this.width && h === this.height && Math.abs(pr - this.pixelRatio) < 0.01) return;

    this.width = w;
    this.height = h;
    this.pixelRatio = pr;
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);

    const mw = Math.max(256, Math.floor(w * 0.4));
    const mh = Math.max(144, Math.floor(h * 0.4));
    this.fgDepthTarget.depthTexture?.dispose();
    this.fgDepthTarget.dispose();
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

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    source: BlackHoleLensingSource,
    time: number
  ): void {
    camera.updateMatrixWorld();
    this.renderPass.camera = camera;

    // 1. Project Black Hole singularity center & horizon edge into screen UV coordinates
    this._projCenter.copy(source.worldPos).project(camera);
    const inFront = this._projCenter.z >= -1.0 && this._projCenter.z <= 1.05;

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

      this.lensingPass.uniforms.uBhScreenPos.value.set(uvX, uvY);
      this.lensingPass.uniforms.uBhRadius.value = radiusScreen;
      this.lensingPass.uniforms.uAspect.value = aspect;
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
      try {
        renderer.setRenderTarget(this.fgDepthTarget);
        renderer.clear(true, true, false);
        renderer.render(scene, camera);
      } finally {
        scene.overrideMaterial = prevOverride;
        scene.background = prevBg;
        renderer.setRenderTarget(prevTarget);
        source.setBackgroundVisibleForMask(true);
      }
    } else {
      this.lensingPass.uniforms.uActive.value = 0.0;
    }

    // 3. Render full MSAA scene -> Gravitational Lensing ShaderPass -> ACESFilmic OutputPass
    this.composer.render();
  }

  public dispose(): void {
    this.renderPass.dispose();
    this.lensingPass.dispose();
    this.outputPass.dispose();
    this.composer.dispose();
    this.depthOnlyMaterial.dispose();
    this.fgDepthTarget.depthTexture?.dispose();
    this.fgDepthTarget.dispose();
  }
}
