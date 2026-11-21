/**
 * MechaBombers - Victory Screen
 * Clean victory screen with scoreboard mural at top, 3D characters below,
 * crying losers with hands over eyes & sniff breathing, winner jumping with feet on floor,
 * and trophy toss animation into mural. Zero extra info / text / buttons.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameState } from '../game/logic';
import { CHARACTERS } from '../game/constants';
import { sound } from '../audio/soundEngine';
import { Trophy } from 'lucide-react';
import { createBombermanMesh, setRobotVisorExpression } from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { createGoldenTrophyMesh } from '../graphics/trophyModel';

interface VictoryScreenProps {
  state: GameState;
  winnerPlayerId: number | null;
  isMatchChampion: boolean;
  onRoundComplete: () => void;
  onMatchComplete: () => void;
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

  // Three.js 3D Scene for Characters, Crying Losers, Cheering Winner, Arc Trophy & Fireworks
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x93c5fd);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 1.2, 7.8);
    camera.lookAt(0, -0.3, 0);

    // 2. Renderer
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.45);
    scene.add(ambientLight);

    const spotLight = new THREE.SpotLight(0xfff7ed, 2.2);
    spotLight.position.set(0, 8, 4);
    spotLight.angle = 0.55;
    spotLight.penumbra = 0.5;
    scene.add(spotLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.9);
    rimLight.position.set(-5, 4, -4);
    scene.add(rimLight);

    // Stage Platform (positioned lower so characters are below mural)
    const stageMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.25,
      roughness: 0.35,
    });
    const stage = new THREE.Mesh(
      new THREE.CylinderGeometry(5.2, 5.5, 0.35, 48),
      stageMat
    );
    stage.position.set(0, -0.75, 0);
    scene.add(stage);

    // 4. Spawn Players
    const displayedPlayers = state.players.slice(0, 6);
    const pCount = Math.max(1, displayedPlayers.length);
    const pSpacing = pCount >= 6 ? 1.35 : 1.55;
    const playerMeshes: THREE.Group[] = [];

    displayedPlayers.forEach((p, idx) => {
      const charDef = CHARACTERS[p.character];
      const mesh = createBombermanMesh(charDef);
      mesh.scale.setScalar(pCount >= 6 ? 1.0 : 1.08);

      const posX = (idx - (pCount - 1) / 2) * pSpacing;
      mesh.position.set(posX, -0.4, 0);
      mesh.rotation.y = 0;
      scene.add(mesh);
      playerMeshes.push(mesh);

      const isWinner = p.id === winnerPlayerId;
      setRobotVisorExpression(mesh, isWinner ? 'victory' : 'crying');

      if (!isWinner) {
        const head = mesh.getObjectByName('head');
        if (head) head.rotation.x = 0.35;
        const leftArm = mesh.getObjectByName('leftArm');
        const rightArm = mesh.getObjectByName('rightArm');
        if (leftArm) {
          leftArm.rotation.x = -Math.PI * 0.45;
          leftArm.rotation.y = 0.35;
        }
        if (rightArm) {
          rightArm.rotation.x = -Math.PI * 0.45;
          rightArm.rotation.y = -0.35;
        }
      }
    });

    // 5. Golden Trophy & Throw Animation
    const winnerIdx = displayedPlayers.findIndex((p) => p.id === winnerPlayerId);
    const winnerX = winnerIdx >= 0 ? (winnerIdx - (pCount - 1) / 2) * pSpacing : 0;

    const trophyMesh = createGoldenTrophyMesh(0.8);
    scene.add(trophyMesh);
    trophyMesh.position.set(winnerX + 0.3, 0.2, 0.3);

    const targetMuralY = 3.2 - (winnerIdx >= 0 ? winnerIdx : 0) * 0.4;
    const targetMuralX = 0;
    const targetMuralZ = -0.5;

    const startX = winnerX + 0.3;
    const startY = 0.2;
    const startZ = 0.3;

    // 6. Confetti & Fireworks for Champion
    const confettiParticles: Array<{
      mesh: THREE.Mesh;
      vel: THREE.Vector3;
      rotSpeed: THREE.Vector3;
    }> = [];
    const fireworkBursts: Array<{
      particles: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }>;
      color: number;
    }> = [];

    const confettiMaterials = new Map<number, THREE.MeshBasicMaterial>();
    if (isMatchChampion) {
      const confettiColors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0xec4899, 0xa855f7];
      const planeGeom = new THREE.PlaneGeometry(0.08, 0.14);
      confettiColors.forEach((col) => {
        confettiMaterials.set(col, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
      });

      for (let c = 0; c < 80; c++) {
        const col = confettiColors[c % confettiColors.length];
        const mat = confettiMaterials.get(col)!;
        const cMesh = new THREE.Mesh(planeGeom, mat);
        cMesh.position.set((Math.random() - 0.5) * 8.0, 3.0 + Math.random() * 3.0, (Math.random() - 0.5) * 4.0);
        scene.add(cMesh);
        confettiParticles.push({
          mesh: cMesh,
          vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, -0.8 - Math.random() * 1.2, (Math.random() - 0.5) * 0.8),
          rotSpeed: new THREE.Vector3(Math.random() * 4, Math.random() * 4, Math.random() * 4),
        });
      }
    }

    const fireworkGeom = new THREE.SphereGeometry(1, 8, 8);
    const fireworkMaterials = new Map<number, THREE.MeshBasicMaterial>();
    const spawnFirework = (x: number, y: number, color: number) => {
      const pCount = 24;
      const burstList: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number }> = [];
      let fMat = fireworkMaterials.get(color);
      if (!fMat) {
        fMat = new THREE.MeshBasicMaterial({ color });
        fireworkMaterials.set(color, fMat);
      }

      for (let p = 0; p < pCount; p++) {
        const fMesh = new THREE.Mesh(fireworkGeom, fMat);
        fMesh.scale.setScalar(0.05);
        fMesh.position.set(x, y, -2.5);
        scene.add(fMesh);
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        const speed = 2.0 + Math.random() * 1.5;
        const vel = new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.sin(phi) * Math.sin(theta) * speed,
          Math.cos(phi) * speed
        );
        burstList.push({ mesh: fMesh, vel, life: 1.0 });
      }
      fireworkBursts.push({ particles: burstList, color });
      sound.playExplosion();
    };

    const winnerLeftArm = winnerIdx >= 0 ? playerMeshes[winnerIdx]?.getObjectByName('leftArm') || null : null;
    const winnerRightArm = winnerIdx >= 0 ? playerMeshes[winnerIdx]?.getObjectByName('rightArm') || null : null;

    let animId: number;
    let clock = new THREE.Clock();
    let fireworkTimer = 0;
    let hasPlayedChime = false;

    const animate = () => {
      const elapsed = clock.getElapsedTime();

      // A. Winner Cheering Jump (feet stay at >= -0.4 base)
      if (winnerIdx >= 0 && playerMeshes[winnerIdx]) {
        const winnerMesh = playerMeshes[winnerIdx];
        const jumpBounce = -0.4 + Math.abs(Math.sin(elapsed * 6.5)) * 0.42;
        winnerMesh.position.y = jumpBounce;

        if (winnerLeftArm && winnerRightArm) {
          winnerLeftArm.rotation.x = -Math.PI * 0.85;
          winnerLeftArm.rotation.z = -0.3 + Math.sin(elapsed * 8) * 0.15;
          winnerRightArm.rotation.x = -Math.PI * 0.85;
          winnerRightArm.rotation.z = 0.3 - Math.sin(elapsed * 8) * 0.15;
        }
      }

      // B. Losers Crying & Smooth Breathing (Hands over eyes, calm breathing rhythm, zero sideways trembling)
      playerMeshes.forEach((mesh, idx) => {
        if (idx !== winnerIdx) {
          const breath = Math.sin(elapsed * 5.0 + idx * 0.8) * 0.025;
          mesh.position.y = -0.4 + Math.max(0, breath);
          mesh.rotation.z = 0;
        }
      });

      // C. Trophy Arc Throw into Mural
      const tossStartDelay = 0.4;
      const tossDuration = 1.6;
      const tossTime = elapsed - tossStartDelay;

      if (tossTime > 0 && tossTime <= tossDuration) {
        const t = tossTime / tossDuration;
        const currentX = THREE.MathUtils.lerp(startX, targetMuralX, t);
        const currentZ = THREE.MathUtils.lerp(startZ, targetMuralZ, t);
        const linearY = THREE.MathUtils.lerp(startY, targetMuralY, t);
        const arcY = linearY + Math.sin(t * Math.PI) * 2.0;

        trophyMesh.position.set(currentX, arcY, currentZ);
        trophyMesh.rotation.y += 0.14;
        trophyMesh.rotation.x += 0.08;
      } else if (tossTime > tossDuration) {
        trophyMesh.position.set(targetMuralX, targetMuralY, targetMuralZ);
        trophyMesh.rotation.set(0, elapsed * 1.5, 0);

        if (!hasPlayedChime) {
          hasPlayedChime = true;
          setTrophyLanded(true);
          sound.playItemPickup();
        }
      }

      // D. Confetti
      confettiParticles.forEach((c) => {
        c.mesh.position.addScaledVector(c.vel, 0.02);
        c.mesh.rotation.x += c.rotSpeed.x * 0.02;
        c.mesh.rotation.y += c.rotSpeed.y * 0.02;
        if (c.mesh.position.y < -1.5) {
          c.mesh.position.y = 5.0 + Math.random() * 2;
        }
      });

      // E. Fireworks
      if (isMatchChampion) {
        fireworkTimer += 0.016;
        if (fireworkTimer > 1.3) {
          fireworkTimer = 0;
          const fwColors = [0xf59e0b, 0xef4444, 0x3b82f6, 0x10b981, 0xec4899];
          const col = fwColors[Math.floor(Math.random() * fwColors.length)];
          spawnFirework((Math.random() - 0.5) * 5, 2.0 + Math.random() * 2.0, col);
        }

        for (let b = fireworkBursts.length - 1; b >= 0; b--) {
          const burst = fireworkBursts[b];
          let allDead = true;
          burst.particles.forEach((p) => {
            p.life -= 0.02;
            if (p.life > 0) {
              allDead = false;
              p.vel.y -= 0.04;
              p.mesh.position.addScaledVector(p.vel, 0.016);
              p.mesh.scale.setScalar(Math.max(0.01, p.life * 0.05));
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

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      disposeObjectSafely(scene);
      confettiMaterials.forEach((m) => m.dispose());
      fireworkMaterials.forEach((m) => m.dispose());
      fireworkGeom.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [state.players, winnerPlayerId, isMatchChampion]);

  return (
    <div className="relative w-full h-[100dvh] flex flex-col justify-start p-2 sm:p-4 select-none overflow-hidden text-[#0A1D3B]">
      {/* 3D WebGL Canvas Layer */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full z-0 block" />

      {/* Top Section: Only the Scoreboard Mural (zero extra info or headers) */}
      <div className="relative z-10 w-full max-w-md mx-auto flex flex-col items-center pt-2">
        <div className="w-full bg-white/90 backdrop-blur-sm border-2 border-[#0F2B5B] shadow-[0_4px_0_#0F2B5B] rounded-2xl p-3 flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-ui font-black text-[#0A1D3B] pb-1.5 border-b-2 border-[#CBD5E1]">
            <span>{isPt ? 'MURAL DE PONTOS' : 'SCOREBOARD MURAL'}</span>
            <span className="text-[#1668F0] tabular-nums">{isPt ? `META: ${totalRoundsToWin} WINS` : `GOAL: ${totalRoundsToWin} WINS`}</span>
          </div>

          {state.players.slice(0, 6).map((player) => {
            const char = CHARACTERS[player.character];
            const isRoundWinner = player.id === winnerPlayerId;
            const winsCount = player.wins;

            return (
              <div
                key={player.id}
                className={`flex items-center justify-between px-3 py-1.5 rounded-xl border-2 transition-all ${
                  isRoundWinner
                    ? 'bg-gradient-to-r from-[#FEF08A] to-[#FDE047] border-[#0F2B5B] shadow-[0_2px_0_#0F2B5B]'
                    : 'bg-[#EFF6FF] border-[#93C5FD]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-7 h-7 rounded-lg border-2 border-[#0F2B5B] flex items-center justify-center font-ui font-black text-xs text-[#0A1D3B]"
                    style={{ backgroundColor: char.bodyColor }}
                  >
                    P{player.id}
                  </div>
                  <span className={`font-ui font-black text-sm ${isRoundWinner ? 'text-[#0A1D3B]' : 'text-[#334155]'}`}>
                    {char.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {Array.from({ length: totalRoundsToWin }).map((_, slotIdx) => {
                    const hasTrophy = slotIdx < winsCount;
                    const isNewestTrophy = isRoundWinner && slotIdx === winsCount - 1 && trophyLanded;

                    return (
                      <div
                        key={slotIdx}
                        className={`w-6 h-6 rounded-lg flex items-center justify-center border-2 transition-all ${
                          hasTrophy
                            ? 'bg-[#FACC15] border-[#0F2B5B] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                            : 'bg-[#E2E8F0] border-[#94A3B8] text-[#94A3B8]'
                        } ${isNewestTrophy ? 'scale-125 animate-bounce' : ''}`}
                      >
                        <Trophy className={`w-3.5 h-3.5 ${hasTrophy ? 'text-[#0A1D3B] fill-current' : 'text-[#94A3B8]'}`} />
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
  );
};
