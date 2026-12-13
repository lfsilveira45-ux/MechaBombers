/**
 * MechaBombers - Arena Deathmatch Battle HUD
 * Compact non-intrusive HUD showing Team Blue vs Team Red scores, match clock,
 * per-fighter K/D + respawn countdown timers, Item Rain / Egg announcements,
 * kill feed with Friendly Fire / Self-Kill tracking, and shared touch controls.
 */

import React, { MutableRefObject, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { GameState } from '../game/logic';
import { Direction, InputDevice } from '../game/types';
import { HUDLayoutConfig, SafeViewportRect } from '../game/hudLayout';
import { inputManager } from '../game/inputManager';
import { CameraMode, SceneManager } from '../graphics/sceneManager';
import { CHARACTERS } from '../game/constants';
import { sound } from '../audio/soundEngine';
import { onlineSession } from '../game/online/onlineSession';
import { DefenseCoinTossOverlay } from './DefenseCoinTossOverlay';
import {
  CameraActionWidget,
  ControlsActionWidget,
  ControlsQuickPopover,
  PauseActionWidget,
  SettingsActionWidget,
} from './hud/MatchTopControls';
import { VirtualJoystick } from './hud/VirtualJoystick';
import { ActionButton } from './hud/ActionButton';
import { CloudRain, Egg, Shield, ShieldAlert, Timer, Trophy } from 'lucide-react';

const GamepadMappingModal = lazy(() =>
  import('./GamepadMappingModal').then((m) => ({ default: m.GamepadMappingModal }))
);

interface DeathmatchHudProps {
  state: GameState;
  sceneManagerRef?: MutableRefObject<SceneManager | null>;
  hudLayout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  onUpdateHudLayout: (nextLayout: HUDLayoutConfig) => void;
  onPauseToggle: (paused: boolean) => void;
  isPaused: boolean;
  onRestartMatch: () => void;
  onReturnToTitle: () => void;
  showGamepad: boolean;
  onToggleGamepad: () => void;
  cameraMode: CameraMode;
  canCycleCamera: boolean;
  onCycleCamera: () => void;
  playerDevices?: Record<number, InputDevice>;
  onUpdatePlayerDevice?: (playerId: number, device: InputDevice) => void;
  onOpenSettings?: () => void;
  onTriggerDefenseCoinToss?: () => void;
}

export const DeathmatchHud: React.FC<DeathmatchHudProps> = React.memo(({
  state,
  sceneManagerRef,
  hudLayout,
  safeRect,
  onUpdateHudLayout,
  onPauseToggle,
  isPaused,
  onRestartMatch,
  onReturnToTitle,
  showGamepad,
  onToggleGamepad,
  cameraMode,
  canCycleCamera,
  onCycleCamera,
  playerDevices,
  onUpdatePlayerDevice,
  onOpenSettings,
  onTriggerDefenseCoinToss,
}) => {
  const isPt = state.settings.language === 'pt';
  const dm = state.deathmatch;
  const [showControlsMenu, setShowControlsMenu] = useState(false);
  const [showGamepadMapping, setShowGamepadMapping] = useState(false);
  const [cameraToast, setCameraToast] = useState<CameraMode | null>(null);
  const prevCameraModeRef = useRef<CameraMode>(cameraMode);

  useEffect(() => {
    if (prevCameraModeRef.current === cameraMode) return;
    prevCameraModeRef.current = cameraMode;
    setCameraToast(cameraMode);
    const timer = window.setTimeout(() => setCameraToast(null), 1700);
    return () => window.clearTimeout(timer);
  }, [cameraMode]);

  const isOnline = onlineSession.isOnlineMatch();
  const activeHumanPlayer =
    state.players.find((p) => !p.isAi && (!isOnline || onlineSession.isLocalPlayer(p.id))) ||
    state.players[0] ||
    null;

  const handleAnalogChange = useCallback(
    (dir: Direction, normX: number, normY: number, magnitude: number) => {
      inputManager.setTouchAnalog(dir, normX, normY, magnitude);
    },
    []
  );
  const handleBombDown = useCallback(() => inputManager.setTouchBomb(true), []);
  const handleBombUp = useCallback(() => inputManager.setTouchBomb(false), []);
  const handleGloveDown = useCallback(() => inputManager.setTouchGlove(true), []);
  const handleGloveUp = useCallback(() => inputManager.setTouchGlove(false), []);
  const handlePunchDown = useCallback(() => inputManager.triggerTouchPunch(), []);
  const handleSpecialDown = useCallback(() => inputManager.triggerTouchSpecial(), []);
  const handleMountAbilityDown = useCallback(() => inputManager.triggerTouchMountAbility(), []);

  const blueTowerHudRef = useRef<HTMLDivElement | null>(null);
  const redTowerHudRef = useRef<HTMLDivElement | null>(null);

  const defenseState = dm?.modeVariant === 'defense' ? dm.defense : undefined;
  const blueTowerX = defenseState?.towers.blue.x ?? 2.5;
  const blueTowerY = defenseState?.towers.blue.y ?? 7;
  const redTowerX = defenseState?.towers.red.x ?? 26.5;
  const redTowerY = defenseState?.towers.red.y ?? 7;
  const hasDefense = Boolean(defenseState);

  useEffect(() => {
    if (!hasDefense || !sceneManagerRef) return;
    let rafId = 0;

    const updateBarPos = (el: HTMLDivElement | null, wx: number, wz: number) => {
      if (!el || !sceneManagerRef.current) return;
      const proj = sceneManagerRef.current.projectWorldPoint(wx, 3.05, wz);
      if (!proj.visible) {
        el.style.display = 'none';
        return;
      }
      el.style.display = 'block';
      el.style.transform = `translate3d(${proj.x.toFixed(1)}px, ${proj.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
    };

    const tick = () => {
      updateBarPos(blueTowerHudRef.current, blueTowerX, blueTowerY);
      updateBarPos(redTowerHudRef.current, redTowerX, redTowerY);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasDefense, sceneManagerRef, blueTowerX, blueTowerY, redTowerX, redTowerY]);

  if (!dm) return null;

  const isDefense = dm.modeVariant === 'defense' && Boolean(dm.defense);
  const defense = dm.defense;
  const canTriggerCoin = !isOnline || onlineSession.isHost();

  const formatTime = (sec: number) => {
    const safeSec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(safeSec / 60);
    const s = safeSec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isLowTime = !isDefense && state.timeRemaining <= 15;
  const bluePlayers = state.players.filter((p) => p.team === 'blue');
  const redPlayers = state.players.filter((p) => p.team === 'red');

  const p = activeHumanPlayer;
  const bombAvailable = p ? p.isAlive && p.stunTimer <= 0 && !p.heldBomb && p.activeBombs < p.maxBombs : true;
  const gloveVisible = Boolean(p?.hasThrow || p?.heldBomb);
  const punchVisible = Boolean(p?.hasPunch);
  const mountVisible = Boolean(p?.mount);
  const specialCooldownRemaining = p ? p.specialCooldown || 0 : 0;
  const specialCooldownMax = p ? p.specialMaxCooldown || 12 : 12;
  const mountCooldownRemaining = p ? p.mountCooldown || 0 : 0;
  const mountCooldownMax = p ? p.mountMaxCooldown || 30 : 30;

  const activeKillFeed = dm.killFeed
    .filter((evt) => {
      const age = dm.elapsedSec - evt.timestamp;
      return age >= 0 && age < 3.0;
    })
    .slice(0, 5);

  const getPlayerShortName = (id: number | null) => {
    if (id === null) return isPt ? 'Cenário' : 'Hazard';
    const pl = state.players.find((item) => item.id === id);
    if (!pl) return `P${id}`;
    const cName = CHARACTERS[pl.character]?.name || `P${id}`;
    return `${cName.slice(0, 6)}#${pl.id}`;
  };

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-20">
      {/* Top Scoreboard & Match Controls Bar */}
      <div
        className="absolute left-2 right-2 flex items-start justify-between gap-2"
        style={{ top: `${Math.max(8, safeRect.top + 6)}px` }}
      >
        {/* Left Team Blue Roster Strip */}
        <div className="hidden sm:flex flex-col gap-1 max-w-[240px]">
          {bluePlayers.map((pl) => {
            const stats = dm.playerStats[pl.id];
            const isRespawning = !pl.isAlive && (pl.respawnTimer ?? 0) > 0;
            return (
              <div
                key={pl.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border text-[11px] text-white transition-opacity ${
                  isRespawning
                    ? 'bg-[#071633]/75 border-[#FACC15]/75'
                    : 'bg-[#071633]/88 border-[#3B82F6]/80'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`font-ui font-bold truncate ${isRespawning ? 'text-slate-300' : 'text-white'}`}>
                    {CHARACTERS[pl.character]?.name || pl.character} #{pl.id}
                  </span>
                  {isRespawning && (
                    <span className="font-accent font-black text-[11px] text-[#FACC15] tabular-nums shrink-0">
                      {(pl.respawnTimer || 0).toFixed(1)}s
                    </span>
                  )}
                </div>
                <span className="font-accent font-bold tabular-nums shrink-0 text-[#93C5FD]">
                  {stats?.kills ?? 0}K/{stats?.deaths ?? 0}D
                </span>
              </div>
            );
          })}
        </div>

        {/* Center Team Scoreboard + Clock */}
        <div className="mx-auto flex flex-col items-center gap-1">
          <div className="flex items-center bg-[#07132c]/92 border-2 border-[#38BDF8]/80 rounded-2xl overflow-hidden shadow-[0_6px_22px_rgba(2,6,23,0.55)]">
            {/* Blue Score / Tower HP */}
            <div className="flex items-center gap-2 px-3 sm:px-4 py-1.5 bg-[#1D4ED8]/85 border-r border-[#38BDF8]/40">
              <span className="font-ui font-black text-[10px] sm:text-xs uppercase text-[#DBEAFE]">
                {isPt ? 'AZUL' : 'BLUE'}
              </span>
              {isDefense && defense ? (
                <div className="flex items-baseline gap-1">
                  <span className="font-accent font-black text-lg sm:text-2xl text-white tabular-nums leading-none">
                    {Math.ceil(defense.towers.blue.hp)}
                  </span>
                  <span className="font-ui font-bold text-[9px] text-[#BFDBFE]">HP</span>
                </div>
              ) : (
                <span className="font-accent font-black text-lg sm:text-2xl text-white tabular-nums leading-none">
                  {dm.teamScores.blue}
                </span>
              )}
            </div>

            {/* Match Clock (Classic Deathmatch) or Mode Emblem (Defensive Mode - No Clock) */}
            <div className="px-3 sm:px-5 py-1 flex flex-col items-center justify-center min-w-[92px]">
              {isDefense ? (
                <>
                  <span className="font-ui font-black text-[10px] sm:text-xs uppercase tracking-widest text-[#7DD3FC] flex items-center gap-1">
                    <Shield className="w-3 h-3 text-[#38BDF8]" />
                    <span>{isPt ? 'DEFENSIVO' : 'DEFENSIVE'}</span>
                  </span>
                  <span className="font-ui font-bold text-[9px] uppercase tracking-wide text-[#FACC15]">
                    {isPt ? 'ATÉ DESTRUIR' : 'DESTROY TOWER'}
                  </span>
                </>
              ) : (
                <>
                  <span className="font-ui font-bold text-[9px] uppercase tracking-widest text-[#7DD3FC]">
                    DEATHMATCH
                  </span>
                  <span
                    className={`font-accent font-black text-base sm:text-xl tabular-nums leading-tight ${
                      isLowTime ? 'text-[#F87171]' : 'text-white'
                    }`}
                  >
                    {formatTime(state.timeRemaining)}
                  </span>
                </>
              )}
            </div>

            {/* Red Score / Tower HP */}
            <div className="flex items-center gap-2 px-3 sm:px-4 py-1.5 bg-[#B91C1C]/85 border-l border-[#38BDF8]/40">
              {isDefense && defense ? (
                <div className="flex items-baseline gap-1">
                  <span className="font-accent font-black text-lg sm:text-2xl text-white tabular-nums leading-none">
                    {Math.ceil(defense.towers.red.hp)}
                  </span>
                  <span className="font-ui font-bold text-[9px] text-[#FECACA]">HP</span>
                </div>
              ) : (
                <span className="font-accent font-black text-lg sm:text-2xl text-white tabular-nums leading-none">
                  {dm.teamScores.red}
                </span>
              )}
              <span className="font-ui font-black text-[10px] sm:text-xs uppercase text-[#FEE2E2]">
                {isPt ? 'VERM' : 'RED'}
              </span>
            </div>
          </div>

          {/* Defense Mode Shield Window Strip */}
          {isDefense && defense && defense.coinToss.phase === 'done' && !defense.destroyedTowerTeam && (
            <div
              className={`px-3 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-ui font-black uppercase flex items-center gap-1.5 shadow-md ${
                defense.activeOpenTeam === 'blue'
                  ? 'bg-[#1E3A8A]/92 border-[#60A5FA] text-[#DBEAFE]'
                  : defense.activeOpenTeam === 'red'
                  ? 'bg-[#7F1D1D]/92 border-[#F87171] text-[#FEE2E2]'
                  : 'bg-[#07132c]/88 border-[#FACC15]/55 text-[#FEF08A]'
              }`}
            >
              {defense.activeOpenTeam ? (
                <>
                  <ShieldAlert className="w-3 h-3 text-[#FACC15] shrink-0" />
                  <span className="tabular-nums">
                    {defense.activeOpenTeam === 'blue'
                      ? isPt
                        ? `TORRE AZUL VULNERÁVEL: ${Math.ceil(defense.openWindowRemaining)}s`
                        : `BLUE TOWER OPEN: ${Math.ceil(defense.openWindowRemaining)}s`
                      : isPt
                      ? `TORRE VERMELHA VULNERÁVEL: ${Math.ceil(defense.openWindowRemaining)}s`
                      : `RED TOWER OPEN: ${Math.ceil(defense.openWindowRemaining)}s`}
                  </span>
                </>
              ) : (
                <>
                  <Shield className="w-3 h-3 text-[#38BDF8] shrink-0" />
                  <span className="tabular-nums">
                    {defense.nextOpeningTeam === 'blue'
                      ? isPt
                        ? `ESCUDO AZUL ABRE EM ${Math.ceil(defense.nextCycleRemaining)}s`
                        : `BLUE SHIELD OPENS IN ${Math.ceil(defense.nextCycleRemaining)}s`
                      : isPt
                      ? `ESCUDO VERMELHO ABRE EM ${Math.ceil(defense.nextCycleRemaining)}s`
                      : `RED SHIELD OPENS IN ${Math.ceil(defense.nextCycleRemaining)}s`}
                  </span>
                </>
              )}
            </div>
          )}
          {/* Narrow-Screen Compact Team Roster Strips (always shows respawn time next to names) */}
          <div className="sm:hidden grid grid-cols-2 gap-1.5 w-full max-w-[330px]">
            <div className="flex flex-col gap-0.5">
              {bluePlayers.map((pl) => {
                const isRespawning = !pl.isAlive && (pl.respawnTimer ?? 0) > 0;
                return (
                  <div
                    key={pl.id}
                    className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded border text-[10px] text-white ${
                      isRespawning
                        ? 'bg-[#071633]/75 border-[#FACC15]/75'
                        : 'bg-[#071633]/85 border-[#3B82F6]/75'
                    }`}
                  >
                    <span className="font-ui font-bold truncate">
                      {(CHARACTERS[pl.character]?.name || pl.character).slice(0, 6)}#{pl.id}
                    </span>
                    <span className="font-accent font-black tabular-nums shrink-0 text-[#FACC15]">
                      {isRespawning
                        ? `${(pl.respawnTimer || 0).toFixed(1)}s`
                        : `${dm.playerStats[pl.id]?.kills ?? 0}K`}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-col gap-0.5">
              {redPlayers.map((pl) => {
                const isRespawning = !pl.isAlive && (pl.respawnTimer ?? 0) > 0;
                return (
                  <div
                    key={pl.id}
                    className={`flex items-center justify-between gap-1 px-1.5 py-0.5 rounded border text-[10px] text-white ${
                      isRespawning
                        ? 'bg-[#240a12]/75 border-[#FACC15]/75'
                        : 'bg-[#240a12]/85 border-[#EF4444]/75'
                    }`}
                  >
                    <span className="font-ui font-bold truncate">
                      {(CHARACTERS[pl.character]?.name || pl.character).slice(0, 6)}#{pl.id}
                    </span>
                    <span className="font-accent font-black tabular-nums shrink-0 text-[#FACC15]">
                      {isRespawning
                        ? `${(pl.respawnTimer || 0).toFixed(1)}s`
                        : `${dm.playerStats[pl.id]?.kills ?? 0}K`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Red Team Roster + Camera / Controls / Pause, with Kill Feed directly below */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-start gap-2 pointer-events-auto">
            <div className="hidden sm:flex flex-col gap-1 max-w-[240px] pointer-events-none">
              {redPlayers.map((pl) => {
                const stats = dm.playerStats[pl.id];
                const isRespawning = !pl.isAlive && (pl.respawnTimer ?? 0) > 0;
                return (
                  <div
                    key={pl.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border text-[11px] text-white transition-opacity ${
                      isRespawning
                        ? 'bg-[#240a12]/75 border-[#FACC15]/75'
                        : 'bg-[#240a12]/88 border-[#EF4444]/80'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`font-ui font-bold truncate ${isRespawning ? 'text-slate-300' : 'text-white'}`}>
                        {CHARACTERS[pl.character]?.name || pl.character} #{pl.id}
                      </span>
                      {isRespawning && (
                        <span className="font-accent font-black text-[11px] text-[#FACC15] tabular-nums shrink-0">
                          {(pl.respawnTimer || 0).toFixed(1)}s
                        </span>
                      )}
                    </div>
                    <span className="font-accent font-bold tabular-nums shrink-0 text-[#FCA5A5]">
                      {stats?.kills ?? 0}K/{stats?.deaths ?? 0}D
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 bg-[#07132c]/90 border border-[#38BDF8]/70 rounded-full p-1 shadow-[0_4px_16px_rgba(2,6,23,0.45)]">
              <CameraActionWidget
                onClick={onCycleCamera}
                title={isPt ? 'Alternar Câmera (C)' : 'Cycle Camera (C)'}
                scale={0.8}
                locked={!canCycleCamera}
              />
              <ControlsActionWidget
                onClick={() => setShowControlsMenu((prev) => !prev)}
                title={isPt ? 'Controles' : 'Controls'}
                active={showGamepad}
                scale={0.8}
              />
              <PauseActionWidget
                onClick={() => {
                  setShowControlsMenu(false);
                  onPauseToggle(!isPaused);
                }}
                title={isPt ? 'Pausar (Esc)' : 'Pause (Esc)'}
                isPaused={isPaused}
                scale={0.8}
              />
              <SettingsActionWidget
                onClick={() => {
                  setShowControlsMenu(false);
                  onOpenSettings?.();
                }}
                title={isPt ? 'Configurações' : 'Settings'}
                scale={0.8}
              />
            </div>
          </div>

          {/* Top-Right Kill Feed strictly below Red Roster & Controls */}
          {activeKillFeed.length > 0 && !isPaused && (
            <div className="relative w-full h-0 pointer-events-none">
              <div className="absolute top-0 right-0 flex flex-col items-end gap-1 z-20">
                {activeKillFeed.map((evt) => {
                  const age = dm.elapsedSec - evt.timestamp;
                  const fadeOpacity = age > 2.65 ? Math.max(0, (3.0 - age) / 0.35) : 1;
                  return (
                    <div
                      key={evt.id}
                      style={{ opacity: fadeOpacity }}
                      className="px-2.5 py-0.5 rounded-md bg-[#040d21]/82 border border-white/15 text-[10px] sm:text-[11px] font-ui font-bold text-slate-100 flex items-center gap-1.5 whitespace-nowrap shadow-[0_3px_10px_rgba(2,6,23,0.45)]"
                    >
                      <span
                        className={
                          evt.killerTeam === 'blue'
                            ? 'text-[#60A5FA]'
                            : evt.killerTeam === 'red'
                            ? 'text-[#F87171]'
                            : 'text-slate-300'
                        }
                      >
                        {getPlayerShortName(evt.killerId)}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span
                        className={
                          evt.victimTeam === 'blue' ? 'text-[#60A5FA]' : 'text-[#F87171]'
                        }
                      >
                        {getPlayerShortName(evt.victimId)}
                      </span>
                      {evt.isSelfKill ? (
                        <span className="text-[#FBBF24]">
                          ({isPt ? 'Autoelim. 0pt' : 'Self-Kill 0pt'})
                        </span>
                      ) : evt.isFriendlyFire ? (
                        <span className="text-[#FB923C]">
                          ({isPt ? 'Fogo Amigo 0pt' : 'Friendly Fire 0pt'})
                        </span>
                      ) : (
                        <span className="text-[#4ADE80]">+1</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Item Rain / Mount Egg Announcement Banner */}
      {dm.activeHudAlert && dm.activeHudAlert.timer > 0 && !isPaused && (
        <div
          className="absolute left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-xl border-2 bg-[#07152E]/92 text-white font-ui font-black text-xs sm:text-sm uppercase flex items-center gap-2 shadow-[0_6px_18px_rgba(2,6,23,0.55)]"
          style={{
            top: `${Math.max(58, safeRect.top + 58)}px`,
            borderColor: dm.activeHudAlert.kind === 'egg_spawn' ? '#22C55E' : '#38BDF8',
          }}
        >
          {dm.activeHudAlert.kind === 'egg_spawn' ? (
            <>
              <Egg className="w-4 h-4 text-[#4ADE80]" />
              <span>
                {isPt
                  ? `OVO DE MONTÁVEL SURGINDO (${dm.activeHudAlert.count})!`
                  : `MOUNT EGG SPAWNING (${dm.activeHudAlert.count})!`}
              </span>
            </>
          ) : (
            <>
              <CloudRain className="w-4 h-4 text-[#38BDF8]" />
              <span>
                {isPt
                  ? `CHUVA DE ITENS (${dm.activeHudAlert.count})!`
                  : `ITEM RAIN (${dm.activeHudAlert.count})!`}
              </span>
            </>
          )}
        </div>
      )}

      {/* Always-Visible 3D Projected Tower 500 HP Bars (hidden once tower falls) */}
      {isDefense && defense && (
        <>
          {(['blue', 'red'] as const).map((teamKey) => {
            const tw = defense.towers[teamKey];
            if (tw.hp <= 0 || defense.destroyedTowerTeam === teamKey) return null;
            const pct = Math.max(0, Math.min(100, (tw.hp / tw.maxHp) * 100));
            const isBlue = teamKey === 'blue';
            return (
              <div
                key={teamKey}
                ref={isBlue ? blueTowerHudRef : redTowerHudRef}
                className="absolute left-0 top-0 z-10 pointer-events-none"
                style={{ display: 'none' }}
              >
                <div
                  className={`px-1.5 py-0.5 rounded-lg border bg-[#060F24]/90 shadow-[0_3px_10px_rgba(0,0,0,0.6)] min-w-[84px] sm:min-w-[96px] ${
                    tw.shieldOpen
                      ? 'border-[#FACC15] shadow-[0_0_10px_rgba(250,204,21,0.45)]'
                      : isBlue
                      ? 'border-[#3B82F6]/85'
                      : 'border-[#EF4444]/85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span
                      className={`font-ui font-black text-[8px] uppercase flex items-center gap-0.5 ${
                        isBlue ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {tw.shieldOpen ? (
                        <ShieldAlert className="w-2.5 h-2.5 text-[#FACC15]" />
                      ) : (
                        <Shield className="w-2.5 h-2.5 text-[#38BDF8]" />
                      )}
                      <span>
                        {isBlue
                          ? isPt
                            ? 'AZUL'
                            : 'BLUE'
                          : isPt
                          ? 'VERM.'
                          : 'RED'}
                      </span>
                    </span>
                    <span className="font-accent font-black text-[11px] sm:text-xs leading-none text-white tabular-nums">
                      {Math.ceil(tw.hp)}/{tw.maxHp}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-black/70 border border-white/15 overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-100 ${
                        isBlue
                          ? 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8]'
                          : 'bg-gradient-to-r from-[#DC2626] to-[#FB923C]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* Deathmatch Time Out Banner */}
      {!isDefense && dm.timeOutActive && !isPaused && (
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-40 flex justify-center px-4 pointer-events-none">
          <div className="px-7 py-4 sm:px-9 sm:py-5 rounded-2xl border-2 border-[#FACC15] bg-[#06122B]/94 text-center shadow-[0_14px_42px_rgba(2,6,23,0.85)]">
            <div className="flex items-center justify-center gap-2.5">
              <Timer className="w-7 h-7 sm:w-8 sm:h-8 text-[#FACC15]" />
              <span className="font-arcade text-2xl sm:text-4xl text-[#FACC15] tracking-wider whitespace-nowrap drop-shadow-[0_2px_10px_rgba(250,204,21,0.45)]">
                TIME OUT!
              </span>
            </div>
            {(state.bombs.some((b) => !b.isSproutMine || b.timer <= 0.15) || state.flames.length > 0) && (
              <div className="mt-1 font-ui font-bold text-[11px] sm:text-xs uppercase tracking-widest text-[#E0F2FE]">
                {isPt ? 'DETONANDO BOMBAS RESTANTES...' : 'RESOLVING ACTIVE BOMBS...'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Post-Explosion Defense Winner Announcement */}
      {isDefense && defense && defense.destroyedTowerTeam && defense.winnerAnnounced && !isPaused && (
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 z-40 flex justify-center px-4 pointer-events-none">
          <div
            className={`px-6 py-4 rounded-2xl border-2 text-center shadow-[0_14px_40px_rgba(2,6,23,0.82)] ${
              dm.winnerTeam === 'blue'
                ? 'bg-[#091A42]/94 border-[#60A5FA]'
                : 'bg-[#380A12]/94 border-[#F87171]'
            }`}
          >
            <div className="flex items-center justify-center gap-2 mb-1">
              <Trophy className="w-6 h-6 text-[#FACC15]" />
              <span
                className={`font-ui font-black text-xl sm:text-3xl uppercase tracking-tight ${
                  dm.winnerTeam === 'blue' ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
                }`}
              >
                {dm.winnerTeam === 'blue'
                  ? isPt
                    ? 'EQUIPE AZUL VENCEU!'
                    : 'TEAM BLUE WINS!'
                  : isPt
                  ? 'EQUIPE VERMELHA VENCEU!'
                  : 'TEAM RED WINS!'}
              </span>
            </div>
            <div className="font-ui font-bold text-xs sm:text-sm uppercase tracking-widest text-[#FACC15]">
              {isPt ? 'TORRE INIMIGA DESTRUÍDA!' : 'ENEMY TOWER DESTROYED!'}
            </div>
          </div>
        </div>
      )}

      {/* Pre-Match Golden Coin Toss Overlay */}
      {isDefense && defense && defense.coinToss.phase !== 'done' && !isPaused && (
        <DefenseCoinTossOverlay
          coinToss={defense.coinToss}
          isPt={isPt}
          canTrigger={canTriggerCoin}
          onTriggerToss={onTriggerDefenseCoinToss}
        />
      )}

      {/* Camera Mode Toast */}
      {cameraToast && !isPaused && (
        <div
          className="absolute left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-full bg-[#07152E]/92 border-2 border-[#38BDF8] text-[#E0F2FE] font-ui font-black text-xs uppercase"
          style={{ top: `${Math.max(64, safeRect.top + 60)}px` }}
        >
          {cameraToast === 'overview'
            ? isPt
              ? 'Câmera: Visão Geral'
              : 'Camera: Overview'
            : cameraToast === 'tactical'
            ? isPt
              ? 'Câmera: Visão Tática'
              : 'Camera: Tactical'
            : isPt
            ? 'Câmera: Visão Ação'
            : 'Camera: Action'}
        </div>
      )}

      {/* Touch Controls Overlay */}
      {showGamepad && !isPaused && state.players.some((pl) => !pl.isAi) && (
        <>
          <div
            className="absolute z-20"
            style={{
              left: `${Math.max(16, safeRect.left + 14)}px`,
              bottom: `${Math.max(16, safeRect.bottom + 14)}px`,
            }}
          >
            <VirtualJoystick
              scale={hudLayout.elements.joystick?.scale ?? 0.92}
              sensitivity={hudLayout.joystickSensitivity}
              onAnalogChange={handleAnalogChange}
            />
          </div>

          <div
            className="absolute z-20 flex items-end gap-2.5"
            style={{
              right: `${Math.max(16, safeRect.right + 14)}px`,
              bottom: `${Math.max(16, safeRect.bottom + 14)}px`,
            }}
          >
            {mountVisible && (
              <ActionButton
                kind="mount"
                scale={0.82}
                cooldownRemaining={mountCooldownRemaining}
                cooldownMax={mountCooldownMax}
                available={Boolean(p?.isAlive && mountCooldownRemaining <= 0.05)}
                onPressStart={handleMountAbilityDown}
              />
            )}
            {punchVisible && (
              <ActionButton
                kind="punch"
                scale={0.82}
                available={Boolean(p?.isAlive && (p?.abilityCooldown || 0) <= 0)}
                onPressStart={handlePunchDown}
              />
            )}
            {gloveVisible && (
              <ActionButton
                kind="glove"
                scale={0.82}
                available={Boolean(p?.isAlive)}
                activeState={Boolean(p?.heldBomb)}
                onPressStart={handleGloveDown}
                onPressEnd={handleGloveUp}
              />
            )}
            <ActionButton
              kind="special"
              scale={0.86}
              cooldownRemaining={specialCooldownRemaining}
              cooldownMax={specialCooldownMax}
              available={Boolean(p?.isAlive && specialCooldownRemaining <= 0.05)}
              onPressStart={handleSpecialDown}
            />
            <ActionButton
              kind="bomb"
              scale={1.0}
              available={bombAvailable}
              onPressStart={handleBombDown}
              onPressEnd={handleBombUp}
            />
          </div>
        </>
      )}

      {/* Controls Quick Popover */}
      {showControlsMenu && !isPaused && (
        <ControlsQuickPopover
          isPt={isPt}
          showGamepad={showGamepad}
          joystickSensitivity={hudLayout.joystickSensitivity}
          onToggleGamepad={onToggleGamepad}
          onChangeSensitivity={(val) =>
            onUpdateHudLayout({ ...hudLayout, joystickSensitivity: val })
          }
          onOpenGamepadMapping={
            playerDevices && onUpdatePlayerDevice
              ? () => {
                  setShowControlsMenu(false);
                  setShowGamepadMapping(true);
                }
              : undefined
          }
          onClose={() => setShowControlsMenu(false)}
        />
      )}

      {showGamepadMapping && playerDevices && onUpdatePlayerDevice && (
        <div className="pointer-events-auto">
          <Suspense fallback={null}>
            <GamepadMappingModal
              isOpen={showGamepadMapping}
              onClose={() => setShowGamepadMapping(false)}
              playerDevices={playerDevices}
              onUpdatePlayerDevice={onUpdatePlayerDevice}
              language={state.settings.language}
            />
          </Suspense>
        </div>
      )}

      {/* Pause Modal */}
      {isPaused && (
        <div className="absolute inset-0 bg-[#0A1D3B]/80 dark:bg-black/80 flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="mb-panel p-6 max-w-xs w-full text-center">
            <h3 className="font-ui font-black text-lg text-[#0A1D3B] dark:text-slate-100 mb-5 uppercase pb-3 border-b-2 border-[#CBD5E1] dark:border-slate-700">
              {isDefense
                ? isPt
                  ? 'MODO DEFENSIVO PAUSADO'
                  : 'DEFENSIVE MODE PAUSED'
                : isPt
                ? 'DEATHMATCH PAUSADO'
                : 'DEATHMATCH PAUSED'}
            </h3>
            <div className="flex flex-col gap-3 font-ui font-black text-sm">
              <button
                data-autofocus="true"
                onClick={() => onPauseToggle(false)}
                className="w-full py-3 rounded-full mb-btn-gold cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'CONTINUAR' : 'RESUME'}
              </button>
              <button
                onClick={() => {
                  sound.playMenuSelect();
                  onPauseToggle(false);
                  onOpenSettings?.();
                }}
                className="w-full py-3 rounded-full bg-[#1E3A8A] text-white hover:bg-[#1D4ED8] border-2 border-[#38BDF8] cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
              >
                <span>{isPt ? 'CONFIGURAÇÕES' : 'SETTINGS'}</span>
              </button>
              <button
                onClick={() => {
                  onPauseToggle(false);
                  onRestartMatch();
                }}
                className="w-full py-3 rounded-full mb-btn-ice cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'REINICIAR PARTIDA' : 'RESTART MATCH'}
              </button>
              <button
                onClick={() => {
                  onPauseToggle(false);
                  onReturnToTitle();
                }}
                className="w-full py-3 rounded-full mb-btn-red cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'SAIR PARA TÍTULO' : 'EXIT TO TITLE'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
