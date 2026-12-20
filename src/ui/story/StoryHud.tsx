/**
 * MechaBombers - Story Mode Open-World Planetary HUD
 * Displays pilot lives/upgrades, open-world sector mission objective,
 * 5-second Boss Spawn Countdown Alert, live Boss HP Bar,
 * Spaceship boarding CTA ("ENTRAR NA NAVE"), Game Over modal, and touch controls.
 */

import React, { MutableRefObject, Suspense, lazy, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Compass,
  Gem,
  Heart,
  Lock,
  Rocket,
  Shield,
  Skull,
  Sparkles,
  Swords,
} from 'lucide-react';
import { CHARACTERS } from '../../game/constants';
import type { GameState } from '../../game/logic';
import type { HUDLayoutConfig, SafeViewportRect } from '../../game/hudLayout';
import type { InputDevice } from '../../game/types';
import { getStorySectorDef } from '../../game/story/storyData';
import { StoryTradeModal } from './StoryTradeModal';
import { StoryMinimap } from './StoryMinimap';
import type { CameraMode, SceneManager } from '../../graphics/sceneManager';
import { useMatchHudControls } from '../../hooks/useMatchHudControls';
import { uiAudio } from '../../audio/gameAudioBridge';
import {
  CameraActionWidget,
  ControlsActionWidget,
  ControlsQuickPopover,
  PauseActionWidget,
  SettingsActionWidget,
} from '../hud/MatchTopControls';
import { StoryTouchControls } from './StoryTouchControls';
import { renderHudPortraitUrl } from '../hud/PlayerStatusPanel';

const GamepadMappingModal = lazy(() =>
  import('../GamepadMappingModal').then((m) => ({ default: m.GamepadMappingModal }))
);

interface StoryHudProps {
  state: GameState;
  gameStateRef?: MutableRefObject<GameState | null>;
  sceneManagerRef?: MutableRefObject<SceneManager | null>;
  hudLayout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  onUpdateHudLayout: (nextLayout: HUDLayoutConfig) => void;
  onPauseToggle: (paused: boolean) => void;
  isPaused: boolean;
  onEnterSpaceship: (playerId?: number) => void;
  onRetrySector: () => void;
  onReturnToBridge: () => void;
  onReturnToTitle: () => void;
  showGamepad: boolean;
  onToggleGamepad: () => void;
  cameraMode: CameraMode;
  canCycleCamera: boolean;
  onCycleCamera: () => void;
  playerDevices?: Record<number, InputDevice>;
  onUpdatePlayerDevice?: (playerId: number, device: InputDevice) => void;
  onOpenSettings?: () => void;
}

export const StoryHud: React.FC<StoryHudProps> = React.memo(({
  state,
  gameStateRef,
  hudLayout,
  safeRect,
  onUpdateHudLayout,
  onPauseToggle,
  isPaused,
  onEnterSpaceship,
  onRetrySector,
  onReturnToBridge,
  onReturnToTitle,
  showGamepad,
  onToggleGamepad,
  cameraMode,
  canCycleCamera,
  onCycleCamera,
  playerDevices,
  onUpdatePlayerDevice,
  onOpenSettings,
}) => {
  const isPt = state.settings.language === 'pt';
  const story = state.story;
  const [showControlsMenu, setShowControlsMenu] = useState(false);
  const [showGamepadMapping, setShowGamepadMapping] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);

  const {
    cameraToast,
    activeHumanPlayer,
    handleAnalogChange,
    handleBombDown,
    handleBombUp,
    handleGloveDown,
    handleGloveUp,
    handlePunchDown,
    handleSpecialDown,
    handleMountAbilityDown,
  } = useMatchHudControls(state, cameraMode);

  const nearShipIds = story?.nearShipPlayerIds || [];
  const boardedIds = story?.boardedPlayerIds || [];
  const isFlightEligible =
    story?.phase === 'exploring' ||
    story?.phase === 'boss_warning' ||
    story?.phase === 'boss_fight';
  const canBoardNow = Boolean(nearShipIds.length > 0 && isFlightEligible && !isPaused);

  // Allow individual keyboard shortcuts to board Bomber-One when near ramp (P1: E, P2: Enter)
  useEffect(() => {
    if (!canBoardNow) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE') {
        if (nearShipIds.includes(1)) {
          e.preventDefault();
          onEnterSpaceship(1);
        } else if (nearShipIds.length > 0) {
          e.preventDefault();
          onEnterSpaceship(nearShipIds[0]);
        }
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (nearShipIds.includes(2)) {
          e.preventDefault();
          onEnterSpaceship(2);
        } else if (story && story.partySize === 1 && nearShipIds.includes(1)) {
          e.preventDefault();
          onEnterSpaceship(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canBoardNow, nearShipIds, onEnterSpaceship, story]);

  if (!story || story.isShipInterior) return null;

  const humans = state.players.filter((pl) => !pl.isAi);
  const aliveHumans = humans.filter((pl) => pl.isAlive);
  const boardedAliveCount = aliveHumans.filter((pl) => boardedIds.includes(pl.id)).length;
  const pilot = humans[0] || state.players[0];
  const sectorDef = getStorySectorDef(story.sectorId);
  const boss = story.boss;
  const bossHpPct = boss.maxHp > 0 ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) : 0;

  const arenaCount =
    story.arenaBounds && !story.playerInArena
      ? aliveHumans.filter(
          (h) =>
            !boardedIds.includes(h.id) &&
            h.x >= story.arenaBounds!.minX + 1.0 &&
            h.x <= story.arenaBounds!.maxX - 0.6 &&
            h.y >= story.arenaBounds!.minY + 0.6 &&
            h.y <= story.arenaBounds!.maxY - 0.6
        ).length
      : 0;
  const aliveUnboardedCount = aliveHumans.filter((h) => !boardedIds.includes(h.id)).length;

  let objectiveText = '';
  let objectiveToneClass = 'text-[#38BDF8] border-[#38BDF8]/50 bg-[#07152E]/92';
  if (story.phase === 'landing') {
    objectiveText = isPt ? 'POUSANDO NO SETOR...' : 'LANDING ON SECTOR...';
  } else if (story.phase === 'boarding' || story.phase === 'takeoff' || story.phase === 'ready_for_bridge') {
    objectiveText = isPt ? 'DECOLANDO PARA ÓRBITA!' : 'LIFTING OFF TO ORBIT!';
    objectiveToneClass = 'text-[#FACC15] border-[#FACC15]/60 bg-[#07152E]/95';
  } else if (story.fragment.dropped && !story.fragment.collected) {
    objectiveText = isPt
      ? 'COLETE O FRAGMENTO DO NÚCLEO!'
      : 'COLLECT THE CORE FRAGMENT!';
    objectiveToneClass = 'text-[#FACC15] border-[#FACC15] bg-[#241C04]/95';
  } else if (story.fragment.collected) {
    objectiveText = isPt
      ? `LEVE O FRAGMENTO À BOMBER-ONE (P${story.fragment.carriedByPlayerId}) <-`
      : `CARRY FRAGMENT TO BOMBER-ONE (P${story.fragment.carriedByPlayerId}) <-`;
    objectiveToneClass = 'text-emerald-300 border-emerald-400/80 bg-[#06241B]/94';
  } else if (story.sectorCleared) {
    objectiveText = isPt
      ? 'SETOR LIBERADO! RETORNE À BOMBER-ONE <-'
      : 'SECTOR CLEARED! RETURN TO BOMBER-ONE <-';
    objectiveToneClass = 'text-emerald-300 border-emerald-400/80 bg-[#06241B]/94';
  } else if (story.phase === 'boss_warning') {
    objectiveText = isPt
      ? `CHEGADA DO CHEFE EM ${Math.max(1, Math.ceil(boss.countdown))}s!`
      : `BOSS DROPPING IN ${Math.max(1, Math.ceil(boss.countdown))}s!`;
    objectiveToneClass = 'text-amber-300 border-amber-400/85 bg-[#2A1405]/95';
  } else if (story.phase === 'boss_fight') {
    objectiveText = isPt
      ? `DERROTE O CHEFE: ${boss.namePt}`
      : `DEFEAT BOSS: ${boss.nameEn}`;
    objectiveToneClass = 'text-rose-300 border-rose-500/80 bg-[#240812]/94';
  } else if (story.puzzle && !story.puzzle.solved && !story.sectorCleared) {
    objectiveText = isPt
      ? `ENIGMA: ${story.puzzle.titlePt}`
      : `PUZZLE: ${story.puzzle.titleEn}`;
    objectiveToneClass = 'text-amber-200 border-amber-400/85 bg-[#2A1A05]/95';
  } else if (story.arenaBounds && !story.playerInArena) {
    objectiveText =
      aliveUnboardedCount > 1
        ? isPt
          ? `TODOS NA ARENA (${arenaCount}/${aliveUnboardedCount}) ->`
          : `ALL IN ARENA (${arenaCount}/${aliveUnboardedCount}) ->`
        : isPt
        ? 'EXPLORE & ENTRE NA ARENA DE BATALHA ->'
        : 'EXPLORE & ENTER THE BATTLE ARENA ->';
  } else if (story.arenaGateLocked) {
    objectiveText = isPt
      ? `ARENA TRAVADA · DERROTE OS BOTS (${story.enemiesAlive}/${story.enemiesTotal})`
      : `ARENA LOCKED · CLEAR BOTS (${story.enemiesAlive}/${story.enemiesTotal})`;
    objectiveToneClass = 'text-amber-200 border-amber-400/70 bg-[#261206]/94';
  } else {
    objectiveText = isPt
      ? `ELIMINE OS BOTS (${story.enemiesAlive}/${story.enemiesTotal})`
      : `CLEAR BOTS (${story.enemiesAlive}/${story.enemiesTotal})`;
  }

  const p = activeHumanPlayer || pilot;
  const cameraLabel = (mode: CameraMode) => {
    if (mode === 'overview') return isPt ? 'Visão Geral' : 'Overview';
    if (mode === 'far') return isPt ? 'Afastada' : 'Far';
    if (mode === 'tactical') return isPt ? 'Tática' : 'Tactical';
    return isPt ? 'Ação' : 'Action';
  };

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
      {/* Top Tactical Bar */}
      <div
        className="w-full px-3 sm:px-5 pt-2.5 flex items-start justify-between gap-2"
        style={{ paddingTop: Math.max(10, safeRect.top + 8) }}
      >
        {/* Left: All Co-op Pilot Cards (1..4) */}
        <div className="flex flex-wrap items-start gap-2 pointer-events-auto max-w-[46%]">
          {humans.map((h) => {
            const hDef = CHARACTERS[h.character] || CHARACTERS.vektor;
            const hLives = story.playerLivesById[h.id] ?? (h.id === 1 ? story.playerLives : 0);
            const hBoarded = boardedIds.includes(h.id);
            return (
              <div
                key={h.id}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border-2 shadow-lg ${
                  hBoarded
                    ? 'bg-emerald-950/92 border-emerald-400'
                    : !h.isAlive
                    ? 'bg-slate-950/80 border-slate-700 opacity-65'
                    : 'bg-[#07152E]/92 border-[#1E3A8A]'
                }`}
              >
                <img
                  src={renderHudPortraitUrl(h.character, hDef.visorColor, h.isAlive)}
                  alt={hDef.name}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-[#38BDF8]"
                />
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1 py-0.2 rounded bg-[#FFD014] text-[#0A1D3B] font-arcade text-[9px]">
                      P{h.id}
                    </span>
                    <span className="font-ui font-black text-[11px] text-white uppercase truncate max-w-[72px]">
                      {hDef.name}
                    </span>
                    {story.fragment.collected && story.fragment.carriedByPlayerId === h.id && (
                      <Gem className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                    )}
                  </div>
                  {hBoarded ? (
                    <div className="font-ui font-black text-[9px] text-emerald-300 uppercase">
                      {isPt ? 'A BORDO ✓' : 'BOARDED ✓'}
                    </div>
                  ) : !h.isAlive ? (
                    <div className="font-ui font-black text-[9px] text-rose-400 uppercase">
                      {isPt ? 'CAÍDO · START NA NAVE' : 'DOWN · START ON SHIP'}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: story.playerMaxLives }).map((_, i) => (
                          <Heart
                            key={i}
                            className={`w-3 h-3 ${
                              i < hLives ? 'text-rose-500 fill-rose-500' : 'text-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                      {h.hasHeart && <Shield className="w-3 h-3 text-amber-400 fill-amber-400" />}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Center: Objective & Live Boss Bar */}
        <div className="hidden md:flex flex-col items-center gap-1.5">
          <div
            className={`px-4 py-1.5 rounded-xl border-2 shadow-lg flex items-center gap-2 font-ui font-black text-xs uppercase tracking-wider ${objectiveToneClass}`}
          >
            {story.sectorCleared ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : story.puzzle && !story.puzzle.solved ? (
              <Lock className="w-3.5 h-3.5 shrink-0 text-amber-300" />
            ) : story.phase === 'boss_warning' ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : story.phase === 'boss_fight' ? (
              <Skull className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Swords className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{objectiveText}</span>
          </div>
          {story.puzzle && !story.puzzle.solved && !story.sectorCleared && (
            <div className="px-2.5 py-0.5 rounded bg-[#1F1404]/92 border border-amber-400/45 font-ui font-bold text-[10px] text-amber-100 max-w-md text-center">
              {isPt ? story.puzzle.hintPt : story.puzzle.hintEn}
            </div>
          )}

          {!(story.phase === 'boss_fight' && boss.spawned && !boss.defeated) && (
            <div className="px-2.5 py-0.5 rounded bg-[#040B1A]/90 border border-white/15 font-ui font-bold text-[10px] text-slate-300 uppercase flex items-center gap-1.5">
              <Compass className="w-3 h-3 text-[#38BDF8]" />
              <span>
                {sectorDef.sectorCode} · {isPt ? sectorDef.planetTitlePt : sectorDef.planetTitleEn}
              </span>
            </div>
          )}
        </div>

        {/* Right: Enemy / Boss Status Card + Top System Controls */}
        <div className="flex items-start gap-2 pointer-events-auto">
          <div className="hidden sm:flex flex-col gap-1 px-3 py-1.5 rounded-xl bg-[#07152E]/92 border-2 border-[#1E3A8A] shadow-lg min-w-[152px]">
            <div className="flex items-center justify-between text-[10px] font-ui font-black uppercase text-slate-300">
              <span className="flex items-center gap-1">
                <Swords className="w-3 h-3 text-[#38BDF8]" />
                {isPt ? 'MECHA BOTS' : 'MECHA BOTS'}
              </span>
              <span className="text-white">
                {story.enemiesAlive}/{story.enemiesTotal}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-ui font-black uppercase text-slate-300">
              <span className="flex items-center gap-1">
                <Skull className="w-3 h-3 text-rose-400" />
                {isPt ? 'CHEFE' : 'BOSS'}
              </span>
              <span
                className={
                  boss.defeated
                    ? 'text-emerald-300'
                    : story.phase === 'boss_warning'
                    ? 'text-amber-300'
                    : story.phase === 'boss_fight'
                    ? 'text-rose-300'
                    : 'text-slate-400'
                }
              >
                {boss.defeated
                  ? isPt
                    ? 'DERROTADO'
                    : 'DEFEATED'
                  : story.phase === 'boss_warning'
                  ? `${Math.max(1, Math.ceil(boss.countdown))}s`
                  : story.phase === 'boss_fight'
                  ? `${boss.hp}/${boss.maxHp}`
                  : isPt
                  ? 'AGUARDANDO'
                  : 'STANDBY'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] font-ui font-black uppercase text-slate-300">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-400" />
                {isPt ? 'SEGREDOS' : 'SECRETS'}
              </span>
              <span className={story.secretsFound >= story.secrets.length && story.secrets.length > 0 ? 'text-emerald-300' : 'text-amber-200'}>
                {story.secretsFound}/{story.secrets.length}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  boss.defeated
                    ? 'bg-emerald-400'
                    : story.phase === 'boss_fight'
                    ? 'bg-rose-500'
                    : 'bg-sky-500'
                }`}
                style={{
                  width: `${
                    boss.defeated
                      ? 100
                      : story.phase === 'boss_fight'
                      ? bossHpPct
                      : ((story.enemiesTotal - story.enemiesAlive) / Math.max(1, story.enemiesTotal)) * 100
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {humans.length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  uiAudio.playSelect();
                  setShowTradeModal(true);
                }}
                title={isPt ? 'Trocar Itens (1:1)' : 'Trade Items (1:1)'}
                className="h-9 px-2.5 rounded-xl bg-[#07152E]/92 hover:bg-[#1E3A8A] border-2 border-[#FACC15]/75 text-[#FACC15] flex items-center gap-1 font-ui font-black text-[10px] uppercase cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span className="hidden xl:inline">{isPt ? 'TROCAS' : 'TRADE'}</span>
              </button>
            )}
            {canCycleCamera && (
              <CameraActionWidget
                title={`${isPt ? 'Câmera' : 'Camera'}: ${cameraLabel(cameraMode)} (C)`}
                onClick={onCycleCamera}
                standalone
              />
            )}
            <ControlsActionWidget
              title={isPt ? 'Controles' : 'Controls'}
              active={showControlsMenu}
              onClick={() => setShowControlsMenu((prev) => !prev)}
              standalone
            />
            {onOpenSettings && (
              <SettingsActionWidget
                title={isPt ? 'Configurações' : 'Settings'}
                onClick={onOpenSettings}
                standalone
              />
            )}
            <PauseActionWidget
              title={isPt ? 'Pausar (ESC)' : 'Pause (ESC)'}
              isPaused={isPaused}
              onClick={() => onPauseToggle(true)}
              standalone
            />
          </div>
        </div>
      </div>

      {/* Prominent Top-Center Boss Health Bar (Visible on ALL screen sizes) */}
      {story.phase === 'boss_fight' && boss.spawned && !boss.defeated && (
        <div className="w-full flex justify-center px-3 sm:px-6 mt-1.5">
          <div className="w-full max-w-md px-3.5 py-2 rounded-2xl bg-[#1B0712]/95 border-2 border-rose-500 shadow-2xl space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-rose-950 border border-rose-400/70 flex items-center justify-center shrink-0">
                  <Skull className="w-3.5 h-3.5 text-rose-300" />
                </div>
                <div className="min-w-0">
                  <div className="font-arcade text-[10px] sm:text-xs text-white uppercase tracking-wider truncate">
                    {isPt ? boss.namePt : boss.nameEn}
                  </div>
                  {(boss.titlePt || boss.titleEn) && (
                    <div className="font-ui font-bold text-[9px] text-rose-200/85 uppercase tracking-wide truncate">
                      {isPt ? boss.titlePt : boss.titleEn}
                    </div>
                  )}
                </div>
              </div>
              <div className="px-2 py-0.5 rounded-md bg-rose-950/90 border border-amber-400/45 font-arcade text-[10px] sm:text-[11px] text-[#FACC15] shrink-0">
                {boss.hp} / {boss.maxHp} HP
              </div>
            </div>
            <div className="relative w-full h-3 sm:h-3.5 rounded-md bg-slate-950 overflow-hidden border border-rose-300/35">
              <div
                className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-400 transition-all duration-150"
                style={{ width: `${bossHpPct}%` }}
              />
              <div className="absolute inset-0 flex pointer-events-none">
                <div className="flex-1 border-r border-black/35" />
                <div className="flex-1 border-r border-black/35" />
                <div className="flex-1 border-r border-black/35" />
                <div className="flex-1" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5-Second Boss Drop Countdown Center Warning Overlay */}
      {story.phase === 'boss_warning' && (
        <div className="w-full flex justify-center px-4 mt-4">
          <div className="px-6 py-3 rounded-2xl bg-[#2B0A14]/95 border-[3px] border-rose-500 shadow-2xl text-center space-y-1">
            <div className="flex items-center justify-center gap-2 font-arcade text-sm sm:text-base text-rose-300">
              <AlertTriangle className="w-5 h-5 text-[#FACC15]" />
              <span>
                {isPt
                  ? `ALERTA DE CHEFE · ${Math.max(1, Math.ceil(boss.countdown))}s`
                  : `BOSS INBOUND · ${Math.max(1, Math.ceil(boss.countdown))}s`}
              </span>
            </div>
            <div className="font-ui font-black text-xs sm:text-sm text-white uppercase tracking-wider">
              {isPt ? boss.namePt : boss.nameEn}
            </div>
            <div className="font-ui font-bold text-[11px] text-amber-200">
              {isPt
                ? 'Prepare suas bombas! Assinatura de energia massiva em aproximação.'
                : 'Ready your bombs! Massive energy signature dropping in.'}
            </div>
          </div>
        </div>
      )}

      {/* Tactical Alert Banner */}
      {story.alertBanner && story.phase !== 'boss_warning' && (
        <div className="w-full flex justify-center px-4 mt-2.5">
          <div
            className={`px-4 py-2 rounded-xl border-2 shadow-2xl max-w-lg text-center ${
              story.alertBanner.tone === 'victory'
                ? 'bg-[#06241B]/95 border-emerald-400 text-emerald-100'
                : story.alertBanner.tone === 'warning'
                ? 'bg-[#2B0A14]/95 border-rose-500 text-rose-100'
                : 'bg-[#08152F]/95 border-[#38BDF8] text-slate-100'
            }`}
          >
            <div className="font-arcade text-xs sm:text-sm tracking-wide">
              {isPt ? story.alertBanner.titlePt : story.alertBanner.titleEn}
            </div>
            <div className="font-ui font-bold text-[11px] sm:text-xs opacity-90 mt-0.5">
              {isPt ? story.alertBanner.subtitlePt : story.alertBanner.subtitleEn}
            </div>
          </div>
        </div>
      )}

      {/* Landing / Takeoff Cinematic Banner */}
      {(story.phase === 'landing' ||
        story.phase === 'boarding' ||
        story.phase === 'takeoff' ||
        story.phase === 'ready_for_bridge') && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 px-6 py-3 rounded-2xl bg-[#040B1A]/95 border-2 border-[#38BDF8] shadow-2xl text-center">
          <div className="font-arcade text-sm sm:text-lg text-[#FACC15]">
            {story.phase === 'landing'
              ? isPt
                ? sectorDef.planetTitlePt
                : sectorDef.planetTitleEn
              : isPt
              ? 'BOMBER-ONE DECOLANDO!'
              : 'BOMBER-ONE DEPARTING!'}
          </div>
          <div className="font-ui font-bold text-xs text-slate-200 mt-0.5">
            {story.phase === 'landing'
              ? isPt
                ? 'Pousando na zona aberta de exploração...'
                : 'Touchdown in the open frontier sector...'
              : isPt
              ? 'Retornando ao convés interno da Bomber-One...'
              : 'Returning to Bomber-One inner deck...'}
          </div>
        </div>
      )}

      {/* Spaceship Boarding CTA (All alive players must board Bomber-One to lift off!) */}
      {(canBoardNow || (boardedAliveCount > 0 && isFlightEligible && !isPaused)) && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-2">
          {aliveHumans.length > 1 && (
            <div className="px-3.5 py-1 rounded-lg bg-[#07152E]/95 border border-[#38BDF8]/70 font-ui font-black text-[11px] text-[#7DD3FC] uppercase shadow-lg">
              {isPt
                ? `A BORDO NA BOMBER-ONE: ${boardedAliveCount}/${aliveHumans.length} · TODOS DEVEM ENTRAR PARA DECOLAR`
                : `BOARDED BOMBER-ONE: ${boardedAliveCount}/${aliveHumans.length} · ALL PLAYERS MUST BOARD TO LIFT OFF`}
            </div>
          )}

          {canBoardNow && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {nearShipIds.map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => {
                    uiAudio.playSelect();
                    onEnterSpaceship(pid);
                  }}
                  className="px-5 py-3 rounded-xl mb-btn-gold font-ui font-black text-xs sm:text-sm uppercase flex items-center gap-2 cursor-pointer shadow-2xl hover:scale-105 transition-transform"
                >
                  <Rocket className="w-4 h-4" />
                  <span>
                    {aliveHumans.length > 1
                      ? isPt
                        ? `EMBARCAR P${pid}`
                        : `BOARD P${pid}`
                      : isPt
                      ? 'ENTRAR NA NAVE BOMBER-ONE'
                      : 'BOARD BOMBER-ONE SHIP'}
                  </span>
                </button>
              ))}
              {nearShipIds.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    uiAudio.playSelect();
                    onEnterSpaceship();
                  }}
                  className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04241B] border-2 border-[#04241B] font-ui font-black text-xs sm:text-sm uppercase flex items-center gap-2 cursor-pointer shadow-2xl"
                >
                  <Rocket className="w-4 h-4" />
                  <span>{isPt ? 'TODOS ENTRAREM' : 'BOARD ALL'}</span>
                </button>
              )}
            </div>
          )}

          {canBoardNow && (
            <span className="px-2.5 py-0.5 rounded bg-[#040B1A]/90 border border-white/20 font-ui font-bold text-[10px] text-[#7DD3FC] uppercase">
              {aliveHumans.length > 1
                ? isPt
                  ? 'P1: E · P2: ENTER · ou clique acima'
                  : 'P1: E · P2: ENTER · or click above'
                : isPt
                ? 'Pressione E / ENTER ou clique para decolar'
                : 'Press E / ENTER or click to lift off'}
            </span>
          )}
        </div>
      )}

      {/* Camera Toast */}
      {cameraToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-lg bg-[#040B1A]/92 border border-[#38BDF8]/65 font-ui font-black text-xs text-white uppercase shadow-lg">
          {isPt ? `Câmera: ${cameraLabel(cameraToast)}` : `Camera: ${cameraLabel(cameraToast)}`}
        </div>
      )}

      {/* Compact Tactical Minimap (hidden when touch gamepad occupies bottom-left) */}
      {!showGamepad && !story.isShipInterior && (
        <div
          className="absolute z-20"
          style={{
            left: Math.max(14, safeRect.left + 14),
            bottom: Math.max(14, safeRect.bottom + 14),
          }}
        >
          <StoryMinimap state={state} />
        </div>
      )}

      {/* Virtual Gamepad (Persistent & Customizable Layout) */}
      {showGamepad &&
        !isPaused &&
        (story.phase === 'exploring' ||
          story.phase === 'boss_warning' ||
          story.phase === 'boss_fight') &&
        p && (
          <StoryTouchControls
            hudLayout={hudLayout}
            safeRect={safeRect}
            player={p}
            playerCount={humans.length}
            isPt={isPt}
            onAnalogChange={handleAnalogChange}
            onBombDown={handleBombDown}
            onBombUp={handleBombUp}
            onGloveDown={handleGloveDown}
            onGloveUp={handleGloveUp}
            onPunchDown={handlePunchDown}
            onSpecialDown={handleSpecialDown}
            onMountAbilityDown={handleMountAbilityDown}
          />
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

      {/* Story Game Over Overlay — Returns everyone to Bomber-One at the last save */}
      {story.phase === 'game_over' && (
        <div className="absolute inset-0 bg-[#040B1A]/85 flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="mb-panel p-6 max-w-sm w-full text-center space-y-4">
            <div className="font-arcade text-xl text-rose-500">
              {isPt ? 'GAME OVER' : 'GAME OVER'}
            </div>
            <p className="font-ui font-bold text-xs text-slate-600 dark:text-slate-300">
              {isPt
                ? 'Todos os jogadores caíram. O esquadrão retornará à nave Bomber-One no último save.'
                : 'All players have fallen. The squad will return to Bomber-One at the last saved checkpoint.'}
            </p>
            <div className="flex flex-col gap-2.5 font-ui font-black text-sm">
              <button
                type="button"
                data-autofocus="true"
                onClick={() => {
                  uiAudio.playSelect();
                  onReturnToBridge();
                }}
                className="w-full py-3 rounded-xl mb-btn-gold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Rocket className="w-4 h-4" />
                <span>
                  {isPt ? 'VOLTAR À NAVE (ÚLTIMO SAVE)' : 'RETURN TO SHIP (LAST SAVE)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showTradeModal && (
        <StoryTradeModal
          isPt={isPt}
          gameState={gameStateRef?.current ?? state}
          onClose={() => setShowTradeModal(false)}
        />
      )}

      {/* Pause Modal */}
      {isPaused && (
        <div className="absolute inset-0 bg-[#0A1D3B]/80 dark:bg-black/80 flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="mb-panel p-6 max-w-xs w-full text-center">
            <h3 className="font-ui font-black text-lg text-[#0A1D3B] dark:text-slate-100 mb-5 uppercase pb-3 border-b-2 border-[#CBD5E1] dark:border-slate-700">
              {isPt ? 'MODO HISTÓRIA PAUSADO' : 'STORY MODE PAUSED'}
            </h3>
            <div className="flex flex-col gap-3 font-ui font-black text-sm">
              <button
                data-autofocus="true"
                onClick={() => onPauseToggle(false)}
                className="w-full py-3 rounded-xl mb-btn-gold cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'CONTINUAR' : 'RESUME'}
              </button>
              <button
                onClick={() => {
                  uiAudio.playSelect();
                  onPauseToggle(false);
                  onOpenSettings?.();
                }}
                className="w-full py-3 rounded-xl bg-[#1E3A8A] text-white hover:bg-[#1D4ED8] border-2 border-[#38BDF8] cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'CONFIGURAÇÕES' : 'SETTINGS'}
              </button>
              <button
                onClick={() => {
                  onPauseToggle(false);
                  onRetrySector();
                }}
                className="w-full py-3 rounded-xl mb-btn-ice cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'REINICIAR SETOR' : 'RESTART SECTOR'}
              </button>
              <button
                onClick={() => {
                  onPauseToggle(false);
                  onReturnToBridge();
                }}
                className="w-full py-3 rounded-xl bg-[#0F2B5B] text-[#FACC15] border-2 border-[#FACC15]/60 cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'INTERIOR DA NAVE' : 'SHIP INTERIOR'}
              </button>
              <button
                onClick={() => {
                  onPauseToggle(false);
                  onReturnToTitle();
                }}
                className="w-full py-3 rounded-xl mb-btn-red cursor-pointer whitespace-nowrap"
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
