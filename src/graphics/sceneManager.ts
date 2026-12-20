/**
 * MechaBombers - 3D HD Scene Manager Orchestrator
 * Coordinates dedicated camera, lighting, arena builder, entity sync,
 * character animator, particle system, victory system, adaptive quality,
 * post-processing, contact shadow fallback, and occlusion culling.
 */

import * as THREE from 'three';
import { GameState } from '../game/logic';
import { GRID_COLS, GRID_ROWS } from '../game/constants';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArenaTheme,
  CharacterId,
  GameSettings,
  GraphicsQualityPreset,
  AntiAliasingMode,
  TargetFps,
  PostProcessingQuality,
  PerformanceMetricsSnapshot,
} from '../game/types';
import {
  createArenaBackground,
  createArenaBackgroundAsync,
  ArenaBackgroundController,
} from './arenaBackgrounds';
import { BlackHoleLensingPipeline } from './blackHoleLensingPass';
import { PostFxPipeline } from './postFxPipeline';
import { OcclusionCuller, OccluderBox } from './occlusionCuller';
import { CameraController, CameraMode } from './scene/cameraController';
import {
  configureThemeLighting,
  applyThemeShadowSettings,
  isArenaShadowTheme,
} from './scene/lightingManager';
import {
  buildArenaMeshes,
  updateConveyorBeltScroll,
  ActiveConveyorTexture,
} from './scene/arenaBuilder';
import { ParticleSystem } from './scene/particleSystem';
import { VictorySystem } from './scene/victorySystem';
import { EntitySyncSystem } from './scene/entitySyncSystem';
import { CharacterAnimator } from './scene/characterAnimator';
import { StoryPropsController } from './story/storyPropsController';
import type { StoryDestructibleSet } from './story/storyDestructibleModels';
import {
  detectHardwareCapabilities,
  resolveTargetDprBounds,
  DynamicResolutionController,
  HardwareCapabilities,
  AdaptiveThermalTier,
  AdaptiveThermalState,
} from './adaptiveQuality';
import {
  getSharedPillarMaterials,
  getHighDefPillarGeometry,
  getHighDefPillarOutlineGeometry,
  getOutlineMaterial,
} from './models';
import { preWarmCharacterVisorTextures, getRoboticEggTexture } from './textureGenerator';
import {
  getMountArmorNormalTex,
  getMountArmorRoughnessTex,
  getMountTreadTex,
  getMountDrillTex,
  getCrystalNormalTex,
} from './mounts/mountShared';
import { appResourceManager } from './appResourceManager';
import { sessionCoordinator } from '../core/sessionCoordinator';
import { preWarmAllMountTemplates } from './mountModels';
import { WebGLGpuProfiler } from './gpuProfiler';

export type { CameraMode };

const MAX_CONTACT_SHADOWS = 24;

function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx);
    grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(0.78, 'rgba(0, 0, 0, 0.14)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function resolveGraphicsFromSettings(settings?: GameSettings): {
  preset: GraphicsQualityPreset;
  aa: AntiAliasingMode;
  particles: 'low' | 'high';
  targetFps: TargetFps;
  dynamicResolution: boolean;
  resolutionScale: number;
  shadowsEnabled: boolean;
  postProcessingQuality: PostProcessingQuality;
} {
  if (!settings) {
    return {
      preset: 'balanced',
      aa: 'fxaa',
      particles: 'high',
      targetFps: 60,
      dynamicResolution: true,
      resolutionScale: 1.0,
      shadowsEnabled: true,
      postProcessingQuality: 'balanced',
    };
  }

  const preset: GraphicsQualityPreset = settings.graphicsPreset || 'balanced';
  let aa: AntiAliasingMode = settings.antiAliasing || 'fxaa';
  let particles: 'low' | 'high' = settings.particleQuality || 'high';
  let targetFps: TargetFps = settings.targetFps || 60;
  let shadowsEnabled = settings.shadowsEnabled !== undefined ? settings.shadowsEnabled : true;
  let postProcessingQuality: PostProcessingQuality =
    settings.postProcessingQuality || 'balanced';

  if (preset === 'performance') {
    aa = 'off';
    particles = 'low';
    shadowsEnabled = false;
    postProcessingQuality = 'off';
  } else if (preset === 'balanced') {
    aa = 'fxaa';
    particles = 'high';
    shadowsEnabled = true;
    postProcessingQuality = 'balanced';
  } else if (preset === 'ultra') {
    aa = 'msaa_ultra';
    particles = 'high';
    shadowsEnabled = true;
    postProcessingQuality = 'high';
  }

  const dynamicResolution =
    settings.dynamicResolution !== undefined
      ? settings.dynamicResolution
      : preset !== 'custom';
  const resolutionScale =
    typeof settings.resolutionScale === 'number'
      ? Math.max(0.6, Math.min(1.75, settings.resolutionScale))
      : 1.0;

  return {
    preset,
    aa,
    particles,
    targetFps,
    dynamicResolution,
    resolutionScale,
    shadowsEnabled,
    postProcessingQuality,
  };
}

export class SceneManager {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private animFrameId: number | null = null;

  private cameraController = new CameraController();
  public get cameraMode(): CameraMode {
    return this.cameraController.cameraMode;
  }
  public set cameraMode(mode: CameraMode) {
    this.cameraController.setMode(mode);
  }

  private latestState: GameState | null = null;
  private isContextLost = false;
  private isDisposed = false;
  private arenaBuildGeneration = 0;
  private isSoftwareGl = false;
  private hardwareCaps: HardwareCapabilities;
  private rendererAntialias = false;
  private rendererPrecision: 'highp' | 'mediump' = 'highp';

  // Scene elements
  private arenaGroup: THREE.Group;
  private playersGroup: THREE.Group;
  private bombsGroup: THREE.Group;
  private flamesGroup: THREE.Group;
  private itemsGroup: THREE.Group;
  private debrisGroup: THREE.Group;
  private lavaHazardsGroup: THREE.Group;
  private shockHazardsGroup: THREE.Group;
  private laserHazardsGroup: THREE.Group;
  private meteorsGroup: THREE.Group;
  private volcanoShotsGroup: THREE.Group;
  private mountProjectilesGroup: THREE.Group;
  private mountEffectsGroup: THREE.Group;
  private victoryEffectsGroup: THREE.Group;
  private suddenDeathPillarsGroup: THREE.Group;
  private defenseTowersGroup: THREE.Group;
  private backgroundGroup: THREE.Group;
  private backgroundController: ArenaBackgroundController | null = null;
  private readonly projectTempVec = new THREE.Vector3();

  // Decoupled subsystems
  private particles: ParticleSystem;
  private victorySystem: VictorySystem;
  private entitySync: EntitySyncSystem;
  private characterAnimator: CharacterAnimator;
  private storyProps: StoryPropsController;

  // Instanced arena block buffers & software occlusion
  private hardPillarsMesh: THREE.InstancedMesh | null = null;
  private hardPillarsOutlineMesh: THREE.InstancedMesh | null = null;
  private softBlocksMesh: THREE.InstancedMesh | null = null;
  private softBlocksOutlineMesh: THREE.InstancedMesh | null = null;
  private storyDestructibles: StoryDestructibleSet | null = null;
  private suddenDeathPillarMeshes = new Map<
    string,
    { group: THREE.Group; pillar: THREE.Object3D; warning: THREE.Mesh; debrisSpawned: boolean }
  >();
  private suddenDeathWarningGeom = new THREE.RingGeometry(0.24, 0.44, 24);
  private suddenDeathWarningMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
  });

  // Grounding Contact Shadows fallback when real ShadowMap is disabled
  private contactShadowGeom: THREE.PlaneGeometry;
  private contactShadowTex: THREE.CanvasTexture;
  private contactShadowMat: THREE.MeshBasicMaterial;
  private contactShadowsMesh: THREE.InstancedMesh;
  private readonly contactDummy = new THREE.Object3D();

  private softBlockIndexMap = new Map<number, number>();
  private softBlockKeys: number[] = [];
  private softBlockLayoutVersion = 0;
  private staticArenaOccluders: OccluderBox[] = [];
  private backgroundCullTargets: Array<{
    obj: THREE.Object3D;
    isStatic: boolean;
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
  }> = [];
  private occlusionCuller = new OcclusionCuller();
  private readonly occludedTempList: THREE.Object3D[] = [];
  private cachedStaticBgHidden: THREE.Object3D[] = [];
  private hasStaticBgHiddenCache = false;
  private lastSdIndex = -1;
  private readonly tempSwapMatrix = new THREE.Matrix4();
  private readonly tempCullBox = new THREE.Box3();

  // Viewport caching for zero forced-reflow in render loop
  private viewportWidth = 1280;
  private viewportHeight = 720;
  private aspect = 16 / 9;

  // Graphics, Adaptive Resolution & Quality Options
  private graphicsPreset: GraphicsQualityPreset = 'balanced';
  private antiAliasingMode: AntiAliasingMode = 'fxaa';
  private targetFps: TargetFps = 60;
  private particleQuality: 'low' | 'high' = 'high';
  private dynamicResolutionEnabled = true;
  private resolutionScale = 1.0;
  private shadowsEnabled = true;
  private postProcessingQuality: PostProcessingQuality = 'balanced';
  private dynamicRes = new DynamicResolutionController();

  // Lighting & Environment
  private envMapTexture: THREE.Texture | null = null;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private arenaSpotLight: THREE.SpotLight;
  private arenaFillSpotLight: THREE.SpotLight;
  private currentTheme: ArenaTheme = 'meadow';

  // DPR & Pipeline Tracking
  private currentDpr = 1.0;
  private arenaDisposables: Array<{ dispose: () => void }> = [];
  private blackHoleLensingPipeline: BlackHoleLensingPipeline | null = null;
  private postFxPipeline: PostFxPipeline | null = null;
  private activeConveyorTextures: ActiveConveyorTexture[] = [];

  // Telemetry & Thermal state
  private simTimeMs = 0;
  private aiTimeMs = 0;
  private entitySyncTimeMs = 0;
  private animTimeMs = 0;
  private particlesTimeMs = 0;
  private renderTimeMs = 0;
  private cpuRenderPrepMs = 0;
  private gpuProfiler: WebGLGpuProfiler;
  private renderPasses = 1;
  private shadowPassCalls = 0;
  private mainPassCalls = 0;
  private maskPassCalls = 0;
  private postFxPassCalls = 0;
  private auxPassCalls = 0;
  private frameShadowPassCalls = 0;
  private lastPipelineMode: 'direct' | 'postfx' | 'blackhole' = 'direct';
  private lastEffectiveFxaa = false;
  private lastEffectiveMsaaFbo = false;
  private smoothedFps = 60;
  private avgFps = 60;
  private smoothedFrameMs = 16.67;
  private latestFrameJitterMs = 0;
  private adaptiveThermalTier: AdaptiveThermalTier = 0;
  private adaptiveThermalState: AdaptiveThermalState = 'optimal';
  private bgUpdateStride = 1;
  private particleDensityScale = 1.0;
  private thermalShadowThrottle = false;
  private thermalPostFxThrottle = false;
  private bgFrameCounter = 0;
  private bgAccumDt = 0;
  private staticShadowCastersCount = 0;
  private unregisterTrimmer: (() => void) | null = null;
  private mountsWarmed = false;

  private readonly handleContextLost = (e: Event) => {
    e.preventDefault();
    this.isContextLost = true;
    console.warn('SceneManager: WebGL context lost, preventing default');
  };

  private readonly handleContextRestored = () => {
    if (this.isDisposed) return;
    console.log('SceneManager: WebGL context restored, rebuilding scene');
    this.isContextLost = false;
    this.postFxPipeline?.dispose();
    this.postFxPipeline = null;
    this.blackHoleLensingPipeline?.dispose();
    this.blackHoleLensingPipeline = null;
    if (this.dirLight.shadow.map) {
      this.dirLight.shadow.map.dispose();
      this.dirLight.shadow.map = null;
    }
    this.mountsWarmed = false;
    this.contactShadowTex.needsUpdate = true;
    this.gpuProfiler.attachContext(this.renderer.getContext());
    this.rebuildEnvironmentMap();
    this.onResize();
    if (this.currentTheme && this.latestState && this.arenaGroup.children.length > 0) {
      try {
        this.rebuildArena(this.currentTheme, this.latestState);
      } catch (err) {
        console.warn('Failed to rebuild arena on context restore:', err);
      }
    }
  };

  constructor(container: HTMLElement, initialSettings?: GameSettings) {
    this.container = container;

    const resolved = resolveGraphicsFromSettings(initialSettings);
    this.graphicsPreset = resolved.preset;
    this.antiAliasingMode = resolved.aa;
    this.particleQuality = resolved.particles;
    this.targetFps = resolved.targetFps;
    this.dynamicResolutionEnabled = resolved.dynamicResolution;
    this.resolutionScale = resolved.resolutionScale;
    this.shadowsEnabled = resolved.shadowsEnabled;
    this.postProcessingQuality = resolved.postProcessingQuality;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0f1d);

    this.viewportWidth = container.clientWidth || window.innerWidth || 1280;
    this.viewportHeight = container.clientHeight || window.innerHeight || 720;
    this.aspect = this.viewportWidth / Math.max(1, this.viewportHeight);

    this.camera = new THREE.PerspectiveCamera(46, this.aspect, 0.25, 1400);
    this.camera.layers.enable(1);

    const isLikelyMobile =
      typeof navigator !== 'undefined' &&
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
    this.rendererAntialias = this.antiAliasingMode === 'msaa_ultra';
    this.rendererPrecision =
      isLikelyMobile && this.graphicsPreset === 'performance' ? 'mediump' : 'highp';

    this.renderer = this.createWebGLRenderer(this.rendererAntialias, this.rendererPrecision);
    this.hardwareCaps = detectHardwareCapabilities(this.renderer);
    this.isSoftwareGl = this.hardwareCaps.isSoftwareGl;

    // Software WebGL guard: avoid MSAA FBO overhead even if Ultra was stored
    if (this.isSoftwareGl && this.rendererAntialias) {
      this.disposeRendererInstance(this.renderer);
      this.rendererAntialias = false;
      this.renderer = this.createWebGLRenderer(false, this.rendererPrecision);
      this.hardwareCaps = detectHardwareCapabilities(this.renderer);
    }
    this.gpuProfiler = new WebGLGpuProfiler(this.renderer.getContext());
    this.gpuProfiler.setEnabled(Boolean(initialSettings?.showPerformanceMonitor));
    if (
      (this.hardwareCaps.isLowEndDevice || this.hardwareCaps.isMobile) &&
      this.graphicsPreset === 'performance' &&
      this.rendererPrecision !== 'mediump'
    ) {
      this.disposeRendererInstance(this.renderer);
      this.rendererPrecision = 'mediump';
      this.renderer = this.createWebGLRenderer(this.rendererAntialias, 'mediump');
      this.gpuProfiler.attachContext(this.renderer.getContext());
    }

    appResourceManager.configureGraphicsContext({
      graphicsPreset: this.graphicsPreset,
      isMobile: this.hardwareCaps.isMobile,
      isSoftwareGl: this.hardwareCaps.isSoftwareGl,
      isLowEndDevice: this.hardwareCaps.isLowEndDevice,
      thermalTier: 0,
    });

    const bounds = resolveTargetDprBounds(
      {
        graphicsPreset: this.graphicsPreset,
        resolutionScale: this.resolutionScale,
        dynamicResolution: this.dynamicResolutionEnabled,
      },
      this.hardwareCaps,
      this.viewportWidth,
      this.viewportHeight
    );
    this.currentDpr = this.dynamicRes.configure(
      bounds,
      this.targetFps,
      this.dynamicResolutionEnabled,
      true
    );
    this.renderer.setSize(this.viewportWidth, this.viewportHeight);
    this.renderer.setPixelRatio(this.currentDpr);

    this.rebuildEnvironmentMap();
    this.attachRendererDomAndListeners();

    this.hemiLight = new THREE.HemisphereLight(0xffedd5, 0x1e1b4b, 0.72);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    this.dirLight.position.set(28, 42, 32);
    this.dirLight.castShadow = false;
    this.dirLight.shadow.mapSize.width = this.isSoftwareGl ? 1024 : 1536;
    this.dirLight.shadow.mapSize.height = this.isSoftwareGl ? 1024 : 1536;
    this.dirLight.shadow.camera.near = 4;
    this.dirLight.shadow.camera.far = 95;
    this.dirLight.shadow.camera.left = -26;
    this.dirLight.shadow.camera.right = 26;
    this.dirLight.shadow.camera.top = 26;
    this.dirLight.shadow.camera.bottom = -26;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.025;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0x60a5fa, 0.82);
    this.rimLight.position.set(-18, 28, -18);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    this.arenaSpotLight = new THREE.SpotLight(0xffffff, 0, 36, 0.43, 0.22, 0.35);
    this.arenaSpotLight.castShadow = false;
    this.arenaSpotLight.visible = false;
    this.scene.add(this.arenaSpotLight);
    this.scene.add(this.arenaSpotLight.target);

    this.arenaFillSpotLight = new THREE.SpotLight(0xf0f9ff, 0, 25, 0.48, 0.38, 0.35);
    this.arenaFillSpotLight.castShadow = false;
    this.arenaFillSpotLight.visible = false;
    this.scene.add(this.arenaFillSpotLight);
    this.scene.add(this.arenaFillSpotLight.target);

    this.arenaGroup = new THREE.Group();
    this.playersGroup = new THREE.Group();
    this.bombsGroup = new THREE.Group();
    this.flamesGroup = new THREE.Group();
    this.itemsGroup = new THREE.Group();
    this.debrisGroup = new THREE.Group();
    this.lavaHazardsGroup = new THREE.Group();
    this.shockHazardsGroup = new THREE.Group();
    this.laserHazardsGroup = new THREE.Group();
    this.meteorsGroup = new THREE.Group();
    this.volcanoShotsGroup = new THREE.Group();
    this.mountProjectilesGroup = new THREE.Group();
    this.mountEffectsGroup = new THREE.Group();
    this.victoryEffectsGroup = new THREE.Group();
    this.suddenDeathPillarsGroup = new THREE.Group();
    this.defenseTowersGroup = new THREE.Group();
    this.backgroundGroup = new THREE.Group();
    this.backgroundGroup.name = 'backgroundGroup';

    this.contactShadowGeom = new THREE.PlaneGeometry(1.0, 1.0);
    this.contactShadowGeom.rotateX(-Math.PI / 2);
    this.contactShadowTex = createRadialContactShadowTexture();
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.contactShadowsMesh = new THREE.InstancedMesh(
      this.contactShadowGeom,
      this.contactShadowMat,
      MAX_CONTACT_SHADOWS
    );
    this.contactShadowsMesh.name = 'contactShadowsFallback';
    this.contactShadowsMesh.frustumCulled = false;
    this.contactShadowsMesh.renderOrder = 1;
    this.contactShadowsMesh.count = 0;
    this.contactShadowsMesh.visible = false;

    const staticContainers: THREE.Object3D[] = [
      this.backgroundGroup,
      this.arenaGroup,
      this.contactShadowsMesh,
      this.suddenDeathPillarsGroup,
      this.lavaHazardsGroup,
      this.shockHazardsGroup,
      this.laserHazardsGroup,
      this.itemsGroup,
      this.bombsGroup,
      this.meteorsGroup,
      this.volcanoShotsGroup,
      this.mountProjectilesGroup,
      this.mountEffectsGroup,
      this.flamesGroup,
      this.defenseTowersGroup,
      this.playersGroup,
      this.victoryEffectsGroup,
      this.debrisGroup,
    ];
    for (let i = 0; i < staticContainers.length; i++) {
      staticContainers[i].matrixAutoUpdate = false;
      staticContainers[i].updateMatrix();
      this.scene.add(staticContainers[i]);
    }

    this.particles = new ParticleSystem(this.debrisGroup);
    this.particles.setQuality(this.particleQuality);
    this.victorySystem = new VictorySystem(this.victoryEffectsGroup);
    this.entitySync = new EntitySyncSystem({
      itemsGroup: this.itemsGroup,
      bombsGroup: this.bombsGroup,
      flamesGroup: this.flamesGroup,
      lavaHazardsGroup: this.lavaHazardsGroup,
      shockHazardsGroup: this.shockHazardsGroup,
      laserHazardsGroup: this.laserHazardsGroup,
      meteorsGroup: this.meteorsGroup,
      volcanoShotsGroup: this.volcanoShotsGroup,
      mountProjectilesGroup: this.mountProjectilesGroup,
      mountEffectsGroup: this.mountEffectsGroup,
      defenseTowersGroup: this.defenseTowersGroup,
    });
    this.characterAnimator = new CharacterAnimator(this.playersGroup);
    this.storyProps = new StoryPropsController(this.scene);

    this.unregisterTrimmer = sessionCoordinator.registerIdleTrimmer((ratio = 0.25) => {
      this.particles.trimIdlePools(ratio);
      this.entitySync.trimIdlePools(ratio);
      this.characterAnimator.trimIdlePools(ratio);
    });

    window.addEventListener('resize', this.onResize);
  }

  private createWebGLRenderer(
    antialias: boolean,
    precision: 'highp' | 'mediump'
  ): THREE.WebGLRenderer {
    const renderer = new THREE.WebGLRenderer({
      antialias,
      powerPreference: 'high-performance',
      precision,
      stencil: false,
      alpha: false,
    });
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.sortObjects = true;
    renderer.info.autoReset = false;

    const shadowMap = renderer.shadowMap;
    const origShadowRender = shadowMap.render.bind(shadowMap);
    shadowMap.render = (lights, sceneObj, cam) => {
      const callsBefore = renderer.info.render.calls;
      origShadowRender(lights, sceneObj, cam);
      this.frameShadowPassCalls += Math.max(0, renderer.info.render.calls - callsBefore);
    };

    return renderer;
  }

  private disposeRendererInstance(targetRenderer: THREE.WebGLRenderer): void {
    targetRenderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    targetRenderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );
    if (this.container.contains(targetRenderer.domElement)) {
      this.container.removeChild(targetRenderer.domElement);
    }
    targetRenderer.dispose();
    try {
      const gl = targetRenderer.getContext();
      if (gl && !gl.isContextLost()) {
        targetRenderer.forceContextLoss();
      }
    } catch {}
  }

  private attachRendererDomAndListeners(): void {
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.container.appendChild(this.renderer.domElement);
  }

  private rebuildEnvironmentMap(): void {
    this.envMapTexture?.dispose();
    this.envMapTexture = null;
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMapTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    this.scene.environment = this.envMapTexture;
    roomEnv.dispose();
    pmremGenerator.dispose();
  }

  private recreateRenderer(
    desiredAntialias: boolean,
    desiredPrecision: 'highp' | 'mediump',
    skipArenaRebuild = false
  ): void {
    this.postFxPipeline?.dispose();
    this.postFxPipeline = null;
    this.blackHoleLensingPipeline?.dispose();
    this.blackHoleLensingPipeline = null;

    if (this.dirLight.shadow.map) {
      this.dirLight.shadow.map.dispose();
      this.dirLight.shadow.map = null;
    }

    this.envMapTexture?.dispose();
    this.envMapTexture = null;
    this.scene.environment = null;

    this.disposeRendererInstance(this.renderer);

    this.isContextLost = false;
    this.rendererAntialias = desiredAntialias;
    this.rendererPrecision = desiredPrecision;
    this.renderer = this.createWebGLRenderer(desiredAntialias, desiredPrecision);
    this.gpuProfiler.attachContext(this.renderer.getContext());
    this.mountsWarmed = false;
    this.hardwareCaps = detectHardwareCapabilities(this.renderer);
    this.isSoftwareGl = this.hardwareCaps.isSoftwareGl;

    this.renderer.setSize(this.viewportWidth, this.viewportHeight);
    this.renderer.setPixelRatio(this.currentDpr);
    this.rebuildEnvironmentMap();
    this.attachRendererDomAndListeners();

    const cols = this.latestState?.grid[0]?.length || GRID_COLS;
    const rows = this.latestState?.grid.length || GRID_ROWS;
    if (!skipArenaRebuild && this.arenaGroup.children.length > 0 && this.latestState) {
      this.rebuildArena(this.currentTheme, this.latestState);
    } else {
      configureThemeLighting(
        {
          scene: this.scene,
          renderer: this.renderer,
          dirLight: this.dirLight,
          rimLight: this.rimLight,
          ambientLight: this.ambientLight,
          hemiLight: this.hemiLight,
          arenaSpotLight: this.arenaSpotLight,
          arenaFillSpotLight: this.arenaFillSpotLight,
          envMapTexture: this.envMapTexture,
          isSoftwareGl: this.isSoftwareGl,
        },
        this.currentTheme,
        cols,
        rows,
        this.graphicsPreset,
        this.shadowsEnabled,
        this.hardwareCaps.isMobile,
        this.hardwareCaps.isLowEndDevice
      );
    }
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraController.setMode(mode);
  }

  public setCameraTargetPlayerId(playerId: number | null) {
    this.cameraController.setTargetPlayerId(playerId);
  }

  public cycleCameraMode(): CameraMode {
    return this.cameraController.cycleMode();
  }

  public getCameraMode(): CameraMode {
    return this.cameraController.cameraMode;
  }

  public updateCameraPosition() {
    this.cameraController.invalidateOverview();
    this.onResize();
  }

  public onResize = () => {
    if (!this.container) return;
    this.viewportWidth = this.container.clientWidth || window.innerWidth || 1280;
    this.viewportHeight = this.container.clientHeight || window.innerHeight || 720;
    this.aspect = this.viewportWidth / Math.max(1, this.viewportHeight);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();

    const bounds = resolveTargetDprBounds(
      {
        graphicsPreset: this.graphicsPreset,
        resolutionScale: this.resolutionScale,
        dynamicResolution: this.dynamicResolutionEnabled,
      },
      this.hardwareCaps,
      this.viewportWidth,
      this.viewportHeight
    );
    const nextDpr = this.dynamicRes.configure(
      bounds,
      this.targetFps,
      this.dynamicResolutionEnabled,
      false
    );
    this.currentDpr = nextDpr;
    this.renderer.setSize(this.viewportWidth, this.viewportHeight);
    this.renderer.setPixelRatio(nextDpr);
    this.cameraController.invalidateOverview();
    this.blackHoleLensingPipeline?.resize(this.viewportWidth, this.viewportHeight, nextDpr);
    this.postFxPipeline?.setSize(this.viewportWidth, this.viewportHeight, nextDpr);
  };

  private syncArenaShadowsEnabled(useShadows: boolean): void {
    this.arenaGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh || (child as THREE.InstancedMesh).isInstancedMesh) {
        const obj = child as THREE.Mesh;
        const mat = obj.material as THREE.Material | undefined;
        const isOutline = obj.userData?.isOutline || (mat && mat.side === THREE.BackSide);
        if (isOutline) return;
        if (obj === this.hardPillarsMesh || obj === this.softBlocksMesh) {
          obj.castShadow = useShadows;
          obj.receiveShadow = useShadows;
        } else if (obj.name.startsWith('curb') || obj.name.startsWith('cornerPylon')) {
          obj.castShadow = useShadows;
          obj.receiveShadow = useShadows;
        } else {
          obj.receiveShadow = useShadows;
        }
      }
    });

    for (const entry of this.suddenDeathPillarMeshes.values()) {
      entry.pillar.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material as THREE.Material | undefined;
          const isOutline = child.userData?.isOutline || (mat && mat.side === THREE.BackSide);
          if (!isOutline) {
            child.castShadow = useShadows;
            child.receiveShadow = useShadows;
          }
        }
      });
    }
    this.refreshStaticShadowCasterCount();
  }

  private refreshStaticShadowCasterCount(): void {
    let count = 0;
    const countCast = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if ((m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) && m.castShadow) {
          count++;
        }
      });
    };
    countCast(this.arenaGroup);
    countCast(this.backgroundGroup);
    this.staticShadowCastersCount = count;
  }

  public applyGraphicsSettings(settings: GameSettings) {
    if (!settings) return;

    const resolved = resolveGraphicsFromSettings(settings);
    const prevPreset = this.graphicsPreset;
    const prevScale = this.resolutionScale;

    this.graphicsPreset = resolved.preset;
    this.antiAliasingMode = resolved.aa;
    this.particleQuality = resolved.particles;
    this.targetFps = resolved.targetFps;
    this.dynamicResolutionEnabled = resolved.dynamicResolution;
    this.resolutionScale = resolved.resolutionScale;
    this.shadowsEnabled = resolved.shadowsEnabled;
    this.postProcessingQuality = resolved.postProcessingQuality;
    this.cameraController.setStoryAutoFitArenaCamera(
      settings.storyAutoFitArenaCamera !== false
    );

    this.particles.setQuality(this.particleQuality);

    const bounds = resolveTargetDprBounds(
      {
        graphicsPreset: this.graphicsPreset,
        resolutionScale: this.resolutionScale,
        dynamicResolution: this.dynamicResolutionEnabled,
      },
      this.hardwareCaps,
      this.viewportWidth,
      this.viewportHeight
    );
    const shouldResetDynamicScale =
      !this.dynamicResolutionEnabled ||
      prevPreset !== this.graphicsPreset ||
      Math.abs(prevScale - this.resolutionScale) >= 0.01;

    const nextDpr = this.dynamicRes.configure(
      bounds,
      this.targetFps,
      this.dynamicResolutionEnabled,
      shouldResetDynamicScale
    );
    if (shouldResetDynamicScale) {
      this.adaptiveThermalTier = 0;
      this.adaptiveThermalState = 'optimal';
      this.bgUpdateStride = 1;
      this.particleDensityScale = 1.0;
      this.thermalShadowThrottle = false;
      this.thermalPostFxThrottle = false;
      this.bgAccumDt = 0;
      this.particles.setDensityScale(1.0);
    }

    appResourceManager.configureGraphicsContext({
      graphicsPreset: this.graphicsPreset,
      isMobile: this.hardwareCaps.isMobile,
      isSoftwareGl: this.hardwareCaps.isSoftwareGl,
      isLowEndDevice: this.hardwareCaps.isLowEndDevice,
      thermalTier: this.adaptiveThermalTier,
      activeTheme: this.currentTheme,
    });

    this.gpuProfiler.setEnabled(Boolean(settings.showPerformanceMonitor));

    const desiredMsaa = this.antiAliasingMode === 'msaa_ultra' && !this.isSoftwareGl;
    const desiredPrecision: 'highp' | 'mediump' =
      (this.hardwareCaps.isLowEndDevice || this.hardwareCaps.isMobile) &&
      this.graphicsPreset === 'performance'
        ? 'mediump'
        : 'highp';

    if (Math.abs(nextDpr - this.currentDpr) >= 0.02) {
      this.currentDpr = nextDpr;
      this.renderer.setPixelRatio(nextDpr);
    }

    if (desiredMsaa !== this.rendererAntialias || desiredPrecision !== this.rendererPrecision) {
      this.recreateRenderer(desiredMsaa, desiredPrecision);
    }

    const allowLowEndPostFx =
      !this.hardwareCaps.isLowEndDevice ||
      this.graphicsPreset === 'ultra' ||
      this.graphicsPreset === 'custom';
    const effectiveFxaa =
      this.antiAliasingMode === 'fxaa' && !this.isSoftwareGl && allowLowEndPostFx;
    const desiredSamples = this.getDesiredLensingMsaa();

    if (this.postProcessingQuality === 'off') {
      this.blackHoleLensingPipeline?.dispose();
      this.blackHoleLensingPipeline = null;
    } else if (this.blackHoleLensingPipeline) {
      if (this.blackHoleLensingPipeline.getMsaaSamples() !== desiredSamples) {
        this.blackHoleLensingPipeline.dispose();
        this.blackHoleLensingPipeline = null;
      } else {
        this.blackHoleLensingPipeline.setFxaaEnabled(effectiveFxaa);
        this.blackHoleLensingPipeline.setQuality(this.postProcessingQuality);
        this.blackHoleLensingPipeline.resize(
          this.viewportWidth,
          this.viewportHeight,
          this.currentDpr
        );
      }
    }

    if (!effectiveFxaa) {
      this.postFxPipeline?.dispose();
      this.postFxPipeline = null;
    } else if (this.postFxPipeline) {
      this.postFxPipeline.setSize(this.viewportWidth, this.viewportHeight, this.currentDpr);
    }

    const useArenaShadows = this.shadowsEnabled && isArenaShadowTheme(this.currentTheme);
    applyThemeShadowSettings(
      this.currentTheme,
      this.renderer,
      this.dirLight,
      this.graphicsPreset,
      this.isSoftwareGl,
      this.shadowsEnabled,
      this.hardwareCaps.isMobile,
      this.hardwareCaps.isLowEndDevice
    );
    this.syncArenaShadowsEnabled(useArenaShadows);
  }

  private getDesiredLensingMsaa(): number {
    if (this.isSoftwareGl || this.antiAliasingMode !== 'msaa_ultra') return 0;
    if (this.graphicsPreset === 'ultra') return 4;
    if (this.graphicsPreset === 'custom') return 2;
    return 0;
  }

  private isRendererUsable(): boolean {
    if (this.isDisposed || this.isContextLost) return false;
    try {
      const gl = this.renderer.getContext();
      return !!gl && !gl.isContextLost();
    } catch {
      return false;
    }
  }

  private ensureLiveWebGLContext(skipArenaRebuild = false): void {
    if (this.isDisposed) return;
    let lost = this.isContextLost;
    if (!lost) {
      try {
        const gl = this.renderer.getContext();
        lost = !gl || gl.isContextLost();
      } catch {
        lost = true;
      }
    }
    if (lost) {
      this.recreateRenderer(this.rendererAntialias, this.rendererPrecision, skipArenaRebuild);
    }
  }

  public rebuildArena(theme: ArenaTheme, state: GameState) {
    if (this.isDisposed) return;
    this.arenaBuildGeneration++;
    this.ensureLiveWebGLContext(true);
    this.setupArenaCore(theme, state, null);
  }

  public async rebuildArenaAsync(theme: ArenaTheme, state: GameState): Promise<void> {
    if (this.isDisposed) return;
    const buildGen = ++this.arenaBuildGeneration;
    const cols = state.grid[0]?.length || GRID_COLS;
    const rows = state.grid.length || GRID_ROWS;
    const prebuiltBg = await createArenaBackgroundAsync(
      theme,
      cols,
      rows,
      {
        graphicsPreset: this.graphicsPreset,
        shadowsEnabled: this.shadowsEnabled,
        isMobile: this.hardwareCaps.isMobile,
        isDeathmatch: Boolean(state.deathmatch),
        isStoryOpenWorld: Boolean(state.story && !state.story.isShipInterior),
        isStoryInterior: Boolean(state.story?.isShipInterior),
      },
      () => this.isDisposed || buildGen !== this.arenaBuildGeneration
    );
    if (this.isDisposed || buildGen !== this.arenaBuildGeneration) {
      prebuiltBg.dispose();
      return;
    }
    this.ensureLiveWebGLContext(true);
    await this.setupArenaCoreAsync(theme, state, prebuiltBg, buildGen);
  }

  private setupArenaCore(
    theme: ArenaTheme,
    state: GameState,
    prebuiltBg: ArenaBackgroundController | null
  ): void {
    const { sdWarmGroup, charWarmup, entityWarmup, mountWarmGroup } = this.prepareArenaGraph(
      theme,
      state,
      prebuiltBg
    );
    if (!this.isSoftwareGl && this.isRendererUsable()) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch (err) {
        console.warn('SceneManager: shader precompile warning:', err);
      }
    }
    this.finalizeArenaWarmup(sdWarmGroup, charWarmup, entityWarmup, theme, mountWarmGroup);
  }

  private async setupArenaCoreAsync(
    theme: ArenaTheme,
    state: GameState,
    prebuiltBg: ArenaBackgroundController | null,
    buildGen: number
  ): Promise<void> {
    const { sdWarmGroup, charWarmup, entityWarmup, mountWarmGroup } = this.prepareArenaGraph(
      theme,
      state,
      prebuiltBg
    );
    const activeRenderer = this.renderer;
    if (!this.isSoftwareGl && this.isRendererUsable()) {
      const rendererAny = activeRenderer as THREE.WebGLRenderer & {
        compileAsync?: (scene: THREE.Object3D, camera: THREE.Camera) => Promise<THREE.Object3D>;
      };
      if (typeof rendererAny.compileAsync === 'function') {
        try {
          await new Promise<void>((resolve, reject) => {
            let settled = false;
            let watchdogId = 0;
            let timeoutId = 0;
            const finish = (err?: unknown) => {
              if (settled) return;
              settled = true;
              if (watchdogId) clearInterval(watchdogId);
              if (timeoutId) clearTimeout(timeoutId);
              if (err !== undefined) reject(err);
              else resolve();
            };
            timeoutId = window.setTimeout(() => finish(), 1500);
            watchdogId = window.setInterval(() => {
              if (
                this.isDisposed ||
                buildGen !== this.arenaBuildGeneration ||
                this.renderer !== activeRenderer ||
                !this.isRendererUsable()
              ) {
                finish();
              }
            }, 50);
            rendererAny.compileAsync!(this.scene, this.camera).then(
              () => finish(),
              (err) => finish(err)
            );
          });
        } catch {
          if (
            !this.isDisposed &&
            buildGen === this.arenaBuildGeneration &&
            this.renderer === activeRenderer &&
            this.isRendererUsable()
          ) {
            try {
              this.renderer.compile(this.scene, this.camera);
            } catch {}
          }
        }
      } else {
        try {
          this.renderer.compile(this.scene, this.camera);
        } catch {}
      }
    }
    if (this.isDisposed || buildGen !== this.arenaBuildGeneration) {
      this.suddenDeathPillarsGroup.remove(sdWarmGroup);
      if (mountWarmGroup) {
        while (mountWarmGroup.children.length > 0) {
          mountWarmGroup.remove(mountWarmGroup.children[0]);
        }
        this.scene.remove(mountWarmGroup);
      }
      return;
    }
    this.finalizeArenaWarmup(sdWarmGroup, charWarmup, entityWarmup, theme, mountWarmGroup);
  }

  private prepareArenaGraph(
    theme: ArenaTheme,
    state: GameState,
    prebuiltBg: ArenaBackgroundController | null
  ) {
    this.currentTheme = theme;
    this.latestState = state;
    this.cameraController.invalidateOverview();
    appResourceManager.configureGraphicsContext({ activeTheme: theme });

    this.backgroundController?.dispose();
    while (this.backgroundGroup.children.length > 0) {
      this.backgroundGroup.remove(this.backgroundGroup.children[0]);
    }
    if (theme !== 'space_station' && this.blackHoleLensingPipeline) {
      this.blackHoleLensingPipeline.dispose();
      this.blackHoleLensingPipeline = null;
    }
    const cols = state.grid[0]?.length || GRID_COLS;
    const rows = state.grid.length || GRID_ROWS;
    this.backgroundController =
      prebuiltBg ||
      createArenaBackground(theme, cols, rows, {
        graphicsPreset: this.graphicsPreset,
        shadowsEnabled: this.shadowsEnabled,
        isMobile: this.hardwareCaps.isMobile,
        isDeathmatch: Boolean(state.deathmatch),
        isStoryOpenWorld: Boolean(state.story && !state.story.isShipInterior),
        isStoryInterior: Boolean(state.story?.isShipInterior),
      });
    this.backgroundGroup.add(this.backgroundController.group);
    this.backgroundGroup.matrixAutoUpdate = false;
    this.backgroundGroup.updateMatrix();
    this.backgroundGroup.updateMatrixWorld(true);

    this.backgroundCullTargets = [];
    const maxSpanX = cols + 40;
    const maxSpanZ = rows + 40;
    this.backgroundController.group.traverse((child) => {
      if (
        (child as THREE.Points).isPoints ||
        (child as THREE.Line).isLine ||
        (child as THREE.Sprite).isSprite
      ) {
        return;
      }
      if (!((child as THREE.Mesh).isMesh || (child as THREE.InstancedMesh).isInstancedMesh)) {
        return;
      }
      if (!child.visible) return;

      let hasDynamicAncestor = child.matrixAutoUpdate;
      let p = child.parent;
      while (!hasDynamicAncestor && p && p !== this.backgroundController!.group) {
        if (p.matrixAutoUpdate) hasDynamicAncestor = true;
        p = p.parent;
      }
      if (hasDynamicAncestor) return;

      this.tempCullBox.setFromObject(child);
      if (this.tempCullBox.isEmpty()) return;
      const sx = this.tempCullBox.max.x - this.tempCullBox.min.x;
      const sz = this.tempCullBox.max.z - this.tempCullBox.min.z;
      if (sx > maxSpanX || sz > maxSpanZ) return;

      this.tempCullBox.expandByScalar(0.08);
      this.backgroundCullTargets.push({
        obj: child,
        isStatic: true,
        minX: this.tempCullBox.min.x,
        minY: this.tempCullBox.min.y,
        minZ: this.tempCullBox.min.z,
        maxX: this.tempCullBox.max.x,
        maxY: this.tempCullBox.max.y,
        maxZ: this.tempCullBox.max.z,
      });
    });

    while (this.arenaGroup.children.length > 0) {
      this.arenaGroup.remove(this.arenaGroup.children[0]);
    }
    for (let i = 0; i < this.arenaDisposables.length; i++) {
      this.arenaDisposables[i].dispose();
    }
    this.arenaDisposables.length = 0;
    this.activeConveyorTextures.length = 0;

    if (this.hardPillarsMesh) {
      this.hardPillarsMesh.dispose();
      this.hardPillarsMesh = null;
    }
    if (this.hardPillarsOutlineMesh) {
      this.hardPillarsOutlineMesh.dispose();
      this.hardPillarsOutlineMesh = null;
    }
    if (this.softBlocksMesh) {
      this.softBlocksMesh.dispose();
      this.softBlocksMesh = null;
    }
    if (this.softBlocksOutlineMesh) {
      this.softBlocksOutlineMesh.dispose();
      this.softBlocksOutlineMesh = null;
    }
    if (this.storyDestructibles) {
      this.storyDestructibles.dispose();
      this.storyDestructibles = null;
    }
    this.softBlockIndexMap.clear();
    this.softBlockKeys = [];
    this.softBlockLayoutVersion++;
    this.occlusionCuller.invalidateStaticCache();
    this.hasStaticBgHiddenCache = false;
    this.cachedStaticBgHidden.length = 0;
    this.lastSdIndex = -1;
    this.staticArenaOccluders = [];

    while (this.suddenDeathPillarsGroup.children.length > 0) {
      this.suddenDeathPillarsGroup.remove(this.suddenDeathPillarsGroup.children[0]);
    }
    this.suddenDeathPillarMeshes.clear();

    this.characterAnimator.resetForRebuild();
    this.entitySync.resetForRebuild();
    this.storyProps.resetForRebuild();
    this.particles.resetForRebuild();
    this.victorySystem.clearVictoryEffects();

    configureThemeLighting(
      {
        scene: this.scene,
        renderer: this.renderer,
        dirLight: this.dirLight,
        rimLight: this.rimLight,
        ambientLight: this.ambientLight,
        hemiLight: this.hemiLight,
        arenaSpotLight: this.arenaSpotLight,
        arenaFillSpotLight: this.arenaFillSpotLight,
        envMapTexture: this.envMapTexture,
        isSoftwareGl: this.isSoftwareGl,
      },
      theme,
      cols,
      rows,
      this.graphicsPreset,
      this.shadowsEnabled,
      this.hardwareCaps.isMobile,
      this.hardwareCaps.isLowEndDevice
    );

    const built = buildArenaMeshes({
      theme,
      state,
      cols,
      rows,
      arenaGroup: this.arenaGroup,
      backgroundController: this.backgroundController,
      arenaDisposables: this.arenaDisposables,
      activeConveyorTextures: this.activeConveyorTextures,
      softBlockIndexMap: this.softBlockIndexMap,
      softBlockKeys: this.softBlockKeys,
      staticArenaOccluders: this.staticArenaOccluders,
      shadowsEnabled: this.shadowsEnabled,
    });
    this.hardPillarsMesh = built.hardPillarsMesh;
    this.hardPillarsOutlineMesh = built.hardPillarsOutlineMesh;
    this.softBlocksMesh = built.softBlocksMesh;
    this.softBlocksOutlineMesh = built.softBlocksOutlineMesh;
    this.storyDestructibles = built.storyDestructibles;

    const arenaMidX = (cols - 1) / 2;
    const arenaMidZ = (rows - 1) / 2;
    const warmedChars = new Set<string>();
    for (let i = 0; i < state.players.length; i++) {
      const ch = state.players[i].character;
      if (!warmedChars.has(ch)) {
        warmedChars.add(ch);
        preWarmCharacterVisorTextures(ch, this.renderer);
      }
    }
    this.renderer.initTexture(getRoboticEggTexture());
    this.renderer.initTexture(getMountArmorNormalTex());
    this.renderer.initTexture(getMountArmorRoughnessTex());
    this.renderer.initTexture(getMountTreadTex());
    this.renderer.initTexture(getMountDrillTex());
    this.renderer.initTexture(getCrystalNormalTex());

    const dynamicEntityShadows =
      this.shadowsEnabled &&
      this.graphicsPreset !== 'balanced' &&
      this.graphicsPreset !== 'performance';
    const charWarmup = this.characterAnimator.preWarm(
      state,
      theme,
      arenaMidX,
      arenaMidZ,
      dynamicEntityShadows
    );
    const entityWarmup = this.entitySync.preWarmPrimaryShaders(state, arenaMidX, arenaMidZ);
    this.particles.preWarm(arenaMidX, arenaMidZ);

    let mountWarmGroup: THREE.Group | null = null;
    if (!this.mountsWarmed) {
      const mountTemplates = preWarmAllMountTemplates();
      mountWarmGroup = new THREE.Group();
      mountWarmGroup.position.set(arenaMidX, -50, arenaMidZ);
      for (let i = 0; i < mountTemplates.length; i++) {
        mountWarmGroup.add(mountTemplates[i]);
      }
      this.scene.add(mountWarmGroup);
    }

    const sdWarmGroup = new THREE.Group();
    sdWarmGroup.position.set(arenaMidX, -50, arenaMidZ);
    const sdPillarMesh = new THREE.Mesh(
      getHighDefPillarGeometry(),
      getSharedPillarMaterials(theme).mat
    );
    const useSdShadow = this.shadowsEnabled && isArenaShadowTheme(theme);
    sdPillarMesh.castShadow = useSdShadow;
    sdPillarMesh.receiveShadow = useSdShadow;
    sdWarmGroup.add(sdPillarMesh);
    if (
      theme !== 'ice_castle' &&
      theme !== 'haunted_graveyard' &&
      theme !== 'candy_park'
    ) {
      sdWarmGroup.add(
        new THREE.Mesh(getHighDefPillarOutlineGeometry(), getOutlineMaterial(0x05050b))
      );
    }
    const sdWarnMesh = new THREE.Mesh(this.suddenDeathWarningGeom, this.suddenDeathWarningMat);
    sdWarmGroup.add(sdWarnMesh);
    this.suddenDeathPillarsGroup.add(sdWarmGroup);
    return { sdWarmGroup, charWarmup, entityWarmup, mountWarmGroup };
  }

  private finalizeArenaWarmup(
    sdWarmGroup: THREE.Group,
    charWarmup: ReturnType<CharacterAnimator['preWarm']>,
    entityWarmup: ReturnType<EntitySyncSystem['preWarmPrimaryShaders']>,
    theme: ArenaTheme,
    mountWarmGroup?: THREE.Group | null
  ): void {
    this.suddenDeathPillarsGroup.remove(sdWarmGroup);
    if (mountWarmGroup) {
      while (mountWarmGroup.children.length > 0) {
        mountWarmGroup.remove(mountWarmGroup.children[0]);
      }
      this.scene.remove(mountWarmGroup);
      this.mountsWarmed = true;
    }
    this.particles.finishPreWarm();
    this.characterAnimator.finishPreWarm(charWarmup);
    this.entitySync.finishWarmup(entityWarmup);
    this.refreshStaticShadowCasterCount();
    appResourceManager.enforceCacheBudgets(
      theme,
      this.latestState?.players.map((p) => p.character) || []
    );
  }

  public releaseInactiveMatchResources(): void {
    this.backgroundController?.dispose();
    this.backgroundController = null;
    while (this.backgroundGroup.children.length > 0) {
      this.backgroundGroup.remove(this.backgroundGroup.children[0]);
    }
    this.blackHoleLensingPipeline?.dispose();
    this.blackHoleLensingPipeline = null;
    this.postFxPipeline?.dispose();
    this.postFxPipeline = null;
    this.particles.trimIdlePools(0.15);
    this.entitySync.trimIdlePools(0.15);
    this.characterAnimator.trimIdlePools(0.15);
  }

  private removeSoftBlockInstance(key: number): boolean {
    if (!this.softBlocksMesh) return false;
    const idx = this.softBlockIndexMap.get(key);
    if (idx === undefined) return false;

    const lastIdx = this.softBlocksMesh.count - 1;
    if (idx !== lastIdx && lastIdx >= 0) {
      this.softBlocksMesh.getMatrixAt(lastIdx, this.tempSwapMatrix);
      this.softBlocksMesh.setMatrixAt(idx, this.tempSwapMatrix);
      if (this.softBlocksOutlineMesh) {
        this.softBlocksOutlineMesh.setMatrixAt(idx, this.tempSwapMatrix);
      }
      const movedKey = this.softBlockKeys[lastIdx];
      this.softBlockKeys[idx] = movedKey;
      this.softBlockIndexMap.set(movedKey, idx);
    }

    this.softBlockKeys.pop();
    this.softBlockIndexMap.delete(key);
    this.softBlocksMesh.count = Math.max(0, lastIdx);
    if (this.softBlocksOutlineMesh) {
      this.softBlocksOutlineMesh.count = Math.max(0, lastIdx);
    }
    this.softBlockLayoutVersion++;
    return true;
  }

  private updateContactShadowsFallback(state: GameState): void {
    const usingDynamicEntityShadows =
      this.renderer.shadowMap.enabled && this.renderer.shadowMap.autoUpdate;
    if (usingDynamicEntityShadows) {
      if (this.contactShadowsMesh.visible) {
        this.contactShadowsMesh.count = 0;
        this.contactShadowsMesh.visible = false;
      }
      return;
    }

    let idx = 0;
    const dummy = this.contactDummy;

    for (let i = 0; i < state.players.length && idx < MAX_CONTACT_SHADOWS; i++) {
      const p = state.players[i];
      if (!p.isAlive) continue;

      let elev = 0;
      if (p.isElevatedOnBlock) elev += 0.85;
      if (p.mount) elev += 0.28;
      if (p.isHopping && p.hopperJumpTimer !== undefined) {
        const dur = p.hopperDuration || 2.0;
        const t = Math.max(0, Math.min(1, p.hopperJumpTimer / dur));
        if (t > 0.35) {
          const arcT = (t - 0.35) / 0.65;
          elev += Math.sin(arcT * Math.PI) * 2.2;
        }
      }

      const baseScale = p.mount ? 0.96 : 0.72;
      const heightShrink = Math.max(0.45, 1.0 - elev * 0.14);
      const s = baseScale * heightShrink;
      dummy.position.set(p.x, 0.019, p.y);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();
      this.contactShadowsMesh.setMatrixAt(idx++, dummy.matrix);
    }

    for (let i = 0; i < state.bombs.length && idx < MAX_CONTACT_SHADOWS; i++) {
      const b = state.bombs[i];
      if (b.isHeld) continue;
      const flyH = b.isFlying ? b.flyHeight || 0.35 : 0;
      const s = 0.62 * Math.max(0.5, 1.0 - flyH * 0.12);
      dummy.position.set(b.x, 0.016, b.y);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();
      this.contactShadowsMesh.setMatrixAt(idx++, dummy.matrix);
    }

    this.contactShadowsMesh.count = idx;
    this.contactShadowsMesh.visible = idx > 0;
    if (idx > 0) {
      this.contactShadowsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public recordSimulationDuration(ms: number): void {
    this.simTimeMs = this.simTimeMs * 0.85 + Math.max(0, ms) * 0.15;
  }

  public recordAiDuration(ms: number): void {
    this.aiTimeMs = this.aiTimeMs * 0.85 + Math.max(0, ms) * 0.15;
  }

  private countVisibleShadowCasters(): number {
    if (!this.renderer.shadowMap.enabled) return 0;
    let dynamicCount = this.suddenDeathPillarMeshes.size;
    if (this.latestState) {
      for (let i = 0; i < this.latestState.players.length; i++) {
        if (this.latestState.players[i].isAlive) dynamicCount++;
      }
      dynamicCount += this.latestState.bombs.length;
    }
    return this.staticShadowCastersCount + dynamicCount;
  }

  public getPerformanceSnapshot(): PerformanceMetricsSnapshot {
    const navMem =
      typeof performance !== 'undefined'
        ? (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory
        : undefined;
    const jsHeapMb =
      navMem && typeof navMem.usedJSHeapSize === 'number'
        ? Math.round((navMem.usedJSHeapSize / (1024 * 1024)) * 10) / 10
        : null;

    const particleStats = this.particles.getPoolStats();
    const entityStats = this.entitySync.getDiagnostics();
    const animStats = this.characterAnimator.getDiagnostics();
    const viewerStats = sessionCoordinator.getViewerStats();
    const texMem = appResourceManager.getTextureMemoryStats();
    const gpuStats = this.gpuProfiler.getStats();

    const glCtx = this.renderer.getContext();
    const nativeAa = Boolean(glCtx?.getContextAttributes()?.antialias);
    let effectiveAntiAliasing: PerformanceMetricsSnapshot['effectiveAntiAliasing'] = 'off';
    if (this.lastPipelineMode === 'blackhole') {
      if (this.lastEffectiveMsaaFbo && this.lastEffectiveFxaa) {
        effectiveAntiAliasing = 'msaa+fxaa';
      } else if (this.lastEffectiveMsaaFbo) {
        effectiveAntiAliasing = 'msaa_fbo';
      } else if (this.lastEffectiveFxaa) {
        effectiveAntiAliasing = 'fxaa';
      } else {
        effectiveAntiAliasing = 'off';
      }
    } else if (this.lastPipelineMode === 'postfx') {
      effectiveAntiAliasing = this.lastEffectiveFxaa ? 'fxaa' : 'off';
    } else {
      effectiveAntiAliasing = nativeAa ? 'msaa_native' : 'off';
    }

    const effectiveShadows = this.renderer.shadowMap.enabled;
    let shadowReason: PerformanceMetricsSnapshot['shadowReason'] = 'active';
    if (!effectiveShadows) {
      if (!isArenaShadowTheme(this.currentTheme)) {
        shadowReason = 'theme_disabled';
      } else if (this.thermalShadowThrottle) {
        shadowReason = 'thermal_throttled';
      } else if (this.graphicsPreset === 'performance') {
        shadowReason = 'preset_off';
      } else {
        shadowReason = 'user_off';
      }
    }

    const renderWidth = Math.max(1, Math.round(this.viewportWidth * this.currentDpr));
    const renderHeight = Math.max(1, Math.round(this.viewportHeight * this.currentDpr));
    const drawCalls = this.renderer.info.render.calls;
    const triangles = this.renderer.info.render.triangles;
    const budgetMs = 1000 / Math.max(30, this.targetFps);

    let bottleneckHint: PerformanceMetricsSnapshot['bottleneckHint'] = 'balanced';
    if (this.adaptiveThermalTier >= 3) {
      bottleneckHint = 'thermal_throttle';
    } else if (this.smoothedFrameMs > budgetMs * 1.15) {
      if (drawCalls > 180 && this.cpuRenderPrepMs > budgetMs * 0.45) {
        bottleneckHint = 'cpu_draw_calls';
      } else if (renderWidth * renderHeight > 1920 * 1080 || (gpuStats.gpuTimeMs !== null && gpuStats.gpuTimeMs > budgetMs * 0.85)) {
        bottleneckHint = 'gpu_fillrate';
      } else if (triangles > 300_000 || this.shadowPassCalls > 40) {
        bottleneckHint = 'gpu_shaders_tris';
      }
    }

    return {
      fps: Math.round(this.smoothedFps),
      avgFps: Math.round(this.avgFps),
      frameTimeMs: Math.round(this.smoothedFrameMs * 10) / 10,
      frameJitterMs: this.latestFrameJitterMs,
      simTimeMs: Math.round(this.simTimeMs * 100) / 100,
      aiTimeMs: Math.round(this.aiTimeMs * 100) / 100,
      entitySyncTimeMs: Math.round(this.entitySyncTimeMs * 100) / 100,
      animTimeMs: Math.round(this.animTimeMs * 100) / 100,
      particlesTimeMs: Math.round(this.particlesTimeMs * 100) / 100,
      renderTimeMs: Math.round(this.renderTimeMs * 10) / 10,
      cpuRenderPrepMs: Math.round(this.cpuRenderPrepMs * 10) / 10,
      gpuTimeMs: gpuStats.gpuTimeMs,
      gpuTimingSupported: gpuStats.gpuTimingSupported,
      gpuTimingStatus: gpuStats.gpuTimingStatus,
      drawCalls,
      renderPasses: this.renderPasses,
      shadowPassCalls: this.shadowPassCalls,
      mainPassCalls: this.mainPassCalls,
      maskPassCalls: this.maskPassCalls,
      postFxPassCalls: this.postFxPassCalls,
      auxPassCalls: this.auxPassCalls,
      shadowCastersCount: this.countVisibleShadowCasters(),
      triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      shaderPrograms: this.renderer.info.programs?.length ?? 0,
      activeParticles: particleStats.activeParticles,
      pooledParticles: particleStats.pooledParticles,
      activeEntities: entityStats.activeEntities + animStats.activeEntities,
      pooledEntities: entityStats.pooledEntities + animStats.pooledEntities,
      hudUpdatesPerSec: sessionCoordinator.getHudUpdatesPerSec(),
      auxRenderers: viewerStats.totalViewers,
      auxActiveLoops: viewerStats.activeLoops,
      audioActiveVoices: sessionCoordinator.getActiveAudioVoiceCount(),
      effectiveDpr: this.currentDpr,
      dynamicScale: Math.round(this.dynamicRes.getScaleFactor() * 100) / 100,
      targetMaxDpr: this.dynamicRes.getBounds().maxDpr,
      renderWidth,
      renderHeight,
      thermalTier: this.adaptiveThermalTier,
      thermalState: this.adaptiveThermalState,
      bgUpdateStride: this.bgUpdateStride,
      particleDensityScale: this.particleDensityScale,
      cachedTexturesCount: texMem.count,
      cachedMemoryMb: texMem.totalMb,
      antiAliasing: this.antiAliasingMode,
      effectiveAntiAliasing,
      preset: this.graphicsPreset,
      configuredShadows: this.shadowsEnabled,
      shadowsEnabled: effectiveShadows,
      shadowReason,
      postProcessingQuality: this.postProcessingQuality,
      bottleneckHint,
      rendererMode: this.isSoftwareGl ? 'software' : 'webgl2',
      jsHeapMb,
    };
  }

  public sync(state: GameState, deltaTime: number) {
    this.latestState = state;
    if (this.isContextLost) return;

    const syncStart = performance.now();
    const time = syncStart * 0.001;

    if (deltaTime > 0.002 && deltaTime < 0.2) {
      const instMs = deltaTime * 1000;
      const instFps = 1 / deltaTime;
      this.smoothedFrameMs = this.smoothedFrameMs * 0.85 + instMs * 0.15;
      this.smoothedFps = this.smoothedFps * 0.82 + instFps * 0.18;
      this.avgFps = this.avgFps * 0.96 + instFps * 0.04;
    }

    this.bgAccumDt += deltaTime;
    this.bgFrameCounter++;
    if (this.backgroundController && this.bgFrameCounter % this.bgUpdateStride === 0) {
      this.backgroundController.update(this.bgAccumDt, time, state, this.camera);
      this.bgAccumDt = 0;
    }

    if (this.activeConveyorTextures.length > 0) {
      updateConveyorBeltScroll(this.activeConveyorTextures, deltaTime);
    }

    this.cameraController.update(state, this.camera, this.dirLight, this.aspect, deltaTime);

    const isRoundFinished =
      state.roundState === 'round_over' || state.roundState === 'match_over';
    if (!isRoundFinished && this.victorySystem.hasActiveEffects()) {
      this.victorySystem.clearVictoryEffects();
    }

    let shadowNeedsRefresh = false;

    if (state.destroyedBlocks.length > 0 && (this.softBlocksMesh || this.storyDestructibles)) {
      let needsUpdate = false;
      for (let i = 0; i < state.destroyedBlocks.length; i++) {
        const d = state.destroyedBlocks[i];
        const key = d.y * 256 + d.x;
        if (this.storyDestructibles) {
          if (this.storyDestructibles.removeAtKey(key)) {
            const idx = this.softBlockIndexMap.get(key);
            if (idx !== undefined) {
              const lastIdx = this.softBlockKeys.length - 1;
              if (idx < lastIdx) {
                const movedKey = this.softBlockKeys[lastIdx];
                this.softBlockKeys[idx] = movedKey;
                this.softBlockIndexMap.set(movedKey, idx);
              }
              this.softBlockKeys.pop();
              this.softBlockIndexMap.delete(key);
            }
            this.particles.spawnBlockDebris(d.x, d.y, this.currentTheme);
            needsUpdate = true;
          }
        } else if (this.removeSoftBlockInstance(key)) {
          this.particles.spawnBlockDebris(d.x, d.y, this.currentTheme);
          needsUpdate = true;
        }
      }
      if (needsUpdate) {
        if (this.softBlocksMesh) {
          this.softBlocksMesh.instanceMatrix.needsUpdate = true;
        }
        if (this.softBlocksOutlineMesh) {
          this.softBlocksOutlineMesh.instanceMatrix.needsUpdate = true;
        }
        this.softBlockLayoutVersion++;
        shadowNeedsRefresh = true;
      }
    }

    if (state.suddenDeathActive && this.softBlocksMesh) {
      const currentSdIdx = state.suddenDeathIndex ?? 0;
      if (currentSdIdx !== this.lastSdIndex) {
        this.lastSdIndex = currentSdIdx;
        let needsUpdate = false;
        for (let i = this.softBlockKeys.length - 1; i >= 0; i--) {
          const key = this.softBlockKeys[i];
          const x = key & 255;
          const y = key >> 8;
          const cell = state.grid[y]?.[x];
          if (cell && cell.type !== 'soft_block') {
            if (this.removeSoftBlockInstance(key)) {
              this.particles.spawnBlockDebris(x, y, this.currentTheme);
              needsUpdate = true;
            }
          }
        }
        if (needsUpdate) {
          this.softBlocksMesh.instanceMatrix.needsUpdate = true;
          if (this.softBlocksOutlineMesh) {
            this.softBlocksOutlineMesh.instanceMatrix.needsUpdate = true;
          }
          shadowNeedsRefresh = true;
        }
      }
    }

    if (state.fallingPillars && state.fallingPillars.length > 0) {
      const pillarGeom = getHighDefPillarGeometry();
      const pillarMats = getSharedPillarMaterials(this.currentTheme);
      const pillarOutlineGeom = getHighDefPillarOutlineGeometry();
      const outlineMat = getOutlineMaterial(0x05050b);
      const useShadow = this.shadowsEnabled && isArenaShadowTheme(this.currentTheme);
      const skipOutline =
        this.currentTheme === 'ice_castle' ||
        this.currentTheme === 'haunted_graveyard' ||
        this.currentTheme === 'candy_park';

      for (let i = 0; i < state.fallingPillars.length; i++) {
        const fp = state.fallingPillars[i];
        let entry = this.suddenDeathPillarMeshes.get(fp.id);
        if (!entry) {
          const group = new THREE.Group();
          group.position.set(fp.x, 0, fp.y);

          const pillarGroup = new THREE.Group();
          const mesh = new THREE.Mesh(pillarGeom, pillarMats.mat);
          mesh.castShadow = useShadow;
          mesh.receiveShadow = useShadow;
          pillarGroup.add(mesh);

          if (!skipOutline) {
            const outline = new THREE.Mesh(pillarOutlineGeom, outlineMat);
            pillarGroup.add(outline);
          }

          const warning = new THREE.Mesh(this.suddenDeathWarningGeom, this.suddenDeathWarningMat);
          warning.rotation.x = -Math.PI / 2;
          warning.position.y = 0.03;

          group.add(pillarGroup);
          group.add(warning);
          group.matrixAutoUpdate = false;
          group.updateMatrix();
          this.suddenDeathPillarsGroup.add(group);

          entry = { group, pillar: pillarGroup, warning, debrisSpawned: false };
          this.suddenDeathPillarMeshes.set(fp.id, entry);
          shadowNeedsRefresh = true;
        }

        if (fp.landed) {
          entry.pillar.position.y = 0.47;
          entry.warning.visible = false;
          if (!entry.debrisSpawned) {
            entry.debrisSpawned = true;
            shadowNeedsRefresh = true;
            this.particles.spawnBlockDebris(fp.x, fp.y, this.currentTheme);
          }
        } else {
          shadowNeedsRefresh = true;
          const t = Math.min(1.0, fp.timer / Math.max(0.01, fp.duration));
          entry.pillar.position.y = 0.47 + (1.0 - t * t) * 14.0;
          entry.warning.visible = true;
          const pulse = 0.85 + Math.sin(time * 24) * 0.16;
          entry.warning.scale.set(pulse, pulse, 1);
        }
      }
    }

    if (shadowNeedsRefresh && this.renderer.shadowMap.enabled && !this.renderer.shadowMap.autoUpdate) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    const dynamicEntityShadows =
      this.shadowsEnabled &&
      this.graphicsPreset !== 'balanced' &&
      this.graphicsPreset !== 'performance';

    const esStart = performance.now();
    this.entitySync.syncAll(
      state,
      this.currentTheme,
      time,
      dynamicEntityShadows,
      this.camera.position,
      deltaTime
    );
    this.storyProps.sync(state, time, deltaTime, dynamicEntityShadows, this.camera);
    this.entitySyncTimeMs = this.entitySyncTimeMs * 0.85 + (performance.now() - esStart) * 0.15;

    const animStart = performance.now();
    this.characterAnimator.sync(
      state,
      this.currentTheme,
      isRoundFinished,
      deltaTime,
      time,
      this.particles,
      this.victorySystem,
      dynamicEntityShadows,
      this.camera.position
    );
    this.animTimeMs = this.animTimeMs * 0.85 + (performance.now() - animStart) * 0.15;

    this.updateContactShadowsFallback(state);

    const ptStart = performance.now();
    this.particles.update(deltaTime);
    this.particlesTimeMs = this.particlesTimeMs * 0.85 + (performance.now() - ptStart) * 0.15;
    this.victorySystem.updateLavaJets(deltaTime);

    try {
      const gl = this.renderer.getContext();
      if (!this.isDisposed && !this.isContextLost && gl && !gl.isContextLost()) {
        this.frameShadowPassCalls = 0;
        this.renderer.info.reset();
        this.gpuProfiler.beginFrame();

        let auxCalls = 0;
        if (this.backgroundController?.preRender) {
          const callsBeforeAux = this.renderer.info.render.calls;
          this.backgroundController.preRender(this.renderer, this.scene, state, time);
          auxCalls = Math.max(0, this.renderer.info.render.calls - callsBeforeAux);
        }
        this.auxPassCalls = auxCalls;

        let maskCalls = 0;
        let postCalls = 0;
        let mainCalls = 0;
        let passes = auxCalls > 0 ? 1 : 0;

        this.applyOcclusionCulling();
        try {
          const effectivePostQuality: PostProcessingQuality =
            this.thermalPostFxThrottle
              ? 'off'
              : this.adaptiveThermalTier >= 3 && this.postProcessingQuality === 'high'
                ? 'balanced'
                : this.postProcessingQuality;
          const bhLensing =
            effectivePostQuality !== 'off'
              ? this.backgroundController?.blackHoleLensing
              : undefined;
          const allowLowEndPostFx =
            !this.hardwareCaps.isLowEndDevice ||
            this.graphicsPreset === 'ultra' ||
            this.graphicsPreset === 'custom';
          const effectiveFxaa =
            this.antiAliasingMode === 'fxaa' &&
            !this.isSoftwareGl &&
            !this.thermalPostFxThrottle &&
            allowLowEndPostFx;

          if (bhLensing) {
            if (this.postFxPipeline) {
              this.postFxPipeline.dispose();
              this.postFxPipeline = null;
            }
            if (!this.blackHoleLensingPipeline) {
              this.blackHoleLensingPipeline = new BlackHoleLensingPipeline(
                this.renderer,
                this.scene,
                this.camera,
                this.viewportWidth,
                this.viewportHeight,
                this.currentDpr,
                this.getDesiredLensingMsaa(),
                effectiveFxaa,
                effectivePostQuality
              );
            } else {
              this.blackHoleLensingPipeline.setFxaaEnabled(effectiveFxaa);
              this.blackHoleLensingPipeline.setQuality(effectivePostQuality);
              this.blackHoleLensingPipeline.resize(
                this.viewportWidth,
                this.viewportHeight,
                this.currentDpr
              );
            }
            const callsBeforeBh = this.renderer.info.render.calls;
            const bhStats = this.blackHoleLensingPipeline.render(
              this.renderer,
              this.scene,
              this.camera,
              bhLensing,
              time
            );
            const totalBhCalls = Math.max(0, this.renderer.info.render.calls - callsBeforeBh);
            maskCalls = bhStats.maskCalls;
            postCalls = bhStats.postCalls;
            mainCalls = Math.max(
              0,
              totalBhCalls - maskCalls - postCalls - this.frameShadowPassCalls
            );
            passes += bhStats.passes + (this.frameShadowPassCalls > 0 ? 1 : 0);
            this.lastPipelineMode = 'blackhole';
            this.lastEffectiveFxaa = effectiveFxaa;
            this.lastEffectiveMsaaFbo = this.blackHoleLensingPipeline.getMsaaSamples() > 0;
          } else if (effectiveFxaa) {
            if (!this.postFxPipeline) {
              this.postFxPipeline = new PostFxPipeline(
                this.renderer,
                this.scene,
                this.camera,
                this.viewportWidth,
                this.viewportHeight,
                this.currentDpr
              );
            } else {
              this.postFxPipeline.setSize(
                this.viewportWidth,
                this.viewportHeight,
                this.currentDpr
              );
            }
            const callsBeforePfx = this.renderer.info.render.calls;
            const pfxStats = this.postFxPipeline.render(this.camera);
            const totalPfxCalls = Math.max(0, this.renderer.info.render.calls - callsBeforePfx);
            postCalls = pfxStats.postCalls;
            mainCalls = Math.max(0, totalPfxCalls - postCalls - this.frameShadowPassCalls);
            passes += pfxStats.passes + (this.frameShadowPassCalls > 0 ? 1 : 0);
            this.lastPipelineMode = 'postfx';
            this.lastEffectiveFxaa = true;
            this.lastEffectiveMsaaFbo = false;
          } else {
            const callsBeforeMain = this.renderer.info.render.calls;
            this.renderer.render(this.scene, this.camera);
            const totalDirectCalls = Math.max(
              0,
              this.renderer.info.render.calls - callsBeforeMain
            );
            mainCalls = Math.max(0, totalDirectCalls - this.frameShadowPassCalls);
            passes += 1 + (this.frameShadowPassCalls > 0 ? 1 : 0);
            this.lastPipelineMode = 'direct';
            this.lastEffectiveFxaa = false;
            this.lastEffectiveMsaaFbo = false;
          }
        } finally {
          this.restoreOcclusionVisibility();
          this.gpuProfiler.endFrame();
        }

        this.shadowPassCalls = this.frameShadowPassCalls;
        this.mainPassCalls = mainCalls;
        this.maskPassCalls = maskCalls;
        this.postFxPassCalls = postCalls;
        this.renderPasses = Math.max(1, passes);
      }
    } catch {
      // Safe catch during WebGL context loss or restoration
    }

    const renderWorkMs = performance.now() - syncStart;
    this.renderTimeMs = this.renderTimeMs * 0.85 + renderWorkMs * 0.15;
    this.cpuRenderPrepMs = this.renderTimeMs;

    const dyn = this.dynamicRes.recordFrame(deltaTime, renderWorkMs);
    this.latestFrameJitterMs = dyn.frameJitterMs;
    if (dyn.changed && Math.abs(dyn.dpr - this.currentDpr) >= 0.08) {
      this.currentDpr = dyn.dpr;
      this.renderer.setPixelRatio(dyn.dpr);
      this.blackHoleLensingPipeline?.resize(this.viewportWidth, this.viewportHeight, dyn.dpr);
      this.postFxPipeline?.setSize(this.viewportWidth, this.viewportHeight, dyn.dpr);
    }
    if (dyn.tierChanged) {
      this.adaptiveThermalTier = dyn.tier;
      this.adaptiveThermalState = dyn.thermalState;
      this.bgUpdateStride = dyn.bgUpdateStride;
      this.particleDensityScale = dyn.particleDensityScale;
      this.particles.setDensityScale(dyn.particleDensityScale);
      this.thermalPostFxThrottle = dyn.postFxThrottleActive;
      appResourceManager.setThermalTexturePressure(dyn.tier, this.currentTheme);

      if (dyn.shadowThrottleActive !== this.thermalShadowThrottle) {
        this.thermalShadowThrottle = dyn.shadowThrottleActive;
        const effectiveShadows = this.shadowsEnabled && !this.thermalShadowThrottle;
        const useArenaShadows = effectiveShadows && isArenaShadowTheme(this.currentTheme);
        applyThemeShadowSettings(
          this.currentTheme,
          this.renderer,
          this.dirLight,
          this.graphicsPreset,
          this.isSoftwareGl,
          effectiveShadows,
          this.hardwareCaps.isMobile,
          this.hardwareCaps.isLowEndDevice
        );
        this.syncArenaShadowsEnabled(useArenaShadows);
      }
    }
  }

  private applyOcclusionCulling() {
    this.occludedTempList.length = 0;
    if (!this.backgroundGroup.visible || this.backgroundCullTargets.length === 0) {
      return;
    }
    const culler = this.occlusionCuller;
    const cacheHit = culler.beginWithStaticCache(this.camera, this.softBlockLayoutVersion);
    if (!cacheHit) {
      this.hasStaticBgHiddenCache = false;
      for (let i = 0; i < this.staticArenaOccluders.length; i++) {
        const occ = this.staticArenaOccluders[i];
        if (i === 0) {
          culler.rasterizeBox(occ.minX, occ.minY, occ.minZ, occ.maxX, occ.maxY, occ.maxZ, 0, 0);
        } else {
          culler.rasterizeBox(
            occ.minX,
            occ.minY,
            occ.minZ,
            occ.maxX,
            occ.maxY,
            occ.maxZ,
            0.04,
            0.03
          );
        }
      }

      for (let i = 0; i < this.softBlockKeys.length; i++) {
        const key = this.softBlockKeys[i];
        const bx = key & 255;
        const bz = key >> 8;
        culler.rasterizeBox(
          bx - 0.43,
          0.02,
          bz - 0.43,
          bx + 0.43,
          0.88,
          bz + 0.43,
          0.02,
          0.02
        );
      }

      culler.commitStaticCache(this.softBlockLayoutVersion);
    }

    if (this.backgroundGroup.visible) {
      if (cacheHit && this.hasStaticBgHiddenCache) {
        for (let i = 0; i < this.cachedStaticBgHidden.length; i++) {
          const obj = this.cachedStaticBgHidden[i];
          if (obj.visible) {
            obj.visible = false;
            this.occludedTempList.push(obj);
          }
        }
      } else {
        this.cachedStaticBgHidden.length = 0;
        for (let i = 0; i < this.backgroundCullTargets.length; i++) {
          const t = this.backgroundCullTargets[i];
          if (!t.obj.visible) continue;
          if (!culler.isBoxVisible(t.minX, t.minY, t.minZ, t.maxX, t.maxY, t.maxZ)) {
            t.obj.visible = false;
            this.cachedStaticBgHidden.push(t.obj);
            this.occludedTempList.push(t.obj);
          }
        }
        this.hasStaticBgHiddenCache = true;
      }
    }
  }

  private restoreOcclusionVisibility() {
    for (let i = 0; i < this.occludedTempList.length; i++) {
      this.occludedTempList[i].visible = true;
    }
    this.occludedTempList.length = 0;
  }

  public spawnMountSmokePoof(x: number, y: number) {
    this.particles.spawnMountSmokePoof(x, y);
  }

  public spawnDeathExplosion(posX: number, posY: number, posZ: number, charId: CharacterId) {
    this.particles.spawnDeathExplosion(posX, posY, posZ, charId);
  }

  public spawnDeathFragments(x: number, y: number, charId: CharacterId) {
    this.particles.spawnDeathFragments(x, y, charId);
  }

  public clearVictoryEffects() {
    this.victorySystem.clearVictoryEffects();
  }

  public projectWorldPoint(
    worldX: number,
    worldY: number,
    worldZ: number
  ): { x: number; y: number; visible: boolean } {
    this.projectTempVec.set(worldX, worldY, worldZ);
    this.projectTempVec.project(this.camera);
    const inFront = this.projectTempVec.z >= -1 && this.projectTempVec.z <= 1;
    const x = (this.projectTempVec.x * 0.5 + 0.5) * this.viewportWidth;
    const y = (-this.projectTempVec.y * 0.5 + 0.5) * this.viewportHeight;
    return {
      x,
      y,
      visible:
        inFront &&
        Number.isFinite(x) &&
        Number.isFinite(y) &&
        x >= -120 &&
        x <= this.viewportWidth + 120 &&
        y >= -120 &&
        y <= this.viewportHeight + 120,
    };
  }

  public dispose() {
    this.isDisposed = true;
    this.arenaBuildGeneration++;
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    this.unregisterTrimmer?.();
    this.unregisterTrimmer = null;
    window.removeEventListener('resize', this.onResize);
    for (let i = 0; i < this.arenaDisposables.length; i++) {
      this.arenaDisposables[i].dispose();
    }
    this.arenaDisposables.length = 0;
    this.activeConveyorTextures.length = 0;
    this.suddenDeathWarningGeom.dispose();
    this.suddenDeathWarningMat.dispose();
    this.suddenDeathPillarMeshes.clear();
    this.contactShadowsMesh.dispose();
    this.contactShadowGeom.dispose();
    this.contactShadowMat.dispose();
    this.contactShadowTex.dispose();
    if (this.storyDestructibles) {
      this.storyDestructibles.dispose();
      this.storyDestructibles = null;
    }
    this.victorySystem.clearVictoryEffects();
    this.entitySync.dispose();
    this.storyProps.dispose();
    this.characterAnimator.dispose();
    this.particles.dispose();
    this.backgroundController?.dispose();
    this.blackHoleLensingPipeline?.dispose();
    this.blackHoleLensingPipeline = null;
    this.postFxPipeline?.dispose();
    this.postFxPipeline = null;
    this.envMapTexture?.dispose();
    this.envMapTexture = null;
    this.gpuProfiler.dispose();
    this.disposeRendererInstance(this.renderer);
  }
}
