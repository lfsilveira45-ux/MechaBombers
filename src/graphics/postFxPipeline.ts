import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputFxaaShader, syncOutputFxaaPass } from './outputFxaaShader';

/**
 * Lightweight FXAA Post-Processing Pipeline:
 * RenderPass -> Fused OutputFxaaShader (ACESFilmic + sRGB + FXAA)
 */
export class PostFxPipeline {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private outputFxaaPass: ShaderPass;
  private width: number;
  private height: number;
  private pixelRatio: number;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    pixelRatio: number
  ) {
    this.renderer = renderer;
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = Math.max(0.5, pixelRatio);

    const rtW = Math.max(1, Math.round(this.width * this.pixelRatio));
    const rtH = Math.max(1, Math.round(this.height * this.pixelRatio));
    const composerRT = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: THREE.HalfFloatType,
      depthBuffer: true,
      stencilBuffer: false,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      samples: 0,
    });
    composerRT.texture.name = 'PostFxPipeline.composerRT';

    this.composer = new EffectComposer(renderer, composerRT);
    (this.composer as unknown as { _width: number; _height: number; _pixelRatio: number })._width =
      this.width;
    (this.composer as unknown as { _width: number; _height: number; _pixelRatio: number })._height =
      this.height;
    (
      this.composer as unknown as { _width: number; _height: number; _pixelRatio: number }
    )._pixelRatio = this.pixelRatio;

    this.renderPass = new RenderPass(scene, camera);
    this.outputFxaaPass = new ShaderPass(OutputFxaaShader);
    this.outputFxaaPass.material.uniforms.resolution.value.set(1 / rtW, 1 / rtH);
    syncOutputFxaaPass(this.outputFxaaPass, renderer);

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.outputFxaaPass);
  }

  public setSize(width: number, height: number, pixelRatio: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const pr = Math.max(0.5, pixelRatio);
    const sizeChanged = w !== this.width || h !== this.height;
    const prChanged = Math.abs(pr - this.pixelRatio) >= 0.01;
    if (!sizeChanged && !prChanged) return;

    this.width = w;
    this.height = h;
    this.pixelRatio = pr;

    // Update composer internal dims once to prevent double render target allocation
    const comp = this.composer as unknown as {
      _width: number;
      _height: number;
    };
    comp._width = w;
    comp._height = h;
    this.composer.setPixelRatio(pr);

    const effW = Math.max(1, Math.round(w * pr));
    const effH = Math.max(1, Math.round(h * pr));
    this.outputFxaaPass.material.uniforms.resolution.value.set(1 / effW, 1 / effH);
  }

  public render(camera: THREE.PerspectiveCamera): { passes: number; postCalls: number } {
    this.renderPass.camera = camera;
    syncOutputFxaaPass(this.outputFxaaPass, this.renderer);
    this.composer.render();
    const postCalls = this.outputFxaaPass.enabled ? 1 : 0;
    return {
      passes: 1 + postCalls,
      postCalls,
    };
  }

  public dispose(): void {
    this.renderPass.dispose();
    this.outputFxaaPass.dispose();
    this.composer.dispose();
  }
}
