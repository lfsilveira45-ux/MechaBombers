/**
 * MechaBombers - Mode Select Screen
 * Displays the 4 game modalities in an interactive horizontal slider with edge arrow controls
 * and a seamless gradient fade blending each live arena screenshot into the button surface.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameSettings } from '../game/types';
import { uiAudio } from '../audio/gameAudioBridge';
import { ArrowLeft, ChevronLeft, ChevronRight, Flame, Rocket, Shield, Swords, Wrench } from 'lucide-react';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';

import storyArt from '../assets/images/mode_story_screen_1797651037028.jpg';
import battleArt from '../assets/images/mode_battle_screen.jpg';
import deathmatchArt from '../assets/images/mode_deathmatch_screen.jpg';
import defenseArt from '../assets/images/mode_defense_screen.jpg';
import trainingArt from '../assets/images/mode_training_screen.jpg';

export type PlayableGameMode = 'battle' | 'deathmatch' | 'defense';

interface ModeSelectScreenProps {
  settings: GameSettings;
  onSelectMode: (mode: PlayableGameMode) => void;
  onSelectStory: () => void;
  onSelectTraining: () => void;
  onBack: () => void;
}

interface ModeCardDef {
  id: 'story' | 'battle' | 'deathmatch' | 'defense' | 'training';
  titlePt: string;
  titleEn: string;
  descPt: string;
  descEn: string;
  ctaPt: string;
  ctaEn: string;
  image: string;
  fadeBaseRgb: string;
  accentGradient: string;
  borderClass: string;
  ctaClass: string;
  icon: React.ReactNode;
}

const MODE_CARDS: ModeCardDef[] = [
  {
    id: 'story',
    titlePt: 'MODO HISTÓRIA',
    titleEn: 'STORY MODE',
    descPt: 'Explore 10 planetas abertos com a nave Bomber-One, invada arenas, derrote tropas e destrua Torres.',
    descEn: 'Explore 10 open sectors aboard Bomber-One, breach battle arenas, defeat troops & shatter Towers.',
    ctaPt: 'INICIAR JORNADA',
    ctaEn: 'START JOURNEY',
    image: storyArt,
    fadeBaseRgb: '11, 20, 48',
    accentGradient: 'from-[#2563EB] via-[#1E1B4B] to-[#0B1430]',
    borderClass:
      'border-[#1D4ED8] dark:border-[#60A5FA]/80 hover:border-[#FACC15] dark:hover:border-[#FACC15]',
    ctaClass: 'bg-[#FFD014] text-[#0A1D3B] border-[#0F2B5B]',
    icon: <Rocket className="w-5 h-5 text-[#FACC15]" />,
  },
  {
    id: 'battle',
    titlePt: 'BATALHA',
    titleEn: 'BATTLE',
    descPt: 'Combate clássico de bombas, blocos destrutíveis e sobrevivência entre 6 mechas.',
    descEn: 'Classic bomb arena with destructible blocks and 6-fighter last-mecha-standing.',
    ctaPt: 'CONFIGURAR',
    ctaEn: 'CONFIGURE',
    image: battleArt,
    fadeBaseRgb: '8, 21, 47',
    accentGradient: 'from-[#1D4ED8] via-[#0F2B5B] to-[#08152F]',
    borderClass:
      'border-[#0D2E6E] dark:border-[#38BDF8]/80 hover:border-[#FACC15] dark:hover:border-[#FACC15]',
    ctaClass: 'bg-[#FFD014] text-[#0A1D3B] border-[#0F2B5B]',
    icon: <Swords className="w-5 h-5 text-[#FFD014]" />,
  },
  {
    id: 'deathmatch',
    titlePt: 'DEATH MATCH',
    titleEn: 'DEATH MATCH',
    descPt: 'Equipes livres em arena aberta 360° com chuva de itens, montáveis e respawn.',
    descEn: 'Free team combat in an open 360° arena with item rain, mounts, and respawns.',
    ctaPt: 'CONFIGURAR',
    ctaEn: 'CONFIGURE',
    image: deathmatchArt,
    fadeBaseRgb: '26, 5, 10',
    accentGradient: 'from-[#B91C1C] via-[#450A0A] to-[#1A050A]',
    borderClass:
      'border-[#7F1D1D] dark:border-[#F87171]/80 hover:border-[#FACC15] dark:hover:border-[#FACC15]',
    ctaClass: 'bg-[#EF4444] text-white border-[#450A0A]',
    icon: <Flame className="w-5 h-5 text-[#FCA5A5]" />,
  },
  {
    id: 'defense',
    titlePt: 'DEFENSIVO',
    titleEn: 'DEFENSIVE',
    descPt: 'Ataque e proteja torres de cristal com escudos alternados até destruir a base rival.',
    descEn: 'Attack and defend crystal towers with alternating shields until the rival base falls.',
    ctaPt: 'CONFIGURAR',
    ctaEn: 'CONFIGURE',
    image: defenseArt,
    fadeBaseRgb: '4, 24, 36',
    accentGradient: 'from-[#0E7490] via-[#083344] to-[#041824]',
    borderClass:
      'border-[#155E75] dark:border-[#22D3EE]/80 hover:border-[#FACC15] dark:hover:border-[#FACC15]',
    ctaClass: 'bg-[#06B6D4] text-[#041824] border-[#083344]',
    icon: <Shield className="w-5 h-5 text-[#67E8F9]" />,
  },
  {
    id: 'training',
    titlePt: 'TREINO',
    titleEn: 'TRAINING',
    descPt: 'Entre direto no laboratório para testar habilidades especiais, bombas e montáveis.',
    descEn: 'Jump straight into the training lab to test special abilities, bombs, and mounts.',
    ctaPt: 'ENTRAR DIRETO',
    ctaEn: 'ENTER NOW',
    image: trainingArt,
    fadeBaseRgb: '9, 18, 36',
    accentGradient: 'from-[#0284C7] via-[#0F172A] to-[#091224]',
    borderClass:
      'border-[#0369A1] dark:border-[#60A5FA]/80 hover:border-[#FACC15] dark:hover:border-[#FACC15]',
    ctaClass: 'bg-[#F8FAFC] text-[#0A1D3B] border-[#0F2B5B]',
    icon: <Wrench className="w-5 h-5 text-[#7DD3FC]" />,
  },
];

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  settings,
  onSelectMode,
  onSelectStory,
  onSelectTraining,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  const syncScrollEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(maxScroll - el.scrollLeft > 8);
    if (maxScroll > 0) {
      const ratio = el.scrollLeft / maxScroll;
      setActiveSlideIdx(Math.min(MODE_CARDS.length - 1, Math.round(ratio * (MODE_CARDS.length - 1))));
    } else {
      setActiveSlideIdx(0);
    }
  }, []);

  useEffect(() => {
    syncScrollEdges();
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(syncScrollEdges);
    ro.observe(el);
    window.addEventListener('resize', syncScrollEdges);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncScrollEdges);
    };
  }, [syncScrollEdges]);

  const slideBy = useCallback((dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    uiAudio.playMove();
    const step = Math.max(300, Math.round(el.clientWidth * 0.45));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  }, []);

  const scrollToCard = useCallback((idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const targetLeft = (idx / Math.max(1, MODE_CARDS.length - 1)) * maxScroll;
    uiAudio.playMove();
    el.scrollTo({ left: targetLeft, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        slideBy(-1);
      } else if (e.key === 'ArrowRight') {
        slideBy(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slideBy]);

  const handleChoose = (cardId: ModeCardDef['id']) => {
    uiAudio.playSelect();
    if (cardId === 'story') {
      onSelectStory();
    } else if (cardId === 'training') {
      onSelectTraining();
    } else {
      onSelectMode(cardId);
    }
  };

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-bg-ice text-[#0A1D3B] dark:text-slate-100">
      {/* Top Header Bar */}
      <header className="mb-header-bar w-full px-3 sm:px-6 py-2 [@media(max-height:500px)]:py-1.5 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-ui font-black text-sm sm:text-xl md:text-2xl tracking-tight text-[#0A1D3B] dark:text-slate-100 uppercase truncate">
            {isPt ? 'ESCOLHER MODALIDADE' : 'SELECT GAME MODE'}
          </h1>
          <ArcadeSpeedStripes className="hidden lg:flex w-44 shrink-0" />
        </div>
      </header>

      {/* Main Horizontal Slider Area with Edge Arrow Controls */}
      <div className="relative flex-1 min-h-0 w-full max-w-[1460px] mx-auto px-2 sm:px-5 py-2 [@media(max-height:500px)]:py-1.5 flex items-center">
        {/* Left Extremity Arrow Button (Outside Cards) */}
        <button
          type="button"
          onClick={() => slideBy(-1)}
          disabled={!canScrollLeft}
          aria-label={isPt ? 'Deslizar para a esquerda' : 'Slide left'}
          className={`shrink-0 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center transition-all mr-1.5 sm:mr-3 ${
            canScrollLeft
              ? 'mb-btn-gold cursor-pointer hover:scale-105'
              : 'mb-btn-ice opacity-35 cursor-not-allowed'
          }`}
        >
          <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
        </button>

        {/* Horizontal Scrollable Slider Track */}
        <div
          ref={trackRef}
          onScroll={syncScrollEdges}
          className="flex-1 min-w-0 h-full max-h-[520px] flex items-center gap-3 sm:gap-5 overflow-x-auto scroll-smooth snap-x snap-mandatory py-1.5 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {MODE_CARDS.map((card, idx) => {
            const imgFailed = !!failedImgs[card.id];
            return (
              <button
                key={card.id}
                type="button"
                data-autofocus={idx === 0 ? 'true' : undefined}
                onClick={() => handleChoose(card.id)}
                onMouseEnter={() => uiAudio.playMove()}
                className={`group relative flex-none w-[74vw] max-w-[320px] sm:w-[270px] md:w-[320px] lg:w-[375px] h-full max-h-[480px] snap-center rounded-[18px] sm:rounded-[22px] overflow-hidden border-[3px] ${card.borderClass} bg-gradient-to-b ${card.accentGradient} shadow-[0_8px_20px_rgba(10,29,59,0.28)] dark:shadow-[0_12px_26px_rgba(0,0,0,0.6)] flex flex-col justify-end text-left cursor-pointer transition-all duration-200 hover:-translate-y-1`}
              >
                {/* Upper Arena Image + Seamless Fade Gradient into Card Body */}
                <div className="absolute inset-0 z-0 overflow-hidden bg-[#0B162C]">
                  {!imgFailed ? (
                    <img
                      src={card.image}
                      alt={isPt ? card.titlePt : card.titleEn}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImgs((prev) => ({ ...prev, [card.id]: true }))}
                      className="w-full h-[66%] [@media(max-height:500px)]:h-[60%] object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div
                      className={`w-full h-[66%] bg-gradient-to-br ${card.accentGradient} flex items-center justify-center opacity-80`}
                    >
                      <div className="scale-[2.2] opacity-45">{card.icon}</div>
                    </div>
                  )}

                  {/* Smooth Multi-Stop Degrade Fade Blending Image into Lower Dock */}
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `linear-gradient(180deg, rgba(${card.fadeBaseRgb}, 0.04) 0%, rgba(${card.fadeBaseRgb}, 0.08) 32%, rgba(${card.fadeBaseRgb}, 0.74) 52%, rgba(${card.fadeBaseRgb}, 0.96) 66%, rgba(${card.fadeBaseRgb}, 1) 100%)`,
                    }}
                  />
                </div>

                {/* Top Corner Icon Crest */}
                <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#071329]/85 border-2 border-white/30 flex items-center justify-center shadow-[0_4px_10px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-110">
                  {card.icon}
                </div>

                {/* Foreground Copy & CTA Footer */}
                <div className="relative z-10 p-3 sm:p-4 lg:p-5 [@media(max-height:500px)]:p-3 space-y-1.5 sm:space-y-2.5">
                  <div className="space-y-0.5 sm:space-y-1">
                    <h2 className="font-arcade text-base sm:text-xl lg:text-2xl [@media(max-height:500px)]:text-base text-white tracking-wide leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
                      {isPt ? card.titlePt : card.titleEn}
                    </h2>
                    <p className="font-ui font-semibold text-[11px] sm:text-xs text-[#E2E8F0] leading-snug line-clamp-2 [@media(max-height:420px)]:line-clamp-1">
                      {isPt ? card.descPt : card.descEn}
                    </p>
                  </div>

                  <div className="pt-0.5 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-3 py-1.5 sm:px-3.5 sm:py-2 [@media(max-height:500px)]:py-1 rounded-xl border-2 font-ui font-black text-[11px] sm:text-xs uppercase tracking-wide whitespace-nowrap shrink-0 shadow-[0_3px_0_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:translate-x-0.5 ${card.ctaClass}`}
                    >
                      <span>{isPt ? card.ctaPt : card.ctaEn}</span>
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.75]" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Extremity Arrow Button (Outside Cards) */}
        <button
          type="button"
          onClick={() => slideBy(1)}
          disabled={!canScrollRight}
          aria-label={isPt ? 'Deslizar para a direita' : 'Slide right'}
          className={`shrink-0 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center transition-all ml-1.5 sm:ml-3 ${
            canScrollRight
              ? 'mb-btn-gold cursor-pointer hover:scale-105'
              : 'mb-btn-ice opacity-35 cursor-not-allowed'
          }`}
        >
          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
        </button>
      </div>

      {/* External Bottom Action Bar Outside Cards */}
      <footer className="w-full max-w-[1460px] mx-auto px-3 sm:px-6 pb-2.5 sm:pb-4 [@media(max-height:500px)]:pb-2 pt-0.5 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          data-back-button="true"
          onClick={() => {
            uiAudio.playCancel();
            onBack();
          }}
          className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl mb-btn-ice flex items-center justify-center gap-1.5 cursor-pointer font-ui font-black text-xs uppercase whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.75]" />
          <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
        </button>

        {/* Extremity Slide Pagination Dots */}
        <div className="flex items-center gap-2">
          <ChevronLeft
            className={`w-4 h-4 ${canScrollLeft ? 'text-[#1668F0] dark:text-[#38BDF8]' : 'opacity-25'}`}
          />
          <div className="flex items-center gap-1.5">
            {MODE_CARDS.map((card, i) => (
              <button
                key={card.id}
                type="button"
                aria-label={isPt ? card.titlePt : card.titleEn}
                onClick={() => scrollToCard(i)}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  activeSlideIdx === i
                    ? 'w-7 bg-[#1668F0] dark:bg-[#38BDF8]'
                    : 'w-2.5 bg-[#94A3B8]/60 dark:bg-slate-600 hover:bg-[#64748B]'
                }`}
              />
            ))}
          </div>
          <ChevronRight
            className={`w-4 h-4 ${canScrollRight ? 'text-[#1668F0] dark:text-[#38BDF8]' : 'opacity-25'}`}
          />
        </div>
      </footer>
    </div>
  );
};
