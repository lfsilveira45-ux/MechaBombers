/**
 * MechaBombers - Explorable 3D Bomber-One Interior HUD & Station Modals
 * Renders non-intrusive HUD controls over the live 3D Starship Interior where the
 * player physically walks around, talks to custom crew NPCs, checks Armory status,
 * and opens the Galaxy Star Map terminal to pick the next planetary landing zone.
 */

import React, { MutableRefObject, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Gamepad2,
  Heart,
  Navigation,
  Package,
  Radio,
  Rocket,
  Settings,
  Skull,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { CHARACTERS } from '../../game/constants';
import { VALID_CHARACTER_IDS } from '../../game/matchFactory';
import type { GameState } from '../../game/logic';
import type { HUDLayoutConfig, SafeViewportRect } from '../../game/hudLayout';
import type { CameraMode } from '../../graphics/sceneManager';
import { useMatchHudControls } from '../../hooks/useMatchHudControls';
import { BOMBER_ONE_CREW, STORY_LORE, STORY_SECTORS, getStorySectorDef } from '../../game/story/storyData';
import {
  cancelStoryDropIn,
  confirmStoryDropIn,
  cycleStoryDropIn,
  launchStoryShipFromStation,
  respawnStoryPlayerInShip,
} from '../../game/story/storyEngine';
import { STORY_MAX_PLAYERS, type StoryCampaignSave, type StorySectorId, type StoryShipStationId } from '../../game/story/storyTypes';
import type { GameSettings } from '../../game/types';
import { hudSnapshotStore } from '../../game/hud/hudSnapshotStore';
import { uiAudio } from '../../audio/gameAudioBridge';
import { renderHudPortraitUrl } from '../hud/PlayerStatusPanel';
import { ControlsQuickPopover } from '../hud/MatchTopControls';
import { StoryTouchControls } from './StoryTouchControls';
import { StoryTradeModal } from './StoryTradeModal';

interface StoryShipBridgeScreenProps {
  settings: GameSettings;
  save: StoryCampaignSave;
  gameStateRef?: MutableRefObject<GameState | null>;
  hudLayout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  showGamepad: boolean;
  cameraMode: CameraMode;
  onUpdateHudLayout: (nextLayout: HUDLayoutConfig) => void;
  onToggleGamepad: () => void;
  onOpenSettings: () => void;
  onLandInSector: (sectorId: StorySectorId) => void;
  onExitToModeSelect: () => void;
  onCycleCamera?: () => void;
  onStationModalChange?: (isOpen: boolean) => void;
}

export const StoryShipBridgeScreen: React.FC<StoryShipBridgeScreenProps> = ({
  settings,
  save,
  gameStateRef,
  hudLayout,
  safeRect,
  showGamepad,
  cameraMode,
  onUpdateHudLayout,
  onToggleGamepad,
  onOpenSettings,
  onLandInSector,
  onExitToModeSelect,
  onCycleCamera,
  onStationModalChange,
}) => {
  const [tradeOpen, setTradeOpen] = useState(false);
  const [showControlsMenu, setShowControlsMenu] = useState(false);
  const isPt = settings.language === 'pt';
  const clearedSet = useMemo(() => new Set(save.clearedSectors), [save.clearedSectors]);

  const defaultSectorId = useMemo<StorySectorId>(() => {
    const firstPending = STORY_SECTORS.find((s) => !clearedSet.has(s.id));
    if (firstPending) return firstPending.id;
    return save.currentSectorId || STORY_SECTORS[0].id;
  }, [clearedSet, save.currentSectorId]);

  const [selectedSectorId, setSelectedSectorId] = useState<StorySectorId>(defaultSectorId);
  const [activeStation, setActiveStation] = useState<StoryShipStationId | null>(null);
  const [hudSnap, setHudSnap] = useState(() => hudSnapshotStore.getLastHudSnapshot());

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
  } = useMatchHudControls(hudSnap, cameraMode);

  const cameraLabel = (mode: CameraMode) => {
    if (mode === 'overview') return isPt ? 'Base Inteira' : 'Full Station';
    if (mode === 'far') return isPt ? 'Afastada' : 'Far';
    if (mode === 'tactical') return isPt ? 'Tática' : 'Tactical';
    return isPt ? 'Ação' : 'Action';
  };

  useEffect(() => {
    return hudSnapshotStore.subscribeHudSnapshot((snapshot) => {
      setHudSnap(snapshot);
    });
  }, []);

  useEffect(() => {
    onStationModalChange?.(activeStation !== null || tradeOpen);
    return () => {
      onStationModalChange?.(false);
    };
  }, [activeStation, tradeOpen, onStationModalChange]);

  const storyState = hudSnap?.story?.isShipInterior ? hudSnap.story : null;
  const isShipInFlightCutscene =
    Boolean(storyState) &&
    (storyState!.phase === 'landing' ||
      storyState!.phase === 'boarding' ||
      storyState!.phase === 'takeoff' ||
      storyState!.phase === 'ready_for_sector');
  const nearbyStationId = storyState?.nearbyStationId ?? null;
  const nearbyStation = useMemo(
    () => storyState?.interiorStations.find((st) => st.id === nearbyStationId) ?? null,
    [storyState?.interiorStations, nearbyStationId]
  );

  const liveHumans = useMemo(
    () => (hudSnap?.players ? hudSnap.players.filter((p) => !p.isAi).sort((a, b) => a.id - b.id) : []),
    [hudSnap?.players]
  );

  const partyChars = useMemo(
    () =>
      liveHumans.length > 0
        ? liveHumans.map((h) => h.character)
        : Array.isArray(save.partyCharacters) && save.partyCharacters.length > 0
        ? save.partyCharacters
        : [save.pilotCharacter],
    [liveHumans, save.partyCharacters, save.pilotCharacter]
  );

  const fallenHumans = useMemo(
    () => liveHumans.filter((h) => !h.isAlive),
    [liveHumans]
  );

  const pendingDropIn = storyState?.pendingDropIn ?? null;
  const pendingCharId = pendingDropIn
    ? VALID_CHARACTER_IDS[pendingDropIn.selectedIndex % VALID_CHARACTER_IDS.length]
    : null;
  const pendingCharDef = pendingCharId ? CHARACTERS[pendingCharId] : null;

  // Keyboard interaction: E / Space opens P1's nearby station; Enter only in solo so P2 Enter never hijacks P1
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && activeStation !== null) {
        e.preventDefault();
        uiAudio.playCancel();
        setActiveStation(null);
        return;
      }
      const confirmKey =
        e.code === 'KeyE' ||
        e.code === 'Space' ||
        (partyChars.length === 1 && e.code === 'Enter');
      if (activeStation === null && nearbyStationId && !isShipInFlightCutscene && confirmKey) {
        e.preventDefault();
        uiAudio.playSelect();
        setActiveStation(nearbyStationId === 'ship_launch' ? 'star_map' : nearbyStationId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStation, nearbyStationId, isShipInFlightCutscene, partyChars.length]);

  const selectedSector = useMemo(() => getStorySectorDef(selectedSectorId), [selectedSectorId]);
  const isSelectedCleared = clearedSet.has(selectedSector.id);
  const allCleared = save.clearedSectors.length >= STORY_SECTORS.length;
  const pilotDef = CHARACTERS[save.pilotCharacter];

  return (
    <div className="relative w-full h-[100dvh] flex flex-col justify-between pointer-events-none select-none overflow-hidden text-slate-100">
      {/* Top Non-Intrusive Interior Deck Bar */}
      <header className="relative z-20 w-full px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 pointer-events-none">
        {/* Party Pilots + Campaign Summary */}
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#07152E]/92 border-2 border-[#1E3A8A] shadow-xl pointer-events-auto">
          <div className="flex items-center -space-x-2 shrink-0">
            {partyChars.map((cid, idx) => (
              <img
                key={`${cid}_${idx}`}
                src={renderHudPortraitUrl(cid, CHARACTERS[cid]?.visorColor || '#38bdf8', true)}
                alt={CHARACTERS[cid]?.name || cid}
                className="w-9 h-9 rounded-lg object-cover border-2 border-[#38BDF8] bg-[#08152F]"
              />
            ))}
          </div>
          <div className="min-w-0">
            <div className="font-arcade text-xs sm:text-sm text-white uppercase tracking-wide truncate">
              {isPt ? 'ESTAÇÃO ÓRBITA ALPHA' : 'ORBITAL STATION ALPHA'} · {partyChars.length > 1 ? `${partyChars.length}P CO-OP` : pilotDef.name}
            </div>
            <div className="font-ui font-bold text-[10px] sm:text-[11px] text-[#7DD3FC] uppercase">
              {save.clearedSectors.length}/{STORY_SECTORS.length}{' '}
              {isPt ? 'SETORES LIBERADOS' : 'SECTORS CLEARED'}
              {partyChars.length > 1 ? (isPt ? ' · P1 DEFINE A ROTA' : ' · P1 SETS ROUTE') : ` · B:${save.upgrades.maxBombs} F:${save.upgrades.fireRadius}`}
            </div>
          </div>
        </div>

        {/* Station Quick Tabs + Camera & Exit */}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              setActiveStation('star_map');
            }}
            className="h-9 px-3 rounded-xl mb-btn-gold font-ui font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>{isPt ? 'MAPA GALÁCTICO' : 'STAR MAP'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              setActiveStation('arsenal');
            }}
            className="h-9 px-3 rounded-xl bg-[#08152F]/92 hover:bg-[#1E3A8A] border-2 border-[#38BDF8]/60 text-white font-ui font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <Package className="w-4 h-4 text-[#38BDF8]" />
            <span className="hidden sm:inline">{isPt ? 'ARSENAL' : 'ARMORY'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              setActiveStation('crew_comms');
            }}
            className="h-9 px-3 rounded-xl bg-[#08152F]/92 hover:bg-[#1E3A8A] border-2 border-emerald-400/60 text-white font-ui font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">{isPt ? 'TRIPULAÇÃO' : 'CREW'}</span>
          </button>

          {partyChars.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                uiAudio.playSelect();
                setTradeOpen(true);
              }}
              className="h-9 px-3 rounded-xl bg-[#08152F]/92 hover:bg-[#1E3A8A] border-2 border-[#FACC15]/70 text-[#FACC15] font-ui font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span className="hidden sm:inline">{isPt ? 'TROCAS' : 'TRADE'}</span>
            </button>
          )}

          {onCycleCamera && (
            <button
              type="button"
              onClick={onCycleCamera}
              title={`${isPt ? 'Câmera' : 'Camera'}: ${cameraLabel(cameraMode)} (C)`}
              className="h-9 px-2.5 rounded-xl bg-[#08152F]/92 hover:bg-[#1E3A8A] border-2 border-[#38BDF8]/45 text-white flex items-center gap-1.5 font-ui font-black text-[10px] uppercase cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#38BDF8]" />
              <span className="hidden lg:inline">{cameraLabel(cameraMode)}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              setShowControlsMenu((prev) => !prev);
            }}
            title={isPt ? 'Controles' : 'Controls'}
            className={`h-9 w-9 rounded-xl border-2 flex items-center justify-center cursor-pointer ${
              showControlsMenu
                ? 'bg-[#1E3A8A] border-[#FACC15] text-[#FACC15]'
                : 'bg-[#08152F]/92 hover:bg-[#1E3A8A] border-white/25 text-white'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              setShowControlsMenu(false);
              onOpenSettings();
            }}
            title={isPt ? 'Configurações & Layout HUD' : 'Settings & HUD Layout'}
            className="h-9 w-9 rounded-xl bg-[#08152F]/92 hover:bg-[#1E3A8A] border-2 border-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            data-back-button="true"
            onClick={() => {
              uiAudio.playCancel();
              onExitToModeSelect();
            }}
            className="h-9 px-3 rounded-xl bg-[#2A0B14]/92 hover:bg-[#4C1020] border-2 border-rose-500/70 text-rose-100 flex items-center gap-1.5 font-ui font-black text-xs uppercase cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            <span>{isPt ? 'SAIR DA ESTAÇÃO' : 'LEAVE STATION'}</span>
          </button>
        </div>
      </header>

      {/* Top-Left Fallen Players Waiting for START Respawn + Drop-In Hint */}
      <div className="fixed top-[68px] left-3 sm:left-5 z-20 flex flex-col gap-1.5 pointer-events-none">
        {fallenHumans.map((fh) => {
          const fDef = CHARACTERS[fh.character] || CHARACTERS.vektor;
          return (
            <button
              key={fh.id}
              type="button"
              onClick={() => {
                const live = gameStateRef?.current;
                if (live && respawnStoryPlayerInShip(live, fh.id)) {
                  hudSnapshotStore.publishHudSnapshot({ ...live });
                }
              }}
              className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-950/92 border-2 border-rose-500 text-rose-100 shadow-lg cursor-pointer hover:bg-rose-900"
            >
              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="font-arcade text-[10px] text-[#FFD014]">P{fh.id}</span>
              <span className="font-ui font-black text-xs uppercase">{fDef.name}</span>
              <span className="font-ui font-bold text-[10px] text-rose-200 uppercase">
                · {isPt ? '[START] RESPAWNAR' : '[START] RESPAWN'}
              </span>
            </button>
          );
        })}

        {partyChars.length < STORY_MAX_PLAYERS && !pendingDropIn && !isShipInFlightCutscene && (
          <div className="px-2.5 py-1 rounded-lg bg-[#040B1A]/85 border border-[#38BDF8]/40 font-ui font-bold text-[10px] text-[#7DD3FC] uppercase">
            {isPt
              ? `APERTE START P/ ENTRAR (${partyChars.length}/${STORY_MAX_PLAYERS})`
              : `PRESS START TO JOIN (${partyChars.length}/${STORY_MAX_PLAYERS})`}
          </div>
        )}
      </div>

      {/* Centered Drop-In Mecha Name Selector Bar (Press Start inside ship when < 6 players) */}
      {pendingDropIn && pendingCharDef && (
        <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none px-4">
          <div className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl border-[3px] border-[#FFD014] bg-[#07152E]/95 shadow-2xl">
            <button
              type="button"
              onClick={() => {
                const live = gameStateRef?.current;
                if (live) {
                  cycleStoryDropIn(live, -1);
                  hudSnapshotStore.publishHudSnapshot({ ...live });
                }
              }}
              className="w-9 h-9 rounded-xl bg-[#0F244A] hover:bg-[#1E3A8A] border border-[#38BDF8]/60 flex items-center justify-center text-white cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="min-w-[180px] text-center px-2">
              <div className="font-ui font-black text-[10px] text-[#7DD3FC] uppercase tracking-wider">
                {isPt ? 'ESCOLHA SEU MECHA' : 'CHOOSE YOUR MECHA'}
              </div>
              <div className="font-arcade text-lg text-[#FFD014] uppercase leading-tight">
                {pendingCharDef.name}
              </div>
              <div className="font-ui font-bold text-[9px] text-slate-300 uppercase mt-0.5">
                {isPt ? 'BOTÃO DE BOMBA CONFIRMA' : 'BOMB BUTTON TO SPAWN'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const live = gameStateRef?.current;
                if (live) {
                  cycleStoryDropIn(live, 1);
                  hudSnapshotStore.publishHudSnapshot({ ...live });
                }
              }}
              className="w-9 h-9 rounded-xl bg-[#0F244A] hover:bg-[#1E3A8A] border border-[#38BDF8]/60 flex items-center justify-center text-white cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const live = gameStateRef?.current;
                if (live && confirmStoryDropIn(live)) {
                  hudSnapshotStore.publishHudSnapshot({ ...live });
                }
              }}
              className="h-9 px-3 rounded-xl mb-btn-gold font-ui font-black text-xs uppercase flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isPt ? 'ENTRAR' : 'JOIN'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const live = gameStateRef?.current;
                if (live) {
                  cancelStoryDropIn(live);
                  hudSnapshotStore.publishHudSnapshot({ ...live });
                }
              }}
              className="w-9 h-9 rounded-xl bg-rose-950 hover:bg-rose-900 border border-rose-500/70 flex items-center justify-center text-rose-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Interactive Proximity Prompt / Deck Exploration Hint */}
      {!activeStation && !tradeOpen && !pendingDropIn && !isShipInFlightCutscene && (
        <div className="relative z-20 pb-5 px-4 flex flex-col items-center gap-2 pointer-events-none">
          {nearbyStation ? (
            <button
              type="button"
              onClick={() => {
                uiAudio.playSelect();
                setActiveStation(nearbyStation.id === 'ship_launch' ? 'star_map' : nearbyStation.id);
              }}
              className="pointer-events-auto px-6 py-3 rounded-xl mb-btn-gold font-ui font-black text-sm uppercase flex items-center gap-2.5 cursor-pointer shadow-2xl hover:scale-105 transition-transform"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isPt
                  ? `[E] ${nearbyStation.id === 'ship_launch' ? 'EMBARCAR NA' : 'ABRIR'} ${nearbyStation.labelPt.toUpperCase()}`
                  : `[E] ${nearbyStation.id === 'ship_launch' ? 'BOARD' : 'OPEN'} ${nearbyStation.labelEn.toUpperCase()}`}
              </span>
            </button>
          ) : (
            <div className="px-4 py-1.5 rounded-xl bg-[#040B1A]/90 border border-[#38BDF8]/40 font-ui font-bold text-xs text-slate-200 text-center shadow-lg">
              {partyChars.length > 1
                ? isPt
                  ? 'Todos podem explorar a Estação Espacial! P1 embarca na Bomber-One ou usa o Mapa Estelar para decolar.'
                  : 'Everyone can explore the Space Station! P1 boards Bomber-One or uses the Star Map to launch.'
                : isPt
                ? 'Explore a Estação Espacial (WASD / Setas) e use a rampa da Bomber-One ou o Mapa Estelar para sair em missão.'
                : 'Walk around the Space Station (WASD / Arrows) and use Bomber-One’s ramp or the Star Map to launch.'}
            </div>
          )}
        </div>
      )}

      {/* Camera Mode Toast */}
      {cameraToast && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-1 rounded-lg bg-[#040B1A]/92 border border-[#38BDF8]/65 font-ui font-black text-xs text-white uppercase shadow-lg"
          style={{ top: `${Math.max(64, safeRect.top + 56)}px` }}
        >
          {isPt ? `Câmera: ${cameraLabel(cameraToast)}` : `Camera: ${cameraLabel(cameraToast)}`}
        </div>
      )}

      {/* Persistent Unified Story Touch Controls (identical position/size to planetary sectors) */}
      {!activeStation && !tradeOpen && !pendingDropIn && !isShipInFlightCutscene && showGamepad && (
        <StoryTouchControls
          hudLayout={hudLayout}
          safeRect={safeRect}
          player={activeHumanPlayer}
          playerCount={Math.max(1, partyChars.length)}
          isPt={isPt}
          isShipInterior
          canStationInteract={Boolean(nearbyStation)}
          onStationInteract={() => {
            if (!nearbyStation) return;
            uiAudio.playSelect();
            setActiveStation(nearbyStation.id === 'ship_launch' ? 'star_map' : nearbyStation.id);
          }}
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
      {showControlsMenu && !activeStation && !tradeOpen && (
        <ControlsQuickPopover
          isPt={isPt}
          showGamepad={showGamepad}
          joystickSensitivity={hudLayout.joystickSensitivity}
          onToggleGamepad={onToggleGamepad}
          onChangeSensitivity={(val) =>
            onUpdateHudLayout({ ...hudLayout, joystickSensitivity: val })
          }
          onClose={() => setShowControlsMenu(false)}
        />
      )}

      {/* Active Station Overlay Modal */}
      {(activeStation === 'star_map' || activeStation === 'ship_launch') && (
        <div className="fixed inset-0 z-40 bg-[#040B1A]/82 flex items-center justify-center p-3 sm:p-5 pointer-events-auto">
          <div className="w-full max-w-[1280px] max-h-[92dvh] rounded-2xl border-[3px] border-[#1E3A8A] bg-[#08152F] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 sm:px-5 py-3 bg-[#040B1A] border-b border-white/15 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Compass className="w-5 h-5 text-[#FACC15]" />
                <h2 className="font-arcade text-sm sm:text-base text-white uppercase">
                  {isPt ? 'MAPA ESTELAR HOLOGRÁFICO · P1 ESCOLHE O DESTINO' : 'HOLOGRAPHIC STAR MAP · P1 CHOOSES DESTINATION'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  uiAudio.playCancel();
                  setActiveStation(null);
                }}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="flex-1 min-h-0 p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-y-auto">
              {/* Interactive Star Map (7 cols) */}
              <div className="lg:col-span-7 relative min-h-[320px] rounded-2xl border-2 border-[#1E3A8A] bg-[#060F24] overflow-hidden">
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  {STORY_SECTORS.map((sec, idx) => {
                    if (idx === 0) return null;
                    const prev = STORY_SECTORS[idx - 1];
                    const bothCleared = clearedSet.has(prev.id) && clearedSet.has(sec.id);
                    return (
                      <line
                        key={`${prev.id}_${sec.id}`}
                        x1={prev.mapCoord.x}
                        y1={prev.mapCoord.y}
                        x2={sec.mapCoord.x}
                        y2={sec.mapCoord.y}
                        stroke={bothCleared ? '#34D399' : '#38BDF8'}
                        strokeOpacity={bothCleared ? 0.68 : 0.28}
                        strokeWidth={bothCleared ? 0.55 : 0.4}
                        strokeDasharray={bothCleared ? undefined : '1.4 1.2'}
                      />
                    );
                  })}
                </svg>

                {STORY_SECTORS.map((sec) => {
                  const cleared = clearedSet.has(sec.id);
                  const isSelected = selectedSector.id === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        uiAudio.playMove();
                        setSelectedSectorId(sec.id);
                      }}
                      style={{ left: `${sec.mapCoord.x}%`, top: `${sec.mapCoord.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 cursor-pointer focus:outline-none z-10"
                    >
                      <div
                        className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-transform duration-200 ${
                          isSelected
                            ? 'scale-125 ring-4 ring-[#FACC15]'
                            : 'hover:scale-115 ring-2 ring-white/30'
                        }`}
                        style={{
                          background: `radial-gradient(circle at 32% 30%, #ffffff99, ${sec.planetColor} 58%, #040B1A 98%)`,
                          boxShadow: isSelected
                            ? `0 0 18px ${sec.planetColor}`
                            : `0 0 10px ${sec.planetColor}66`,
                        }}
                      >
                        <span className="font-arcade text-[10px] sm:text-xs text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                          {sec.order}
                        </span>
                        {cleared && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 fill-[#040B1A] absolute -top-1 -right-1" />
                        )}
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded font-ui font-black text-[9px] sm:text-[10px] uppercase whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#FACC15] text-[#08152F]'
                            : 'bg-[#040B1A]/90 text-slate-200 border border-white/15'
                        }`}
                      >
                        {sec.sectorCode}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sector Briefing & Boss Intel (5 cols) */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                {allCleared && (
                  <div className="rounded-xl border-2 border-[#FACC15] bg-amber-950/90 p-3 text-amber-100 space-y-1">
                    <div className="flex items-center gap-2 font-arcade text-xs text-[#FACC15]">
                      <Trophy className="w-4 h-4" />
                      <span>{isPt ? STORY_LORE.epilogueTitlePt : STORY_LORE.epilogueTitleEn}</span>
                    </div>
                    <p className="font-ui text-xs leading-snug text-amber-100/90">
                      {isPt ? STORY_LORE.epilogueBodyPt : STORY_LORE.epilogueBodyEn}
                    </p>
                  </div>
                )}

                <div className="rounded-xl bg-[#040B1A] border border-white/15 p-3.5 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-ui font-black text-[10px] uppercase text-[#38BDF8]">
                      {selectedSector.sectorCode} ·{' '}
                      {isPt ? selectedSector.planetTitlePt : selectedSector.planetTitleEn}
                    </div>
                    <h3 className="font-arcade text-base sm:text-lg text-white mt-0.5">
                      {isPt ? selectedSector.namePt : selectedSector.nameEn}
                    </h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-ui font-black text-[10px] uppercase border ${
                      isSelectedCleared
                        ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                        : 'bg-rose-950 border-rose-500 text-rose-300'
                    }`}
                  >
                    {isSelectedCleared ? (isPt ? 'LIBERADO' : 'CLEARED') : isPt ? 'HOSTIL' : 'HOSTILE'}
                  </span>
                </div>

                <div className="rounded-xl bg-[#040B1A] border border-white/10 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 font-ui font-black text-[10px] uppercase text-[#FACC15]">
                    <Radio className="w-3.5 h-3.5" />
                    <span>{isPt ? 'TRANSMISSÃO' : 'BRIEFING'}</span>
                  </div>
                  <p className="font-ui text-xs text-slate-200 leading-relaxed">
                    {isSelectedCleared
                      ? isPt
                        ? selectedSector.clearanceLorePt
                        : selectedSector.clearanceLoreEn
                      : isPt
                      ? selectedSector.briefingPt
                      : selectedSector.briefingEn}
                  </p>
                </div>

                {/* Boss + Garrison Stats */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white/5 border border-rose-500/40 p-2.5">
                    <div className="font-ui font-black text-[10px] uppercase text-rose-300 flex items-center gap-1">
                      <Skull className="w-3.5 h-3.5" />
                      <span>{isPt ? 'CHEFE DO SETOR' : 'SECTOR BOSS'}</span>
                    </div>
                    <div className="font-ui font-extrabold text-xs text-white mt-1 truncate">
                      {isPt ? selectedSector.boss.namePt : selectedSector.boss.nameEn}
                    </div>
                    <div className="font-ui font-bold text-[10px] text-rose-300 mt-0.5">
                      {selectedSector.boss.hp} HP · Nv.{selectedSector.threatLevel}
                    </div>
                  </div>

                  <div className="rounded-xl bg-white/5 border border-[#38BDF8]/40 p-2.5">
                    <div className="font-ui font-black text-[10px] uppercase text-[#38BDF8] flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      <span>{isPt ? 'TROPA MECÂNICA' : 'MECHA SWARM'}</span>
                    </div>
                    <div className="font-ui font-extrabold text-xs text-white mt-1">
                      {selectedSector.enemies.length} {isPt ? 'Bots Temáticos' : 'Themed Bots'}
                    </div>
                    <div className="font-ui font-bold text-[10px] text-slate-300 mt-0.5 truncate">
                      {isPt ? selectedSector.recommendedOrderHintPt : selectedSector.recommendedOrderHintEn}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {selectedSector.enemies.map((en, i) => (
                    <div
                      key={`${selectedSector.id}_en_${i}`}
                      className="rounded-lg bg-[#040B1A] border border-white/10 px-2 py-1 flex items-center justify-between gap-1.5"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: en.primaryColor }}
                        />
                        <span className="font-ui font-bold text-[11px] text-slate-100 truncate">
                          {isPt ? en.namePt : en.nameEn}
                        </span>
                      </div>
                      <span className="font-ui font-black text-[10px] text-rose-300 shrink-0">
                        {en.hp} HP
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  data-autofocus="true"
                  onClick={() => {
                    uiAudio.playSelect();
                    setActiveStation(null);
                    const live = gameStateRef?.current;
                    if (live?.story?.isShipInterior && launchStoryShipFromStation(live, selectedSector.id)) {
                      hudSnapshotStore.publishHudSnapshot({ ...live });
                    } else {
                      onLandInSector(selectedSector.id);
                    }
                  }}
                  className="mt-auto w-full py-3.5 px-5 rounded-xl mb-btn-gold font-ui font-black text-sm uppercase flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Rocket className="w-4 h-4" />
                  <span>
                    {isSelectedCleared
                      ? isPt
                        ? `DECOLAR P/ ${selectedSector.sectorCode}`
                        : `LAUNCH TO ${selectedSector.sectorCode}`
                      : isPt
                      ? `DECOLAR PARA ${selectedSector.planetTitlePt}`
                      : `LAUNCH TO ${selectedSector.planetTitleEn}`}
                  </span>
                  <Navigation className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeStation === 'arsenal' && (
        <div className="fixed inset-0 z-40 bg-[#040B1A]/82 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-lg rounded-2xl border-[3px] border-[#38BDF8] bg-[#08152F] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-[#38BDF8]" />
                <h2 className="font-arcade text-base text-white uppercase">
                  {isPt ? 'ARSENAL DO PILOTO' : 'PILOT ARMORY'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveStation(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="flex items-center gap-3.5 bg-[#040B1A] p-3.5 rounded-xl border border-white/10">
              <img
                src={renderHudPortraitUrl(save.pilotCharacter, pilotDef.visorColor, true)}
                alt={pilotDef.name}
                className="w-14 h-14 rounded-xl object-cover border-2 border-[#38BDF8]"
              />
              <div>
                <div className="font-arcade text-base text-white">{pilotDef.name}</div>
                <div className="font-ui font-bold text-xs text-[#7DD3FC]">
                  {isPt ? pilotDef.abilityNamePt : pilotDef.abilityNameEn}
                </div>
                <div className="font-ui text-xs text-slate-300 mt-1">
                  BOMB {save.upgrades.maxBombs} · FIRE {save.upgrades.fireRadius} · SPEED{' '}
                  {save.upgrades.speed.toFixed(1)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-ui font-black text-xs uppercase">
              <div className="rounded-lg bg-white/5 border border-white/10 p-2.5 text-center">
                <div className="text-[10px] text-slate-400">{isPt ? 'SETORES' : 'SECTORS'}</div>
                <div className="text-base text-emerald-300 mt-0.5">
                  {save.clearedSectors.length}/{STORY_SECTORS.length}
                </div>
              </div>
              <div className="rounded-lg bg-white/5 border border-white/10 p-2.5 text-center">
                <div className="text-[10px] text-slate-400">{isPt ? 'CHEFES' : 'BOSSES'}</div>
                <div className="text-base text-[#FACC15] mt-0.5">{save.totalBossesDefeated}</div>
              </div>
              <div className="rounded-lg bg-white/5 border border-white/10 p-2.5 text-center">
                <div className="text-[10px] text-slate-400">{isPt ? 'INIMIGOS' : 'BOTS'}</div>
                <div className="text-base text-rose-300 mt-0.5">{save.totalEnemiesDefeated}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-ui font-black text-xs uppercase">
              {save.upgrades.hasHeart && (
                <span className="px-2.5 py-1 rounded bg-rose-950 border border-rose-500 text-rose-200 flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 fill-rose-400" /> {isPt ? 'ESCUDO CORAÇÃO' : 'HEART SHIELD'}
                </span>
              )}
              {save.upgrades.hasKick && <span className="px-2.5 py-1 rounded bg-slate-800 border border-sky-500">KICK</span>}
              {save.upgrades.hasThrow && <span className="px-2.5 py-1 rounded bg-slate-800 border border-sky-500">GLOVE</span>}
              {save.upgrades.hasPunch && <span className="px-2.5 py-1 rounded bg-slate-800 border border-amber-500">PUNCH</span>}
              {save.upgrades.hasPierce && <span className="px-2.5 py-1 rounded bg-slate-800 border border-orange-500">PIERCE</span>}
              {save.upgrades.hasRemote && <span className="px-2.5 py-1 rounded bg-slate-800 border border-emerald-500">REMOTE</span>}
              {save.upgrades.mount && (
                <span className="px-2.5 py-1 rounded bg-indigo-950 border border-indigo-400">
                  {save.upgrades.mount.replace('_', ' ')}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {activeStation === 'crew_comms' && (
        <div className="fixed inset-0 z-40 bg-[#040B1A]/82 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-xl rounded-2xl border-[3px] border-emerald-400 bg-[#08152F] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                <h2 className="font-arcade text-base text-white uppercase">
                  {isPt ? 'TRIPULAÇÃO DA BOMBER-ONE' : 'BOMBER-ONE CREW'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveStation(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>

            <div className="space-y-2.5">
              {BOMBER_ONE_CREW.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-[#040B1A] border border-white/10 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: c.primaryColor }}
                      />
                      <span className="font-ui font-black text-xs text-white uppercase">
                        {isPt ? c.namePt : c.nameEn}
                      </span>
                    </div>
                    <span className="font-ui font-bold text-[10px] text-[#38BDF8] uppercase">
                      {isPt ? c.rolePt : c.roleEn}
                    </span>
                  </div>
                  <p className="font-ui text-xs text-slate-200 leading-relaxed">
                    "{isPt ? c.linePt : c.lineEn}"
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeStation === 'airlock' && (
        <div className="fixed inset-0 z-40 bg-[#040B1A]/82 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-2xl border-[3px] border-rose-500 bg-[#08152F] p-5 shadow-2xl text-center space-y-4">
            <h2 className="font-arcade text-base text-white uppercase">
              {isPt ? 'COMPORTA DE SAÍDA' : 'AIRLOCK EXIT'}
            </h2>
            <p className="font-ui text-xs text-slate-300">
              {isPt
                ? 'Seu progresso da campanha está salvo. Deseja retornar ao menu de modos?'
                : 'Your campaign progress is saved. Return to the mode select menu?'}
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  uiAudio.playSelect();
                  setActiveStation(null);
                  onExitToModeSelect();
                }}
                className="w-full py-3 rounded-xl mb-btn-red font-ui font-black text-xs uppercase cursor-pointer"
              >
                {isPt ? 'SAIR PARA SELEÇÃO DE MODOS' : 'EXIT TO MODE SELECT'}
              </button>
              <button
                type="button"
                onClick={() => setActiveStation(null)}
                className="w-full py-3 rounded-xl mb-btn-ice font-ui font-black text-xs uppercase cursor-pointer"
              >
                {isPt ? 'PERMANECER NA ESTAÇÃO' : 'STAY ON STATION'}
              </button>
            </div>
          </div>
        </div>
      )}
      {tradeOpen && (
        <StoryTradeModal
          isPt={isPt}
          gameState={gameStateRef?.current ?? hudSnap}
          onClose={() => setTradeOpen(false)}
        />
      )}
    </div>
  );
};
