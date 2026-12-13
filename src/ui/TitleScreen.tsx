/**
 * MechaBombers - Title Screen
 * Refined, lightweight architectural Start Menu showcasing the live 3D battle diorama,
 * high-craft beveled emblem, streamlined tactile command deck, and quick Light/Dark theme switch.
 */

import React, { useEffect } from 'react';
import { GameSettings } from '../game/types';
import { sound } from '../audio/soundEngine';
import { Play, BookOpen, Settings, Moon, Sun, ChevronRight, Globe } from 'lucide-react';
import { TitleArena3D } from './TitleArena3D';

interface TitleScreenProps {
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenEncyclopedia: () => void;
  onOpenOnlineLobby?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  settings,
  onUpdateSettings,
  onPlay,
  onOpenSettings,
  onOpenEncyclopedia,
  onOpenOnlineLobby,
}) => {
  const isPt = settings.language === 'pt';
  const isDark = settings.uiTheme === 'dark';

  const handleSelect = (action: () => void) => {
    sound.playMenuSelect();
    action();
  };

  const handleHover = () => {
    sound.playMenuMove();
  };

  const handleToggleTheme = () => {
    sound.playMenuSelect();
    onUpdateSettings({ uiTheme: isDark ? 'light' : 'dark' });
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        const activeTag = (document.activeElement as HTMLElement)?.tagName;
        if (activeTag === 'BUTTON') return;
        sound.playMenuSelect();
        onPlay();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onPlay]);

  return (
    <div className="relative w-full h-[100dvh] flex flex-col justify-between items-center select-none overflow-hidden bg-[#BAE6FD] dark:bg-[#091224] mb-safe-screen">
      {/* 1. High-Craft Live 3D Battle Diorama */}
      <div className="absolute inset-0 z-0">
        <TitleArena3D isDark={isDark} />
        <div
          className="absolute top-0 left-0 right-0 h-20 sm:h-24 pointer-events-none"
          style={{
            background: isDark
              ? 'linear-gradient(180deg, rgba(6, 11, 24, 0.56) 0%, rgba(9, 18, 36, 0.16) 60%, rgba(9, 18, 36, 0) 100%)'
              : 'linear-gradient(180deg, rgba(219, 234, 254, 0.52) 0%, rgba(219, 234, 254, 0.12) 60%, rgba(219, 234, 254, 0) 100%)',
          }}
        />
        <div
          className="absolute bottom-0 left-0 right-0 h-28 sm:h-32 pointer-events-none"
          style={{
            background: isDark
              ? 'linear-gradient(0deg, rgba(5, 10, 22, 0.72) 0%, rgba(9, 18, 36, 0.24) 62%, rgba(9, 18, 36, 0) 100%)'
              : 'linear-gradient(0deg, rgba(219, 234, 254, 0.65) 0%, rgba(219, 234, 254, 0.18) 62%, rgba(219, 234, 254, 0) 100%)',
          }}
        />
      </div>

      {/* 2. Top Header Bar */}
      <div className="relative z-10 w-full max-w-6xl flex items-start justify-between gap-2 pt-1 sm:pt-2 px-1 sm:px-2">
        <div className="hidden sm:flex w-20 shrink-0" />

        <div className="flex flex-col items-center text-center mx-auto pt-0.5">
          <h1
            className="font-arcade text-[1.45rem] sm:text-3xl md:text-[2.25rem] leading-none tracking-[0.06em] uppercase"
            style={{
              textShadow:
                '0 3px 0 #0A1D3B, 0 5px 0 #061329, -1.5px -1.5px 0 #0A1D3B, 1.5px -1.5px 0 #0A1D3B, -1.5px 1.5px 0 #0A1D3B, 1.5px 1.5px 0 #0A1D3B, 0 8px 16px rgba(5, 12, 28, 0.48)',
            }}
          >
            <span className="text-[#F8FAFC]">MECHA</span>
            <span className="text-[#FFD014]">BOMBERS</span>
          </h1>
        </div>

        <div className="flex sm:w-20 justify-end shrink-0">
          <button
            type="button"
            onClick={handleToggleTheme}
            onMouseEnter={handleHover}
            aria-label={isDark ? (isPt ? 'Ativar modo claro' : 'Switch to light mode') : (isPt ? 'Ativar modo escuro' : 'Switch to dark mode')}
            title={isDark ? (isPt ? 'Modo Claro' : 'Light Mode') : (isPt ? 'Modo Escuro' : 'Dark Mode')}
            className="h-8 px-2.5 rounded-lg mb-btn-ice flex items-center gap-1 font-ui font-black text-[10px] uppercase tracking-wide cursor-pointer whitespace-nowrap"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-[#FACC15]" />
                <span className="hidden sm:inline">{isPt ? 'CLARO' : 'LIGHT'}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-[#1668F0]" />
                <span className="hidden sm:inline">{isPt ? 'ESCURO' : 'DARK'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Unobstructed Center Showcase for the 3D Arena & Fighters */}
      <div className="flex-1 pointer-events-none" />

      {/* 3. Primary JOGAR Action & Compact Secondary Controls */}
      <div className="relative z-10 w-full max-w-2xl flex flex-wrap items-center justify-center gap-2.5 pb-3 sm:pb-5 px-3">
        <button
          type="button"
          data-autofocus="true"
          onClick={() => handleSelect(onPlay)}
          onMouseEnter={handleHover}
          className="group flex items-center justify-center gap-2 px-8 sm:px-10 py-3 rounded-xl mb-btn-gold font-ui font-black text-sm sm:text-base tracking-wider uppercase cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] fill-current shrink-0" />
          <span>{isPt ? 'JOGAR' : 'PLAY'}</span>
          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] transition-transform group-hover:translate-x-0.5 shrink-0" />
        </button>

        {onOpenOnlineLobby && (
          <button
            type="button"
            onClick={() => handleSelect(onOpenOnlineLobby)}
            onMouseEnter={handleHover}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl mb-btn-blue font-ui font-black text-xs tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4 shrink-0" />
            <span>{isPt ? 'SALAS ONLINE' : 'ONLINE ROOMS'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => handleSelect(onOpenEncyclopedia)}
          onMouseEnter={handleHover}
          className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl mb-btn-ice font-ui font-black text-xs tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-4 h-4 text-[#1668F0] dark:text-[#60A5FA] shrink-0" />
          <span>{isPt ? 'GUIAS' : 'GUIDES'}</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelect(onOpenSettings)}
          onMouseEnter={handleHover}
          className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl mb-btn-ice font-ui font-black text-xs tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
        >
          <Settings className="w-4 h-4 text-[#1668F0] dark:text-[#60A5FA] shrink-0" />
          <span>{isPt ? 'OPÇÕES' : 'OPTIONS'}</span>
        </button>
      </div>
    </div>
  );
};
