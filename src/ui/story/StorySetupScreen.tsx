/**
 * MechaBombers - Story Mode Setup & Local Co-op Player Count Selection Screen
 */

import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Gamepad2,
  Keyboard,
  Play,
  Rocket,
  Shield,
  Users,
} from 'lucide-react';
import { CHARACTERS } from '../../game/constants';
import { STORY_LORE, STORY_SECTORS } from '../../game/story/storyData';
import type { StoryCampaignSave } from '../../game/story/storyTypes';
import type { GameSettings } from '../../game/types';
import { uiAudio } from '../../audio/gameAudioBridge';
import { ArcadeSpeedStripes } from '../ArcadeSpeedStripes';
import { renderHudPortraitUrl } from '../hud/PlayerStatusPanel';

interface StorySetupScreenProps {
  settings: GameSettings;
  existingSave: StoryCampaignSave | null;
  initialPlayerCount?: number;
  onContinueCampaign: (save: StoryCampaignSave) => void;
  onConfirmPlayerCount: (playerCount: number) => void;
  onBack: () => void;
}

const PLAYER_CONTROL_HINTS: ReadonlyArray<{
  player: number;
  pt: string;
  en: string;
  isGamepad: boolean;
}> = [
  { player: 1, pt: 'Teclado 1 · WASD + Espaço (Líder da Nave)', en: 'Keyboard 1 · WASD + Space (Ship Leader)', isGamepad: false },
  { player: 2, pt: 'Teclado 2 · Setas + Enter', en: 'Keyboard 2 · Arrows + Enter', isGamepad: false },
  { player: 3, pt: 'Controle USB / Bluetooth 1', en: 'USB / Bluetooth Gamepad 1', isGamepad: true },
  { player: 4, pt: 'Controle USB / Bluetooth 2', en: 'USB / Bluetooth Gamepad 2', isGamepad: true },
  { player: 5, pt: 'Controle USB / Bluetooth 3', en: 'USB / Bluetooth Gamepad 3', isGamepad: true },
  { player: 6, pt: 'Controle USB / Bluetooth 4', en: 'USB / Bluetooth Gamepad 4', isGamepad: true },
];

export const StorySetupScreen: React.FC<StorySetupScreenProps> = ({
  settings,
  existingSave,
  initialPlayerCount = 1,
  onContinueCampaign,
  onConfirmPlayerCount,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const [playerCount, setPlayerCount] = useState<number>(
    Math.max(1, Math.min(6, initialPlayerCount || 1))
  );

  const savedParty =
    existingSave?.partyCharacters && existingSave.partyCharacters.length > 0
      ? existingSave.partyCharacters
      : existingSave
      ? [existingSave.pilotCharacter]
      : [];

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-bg-ice text-[#0A1D3B] dark:text-slate-100">
      {/* Top Bar */}
      <header className="mb-header-bar w-full px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Rocket className="w-5 h-5 sm:w-6 sm:h-6 text-[#1668F0] dark:text-[#38BDF8] shrink-0" />
          <h1 className="font-arcade text-sm sm:text-xl md:text-2xl tracking-wide uppercase truncate">
            {isPt ? 'MODO HISTÓRIA · BOMBER-ONE' : 'STORY MODE · BOMBER-ONE'}
          </h1>
          <ArcadeSpeedStripes className="hidden lg:flex w-40 shrink-0" />
        </div>
        <button
          type="button"
          data-back-button="true"
          onClick={() => {
            uiAudio.playCancel();
            onBack();
          }}
          className="h-9 px-3.5 rounded-xl mb-btn-ice flex items-center gap-1.5 font-ui font-black text-xs uppercase cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4 stroke-[2.75]" />
          <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 w-full max-w-[1320px] mx-auto px-3 sm:px-6 py-3 sm:py-5 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-y-auto">
        {/* Left Column: Campaign Lore & Saved Progress */}
        <section className="lg:col-span-5 flex flex-col gap-3.5">
          <div className="rounded-2xl border-[3px] border-[#0D2E6E] dark:border-[#38BDF8]/60 bg-[#08152F] text-white p-4 sm:p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-2.5">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#FFD014]" />
                <span className="font-ui font-black text-xs tracking-wider uppercase text-[#FFD014]">
                  {isPt ? STORY_LORE.subtitlePt : STORY_LORE.subtitleEn}
                </span>
              </div>
              <span className="font-ui font-bold text-[11px] uppercase tracking-wider text-[#7DD3FC]">
                10 {isPt ? 'SETORES' : 'SECTORS'}
              </span>
            </div>

            <h2 className="font-arcade text-lg sm:text-xl text-white tracking-wide">
              {isPt ? STORY_LORE.campaignTitlePt : STORY_LORE.campaignTitleEn}
            </h2>

            <p className="font-ui text-xs sm:text-sm text-slate-200 leading-relaxed">
              {isPt ? STORY_LORE.synopsisPt : STORY_LORE.synopsisEn}
            </p>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                <div className="font-ui font-black text-[10px] uppercase text-[#38BDF8]">
                  01 · {isPt ? 'CO-OP LOCAL' : 'LOCAL CO-OP'}
                </div>
                <p className="font-ui text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {isPt ? '1 a 6 jogadores sem fogo amigo.' : '1–6 players, no friendly fire.'}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                <div className="font-ui font-black text-[10px] uppercase text-[#F87171]">
                  02 · {isPt ? 'ARENA & CHEFE' : 'ARENA & BOSS'}
                </div>
                <p className="font-ui text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {isPt ? 'Vença os bots e o Chefe (5s).' : 'Beat arena bots & the Boss.'}
                </p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                <div className="font-ui font-black text-[10px] uppercase text-[#FFD014]">
                  03 · {isPt ? 'DECOLAR' : 'LIFT OFF'}
                </div>
                <p className="font-ui text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {isPt ? 'Todos entram e P1 escolhe a rota.' : 'All board; P1 picks route.'}
                </p>
              </div>
            </div>
          </div>

          {existingSave && (
            <div className="rounded-2xl border-[3px] border-[#FACC15]/80 bg-[#0F244A] text-white p-4 shadow-lg space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-ui font-black text-[11px] uppercase tracking-wider text-[#FACC15]">
                    {isPt ? 'CAMPANHA SALVA DETECTADA' : 'SAVED CAMPAIGN DETECTED'}
                  </div>
                  <div className="font-ui font-extrabold text-sm text-white mt-0.5">
                    {savedParty.length}P · {existingSave.clearedSectors.length}/{STORY_SECTORS.length}{' '}
                    {isPt ? 'Setores Liberados' : 'Sectors Cleared'}
                  </div>
                </div>
                <div className="flex items-center -space-x-2 shrink-0">
                  {savedParty.map((cid, idx) => (
                    <img
                      key={`${cid}_${idx}`}
                      src={renderHudPortraitUrl(
                        cid,
                        CHARACTERS[cid]?.visorColor || '#38bdf8',
                        true
                      )}
                      alt={cid}
                      className="w-10 h-10 rounded-xl object-cover border-2 border-[#FACC15]/80 bg-[#08152F]"
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                data-autofocus="true"
                onClick={() => {
                  uiAudio.playSelect();
                  onContinueCampaign(existingSave);
                }}
                className="w-full py-3 rounded-xl mb-btn-gold font-ui font-black text-sm uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {isPt ? 'CONTINUAR NA NAVE BOMBER-ONE' : 'CONTINUE ON BOMBER-ONE'}
                </span>
              </button>
            </div>
          )}
        </section>

        {/* Right Column: Local Player Count Selector -> Sequential Character Select */}
        <section className="lg:col-span-7 flex flex-col gap-3.5 min-h-0">
          <div className="rounded-2xl border-[3px] border-[#0D2E6E] dark:border-[#38BDF8]/50 bg-white/95 dark:bg-[#0B1730] p-4 sm:p-6 shadow-xl flex flex-col gap-4 flex-1 min-h-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#1668F0] dark:text-[#38BDF8]" />
                <h3 className="font-ui font-black text-sm sm:text-base uppercase tracking-wide">
                  {isPt ? 'QUANTIDADE DE JOGADORES (LOCAL)' : 'LOCAL PLAYER COUNT'}
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#08152F] text-[#FACC15] font-arcade text-xs">
                {playerCount}P
              </span>
            </div>

            {/* 1P .. 6P Cards */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((count) => {
                const active = playerCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => {
                      uiAudio.playMove();
                      setPlayerCount(count);
                    }}
                    className={`rounded-2xl p-4 border-[3px] transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                      active
                        ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_4px_0_#0F2B5B] scale-[1.03]'
                        : 'border-[#CBD5E1] dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:border-[#38BDF8]'
                    }`}
                  >
                    <Users className={`w-6 h-6 ${active ? 'text-[#0A1D3B]' : 'text-[#1668F0] dark:text-[#38BDF8]'}`} />
                    <span className="font-arcade text-xl sm:text-2xl leading-none">{count}P</span>
                    <span className="font-ui font-black text-[10px] uppercase tracking-wider opacity-85">
                      {count === 1
                        ? isPt
                          ? 'SOLO'
                          : 'SOLO'
                        : isPt
                        ? 'CO-OP LOCAL'
                        : 'LOCAL CO-OP'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Players Control Preview */}
            <div className="rounded-xl bg-[#08152F] text-white p-4 border border-[#1E3A8A] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-ui font-black text-xs uppercase tracking-wider text-[#38BDF8]">
                  {isPt ? 'ESQUADRÃO BOMBER-ONE' : 'BOMBER-ONE SQUAD'}
                </span>
                <span className="flex items-center gap-1 font-ui font-bold text-[11px] text-emerald-300 uppercase">
                  <Shield className="w-3.5 h-3.5" />
                  {isPt ? 'SEM FOGO AMIGO' : 'NO FRIENDLY FIRE'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {PLAYER_CONTROL_HINTS.slice(0, playerCount).map((hint) => (
                  <div
                    key={hint.player}
                    className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 flex items-center gap-2.5"
                  >
                    <span className="px-2 py-0.5 rounded bg-[#FFD014] text-[#0A1D3B] font-arcade text-xs shrink-0">
                      P{hint.player}
                    </span>
                    <div className="min-w-0 flex items-center gap-1.5 text-slate-200">
                      {hint.isGamepad ? (
                        <Gamepad2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      ) : (
                        <Keyboard className="w-4 h-4 text-[#FACC15] shrink-0" />
                      )}
                      <span className="font-ui font-bold text-[11px] truncate">
                        {isPt ? hint.pt : hint.en}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <p className="font-ui text-xs text-slate-300 leading-relaxed pt-1">
                {isPt
                  ? 'Ao confirmar, a tela de seleção de personagens abrirá em ordem (P1 → P' +
                    playerCount +
                    '). P1 sempre escolhe o próximo cenário na nave e todos devem entrar nela para decolar.'
                  : 'After confirming, character selection opens in order (P1 → P' +
                    playerCount +
                    '). P1 always selects the next planet aboard the ship and all players must board to lift off.'}
              </p>
            </div>

            {/* Confirm Player Count -> Open Sequential Character Select */}
            <div className="mt-auto pt-1 flex flex-col sm:flex-row items-stretch gap-2.5">
              <button
                type="button"
                data-autofocus={!existingSave ? 'true' : undefined}
                onClick={() => {
                  uiAudio.playSelect();
                  onConfirmPlayerCount(playerCount);
                }}
                className="flex-1 py-3.5 px-5 rounded-xl mb-btn-gold font-ui font-black text-sm uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {existingSave
                    ? isPt
                      ? `NOVA CAMPANHA (${playerCount}P) · ESCOLHER PERSONAGENS`
                      : `NEW CAMPAIGN (${playerCount}P) · SELECT CHARACTERS`
                    : isPt
                    ? `CONFIRMAR ${playerCount}P · ESCOLHER PERSONAGENS`
                    : `CONFIRM ${playerCount}P · SELECT CHARACTERS`}
                </span>
                <ChevronRight className="w-5 h-5 stroke-[3]" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
