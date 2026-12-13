/**
 * MechaBombers - Exclusive Full-Screen 3D Showcase Stage
 * Renders a full-bleed mecha hangar stage with the inspected subject (character,
 * mount, or power-up item) framed cleanly on the LEFT side of the viewport so
 * the right-side info window never overlaps it.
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
import { createStylizedMaterial, updateStylizedLightingContext } from '../graphics/stylizedLighting';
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

const _moteDummy = new THREE.Object3D();
const _measureBox = new THREE.Box3();
const _measureSize = new THREE.Vector3();
const _measureCenter = new THREE.Vector3();

function createHangarBackdropTexture(isDark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (isDark) {
      grad.addColorStop(0.0, '#040a17');
      grad.addColorStop(0.45, '#0b1833');
      grad.addColorStop(0.78, '#13274f');
      grad.addColorStop(1.0, '#1c325e');
    } else {
      grad.addColorStop(0.0, '#38bdf8');
      grad.addColorStop(0.42, '#bae6fd');
      grad.addColorStop(0.78, '#e0f2fe');
      grad.addColorStop(1.0, '#fef3c7');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHangarFloorTexture(isDark: boolean, maxAniso: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.52);
    if (isDark) {
      bgGrad.addColorStop(0, '#1b2c4c');
      bgGrad.addColorStop(0.45, '#111d35');
      bgGrad.addColorStop(1, '#091122');
    } else {
      bgGrad.addColorStop(0, '#f8fafc');
      bgGrad.addColorStop(0.45, '#dbeafe');
      bgGrad.addColorStop(1, '#93c5fd');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(15, 43, 91, 0.10)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    const ringRadii = [145, 220, 320, 440];
    ringRadii.forEach((r, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle =
        idx === 1
          ? isDark
            ? 'rgba(250, 204, 21, 0.35)'
            : 'rgba(234, 179, 8, 0.45)'
          : isDark
          ? 'rgba(125, 211, 252, 0.22)'
          : 'rgba(29, 78, 216, 0.2)';
      ctx.lineWidth = idx === 1 ? 5 : 2.5;
      if (idx === 2) ctx.setLineDash([18, 14]);
      else ctx.setLineDash([]);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 43, 91, 0.22)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rIn = i % 2 === 0 ? 238 : 252;
      const rOut = 278;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(10, 18, 36, 0.58)');
    grad.addColorStop(0.55, 'rgba(10, 18, 36, 0.22)');
    grad.addColorStop(1.0, 'rgba(10, 18, 36, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

  useEffect(() => {
    if (poseBurstCount > 0) {
      setActionBurstUntil(performance.now() + 1800);
      renderLoopRef.current?.requestRender();
    }
  }, [poseBurstCount]);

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
    bgTex: THREE.Texture;
    floorTex: THREE.Texture;
    floorMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial;
    maxAniso: number;
    turntable: THREE.Group;
    subjectContainer: THREE.Group;
    pedestalRingMat: THREE.MeshBasicMaterial;
    archAccentMat: THREE.MeshBasicMaterial;
    rimLight: THREE.DirectionalLight;
    accentPointLight: THREE.PointLight;
    underGlowMat: THREE.MeshBasicMaterial;
    moteMat: THREE.MeshBasicMaterial;
    targetYaw: number;
    currentYaw: number;
    isDragging: boolean;
    heroTarget: THREE.Vector3;
    activeCharacter: (CharacterAnimParts & {
      mesh: THREE.Group;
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
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth || 640, 240);
    const height = Math.max(container.clientHeight || 480, 240);

    const scene = new THREE.Scene();
    const bgTex = createHangarBackdropTexture(isDarkRef.current);
    scene.background = bgTex;
    scene.fog = new THREE.FogExp2(isDarkRef.current ? 0x0b1833 : 0xdbeafe, 0.022);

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
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.25);
    keyLight.position.set(3.4, 5.8, 5.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.86);
    fillLight.position.set(-4.2, 2.6, 3.4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.35);
    rimLight.position.set(-0.6, 3.6, -4.6);
    scene.add(rimLight);

    const accentPointLight = new THREE.PointLight(0x38bdf8, 1.45, 4.8, 1.8);
    accentPointLight.position.set(0.55, 0.92, 1.35);
    scene.add(accentPointLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createHangarFloorTexture(isDarkRef.current, maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.72,
      metalness: 0.14,
    });
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(16, 64), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.16;
    scene.add(floorMesh);

    const archGroup = new THREE.Group();
    scene.add(archGroup);
    const frameMat = createStylizedMaterial('metal', {
      color: isDarkRef.current ? 0x1e293b : 0x334155,
    });
    const archAccentMat = new THREE.MeshBasicMaterial({ color: 0x00d2ff });

    const ribDepths = [-2.2, -3.8, -5.6, -7.6];
    ribDepths.forEach((zPos, i) => {
      const span = 2.65 + i * 0.85;
      const heightArch = 2.65 + i * 0.42;
      const rib = new THREE.Group();
      rib.position.set(0.45, -0.16, zPos);

      const colGeo = new THREE.BoxGeometry(0.24, heightArch, 0.34);
      const leftCol = new THREE.Mesh(colGeo, frameMat);
      leftCol.position.set(-span, heightArch / 2, 0);
      leftCol.rotation.z = -0.12;
      rib.add(leftCol);

      const rightCol = new THREE.Mesh(colGeo, frameMat);
      rightCol.position.set(span, heightArch / 2, 0);
      rightCol.rotation.z = 0.12;
      rib.add(rightCol);

      const topBeam = new THREE.Mesh(
        new THREE.BoxGeometry(span * 1.94, 0.22, 0.32),
        frameMat
      );
      topBeam.position.set(0, heightArch, 0);
      rib.add(topBeam);

      const stripGeo = new THREE.BoxGeometry(0.065, heightArch * 0.78, 0.07);
      const leftStrip = new THREE.Mesh(stripGeo, archAccentMat);
      leftStrip.position.set(-span + 0.14, heightArch * 0.46, 0.16);
      leftStrip.rotation.z = -0.12;
      rib.add(leftStrip);

      const rightStrip = new THREE.Mesh(stripGeo, archAccentMat);
      rightStrip.position.set(span - 0.14, heightArch * 0.46, 0.16);
      rightStrip.rotation.z = 0.12;
      rib.add(rightStrip);

      const topStrip = new THREE.Mesh(
        new THREE.BoxGeometry(span * 1.2, 0.055, 0.07),
        archAccentMat
      );
      topStrip.position.set(0, heightArch - 0.1, 0.16);
      rib.add(topStrip);

      archGroup.add(rib);
    });

    const moteCount = 26;
    const moteGeo = new THREE.OctahedronGeometry(0.04, 0);
    const moteMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
    });
    const moteInstanced = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    scene.add(moteInstanced);
    const moteSeeds = Array.from({ length: moteCount }, (_, i) => ({
      x: ((i * 1.93) % 7.4) - 3.7,
      baseY: 0.2 + ((i * 0.67) % 2.8),
      z: -0.6 - ((i * 0.91) % 5.6),
      speed: 0.35 + (i % 5) * 0.11,
      phase: i * 1.37,
    }));

    const turntable = new THREE.Group();
    scene.add(turntable);

    const pedBaseMat = createStylizedMaterial('painted_armor', { color: 0xf8fafc });
    const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 0.16, 8), pedBaseMat);
    pedBase.position.y = -0.08;
    turntable.add(pedBase);

    const pedTopMat = createStylizedMaterial('metal', { color: 0x1e293b });
    const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.02, 8), pedTopMat);
    pedTop.position.y = -0.002;
    turntable.add(pedTop);

    const pedestalRingMat = new THREE.MeshBasicMaterial({ color: 0x00d2ff });
    const pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.026, 12, 48), pedestalRingMat);
    pedestalRing.rotation.x = Math.PI / 2;
    pedestalRing.position.y = 0.008;
    turntable.add(pedestalRing);

    const underGlowMat = new THREE.MeshBasicMaterial({
      color: 0x00d2ff,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const underGlow = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.18, 48), underGlowMat);
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = -0.152;
    scene.add(underGlow);

    const shadowTex = createRadialContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.012;
    turntable.add(contactShadow);

    const subjectContainer = new THREE.Group();
    turntable.add(subjectContainer);

    const heroTarget = new THREE.Vector3(0, 0.62, 0);

    const state = {
      scene,
      bgTex,
      floorTex,
      floorMat,
      maxAniso,
      turntable,
      subjectContainer,
      pedestalRingMat,
      archAccentMat,
      rimLight,
      accentPointLight,
      underGlowMat,
      moteMat,
      targetYaw: 0.24,
      currentYaw: 0.24,
      isDragging: false,
      heroTarget,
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
      const distH = (targetHeight / 2) / Math.tan(rad / 2);
      const distW = (targetWidth / 2) / (aspect * Math.tan(rad / 2));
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

      for (let i = 0; i < moteCount; i++) {
        const s = moteSeeds[i];
        const yOffset = ((s.baseY + elapsed * s.speed) % 3.2) + 0.15;
        _moteDummy.position.set(
          s.x + Math.sin(elapsed * 0.9 + s.phase) * 0.18,
          yOffset,
          s.z
        );
        _moteDummy.rotation.set(elapsed * 0.7 + s.phase, elapsed * 1.1, 0);
        const pulse = 0.7 + Math.sin(elapsed * 2.2 + s.phase) * 0.3;
        _moteDummy.scale.setScalar(pulse);
        _moteDummy.updateMatrix();
        moteInstanced.setMatrixAt(i, _moteDummy.matrix);
      }
      moteInstanced.instanceMatrix.needsUpdate = true;

      const nowMs = performance.now();
      const burstRemainingMs = actionBurstRef.current - nowMs;
      const isBursting = burstRemainingMs > 0;
      const burstProgress = isBursting ? THREE.MathUtils.clamp(1 - burstRemainingMs / 1800, 0, 1) : 0;

      if (subjectTypeRef.current === 'character' && state.activeCharacter) {
        const nodes = state.activeCharacter;
        const cId = charIdRef.current;

        if (isBursting) {
          resetCharacterWalkPosture(nodes, { keepHead: true, keepArms: true, keepLegs: false });
          nodes.mesh.position.y = 0;
          nodes.mesh.rotation.set(0, 0, 0);

          if (cId === 'vektor') {
            // Supersonic Dash Windup -> Double Cyber Spin -> Heroic Strike
            if (burstProgress < 0.22) {
              const prep = Math.sin((burstProgress / 0.22) * Math.PI * 0.5);
              nodes.mesh.position.y = -prep * 0.05;
              nodes.mesh.rotation.set(prep * 0.24, -prep * 0.35, 0);
              if (nodes.leftLeg) nodes.leftLeg.rotation.set(0.35 * prep, 0, 0);
              if (nodes.rightLeg) nodes.rightLeg.rotation.set(-0.42 * prep, 0, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(0.55 * prep, 0, -0.34);
              if (nodes.rightArm) nodes.rightArm.rotation.set(0.55 * prep, 0, 0.34);
              if (nodes.head) nodes.head.rotation.set(-0.14 * prep, 0.22 * prep, 0);
            } else if (burstProgress < 0.72) {
              const spinT = (burstProgress - 0.22) / 0.50;
              const arc = Math.sin(spinT * Math.PI);
              nodes.mesh.position.y = arc * 0.24;
              nodes.mesh.rotation.set(0.10, spinT * Math.PI * 4, arc * 0.08);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.35, 0.25, -0.45);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.65, -0.25, 0.55);
              if (nodes.leftLeg) nodes.leftLeg.rotation.set(0.45 * arc, 0, -0.10);
              if (nodes.rightLeg) nodes.rightLeg.rotation.set(-0.35 * arc, 0, 0.10);
              if (nodes.head) nodes.head.rotation.set(-0.10, 0, 0);
            } else {
              const settleT = (burstProgress - 0.72) / 0.28;
              const punch = Math.sin(settleT * Math.PI * 0.5);
              nodes.mesh.position.y = (1 - settleT) * 0.05;
              nodes.mesh.rotation.set(0.08 * (1 - settleT), -0.24 * punch, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.45 * punch, 0.15, -0.24);
              if (nodes.rightArm) nodes.rightArm.rotation.set(0.35 * punch, 0, 0.42);
              if (nodes.head) nodes.head.rotation.set(-0.08, 0.24 * punch, 0);
            }
          } else if (cId === 'bastion') {
            // Magma Titan Gauntlet Overhead Slam -> Volcanic Roar
            if (burstProgress < 0.32) {
              const raise = Math.sin((burstProgress / 0.32) * Math.PI * 0.5);
              nodes.mesh.position.y = raise * 0.08;
              if (nodes.torso) nodes.torso.scale.set(1 + raise * 0.04, 1 + raise * 0.05, 1 + raise * 0.04);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-raise * 2.25, 0, -0.34);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-raise * 2.25, 0, 0.34);
              if (nodes.head) nodes.head.rotation.set(-0.18 * raise, 0, 0);
            } else if (burstProgress < 0.48) {
              const slam = (burstProgress - 0.32) / 0.16;
              const squash = Math.sin(slam * Math.PI);
              nodes.mesh.position.y = -squash * 0.06;
              if (nodes.torso) nodes.torso.scale.set(1 + squash * 0.09, 1 - squash * 0.07, 1 + squash * 0.09);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-2.25 + slam * 2.55, 0, -0.34);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-2.25 + slam * 2.55, 0, 0.34);
              if (nodes.head) nodes.head.rotation.set(0.14 * squash, 0, 0);
            } else {
              const roarT = (burstProgress - 0.48) / 0.52;
              const roar = Math.sin(roarT * Math.PI);
              const shake = Math.sin(elapsed * 28) * 0.025 * roar;
              nodes.mesh.position.y = roar * 0.03;
              nodes.mesh.rotation.set(-0.08 * roar, 0, shake);
              if (nodes.torso) nodes.torso.scale.set(1 + roar * 0.05, 1 + roar * 0.04, 1 + roar * 0.05);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-0.75 * roar, 0.25, -0.78 * roar - 0.26);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.75 * roar, -0.25, 0.78 * roar + 0.26);
              if (nodes.head) nodes.head.rotation.set(-0.34 * roar, shake * 1.5, 0);
              if (nodes.leftHorn) nodes.leftHorn.rotation.set(shake * 0.8, 0, -0.04 * roar);
              if (nodes.rightHorn) nodes.rightHorn.rotation.set(shake * 0.8, 0, 0.04 * roar);
            }
          } else if (cId === 'sprout') {
            // Joyful Botanical Twirl-Leap & Leaf Bloom
            if (burstProgress < 0.68) {
              const spinT = burstProgress / 0.68;
              const arc = Math.sin(spinT * Math.PI);
              nodes.mesh.position.y = arc * 0.26;
              nodes.mesh.rotation.set(0, spinT * Math.PI * 2, Math.sin(spinT * Math.PI * 2) * 0.08);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.65 * arc - 0.4, 0, -0.45);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-1.65 * arc - 0.4, 0, 0.45);
              if (nodes.head) nodes.head.rotation.set(-0.14 * arc, 0, Math.sin(elapsed * 8) * 0.12);
            } else {
              const cheerT = (burstProgress - 0.68) / 0.32;
              const bounce = Math.abs(Math.sin(cheerT * Math.PI * 2)) * 0.07;
              nodes.mesh.position.y = bounce;
              if (nodes.leftArm) nodes.leftArm.rotation.set(-2.1, 0, -0.38 + Math.sin(elapsed * 16) * 0.20);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-2.1, 0, 0.38 - Math.sin(elapsed * 16) * 0.20);
              if (nodes.head) nodes.head.rotation.set(-0.08, Math.sin(elapsed * 9) * 0.12, Math.sin(elapsed * 7) * 0.08);
            }
            if (nodes.sproutTop) nodes.sproutTop.rotation.set(Math.sin(elapsed * 12) * 0.14, 0, Math.cos(elapsed * 9) * 0.16);
            if (nodes.leafStem) nodes.leafStem.rotation.set(Math.sin(elapsed * 13) * 0.08, 0, 0);
            if (nodes.leftLeaf) nodes.leftLeaf.rotation.set(Math.sin(elapsed * 14) * 0.16, 0, -0.18);
            if (nodes.rightLeaf) nodes.rightLeaf.rotation.set(Math.sin(elapsed * 14 + 0.8) * 0.16, 0, 0.18);
          } else if (cId === 'prism') {
            // Royal Crystal Levitation & Aristocratic Flourish
            const lift = Math.sin(burstProgress * Math.PI);
            const turn = Math.sin(Math.min(1, burstProgress * 1.15) * Math.PI * 0.5);
            nodes.mesh.position.y = 0.04 + lift * 0.24;
            nodes.mesh.rotation.set(-0.06 * lift, turn * Math.PI * 2, Math.sin(elapsed * 3.5) * 0.04 * lift);
            if (nodes.torso) nodes.torso.scale.set(1.02, 1.03, 1.02);
            if (nodes.leftArm) nodes.leftArm.rotation.set(-0.85 * lift - 0.15, 0.45 * lift, -0.45 - 0.35 * lift);
            if (nodes.rightArm) nodes.rightArm.rotation.set(-0.85 * lift - 0.15, -0.45 * lift, 0.45 + 0.35 * lift);
            if (nodes.leftLeg) nodes.leftLeg.rotation.set(0.18 * lift, 0, -0.06);
            if (nodes.rightLeg) nodes.rightLeg.rotation.set(-0.10 * lift, 0, 0.06);
            if (nodes.head) nodes.head.rotation.set(-0.10 * lift, Math.sin(elapsed * 4) * 0.12, 0.06 * lift);
          } else if (cId === 'fuse') {
            // High-Voltage Overcharge Squat -> Electric Surge Burst
            if (burstProgress < 0.30) {
              const charge = Math.sin((burstProgress / 0.30) * Math.PI * 0.5);
              nodes.mesh.position.set(Math.sin(elapsed * 55) * 0.015, -charge * 0.05, 0);
              nodes.mesh.rotation.set(charge * 0.16, 0, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-0.65 * charge, 0.35, -0.35);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.65 * charge, -0.35, 0.35);
              if (nodes.head) nodes.head.rotation.set(0.18 * charge, 0, 0);
            } else {
              const blastT = (burstProgress - 0.30) / 0.70;
              const arc = Math.sin(blastT * Math.PI);
              nodes.mesh.position.set(Math.sin(elapsed * 60) * 0.02 * arc, arc * 0.22, 0);
              nodes.mesh.rotation.set(-0.12 * arc, 0, Math.sin(elapsed * 40) * 0.03 * arc);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-2.35 * arc - 0.2, 0, -0.32 - arc * 0.22);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-2.35 * arc - 0.2, 0, 0.32 + arc * 0.22);
              if (nodes.head) nodes.head.rotation.set(-0.36 * arc, Math.sin(elapsed * 12) * 0.10, 0);
            }
          } else if (cId === 'aegis') {
            // Vanguard Shield Guard Brace -> Heroic Shield-Bash & Dorsal Ring Spin
            const brace = Math.sin(Math.min(1, burstProgress / 0.35) * Math.PI * 0.5);
            const bash = burstProgress > 0.35 ? Math.sin(((burstProgress - 0.35) / 0.65) * Math.PI) : 0;
            nodes.mesh.position.y = bash * 0.09;
            nodes.mesh.rotation.set(-0.05 * bash, 0.28 * brace - 0.18 * bash, 0);
            if (nodes.leftArm) {
              nodes.leftArm.rotation.set(-0.95 - bash * 0.25, 0.42, -0.18);
            }
            if (nodes.rightArm) {
              nodes.rightArm.rotation.set(-0.45 - bash * 1.15, 0, 0.28 + bash * 0.14);
            }
            if (nodes.aegisKiteShield) {
              nodes.aegisKiteShield.rotation.set(0.08 - bash * 0.18, -0.24 - bash * 0.16, 0.10 * bash);
            }
            if (nodes.head) {
              nodes.head.rotation.set(-0.10 * bash, -0.18 * brace, 0);
            }
            if (nodes.aegisShield) {
              nodes.aegisShield.rotation.z = elapsed * 3.2;
            }
          } else if (cId === 'hopper') {
            // Spring-Coil Crouch-to-Super-Leap Showcase Pose
            const cycle = (burstProgress * 2.0) % 1.0;
            if (cycle < 0.28) {
              const crouch = Math.sin((cycle / 0.28) * Math.PI);
              const sq = 1.0 - crouch * 0.48;
              applyHopperSpringLeg(nodes.leftLeg, sq);
              applyHopperSpringLeg(nodes.rightLeg, sq);
              nodes.mesh.position.y = -(1 - sq) * HOPPER_SPRING_HEIGHT;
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
              nodes.mesh.position.y = arc * 0.38;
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
            // Recon Spin -> Tactical Comms Lock & Sonar Broadcast
            if (burstProgress < 0.46) {
              const spinT = burstProgress / 0.46;
              const arc = Math.sin(spinT * Math.PI);
              nodes.mesh.position.y = arc * 0.16;
              nodes.mesh.rotation.set(0, spinT * Math.PI * 2, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.6, 0, -0.42);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-1.6, 0, 0.42);
            } else {
              const lockT = Math.sin(((burstProgress - 0.46) / 0.54) * Math.PI);
              nodes.mesh.position.y = 0;
              nodes.mesh.rotation.set(0.05 * lockT, -0.24 * lockT, 0);
              if (nodes.leftArm) nodes.leftArm.rotation.set(-1.25 * lockT - 0.2, 0.38 * lockT, -0.26);
              if (nodes.rightArm) nodes.rightArm.rotation.set(-0.55 * lockT, -0.24, 0.46);
              if (nodes.leftLeg) nodes.leftLeg.rotation.set(-0.24 * lockT, 0, -0.04);
              if (nodes.rightLeg) nodes.rightLeg.rotation.set(0.26 * lockT, 0, 0.04);
              if (nodes.head) nodes.head.rotation.set(-0.08 * lockT, 0.22 * lockT, 0);
            }
          } else if (cId === 'clamp') {
            // Overhead Hydraulic Crane Strike & Pincer Snap
            const swing = Math.sin(burstProgress * Math.PI);
            nodes.mesh.position.y = swing * 0.05;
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
              const jawClamp = burstProgress < 0.42 ? 0.36 : -0.14 + Math.sin(elapsed * 16) * 0.08;
              rig.leftJaw.rotation.set(0, 0, -jawClamp);
              rig.rightJaw.rotation.set(0, 0, jawClamp);
            }
          } else if (cId === 'nova') {
            // Meteor Bombardment Hover Salvo
            const lift = Math.sin(burstProgress * Math.PI);
            nodes.mesh.position.y = 0.06 + lift * 0.20;
            nodes.mesh.rotation.set(0.08 * lift, 0, 0);
            const novaMats = nodes.mesh.userData.novaEnergyMats as NovaEnergyMaterials | undefined;
            applyNovaSalvoAnimation(nodes.novaRig || undefined, novaMats, burstProgress, elapsed, 1.1);
            if (nodes.rightArm) {
              nodes.rightArm.rotation.set(-1.35, 0.12, 0.28);
            }
            if (nodes.leftArm) {
              nodes.leftArm.rotation.set(-0.35, -0.08, -0.32);
            }
            if (nodes.head) {
              nodes.head.rotation.set(-0.18 * lift, 0, 0);
            }
          }

          setRobotVisorExpression(
            nodes.mesh,
            cId === 'nova' || cId === 'fuse' || cId === 'bastion' || cId === 'echo'
              ? 'special'
              : 'victory'
          );
        } else if (isWalkingRef.current) {
          const walkMotion = animateCharacterWalk(cId, elapsed, nodes);
          nodes.mesh.position.y = walkMotion.bounceY;
          nodes.mesh.rotation.set(walkMotion.bodyPitchX, 0, walkMotion.bodyRollZ);
          const blinkCycle = elapsed % 4.1;
          setRobotVisorExpression(nodes.mesh, blinkCycle < 0.15 ? 'blink' : 'idle');
        } else {
          resetCharacterWalkPosture(nodes, { keepHead: true, keepArms: true, keepLegs: false });
          const idleMotion = animateCharacterIdleQuirks(cId, elapsed, nodes);
          nodes.mesh.position.y = idleMotion.offsetY;
          nodes.mesh.rotation.set(idleMotion.bodyPitchX, 0, idleMotion.bodyRollZ);
          if (cId === 'aegis' && nodes.aegisShield) {
            nodes.aegisShield.rotation.z = elapsed * 0.45;
          }
          const blinkCycle = elapsed % 4.1;
          setRobotVisorExpression(nodes.mesh, blinkCycle < 0.15 ? 'blink' : 'idle');
        }

        if (cId === 'bastion') {
          const bastionMats = nodes.mesh.userData.bastionEnergyMats as BastionEnergyMaterials | undefined;
          if (bastionMats) {
            const surge = isBursting ? 1.15 : isWalkingRef.current ? 0.35 : 0.10;
            updateBastionLavaFlow(bastionMats, elapsed, surge, false);
          }
        } else if (cId === 'sprout') {
          const sproutMats = nodes.mesh.userData.sproutEnergyMats as
            | {
                bioLimeGlow: THREE.MeshStandardMaterial;
                bioCoreGlow: THREE.MeshStandardMaterial;
                coreGlass: THREE.MeshPhysicalMaterial;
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
                cyanCrystalOuter: THREE.MeshPhysicalMaterial;
                cyanCrystalCore: THREE.MeshStandardMaterial;
                pinkCrystalOuter: THREE.MeshPhysicalMaterial;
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
          updateFuseLightningArcs(nodes.mesh, elapsed, isBursting ? 1.15 : isWalkingRef.current ? 0.72 : 0.58);
        } else if (cId === 'aegis') {
          const aegisMats = nodes.mesh.userData.aegisEnergyMats as
            | {
                cyanEmissive: THREE.MeshStandardMaterial;
                cyanHotCore: THREE.MeshStandardMaterial;
                cyanCrystalOuter: THREE.MeshPhysicalMaterial;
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
              aegisMats.dorsalHexMat.uniforms.uIntensity.value = (isBursting ? 1.42 : 0.96) + cyanWave * 0.12;
            }
          }
        } else if (cId === 'hopper') {
          const hopperMats = nodes.mesh.userData.hopperEnergyMats as
            | {
                pinkEmissive: THREE.MeshStandardMaterial;
                pinkHotCore: THREE.MeshStandardMaterial;
                pinkSpringMetallic: THREE.MeshPhysicalMaterial;
                pinkCrystalCore: THREE.MeshStandardMaterial;
                pinkCrystalOuter: THREE.MeshPhysicalMaterial;
                earPanelMat: THREE.MeshStandardMaterial;
                bootPropulsionMat: THREE.MeshStandardMaterial;
              }
            | undefined;
          if (hopperMats) {
            const pinkWave = Math.sin(elapsed * (isBursting ? 10.5 : 2.6)) * 0.5 + 0.5;
            const burstBoost = isBursting ? 0.85 : isWalkingRef.current ? 0.32 : 0;
            hopperMats.pinkEmissive.emissiveIntensity = 1.66 + pinkWave * 0.28 + burstBoost;
            hopperMats.pinkHotCore.emissiveIntensity = 2.15 + pinkWave * 0.34 + burstBoost * 0.9;
            hopperMats.pinkSpringMetallic.emissiveIntensity = 0.78 + pinkWave * 0.24 + burstBoost * 0.85;
            hopperMats.pinkCrystalCore.emissiveIntensity = 1.82 + pinkWave * 0.30 + burstBoost * 0.85;
            hopperMats.pinkCrystalOuter.emissiveIntensity = 0.32 + pinkWave * 0.12 + burstBoost * 0.36;
            hopperMats.earPanelMat.emissiveIntensity = 1.44 + pinkWave * 0.22 + burstBoost * 0.55;
            hopperMats.bootPropulsionMat.emissiveIntensity = 1.82 + pinkWave * 0.28 + burstBoost * 1.1;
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
                cyanCrystalOuter: THREE.MeshPhysicalMaterial;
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
        mMesh.position.y = baseMountY + Math.max(-0.04, mountMotion.bounceY + airLift);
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

      disposeObjectSafely(scene);
      state.bgTex.dispose();
      state.floorTex.dispose();
      shadowTex.dispose();
      envRT.dispose();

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
    const nextBgTex = createHangarBackdropTexture(isDark);
    const prevBg = refs.bgTex;
    refs.scene.background = nextBgTex;
    refs.bgTex = nextBgTex;
    prevBg.dispose();

    if (refs.scene.fog instanceof THREE.FogExp2) {
      refs.scene.fog.color.setHex(isDark ? 0x0b1833 : 0xdbeafe);
    }

    const nextFloorTex = createHangarFloorTexture(isDark, refs.maxAniso);
    const prevFloor = refs.floorTex;
    refs.floorMat.map = nextFloorTex;
    refs.floorMat.needsUpdate = true;
    refs.floorTex = nextFloorTex;
    prevFloor.dispose();

    renderLoopRef.current?.requestRender();
  }, [isDark]);

  // Swap inspected 3D subject cleanly inside full-screen WebGL hangar stage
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

    if (subjectType === 'character') {
      const charDef = CHARACTERS[charId] || CHARACTERS.vektor;
      const neonStr = getCharacterNeonColor(charId);
      accentHex = parseInt(neonStr.replace('#', '0x'), 16);

      const mesh = createBombermanMesh(charDef);
      mesh.scale.setScalar(1.06);
      mesh.position.set(0, 0, 0);
      refs.subjectContainer.add(mesh);

      refs.activeCharacter = {
        mesh,
        ...extractCharacterAnimParts(mesh),
        aegisShield: mesh.getObjectByName('aegisShield') || null,
        echoSonarWaveGroup: mesh.getObjectByName('echoSonarWaveGroup') || null,
        echoSonarGroundRing: mesh.getObjectByName('echoSonarGroundRing') || null,
        echoSonarChestWave: mesh.getObjectByName('echoSonarChestWave') || null,
      };
      refs.targetYaw = 0.24;
      refs.updateCamera?.();
      refs.updateCamera?.();
    } else if (subjectType === 'mount') {
      accentHex =
        MOUNT_ACCENT_COLORS[mountType] ||
        parseInt((MOUNTS[mountType]?.accent || '#38bdf8').replace('#', '0x'), 16);

      const mesh = createMountMesh(mountType);
      mesh.scale.setScalar(0.70);
      mesh.position.set(0, 0, 0);
      mesh.updateMatrixWorld(true);

      // Fit wide-winged or long mounts (e.g. Borealis wings / Mogumogu drill) neatly on the left stage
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
        // Keep feet seated cleanly on top of the hangar turntable
        const baseY = Math.max(0, -_measureBox.min.y);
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

    refs.pedestalRingMat.color.setHex(accentHex);
    refs.archAccentMat.color.setHex(accentHex);
    refs.underGlowMat.color.setHex(accentHex);
    refs.moteMat.color.setHex(accentHex);
    refs.rimLight.color.setHex(accentHex);
    refs.accentPointLight.color.setHex(accentHex);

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
