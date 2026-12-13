/**
 * MechaBombers - 3D Mount Mural (Mural dos 8 Montáveis Lendários)
 * 
 * Showcases all 8 mountable creatures with full skeletal articulation animations:
 * - Dynamic moving/running cycles (quadruped trotting, bipedal strides, wing flapping, claw digging)
 * - Organic idle animations (breathing expansion, tail wagging, curious head nods, resting wing hover)
 * - All mounts strictly face front (rotation.y = 0) with zero spinning.
 * - Interactive raycasting: clicking a mount displays its species, rider buff, and battle powers.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { MountType } from '../game/types';
import { MOUNTS } from '../game/constants';
import { createMountMesh, animateMountMesh } from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { createStylizedMaterial, updateStylizedLightingContext } from '../graphics/stylizedLighting';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
} from '../graphics/uiViewerUtils';
import { Play, Pause, Sparkles, Shield, Zap } from 'lucide-react';

interface MountMural3DProps {
  selectedMountType: MountType;
  onSelectMount: (mount: MountType) => void;
  className?: string;
}

const ALL_MOUNTS: MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

interface MountLayout {
  mountType: MountType;
  x: number;
  y: number;
  z: number;
  tier: 'upper' | 'lower';
}

// 2-tier layout: 4 upper mounts, 3 lower mounts with generous spacing
const MOUNT_LAYOUTS: MountLayout[] = [
  // Upper Tier (4 mounts)
  { mountType: 'blue_raptor',   x: -4.2, y:  0.80, z: -0.7, tier: 'upper' },
  { mountType: 'green_turtle',  x: -1.4, y:  0.80, z: -0.7, tier: 'upper' },
  { mountType: 'pink_digger',   x:  1.4, y:  0.80, z: -0.7, tier: 'upper' },
  { mountType: 'red_flyer',     x:  4.2, y:  0.80, z: -0.7, tier: 'upper' },

  // Lower Tier (3 mounts centered)
  { mountType: 'golden_lion',   x: -2.8, y: -0.85, z:  0.5, tier: 'lower' },
  { mountType: 'frost_dragon',  x:  0.0, y: -0.85, z:  0.5, tier: 'lower' },
  { mountType: 'shadow_panther',x:  2.8, y: -0.85, z:  0.5, tier: 'lower' },
];

export const MountMural3D: React.FC<MountMural3DProps> = ({
  selectedMountType,
  onSelectMount,
  className = 'w-full h-full min-h-[340px]',
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [isRunningMotion, setIsRunningMotion] = useState(true);
  const isRunningRef = useRef(isRunningMotion);
  isRunningRef.current = isRunningMotion;

  const selectedRef = useRef<MountType>(selectedMountType);
  selectedRef.current = selectedMountType;

  const onSelectHandlerRef = useRef(onSelectMount);
  onSelectHandlerRef.current = onSelectMount;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let width = container.clientWidth || 800;
    let height = container.clientHeight || 420;

    // 1. Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.Fog(0x070b14, 8, 20);

    // 2. Camera: Wide front perspective for wide mount pedestals
    const camera = new THREE.PerspectiveCamera(34, width / Math.max(1, height), 0.1, 50);
    camera.position.set(0, 0.05, 11.2);
    camera.lookAt(0, 0.02, 0);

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
    renderer.toneMappingExposure = 1.35;
    renderer.shadowMap.enabled = false;
    scene.environment = null;

    container.appendChild(renderer.domElement);

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.3);
    scene.add(ambientLight);

    const dirKey = new THREE.DirectionalLight(0xffedd5, 2.4);
    dirKey.position.set(3, 8, 7);
    scene.add(dirKey);

    const dirFill = new THREE.DirectionalLight(0x38bdf8, 1.5);
    dirFill.position.set(-4, 4, 6);
    scene.add(dirFill);

    const rimBack = new THREE.DirectionalLight(0x818cf8, 1.6);
    rimBack.position.set(0, 4, -4);
    scene.add(rimBack);

    // 5. Mural Wall & Risers
    const wallMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 10),
      createStylizedMaterial('matte', { color: 0x0a1020 })
    );
    wallMesh.position.set(0, 0.1, -1.8);
    scene.add(wallMesh);

    const riserMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 0.28, 1.8),
      createStylizedMaterial('painted_armor', { color: 0x0f172a })
    );
    riserMesh.position.set(0, 0.58, -0.6);
    scene.add(riserMesh);

    // 6. Mount Meshes & Pedestals
    interface MountEntry {
      mountType: MountType;
      mesh: THREE.Group;
      pedestal: THREE.Mesh;
      neonRing: THREE.Mesh;
      lightColumn: THREE.Mesh;
      markerMesh: THREE.Mesh;
      baseX: number;
      baseY: number;
      baseZ: number;
      hitbox: THREE.Mesh;
      accentHex: number;
    }

    const mountEntries: MountEntry[] = [];
    const raycastHitboxes: THREE.Mesh[] = [];

    const pedGeom = new THREE.CylinderGeometry(0.72, 0.82, 0.12, 32);
    const ringGeom = new THREE.TorusGeometry(0.73, 0.024, 16, 48);
    const colGeom = new THREE.CylinderGeometry(0.68, 0.68, 2.0, 24, 1, true);
    const markerGeom = new THREE.ConeGeometry(0.14, 0.26, 4);
    markerGeom.rotateX(Math.PI);

    MOUNT_LAYOUTS.forEach((layout, index) => {
      const { mountType, x, y, z } = layout;
      const def = MOUNTS[mountType] || MOUNTS.blue_raptor;
      const accentHex = parseInt(def.accent.replace('#', '0x'), 16);

      const pedMat = createStylizedMaterial('metal', {
        color: 0x0b1120,
      });
      const pedestal = new THREE.Mesh(pedGeom, pedMat);
      pedestal.position.set(x, y - 0.06, z);
      scene.add(pedestal);

      const ringMat = new THREE.MeshBasicMaterial({ color: accentHex });
      const neonRing = new THREE.Mesh(ringGeom, ringMat);
      neonRing.rotation.x = Math.PI / 2;
      neonRing.position.set(x, y + 0.005, z);
      scene.add(neonRing);

      const colMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const lightColumn = new THREE.Mesh(colGeom, colMat);
      lightColumn.position.set(x, y + 1.0, z);
      scene.add(lightColumn);

      const markerMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      const markerMesh = new THREE.Mesh(markerGeom, markerMat);
      markerMesh.position.set(x, y + 1.45, z);
      markerMesh.visible = false;
      scene.add(markerMesh);

      // Mount mesh in heroic 3/4 showcase pose matching reference diorama
      const mMesh = createMountMesh(mountType);
      mMesh.scale.setScalar(0.80);
      mMesh.position.set(x, y, z);
      mMesh.rotation.set(0, 0.44, 0);
      scene.add(mMesh);

      // Raycast hitbox
      const hitGeom = new THREE.CylinderGeometry(0.8, 0.8, 1.8, 12);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitbox = new THREE.Mesh(hitGeom, hitMat);
      hitbox.position.set(x, y + 0.8, z);
      hitbox.userData = { mountType, index };
      scene.add(hitbox);
      raycastHitboxes.push(hitbox);

      mountEntries.push({
        mountType,
        mesh: mMesh,
        pedestal,
        neonRing,
        lightColumn,
        markerMesh,
        baseX: x,
        baseY: y,
        baseZ: z,
        hitbox,
        accentHex,
      });
    });

    // 7. Raycasting
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2(-999, -999);
    let hoveredMountType: MountType | null = null;

    let cachedRect: DOMRect | null = null;
    const getCanvasRect = () => {
      if (!cachedRect) {
        cachedRect = renderer.domElement.getBoundingClientRect();
      }
      return cachedRect;
    };

    let lastMoveRaycastMs = 0;
    const handlePointerMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycastMs < 32) return;
      lastMoveRaycastMs = now;
      const rect = getCanvasRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(raycastHitboxes, false);

      if (intersects.length > 0) {
        hoveredMountType = intersects[0].object.userData.mountType as MountType;
        renderer.domElement.style.cursor = 'pointer';
      } else {
        hoveredMountType = null;
        renderer.domElement.style.cursor = 'default';
      }
    };

    const handlePointerClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      cachedRect = rect;
      if (rect.width <= 0 || rect.height <= 0) return;
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(raycastHitboxes, false);

      if (intersects.length > 0) {
        const targetType = intersects[0].object.userData.mountType as MountType;
        onSelectHandlerRef.current(targetType);
      }
    };

    const domElement = renderer.domElement;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    domElement.addEventListener('mousemove', handlePointerMove);
    domElement.addEventListener('click', handlePointerClick);
    domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const muralTarget = new THREE.Vector3(0, 0.02, 0);
    // 8. Animation Loop (throttled & visibility-aware)
    const renderFrame = (_dt: number, time: number) => {
      const currentSelected = selectedRef.current;
      const isMoving = isRunningRef.current;

      mountEntries.forEach((entry, i) => {
        const isSelected = entry.mountType === currentSelected;
        const isHovered = entry.mountType === hoveredMountType;
        const pTime = time + i * 0.65;

        // Heroic 3/4 showcase orientation (subtle glance toward selected)
        entry.mesh.rotation.set(0, isSelected ? 0.44 + Math.sin(time * 1.4) * 0.14 : 0.44, 0);

        // Run full skeletal articulation animation (with periodic Bazooka jaw-cannon showcase)
        const mountMotion = animateMountMesh(entry.mesh, entry.mountType, isMoving, pTime, { inGame: false });
        entry.mesh.position.set(entry.baseX, entry.baseY + mountMotion.bounceY, entry.baseZ);

        // Highlight
        const colMat = entry.lightColumn.material as THREE.MeshBasicMaterial;
        const ringMat = entry.neonRing.material as THREE.MeshBasicMaterial;

        if (isSelected) {
          entry.markerMesh.visible = true;
          entry.markerMesh.position.y = entry.baseY + 1.35 + Math.sin(time * 6) * 0.04;
          entry.markerMesh.rotation.y = time * 2;
          colMat.opacity = 0.18 + Math.sin(time * 4) * 0.06;
          entry.neonRing.scale.set(1.08, 1.08, 1.08);
          ringMat.color.setHex(0xfacc15);
        } else if (isHovered) {
          entry.markerMesh.visible = false;
          colMat.opacity = 0.10;
          entry.neonRing.scale.set(1.04, 1.04, 1.04);
          ringMat.color.setHex(entry.accentHex);
        } else {
          entry.markerMesh.visible = false;
          colMat.opacity = 0.0;
          entry.neonRing.scale.set(1.0, 1.0, 1.0);
          ringMat.color.setHex(entry.accentHex);
        }
      });

      if (!isRendererContextLost(renderer)) {
        try {
          updateStylizedLightingContext('studio', camera, dirKey.position, muralTarget);
          renderer.render(scene, camera);
        } catch {}
      }
    };

    const handleResize = () => {
      if (!container) return;
      cachedRect = null;
      width = Math.max(container.clientWidth || 800, 300);
      height = Math.max(container.clientHeight || 420, 240);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
      renderer.setSize(width, height);
    };

    const handleContextRestored = () => {
      handleResize();
    };
    domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    const resizeObserver = new ResizeObserver(handleResize);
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

      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className={`relative select-none ${className}`}>
      {/* 3D Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top Banner & Run/Idle Motion Toggle Button */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-auto z-10 flex flex-col items-center gap-1.5">
        <div className="px-4 py-1 rounded-full bg-slate-950/85 border border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.25)] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="font-pixel text-xs text-cyan-300 font-bold tracking-wide">
            MURAL DOS 8 MONTÁVEIS LENDÁRIOS
          </span>
          <span className="w-2 h-2 rounded-full bg-cyan-400" />
        </div>

        {/* Animation Motion Mode Toggle */}
        <button
          onClick={() => setIsRunningMotion(!isRunningMotion)}
          className={`px-3 py-1 rounded-lg font-pixel text-[10px] flex items-center gap-1.5 border transition-all shadow cursor-pointer ${
            isRunningMotion
              ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.5)]'
              : 'bg-slate-900/90 text-cyan-300 border-cyan-500/60 hover:bg-slate-800'
          }`}
        >
          {isRunningMotion ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{isRunningMotion ? 'ANIMANDO: CORRIDA / TROTAR' : 'ANIMANDO: REPOUSO / IDLE'}</span>
        </button>
      </div>

      {/* Floor Pedestal Labels */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {MOUNT_LAYOUTS.map((slot) => {
          const def = MOUNTS[slot.mountType];
          const isSelected = slot.mountType === selectedMountType;
          const isUpper = slot.tier === 'upper';
          const topPercent = isUpper ? '44%' : '87%';
          const leftPercent = `${50 + (slot.x / 5.2) * 40}%`;

          return (
            <div
              key={slot.mountType}
              className="absolute -translate-x-1/2 flex flex-col items-center transition-all duration-200"
              style={{ top: topPercent, left: leftPercent }}
            >
              <div
                className={`px-2 py-0.5 rounded-md font-pixel text-[9px] font-bold border transition-all flex items-center gap-1 ${
                  isSelected
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.6)] scale-110'
                    : 'bg-slate-950/80 text-slate-300 border-slate-700/80'
                }`}
              >
                <span>{def.namePt}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
