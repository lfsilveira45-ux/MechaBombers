/**
 * MechaBombers - 3D HD Scene Manager Orchestrator
 * Coordinates dedicated camera, lighting, arena builder, entity sync,
 * character animator, particle system, victory system, and occlusion culling.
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
} from '../game/types';
import { createArenaBackground, ArenaBackgroundController } from './arenaBackgrounds';
import { BlackHoleLensingPipeline } from './blackHoleLensingPass';
import { OcclusionCuller, OccluderBox } from './occlusionCuller';
import { CameraController, CameraMode } from './scene/cameraController';
import { configureThemeLighting, applyThemeShadowSettings } from './scene/lightingManager';
import {
  buildArenaMeshes,
  updateConveyorBeltScroll,
  ActiveConveyorTexture,
} from './scene/arenaBuilder';
import { ParticleSystem } from './scene/particleSystem';
import { VictorySystem } from './scene/victorySystem';
import { EntitySyncSystem } from './scene/entitySyncSystem';
import { CharacterAnimator } from './scene/characterAnimator';
import { isArenaShadowTheme } from './scene/lightingManager';
import {
  getSharedPillarMaterials,
  getHighDefPillarGeometry,
  getHighDefPillarOutlineGeometry,
  getOutlineMaterial,
} from './models';

export type { CameraMode };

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
  private isSoftwareGl = false;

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
  private backgroundGroup: THREE.Group;
  private backgroundController: ArenaBackgroundController | null = null;

  // Decoupled subsystems
  private particles: ParticleSystem;
  private victorySystem: VictorySystem;
  private entitySync: EntitySyncSystem;
  private characterAnimator: CharacterAnimator;

  // Instanced arena block buffers & software occlusion
  private hardPillarsMesh: THREE.InstancedMesh | null = null;
  private hardPillarsOutlineMesh: THREE.InstancedMesh | null = null;
  private softBlocksMesh: THREE.InstancedMesh | null = null;
  private softBlocksOutlineMesh: THREE.InstancedMesh | null = null;
  private suddenDeathPillarsGroup: THREE.Group;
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
  private readonly tempSwapMatrix = new THREE.Matrix4();
  private readonly tempCullBox = new THREE.Box3();

  // Viewport caching for zero forced-reflow in 60fps render loop
  private viewportWidth = 1280;
  private viewportHeight = 720;
  private aspect = 16 / 9;

  // Graphics & Performance Options (strictly native/supersampled DPR, zero resolution reduction)
  private graphicsPreset: GraphicsQualityPreset = 'balanced';
  private antiAliasingMode: AntiAliasingMode = 'fxaa';
  private targetFps: TargetFps = 60;
  private particleQuality: 'low' | 'high' = 'high';

  // Lighting & Environment
  private envMapTexture: THREE.Texture | null = null;
  private dirLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private ambientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private arenaSpotLight: THREE.SpotLight;
  private arenaFillSpotLight: THREE.SpotLight;
  private currentTheme: ArenaTheme = 'meadow';

  // Native/Supersampled DPR & Arena Disposable Tracking
  private currentDpr: number =
    typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2.0) : 1.0;
  private arenaDisposables: Array<{ dispose: () => void }> = [];
  private blackHoleLensingPipeline: BlackHoleLensingPipeline | null = null;
  private activeConveyorTextures: ActiveConveyorTexture[] = [];

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0f1d);

    this.viewportWidth = container.clientWidth || window.innerWidth || 1280;
    this.viewportHeight = container.clientHeight || window.innerHeight || 720;
    this.aspect = this.viewportWidth / Math.max(1, this.viewportHeight);

    this.camera = new THREE.PerspectiveCamera(46, this.aspect, 0.25, 1400);
    this.camera.layers.enable(1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      precision: 'highp',
      stencil: false,
      alpha: false,
    });
    this.renderer.setSize(this.viewportWidth, this.viewportHeight);
    const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.currentDpr = Math.max(1.0, Math.min(2.0, nativeDpr));
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.sortObjects = true;
    this.renderer.info.autoReset = true;

    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rStr = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      this.isSoftwareGl = /swiftshader|llvmpipe|software|angle.*google/i.test(rStr);
    } catch {
      this.isSoftwareGl = false;
    }

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envMapTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTexture;
    pmremGenerator.dispose();

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.isContextLost = true;
      console.warn('SceneManager: WebGL context lost, preventing default');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      console.log('SceneManager: WebGL context restored, rebuilding scene');
      this.isContextLost = false;
      this.onResize();
      if (this.currentTheme && this.latestState) {
        try {
          this.rebuildArena(this.currentTheme, this.latestState);
        } catch (err) {
          console.warn('Failed to rebuild arena on context restore:', err);
        }
      }
    });
    container.appendChild(this.renderer.domElement);

    this.hemiLight = new THREE.HemisphereLight(0xffedd5, 0x1e1b4b, 0.72);
    this.scene.add(this.hemiLight);

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    this.dirLight.position.set(28, 42, 32);
    this.dirLight.castShadow = false;
    this.dirLight.shadow.mapSize.width = this.isSoftwareGl ? 1024 : 2048;
    this.dirLight.shadow.mapSize.height = this.isSoftwareGl ? 1024 : 2048;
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
    this.backgroundGroup = new THREE.Group();
    this.backgroundGroup.name = 'backgroundGroup';

    this.scene.add(this.backgroundGroup);
    this.scene.add(this.arenaGroup);
    this.scene.add(this.suddenDeathPillarsGroup);
    this.scene.add(this.lavaHazardsGroup);
    this.scene.add(this.shockHazardsGroup);
    this.scene.add(this.laserHazardsGroup);
    this.scene.add(this.itemsGroup);
    this.scene.add(this.bombsGroup);
    this.scene.add(this.meteorsGroup);
    this.scene.add(this.volcanoShotsGroup);
    this.scene.add(this.mountProjectilesGroup);
    this.scene.add(this.mountEffectsGroup);
    this.scene.add(this.flamesGroup);
    this.scene.add(this.playersGroup);
    this.scene.add(this.victoryEffectsGroup);
    this.scene.add(this.debrisGroup);

    this.particles = new ParticleSystem(this.debrisGroup);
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
    });
    this.characterAnimator = new CharacterAnimator(this.playersGroup);

    window.addEventListener('resize', this.onResize);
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
    this.renderer.setSize(this.viewportWidth, this.viewportHeight);
    const nativeDpr = window.devicePixelRatio || 1;
    const finalDpr = Math.max(1.0, Math.min(2.0, nativeDpr));
    this.currentDpr = finalDpr;
    this.renderer.setPixelRatio(finalDpr);
    this.cameraController.invalidateOverview();
    this.blackHoleLensingPipeline?.resize(this.viewportWidth, this.viewportHeight, finalDpr);
  };

  public applyGraphicsSettings(settings: GameSettings) {
    if (!settings) return;

    this.graphicsPreset = settings.graphicsPreset || 'balanced';

    if (this.graphicsPreset === 'performance') {
      this.antiAliasingMode = 'off';
      this.particleQuality = 'low';
      this.targetFps = settings.targetFps || 60;
    } else if (this.graphicsPreset === 'balanced') {
      this.antiAliasingMode = 'msaa_ultra';
      this.particleQuality = 'high';
      this.targetFps = settings.targetFps || 60;
    } else if (this.graphicsPreset === 'ultra') {
      this.antiAliasingMode = 'msaa_ultra';
      this.particleQuality = 'high';
      this.targetFps = settings.targetFps || 120;
    } else {
      this.antiAliasingMode = settings.antiAliasing || 'msaa_ultra';
      this.particleQuality = settings.particleQuality || 'high';
      this.targetFps = settings.targetFps || 60;
    }

    const nativeDpr = window.devicePixelRatio || 1;
    const finalDpr = Math.max(1.0, Math.min(2.0, nativeDpr));
    this.currentDpr = finalDpr;
    this.renderer.setPixelRatio(finalDpr);
    this.blackHoleLensingPipeline?.resize(this.viewportWidth, this.viewportHeight, finalDpr);

    applyThemeShadowSettings(this.currentTheme, this.renderer, this.dirLight);
  }

  public rebuildArena(theme: ArenaTheme, state: GameState) {
    this.currentTheme = theme;
    this.cameraController.invalidateOverview();

    this.backgroundController?.dispose();
    while (this.backgroundGroup.children.length > 0) {
      this.backgroundGroup.remove(this.backgroundGroup.children[0]);
    }
    const cols = state.grid[0]?.length || GRID_COLS;
    const rows = state.grid.length || GRID_ROWS;
    this.backgroundController = createArenaBackground(theme, cols, rows);
    this.backgroundGroup.add(this.backgroundController.group);
    this.backgroundGroup.matrixAutoUpdate = false;
    this.backgroundGroup.updateMatrix();
    this.backgroundGroup.updateMatrixWorld(true);

    this.backgroundCullTargets = [];
    const maxSpanX = cols + 40;
    const maxSpanZ = rows + 40;
    this.backgroundController.group.traverse((child) => {
      if ((child as THREE.Points).isPoints || (child as THREE.Line).isLine || (child as THREE.Sprite).isSprite) {
        return;
      }
      if (!((child as THREE.Mesh).isMesh || (child as THREE.InstancedMesh).isInstancedMesh)) return;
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
    this.softBlockIndexMap.clear();
    this.softBlockKeys = [];
    this.softBlockLayoutVersion++;
    this.occlusionCuller.invalidateStaticCache();
    this.staticArenaOccluders = [];

    while (this.suddenDeathPillarsGroup.children.length > 0) {
      this.suddenDeathPillarsGroup.remove(this.suddenDeathPillarsGroup.children[0]);
    }
    this.suddenDeathPillarMeshes.clear();

    this.characterAnimator.resetForRebuild();
    this.entitySync.resetForRebuild();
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
      rows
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
    });
    this.hardPillarsMesh = built.hardPillarsMesh;
    this.hardPillarsOutlineMesh = built.hardPillarsOutlineMesh;
    this.softBlocksMesh = built.softBlocksMesh;
    this.softBlocksOutlineMesh = built.softBlocksOutlineMesh;

    const arenaMidX = (cols - 1) / 2;
    const arenaMidZ = (rows - 1) / 2;
    const warmGroups = this.entitySync.preWarmPrimaryShaders(
      this.bombsGroup,
      this.flamesGroup,
      arenaMidX,
      arenaMidZ
    );

    this.renderer.compile(this.scene, this.camera);
    this.entitySync.finishWarmup(warmGroups);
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

  public sync(state: GameState, deltaTime: number) {
    this.latestState = state;
    if (this.isContextLost) return;

    const time = performance.now() * 0.001;

    this.backgroundController?.update(deltaTime, time, state, this.camera);

    if (this.currentTheme === 'factory' && this.activeConveyorTextures.length > 0) {
      updateConveyorBeltScroll(this.activeConveyorTextures, deltaTime);
    }

    this.cameraController.update(state, this.camera, this.dirLight, this.aspect, deltaTime);

    const isRoundFinished =
      state.roundState === 'round_over' || state.roundState === 'match_over';
    if (!isRoundFinished && this.victorySystem.hasActiveEffects()) {
      this.victorySystem.clearVictoryEffects();
    }

    if (state.destroyedBlocks.length > 0 && this.softBlocksMesh) {
      let needsUpdate = false;
      for (let i = 0; i < state.destroyedBlocks.length; i++) {
        const d = state.destroyedBlocks[i];
        const key = d.y * 64 + d.x;
        if (this.removeSoftBlockInstance(key)) {
          this.particles.spawnBlockDebris(d.x, d.y, this.currentTheme);
          needsUpdate = true;
        }
      }
      if (needsUpdate) {
        this.softBlocksMesh.instanceMatrix.needsUpdate = true;
        if (this.softBlocksOutlineMesh) {
          this.softBlocksOutlineMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    if (state.suddenDeathActive && this.softBlocksMesh) {
      let needsUpdate = false;
      for (let i = this.softBlockKeys.length - 1; i >= 0; i--) {
        const key = this.softBlockKeys[i];
        const x = key & 63;
        const y = key >> 6;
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
      }
    }

    if (state.fallingPillars && state.fallingPillars.length > 0) {
      const pillarGeom = getHighDefPillarGeometry();
      const pillarMats = getSharedPillarMaterials(this.currentTheme);
      const pillarOutlineGeom = getHighDefPillarOutlineGeometry();
      const outlineMat = getOutlineMaterial(0x05050b);
      const useShadow = isArenaShadowTheme(this.currentTheme);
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
          this.suddenDeathPillarsGroup.add(group);

          entry = { group, pillar: pillarGroup, warning, debrisSpawned: false };
          this.suddenDeathPillarMeshes.set(fp.id, entry);
        }

        if (fp.landed) {
          entry.pillar.position.y = 0.47;
          entry.warning.visible = false;
          if (!entry.debrisSpawned) {
            entry.debrisSpawned = true;
            this.particles.spawnBlockDebris(fp.x, fp.y, this.currentTheme);
          }
        } else {
          const t = Math.min(1.0, fp.timer / Math.max(0.01, fp.duration));
          entry.pillar.position.y = 0.47 + (1.0 - t * t) * 14.0;
          entry.warning.visible = true;
          const pulse = 0.85 + Math.sin(time * 24) * 0.16;
          entry.warning.scale.set(pulse, pulse, 1);
        }
      }
    }

    this.entitySync.syncAll(state, this.currentTheme, time);

    this.characterAnimator.sync(
      state,
      this.currentTheme,
      isRoundFinished,
      deltaTime,
      time,
      this.particles,
      this.victorySystem
    );

    this.particles.update(deltaTime);
    this.victorySystem.updateLavaJets(deltaTime);

    try {
      const gl = this.renderer.getContext();
      if (gl && !gl.isContextLost()) {
        this.backgroundController?.preRender?.(this.renderer, this.scene, state, time);
        this.applyOcclusionCulling();
        try {
          const bhLensing = this.backgroundController?.blackHoleLensing;
          if (bhLensing) {
            if (!this.blackHoleLensingPipeline) {
              this.blackHoleLensingPipeline = new BlackHoleLensingPipeline(
                this.renderer,
                this.scene,
                this.camera,
                this.viewportWidth,
                this.viewportHeight,
                this.currentDpr
              );
            } else {
              this.blackHoleLensingPipeline.resize(
                this.viewportWidth,
                this.viewportHeight,
                this.currentDpr
              );
            }
            this.blackHoleLensingPipeline.render(
              this.renderer,
              this.scene,
              this.camera,
              bhLensing,
              time
            );
          } else {
            this.renderer.render(this.scene, this.camera);
          }
        } finally {
          this.restoreOcclusionVisibility();
        }
      }
    } catch {
      // Safe catch during WebGL context loss or restoration
    }
  }

  private applyOcclusionCulling() {
    this.occludedTempList.length = 0;
    const culler = this.occlusionCuller;
    if (!culler.beginWithStaticCache(this.camera, this.softBlockLayoutVersion)) {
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
        const bx = key & 63;
        const bz = key >> 6;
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
      for (let i = 0; i < this.backgroundCullTargets.length; i++) {
        const t = this.backgroundCullTargets[i];
        if (!t.obj.visible) continue;
        if (!culler.isBoxVisible(t.minX, t.minY, t.minZ, t.maxX, t.maxY, t.maxZ)) {
          t.obj.visible = false;
          this.occludedTempList.push(t.obj);
        }
      }
    }

    const items = this.itemsGroup.children;
    for (let i = 0; i < items.length; i++) {
      const m = items[i];
      if (!m.visible) continue;
      const px = m.position.x;
      const py = m.position.y;
      const pz = m.position.z;
      if (
        !culler.isBoxVisible(px - 0.45, py - 0.05, pz - 0.45, px + 0.45, py + 0.85, pz + 0.45)
      ) {
        m.visible = false;
        this.occludedTempList.push(m);
      }
    }

    const bombs = this.bombsGroup.children;
    for (let i = 0; i < bombs.length; i++) {
      const m = bombs[i];
      if (!m.visible) continue;
      const px = m.position.x;
      const py = m.position.y;
      const pz = m.position.z;
      if (
        !culler.isBoxVisible(px - 0.45, py - 0.05, pz - 0.45, px + 0.45, py + 0.9, pz + 0.45)
      ) {
        m.visible = false;
        this.occludedTempList.push(m);
      }
    }

    const debris = this.debrisGroup.children;
    for (let i = 0; i < debris.length; i++) {
      const m = debris[i];
      if (!m.visible) continue;
      const px = m.position.x;
      const py = m.position.y;
      const pz = m.position.z;
      if (
        !culler.isBoxVisible(px - 0.6, py - 0.6, pz - 0.6, px + 0.6, py + 0.6, pz + 0.6)
      ) {
        m.visible = false;
        this.occludedTempList.push(m);
      }
    }

    const players = this.playersGroup.children;
    for (let i = 0; i < players.length; i++) {
      const m = players[i];
      if (!m.visible) continue;
      const px = m.position.x;
      const py = m.position.y;
      const pz = m.position.z;
      if (
        !culler.isBoxVisible(
          px - 0.5,
          Math.min(0, py),
          pz - 0.5,
          px + 0.5,
          py + 2.1,
          pz + 0.5
        )
      ) {
        m.visible = false;
        this.occludedTempList.push(m);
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

  public dispose() {
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.onResize);
    for (let i = 0; i < this.arenaDisposables.length; i++) {
      this.arenaDisposables[i].dispose();
    }
    this.arenaDisposables.length = 0;
    this.activeConveyorTextures.length = 0;
    this.suddenDeathWarningGeom.dispose();
    this.suddenDeathWarningMat.dispose();
    this.suddenDeathPillarMeshes.clear();
    this.backgroundController?.dispose();
    this.blackHoleLensingPipeline?.dispose();
    this.blackHoleLensingPipeline = null;
    this.envMapTexture?.dispose();
    this.envMapTexture = null;
    this.renderer.dispose();
    if (this.container.contains(this.renderer.domElement)) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
