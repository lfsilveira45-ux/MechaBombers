/**
 * MechaBombers - Match Rules & Configuration Screen
 * Viewport-fit 2-column rules panel with external action bar and zero helper text clutter.
 */

import React, { useState } from 'react';
import { DEFAULT_CUSTOM_ITEMS, GameSettings, MountType, PowerUpType } from '../game/types';
import { MOUNTS } from '../game/constants';
import {
  DEATHMATCH_ALL_MOUNTS,
  DEATHMATCH_ELIGIBLE_ITEMS,
  DEATHMATCH_SIZE_PRESETS,
  DeathmatchEligibleItem,
  DeathmatchSettings,
  DeathmatchSizePreset,
  clampDeathmatchDuration,
  clampDropsPerRain,
  computeItemRainInterval,
  getDeathmatchDimensions,
} from '../game/deathmatch';
import { sound } from '../audio/soundEngine';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  CloudRain,
  Egg,
  Flame,
  LayoutGrid,
  Maximize2,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Shield,
  Skull,
  Sliders,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';
import type { PlayableGameMode } from './ModeSelectScreen';

interface MatchConfigScreenProps {
  mode: PlayableGameMode;
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  dmSettings: DeathmatchSettings;
  onUpdateDmSettings: (next: DeathmatchSettings) => void;
  onAdvanceToArenaSelect: () => void;
  onBack: () => void;
}

const ITEM_LABELS: Record<DeathmatchEligibleItem, { pt: string; en: string }> = {
  bomb_up: { pt: 'Bomba +1', en: 'Bomb +1' },
  fire_up: { pt: 'Fogo +1', en: 'Fire +1' },
  speed_up: { pt: 'Velocidade', en: 'Speed Up' },
  full_fire: { pt: 'Fogo Máx.', en: 'Full Fire' },
  bomb_kick: { pt: 'Chutar Bomba', en: 'Bomb Kick' },
  bomb_throw: { pt: 'Arremesso', en: 'Power Glove' },
  punch: { pt: 'Soco', en: 'Punch' },
  heart: { pt: 'Coração', en: 'Heart' },
  pierce_bomb: { pt: 'Perfurante', en: 'Pierce' },
  rubber_bomb: { pt: 'Gelatina', en: 'Rubber' },
  vest: { pt: 'Colete', en: 'Armor Vest' },
  skull: { pt: 'Caveira', en: 'Skull' },
};

const DURATION_PRESETS = [60, 120, 180, 300, 480, 600, 900];

const POWERUP_CATALOG: Array<{
  type: PowerUpType;
  namePt: string;
  nameEn: string;
  badge: string;
  iconBg: string;
}> = [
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

export const MatchConfigScreen: React.FC<MatchConfigScreenProps> = ({
  mode,
  settings,
  onUpdateSettings,
  dmSettings,
  onUpdateDmSettings,
  onAdvanceToArenaSelect,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const isTeamMode = mode === 'deathmatch' || mode === 'defense';
  const isDefense = mode === 'defense';
  const [showItemEditor, setShowItemEditor] = useState(false);

  const arenaSize = settings.arenaSize || 17;
  const arenaMode = settings.arenaMode || 'standard';
  const currentItems: Record<PowerUpType, number> = {
    ...DEFAULT_CUSTOM_ITEMS,
    ...(settings.customItems || {}),
  };
  const totalItemsCount = Object.values(currentItems).reduce((acc, v) => acc + (v || 0), 0);

  const handleItemCountChange = (itemType: PowerUpType, delta: number) => {
    const curVal = currentItems[itemType] || 0;
    const newVal = Math.max(0, curVal + delta);
    if (delta > 0 && totalItemsCount >= 30) {
      sound.playMenuCancel();
      return;
    }
    sound.playMenuSelect();
    onUpdateSettings({
      customItems: {
        ...currentItems,
        [itemType]: newVal,
      },
    });
  };

  const applyItemPreset = (preset: 'balanced' | 'max_chaos' | 'speed_kick' | 'clear') => {
    sound.playMenuSelect();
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
    } else {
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

  const dims = getDeathmatchDimensions(dmSettings.sizePreset);
  const computedRainInterval = computeItemRainInterval(
    dmSettings.durationSec,
    dmSettings.itemRain
  );
  const enabledItemCount = DEATHMATCH_ELIGIBLE_ITEMS.filter(
    (k) => dmSettings.itemRain.enabledItems[k]
  ).length;
  const enabledMountCount = DEATHMATCH_ALL_MOUNTS.filter(
    (m) => dmSettings.mountEggs.enabledMounts[m]
  ).length;

  const formatDurationLabel = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s === 0 ? `${m}m` : `${m}m${s}s`;
  };

  const modeTitle =
    mode === 'battle'
      ? isPt
        ? 'BATALHA'
        : 'BATTLE'
      : isDefense
      ? isPt
        ? 'DEFENSIVO'
        : 'DEFENSIVE'
      : 'DEATH MATCH';

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-bg-ice text-[#0A1D3B] dark:text-slate-100">
      {/* Minimal Top Header */}
      <header className="mb-header-bar w-full px-3 sm:px-6 py-2 [@media(max-height:500px)]:py-1.5 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'battle' ? (
            <Swords className="w-5 h-5 text-[#F59E0B] shrink-0" />
          ) : isDefense ? (
            <Shield className="w-5 h-5 text-[#06B6D4] shrink-0" />
          ) : (
            <Flame className="w-5 h-5 text-[#DC2626] shrink-0" />
          )}
          <h1 className="font-ui font-black text-sm sm:text-xl tracking-tight text-[#0A1D3B] dark:text-slate-100 uppercase truncate">
            {modeTitle} · {isPt ? 'CONFIGURAÇÃO DE PARTIDA' : 'MATCH SETTINGS'}
          </h1>
          <ArcadeSpeedStripes className="hidden lg:flex w-40 shrink-0" />
        </div>
      </header>

      {/* Main Viewport-Fit Window */}
      <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 py-2 [@media(max-height:500px)]:py-1.5 flex flex-col overflow-y-auto lg:overflow-hidden">
        {!isTeamMode ? (
          /* BATTLE MODE: Single Clean 2-Column Window */
          <div className="mb-panel my-auto w-full max-w-5xl mx-auto bg-white dark:bg-[#0f172a] grid grid-cols-1 [@media(orientation:landscape)]:grid-cols-2 lg:grid-cols-2 divide-y [@media(orientation:landscape)]:divide-y-0 [@media(orientation:landscape)]:divide-x lg:divide-y-0 lg:divide-x divide-[#CBD5E1] dark:divide-slate-700/80">
            {/* Left Column: Match Rules */}
            <div className="p-3.5 sm:p-5 [@media(max-height:480px)]:p-2.5 divide-y divide-[#E2E8F0] dark:divide-slate-800 flex flex-col justify-between">
              {/* Vitórias */}
              <div className="pb-4 [@media(max-height:480px)]:pb-2 space-y-2 [@media(max-height:480px)]:space-y-1.5">
                <div className="flex items-center justify-between text-xs font-ui font-extrabold">
                  <span className="flex items-center gap-2 uppercase">
                    <Trophy className="w-4 h-4 text-[#D97706]" />
                    <span>{isPt ? 'Vitórias' : 'Victories'}</span>
                  </span>
                  <span className="font-accent tabular-nums text-sm font-black text-[#D97706] dark:text-amber-400">
                    {settings.roundsToWin}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((winsCount) => {
                    const isSelected = settings.roundsToWin === winsCount;
                    return (
                      <button
                        key={winsCount}
                        type="button"
                        onClick={() => {
                          sound.playMenuSelect();
                          onUpdateSettings({ roundsToWin: winsCount });
                        }}
                        className={`py-2.5 [@media(max-height:480px)]:py-1.5 rounded-xl font-ui font-black text-sm flex items-center justify-center gap-1 cursor-pointer transition-all ${
                          isSelected
                            ? 'mb-btn-gold'
                            : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B]'
                        }`}
                      >
                        <span className="tabular-nums">{winsCount}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duração */}
              <div className="py-4 [@media(max-height:480px)]:py-2 space-y-2 [@media(max-height:480px)]:space-y-1">
                <div className="flex items-center justify-between text-xs font-ui font-extrabold">
                  <span className="flex items-center gap-2 uppercase">
                    <Clock className="w-4 h-4 text-[#1668F0]" />
                    <span>{isPt ? 'Duração' : 'Duration'}</span>
                  </span>
                  <span className="font-accent tabular-nums text-sm font-black text-[#1668F0] dark:text-sky-400">
                    {Math.floor(settings.roundDuration / 60)}:
                    {String(settings.roundDuration % 60).padStart(2, '0')}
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
                    sound.playMenuMove();
                    onUpdateSettings({ roundDuration: mins * 60 });
                  }}
                  className="w-full accent-[#1668F0] cursor-pointer h-2.5 bg-[#DBEAFE] dark:bg-slate-800 rounded-lg border border-[#93C5FD] dark:border-slate-700"
                />
                <div className="flex items-center justify-between text-[11px] font-ui font-black text-[#475569] dark:text-slate-400 tabular-nums px-0.5">
                  {[1, 2, 3, 4, 5, 6].map((m) => (
                    <span
                      key={m}
                      className={
                        Math.round((settings.roundDuration || 180) / 60) === m
                          ? 'text-[#1668F0] dark:text-sky-400'
                          : ''
                      }
                    >
                      {m}m
                    </span>
                  ))}
                </div>
              </div>

              {/* Morte Súbita */}
              <div className="pt-4 [@media(max-height:480px)]:pt-2 flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 text-xs font-ui font-extrabold uppercase">
                  <Skull className="w-4 h-4 text-[#DC2626] shrink-0" />
                  <span>{isPt ? 'Morte Súbita' : 'Sudden Death'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sound.playMenuSelect();
                    onUpdateSettings({ suddenDeath: !settings.suddenDeath });
                  }}
                  className={`px-4 py-2 [@media(max-height:480px)]:py-1.5 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                    settings.suddenDeath
                      ? 'mb-btn-red'
                      : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200'
                  }`}
                >
                  {settings.suddenDeath ? (isPt ? 'ATIVADA' : 'ENABLED') : isPt ? 'DESATIVADA' : 'DISABLED'}
                </button>
              </div>
            </div>

            {/* Right Column: Arena & Items */}
            <div className="p-3.5 sm:p-5 [@media(max-height:480px)]:p-2.5 divide-y divide-[#E2E8F0] dark:divide-slate-800 flex flex-col justify-between">
              {/* Modo de Arena */}
              <div className="pb-4 [@media(max-height:480px)]:pb-2 space-y-2 [@media(max-height:480px)]:space-y-1.5">
                <span className="flex items-center gap-2 text-xs font-ui font-extrabold uppercase">
                  <LayoutGrid className="w-4 h-4 text-[#D97706]" />
                  <span>{isPt ? 'Modo de Arena' : 'Arena Mode'}</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateSettings({ arenaMode: 'standard' });
                    }}
                    className={`py-2.5 [@media(max-height:480px)]:py-1.5 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                      arenaMode === 'standard'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200'
                    }`}
                  >
                    {isPt ? 'Com Blocos' : 'Standard'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateSettings({ arenaMode: 'clean' });
                    }}
                    className={`py-2.5 [@media(max-height:480px)]:py-1.5 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                      arenaMode === 'clean'
                        ? 'mb-btn-blue'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200'
                    }`}
                  >
                    {isPt ? 'Arena Limpa' : 'Clean Arena'}
                  </button>
                </div>
              </div>

              {/* Dimensão */}
              <div className="py-4 [@media(max-height:480px)]:py-2 space-y-2 [@media(max-height:480px)]:space-y-1.5">
                <div className="flex items-center justify-between text-xs font-ui font-extrabold">
                  <span className="flex items-center gap-2 uppercase">
                    <Maximize2 className="w-4 h-4 text-[#1668F0]" />
                    <span>{isPt ? 'Dimensão da Grade' : 'Grid Size'}</span>
                  </span>
                  <span className="font-accent tabular-nums text-sm font-black text-[#1668F0] dark:text-sky-400">
                    {arenaSize}×{arenaSize}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {([15, 17, 19, 21] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        sound.playMenuSelect();
                        onUpdateSettings({ arenaSize: sz });
                      }}
                      className={`py-2 [@media(max-height:480px)]:py-1.5 rounded-xl font-ui font-black text-xs cursor-pointer tabular-nums ${
                        arenaSize === sz
                          ? 'mb-btn-blue'
                          : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200'
                      }`}
                    >
                      {sz}×{sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pool de Itens & Bombas Destroem Itens */}
              <div className="pt-4 [@media(max-height:480px)]:pt-2 space-y-2.5 [@media(max-height:480px)]:space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Package className="w-4 h-4 text-[#D97706] shrink-0" />
                    <span className="font-ui font-black text-xs uppercase truncate">
                      {isPt ? 'Pool de Itens' : 'Item Pool'}
                    </span>
                    <span className="font-accent tabular-nums text-xs font-bold text-[#1668F0] dark:text-sky-400 shrink-0">
                      ({totalItemsCount}/30)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      setShowItemEditor(true);
                    }}
                    className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 [@media(max-height:480px)]:py-1.5 rounded-xl mb-btn-blue font-ui font-black text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>{isPt ? 'EDITAR ITENS' : 'EDIT ITEMS'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-ui font-black text-xs uppercase min-w-0">
                    <Flame className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <span className="truncate">{isPt ? 'Bombas Destroem Itens e Ovos' : 'Bombs Destroy Items & Eggs'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateSettings({ bombsDestroyItems: settings.bombsDestroyItems === false });
                    }}
                    className={`px-4 py-2 [@media(max-height:480px)]:py-1.5 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                      settings.bombsDestroyItems !== false
                        ? 'mb-btn-red'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200'
                    }`}
                  >
                    {settings.bombsDestroyItems !== false
                      ? isPt
                        ? 'ATIVADO'
                        : 'ENABLED'
                      : isPt
                      ? 'DESATIVADO'
                      : 'DISABLED'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* DEATHMATCH & DEFENSE: Compact Single-Window 2-Column Rules Layout (No Tips, Zero Scroll on Desktop) */
          <div className="mb-panel my-auto w-full bg-white dark:bg-[#0f172a] grid grid-cols-1 [@media(orientation:landscape)]:grid-cols-12 lg:grid-cols-12 divide-y [@media(orientation:landscape)]:divide-y-0 [@media(orientation:landscape)]:divide-x lg:divide-y-0 lg:divide-x divide-[#CBD5E1] dark:divide-slate-700/80">
            {/* Left Column (5/12): Arena, Duration/Tower, Mount Eggs, Combat Toggles */}
            <div className="[@media(orientation:landscape)]:col-span-5 lg:col-span-5 p-3.5 sm:p-5 [@media(max-height:480px)]:p-3 divide-y divide-[#E2E8F0] dark:divide-slate-800 flex flex-col justify-between gap-2.5 sm:gap-3">
              {/* Arena Dimensions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-ui font-black text-xs uppercase flex items-center gap-1.5">
                    <Maximize2 className="w-4 h-4 text-[#1668F0] dark:text-sky-400" />
                    <span>{isPt ? 'Tamanho da Arena' : 'Arena Dimensions'}</span>
                  </h2>
                  <span className="font-accent font-black text-xs text-[#1668F0] dark:text-sky-400 tabular-nums">
                    {dims.cols} × {dims.rows}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {DEATHMATCH_SIZE_PRESETS.map((preset: DeathmatchSizePreset) => {
                    const pDims = getDeathmatchDimensions(preset);
                    const active = dmSettings.sizePreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          sound.playMenuSelect();
                          onUpdateDmSettings({ ...dmSettings, sizePreset: preset });
                        }}
                        className={`py-2 px-1.5 rounded-xl font-accent font-black text-xs cursor-pointer tabular-nums ${
                          active
                            ? 'mb-btn-gold'
                            : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200'
                        }`}
                      >
                        {pDims.cols}×{pDims.rows}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duration (Deathmatch) or Tower Status Row (Defense) */}
              <div className="pt-3 space-y-2">
                {isDefense ? (
                  <div className="flex items-center justify-between gap-2 py-1">
                    <h2 className="font-ui font-black text-xs uppercase flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                      <span>{isPt ? 'Objetivo da Torre' : 'Tower Objective'}</span>
                    </h2>
                    <span className="font-accent font-black text-xs text-[#0284C7] dark:text-sky-300 uppercase tabular-nums">
                      500 HP · {isPt ? 'Sem Relógio' : 'No Timer'}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-ui font-black text-xs uppercase flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#F59E0B]" />
                        <span>{isPt ? 'Duração' : 'Duration'}</span>
                      </h2>
                      <span className="font-accent font-black text-sm text-[#B45309] dark:text-amber-400 tabular-nums">
                        {formatDurationLabel(dmSettings.durationSec)}
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {DURATION_PRESETS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            sound.playMenuSelect();
                            onUpdateDmSettings({
                              ...dmSettings,
                              durationSec: clampDeathmatchDuration(sec),
                            });
                          }}
                          className={`py-1.5 rounded-lg font-accent font-black text-[11px] cursor-pointer tabular-nums ${
                            dmSettings.durationSec === sec
                              ? 'mb-btn-gold'
                              : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200'
                          }`}
                        >
                          {formatDurationLabel(sec)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Mount Eggs */}
              <div className="pt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-ui font-black text-xs uppercase flex items-center gap-1.5">
                    <Egg className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
                    <span>
                      {isPt ? 'Ovos de Montáveis' : 'Mount Eggs'} ({enabledMountCount}/
                      {DEATHMATCH_ALL_MOUNTS.length})
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        mountEggs: {
                          ...dmSettings.mountEggs,
                          enabled: !dmSettings.mountEggs.enabled,
                        },
                      });
                    }}
                    className={`px-3 py-1 rounded-lg font-ui font-black text-[11px] cursor-pointer ${
                      dmSettings.mountEggs.enabled ? 'mb-btn-gold' : 'mb-btn-ice opacity-75'
                    }`}
                  >
                    {dmSettings.mountEggs.enabled
                      ? isPt
                        ? 'ATIVADO'
                        : 'ON'
                      : isPt
                      ? 'DESATIVADO'
                      : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] font-ui font-bold">
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>{isPt ? 'Frequência' : 'Interval'}</span>
                      <span className="tabular-nums">{dmSettings.mountEggs.intervalSec}s</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={120}
                      step={5}
                      disabled={!dmSettings.mountEggs.enabled}
                      value={dmSettings.mountEggs.intervalSec}
                      onChange={(e) =>
                        onUpdateDmSettings({
                          ...dmSettings,
                          mountEggs: {
                            ...dmSettings.mountEggs,
                            intervalSec: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[#16A34A] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>{isPt ? 'Máx. Ovos' : 'Max Eggs'}</span>
                      <span className="tabular-nums">{dmSettings.mountEggs.maxActiveEggs}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={6}
                      step={1}
                      disabled={!dmSettings.mountEggs.enabled}
                      value={dmSettings.mountEggs.maxActiveEggs}
                      onChange={(e) =>
                        onUpdateDmSettings({
                          ...dmSettings,
                          mountEggs: {
                            ...dmSettings.mountEggs,
                            maxActiveEggs: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-[#16A34A] cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {DEATHMATCH_ALL_MOUNTS.map((mountId: MountType) => {
                    const checked = Boolean(dmSettings.mountEggs.enabledMounts[mountId]);
                    const def = MOUNTS[mountId];
                    return (
                      <label
                        key={mountId}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border cursor-pointer font-ui font-bold ${
                          checked && dmSettings.mountEggs.enabled
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/35 border-[#86EFAC] dark:border-emerald-700'
                            : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!dmSettings.mountEggs.enabled}
                          checked={checked}
                          onChange={(e) =>
                            onUpdateDmSettings({
                              ...dmSettings,
                              mountEggs: {
                                ...dmSettings.mountEggs,
                                enabledMounts: {
                                  ...dmSettings.mountEggs.enabledMounts,
                                  [mountId]: e.target.checked,
                                },
                              },
                            })
                          }
                          className="accent-[#16A34A] cursor-pointer shrink-0"
                        />
                        <span className="truncate">{(isPt ? def.namePt : def.nameEn).split(' (')[0]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Combat Toggles */}
              <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.playMenuSelect();
                    onUpdateDmSettings({
                      ...dmSettings,
                      loseItemsOnDeath: !dmSettings.loseItemsOnDeath,
                    });
                  }}
                  className={`py-2 px-2.5 rounded-xl font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap ${
                    dmSettings.loseItemsOnDeath ? 'mb-btn-red' : 'mb-btn-blue'
                  }`}
                >
                  {dmSettings.loseItemsOnDeath
                    ? isPt
                      ? 'Perder Itens: SIM'
                      : 'Lose Items: YES'
                    : isPt
                    ? 'Perder Itens: NÃO'
                    : 'Lose Items: NO'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sound.playMenuSelect();
                    onUpdateDmSettings({
                      ...dmSettings,
                      bombsDestroyItems: dmSettings.bombsDestroyItems === false,
                    });
                  }}
                  className={`py-2 px-2.5 rounded-xl font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap ${
                    dmSettings.bombsDestroyItems !== false ? 'mb-btn-red' : 'mb-btn-blue'
                  }`}
                >
                  {dmSettings.bombsDestroyItems !== false
                    ? isPt
                      ? 'Destruir Itens: SIM'
                      : 'Destroy Items: YES'
                    : isPt
                    ? 'Destruir Itens: NÃO'
                    : 'Destroy Items: NO'}
                </button>
              </div>
            </div>

            {/* Right Column (7/12): Item Rain Rules & Eligible Items */}
            <div className="[@media(orientation:landscape)]:col-span-7 lg:col-span-7 p-3.5 sm:p-5 [@media(max-height:480px)]:p-3 flex flex-col justify-between gap-3 sm:gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-ui font-black text-xs sm:text-sm uppercase flex items-center gap-2">
                    <CloudRain className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                    <span>{isPt ? 'Chuva de Itens' : 'Item Rain'}</span>
                  </h2>
                  <span className="font-accent font-black text-xs text-[#0284C7] dark:text-sky-400 tabular-nums">
                    {computedRainInterval}s · {dmSettings.itemRain.dropsPerRain}{' '}
                    {isPt ? 'itens' : 'drops'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        itemRain: { ...dmSettings.itemRain, mode: 'auto' },
                      });
                    }}
                    className={`py-2.5 px-3 rounded-xl font-ui font-black text-xs cursor-pointer ${
                      dmSettings.itemRain.mode === 'auto'
                        ? 'mb-btn-blue'
                        : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
                    }`}
                  >
                    {isPt ? 'Automático (20%)' : 'Auto (20%)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        itemRain: { ...dmSettings.itemRain, mode: 'custom' },
                      });
                    }}
                    className={`py-2.5 px-3 rounded-xl font-ui font-black text-xs cursor-pointer ${
                      dmSettings.itemRain.mode === 'custom'
                        ? 'mb-btn-blue'
                        : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
                    }`}
                  >
                    {isPt ? 'Customizado' : 'Custom'}
                  </button>
                </div>

                {dmSettings.itemRain.mode === 'custom' && (
                  <div className="flex items-center gap-3 pt-1">
                    <span className="text-xs font-ui font-bold whitespace-nowrap">
                      {isPt ? 'Intervalo:' : 'Interval:'}
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={180}
                      step={5}
                      value={dmSettings.itemRain.customIntervalSec}
                      onChange={(e) =>
                        onUpdateDmSettings({
                          ...dmSettings,
                          itemRain: {
                            ...dmSettings.itemRain,
                            customIntervalSec: Number(e.target.value),
                          },
                        })
                      }
                      className="flex-1 accent-[#1668F0] cursor-pointer"
                    />
                    <span className="font-accent font-black text-xs tabular-nums w-10 text-right">
                      {dmSettings.itemRain.customIntervalSec}s
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs font-ui font-bold">
                    {isPt ? 'Itens por Chuva' : 'Drops per Rain'}
                  </span>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          sound.playMenuSelect();
                          onUpdateDmSettings({
                            ...dmSettings,
                            itemRain: {
                              ...dmSettings.itemRain,
                              dropsPerRain: clampDropsPerRain(n),
                            },
                          });
                        }}
                        className={`w-8 h-8 rounded-lg font-accent font-black text-xs cursor-pointer tabular-nums ${
                          dmSettings.itemRain.dropsPerRain === n
                            ? 'mb-btn-gold'
                            : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-[#E2E8F0] dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-ui font-bold">
                  <span>
                    {isPt ? 'Itens Ativos' : 'Active Items'} ({enabledItemCount}/
                    {DEATHMATCH_ELIGIBLE_ITEMS.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const enableAll = enabledItemCount < DEATHMATCH_ELIGIBLE_ITEMS.length;
                      const updated = { ...dmSettings.itemRain.enabledItems };
                      for (const k of DEATHMATCH_ELIGIBLE_ITEMS) {
                        updated[k] = enableAll;
                      }
                      onUpdateDmSettings({
                        ...dmSettings,
                        itemRain: { ...dmSettings.itemRain, enabledItems: updated },
                      });
                    }}
                    className="text-[#1668F0] dark:text-sky-400 font-black cursor-pointer hover:underline"
                  >
                    {enabledItemCount < DEATHMATCH_ELIGIBLE_ITEMS.length
                      ? isPt
                        ? 'Marcar Todos'
                        : 'Select All'
                      : isPt
                      ? 'Limpar Todos'
                      : 'Clear All'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
                  {DEATHMATCH_ELIGIBLE_ITEMS.map((itemKey) => {
                    const checked = Boolean(dmSettings.itemRain.enabledItems[itemKey]);
                    return (
                      <label
                        key={itemKey}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer font-ui font-bold ${
                          checked
                            ? 'bg-[#EFF6FF] dark:bg-[#172542] border-[#93C5FD] dark:border-[#2c4e8a]'
                            : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            onUpdateDmSettings({
                              ...dmSettings,
                              itemRain: {
                                ...dmSettings.itemRain,
                                enabledItems: {
                                  ...dmSettings.itemRain.enabledItems,
                                  [itemKey]: e.target.checked,
                                },
                              },
                            })
                          }
                          className="accent-[#1668F0] cursor-pointer shrink-0"
                        />
                        <span className="truncate">
                          {isPt ? ITEM_LABELS[itemKey].pt : ITEM_LABELS[itemKey].en}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* External Bottom Action Bar (Outside Window) */}
      <footer className="w-full max-w-6xl mx-auto px-3 sm:px-6 pb-2.5 sm:pb-3.5 [@media(max-height:500px)]:pb-1.5 pt-1 flex items-center justify-between gap-2 shrink-0 z-20">
        <button
          type="button"
          data-back-button="true"
          onClick={() => {
            sound.playMenuCancel();
            onBack();
          }}
          className="h-9 sm:h-10 px-3 sm:px-4 rounded-xl mb-btn-ice flex items-center justify-center gap-1.5 cursor-pointer font-ui font-black text-[11px] sm:text-xs uppercase whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.75]" />
          <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
        </button>

        <button
          type="button"
          data-autofocus="true"
          onClick={() => {
            sound.playMenuSelect();
            onAdvanceToArenaSelect();
          }}
          className="h-9 sm:h-10 px-4 sm:px-6 rounded-xl mb-btn-gold font-ui font-black text-[11px] sm:text-sm uppercase flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{isPt ? 'ESCOLHER CENÁRIO' : 'CHOOSE STAGE'}</span>
          <ArrowRight className="w-4 h-4 stroke-[2.75] shrink-0" />
        </button>
      </footer>

      {/* Item Pool Modal for Battle Mode */}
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
                <span className="font-accent tabular-nums text-sm font-black text-[#1668F0] dark:text-sky-400">
                  {totalItemsCount} / 30
                </span>
                <button
                  type="button"
                  data-back-button="true"
                  onClick={() => setShowItemEditor(false)}
                  className="p-1.5 mb-btn-ice cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="px-4 py-2.5 bg-[#EAF2FF] dark:bg-[#0b1324] border-b border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between gap-2 overflow-x-auto text-xs font-ui font-bold">
              <span className="text-[#475569] dark:text-slate-400 shrink-0">PRESETS:</span>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => applyItemPreset('balanced')}
                  className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-100 border-2 border-[#0F2B5B] dark:border-[#335596] cursor-pointer whitespace-nowrap"
                >
                  {isPt ? 'Padrão (18)' : 'Default (18)'}
                </button>
                <button
                  type="button"
                  onClick={() => applyItemPreset('max_chaos')}
                  className="px-2.5 py-1 rounded-lg bg-[#FEF08A] text-[#0A1D3B] border-2 border-[#0F2B5B] cursor-pointer whitespace-nowrap"
                >
                  {isPt ? 'Caos (30)' : 'Chaos (30)'}
                </button>
                <button
                  type="button"
                  onClick={() => applyItemPreset('speed_kick')}
                  className="px-2.5 py-1 rounded-lg bg-[#DBEAFE] text-[#1E3A8A] border-2 border-[#0F2B5B] cursor-pointer whitespace-nowrap"
                >
                  {isPt ? 'Veloz (20)' : 'Speed (20)'}
                </button>
                <button
                  type="button"
                  onClick={() => applyItemPreset('clear')}
                  className="px-2.5 py-1 rounded-lg bg-[#FEE2E2] text-[#991B1B] border-2 border-[#0F2B5B] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isPt ? 'Zerar' : 'Clear'}</span>
                </button>
              </div>
            </div>

            <div className="px-4 py-2 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-slate-700/80 flex-1 bg-white dark:bg-[#0f172a]">
              {POWERUP_CATALOG.map((meta) => {
                const count = currentItems[meta.type] || 0;
                const canAdd = totalItemsCount < 30;
                return (
                  <div key={meta.type} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl ${meta.iconBg} border-2 border-[#0F2B5B] dark:border-[#335596] flex items-center justify-center text-sm shrink-0`}
                      >
                        {meta.badge}
                      </div>
                      <span className="font-ui font-extrabold text-xs sm:text-sm text-[#0A1D3B] dark:text-slate-100">
                        {isPt ? meta.namePt : meta.nameEn}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleItemCountChange(meta.type, -1)}
                        disabled={count <= 0}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs ${
                          count <= 0
                            ? 'bg-[#E2E8F0] dark:bg-slate-800 text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
                            : 'mb-btn-ice cursor-pointer'
                        }`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center font-accent tabular-nums font-bold text-base">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleItemCountChange(meta.type, 1)}
                        disabled={!canAdd}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs ${
                          !canAdd
                            ? 'bg-[#E2E8F0] dark:bg-slate-800 text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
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
                type="button"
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
