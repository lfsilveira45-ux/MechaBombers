/**
 * MechaBombers - Full-Screen 3D Character Selection Screen
 * Renders the exclusive 3D hangar stage across 100% of the viewport with the hero
 * framed cleanly on the left outside any window, a non-overlapping toolbar beneath
 * the character, and a focused info window displaying ONLY names and abilities.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CharacterId, GameSettings } from '../game/types';
import type { PlayerSlotConfig } from '../game/matchFactory';
import { VALID_CHARACTER_IDS } from '../game/matchFactory';
import { CHARACTERS } from '../game/constants';
import { DeathmatchSettings, TeamId } from '../game/deathmatch';
import { uiAudio } from '../audio/gameAudioBridge';
import { appResourceManager } from '../graphics/appResourceManager';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Footprints,
  RotateCw,
  Shuffle,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { CHARACTER_SECONDARY_COLORS, CharacterSpotlight3D } from './CharacterSpotlight3D';
import type { PlayableGameMode } from './ModeSelectScreen';

export type { PlayerSlotConfig };

interface AbilityEffectCopy {
  effectPt: string;
  effectEn: string;
}

/**
 * Pure ability effects only — strictly character name, ability name, and ability effect.
 */
const ABILITY_EFFECTS_ONLY: Record<CharacterId, AbilityEffectCopy> = {
  vektor: {
    effectPt:
      'Avança até 10 blocos à frente deixando um rastro de laser letal ativo por 3s. Fica invulnerável durante o avanço e imune ao próprio laser.',
    effectEn:
      'Dashes up to 10 tiles forward leaving a lethal laser trail active for 3s. Gains invulnerability during the dash and immunity to own laser.',
  },
  bastion: {
    effectPt:
      'Planta uma bomba especial que espalha magma letal persistente por 7s ao longo de todo o alcance da explosão. Imune ao próprio magma.',
    effectEn:
      'Plants a special bomb that spreads persistent lethal magma for 7s across its entire blast range. Immune to own magma.',
  },
  sprout: {
    effectPt:
      'Planta uma mina terrestre oculta com duração de 30s que detona instantaneamente quando um oponente pisa nela. Imune à própria mina.',
    effectEn:
      'Plants a concealed landmine lasting 30s that detonates instantly when an opponent steps on it. Immune to own mine.',
  },
  prism: {
    effectPt:
      'A próxima bomba adiciona 4 raios diagonais em padrão X além da explosão em cruz padrão, ampliando a cobertura de dano. Imune à própria explosão.',
    effectEn:
      'Next bomb adds 4 diagonal rays in an X pattern alongside the standard cross blast, expanding area coverage. Immune to own blast.',
  },
  fuse: {
    effectPt:
      'Planta uma bomba elétrica que cria um campo de choque letal por 5s sobre a área atingida, eliminando quem tocar. Imune ao próprio campo elétrico.',
    effectEn:
      'Plants an electric bomb creating a lethal shock field for 5s across the blast area, eliminating anyone who touches it. Immune to own field.',
  },
  aegis: {
    effectPt:
      'Ativa um escudo impenetrável por 3,5s contra explosões e habilidades. Ao terminar, dispara uma detonação mágica letal em até 2 blocos ao redor.',
    effectEn:
      'Grants an impenetrable 3.5s shield against explosions and abilities. Upon expiring, triggers a lethal magic burst within 2 tiles.',
  },
  hopper: {
    effectPt:
      'Salta até 10 blocos à frente na arena, atravessando bombas, blocos e obstáculos diretamente para escapar ou encurtar distância.',
    effectEn:
      'Leaps up to 10 tiles forward across the arena, clearing bombs, blocks, and obstacles to escape hazards or close gaps.',
  },
  echo: {
    effectPt:
      'Ao detonar a próxima bomba, réplicas explosivas percorrem as extremidades da arena usando o alcance de fogo atual de Echo.',
    effectEn:
      'When the next bomb detonates, resonant blast waves travel along the arena perimeter edges using Echo’s current fire range.',
  },
  clamp: {
    effectPt:
      'Agarra uma bomba ou oponente próximo por até 5s e permite arremessá-lo a uma distância de até 10 blocos à frente.',
    effectEn:
      'Grabs a nearby bomb or opponent for up to 5s and allows hurling them up to 10 tiles forward.',
  },
  nova: {
    effectPt:
      'Dispara 3 mísseis solares que atingem pontos aleatórios da arena e explodem ao tocar o chão. Imune às próprias explosões.',
    effectEn:
      'Launches 3 solar missiles that strike random tiles across the arena and detonate upon impact. Immune to own blasts.',
  },
};

interface SequentialTarget {
  keyId: number;
  displayNum: number;
  team?: TeamId;
  character: CharacterId;
  isRandom: boolean;
}

interface CharacterSelectProps {
  mode: PlayableGameMode;
  storyMode?: boolean;
  settings: GameSettings;
  slots: PlayerSlotConfig[];
  onUpdateSlots: (updatedSlots: PlayerSlotConfig[]) => void;
  dmSettings: DeathmatchSettings;
  onUpdateDmSettings: (next: DeathmatchSettings) => void;
  onGridReady?: () => void;
  onAdvanceToNextStep: () => void;
  onCompleteStory?: (resolvedSlots: PlayerSlotConfig[]) => void;
  onBack: () => void;
}

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  mode,
  storyMode = false,
  settings,
  slots,
  onUpdateSlots,
  dmSettings,
  onUpdateDmSettings,
  onGridReady,
  onAdvanceToNextStep,
  onCompleteStory,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const isDark = settings.uiTheme === 'dark';
  const isTeamMode = !storyMode && (mode === 'deathmatch' || mode === 'defense');

  const targets: SequentialTarget[] = useMemo(() => {
    if (isTeamMode) {
      return dmSettings.participants.map((p, idx) => ({
        keyId: p.id,
        displayNum: idx + 1,
        team: p.team,
        character: VALID_CHARACTER_IDS.includes(p.character) ? p.character : 'vektor',
        isRandom: Boolean(p.isRandom),
      }));
    }
    return slots.map((s) => ({
      keyId: s.id,
      displayNum: s.id,
      character: VALID_CHARACTER_IDS.includes(s.character) ? s.character : 'vektor',
      isRandom: Boolean(s.isRandom),
    }));
  }, [isTeamMode, dmSettings.participants, slots]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [maxUnlockedIdx, setMaxUnlockedIdx] = useState(0);
  const safeIdx = Math.min(activeIdx, Math.max(0, targets.length - 1));
  const currentTarget = targets[safeIdx];

  const [browsedChar, setBrowsedChar] = useState<CharacterId>(
    () => currentTarget?.character || 'vektor'
  );
  const [pickRandom, setPickRandom] = useState<boolean>(
    () => Boolean(currentTarget?.isRandom)
  );

  // Stage animation controls lifted outside 3D canvas so they never overlap HUD panels
  const [isWalking, setIsWalking] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [poseBurstCount, setPoseBurstCount] = useState(0);

  useEffect(() => {
    const t = targets[safeIdx];
    if (!t) return;
    setBrowsedChar(t.character || 'vektor');
    setPickRandom(Boolean(t.isRandom));
    void appResourceManager.preloadCharacterAssets(t.character || 'vektor');
  }, [safeIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onGridReady?.();
  }, [onGridReady]);

  useEffect(() => {
    const idx = VALID_CHARACTER_IDS.indexOf(browsedChar);
    const nextChar = VALID_CHARACTER_IDS[(idx + 1) % VALID_CHARACTER_IDS.length];
    const prevChar =
      VALID_CHARACTER_IDS[(idx - 1 + VALID_CHARACTER_IDS.length) % VALID_CHARACTER_IDS.length];
    void appResourceManager.preloadCharacterAssets(browsedChar);
    if (nextChar) void appResourceManager.preloadCharacterAssets(nextChar);
    if (prevChar) void appResourceManager.preloadCharacterAssets(prevChar);
  }, [browsedChar]);

  const cycleChar = (dir: -1 | 1) => {
    uiAudio.playMove();
    setPickRandom(false);
    const idx = VALID_CHARACTER_IDS.indexOf(browsedChar);
    const safeCharIdx = idx >= 0 ? idx : 0;
    const nextIdx = (safeCharIdx + dir + VALID_CHARACTER_IDS.length) % VALID_CHARACTER_IDS.length;
    setBrowsedChar(VALID_CHARACTER_IDS[nextIdx]);
  };

  const confirmCurrentSlotRef = useRef<() => void>(() => {});

  const handleConfirmCurrentSlot = () => {
    if (!currentTarget) return;
    uiAudio.playSelect();
    void appResourceManager.preloadCharacterAssets(browsedChar);

    let updatedSlots: PlayerSlotConfig[] | null = null;
    if (isTeamMode) {
      onUpdateDmSettings({
        ...dmSettings,
        participants: dmSettings.participants.map((p) =>
          p.id === currentTarget.keyId
            ? { ...p, character: browsedChar, isRandom: pickRandom }
            : p
        ),
      });
    } else {
      updatedSlots = slots.map((s) =>
        s.id === currentTarget.keyId
          ? { ...s, character: browsedChar, isRandom: pickRandom }
          : s
      );
      onUpdateSlots(updatedSlots);
    }

    if (safeIdx + 1 < targets.length) {
      const nextSlotIdx = safeIdx + 1;
      setMaxUnlockedIdx((prev) => Math.max(prev, nextSlotIdx));
      setActiveIdx(nextSlotIdx);
    } else if (storyMode && onCompleteStory && updatedSlots) {
      const resolved = updatedSlots.map((s) => ({
        ...s,
        character: s.isRandom
          ? VALID_CHARACTER_IDS[Math.floor(Math.random() * VALID_CHARACTER_IDS.length)]
          : s.character,
        isRandom: false,
      }));
      onCompleteStory(resolved);
    } else {
      onAdvanceToNextStep();
    }
  };
  confirmCurrentSlotRef.current = handleConfirmCurrentSlot;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && activeEl.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        cycleChar(-1);
      } else if (e.key === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        cycleChar(1);
      } else if (e.key === 'Enter' && (!activeEl || activeEl.tagName === 'BODY')) {
        e.preventDefault();
        confirmCurrentSlotRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const charDef = CHARACTERS[browsedChar] || CHARACTERS.vektor;
  const secColor = (CHARACTER_SECONDARY_COLORS[browsedChar] || CHARACTER_SECONDARY_COLORS.vektor).hex;
  const effectCopy = ABILITY_EFFECTS_ONLY[browsedChar] || ABILITY_EFFECTS_ONLY.vektor;
  const isFinalSlot = safeIdx === targets.length - 1;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden select-none text-[#0A1D3B] dark:text-slate-100">
      {/* FULL-SCREEN EXCLUSIVE 3D CHARACTER HANGAR STAGE */}
      <div className="absolute inset-0 z-0">
        <CharacterSpotlight3D
          charId={browsedChar}
          isPt={isPt}
          isDark={isDark}
          isWalking={isWalking}
          autoSpin={autoSpin}
          poseBurstCount={poseBurstCount}
          hideFloatingControls
          className="w-full h-full"
        />
      </div>

      {/* UNIFIED ADAPTIVE NON-OVERLAPPING HUD OVERLAY */}
      <div className="relative z-20 w-full h-full flex flex-col justify-between p-2 sm:p-3.5 lg:p-5 [@media(max-height:460px)]:p-2 gap-1.5 sm:gap-2.5 pointer-events-none">
        {/* TOP NAVIGATION & SEQUENTIAL P1..PN STRIP */}
        <header className="shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
            <button
              type="button"
              data-back-button="true"
              onClick={() => {
                uiAudio.playCancel();
                if (safeIdx > 0) {
                  setActiveIdx(safeIdx - 1);
                } else {
                  onBack();
                }
              }}
              className="h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl mb-btn-ice flex items-center gap-1 cursor-pointer font-ui font-black text-[11px] sm:text-xs uppercase whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.75]" />
              <span>
                {safeIdx > 0
                  ? `P${targets[safeIdx - 1].displayNum}`
                  : isPt
                  ? 'VOLTAR'
                  : 'BACK'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                uiAudio.playCancel();
                onBack();
              }}
              aria-label={isPt ? 'Jogadores' : 'Players'}
              className="h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl mb-btn-ice flex items-center gap-1.5 font-ui font-black text-[11px] sm:text-xs uppercase cursor-pointer whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{isPt ? 'JOGADORES' : 'PLAYERS'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto min-w-0 justify-start sm:justify-end pointer-events-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {targets.map((target, idx) => {
              const isCurrent = idx === safeIdx;
              const isConfirmed = idx < maxUnlockedIdx || idx < safeIdx;
              const canRevisit = idx <= maxUnlockedIdx;
              const pickedChar = CHARACTERS[target.character] || CHARACTERS.vektor;

              return (
                <button
                  key={target.keyId}
                  type="button"
                  disabled={!canRevisit}
                  onClick={() => {
                    if (!canRevisit) return;
                    uiAudio.playMove();
                    setActiveIdx(idx);
                  }}
                  className={`h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl border-2 flex items-center gap-1 text-left transition-all shrink-0 ${
                    isCurrent
                      ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B] cursor-pointer'
                      : isConfirmed
                      ? 'border-[#16A34A] bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-100 cursor-pointer hover:border-[#38BDF8]'
                      : 'border-[#94A3B8]/70 dark:border-slate-700 bg-white/75 dark:bg-[#0b1324]/80 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <span
                    className={`px-1.5 py-0.5 rounded font-ui font-black text-[10px] leading-none ${
                      target.team === 'blue'
                        ? 'bg-[#2563EB] text-white'
                        : target.team === 'red'
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-[#0A1D3B] text-[#FFD014]'
                    }`}
                  >
                    P{target.displayNum}
                  </span>
                  <span className="hidden md:inline font-ui font-black text-[11px] uppercase whitespace-nowrap">
                    {isCurrent
                      ? pickRandom
                        ? isPt
                          ? 'ALEAT.'
                          : 'RAND'
                        : charDef.name
                      : isConfirmed
                      ? target.isRandom
                        ? isPt
                          ? 'ALEAT.'
                          : 'RAND'
                        : pickedChar.name
                      : '—'}
                  </span>
                  {isConfirmed && !isCurrent && (
                    <Check className="w-3 h-3 text-[#16A34A] dark:text-emerald-400 stroke-[3]" />
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* ADAPTIVE STAGE BODY:
            - Portrait (vertical): Hero + Action Strip on top open stage; Right-aligned Info Window + Quick Pick below
            - Landscape (horizontal, including phones!): Hero + Action Strip cleanly on LEFT; Info Window + Actions cleanly on RIGHT */}
        <div className="flex-1 min-h-0 flex flex-col [@media(orientation:landscape)]:grid [@media(orientation:landscape)]:grid-cols-12 gap-2 sm:gap-3 items-stretch">
          {/* LEFT / UPPER HERO STAGE COLUMN (Canvas stays open for 360° drag; toolbar sits cleanly at bottom) */}
          <div className="flex-1 min-h-0 [@media(orientation:landscape)]:col-span-6 lg:col-span-7 flex flex-col justify-end">
            <div className="pointer-events-auto flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap pb-0.5 [@media(max-height:460px)]:pb-0">
              <button
                type="button"
                onClick={() => cycleChar(-1)}
                aria-label={isPt ? 'Personagem anterior' : 'Previous character'}
                className="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:460px)]:w-7 [@media(max-height:460px)]:h-7 rounded-xl mb-btn-gold flex items-center justify-center cursor-pointer hover:scale-105 transition-transform shrink-0"
              >
                <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] stroke-[3]" />
              </button>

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
                onClick={() => cycleChar(1)}
                aria-label={isPt ? 'Próximo personagem' : 'Next character'}
                className="w-8 h-8 sm:w-9 sm:h-9 [@media(max-height:460px)]:w-7 [@media(max-height:460px)]:h-7 rounded-xl mb-btn-gold flex items-center justify-center cursor-pointer hover:scale-105 transition-transform shrink-0"
              >
                <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] stroke-[3]" />
              </button>
            </div>
          </div>

          {/* RIGHT / LOWER DOCK: INFO WINDOW (NAMES + ABILITY ONLY) & EXTERNAL ACTIONS */}
          <aside className="shrink-0 [@media(orientation:landscape)]:col-span-6 lg:col-span-5 flex flex-col justify-center items-end min-h-0">
            <div className="w-full sm:max-w-[445px] max-h-[52dvh] [@media(orientation:landscape)]:max-h-full overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex flex-col gap-1.5 sm:gap-2.5 [@media(max-height:460px)]:gap-1.5 pointer-events-auto">
              {/* THE WINDOW: Strictly Character Name + Ability Name & Combat Effect ONLY */}
              <div
                className="mb-lobby-panel rounded-2xl p-3 sm:p-5 [@media(max-height:460px)]:p-2.5 space-y-1.5 sm:space-y-3 [@media(max-height:460px)]:space-y-1 shadow-[0_14px_32px_rgba(4,10,24,0.45)] relative overflow-hidden"
                style={{
                  borderTopWidth: '4px',
                  borderTopColor: pickRandom ? '#9333EA' : secColor,
                }}
              >
                <div className="pb-1.5 sm:pb-2.5 [@media(max-height:460px)]:pb-1 border-b border-[#CBD5E1] dark:border-slate-700/80 flex items-center justify-between gap-2">
                  <h2 className="font-arcade text-lg sm:text-2xl lg:text-3xl [@media(max-height:460px)]:text-base text-[#0A1D3B] dark:text-white tracking-wide leading-none truncate">
                    {pickRandom
                      ? isPt
                        ? 'ALEATÓRIO'
                        : 'RANDOM'
                      : charDef.name.toUpperCase()}
                  </h2>

                  <span
                    className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border-2 border-[#0F2B5B] font-ui font-black text-[11px] sm:text-xs shrink-0 ${
                      currentTarget?.team === 'blue'
                        ? 'bg-[#2563EB] text-white'
                        : currentTarget?.team === 'red'
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-[#FFD014] text-[#0A1D3B]'
                    }`}
                  >
                    P{currentTarget?.displayNum}
                  </span>
                </div>

                <div className="space-y-1 sm:space-y-1.5 [@media(max-height:460px)]:space-y-0.5">
                  <div className="flex items-center gap-1.5 sm:gap-2">
                    <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-[#D97706] dark:text-[#FACC15] fill-current shrink-0" />
                    <h3 className="font-ui font-black text-xs sm:text-sm lg:text-base [@media(max-height:460px)]:text-[11px] text-[#1668F0] dark:text-[#38BDF8] uppercase leading-tight truncate">
                      {pickRandom
                        ? isPt
                          ? 'HABILIDADE SURPRESA'
                          : 'SURPRISE ABILITY'
                        : isPt
                        ? charDef.abilityNamePt
                        : charDef.abilityNameEn}
                    </h3>
                  </div>

                  <p className="font-ui font-semibold text-[11px] sm:text-xs lg:text-sm [@media(max-height:460px)]:text-[10.5px] text-[#334155] dark:text-slate-200 leading-snug sm:leading-relaxed [@media(max-height:460px)]:leading-snug">
                    {pickRandom
                      ? isPt
                        ? 'Seleciona automaticamente um mecha disponível para esta posição ao iniciar a partida.'
                        : 'Automatically assigns an available mecha for this position when the match starts.'
                      : isPt
                      ? effectCopy.effectPt
                      : effectCopy.effectEn}
                  </p>
                </div>
              </div>

              {/* EXTERNAL CONTROLS OUTSIDE THE WINDOW */}
              <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                {VALID_CHARACTER_IDS.map((cid) => {
                  const c = CHARACTERS[cid];
                  const active = !pickRandom && browsedChar === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => {
                        uiAudio.playMove();
                        setPickRandom(false);
                        setBrowsedChar(cid);
                      }}
                      className={`py-1.5 [@media(max-height:460px)]:py-1 px-0.5 sm:px-1 rounded-lg font-ui font-black text-[7.5px] sm:text-[9px] tracking-tight uppercase cursor-pointer border-2 transition-all flex items-center justify-center gap-0.5 sm:gap-1 min-w-0 ${
                        active
                          ? 'border-[#0F2B5B] bg-[#FFD014] text-[#0A1D3B] shadow-[0_2px_0_#0F2B5B]'
                          : 'border-[#94A3B8]/80 dark:border-slate-700 bg-white/95 dark:bg-[#0f172a]/95 text-[#0A1D3B] dark:text-slate-200 hover:border-[#1668F0]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full border border-[#0A1D3B] shrink-0"
                        style={{ backgroundColor: (CHARACTER_SECONDARY_COLORS[cid] || CHARACTER_SECONDARY_COLORS.vektor).hex }}
                      />
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => {
                    uiAudio.playSelect();
                    setPickRandom((prev) => !prev);
                  }}
                  className={`h-9 sm:h-11 [@media(max-height:460px)]:h-8 px-3 sm:px-4 rounded-xl font-ui font-black text-[11px] sm:text-xs uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                    pickRandom ? 'mb-btn-purple' : 'mb-btn-ice'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>{isPt ? 'ALEATÓRIO' : 'RANDOM'}</span>
                </button>

                <button
                  type="button"
                  data-autofocus="true"
                  onClick={handleConfirmCurrentSlot}
                  className="flex-1 h-9 sm:h-11 [@media(max-height:460px)]:h-8 px-3 sm:px-5 rounded-xl mb-btn-gold font-ui font-black text-[11px] sm:text-sm uppercase flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer whitespace-nowrap min-w-0"
                >
                  <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[3] shrink-0" />
                  <span className="truncate">
                    {isFinalSlot
                      ? storyMode
                        ? isPt
                          ? `CONFIRMAR P${currentTarget?.displayNum} E EMBARCAR`
                          : `CONFIRM P${currentTarget?.displayNum} & BOARD`
                        : isPt
                        ? `CONFIRMAR P${currentTarget?.displayNum} E AVANÇAR`
                        : `CONFIRM P${currentTarget?.displayNum} & NEXT`
                      : isPt
                      ? `CONFIRMAR P${currentTarget?.displayNum}`
                      : `CONFIRM P${currentTarget?.displayNum}`}
                  </span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
