/**
 * MechaBombers - 3D Encyclopedia Field Manual
 * Uses the actual 3D WebGL game rendering pipelines inside a bright collector's gallery.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameSettings, CharacterId, MountType, PowerUpType } from '../game/types';
import { CHARACTERS, MOUNTS } from '../game/constants';
import { createBombermanMesh, createMountMesh, createPowerUpMesh, setRobotVisorExpression } from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { getCharacterNeonColor } from '../graphics/textureGenerator';
import { sound } from '../audio/soundEngine';
import { X, Shield, Zap, Flame, Sparkles, BookOpen, User, Compass, Package, RotateCw } from 'lucide-react';

function createEncyclopediaBackdrop(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#93c5fd');
    grad.addColorStop(0.55, '#dbeafe');
    grad.addColorStop(0.86, '#eff6ff');
    grad.addColorStop(1.0, '#fde68a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEncyclopediaContactShadow(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(15, 23, 42, 0.5)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
    grad.addColorStop(1.0, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeSubtree(root: THREE.Object3D) {
  disposeObjectSafely(root);
}

interface EncyclopediaModalProps {
  settings: GameSettings;
  onClose: () => void;
}

type AlbumTab = 'characters' | 'mounts' | 'items';

const CHARACTER_IDS: CharacterId[] = [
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

const MOUNT_TYPES: MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

const ITEM_TYPES: PowerUpType[] = [
  'bomb_up',
  'fire_up',
  'speed_up',
  'full_fire',
  'bomb_kick',
  'bomb_throw',
  'punch',
  'heart',
  'egg',
  'remote_bomb',
  'pierce_bomb',
  'rubber_bomb',
  'vest',
  'skull',
];

export const EncyclopediaModal: React.FC<EncyclopediaModalProps> = ({ settings, onClose }) => {
  const isPt = settings.language === 'pt';
  const [activeTab, setActiveTab] = useState<AlbumTab>('characters');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [autoSpin, setAutoSpin] = useState<boolean>(true);

  const stageRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const turntableRef = useRef<THREE.Group | null>(null);
  const currentModelRef = useRef<THREE.Object3D | null>(null);
  const pedRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const animIdRef = useRef<number>(0);

  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;

  const yawStateRef = useRef({ target: 0.2, current: 0.2, dragging: false });

  const maxIndex =
    activeTab === 'characters'
      ? CHARACTER_IDS.length
      : activeTab === 'mounts'
      ? MOUNT_TYPES.length
      : ITEM_TYPES.length;

  const safeIndex = Math.min(selectedIndex, Math.max(0, maxIndex - 1));

  const activeChar = CHARACTER_IDS[safeIndex] || CHARACTER_IDS[0];
  const activeMount = MOUNT_TYPES[safeIndex] || MOUNT_TYPES[0];
  const activeItem = ITEM_TYPES[safeIndex] || ITEM_TYPES[0];

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const activeCharRef = useRef(activeChar);
  activeCharRef.current = activeChar;
  const activeItemRef = useRef(activeItem);
  activeItemRef.current = activeItem;

  useEffect(() => {
    setSelectedIndex(0);
  }, [activeTab]);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth || 380, 200);
    const height = Math.max(container.clientHeight || 320, 200);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      console.warn('Failed to initialize WebGLRenderer in EncyclopediaModal:', err);
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = false;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgTex = createEncyclopediaBackdrop();
    scene.background = bgTex;
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(32, width / Math.max(1, height), 0.1, 60);
    camera.position.set(0, 0.92, 2.85);
    camera.lookAt(0, 0.66, 0);
    cameraRef.current = camera;

    let envTex: THREE.Texture | null = null;
    try {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmremGenerator.dispose();
    } catch {}

    const ambient = new THREE.AmbientLight(0xffffff, 1.05);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.3);
    keyLight.position.set(3.2, 6.0, 5.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 1.2);
    fillLight.position.set(-4.0, 2.8, 3.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.85);
    rimLight.position.set(0.2, 4.0, -4.5);
    scene.add(rimLight);
    rimLightRef.current = rimLight;

    const floorMesh = new THREE.Mesh(
      new THREE.CircleGeometry(4.5, 40),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48, metalness: 0.14 })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.14;
    scene.add(floorMesh);

    const grid = new THREE.PolarGridHelper(4.0, 12, 6, 48, 0x94a3b8, 0xcbd5e1);
    grid.position.y = -0.135;
    scene.add(grid);

    const turntable = new THREE.Group();
    scene.add(turntable);
    turntableRef.current = turntable;

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.88, 0.14, 40),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.35 })
    );
    pedBase.position.y = -0.07;
    turntable.add(pedBase);

    const pedTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.70, 0.018, 40),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.48 })
    );
    pedTop.position.y = -0.002;
    turntable.add(pedTop);

    const pedRingMat = new THREE.MeshBasicMaterial({ color: 0x00d2ff });
    pedRingMatRef.current = pedRingMat;
    const pedRing = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.028, 14, 48), pedRingMat);
    pedRing.rotation.x = Math.PI / 2;
    pedRing.position.y = 0.006;
    turntable.add(pedRing);

    const shadowTex = createEncyclopediaContactShadow();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 1.22),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.88, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.012;
    turntable.add(contactShadow);

    const dom = renderer.domElement;
    let lastX = 0;
    const onPointerDown = (e: PointerEvent) => {
      yawStateRef.current.dragging = true;
      lastX = e.clientX;
      dom.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!yawStateRef.current.dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      yawStateRef.current.target += dx * 0.014;
    };
    const onPointerUp = (e: PointerEvent) => {
      yawStateRef.current.dragging = false;
      try {
        dom.releasePointerCapture?.(e.pointerId);
      } catch {}
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    const updateStageSize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(container.clientWidth || 380, 180);
      const h = Math.max(container.clientHeight || 320, 180);
      cameraRef.current.aspect = w / Math.max(1, h);
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    updateStageSize();
    const resizeObserver = new ResizeObserver(updateStageSize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      if (autoSpinRef.current && !yawStateRef.current.dragging) {
        yawStateRef.current.target += dt * 0.72;
      }
      yawStateRef.current.current = THREE.MathUtils.damp(
        yawStateRef.current.current,
        yawStateRef.current.target,
        10,
        dt
      );
      if (turntableRef.current) {
        turntableRef.current.rotation.y = yawStateRef.current.current;
      }

      const model = currentModelRef.current;
      if (model) {
        if (activeTabRef.current === 'characters') {
          const breath = Math.sin(elapsed * 3.0);
          model.position.y = breath * 0.016;
          const parts = model.userData.cachedRigParts as {
            head?: THREE.Object3D;
            leftEar?: THREE.Object3D;
            rightEar?: THREE.Object3D;
            dishGroup?: THREE.Object3D;
            clampClaw?: THREE.Object3D;
            aegisShield?: THREE.Object3D;
          } | undefined;
          const head = parts?.head;
          if (head) {
            head.rotation.y = Math.sin(elapsed * 1.4) * 0.07;
            head.rotation.x = Math.sin(elapsed * 2.0) * 0.03;
          }
          const cId = activeCharRef.current;
          if (cId === 'hopper') {
            const w = Math.sin(elapsed * 5.0) * 0.1;
            if (parts?.leftEar) parts.leftEar.rotation.z = 0.36 + w;
            if (parts?.rightEar) parts.rightEar.rotation.z = -0.36 - w;
          } else if (cId === 'echo' && parts?.dishGroup) {
            parts.dishGroup.rotation.y = Math.sin(elapsed * 1.8) * 0.45;
          } else if (cId === 'clamp' && parts?.clampClaw) {
            parts.clampClaw.rotation.x = Math.sin(elapsed * 2.6) * 0.14;
          } else if (cId === 'aegis' && parts?.aegisShield) {
            parts.aegisShield.rotation.z = elapsed * 0.45;
          }
          setRobotVisorExpression(model as THREE.Group, elapsed % 4.0 < 0.14 ? 'blink' : 'idle');
        } else if (activeTabRef.current === 'items') {
          if (activeItemRef.current === 'egg') {
            const eggPhase = elapsed % 2.0;
            if (eggPhase < 1.0) {
              const env = Math.sin(eggPhase * Math.PI);
              model.rotation.z = Math.sin(elapsed * 48) * 0.22 * env;
              model.position.y = 0.28 + Math.abs(Math.sin(elapsed * 36)) * 0.05 * env;
            } else {
              model.rotation.z = 0;
              model.position.y = 0.28;
            }
          } else {
            model.position.y = 0.28 + Math.sin(elapsed * 3.0) * 0.08;
          }
        }
      }

      try {
        const gl = renderer.getContext();
        if (gl && !gl.isContextLost()) {
          renderer.render(scene, camera);
        }
      } catch {}
      animIdRef.current = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(animIdRef.current);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);

      disposeSubtree(scene);
      bgTex.dispose();
      envTex?.dispose();
      shadowTex.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(dom)) {
        container.removeChild(dom);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      turntableRef.current = null;
    };
  }, []);

  useEffect(() => {
    const turntable = turntableRef.current;
    const camera = cameraRef.current;
    if (!turntable || !camera) return;

    if (currentModelRef.current) {
      turntable.remove(currentModelRef.current);
      disposeSubtree(currentModelRef.current);
      currentModelRef.current = null;
    }

    let model: THREE.Object3D;
    if (activeTab === 'characters') {
      const def = CHARACTERS[activeChar] || CHARACTERS['vektor'];
      const neonHex = parseInt(getCharacterNeonColor(activeChar).replace('#', '0x'), 16);
      pedRingMatRef.current?.color.setHex(neonHex);
      rimLightRef.current?.color.setHex(neonHex);

      model = createBombermanMesh(def);
      model.position.set(0, 0, 0);
      model.scale.setScalar(1.08);
      const cachedHead = model.getObjectByName('head') || undefined;
      model.userData.cachedRigParts = {
        head: cachedHead,
        leftEar: cachedHead?.getObjectByName('leftEar') || undefined,
        rightEar: cachedHead?.getObjectByName('rightEar') || undefined,
        dishGroup: cachedHead?.getObjectByName('dishGroup') || undefined,
        clampClaw: model.getObjectByName('clamp_claw') || undefined,
        aegisShield: model.getObjectByName('aegisShield') || undefined,
      };

      camera.position.set(0, 0.90, 2.85);
      camera.lookAt(0, 0.65, 0);
    } else if (activeTab === 'mounts') {
      pedRingMatRef.current?.color.setHex(0x16a34a);
      rimLightRef.current?.color.setHex(0x4ade80);

      model = createMountMesh(activeMount);
      model.position.set(0, 0, 0);
      model.scale.setScalar(0.72);

      camera.position.set(0, 0.98, 3.10);
      camera.lookAt(0, 0.46, 0);
    } else {
      pedRingMatRef.current?.color.setHex(0xeab308);
      rimLightRef.current?.color.setHex(0xfacc15);

      model = createPowerUpMesh(activeItem);
      model.position.set(0, 0.28, 0);
      model.scale.setScalar(1.75);

      camera.position.set(0, 0.85, 2.45);
      camera.lookAt(0, 0.45, 0);
    }

    camera.updateProjectionMatrix();
    turntable.add(model);
    currentModelRef.current = model;
  }, [activeTab, safeIndex, activeChar, activeMount, activeItem]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#0A1D3B]/70 backdrop-blur-xs select-none">
      <div className="mb-panel relative w-full max-w-5xl h-[92dvh] overflow-hidden flex flex-col">
        {/* Header Bar with Segmented Arcade Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 sm:px-6 sm:py-3.5 bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] border-b-2 border-[#0F2B5B] gap-2 shrink-0">
          <div className="flex items-center justify-between sm:justify-start gap-2.5">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-[#1668F0]" />
              <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] tracking-tight uppercase">
                {isPt ? 'ENCICLOPÉDIA' : 'ENCYCLOPEDIA'}
              </h2>
            </div>
            <button
              onClick={() => {
                sound.playMenuCancel();
                onClose();
              }}
              className="sm:hidden p-1.5 mb-btn-ice cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
            <button
              onClick={() => {
                sound.playMenuSelect();
                setActiveTab('characters');
              }}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl font-ui font-black text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'characters'
                  ? 'mb-btn-gold'
                  : 'bg-white border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
              }`}
            >
              {isPt ? 'PERSONAGENS' : 'CHARACTERS'}
            </button>
            <button
              onClick={() => {
                sound.playMenuSelect();
                setActiveTab('mounts');
              }}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl font-ui font-black text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'mounts'
                  ? 'mb-btn-gold'
                  : 'bg-white border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
              }`}
            >
              {isPt ? 'MONTÁVEIS' : 'MOUNTS'}
            </button>
            <button
              onClick={() => {
                sound.playMenuSelect();
                setActiveTab('items');
              }}
              className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl font-ui font-black text-xs transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'items'
                  ? 'mb-btn-blue'
                  : 'bg-white border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
              }`}
            >
              {isPt ? 'ITENS' : 'ITEMS'}
            </button>
          </div>

          <button
            data-back-button="true"
            onClick={() => {
              sound.playMenuCancel();
              onClose();
            }}
            className="hidden sm:block p-1.5 mb-btn-ice cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Split View */}
        <div className="flex-1 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          {/* Left Side: Large Interactive 3D Showcase + Selector Grid */}
          <div className="w-full md:w-1/2 bg-[#EAF2FF] p-3 sm:p-4 flex flex-col items-center justify-between border-b-2 md:border-b-0 md:border-r-2 border-[#CBD5E1] overflow-hidden">
            <div className="w-full flex-1 min-h-[240px] sm:min-h-[340px] relative flex items-center justify-center bg-[#DBEAFE] rounded-xl border-2 border-[#0F2B5B] shadow-inner overflow-hidden">
              <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none px-2.5 py-0.5 rounded-lg bg-white/95 border border-[#0F2B5B] text-[10px] font-ui font-black text-[#1E3A8A] uppercase tracking-wider flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                <span>{isPt ? 'MODELO 3D OFICIAL' : '3D GAME MODEL'}</span>
              </div>
              <button
                type="button"
                onClick={() => setAutoSpin((prev) => !prev)}
                className={`absolute bottom-2.5 right-2.5 z-10 px-2.5 py-1 rounded-lg font-ui font-black text-[10px] flex items-center gap-1 cursor-pointer border-2 border-[#0F2B5B] shadow-[0_2px_0_#0F2B5B] transition-colors ${
                  autoSpin
                    ? 'bg-[#1668F0] text-white'
                    : 'bg-white text-[#0A1D3B] hover:bg-[#FEF08A]'
                }`}
              >
                <RotateCw className={`w-3 h-3 ${autoSpin ? 'animate-spin' : ''}`} />
                <span>{isPt ? 'GIRAR' : 'SPIN'}</span>
              </button>
              <div ref={stageRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
            </div>

            <div className="w-full mt-3 shrink-0">
              <div className="text-[11px] font-ui font-extrabold text-[#475569] mb-2 uppercase">
                {isPt ? 'SELECIONE PARA INSPEÇÃO:' : 'SELECT FOR INSPECTION:'}
              </div>
              <div className="grid grid-cols-5 gap-2 max-h-36 overflow-y-auto p-1">
                {Array.from({ length: maxIndex }).map((_, idx) => {
                  const isSelected = idx === safeIndex;
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        sound.playMenuMove();
                        setSelectedIndex(idx);
                      }}
                      className={`p-2 rounded-xl font-ui font-black text-xs transition-all flex flex-col items-center justify-center cursor-pointer tabular-nums ${
                        isSelected
                          ? 'mb-btn-gold'
                          : 'bg-white text-[#0A1D3B] border-2 border-[#93C5FD] hover:border-[#0F2B5B]'
                      }`}
                    >
                      <span>#{idx + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Side: Clean Ice-White Lore Page */}
          <div className="w-full md:w-1/2 p-5 sm:p-7 flex flex-col justify-between bg-white overflow-y-auto">
            {activeTab === 'characters' && (() => {
              const charDef = CHARACTERS[activeChar] || CHARACTERS['vektor'];
              const diffColors = {
                easy: 'bg-[#DCFCE7] text-[#14532D] border-[#15803D]',
                medium: 'bg-[#DBEAFE] text-[#1E3A8A] border-[#1D4ED8]',
                hard: 'bg-[#FEF3C7] text-[#92400E] border-[#B45309]',
                pro: 'bg-[#F3E8FF] text-[#581C87] border-[#7E22CE]',
              };

              const diffLabels = {
                easy: isPt ? 'FÁCIL' : 'EASY',
                medium: isPt ? 'MÉDIO' : 'MEDIUM',
                hard: isPt ? 'DIFÍCIL' : 'HARD',
                pro: 'PRO',
              };

              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-[#1668F0] font-ui font-black text-xs">
                      <User className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{`MECHA #${safeIndex + 1}`}</span>
                    </div>

                    <div className={`px-2.5 py-1 rounded-lg border-2 font-ui font-black text-[10px] ${diffColors[charDef.difficultyRating]}`}>
                      <span>{isPt ? 'DIFICULDADE: ' : 'DIFFICULTY: '}{diffLabels[charDef.difficultyRating]}</span>
                    </div>
                  </div>

                  <div>
                    <h1 className="font-ui font-black text-xl sm:text-2xl text-[#0A1D3B] tracking-tight">
                      {charDef.name} — <span className="text-[#1668F0]">{charDef.title}</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-[#475569] mt-2 leading-relaxed font-ui">
                      {isPt ? charDef.descriptionPt : charDef.descriptionEn}
                    </p>
                  </div>

                  {/* Clean Hairline Attribute Section */}
                  <div className="py-3 border-y-2 border-[#E2E8F0] space-y-2">
                    <div className="font-ui font-black text-xs text-[#0A1D3B] tracking-wider mb-1 flex items-center gap-1.5 uppercase">
                      <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                      <span>{isPt ? 'ATRIBUTOS DO MECHA' : 'MECHA ATTRIBUTES'}</span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-[#475569] font-ui font-bold text-xs w-28 shrink-0">⚡ VELOCIDADE:</span>
                      <div className="flex-1 flex gap-1 h-3 bg-[#E2E8F0] rounded p-0.5 border border-[#93C5FD]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-sm ${i < charDef.speedStat ? 'bg-[#1668F0]' : 'bg-[#CBD5E1]'}`}
                          />
                        ))}
                      </div>
                      <span className="font-accent tabular-nums text-xs font-bold text-[#1668F0] w-7 text-right">{charDef.speedStat}/5</span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-[#475569] font-ui font-bold text-xs w-28 shrink-0">🔥 ALCANCE FOGO:</span>
                      <div className="flex-1 flex gap-1 h-3 bg-[#E2E8F0] rounded p-0.5 border border-[#93C5FD]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-sm ${i < charDef.fireStat ? 'bg-[#EA580C]' : 'bg-[#CBD5E1]'}`}
                          />
                        ))}
                      </div>
                      <span className="font-accent tabular-nums text-xs font-bold text-[#C2410C] w-7 text-right">{charDef.fireStat}/5</span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-[#475569] font-ui font-bold text-xs w-28 shrink-0">💣 BOMBAS MAX:</span>
                      <div className="flex-1 flex gap-1 h-3 bg-[#E2E8F0] rounded p-0.5 border border-[#93C5FD]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-sm ${i < charDef.bombStat ? 'bg-[#EAB308]' : 'bg-[#CBD5E1]'}`}
                          />
                        ))}
                      </div>
                      <span className="font-accent tabular-nums text-xs font-bold text-[#B45309] w-7 text-right">{charDef.bombStat}/5</span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] gap-2">
                      <span className="text-[#475569] font-ui font-bold text-xs w-28 shrink-0">🛡️ ARMADURA:</span>
                      <div className="flex-1 flex gap-1 h-3 bg-[#E2E8F0] rounded p-0.5 border border-[#93C5FD]">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-sm ${i < charDef.defenseStat ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'}`}
                          />
                        ))}
                      </div>
                      <span className="font-accent tabular-nums text-xs font-bold text-[#15803D] w-7 text-right">{charDef.defenseStat}/5</span>
                    </div>
                  </div>

                  {/* Special Combat Ability */}
                  <div className="bg-gradient-to-b from-[#1A4B8C] to-[#0D2B59] rounded-xl p-3.5 border border-[#60A5FA]/50 space-y-1.5 text-white">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-ui font-black text-[#FACC15]">
                        <Zap className="w-4 h-4 fill-current" />
                        <span>{isPt ? charDef.abilityNamePt : charDef.abilityNameEn}</span>
                      </div>
                      <span className="font-accent tabular-nums text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-[#DCEBFF]">
                        {isPt ? charDef.abilityCooldownPt : charDef.abilityCooldownEn}
                      </span>
                    </div>
                    <p className="text-xs text-[#E2EEFF] leading-relaxed">
                      {isPt ? charDef.abilityDescPt : charDef.abilityDescEn}
                    </p>
                  </div>

                  {/* Pro Strategy */}
                  <div className="bg-[#FEF9C3] rounded-xl p-3.5 border-2 border-[#0F2B5B] space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-ui font-black text-[#92400E] uppercase">
                      <Flame className="w-4 h-4 text-[#D97706]" />
                      <span>{isPt ? 'DICA TÁTICA PRO DE COMBO' : 'PRO TACTICAL COMBO TIP'}</span>
                    </div>
                    <p className="text-xs text-[#334155] leading-relaxed font-ui">
                      {isPt ? charDef.tacticalComboPt : charDef.tacticalComboEn}
                    </p>
                  </div>
                </div>
              );
            })()}

            {activeTab === 'mounts' && (() => {
              const mDef = MOUNTS[activeMount] || MOUNTS['blue_raptor'];
              return (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 text-[#15803D] font-ui font-black text-xs uppercase">
                    <Shield className="w-4 h-4" />
                    <span className="tabular-nums">{isPt ? `MONTÁVEL OFICIAL #${safeIndex + 1}` : `OFFICIAL MOUNT #${safeIndex + 1}`}</span>
                  </div>

                  <h1 className="font-ui font-black text-xl sm:text-2xl text-[#0A1D3B] tracking-tight">
                    {isPt ? mDef.namePt : mDef.nameEn}
                  </h1>

                  <p className="text-sm text-[#475569] italic leading-relaxed">
                    {isPt ? mDef.descriptionPt : mDef.descriptionEn}
                  </p>

                  <div className="space-y-3 pt-2">
                    <div className="bg-[#EAF2FF] rounded-xl p-4 border-2 border-[#0F2B5B]">
                      <div className="flex items-center gap-2 text-xs font-ui font-black text-[#1E3A8A] mb-1.5 uppercase">
                        <Flame className="w-4 h-4 text-[#1668F0]" />
                        <span>{isPt ? mDef.abilityNamePt : mDef.abilityNameEn}</span>
                      </div>
                      <p className="text-xs text-[#334155] leading-relaxed">
                        {isPt ? mDef.abilityPt : mDef.abilityEn}
                      </p>
                    </div>

                    <div className="bg-[#FEF9C3] rounded-xl p-4 border-2 border-[#0F2B5B]">
                      <div className="flex items-center gap-2 text-xs font-ui font-black text-[#92400E] mb-1.5 uppercase">
                        <Shield className="w-4 h-4 text-[#D97706]" />
                        <span>{isPt ? 'ESCUDO BIOLÓGICO' : 'BIOLOGICAL SHIELD'}</span>
                      </div>
                      <p className="text-xs text-[#334155] leading-relaxed">
                        {isPt
                          ? 'Absorve 1 dano letal de explosão ou colisão pelo piloto, salvando a vida instantaneamente.'
                          : 'Absorbs 1 lethal blast or collision for the pilot, saving life instantly.'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            {activeTab === 'items' && (() => {
              const item = activeItem;
              return (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-2 text-[#1668F0] font-ui font-black text-xs uppercase">
                    <Package className="w-4 h-4" />
                    <span className="tabular-nums">{isPt ? `ITEM DE JOGO #${safeIndex + 1}` : `IN-GAME ITEM #${safeIndex + 1}`}</span>
                  </div>

                  <h1 className="font-ui font-black text-xl sm:text-2xl text-[#0A1D3B] tracking-tight uppercase">
                    {item.replace('_', ' ')}
                  </h1>

                  <div className="bg-[#EAF2FF] rounded-xl p-5 border-2 border-[#0F2B5B] space-y-2.5">
                    <div className="font-ui font-black text-xs text-[#1E3A8A] uppercase">
                      {isPt ? 'DESCRIÇÃO E EFEITO NO JOGO:' : 'DESCRIPTION & IN-GAME EFFECT:'}
                    </div>
                    <p className="text-xs sm:text-sm text-[#0A1D3B] leading-relaxed">
                      {item === 'bomb_up' && (isPt ? 'Permite soltar mais uma bomba simultânea. Acumulativo até o limite de 10.' : 'Allows placing an additional simultaneous bomb. Cumulative up to 10.')}
                      {item === 'fire_up' && (isPt ? 'Aumenta o alcance da explosão em +1 bloco em todas as direções. Acumulativo.' : 'Increases blast radius by +1 tile in all directions. Cumulative.')}
                      {item === 'speed_up' && (isPt ? 'Aumenta a velocidade de movimento do personagem. Acumulativo.' : 'Increases character movement speed. Cumulative.')}
                      {item === 'full_fire' && (isPt ? 'Item ultra raro (1 por partida): eleva o alcance da explosão instantaneamente ao poder MÁXIMO (15 blocos).' : 'Ultra rare (1 per match): instantly grants MAXIMUM blast power (15 tiles).')}
                      {item === 'bomb_kick' && (isPt ? 'Permite chutar bombas para deslizarem em linha reta até colidirem com obstáculos.' : 'Allows kicking bombs to slide straight until hitting obstacles.')}
                      {item === 'bomb_throw' && (isPt ? 'Luva Branca: segura a bomba na mão (congelando o timer) e permite arremessá-la até 5 blocos.' : 'White Glove: carries bomb overhead (freezes fuse) and hurls up to 5 tiles.')}
                      {item === 'punch' && (isPt ? 'Luva de Boxe: soque bombas e adversários à frente, lançando-os até 4 blocos de distância.' : 'Boxing Glove: punches bombs and rivals forward up to 4 tiles away.')}
                      {item === 'heart' && (isPt ? 'Coração (1 por partida): vida extra com outline vermelha piscante e coração 2D flutuante.' : 'Heart (1 per match): extra life with flashing red outline & floating 2D heart.')}
                      {item === 'egg' && (isPt ? 'Ovo de Montaria: choca um dos 8 montáveis biológicos ao ser coletado.' : 'Dino Egg: hatches one of 8 biological mounts upon collection.')}
                      {item === 'remote_bomb' && (isPt ? 'Controle Remoto: permite detonar suas bombas manualmente a qualquer momento.' : 'Remote Control: allows detonating your placed bombs manually at any time.')}
                      {item === 'pierce_bomb' && (isPt ? 'Bomba com Espinhos: chamas perfurantes que destroem todos os blocos no alcance.' : 'Pierce Spike Bomb: piercing flames that destroy all soft blocks in range.')}
                      {item === 'rubber_bomb' && (isPt ? 'Bomba Gelatina: bomba de borracha que quica aleatoriamente pela arena.' : 'Rubber Bomb: jelly bomb that bounces randomly across the arena.')}
                      {item === 'vest' && (isPt ? 'Colete de Invulnerabilidade: protege contra danos por 10 segundos.' : 'Vest of Invulnerability: protects against damage for 10 seconds.')}
                      {item === 'skull' && (isPt ? 'Caveira Maldita: aplica maldições clássicas que prejudicam o personagem.' : 'Cursed Skull: inflicts classic curses that hinder the player.')}
                    </p>
                  </div>
                </div>
              );
            })()}

            <div className="pt-4 mt-4 border-t-2 border-[#CBD5E1] flex items-center justify-between text-xs text-[#475569] font-ui font-black">
              <span>MECHABOMBERS MANUAL</span>
              <button
                onClick={() => {
                  sound.playMenuSelect();
                  onClose();
                }}
                className="px-6 py-2 mb-btn-gold font-ui font-black cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'FECHAR' : 'CLOSE'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
