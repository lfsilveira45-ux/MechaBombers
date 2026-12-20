/**
 * MechaBombers - Victory Screen
 * Non-overlapping top scoreboard mural + dedicated 3D Championship Stage below.
 * Zero character trembling: grounded crying losers with slow calm breathing,
 * smooth raised-cosine celebration hop for the winner, trophy arc into the
 * 3D Triumph Crest pedestal, and rich stadium architecture.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameState } from '../game/logic';
import { CHARACTERS } from '../game/constants';
import { gameAudioEvents } from '../game/events/gameAudioEvents';
import { Trophy } from 'lucide-react';
import { createBombermanMesh, setRobotVisorExpression } from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { createGoldenTrophyMesh } from '../graphics/trophyModel';
import { buildVictoryStage } from '../graphics/victoryStage';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
} from '../graphics/uiViewerUtils';

interface VictoryScreenProps {
  state: GameState;
  winnerPlayerId: number | null;
  isMatchChampion: boolean;
  onRoundComplete: () => void;
  onMatchComplete: () => void;
}

interface CharacterRigRefs {
  mesh: THREE.Group;
  head: THREE.Object3D | null;
  torso: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  shadowDisc: THREE.Mesh | null;
}

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  state,
  winnerPlayerId,
  isMatchChampion,
  onRoundComplete,
  onMatchComplete,
}) => {
  const isPt = state.settings.language === 'pt';
  const containerRef = useRef<HTMLDivElement>(null);
  const totalRoundsToWin = state.settings.roundsToWin || 3;

  const [trophyLanded, setTrophyLanded] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState<boolean>(false);

  const displayedPlayers = state.players.slice(0, 6);
  const winnerPlayer = displayedPlayers.find((p) => p.id === winnerPlayerId) || null;

  // Auto-countdown timer (6s for round victory, 10s for match champion)
  useEffect(() => {
    const totalTime = isMatchChampion ? 10 : 6;
    let elapsed = 0;

    const interval = setInterval(() => {
      elapsed += 1;
      if (elapsed >= totalTime) {
        clearInterval(interval);
        if (isMatchChampion) {
          onMatchComplete();
        } else {
          onRoundComplete();
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isMatchChampion, onMatchComplete, onRoundComplete]);

  // Three.js 3D Championship Stage, Grounded Characters, Trophy Arc & Champion Celebration FX
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const players = state.players.slice(0, 6);
    const pCount = Math.max(1, players.length);
    const pSpacing = pCount >= 5 ? 1.24 : pCount >= 4 ? 1.38 : 1.58;
    const winnerIdx = players.findIndex((p) => p.id === winnerPlayerId);

    const initW = Math.max(1, container.clientWidth || window.innerWidth);
    const initH = Math.max(1, container.clientHeight || window.innerHeight);

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1736);

    const vFovDeg = 42;
    const halfTanV = Math.tan(THREE.MathUtils.degToRad(vFovDeg * 0.5));
    const camera = new THREE.PerspectiveCamera(vFovDeg, initW / initH, 0.1, 100);

    const updateCameraFraming = (w: number, h: number) => {
      const safeW = Math.max(1, w);
      const safeH = Math.max(1, h);
      const aspect = safeW / safeH;
      camera.aspect = aspect;

      const lateralMarginScale = aspect >= 1.25 ? 0.74 : 0.88;
      const neededHalfWidth = ((pCount - 1) * pSpacing) * 0.5 + 1.05;
      const distV = 1.48 / halfTanV;
      const distH = neededHalfWidth / (halfTanV * aspect * lateralMarginScale);
      const camDist = Math.max(4.35, distV, distH);

      camera.position.set(0, 0.98 + (camDist - 4.35) * 0.14, camDist);
      camera.lookAt(0, 0.36, 0.05);
      camera.updateProjectionMatrix();
    };

    updateCameraFraming(initW, initH);

    const prefs = readViewerGraphicsPrefs(state.settings);

    // 2. Renderer (strictly confined to dedicated container below mural)
    const renderer = new THREE.WebGLRenderer({
      alpha: false,
      stencil: false,
      antialias: shouldUseUiViewerAntialias(prefs),
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(getUiViewerDpr(prefs, 1.35));
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    // 3. Sophisticated Championship Stadium Stage & Lighting
    const stage = buildVictoryStage(scene, pCount, pSpacing, winnerIdx);

    // 4. Spawn Grounded Protagonist Characters (feet firmly resting on each podium pad top)
    const charRigs: CharacterRigRefs[] = [];
    const charScale = pCount >= 6 ? 1.0 : pCount >= 5 ? 1.06 : 1.15;

    players.forEach((p, idx) => {
      const charDef = CHARACTERS[p.character];
      const mesh = createBombermanMesh(charDef);
      mesh.scale.setScalar(charScale);

      const isWinner = idx === winnerIdx;
      const posX = (idx - (pCount - 1) / 2) * pSpacing;
      const baseY = isWinner ? stage.winnerPadTopY : stage.padTopY;
      const posZ = isWinner ? 0.18 : 0.12;

      mesh.position.set(posX, baseY, posZ);
      mesh.rotation.set(0, 0, 0);
      scene.add(mesh);

      setRobotVisorExpression(mesh, isWinner ? 'victory' : 'crying');

      const head = mesh.getObjectByName('head') || null;
      const torso = mesh.getObjectByName('torso') || null;
      const leftArm = mesh.getObjectByName('leftArm') || null;
      const rightArm = mesh.getObjectByName('rightArm') || null;

      if (!isWinner) {
        if (head) head.rotation.x = 0.34;
        if (leftArm) {
          leftArm.rotation.set(-Math.PI * 0.44, 0.34, 0);
        }
        if (rightArm) {
          rightArm.rotation.set(-Math.PI * 0.44, -0.34, 0);
        }
      }

      charRigs.push({
        mesh,
        head,
        torso,
        leftArm,
        rightArm,
        shadowDisc: stage.shadowDiscs[idx] || null,
      });
    });

    // 5. 3D Golden Trophy & Smooth Arc into Triumph Crest Pedestal
    const hasWinner = winnerIdx >= 0;
    const winnerX = hasWinner ? (winnerIdx - (pCount - 1) / 2) * pSpacing : 0;

    const trophyMesh = createGoldenTrophyMesh(0.84);
    scene.add(trophyMesh);

    const startX = winnerX + 0.34;
    const startY = stage.winnerPadTopY + 0.78;
    const startZ = 0.34;
    const targetPos = stage.trophyTargetPos;

    if (hasWinner) {
      trophyMesh.position.set(startX, startY, startZ);
    } else {
      trophyMesh.position.copy(targetPos);
    }

    // 6. Confetti & Fireworks for Match Champion (within stage sky)
    const confettiParticles: Array<{
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      rotSpeed: THREE.Vector3;
      swayPhase: number;
    }> = [];
    const fireworkBursts: Array<{
      particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }>;
    }> = [];

    let confettiGeom: THREE.PlaneGeometry | null = null;
    const confettiMaterials = new Map<number, THREE.MeshBasicMaterial>();
    if (isMatchChampion) {
      const confettiColors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xec4899, 0xa855f7];
      confettiGeom = new THREE.PlaneGeometry(0.085, 0.14);
      confettiColors.forEach((col) => {
        confettiMaterials.set(col, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
      });

      const spanX = Math.max(6.5, pCount * pSpacing + 2.0);
      for (let c = 0; c < 72; c++) {
        const col = confettiColors[c % confettiColors.length];
        const mat = confettiMaterials.get(col)!;
        const cMesh = new THREE.Mesh(confettiGeom, mat);
        cMesh.position.set(
          (Math.random() - 0.5) * spanX,
          1.4 + Math.random() * 2.8,
          -1.6 + Math.random() * 3.0
        );
        scene.add(cMesh);
        confettiParticles.push({
          mesh: cMesh,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 0.45,
            -0.65 - Math.random() * 0.85,
            (Math.random() - 0.5) * 0.35
          ),
          rotSpeed: new THREE.Vector3(
            1.4 + Math.random() * 2.2,
            1.4 + Math.random() * 2.2,
            1.0 + Math.random() * 1.8
          ),
          swayPhase: Math.random() * Math.PI * 2,
        });
      }
    }

    const fireworkGeom = new THREE.SphereGeometry(1, 8, 8);
    const fireworkMaterials = new Map<number, THREE.MeshBasicMaterial>();
    const spawnFirework = (x: number, y: number, color: number) => {
      const burstCount = 22;
      const burstList: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
      let fMat = fireworkMaterials.get(color);
      if (!fMat) {
        fMat = new THREE.MeshBasicMaterial({ color });
        fireworkMaterials.set(color, fMat);
      }

      for (let p = 0; p < burstCount; p++) {
        const fMesh = new THREE.Mesh(fireworkGeom, fMat);
        fMesh.scale.setScalar(0.048);
        fMesh.position.set(x, y, -3.1);
        scene.add(fMesh);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const speed = 1.8 + Math.random() * 1.25;
        const vel = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          Math.cos(phi) * speed * 0.5
        );
        burstList.push({ mesh: fMesh, vel, life: 1.0 });
      }
      fireworkBursts.push({ particles: burstList });
      gameAudioEvents.playExplosion();
    };

    let fireworkTimer = 0;
    let hasPlayedChime = false;

    const renderFrame = (dt: number, elapsed: number) => {
      stage.update(dt, elapsed);

      // A. Smooth, Zero-Tremble Character Animations
      for (let idx = 0; idx < charRigs.length; idx++) {
        const rig = charRigs[idx];
        if (idx === winnerIdx) {
          // Smooth raised-cosine celebration hop (zero derivative discontinuity at floor contact)
          const hopPhase = elapsed * 3.1;
          const hopT = 0.5 - 0.5 * Math.cos(hopPhase);
          rig.mesh.position.y = stage.winnerPadTopY + hopT * 0.28;

          if (rig.leftArm && rig.rightArm) {
            const cheerWave = Math.sin(elapsed * 2.2);
            rig.leftArm.rotation.x = -Math.PI * 0.82 + cheerWave * 0.09;
            rig.leftArm.rotation.z = -0.26 + cheerWave * 0.08;
            rig.rightArm.rotation.x = -Math.PI * 0.82 + cheerWave * 0.09;
            rig.rightArm.rotation.z = 0.26 - cheerWave * 0.08;
          }

          if (rig.head) {
            rig.head.rotation.y = Math.sin(elapsed * 1.35) * 0.09;
            rig.head.rotation.x = -0.04 + Math.cos(hopPhase) * 0.03;
          }

          if (rig.shadowDisc) {
            rig.shadowDisc.scale.setScalar(1.0 - hopT * 0.26);
            (rig.shadowDisc.material as THREE.MeshBasicMaterial).opacity = 0.85 - hopT * 0.34;
          }
        } else {
          // Losers stay firmly grounded in low-power robotic standby (zero organic breathing)
          rig.mesh.position.y = stage.padTopY;
          rig.mesh.rotation.set(0, 0, 0);

          if (rig.torso) {
            rig.torso.scale.set(1, 1, 1);
          }
          if (rig.head) {
            const twitchPhase = (elapsed + idx * 1.37) % 3.6;
            const servoTwitch = twitchPhase < 0.18 ? Math.sin((twitchPhase / 0.18) * Math.PI * 2) * 0.045 : 0;
            rig.head.rotation.x = 0.34 + Math.abs(servoTwitch) * 0.35;
            rig.head.rotation.y = servoTwitch;
          }
        }
      }

      // B. 3D Trophy Smooth Arc into Championship Crest Pedestal
      const tossStartDelay = 0.35;
      const tossDuration = 1.55;
      const tossTime = elapsed - tossStartDelay;

      if (hasWinner && tossTime > 0 && tossTime <= tossDuration) {
        const t = tossTime / tossDuration;
        // Smoothstep horizontal/depth easing paired with parabolic arc
        const easeT = t * t * (3 - 2 * t);
        const currentX = THREE.MathUtils.lerp(startX, targetPos.x, easeT);
        const currentZ = THREE.MathUtils.lerp(startZ, targetPos.z, easeT);
        const linearY = THREE.MathUtils.lerp(startY, targetPos.y, t);
        const arcY = linearY + Math.sin(t * Math.PI) * 1.05;

        trophyMesh.position.set(currentX, arcY, currentZ);
        trophyMesh.rotation.y = t * Math.PI * 4.0;
        trophyMesh.rotation.x = Math.sin(t * Math.PI) * 0.32;
      } else if (!hasWinner || tossTime > tossDuration) {
        trophyMesh.position.set(
          targetPos.x,
          targetPos.y + Math.sin(elapsed * 1.8) * 0.032,
          targetPos.z
        );
        trophyMesh.rotation.set(0, elapsed * 1.25, 0);

        if (!hasPlayedChime) {
          hasPlayedChime = true;
          setTrophyLanded(true);
          if (hasWinner) {
            gameAudioEvents.playItemPickup();
          }
        }
      }

      // C. Confetti
      for (let i = 0; i < confettiParticles.length; i++) {
        const c = confettiParticles[i];
        c.mesh.position.x += (c.vel.x + Math.sin(elapsed * 1.6 + c.swayPhase) * 0.25) * dt;
        c.mesh.position.y += c.vel.y * dt;
        c.mesh.position.z += c.vel.z * dt;
        c.mesh.rotation.x += c.rotSpeed.x * dt;
        c.mesh.rotation.y += c.rotSpeed.y * dt;
        if (c.mesh.position.y < -1.1) {
          c.mesh.position.y = 3.2 + Math.random() * 1.2;
        }
      }

      // D. Fireworks
      if (isMatchChampion) {
        fireworkTimer += dt;
        if (fireworkTimer > 1.35) {
          fireworkTimer = 0;
          const fwColors = [0xf59e0b, 0xef4444, 0x3b82f6, 0x10b981, 0xfde047];
          const col = fwColors[Math.floor(Math.random() * fwColors.length)];
          spawnFirework((Math.random() - 0.5) * 5.2, 1.8 + Math.random() * 1.2, col);
        }

        for (let b = fireworkBursts.length - 1; b >= 0; b--) {
          const burst = fireworkBursts[b];
          let allDead = true;
          burst.particles.forEach((p) => {
            p.life -= 1.15 * dt;
            if (p.life > 0) {
              allDead = false;
              p.vel.y -= 2.2 * dt;
              p.mesh.position.addScaledVector(p.vel, dt);
              p.mesh.scale.setScalar(Math.max(0.01, p.life * 0.048));
            } else {
              p.mesh.visible = false;
            }
          });
          if (allDead) {
            burst.particles.forEach((p) => scene.remove(p.mesh));
            fireworkBursts.splice(b, 1);
          }
        }
      }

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
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.35));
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
      screenGroup: ['round_victory', 'battle_champion'],
      pauseOnModal: true,
      onFrame: renderFrame,
    });

    return () => {
      renderLoop.stop();
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      domElement.removeEventListener('webglcontextlost', handleContextLost);
      domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      stage.dispose();
      disposeObjectSafely(scene);
      confettiGeom?.dispose();
      confettiMaterials.forEach((m) => m.dispose());
      fireworkMaterials.forEach((m) => m.dispose());
      fireworkGeom.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(domElement)) {
        container.removeChild(domElement);
      }
    };
  }, [state.players, state.settings, winnerPlayerId, isMatchChampion]);

  return (
    <div
      className="relative w-full h-[100dvh] overflow-hidden select-none text-white"
      style={{
        background: 'linear-gradient(180deg, #070F24 0%, #0B1736 32%, #112554 100%)',
      }}
    >
      {/* Full-Viewport 3D Championship Stage */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full z-0" />

      {webglLost && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0B1736]/90">
          <Trophy className="w-16 h-16 text-[#FACC15]" />
        </div>
      )}

      {/* Top-Left Corner: Compact Scoreboard Strip */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 w-[195px] sm:w-[245px]">
        <div className="bg-[#071128]/82 border border-[#3B82F6]/45 shadow-[0_6px_18px_rgba(2,6,23,0.68)] rounded-xl p-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-ui font-black tracking-wide pb-1 border-b border-white/15">
            <span className="text-[#F8FAFC] uppercase">
              {isPt ? 'PLACAR' : 'SCORE'}
            </span>
            <span className="text-[#FACC15] tabular-nums">
              {isPt ? `META ${totalRoundsToWin}` : `GOAL ${totalRoundsToWin}`}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {displayedPlayers.map((player) => {
              const char = CHARACTERS[player.character];
              const isRoundWinner = player.id === winnerPlayerId;
              const winsCount = player.wins;

              return (
                <div
                  key={player.id}
                  className={`flex items-center justify-between px-1.5 py-0.5 rounded-lg border transition-colors ${
                    isRoundWinner
                      ? 'bg-gradient-to-r from-[#FEF08A] to-[#FACC15] border-[#FEF9C3] text-[#0A1D3B]'
                      : 'bg-[#152B5C]/80 border-[#3B82F6]/25 text-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div
                      className="w-4 h-4 shrink-0 rounded border border-[#0F2B5B] flex items-center justify-center font-ui font-black text-[8px] text-[#0A1D3B]"
                      style={{ backgroundColor: char.bodyColor }}
                    >
                      {player.id}
                    </div>
                    <span
                      className={`font-ui font-black text-[10px] truncate ${
                        isRoundWinner ? 'text-[#0A1D3B]' : 'text-slate-100'
                      }`}
                    >
                      {char.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0 ml-1">
                    {Array.from({ length: totalRoundsToWin }).map((_, slotIdx) => {
                      const hasTrophy = slotIdx < winsCount;
                      const isNewestTrophy = isRoundWinner && slotIdx === winsCount - 1 && trophyLanded;

                      return (
                        <div
                          key={slotIdx}
                          className={`w-3.5 h-3.5 rounded flex items-center justify-center border transition-transform duration-300 ${
                            hasTrophy
                              ? 'bg-[#FACC15] border-[#0F2B5B] text-[#0A1D3B]'
                              : isRoundWinner
                              ? 'bg-[#FEF9C3]/70 border-[#CA8A04]/50 text-[#A16207]'
                              : 'bg-[#0B1736]/75 border-white/15 text-slate-500'
                          } ${isNewestTrophy ? 'scale-125 ring-1 ring-[#FEF08A]' : ''}`}
                        >
                          <Trophy className={`w-2 h-2 ${hasTrophy ? 'fill-current' : ''}`} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top-Right Corner: Compact Winner Callout */}
      <div className="pointer-events-none absolute top-2.5 right-2.5 sm:top-4 sm:right-4 z-20 max-w-[180px] sm:max-w-[230px]">
        <div className="px-2.5 py-1.5 rounded-xl bg-[#071128]/82 border border-[#FACC15]/50 shadow-[0_6px_18px_rgba(2,6,23,0.65)] text-right">
          <div className="font-ui font-black text-[9px] sm:text-[10px] uppercase tracking-wider text-[#FACC15]">
            {isMatchChampion
              ? isPt
                ? 'CAMPEÃO DA ARENA'
                : 'ARENA CHAMPION'
              : isPt
              ? 'VENCEDOR DA RODADA'
              : 'ROUND WINNER'}
          </div>
          <div className="font-ui font-black text-xs sm:text-sm text-white truncate">
            {winnerPlayer
              ? `${CHARACTERS[winnerPlayer.character].name} #${winnerPlayer.id}`
              : isPt
              ? 'Empate'
              : 'Draw'}
          </div>
        </div>
      </div>
    </div>
  );
};
