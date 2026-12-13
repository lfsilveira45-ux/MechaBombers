/**
 * MechaBombers - Single-Context 10-Character Pedestal Grid 3D Renderer
 * Renders all 10 live 3D combat robots standing on glossy colored circular pedestals
 * using ONE shared WebGLRenderer with setScissor/setViewport aligned to each card's stage slot.
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CharacterId } from '../game/types';
import { CHARACTERS } from '../game/constants';
import { createBombermanMesh, setRobotVisorExpression } from '../graphics/models';
import {
  animateCharacterIdleQuirks,
  extractCharacterAnimParts,
  resetCharacterWalkPosture,
  type CharacterAnimParts,
} from '../graphics/characters/characterWalkAnimator';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { VisorExpression } from '../graphics/textureGenerator';
import { createStylizedMaterial, updateStylizedLightingContext } from '../graphics/stylizedLighting';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
} from '../graphics/uiViewerUtils';

export const CHARACTER_ORDER: CharacterId[] = [
  'vektor',
  'bastion',
  'sprout',
  'prism',
  'fuse',
  'aegis',
  'hopper',
  'echo',
  'clamp',
  'nova',
];

export const PEDESTAL_COLORS: Record<CharacterId, number> = {
  vektor: 0x06b6d4,
  bastion: 0xec4899,
  sprout: 0x22c55e,
  prism: 0x9333ea,
  fuse: 0xfacc15,
  aegis: 0x06b6d4,
  hopper: 0xec4899,
  echo: 0x2563eb,
  clamp: 0x06b6d4,
  nova: 0xef4444,
};

interface CharacterGrid3DProps {
  gridContainerRef: React.RefObject<HTMLDivElement | null>;
  slotRefs: React.MutableRefObject<Partial<Record<CharacterId, HTMLDivElement | null>>>;
  selectedCharId: CharacterId;
  hoveredCharId: CharacterId | null;
  onReady?: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(10, 29, 59, 0.48)');
    grad.addColorStop(0.55, 'rgba(10, 29, 59, 0.16)');
    grad.addColorStop(1.0, 'rgba(10, 29, 59, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface CharacterRig {
  charId: CharacterId;
  xOffset: number;
  root: THREE.Group;
  robot: THREE.Group;
  pedRing: THREE.Mesh;
  torso: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  leftEar: THREE.Object3D | null;
  rightEar: THREE.Object3D | null;
  dishGroup: THREE.Object3D | null;
  clampClaw: THREE.Object3D | null;
  aegisShield: THREE.Object3D | null;
  parts: CharacterAnimParts;
  currentScale: number;
}

export const CharacterGrid3D: React.FC<CharacterGrid3DProps> = ({
  gridContainerRef,
  slotRefs,
  selectedCharId,
  hoveredCharId,
  onReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const selectedRef = useRef<CharacterId>(selectedCharId);
  selectedRef.current = selectedCharId;
  const hoveredRef = useRef<CharacterId | null>(hoveredCharId);
  hoveredRef.current = hoveredCharId;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = gridContainerRef.current;
    if (!canvas || !container) return;

    const prefs = readViewerGraphicsPrefs();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        stencil: false,
        antialias: shouldUseUiViewerAntialias(prefs),
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.warn('MechaBombers: WebGLRenderer init failed in CharacterGrid3D:', err);
      return;
    }

    const updateRendererSize = () => {
      const w = Math.max(120, container.clientWidth || 800);
      const h = Math.max(120, container.clientHeight || 420);
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
      renderer.setSize(w, h, false);
    };

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);
    updateRendererSize();

    const scene = new THREE.Scene();
    scene.environment = null;

    // Crisp 3-point arcade studio lighting (translation-invariant across all X bays)
    const ambient = new THREE.AmbientLight(0xffffff, 1.05);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.15);
    keyLight.position.set(2.8, 6.2, 5.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xbae6fd, 1.15);
    fillLight.position.set(-4.2, 3.0, 4.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.1);
    rimLight.position.set(0.0, 4.5, -5.0);
    scene.add(rimLight);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);

    // Shared pedestal geometries & materials
    const shadowTex = createContactShadowTexture();
    const shadowGeom = new THREE.PlaneGeometry(0.98, 0.98);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    const navyRimGeom = new THREE.CylinderGeometry(0.67, 0.72, 0.045, 36);
    const navyRimMat = createStylizedMaterial('painted_armor', {
      color: 0x0f2b5b,
    });

    const whiteBevelGeom = new THREE.CylinderGeometry(0.62, 0.66, 0.045, 36);
    const whiteBevelMat = createStylizedMaterial('gloss_candy', {
      color: 0xf8fafc,
    });

    const topDiscGeom = new THREE.CylinderGeometry(0.55, 0.59, 0.04, 36);
    const ringGeom = new THREE.TorusGeometry(0.585, 0.022, 12, 40);

    const rigs: CharacterRig[] = [];

    CHARACTER_ORDER.forEach((charId, idx) => {
      const xOffset = idx * 10;
      const root = new THREE.Group();
      root.position.set(xOffset, 0, 0);
      scene.add(root);

      const pedColor = PEDESTAL_COLORS[charId] ?? 0x06b6d4;

      // 3-tier glossy arcade pedestal
      const navyRim = new THREE.Mesh(navyRimGeom, navyRimMat);
      navyRim.position.y = -0.075;
      root.add(navyRim);

      const whiteBevel = new THREE.Mesh(whiteBevelGeom, whiteBevelMat);
      whiteBevel.position.y = -0.036;
      root.add(whiteBevel);

      const topMat = createStylizedMaterial('painted_armor', {
        color: pedColor,
      });
      const topDisc = new THREE.Mesh(topDiscGeom, topMat);
      topDisc.position.y = -0.012;
      root.add(topDisc);

      const ringMat = new THREE.MeshBasicMaterial({ color: pedColor });
      const pedRing = new THREE.Mesh(ringGeom, ringMat);
      pedRing.rotation.x = Math.PI / 2;
      pedRing.position.y = 0.008;
      root.add(pedRing);

      const contactShadow = new THREE.Mesh(shadowGeom, shadowMat);
      contactShadow.rotation.x = -Math.PI / 2;
      contactShadow.position.y = 0.012;
      root.add(contactShadow);

      // Robot Mesh
      const def = CHARACTERS[charId];
      const robot = createBombermanMesh(def);
      robot.scale.setScalar(1.0);
      robot.position.set(0, 0.01, 0);
      root.add(robot);

      const head = robot.getObjectByName('head') || null;
      rigs.push({
        charId,
        xOffset,
        root,
        robot,
        pedRing,
        torso: robot.getObjectByName('torso') || null,
        head,
        leftArm: robot.getObjectByName('leftArm') || null,
        rightArm: robot.getObjectByName('rightArm') || null,
        leftEar: head?.getObjectByName('leftEar') || null,
        rightEar: head?.getObjectByName('rightEar') || null,
        dishGroup: head?.getObjectByName('dishGroup') || null,
        clampClaw: robot.getObjectByName('clamp_claw') || null,
        aegisShield: robot.getObjectByName('aegisShield') || null,
        parts: extractCharacterAnimParts(robot),
        currentScale: 1.0,
      });
    });

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      updateRendererSize();
    };
    canvas.addEventListener('webglcontextlost', handleContextLost, false);
    canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

    const resizeObserver = new ResizeObserver(() => {
      updateRendererSize();
    });
    resizeObserver.observe(container);

    const rendererSize = new THREE.Vector2();
    const slotKeyPos = new THREE.Vector3();
    const slotTargetPos = new THREE.Vector3();

    const renderFrame = (dt: number, time: number) => {
      const selected = selectedRef.current;
      const hovered = hoveredRef.current;

      const canvasRect = canvas.getBoundingClientRect();
      if (canvasRect.width < 10 || canvasRect.height < 10) {
        return;
      }

      // Sync canvas backing size if CSS dimensions shifted
      const cw = Math.round(canvasRect.width);
      const ch = Math.round(canvasRect.height);
      renderer.getSize(rendererSize);
      if (Math.abs(rendererSize.x - cw) > 1 || Math.abs(rendererSize.y - ch) > 1) {
        renderer.setPixelRatio(getUiViewerDpr(prefs, 1.5));
        renderer.setSize(cw, ch, false);
      }

      if (isRendererContextLost(renderer)) {
        return;
      }

      // Animate each rig with dedicated robotic idles (zero lung breathing)
      rigs.forEach((rig, i) => {
        const isSel = rig.charId === selected;
        const isHov = rig.charId === hovered;
        const phase = i * 1.9;
        const pTime = time + phase;

        const targetScale = isSel ? 1.08 : isHov ? 1.04 : 0.98;
        rig.currentScale = THREE.MathUtils.damp(rig.currentScale, targetScale, 12, dt);
        rig.robot.scale.setScalar(rig.currentScale);

        if (rig.torso) {
          rig.torso.scale.set(1, 1, 1);
        }

        if (isSel) {
          const bounce = Math.abs(Math.sin(time * 4.5)) * 0.045;
          rig.robot.position.y = 0.01 + bounce;
          rig.robot.rotation.set(0, Math.sin(time * 2.2) * 0.14, 0);
          resetCharacterWalkPosture(rig.parts, { keepArms: true, keepHead: true });

          if (rig.leftArm && rig.rightArm) {
            rig.leftArm.rotation.z = -0.34 + Math.sin(time * 5.2) * 0.09;
            rig.leftArm.rotation.x = -0.16;
            rig.rightArm.rotation.z = 0.34 - Math.sin(time * 5.2) * 0.09;
            rig.rightArm.rotation.x = -0.16;
          }
          if (rig.head) {
            rig.head.rotation.y = Math.sin(time * 2.4) * 0.07;
            rig.head.rotation.x = Math.sin(time * 3.0) * 0.03;
          }
          if (rig.dishGroup) {
            rig.dishGroup.rotation.y = Math.sin(pTime * 1.5) * 0.36;
          }
          if (rig.aegisShield) {
            rig.aegisShield.rotation.z = time * 0.45;
          }
          if (rig.clampClaw) {
            rig.clampClaw.rotation.x = Math.sin(pTime * 2.4) * 0.12;
          }
          if (rig.charId === 'hopper' && rig.leftEar && rig.rightEar) {
            const w = Math.sin(pTime * 4.2) * 0.08;
            rig.leftEar.rotation.z = 0.36 + w;
            rig.rightEar.rotation.z = -0.36 - w;
          }
        } else {
          resetCharacterWalkPosture(rig.parts);
          const idleMotion = animateCharacterIdleQuirks(rig.charId, pTime, rig.parts);
          rig.robot.position.y = 0.01 + idleMotion.offsetY;
          rig.robot.rotation.set(
            idleMotion.bodyPitchX,
            Math.sin(pTime * 0.9) * 0.06,
            idleMotion.bodyRollZ
          );
        }

        let expr: VisorExpression = 'idle';
        if (isSel) expr = 'victory';
        else if (isHov) expr = 'special';
        else if ((pTime + i * 1.1) % 3.9 < 0.15) expr = 'blink';
        setRobotVisorExpression(rig.robot, expr);

        const rMat = rig.pedRing.material as THREE.MeshBasicMaterial;
        rMat.color.setHex(isSel ? 0xfacc15 : PEDESTAL_COLORS[rig.charId]);
      });

      // Clear full transparent canvas once
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, canvasRect.width, canvasRect.height);
      renderer.clear(true, true, true);
      renderer.setScissorTest(true);

      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        const slotEl = slotRefs.current[rig.charId];
        if (!slotEl) continue;

        const slotRect = slotEl.getBoundingClientRect();
        if (slotRect.width < 8 || slotRect.height < 8) continue;

        const vpX = slotRect.left - canvasRect.left;
        const vpY = canvasRect.height - (slotRect.bottom - canvasRect.top);
        const vpW = slotRect.width;
        const vpH = slotRect.height;

        // Intersect scissor against canvas bounds so scrolling never leaks
        const scLeft = Math.max(0, vpX);
        const scBottom = Math.max(0, vpY);
        const scRight = Math.min(canvasRect.width, vpX + vpW);
        const scTop = Math.min(canvasRect.height, vpY + vpH);
        const scW = scRight - scLeft;
        const scH = scTop - scBottom;
        if (scW <= 1 || scH <= 1) continue;

        const aspect = vpW / Math.max(1, vpH);
        camera.aspect = aspect;
        const fovRad = (camera.fov * Math.PI) / 180;
        const distForH = 0.88 / Math.tan(fovRad / 2);
        const distForW = 0.78 / (Math.max(0.45, aspect) * Math.tan(fovRad / 2));
        const camDist = Math.max(distForH, distForW) + 0.18;

        camera.position.set(rig.xOffset, 0.88, camDist);
        slotTargetPos.set(rig.xOffset, 0.56, 0);
        camera.lookAt(slotTargetPos);
        camera.updateProjectionMatrix();

        slotKeyPos.set(rig.xOffset + 2.8, 6.2, 5.4);
        updateStylizedLightingContext('studio', camera, slotKeyPos, slotTargetPos);

        renderer.setViewport(vpX, vpY, vpW, vpH);
        renderer.setScissor(scLeft, scBottom, scW, scH);
        renderer.render(scene, camera);
      }

    };

    const renderLoop = startViewerRenderLoop({
      element: canvas,
      targetFps: resolveUiViewerTargetFps(30, prefs),
      screenGroup: 'character_select',
      pauseOnModal: true,
      onFrame: renderFrame,
    });

    // Ensure all 10 characters paint onto the WebGL canvas immediately before black fade opens
    let readyFired = false;
    let initRafId = 0;
    let initAttempts = 0;
    const paintInitialRoster = () => {
      initAttempts++;
      updateRendererSize();
      const allSlotsMeasured = rigs.every((r) => {
        const el = slotRefs.current[r.charId];
        if (!el) return false;
        const rect = el.getBoundingClientRect();
        return rect.width >= 8 && rect.height >= 8;
      });

      if (allSlotsMeasured || initAttempts >= 10) {
        renderFrame(0.016, 0);
        if (!readyFired) {
          readyFired = true;
          initRafId = requestAnimationFrame(() => {
            onReadyRef.current?.();
          });
        }
        return;
      }
      initRafId = requestAnimationFrame(paintInitialRoster);
    };
    initRafId = requestAnimationFrame(paintInitialRoster);

    return () => {
      cancelAnimationFrame(initRafId);
      renderLoop.stop();
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      disposeObjectSafely(scene);

      shadowTex.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
    };
  }, [gridContainerRef, slotRefs]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-10"
    />
  );
};
