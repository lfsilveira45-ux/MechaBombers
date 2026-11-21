/**
 * MechaBombers - Mounts Guide & 3D Preview Modal
 * Displays biological mounts with 3D canvas preview, abilities, and lore.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameSettings, MountType } from '../game/types';
import { MOUNTS } from '../game/constants';
import { createMountMesh, animateMountMesh } from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { sound } from '../audio/soundEngine';
import { X, Shield, Zap, Flame, Compass } from 'lucide-react';

interface MountsGuideModalProps {
  settings: GameSettings;
  onClose: () => void;
}

const MOUNT_KEYS: MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

export const MountsGuideModal: React.FC<MountsGuideModalProps> = ({ settings, onClose }) => {
  const isPt = settings.language === 'pt';
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const mountType = MOUNT_KEYS[selectedIndex];
  const mount = MOUNTS[mountType];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const mountGroupRef = useRef<THREE.Group | null>(null);
  const activeTypeRef = useRef<MountType>(mountType);
  activeTypeRef.current = mountType;
  const animIdRef = useRef<number>(0);

  // 1. Initialize Three.js persistent preview scene on mount
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const width = canvas.clientWidth || 300;
    const height = canvas.clientHeight || 300;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.warn('Failed to initialize WebGLRenderer in MountsGuideModal:', err);
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    rendererRef.current = renderer;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / Math.max(1, height), 0.1, 100);
    camera.position.set(0, 1.05, 2.85);
    camera.lookAt(0, 0.42, 0);

    // Studio Lights
    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    scene.add(ambient);

    const directional = new THREE.DirectionalLight(0xfff7ed, 2.2);
    directional.position.set(4, 8, 6);
    scene.add(directional);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.2);
    fillLight.position.set(-4, 3, -3);
    scene.add(fillLight);

    const mountGroup = new THREE.Group();
    scene.add(mountGroup);
    mountGroupRef.current = mountGroup;

    const clock = new THREE.Clock();
    const animate = () => {
      const elapsed = clock.getElapsedTime();
      if (mountGroupRef.current) {
        mountGroupRef.current.rotation.y = 0.45 + elapsed * 0.45;
        const child = mountGroupRef.current.children[0] as THREE.Group | undefined;
        if (child) {
          animateMountMesh(child, activeTypeRef.current, false, elapsed, { inGame: false });
        }
      }
      renderer.render(scene, camera);
      animIdRef.current = requestAnimationFrame(animate);
    };
    animate();

    const handleResize = () => {
      if (!canvasRef.current || !rendererRef.current) return;
      const w = canvasRef.current.clientWidth || 300;
      const h = canvasRef.current.clientHeight || 300;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animIdRef.current);
      window.removeEventListener('resize', handleResize);
      disposeObjectSafely(scene);
      envTex.dispose();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  // 2. Rebuild sculpted 3D mount mesh inside existing scene when selection changes
  useEffect(() => {
    const mountGroup = mountGroupRef.current;
    if (!mountGroup) return;

    while (mountGroup.children.length > 0) {
      const prev = mountGroup.children[0];
      mountGroup.remove(prev);
      disposeObjectSafely(prev);
    }

    const sculpted = createMountMesh(mountType);
    sculpted.scale.setScalar(0.74);
    mountGroup.add(sculpted);
  }, [mountType]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A1D3B]/65 backdrop-blur-xs">
      <div className="mb-panel relative w-full max-w-4xl overflow-hidden flex flex-col md:flex-row">
        <div className="absolute top-4 right-4 z-20">
          <button
            data-back-button="true"
            onClick={() => {
              sound.playMenuSelect();
              onClose();
            }}
            className="p-1.5 mb-btn-ice cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Left column: Bright 3D Preview */}
        <div className="w-full md:w-1/2 bg-[#DBEAFE] p-6 flex flex-col items-center justify-center relative border-b-2 md:border-b-0 md:border-r-2 border-[#0F2B5B]">
          <div className="absolute top-4 left-4 text-[11px] font-ui font-black text-[#1E3A8A] uppercase tracking-wider flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            <span>{isPt ? 'VISUALIZADOR 3D DO MONTÁVEL' : '3D MOUNT VIEWER'}</span>
          </div>

          <div className="w-full h-64 sm:h-72 relative flex items-center justify-center">
            <canvas ref={canvasRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
          </div>

          <div className="w-full flex items-center justify-between mt-4 px-2">
            <button
              onClick={() => {
                sound.playMenuMove();
                setSelectedIndex((prev) => (prev === 0 ? MOUNT_KEYS.length - 1 : prev - 1));
              }}
              className="px-4 py-2 mb-btn-ice font-ui font-black text-xs cursor-pointer whitespace-nowrap"
            >
              ◄ {isPt ? 'ANTERIOR' : 'PREV'}
            </button>
            <span className="font-accent font-bold text-sm text-[#0A1D3B] tabular-nums">
              {selectedIndex + 1} / {MOUNT_KEYS.length}
            </span>
            <button
              onClick={() => {
                sound.playMenuMove();
                setSelectedIndex((prev) => (prev === MOUNT_KEYS.length - 1 ? 0 : prev + 1));
              }}
              className="px-4 py-2 mb-btn-ice font-ui font-black text-xs cursor-pointer whitespace-nowrap"
            >
              {isPt ? 'PRÓXIMO' : 'NEXT'} ►
            </button>
          </div>
        </div>

        {/* Right column: Crisp Ice-White Mount Info */}
        <div className="w-full md:w-1/2 p-6 md:p-8 flex flex-col justify-between bg-white">
          <div>
            <div className="inline-flex items-center gap-2 text-[#D97706] font-ui font-black text-xs mb-2 uppercase">
              <Zap className="w-3.5 h-3.5" />
              <span>{isPt ? 'CRIATURA MONTÁVEL' : 'RIDEABLE MOUNT'}</span>
            </div>

            <h2 className="font-ui font-black text-xl sm:text-2xl text-[#0A1D3B] tracking-tight mb-1">
              {isPt ? mount.namePt : mount.nameEn}
            </h2>

            <p className="text-sm text-[#475569] mb-5 italic">
              {isPt ? mount.descriptionPt : mount.descriptionEn}
            </p>

            <div className="space-y-3">
              <div className="bg-[#EAF2FF] rounded-xl p-4 border-2 border-[#0F2B5B]">
                <div className="flex items-center gap-2 text-xs font-ui font-black text-[#1E3A8A] mb-1.5 uppercase">
                  <Flame className="w-4 h-4 text-[#1668F0]" />
                  <span>{isPt ? mount.abilityNamePt : mount.abilityNameEn}</span>
                </div>
                <p className="text-xs text-[#334155] leading-relaxed">
                  {isPt ? mount.abilityPt : mount.abilityEn}
                </p>
              </div>

              <div className="bg-[#FEF9C3] rounded-xl p-4 border-2 border-[#0F2B5B]">
                <div className="flex items-center gap-2 text-xs font-ui font-black text-[#92400E] mb-1.5 uppercase">
                  <Shield className="w-4 h-4 text-[#D97706]" />
                  <span>{isPt ? 'VANTAGEM DE PROTEÇÃO' : 'PROTECTION ADVANTAGE'}</span>
                </div>
                <p className="text-xs text-[#334155] leading-relaxed">
                  {isPt
                    ? 'Ao montar esta criatura, o primeiro dano de explosão ou colisão é absorvido pela montaria, salvando sua vida e concedendo invencibilidade temporária.'
                    : 'While riding this creature, the first blast damage or collision is absorbed by the mount, saving your life and granting temporary invulnerability.'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t-2 border-[#CBD5E1] flex items-center justify-between text-xs text-[#475569] font-ui font-black">
            <span>MECHABOMBERS MANUAL</span>
            <button
              onClick={() => {
                sound.playMenuSelect();
                onClose();
              }}
              className="px-5 py-2 mb-btn-gold font-ui font-black cursor-pointer whitespace-nowrap"
            >
              {isPt ? 'FECHAR' : 'CLOSE'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
