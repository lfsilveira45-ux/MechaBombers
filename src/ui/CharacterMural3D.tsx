/**
 * MechaBombers - 3D Character Mural (Mural dos 10 Robôs Combatentes)
 *
 * Renders all 10 unique cybernetic combat robot models simultaneously in a bright,
 * tightly framed retro-arcade gallery:
 * - Compact hero proportions (~65% larger models on screen) so every silhouette,
 *   helmet, horn, wing, shield, dish, and claw detail reads unmistakably.
 * - Radial contact shadows, stepped metallic pedestals, studio gradient backdrop,
 *   and dynamic 3-point lighting.
 * - Selected robot steps forward, scales up slightly, and strikes an energetic
 *   victory pose while peers glance around and react with expressive OLED visors.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CharacterId } from '../game/types';
import { CHARACTERS } from '../game/constants';
import { createBombermanMesh, setRobotVisorExpression } from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { getCharacterNeonColor, VisorExpression } from '../graphics/textureGenerator';
import { createStylizedMaterial, updateStylizedLightingContext } from '../graphics/stylizedLighting';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
} from '../graphics/uiViewerUtils';

interface CharacterMural3DProps {
  selectedCharacterId: CharacterId;
  onSelectCharacter: (charId: CharacterId) => void;
  className?: string;
  confirmedSlots?: { slotId: number; charId: CharacterId; isRandom?: boolean }[];
}

interface RobotSlotLayout {
  charId: CharacterId;
  x: number;
  y: number;
  z: number;
  tier: 'upper' | 'lower';
  neighborYaw: number;
  neighborPitch: number;
  reactionExpr: VisorExpression;
  secondaryYaw?: number;
  secondaryExpr?: VisorExpression;
}

// Tightened 5x2 gallery spacing so every character renders large and crisp
const ROBOT_LAYOUTS: RobotSlotLayout[] = [
  // Upper Tier (Row 1: 5 robots)
  {
    charId: 'vektor',
    x: -2.96, y: 0.50, z: -0.68,
    tier: 'upper',
    neighborYaw: 0.44,
    neighborPitch: -0.04,
    reactionExpr: 'victory',
    secondaryYaw: 0.25,
    secondaryExpr: 'special',
  },
  {
    charId: 'bastion',
    x: -1.48, y: 0.50, z: -0.68,
    tier: 'upper',
    neighborYaw: -0.44,
    neighborPitch: 0.02,
    reactionExpr: 'danger',
    secondaryYaw: 0.38,
    secondaryExpr: 'idle',
  },
  {
    charId: 'sprout',
    x: 0.0, y: 0.50, z: -0.68,
    tier: 'upper',
    neighborYaw: 0.42,
    neighborPitch: -0.02,
    reactionExpr: 'special',
    secondaryYaw: -0.40,
    secondaryExpr: 'victory',
  },
  {
    charId: 'prism',
    x: 1.48, y: 0.50, z: -0.68,
    tier: 'upper',
    neighborYaw: 0.42,
    neighborPitch: 0.0,
    reactionExpr: 'attacking',
    secondaryYaw: -0.40,
    secondaryExpr: 'special',
  },
  {
    charId: 'fuse',
    x: 2.96, y: 0.50, z: -0.68,
    tier: 'upper',
    neighborYaw: -0.44,
    neighborPitch: 0.0,
    reactionExpr: 'stunned',
    secondaryYaw: -0.25,
    secondaryExpr: 'danger',
  },

  // Lower Tier (Row 2: 5 robots)
  {
    charId: 'aegis',
    x: -2.96, y: -0.82, z: 0.56,
    tier: 'lower',
    neighborYaw: 0.42,
    neighborPitch: -0.02,
    reactionExpr: 'victory',
    secondaryYaw: 0.22,
    secondaryExpr: 'special',
  },
  {
    charId: 'hopper',
    x: -1.48, y: -0.82, z: 0.56,
    tier: 'lower',
    neighborYaw: -0.42,
    neighborPitch: 0.0,
    reactionExpr: 'victory',
    secondaryYaw: 0.40,
    secondaryExpr: 'special',
  },
  {
    charId: 'echo',
    x: 0.0, y: -0.82, z: 0.56,
    tier: 'lower',
    neighborYaw: 0.42,
    neighborPitch: -0.04,
    reactionExpr: 'special',
    secondaryYaw: -0.42,
    secondaryExpr: 'special',
  },
  {
    charId: 'clamp',
    x: 1.48, y: -0.82, z: 0.56,
    tier: 'lower',
    neighborYaw: 0.42,
    neighborPitch: 0.0,
    reactionExpr: 'danger',
    secondaryYaw: -0.38,
    secondaryExpr: 'idle',
  },
  {
    charId: 'nova',
    x: 2.96, y: -0.82, z: 0.56,
    tier: 'lower',
    neighborYaw: -0.44,
    neighborPitch: 0.0,
    reactionExpr: 'victory',
    secondaryYaw: -0.24,
    secondaryExpr: 'special',
  },
];

function createMuralBackdropTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#93c5fd');
    grad.addColorStop(0.5, '#dbeafe');
    grad.addColorStop(0.85, '#eff6ff');
    grad.addColorStop(1.0, '#fef3c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.52)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const CharacterMural3D: React.FC<CharacterMural3DProps> = ({
  selectedCharacterId,
  onSelectCharacter,
  className = 'w-full h-full min-h-[260px]',
  confirmedSlots = [],
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const selectedCharRef = useRef<CharacterId>(selectedCharacterId);
  selectedCharRef.current = selectedCharacterId;

  const onSelectRef = useRef(onSelectCharacter);
  onSelectRef.current = onSelectCharacter;

  const [labelCoords, setLabelCoords] = useState<Record<string, { x: number; y: number }>>({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let width = container.clientWidth || 720;
    let height = container.clientHeight || 400;

    // 1. Bright Retro Studio Scene
    const scene = new THREE.Scene();
    const bgTex = createMuralBackdropTexture();
    scene.background = bgTex;
    scene.fog = new THREE.Fog(0xdbeafe, 12, 24);

    // 2. Hero Front Camera
    const camera = new THREE.PerspectiveCamera(29, width / Math.max(1, height), 0.1, 45);
    camera.position.set(0, 0.34, 7.2);
    camera.lookAt(0, 0.24, 0);

    const prefs = readViewerGraphicsPrefs();

    // 3. Renderer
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
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = false;
    scene.environment = null;

    container.appendChild(renderer.domElement);

    // 4. 3-Point Studio Lighting Rig
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.05);
    scene.add(ambientLight);

    const dirKey = new THREE.DirectionalLight(0xfffbeb, 2.25);
    dirKey.position.set(2.5, 8.5, 7.5);
    scene.add(dirKey);

    const dirFill = new THREE.DirectionalLight(0x93c5fd, 1.2);
    dirFill.position.set(-5.0, 4.0, 6.0);
    scene.add(dirFill);

    const rimBack = new THREE.DirectionalLight(0xfef08a, 1.45);
    rimBack.position.set(0, 5.0, -4.5);
    scene.add(rimBack);

    // 5. Tiered Gallery Architecture
    const wallGeom = new THREE.PlaneGeometry(22, 11);
    const wallMat = createStylizedMaterial('matte', {
      color: 0xf1f5f9,
    });
    const wallMesh = new THREE.Mesh(wallGeom, wallMat);
    wallMesh.position.set(0, 0.4, -1.75);
    scene.add(wallMesh);

    const gridHelper = new THREE.GridHelper(20, 24, 0x94a3b8, 0xcbd5e1);
    gridHelper.rotation.x = Math.PI / 2;
    gridHelper.position.set(0, 0.4, -1.73);
    scene.add(gridHelper);

    // Ground gallery floor for lower row
    const lowerFloorMat = createStylizedMaterial('matte', {
      color: 0xe2e8f0,
    });
    const lowerFloor = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.2, 2.4), lowerFloorMat);
    lowerFloor.position.set(0, -1.04, 0.56);
    scene.add(lowerFloor);

    // Upper Tier Architectural Riser Shelf
    const riserGeom = new THREE.BoxGeometry(10.6, 0.24, 1.9);
    const riserMat = createStylizedMaterial('painted_armor', {
      color: 0xf8fafc,
    });
    const riserMesh = new THREE.Mesh(riserGeom, riserMat);
    riserMesh.position.set(0, 0.28, -0.68);
    scene.add(riserMesh);

    // Royal Cobalt & Golden Edge Trim
    const shelfEdgeMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
    const shelfEdge = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.05, 0.05), shelfEdgeMat);
    shelfEdge.position.set(0, 0.41, 0.27);
    scene.add(shelfEdge);

    const shelfGoldTrimMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const shelfGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.025, 0.04), shelfGoldTrimMat);
    shelfGoldTrim.position.set(0, 0.37, 0.275);
    scene.add(shelfGoldTrim);

    // 6. Build All 10 Unique Robot Models
    interface RobotEntry {
      charId: CharacterId;
      mesh: THREE.Group;
      pedestal: THREE.Mesh;
      neonRing: THREE.Mesh;
      lightColumn: THREE.Mesh;
      markerMesh: THREE.Mesh;
      baseX: number;
      baseY: number;
      baseZ: number;
      neonHex: number;
      currentScale: number;
      currentZOffset: number;
      layout: RobotSlotLayout;
      torso: THREE.Object3D | null;
      leftArm: THREE.Object3D | null;
      rightArm: THREE.Object3D | null;
      head: THREE.Object3D | null;
      leftEar: THREE.Object3D | null;
      rightEar: THREE.Object3D | null;
      dishGroup: THREE.Object3D | null;
      clampClaw: THREE.Object3D | null;
      aegisShield: THREE.Object3D | null;
    }

    const robotEntries: RobotEntry[] = [];
    const raycastHitboxes: THREE.Mesh[] = [];

    const pedGeom = new THREE.CylinderGeometry(0.58, 0.68, 0.11, 32);
    const pedCapGeom = new THREE.CylinderGeometry(0.52, 0.54, 0.015, 32);
    const ringGeom = new THREE.TorusGeometry(0.59, 0.024, 14, 42);
    const colGeom = new THREE.CylinderGeometry(0.56, 0.56, 1.95, 24, 1, true);
    const markerGeom = new THREE.ConeGeometry(0.13, 0.25, 4);
    markerGeom.rotateX(Math.PI);

    const shadowTex = createContactShadowTexture();
    const shadowPlaneGeom = new THREE.PlaneGeometry(0.95, 0.95);
    const sharedShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const pedCapMat = createStylizedMaterial('metal', {
      color: 0x1e293b,
    });

    ROBOT_LAYOUTS.forEach((layout, index) => {
      const { charId, x, y, z } = layout;
      const charDef = CHARACTERS[charId];
      const neonColorStr = getCharacterNeonColor(charId);
      const neonHex = parseInt(neonColorStr.replace('#', '0x'), 16);

      // Pedestal
      const pedMat = createStylizedMaterial('painted_armor', {
        color: 0xf8fafc,
      });
      const pedestal = new THREE.Mesh(pedGeom, pedMat);
      pedestal.position.set(x, y - 0.06, z);
      scene.add(pedestal);

      const pedCap = new THREE.Mesh(pedCapGeom, pedCapMat);
      pedCap.position.set(x, y - 0.002, z);
      scene.add(pedCap);

      // Soft Contact Shadow on top of pedestal
      const shadowMesh = new THREE.Mesh(shadowPlaneGeom, sharedShadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.set(x, y + 0.009, z);
      scene.add(shadowMesh);

      // Pedestal Neon Rim
      const ringMat = new THREE.MeshBasicMaterial({ color: neonHex });
      const neonRing = new THREE.Mesh(ringGeom, ringMat);
      neonRing.rotation.x = Math.PI / 2;
      neonRing.position.set(x, y + 0.005, z);
      scene.add(neonRing);

      // Light Column
      const colMat = new THREE.MeshBasicMaterial({
        color: neonHex,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const lightColumn = new THREE.Mesh(colGeom, colMat);
      lightColumn.position.set(x, y + 0.98, z);
      scene.add(lightColumn);

      // Overhead Selector Chevron
      const markerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const markerMesh = new THREE.Mesh(markerGeom, markerMat);
      markerMesh.position.set(x, y + 1.72, z);
      markerMesh.visible = false;
      scene.add(markerMesh);

      // Procedural Bespoke Robot Mesh (Enlarged 1.10x base!)
      const robotMesh = createBombermanMesh(charDef);
      robotMesh.scale.setScalar(1.10);
      robotMesh.position.set(x, y, z);
      robotMesh.rotation.set(0, 0, 0);
      scene.add(robotMesh);

      // Raycast Hitbox
      const hitGeom = new THREE.CylinderGeometry(0.72, 0.72, 1.9, 12);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitbox = new THREE.Mesh(hitGeom, hitMat);
      hitbox.position.set(x, y + 0.86, z);
      hitbox.userData = { charId, index };
      scene.add(hitbox);
      raycastHitboxes.push(hitbox);

      const head = robotMesh.getObjectByName('head') || null;
      robotEntries.push({
        charId,
        mesh: robotMesh,
        pedestal,
        neonRing,
        lightColumn,
        markerMesh,
        baseX: x,
        baseY: y,
        baseZ: z,
        neonHex,
        currentScale: 1.10,
        currentZOffset: 0,
        layout,
        torso: robotMesh.getObjectByName('torso') || null,
        leftArm: robotMesh.getObjectByName('leftArm') || null,
        rightArm: robotMesh.getObjectByName('rightArm') || null,
        head,
        leftEar: head?.getObjectByName('leftEar') || null,
        rightEar: head?.getObjectByName('rightEar') || null,
        dishGroup: head?.getObjectByName('dishGroup') || null,
        clampClaw: robotMesh.getObjectByName('clamp_claw') || null,
        aegisShield: robotMesh.getObjectByName('aegisShield') || null,
      });
    });

    // 7. Pointer Interaction
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-999, -999);
    let hoveredCharId: CharacterId | null = null;
    let lastMoveRaycastMs = 0;

    const handlePointerMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycastMs < 32) return;
      lastMoveRaycastMs = now;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(raycastHitboxes, false);

      if (intersects.length > 0) {
        hoveredCharId = intersects[0].object.userData.charId as CharacterId;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredCharId = null;
        renderer.domElement.style.cursor = 'default';
      }
    };

    const handlePointerClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(raycastHitboxes, false);

      if (intersects.length > 0) {
        const targetId = intersects[0].object.userData.charId as CharacterId;
        onSelectRef.current(targetId);
      }
    };

    const domElement = renderer.domElement;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    domElement.addEventListener('mousemove', handlePointerMove);
    domElement.addEventListener('click', handlePointerClick);
    domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const muralTarget = new THREE.Vector3(0, 0.24, 0);
    // 8. Animation Loop (throttled & visibility-aware)
    const renderFrame = (dt: number, time: number) => {
      const currentSelected = selectedCharRef.current;

      robotEntries.forEach((entry, i) => {
        const isSelected = entry.charId === currentSelected;
        const isHovered = entry.charId === hoveredCharId;
        const layout = entry.layout;

        const phase = i * 2.55;
        const pTime = time + phase;
        const timeline = (time + i * 2.8) % 11.5;

        // Smooth pop-forward & slight zoom for selected/hovered fighter
        const targetScale = isSelected ? 1.24 : isHovered ? 1.17 : 1.10;
        const targetZOffset = isSelected ? 0.22 : isHovered ? 0.10 : 0.0;
        entry.currentScale = THREE.MathUtils.damp(entry.currentScale, targetScale, 12, dt);
        entry.currentZOffset = THREE.MathUtils.damp(entry.currentZOffset, targetZOffset, 12, dt);
        entry.mesh.scale.setScalar(entry.currentScale);

        entry.mesh.rotation.set(0, 0, 0);

        const breath = Math.sin(pTime * 2.8);
        const selectedBounce = isSelected ? Math.abs(Math.sin(time * 4.4)) * 0.055 : 0;
        const bob = breath * 0.018 + selectedBounce;
        entry.mesh.position.set(entry.baseX, entry.baseY + bob, entry.baseZ + entry.currentZOffset);

        if (entry.torso) {
          entry.torso.scale.y = 1 + breath * 0.022;
          entry.torso.scale.x = 1 + Math.cos(pTime * 2.8) * 0.014;
        }

        const leftArm = entry.leftArm;
        const rightArm = entry.rightArm;
        const armSway = Math.sin(pTime * 2.1) * 0.045;

        if (leftArm && rightArm) {
          if (isSelected) {
            // Energetic victory stance
            leftArm.rotation.z = -0.45 + Math.sin(time * 6) * 0.12;
            leftArm.rotation.x = -0.22;
            rightArm.rotation.z = 0.45 - Math.sin(time * 6) * 0.12;
            rightArm.rotation.x = -0.22;
          } else {
            leftArm.rotation.z = -0.17 + armSway;
            leftArm.rotation.x = Math.sin(pTime * 2.4) * 0.05;
            rightArm.rotation.z = 0.17 - armSway;
            rightArm.rotation.x = -Math.sin(pTime * 2.4) * 0.05;
          }
        }

        // Character-specific living mechanical quirks
        if (entry.dishGroup) {
          entry.dishGroup.rotation.y = Math.sin(pTime * 1.4) * 0.36;
        }
        if (entry.aegisShield) {
          entry.aegisShield.rotation.z = time * 0.4;
        }
        if (entry.clampClaw) {
          entry.clampClaw.rotation.x = Math.sin(pTime * 2.2) * 0.12;
        }

        const head = entry.head;
        let targetExpr: VisorExpression = 'idle';

        if (head) {
          if (isSelected) {
            head.rotation.y = Math.sin(time * 2.6) * 0.06;
            head.rotation.x = Math.sin(time * 3.2) * 0.04;
            targetExpr = 'victory';
          } else if (timeline >= 3.8 && timeline < 6.8) {
            const glanceProgress = (timeline - 3.8) / 3.0;
            const glanceWeight = Math.sin(glanceProgress * Math.PI);

            head.rotation.y = layout.neighborYaw * glanceWeight;
            head.rotation.x = layout.neighborPitch * glanceWeight;

            if (glanceWeight > 0.35) {
              targetExpr = layout.reactionExpr;
              if (layout.charId === 'hopper') {
                const wiggle = Math.sin(time * 20) * 0.2 * glanceWeight;
                if (entry.leftEar) entry.leftEar.rotation.z = 0.35 + wiggle;
                if (entry.rightEar) entry.rightEar.rotation.z = -0.35 - wiggle;
              } else if (layout.charId === 'clamp' && rightArm) {
                rightArm.rotation.x = -0.22 - glanceWeight * 0.24;
              }
            } else {
              targetExpr = 'idle';
              if (layout.charId === 'hopper') {
                if (entry.leftEar) entry.leftEar.rotation.z = 0.38;
                if (entry.rightEar) entry.rightEar.rotation.z = -0.38;
              }
            }
          } else if (timeline >= 6.8 && timeline < 8.8) {
            const scanProgress = (timeline - 6.8) / 2.0;
            const scanWeight = Math.sin(scanProgress * Math.PI);
            const secondaryYaw = layout.secondaryYaw ?? -layout.neighborYaw * 0.4;

            head.rotation.y = secondaryYaw * scanWeight;
            head.rotation.x = -0.07 * scanWeight;
            targetExpr = scanWeight > 0.4 && layout.secondaryExpr ? layout.secondaryExpr : 'idle';
          } else {
            head.rotation.y = Math.sin(pTime * 1.4) * 0.045;
            head.rotation.x = Math.sin(pTime * 1.8) * 0.03;
            if (layout.charId === 'hopper') {
              if (entry.leftEar) entry.leftEar.rotation.z = 0.38 + Math.sin(pTime * 4) * 0.06;
              if (entry.rightEar) entry.rightEar.rotation.z = -0.38 - Math.sin(pTime * 4) * 0.06;
            }
            const blinkCycle = (pTime + i * 1.15) % 3.8;
            targetExpr = blinkCycle < 0.16 ? 'blink' : 'idle';
          }
        }

        if (isHovered && !isSelected) {
          targetExpr = 'special';
        }
        setRobotVisorExpression(entry.mesh, targetExpr);

        const ringMat = entry.neonRing.material as THREE.MeshBasicMaterial;
        const colMat = entry.lightColumn.material as THREE.MeshBasicMaterial;

        if (isSelected) {
          entry.markerMesh.visible = true;
          entry.markerMesh.position.set(
            entry.baseX,
            entry.baseY + 1.82 + Math.sin(time * 6) * 0.04,
            entry.baseZ + entry.currentZOffset
          );
          entry.markerMesh.rotation.y = time * 2.2;
          colMat.opacity = 0.22 + Math.sin(time * 4) * 0.06;
          entry.neonRing.scale.set(1.12, 1.12, 1.12);
          ringMat.color.setHex(0xfacc15);
        } else if (isHovered) {
          entry.markerMesh.visible = false;
          colMat.opacity = 0.11;
          entry.neonRing.scale.set(1.06, 1.06, 1.06);
          ringMat.color.setHex(entry.neonHex);
        } else {
          entry.markerMesh.visible = false;
          colMat.opacity = 0.0;
          entry.neonRing.scale.set(1.0, 1.0, 1.0);
          ringMat.color.setHex(entry.neonHex);
        }
      });

      if (!isRendererContextLost(renderer)) {
        try {
          updateStylizedLightingContext('studio', camera, dirKey.position, muralTarget);
          renderer.render(scene, camera);
        } catch {}
      }
    };

    // 9. Tight Responsive Camera & 2D Label Projection
    const updateCameraAndLabels = () => {
      if (!container) return;
      width = Math.max(container.clientWidth || 720, 260);
      height = Math.max(container.clientHeight || 400, 180);
      const aspect = width / Math.max(1, height);
      camera.aspect = aspect;

      // Tightly bounded box around 5x2 enlarged fighters (-2.96..2.96 width, -0.95..1.98 vertical)
      const targetWidth = 7.4;
      const targetHeight = 2.95;

      let fov = 29;
      if (aspect < 1.0) {
        fov = 38;
      } else if (aspect < 1.35) {
        fov = 32;
      } else {
        fov = 29;
      }
      camera.fov = fov;

      const radFov = (fov * Math.PI) / 180;
      const distForHeight = (targetHeight / 2) / Math.tan(radFov / 2);
      const distForWidth = (targetWidth / 2) / (aspect * Math.tan(radFov / 2));

      const requiredDist = Math.max(distForHeight, distForWidth) + 0.55;
      const finalZ = Math.max(6.2, requiredDist);

      camera.position.set(0, 0.34, finalZ);
      camera.lookAt(0, 0.24, 0);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
      renderer.setSize(width, height);

      const coords: Record<string, { x: number; y: number }> = {};
      const projVec = new THREE.Vector3();
      ROBOT_LAYOUTS.forEach((slot) => {
        projVec.set(slot.x, slot.y - 0.14, slot.z + 0.1);
        projVec.project(camera);
        coords[slot.charId] = {
          x: (projVec.x * 0.5 + 0.5) * 100,
          y: (-(projVec.y * 0.5) + 0.5) * 100,
        };
      });
      setLabelCoords(coords);
    };

    const handleContextRestored = () => {
      updateCameraAndLabels();
    };
    domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    updateCameraAndLabels();
    const resizeObserver = new ResizeObserver(updateCameraAndLabels);
    resizeObserver.observe(container);

    const renderLoop = startViewerRenderLoop({
      element: container,
      targetFps: resolveUiViewerTargetFps(30, prefs),
      pauseOnModal: true,
      onFrame: renderFrame,
    });

    return () => {
      renderLoop.stop();
      resizeObserver.disconnect();
      domElement.removeEventListener('mousemove', handlePointerMove);
      domElement.removeEventListener('click', handlePointerClick);
      domElement.removeEventListener('webglcontextlost', handleContextLost);
      domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeObjectSafely(scene);

      bgTex.dispose();
      shadowTex.dispose();

      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(domElement)) {
        container.removeChild(domElement);
      }
    };
  }, []);

  return (
    <div className={`relative select-none ${className}`}>
      <div ref={mountRef} className="w-full h-full" />

      {/* Floor Pedestal Labels Overlay */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {ROBOT_LAYOUTS.map((slot) => {
          const char = CHARACTERS[slot.charId];
          const isSelected = slot.charId === selectedCharacterId;
          const assignedSlot = confirmedSlots.find((s) => !s.isRandom && s.charId === slot.charId);
          const pos = labelCoords[slot.charId];

          const isUpper = slot.tier === 'upper';
          const topPercent = pos ? `${pos.y}%` : isUpper ? '44%' : '87%';
          const leftPercent = pos ? `${pos.x}%` : `${50 + (slot.x / 3.8) * 40}%`;

          return (
            <div
              key={slot.charId}
              className="absolute -translate-x-1/2 flex flex-col items-center transition-all duration-150"
              style={{ top: topPercent, left: leftPercent }}
            >
              <div
                className={`px-2 py-0.5 rounded-md font-pixel text-[9px] sm:text-[10px] font-bold border-2 transition-all flex items-center gap-1 whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#FACC15] text-[#182238] border-[#1E293B] shadow-[0_3px_0_#1E293B] scale-110'
                    : 'bg-[#FFFDF7]/95 text-[#182238] border-[#1E293B] shadow-[0_2px_0_#1E293B]'
                }`}
              >
                {assignedSlot && (
                  <span className="px-1 py-0.5 rounded bg-[#2563EB] text-white text-[8px] font-extrabold mr-0.5">
                    P{assignedSlot.slotId}
                  </span>
                )}
                <span>{char.name}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
