/**
 * MechaBombers - Deathmatch & Defense Arena Selection Screen
 * Step 5 of match creation for Deathmatch & Defensive modes.
 * Matches Battle ArenaSelect's framed 3D stage display style, showing all 10 open rectangular arenas.
 */

import React, { useEffect, useMemo, useRef } from 'react';
import { GameSettings } from '../game/types';
import {
  AVAILABLE_DEATHMATCH_ARENAS,
  DeathmatchArenaId,
  DeathmatchSettings,
  getDeathmatchArenaDefinition,
  getDeathmatchDimensions,
} from '../game/deathmatch';
import { inputManager } from '../game/inputManager';
import { appResourceManager } from '../graphics/appResourceManager';
import { uiAudio } from '../audio/gameAudioBridge';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Factory,
  Flame,
  Ghost,
  Gift,
  Play,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Trees,
  Wifi,
  Zap,
} from 'lucide-react';
import { ArenaPreview3D } from './ArenaPreview3D';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';

interface DeathmatchArenaSelectProps {
  settings: GameSettings;
  dmSettings: DeathmatchSettings;
  onUpdateDmSettings: (next: DeathmatchSettings) => void;
  onStartDeathmatch: () => void;
  onBack: () => void;
}

const ARENA_ICONS: Record<DeathmatchArenaId, React.ReactNode> = {
  meadow: <Trees className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600" />,
  lava: <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-orange-600" />,
  factory: <Factory className="w-4 h-4 sm:w-5 sm:h-5 text-blue-700" />,
  desert: <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600" />,
  cyberpunk: <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-600" />,
  ice_castle: <Snowflake className="w-4 h-4 sm:w-5 sm:h-5 text-sky-600" />,
  space_station: <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />,
  toxic_sewer: <Skull className="w-4 h-4 sm:w-5 sm:h-5 text-lime-600" />,
  candy_park: <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-pink-600" />,
  haunted_graveyard: <Ghost className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-700" />,
};

export const DeathmatchArenaSelect: React.FC<DeathmatchArenaSelectProps> = ({
  settings,
  dmSettings,
  onUpdateDmSettings,
  onStartDeathmatch,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const isDefense = dmSettings.modeVariant === 'defense';
  const isOnline = dmSettings.connectivity === 'online';
  const dims = getDeathmatchDimensions(dmSettings.sizePreset);

  const selectedArena = useMemo(
    () => getDeathmatchArenaDefinition(dmSettings.arenaId),
    [dmSettings.arenaId]
  );

  const arenaIndex = Math.max(
    0,
    AVAILABLE_DEATHMATCH_ARENAS.findIndex((a) => a.id === selectedArena.id)
  );

  // Preload active & neighboring arena assets
  useEffect(() => {
    void appResourceManager.preloadArenaAssets(selectedArena.theme);
    const nextArena =
      AVAILABLE_DEATHMATCH_ARENAS[(arenaIndex + 1) % AVAILABLE_DEATHMATCH_ARENAS.length];
    const prevArena =
      AVAILABLE_DEATHMATCH_ARENAS[
        (arenaIndex - 1 + AVAILABLE_DEATHMATCH_ARENAS.length) % AVAILABLE_DEATHMATCH_ARENAS.length
      ];
    const timer = window.setTimeout(() => {
      if (nextArena) void appResourceManager.preloadArenaAssets(nextArena.theme);
      if (prevArena) void appResourceManager.preloadArenaAssets(prevArena.theme);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [selectedArena.theme, arenaIndex]);

  const cycleArena = (dir: -1 | 1) => {
    uiAudio.playMove();
    const nextIdx =
      (arenaIndex + dir + AVAILABLE_DEATHMATCH_ARENAS.length) %
      AVAILABLE_DEATHMATCH_ARENAS.length;
    const nextDef = AVAILABLE_DEATHMATCH_ARENAS[nextIdx];
    if (nextDef) {
      onUpdateDmSettings({
        ...dmSettings,
        arenaId: nextDef.id,
      });
    }
  };

  const cycleArenaRef = useRef(cycleArena);
  cycleArenaRef.current = cycleArena;

  useEffect(() => {
    let animId = 0;
    const pollShoulderSwitch = () => {
      const edges = inputManager.pollStageSwitchEdges();
      if (edges.left) {
        cycleArenaRef.current(-1);
      } else if (edges.right) {
        cycleArenaRef.current(1);
      }
      animId = requestAnimationFrame(pollShoulderSwitch);
    };
    animId = requestAnimationFrame(pollShoulderSwitch);
    return () => cancelAnimationFrame(animId);
  }, []);

  const blueCount = dmSettings.participants.filter((p) => p.team === 'blue').length;
  const redCount = dmSettings.participants.filter((p) => p.team === 'red').length;

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-bg-ice text-[#0A1D3B] dark:text-slate-100">
      {/* 1. TOP GLOSSY HEADER BAR */}
      <header className="mb-header-bar w-full px-3 sm:px-5 py-2 flex items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-back-button="true"
            onClick={() => {
              uiAudio.playSelect();
              onBack();
            }}
            className="w-9 h-9 rounded-xl mb-btn-ice flex items-center justify-center cursor-pointer shrink-0"
            title={isPt ? 'Voltar' : 'Back'}
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] dark:text-slate-100 stroke-[2.75]" />
          </button>

          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              onBack();
            }}
            className="hidden sm:flex px-3.5 h-9 rounded-xl mb-btn-ice items-center justify-center font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer shrink-0 whitespace-nowrap"
          >
            {isPt ? 'VOLTAR' : 'BACK'}
          </button>

          <div className="hidden sm:block h-7 w-[2px] bg-[#94A3B8]/60 dark:bg-slate-600/70 mx-0.5 shrink-0" />

          <h1 className="font-ui font-black text-base sm:text-xl md:text-2xl tracking-tight text-[#0A1D3B] dark:text-slate-100 uppercase truncate">
            {isDefense
              ? isPt
                ? 'CENÁRIO · DEFENSIVO'
                : 'STAGE · DEFENSIVE'
              : isPt
              ? 'CENÁRIO · DEATH MATCH'
              : 'STAGE · DEATH MATCH'}
          </h1>

          <ArcadeSpeedStripes className="hidden xl:flex w-44 shrink-0" />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-autofocus="true"
            onClick={() => {
              uiAudio.playTitleStart();
              onStartDeathmatch();
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-5 sm:px-7 py-2 rounded-full mb-btn-gold font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap"
          >
            {isOnline ? (
              <Wifi className="w-4 h-4 text-[#0A1D3B] shrink-0" />
            ) : isDefense ? (
              <Shield className="w-4 h-4 text-[#0A1D3B] shrink-0" />
            ) : (
              <Play className="w-4 h-4 text-[#0A1D3B] fill-current shrink-0" />
            )}
            <span>
              {isOnline
                ? isPt
                  ? 'ABRIR SALA ONLINE'
                  : 'OPEN ONLINE ROOM'
                : isPt
                ? 'JOGAR'
                : 'PLAY'}
            </span>
          </button>
        </div>
      </header>

      {/* 2. FULL-HEIGHT FRAMED 3D OPEN ARENA VIEWPORT */}
      <div className="flex-1 min-h-0 w-full px-3 sm:px-5 py-2.5 sm:py-3.5 flex">
        <div className="relative w-full h-full rounded-[20px] overflow-hidden border-[3px] border-[#0D2E6E] dark:border-[#254885] bg-[#0F172A] shadow-[0_6px_18px_rgba(10,29,59,0.22),inset_0_0_0_2px_rgba(255,255,255,0.45)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.55),inset_0_0_0_1px_rgba(56,189,248,0.25)]">
          {/* Open Rectangular 3D Scenario Display (no center pillars) */}
          <ArenaPreview3D
            theme={selectedArena.theme}
            cols={dims.cols}
            rows={dims.rows}
            showPillars={false}
            language={isPt ? 'pt' : 'en'}
            className="w-full h-full"
          />

          {/* Top-Right Stage Nameplate + Compact Match Summary */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-1.5 pointer-events-none">
            <div className="flex items-center gap-2 px-4 sm:px-5 py-1.5 sm:py-2 rounded-full bg-white/95 dark:bg-[#0f172a]/95 border-2 border-[#0E4A8A] dark:border-[#38bdf8]/70 shadow-[0_4px_12px_rgba(10,29,59,0.25)]">
              {ARENA_ICONS[selectedArena.id]}
              <span className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] dark:text-slate-100 tracking-tight whitespace-nowrap">
                {isPt ? selectedArena.namePt : selectedArena.nameEn}
              </span>
            </div>
            <div className="px-3 py-1 rounded-xl bg-[#07132c]/88 border border-[#38bdf8]/65 text-[10px] sm:text-[11px] font-ui font-bold text-[#e0f2fe] flex items-center gap-2 shadow-[0_3px_10px_rgba(2,6,23,0.4)]">
              <span className="tabular-nums text-[#facc15]">
                {dims.cols}×{dims.rows}
              </span>
              <span className="opacity-50">•</span>
              <span>
                {isPt ? `Azul ${blueCount}×${redCount} Verm.` : `Blue ${blueCount}×${redCount} Red`}
              </span>
              <span className="opacity-50">•</span>
              <span className="tabular-nums">
                {isDefense
                  ? isPt
                    ? 'Torres 500 HP'
                    : '500 HP Towers'
                  : `${Math.floor(dmSettings.durationSec / 60)} min`}
              </span>
            </div>
          </div>

          {/* Left Golden Arrow Button */}
          <button
            type="button"
            onClick={() => cycleArena(-1)}
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-12 h-12 sm:w-16 sm:h-16 rounded-2xl mb-btn-gold flex flex-col items-center justify-center cursor-pointer"
            title={isPt ? 'Cenário anterior (LB / L1)' : 'Previous stage (LB / L1)'}
          >
            <ChevronLeft className="w-7 h-7 sm:w-8 sm:h-8 text-[#0A1D3B] stroke-[3]" />
            <span className="text-[9px] font-ui font-black text-[#0A1D3B]/80 leading-none -mt-1">LB</span>
          </button>

          {/* Right Golden Arrow Button */}
          <button
            type="button"
            onClick={() => cycleArena(1)}
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-12 h-12 sm:w-16 sm:h-16 rounded-2xl mb-btn-gold flex flex-col items-center justify-center cursor-pointer"
            title={isPt ? 'Próximo cenário (RB / R1)' : 'Next stage (RB / R1)'}
          >
            <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8 text-[#0A1D3B] stroke-[3]" />
            <span className="text-[9px] font-ui font-black text-[#0A1D3B]/80 leading-none -mt-1">RB</span>
          </button>

          {/* Bottom-Center Pagination Dots */}
          <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 bg-[#0F1B33]/88 border-2 border-white/85 rounded-full px-3.5 py-2 flex items-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
            {AVAILABLE_DEATHMATCH_ARENAS.map((arena, idx) => {
              const isActive = idx === arenaIndex;
              return (
                <button
                  key={arena.id}
                  type="button"
                  onClick={() => {
                    uiAudio.playMove();
                    onUpdateDmSettings({
                      ...dmSettings,
                      arenaId: arena.id,
                    });
                  }}
                  title={isPt ? arena.namePt : arena.nameEn}
                  className={`rounded-full transition-all cursor-pointer ${
                    isActive
                      ? 'w-3.5 h-3.5 bg-[#FACC15] shadow-[0_0_8px_#FACC15] scale-110'
                      : 'w-2.5 h-2.5 bg-[#E2E8F0]/90 hover:bg-white'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
