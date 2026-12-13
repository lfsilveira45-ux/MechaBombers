/**
 * MechaBombers - Full-Screen 3D Guides Showcase (Characters, Mounts & Items)
 * Mirrors the Character Selection 3D hangar spotlight stage so players can inspect
 * every playable mecha, biological mount, and power-up item in full 3D on the left
 * with an uncluttered adaptive information dock on the right.
 */

import React, { useEffect, useRef, useState } from 'react';
import { GameSettings, CharacterId, MountType, PowerUpType } from '../game/types';
import { CHARACTERS, MOUNTS } from '../game/constants';
import { appResourceManager } from '../graphics/appResourceManager';
import { sound } from '../audio/soundEngine';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Flame,
  Package,
  RotateCw,
  Shield,
  Sparkles,
  User,
  Zap,
} from 'lucide-react';
import { CharacterSpotlight3D } from './CharacterSpotlight3D';

export type GuideTab = 'characters' | 'mounts' | 'items';

interface EncyclopediaModalProps {
  settings: GameSettings;
  onClose: () => void;
  initialTab?: GuideTab;
}

const CHARACTER_IDS: CharacterId[] = [
  'vektor',
  'bastion',
  'sprout',
  'prism',
  'fuse',
  'aegis',
  'hopper',
  'echo',
  'clamp',
  'nova',
];

const MOUNT_TYPES: MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

const ITEM_TYPES: PowerUpType[] = [
  'bomb_up',
  'fire_up',
  'speed_up',
  'full_fire',
  'bomb_kick',
  'bomb_throw',
  'punch',
  'heart',
  'egg',
  'remote_bomb',
  'pierce_bomb',
  'rubber_bomb',
  'vest',
  'skull',
];

interface ItemGuideCopy {
  namePt: string;
  nameEn: string;
  shortPt: string;
  shortEn: string;
  categoryPt: string;
  categoryEn: string;
  accent: string;
  effectPt: string;
  effectEn: string;
}

const ITEM_GUIDE_DATA: Record<PowerUpType, ItemGuideCopy> = {
  bomb_up: {
    namePt: 'Bomba Extra',
    nameEn: 'Bomb Up',
    shortPt: '+Bomba',
    shortEn: '+Bomb',
    categoryPt: 'Atributo',
    categoryEn: 'Stat',
    accent: '#38bdf8',
    effectPt: 'Permite soltar mais uma bomba simultânea na arena. Acumulativo até o limite máximo de 10 bombas.',
    effectEn: 'Allows placing one additional simultaneous bomb. Cumulative up to a maximum of 10 bombs.',
  },
  fire_up: {
    namePt: 'Chama +1',
    nameEn: 'Fire Up',
    shortPt: '+Chama',
    shortEn: '+Fire',
    categoryPt: 'Atributo',
    categoryEn: 'Stat',
    accent: '#f97316',
    effectPt: 'Aumenta o alcance da explosão das suas bombas em +1 bloco em todas as 4 direções. Acumulativo.',
    effectEn: 'Increases your bomb blast radius by +1 tile in all 4 cardinal directions. Cumulative.',
  },
  speed_up: {
    namePt: 'Patins Turbo',
    nameEn: 'Speed Skates',
    shortPt: 'Patins',
    shortEn: 'Skates',
    categoryPt: 'Atributo',
    categoryEn: 'Stat',
    accent: '#38bdf8',
    effectPt: 'Aumenta a velocidade de deslocamento do personagem para atravessar corredores e escapar de explosões rapidamente.',
    effectEn: 'Increases character movement speed to cross corridors quickly and escape incoming blasts.',
  },
  full_fire: {
    namePt: 'Fogo Máximo',
    nameEn: 'Full Fire',
    shortPt: 'Fogo Máx',
    shortEn: 'Full Fire',
    categoryPt: 'Ultra Raro',
    categoryEn: 'Ultra Rare',
    accent: '#facc15',
    effectPt: 'Item raro (1 por partida): eleva instantaneamente o alcance das suas explosões ao poder máximo de 15 blocos.',
    effectEn: 'Rare item (1 per match): instantly raises your bomb blast radius to maximum power (15 tiles).',
  },
  bomb_kick: {
    namePt: 'Chute de Bomba',
    nameEn: 'Bomb Kick',
    shortPt: 'Chute',
    shortEn: 'Kick',
    categoryPt: 'Ação',
    categoryEn: 'Action',
    accent: '#22d3ee',
    effectPt: 'Ao encostar em uma bomba parada, chuta a bomba em linha reta até colidir com um bloco, parede ou jogador.',
    effectEn: 'Walking into a stationary bomb kicks it sliding in a straight line until it hits an obstacle or rival.',
  },
  bomb_throw: {
    namePt: 'Luva de Arremesso',
    nameEn: 'Power Glove',
    shortPt: 'Luva B.',
    shortEn: 'Glove',
    categoryPt: 'Ação',
    categoryEn: 'Action',
    accent: '#60a5fa',
    effectPt: 'Permite segurar a bomba acima da cabeça (congelando o pavio) e arremessá-la até 5 blocos à frente por cima de obstáculos.',
    effectEn: 'Allows picking up a bomb overhead (freezing its fuse) and hurling it up to 5 tiles forward over obstacles.',
  },
  punch: {
    namePt: 'Luva de Boxe',
    nameEn: 'Boxing Punch',
    shortPt: 'Boxe',
    shortEn: 'Punch',
    categoryPt: 'Ação',
    categoryEn: 'Action',
    accent: '#ef4444',
    effectPt: 'Desfere um soco poderoso à frente capaz de arremessar bombas e atordoar adversários por até 4 blocos.',
    effectEn: 'Delivers a heavy forward punch that knocks bombs and rivals up to 4 tiles away.',
  },
  heart: {
    namePt: 'Coração Extra',
    nameEn: 'Extra Heart',
    shortPt: 'Coração',
    shortEn: 'Heart',
    categoryPt: 'Ultra Raro',
    categoryEn: 'Ultra Rare',
    accent: '#f43f5e',
    effectPt: 'Concede 1 vida adicional que absorve um golpe letal automaticamente e ativa invencibilidade breve para contra-atacar.',
    effectEn: 'Grants 1 extra life that automatically absorbs a lethal hit and triggers brief invulnerability.',
  },
  egg: {
    namePt: 'Ovo Biomecânico',
    nameEn: 'Mecha Egg',
    shortPt: 'Ovo',
    shortEn: 'Egg',
    categoryPt: 'Montaria',
    categoryEn: 'Mount',
    accent: '#00e5ff',
    effectPt: 'Choca instantaneamente uma das 7 criaturas montáveis aleatórias, garantindo habilidade exclusiva e proteção extra.',
    effectEn: 'Instantly hatches one of the 7 rideable creatures, granting a unique active skill and extra hit protection.',
  },
  remote_bomb: {
    namePt: 'Controle Remoto',
    nameEn: 'Remote Control',
    shortPt: 'Remoto',
    shortEn: 'Remote',
    categoryPt: 'Bomba',
    categoryEn: 'Bomb',
    accent: '#38bdf8',
    effectPt: 'Substitui o pavio automático pela detonação manual: suas bombas explodem exatamente quando você acionar o controle.',
    effectEn: 'Replaces timed fuses with manual detonation: your bombs explode on command whenever you trigger them.',
  },
  pierce_bomb: {
    namePt: 'Bomba Perfurante',
    nameEn: 'Pierce Bomb',
    shortPt: 'Espinhos',
    shortEn: 'Pierce',
    categoryPt: 'Bomba',
    categoryEn: 'Bomb',
    accent: '#ef4444',
    effectPt: 'Suas explosões atravessam todos os blocos destrutíveis ao longo do alcance total sem serem interrompidas no primeiro bloco.',
    effectEn: 'Your explosions pierce straight through all soft blocks along full blast range instead of stopping at the first block.',
  },
  rubber_bomb: {
    namePt: 'Bomba Borracha',
    nameEn: 'Rubber Bomb',
    shortPt: 'Borracha',
    shortEn: 'Rubber',
    categoryPt: 'Bomba',
    categoryEn: 'Bomb',
    accent: '#10b981',
    effectPt: 'Bomba elástica que ricocheteia e quica imprevisivelmente ao ser chutada ou arremessada pela arena.',
    effectEn: 'Elastic bomb that rebounds and bounces unpredictably across the arena when kicked or thrown.',
  },
  vest: {
    namePt: 'Colete Blindado',
    nameEn: 'Armor Vest',
    shortPt: 'Colete',
    shortEn: 'Vest',
    categoryPt: 'Proteção',
    categoryEn: 'Defense',
    accent: '#facc15',
    effectPt: 'Ativa escudo de invulnerabilidade temporária por 10 segundos contra explosões e armadilhas.',
    effectEn: 'Activates a 10-second temporary invulnerability shield against blasts and arena hazards.',
  },
  skull: {
    namePt: 'Caveira Maldita',
    nameEn: 'Cursed Skull',
    shortPt: 'Caveira',
    shortEn: 'Skull',
    categoryPt: 'Maldição',
    categoryEn: 'Curse',
    accent: '#a855f7',
    effectPt: 'Aplica maldições aleatórias temporárias (controles invertidos, soltar bombas sem parar ou lentidão). Pode ser transferida ao encostar em rivais.',
    effectEn: 'Inflicts random temporary curses (reversed controls, forced bomb drops, or slow movement). Can be passed to rivals on contact.',
  },
};

export const EncyclopediaModal: React.FC<EncyclopediaModalProps> = ({
  settings,
  onClose,
  initialTab = 'characters',
}) => {
  const isPt = settings.language === 'pt';
  const isDark = settings.uiTheme === 'dark';

  const [activeTab, setActiveTab] = useState<GuideTab>(initialTab);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isWalking, setIsWalking] = useState<boolean>(false);
  const [autoSpin, setAutoSpin] = useState<boolean>(false);
  const [poseBurstCount, setPoseBurstCount] = useState<number>(0);

  const maxIndex =
    activeTab === 'characters'
      ? CHARACTER_IDS.length
      : activeTab === 'mounts'
      ? MOUNT_TYPES.length
      : ITEM_TYPES.length;

  const safeIndex = Math.min(selectedIndex, Math.max(0, maxIndex - 1));
  const activeChar = CHARACTER_IDS[safeIndex] || CHARACTER_IDS[0];
  const activeMount = MOUNT_TYPES[safeIndex] || MOUNT_TYPES[0];
  const activeItem = ITEM_TYPES[safeIndex] || ITEM_TYPES[0];

  useEffect(() => appResourceManager.acquireBlockingModal(), []);

  useEffect(() => {
    setSelectedIndex(0);
    setPoseBurstCount(0);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'characters') {
      void appResourceManager.preloadCharacterAssets(activeChar);
    }
  }, [activeTab, activeChar]);

  const cycleEntry = (dir: -1 | 1) => {
    sound.playMenuMove();
    setSelectedIndex((prev) => (prev + dir + maxIndex) % maxIndex);
  };

  const cycleEntryRef = useRef(cycleEntry);
  cycleEntryRef.current = cycleEntry;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && activeEl.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        cycleEntryRef.current(-1);
      } else if (e.key === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        cycleEntryRef.current(1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        sound.playMenuCancel();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const subjectType =
    activeTab === 'characters' ? 'character' : activeTab === 'mounts' ? 'mount' : 'item';

  return (
    <div className="fixed inset-0 z-50 w-full h-[100dvh] overflow-hidden select-none text-[#0A1D3B] dark:text-slate-100">
      {/* FULL-SCREEN EXCLUSIVE 3D HANGAR SHOWCASE STAGE */}
      <div className="absolute inset-0 z-0">
        <CharacterSpotlight3D
          subjectType={subjectType}
          charId={activeChar}
          mountType={activeMount}
          itemType={activeItem}
          isPt={isPt}
          isDark={isDark}
          isWalking={isWalking}
          autoSpin={autoSpin}
          poseBurstCount={poseBurstCount}
          hideFloatingControls
          pauseOnModal={false}
          screenGroup={null}
          className="w-full h-full"
        />
      </div>

      {/* UNIFIED ADAPTIVE NON-OVERLAPPING HUD OVERLAY */}
      <div className="relative z-20 w-full h-full flex flex-col justify-between p-2 sm:p-3.5 lg:p-5 [@media(max-height:460px)]:p-2 gap-1.5 sm:gap-2.5 pointer-events-none">
        {/* TOP NAVIGATION & CATEGORY SWITCHER */}
        <header className="shrink-0 flex items-center justify-between gap-1 sm:gap-2">
          <div className="flex items-center gap-1 shrink-0 pointer-events-auto">
            <button
              type="button"
              data-back-button="true"
              onClick={() => {
                sound.playMenuCancel();
                onClose();
              }}
              className="h-8 sm:h-9 px-1.5 sm:px-3.5 rounded-xl mb-btn-ice flex items-center gap-0.5 sm:gap-1 cursor-pointer font-ui font-black text-[9px] sm:text-xs uppercase whitespace-nowrap"
            >
              <ArrowLeft className="w-3 h-3 sm:w-4 sm:h-4 stroke-[2.75]" />
              <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto min-w-0 justify-start sm:justify-end pointer-events-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                sound.playMenuSelect();
                setActiveTab('characters');
              }}
              className={`h-8 sm:h-9 px-1.5 sm:px-3.5 rounded-xl border-2 flex items-center gap-1 sm:gap-1.5 font-ui font-black text-[8.5px] sm:text-xs uppercase transition-all shrink-0 cursor-pointer whitespace-nowrap ${
                activeTab === 'characters'
                  ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                  : 'border-[#94A3B8]/80 dark:border-slate-700 bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-100 hover:border-[#1668F0]'
              }`}
            >
              <User className="hidden min-[440px]:inline w-3.5 h-3.5 shrink-0" />
              <span>{isPt ? 'PERSONAGENS' : 'CHARACTERS'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playMenuSelect();
                setActiveTab('mounts');
              }}
              className={`h-8 sm:h-9 px-1.5 sm:px-3.5 rounded-xl border-2 flex items-center gap-1 sm:gap-1.5 font-ui font-black text-[8.5px] sm:text-xs uppercase transition-all shrink-0 cursor-pointer whitespace-nowrap ${
                activeTab === 'mounts'
                  ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                  : 'border-[#94A3B8]/80 dark:border-slate-700 bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-100 hover:border-[#1668F0]'
              }`}
            >
              <Shield className="hidden min-[440px]:inline w-3.5 h-3.5 shrink-0" />
              <span>{isPt ? 'MONTÁVEIS' : 'MOUNTS'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playMenuSelect();
                setActiveTab('items');
              }}
              className={`h-8 sm:h-9 px-1.5 sm:px-3.5 rounded-xl border-2 flex items-center gap-1 sm:gap-1.5 font-ui font-black text-[8.5px] sm:text-xs uppercase transition-all shrink-0 cursor-pointer whitespace-nowrap ${
                activeTab === 'items'
                  ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                  : 'border-[#94A3B8]/80 dark:border-slate-700 bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-100 hover:border-[#1668F0]'
              }`}
            >
              <Package className="hidden min-[440px]:inline w-3.5 h-3.5 shrink-0" />
              <span>{isPt ? 'ITENS' : 'ITEMS'}</span>
            </button>
          </div>
        </header>

        {/* ADAPTIVE STAGE BODY:
            - Portrait: Unobstructed 3D model + floating toolbar above; focused info card + grid below
            - Landscape: 3D model + floating toolbar cleanly on LEFT; focused info card + grid on RIGHT */}
        <div className="flex-1 min-h-0 flex flex-col [@media(orientation:landscape)]:grid [@media(orientation:landscape)]:grid-cols-12 gap-2 sm:gap-3 items-stretch">
          {/* LEFT / UPPER SUBJECT STAGE COLUMN */}
          <div className="flex-1 min-h-0 [@media(orientation:landscape)]:col-span-6 lg:col-span-7 flex flex-col justify-end">
            <div className="pointer-events-auto flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap pb-0.5 [@media(max-height:460px)]:pb-0">
              <button
                type="button"
                onClick={() => cycleEntry(-1)}
                aria-label={isPt ? 'Anterior' : 'Previous'}
                className="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:460px)]:w-7 [@media(max-height:460px)]:h-7 rounded-xl mb-btn-gold flex items-center justify-center cursor-pointer hover:scale-105 transition-transform shrink-0"
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] stroke-[3]" />
              </button>

              {activeTab !== 'items' && (
                <button
                  type="button"
                  onClick={() => setIsWalking((prev) => !prev)}
                  className={`h-8 sm:h-9 [@media(max-height:460px)]:h-7 px-2.5 sm:px-3 [@media(max-height:460px)]:px-2 rounded-xl font-ui font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer border-2 border-[#0F2B5B] dark:border-[#335596] shadow-[0_2px_0_#0F2B5B] dark:shadow-[0_2px_0_#040812] transition-colors whitespace-nowrap ${
                    isWalking
                      ? 'bg-[#10B981] text-white'
                      : 'bg-white dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-100 hover:bg-[#D1FAE5] dark:hover:bg-emerald-950'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5 shrink-0" />
                  <span>{isPt ? 'ANDAR' : 'WALK'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setPoseBurstCount((c) => c + 1)}
                className="h-8 sm:h-9 [@media(max-height:460px)]:h-7 px-2.5 sm:px-3 [@media(max-height:460px)]:px-2 rounded-xl mb-btn-gold font-ui font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>POSE</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoSpin((prev) => !prev)}
                className={`h-8 sm:h-9 [@media(max-height:460px)]:h-7 px-2.5 sm:px-3 [@media(max-height:460px)]:px-2 rounded-xl font-ui font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer border-2 border-[#0F2B5B] dark:border-[#335596] shadow-[0_2px_0_#0F2B5B] dark:shadow-[0_2px_0_#040812] transition-colors whitespace-nowrap ${
                  autoSpin
                    ? 'bg-[#1668F0] text-white'
                    : 'bg-white dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-100 hover:bg-[#FEF08A] dark:hover:bg-sky-900'
                }`}
              >
                <RotateCw className={`w-3.5 h-3.5 shrink-0 ${autoSpin ? 'animate-spin' : ''}`} />
                <span>{isPt ? 'GIRAR' : 'SPIN'}</span>
              </button>

              <button
                type="button"
                onClick={() => cycleEntry(1)}
                aria-label={isPt ? 'Próximo' : 'Next'}
                className="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:460px)]:w-7 [@media(max-height:460px)]:h-7 rounded-xl mb-btn-gold flex items-center justify-center cursor-pointer hover:scale-105 transition-transform shrink-0"
              >
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] stroke-[3]" />
              </button>
            </div>
          </div>

          {/* RIGHT / LOWER DOCK: FOCUSED INFO WINDOW + EXTERNAL SELECTOR GRID */}
          <aside className="shrink-0 [@media(orientation:landscape)]:col-span-6 lg:col-span-5 flex flex-col justify-center items-end min-h-0">
            <div className="w-full sm:max-w-[455px] max-h-[52dvh] [@media(orientation:landscape)]:max-h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex flex-col gap-1.5 sm:gap-2.5 [@media(max-height:460px)]:gap-1.5 pointer-events-auto">
              {/* THE INFO WINDOW */}
              <div className="mb-panel bg-white/95 dark:bg-[#0b1529]/95 p-3 sm:p-5 [@media(max-height:460px)]:p-2.5 space-y-2 sm:space-y-3 [@media(max-height:460px)]:space-y-1.5 shadow-[0_12px_28px_rgba(10,29,59,0.28)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.65)]">
                {activeTab === 'characters' && (() => {
                  const charDef = CHARACTERS[activeChar] || CHARACTERS.vektor;
                  const diffLabel =
                    charDef.difficultyRating === 'easy'
                      ? isPt
                        ? 'FÁCIL'
                        : 'EASY'
                      : charDef.difficultyRating === 'medium'
                      ? isPt
                        ? 'MÉDIO'
                        : 'MEDIUM'
                      : charDef.difficultyRating === 'hard'
                      ? isPt
                        ? 'DIFÍCIL'
                        : 'HARD'
                      : 'PRO';

                  const statRows = [
                    { label: isPt ? 'VELOC.' : 'SPEED', val: charDef.speedStat, bar: 'bg-[#1668F0]' },
                    { label: isPt ? 'FOGO' : 'FIRE', val: charDef.fireStat, bar: 'bg-[#EA580C]' },
                    { label: isPt ? 'BOMBAS' : 'BOMBS', val: charDef.bombStat, bar: 'bg-[#EAB308]' },
                    { label: isPt ? 'DEFESA' : 'ARMOR', val: charDef.defenseStat, bar: 'bg-[#16A34A]' },
                  ];

                  return (
                    <>
                      <div className="pb-1.5 sm:pb-2.5 [@media(max-height:460px)]:pb-1 border-b border-[#CBD5E1] dark:border-slate-700/80 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-arcade text-lg sm:text-2xl lg:text-3xl [@media(max-height:460px)]:text-base text-[#0A1D3B] dark:text-white tracking-wide leading-none truncate">
                            {charDef.name.toUpperCase()}
                          </h2>
                          <p className="font-ui font-bold text-[10px] sm:text-xs text-[#1668F0] dark:text-[#38BDF8] mt-1 truncate">
                            {charDef.title}
                          </p>
                        </div>

                        <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border-2 border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] font-ui font-black text-[10px] sm:text-[11px] shrink-0">
                          {diffLabel}
                        </span>
                      </div>

                      {/* Compact 2x2 Attribute Grid */}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 py-1 border-b border-[#E2E8F0] dark:border-slate-800">
                        {statRows.map((st) => (
                          <div key={st.label} className="flex items-center gap-1.5 min-w-0">
                            <span className="font-ui font-extrabold text-[9px] sm:text-[10px] text-[#475569] dark:text-slate-300 w-11 sm:w-12 shrink-0 uppercase">
                              {st.label}
                            </span>
                            <div className="flex-1 flex gap-0.5 h-2 bg-[#E2E8F0] dark:bg-slate-800 rounded p-[1px]">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <div
                                  key={i}
                                  className={`flex-1 rounded-[1px] ${
                                    i < st.val ? st.bar : 'bg-[#CBD5E1] dark:bg-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Special Ability */}
                      <div className="space-y-1 [@media(max-height:460px)]:space-y-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Zap className="w-4 h-4 text-[#D97706] dark:text-[#FACC15] fill-current shrink-0" />
                            <h3 className="font-ui font-black text-xs sm:text-sm [@media(max-height:460px)]:text-[11px] text-[#1668F0] dark:text-[#38BDF8] uppercase leading-tight">
                              {isPt ? charDef.abilityNamePt : charDef.abilityNameEn}
                            </h3>
                          </div>
                          <span className="font-ui font-black text-[9px] sm:text-[10px] text-[#475569] dark:text-slate-300 tabular-nums shrink-0">
                            {isPt ? charDef.abilityCooldownPt : charDef.abilityCooldownEn}
                          </span>
                        </div>

                        <p className="font-ui font-semibold text-[11px] sm:text-xs [@media(max-height:460px)]:text-[10.5px] text-[#334155] dark:text-slate-200 leading-snug sm:leading-relaxed">
                          {isPt ? charDef.abilityDescPt : charDef.abilityDescEn}
                        </p>
                      </div>
                    </>
                  );
                })()}

                {activeTab === 'mounts' && (() => {
                  const mDef = MOUNTS[activeMount] || MOUNTS.blue_raptor;
                  const fullName = isPt ? mDef.namePt : mDef.nameEn;
                  const parenIdx = fullName.indexOf('(');
                  const mainName = parenIdx > 0 ? fullName.slice(0, parenIdx).trim() : fullName;
                  const species =
                    parenIdx > 0 ? fullName.slice(parenIdx + 1).replace(')', '').trim() : '';

                  return (
                    <>
                      <div className="pb-1.5 sm:pb-2.5 [@media(max-height:460px)]:pb-1 border-b border-[#CBD5E1] dark:border-slate-700/80 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-arcade text-lg sm:text-2xl lg:text-3xl [@media(max-height:460px)]:text-base text-[#0A1D3B] dark:text-white tracking-wide leading-none truncate">
                            {mainName.toUpperCase()}
                          </h2>
                          {species && (
                            <p className="font-ui font-bold text-[10px] sm:text-xs text-[#15803D] dark:text-emerald-400 mt-1 truncate">
                              {species}
                            </p>
                          )}
                        </div>

                        <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border-2 border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] font-ui font-black text-[10px] sm:text-xs tabular-nums shrink-0">
                          {safeIndex + 1}/{MOUNT_TYPES.length}
                        </span>
                      </div>

                      <div className="space-y-1.5 sm:space-y-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <Flame className="w-4 h-4 text-[#D97706] dark:text-[#FACC15] shrink-0" />
                            <h3 className="font-ui font-black text-xs sm:text-sm [@media(max-height:460px)]:text-[11px] text-[#1668F0] dark:text-[#38BDF8] uppercase leading-tight truncate">
                              {isPt ? mDef.abilityNamePt : mDef.abilityNameEn}
                            </h3>
                          </div>
                          <p className="font-ui font-semibold text-[11px] sm:text-xs [@media(max-height:460px)]:text-[10.5px] text-[#334155] dark:text-slate-200 leading-snug sm:leading-relaxed">
                            {isPt ? mDef.abilityPt : mDef.abilityEn}
                          </p>
                        </div>

                        <div className="pt-1.5 border-t border-[#E2E8F0] dark:border-slate-800 flex items-start gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5" />
                          <p className="font-ui font-semibold text-[10.5px] sm:text-[11px] text-[#475569] dark:text-slate-300 leading-snug">
                            <span className="font-black text-[#0A1D3B] dark:text-slate-100 uppercase">
                              {isPt ? 'Escudo Biológico: ' : 'Biological Shield: '}
                            </span>
                            {isPt
                              ? 'absorve 1 dano letal ou colisão pelo piloto.'
                              : 'absorbs 1 lethal blast or collision for the pilot.'}
                          </p>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {activeTab === 'items' && (() => {
                  const info = ITEM_GUIDE_DATA[activeItem];
                  return (
                    <>
                      <div className="pb-1.5 sm:pb-2.5 [@media(max-height:460px)]:pb-1 border-b border-[#CBD5E1] dark:border-slate-700/80 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-arcade text-lg sm:text-2xl lg:text-[1.65rem] [@media(max-height:460px)]:text-base text-[#0A1D3B] dark:text-white tracking-wide leading-none truncate">
                            {(isPt ? info.namePt : info.nameEn).toUpperCase()}
                          </h2>
                          <p className="font-ui font-bold text-[10px] sm:text-xs text-[#1668F0] dark:text-[#38BDF8] mt-1 uppercase truncate">
                            {isPt ? info.categoryPt : info.categoryEn}
                          </p>
                        </div>

                        <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border-2 border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] font-ui font-black text-[10px] sm:text-xs tabular-nums shrink-0">
                          {safeIndex + 1}/{ITEM_TYPES.length}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Package className="w-4 h-4 text-[#D97706] dark:text-[#FACC15] shrink-0" />
                          <h3 className="font-ui font-black text-xs sm:text-sm [@media(max-height:460px)]:text-[11px] text-[#1668F0] dark:text-[#38BDF8] uppercase leading-tight">
                            {isPt ? 'EFEITO EM ARENA' : 'ARENA EFFECT'}
                          </h3>
                        </div>

                        <p className="font-ui font-semibold text-[11px] sm:text-xs lg:text-sm [@media(max-height:460px)]:text-[10.5px] text-[#334155] dark:text-slate-200 leading-snug sm:leading-relaxed">
                          {isPt ? info.effectPt : info.effectEn}
                        </p>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* EXTERNAL SELECTOR GRID OUTSIDE THE WINDOW */}
              {activeTab === 'characters' && (
                <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                  {CHARACTER_IDS.map((cid, idx) => {
                    const c = CHARACTERS[cid];
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => {
                          sound.playMenuMove();
                          setSelectedIndex(idx);
                        }}
                        className={`py-1.5 [@media(max-height:460px)]:py-1 px-0.5 sm:px-1 rounded-lg font-ui font-black text-[7.5px] sm:text-[9px] tracking-tight uppercase cursor-pointer border-2 transition-all flex items-center justify-center gap-0.5 sm:gap-1 min-w-0 ${
                          active
                            ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                            : 'border-[#94A3B8]/80 dark:border-slate-700 bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-200 hover:border-[#1668F0]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full border border-[#0A1D3B] shrink-0"
                          style={{ backgroundColor: c.suitColor }}
                        />
                        <span className="truncate">{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeTab === 'mounts' && (
                <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
                  {MOUNT_TYPES.map((mt, idx) => {
                    const m = MOUNTS[mt];
                    const full = isPt ? m.namePt : m.nameEn;
                    const shortName = full.split('(')[0].trim();
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={mt}
                        type="button"
                        onClick={() => {
                          sound.playMenuMove();
                          setSelectedIndex(idx);
                        }}
                        className={`py-1.5 [@media(max-height:460px)]:py-1 px-1 rounded-lg font-ui font-black text-[8px] sm:text-[9.5px] tracking-tight uppercase cursor-pointer border-2 transition-all flex items-center justify-center gap-1 min-w-0 ${
                          active
                            ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                            : 'border-[#94A3B8]/80 dark:border-slate-700 bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-200 hover:border-[#1668F0]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full border border-[#0A1D3B] shrink-0"
                          style={{ backgroundColor: m.color }}
                        />
                        <span className="truncate">{shortName}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeTab === 'items' && (
                <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                  {ITEM_TYPES.map((it, idx) => {
                    const itemCopy = ITEM_GUIDE_DATA[it];
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={it}
                        type="button"
                        onClick={() => {
                          sound.playMenuMove();
                          setSelectedIndex(idx);
                        }}
                        className={`py-1.5 [@media(max-height:460px)]:py-1 px-0.5 sm:px-1 rounded-lg font-ui font-black text-[6.5px] sm:text-[7.5px] lg:text-[8.5px] tracking-tight uppercase cursor-pointer border-2 transition-all flex items-center justify-center gap-0.5 sm:gap-1 min-w-0 ${
                          active
                            ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                            : 'border-[#94A3B8]/80 dark:border-slate-700 bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-200 hover:border-[#1668F0]'
                        }`}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full border border-[#0A1D3B] shrink-0"
                          style={{ backgroundColor: itemCopy.accent }}
                        />
                        <span className="truncate">{isPt ? itemCopy.shortPt : itemCopy.shortEn}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
