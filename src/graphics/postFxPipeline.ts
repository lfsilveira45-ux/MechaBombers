import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

/**
 * Lightweight FXAA Post-Processing Pipeline:
 * RenderPass -> OutputPass (ACESFilmic + sRGB) -> FXAAShader
 */
export class PostFxPipeline {
  private composer: EffectComposer;
  private renderPass: RenderPass;
  private outputPass: OutputPass;
  private fxaaPass: ShaderPass;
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
    this.outputPass = new OutputPass();
    this.fxaaPass = new ShaderPass(FXAAShader);
    this.fxaaPass.material.uniforms.resolution.value.set(1 / rtW, 1 / rtH);

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.fxaaPass);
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
    this.fxaaPass.material.uniforms.resolution.value.set(1 / effW, 1 / effH);
  }

  public render(camera: THREE.PerspectiveCamera): { passes: number; postCalls: number } {
    this.renderPass.camera = camera;
    this.composer.render();
    const postCalls = (this.outputPass.enabled ? 1 : 0) + (this.fxaaPass.enabled ? 1 : 0);
    return {
      passes: 1 + postCalls,
      postCalls,
    };
  }

  public dispose(): void {
    this.renderPass.dispose();
    this.outputPass.dispose();
    this.fxaaPass.dispose();
    this.composer.dispose();
  }
}
