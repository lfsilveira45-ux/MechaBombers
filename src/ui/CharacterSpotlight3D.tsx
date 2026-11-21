/**
 * MechaBombers - 3D Character Hero Spotlight
 * Large close-up interactive 360° turntable viewer for inspecting each fighter's
 * unique sculptural details, animated visor expressions, and signature silhouette.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw, Sparkles } from 'lucide-react';
import { CharacterId } from '../game/types';
import { CHARACTERS } from '../game/constants';
import { createBombermanMesh, setRobotVisorExpression } from '../graphics/models';
import { getCharacterNeonColor, VisorExpression } from '../graphics/textureGenerator';

interface CharacterSpotlight3DProps {
  charId: CharacterId;
  activeSlotId?: number;
  isPt?: boolean;
  className?: string;
}

function createStudioGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#7dd3fc'); // Crisp sky cyan-blue
    grad.addColorStop(0.48, '#dbeafe'); // Bright arcade midtone
    grad.addColorStop(0.84, '#eff6ff'); // Soft horizon mist
    grad.addColorStop(1.0, '#fde68a'); // Subtle warm floor bounce
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadialContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.52)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.20)');
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObjectSubtree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else if (obj.material) {
        obj.material.dispose();
      }
    }
  });
}

export const CharacterSpotlight3D: React.FC<CharacterSpotlight3DProps> = ({
  charId,
  activeSlotId,
  isPt = true,
  className = 'w-full h-full',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [autoSpin, setAutoSpin] = useState(false);
  const [actionBurstUntil, setActionBurstUntil] = useState(0);

  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  const actionBurstRef = useRef(actionBurstUntil);
  actionBurstRef.current = actionBurstUntil;

  const charIdRef = useRef(charId);
  charIdRef.current = charId;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    turntable: THREE.Group;
    robotContainer: THREE.Group;
    pedestalRingMat: THREE.MeshBasicMaterial;
    rimLight: THREE.DirectionalLight;
    underGlowMat: THREE.MeshBasicMaterial;
    targetYaw: number;
    currentYaw: number;
    isDragging: boolean;
    activeNodes: {
      mesh: THREE.Group;
      torso: THREE.Object3D | null;
      head: THREE.Object3D | null;
      leftArm: THREE.Object3D | null;
      rightArm: THREE.Object3D | null;
      leftEar: THREE.Object3D | null;
      rightEar: THREE.Object3D | null;
      dishGroup: THREE.Object3D | null;
      clampClaw: THREE.Object3D | null;
      aegisShield: THREE.Object3D | null;
    } | null;
  } | null>(null);

  // Initialize WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth || 340, 180);
    const height = Math.max(container.clientHeight || 320, 180);

    const scene = new THREE.Scene();
    const bgTex = createStudioGradientTexture();
    scene.background = bgTex;

    const camera = new THREE.PerspectiveCamera(34, width / Math.max(1, height), 0.1, 40);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // 3-point vibrant arcade studio lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.05);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
    keyLight.position.set(2.8, 5.2, 4.6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.15);
    fillLight.position.set(-3.6, 2.4, 3.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.9);
    rimLight.position.set(0.4, 3.8, -4.2);
    scene.add(rimLight);

    // Subtle floor plane with retro circular tile reflection
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      metalness: 0.15,
    });
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(4.2, 40), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.14;
    scene.add(floorMesh);

    const floorGrid = new THREE.PolarGridHelper(3.8, 12, 6, 48, 0x94a3b8, 0xcbd5e1);
    floorGrid.position.y = -0.136;
    scene.add(floorGrid);

    // Turntable group (rotates smoothly with drag or spin)
    const turntable = new THREE.Group();
    scene.add(turntable);

    // Pedestal base
    const pedBaseGeom = new THREE.CylinderGeometry(0.74, 0.86, 0.14, 40);
    const pedBaseMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.26,
      metalness: 0.35,
    });
    const pedBase = new THREE.Mesh(pedBaseGeom, pedBaseMat);
    pedBase.position.y = -0.07;
    turntable.add(pedBase);

    const pedTopMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.5,
    });
    const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.68, 0.018, 40), pedTopMat);
    pedTop.position.y = -0.002;
    turntable.add(pedTop);

    const pedestalRingMat = new THREE.MeshBasicMaterial({ color: 0x00d2ff });
    const pedestalRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.028, 14, 48), pedestalRingMat);
    pedestalRing.rotation.x = Math.PI / 2;
    pedestalRing.position.y = 0.005;
    turntable.add(pedestalRing);

    const underGlowMat = new THREE.MeshBasicMaterial({
      color: 0x00d2ff,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const underGlow = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.08, 40), underGlowMat);
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = -0.132;
    scene.add(underGlow);

    // Soft radial contact shadow directly beneath boots
    const shadowTex = createRadialContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.012;
    turntable.add(contactShadow);

    const robotContainer = new THREE.Group();
    turntable.add(robotContainer);

    const state = {
      scene,
      turntable,
      robotContainer,
      pedestalRingMat,
      rimLight,
      underGlowMat,
      targetYaw: 0.14,
      currentYaw: 0.14,
      isDragging: false,
      activeNodes: null as NonNullable<typeof sceneRefs.current>['activeNodes'],
    };
    sceneRefs.current = state;

    // Responsive camera framing so the robot is always huge & unobstructed
    const updateCamera = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth || 340, 160);
      const h = Math.max(container.clientHeight || 320, 160);
      const aspect = w / Math.max(1, h);
      camera.aspect = aspect;

      const targetHeight = 1.82;
      const targetWidth = 1.38;
      const fov = aspect < 0.85 ? 37 : 32;
      camera.fov = fov;

      const rad = (fov * Math.PI) / 180;
      const distH = (targetHeight / 2) / Math.tan(rad / 2);
      const distW = (targetWidth / 2) / (aspect * Math.tan(rad / 2));
      const dist = Math.max(distH, distW) + 0.12;

      camera.position.set(0, 0.88, dist);
      camera.lookAt(0, 0.65, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    updateCamera();
    const resizeObserver = new ResizeObserver(updateCamera);
    resizeObserver.observe(container);

    // Pointer drag-to-rotate 360°
    let lastPointerX = 0;
    const dom = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      state.isDragging = true;
      lastPointerX = e.clientX;
      dom.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!state.isDragging) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      state.targetYaw += dx * 0.014;
    };

    const onPointerUp = (e: PointerEvent) => {
      state.isDragging = false;
      try {
        dom.releasePointerCapture?.(e.pointerId);
      } catch {}
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    // Animation loop
    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (autoSpinRef.current && !state.isDragging) {
        state.targetYaw += dt * 0.95;
      }

      state.currentYaw = THREE.MathUtils.damp(state.currentYaw, state.targetYaw, 10, dt);
      state.turntable.rotation.y = state.currentYaw;

      const nodes = state.activeNodes;
      if (nodes) {
        const isBursting = performance.now() < actionBurstRef.current;
        const breath = Math.sin(elapsed * 3.0);

        if (isBursting) {
          // Energetic hero celebration bounce + arm pump
          const hop = Math.abs(Math.sin(elapsed * 9.5)) * 0.14;
          nodes.mesh.position.y = hop;
          if (nodes.torso) {
            nodes.torso.scale.set(1.03, 1.03, 1.03);
          }
          if (nodes.head) {
            nodes.head.rotation.y = Math.sin(elapsed * 5) * 0.16;
            nodes.head.rotation.x = -0.06 + Math.sin(elapsed * 9.5) * 0.06;
          }
          if (nodes.leftArm) {
            nodes.leftArm.rotation.z = -0.58 + Math.sin(elapsed * 12) * 0.18;
            nodes.leftArm.rotation.x = -0.32;
          }
          if (nodes.rightArm) {
            nodes.rightArm.rotation.z = 0.58 - Math.sin(elapsed * 12) * 0.18;
            nodes.rightArm.rotation.x = -0.32;
          }
          setRobotVisorExpression(nodes.mesh, 'victory');
        } else {
          // Living hero breathing & signature quirk animations
          nodes.mesh.position.y = breath * 0.018;
          if (nodes.torso) {
            nodes.torso.scale.y = 1 + breath * 0.022;
            nodes.torso.scale.x = 1 + Math.cos(elapsed * 3.0) * 0.014;
          }
          if (nodes.head) {
            nodes.head.rotation.y = Math.sin(elapsed * 1.4) * 0.08;
            nodes.head.rotation.x = Math.sin(elapsed * 2.1) * 0.04;
          }
          if (nodes.leftArm && nodes.rightArm) {
            const sway = Math.sin(elapsed * 2.2) * 0.045;
            nodes.leftArm.rotation.z = -0.18 + sway;
            nodes.leftArm.rotation.x = Math.sin(elapsed * 2.6) * 0.05;
            nodes.rightArm.rotation.z = 0.18 - sway;
            nodes.rightArm.rotation.x = -Math.sin(elapsed * 2.6) * 0.05;
          }
          const blinkCycle = elapsed % 4.1;
          setRobotVisorExpression(nodes.mesh, blinkCycle < 0.15 ? 'blink' : 'idle');
        }

        // Character-specific signature animations
        const cId = charIdRef.current;
        if (cId === 'hopper' && nodes.leftEar && nodes.rightEar) {
          const wiggle = Math.sin(elapsed * 5.2) * 0.11;
          nodes.leftEar.rotation.z = 0.36 + wiggle;
          nodes.rightEar.rotation.z = -0.36 - wiggle;
        } else if (cId === 'echo' && nodes.dishGroup) {
          nodes.dishGroup.rotation.y = Math.sin(elapsed * 1.8) * 0.48;
        } else if (cId === 'clamp' && nodes.clampClaw) {
          nodes.clampClaw.rotation.x = Math.sin(elapsed * 2.6) * 0.14;
          for (let p = 0; p < 3; p++) {
            const prong = nodes.clampClaw.getObjectByName(`clawProng_${p}`);
            if (prong) {
              prong.rotation.z = (p === 0 ? -1 : 1) * (0.28 + Math.sin(elapsed * 3.5) * 0.12);
            }
          }
        } else if (cId === 'aegis' && nodes.aegisShield) {
          nodes.aegisShield.rotation.z = elapsed * 0.45;
        }
      }

      try {
        const gl = renderer.getContext();
        if (gl && !gl.isContextLost()) {
          renderer.render(scene, camera);
        }
      } catch {}

      animId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);

      disposeObjectSubtree(scene);
      bgTex.dispose();
      envTex.dispose();
      shadowTex.dispose();

      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(dom)) {
        container.removeChild(dom);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Swap inspected character cleanly inside existing WebGL stage
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    while (refs.robotContainer.children.length > 0) {
      const old = refs.robotContainer.children[0];
      refs.robotContainer.remove(old);
      disposeObjectSubtree(old);
    }

    const charDef = CHARACTERS[charId] || CHARACTERS.vektor;
    const neonStr = getCharacterNeonColor(charId);
    const neonHex = parseInt(neonStr.replace('#', '0x'), 16);

    refs.pedestalRingMat.color.setHex(neonHex);
    refs.underGlowMat.color.setHex(neonHex);
    refs.rimLight.color.setHex(neonHex);

    const mesh = createBombermanMesh(charDef);
    mesh.scale.setScalar(1.06);
    mesh.position.set(0, 0, 0);
    refs.robotContainer.add(mesh);

    const head = mesh.getObjectByName('head') || null;
    refs.activeNodes = {
      mesh,
      torso: mesh.getObjectByName('torso') || null,
      head,
      leftArm: mesh.getObjectByName('leftArm') || null,
      rightArm: mesh.getObjectByName('rightArm') || null,
      leftEar: head?.getObjectByName('leftEar') || null,
      rightEar: head?.getObjectByName('rightEar') || null,
      dishGroup: head?.getObjectByName('dishGroup') || null,
      clampClaw: mesh.getObjectByName('clamp_claw') || null,
      aegisShield: mesh.getObjectByName('aegisShield') || null,
    };

    // Gently face slightly three-quarter hero angle on character switch
    refs.targetYaw = 0.16;
  }, [charId]);

  const char = CHARACTERS[charId] || CHARACTERS.vektor;

  return (
    <div className={`relative select-none overflow-hidden ${className}`}>
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Top Left Minimal Badge */}
      <div className="absolute top-2.5 left-2.5 pointer-events-none flex items-center gap-1.5">
        {activeSlotId !== undefined && (
          <span
            className="px-2 py-0.5 rounded-md border-2 border-[#0F2B5B] font-ui font-black text-[10px] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]"
            style={{ backgroundColor: char.bodyColor }}
          >
            P{activeSlotId}
          </span>
        )}
        <span className="px-2.5 py-0.5 rounded-md border-2 border-[#0F2B5B] bg-white/95 font-ui font-black text-xs text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]">
          {char.name.toUpperCase()}
        </span>
      </div>

      {/* Bottom Edge Quick Turntable Controls */}
      <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between gap-2 pointer-events-none">
        <span className="px-2.5 py-1 rounded-md bg-white/90 border-2 border-[#0F2B5B] font-ui font-bold text-[10px] text-[#475569] shadow-[0_2px_0_#0F2B5B]">
          {isPt ? 'ARRASTE 360°' : 'DRAG 360°'}
        </span>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setActionBurstUntil(performance.now() + 1400)}
            className="px-2.5 py-1 rounded-lg mb-btn-gold font-ui font-black text-[10px] flex items-center gap-1 cursor-pointer"
            title={isPt ? 'Executar pose de vitória' : 'Trigger victory pose'}
          >
            <Sparkles className="w-3 h-3" />
            <span>{isPt ? 'POSE' : 'POSE'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoSpin((prev) => !prev)}
            className={`px-2.5 py-1 rounded-lg font-ui font-black text-[10px] flex items-center gap-1 cursor-pointer border-2 border-[#0F2B5B] shadow-[0_2px_0_#0F2B5B] transition-colors ${
              autoSpin
                ? 'bg-[#1668F0] text-white'
                : 'bg-white text-[#0A1D3B] hover:bg-[#FEF08A]'
            }`}
            title={isPt ? 'Girar automaticamente' : 'Auto-rotate turntable'}
          >
            <RotateCw className={`w-3 h-3 ${autoSpin ? 'animate-spin' : ''}`} />
            <span>{isPt ? 'GIRAR' : 'SPIN'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
