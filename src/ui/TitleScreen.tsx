/**
 * MechaBombers - Title Screen
 * Commercial arcade home frame matching the configuration lobby architecture,
 * featuring the illustrated MechaBombers key-art backdrop, top glossy header bar,
 * and compact tactical command dock.
 */

import React, { useEffect } from 'react';
import { GameSettings } from '../game/types';
import { uiAudio } from '../audio/gameAudioBridge';
import {
  Play,
  BookOpen,
  Settings,
  Moon,
  Sun,
  ChevronRight,
  Globe,
  Swords,
} from 'lucide-react';
import { LobbyIllustrationBackdrop } from './LobbyIllustrationBackdrop';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';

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
    uiAudio.playSelect();
    action();
  };

  const handleHover = () => {
    uiAudio.playMove();
  };

  const handleToggleTheme = () => {
    uiAudio.playSelect();
    onUpdateSettings({ uiTheme: isDark ? 'light' : 'dark' });
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        const activeTag = (document.activeElement as HTMLElement)?.tagName;
        if (activeTag === 'BUTTON') return;
        uiAudio.playSelect();
        onPlay();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onPlay]);

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-lobby-bg text-[#0A1D3B] dark:text-slate-100">
      {/* Illustrated MechaBombers Key-Art Backdrop */}
      <LobbyIllustrationBackdrop variant="title" />

      {/* Commercial Top Command Header */}
      <header className="mb-header-bar w-full px-3 sm:px-6 py-2.5 [@media(max-height:500px)]:py-1.5 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg border-2 border-[#0F2B5B] bg-[#FFD014] flex items-center justify-center shrink-0 shadow-[0_2px_0_#0F2B5B]">
            <Swords className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] shrink-0" />
          </div>
          <h1 className="font-arcade text-sm sm:text-xl md:text-2xl tracking-wide uppercase truncate leading-none">
            <span className="text-[#0A1D3B] dark:text-white">MECHA</span>
            <span className="text-[#D97706] dark:text-[#FFD014]">BOMBERS</span>
          </h1>
          <ArcadeSpeedStripes className="hidden md:flex w-36 lg:w-44 shrink-0" />
        </div>

        <button
          type="button"
          onClick={handleToggleTheme}
          onMouseEnter={handleHover}
          aria-label={
            isDark
              ? isPt
                ? 'Ativar modo claro'
                : 'Switch to light mode'
              : isPt
              ? 'Ativar modo escuro'
              : 'Switch to dark mode'
          }
          title={isDark ? (isPt ? 'Modo Claro' : 'Light Mode') : isPt ? 'Modo Escuro' : 'Dark Mode'}
          className="h-9 px-3 rounded-lg mb-btn-ice flex items-center gap-1.5 font-ui font-black text-[11px] uppercase tracking-wide cursor-pointer whitespace-nowrap shrink-0"
        >
          {isDark ? (
            <>
              <Sun className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
              <span className="hidden sm:inline">{isPt ? 'CLARO' : 'LIGHT'}</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-[#1668F0] shrink-0" />
              <span className="hidden sm:inline">{isPt ? 'ESCURO' : 'DARK'}</span>
            </>
          )}
        </button>
      </header>

      {/* Main Viewport: Open Key-Art Showcase + Anchored Lobby Command Panel */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 pb-3 sm:pb-6 [@media(max-height:500px)]:pb-2 pt-2 flex flex-col justify-end items-center">
        <div className="mb-lobby-panel w-full max-w-3xl p-2.5 sm:p-3.5 [@media(max-height:500px)]:p-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          {/* Primary Play Action */}
          <button
            type="button"
            data-autofocus="true"
            onClick={() => handleSelect(onPlay)}
            onMouseEnter={handleHover}
            className="group flex items-center justify-center gap-2 px-7 sm:px-9 py-3 [@media(max-height:500px)]:py-2 rounded-xl mb-btn-gold font-ui font-black text-sm sm:text-base tracking-wider uppercase cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] fill-current shrink-0" />
            <span>{isPt ? 'JOGAR' : 'PLAY'}</span>
            <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] transition-transform group-hover:translate-x-0.5 shrink-0" />
          </button>

          {/* Secondary Command Actions */}
          <div className="flex flex-wrap sm:flex-nowrap items-center justify-center sm:justify-end gap-2">
            {onOpenOnlineLobby && (
              <button
                type="button"
                onClick={() => handleSelect(onOpenOnlineLobby)}
                onMouseEnter={handleHover}
                className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 [@media(max-height:500px)]:py-2 rounded-xl mb-btn-blue font-ui font-black text-xs tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
              >
                <Globe className="w-4 h-4 shrink-0" />
                <span>{isPt ? 'SALAS ONLINE' : 'ONLINE ROOMS'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSelect(onOpenEncyclopedia)}
              onMouseEnter={handleHover}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2.5 [@media(max-height:500px)]:py-2 rounded-xl mb-btn-ice font-ui font-black text-xs tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4 text-[#1668F0] dark:text-[#60A5FA] shrink-0" />
              <span>{isPt ? 'GUIAS' : 'GUIDES'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelect(onOpenSettings)}
              onMouseEnter={handleHover}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2.5 [@media(max-height:500px)]:py-2 rounded-xl mb-btn-ice font-ui font-black text-xs tracking-wide uppercase cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-4 h-4 text-[#1668F0] dark:text-[#60A5FA] shrink-0" />
              <span>{isPt ? 'OPÇÕES' : 'OPTIONS'}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
