/**
 * MechaBombers - Arena Selection Screen
 * Glossy Ice-White / Cobalt-Blue / Golden-Amber Arcade UI with fullscreen framed 3D stage display
 * and Match Rules / Item Pool configuration modals.
 */

import React, { useEffect, useRef, useState } from 'react';
import { ArenaTheme, GameSettings, PowerUpType, DEFAULT_CUSTOM_ITEMS } from '../game/types';
import { ARENAS } from '../game/constants';
import { inputManager } from '../game/inputManager';
import { appResourceManager } from '../graphics/appResourceManager';
import { sessionCoordinator } from '../core/sessionCoordinator';
import { uiAudio } from '../audio/gameAudioBridge';
import {
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Play,
  Settings,
  Trophy,
  Sliders,
  Package,
  Plus,
  Minus,
  Maximize2,
  LayoutGrid,
  Check,
  X,
  RotateCcw,
  Clock,
  Skull,
  Flame,
  Factory,
  Trees,
  Sun,
  Zap,
  Snowflake,
  Sparkles,
  Gift,
  Ghost,
  Wrench,
} from 'lucide-react';
import { PlayerSlotConfig } from './CharacterSelect';
import { ArenaPreview3D } from './ArenaPreview3D';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';

interface ArenaSelectProps {
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  slots: PlayerSlotConfig[];
  onUpdateSlots: (updatedSlots: PlayerSlotConfig[]) => void;
  onStartBattle: () => void;
  onBack: () => void;
}

const THEME_LIST: ArenaTheme[] = [
  'meadow',
  'lava',
  'factory',
  'desert',
  'cyberpunk',
  'ice_castle',
  'space_station',
  'toxic_sewer',
  'candy_park',
  'haunted_graveyard',
];

const THEME_ICONS: Record<ArenaTheme, React.ReactNode> = {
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
  test_room: <Wrench className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />,
};

interface PowerUpItemMeta {
  type: PowerUpType;
  namePt: string;
  nameEn: string;
  badge: string;
  iconBg: string;
}

const POWERUP_CATALOG: PowerUpItemMeta[] = [
  { type: 'bomb_up', namePt: 'Bomba Extra', nameEn: 'Bomb Up', badge: '💣', iconBg: 'bg-slate-200' },
  { type: 'fire_up', namePt: 'Fogo Extra', nameEn: 'Fire Up', badge: '🔥', iconBg: 'bg-orange-100' },
  { type: 'speed_up', namePt: 'Patins de Velocidade', nameEn: 'Speed Up', badge: '⚡', iconBg: 'bg-sky-100' },
  { type: 'full_fire', namePt: 'Fogo Máximo (P)', nameEn: 'Full Fire (P)', badge: '💥', iconBg: 'bg-amber-100' },
  { type: 'bomb_kick', namePt: 'Chute de Bomba', nameEn: 'Bomb Kick', badge: '👟', iconBg: 'bg-indigo-100' },
  { type: 'bomb_throw', namePt: 'Luva Branca (Arremesso)', nameEn: 'White Glove', badge: '🧤', iconBg: 'bg-yellow-100' },
  { type: 'punch', namePt: 'Luva de Boxe (Soco)', nameEn: 'Boxing Glove', badge: '🥊', iconBg: 'bg-rose-100' },
  { type: 'pierce_bomb', namePt: 'Bomba com Espinhos', nameEn: 'Spike Bomb', badge: '⚙️', iconBg: 'bg-purple-100' },
  { type: 'rubber_bomb', namePt: 'Bomba Gelatina', nameEn: 'Rubber Bomb', badge: '🫧', iconBg: 'bg-pink-100' },
  { type: 'heart', namePt: 'Coração Protetor', nameEn: 'Heart Shield', badge: '❤️', iconBg: 'bg-emerald-100' },
  { type: 'skull', namePt: 'Caveira Maldição', nameEn: 'Skull Curse', badge: '💀', iconBg: 'bg-fuchsia-100' },
  { type: 'egg', namePt: 'Ovo de Montável', nameEn: 'Rideable Egg', badge: '🥚', iconBg: 'bg-teal-100' },
];

export const ArenaSelect: React.FC<ArenaSelectProps> = ({
  settings,
  onUpdateSettings,
  onStartBattle,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const selectedTheme = settings.theme || 'meadow';
  const currentArena = ARENAS[selectedTheme] || ARENAS.meadow;
  const arenaSize = settings.arenaSize || 17;
  const arenaMode = settings.arenaMode || 'standard';

  const [showBattleSettings, setShowBattleSettings] = useState(false);
  const [showItemEditor, setShowItemEditor] = useState(false);

  useEffect(() => {
    if (!showBattleSettings && !showItemEditor) return;
    return sessionCoordinator.acquireBlockingModal();
  }, [showBattleSettings, showItemEditor]);

  const themeIndex = THEME_LIST.indexOf(selectedTheme);
  const safeThemeIndex = themeIndex >= 0 ? themeIndex : 0;

  // Smart bounded preloading of active theme + immediate prev/next carousel candidates
  useEffect(() => {
    void appResourceManager.preloadArenaAssets(selectedTheme);
    const nextTheme = THEME_LIST[(safeThemeIndex + 1) % THEME_LIST.length];
    const prevTheme = THEME_LIST[(safeThemeIndex - 1 + THEME_LIST.length) % THEME_LIST.length];
    const idleWin = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | null = null;
    let timerId: number | null = null;
    const queueNeighbors = () => {
      if (nextTheme) void appResourceManager.preloadArenaAssets(nextTheme);
      if (prevTheme) void appResourceManager.preloadArenaAssets(prevTheme);
    };
    if (typeof idleWin.requestIdleCallback === 'function') {
      idleId = idleWin.requestIdleCallback(queueNeighbors, { timeout: 900 });
    } else {
      timerId = window.setTimeout(queueNeighbors, 320);
    }
    return () => {
      if (idleId !== null && typeof idleWin.cancelIdleCallback === 'function') {
        idleWin.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [selectedTheme, safeThemeIndex]);

  const cycleTheme = (dir: -1 | 1) => {
    uiAudio.playMove();
    const nextIdx = (safeThemeIndex + dir + THEME_LIST.length) % THEME_LIST.length;
    const nextTheme = THEME_LIST[nextIdx];
    onUpdateSettings({ theme: nextTheme });
  };

  const cycleThemeRef = useRef(cycleTheme);
  cycleThemeRef.current = cycleTheme;

  // LB / L1 (left) and RB / R1 (right) work exclusively in Arena Select
  useEffect(() => {
    if (showBattleSettings || showItemEditor) return;
    let animId = 0;
    const pollShoulderSwitch = () => {
      const edges = inputManager.pollStageSwitchEdges();
      if (edges.left) {
        cycleThemeRef.current(-1);
      } else if (edges.right) {
        cycleThemeRef.current(1);
      }
      animId = requestAnimationFrame(pollShoulderSwitch);
    };
    animId = requestAnimationFrame(pollShoulderSwitch);
    return () => cancelAnimationFrame(animId);
  }, [showBattleSettings, showItemEditor]);

  const selectThemeAt = (idx: number) => {
    uiAudio.playMove();
    const target = THEME_LIST[idx];
    if (target) onUpdateSettings({ theme: target });
  };

  const currentItems: Record<PowerUpType, number> = {
    ...DEFAULT_CUSTOM_ITEMS,
    ...(settings.customItems || {}),
  };
  const totalItemsCount = Object.values(currentItems).reduce((acc, v) => acc + (v || 0), 0);

  const handleItemCountChange = (itemType: PowerUpType, delta: number) => {
    const curVal = currentItems[itemType] || 0;
    const newVal = Math.max(0, curVal + delta);
    if (delta > 0 && totalItemsCount >= 30) {
      uiAudio.playCancel();
      return;
    }
    uiAudio.playSelect();
    onUpdateSettings({
      customItems: {
        ...currentItems,
        [itemType]: newVal,
      },
    });
  };

  const applyItemPreset = (preset: 'balanced' | 'max_chaos' | 'speed_kick' | 'clear') => {
    uiAudio.playSelect();
    if (preset === 'balanced') {
      onUpdateSettings({ customItems: DEFAULT_CUSTOM_ITEMS });
    } else if (preset === 'max_chaos') {
      onUpdateSettings({
        customItems: {
          bomb_up: 5,
          fire_up: 5,
          speed_up: 4,
          bomb_kick: 3,
          bomb_throw: 3,
          punch: 2,
          full_fire: 1,
          pierce_bomb: 2,
          rubber_bomb: 2,
          heart: 1,
          skull: 1,
          egg: 1,
          remote_bomb: 0,
          vest: 0,
        },
      });
    } else if (preset === 'speed_kick') {
      onUpdateSettings({
        customItems: {
          bomb_up: 4,
          fire_up: 4,
          speed_up: 6,
          bomb_kick: 4,
          bomb_throw: 2,
          punch: 0,
          full_fire: 0,
          pierce_bomb: 0,
          rubber_bomb: 0,
          heart: 0,
          skull: 0,
          egg: 0,
          remote_bomb: 0,
          vest: 0,
        },
      });
    } else if (preset === 'clear') {
      onUpdateSettings({
        customItems: {
          bomb_up: 0,
          fire_up: 0,
          speed_up: 0,
          bomb_kick: 0,
          bomb_throw: 0,
          punch: 0,
          full_fire: 0,
          pierce_bomb: 0,
          rubber_bomb: 0,
          heart: 0,
          skull: 0,
          egg: 0,
          remote_bomb: 0,
          vest: 0,
        },
      });
    }
  };

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-bg-ice text-[#0A1D3B] dark:text-slate-100">
      {/* 1. TOP GLOSSY HEADER BAR */}
      <header className="mb-header-bar w-full px-3 sm:px-5 py-2 flex items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          <button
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
            {isPt ? 'SELEÇÃO DE CENÁRIO' : 'STAGE SELECT'}
          </h1>

          <ArcadeSpeedStripes className="hidden xl:flex w-44 shrink-0" />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              uiAudio.playSelect();
              setShowBattleSettings(true);
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-full mb-btn-blue font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap"
            title={isPt ? 'Configurar Batalha' : 'Match Settings'}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">{isPt ? 'CONFIGURAR BATALHA' : 'MATCH SETTINGS'}</span>
            <span className="md:hidden">{isPt ? 'REGRAS' : 'RULES'}</span>
          </button>

          <button
            data-autofocus="true"
            onClick={() => {
              uiAudio.playSelect();
              onStartBattle();
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-5 sm:px-7 py-2 rounded-full mb-btn-gold font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 text-[#0A1D3B] fill-current shrink-0" />
            <span>{isPt ? 'JOGAR' : 'PLAY'}</span>
          </button>
        </div>
      </header>

      {/* 2. FULL-HEIGHT FRAMED 3D STAGE VIEWPORT */}
      <div className="flex-1 min-h-0 w-full px-3 sm:px-5 py-2.5 sm:py-3.5 flex">
        <div className="relative w-full h-full rounded-[20px] overflow-hidden border-[3px] border-[#0D2E6E] dark:border-[#254885] bg-[#0F172A] shadow-[0_6px_18px_rgba(10,29,59,0.22),inset_0_0_0_2px_rgba(255,255,255,0.45)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.55),inset_0_0_0_1px_rgba(56,189,248,0.25)]">
          {/* Real 3D Game Scenario Display */}
          <ArenaPreview3D
            theme={selectedTheme}
            arenaSize={arenaSize}
            language={isPt ? 'pt' : 'en'}
            className="w-full h-full"
          />

          {/* Top-Right Stage Nameplate + Compact Match Summary */}
          <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 flex flex-col items-end gap-1.5 pointer-events-none">
            <div className="flex items-center gap-2 px-4 sm:px-5 py-1.5 sm:py-2 rounded-full bg-white/95 dark:bg-[#0f172a]/95 border-2 border-[#0E4A8A] dark:border-[#38bdf8]/70 shadow-[0_4px_12px_rgba(10,29,59,0.25)]">
              {THEME_ICONS[selectedTheme]}
              <span className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] dark:text-slate-100 tracking-tight whitespace-nowrap">
                {isPt ? currentArena.namePt : currentArena.nameEn}
              </span>
            </div>
            <div className="px-3 py-1 rounded-xl bg-[#07132c]/88 border border-[#38bdf8]/65 text-[10px] sm:text-[11px] font-ui font-bold text-[#e0f2fe] flex items-center gap-2 shadow-[0_3px_10px_rgba(2,6,23,0.4)]">
              <span className="tabular-nums text-[#facc15]">{arenaSize}×{arenaSize}</span>
              <span className="opacity-50">•</span>
              <span>{arenaMode === 'clean' ? (isPt ? 'Limpa' : 'Clean') : (isPt ? 'Blocos' : 'Standard')}</span>
              <span className="opacity-50">•</span>
              <span className="tabular-nums">{settings.roundsToWin} {isPt ? 'Vitórias' : 'Wins'}</span>
            </div>
          </div>

          {/* Left Golden Arrow Button */}
          <button
            onClick={() => cycleTheme(-1)}
            className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-12 h-12 sm:w-16 sm:h-16 rounded-2xl mb-btn-gold flex flex-col items-center justify-center cursor-pointer"
            title={isPt ? 'Cenário anterior (LB / L1)' : 'Previous stage (LB / L1)'}
          >
            <ChevronLeft className="w-7 h-7 sm:w-8 sm:h-8 text-[#0A1D3B] stroke-[3]" />
            <span className="text-[9px] font-ui font-black text-[#0A1D3B]/80 leading-none -mt-1">LB</span>
          </button>

          {/* Right Golden Arrow Button */}
          <button
            onClick={() => cycleTheme(1)}
            className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-12 h-12 sm:w-16 sm:h-16 rounded-2xl mb-btn-gold flex flex-col items-center justify-center cursor-pointer"
            title={isPt ? 'Próximo cenário (RB / R1)' : 'Next stage (RB / R1)'}
          >
            <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8 text-[#0A1D3B] stroke-[3]" />
            <span className="text-[9px] font-ui font-black text-[#0A1D3B]/80 leading-none -mt-1">RB</span>
          </button>

          {/* Bottom-Center Pagination Dots Pill */}
          <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 bg-[#0F1B33]/88 border-2 border-white/85 rounded-full px-3.5 py-2 flex items-center gap-2 shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
            {THEME_LIST.map((t, idx) => {
              const isActive = idx === safeThemeIndex;
              const def = ARENAS[t];
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => selectThemeAt(idx)}
                  title={isPt ? def.namePt : def.nameEn}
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

      {/* ============================================================ */}
      {/* MODAL: CONFIGURAR BATALHA                                    */}
      {/* ============================================================ */}
      {showBattleSettings && (
        <div className="fixed inset-0 z-50 bg-[#0A1D3B]/80 dark:bg-black/80 flex items-center justify-center p-3 sm:p-6 select-none">
          <div className="mb-panel max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-4 border-b-2 border-[#0F2B5B] dark:border-[#254885] flex items-center justify-between bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] dark:from-[#16223b] dark:to-[#0d1628]">
              <div className="flex items-center gap-2.5">
                <Settings className="w-5 h-5 text-[#1668F0]" />
                <h3 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] dark:text-slate-100 uppercase">
                  {isPt ? 'CONFIGURAR BATALHA' : 'MATCH SETTINGS'}
                </h3>
              </div>
              <button
                data-back-button="true"
                onClick={() => {
                  uiAudio.playCancel();
                  setShowBattleSettings(false);
                }}
                className="p-1.5 mb-btn-ice cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Clean Hairline-Divided Settings Body */}
            <div className="px-4 sm:px-6 py-2 overflow-y-auto divide-y divide-[#CBD5E1] dark:divide-slate-700/80 flex-1 text-xs text-[#0A1D3B] dark:text-slate-100 bg-white dark:bg-[#0f172a]">
              {/* 1. Vitórias para vencer */}
              <div className="py-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs font-ui font-extrabold text-[#0A1D3B] dark:text-slate-100">
                  <span className="flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#D97706]" />
                    <span>{isPt ? 'Vitórias para Vencer a Batalha' : 'Victories to Win Match'}</span>
                  </span>
                  <span className="font-accent tabular-nums text-sm font-black text-[#D97706] dark:text-amber-400">
                    {settings.roundsToWin} {isPt ? 'VITÓRIAS' : 'WINS'}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((winsCount) => {
                    const isSelected = settings.roundsToWin === winsCount;
                    return (
                      <button
                        key={winsCount}
                        onClick={() => {
                          uiAudio.playSelect();
                          onUpdateSettings({ roundsToWin: winsCount });
                        }}
                        className={`py-2.5 rounded-xl font-ui font-black text-xs flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                          isSelected
                            ? 'mb-btn-gold'
                            : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                        }`}
                      >
                        <Trophy className={`w-4 h-4 ${isSelected ? 'text-[#0A1D3B]' : 'text-[#D97706]'}`} />
                        <span className="tabular-nums">{winsCount}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Tempo & Morte Súbita */}
              <div className="py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-ui font-extrabold text-[#0A1D3B] dark:text-slate-100">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#1668F0]" />
                      <span>{isPt ? 'Duração da Partida' : 'Match Duration'}</span>
                    </span>
                    <span className="font-accent tabular-nums text-sm font-black text-[#1668F0] dark:text-sky-400">
                      {Math.floor(settings.roundDuration / 60)}:{String(settings.roundDuration % 60).padStart(2, '0')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={6}
                    step={1}
                    value={Math.max(1, Math.min(6, Math.round((settings.roundDuration || 180) / 60)))}
                    onChange={(e) => {
                      const mins = parseInt(e.target.value, 10) || 3;
                      uiAudio.playMove();
                      onUpdateSettings({ roundDuration: mins * 60 });
                    }}
                    className="w-full accent-[#1668F0] cursor-pointer h-2.5 bg-[#DBEAFE] dark:bg-slate-800 rounded-lg border border-[#93C5FD] dark:border-slate-700"
                  />
                  <div className="flex items-center justify-between text-[10px] font-ui font-black text-[#475569] dark:text-slate-400 tabular-nums px-0.5">
                    {[1, 2, 3, 4, 5, 6].map((m) => {
                      const isActive = Math.round((settings.roundDuration || 180) / 60) === m;
                      return (
                        <span key={m} className={isActive ? 'text-[#1668F0] dark:text-sky-400 font-black' : ''}>
                          {m} min
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:pl-4 sm:border-l sm:border-[#CBD5E1] dark:sm:border-slate-700 gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-ui font-extrabold text-[#0A1D3B] dark:text-slate-100">
                    <Skull className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <span>{isPt ? 'Morte Súbita (Espiral)' : 'Sudden Death (Spiral)'}</span>
                  </span>
                  <button
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateSettings({ suddenDeath: !settings.suddenDeath });
                    }}
                    className={`px-4 py-2 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                      settings.suddenDeath
                        ? 'mb-btn-red'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    {settings.suddenDeath ? (isPt ? 'SIM' : 'YES') : (isPt ? 'NÃO' : 'NO')}
                  </button>
                </div>
              </div>

              {/* 3. Modo de Arena & Tamanho */}
              <div className="py-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2.5">
                  <span className="flex items-center gap-1.5 text-xs font-ui font-extrabold text-[#0A1D3B] dark:text-slate-100">
                    <LayoutGrid className="w-4 h-4 text-[#D97706]" />
                    <span>{isPt ? 'Modo de Arena' : 'Arena Mode'}</span>
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        uiAudio.playSelect();
                        onUpdateSettings({ arenaMode: 'standard' });
                      }}
                      className={`py-2 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                        arenaMode === 'standard'
                          ? 'mb-btn-gold'
                          : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                      }`}
                    >
                      {isPt ? 'Com Blocos' : 'Standard'}
                    </button>
                    <button
                      onClick={() => {
                        uiAudio.playSelect();
                        onUpdateSettings({ arenaMode: 'clean' });
                      }}
                      className={`py-2 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                        arenaMode === 'clean'
                          ? 'mb-btn-blue'
                          : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                      }`}
                    >
                      {isPt ? 'Arena Limpa' : 'Clean Arena'}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:pl-4 sm:border-l sm:border-[#CBD5E1] dark:sm:border-slate-700">
                  <div className="flex items-center justify-between text-xs font-ui font-extrabold text-[#0A1D3B] dark:text-slate-100">
                    <span className="flex items-center gap-1.5">
                      <Maximize2 className="w-4 h-4 text-[#1668F0]" />
                      <span>{isPt ? 'Dimensão da Grade' : 'Dimensions'}</span>
                    </span>
                    <span className="font-accent tabular-nums text-sm font-black text-[#1668F0] dark:text-sky-400">
                      {arenaSize}x{arenaSize}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {([15, 17, 19, 21] as const).map((sz) => (
                      <button
                        key={sz}
                        onClick={() => {
                          uiAudio.playSelect();
                          onUpdateSettings({ arenaSize: sz });
                        }}
                        className={`py-2 rounded-xl font-ui font-black text-xs cursor-pointer tabular-nums ${
                          arenaSize === sz
                            ? 'mb-btn-blue'
                            : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                        }`}
                      >
                        {sz}x{sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4. Pool de Itens */}
              <div className="py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FEF08A] border-2 border-[#0F2B5B] text-[#0A1D3B]">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-ui font-black text-[#0A1D3B] dark:text-slate-100 text-xs uppercase">
                      {isPt ? 'POOL DE ITENS DA ARENA' : 'ITEM POOL'}
                    </div>
                    <div className="font-accent tabular-nums text-xs font-bold text-[#475569] dark:text-slate-400">
                      {totalItemsCount} / 30 {isPt ? 'itens configurados' : 'configured items'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    uiAudio.playSelect();
                    setShowItemEditor(true);
                  }}
                  className="flex items-center gap-2 px-4 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer whitespace-nowrap"
                >
                  <Sliders className="w-4 h-4" />
                  <span>{isPt ? 'EDITAR ITENS' : 'EDIT ITEMS'}</span>
                </button>
              </div>

              {/* 5. Explosões Destroem Itens e Ovos */}
              <div className="py-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-[#FEE2E2] dark:bg-red-950/60 border-2 border-[#0F2B5B] dark:border-red-700 text-[#DC2626] dark:text-red-400">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-ui font-black text-[#0A1D3B] dark:text-slate-100 text-xs uppercase">
                      {isPt ? 'Bombas Destroem Itens e Ovos' : 'Bombs Destroy Items & Eggs'}
                    </div>
                    <div className="text-[11px] font-ui font-semibold text-[#475569] dark:text-slate-400">
                      {isPt
                        ? 'Explosões destroem itens e ovos expostos no chão.'
                        : 'Explosions destroy exposed items and mount eggs on the floor.'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    uiAudio.playSelect();
                    onUpdateSettings({ bombsDestroyItems: settings.bombsDestroyItems === false });
                  }}
                  className={`px-4 py-2 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                    settings.bombsDestroyItems !== false
                      ? 'mb-btn-red'
                      : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                  }`}
                >
                  {settings.bombsDestroyItems !== false ? (isPt ? 'ATIVADO' : 'ENABLED') : (isPt ? 'DESATIVADO' : 'DISABLED')}
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t-2 border-[#0F2B5B] dark:border-[#254885] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] dark:from-[#131e36] dark:to-[#0c1426] flex justify-end">
              <button
                onClick={() => {
                  uiAudio.playSelect();
                  setShowBattleSettings(false);
                }}
                className="px-6 py-2.5 mb-btn-gold font-ui font-black text-xs sm:text-sm cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'CONCLUIR' : 'DONE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: ITEM POOL EDITOR                                      */}
      {/* ============================================================ */}
      {showItemEditor && (
        <div className="fixed inset-0 z-60 bg-[#0A1D3B]/80 dark:bg-black/80 flex items-center justify-center p-3 sm:p-6 select-none">
          <div className="mb-panel max-w-xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="p-4 border-b-2 border-[#0F2B5B] dark:border-[#254885] flex items-center justify-between bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] dark:from-[#16223b] dark:to-[#0d1628]">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-[#1668F0]" />
                <h3 className="font-ui font-black text-sm text-[#0A1D3B] dark:text-slate-100 uppercase">
                  {isPt ? 'POOL DE ITENS (MÁX 30)' : 'ITEM POOL (MAX 30)'}
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <span className={`font-accent tabular-nums text-sm font-black ${totalItemsCount >= 30 ? 'text-[#D97706] dark:text-amber-400' : 'text-[#1668F0] dark:text-sky-400'}`}>
                  {totalItemsCount} / 30
                </span>
                <button
                  data-back-button="true"
                  onClick={() => setShowItemEditor(false)}
                  className="p-1.5 mb-btn-ice cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Presets */}
            <div className="px-4 py-2.5 bg-[#EAF2FF] dark:bg-[#0b1324] border-b border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between gap-2 overflow-x-auto text-xs font-ui font-bold">
              <span className="text-[#475569] dark:text-slate-400 shrink-0">PRESETS:</span>
              <div className="flex gap-1.5 shrink-0">
                <button onClick={() => applyItemPreset('balanced')} className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#172542] hover:bg-[#FEF08A] dark:hover:bg-[#1e325a] text-[#0A1D3B] dark:text-slate-100 border-2 border-[#0F2B5B] dark:border-[#335596] cursor-pointer whitespace-nowrap">
                  {isPt ? 'Padrão (18)' : 'Default (18)'}
                </button>
                <button onClick={() => applyItemPreset('max_chaos')} className="px-2.5 py-1 rounded-lg bg-[#FEF08A] hover:bg-[#FDE047] text-[#0A1D3B] border-2 border-[#0F2B5B] cursor-pointer whitespace-nowrap">
                  {isPt ? 'Caos (30)' : 'Chaos (30)'}
                </button>
                <button onClick={() => applyItemPreset('speed_kick')} className="px-2.5 py-1 rounded-lg bg-[#DBEAFE] hover:bg-[#BFDBFE] text-[#1E3A8A] border-2 border-[#0F2B5B] cursor-pointer whitespace-nowrap">
                  {isPt ? 'Veloz (20)' : 'Speed (20)'}
                </button>
                <button onClick={() => applyItemPreset('clear')} className="px-2.5 py-1 rounded-lg bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border-2 border-[#0F2B5B] flex items-center gap-1 cursor-pointer whitespace-nowrap">
                  <RotateCcw className="w-3 h-3" />
                  <span>{isPt ? 'Zerar' : 'Clear'}</span>
                </button>
              </div>
            </div>

            {/* Clean Hairline-Divided Item List */}
            <div className="px-4 py-2 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-700/80 flex-1 bg-white dark:bg-[#0f172a]">
              {POWERUP_CATALOG.map((meta) => {
                const count = currentItems[meta.type] || 0;
                const canAdd = totalItemsCount < 30;
                return (
                  <div
                    key={meta.type}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl ${meta.iconBg} border-2 border-[#0F2B5B] dark:border-[#335596] flex items-center justify-center text-sm shrink-0`}>
                        {meta.badge}
                      </div>
                      <span className="font-ui font-extrabold text-xs sm:text-sm text-[#0A1D3B] dark:text-slate-100">
                        {isPt ? meta.namePt : meta.nameEn}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleItemCountChange(meta.type, -1)}
                        disabled={count <= 0}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs transition-colors ${
                          count <= 0
                            ? 'bg-[#E2E8F0] dark:bg-slate-800 text-[#94A3B8] dark:text-slate-600 border border-[#CBD5E1] dark:border-slate-700 cursor-not-allowed'
                            : 'mb-btn-ice cursor-pointer'
                        }`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className={`w-8 text-center font-accent tabular-nums font-bold text-base ${count > 0 ? 'text-[#0A1D3B] dark:text-slate-100' : 'text-[#94A3B8] dark:text-slate-500'}`}>
                        {count}
                      </span>
                      <button
                        onClick={() => handleItemCountChange(meta.type, 1)}
                        disabled={!canAdd}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs transition-colors ${
                          !canAdd
                            ? 'bg-[#E2E8F0] dark:bg-slate-800 text-[#94A3B8] dark:text-slate-600 border border-[#CBD5E1] dark:border-slate-700 cursor-not-allowed'
                            : 'mb-btn-gold cursor-pointer'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5 text-[#0A1D3B]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-3.5 border-t-2 border-[#0F2B5B] dark:border-[#254885] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] dark:from-[#131e36] dark:to-[#0c1426] flex justify-end">
              <button
                onClick={() => setShowItemEditor(false)}
                className="px-6 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <Check className="w-4 h-4 text-white" />
                <span>{isPt ? 'PRONTO' : 'DONE'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
