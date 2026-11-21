/**
 * MechaBombers - Character Selection Screen
 * Glossy Ice-White / Cobalt-Blue / Golden-Amber Arcade UI with 5×2 live 3D pedestal grid.
 */

import React, { useEffect, useRef, useState } from 'react';
import { CharacterId, InputDevice, GameSettings } from '../game/types';
import type { PlayerSlotConfig } from '../game/matchFactory';
import { CHARACTERS } from '../game/constants';
import { sound } from '../audio/soundEngine';
import { getSmartDefaultDevice, inputManager } from '../game/inputManager';
import {
  User,
  Cpu,
  Zap,
  ArrowLeft,
  ArrowRight,
  Shuffle,
  Repeat,
  Gamepad2,
  Settings,
  Info,
  X,
  Flame,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { CharacterGrid3D, CHARACTER_ORDER } from './CharacterGrid3D';
import { CharacterSpotlight3D } from './CharacterSpotlight3D';
import { GamepadMappingModal } from './GamepadMappingModal';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';

export type { PlayerSlotConfig };

interface CharacterSelectProps {
  settings: GameSettings;
  slots: PlayerSlotConfig[];
  onUpdateSlots: (updatedSlots: PlayerSlotConfig[]) => void;
  onAdvanceToArenaSelect: () => void;
  onBack: () => void;
}

function formatDeviceShortLabel(device: InputDevice, isPt: boolean): string {
  if (device.startsWith('gamepad_')) {
    return `Pad ${parseInt(device.replace('gamepad_', ''), 10) + 1}`;
  }
  if (device === 'keyboard_1') return isPt ? 'Tecl. 1' : 'Key 1';
  if (device === 'keyboard_2') return isPt ? 'Tecl. 2' : 'Key 2';
  if (device === 'keyboard_3') return isPt ? 'Tecl. 3' : 'Key 3';
  if (device === 'touch') return 'Touch';
  return 'CPU';
}

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  settings,
  slots,
  onUpdateSlots,
  onAdvanceToArenaSelect,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const [showGamepadModal, setShowGamepadModal] = useState(false);
  const [activeSlotId, setActiveSlotId] = useState<number>(1);
  const [hoveredCharId, setHoveredCharId] = useState<CharacterId | null>(null);
  const [detailCharId, setDetailCharId] = useState<CharacterId | null>(null);
  const [slotCursors, setSlotCursors] = useState<Record<number, CharacterId>>(() =>
    slots.reduce(
      (acc, s) => ({ ...acc, [s.id]: s.character || 'vektor' }),
      {} as Record<number, CharacterId>
    )
  );

  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const onUpdateSlotsRef = useRef(onUpdateSlots);
  onUpdateSlotsRef.current = onUpdateSlots;
  const slotCursorsRef = useRef(slotCursors);
  slotCursorsRef.current = slotCursors;

  const gridContainerRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Partial<Record<CharacterId, HTMLDivElement | null>>>({});

  const activeSlot = slots.find((s) => s.id === activeSlotId) || slots[0];
  const inspectedCharId: CharacterId = activeSlot.character || 'vektor';

  // Isolate global spatial UI nav to primary pad while CharacterSelect is visible without modals
  useEffect(() => {
    const enabled = !showGamepadModal && !detailCharId;
    if (enabled) {
      document.body.dataset.charSelectMultiPad = 'true';
    } else {
      delete document.body.dataset.charSelectMultiPad;
    }
    return () => {
      delete document.body.dataset.charSelectMultiPad;
    };
  }, [showGamepadModal, detailCharId]);

  // Independent simultaneous gamepad character selection for all Human gamepad slots (especially P2..P6)
  useEffect(() => {
    if (showGamepadModal || detailCharId) return;

    const lastMoveBySlot = new Map<number, number>();
    const prevPadButtons = new Map<number, boolean[]>();
    let animId = 0;

    const pollMultiPadSelection = () => {
      if (!inputManager.isUiNavigationSuppressed() && typeof navigator !== 'undefined' && navigator.getGamepads) {
        const now = performance.now();
        const pads = navigator.getGamepads();
        const currentSlots = slotsRef.current;
        const order = inputManager.getConnectionOrder();
        const primaryPadIdx = order.length > 0 ? order[0] : 0;

        for (let si = 0; si < currentSlots.length; si++) {
          const slot = currentSlots[si];
          if (slot.isAi || !slot.inputDevice.startsWith('gamepad_')) continue;
          const padIdx = parseInt(slot.inputDevice.replace('gamepad_', ''), 10);
          const pad = pads[padIdx];
          if (!pad || !pad.connected) continue;

          // For the primary pad (slot navigating header UI), only intercept character grid picks if focused on a char card or BODY
          const activeEl = document.activeElement as HTMLElement | null;
          const isPrimaryInUiButton =
            padIdx === primaryPadIdx &&
            activeEl &&
            activeEl.tagName !== 'BODY' &&
            activeEl.dataset.charCard !== 'true';
          if (isPrimaryInUiButton) continue;

          const mapping = inputManager.getMapping(padIdx);
          const th = Math.max(0.4, mapping.dpadThreshold);
          const up = !!pad.buttons[mapping.moveUp]?.pressed || !!pad.buttons[12]?.pressed || (pad.axes[1] ?? 0) < -th;
          const down = !!pad.buttons[mapping.moveDown]?.pressed || !!pad.buttons[13]?.pressed || (pad.axes[1] ?? 0) > th;
          const left = !!pad.buttons[mapping.moveLeft]?.pressed || !!pad.buttons[14]?.pressed || (pad.axes[0] ?? 0) < -th;
          const right = !!pad.buttons[mapping.moveRight]?.pressed || !!pad.buttons[15]?.pressed || (pad.axes[0] ?? 0) > th;

          const lastMove = lastMoveBySlot.get(slot.id) || 0;
          if ((up || down || left || right) && now - lastMove > 175) {
            lastMoveBySlot.set(slot.id, now);
            const curChar = slotCursorsRef.current[slot.id] || slot.character || 'vektor';
            let idx = CHARACTER_ORDER.indexOf(curChar);
            if (idx < 0) idx = 0;
            if (left) idx = (idx - 1 + CHARACTER_ORDER.length) % CHARACTER_ORDER.length;
            else if (right) idx = (idx + 1) % CHARACTER_ORDER.length;
            else if (up) idx = (idx - 5 + CHARACTER_ORDER.length) % CHARACTER_ORDER.length;
            else if (down) idx = (idx + 5) % CHARACTER_ORDER.length;
            const nextChar = CHARACTER_ORDER[idx];
            sound.playMenuMove();
            setSlotCursors((prev) => ({ ...prev, [slot.id]: nextChar }));
            // Also update slot hover / focus highlight for secondary players immediately
            if (slot.id === activeSlotId) {
              setHoveredCharId(nextChar);
            }
          }

          const prevBtns = prevPadButtons.get(padIdx) || [];
          const confirmDown = !!pad.buttons[0]?.pressed || !!pad.buttons[mapping.special]?.pressed;
          const randomDown = !!pad.buttons[3]?.pressed || !!pad.buttons[mapping.mountAbility]?.pressed;

          const prevConfirm = !!prevBtns[0] || !!prevBtns[mapping.special];
          const prevRandom = !!prevBtns[3] || !!prevBtns[mapping.mountAbility];

          if (confirmDown && !prevConfirm) {
            const chosenChar = slotCursorsRef.current[slot.id] || slot.character || 'vektor';
            sound.playMenuSelect();
            onUpdateSlotsRef.current(
              slotsRef.current.map((s) =>
                s.id === slot.id ? { ...s, character: chosenChar, isRandom: false } : s
              )
            );
          } else if (randomDown && !prevRandom) {
            sound.playMenuSelect();
            onUpdateSlotsRef.current(
              slotsRef.current.map((s) =>
                s.id === slot.id ? { ...s, isRandom: !s.isRandom } : s
              )
            );
          }

          prevPadButtons.set(
            padIdx,
            pad.buttons.map((b) => !!b?.pressed)
          );
        }
      }
      animId = requestAnimationFrame(pollMultiPadSelection);
    };

    animId = requestAnimationFrame(pollMultiPadSelection);
    return () => cancelAnimationFrame(animId);
  }, [showGamepadModal, detailCharId, activeSlotId]);

  const handleSelectSlot = (slotId: number) => {
    sound.playMenuMove();
    setActiveSlotId(slotId);
  };

  const handleAssignCharacter = (cId: CharacterId) => {
    sound.playMenuSelect();
    const updated = slots.map((s) =>
      s.id === activeSlotId ? { ...s, character: cId, isRandom: false } : s
    );
    onUpdateSlots(updated);
  };

  const handleToggleRandomSlot = (slotId: number) => {
    sound.playMenuSelect();
    const updated = slots.map((s) =>
      s.id === slotId ? { ...s, isRandom: !s.isRandom } : s
    );
    onUpdateSlots(updated);
  };

  const toggleSlotAi = (id: number) => {
    sound.playMenuSelect();
    const updated: PlayerSlotConfig[] = slots.map((s) => {
      if (s.id !== id) return s;
      const nextAi = !s.isAi;
      const existingDevices = slots.reduce(
        (acc, curr) => ({ ...acc, [curr.id]: curr.inputDevice }),
        {} as Record<number, InputDevice>
      );
      const newDevice = getSmartDefaultDevice(id, nextAi, existingDevices);
      return {
        ...s,
        isAi: nextAi,
        inputDevice: newDevice,
      };
    });
    onUpdateSlots(updated);
  };

  const detailChar = detailCharId ? CHARACTERS[detailCharId] : null;

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-bg-ice text-[#0A1D3B]">
      {/* 1. TOP GLOSSY HEADER BAR */}
      <header className="mb-header-bar w-full px-3 sm:px-5 py-2 flex items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            data-back-button="true"
            onClick={() => {
              sound.playMenuSelect();
              onBack();
            }}
            className="w-9 h-9 sm:w-10 sm:h-9 rounded-xl mb-btn-ice flex items-center justify-center cursor-pointer shrink-0"
            title={isPt ? 'Voltar' : 'Back'}
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] stroke-[2.75]" />
          </button>

          <h1 className="font-ui font-black text-base sm:text-xl md:text-2xl tracking-tight text-[#0A1D3B] uppercase truncate">
            {isPt ? 'SELEÇÃO DE PERSONAGEM' : 'CHARACTER SELECT'}
          </h1>

          <ArcadeSpeedStripes className="hidden lg:flex w-40 xl:w-56 shrink-0" />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              sound.playMenuSelect();
              setShowGamepadModal(true);
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 rounded-full mb-btn-blue font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap"
            title={isPt ? 'Controles e Gamepads' : 'Controls & Gamepads'}
          >
            <Gamepad2 className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{isPt ? 'CONTROLES' : 'CONTROLS'}</span>
          </button>

          <button
            data-autofocus="true"
            onClick={() => {
              sound.playMenuSelect();
              onAdvanceToArenaSelect();
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-4 sm:px-6 py-2 rounded-full mb-btn-gold font-ui font-black text-xs sm:text-sm tracking-wide uppercase cursor-pointer whitespace-nowrap"
          >
            <span className="hidden sm:inline">{isPt ? 'AVANÇAR CENÁRIO' : 'STAGE SELECT'}</span>
            <span className="sm:hidden">{isPt ? 'CENÁRIO' : 'STAGE'}</span>
            <ArrowRight className="w-4 h-4 text-[#0A1D3B] stroke-[2.75] shrink-0" />
          </button>
        </div>
      </header>

      {/* 2. TOP PARTICIPANT SLOTS ROW (P1–P6) */}
      <div className="w-full max-w-[1520px] mx-auto px-3 sm:px-5 pt-2.5 pb-2 shrink-0 overflow-x-auto">
        <div className="grid grid-cols-6 gap-1.5 sm:gap-2 min-w-[780px] lg:min-w-0">
          {slots.map((slot) => {
            const char = CHARACTERS[slot.character] || CHARACTERS.vektor;
            const isSlotActive = slot.id === activeSlotId;
            const isRandom = !!slot.isRandom;

            return (
              <div
                key={slot.id}
                onClick={() => handleSelectSlot(slot.id)}
                className={`rounded-2xl p-2 flex flex-col justify-between gap-1.5 transition-all cursor-pointer ${
                  isSlotActive
                    ? 'border-[2.5px] border-[#F59E0B] bg-gradient-to-b from-[#FFFFFF] to-[#FFFBEB] shadow-[0_0_0_2px_rgba(253,224,71,0.65),0_4px_10px_rgba(245,158,11,0.22)]'
                    : 'border-2 border-[#0F2B5B] bg-gradient-to-b from-[#FFFFFF] to-[#E8F1FF] shadow-[0_3px_0_rgba(15,43,91,0.18)] hover:border-[#1D5BC4]'
                }`}
              >
                {/* Slot Row 1: P# badge + Character Name / ALEATÓRIO + Shuffle Toggle */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-lg border-[2px] border-[#0F2B5B] font-ui font-black text-xs shrink-0 ${
                        isSlotActive
                          ? 'bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]'
                          : 'bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] text-[#0A1D3B]'
                      }`}
                    >
                      P{slot.id}
                    </span>

                    <span className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] truncate tracking-tight">
                      {isRandom ? (isPt ? 'ALEATÓRIO' : 'RANDOM') : char.name}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleRandomSlot(slot.id);
                    }}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                      isRandom
                        ? 'mb-btn-purple'
                        : 'bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] border-2 border-[#0F2B5B] text-[#0A1D3B] hover:bg-[#DBEAFE]'
                    }`}
                    title={isPt ? 'Alternar Aleatório' : 'Toggle Random'}
                  >
                    {isRandom ? (
                      <Shuffle className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : (
                      <Repeat className="w-3.5 h-3.5 stroke-[2.5]" />
                    )}
                  </button>
                </div>

                {/* Slot Row 2: HUMANO + CONFIG. OR full-width CPU */}
                <div className="flex items-center gap-1.5">
                  {slot.isAi ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSlotAi(slot.id);
                      }}
                      className="w-full py-1 px-2 rounded-[0.65rem] bg-gradient-to-b from-[#F8FAFF] to-[#DBEAFE] border-[1.5px] border-[#1D5BC4] hover:border-[#0F2B5B] text-[#0A1D3B] flex items-center justify-center gap-1.5 font-ui font-black text-[11px] tracking-wide uppercase cursor-pointer shadow-[inset_0_1px_0_#FFFFFF]"
                      title={isPt ? 'Alternar para Humano' : 'Switch to Human'}
                    >
                      <Cpu className="w-3.5 h-3.5 text-[#0F2B5B]" />
                      <span>CPU</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSlotAi(slot.id);
                        }}
                        className="flex-1 py-1 px-1.5 mb-btn-green flex items-center justify-center gap-1 font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap"
                        title={isPt ? 'Alternar para CPU' : 'Switch to CPU'}
                      >
                        <User className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                        <span>{isPt ? 'HUMANO' : 'HUMAN'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowGamepadModal(true);
                        }}
                        className="flex-1 py-1 px-1.5 rounded-[0.65rem] bg-gradient-to-b from-[#FFEC5C] to-[#F59E0B] border-2 border-[#0F2B5B] text-[#0A1D3B] flex items-center justify-center gap-1 font-ui font-black text-[11px] uppercase cursor-pointer shadow-[0_2px_0_#0F2B5B] hover:brightness-105 whitespace-nowrap"
                        title={`${isPt ? 'Configurar dispositivo' : 'Configure device'}: ${formatDeviceShortLabel(slot.inputDevice, isPt)}`}
                      >
                        <Settings className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                        <span>{isPt ? 'CONFIG.' : 'SETUP'}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. COBALT-FRAMED 5x2 CHARACTER SELECTION GRID */}
      <div className="flex-1 min-h-0 w-full max-w-[1460px] mx-auto px-3 sm:px-5 pb-3 flex flex-col">
        <div className="relative flex-1 min-h-0 rounded-[22px] border-[2.5px] border-[#1D5BC4] bg-white p-2 sm:p-2.5 shadow-[0_6px_18px_rgba(15,43,91,0.12)] overflow-y-auto lg:overflow-hidden">
          <div
            ref={gridContainerRef}
            className="relative grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 lg:grid-rows-2 gap-2.5 w-full lg:h-full"
          >
            {/* Single shared WebGLRenderer drawing all 10 3D robots on colored pedestals */}
            <CharacterGrid3D
              gridContainerRef={gridContainerRef}
              slotRefs={slotRefs}
              selectedCharId={inspectedCharId}
              hoveredCharId={hoveredCharId}
            />

            {CHARACTER_ORDER.map((cId) => {
              const char = CHARACTERS[cId];
              const isSelected = inspectedCharId === cId && !activeSlot.isRandom;
              const assignedSlots = slots.filter((s) => !s.isRandom && s.character === cId);
              const cursorSlots = slots.filter(
                (s) => !s.isAi && s.inputDevice.startsWith('gamepad_') && slotCursors[s.id] === cId
              );

              return (
                <div
                  key={cId}
                  data-char-card="true"
                  role="button"
                  tabIndex={0}
                  onClick={() => handleAssignCharacter(cId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleAssignCharacter(cId);
                    }
                  }}
                  onMouseEnter={() => {
                    if (hoveredCharId !== cId) {
                      sound.playMenuMove();
                      setHoveredCharId(cId);
                    }
                  }}
                  onMouseLeave={() => {
                    if (hoveredCharId === cId) setHoveredCharId(null);
                  }}
                  className={`relative rounded-2xl overflow-hidden flex items-stretch p-1.5 sm:p-2 cursor-pointer transition-all min-h-[160px] lg:min-h-0 ${
                    isSelected
                      ? 'mb-blueprint-grid-active border-[3px] border-[#FACC15] shadow-[0_0_16px_rgba(250,204,21,0.65),inset_0_0_12px_rgba(255,255,255,0.45)]'
                      : cursorSlots.length > 0
                      ? 'mb-blueprint-grid border-[2.5px] border-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.45)]'
                      : 'mb-blueprint-grid border-2 border-[#93C5FD] hover:border-[#2563EB] hover:shadow-[0_4px_12px_rgba(37,99,235,0.18)]'
                  }`}
                >
                  {/* Top-left subtle assigned slot & active pad cursor pills (P1..P6) */}
                  {(assignedSlots.length > 0 || cursorSlots.length > 0) && (
                    <div className="absolute top-1.5 left-1.5 z-20 flex flex-wrap items-center gap-1 pointer-events-none max-w-[75%]">
                      {assignedSlots.map((as) => (
                        <span
                          key={`pick_${as.id}`}
                          className={`px-1.5 py-0.5 rounded-md text-[9px] font-ui font-black border border-[#0F2B5B] shadow-xs ${
                            as.id === activeSlotId
                              ? 'bg-[#FACC15] text-[#0A1D3B]'
                              : 'bg-white/95 text-[#0F2B5B]'
                          }`}
                        >
                          P{as.id}
                        </span>
                      ))}
                      {cursorSlots
                        .filter((cs) => !assignedSlots.some((as) => as.id === cs.id))
                        .map((cs) => (
                          <span
                            key={`cur_${cs.id}`}
                            className="px-1.5 py-0.5 rounded-md text-[9px] font-ui font-black border border-dashed border-[#0284C7] bg-[#E0F2FE] text-[#0369A1] shadow-xs"
                          >
                            P{cs.id}?
                          </span>
                        ))}
                    </div>
                  )}

                  {/* Top-right Info Modal Trigger */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sound.playMenuSelect();
                      setDetailCharId(cId);
                    }}
                    className="absolute top-1.5 right-1.5 z-30 w-6 h-6 rounded-full bg-white/90 hover:bg-[#FACC15] border border-[#0F2B5B]/40 flex items-center justify-center text-[#0F2B5B] cursor-pointer transition-colors"
                    title={isPt ? 'Ver ficha 3D & atributos' : 'View 3D stats & details'}
                  >
                    <Info className="w-3.5 h-3.5" />
                  </button>

                  {/* Left/Center: 3D Robot Stage + Overlapping White Pill Nameplate */}
                  <div className="w-[57%] h-full relative flex flex-col items-center justify-end pb-0.5">
                    <div
                      ref={(el) => {
                        slotRefs.current[cId] = el;
                      }}
                      className="w-full flex-1 min-h-[115px] pointer-events-none"
                    />
                    <div
                      className={`relative z-20 -mt-3 px-3.5 py-0.5 rounded-full bg-white border-2 border-[#0F2B5B] shadow-[0_2.5px_0_#0F2B5B] font-ui font-black text-xs sm:text-sm text-[#0A1D3B] whitespace-nowrap tracking-tight transition-transform ${
                        isSelected ? 'scale-105' : ''
                      }`}
                    >
                      {char.name}
                    </div>
                  </div>

                  {/* Right Side: Dark Royal-Navy HABILIDADE Plaque */}
                  <div className="w-[43%] relative z-20 flex flex-col justify-center pl-1 pr-0.5">
                    <div className="bg-gradient-to-b from-[#1A4B8C] to-[#0D2B59] rounded-xl border border-[#60A5FA]/55 p-2 shadow-[0_3px_8px_rgba(10,29,59,0.28)] flex flex-col gap-1">
                      <div className="flex items-center gap-1 border-b border-[#60A5FA]/30 pb-1">
                        <Zap className="w-3.5 h-3.5 text-[#FACC15] fill-[#FACC15] shrink-0" />
                        <span className="font-ui font-black text-[9.5px] sm:text-[10px] tracking-wider text-white uppercase truncate">
                          {isPt ? 'HABILIDADE' : 'ABILITY'}
                        </span>
                      </div>

                      <div className="font-ui font-extrabold text-[10px] text-[#FDE047] leading-tight line-clamp-1">
                        {isPt ? char.abilityNamePt : char.abilityNameEn}
                      </div>

                      <p className="font-ui text-[9px] text-[#DCEBFF] leading-snug line-clamp-3">
                        {isPt ? char.abilityDescPt : char.abilityDescEn}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detailed 3D Character Spotlight & Stats Modal */}
      {detailChar && (
        <div
          className="fixed inset-0 z-50 bg-[#0A1D3B]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 select-none"
          onClick={() => setDetailCharId(null)}
        >
          <div
            className="mb-panel max-w-3xl w-full max-h-[90dvh] overflow-hidden flex flex-col md:flex-row"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full md:w-5/12 h-64 md:h-auto min-h-[260px] bg-[#DBEAFE] border-b-2 md:border-b-0 md:border-r-2 border-[#0F2B5B] relative">
              <CharacterSpotlight3D
                charId={detailChar.id}
                activeSlotId={activeSlot.id}
                isPt={isPt}
                className="w-full h-full"
              />
            </div>

            <div className="w-full md:w-7/12 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto bg-white">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-ui font-black text-xl sm:text-2xl text-[#0A1D3B]">
                      {detailChar.name}{' '}
                      <span className="text-sm font-bold text-[#1D5BC4]">· {detailChar.title}</span>
                    </h2>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                      {isPt ? detailChar.descriptionPt : detailChar.descriptionEn}
                    </p>
                  </div>
                  <button
                    onClick={() => setDetailCharId(null)}
                    className="p-1.5 mb-btn-ice cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Attributes */}
                <div className="py-2.5 border-y border-[#E2E8F0] space-y-1.5 text-xs">
                  <div className="font-ui font-extrabold text-[11px] text-[#0F2B5B] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>{isPt ? 'ATRIBUTOS DO MECHA' : 'MECHA ATTRIBUTES'}</span>
                  </div>
                  {[
                    { label: isPt ? 'Velocidade' : 'Speed', val: detailChar.speedStat, color: 'bg-[#2563EB]' },
                    { label: isPt ? 'Alcance Fogo' : 'Fire Range', val: detailChar.fireStat, color: 'bg-[#EA580C]' },
                    { label: isPt ? 'Bombas Max' : 'Max Bombs', val: detailChar.bombStat, color: 'bg-[#EAB308]' },
                    { label: isPt ? 'Armadura' : 'Armor', val: detailChar.defenseStat, color: 'bg-[#16A34A]' },
                  ].map((st) => (
                    <div key={st.label} className="flex items-center gap-2">
                      <span className="w-24 font-bold text-[#334155] text-[11px]">{st.label}</span>
                      <div className="flex-1 flex gap-1 h-2.5 bg-[#E2E8F0] rounded p-0.5">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <div
                            key={idx}
                            className={`flex-1 rounded-xs ${idx < st.val ? st.color : 'bg-[#CBD5E1]'}`}
                          />
                        ))}
                      </div>
                      <span className="w-7 text-right font-accent font-bold text-[#0F2B5B]">{st.val}/5</span>
                    </div>
                  ))}
                </div>

                {/* Ability */}
                <div className="p-3 rounded-xl bg-gradient-to-b from-[#1A4B8C] to-[#0D2B59] text-white space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-ui font-black text-xs text-[#FACC15]">
                      <Zap className="w-4 h-4 fill-current" />
                      {isPt ? detailChar.abilityNamePt : detailChar.abilityNameEn}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15 text-[#DCEBFF]">
                      {isPt ? detailChar.abilityCooldownPt : detailChar.abilityCooldownEn}
                    </span>
                  </div>
                  <p className="text-xs text-[#E2EEFF] leading-relaxed">
                    {isPt ? detailChar.abilityDescPt : detailChar.abilityDescEn}
                  </p>
                </div>

                {/* Tactical Combo */}
                <div className="p-3 rounded-xl bg-[#FEF9C3] border border-[#F59E0B] space-y-1">
                  <div className="flex items-center gap-1.5 font-ui font-black text-xs text-[#92400E]">
                    <Flame className="w-4 h-4 text-[#D97706]" />
                    <span>{isPt ? 'COMBO TÁTICO' : 'TACTICAL COMBO'}</span>
                  </div>
                  <p className="text-xs text-[#334155] leading-relaxed">
                    {isPt ? detailChar.tacticalComboPt : detailChar.tacticalComboEn}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  onClick={() => {
                    handleAssignCharacter(detailChar.id);
                    setDetailCharId(null);
                  }}
                  className="px-5 py-2 mb-btn-gold font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isPt ? `ESCOLHER PARA P${activeSlot.id}` : `SELECT FOR P${activeSlot.id}`}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gamepad mapping modal */}
      {showGamepadModal && (
        <GamepadMappingModal
          isOpen={showGamepadModal}
          onClose={() => setShowGamepadModal(false)}
          playerDevices={slots.reduce(
            (acc, s) => ({ ...acc, [s.id]: s.inputDevice }),
            {} as Record<number, InputDevice>
          )}
          onUpdatePlayerDevice={(playerId, device) => {
            const updated = slots.map((s) => (s.id === playerId ? { ...s, inputDevice: device } : s));
            onUpdateSlots(updated);
          }}
          language={settings.language}
        />
      )}
    </div>
  );
};
