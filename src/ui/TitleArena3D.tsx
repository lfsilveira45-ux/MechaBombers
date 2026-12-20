/**
 * MechaBombers - TitleArena3D
 * Live 3D Diorama for the Title Screen featuring the ACTUAL in-game 3D character models
 * (Vektor, Bastion, Sprout, Hopper, Fuse, Clamp, Nova), all 7 mounts, and bombs
 * staged inside the Grand Floating Sky-Citadel Colosseum Arena.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHARACTERS, getCharacterBombColor } from '../game/constants';
import { CharacterId, MountType } from '../game/types';
import {
  createBombermanMesh,
  setRobotVisorExpression,
  createBombMesh,
  createMountMesh,
  animateMountMesh,
} from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { buildTitleArenaStage, type TitleArenaStageHandle } from '../graphics/titleArenaStage';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
} from '../graphics/uiViewerUtils';

interface TitleArena3DProps {
  className?: string;
  isDark?: boolean;
}

export const TitleArena3D: React.FC<TitleArena3DProps> = ({ className = '', isDark = false }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;
  const [webglLost, setWebglLost] = useState(false);

  const themeRefs = useRef<{
    scene: THREE.Scene;
    stage: TitleArenaStageHandle;
    hemiLight: THREE.HemisphereLight;
    dirLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    warmAccentLight: THREE.PointLight;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, container.clientHeight || window.innerHeight || 720);
    const darkInitial = isDarkRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(darkInitial ? 0x0b152b : 0xdbeafe);
    scene.fog = new THREE.FogExp2(darkInitial ? 0x1e3a8a : 0xdbeafe, 0.013);

    const vFovDeg = 40;
    const halfTanV = Math.tan(THREE.MathUtils.degToRad(vFovDeg * 0.5));
    const camera = new THREE.PerspectiveCamera(vFovDeg, width / Math.max(1, height), 0.1, 120);

    let baseCamY = 4.05;
    let baseCamZ = 9.7;

    const updateCameraFraming = (w: number, h: number) => {
      const aspect = Math.max(0.45, w / Math.max(1, h));
      camera.aspect = w / Math.max(1, h);

      // Keep the entire 7-character + 7-mount formation cleanly inside mobile & desktop viewports
      const neededHalfWidth = 5.35;
      const distH = neededHalfWidth / (halfTanV * aspect);
      const camDist = Math.max(9.65, distH);

      baseCamZ = camDist;
      baseCamY = 4.05 + (camDist - 9.65) * 0.24;
      camera.position.set(0, baseCamY, baseCamZ);
      camera.lookAt(0, 1.28, -0.55);
      camera.updateProjectionMatrix();
    };

    updateCameraFraming(width, height);

    const prefs = readViewerGraphicsPrefs();
    const useRealShadows =
      prefs.shadowsEnabled &&
      !prefs.isSoftwareGl &&
      !prefs.isLowEndDevice &&
      !prefs.isMobile &&
      prefs.preset === 'ultra';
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
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = useRealShadows;
    if (useRealShadows) {
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    container.appendChild(renderer.domElement);

    // Studio IBL environment on capable presets/devices
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;
    if (!prefs.isSoftwareGl && prefs.preset !== 'performance' && !prefs.isLowEndDevice) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRenderTarget.texture;
        roomEnv.dispose();
        pmrem.dispose();
      } catch {
        envRenderTarget = null;
      }
    }

    // 1. Streamlined High-Contrast 3-Point Arena Lighting + Real Directional Shadows
    const hemiLight = new THREE.HemisphereLight(
      darkInitial ? 0x60a5fa : 0xe0f2fe,
      darkInitial ? 0x0f172a : 0x64748b,
      darkInitial ? 0.96 : 1.16
    );
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(
      darkInitial ? 0xe0f2fe : 0xfff8e7,
      darkInitial ? 2.05 : 2.35
    );
    dirLight.position.set(12, 22, 15);
    dirLight.castShadow = useRealShadows;
    if (useRealShadows) {
      dirLight.shadow.mapSize.set(1024, 1024);
      dirLight.shadow.camera.left = -9.5;
      dirLight.shadow.camera.right = 9.5;
      dirLight.shadow.camera.top = 8.5;
      dirLight.shadow.camera.bottom = -8.5;
      dirLight.shadow.camera.near = 4;
      dirLight.shadow.camera.far = 48;
      dirLight.shadow.bias = -0.0004;
      dirLight.shadow.normalBias = 0.025;
    }
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(
      darkInitial ? 0x38bdf8 : 0x60a5fa,
      darkInitial ? 1.65 : 1.25
    );
    rimLight.position.set(-15, 15, -13);
    scene.add(rimLight);

    const warmAccentLight = new THREE.PointLight(0xfde047, darkInitial ? 1.65 : 1.35, 22);
    warmAccentLight.position.set(0, 3.0, 3.4);
    scene.add(warmAccentLight);

    // 2. Grand Floating Sky-Citadel & Colosseum Stage
    const stage = buildTitleArenaStage(scene, renderer, darkInitial);
    const contactShadowTex = stage.getContactShadowTexture();
    const shadowDiscGeo = new THREE.PlaneGeometry(1.1, 1.1);

    const createShadowDisc = (
      x: number,
      z: number,
      scale: number,
      opacity: number,
      isStatic = false
    ) => {
      const mat = new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      const disc = new THREE.Mesh(shadowDiscGeo, mat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, 0.016, z);
      disc.scale.setScalar(scale);
      if (isStatic) {
        disc.matrixAutoUpdate = false;
        disc.updateMatrix();
      }
      scene.add(disc);
      return disc;
    };

    const enableCastShadow = (obj: THREE.Object3D) => {
      if (!useRealShadows) return;
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh && !child.userData.isOutline) {
          const mat = child.material as THREE.Material | THREE.Material[] | undefined;
          const isTransp = Array.isArray(mat)
            ? mat.some((m) => m.transparent)
            : Boolean(mat?.transparent);
          if (!isTransp) {
            child.castShadow = true;
          }
        }
      });
    };

    // 3. ACTUAL IN-GAME 3D CHARACTER MODELS IN ACTION POSES
    const charactersGroup = new THREE.Group();
    scene.add(charactersGroup);

    interface CharacterPlacement {
      id: CharacterId;
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      expression: 'idle' | 'victory' | 'attacking' | 'special';
      armPose?: 'loweredArms' | 'holdBomb' | 'powerFlex' | 'clawForward' | 'leapSprint' | 'normal';
    }

    const placements: CharacterPlacement[] = [
      {
        id: 'vektor',
        x: 0,
        y: 0,
        z: 1.5,
        rotY: 0,
        scale: 1.35,
        expression: 'victory',
        armPose: 'loweredArms',
      },
      {
        id: 'bastion',
        x: -2.7,
        y: 0,
        z: 0.6,
        rotY: 0.32,
        scale: 1.35,
        expression: 'attacking',
        armPose: 'powerFlex',
      },
      {
        id: 'sprout',
        x: 2.7,
        y: 0,
        z: 0.6,
        rotY: -0.32,
        scale: 1.30,
        expression: 'special',
        armPose: 'normal',
      },
      {
        id: 'hopper',
        x: 4.4,
        y: 1.25,
        z: -1.6,
        rotY: -0.45,
        scale: 1.25,
        expression: 'victory',
        armPose: 'leapSprint',
      },
      {
        id: 'fuse',
        x: -4.4,
        y: 0,
        z: -1.6,
        rotY: 0.45,
        scale: 1.25,
        expression: 'special',
        armPose: 'normal',
      },
      {
        id: 'clamp',
        x: -1.8,
        y: 0,
        z: -2.8,
        rotY: 0.18,
        scale: 1.20,
        expression: 'attacking',
        armPose: 'clawForward',
      },
      {
        id: 'nova',
        x: 1.8,
        y: 0,
        z: -2.8,
        rotY: -0.18,
        scale: 1.20,
        expression: 'victory',
        armPose: 'powerFlex',
      },
    ];

    const animatedMeshes: Array<{
      mesh: THREE.Group;
      baseY: number;
      charId: CharacterId;
      leftArm?: THREE.Object3D;
      rightArm?: THREE.Object3D;
      head?: THREE.Object3D;
      dishGroup?: THREE.Object3D;
      clampClaw?: THREE.Object3D;
      leftEar?: THREE.Object3D;
      rightEar?: THREE.Object3D;
      aegisShield?: THREE.Object3D;
      speed: number;
      shadowDisc: THREE.Mesh;
    }> = [];

    placements.forEach((p) => {
      const def = CHARACTERS[p.id];
      if (!def) return;
      const mesh = createBombermanMesh(def);
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.y = p.rotY;
      mesh.scale.set(p.scale, p.scale, p.scale);
      setRobotVisorExpression(mesh, p.expression);

      const leftArm = mesh.getObjectByName('leftArm') || undefined;
      const rightArm = mesh.getObjectByName('rightArm') || undefined;
      const head = mesh.getObjectByName('head') || undefined;

      if (p.armPose === 'loweredArms') {
        if (leftArm) {
          leftArm.rotation.set(0.12, 0, -0.15);
          leftArm.position.set(-0.28, 0.50, 0);
        }
        if (rightArm) {
          rightArm.rotation.set(0.12, 0, 0.15);
          rightArm.position.set(0.28, 0.50, 0);
        }
      } else if (p.armPose === 'holdBomb') {
        if (leftArm) {
          leftArm.rotation.set(-Math.PI * 0.45, 0.4, 0.2);
          leftArm.position.set(-0.24, 0.56, 0.22);
        }
        if (rightArm) {
          rightArm.rotation.set(-Math.PI * 0.45, -0.4, -0.2);
          rightArm.position.set(0.24, 0.56, 0.22);
        }
        const heldBomb = createBombMesh(getCharacterBombColor(p.id), p.id);
        heldBomb.scale.set(0.9, 0.9, 0.9);
        heldBomb.position.set(0, 0.58, 0.38);
        mesh.add(heldBomb);
      } else if (p.armPose === 'powerFlex') {
        if (leftArm) leftArm.rotation.set(-Math.PI * 0.65, 0, -0.35);
        if (rightArm) rightArm.rotation.set(-Math.PI * 0.65, 0, 0.35);
      } else if (p.armPose === 'clawForward') {
        if (rightArm) rightArm.rotation.set(-Math.PI * 0.5, 0.1, 0.1);
        if (leftArm) leftArm.rotation.set(-0.3, 0, -0.2);
      } else if (p.armPose === 'leapSprint') {
        if (leftArm) leftArm.rotation.set(-1.1, 0, -0.4);
        if (rightArm) rightArm.rotation.set(0.6, 0, 0.3);
      }

      enableCastShadow(mesh);

      const shadowDisc = createShadowDisc(
        p.x,
        p.z,
        p.scale * (p.id === 'hopper' ? 0.85 : 1.05),
        p.id === 'hopper' ? 0.38 : 0.82,
        p.id !== 'hopper'
      );

      charactersGroup.add(mesh);
      animatedMeshes.push({
        mesh,
        baseY: p.y,
        charId: p.id,
        leftArm,
        rightArm,
        head,
        dishGroup: head?.getObjectByName('dishGroup') || undefined,
        clampClaw: mesh.getObjectByName('clamp_claw') || undefined,
        leftEar: head?.getObjectByName('leftEar') || undefined,
        rightEar: head?.getObjectByName('rightEar') || undefined,
        aegisShield: mesh.getObjectByName('aegisKiteShield') || mesh.getObjectByName('aegisShield') || undefined,
        speed: 1.5 + Math.random() * 0.5,
        shadowDisc,
      });
    });

    // 3b. AUTHENTIC 3D MOUNT MODELS IN VARIED SIGNATURE POSES
    const mountsGroup = new THREE.Group();
    scene.add(mountsGroup);

    type MountTitlePose =
      | 'prowl'
      | 'regal_look'
      | 'hover_glide'
      | 'drill_charge'
      | 'raptor_pounce'
      | 'cannon_ready'
      | 'jet_cannon_hop';

    interface MountPlacement {
      type: MountType;
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      pose: MountTitlePose;
    }

    const mountPlacements: MountPlacement[] = [
      {
        type: 'shadow_panther',
        x: -1.45,
        y: 0,
        z: 0.25,
        rotY: 0.36,
        scale: 1.05,
        pose: 'prowl',
      },
      {
        type: 'golden_lion',
        x: 1.45,
        y: 0,
        z: 0.25,
        rotY: -0.36,
        scale: 1.06,
        pose: 'regal_look',
      },
      {
        type: 'frost_dragon',
        x: 0,
        y: 1.02,
        z: -1.75,
        rotY: 0,
        scale: 1.06,
        pose: 'hover_glide',
      },
      {
        type: 'pink_digger',
        x: -2.95,
        y: 0,
        z: -0.95,
        rotY: 0.48,
        scale: 1.04,
        pose: 'drill_charge',
      },
      {
        type: 'blue_raptor',
        x: 2.95,
        y: 0.28,
        z: -0.95,
        rotY: -0.45,
        scale: 1.05,
        pose: 'raptor_pounce',
      },
      {
        type: 'green_turtle',
        x: -3.55,
        y: 0,
        z: 1.75,
        rotY: 0.42,
        scale: 1.0,
        pose: 'cannon_ready',
      },
      {
        type: 'red_flyer',
        x: 3.55,
        y: 0.32,
        z: 1.65,
        rotY: -0.42,
        scale: 1.0,
        pose: 'jet_cannon_hop',
      },
    ];

    const animatedMounts: Array<{
      mesh: THREE.Group;
      type: MountType;
      baseY: number;
      pose: MountTitlePose;
      phase: number;
      frontLeftLeg?: THREE.Object3D;
      frontRightLeg?: THREE.Object3D;
      backLeftLeg?: THREE.Object3D;
      backRightLeg?: THREE.Object3D;
      torso?: THREE.Object3D;
      head?: THREE.Object3D;
      shadowDisc: THREE.Mesh;
    }> = [];

    mountPlacements.forEach((mp, idx) => {
      const mMesh = createMountMesh(mp.type);
      mMesh.position.set(mp.x, mp.y, mp.z);
      mMesh.rotation.y = mp.rotY;
      mMesh.scale.setScalar(mp.scale);
      enableCastShadow(mMesh);
      mountsGroup.add(mMesh);

      const isAirborne = mp.y > 0.1;
      const shadowDisc = createShadowDisc(
        mp.x,
        mp.z,
        mp.type === 'frost_dragon' ? 1.32 : mp.scale * 1.1,
        isAirborne ? 0.45 : 0.85,
        mp.type !== 'frost_dragon'
      );

      animatedMounts.push({
        mesh: mMesh,
        type: mp.type,
        baseY: mp.y,
        pose: mp.pose,
        phase: idx * 0.85,
        frontLeftLeg: mMesh.getObjectByName('frontLeftLeg') || undefined,
        frontRightLeg: mMesh.getObjectByName('frontRightLeg') || undefined,
        backLeftLeg: mMesh.getObjectByName('backLeftLeg') || undefined,
        backRightLeg: mMesh.getObjectByName('backRightLeg') || undefined,
        torso: mMesh.getObjectByName('torso') || undefined,
        head: mMesh.getObjectByName('head') || undefined,
        shadowDisc,
      });
    });

    // 4. Authentic 3D Game Bombs with Sparkling Burning Fuses & Contact Shadows
    const bombCoords: Array<{ x: number; z: number; scale: number; charId: CharacterId }> = [
      { x: -0.95, z: 2.15, scale: 0.95, charId: 'vektor' },
      { x: 0.95, z: 2.15, scale: 0.95, charId: 'bastion' },
      { x: -2.2, z: -1.65, scale: 0.85, charId: 'fuse' },
      { x: 2.2, z: -1.65, scale: 0.85, charId: 'sprout' },
    ];
    const bombEntries: Array<{ mesh: THREE.Group; spark: THREE.Object3D | null }> = [];
    bombCoords.forEach((b) => {
      const bombMesh = createBombMesh(getCharacterBombColor(b.charId), b.charId);
      bombMesh.position.set(b.x, 0, b.z);
      bombMesh.scale.set(b.scale, b.scale, b.scale);
      bombMesh.matrixAutoUpdate = false;
      bombMesh.updateMatrix();
      enableCastShadow(bombMesh);
      scene.add(bombMesh);
      createShadowDisc(b.x, b.z, b.scale * 0.82, 0.72, true);
      const spark = bombMesh.getObjectByName('spark') || null;
      bombEntries.push({ mesh: bombMesh, spark });
    });

    // 5. Throttled & visibility-aware Animation Loop
    const renderFrame = (dt: number, time: number) => {
      stage.update(dt, time);

      // Signature robotic standby motions for title arena characters (zero breathing bob)
      for (let idx = 0; idx < animatedMeshes.length; idx++) {
        const item = animatedMeshes[idx];
        const t = time + idx * 0.9;
        if (item.charId === 'hopper') {
          const hopY = Math.abs(Math.sin(time * 2.2)) * 0.14;
          item.mesh.position.y = item.baseY + hopY;
          item.shadowDisc.scale.setScalar(1.05 - hopY * 0.85);
          if (item.leftEar && item.rightEar) {
            const tick = Math.sin(time * 9.0) * 0.08;
            item.leftEar.rotation.z = 0.34 + tick;
            item.rightEar.rotation.z = -0.34 - tick;
          }
        } else if (item.charId === 'prism' || item.charId === 'nova') {
          const hoverY = Math.sin(t * 1.8) * 0.045;
          item.mesh.position.y = item.baseY + hoverY;
          item.shadowDisc.scale.setScalar(1.0 - hoverY * 0.6);
        } else {
          item.mesh.position.y = item.baseY;
        }
        if (item.head) {
          // Stepped robotic optic scan instead of organic head bobbing
          const scanPhase = ((t * 0.35) % 4);
          const scanHold = Math.floor(scanPhase);
          const scanAngle = scanHold === 1 ? 0.09 : scanHold === 3 ? -0.09 : 0;
          item.head.rotation.y = THREE.MathUtils.damp(item.head.rotation.y, scanAngle, 8, dt);
        }
        if (item.dishGroup) {
          item.dishGroup.rotation.y = Math.sin(t * 1.6) * 0.42;
        }
        if (item.clampClaw) {
          const clack = Math.pow(Math.max(0, Math.sin(t * 2.4)), 6) * 0.22;
          item.clampClaw.rotation.x = clack;
        }
        if (item.aegisShield) {
          item.aegisShield.rotation.z = Math.sin(t * 1.2) * 0.08;
        }
      }

      // Signature mount poses + biomechanically distinct motion (Borealis legs slow & synced with wings)
      for (let idx = 0; idx < animatedMounts.length; idx++) {
        const m = animatedMounts[idx];
        const t = time + m.phase;
        if (m.pose === 'prowl') {
          animateMountMesh(m.mesh, m.type, false, t);
          m.mesh.position.y = m.baseY;
          if (m.torso) m.torso.rotation.x = -0.14 + Math.sin(t * 2.2) * 0.02;
          if (m.frontLeftLeg) m.frontLeftLeg.rotation.x = -0.42 + Math.sin(t * 2.0) * 0.05;
          if (m.frontRightLeg) m.frontRightLeg.rotation.x = 0.24;
          if (m.backLeftLeg) m.backLeftLeg.rotation.x = 0.28;
          if (m.backRightLeg) m.backRightLeg.rotation.x = -0.32;
        } else if (m.pose === 'regal_look') {
          const motion = animateMountMesh(m.mesh, m.type, false, t, { attackActive: false });
          m.mesh.position.y = m.baseY + motion.bounceY * 0.5;
          if (m.frontLeftLeg) m.frontLeftLeg.rotation.x = -0.30;
          if (m.frontRightLeg) m.frontRightLeg.rotation.x = 0.10;
        } else if (m.pose === 'hover_glide') {
          // Borealis majestic slow glide: calm wingbeat + slow leg sway synced to wings
          const motion = animateMountMesh(m.mesh, m.type, true, t * 0.72, { attackActive: false });
          const hoverOffset = motion.bounceY * 1.25 + Math.sin(t * 1.65) * 0.085;
          m.mesh.position.y = m.baseY + hoverOffset;
          m.shadowDisc.scale.setScalar(1.32 - hoverOffset * 0.65);
        } else if (m.pose === 'drill_charge') {
          const motion = animateMountMesh(m.mesh, m.type, true, t * 0.8, { attackActive: true });
          m.mesh.position.y = m.baseY + motion.bounceY;
        } else if (m.pose === 'raptor_pounce') {
          animateMountMesh(m.mesh, m.type, true, t, {
            jumpProgress: 0.44 + Math.sin(t * 2.2) * 0.12,
          });
          m.mesh.position.y = m.baseY + Math.sin(t * 2.4) * 0.09;
        } else if (m.pose === 'cannon_ready') {
          const motion = animateMountMesh(m.mesh, m.type, false, t, { attackActive: true });
          m.mesh.position.y = m.baseY + motion.bounceY;
          if (m.head) m.head.rotation.y = Math.sin(t * 1.5) * 0.12;
        } else if (m.pose === 'jet_cannon_hop') {
          animateMountMesh(m.mesh, m.type, false, t, { attackActive: true });
          m.mesh.position.y = m.baseY + Math.sin(t * 2.8) * 0.11;
          if (m.torso) m.torso.rotation.x = 0.14 + Math.cos(t * 2.8) * 0.05;
          if (m.frontLeftLeg) m.frontLeftLeg.rotation.set(-0.34, 0, -0.15);
          if (m.frontRightLeg) m.frontRightLeg.rotation.set(-0.34, 0, 0.15);
          if (m.backLeftLeg) m.backLeftLeg.rotation.set(0.46, 0, -0.16);
          if (m.backRightLeg) m.backRightLeg.rotation.set(0.46, 0, 0.16);
        }
      }

      // Pulsing burning bomb fuses
      for (let idx = 0; idx < bombEntries.length; idx++) {
        const entry = bombEntries[idx];
        if (entry.spark) {
          const s = 0.8 + Math.sin(time * 25 + idx * 4) * 0.35;
          entry.spark.scale.set(s, s, s);
        }
      }

      // Gentle cinematic camera drift around responsive base framing
      const camDriftX = Math.sin(time * 0.22) * 0.62;
      const camDriftY = Math.cos(time * 0.28) * 0.18;
      camera.position.set(camDriftX, baseCamY + camDriftY, baseCamZ);
      camera.lookAt(0, 1.28, -0.55);

      if (!isRendererContextLost(renderer)) {
        try {
          renderer.render(scene, camera);
        } catch {}
      }
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth || 1280);
      const h = Math.max(1, container.clientHeight || window.innerHeight || 720);
      updateCameraFraming(w, h);
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
      renderer.setSize(w, h);
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
      handleResize();
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('webglcontextlost', handleContextLost, false);
    domElement.addEventListener('webglcontextrestored', handleContextRestored, false);
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Pre-compile GPU programs ahead of first animated frame to eliminate hitching
    if (!prefs.isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {}
    }

    const renderLoop = startViewerRenderLoop({
      element: container,
      targetFps: resolveUiViewerTargetFps(60, prefs),
      screenGroup: 'title',
      pauseOnModal: true,
      onFrame: renderFrame,
    });

    themeRefs.current = {
      scene,
      stage,
      hemiLight,
      dirLight,
      rimLight,
      warmAccentLight,
      requestRender: () => renderLoop.requestRender(),
    };

    return () => {
      themeRefs.current = null;
      renderLoop.stop();
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      domElement.removeEventListener('webglcontextlost', handleContextLost);
      domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      stage.dispose();
      shadowDiscGeo.dispose();
      disposeObjectSafely(scene);
      envRenderTarget?.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(domElement)) {
        container.removeChild(domElement);
      }
    };
  }, []);

  // Update 3D Sky-Citadel atmosphere dynamically on Light / Dark switch without context teardown
  useEffect(() => {
    const refs = themeRefs.current;
    if (!refs) return;
    if (refs.scene.background instanceof THREE.Color) {
      refs.scene.background.setHex(isDark ? 0x0b152b : 0xdbeafe);
    } else {
      refs.scene.background = new THREE.Color(isDark ? 0x0b152b : 0xdbeafe);
    }
    if (refs.scene.fog instanceof THREE.FogExp2) {
      refs.scene.fog.color.setHex(isDark ? 0x1e3a8a : 0xdbeafe);
    }
    refs.stage.setTheme(isDark);
    refs.hemiLight.color.setHex(isDark ? 0x60a5fa : 0xe0f2fe);
    refs.hemiLight.groundColor.setHex(isDark ? 0x0f172a : 0x64748b);
    refs.hemiLight.intensity = isDark ? 0.96 : 1.16;
    refs.dirLight.color.setHex(isDark ? 0xe0f2fe : 0xfff8e7);
    refs.dirLight.intensity = isDark ? 2.05 : 2.35;
    refs.rimLight.color.setHex(isDark ? 0x38bdf8 : 0x60a5fa);
    refs.rimLight.intensity = isDark ? 1.65 : 1.25;
    refs.warmAccentLight.intensity = isDark ? 1.65 : 1.35;
    refs.requestRender();
  }, [isDark]);

  return (
    <div ref={containerRef} className={`absolute inset-0 w-full h-full ${className}`}>
      {webglLost && (
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? 'radial-gradient(circle at 50% 40%, #1e3a8a 0%, #091224 70%)'
              : 'radial-gradient(circle at 50% 40%, #7dd3fc 0%, #dbeafe 70%)',
          }}
        />
      )}
    </div>
  );
};
