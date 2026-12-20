/**
 * MechaBombers - Exclusive Full-Screen 3D Showcase Stage
 * Renders a full-bleed spaceship orbital hangar bay with the inspected subject
 * grounded squarely on the launch deck floor (Y = 0), framed cleanly on the LEFT
 * side of the viewport, and LoL-inspired secondary-color particle bursts on swap.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Footprints, RotateCw, Sparkles } from 'lucide-react';
import { CharacterId, GameScreen, MountType, PowerUpType } from '../game/types';
import { CHARACTERS, MOUNTS } from '../game/constants';
import {
  createBombermanMesh,
  createMountMesh,
  animateMountMesh,
  createPowerUpMesh,
  setRobotVisorExpression,
  updateFuseLightningArcs,
  animateCharacterWalk,
  animateCharacterIdleQuirks,
  resetCharacterWalkPosture,
  extractCharacterAnimParts,
  type CharacterAnimParts,
} from '../graphics/models';
import { applyHopperSpringLeg, HOPPER_SPRING_HEIGHT } from '../graphics/characters/robotShared';
import {
  type BastionEnergyMaterials,
  updateBastionLavaFlow,
} from '../graphics/characters/bastionModel';
import {
  type ClampEnergyMaterials,
  updateClampCranePistons,
} from '../graphics/characters/clampModel';
import {
  type NovaEnergyMaterials,
  applyNovaSalvoAnimation,
} from '../graphics/characters/novaModel';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { getCharacterNeonColor } from '../graphics/textureGenerator';
import { updateStylizedLightingContext } from '../graphics/stylizedLighting';
import {
  buildSpaceshipHangarStage,
  type SpaceshipHangarStageHandle,
} from '../graphics/spaceshipHangarStage';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
  ViewerRenderLoopHandle,
} from '../graphics/uiViewerUtils';

export type SpotlightSubjectType = 'character' | 'mount' | 'item';

interface CharacterSpotlight3DProps {
  subjectType?: SpotlightSubjectType;
  charId?: CharacterId;
  mountType?: MountType;
  itemType?: PowerUpType;
  isPt?: boolean;
  isDark?: boolean;
  className?: string;
  isWalking?: boolean;
  autoSpin?: boolean;
  poseBurstCount?: number;
  hideFloatingControls?: boolean;
  pauseOnModal?: boolean;
  screenGroup?: GameScreen | GameScreen[] | null;
}

/**
 * Distinct secondary signature colors for each Mecha (inspired by LoL champion select VFX).
 */
export const CHARACTER_SECONDARY_COLORS: Record<
  CharacterId,
  { primary: number; glow: number; hex: string }
> = {
  vektor: { primary: 0x2563eb, glow: 0x60a5fa, hex: '#2563eb' },
  bastion: { primary: 0xff5500, glow: 0xff922b, hex: '#ff5500' },
  sprout: { primary: 0x16a34a, glow: 0x4ade80, hex: '#16a34a' },
  prism: { primary: 0xeab308, glow: 0xfde047, hex: '#eab308' },
  fuse: { primary: 0xf59e0b, glow: 0xfcd34d, hex: '#f59e0b' },
  aegis: { primary: 0x14b8a6, glow: 0x5eead4, hex: '#14b8a6' },
  hopper: { primary: 0xec4899, glow: 0xf472b6, hex: '#ec4899' },
  echo: { primary: 0x1d4ed8, glow: 0x38bdf8, hex: '#1d4ed8' },
  clamp: { primary: 0xd97706, glow: 0xfbbf24, hex: '#d97706' },
  nova: { primary: 0xdc2626, glow: 0xf87171, hex: '#dc2626' },
};

const ITEM_ACCENT_COLORS: Record<PowerUpType, number> = {
  speed_up: 0x38bdf8,
  fire_up: 0xf97316,
  bomb_up: 0x38bdf8,
  full_fire: 0xfacc15,
  bomb_kick: 0x22d3ee,
  bomb_throw: 0x60a5fa,
  punch: 0xef4444,
  heart: 0xf43f5e,
  pierce_bomb: 0xef4444,
  rubber_bomb: 0x10b981,
  skull: 0xa855f7,
  egg: 0x00e5ff,
  remote_bomb: 0x38bdf8,
  vest: 0xfacc15,
};

const MOUNT_ACCENT_COLORS: Record<MountType, number> = {
  blue_raptor: 0x38bdf8,
  green_turtle: 0x65f522,
  pink_digger: 0xfb923c,
  red_flyer: 0x84cc16,
  golden_lion: 0xfacc15,
  frost_dragon: 0x67e8f9,
  shadow_panther: 0xc084fc,
};

const _measureBox = new THREE.Box3();
const _leftLegBox = new THREE.Box3();
const _rightLegBox = new THREE.Box3();
const _measureSize = new THREE.Vector3();
const _measureCenter = new THREE.Vector3();
const _shardDummy = new THREE.Object3D();

const SWAP_SHARD_COUNT = 54;
const SWAP_BURST_DURATION_SEC = 0.86;

function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(6, 12, 28, 0.72)');
    grad.addColorStop(0.55, 'rgba(8, 16, 36, 0.30)');
    grad.addColorStop(1.0, 'rgba(8, 16, 36, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Measures the exact lowest Y coordinate of a character's boot soles after scale/transform,
 * ignoring wide floating shields or dorsal rings so feet rest squarely at Y = 0.
 */
function measureCharacterBootMinY(mesh: THREE.Object3D, parts: CharacterAnimParts): number {
  mesh.updateMatrixWorld(true);
  let minY = Infinity;

  if (parts.leftLeg) {
    _leftLegBox.setFromObject(parts.leftLeg);
    if (!_leftLegBox.isEmpty()) minY = Math.min(minY, _leftLegBox.min.y);
  }
  if (parts.rightLeg) {
    _rightLegBox.setFromObject(parts.rightLeg);
    if (!_rightLegBox.isEmpty()) minY = Math.min(minY, _rightLegBox.min.y);
  }
  if (!Number.isFinite(minY)) {
    _measureBox.setFromObject(mesh);
    if (!_measureBox.isEmpty()) minY = _measureBox.min.y;
  }
  return Number.isFinite(minY) ? minY : 0;
}

export const CharacterSpotlight3D: React.FC<CharacterSpotlight3DProps> = ({
  subjectType = 'character',
  charId = 'vektor',
  mountType = 'blue_raptor',
  itemType = 'bomb_up',
  isPt = true,
  isDark = false,
  className = 'w-full h-full',
  isWalking: controlledWalking,
  autoSpin: controlledSpin,
  poseBurstCount = 0,
  hideFloatingControls = false,
  pauseOnModal = true,
  screenGroup = null,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [internalSpin, setInternalSpin] = useState(false);
  const [internalWalking, setInternalWalking] = useState(false);
  const [actionBurstUntil, setActionBurstUntil] = useState(0);

  const autoSpin = controlledSpin !== undefined ? controlledSpin : internalSpin;
  const isWalking = controlledWalking !== undefined ? controlledWalking : internalWalking;

  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  const isWalkingRef = useRef(isWalking);
  isWalkingRef.current = isWalking;

  const actionBurstRef = useRef(actionBurstUntil);
  actionBurstRef.current = actionBurstUntil;

  const subjectTypeRef = useRef<SpotlightSubjectType>(subjectType);
  subjectTypeRef.current = subjectType;

  const charIdRef = useRef<CharacterId>(charId);
  charIdRef.current = charId;

  const mountTypeRef = useRef<MountType>(mountType);
  mountTypeRef.current = mountType;

  const itemTypeRef = useRef<PowerUpType>(itemType);
  itemTypeRef.current = itemType;

  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  const renderLoopRef = useRef<ViewerRenderLoopHandle | null>(null);

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    stage: SpaceshipHangarStageHandle;
    turntable: THREE.Group;
    subjectContainer: THREE.Group;
    rimLight: THREE.DirectionalLight;
    accentPointLight: THREE.PointLight;
    targetYaw: number;
    currentYaw: number;
    isDragging: boolean;
    heroTarget: THREE.Vector3;
    triggerSwapBurst: (primaryHex: number, glowHex: number) => void;
    activeCharacter: (CharacterAnimParts & {
      mesh: THREE.Group;
      baseY: number;
      aegisShield: THREE.Object3D | null;
      echoSonarWaveGroup: THREE.Object3D | null;
      echoSonarGroundRing: THREE.Object3D | null;
      echoSonarChestWave: THREE.Object3D | null;
    }) | null;
    activeMount: THREE.Group | null;
    activeItem: {
      root: THREE.Group;
      pivot: THREE.Object3D;
      baseY: number;
      baseScale: number;
    } | null;
    updateCamera?: () => void;
  } | null>(null);

  useEffect(() => {
    if (poseBurstCount > 0) {
      setActionBurstUntil(performance.now() + 1800);
      if (subjectTypeRef.current === 'character') {
        const pal = CHARACTER_SECONDARY_COLORS[charIdRef.current] || CHARACTER_SECONDARY_COLORS.vektor;
        sceneRefs.current?.triggerSwapBurst(pal.primary, pal.glow);
      }
      renderLoopRef.current?.requestRender();
    }
  }, [poseBurstCount]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth || 640, 240);
    const height = Math.max(container.clientHeight || 480, 240);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDarkRef.current ? 0x040a17 : 0x0f2547);
    scene.fog = new THREE.FogExp2(isDarkRef.current ? 0x071226 : 0x162d52, 0.022);

    const camera = new THREE.PerspectiveCamera(35, width / Math.max(1, height), 0.1, 60);
    const prefs = readViewerGraphicsPrefs();

    const renderer = new THREE.WebGLRenderer({
      antialias: shouldUseUiViewerAntialias(prefs),
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(getUiViewerDpr(prefs, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!prefs.isSoftwareGl && prefs.preset !== 'performance' && !prefs.isLowEndDevice) {
      try {
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRT = pmremGenerator.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        roomEnv.dispose();
        pmremGenerator.dispose();
      } catch {
        envRT = null;
      }
    }

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.25);
    keyLight.position.set(3.4, 5.8, 5.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.92);
    fillLight.position.set(-4.2, 2.6, 3.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.35);
    rimLight.position.set(-0.6, 3.6, -4.6);
    scene.add(rimLight);

    const accentPointLight = new THREE.PointLight(0x38bdf8, 1.45, 5.2, 1.7);
    accentPointLight.position.set(0.45, 0.92, 1.35);
    scene.add(accentPointLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const stage = buildSpaceshipHangarStage(scene, maxAniso, isDarkRef.current);

    const turntable = new THREE.Group();
    scene.add(turntable);

    // Flush contact shadow directly on the hangar floor (y = 0.003)
    const shadowTex = createRadialContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.22), shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.003;
    turntable.add(contactShadow);

    const subjectContainer = new THREE.Group();
    turntable.add(subjectContainer);

    // ----------------------------------------------------------------------
    // LoL-Inspired Champion Swap Particle Burst Pool (Zero Per-Frame Allocs)
    // ----------------------------------------------------------------------
    const burstGroup = new THREE.Group();
    scene.add(burstGroup);

    const shardGeo = new THREE.OctahedronGeometry(0.055, 0);
    shardGeo.scale(0.65, 2.15, 0.65);
    const shardMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, SWAP_SHARD_COUNT);
    shardInst.visible = false;
    shardInst.frustumCulled = false;
    burstGroup.add(shardInst);

    const ringInnerGeo = new THREE.RingGeometry(0.32, 0.45, 40);
    const ringInnerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringInner = new THREE.Mesh(ringInnerGeo, ringInnerMat);
    ringInner.rotation.x = -Math.PI / 2;
    ringInner.position.y = 0.012;
    ringInner.visible = false;
    burstGroup.add(ringInner);

    const ringRuneGeo = new THREE.RingGeometry(0.50, 0.58, 6);
    const ringRuneMat = new THREE.MeshBasicMaterial({
      color: 0x60a5fa,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringRune = new THREE.Mesh(ringRuneGeo, ringRuneMat);
    ringRune.rotation.x = -Math.PI / 2;
    ringRune.position.y = 0.015;
    ringRune.visible = false;
    burstGroup.add(ringRune);

    const beamGeo = new THREE.CylinderGeometry(0.42, 0.58, 2.4, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const burstBeam = new THREE.Mesh(beamGeo, beamMat);
    burstBeam.position.y = 1.2;
    burstBeam.visible = false;
    burstGroup.add(burstBeam);

    const sPx = new Float32Array(SWAP_SHARD_COUNT);
    const sPy = new Float32Array(SWAP_SHARD_COUNT);
    const sPz = new Float32Array(SWAP_SHARD_COUNT);
    const sVx = new Float32Array(SWAP_SHARD_COUNT);
    const sVy = new Float32Array(SWAP_SHARD_COUNT);
    const sVz = new Float32Array(SWAP_SHARD_COUNT);
    const sSwirl = new Float32Array(SWAP_SHARD_COUNT);
    const sScale0 = new Float32Array(SWAP_SHARD_COUNT);
    const sPhase = new Float32Array(SWAP_SHARD_COUNT);
    const _colPrimary = new THREE.Color(0x38bdf8);
    const _colGlow = new THREE.Color(0x93c5fd);
    const _colWhite = new THREE.Color(0xffffff);
    const _tmpCol = new THREE.Color();

    let burstElapsed = SWAP_BURST_DURATION_SEC + 1;
    let burstActive = false;

    const triggerSwapBurst = (primaryHex: number, glowHex: number) => {
      _colPrimary.setHex(primaryHex);
      _colGlow.setHex(glowHex);

      ringInnerMat.color.copy(_colPrimary);
      ringRuneMat.color.copy(_colGlow);
      beamMat.color.copy(_colGlow);

      for (let i = 0; i < SWAP_SHARD_COUNT; i++) {
        const angle = (i / SWAP_SHARD_COUNT) * Math.PI * 2 + (i % 3) * 0.19;
        const radius = 0.16 + (i % 5) * 0.095;
        const isRisingColumn = i % 3 !== 0;

        sPx[i] = Math.cos(angle) * radius;
        sPz[i] = Math.sin(angle) * radius;
        sPy[i] = isRisingColumn ? 0.05 + (i % 6) * 0.11 : 0.08 + (i % 4) * 0.18;

        const outSpeed = isRisingColumn ? 0.72 + (i % 4) * 0.24 : 1.55 + (i % 5) * 0.28;
        sVx[i] = Math.cos(angle) * outSpeed;
        sVz[i] = Math.sin(angle) * outSpeed;
        sVy[i] = isRisingColumn ? 1.85 + (i % 7) * 0.28 : 0.55 + (i % 3) * 0.25;
        sSwirl[i] = (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 4) * 0.65);
        sScale0[i] = 0.72 + (i % 5) * 0.24;
        sPhase[i] = i * 0.61;

        if (i % 6 === 0) {
          _tmpCol.copy(_colGlow).lerp(_colWhite, 0.35);
        } else if (i % 2 === 0) {
          _tmpCol.copy(_colPrimary);
        } else {
          _tmpCol.copy(_colGlow);
        }
        shardInst.setColorAt(i, _tmpCol);
      }
      if (shardInst.instanceColor) shardInst.instanceColor.needsUpdate = true;

      burstElapsed = 0;
      burstActive = true;
      shardInst.visible = true;
      ringInner.visible = true;
      ringRune.visible = true;
      burstBeam.visible = true;
    };

    const heroTarget = new THREE.Vector3(0, 0.62, 0);

    const state = {
      scene,
      stage,
      turntable,
      subjectContainer,
      rimLight,
      accentPointLight,
      targetYaw: 0.24,
      currentYaw: 0.24,
      isDragging: false,
      heroTarget,
      triggerSwapBurst,
      activeCharacter: null as NonNullable<typeof sceneRefs.current>['activeCharacter'],
      activeMount: null as THREE.Group | null,
      activeItem: null as NonNullable<typeof sceneRefs.current>['activeItem'],
      updateCamera: undefined as (() => void) | undefined,
    };
    sceneRefs.current = state;

    const updateCamera = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth || 640, 200);
      const h = Math.max(container.clientHeight || 480, 200);
      const aspect = w / Math.max(1, h);
      camera.aspect = aspect;

      const isLandscape = aspect >= 1.05;
      const isShortLandscape = isLandscape && h < 500;
      const isTallHopper =
        subjectTypeRef.current === 'character' && charIdRef.current === 'hopper';
      const isTallClamp =
        subjectTypeRef.current === 'character' && charIdRef.current === 'clamp';
      const isTallEcho =
        subjectTypeRef.current === 'character' && charIdRef.current === 'echo';
      const isTallNova =
        subjectTypeRef.current === 'character' && charIdRef.current === 'nova';
      const isDragonMount =
        subjectTypeRef.current === 'mount' && mountTypeRef.current === 'frost_dragon';
      const isTallChar = isTallHopper || isTallClamp || isTallEcho || isTallNova;
      const fov = isLandscape ? 32 : 39;
      camera.fov = fov;

      const rad = (fov * Math.PI) / 180;
      const targetHeight = isLandscape
        ? isTallClamp
          ? isShortLandscape
            ? 2.42
            : 2.26
          : isDragonMount
          ? isShortLandscape
            ? 2.38
            : 2.18
          : isTallHopper
          ? isShortLandscape
            ? 2.34
            : 2.18
          : isTallNova
          ? isShortLandscape
            ? 2.28
            : 2.10
          : isTallEcho
          ? isShortLandscape
            ? 2.24
            : 2.06
          : isShortLandscape
          ? 2.12
          : 1.88
        : isTallClamp
        ? 2.68
        : isDragonMount
        ? 2.58
        : isTallHopper
        ? 2.62
        : isTallNova
        ? 2.56
        : isTallEcho
        ? 2.52
        : 2.38;
      const targetWidth = isLandscape
        ? isDragonMount
          ? 2.42
          : 1.55
        : isDragonMount
        ? 2.35
        : 1.75;
      const distH = targetHeight / 2 / Math.tan(rad / 2);
      const distW = targetWidth / 2 / (aspect * Math.tan(rad / 2));
      const dist = Math.max(distH, distW) + (isLandscape ? 0.14 : 0.22);
      const visW = 2 * dist * Math.tan(rad / 2) * aspect;

      const shiftRight = isLandscape
        ? visW * (isDragonMount ? 0.19 : 0.22)
        : visW * (isDragonMount ? 0.12 : 0.14);
      const targetY = isLandscape
        ? isTallClamp
          ? isShortLandscape
            ? 0.67
            : 0.70
          : isDragonMount
          ? isShortLandscape
            ? 0.62
            : 0.65
          : isTallHopper
          ? isShortLandscape
            ? 0.65
            : 0.68
          : isTallNova
          ? isShortLandscape
            ? 0.62
            : 0.64
          : isTallEcho
          ? isShortLandscape
            ? 0.60
            : 0.62
          : isShortLandscape
          ? 0.56
          : 0.58
        : isTallChar || isDragonMount
        ? 0.22
        : 0.14;
      const camY = isLandscape
        ? isTallClamp
          ? isShortLandscape
            ? 0.96
            : 0.99
          : isDragonMount
          ? isShortLandscape
            ? 0.92
            : 0.95
          : isTallHopper
          ? isShortLandscape
            ? 0.94
            : 0.97
          : isTallNova
          ? isShortLandscape
            ? 0.91
            : 0.93
          : isTallEcho
          ? isShortLandscape
            ? 0.89
            : 0.91
          : isShortLandscape
          ? 0.86
          : 0.88
        : isTallChar || isDragonMount
        ? 0.60
        : 0.52;

      heroTarget.set(shiftRight, targetY, 0);
      camera.position.set(shiftRight, camY, dist);
      camera.lookAt(heroTarget);
      camera.updateProjectionMatrix();

      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.5));
      renderer.setSize(w, h);
    };

    state.updateCamera = updateCamera;
    updateCamera();
    const resizeObserver = new ResizeObserver(updateCamera);
    resizeObserver.observe(container);

    let lastPointerX = 0;
    const dom = renderer.domElement;
    dom.style.touchAction = 'none';

    const onPointerDown = (e: PointerEvent) => {
      state.isDragging = true;
      lastPointerX = e.clientX;
      try {
        dom.setPointerCapture?.(e.pointerId);
      } catch {}
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!state.isDragging) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      state.targetYaw += dx * 0.014;
      renderLoopRef.current?.requestRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!state.isDragging) return;
      state.isDragging = false;
      try {
        dom.releasePointerCapture?.(e.pointerId);
      } catch {}
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      updateCamera();
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('webglcontextlost', handleContextLost, false);
    dom.addEventListener('webglcontextrestored', handleContextRestored, false);

    const originTarget = new THREE.Vector3(0, 0.62, 0);

    const renderFrame = (dt: number, elapsed: number) => {
      if (autoSpinRef.current && !state.isDragging) {
        state.targetYaw += dt * 0.95;
      }

      state.currentYaw = THREE.MathUtils.damp(state.currentYaw, state.targetYaw, 10, dt);
      state.turntable.rotation.y = state.currentYaw;

      stage.update(dt, elapsed);

      // Update LoL-inspired Swap Particle Burst & Rune Shockwave
      if (burstActive) {
        burstElapsed += dt;
        const p = Math.min(1, burstElapsed / SWAP_BURST_DURATION_SEC);

        if (p >= 1) {
          burstActive = false;
          shardInst.visible = false;
          ringInner.visible = false;
          ringRune.visible = false;
          burstBeam.visible = false;
          accentPointLight.intensity = 1.45;
        } else {
          // 1. Expanding inner shockwave ring
          const r1Scale = 0.75 + p * 3.1;
          ringInner.scale.setScalar(r1Scale);
          ringInnerMat.opacity = Math.pow(1 - p, 1.55) * 0.92;

          // 2. Rotating hex rune ring
          const r2Scale = 0.65 + p * 2.35;
          ringRune.scale.setScalar(r2Scale);
          ringRune.rotation.z = elapsed * 2.8 + p * 2.2;
          ringRuneMat.opacity = Math.pow(1 - p, 1.35) * 0.78;

          // 3. Brief vertical lock-in beam flash
          if (p < 0.52) {
            const bp = p / 0.52;
            const beamS = 1.08 - bp * 0.72;
            burstBeam.visible = true;
            burstBeam.scale.set(beamS, 0.9 + bp * 0.35, beamS);
            beamMat.opacity = (1 - bp) * 0.42;
          } else {
            burstBeam.visible = false;
          }

          // 4. Shards spiral & soar outward
          const fade = Math.pow(1 - p, 1.25);
          for (let i = 0; i < SWAP_SHARD_COUNT; i++) {
            sPx[i] += sVx[i] * dt;
            sPz[i] += sVz[i] * dt;
            sPy[i] += sVy[i] * dt;
            sVx[i] *= 1 - dt * 1.9;
            sVz[i] *= 1 - dt * 1.9;
            sVy[i] -= 1.35 * dt;

            const swirlAng = sSwirl[i] * dt;
            const cosS = Math.cos(swirlAng);
            const sinS = Math.sin(swirlAng);
            const rx = sPx[i] * cosS - sPz[i] * sinS;
            const rz = sPx[i] * sinS + sPz[i] * cosS;
            sPx[i] = rx;
            sPz[i] = rz;

            _shardDummy.position.set(sPx[i], Math.max(0.02, sPy[i]), sPz[i]);
            _shardDummy.rotation.set(
              elapsed * 6.5 + sPhase[i],
              elapsed * 4.8 + sPhase[i],
              sPhase[i] * 0.5
            );
            const sc = Math.max(0.01, sScale0[i] * fade);
            _shardDummy.scale.setScalar(sc);
            _shardDummy.updateMatrix();
            shardInst.setMatrixAt(i, _shardDummy.matrix);
          }
          shardInst.instanceMatrix.needsUpdate = true;

          // 5. Dynamic burst accent flash
          accentPointLight.intensity = 1.45 + Math.max(0, 1 - p * 1.8) * 2.8;
        }
      }

      const nowMs = performance.now();
      const burstRemainingMs = actionBurstRef.current - nowMs;
      const isBursting = burstRemainingMs > 0;
      const burstProgress = isBursting
        ? THREE.MathUtils.clamp(1 - burstRemainingMs / 1800, 0, 1)
        : 0;

      if (subjectTypeRef.current === 'character' && state.activeCharacter) {
        const nodes = state.activeCharacter;
        const cId = charIdRef.current;
        const baseCharY = nodes.baseY;

        if (isBursting) {
          resetCharacterWalkPosture(nodes, { keepHead: true, keepArms: true, keepLegs: false });
          nodes.mesh.position.set(0, baseCharY, 0);
          nodes.mesh.rotation.set(0, 0, 0);

          if (cId === 'vektor') {
            if (burstProgress < 0.22) {
              const prep = Math.sin((burstProgress / 0.22) * Math.PI * 0.5);
              nodes.mesh.position.y = baseCharY - prep * 0.04;
              nodes.mesh.rotation.set(prep * 0.24, -prep * 0.35, 0);
              if (nodes.leftLeg) nodes.leftLeg.rotation.set(0.35 * prep, 0, 0);
              if (nodes.rightLeg) nodes.rightLeg.rotation.set(-0.42 * prep, 0, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(0.55 * prep, 0, -0.34);
              if (nodes.rightArm) nodes.rightArm.rotation.set(0.55 * prep, 0, 0.34);
              if (nodes.head) nodes.head.rotation.set(-0.14 * prep, 0.22 * prep, 0);
            } else if (burstProgress < 0.72) {
              const spinT = (burstProgress - 0.22) / 0.50;
              const arc = Math.sin(spinT * Math.PI);
              nodes.mesh.position.y = baseCharY + arc * 0.24;
              nodes.mesh.rotation.set(0.10, spinT * Math.PI * 4, arc * 0.08);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.35, 0.25, -0.45);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.65, -0.25, 0.55);
              if (nodes.leftLeg) nodes.leftLeg.rotation.set(0.45 * arc, 0, -0.10);
              if (nodes.rightLeg) nodes.rightLeg.rotation.set(-0.35 * arc, 0, 0.10);
              if (nodes.head) nodes.head.rotation.set(-0.10, 0, 0);
            } else {
              const settleT = (burstProgress - 0.72) / 0.28;
              const punch = Math.sin(settleT * Math.PI * 0.5);
              nodes.mesh.position.y = baseCharY + (1 - settleT) * 0.05;
              nodes.mesh.rotation.set(0.08 * (1 - settleT), -0.24 * punch, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.45 * punch, 0.15, -0.24);
              if (nodes.rightArm) nodes.rightArm.rotation.set(0.35 * punch, 0, 0.42);
              if (nodes.head) nodes.head.rotation.set(-0.08, 0.24 * punch, 0);
            }
          } else if (cId === 'bastion') {
            if (burstProgress < 0.32) {
              const raise = Math.sin((burstProgress / 0.32) * Math.PI * 0.5);
              nodes.mesh.position.y = baseCharY + raise * 0.08;
              if (nodes.torso)
                nodes.torso.scale.set(1 + raise * 0.04, 1 + raise * 0.05, 1 + raise * 0.04);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-raise * 2.25, 0, -0.34);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-raise * 2.25, 0, 0.34);
              if (nodes.head) nodes.head.rotation.set(-0.18 * raise, 0, 0);
            } else if (burstProgress < 0.48) {
              const slam = (burstProgress - 0.32) / 0.16;
              const squash = Math.sin(slam * Math.PI);
              nodes.mesh.position.y = baseCharY - squash * 0.04;
              if (nodes.torso)
                nodes.torso.scale.set(1 + squash * 0.09, 1 - squash * 0.07, 1 + squash * 0.09);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-2.25 + slam * 2.55, 0, -0.34);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-2.25 + slam * 2.55, 0, 0.34);
              if (nodes.head) nodes.head.rotation.set(0.14 * squash, 0, 0);
            } else {
              const roarT = (burstProgress - 0.48) / 0.52;
              const roar = Math.sin(roarT * Math.PI);
              const shake = Math.sin(elapsed * 28) * 0.025 * roar;
              nodes.mesh.position.y = baseCharY + roar * 0.03;
              nodes.mesh.rotation.set(-0.08 * roar, 0, shake);
              if (nodes.torso)
                nodes.torso.scale.set(1 + roar * 0.05, 1 + roar * 0.04, 1 + roar * 0.05);
              if (nodes.leftArm)
                nodes.leftArm.rotation.set(-0.75 * roar, 0.25, -0.78 * roar - 0.26);
              if (nodes.rightArm)
                nodes.rightArm.rotation.set(-0.75 * roar, -0.25, 0.78 * roar + 0.26);
              if (nodes.head) nodes.head.rotation.set(-0.34 * roar, shake * 1.5, 0);
              if (nodes.leftHorn) nodes.leftHorn.rotation.set(shake * 0.8, 0, -0.04 * roar);
              if (nodes.rightHorn) nodes.rightHorn.rotation.set(shake * 0.8, 0, 0.04 * roar);
            }
          } else if (cId === 'sprout') {
            if (burstProgress < 0.68) {
              const spinT = burstProgress / 0.68;
              const arc = Math.sin(spinT * Math.PI);
              nodes.mesh.position.y = baseCharY + arc * 0.26;
              nodes.mesh.rotation.set(
                0,
                spinT * Math.PI * 2,
                Math.sin(spinT * Math.PI * 2) * 0.08
              );
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.65 * arc - 0.4, 0, -0.45);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-1.65 * arc - 0.4, 0, 0.45);
              if (nodes.head)
                nodes.head.rotation.set(-0.14 * arc, 0, Math.sin(elapsed * 8) * 0.12);
            } else {
              const cheerT = (burstProgress - 0.68) / 0.32;
              const bounce = Math.abs(Math.sin(cheerT * Math.PI * 2)) * 0.07;
              nodes.mesh.position.y = baseCharY + bounce;
              if (nodes.leftArm)
                nodes.leftArm.rotation.set(-2.1, 0, -0.38 + Math.sin(elapsed * 16) * 0.20);
              if (nodes.rightArm)
                nodes.rightArm.rotation.set(-2.1, 0, 0.38 - Math.sin(elapsed * 16) * 0.20);
              if (nodes.head)
                nodes.head.rotation.set(
                  -0.08,
                  Math.sin(elapsed * 9) * 0.12,
                  Math.sin(elapsed * 7) * 0.08
                );
            }
            if (nodes.sproutTop)
              nodes.sproutTop.rotation.set(
                Math.sin(elapsed * 12) * 0.14,
                0,
                Math.cos(elapsed * 9) * 0.16
              );
            if (nodes.leafStem) nodes.leafStem.rotation.set(Math.sin(elapsed * 13) * 0.08, 0, 0);
            if (nodes.leftLeaf)
              nodes.leftLeaf.rotation.set(Math.sin(elapsed * 14) * 0.16, 0, -0.18);
            if (nodes.rightLeaf)
              nodes.rightLeaf.rotation.set(Math.sin(elapsed * 14 + 0.8) * 0.16, 0, 0.18);
          } else if (cId === 'prism') {
            const lift = Math.sin(burstProgress * Math.PI);
            const turn = Math.sin(Math.min(1, burstProgress * 1.15) * Math.PI * 0.5);
            nodes.mesh.position.y = baseCharY + lift * 0.24;
            nodes.mesh.rotation.set(
              -0.06 * lift,
              turn * Math.PI * 2,
              Math.sin(elapsed * 3.5) * 0.04 * lift
            );
            if (nodes.torso) nodes.torso.scale.set(1.02, 1.03, 1.02);
            if (nodes.leftArm)
              nodes.leftArm.rotation.set(-0.85 * lift - 0.15, 0.45 * lift, -0.45 - 0.35 * lift);
            if (nodes.rightArm)
              nodes.rightArm.rotation.set(-0.85 * lift - 0.15, -0.45 * lift, 0.45 + 0.35 * lift);
            if (nodes.leftLeg) nodes.leftLeg.rotation.set(0.18 * lift, 0, -0.06);
            if (nodes.rightLeg) nodes.rightLeg.rotation.set(-0.10 * lift, 0, 0.06);
            if (nodes.head)
              nodes.head.rotation.set(-0.10 * lift, Math.sin(elapsed * 4) * 0.12, 0.06 * lift);
          } else if (cId === 'fuse') {
            if (burstProgress < 0.30) {
              const charge = Math.sin((burstProgress / 0.30) * Math.PI * 0.5);
              nodes.mesh.position.set(
                Math.sin(elapsed * 55) * 0.015,
                baseCharY - charge * 0.04,
                0
              );
              nodes.mesh.rotation.set(charge * 0.16, 0, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-0.65 * charge, 0.35, -0.35);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.65 * charge, -0.35, 0.35);
              if (nodes.head) nodes.head.rotation.set(0.18 * charge, 0, 0);
            } else {
              const blastT = (burstProgress - 0.30) / 0.70;
              const arc = Math.sin(blastT * Math.PI);
              nodes.mesh.position.set(Math.sin(elapsed * 60) * 0.02 * arc, baseCharY + arc * 0.22, 0);
              nodes.mesh.rotation.set(-0.12 * arc, 0, Math.sin(elapsed * 40) * 0.03 * arc);
              if (nodes.leftArm)
                nodes.leftArm.rotation.set(-2.35 * arc - 0.2, 0, -0.32 - arc * 0.22);
              if (nodes.rightArm)
                nodes.rightArm.rotation.set(-2.35 * arc - 0.2, 0, 0.32 + arc * 0.22);
              if (nodes.head)
                nodes.head.rotation.set(-0.36 * arc, Math.sin(elapsed * 12) * 0.10, 0);
            }
          } else if (cId === 'aegis') {
            const brace = Math.sin(Math.min(1, burstProgress / 0.35) * Math.PI * 0.5);
            const bash =
              burstProgress > 0.35 ? Math.sin(((burstProgress - 0.35) / 0.65) * Math.PI) : 0;
            nodes.mesh.position.y = baseCharY + bash * 0.09;
            nodes.mesh.rotation.set(-0.05 * bash, 0.28 * brace - 0.18 * bash, 0);
            if (nodes.leftArm) {
              nodes.leftArm.rotation.set(-0.95 - bash * 0.25, 0.42, -0.18);
            }
            if (nodes.rightArm) {
              nodes.rightArm.rotation.set(-0.45 - bash * 1.15, 0, 0.28 + bash * 0.14);
            }
            if (nodes.aegisKiteShield) {
              nodes.aegisKiteShield.rotation.set(
                0.08 - bash * 0.18,
                -0.24 - bash * 0.16,
                0.10 * bash
              );
            }
            if (nodes.head) {
              nodes.head.rotation.set(-0.10 * bash, -0.18 * brace, 0);
            }
            if (nodes.aegisShield) {
              nodes.aegisShield.rotation.z = elapsed * 3.2;
            }
          } else if (cId === 'hopper') {
            const cycle = (burstProgress * 2.0) % 1.0;
            if (cycle < 0.28) {
              const crouch = Math.sin((cycle / 0.28) * Math.PI);
              const sq = 1.0 - crouch * 0.48;
              applyHopperSpringLeg(nodes.leftLeg, sq);
              applyHopperSpringLeg(nodes.rightLeg, sq);
              nodes.mesh.position.y = baseCharY - (1 - sq) * HOPPER_SPRING_HEIGHT;
              nodes.mesh.rotation.set(crouch * 0.12, 0, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-0.65 * crouch, 0, -0.32);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.65 * crouch, 0, 0.32);
              if (nodes.leftEar) nodes.leftEar.rotation.set(-0.24, 0.10, 0.44);
              if (nodes.rightEar) nodes.rightEar.rotation.set(-0.24, -0.10, -0.44);
            } else {
              const airT = (cycle - 0.28) / 0.72;
              const arc = Math.sin(airT * Math.PI);
              const stretch = 1.0 + arc * 0.44;
              applyHopperSpringLeg(nodes.leftLeg, stretch);
              applyHopperSpringLeg(nodes.rightLeg, stretch);
              if (nodes.leftLeg) nodes.leftLeg.rotation.set(arc * 0.24, 0, -0.08);
              if (nodes.rightLeg) nodes.rightLeg.rotation.set(arc * 0.24, 0, 0.08);
              nodes.mesh.position.y = baseCharY + arc * 0.38;
              nodes.mesh.rotation.set(-arc * 0.16, 0, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.85 * arc - 0.3, 0, -0.45);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-1.85 * arc - 0.3, 0, 0.45);
              if (nodes.leftEar) nodes.leftEar.rotation.set(-0.48, 0.10, 0.26);
              if (nodes.rightEar) nodes.rightEar.rotation.set(-0.48, -0.10, -0.26);
            }
            if (nodes.head) {
              nodes.head.rotation.set(-0.10, Math.sin(elapsed * 6) * 0.10, 0);
            }
          } else if (cId === 'echo') {
            if (burstProgress < 0.46) {
              const spinT = burstProgress / 0.46;
              const arc = Math.sin(spinT * Math.PI);
              nodes.mesh.position.y = baseCharY + arc * 0.16;
              nodes.mesh.rotation.set(0, spinT * Math.PI * 2, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.6, 0, -0.42);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-1.6, 0, 0.42);
            } else {
              const lockT = Math.sin(((burstProgress - 0.46) / 0.54) * Math.PI);
              nodes.mesh.position.y = baseCharY;
              nodes.mesh.rotation.set(0.05 * lockT, -0.24 * lockT, 0);
              if (nodes.leftArm)
                nodes.leftArm.rotation.set(-1.25 * lockT - 0.2, 0.38 * lockT, -0.26);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.55 * lockT, -0.24, 0.46);
              if (nodes.leftLeg) nodes.leftLeg.rotation.set(-0.24 * lockT, 0, -0.04);
              if (nodes.rightLeg) nodes.rightLeg.rotation.set(0.26 * lockT, 0, 0.04);
              if (nodes.head) nodes.head.rotation.set(-0.08 * lockT, 0.22 * lockT, 0);
            }
          } else if (cId === 'clamp') {
            const swing = Math.sin(burstProgress * Math.PI);
            nodes.mesh.position.y = baseCharY + swing * 0.05;
            nodes.mesh.rotation.set(0.05 * swing, -0.14 * swing, 0);
            if (nodes.leftArm) nodes.leftArm.rotation.set(0.32 * swing, 0, -0.34);
            if (nodes.rightArm) nodes.rightArm.rotation.set(-1.85 * swing - 0.2, 0.18, 0.38);
            if (nodes.head) nodes.head.rotation.set(-0.08 * swing, 0.14 * swing, 0);
            if (nodes.clampRig) {
              const rig = nodes.clampRig;
              const segBRotX = swing * 0.16;
              rig.cranePivot.rotation.set(swing * 0.46, -swing * 0.05, 0);
              rig.segB.rotation.set(segBRotX, 0, 0);
              updateClampCranePistons(rig, segBRotX);
              rig.clawHead.rotation.set(0.04 - swing * 0.36, -0.06, 0.04);
              const jawClamp =
                burstProgress < 0.42 ? 0.36 : -0.14 + Math.sin(elapsed * 16) * 0.08;
              rig.leftJaw.rotation.set(0, 0, -jawClamp);
              rig.rightJaw.rotation.set(0, 0, jawClamp);
            }
          } else if (cId === 'nova') {
            const lift = Math.sin(burstProgress * Math.PI);
            nodes.mesh.position.y = baseCharY + lift * 0.22;
            nodes.mesh.rotation.set(0.08 * lift, 0, 0);
            const novaMats = nodes.mesh.userData.novaEnergyMats as NovaEnergyMaterials | undefined;
            applyNovaSalvoAnimation(
              nodes.novaRig || undefined,
              novaMats,
              burstProgress,
              elapsed,
              1.1
            );
            if (nodes.rightArm) nodes.rightArm.rotation.set(-1.35, 0.12, 0.28);
            if (nodes.leftArm) nodes.leftArm.rotation.set(-0.35, -0.08, -0.32);
            if (nodes.head) nodes.head.rotation.set(-0.18 * lift, 0, 0);
          }

          setRobotVisorExpression(
            nodes.mesh,
            cId === 'nova' || cId === 'fuse' || cId === 'bastion' || cId === 'echo'
              ? 'special'
              : 'victory'
          );
        } else if (isWalkingRef.current) {
          const walkMotion = animateCharacterWalk(cId, elapsed, nodes);
          nodes.mesh.position.set(0, baseCharY + Math.max(-0.02, walkMotion.bounceY), 0);
          nodes.mesh.rotation.set(walkMotion.bodyPitchX, 0, walkMotion.bodyRollZ);
          const blinkCycle = elapsed % 4.1;
          setRobotVisorExpression(nodes.mesh, blinkCycle < 0.15 ? 'blink' : 'idle');
        } else {
          resetCharacterWalkPosture(nodes, { keepHead: true, keepArms: true, keepLegs: false });
          const idleMotion = animateCharacterIdleQuirks(cId, elapsed, nodes);
          // Clamp any upward hover quirk so boots stand firmly planted on the Y=0 hangar floor
          nodes.mesh.position.set(0, baseCharY + Math.min(0, idleMotion.offsetY), 0);
          nodes.mesh.rotation.set(idleMotion.bodyPitchX, 0, idleMotion.bodyRollZ);
          if (cId === 'aegis' && nodes.aegisShield) {
            nodes.aegisShield.rotation.z = elapsed * 0.45;
          }
          const blinkCycle = elapsed % 4.1;
          setRobotVisorExpression(nodes.mesh, blinkCycle < 0.15 ? 'blink' : 'idle');
        }

        if (cId === 'bastion') {
          const bastionMats = nodes.mesh.userData.bastionEnergyMats as
            | BastionEnergyMaterials
            | undefined;
          if (bastionMats) {
            const surge = isBursting ? 1.15 : isWalkingRef.current ? 0.35 : 0.10;
            updateBastionLavaFlow(bastionMats, elapsed, surge, false);
          }
        } else if (cId === 'sprout') {
          const sproutMats = nodes.mesh.userData.sproutEnergyMats as
            | {
                bioLimeGlow: THREE.MeshStandardMaterial;
                bioCoreGlow: THREE.MeshStandardMaterial;
                coreGlass: THREE.MeshStandardMaterial;
              }
            | undefined;
          if (sproutMats) {
            const bioWave = Math.sin(elapsed * (isBursting ? 9.5 : 2.4)) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.78 : 0;
            sproutMats.bioLimeGlow.emissiveIntensity = 1.65 + bioWave * 0.30 + burstBoost;
            sproutMats.bioCoreGlow.emissiveIntensity = 1.95 + bioWave * 0.34 + burstBoost * 0.9;
            sproutMats.coreGlass.emissiveIntensity = 0.35 + bioWave * 0.16 + burstBoost * 0.45;
          }
        } else if (cId === 'prism') {
          const prismMats = nodes.mesh.userData.prismEnergyMats as
            | {
                cyanGlow: THREE.MeshStandardMaterial;
                cyanCrystalOuter: THREE.MeshStandardMaterial;
                cyanCrystalCore: THREE.MeshStandardMaterial;
                pinkCrystalOuter: THREE.MeshStandardMaterial;
                pinkCrystalCore: THREE.MeshStandardMaterial;
              }
            | undefined;
          if (prismMats) {
            const waveCyan = Math.sin(elapsed * (isBursting ? 9.5 : 2.6)) * 0.5 + 0.5;
            const wavePink = Math.sin(elapsed * (isBursting ? 9.5 : 2.1) + 0.9) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.88 : 0;
            prismMats.cyanGlow.emissiveIntensity = 1.75 + waveCyan * 0.30 + burstBoost;
            prismMats.cyanCrystalCore.emissiveIntensity = 1.54 + waveCyan * 0.30 + burstBoost * 0.95;
            prismMats.cyanCrystalOuter.emissiveIntensity = 0.22 + waveCyan * 0.10 + burstBoost * 0.36;
            prismMats.pinkCrystalCore.emissiveIntensity = 1.32 + wavePink * 0.24 + burstBoost * 0.85;
            prismMats.pinkCrystalOuter.emissiveIntensity = 0.22 + wavePink * 0.10 + burstBoost * 0.34;
          }
        } else if (cId === 'fuse') {
          const fuseMats = nodes.mesh.userData.fuseEnergyMats as
            | {
                luminousYellow: THREE.MeshStandardMaterial;
                luminousHot: THREE.MeshStandardMaterial;
                electricYellow: THREE.MeshStandardMaterial;
              }
            | undefined;
          if (fuseMats) {
            const voltWave = Math.sin(elapsed * (isBursting ? 12.0 : 3.2)) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.95 : 0;
            fuseMats.luminousYellow.emissiveIntensity = 1.72 + voltWave * 0.32 + burstBoost;
            fuseMats.luminousHot.emissiveIntensity = 2.15 + voltWave * 0.42 + burstBoost * 1.15;
          }
          updateFuseLightningArcs(
            nodes.mesh,
            elapsed,
            isBursting ? 1.15 : isWalkingRef.current ? 0.72 : 0.58
          );
        } else if (cId === 'aegis') {
          const aegisMats = nodes.mesh.userData.aegisEnergyMats as
            | {
                cyanEmissive: THREE.MeshStandardMaterial;
                cyanHotCore: THREE.MeshStandardMaterial;
                cyanCrystalOuter: THREE.MeshStandardMaterial;
                cyanCrystalCore: THREE.MeshStandardMaterial;
                dorsalHexMat: THREE.ShaderMaterial;
              }
            | undefined;
          if (aegisMats) {
            const cyanWave = Math.sin(elapsed * (isBursting ? 9.5 : 2.5)) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.88 : 0;
            aegisMats.cyanEmissive.emissiveIntensity = 1.68 + cyanWave * 0.28 + burstBoost;
            aegisMats.cyanHotCore.emissiveIntensity = 2.15 + cyanWave * 0.34 + burstBoost * 0.95;
            aegisMats.cyanCrystalCore.emissiveIntensity = 1.72 + cyanWave * 0.30 + burstBoost * 0.90;
            aegisMats.cyanCrystalOuter.emissiveIntensity = 0.32 + cyanWave * 0.12 + burstBoost * 0.38;
            if (aegisMats.dorsalHexMat?.uniforms) {
              aegisMats.dorsalHexMat.uniforms.uTime.value = elapsed;
              aegisMats.dorsalHexMat.uniforms.uIntensity.value =
                (isBursting ? 1.42 : 0.96) + cyanWave * 0.12;
            }
          }
        } else if (cId === 'hopper') {
          const hopperMats = nodes.mesh.userData.hopperEnergyMats as
            | {
                pinkEmissive: THREE.MeshStandardMaterial;
                pinkHotCore: THREE.MeshStandardMaterial;
                pinkSpringMetallic: THREE.MeshStandardMaterial;
                pinkCrystalCore: THREE.MeshStandardMaterial;
                pinkCrystalOuter: THREE.MeshStandardMaterial;
                earPanelMat: THREE.MeshStandardMaterial;
                bootPropulsionMat: THREE.MeshStandardMaterial;
              }
            | undefined;
          if (hopperMats) {
            const pinkWave = Math.sin(elapsed * (isBursting ? 10.5 : 2.6)) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.85 : isWalkingRef.current ? 0.32 : 0;
            hopperMats.pinkEmissive.emissiveIntensity = 1.66 + pinkWave * 0.28 + burstBoost;
            hopperMats.pinkHotCore.emissiveIntensity = 2.15 + pinkWave * 0.34 + burstBoost * 0.9;
            hopperMats.pinkSpringMetallic.emissiveIntensity =
              0.78 + pinkWave * 0.24 + burstBoost * 0.85;
            hopperMats.pinkCrystalCore.emissiveIntensity =
              1.82 + pinkWave * 0.30 + burstBoost * 0.85;
            hopperMats.pinkCrystalOuter.emissiveIntensity =
              0.32 + pinkWave * 0.12 + burstBoost * 0.36;
            hopperMats.earPanelMat.emissiveIntensity = 1.44 + pinkWave * 0.22 + burstBoost * 0.55;
            hopperMats.bootPropulsionMat.emissiveIntensity =
              1.82 + pinkWave * 0.28 + burstBoost * 1.1;
          }
        } else if (cId === 'echo') {
          if (isBursting && nodes.dishGroup) {
            nodes.dishGroup.rotation.set(0.22, 0.06 + Math.sin(elapsed * 8.0) * 0.55, -0.26);
          }
          const echoMats = nodes.mesh.userData.echoEnergyMats as
            | {
                cyanEmissive: THREE.MeshStandardMaterial;
                cyanHotCore: THREE.MeshStandardMaterial;
                cyanCrystalCore: THREE.MeshStandardMaterial;
                cyanCrystalOuter: THREE.MeshStandardMaterial;
                dishRimMat: THREE.MeshStandardMaterial;
                dishBeaconMat: THREE.MeshStandardMaterial;
                cableMat: THREE.MeshStandardMaterial;
                waveEmblemMat: THREE.MeshStandardMaterial;
                sonarRingMat: THREE.MeshBasicMaterial;
              }
            | undefined;
          if (echoMats) {
            const cyanWave = Math.sin(elapsed * (isBursting ? 10.5 : 2.8)) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.92 : isWalkingRef.current ? 0.26 : 0;
            echoMats.cyanEmissive.emissiveIntensity = 1.72 + cyanWave * 0.28 + burstBoost;
            echoMats.cyanHotCore.emissiveIntensity = 2.24 + cyanWave * 0.36 + burstBoost * 1.05;
            echoMats.cyanCrystalCore.emissiveIntensity = 1.56 + cyanWave * 0.28 + burstBoost * 0.90;
            echoMats.cyanCrystalOuter.emissiveIntensity = 0.30 + cyanWave * 0.12 + burstBoost * 0.38;
            echoMats.dishRimMat.emissiveIntensity = 1.84 + cyanWave * 0.32 + burstBoost * 1.10;
            echoMats.dishBeaconMat.emissiveIntensity = 2.30 + cyanWave * 0.42 + burstBoost * 1.30;
            echoMats.cableMat.emissiveIntensity = 1.62 + cyanWave * 0.28 + burstBoost * 0.85;
            echoMats.waveEmblemMat.emissiveIntensity = 1.86 + cyanWave * 0.34 + burstBoost * 0.95;

            if (nodes.echoSonarWaveGroup) {
              nodes.echoSonarWaveGroup.visible = isBursting;
              if (isBursting) {
                const pulsePhase = (burstProgress * 2.0) % 1.0;
                const ringScale = 0.72 + pulsePhase * 1.48;
                echoMats.sonarRingMat.opacity = Math.sin(pulsePhase * Math.PI) * 0.70;
                if (nodes.echoSonarGroundRing) {
                  nodes.echoSonarGroundRing.scale.set(ringScale, ringScale, 1);
                }
                if (nodes.echoSonarChestWave) {
                  const chestScale = 0.66 + pulsePhase * 1.32;
                  nodes.echoSonarChestWave.scale.set(chestScale, chestScale, chestScale);
                }
              } else {
                echoMats.sonarRingMat.opacity = 0;
              }
            }
          }
        } else if (cId === 'clamp') {
          const clampMats = nodes.mesh.userData.clampEnergyMats as ClampEnergyMaterials | undefined;
          if (clampMats) {
            const cyanWave = Math.sin(elapsed * (isBursting ? 11.0 : 2.8)) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.96 : isWalkingRef.current ? 0.28 : 0;
            clampMats.cyanEmissive.emissiveIntensity = 1.78 + cyanWave * 0.28 + burstBoost;
            clampMats.cyanHotCore.emissiveIntensity = 2.30 + cyanWave * 0.36 + burstBoost * 1.1;
            clampMats.cyanGlassOuter.emissiveIntensity = 0.32 + cyanWave * 0.12 + burstBoost * 0.38;
          }
        } else if (cId === 'nova' && !isBursting) {
          const novaMats = nodes.mesh.userData.novaEnergyMats as NovaEnergyMaterials | undefined;
          if (novaMats) {
            const solarWave = Math.sin(elapsed * (isWalkingRef.current ? 6.5 : 2.8)) * 0.5 + 0.5;
            const walkBoost = isWalkingRef.current ? 0.26 : 0;
            novaMats.solarEmissive.emissiveIntensity = 2.05 + solarWave * 0.30 + walkBoost;
            novaMats.solarHotCore.emissiveIntensity = 2.55 + solarWave * 0.38 + walkBoost * 1.05;
            novaMats.solarGlassOuter.emissiveIntensity = 0.45 + solarWave * 0.14 + walkBoost * 0.35;
            novaMats.launcherIndicatorMat.emissiveIntensity =
              1.85 + solarWave * 0.30 + walkBoost * 0.85;
          }
        }
      } else if (subjectTypeRef.current === 'mount' && state.activeMount) {
        const mType = mountTypeRef.current;
        const mMesh = state.activeMount;
        const mountMotion = animateMountMesh(
          mMesh,
          mType,
          !isBursting && isWalkingRef.current,
          elapsed,
          isBursting
            ? mType === 'blue_raptor'
              ? { inGame: false, jumpProgress: burstProgress }
              : { inGame: false, attackActive: true, attackProgress: burstProgress }
            : { inGame: false }
        );
        const airLift =
          isBursting && mType === 'blue_raptor'
            ? Math.sin(THREE.MathUtils.clamp((burstProgress - 0.2) / 0.72, 0, 1) * Math.PI) * 0.32
            : 0;
        const baseMountY = (mMesh.userData.spotlightBaseY as number) || 0;
        const bounceOffset = isBursting || isWalkingRef.current
          ? Math.max(-0.02, mountMotion.bounceY + airLift)
          : Math.min(0, mountMotion.bounceY);
        mMesh.position.y = baseMountY + bounceOffset;
        mMesh.rotation.set(mountMotion.riderPitchX * 0.5, 0, mountMotion.riderRollZ * 0.5);
      } else if (subjectTypeRef.current === 'item' && state.activeItem) {
        const { pivot, baseY, baseScale } = state.activeItem;
        const iType = itemTypeRef.current;
        const hover = Math.sin(elapsed * 2.8) * 0.048;

        if (isBursting) {
          const hop = Math.sin(burstProgress * Math.PI) * 0.18;
          const pulseScale = baseScale * (1 + Math.sin(burstProgress * Math.PI) * 0.16);
          pivot.scale.setScalar(pulseScale);
          pivot.position.y = baseY + hop;
          pivot.rotation.y = burstProgress * Math.PI * 2;
          pivot.rotation.z = Math.sin(burstProgress * Math.PI * 6) * 0.14;
        } else if (iType === 'egg') {
          pivot.scale.setScalar(baseScale);
          const eggPhase = elapsed % 2.2;
          if (eggPhase < 0.9) {
            const env = Math.sin((eggPhase / 0.9) * Math.PI);
            pivot.rotation.z = Math.sin(elapsed * 42) * 0.18 * env;
            pivot.position.y = baseY + Math.abs(Math.sin(elapsed * 32)) * 0.045 * env;
          } else {
            pivot.rotation.z = 0;
            pivot.position.y = baseY + hover * 0.5;
          }
          pivot.rotation.y = Math.sin(elapsed * 1.1) * 0.16;
        } else {
          pivot.scale.setScalar(baseScale);
          pivot.position.y = baseY + hover;
          pivot.rotation.y = Math.sin(elapsed * 1.15) * 0.22;
          pivot.rotation.z = Math.sin(elapsed * 1.9) * 0.04;
        }
      }

      if (!isRendererContextLost(renderer)) {
        try {
          updateStylizedLightingContext('studio', camera, keyLight.position, originTarget);
          renderer.render(scene, camera);
        } catch {}
      }
    };

    const renderLoop = startViewerRenderLoop({
      element: container,
      targetFps: resolveUiViewerTargetFps(45, prefs),
      screenGroup: screenGroup ?? undefined,
      pauseOnModal,
      onFrame: renderFrame,
    });
    renderLoopRef.current = renderLoop;

    return () => {
      renderLoop.stop();
      renderLoopRef.current = null;
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('webglcontextlost', handleContextLost);
      dom.removeEventListener('webglcontextrestored', handleContextRestored);

      stage.dispose();
      disposeObjectSafely(scene);
      shadowTex.dispose();
      envRT?.dispose();

      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(dom)) {
        container.removeChild(dom);
      }
      sceneRefs.current = null;
    };
  }, [pauseOnModal, screenGroup]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.scene.background = new THREE.Color(isDark ? 0x040a17 : 0x0f2547);
    if (refs.scene.fog instanceof THREE.FogExp2) {
      refs.scene.fog.color.setHex(isDark ? 0x071226 : 0x162d52);
    }
    refs.stage.setTheme(isDark);
    renderLoopRef.current?.requestRender();
  }, [isDark]);

  // Swap inspected 3D subject cleanly on the flush Y=0 deck + emit secondary-color swap particles
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    while (refs.subjectContainer.children.length > 0) {
      const old = refs.subjectContainer.children[0];
      refs.subjectContainer.remove(old);
      disposeObjectSafely(old);
    }
    refs.activeCharacter = null;
    refs.activeMount = null;
    refs.activeItem = null;

    let accentHex = 0x38bdf8;
    let secondaryHex = 0x38bdf8;
    let secondaryGlowHex = 0x60a5fa;

    if (subjectType === 'character') {
      const charDef = CHARACTERS[charId] || CHARACTERS.vektor;
      const neonStr = getCharacterNeonColor(charId);
      accentHex = parseInt(neonStr.replace('#', '0x'), 16);

      const secPalette = CHARACTER_SECONDARY_COLORS[charId] || CHARACTER_SECONDARY_COLORS.vektor;
      secondaryHex = secPalette.primary;
      secondaryGlowHex = secPalette.glow;

      const mesh = createBombermanMesh(charDef);
      mesh.scale.setScalar(1.06);
      mesh.position.set(0, 0, 0);

      const parts = extractCharacterAnimParts(mesh);
      const legMinY = measureCharacterBootMinY(mesh, parts);
      const baseY = -legMinY;
      mesh.position.y = baseY;
      mesh.userData.spotlightBaseY = baseY;

      refs.subjectContainer.add(mesh);

      refs.activeCharacter = {
        mesh,
        baseY,
        ...parts,
        aegisShield: mesh.getObjectByName('aegisShield') || null,
        echoSonarWaveGroup: mesh.getObjectByName('echoSonarWaveGroup') || null,
        echoSonarGroundRing: mesh.getObjectByName('echoSonarGroundRing') || null,
        echoSonarChestWave: mesh.getObjectByName('echoSonarChestWave') || null,
      };
      refs.targetYaw = 0.24;
      refs.updateCamera?.();
      refs.triggerSwapBurst(secondaryHex, secondaryGlowHex);
    } else if (subjectType === 'mount') {
      accentHex =
        MOUNT_ACCENT_COLORS[mountType] ||
        parseInt((MOUNTS[mountType]?.accent || '#38bdf8').replace('#', '0x'), 16);

      const mesh = createMountMesh(mountType);
      mesh.scale.setScalar(0.70);
      mesh.position.set(0, 0, 0);
      mesh.updateMatrixWorld(true);

      _measureBox.setFromObject(mesh);
      if (!_measureBox.isEmpty()) {
        _measureBox.getSize(_measureSize);
        const maxPlanar = Math.max(_measureSize.x, _measureSize.z);
        const maxPlanarCap = mountType === 'frost_dragon' ? 2.25 : 1.48;
        if (maxPlanar > maxPlanarCap) {
          mesh.scale.multiplyScalar(maxPlanarCap / maxPlanar);
          mesh.updateMatrixWorld(true);
          _measureBox.setFromObject(mesh);
        }
        const baseY = -_measureBox.min.y;
        mesh.position.y = baseY;
        mesh.userData.spotlightBaseY = baseY;
      } else {
        mesh.userData.spotlightBaseY = 0;
      }

      refs.subjectContainer.add(mesh);
      refs.activeMount = mesh;
      refs.targetYaw = 0.48;
      refs.updateCamera?.();
    } else {
      accentHex = ITEM_ACCENT_COLORS[itemType] || 0xfacc15;

      const root = createPowerUpMesh(itemType);
      const floorBase = root.getObjectByName('itemFloorBase');
      if (floorBase) {
        floorBase.visible = false;
      }

      const pivot = root.getObjectByName('itemVisualPivot') || root;
      pivot.position.set(0, 0, 0);
      pivot.rotation.set(0, 0, 0);
      pivot.scale.setScalar(1);
      root.updateMatrixWorld(true);

      _measureBox.setFromObject(pivot);
      let normalizedScale = 1.9;
      let targetCenterY = 0.60;

      if (!_measureBox.isEmpty()) {
        _measureBox.getSize(_measureSize);
        _measureBox.getCenter(_measureCenter);
        const maxDim = Math.max(_measureSize.x, _measureSize.y, _measureSize.z, 0.25);
        normalizedScale = THREE.MathUtils.clamp(0.86 / maxDim, 1.45, 2.35);
        targetCenterY = 0.60 - _measureCenter.y * normalizedScale;
      }

      pivot.scale.setScalar(normalizedScale);
      pivot.position.set(0, targetCenterY, 0);

      refs.subjectContainer.add(root);
      refs.activeItem = {
        root,
        pivot,
        baseY: targetCenterY,
        baseScale: normalizedScale,
      };
      refs.targetYaw = 0.26;
      refs.updateCamera?.();
    }

    refs.stage.setAccentColor(accentHex);
    refs.rimLight.color.setHex(accentHex);
    refs.accentPointLight.color.setHex(
      subjectType === 'character' ? secondaryGlowHex : accentHex
    );

    renderLoopRef.current?.requestRender();
  }, [subjectType, charId, mountType, itemType]);

  return (
    <div className={`relative select-none overflow-hidden touch-none ${className}`}>
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
      />

      {!hideFloatingControls && (
        <div className="absolute bottom-5 left-6 flex items-center gap-1.5 z-10 pointer-events-auto">
          {subjectType !== 'item' && (
            <button
              type="button"
              onClick={() => setInternalWalking((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl font-ui font-black text-[11px] flex items-center gap-1.5 cursor-pointer border-2 border-[#0F2B5B] dark:border-[#335596] shadow-[0_2px_0_#0F2B5B] dark:shadow-[0_2px_0_#040812] transition-colors ${
                isWalking
                  ? 'bg-[#10B981] text-white'
                  : 'bg-white dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-100 hover:bg-[#D1FAE5] dark:hover:bg-emerald-950'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>{isPt ? 'ANDAR' : 'WALK'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActionBurstUntil(performance.now() + 1400)}
            className="px-3 py-1.5 rounded-xl mb-btn-gold font-ui font-black text-[11px] flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>POSE</span>
          </button>

          <button
            type="button"
            onClick={() => setInternalSpin((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl font-ui font-black text-[11px] flex items-center gap-1.5 cursor-pointer border-2 border-[#0F2B5B] dark:border-[#335596] shadow-[0_2px_0_#0F2B5B] dark:shadow-[0_2px_0_#040812] transition-colors ${
              autoSpin
                ? 'bg-[#1668F0] text-white'
                : 'bg-white dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-100 hover:bg-[#FEF08A] dark:hover:bg-sky-900'
            }`}
          >
            <RotateCw className={`w-3.5 h-3.5 ${autoSpin ? 'animate-spin' : ''}`} />
            <span>{isPt ? 'GIRAR' : 'SPIN'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

