/**
 * MechaBombers - ArenaPreview3D
 * Renders the authentic real-time 3D game arena and surrounding scenery:
 * - Persistent single WebGLRenderer lifecycle (prevents WebGL context exhaustion on theme cycling).
 * - Dynamic camera framing to guarantee the ENTIRE scenario (arena + surrounding environment)
 *   fits completely inside the preview on any device (mobile, tablet, desktop).
 * - Real floor texture per theme with zero cross-context texture invalidation.
 * - Perimeter stadium border walls & corner light pylons.
 * - Indestructible pillars (ZERO soft/destructible blocks).
 * - Surrounding thematic 3D scenery (trees, volcanoes, factories, ruins, Tokyo towers, etc.).
 * - Interactive orbit drag, pinch/wheel zoom, and reset framing controls.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { ArenaTheme } from '../game/types';
import { getArenaFloorMaps, getStadiumCurbMaps } from '../graphics/textureGenerator';
import { cloneTextureWithRepeat } from '../graphics/textures/textureCache';
import {
  getSharedPillarMaterials,
  getHighDefPillarGeometry,
  getHighDefPillarOutlineGeometry,
  getOutlineMaterial,
} from '../graphics/models';
import {
  createArenaBackground,
  createArenaBackgroundAsync,
  isArenaBackgroundLoaded,
  ArenaBackgroundController,
} from '../graphics/arenaBackgrounds';
import { appResourceManager } from '../graphics/appResourceManager';
import { BlackHoleLensingPipeline } from '../graphics/blackHoleLensingPass';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
  ViewerGraphicsPrefs,
  ViewerRenderLoopHandle,
} from '../graphics/uiViewerUtils';

interface ArenaPreview3DProps {
  theme: ArenaTheme;
  arenaSize?: number;
  cols?: number;
  rows?: number;
  showPillars?: boolean;
  language?: 'pt' | 'en';
  className?: string;
  onClick?: () => void;
  interactive?: boolean;
  showOverlayControls?: boolean;
}

function warmObjectTextures(renderer: THREE.WebGLRenderer, root: THREE.Object3D): void {
  if (isRendererContextLost(renderer)) return;
  const seen = new Set<THREE.Texture>();
  const uploadTex = (tex: unknown) => {
    if (tex && (tex as THREE.Texture).isTexture && !seen.has(tex as THREE.Texture)) {
      seen.add(tex as THREE.Texture);
      try {
        renderer.initTexture(tex as THREE.Texture);
      } catch {}
    }
  };
  root.traverse((obj) => {
    const matOrList = (obj as THREE.Mesh).material;
    if (!matOrList) return;
    const mats = Array.isArray(matOrList) ? matOrList : [matOrList];
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i] as THREE.MeshStandardMaterial & {
        alphaMap?: THREE.Texture | null;
        aoMap?: THREE.Texture | null;
        bumpMap?: THREE.Texture | null;
      };
      if (!m) continue;
      uploadTex(m.map);
      uploadTex(m.normalMap);
      uploadTex(m.roughnessMap);
      uploadTex(m.emissiveMap);
      uploadTex(m.alphaMap);
      uploadTex(m.aoMap);
      uploadTex(m.bumpMap);
    }
  });
}

function disposeClonedFloorTextures(mat: THREE.MeshStandardMaterial): void {
  const slots: Array<'map' | 'normalMap' | 'roughnessMap' | 'emissiveMap'> = [
    'map',
    'normalMap',
    'roughnessMap',
    'emissiveMap',
  ];
  for (let i = 0; i < slots.length; i++) {
    const tex = mat[slots[i]];
    if (tex && !tex.userData?.isSharedCache) {
      tex.dispose();
    }
    mat[slots[i]] = null;
  }
}

const BG_COLOR_MAP: Record<ArenaTheme, number> = {
  meadow: 0x173109,
  lava: 0x0c070a,
  factory: 0x070b12,
  desert: 0x38bdf8,
  cyberpunk: 0x090514,
  ice_castle: 0x075985,
  space_station: 0x010006,
  toxic_sewer: 0x010502,
  candy_park: 0xf7a8ce,
  haunted_graveyard: 0x07111e,
  test_room: 0xf8fafc,
};

const BEACON_COLOR_MAP: Record<ArenaTheme, number> = {
  meadow: 0xfacc15,
  lava: 0xf97316,
  factory: 0x38bdf8,
  desert: 0xfbbf24,
  cyberpunk: 0x06b6d4,
  ice_castle: 0x38bdf8,
  space_station: 0xa855f7,
  toxic_sewer: 0xa3e635,
  candy_park: 0xf472b6,
  haunted_graveyard: 0xfbbf24,
  test_room: 0x38bdf8,
};

const THEME_LIGHTING: Record<
  ArenaTheme,
  { sun: number; sky: number; ground: number; rim: number; sunInt: number }
> = {
  meadow: { sun: 0xfff1c9, sky: 0x9ae8f5, ground: 0x134210, rim: 0x84cc16, sunInt: 1.68 },
  lava: { sun: 0xffd0a6, sky: 0x3b2a3e, ground: 0x3a1204, rim: 0xff6a1a, sunInt: 1.52 },
  factory: { sun: 0xe6f2ff, sky: 0x5c85b8, ground: 0x09101d, rim: 0x00e5ff, sunInt: 1.48 },
  desert: { sun: 0xffe4a8, sky: 0xffd580, ground: 0x8a5216, rim: 0xf59e0b, sunInt: 1.56 },
  cyberpunk: { sun: 0x6366f1, sky: 0x0a0618, ground: 0x020108, rim: 0x00f0ff, sunInt: 0.22 },
  ice_castle: { sun: 0xdbeafe, sky: 0x38bdf8, ground: 0x0369a1, rim: 0x7dd3fc, sunInt: 1.25 },
  space_station: { sun: 0xf0ebff, sky: 0x93c5fd, ground: 0x140d2e, rim: 0xc084fc, sunInt: 1.38 },
  toxic_sewer: { sun: 0xd9f99d, sky: 0x164a2a, ground: 0x040a06, rim: 0x22c55e, sunInt: 1.24 },
  candy_park: { sun: 0xfff0db, sky: 0xffe6f2, ground: 0x9d174d, rim: 0xff85b8, sunInt: 1.24 },
  haunted_graveyard: { sun: 0xcbe4ff, sky: 0x5c8ab8, ground: 0x0b1610, rim: 0x38bdf8, sunInt: 1.38 },
  test_room: { sun: 0xffffff, sky: 0xf8fafc, ground: 0xe2e8f0, rim: 0x93c5fd, sunInt: 1.35 },
};

/**
 * Calculates the exact match camera framing identical to sceneManager.ts ("overview" mode).
 * Guarantees that the visible area of the scenario, arena boundaries, perspective angle (56°),
 * FOV (46), and surrounding thematic scenery in the preview match 100% identically with the in-game match.
 */
function calculateMatchCameraFraming(
  width: number,
  height: number,
  cols: number,
  rows: number
) {
  const safeW = Math.max(120, width || 800);
  const safeH = Math.max(120, height || 500);
  const aspect = Math.max(0.2, safeW / safeH);

  // Exact camera parameters from live match (sceneManager.ts)
  const fov = 46;
  const pitchDeg = 56;
  const pitchRad = (pitchDeg * Math.PI) / 180;
  const sinPitch = Math.sin(pitchRad);
  const cosPitch = Math.cos(pitchRad);

  const centerX = (cols - 1) / 2;
  const centerZ = (rows - 1) / 2;

  const vFovRad = (fov * Math.PI) / 180;
  const tanV = Math.tan(vFovRad / 2);

  // Margins matching sceneManager.ts overview mode
  const marginV = aspect >= 1.0 ? 0.94 : 0.93;
  const marginH = 0.95;

  const minX = -1.5;
  const maxX = cols + 0.5;
  const minZ = -1.5;
  const maxZ = rows + 0.5;

  const checkPoints = [
    { x: minX, y: 1.05, z: minZ },
    { x: centerX, y: 1.05, z: minZ },
    { x: maxX, y: 1.05, z: minZ },
    { x: minX, y: 1.05, z: maxZ },
    { x: centerX, y: 1.05, z: maxZ },
    { x: maxX, y: 1.05, z: maxZ },
    { x: minX, y: 1.05, z: centerZ },
    { x: maxX, y: 1.05, z: centerZ },
    { x: minX, y: 0.0, z: minZ },
    { x: maxX, y: 0.0, z: maxZ },
  ];

  let maxRequiredDistance = 0;
  for (let i = 0; i < checkPoints.length; i++) {
    const pt = checkPoints[i];
    const dx = pt.x - centerX;
    const dy = pt.y - 0.2;
    const dz = pt.z - centerZ;

    const forwardOffset = dy * sinPitch + dz * cosPitch;
    const yCam = Math.abs(dy * cosPitch - dz * sinPitch);
    const reqDistV = yCam / (marginV * tanV) + forwardOffset;

    const xCam = Math.abs(dx);
    const reqDistH = xCam / (marginH * tanV * aspect) + forwardOffset;

    const ptDist = Math.max(reqDistV, reqDistH);
    if (ptDist > maxRequiredDistance) {
      maxRequiredDistance = ptDist;
    }
  }

  return {
    dist: maxRequiredDistance,
    fov,
    pitchDeg,
    pitchRad,
    sinPitch,
    cosPitch,
    aspect,
    centerX,
    centerZ,
  };
}

interface ArenaPreviewThreeContext {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  arenaBoardGroup: THREE.Group;
  groundMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  stadiumBorderMat: THREE.MeshStandardMaterial;
  curbMeshes: THREE.Mesh[];
  pylonShadowMeshes: THREE.Mesh[];
  standardPylonGroups: THREE.Group[];
  lavaCauldronGroups: THREE.Group[];
  factoryCornerCapGroups: THREE.Group[];
  desertBrazierCapGroups: THREE.Group[];
  cyberCornerCapGroups: THREE.Group[];
  graveyardCornerGroups: THREE.Group[];
  toxicCornerGroups: THREE.Group[];
  candyCornerGroups: THREE.Group[];
  beaconMat: THREE.MeshBasicMaterial;
  hardPillarsMesh: THREE.InstancedMesh;
  hardPillarsOutlineMesh: THREE.InstancedMesh;
  bgController: ArenaBackgroundController | null;
  lensingPipeline: BlackHoleLensingPipeline | null;
  bgContainerGroup: THREE.Group;
  dirLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  ambientLight: THREE.AmbientLight;
  arenaSpotLight: THREE.SpotLight;
  arenaFillSpotLight: THREE.SpotLight;
  envMapTexture: THREE.Texture | null;
  cols: number;
  rows: number;
  showPillars: boolean;
  centerX: number;
  centerZ: number;
  prefs: ViewerGraphicsPrefs;
  requestedTheme: ArenaTheme;
  preparedBoardTheme: ArenaTheme | null;
  committedTheme: ArenaTheme | null;
  disposed: boolean;
}

function isThemeShadowActive(theme: ArenaTheme, shadowsEnabled: boolean): boolean {
  if (!shadowsEnabled) return false;
  return (
    theme === 'meadow' ||
    theme === 'lava' ||
    theme === 'factory' ||
    theme === 'desert' ||
    theme === 'haunted_graveyard' ||
    theme === 'toxic_sewer' ||
    theme === 'candy_park'
  );
}

function applyBoardAndLightingToPreview(t: ArenaPreviewThreeContext, targetTheme: ArenaTheme): void {
  const isCyber = targetTheme === 'cyberpunk';
  const isMeadow = targetTheme === 'meadow';
  const isLava = targetTheme === 'lava';
  const isFactory = targetTheme === 'factory';
  const isDesert = targetTheme === 'desert';
  const isGraveyard = targetTheme === 'haunted_graveyard';
  const isToxic = targetTheme === 'toxic_sewer';
  const isCandy = targetTheme === 'candy_park';
  const isSpace = targetTheme === 'space_station';
  const isShadowTheme = isThemeShadowActive(targetTheme, t.prefs.shadowsEnabled);

  // 1. Scene backdrop
  t.scene.background = new THREE.Color(BG_COLOR_MAP[targetTheme] || 0x0f172a);

  // 2. Floor PBR textures & material
  const newFloorMaps = getArenaFloorMaps(targetTheme);
  const newRepX = isMeadow || isLava || isFactory || isDesert || isCyber || isCandy ? t.cols / 2 : t.cols;
  const newRepY = isMeadow || isLava || isFactory || isDesert || isCyber || isCandy ? t.rows / 2 : t.rows;
  disposeClonedFloorTextures(t.groundMesh.material);
  const nextFloorMap = cloneTextureWithRepeat(newFloorMaps.map, newRepX, newRepY);
  const nextFloorNormal = cloneTextureWithRepeat(newFloorMaps.normalMap, newRepX, newRepY);
  const nextFloorRoughness = cloneTextureWithRepeat(newFloorMaps.roughnessMap, newRepX, newRepY);
  const nextFloorEmissive = newFloorMaps.emissiveMap
    ? cloneTextureWithRepeat(newFloorMaps.emissiveMap, newRepX, newRepY)
    : null;

  t.groundMesh.material.map = nextFloorMap;
  t.groundMesh.material.normalMap = nextFloorNormal;
  t.groundMesh.material.normalScale.set(
    isMeadow || isCandy ? 0.42 : isLava || isFactory || isCyber || isToxic ? 0.72 : isDesert ? 0.68 : isGraveyard ? 0.62 : 0.55,
    isMeadow || isCandy ? 0.42 : isLava || isFactory || isCyber || isToxic ? 0.72 : isDesert ? 0.68 : isGraveyard ? 0.62 : 0.55
  );
  t.groundMesh.material.roughnessMap = nextFloorRoughness;
  t.groundMesh.material.roughness = isMeadow
    ? 0.72
    : isCandy
    ? 0.34
    : isLava
    ? 0.46
    : isFactory
    ? 0.42
    : isToxic
    ? 0.36
    : isCyber
    ? 0.34
    : isDesert
    ? 0.58
    : isGraveyard
    ? 0.66
    : isSpace
    ? 0.56
    : 0.52;
  t.groundMesh.material.metalness = isToxic
    ? 0.54
    : isLava
    ? 0.36
    : isFactory
    ? 0.50
    : isCyber
    ? 0.46
    : isSpace
    ? 0.28
    : isCandy
    ? 0.06
    : 0.08;
  t.groundMesh.material.envMapIntensity = isMeadow
    ? 0.18
    : isCandy
    ? 0.42
    : isLava
    ? 0.44
    : isFactory
    ? 0.48
    : isToxic
    ? 0.52
    : isCyber
    ? 0.56
    : isDesert
    ? 0.32
    : isGraveyard
    ? 0.28
    : isSpace
    ? 0.65
    : 1.0;
  t.groundMesh.material.emissiveMap = nextFloorEmissive;
  t.groundMesh.material.emissive.setHex(isLava ? 0xff5a0a : isToxic ? 0x22c55e : 0x000000);
  t.groundMesh.material.emissiveIntensity = isLava ? 0.78 : isToxic ? 0.72 : 0;
  t.groundMesh.material.needsUpdate = true;
  t.groundMesh.receiveShadow = isShadowTheme;
  warmObjectTextures(t.renderer, t.groundMesh);

  // 3. Stadium border curbs & corner pylons / caps
  const newCurbMaps = getStadiumCurbMaps(targetTheme);
  t.stadiumBorderMat.map = newCurbMaps.map;
  t.stadiumBorderMat.normalMap = newCurbMaps.normalMap;
  t.stadiumBorderMat.normalScale.set(
    isDesert || isGraveyard || isToxic || isCandy ? 0.55 : 0.45,
    isDesert || isGraveyard || isToxic || isCandy ? 0.55 : 0.45
  );
  t.stadiumBorderMat.roughnessMap = newCurbMaps.roughnessMap;
  t.stadiumBorderMat.roughness = isMeadow
    ? 0.68
    : isCandy
    ? 0.24
    : isLava
    ? 0.40
    : isFactory || isCyber || isToxic
    ? 0.32
    : isDesert
    ? 0.50
    : isGraveyard
    ? 0.54
    : 0.45;
  t.stadiumBorderMat.metalness =
    isFactory || isCyber || isToxic
      ? 0.66
      : targetTheme === 'space_station'
      ? 0.45
      : isLava
      ? 0.44
      : isDesert
      ? 0.16
      : isGraveyard
      ? 0.14
      : isCandy
      ? 0.14
      : isMeadow
      ? 0.08
      : 0.18;
  t.stadiumBorderMat.envMapIntensity = isMeadow
    ? 0.22
    : isCandy
    ? 0.52
    : isLava
    ? 0.48
    : isFactory || isCyber || isToxic
    ? 0.54
    : isDesert
    ? 0.36
    : isGraveyard
    ? 0.32
    : 1.0;
  t.stadiumBorderMat.emissiveMap = newCurbMaps.emissiveMap || null;
  t.stadiumBorderMat.emissive.setHex(
    isLava
      ? 0xff7a18
      : isFactory || isCyber
      ? 0x00e5ff
      : isGraveyard
      ? 0xffaa2b
      : isToxic
      ? 0x39ff5a
      : isCandy
      ? 0xfacc15
      : 0x000000
  );
  t.stadiumBorderMat.emissiveIntensity = isLava
    ? 2.15
    : isFactory || isCyber
    ? 2.30
    : isToxic
    ? 2.35
    : isCandy
    ? 1.95
    : isGraveyard
    ? 1.85
    : 0;
  t.stadiumBorderMat.needsUpdate = true;
  for (const cm of t.curbMeshes) {
    cm.castShadow = isShadowTheme;
    cm.receiveShadow = isShadowTheme;
  }
  for (const pm of t.pylonShadowMeshes) {
    pm.castShadow = isShadowTheme;
    pm.receiveShadow = isShadowTheme;
  }
  for (const sg of t.standardPylonGroups) {
    sg.visible = !isLava && !isFactory && !isDesert && !isCyber && !isGraveyard && !isToxic && !isCandy;
  }
  for (const lg of t.lavaCauldronGroups) {
    lg.visible = isLava;
  }
  for (const fg of t.factoryCornerCapGroups) {
    fg.visible = isFactory;
  }
  for (const dg of t.desertBrazierCapGroups) {
    dg.visible = isDesert;
  }
  for (const cg of t.cyberCornerCapGroups) {
    cg.visible = isCyber;
  }
  for (const gg of t.graveyardCornerGroups) {
    gg.visible = isGraveyard;
  }
  for (const tg of t.toxicCornerGroups) {
    tg.visible = isToxic;
  }
  for (const kag of t.candyCornerGroups) {
    kag.visible = isCandy;
  }
  t.beaconMat.color.setHex(BEACON_COLOR_MAP[targetTheme] || 0xfacc15);
  t.beaconMat.needsUpdate = true;

  // 4. Indestructible pillars
  const pillarMats = getSharedPillarMaterials(targetTheme);
  t.hardPillarsMesh.material = pillarMats.mat;
  t.hardPillarsMesh.visible = t.showPillars;
  t.hardPillarsMesh.castShadow = t.showPillars && isShadowTheme;
  t.hardPillarsMesh.receiveShadow = t.showPillars && isShadowTheme;
  t.hardPillarsOutlineMesh.visible = t.showPillars && targetTheme !== 'ice_castle' && !isGraveyard && !isCandy;
  if (t.curbMeshes[0]) warmObjectTextures(t.renderer, t.curbMeshes[0]);
  if (t.showPillars) warmObjectTextures(t.renderer, t.hardPillarsMesh);

  // 5. Thematic lighting, exposure & shadows
  const tLight = THEME_LIGHTING[targetTheme] || THEME_LIGHTING.meadow;
  t.renderer.toneMappingExposure = isMeadow
    ? 0.96
    : isCandy
    ? 0.94
    : isLava
    ? 1.08
    : isFactory
    ? 1.04
    : isToxic
    ? 1.06
    : isDesert
    ? 1.02
    : isGraveyard
    ? 0.98
    : isSpace
    ? 1.12
    : 1.18;
  t.renderer.shadowMap.enabled = isShadowTheme;
  t.renderer.shadowMap.autoUpdate = false;
  t.renderer.shadowMap.needsUpdate = isShadowTheme;
  if (!isShadowTheme && t.dirLight.shadow.map) {
    t.dirLight.shadow.map.dispose();
    t.dirLight.shadow.map = null;
  }

  if (isCyber) {
    t.dirLight.intensity = 0;
    t.dirLight.castShadow = false;
    t.dirLight.visible = false;
    t.hemiLight.color.setHex(0x38bdf8);
    t.hemiLight.groundColor.setHex(0x4c0519);
    t.hemiLight.intensity = 0.22;
    t.hemiLight.visible = true;
    t.rimLight.intensity = 0;
    t.rimLight.visible = false;
    t.ambientLight.intensity = 0;
    t.ambientLight.visible = false;
    t.arenaSpotLight.intensity = 15.5;
    t.arenaSpotLight.visible = true;
    t.arenaFillSpotLight.intensity = 6.5;
    t.arenaFillSpotLight.visible = true;
    t.scene.environment = t.envMapTexture;
    t.scene.environmentIntensity = 0.24;
  } else {
    t.dirLight.color.setHex(tLight.sun);
    t.dirLight.intensity = tLight.sunInt;
    t.dirLight.position.set(
      isMeadow || isDesert || isCandy ? t.centerX + 14 : t.centerX + 12,
      isShadowTheme ? 34 : 42,
      isMeadow || isCandy ? t.centerZ + 16 : isLava || isFactory || isDesert ? t.centerZ + 14 : t.centerZ + 22
    );
    const shadowBound = isDesert || isGraveyard || isCandy ? 35 : 26;
    t.dirLight.shadow.camera.far = isDesert || isGraveyard || isCandy ? 115 : 95;
    t.dirLight.shadow.camera.left = -shadowBound;
    t.dirLight.shadow.camera.right = shadowBound;
    t.dirLight.shadow.camera.top = shadowBound;
    t.dirLight.shadow.camera.bottom = -shadowBound;
    t.dirLight.shadow.camera.updateProjectionMatrix();
    t.dirLight.castShadow = isShadowTheme;
    t.dirLight.visible = true;

    t.hemiLight.color.setHex(tLight.sky);
    t.hemiLight.groundColor.setHex(tLight.ground);
    t.hemiLight.intensity = isMeadow
      ? 0.58
      : isCandy
      ? 0.56
      : isLava
      ? 0.52
      : isFactory || isGraveyard
      ? 0.56
      : isToxic
      ? 0.54
      : isDesert
      ? 0.58
      : isSpace
      ? 0.58
      : 0.72;
    t.hemiLight.visible = true;

    t.rimLight.color.setHex(tLight.rim);
    t.rimLight.intensity = isMeadow
      ? 0.40
      : isCandy
      ? 0.58
      : isLava
      ? 1.35
      : isFactory
      ? 1.28
      : isToxic
      ? 1.18
      : isDesert
      ? 0.92
      : isGraveyard
      ? 0.72
      : isSpace
      ? 0.96
      : 0.82;
    t.rimLight.position.set(
      isLava || isFactory || isDesert ? t.centerX - 18 : t.centerX - 16,
      isLava || isFactory || isDesert ? 22 : 28,
      isLava || isFactory || isDesert ? t.centerZ - 20 : t.centerZ - 16
    );
    t.rimLight.visible = true;

    t.ambientLight.color.setHex(
      isMeadow
        ? 0x1b4d14
        : isCandy
        ? 0x591c42
        : isLava
        ? 0x1b1626
        : isFactory
        ? 0x0d1b2e
        : isDesert
        ? 0x5c3610
        : isGraveyard
        ? 0x0f1a24
        : isToxic
        ? 0x0a1c10
        : isSpace
        ? 0x1e1b4b
        : 0xffffff
    );
    t.ambientLight.intensity = isMeadow
      ? 0.14
      : isCandy
      ? 0.22
      : isLava
      ? 0.24
      : isFactory
      ? 0.26
      : isDesert
      ? 0.24
      : isGraveyard
      ? 0.28
      : isToxic
      ? 0.24
      : isSpace
      ? 0.36
      : 0.45;
    t.ambientLight.visible = true;

    t.arenaSpotLight.intensity = 0;
    t.arenaSpotLight.visible = false;
    t.arenaFillSpotLight.intensity = 0;
    t.arenaFillSpotLight.visible = false;

    t.scene.environment = t.envMapTexture;
    t.scene.environmentIntensity = isMeadow
      ? 0.24
      : isCandy
      ? 0.38
      : isLava
      ? 0.38
      : isFactory
      ? 0.48
      : isToxic
      ? 0.44
      : isDesert
      ? 0.32
      : isGraveyard
      ? 0.30
      : isSpace
      ? 0.62
      : 1.0;
  }

  t.preparedBoardTheme = targetTheme;
}

function commitThemePreviewSync(
  t: ArenaPreviewThreeContext,
  targetTheme: ArenaTheme,
  nextBg: ArenaBackgroundController
): void {
  // Update arena board, curbs, pylons, pillars, lighting, exposure & sky atomically alongside nextBg
  if (t.preparedBoardTheme !== targetTheme) {
    applyBoardAndLightingToPreview(t, targetTheme);
  } else {
    t.scene.background = new THREE.Color(BG_COLOR_MAP[targetTheme] || 0x0f172a);
  }

  warmObjectTextures(t.renderer, nextBg.group);
  if (t.bgController) {
    t.bgContainerGroup.remove(t.bgController.group);
    t.bgController.dispose();
  }
  while (t.bgContainerGroup.children.length > 0) {
    t.bgContainerGroup.remove(t.bgContainerGroup.children[0]);
  }
  t.bgController = nextBg;
  t.bgContainerGroup.add(nextBg.group);
  t.bgContainerGroup.visible = true;
  t.arenaBoardGroup.visible = true;
  t.committedTheme = targetTheme;

  if (targetTheme !== 'space_station' && t.lensingPipeline) {
    t.lensingPipeline.dispose();
    t.lensingPipeline = null;
  }

  appResourceManager.enforceCacheBudgets(targetTheme);

  if (isThemeShadowActive(targetTheme, t.prefs.shadowsEnabled)) {
    t.renderer.shadowMap.needsUpdate = true;
  }
}

export const ArenaPreview3D: React.FC<ArenaPreview3DProps> = ({
  theme,
  arenaSize = 17,
  cols: propCols,
  rows: propRows,
  showPillars = true,
  language = 'pt',
  className = '',
  onClick,
  interactive = true,
  showOverlayControls = true,
}) => {
  const effectiveCols = propCols ?? arenaSize;
  const effectiveRows = propRows ?? arenaSize;
  const containerRef = useRef<HTMLDivElement>(null);
  const renderLoopRef = useRef<ViewerRenderLoopHandle | null>(null);
  const bgRequestIdRef = useRef(0);

  // Persistent Three.js context refs
  const threeRef = useRef<ArenaPreviewThreeContext | null>(null);

  const controlsRef = useRef<{
    targetDist: number;
    currentDist: number;
    baseDist: number;
    yaw: number;
    pitch: number;
    isDragging: boolean;
    lastMouseX: number;
    lastMouseY: number;
    dragMoved: number;
    autoRotate: boolean;
    lastInteraction: number;
    reframe: () => void;
  }>({
    targetDist: 35,
    currentDist: 35,
    baseDist: 35,
    yaw: 0,
    pitch: 56,
    isDragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    dragMoved: 0,
    autoRotate: false,
    lastInteraction: 0,
    reframe: () => {},
  });

  const [autoRotateState, setAutoRotateState] = useState(false);
  const [isLoadingStage, setIsLoadingStage] = useState(() => !isArenaBackgroundLoaded(theme));

  // 1. INITIALIZE THREE.JS ONCE ON MOUNT
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const width = Math.max(120, container.clientWidth || 800);
    const height = Math.max(120, container.clientHeight || 500);

    const initialChunkCached = isArenaBackgroundLoaded(theme);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(
      initialChunkCached ? BG_COLOR_MAP[theme] || 0x0f172a : 0x0f172a
    );
    const arenaBoardGroup = new THREE.Group();
    arenaBoardGroup.name = 'previewArenaBoard';
    arenaBoardGroup.visible = initialChunkCached;
    scene.add(arenaBoardGroup);

    const cols = effectiveCols;
    const rows = effectiveRows;
    const centerX = (cols - 1) / 2;
    const centerZ = (rows - 1) / 2;

    const initialFraming = calculateMatchCameraFraming(width, height, cols, rows);
    controlsRef.current.baseDist = initialFraming.dist;
    controlsRef.current.targetDist = initialFraming.dist;
    controlsRef.current.currentDist = initialFraming.dist;
    controlsRef.current.yaw = 0;
    controlsRef.current.pitch = 56;

    const camera = new THREE.PerspectiveCamera(initialFraming.fov, width / height, 0.25, 1400);
    camera.layers.enable(1);
    const initialY = initialFraming.dist * initialFraming.sinPitch;
    const initialZ = centerZ + initialFraming.dist * initialFraming.cosPitch;
    camera.position.set(centerX, initialY, initialZ);
    camera.lookAt(centerX, 0.2, centerZ);

    const prefs = readViewerGraphicsPrefs();

    const renderer = new THREE.WebGLRenderer({
      antialias: shouldUseUiViewerAntialias(prefs),
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const isCyberInit = theme === 'cyberpunk';
    const isMeadowInit = theme === 'meadow';
    const isLavaInit = theme === 'lava';
    const isFactoryInit = theme === 'factory';
    const isDesertInit = theme === 'desert';
    const isGraveyardInit = theme === 'haunted_graveyard';
    const isToxicInit = theme === 'toxic_sewer';
    const isCandyInit = theme === 'candy_park';
    const isSpaceInit = theme === 'space_station';
    const isShadowThemeInit =
      prefs.shadowsEnabled &&
      (isMeadowInit || isLavaInit || isFactoryInit || isDesertInit || isGraveyardInit || isToxicInit || isCandyInit);

    renderer.toneMappingExposure = isMeadowInit
      ? 0.96
      : isCandyInit
      ? 0.94
      : isLavaInit
      ? 1.08
      : isFactoryInit
      ? 1.04
      : isDesertInit
      ? 1.02
      : isGraveyardInit
      ? 0.98
      : isToxicInit
      ? 1.06
      : isSpaceInit
      ? 1.12
      : 1.18;

    const shadowSize = prefs.isSoftwareGl
      ? 512
      : prefs.isMobile || prefs.preset === 'balanced'
      ? 1024
      : 2048;
    renderer.shadowMap.enabled = isShadowThemeInit;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = isShadowThemeInit;

    // PMREM Environment map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envMapTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envMapTexture;
    scene.environmentIntensity = isCyberInit
      ? 0.24
      : isMeadowInit
      ? 0.24
      : isCandyInit
      ? 0.38
      : isLavaInit
      ? 0.38
      : isFactoryInit
      ? 0.48
      : isDesertInit
      ? 0.32
      : isGraveyardInit
      ? 0.30
      : isToxicInit
      ? 0.44
      : isSpaceInit
      ? 0.62
      : 1.0;
    pmremGenerator.dispose();

    container.appendChild(renderer.domElement);

    // Dynamic Lighting matching sceneManager.ts
    const tLight = THEME_LIGHTING[theme] || THEME_LIGHTING.meadow;
    const hemiLight = new THREE.HemisphereLight(
      isCyberInit ? 0x38bdf8 : tLight.sky,
      isCyberInit ? 0x4c0519 : tLight.ground,
      isCyberInit ? 0.22 : isMeadowInit ? 0.58 : isCandyInit ? 0.56 : isLavaInit ? 0.52 : isFactoryInit || isGraveyardInit ? 0.56 : isToxicInit ? 0.54 : isDesertInit ? 0.58 : isSpaceInit ? 0.58 : 0.72
    );
    hemiLight.visible = true;
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(
      isMeadowInit
        ? 0x1b4d14
        : isCandyInit
        ? 0x591c42
        : isLavaInit
        ? 0x1b1626
        : isFactoryInit
        ? 0x0d1b2e
        : isDesertInit
        ? 0x5c3610
        : isGraveyardInit
        ? 0x0f1a24
        : isToxicInit
        ? 0x0a1c10
        : isSpaceInit
        ? 0x1e1b4b
        : 0xffffff,
      isMeadowInit ? 0.14 : isCandyInit ? 0.22 : isLavaInit ? 0.24 : isFactoryInit ? 0.26 : isDesertInit ? 0.24 : isGraveyardInit ? 0.28 : isToxicInit ? 0.24 : isSpaceInit ? 0.36 : 0.45
    );
    ambientLight.visible = !isCyberInit;
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(tLight.sun, tLight.sunInt);
    if (isMeadowInit || isCandyInit) {
      dirLight.position.set(centerX + 14, 34, centerZ + 16);
    } else if (isDesertInit) {
      dirLight.position.set(centerX + 14, 34, centerZ + 14);
    } else if (isLavaInit || isFactoryInit) {
      dirLight.position.set(centerX + 12, 34, centerZ + 14);
    } else {
      dirLight.position.set(centerX + 12, 42, centerZ + 22);
    }
    dirLight.target.position.set(centerX, 0, centerZ);
    dirLight.castShadow = isShadowThemeInit;
    dirLight.shadow.mapSize.set(shadowSize, shadowSize);
    dirLight.shadow.camera.near = 4;
    dirLight.shadow.camera.far = isDesertInit || isGraveyardInit || isCandyInit ? 115 : 95;
    const shadowBoundInit = isDesertInit || isGraveyardInit || isCandyInit ? 35 : 26;
    dirLight.shadow.camera.left = -shadowBoundInit;
    dirLight.shadow.camera.right = shadowBoundInit;
    dirLight.shadow.camera.top = shadowBoundInit;
    dirLight.shadow.camera.bottom = -shadowBoundInit;
    dirLight.shadow.camera.updateProjectionMatrix();
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.025;
    dirLight.visible = !isCyberInit;
    scene.add(dirLight);
    scene.add(dirLight.target);

    const rimLight = new THREE.DirectionalLight(
      tLight.rim,
      isMeadowInit ? 0.40 : isCandyInit ? 0.58 : isLavaInit ? 1.35 : isFactoryInit ? 1.28 : isToxicInit ? 1.18 : isDesertInit ? 0.92 : isGraveyardInit ? 0.72 : 0.82
    );
    rimLight.position.set(
      isLavaInit || isFactoryInit || isDesertInit ? centerX - 18 : centerX - 16,
      isLavaInit || isFactoryInit || isDesertInit ? 22 : 28,
      isLavaInit || isFactoryInit || isDesertInit ? centerZ - 20 : centerZ - 16
    );
    rimLight.target.position.set(centerX, 0, centerZ);
    rimLight.visible = !isCyberInit;
    scene.add(rimLight);
    scene.add(rimLight.target);

    const halfSpanX = cols * 0.5 + 0.35;
    const halfSpanZ = rows * 0.5 + 0.35;
    const halfDiag = Math.hypot(halfSpanX, halfSpanZ);
    const spotHeight = 25.0;

    const arenaSpotLight = new THREE.SpotLight(
      0xffffff,
      isCyberInit ? 15.5 : 0,
      spotHeight + halfDiag + 4.5,
      Math.min(0.54, Math.atan((halfDiag * 0.96) / spotHeight)),
      0.22,
      0.35
    );
    arenaSpotLight.position.set(centerX, spotHeight, centerZ + 0.8);
    arenaSpotLight.target.position.set(centerX, 0.0, centerZ);
    arenaSpotLight.target.updateMatrixWorld();
    arenaSpotLight.visible = isCyberInit;
    scene.add(arenaSpotLight);
    scene.add(arenaSpotLight.target);

    const fillHeight = 14.0;
    const fillZ = rows + 2.2;
    const fillRayLen = Math.hypot(fillHeight - 0.3, fillZ - (centerZ + 1.0));
    const arenaFillSpotLight = new THREE.SpotLight(
      0xf0f9ff,
      isCyberInit ? 6.5 : 0,
      Math.hypot(fillHeight, rows + 3.0) + 1.5,
      Math.min(0.62, Math.atan((halfSpanX + 0.8) / fillRayLen)),
      0.38,
      0.35
    );
    arenaFillSpotLight.position.set(centerX, fillHeight, fillZ);
    arenaFillSpotLight.target.position.set(centerX, 0.3, centerZ + 1.0);
    arenaFillSpotLight.target.updateMatrixWorld();
    arenaFillSpotLight.visible = isCyberInit;
    scene.add(arenaFillSpotLight);
    scene.add(arenaFillSpotLight.target);

    // 1. Ground Plane
    const groundGeom = new THREE.PlaneGeometry(cols, rows);
    const floorMaps = getArenaFloorMaps(theme);
    const repX = isMeadowInit || isLavaInit || isFactoryInit || isDesertInit || isCyberInit || isCandyInit ? cols / 2 : cols;
    const repY = isMeadowInit || isLavaInit || isFactoryInit || isDesertInit || isCyberInit || isCandyInit ? rows / 2 : rows;
    const floorMap = cloneTextureWithRepeat(floorMaps.map, repX, repY);
    const floorNormal = cloneTextureWithRepeat(floorMaps.normalMap, repX, repY);
    const floorRoughness = cloneTextureWithRepeat(floorMaps.roughnessMap, repX, repY);
    const floorEmissive = floorMaps.emissiveMap
      ? cloneTextureWithRepeat(floorMaps.emissiveMap, repX, repY)
      : null;

    const groundMat = new THREE.MeshStandardMaterial({
      map: floorMap,
      normalMap: floorNormal,
      normalScale: new THREE.Vector2(
        isMeadowInit || isCandyInit ? 0.42 : isLavaInit || isFactoryInit || isCyberInit || isToxicInit ? 0.72 : isDesertInit ? 0.68 : isGraveyardInit ? 0.62 : 0.55,
        isMeadowInit || isCandyInit ? 0.42 : isLavaInit || isFactoryInit || isCyberInit || isToxicInit ? 0.72 : isDesertInit ? 0.68 : isGraveyardInit ? 0.62 : 0.55
      ),
      roughnessMap: floorRoughness,
      roughness: isMeadowInit ? 0.72 : isCandyInit ? 0.34 : isLavaInit ? 0.46 : isFactoryInit ? 0.42 : isToxicInit ? 0.36 : isCyberInit ? 0.34 : isDesertInit ? 0.58 : isGraveyardInit ? 0.66 : isSpaceInit ? 0.56 : 0.52,
      metalness: isToxicInit ? 0.54 : isLavaInit ? 0.36 : isFactoryInit ? 0.50 : isCyberInit ? 0.46 : isSpaceInit ? 0.28 : isCandyInit ? 0.06 : 0.08,
      envMapIntensity: isMeadowInit ? 0.18 : isCandyInit ? 0.42 : isLavaInit ? 0.44 : isFactoryInit ? 0.48 : isToxicInit ? 0.52 : isCyberInit ? 0.56 : isDesertInit ? 0.32 : isGraveyardInit ? 0.28 : isSpaceInit ? 0.65 : 1.0,
      emissiveMap: floorEmissive,
      emissive: isLavaInit ? 0xff5a0a : isToxicInit ? 0x22c55e : 0x000000,
      emissiveIntensity: isLavaInit ? 0.78 : isToxicInit ? 0.72 : 0,
    });
    const groundMesh = new THREE.Mesh(groundGeom, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.set(centerX, 0, centerZ);
    groundMesh.receiveShadow = isShadowThemeInit;
    arenaBoardGroup.add(groundMesh);

    // 2. Perimeter stadium border curb walls (Textured Masonry Trim matching sceneManager.ts)
    const curbMaps = getStadiumCurbMaps(theme);
    const stadiumBorderMat = new THREE.MeshStandardMaterial({
      map: curbMaps.map,
      normalMap: curbMaps.normalMap,
      normalScale: new THREE.Vector2(isDesertInit || isGraveyardInit || isToxicInit || isCandyInit ? 0.55 : 0.45, isDesertInit || isGraveyardInit || isToxicInit || isCandyInit ? 0.55 : 0.45),
      roughnessMap: curbMaps.roughnessMap,
      roughness: isMeadowInit ? 0.68 : isCandyInit ? 0.24 : isLavaInit ? 0.40 : isFactoryInit || isCyberInit || isToxicInit ? 0.32 : isDesertInit ? 0.50 : isGraveyardInit ? 0.54 : 0.45,
      metalness:
        isFactoryInit || isCyberInit || isToxicInit
          ? 0.66
          : theme === 'space_station'
          ? 0.45
          : isLavaInit
          ? 0.44
          : isDesertInit
          ? 0.16
          : isGraveyardInit
          ? 0.14
          : isCandyInit
          ? 0.14
          : isMeadowInit
          ? 0.08
          : 0.18,
      envMapIntensity: isMeadowInit ? 0.22 : isCandyInit ? 0.52 : isLavaInit ? 0.48 : isFactoryInit || isCyberInit || isToxicInit ? 0.54 : isDesertInit ? 0.36 : isGraveyardInit ? 0.32 : 1.0,
      emissiveMap: curbMaps.emissiveMap || null,
      emissive: isLavaInit ? 0xff7a18 : isFactoryInit || isCyberInit ? 0x00e5ff : isGraveyardInit ? 0xffaa2b : isToxicInit ? 0x39ff5a : isCandyInit ? 0xfacc15 : 0x000000,
      emissiveIntensity: isLavaInit ? 2.15 : isFactoryInit || isCyberInit ? 2.30 : isToxicInit ? 2.35 : isCandyInit ? 1.95 : isGraveyardInit ? 1.85 : 0,
    });

    const tileCurbUVs = (geom: THREE.BoxGeometry, repLen: number, isVerticalCurb: boolean) => {
      const uv = geom.attributes.uv as THREE.BufferAttribute;
      const norm = geom.attributes.normal as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        const nx = Math.abs(norm.getX(i));
        const ny = Math.abs(norm.getY(i));
        const u = uv.getX(i);
        const v = uv.getY(i);
        if (!isVerticalCurb) {
          if (nx < 0.5) uv.setXY(i, u * repLen, v);
        } else {
          if (nx > 0.5) uv.setXY(i, u * repLen, v);
          else if (ny > 0.5) uv.setXY(i, v * repLen, u);
        }
      }
      uv.needsUpdate = true;
    };

    const stadiumCurbGeomH = new THREE.BoxGeometry(cols + 2, 0.7, 0.6);
    tileCurbUVs(stadiumCurbGeomH, (cols + 2) / 4, false);
    const stadiumNorth = new THREE.Mesh(stadiumCurbGeomH, stadiumBorderMat);
    stadiumNorth.position.set(centerX, 0.35, -1);
    stadiumNorth.castShadow = isShadowThemeInit;
    stadiumNorth.receiveShadow = isShadowThemeInit;
    arenaBoardGroup.add(stadiumNorth);

    const stadiumSouth = new THREE.Mesh(stadiumCurbGeomH, stadiumBorderMat);
    stadiumSouth.position.set(centerX, 0.35, rows);
    stadiumSouth.castShadow = isShadowThemeInit;
    stadiumSouth.receiveShadow = isShadowThemeInit;
    arenaBoardGroup.add(stadiumSouth);

    const stadiumCurbGeomV = new THREE.BoxGeometry(0.6, 0.7, rows + 2);
    tileCurbUVs(stadiumCurbGeomV, (rows + 2) / 4, true);
    const stadiumWest = new THREE.Mesh(stadiumCurbGeomV, stadiumBorderMat);
    stadiumWest.position.set(-1, 0.35, centerZ);
    stadiumWest.castShadow = isShadowThemeInit;
    stadiumWest.receiveShadow = isShadowThemeInit;
    arenaBoardGroup.add(stadiumWest);

    const stadiumEast = new THREE.Mesh(stadiumCurbGeomV, stadiumBorderMat);
    stadiumEast.position.set(cols, 0.35, centerZ);
    stadiumEast.castShadow = isShadowThemeInit;
    stadiumEast.receiveShadow = isShadowThemeInit;
    arenaBoardGroup.add(stadiumEast);

    const curbMeshes = [stadiumNorth, stadiumSouth, stadiumWest, stadiumEast];

    // 3. Corner stadium light pylons (+ sculpted bronze-stone cauldron bowls for Lava)
    const pylonPoleGeom = new THREE.CylinderGeometry(0.2, 0.28, 2.4, 12);
    const pylonPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.2 });
    const pylonHeadGeom = new THREE.BoxGeometry(0.65, 0.35, 0.65);
    const pylonHeadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.15 });
    const beaconGeom = new THREE.SphereGeometry(0.22, 12, 12);
    const beaconMat = new THREE.MeshBasicMaterial({ color: BEACON_COLOR_MAP[theme] || 0xfacc15 });

    const lavaPlinthGeom = new THREE.CylinderGeometry(0.56, 0.72, 0.34, 8);
    const lavaColumnGeom = new THREE.CylinderGeometry(0.32, 0.44, 0.92, 8);
    const lavaBasinGeom = new THREE.CylinderGeometry(0.64, 0.40, 0.44, 12);
    const lavaRimGeom = new THREE.TorusGeometry(0.58, 0.08, 8, 18);
    lavaRimGeom.rotateX(Math.PI / 2);
    const lavaBowlGeom = new THREE.SphereGeometry(0.50, 16, 12);
    const lavaStoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3539, roughness: 0.68, metalness: 0.32 });
    const lavaBronzeMat = new THREE.MeshStandardMaterial({ color: 0x6b5342, roughness: 0.34, metalness: 0.64 });
    const lavaCauldronGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe46b,
      emissive: 0xff7700,
      emissiveIntensity: 2.35,
      roughness: 0.18,
    });

    const factoryCornerPlinthGeom = new THREE.BoxGeometry(0.68, 0.72, 0.68);
    const factoryCornerTrimGeom = new THREE.BoxGeometry(0.58, 0.08, 0.58);
    const factoryCornerLedGeom = new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16);
    const factoryCapArmorMat = new THREE.MeshStandardMaterial({ color: 0x162030, metalness: 0.78, roughness: 0.30, envMapIntensity: 0.52 });
    const factoryCapTrimMat = new THREE.MeshStandardMaterial({ color: 0x26354a, metalness: 0.82, roughness: 0.26, envMapIntensity: 0.55 });
    const factoryCornerLedMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.35,
      roughness: 0.18,
    });

    const desertPlinthGeom = new THREE.BoxGeometry(0.76, 0.72, 0.76);
    const desertBasinGeom = new THREE.BoxGeometry(0.58, 0.14, 0.58);
    const desertFlameGeom = new THREE.ConeGeometry(0.18, 0.36, 8);
    const desertStoneMat = new THREE.MeshStandardMaterial({ color: 0xd6c1a2, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.32 });
    const desertBronzeMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.34, metalness: 0.64, envMapIntensity: 0.36 });
    const desertFlameMat = new THREE.MeshStandardMaterial({
      color: 0xffd266,
      emissive: 0xff7b14,
      emissiveIntensity: 2.25,
      roughness: 0.20,
    });

    const cyberCornerBaseGeom = new THREE.CylinderGeometry(0.36, 0.42, 0.24, 16);
    const cyberCornerColGeom = new THREE.CylinderGeometry(0.28, 0.33, 0.96, 16);
    const cyberCornerRingGeom = new THREE.CylinderGeometry(0.31, 0.31, 0.08, 16);
    const cyberCornerLedGeom = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16);
    const cyberCornerSteelMat = new THREE.MeshStandardMaterial({ color: 0x161f30, metalness: 0.78, roughness: 0.26, envMapIntensity: 0.56 });
    const cyberCornerTrimMat = new THREE.MeshStandardMaterial({ color: 0x0b101b, metalness: 0.84, roughness: 0.24, envMapIntensity: 0.56 });
    const cyberCornerLedMat = new THREE.MeshStandardMaterial({
      color: 0xa5f3fc,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.5,
      roughness: 0.15,
    });

    const gyCornerPlinthGeom = new THREE.BoxGeometry(0.84, 0.78, 0.84);
    const gyCornerCapGeom = new THREE.BoxGeometry(0.94, 0.14, 0.94);
    const gyLanternBaseGeom = new THREE.BoxGeometry(0.46, 0.08, 0.46);
    const gyLanternGlassGeom = new THREE.CylinderGeometry(0.18, 0.14, 0.38, 6);
    const gyLanternRibGeom = new THREE.BoxGeometry(0.045, 0.42, 0.045);
    const gyLanternRoofGeom = new THREE.ConeGeometry(0.32, 0.24, 4);
    gyLanternRoofGeom.rotateY(Math.PI / 4);
    const gyCornerStoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4654, roughness: 0.78, metalness: 0.12, envMapIntensity: 0.32 });
    const gyCornerIronMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.44, metalness: 0.76, envMapIntensity: 0.42 });
    const gyCornerGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xff8c1a,
      emissiveIntensity: 2.35,
      roughness: 0.16,
    });

    const toxicPlinthGeom = new THREE.CylinderGeometry(0.42, 0.50, 0.76, 8);
    const toxicCollarGeom = new THREE.CylinderGeometry(0.36, 0.36, 0.10, 16);
    const toxicBeaconGlassGeom = new THREE.CylinderGeometry(0.24, 0.24, 0.44, 16);
    const toxicBeaconCapGeom = new THREE.CylinderGeometry(0.28, 0.32, 0.14, 16);
    const toxicCornerSteelMat = new THREE.MeshStandardMaterial({ color: 0x151e18, roughness: 0.34, metalness: 0.78, envMapIntensity: 0.52 });
    const toxicCornerTrimMat = new THREE.MeshStandardMaterial({ color: 0x26362c, roughness: 0.28, metalness: 0.84, envMapIntensity: 0.56 });
    const toxicCornerGlowMat = new THREE.MeshStandardMaterial({
      color: 0xd9f99d,
      emissive: 0x4ade80,
      emissiveIntensity: 2.45,
      roughness: 0.14,
    });

    const candyBaseGeom = new THREE.BoxGeometry(0.76, 0.28, 0.76);
    const candyStripeGeom = new THREE.BoxGeometry(0.72, 0.22, 0.72);
    const candyCollarGeom = new THREE.BoxGeometry(0.76, 0.20, 0.76);
    const candyCapGeom = new THREE.BoxGeometry(0.60, 0.10, 0.60);
    const candyLanternGeom = new THREE.BoxGeometry(0.48, 0.44, 0.48);
    const candyTopFrameGeom = new THREE.BoxGeometry(0.56, 0.08, 0.56);
    const candyDarkCocoaMat = new THREE.MeshStandardMaterial({ color: 0x1f1224, roughness: 0.34, metalness: 0.24, envMapIntensity: 0.46 });
    const candyPinkStripeMat = new THREE.MeshStandardMaterial({ color: 0xf43f8e, roughness: 0.24, metalness: 0.14, envMapIntensity: 0.52 });
    const candyLanternGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffb8e6,
      emissive: 0xff3da8,
      emissiveIntensity: 2.85,
      roughness: 0.14,
    });

    const pylonShadowMeshes: THREE.Mesh[] = [];
    const standardPylonGroups: THREE.Group[] = [];
    const lavaCauldronGroups: THREE.Group[] = [];
    const factoryCornerCapGroups: THREE.Group[] = [];
    const desertBrazierCapGroups: THREE.Group[] = [];
    const cyberCornerCapGroups: THREE.Group[] = [];
    const graveyardCornerGroups: THREE.Group[] = [];
    const toxicCornerGroups: THREE.Group[] = [];
    const candyCornerGroups: THREE.Group[] = [];

    const cornerCoords = [
      { x: -1, z: -1 },
      { x: cols, z: -1 },
      { x: -1, z: rows },
      { x: cols, z: rows },
    ];
    for (const c of cornerCoords) {
      const pylon = new THREE.Group();
      pylon.position.set(c.x, 0, c.z);

      const stdGroup = new THREE.Group();
      stdGroup.visible = !isLavaInit && !isFactoryInit && !isDesertInit && !isCyberInit && !isGraveyardInit && !isToxicInit && !isCandyInit;
      const pole = new THREE.Mesh(pylonPoleGeom, pylonPoleMat);
      pole.position.y = 1.2;
      pole.castShadow = isShadowThemeInit;
      pole.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(pole);
      stdGroup.add(pole);

      const head = new THREE.Mesh(pylonHeadGeom, pylonHeadMat);
      head.position.y = 2.45;
      head.castShadow = isShadowThemeInit;
      head.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(head);
      stdGroup.add(head);

      const beacon = new THREE.Mesh(beaconGeom, beaconMat);
      beacon.position.y = 2.65;
      stdGroup.add(beacon);
      pylon.add(stdGroup);
      standardPylonGroups.push(stdGroup);

      const lavaGroup = new THREE.Group();
      lavaGroup.visible = isLavaInit;
      const lPlinth = new THREE.Mesh(lavaPlinthGeom, lavaStoneMat);
      lPlinth.position.y = 0.17;
      lPlinth.castShadow = isShadowThemeInit;
      lPlinth.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(lPlinth);

      const lCol = new THREE.Mesh(lavaColumnGeom, lavaStoneMat);
      lCol.position.y = 0.78;
      lCol.castShadow = isShadowThemeInit;
      lCol.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(lCol);

      const lBasin = new THREE.Mesh(lavaBasinGeom, lavaBronzeMat);
      lBasin.position.y = 1.38;
      lBasin.castShadow = isShadowThemeInit;
      lBasin.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(lBasin);

      const lRim = new THREE.Mesh(lavaRimGeom, lavaBronzeMat);
      lRim.position.y = 1.58;

      const lBowl = new THREE.Mesh(lavaBowlGeom, lavaCauldronGlowMat);
      lBowl.position.y = 1.56;
      lBowl.scale.set(1, 0.40, 1);

      lavaGroup.add(lPlinth, lCol, lBasin, lRim, lBowl);
      pylon.add(lavaGroup);
      lavaCauldronGroups.push(lavaGroup);

      const factoryGroup = new THREE.Group();
      factoryGroup.visible = isFactoryInit;
      const fPlinth = new THREE.Mesh(factoryCornerPlinthGeom, factoryCapArmorMat);
      fPlinth.position.y = 0.36;
      fPlinth.castShadow = isShadowThemeInit;
      fPlinth.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(fPlinth);

      const fTrim = new THREE.Mesh(factoryCornerTrimGeom, factoryCapTrimMat);
      fTrim.position.y = 0.74;
      fTrim.castShadow = isShadowThemeInit;
      fTrim.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(fTrim);

      const fLed = new THREE.Mesh(factoryCornerLedGeom, factoryCornerLedMat);
      fLed.position.y = 0.79;

      factoryGroup.add(fPlinth, fTrim, fLed);
      pylon.add(factoryGroup);
      factoryCornerCapGroups.push(factoryGroup);

      const desertGroup = new THREE.Group();
      desertGroup.visible = isDesertInit;
      const dPlinth = new THREE.Mesh(desertPlinthGeom, desertStoneMat);
      dPlinth.position.y = 0.36;
      dPlinth.castShadow = isShadowThemeInit;
      dPlinth.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(dPlinth);

      const dBasin = new THREE.Mesh(desertBasinGeom, desertBronzeMat);
      dBasin.position.y = 0.76;
      dBasin.castShadow = isShadowThemeInit;
      dBasin.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(dBasin);

      const dFlame = new THREE.Mesh(desertFlameGeom, desertFlameMat);
      dFlame.position.y = 0.98;

      desertGroup.add(dPlinth, dBasin, dFlame);
      pylon.add(desertGroup);
      desertBrazierCapGroups.push(desertGroup);

      const cyberGroup = new THREE.Group();
      cyberGroup.visible = isCyberInit;
      const cBase = new THREE.Mesh(cyberCornerBaseGeom, cyberCornerTrimMat);
      cBase.position.y = 0.12;
      const cCol = new THREE.Mesh(cyberCornerColGeom, cyberCornerSteelMat);
      cCol.position.y = 0.72;
      const cRing = new THREE.Mesh(cyberCornerRingGeom, cyberCornerTrimMat);
      cRing.position.y = 1.22;
      const cLed = new THREE.Mesh(cyberCornerLedGeom, cyberCornerLedMat);
      cLed.position.y = 1.28;
      cyberGroup.add(cBase, cCol, cRing, cLed);
      pylon.add(cyberGroup);
      cyberCornerCapGroups.push(cyberGroup);

      const gyGroup = new THREE.Group();
      gyGroup.visible = isGraveyardInit;
      const gPlinth = new THREE.Mesh(gyCornerPlinthGeom, gyCornerStoneMat);
      gPlinth.position.y = 0.39;
      gPlinth.castShadow = isShadowThemeInit;
      gPlinth.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(gPlinth);

      const gCap = new THREE.Mesh(gyCornerCapGeom, gyCornerStoneMat);
      gCap.position.y = 0.85;
      gCap.castShadow = isShadowThemeInit;
      gCap.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(gCap);

      const gBase = new THREE.Mesh(gyLanternBaseGeom, gyCornerIronMat);
      gBase.position.y = 0.96;
      const gGlass = new THREE.Mesh(gyLanternGlassGeom, gyCornerGlowMat);
      gGlass.position.y = 1.19;
      const gRoof = new THREE.Mesh(gyLanternRoofGeom, gyCornerIronMat);
      gRoof.position.y = 1.50;
      gRoof.castShadow = isShadowThemeInit;
      pylonShadowMeshes.push(gRoof);

      gyGroup.add(gPlinth, gCap, gBase, gGlass, gRoof);
      for (const [rx, rz] of [
        [-0.17, -0.17],
        [0.17, -0.17],
        [-0.17, 0.17],
        [0.17, 0.17],
      ]) {
        const rib = new THREE.Mesh(gyLanternRibGeom, gyCornerIronMat);
        rib.position.set(rx, 1.19, rz);
        gyGroup.add(rib);
      }
      pylon.add(gyGroup);
      graveyardCornerGroups.push(gyGroup);

      const toxicGroup = new THREE.Group();
      toxicGroup.visible = isToxicInit;
      const tPlinth = new THREE.Mesh(toxicPlinthGeom, toxicCornerSteelMat);
      tPlinth.position.y = 0.38;
      tPlinth.castShadow = isShadowThemeInit;
      tPlinth.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(tPlinth);

      const tCollar = new THREE.Mesh(toxicCollarGeom, toxicCornerTrimMat);
      tCollar.position.y = 0.80;
      tCollar.castShadow = isShadowThemeInit;
      pylonShadowMeshes.push(tCollar);

      const tBeacon = new THREE.Mesh(toxicBeaconGlassGeom, toxicCornerGlowMat);
      tBeacon.position.y = 1.07;

      const tCap = new THREE.Mesh(toxicBeaconCapGeom, toxicCornerTrimMat);
      tCap.position.y = 1.34;
      tCap.castShadow = isShadowThemeInit;
      pylonShadowMeshes.push(tCap);

      toxicGroup.add(tPlinth, tCollar, tBeacon, tCap);
      pylon.add(toxicGroup);
      toxicCornerGroups.push(toxicGroup);

      const candyGroup = new THREE.Group();
      candyGroup.visible = isCandyInit;
      const caBase = new THREE.Mesh(candyBaseGeom, candyDarkCocoaMat);
      caBase.position.y = 0.14;
      caBase.castShadow = isShadowThemeInit;
      caBase.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(caBase);

      const caStripe = new THREE.Mesh(candyStripeGeom, candyPinkStripeMat);
      caStripe.position.y = 0.39;
      caStripe.castShadow = isShadowThemeInit;
      caStripe.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(caStripe);

      const caCollar = new THREE.Mesh(candyCollarGeom, candyDarkCocoaMat);
      caCollar.position.y = 0.60;
      caCollar.castShadow = isShadowThemeInit;
      caCollar.receiveShadow = isShadowThemeInit;
      pylonShadowMeshes.push(caCollar);

      const caCap = new THREE.Mesh(candyCapGeom, candyDarkCocoaMat);
      caCap.position.y = 0.75;
      caCap.castShadow = isShadowThemeInit;
      pylonShadowMeshes.push(caCap);

      const caLantern = new THREE.Mesh(candyLanternGeom, candyLanternGlowMat);
      caLantern.position.y = 0.98;

      const caTop = new THREE.Mesh(candyTopFrameGeom, candyDarkCocoaMat);
      caTop.position.y = 1.19;
      caTop.castShadow = isShadowThemeInit;
      pylonShadowMeshes.push(caTop);

      candyGroup.add(caBase, caStripe, caCollar, caCap, caLantern, caTop);
      pylon.add(candyGroup);
      candyCornerGroups.push(candyGroup);

      arenaBoardGroup.add(pylon);
    }

    // 4. Indestructible Pillars (omitted on open Deathmatch / Defense stages)
    const pillarPositions: Array<{ x: number; y: number }> = [];
    if (showPillars) {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) {
            pillarPositions.push({ x, y });
          } else if (x % 2 === 0 && y % 2 === 0) {
            pillarPositions.push({ x, y });
          }
        }
      }
    }

    const pillarMats = getSharedPillarMaterials(theme);
    const pillarGeom = getHighDefPillarGeometry();
    const pillarOutlineGeom = getHighDefPillarOutlineGeometry();
    const outlineMat = getOutlineMaterial(0x05050b);

    const instanceCount = Math.max(1, pillarPositions.length);
    const hardPillarsOutlineMesh = new THREE.InstancedMesh(pillarOutlineGeom, outlineMat, instanceCount);
    hardPillarsOutlineMesh.visible = showPillars && theme !== 'ice_castle' && !isGraveyardInit && !isCandyInit;
    const hardPillarsMesh = new THREE.InstancedMesh(pillarGeom, pillarMats.mat, instanceCount);
    hardPillarsMesh.visible = showPillars;
    hardPillarsMesh.castShadow = showPillars && isShadowThemeInit;
    hardPillarsMesh.receiveShadow = showPillars && isShadowThemeInit;

    const dummy = new THREE.Object3D();
    if (pillarPositions.length > 0) {
      for (let i = 0; i < pillarPositions.length; i++) {
        const p = pillarPositions[i];
        dummy.position.set(p.x, 0.47, p.y);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        hardPillarsMesh.setMatrixAt(i, dummy.matrix);
        hardPillarsOutlineMesh.setMatrixAt(i, dummy.matrix);
      }
    } else {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      hardPillarsMesh.setMatrixAt(0, dummy.matrix);
      hardPillarsOutlineMesh.setMatrixAt(0, dummy.matrix);
    }
    hardPillarsMesh.instanceMatrix.needsUpdate = true;
    hardPillarsOutlineMesh.instanceMatrix.needsUpdate = true;
    groundMesh.matrixAutoUpdate = false;
    groundMesh.updateMatrix();
    stadiumNorth.matrixAutoUpdate = false;
    stadiumNorth.updateMatrix();
    stadiumSouth.matrixAutoUpdate = false;
    stadiumSouth.updateMatrix();
    stadiumWest.matrixAutoUpdate = false;
    stadiumWest.updateMatrix();
    stadiumEast.matrixAutoUpdate = false;
    stadiumEast.updateMatrix();
    hardPillarsMesh.matrixAutoUpdate = false;
    hardPillarsMesh.updateMatrix();
    hardPillarsOutlineMesh.matrixAutoUpdate = false;
    hardPillarsOutlineMesh.updateMatrix();
    arenaBoardGroup.add(hardPillarsOutlineMesh);
    arenaBoardGroup.add(hardPillarsMesh);
    warmObjectTextures(renderer, groundMesh);
    warmObjectTextures(renderer, stadiumNorth);
    if (showPillars) warmObjectTextures(renderer, hardPillarsMesh);

    // 5. Surrounding Thematic 3D Background Scenery Container (Synchronized with arenaBoardGroup)
    const bgContainerGroup = new THREE.Group();
    bgContainerGroup.name = 'previewBgContainer';
    bgContainerGroup.visible = initialChunkCached;
    scene.add(bgContainerGroup);

    const ctx: ArenaPreviewThreeContext = {
      scene,
      renderer,
      camera,
      arenaBoardGroup,
      groundMesh,
      stadiumBorderMat,
      curbMeshes,
      pylonShadowMeshes,
      standardPylonGroups,
      lavaCauldronGroups,
      factoryCornerCapGroups,
      desertBrazierCapGroups,
      cyberCornerCapGroups,
      graveyardCornerGroups,
      toxicCornerGroups,
      candyCornerGroups,
      beaconMat,
      hardPillarsMesh,
      hardPillarsOutlineMesh,
      bgController: null,
      lensingPipeline: null,
      bgContainerGroup,
      dirLight,
      hemiLight,
      rimLight,
      ambientLight,
      arenaSpotLight,
      arenaFillSpotLight,
      envMapTexture,
      cols,
      rows,
      showPillars,
      centerX,
      centerZ,
      prefs,
      requestedTheme: theme,
      preparedBoardTheme: theme,
      committedTheme: null,
      disposed: false,
    };
    threeRef.current = ctx;

    const mountReqId = ++bgRequestIdRef.current;
    let mountDisposed = false;

    if (initialChunkCached) {
      const initialBg = createArenaBackground(theme, cols, rows, {
        graphicsPreset: prefs.preset,
        shadowsEnabled: prefs.shadowsEnabled,
        isMobile: prefs.isMobile,
      });
      commitThemePreviewSync(ctx, theme, initialBg);
      setIsLoadingStage(false);
    } else {
      setIsLoadingStage(true);
      createArenaBackgroundAsync(
        theme,
        cols,
        rows,
        {
          graphicsPreset: prefs.preset,
          shadowsEnabled: prefs.shadowsEnabled,
          isMobile: prefs.isMobile,
        },
        () => mountDisposed || mountReqId !== bgRequestIdRef.current || ctx.disposed
      )
        .then((loadedBg) => {
          if (mountDisposed || mountReqId !== bgRequestIdRef.current || ctx.disposed) {
            loadedBg.dispose();
            return;
          }
          commitThemePreviewSync(ctx, theme, loadedBg);
          setIsLoadingStage(false);
          renderLoopRef.current?.requestRender();
        })
        .catch((err) => {
          console.warn('ArenaPreview3D initial background load failed:', err);
          if (mountReqId === bgRequestIdRef.current) setIsLoadingStage(false);
        });
    }

    // Reframe helper exposed to controls
    const updateFraming = () => {
      if (!container || !threeRef.current) return;
      const w = Math.max(120, container.clientWidth || 800);
      const h = Math.max(120, container.clientHeight || 500);
      const framing = calculateMatchCameraFraming(w, h, cols, rows);
      controlsRef.current.baseDist = framing.dist;
      controlsRef.current.targetDist = framing.dist;
      controlsRef.current.currentDist = framing.dist;
      controlsRef.current.yaw = 0;
      controlsRef.current.pitch = 56;
      camera.fov = framing.fov;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
      renderer.setSize(w, h);
    };
    controlsRef.current.reframe = updateFraming;

    // WebGL Context Lost & Restored Safety Handlers
    const canvas = renderer.domElement;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      console.warn('MechaBombers: WebGL context lost in ArenaPreview3D. Preventing crash...');
    };
    const handleContextRestored = () => {
      console.info('MechaBombers: WebGL context restored in ArenaPreview3D.');
      updateFraming();
      renderLoopRef.current?.requestRender();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    // 6. Throttled & visibility-aware Animation loop
    const renderFrame = (delta: number, time: number) => {
      if (!threeRef.current || threeRef.current.disposed) return;

      const ctrl = controlsRef.current;

      // Auto-rotation only when user toggles 360 mode (no random idle drift so camera stays locked to match view)
      if (ctrl.autoRotate) {
        ctrl.yaw += delta * 0.35;
      }

      // Smooth distance damping
      ctrl.currentDist += (ctrl.targetDist - ctrl.currentDist) * Math.min(1, delta * 7);

      const pitchRad = (ctrl.pitch * Math.PI) / 180;
      const yawRad = ctrl.yaw;
      const r = Math.max(10, ctrl.currentDist);

      const camX = centerX + r * Math.cos(pitchRad) * Math.sin(yawRad);
      const camY = Math.max(2.5, r * Math.sin(pitchRad));
      const camZ = centerZ + r * Math.cos(pitchRad) * Math.cos(yawRad);

      camera.position.set(camX, camY, camZ);
      camera.lookAt(centerX, 0.2, centerZ);
      camera.updateMatrixWorld();

      // Update background scenery animations using up-to-date camera matrices
      const sceneSynced =
        threeRef.current.bgContainerGroup.visible && threeRef.current.arenaBoardGroup.visible;
      if (sceneSynced && threeRef.current.bgController) {
        threeRef.current.bgController.update(delta, time, null, threeRef.current.camera);
      }

      if (isRendererContextLost(renderer)) return;

      const bhLensing = sceneSynced ? threeRef.current.bgController?.blackHoleLensing : undefined;
      if (bhLensing) {
        if (!threeRef.current.lensingPipeline) {
          threeRef.current.lensingPipeline = new BlackHoleLensingPipeline(
            renderer,
            scene,
            camera,
            container.clientWidth || 800,
            container.clientHeight || 500,
            renderer.getPixelRatio()
          );
        }
        try {
          threeRef.current.lensingPipeline.render(renderer, scene, camera, bhLensing, time);
        } catch {}
      } else {
        if (threeRef.current.lensingPipeline) {
          threeRef.current.lensingPipeline.dispose();
          threeRef.current.lensingPipeline = null;
        }
        try {
          renderer.render(scene, camera);
        } catch {}
      }
    };

    const renderLoop = startViewerRenderLoop({
      element: container,
      targetFps: resolveUiViewerTargetFps(30, prefs),
      mode: interactive ? 'continuous' : 'on-demand',
      screenGroup: interactive ? ['arena_select', 'dm_arena_select'] : undefined,
      pauseOnModal: interactive,
      onFrame: renderFrame,
    });
    renderLoopRef.current = renderLoop;

    // ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      if (!container || !threeRef.current) return;
      const w = Math.max(120, container.clientWidth || 800);
      const h = Math.max(120, container.clientHeight || 500);
      camera.aspect = w / h;
      const framing = calculateMatchCameraFraming(w, h, cols, rows);
      controlsRef.current.baseDist = framing.dist;
      if (Math.abs(controlsRef.current.targetDist - controlsRef.current.baseDist) < 8) {
        controlsRef.current.targetDist = framing.dist;
      }
      camera.fov = framing.fov;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
      renderer.setSize(w, h);
      threeRef.current.lensingPipeline?.resize(w, h, renderer.getPixelRatio());
      renderLoop.requestRender();
    });
    resizeObserver.observe(container);

    // Cleanup on component unmount
    return () => {
      mountDisposed = true;
      bgRequestIdRef.current++;
      renderLoop.stop();
      renderLoopRef.current = null;
      if (threeRef.current) threeRef.current.disposed = true;
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      if (threeRef.current?.lensingPipeline) {
        threeRef.current.lensingPipeline.dispose();
        threeRef.current.lensingPipeline = null;
      }
      if (threeRef.current?.bgController) {
        threeRef.current.bgController.dispose();
      }
      disposeClonedFloorTextures(groundMat);
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      groundGeom.dispose();
      groundMat.dispose();
      stadiumCurbGeomH.dispose();
      stadiumCurbGeomV.dispose();
      stadiumBorderMat.dispose();
      pylonPoleGeom.dispose();
      pylonPoleMat.dispose();
      pylonHeadGeom.dispose();
      pylonHeadMat.dispose();
      beaconGeom.dispose();
      beaconMat.dispose();
      lavaPlinthGeom.dispose();
      lavaColumnGeom.dispose();
      lavaBasinGeom.dispose();
      lavaRimGeom.dispose();
      lavaBowlGeom.dispose();
      lavaStoneMat.dispose();
      lavaBronzeMat.dispose();
      lavaCauldronGlowMat.dispose();
      factoryCornerPlinthGeom.dispose();
      factoryCornerTrimGeom.dispose();
      factoryCornerLedGeom.dispose();
      factoryCapArmorMat.dispose();
      factoryCapTrimMat.dispose();
      factoryCornerLedMat.dispose();
      desertPlinthGeom.dispose();
      desertBasinGeom.dispose();
      desertFlameGeom.dispose();
      desertStoneMat.dispose();
      desertBronzeMat.dispose();
      desertFlameMat.dispose();
      cyberCornerBaseGeom.dispose();
      cyberCornerColGeom.dispose();
      cyberCornerRingGeom.dispose();
      cyberCornerLedGeom.dispose();
      cyberCornerSteelMat.dispose();
      cyberCornerTrimMat.dispose();
      cyberCornerLedMat.dispose();
      gyCornerPlinthGeom.dispose();
      gyCornerCapGeom.dispose();
      gyLanternBaseGeom.dispose();
      gyLanternGlassGeom.dispose();
      gyLanternRibGeom.dispose();
      gyLanternRoofGeom.dispose();
      gyCornerStoneMat.dispose();
      gyCornerIronMat.dispose();
      gyCornerGlowMat.dispose();
      toxicPlinthGeom.dispose();
      toxicCollarGeom.dispose();
      toxicBeaconGlassGeom.dispose();
      toxicBeaconCapGeom.dispose();
      toxicCornerSteelMat.dispose();
      toxicCornerTrimMat.dispose();
      toxicCornerGlowMat.dispose();
      candyBaseGeom.dispose();
      candyStripeGeom.dispose();
      candyCollarGeom.dispose();
      candyCapGeom.dispose();
      candyLanternGeom.dispose();
      candyTopFrameGeom.dispose();
      candyDarkCocoaMat.dispose();
      candyPinkStripeMat.dispose();
      candyLanternGlowMat.dispose();
      hardPillarsMesh.dispose();
      hardPillarsOutlineMesh.dispose();
      envMapTexture.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      threeRef.current = null;
    };
  }, [effectiveCols, effectiveRows, showPillars]);

  // 2. SYNCHRONIZED ATOMIC THEME SWITCH (ARENA BOARD + LIGHTING + 3D SCENERY TOGETHER)
  useEffect(() => {
    const t = threeRef.current;
    if (!t || t.disposed) return;

    // Skip redundant initial post-mount execution (mount effect already owns initial theme request)
    if (t.requestedTheme === theme && (t.committedTheme === theme || t.committedTheme === null)) {
      return;
    }

    t.requestedTheme = theme;
    const switchReqId = ++bgRequestIdRef.current;

    // Fast path: user switched away before async finished and came straight back to already-committed theme
    if (
      t.committedTheme === theme &&
      t.bgController &&
      t.arenaBoardGroup.visible &&
      t.bgContainerGroup.visible
    ) {
      setIsLoadingStage(false);
      controlsRef.current.reframe();
      renderLoopRef.current?.requestRender();
      return;
    }

    // Synchronous atomic path when chunk is already cached (zero loading flash or mixed frames)
    if (isArenaBackgroundLoaded(theme)) {
      const nextBg = createArenaBackground(theme, t.cols, t.rows, {
        graphicsPreset: t.prefs.preset,
        shadowsEnabled: t.prefs.shadowsEnabled,
        isMobile: t.prefs.isMobile,
      });
      commitThemePreviewSync(t, theme, nextBg);
      setIsLoadingStage(false);
      controlsRef.current.reframe();
      renderLoopRef.current?.requestRender();
      return;
    }

    // Asynchronous atomic path: keep currently committed arena + scenery 100% intact until new chunk resolves
    setIsLoadingStage(true);
    let switchCancelled = false;
    createArenaBackgroundAsync(
      theme,
      t.cols,
      t.rows,
      {
        graphicsPreset: t.prefs.preset,
        shadowsEnabled: t.prefs.shadowsEnabled,
        isMobile: t.prefs.isMobile,
      },
      () => switchCancelled || switchReqId !== bgRequestIdRef.current || t.disposed
    )
      .then((nextBg) => {
        if (switchCancelled || switchReqId !== bgRequestIdRef.current || t.disposed) {
          nextBg.dispose();
          return;
        }
        commitThemePreviewSync(t, theme, nextBg);
        setIsLoadingStage(false);
        controlsRef.current.reframe();
        renderLoopRef.current?.requestRender();
      })
      .catch((err) => {
        console.warn('ArenaPreview3D background switch failed:', err);
        if (switchReqId === bgRequestIdRef.current) setIsLoadingStage(false);
      });

    return () => {
      switchCancelled = true;
    };
  }, [theme]);

  // Pointer / Touch drag controls to inspect scenario in 3D
  const handlePointerDown = (e: React.PointerEvent) => {
    controlsRef.current.isDragging = true;
    controlsRef.current.lastMouseX = e.clientX;
    controlsRef.current.lastMouseY = e.clientY;
    controlsRef.current.dragMoved = 0;
    controlsRef.current.lastInteraction = performance.now() / 1000;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const ctrl = controlsRef.current;
    if (!ctrl.isDragging) return;

    const dx = e.clientX - ctrl.lastMouseX;
    const dy = e.clientY - ctrl.lastMouseY;
    ctrl.lastMouseX = e.clientX;
    ctrl.lastMouseY = e.clientY;
    ctrl.dragMoved += Math.hypot(dx, dy);
    ctrl.lastInteraction = performance.now() / 1000;

    ctrl.yaw -= dx * 0.007;
    ctrl.pitch = Math.max(15, Math.min(75, ctrl.pitch + dy * 0.18));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const ctrl = controlsRef.current;
    ctrl.isDragging = false;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);

    if (ctrl.dragMoved < 6 && onClick) {
      onClick();
    }
  };

  // Wheel to zoom in / out
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const ctrl = controlsRef.current;
    const zoomDelta = e.deltaY * 0.04;
    ctrl.targetDist = Math.max(18, Math.min(ctrl.baseDist * 1.8, ctrl.targetDist + zoomDelta));
    ctrl.lastInteraction = performance.now() / 1000;
  };

  const handleZoom = (factor: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const ctrl = controlsRef.current;
    ctrl.targetDist = Math.max(18, Math.min(ctrl.baseDist * 1.8, ctrl.targetDist * factor));
    ctrl.lastInteraction = performance.now() / 1000;
  };

  const handleResetFraming = (e: React.MouseEvent) => {
    e.stopPropagation();
    controlsRef.current.reframe();
    controlsRef.current.lastInteraction = performance.now() / 1000;
  };

  const toggleAutoRotate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !autoRotateState;
    setAutoRotateState(next);
    controlsRef.current.autoRotate = next;
    controlsRef.current.lastInteraction = performance.now() / 1000;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerUp={interactive ? handlePointerUp : undefined}
      onPointerCancel={interactive ? handlePointerUp : undefined}
      onWheel={interactive ? handleWheel : undefined}
      className={`relative w-full h-full overflow-hidden touch-none select-none ${
        interactive ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      } ${className}`}
    >
      {/* Interactive Controls Overlay in Top-Left */}
      {interactive && showOverlayControls && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex items-center gap-1.5 p-1.5 rounded-2xl bg-white/95 border-2 border-[#0F2B5B] shadow-[0_4px_12px_rgba(10,29,59,0.25)]"
        >
          <button
            type="button"
            onClick={handleResetFraming}
            title={language === 'pt' ? 'Ajustar cenário inteiro na tela (Resetar visão)' : 'Fit whole arena (Reset view)'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-b from-[#F4F8FF] to-[#E1ECFF] hover:from-[#FEF08A] hover:to-[#FACC15] text-[#0A1D3B] border border-[#93C5FD] flex items-center justify-center transition-all cursor-pointer"
          >
            <Maximize2 className="w-4 h-4 stroke-[2.4]" />
          </button>

          <button
            type="button"
            onClick={(e) => handleZoom(0.82, e)}
            title={language === 'pt' ? 'Aproximar (Zoom In)' : 'Zoom In'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-b from-[#F4F8FF] to-[#E1ECFF] hover:from-[#FEF08A] hover:to-[#FACC15] text-[#0A1D3B] border border-[#93C5FD] flex items-center justify-center transition-all cursor-pointer"
          >
            <ZoomIn className="w-4 h-4 stroke-[2.4]" />
          </button>

          <button
            type="button"
            onClick={(e) => handleZoom(1.22, e)}
            title={language === 'pt' ? 'Afastar (Zoom Out)' : 'Zoom Out'}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-b from-[#F4F8FF] to-[#E1ECFF] hover:from-[#FEF08A] hover:to-[#FACC15] text-[#0A1D3B] border border-[#93C5FD] flex items-center justify-center transition-all cursor-pointer"
          >
            <ZoomOut className="w-4 h-4 stroke-[2.4]" />
          </button>

          <button
            type="button"
            onClick={toggleAutoRotate}
            title={language === 'pt' ? 'Girar 360° cenário' : 'Toggle 360° orbit'}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
              autoRotateState
                ? 'bg-gradient-to-b from-[#FFEC5C] to-[#F59E0B] text-[#0A1D3B] border-[#0F2B5B]'
                : 'bg-gradient-to-b from-[#F4F8FF] to-[#E1ECFF] hover:from-[#FEF08A] hover:to-[#FACC15] text-[#0A1D3B] border-[#93C5FD]'
            }`}
          >
            <RotateCw className={`w-4 h-4 stroke-[2.4] ${autoRotateState ? 'animate-spin' : ''}`} />
          </button>
        </div>
      )}

      {interactive && isLoadingStage && (
        <div className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-20 px-3 py-1.5 rounded-xl bg-[#07132c]/90 border border-[#38bdf8]/75 text-[#e0f2fe] font-ui font-bold text-[11px] flex items-center gap-2 pointer-events-none shadow-[0_4px_12px_rgba(2,6,23,0.45)]">
          <RotateCw className="w-3.5 h-3.5 text-[#38bdf8] animate-spin shrink-0" />
          <span>{language === 'pt' ? 'Carregando cenário...' : 'Loading stage...'}</span>
        </div>
      )}
    </div>
  );
};
