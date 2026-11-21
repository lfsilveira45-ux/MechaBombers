/**
 * MechaBombers - Title Screen
 * Bright sunlit 3D arena diorama paired with glossy Ice-White, Cobalt-Blue,
 * and Golden-Amber arcade UI plaques and D-pad spatial navigation.
 */

import React, { useEffect } from 'react';
import { GameSettings } from '../game/types';
import { sound } from '../audio/soundEngine';
import { Swords, BookOpen, Settings, Wrench } from 'lucide-react';
import { TitleArena3D } from './TitleArena3D';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';

interface TitleScreenProps {
  settings: GameSettings;
  onStartBattle: () => void;
  onOpenSettings: () => void;
  onOpenEncyclopedia: () => void;
  onOpenTestRoom: () => void;
  onSelectStage?: () => void;
  onOpenHowToPlay?: () => void;
  onOpenMountsGuide?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  settings,
  onStartBattle,
  onOpenSettings,
  onOpenEncyclopedia,
  onOpenTestRoom,
}) => {
  const isPt = settings.language === 'pt';

  const handleSelect = (action: () => void) => {
    sound.playMenuSelect();
    action();
  };

  const handleHover = () => {
    sound.playMenuMove();
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        sound.playMenuSelect();
        onStartBattle();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onStartBattle]);

  return (
    <div className="relative w-full h-[100dvh] flex flex-col justify-between items-center select-none overflow-hidden bg-[#BAE6FD] mb-safe-screen">
      {/* 1. Live Sunlit 3D Character Models & Battle Arena Diorama */}
      <div className="absolute inset-0 z-0">
        <TitleArena3D />
        <div className="absolute top-0 left-0 right-0 h-28 sm:h-36 bg-gradient-to-b from-[#EAF2FF]/80 via-[#EAF2FF]/25 to-transparent pointer-events-none" />
        <div className="absolute bottom-0 left-0 right-0 h-36 sm:h-44 bg-gradient-to-t from-[#EAF2FF]/85 via-[#EAF2FF]/30 to-transparent pointer-events-none" />
      </div>

      {/* 2. Top Title Plaque */}
      <div className="relative z-10 flex flex-col items-center text-center pt-1 sm:pt-3">
        <div className="mb-panel px-6 py-3 sm:px-10 sm:py-4 flex flex-col items-center">
          <h1
            className="font-ui font-black text-3xl sm:text-5xl md:text-6xl tracking-tight text-[#FFD014] uppercase"
            style={{
              textShadow:
                '0 4px 0 #0A1D3B, -2px -2px 0 #0A1D3B, 2px -2px 0 #0A1D3B, -2px 2px 0 #0A1D3B, 2px 2px 0 #0A1D3B',
            }}
          >
            MECHABOMBERS
          </h1>
          <div className="flex items-center justify-center gap-2 mt-1.5">
            <ArcadeSpeedStripes className="hidden sm:flex w-20 -scale-x-100" />
            <span className="font-ui font-black text-[11px] sm:text-sm text-[#1668F0] tracking-widest uppercase">
              {isPt ? 'ARENA TÁTICA 3D' : '3D TACTICAL ARENA'}
            </span>
            <ArcadeSpeedStripes className="hidden sm:flex w-20" />
          </div>
        </div>
      </div>

      {/* Center stays open for the 3D arena diorama */}
      <div className="flex-1 pointer-events-none" />

      {/* 3. Bottom Docked Glossy Action Deck */}
      <div className="relative z-10 flex flex-col items-center gap-2.5 w-full max-w-3xl pb-2 sm:pb-4 px-2 sm:px-4">
        <div className="mb-shell-ice w-full p-3 sm:p-4 rounded-2xl flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {/* Primary Action */}
          <button
            data-autofocus="true"
            onClick={() => handleSelect(onStartBattle)}
            onMouseEnter={handleHover}
            className="flex items-center justify-center gap-2 px-6 sm:px-7 py-3 rounded-full mb-btn-gold font-ui font-black text-sm sm:text-base tracking-wide uppercase cursor-pointer w-full sm:w-auto whitespace-nowrap shrink-0"
          >
            <Swords className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B]" />
            <span>{isPt ? 'INICIAR BATALHA' : 'START BATTLE'}</span>
          </button>

          {/* Secondary Actions */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => handleSelect(onOpenTestRoom)}
              onMouseEnter={handleHover}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-full mb-btn-ice font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wrench className="w-4 h-4 text-[#0284c7]" />
              <span>{isPt ? 'SALA DE TESTE' : 'TEST ROOM'}</span>
            </button>

            <button
              onClick={() => handleSelect(onOpenEncyclopedia)}
              onMouseEnter={handleHover}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-full mb-btn-blue font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              <span>{isPt ? 'GUIAS' : 'GUIDES'}</span>
            </button>

            <button
              onClick={() => handleSelect(onOpenSettings)}
              onMouseEnter={handleHover}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-full mb-btn-ice font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-4 h-4 text-[#1668F0]" />
              <span>{isPt ? 'OPÇÕES' : 'SETTINGS'}</span>
            </button>
          </div>
        </div>

        {/* Navigation hint */}
        <p className="font-ui font-bold text-[10px] sm:text-xs text-[#0A1D3B] bg-white/95 border-2 border-[#0F2B5B] px-4 py-1 rounded-full shadow-[0_2px_0_#0F2B5B] tracking-wide text-center uppercase">
          {isPt
            ? 'NAVEGUE COM D-PAD / BOTÃO A OU TECLAS DIRECIONAIS'
            : 'NAVIGATE WITH D-PAD / A BUTTON OR ARROW KEYS'}
        </p>
      </div>
    </div>
  );
};
