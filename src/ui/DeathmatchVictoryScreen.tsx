/**
 * MechaBombers - Arena Deathmatch 3D Team Victory Screen
 * Renders ONLY the entire winning team on an illuminated 3D Championship Stage
 * with varied, confident victorious poses, golden trophy celebration,
 * final team scoreboard, MVP & match metadata, individual statistics table,
 * and quick rematch/configure/menu actions.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GameState } from '../game/logic';
import { PlayerStats as Player } from '../game/types';
import { ARENAS, CHARACTERS } from '../game/constants';
import { uiAudio } from '../audio/gameAudioBridge';
import { gameAudioEvents } from '../game/events/gameAudioEvents';
import {
  Award,
  ChevronDown,
  ChevronUp,
  Home,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import {
  createBombermanMesh,
  extractCharacterAnimParts,
  setRobotVisorExpression,
  type CharacterAnimParts,
} from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { createGoldenTrophyMesh } from '../graphics/trophyModel';
import { buildTeamVictoryStage } from '../graphics/victoryStage';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
} from '../graphics/uiViewerUtils';

interface DeathmatchVictoryScreenProps {
  state: GameState;
  onRematch: () => void;
  onConfigure: () => void;
  onReturnToTitle: () => void;
}

type VictoryPoseKind =
  | 'champion_salute'
  | 'power_akimbo'
  | 'double_triumph'
  | 'swagger_lean'
  | 'hero_ready';

interface WinningSquadRig {
  player: Player;
  mesh: THREE.Group;
  parts: CharacterAnimParts;
  pose: VictoryPoseKind;
  baseYaw: number;
  phase: number;
  shadowDisc: THREE.Mesh | null;
}

function arrangeChampionFormation(sorted: Player[]): Player[] {
  const n = sorted.length;
  if (n <= 2) return sorted;
  const result = new Array<Player>(n);
  const centerIdx = Math.floor(n / 2);
  result[centerIdx] = sorted[0];

  let leftOffset = 1;
  let rightOffset = 1;
  for (let i = 1; i < n; i++) {
    if (i % 2 === 1 && centerIdx - leftOffset >= 0) {
      result[centerIdx - leftOffset] = sorted[i];
      leftOffset++;
    } else if (centerIdx + rightOffset < n) {
      result[centerIdx + rightOffset] = sorted[i];
      rightOffset++;
    } else if (centerIdx - leftOffset >= 0) {
      result[centerIdx - leftOffset] = sorted[i];
      leftOffset++;
    }
  }
  return result;
}

function selectSquadPose(
  player: Player,
  slotIdx: number,
  isSquadLead: boolean
): VictoryPoseKind {
  if (player.character === 'aegis') return 'power_akimbo';
  if (isSquadLead) return 'champion_salute';

  const cycle: VictoryPoseKind[] = [
    'swagger_lean',
    'double_triumph',
    'power_akimbo',
    'hero_ready',
    'champion_salute',
  ];
  return cycle[(slotIdx + player.id) % cycle.length];
}

function animateConfidentVictoryPose(rig: WinningSquadRig, elapsed: number): void {
  const { mesh, parts, pose, baseYaw, phase, player } = rig;
  const {
    head,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEar,
    rightEar,
    dishGroup,
    sproutTop,
    aegisKiteShield,
    clampCrane,
    clampClaw,
  } = parts;

  const pulse = Math.sin(elapsed * 1.65 + phase * 0.7);
  const slowWave = Math.sin(elapsed * 1.2 + phase);
  const servoTick = Math.pow(Math.max(0, Math.sin(elapsed * 2.1 + phase)), 4) * 0.6;

  // Rigid metallic chassis (zero organic chest breathing)
  if (torso) {
    torso.scale.set(1, 1, 1);
  }

  // Grounded athletic base leg stance per pose
  switch (pose) {
    case 'champion_salute': {
      mesh.rotation.set(0, baseYaw, 0);
      if (torso) torso.rotation.set(-0.06, 0.08 + slowWave * 0.02, 0);
      if (head) {
        head.rotation.set(
          -0.08 + servoTick * 0.03,
          -baseYaw * 0.65 - 0.05 + slowWave * 0.04,
          0
        );
      }
      if (leftArm) leftArm.rotation.set(0.10, 0.18, -0.44);
      if (rightArm) {
        rightArm.rotation.set(
          -Math.PI * 0.86 + pulse * 0.055,
          -0.10,
          0.26 - pulse * 0.03
        );
      }
      if (leftLeg) leftLeg.rotation.set(-0.07, 0, -0.07);
      if (rightLeg) rightLeg.rotation.set(0.08, 0, 0.07);
      break;
    }

    case 'power_akimbo': {
      mesh.rotation.set(0, baseYaw, 0);
      if (torso) torso.rotation.set(-0.07, slowWave * 0.025, 0);
      if (head) {
        head.rotation.set(
          -0.05 + servoTick * 0.025,
          -baseYaw * 0.7 + Math.sin(elapsed * 0.95 + phase) * 0.05,
          0
        );
      }
      if (player.character === 'aegis') {
        if (leftArm) leftArm.rotation.set(-0.46, 0.24, -0.22);
        if (rightArm) rightArm.rotation.set(-Math.PI * 0.80 + pulse * 0.05, 0, 0.24);
        if (aegisKiteShield) aegisKiteShield.rotation.set(0.04, -0.28 + slowWave * 0.03, 0);
      } else {
        if (leftArm) leftArm.rotation.set(0.10, 0.22, -0.48 - servoTick * 0.025);
        if (rightArm) rightArm.rotation.set(0.10, -0.22, 0.48 + servoTick * 0.025);
      }
      if (leftLeg) leftLeg.rotation.set(-0.04, 0, -0.10);
      if (rightLeg) rightLeg.rotation.set(0.04, 0, 0.10);
      break;
    }

    case 'double_triumph': {
      mesh.rotation.set(0, baseYaw, 0);
      if (torso) torso.rotation.set(-0.08, slowWave * 0.03, 0);
      if (head) {
        head.rotation.set(
          -0.10 + pulse * 0.025,
          -baseYaw * 0.65 + slowWave * 0.06,
          0
        );
      }
      if (leftArm) {
        leftArm.rotation.set(
          -Math.PI * 0.78 + pulse * 0.07,
          0.12,
          -0.36 - pulse * 0.04
        );
      }
      if (rightArm) {
        rightArm.rotation.set(
          -Math.PI * 0.78 + pulse * 0.07,
          -0.12,
          0.36 + pulse * 0.04
        );
      }
      if (leftLeg) leftLeg.rotation.set(-0.06, 0, -0.06);
      if (rightLeg) rightLeg.rotation.set(0.06, 0, 0.06);
      break;
    }

    case 'swagger_lean': {
      const turnDir = baseYaw >= 0 ? 1 : -1;
      mesh.rotation.set(0, baseYaw + turnDir * 0.18, 0);
      if (torso) torso.rotation.set(-0.05, -turnDir * 0.14, turnDir * 0.03);
      if (head) {
        head.rotation.set(
          -0.06 + servoTick * 0.025,
          -baseYaw - turnDir * 0.06 + slowWave * 0.04,
          0
        );
      }
      if (leftArm) leftArm.rotation.set(-0.56 + pulse * 0.04, 0.24, -0.18);
      if (rightArm) rightArm.rotation.set(0.12, -0.18, 0.42);
      if (leftLeg) leftLeg.rotation.set(-0.11, 0, -0.06);
      if (rightLeg) rightLeg.rotation.set(0.11, 0, 0.06);
      break;
    }

    case 'hero_ready':
    default: {
      mesh.rotation.set(0, baseYaw, 0);
      if (torso) torso.rotation.set(-0.04, -0.06 + slowWave * 0.02, 0);
      if (head) {
        head.rotation.set(
          -0.05 + servoTick * 0.025,
          -baseYaw * 0.7 + 0.04,
          0
        );
      }
      if (leftArm) leftArm.rotation.set(-0.82 + pulse * 0.04, 0.26, -0.18);
      if (rightArm) rightArm.rotation.set(-1.02 + pulse * 0.05, -0.24, 0.22);
      if (leftLeg) leftLeg.rotation.set(-0.10, 0, -0.06);
      if (rightLeg) rightLeg.rotation.set(0.12, 0, 0.06);
      break;
    }
  }

  // Signature character accessories stay lively & confident
  if (player.character === 'hopper' && leftEar && rightEar) {
    const perk = Math.sin(elapsed * 2.8 + phase) * 0.06;
    leftEar.rotation.set(-0.22 + perk, -0.14, 0.34 + perk * 0.6);
    rightEar.rotation.set(-0.22 + perk, 0.14, -0.34 - perk * 0.6);
  } else if (player.character === 'echo' && dishGroup) {
    dishGroup.rotation.set(0.32, Math.sin(elapsed * 1.4 + phase) * 0.38, -0.34);
  } else if (player.character === 'sprout' && sproutTop) {
    sproutTop.rotation.set(
      -0.04 + Math.sin(elapsed * 2.2 + phase) * 0.06,
      0,
      Math.cos(elapsed * 1.8 + phase) * 0.08
    );
  } else if (player.character === 'clamp' && clampCrane) {
    clampCrane.rotation.set(-0.22 + pulse * 0.05, slowWave * 0.06, 0);
    if (clampClaw) {
      clampClaw.rotation.set(0.12 + pulse * 0.08, 0, 0);
    }
  }
}

function formatElapsedTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const DeathmatchVictoryScreen: React.FC<DeathmatchVictoryScreenProps> = ({
  state,
  onRematch,
  onConfigure,
  onReturnToTitle,
}) => {
  const isPt = state.settings.language === 'pt';
  const dm = state.deathmatch;
  const containerRef = useRef<HTMLDivElement>(null);

  const [showStats, setShowStats] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState<boolean>(false);

  const blueScore = dm?.teamScores.blue ?? 0;
  const redScore = dm?.teamScores.red ?? 0;
  const winner: 'blue' | 'red' | 'draw' = dm
    ? dm.winnerTeam || (blueScore > redScore ? 'blue' : redScore > blueScore ? 'red' : 'draw')
    : 'draw';
  const isDraw = winner === 'draw';

  const rankedPlayers = useMemo(() => {
    if (!dm) return [];
    return [...state.players].sort((a, b) => {
      const sa = dm.playerStats[a.id];
      const sb = dm.playerStats[b.id];
      const ka = sa?.kills ?? 0;
      const kb = sb?.kills ?? 0;
      if (kb !== ka) return kb - ka;
      const da = sa?.deaths ?? 0;
      const db = sb?.deaths ?? 0;
      if (da !== db) return da - db;
      return a.id - b.id;
    });
  }, [state.players, dm]);

  // Winning squad ONLY (in draws there is no single winning team)
  const winningTeamPlayers = useMemo(() => {
    if (!dm || isDraw) return [];
    const teamOnly = rankedPlayers.filter((p) => p.team === winner);
    return arrangeChampionFormation(teamOnly);
  }, [dm, isDraw, rankedPlayers, winner]);

  const mvp = rankedPlayers[0];
  const mvpStats = mvp && dm ? dm.playerStats[mvp.id] : undefined;

  const winningTeamMvp = useMemo(() => {
    if (isDraw) return undefined;
    return rankedPlayers.find((p) => p.team === winner);
  }, [isDraw, rankedPlayers, winner]);

  const totalEliminations = useMemo(() => {
    if (!dm) return 0;
    return Object.values(dm.playerStats).reduce((acc, s) => acc + (s?.kills ?? 0), 0);
  }, [dm]);

  // 3D Winning Team Stage + Trophy Celebration
  useEffect(() => {
    if (!dm) return;
    const container = containerRef.current;
    if (!container) return;

    const squad = winningTeamPlayers;
    const pCount = squad.length;
    const pSpacing = pCount >= 5 ? 1.24 : pCount >= 4 ? 1.38 : 1.56;

    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1736);

    const vFovDeg = 41;
    const halfTanV = Math.tan(THREE.MathUtils.degToRad(vFovDeg * 0.5));
    const camera = new THREE.PerspectiveCamera(vFovDeg, initW / initH, 0.1, 100);

    let camBaseX = 0;
    let camBaseY = 0.96;
    let camBaseZ = 4.25;

    const updateCameraFraming = (w: number, h: number) => {
      const safeW = Math.max(1, w);
      const safeH = Math.max(1, h);
      const aspect = safeW / safeH;
      camera.aspect = aspect;

      const spanCount = Math.max(1, pCount);
      const lateralMarginScale = aspect >= 1.25 ? 0.72 : 0.88;
      const neededHalfWidth = ((spanCount - 1) * pSpacing) * 0.5 + 1.05;
      const distV = 1.44 / halfTanV;
      const distH = neededHalfWidth / (halfTanV * aspect * lateralMarginScale);
      const camDist = Math.max(4.05, distV, distH);

      camBaseX = 0;
      camBaseY = 0.96 + (camDist - 4.05) * 0.14;
      camBaseZ = camDist;

      camera.position.set(camBaseX, camBaseY, camBaseZ);
      camera.lookAt(0, 0.36, 0.05);
      camera.updateProjectionMatrix();
    };

    updateCameraFraming(initW, initH);

    const prefs = readViewerGraphicsPrefs(state.settings);
    const renderer = new THREE.WebGLRenderer({
      alpha: false,
      stencil: false,
      antialias: shouldUseUiViewerAntialias(prefs),
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(getUiViewerDpr(prefs, 1.4));
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    // Optional studio IBL reflections for metallic gold trim & trophy
    let envRenderTarget: THREE.WebGLRenderTarget | null = null;
    if (!prefs.isSoftwareGl && prefs.preset !== 'performance') {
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

    // Build team-themed 3D stadium stage (only pads for winning squad members)
    const stage = buildTeamVictoryStage(scene, pCount, pSpacing, winner);

    // Spawn ONLY the winning team members on the champion pedestals as full-screen protagonists
    const squadRigs: WinningSquadRig[] = [];
    const charScale = pCount === 1 ? 1.25 : pCount <= 3 ? 1.16 : pCount === 4 ? 1.06 : 0.98;

    squad.forEach((player, idx) => {
      const charDef = CHARACTERS[player.character];
      const mesh = createBombermanMesh(charDef);
      mesh.scale.setScalar(charScale);

      const posX = (idx - (pCount - 1) / 2) * pSpacing;
      const baseYaw = -posX * 0.065;
      mesh.position.set(posX, stage.winnerPadTopY, 0.16);
      mesh.rotation.set(0, baseYaw, 0);
      scene.add(mesh);

      setRobotVisorExpression(mesh, 'victory');

      const parts = extractCharacterAnimParts(mesh);
      const isSquadLead = winningTeamMvp ? player.id === winningTeamMvp.id : idx === Math.floor(pCount / 2);
      const pose = selectSquadPose(player, idx, isSquadLead);

      const rig: WinningSquadRig = {
        player,
        mesh,
        parts,
        pose,
        baseYaw,
        phase: idx * 0.85,
        shadowDisc: stage.shadowDiscs[idx] || null,
      };
      animateConfidentVictoryPose(rig, 0);
      squadRigs.push(rig);
    });

    // Golden Championship Trophy arcing into the Triumph Crest
    const trophyMesh = createGoldenTrophyMesh(0.86);
    scene.add(trophyMesh);

    const targetPos = stage.trophyTargetPos;
    const startX = 0;
    const startY = stage.winnerPadTopY + 1.05;
    const startZ = 0.55;
    if (pCount > 0) {
      trophyMesh.position.set(startX, startY, startZ);
    } else {
      trophyMesh.position.copy(targetPos);
    }

    // Gentle celebratory confetti (gold + team accent hues)
    const confettiColors =
      winner === 'blue'
        ? [0x38bdf8, 0x3b82f6, 0xfacc15, 0xfef08a, 0xe0f2fe]
        : winner === 'red'
        ? [0xf87171, 0xef4444, 0xfacc15, 0xfef08a, 0xfdba74]
        : [0xfacc15, 0xfef08a, 0x94a3b8, 0xe2e8f0];

    const confettiGeom = new THREE.PlaneGeometry(0.08, 0.13);
    const confettiMaterials = new Map<number, THREE.MeshBasicMaterial>();
    confettiColors.forEach((col) => {
      confettiMaterials.set(col, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    });

    const confettiParticles: Array<{
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      rotSpeed: THREE.Vector3;
      swayPhase: number;
    }> = [];

    const confettiCount = prefs.isSoftwareGl ? 28 : 56;
    const spanX = Math.max(6.2, Math.max(1, pCount) * pSpacing + 2.2);
    for (let c = 0; c < confettiCount; c++) {
      const col = confettiColors[c % confettiColors.length];
      const mat = confettiMaterials.get(col)!;
      const cMesh = new THREE.Mesh(confettiGeom, mat);
      cMesh.position.set(
        (Math.random() - 0.5) * spanX,
        1.2 + Math.random() * 2.8,
        -1.8 + Math.random() * 2.9
      );
      scene.add(cMesh);
      confettiParticles.push({
        mesh: cMesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 0.32,
          -0.55 - Math.random() * 0.65,
          (Math.random() - 0.5) * 0.24
        ),
        rotSpeed: new THREE.Vector3(
          1.2 + Math.random() * 1.8,
          1.2 + Math.random() * 1.8,
          0.9 + Math.random() * 1.4
        ),
        swayPhase: Math.random() * Math.PI * 2,
      });
    }

    // Subtle interactive pointer parallax (no abrupt camera snaps)
    let pointerNormX = 0;
    let pointerNormY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNormX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerNormY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const handlePointerLeave = () => {
      pointerNormX = 0;
      pointerNormY = 0;
    };
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    let hasPlayedTrophyChime = false;

    const renderFrame = (dt: number, elapsed: number) => {
      stage.update(dt, elapsed);

      for (let i = 0; i < squadRigs.length; i++) {
        animateConfidentVictoryPose(squadRigs[i], elapsed);
      }

      // Trophy smooth parabolic arc into the crest pedestal
      const tossDelay = 0.25;
      const tossDuration = 1.45;
      const tossTime = elapsed - tossDelay;
      if (pCount > 0 && tossTime > 0 && tossTime <= tossDuration) {
        const t = tossTime / tossDuration;
        const easeT = t * t * (3 - 2 * t);
        const curX = THREE.MathUtils.lerp(startX, targetPos.x, easeT);
        const curZ = THREE.MathUtils.lerp(startZ, targetPos.z, easeT);
        const curY = THREE.MathUtils.lerp(startY, targetPos.y, t) + Math.sin(t * Math.PI) * 0.95;
        trophyMesh.position.set(curX, curY, curZ);
        trophyMesh.rotation.set(Math.sin(t * Math.PI) * 0.28, t * Math.PI * 4.0, 0);
      } else if (pCount === 0 || tossTime > tossDuration) {
        trophyMesh.position.set(
          targetPos.x,
          targetPos.y + Math.sin(elapsed * 1.8) * 0.03,
          targetPos.z
        );
        trophyMesh.rotation.set(0, elapsed * 1.1, 0);

        if (!hasPlayedTrophyChime) {
          hasPlayedTrophyChime = true;
          if (pCount > 0) {
            gameAudioEvents.playItemPickup();
          }
        }
      }

      // Confetti drift
      for (let i = 0; i < confettiParticles.length; i++) {
        const c = confettiParticles[i];
        c.mesh.position.x += (c.vel.x + Math.sin(elapsed * 1.4 + c.swayPhase) * 0.22) * dt;
        c.mesh.position.y += c.vel.y * dt;
        c.mesh.position.z += c.vel.z * dt;
        c.mesh.rotation.x += c.rotSpeed.x * dt;
        c.mesh.rotation.y += c.rotSpeed.y * dt;
        if (c.mesh.position.y < -1.1) {
          c.mesh.position.y = 3.1 + Math.random() * 1.1;
        }
      }

      // Smooth pointer parallax around base camera framing
      const lerpAlpha = Math.min(1, dt * 4.2);
      smoothPtrX += (pointerNormX - smoothPtrX) * lerpAlpha;
      smoothPtrY += (pointerNormY - smoothPtrY) * lerpAlpha;
      camera.position.set(
        camBaseX + smoothPtrX * 0.35,
        camBaseY - smoothPtrY * 0.11,
        camBaseZ
      );
      camera.lookAt(0, 0.36, 0.05);

      if (!isRendererContextLost(renderer)) {
        try {
          renderer.render(scene, camera);
        } catch {}
      }
    };

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth || window.innerWidth);
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      updateCameraFraming(w, h);
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.4));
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
    domElement.className = 'block w-full h-full';
    domElement.addEventListener('webglcontextlost', handleContextLost, false);
    domElement.addEventListener('webglcontextrestored', handleContextRestored, false);
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const renderLoop = startViewerRenderLoop({
      element: container,
      targetFps: resolveUiViewerTargetFps(45, prefs),
      screenGroup: 'deathmatch_victory',
      pauseOnModal: true,
      onFrame: renderFrame,
    });

    return () => {
      renderLoop.stop();
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      domElement.removeEventListener('webglcontextlost', handleContextLost);
      domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      stage.dispose();
      disposeObjectSafely(scene);
      confettiGeom.dispose();
      confettiMaterials.forEach((m) => m.dispose());
      envRenderTarget?.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(domElement)) {
        container.removeChild(domElement);
      }
    };
  }, [dm, state.settings, winningTeamPlayers, winningTeamMvp, winner]);

  if (!dm) return null;

  const arenaDef = ARENAS[dm.arenaId];
  const arenaLabel = arenaDef ? (isPt ? arenaDef.namePt : arenaDef.nameEn) : dm.arenaId;
  const elapsedLabel = formatElapsedTime(dm.elapsedSec);

  const headlineText = isDraw
    ? isPt
      ? 'EMPATE NA ARENA!'
      : 'ARENA DRAW!'
    : winner === 'blue'
    ? isPt
      ? 'EQUIPE AZUL VENCEU!'
      : 'TEAM BLUE VICTORY!'
    : isPt
    ? 'EQUIPE VERMELHA VENCEU!'
    : 'TEAM RED VICTORY!';

  const accentColorClass = isDraw
    ? 'text-[#FACC15]'
    : winner === 'blue'
    ? 'text-[#60A5FA]'
    : 'text-[#F87171]';

  const headerBorderClass = isDraw
    ? 'border-[#CA8A04]/70'
    : winner === 'blue'
    ? 'border-[#3B82F6]/70'
    : 'border-[#EF4444]/70';

  const isDefense = dm.modeVariant === 'defense' && Boolean(dm.defense);
  const blueTowerHp = dm.defense ? Math.ceil(dm.defense.towers.blue.hp) : 0;
  const redTowerHp = dm.defense ? Math.ceil(dm.defense.towers.red.hp) : 0;

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden select-none text-white"
      style={{
        background: 'linear-gradient(180deg, #070F24 0%, #0B1736 45%, #112554 100%)',
      }}
    >
      {/* Full-Viewport 3D Protagonist Stage */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full z-0" />

      {webglLost && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0B1736]/95 gap-3">
          <Trophy className="w-16 h-16 text-[#FACC15]" />
          <span className="font-ui font-black text-lg uppercase">{headlineText}</span>
        </div>
      )}

      {/* Top-Left Diagonal Corner: Compact Winner Headline & Match Metadata */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 max-w-[195px] sm:max-w-[270px]">
        <div
          className={`px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border bg-[#071128]/82 shadow-[0_6px_18px_rgba(2,6,23,0.65)] ${headerBorderClass}`}
        >
          <div className="flex items-center gap-1.5">
            <Trophy className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${accentColorClass}`} />
            <h1
              className={`font-ui font-black text-[11px] sm:text-sm uppercase tracking-tight leading-tight ${accentColorClass}`}
            >
              {headlineText}
            </h1>
          </div>
          <div className="mt-0.5 text-[9px] sm:text-[10px] font-ui font-semibold text-slate-300 leading-snug truncate tabular-nums">
            {isDefense ? (isPt ? 'Defensivo · ' : 'Defense · ') : ''}
            {arenaLabel} · {elapsedLabel} · {totalEliminations} {isPt ? 'elim.' : 'kills'}
          </div>
        </div>
      </div>

      {/* Top-Right Diagonal Corner: Ultra-Compact Scoreboard & MVP */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-2 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border border-white/15 bg-[#071128]/82 shadow-[0_6px_18px_rgba(2,6,23,0.65)]">
          <div className="text-center">
            <div className="font-ui font-black text-[8px] sm:text-[9px] uppercase text-[#93C5FD] leading-none">
              {isPt ? 'AZUL' : 'BLUE'}
            </div>
            <div
              className={`font-accent font-black text-sm sm:text-lg leading-tight tabular-nums ${
                winner === 'blue' ? 'text-[#60A5FA]' : 'text-slate-300'
              }`}
            >
              {isDefense ? `${blueTowerHp} HP` : blueScore}
            </div>
          </div>
          <span className="font-ui font-black text-xs text-slate-400">×</span>
          <div className="text-center">
            <div className="font-ui font-black text-[8px] sm:text-[9px] uppercase text-[#FCA5A5] leading-none">
              {isPt ? 'VERM' : 'RED'}
            </div>
            <div
              className={`font-accent font-black text-sm sm:text-lg leading-tight tabular-nums ${
                winner === 'red' ? 'text-[#F87171]' : 'text-slate-300'
              }`}
            >
              {isDefense ? `${redTowerHp} HP` : redScore}
            </div>
          </div>
        </div>

        {mvp && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#071128]/82 border border-[#FACC15]/45 text-[9px] sm:text-[10px] font-ui font-bold shadow-[0_4px_12px_rgba(2,6,23,0.55)]">
            <Award className="w-3 h-3 text-[#FACC15] shrink-0" />
            <span className="text-[#FACC15] font-black uppercase">MVP</span>
            <span className="text-white font-black truncate max-w-[96px] sm:max-w-[130px]">
              {CHARACTERS[mvp.character].name} #{mvp.id}
            </span>
            <span className="text-slate-300 tabular-nums">
              · {mvpStats?.kills ?? 0}K
            </span>
          </div>
        )}
      </div>

      {/* Bottom-Left Diagonal Corner: Compact Champions Tag + Collapsible Individual Stats Drawer */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 sm:bottom-4 sm:left-4 z-20 flex flex-col items-start gap-1.5 max-w-[calc(100vw-20px)] sm:max-w-[390px]">
        {showStats && (
          <div className="pointer-events-auto w-full rounded-xl border border-[#254885] bg-[#071128]/92 shadow-[0_8px_24px_rgba(2,6,23,0.82)] overflow-hidden">
            <div className="max-h-[26dvh] overflow-y-auto overflow-x-auto">
              <table className="w-full text-left border-collapse text-[10px] sm:text-[11px]">
                <thead className="sticky top-0 bg-[#10214A] z-10">
                  <tr className="border-b border-white/15 font-ui font-black uppercase text-[9px] text-slate-300">
                    <th className="px-2 py-1.5">{isPt ? 'Lutador' : 'Fighter'}</th>
                    <th className="px-2 py-1.5">{isPt ? 'Eq.' : 'Team'}</th>
                    <th className="px-2 py-1.5 text-right">K</th>
                    <th className="px-2 py-1.5 text-right">D</th>
                    <th className="px-2 py-1.5 text-right">FF</th>
                    <th className="px-2 py-1.5 text-right">SK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 font-ui font-bold">
                  {rankedPlayers.map((pl) => {
                    const st = dm.playerStats[pl.id];
                    const isBlue = pl.team === 'blue';
                    const isWinnerPlayer = !isDraw && pl.team === winner;
                    const isMvpPlayer = mvp?.id === pl.id;

                    return (
                      <tr
                        key={pl.id}
                        className={isWinnerPlayer ? 'bg-[#152B5C]/75' : 'opacity-80'}
                      >
                        <td className="px-2 py-1 whitespace-nowrap">
                          <span className="font-black text-white">
                            {CHARACTERS[pl.character].name}
                          </span>{' '}
                          <span className="text-slate-400">#{pl.id}</span>
                          {isMvpPlayer && <span className="ml-1 text-[#FACC15]">★</span>}
                        </td>
                        <td className="px-2 py-1">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-black uppercase text-white ${
                              isBlue ? 'bg-[#2563EB]' : 'bg-[#DC2626]'
                            }`}
                          >
                            {isBlue ? (isPt ? 'AZ' : 'BL') : isPt ? 'VM' : 'RD'}
                          </span>
                        </td>
                        <td className="px-2 py-1 text-right font-accent font-black text-emerald-400 tabular-nums">
                          {st?.kills ?? 0}
                        </td>
                        <td className="px-2 py-1 text-right font-accent text-slate-200 tabular-nums">
                          {st?.deaths ?? 0}
                        </td>
                        <td className="px-2 py-1 text-right font-accent text-orange-400 tabular-nums">
                          {st?.friendlyFireKills ?? 0}
                        </td>
                        <td className="px-2 py-1 text-right font-accent text-slate-400 tabular-nums">
                          {st?.selfKills ?? 0}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              setShowStats((prev) => !prev);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-[#3B82F6]/55 bg-[#071128]/88 hover:bg-[#0D1E45] text-[10px] sm:text-[11px] font-ui font-black uppercase text-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-[0_4px_12px_rgba(2,6,23,0.65)]"
          >
            <span>{isPt ? 'Estatísticas' : 'Stats'}</span>
            {showStats ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>

          {!isDraw && winningTeamPlayers.length > 0 && (
            <div className="hidden md:block px-2.5 py-1 rounded-lg bg-[#071128]/78 border border-white/15 text-[10px] font-ui font-bold text-slate-200 max-w-[260px] truncate">
              {winningTeamPlayers
                .map((p) => `${CHARACTERS[p.character].name} #${p.id}`)
                .join(' · ')}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right Diagonal Corner: Ultra-Compact Action Controls */}
      <div className="pointer-events-auto absolute bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 z-20 flex flex-wrap items-center justify-end gap-1.5 max-w-[56vw] sm:max-w-none">
        <button
          type="button"
          data-autofocus="true"
          onClick={() => {
            uiAudio.playSelect();
            onRematch();
          }}
          className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg mb-btn-gold font-ui font-black text-[10px] sm:text-xs uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isPt ? 'Revanche' : 'Rematch'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            uiAudio.playSelect();
            onConfigure();
          }}
          className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg mb-btn-blue font-ui font-black text-[10px] sm:text-xs uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{isPt ? 'Configurar' : 'Configure'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            uiAudio.playCancel();
            onReturnToTitle();
          }}
          className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg mb-btn-ice font-ui font-black text-[10px] sm:text-xs uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Home className="w-3.5 h-3.5" />
          <span>{isPt ? 'Menu' : 'Menu'}</span>
        </button>
      </div>
    </div>
  );
};
