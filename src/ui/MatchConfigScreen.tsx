/**
 * MechaBombers - Commercial Match Rules & Configuration Screen
 * Viewport-fit tactical command frame with miniature arena layout previews,
 * custom progress sliders, toggle switches, and zero clutter.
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
import { uiAudio } from '../audio/gameAudioBridge';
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
import { MatchSetupStepper } from './MatchSetupStepper';
import { LobbyIllustrationBackdrop } from './LobbyIllustrationBackdrop';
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

const GRID_SIZE_TAGS: Record<15 | 17 | 19 | 21, { pt: string; en: string }> = {
  15: { pt: 'Rápida', en: 'Compact' },
  17: { pt: 'Padrão', en: 'Standard' },
  19: { pt: 'Ampla', en: 'Large' },
  21: { pt: 'Épica', en: 'Epic' },
};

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

const MiniArenaGridIcon: React.FC<{ variant: 'standard' | 'clean'; active: boolean }> = ({
  variant,
  active,
}) => {
  const stroke = active ? '#0A1D3B' : '#475569';
  const fillSoft = active ? '#F59E0B' : '#94A3B8';
  return (
    <svg viewBox="0 0 36 28" className="w-8 h-6 shrink-0" aria-hidden="true">
      <rect
        x="1.5"
        y="1.5"
        width="33"
        height="25"
        rx="3"
        fill="none"
        stroke={stroke}
        strokeWidth="2"
      />
      {[10, 18, 26].map((cx) =>
        [8, 14, 20].map((cy) => (
          <rect
            key={`p-${cx}-${cy}`}
            x={cx - 1.5}
            y={cy - 1.5}
            width="3"
            height="3"
            rx="0.6"
            fill={stroke}
            opacity="0.85"
          />
        ))
      )}
      {variant === 'standard' && (
        <>
          <rect x="5" y="5" width="3.5" height="3.5" rx="0.5" fill={fillSoft} />
          <rect x="13" y="5" width="3.5" height="3.5" rx="0.5" fill={fillSoft} />
          <rect x="21" y="11" width="3.5" height="3.5" rx="0.5" fill={fillSoft} />
          <rect x="28" y="17" width="3.5" height="3.5" rx="0.5" fill={fillSoft} />
          <rect x="5" y="17" width="3.5" height="3.5" rx="0.5" fill={fillSoft} />
          <rect x="13" y="20" width="3.5" height="3.5" rx="0.5" fill={fillSoft} />
        </>
      )}
    </svg>
  );
};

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

  const modeAccentColor =
    mode === 'battle' ? '#F59E0B' : isDefense ? '#06B6D4' : '#DC2626';

  const battleMins = Math.max(1, Math.min(6, Math.round((settings.roundDuration || 180) / 60)));
  const battleDurationPct = ((battleMins - 1) / 5) * 100;
  const eggIntervalPct = ((dmSettings.mountEggs.intervalSec - 15) / (120 - 15)) * 100;
  const eggMaxPct = ((dmSettings.mountEggs.maxActiveEggs - 1) / 5) * 100;
  const rainIntervalPct = ((dmSettings.itemRain.customIntervalSec - 10) / (180 - 10)) * 100;

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-lobby-bg text-[#0A1D3B] dark:text-slate-100">
      <LobbyIllustrationBackdrop variant="rules" />

      {/* Commercial Top Command Header */}
      <header className="mb-header-bar w-full px-3 sm:px-6 py-2.5 [@media(max-height:500px)]:py-1.5 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg border-2 border-[#0F2B5B] flex items-center justify-center shrink-0 shadow-[0_2px_0_#0F2B5B]"
            style={{ backgroundColor: modeAccentColor }}
          >
            {mode === 'battle' ? (
              <Swords className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B]" />
            ) : isDefense ? (
              <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-[#041824]" />
            ) : (
              <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[9px] font-ui font-black tracking-[0.14em] text-[#1668F0] dark:text-sky-400 uppercase leading-none">
              {modeTitle}
            </div>
            <h1 className="font-ui font-black text-sm sm:text-lg tracking-tight text-[#0A1D3B] dark:text-slate-100 uppercase truncate leading-tight">
              {isPt ? 'REGRAS DA PARTIDA' : 'MATCH RULES'}
            </h1>
          </div>
        </div>

        <MatchSetupStepper currentStep="rules" isPt={isPt} />
      </header>

      {/* Main Viewport-Fit Workspace */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 [@media(max-height:500px)]:py-1.5 flex flex-col overflow-y-auto lg:overflow-hidden">
        {!isTeamMode ? (
          /* BATTLE MODE: Commercial 2-Column Tactical Rules Frame */
          <div className="mb-lobby-panel my-auto w-full max-w-5xl mx-auto grid grid-cols-1 [@media(orientation:landscape)]:grid-cols-2 lg:grid-cols-2 divide-y [@media(orientation:landscape)]:divide-y-0 [@media(orientation:landscape)]:divide-x lg:divide-y-0 lg:divide-x divide-[#CBD5E1] dark:divide-[#23437d]">
            {/* Left Deck: Combat Rules */}
            <div className="p-4 sm:p-5 [@media(max-height:480px)]:p-2.5 divide-y divide-[#E2E8F0] dark:divide-slate-800/90 flex flex-col justify-between gap-2">
              {/* Vitórias para Vencer */}
              <div className="pb-4 [@media(max-height:480px)]:pb-2 space-y-2.5 [@media(max-height:480px)]:space-y-1.5">
                <div className="flex items-center justify-between text-xs font-ui font-black">
                  <span className="flex items-center gap-2 uppercase tracking-wide">
                    <Trophy className="w-4 h-4 text-[#D97706]" />
                    <span>{isPt ? 'Vitórias para Vencer' : 'Victories to Win'}</span>
                  </span>
                  <span className="font-accent tabular-nums text-xs px-2 py-0.5 rounded bg-[#FEF3C7] dark:bg-amber-950/60 border border-[#F59E0B]/50 text-[#B45309] dark:text-amber-300">
                    {isPt
                      ? `MELHOR DE ${settings.roundsToWin * 2 - 1}`
                      : `BEST OF ${settings.roundsToWin * 2 - 1}`}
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
                          uiAudio.playSelect();
                          onUpdateSettings({ roundsToWin: winsCount });
                        }}
                        className={`py-2.5 [@media(max-height:480px)]:py-1.5 rounded-xl font-arcade text-sm flex flex-col items-center justify-center cursor-pointer transition-all ${
                          isSelected
                            ? 'mb-btn-gold'
                            : 'bg-[#F4F8FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B]'
                        }`}
                      >
                        <span className="tabular-nums leading-none">{winsCount}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duração da Rodada */}
              <div className="py-4 [@media(max-height:480px)]:py-2 space-y-2.5 [@media(max-height:480px)]:space-y-1.5">
                <div className="flex items-center justify-between text-xs font-ui font-black">
                  <span className="flex items-center gap-2 uppercase tracking-wide">
                    <Clock className="w-4 h-4 text-[#1668F0]" />
                    <span>{isPt ? 'Duração da Rodada' : 'Round Duration'}</span>
                  </span>
                  <span className="font-arcade tabular-nums text-sm text-[#1668F0] dark:text-sky-400">
                    {Math.floor(settings.roundDuration / 60)}:
                    {String(settings.roundDuration % 60).padStart(2, '0')}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={battleMins}
                  onChange={(e) => {
                    const mins = parseInt(e.target.value, 10) || 3;
                    uiAudio.playMove();
                    onUpdateSettings({ roundDuration: mins * 60 });
                  }}
                  style={{
                    background: `linear-gradient(to right, #1668F0 0%, #38BDF8 ${battleDurationPct}%, rgba(148,163,184,0.35) ${battleDurationPct}%, rgba(148,163,184,0.35) 100%)`,
                  }}
                  className="w-full mb-range cursor-pointer"
                />
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((m) => {
                    const active = battleMins === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          uiAudio.playMove();
                          onUpdateSettings({ roundDuration: m * 60 });
                        }}
                        className={`py-1 rounded-md font-accent text-xs font-black tabular-nums cursor-pointer transition-colors border ${
                          active
                            ? 'bg-[#1668F0] text-white border-[#0A2458]'
                            : 'bg-[#F4F8FF] dark:bg-[#172542] text-[#475569] dark:text-slate-300 border-[#CBD5E1] dark:border-slate-700 hover:border-[#1668F0]'
                        }`}
                      >
                        {m}m
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Morte Súbita Toggle Card */}
              <div className="pt-4 [@media(max-height:480px)]:pt-2">
                <button
                  type="button"
                  onClick={() => {
                    uiAudio.playSelect();
                    onUpdateSettings({ suddenDeath: !settings.suddenDeath });
                  }}
                  className={`w-full p-3 [@media(max-height:480px)]:p-2 rounded-xl border-2 flex items-center justify-between gap-3 text-left cursor-pointer transition-all ${
                    settings.suddenDeath
                      ? 'bg-[#FEF2F2] dark:bg-red-950/35 border-[#DC2626] dark:border-red-500/80'
                      : 'bg-[#F8FBFF] dark:bg-[#131e36] border-[#CBD5E1] dark:border-slate-700 hover:border-[#1668F0]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${
                        settings.suddenDeath
                          ? 'bg-[#DC2626] text-white border-[#7F1D1D]'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      <Skull className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-ui font-black text-xs uppercase">
                        {isPt ? 'Morte Súbita' : 'Sudden Death'}
                      </div>
                      <div className="text-[10.5px] font-ui font-semibold text-[#475569] dark:text-slate-400 truncate">
                        {isPt
                          ? 'Blocos fecham a arena no último minuto'
                          : 'Arena walls close in during final minute'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-md font-ui font-black text-[11px] uppercase whitespace-nowrap shrink-0 border ${
                      settings.suddenDeath
                        ? 'bg-[#DC2626] text-white border-[#7F1D1D]'
                        : 'bg-slate-200 dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {settings.suddenDeath ? (isPt ? 'ON' : 'ON') : 'OFF'}
                  </span>
                </button>
              </div>
            </div>

            {/* Right Deck: Arena & Arsenal */}
            <div className="p-4 sm:p-5 [@media(max-height:480px)]:p-2.5 divide-y divide-[#E2E8F0] dark:divide-slate-800/90 flex flex-col justify-between gap-2">
              {/* Modo de Arena com Mini Preview */}
              <div className="pb-4 [@media(max-height:480px)]:pb-2 space-y-2.5 [@media(max-height:480px)]:space-y-1.5">
                <span className="flex items-center gap-2 text-xs font-ui font-black uppercase tracking-wide">
                  <LayoutGrid className="w-4 h-4 text-[#D97706]" />
                  <span>{isPt ? 'Formato da Arena' : 'Arena Format'}</span>
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateSettings({ arenaMode: 'standard' });
                    }}
                    className={`p-2.5 [@media(max-height:480px)]:py-1.5 rounded-xl flex items-center gap-2.5 text-left cursor-pointer transition-all ${
                      arenaMode === 'standard'
                        ? 'mb-btn-gold'
                        : 'bg-[#F4F8FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B]'
                    }`}
                  >
                    <MiniArenaGridIcon variant="standard" active={arenaMode === 'standard'} />
                    <div className="min-w-0">
                      <div className="font-ui font-black text-xs uppercase leading-tight truncate">
                        {isPt ? 'Com Blocos' : 'Standard'}
                      </div>
                      <div className="text-[10px] font-ui font-bold opacity-80 truncate">
                        {isPt ? 'Clássico' : 'Classic'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateSettings({ arenaMode: 'clean' });
                    }}
                    className={`p-2.5 [@media(max-height:480px)]:py-1.5 rounded-xl flex items-center gap-2.5 text-left cursor-pointer transition-all ${
                      arenaMode === 'clean'
                        ? 'mb-btn-blue'
                        : 'bg-[#F4F8FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B]'
                    }`}
                  >
                    <MiniArenaGridIcon variant="clean" active={arenaMode === 'clean'} />
                    <div className="min-w-0">
                      <div className="font-ui font-black text-xs uppercase leading-tight truncate">
                        {isPt ? 'Arena Limpa' : 'Clean Arena'}
                      </div>
                      <div className="text-[10px] font-ui font-bold opacity-80 truncate">
                        {isPt ? 'Duelo Direto' : 'Open Duel'}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Dimensão da Grade */}
              <div className="py-4 [@media(max-height:480px)]:py-2 space-y-2.5 [@media(max-height:480px)]:space-y-1.5">
                <div className="flex items-center justify-between text-xs font-ui font-black">
                  <span className="flex items-center gap-2 uppercase tracking-wide">
                    <Maximize2 className="w-4 h-4 text-[#1668F0]" />
                    <span>{isPt ? 'Dimensão da Grade' : 'Grid Dimensions'}</span>
                  </span>
                  <span className="font-arcade tabular-nums text-xs text-[#1668F0] dark:text-sky-400">
                    {arenaSize}×{arenaSize}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {([15, 17, 19, 21] as const).map((sz) => {
                    const active = arenaSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          uiAudio.playSelect();
                          onUpdateSettings({ arenaSize: sz });
                        }}
                        className={`py-2 [@media(max-height:480px)]:py-1 rounded-xl flex flex-col items-center cursor-pointer tabular-nums ${
                          active
                            ? 'mb-btn-blue'
                            : 'bg-[#F4F8FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B]'
                        }`}
                      >
                        <span className="font-accent font-black text-xs leading-tight">
                          {sz}×{sz}
                        </span>
                        <span className="text-[9px] font-ui font-bold uppercase opacity-80">
                          {isPt ? GRID_SIZE_TAGS[sz].pt : GRID_SIZE_TAGS[sz].en}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pool de Itens & Destruição */}
              <div className="pt-4 [@media(max-height:480px)]:pt-2 space-y-2.5 [@media(max-height:480px)]:space-y-1.5">
                <div className="p-2.5 rounded-xl bg-[#F4F8FF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-ui font-black text-xs uppercase truncate">
                        <Package className="w-4 h-4 text-[#D97706] shrink-0" />
                        <span>{isPt ? 'Pool de Itens' : 'Item Pool'}</span>
                      </span>
                      <span className="font-accent tabular-nums text-xs font-black text-[#1668F0] dark:text-sky-400 shrink-0">
                        {totalItemsCount} / 30
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#1668F0] to-[#38BDF8]"
                        style={{ width: `${Math.min(100, (totalItemsCount / 30) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      uiAudio.playSelect();
                      setShowItemEditor(true);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg mb-btn-blue font-ui font-black text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>{isPt ? 'EDITAR' : 'EDIT'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    uiAudio.playSelect();
                    onUpdateSettings({ bombsDestroyItems: settings.bombsDestroyItems === false });
                  }}
                  className={`w-full px-3 py-2 rounded-xl border-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    settings.bombsDestroyItems !== false
                      ? 'bg-[#FEF2F2] dark:bg-red-950/30 border-[#DC2626]/70 dark:border-red-500/70'
                      : 'bg-[#F8FBFF] dark:bg-[#131e36] border-[#CBD5E1] dark:border-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2 font-ui font-black text-xs uppercase min-w-0">
                    <Flame className="w-4 h-4 text-[#DC2626] shrink-0" />
                    <span className="truncate">
                      {isPt ? 'Bombas Destroem Itens e Ovos' : 'Bombs Destroy Items & Eggs'}
                    </span>
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-md font-ui font-black text-[11px] uppercase whitespace-nowrap shrink-0 border ${
                      settings.bombsDestroyItems !== false
                        ? 'bg-[#DC2626] text-white border-[#7F1D1D]'
                        : 'bg-slate-200 dark:bg-slate-800 text-[#475569] dark:text-slate-300 border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {settings.bombsDestroyItems !== false ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* DEATHMATCH & DEFENSE: Commercial 2-Column Rules Console */
          <div className="mb-lobby-panel my-auto w-full grid grid-cols-1 [@media(orientation:landscape)]:grid-cols-12 lg:grid-cols-12 divide-y [@media(orientation:landscape)]:divide-y-0 [@media(orientation:landscape)]:divide-x lg:divide-y-0 lg:divide-x divide-[#CBD5E1] dark:divide-[#23437d]">
            {/* Left Column (5/12): Arena, Duration/Tower, Mount Eggs, Combat Toggles */}
            <div className="[@media(orientation:landscape)]:col-span-5 lg:col-span-5 p-3.5 sm:p-5 [@media(max-height:480px)]:p-3 divide-y divide-[#E2E8F0] dark:divide-slate-800 flex flex-col justify-between gap-2.5 sm:gap-3">
              {/* Arena Dimensions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-ui font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
                    <Maximize2 className="w-4 h-4 text-[#1668F0] dark:text-sky-400" />
                    <span>{isPt ? 'Tamanho da Arena' : 'Arena Dimensions'}</span>
                  </h2>
                  <span className="font-arcade text-xs text-[#1668F0] dark:text-sky-400 tabular-nums">
                    {dims.cols}×{dims.rows}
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
                          uiAudio.playSelect();
                          onUpdateDmSettings({ ...dmSettings, sizePreset: preset });
                        }}
                        className={`py-2 px-1.5 rounded-lg font-accent font-black text-xs cursor-pointer tabular-nums ${
                          active
                            ? 'mb-btn-gold'
                            : 'bg-[#F4F8FF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200 hover:border-[#1668F0]'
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
                  <div className="p-2.5 rounded-xl bg-[#ECFEFF] dark:bg-cyan-950/35 border border-[#06B6D4]/50 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Shield className="w-4 h-4 text-[#0284C7] dark:text-cyan-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-ui font-black text-xs uppercase truncate">
                          {isPt ? 'Objetivo: Torre de Cristal' : 'Objective: Crystal Tower'}
                        </div>
                        <div className="text-[10.5px] font-ui font-bold text-[#0E7490] dark:text-cyan-300/90 truncate">
                          {isPt
                            ? '500 HP · Escudos alternam a cada 60s'
                            : '500 HP · Shields alternate every 60s'}
                        </div>
                      </div>
                    </div>
                    <span className="font-accent font-black text-xs text-[#0284C7] dark:text-cyan-300 uppercase shrink-0">
                      500 HP
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-ui font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-[#F59E0B]" />
                        <span>{isPt ? 'Duração' : 'Duration'}</span>
                      </h2>
                      <span className="font-arcade text-xs text-[#B45309] dark:text-amber-400 tabular-nums">
                        {formatDurationLabel(dmSettings.durationSec)}
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {DURATION_PRESETS.map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => {
                            uiAudio.playSelect();
                            onUpdateDmSettings({
                              ...dmSettings,
                              durationSec: clampDeathmatchDuration(sec),
                            });
                          }}
                          className={`py-1.5 rounded-md font-accent font-black text-[11px] cursor-pointer tabular-nums ${
                            dmSettings.durationSec === sec
                              ? 'mb-btn-gold'
                              : 'bg-[#F4F8FF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200 hover:border-[#F59E0B]'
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
                  <h2 className="font-ui font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
                    <Egg className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
                    <span>
                      {isPt ? 'Ovos de Montáveis' : 'Mount Eggs'} ({enabledMountCount}/
                      {DEATHMATCH_ALL_MOUNTS.length})
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        mountEggs: {
                          ...dmSettings.mountEggs,
                          enabled: !dmSettings.mountEggs.enabled,
                        },
                      });
                    }}
                    className={`px-3 py-1 rounded-md font-ui font-black text-[11px] cursor-pointer ${
                      dmSettings.mountEggs.enabled ? 'mb-btn-gold' : 'mb-btn-ice opacity-75'
                    }`}
                  >
                    {dmSettings.mountEggs.enabled ? (isPt ? 'ATIVADO' : 'ON') : isPt ? 'DESATIVADO' : 'OFF'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[11px] font-ui font-bold">
                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>{isPt ? 'Frequência' : 'Interval'}</span>
                      <span className="tabular-nums font-black">{dmSettings.mountEggs.intervalSec}s</span>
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
                      style={{
                        background: `linear-gradient(to right, #16A34A 0%, #4ADE80 ${eggIntervalPct}%, rgba(148,163,184,0.35) ${eggIntervalPct}%, rgba(148,163,184,0.35) 100%)`,
                      }}
                      className="w-full mb-range cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between">
                      <span>{isPt ? 'Máx. Ovos' : 'Max Eggs'}</span>
                      <span className="tabular-nums font-black">{dmSettings.mountEggs.maxActiveEggs}</span>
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
                      style={{
                        background: `linear-gradient(to right, #16A34A 0%, #4ADE80 ${eggMaxPct}%, rgba(148,163,184,0.35) ${eggMaxPct}%, rgba(148,163,184,0.35) 100%)`,
                      }}
                      className="w-full mb-range cursor-pointer"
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
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border cursor-pointer font-ui font-bold transition-colors ${
                          checked && dmSettings.mountEggs.enabled
                            ? 'bg-[#ECFDF5] dark:bg-emerald-950/35 border-[#22C55E]/70 dark:border-emerald-700'
                            : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-55'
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
                        <span
                          className="w-2 h-2 rounded-sm shrink-0 border border-black/25"
                          style={{ backgroundColor: def.accent || def.color }}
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
                    uiAudio.playSelect();
                    onUpdateDmSettings({
                      ...dmSettings,
                      loseItemsOnDeath: !dmSettings.loseItemsOnDeath,
                    });
                  }}
                  className={`py-2 px-2.5 rounded-lg font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap ${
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
                    uiAudio.playSelect();
                    onUpdateDmSettings({
                      ...dmSettings,
                      bombsDestroyItems: dmSettings.bombsDestroyItems === false,
                    });
                  }}
                  className={`py-2 px-2.5 rounded-lg font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap ${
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
                  <h2 className="font-ui font-black text-xs sm:text-sm uppercase tracking-wide flex items-center gap-2">
                    <CloudRain className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                    <span>{isPt ? 'Chuva de Itens' : 'Item Rain'}</span>
                  </h2>
                  <span className="font-accent font-black text-xs px-2 py-0.5 rounded bg-[#EFF6FF] dark:bg-sky-950/60 border border-[#38BDF8]/40 text-[#0284C7] dark:text-sky-300 tabular-nums">
                    {computedRainInterval}s · {dmSettings.itemRain.dropsPerRain}{' '}
                    {isPt ? 'itens' : 'drops'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        itemRain: { ...dmSettings.itemRain, mode: 'auto' },
                      });
                    }}
                    className={`py-2.5 px-3 rounded-xl font-ui font-black text-xs cursor-pointer ${
                      dmSettings.itemRain.mode === 'auto'
                        ? 'mb-btn-blue'
                        : 'bg-[#F4F8FF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
                    }`}
                  >
                    {isPt ? 'Automático (20%)' : 'Auto (20%)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        itemRain: { ...dmSettings.itemRain, mode: 'custom' },
                      });
                    }}
                    className={`py-2.5 px-3 rounded-xl font-ui font-black text-xs cursor-pointer ${
                      dmSettings.itemRain.mode === 'custom'
                        ? 'mb-btn-blue'
                        : 'bg-[#F4F8FF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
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
                      style={{
                        background: `linear-gradient(to right, #1668F0 0%, #38BDF8 ${rainIntervalPct}%, rgba(148,163,184,0.35) ${rainIntervalPct}%, rgba(148,163,184,0.35) 100%)`,
                      }}
                      className="flex-1 mb-range cursor-pointer"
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
                          uiAudio.playSelect();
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
                            : 'bg-[#F4F8FF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700 hover:border-[#1668F0]'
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
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer font-ui font-bold transition-colors ${
                          checked
                            ? 'bg-[#EFF6FF] dark:bg-[#172542] border-[#3B82F6]/65 dark:border-[#2c4e8a]'
                            : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-55'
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

      {/* External Bottom Action Bar with Live Rule Summary */}
      <footer className="w-full max-w-6xl mx-auto px-3 sm:px-6 pb-2.5 sm:pb-4 [@media(max-height:500px)]:pb-1.5 pt-1 flex items-center justify-between gap-2 shrink-0 z-20">
        <button
          type="button"
          data-back-button="true"
          onClick={() => {
            uiAudio.playCancel();
            onBack();
          }}
          className="h-10 sm:h-11 px-3.5 sm:px-5 rounded-xl mb-btn-ice flex items-center justify-center gap-1.5 cursor-pointer font-ui font-black text-[11px] sm:text-xs uppercase whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.75]" />
          <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
        </button>

        <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-lg bg-white/85 dark:bg-[#091122]/85 backdrop-blur-sm border border-[#0F2B5B]/20 dark:border-sky-400/25 text-xs font-ui font-black uppercase text-[#0A1D3B] dark:text-slate-200 tabular-nums">
          {!isTeamMode ? (
            <>
              <span>
                {settings.roundsToWin} {isPt ? 'VITÓRIAS' : 'WINS'}
              </span>
              <span className="opacity-45">·</span>
              <span>
                {Math.floor(settings.roundDuration / 60)}:
                {String(settings.roundDuration % 60).padStart(2, '0')}
              </span>
              <span className="opacity-45">·</span>
              <span>
                {arenaSize}×{arenaSize}
              </span>
              <span className="opacity-45">·</span>
              <span>
                {totalItemsCount} {isPt ? 'ITENS' : 'ITEMS'}
              </span>
            </>
          ) : (
            <>
              <span>
                {dims.cols}×{dims.rows}
              </span>
              <span className="opacity-45">·</span>
              <span>
                {isDefense ? '500 HP' : formatDurationLabel(dmSettings.durationSec)}
              </span>
              <span className="opacity-45">·</span>
              <span>
                {enabledItemCount} {isPt ? 'ITENS' : 'ITEMS'}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          data-autofocus="true"
          onClick={() => {
            uiAudio.playSelect();
            onAdvanceToArenaSelect();
          }}
          className="h-10 sm:h-11 px-4 sm:px-6 rounded-xl mb-btn-gold font-ui font-black text-[11px] sm:text-sm uppercase flex items-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{isPt ? 'ESCOLHER CENÁRIO' : 'CHOOSE STAGE'}</span>
          <ArrowRight className="w-4 h-4 stroke-[2.75] shrink-0" />
        </button>
      </footer>

      {/* Item Pool Modal for Battle Mode */}
      {showItemEditor && (
        <div className="fixed inset-0 z-60 bg-[#0A1D3B]/80 dark:bg-black/80 flex items-center justify-center p-3 sm:p-6 select-none">
          <div className="mb-lobby-panel max-w-2xl w-full max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="p-4 border-b-2 border-[#0F2B5B] dark:border-[#23437d] flex items-center justify-between bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] dark:from-[#16223b] dark:to-[#0d1628]">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-[#1668F0]" />
                <h3 className="font-ui font-black text-sm text-[#0A1D3B] dark:text-slate-100 uppercase">
                  {isPt ? 'ARSENAL DE ITENS (MÁX 30)' : 'ITEM ARSENAL (MAX 30)'}
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-arcade tabular-nums text-sm text-[#1668F0] dark:text-sky-400">
                  {totalItemsCount}/30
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

            <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1 bg-[#F8FBFF] dark:bg-[#0b1324]">
              {POWERUP_CATALOG.map((meta) => {
                const count = currentItems[meta.type] || 0;
                const canAdd = totalItemsCount < 30;
                return (
                  <div
                    key={meta.type}
                    className={`p-2.5 rounded-xl border-2 flex items-center justify-between gap-2 bg-white dark:bg-[#111c33] ${
                      count > 0
                        ? 'border-[#93C5FD] dark:border-[#2c4e8a]'
                        : 'border-[#E2E8F0] dark:border-slate-800 opacity-75'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg ${meta.iconBg} border border-[#0F2B5B]/40 flex items-center justify-center text-sm shrink-0`}
                      >
                        {meta.badge}
                      </div>
                      <span className="font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100 truncate">
                        {isPt ? meta.namePt : meta.nameEn}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleItemCountChange(meta.type, -1)}
                        disabled={count <= 0}
                        className={`w-7 h-7 rounded-md flex items-center justify-center text-xs ${
                          count <= 0
                            ? 'bg-[#E2E8F0] dark:bg-slate-800 text-[#94A3B8] border border-[#CBD5E1] cursor-not-allowed'
                            : 'mb-btn-ice cursor-pointer'
                        }`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center font-accent tabular-nums font-black text-sm">
                        {count}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleItemCountChange(meta.type, 1)}
                        disabled={!canAdd}
                        className={`w-7 h-7 rounded-md flex items-center justify-center text-xs ${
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

            <div className="p-3.5 border-t-2 border-[#0F2B5B] dark:border-[#23437d] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] dark:from-[#131e36] dark:to-[#0c1426] flex justify-end">
              <button
                type="button"
                onClick={() => setShowItemEditor(false)}
                className="px-6 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <Check className="w-4 h-4 text-white" />
                <span>{isPt ? 'CONCLUIR' : 'DONE'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
