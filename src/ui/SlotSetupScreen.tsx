/**
 * MechaBombers - Bot & Player Position Setup Screen
 * Clean viewport-fit layout with external action footer and zero helper clutter.
 */

import React, { Suspense, lazy, useMemo, useState } from 'react';
import { GameSettings, InputDevice } from '../game/types';
import { PlayerSlotConfig, VALID_CHARACTER_IDS } from '../game/matchFactory';
import { getSmartDefaultDevice } from '../game/inputManager';
import {
  DeathmatchConnectivity,
  DeathmatchParticipantConfig,
  DeathmatchSettings,
  TeamId,
  canAddParticipantToTeam,
  canMoveParticipantToTeam,
  getConnectivityLimits,
  validateDeathmatchRoster,
} from '../game/deathmatch';
import { sound } from '../audio/soundEngine';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Cpu,
  Flame,
  Gamepad2,
  Plus,
  Shield,
  ShieldAlert,
  Swords,
  Trash2,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ArcadeSpeedStripes } from './ArcadeSpeedStripes';
import type { PlayableGameMode } from './ModeSelectScreen';

const GamepadMappingModal = lazy(() =>
  import('./GamepadMappingModal').then((m) => ({ default: m.GamepadMappingModal }))
);

interface SlotSetupScreenProps {
  mode: PlayableGameMode;
  settings: GameSettings;
  slots: PlayerSlotConfig[];
  onUpdateSlots: (updatedSlots: PlayerSlotConfig[]) => void;
  dmSettings: DeathmatchSettings;
  onUpdateDmSettings: (next: DeathmatchSettings) => void;
  onAdvanceToCharacterSelect: () => void;
  onBack: () => void;
}

const INPUT_DEVICE_OPTIONS: Array<{ value: InputDevice; labelPt: string; labelEn: string }> = [
  { value: 'keyboard_1', labelPt: 'Teclado 1 (WASD)', labelEn: 'Keyboard 1 (WASD)' },
  { value: 'keyboard_2', labelPt: 'Teclado 2 (Setas/IJKL)', labelEn: 'Keyboard 2 (Arrows/IJKL)' },
  { value: 'keyboard_3', labelPt: 'Teclado 3 (TFGH)', labelEn: 'Keyboard 3 (TFGH)' },
  { value: 'gamepad_0', labelPt: 'Gamepad 1', labelEn: 'Gamepad 1' },
  { value: 'gamepad_1', labelPt: 'Gamepad 2', labelEn: 'Gamepad 2' },
  { value: 'gamepad_2', labelPt: 'Gamepad 3', labelEn: 'Gamepad 3' },
  { value: 'gamepad_3', labelPt: 'Gamepad 4', labelEn: 'Gamepad 4' },
];

export const SlotSetupScreen: React.FC<SlotSetupScreenProps> = ({
  mode,
  settings,
  slots,
  onUpdateSlots,
  dmSettings,
  onUpdateDmSettings,
  onAdvanceToCharacterSelect,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const [showGamepadModal, setShowGamepadModal] = useState(false);

  const isTeamMode = mode === 'deathmatch' || mode === 'defense';
  const isDefense = mode === 'defense';

  // Battle slot handlers (P1..P6)
  const toggleBattleSlotAi = (id: number) => {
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

  const updateBattleSlot = (id: number, partial: Partial<PlayerSlotConfig>) => {
    onUpdateSlots(slots.map((s) => (s.id === id ? { ...s, ...partial } : s)));
  };

  // Deathmatch / Defense roster handlers
  const limits = getConnectivityLimits(dmSettings.connectivity);
  const validation = useMemo(
    () => validateDeathmatchRoster(dmSettings.participants, dmSettings.connectivity),
    [dmSettings.participants, dmSettings.connectivity]
  );

  const isOnlineMode = dmSettings.connectivity === 'online';
  const canAdvanceTeam =
    validation.valid ||
    (isOnlineMode &&
      dmSettings.participants.length >= 1 &&
      validation.errorCode === 'need_both_teams');

  const blueTeam = dmSettings.participants.filter((p) => p.team === 'blue');
  const redTeam = dmSettings.participants.filter((p) => p.team === 'red');

  const handleSetConnectivity = (connectivity: DeathmatchConnectivity) => {
    sound.playMenuSelect();
    const { maxPerTeam, maxTotal } = getConnectivityLimits(connectivity);
    let blueUsed = 0;
    let redUsed = 0;
    const trimmed: DeathmatchParticipantConfig[] = [];
    for (const p of dmSettings.participants) {
      if (trimmed.length >= maxTotal) break;
      if (p.team === 'blue' && blueUsed < maxPerTeam) {
        blueUsed++;
        trimmed.push(p);
      } else if (p.team === 'red' && redUsed < maxPerTeam) {
        redUsed++;
        trimmed.push(p);
      }
    }
    onUpdateDmSettings({
      ...dmSettings,
      connectivity,
      participants: trimmed,
    });
  };

  const handleAddParticipant = (team: TeamId) => {
    if (!canAddParticipantToTeam(dmSettings.participants, team, dmSettings.connectivity)) {
      sound.playMenuCancel();
      return;
    }
    sound.playMenuSelect();
    const nextId =
      dmSettings.participants.reduce((maxId, p) => Math.max(maxId, p.id), 0) + 1;
    const defaultChar = VALID_CHARACTER_IDS[(nextId - 1) % VALID_CHARACTER_IDS.length];
    const newMember: DeathmatchParticipantConfig = {
      id: nextId,
      team,
      character: defaultChar,
      isRandom: false,
      isAi: true,
      aiDifficulty: 'medium',
      inputDevice: 'cpu',
    };
    onUpdateDmSettings({
      ...dmSettings,
      participants: [...dmSettings.participants, newMember],
    });
  };

  const handleUpdateParticipant = (
    id: number,
    partial: Partial<DeathmatchParticipantConfig>
  ) => {
    onUpdateDmSettings({
      ...dmSettings,
      participants: dmSettings.participants.map((p) =>
        p.id === id ? { ...p, ...partial } : p
      ),
    });
  };

  const handleMoveParticipant = (id: number, targetTeam: TeamId) => {
    if (!canMoveParticipantToTeam(dmSettings.participants, id, targetTeam, dmSettings.connectivity)) {
      sound.playMenuCancel();
      return;
    }
    sound.playMenuSelect();
    handleUpdateParticipant(id, { team: targetTeam });
  };

  const handleRemoveParticipant = (id: number) => {
    if (dmSettings.participants.length <= 2) {
      sound.playMenuCancel();
      return;
    }
    sound.playMenuCancel();
    onUpdateDmSettings({
      ...dmSettings,
      participants: dmSettings.participants.filter((p) => p.id !== id),
    });
  };

  const participantPositionIndex = useMemo(() => {
    const map = new Map<number, number>();
    dmSettings.participants.forEach((p, idx) => map.set(p.id, idx + 1));
    return map;
  }, [dmSettings.participants]);

  const humanBattleCount = slots.filter((s) => !s.isAi).length;
  const botBattleCount = slots.filter((s) => s.isAi).length;
  const humanTeamCount = dmSettings.participants.filter((p) => !p.isAi).length;
  const botTeamCount = dmSettings.participants.filter((p) => p.isAi).length;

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

  const modeIcon =
    mode === 'battle' ? (
      <Swords className="w-5 h-5 text-[#F59E0B] shrink-0" />
    ) : isDefense ? (
      <Shield className="w-5 h-5 text-[#06B6D4] shrink-0" />
    ) : (
      <Flame className="w-5 h-5 text-[#DC2626] shrink-0" />
    );

  const renderTeamColumn = (team: TeamId, members: DeathmatchParticipantConfig[]) => {
    const isBlue = team === 'blue';
    const canAdd = canAddParticipantToTeam(
      dmSettings.participants,
      team,
      dmSettings.connectivity
    );

    return (
      <div
        className={`flex flex-col min-h-0 p-3 sm:p-4 [@media(max-height:480px)]:p-2.5 ${
          isBlue
            ? 'bg-[#EFF6FF]/65 dark:bg-[#0d1933]'
            : 'bg-[#FEF2F2]/65 dark:bg-[#1f1017]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-black/10 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <span className={`w-3 h-3 rounded-sm ${isBlue ? 'bg-[#2563EB]' : 'bg-[#DC2626]'}`} />
            <h2
              className={`font-ui font-black text-xs sm:text-sm uppercase ${
                isBlue
                  ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  : 'text-[#B91C1C] dark:text-[#F87171]'
              }`}
            >
              {isBlue
                ? isPt
                  ? 'EQUIPE AZUL'
                  : 'TEAM BLUE'
                : isPt
                ? 'EQUIPE VERMELHA'
                : 'TEAM RED'}
            </h2>
            <span className="font-accent font-black text-xs px-2 py-0.5 rounded bg-white/90 dark:bg-black/35 text-[#0A1D3B] dark:text-slate-200 tabular-nums">
              {members.length}/{limits.maxPerTeam}
            </span>
          </div>

          <button
            type="button"
            disabled={!canAdd}
            onClick={() => handleAddParticipant(team)}
            className={`px-2.5 py-1 rounded-lg font-ui font-black text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-opacity ${
              canAdd
                ? isBlue
                  ? 'mb-btn-blue'
                  : 'mb-btn-red'
                : 'opacity-40 bg-slate-300 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-400 cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isPt ? 'Adicionar' : 'Add'}</span>
          </button>
        </div>

        <div className="space-y-1.5 overflow-y-auto pr-0.5 flex-1 min-h-0">
          {members.map((member) => {
            const pNumber = participantPositionIndex.get(member.id) ?? member.id;
            const otherTeam: TeamId = isBlue ? 'red' : 'blue';
            const canMove = canMoveParticipantToTeam(
              dmSettings.participants,
              member.id,
              otherTeam,
              dmSettings.connectivity
            );

            return (
              <div
                key={member.id}
                className="bg-white dark:bg-[#0b1324] border border-[#CBD5E1] dark:border-slate-700 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`w-8 py-1 text-center rounded-md border border-[#0F2B5B] font-ui font-black text-[11px] shrink-0 ${
                      isBlue ? 'bg-[#2563EB] text-white' : 'bg-[#DC2626] text-white'
                    }`}
                  >
                    P{pNumber}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      const nextAi = !member.isAi;
                      const existingDevices = dmSettings.participants.reduce(
                        (acc, curr) => ({ ...acc, [curr.id]: curr.inputDevice }),
                        {} as Record<number, InputDevice>
                      );
                      handleUpdateParticipant(member.id, {
                        isAi: nextAi,
                        inputDevice: getSmartDefaultDevice(pNumber, nextAi, existingDevices),
                      });
                    }}
                    className={`px-2.5 py-1 rounded-lg font-ui font-black text-[11px] uppercase flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                      member.isAi ? 'mb-btn-ice' : 'mb-btn-green'
                    }`}
                  >
                    {member.isAi ? (
                      <>
                        <Cpu className="w-3 h-3" />
                        <span>BOT</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3 h-3" />
                        <span>{isPt ? 'HUMANO' : 'HUMAN'}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1.5 min-w-0 flex-1 justify-end">
                  {member.isAi ? (
                    <select
                      value={member.aiDifficulty}
                      onChange={(e) =>
                        handleUpdateParticipant(member.id, {
                          aiDifficulty: e.target.value as 'easy' | 'medium' | 'hard',
                        })
                      }
                      className="w-full max-w-[135px] min-w-0 bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700 rounded-lg px-2 py-1 font-ui font-bold text-[11px] text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="easy">{isPt ? 'Fácil' : 'Easy'}</option>
                      <option value="medium">{isPt ? 'Normal' : 'Medium'}</option>
                      <option value="hard">{isPt ? 'Difícil' : 'Hard'}</option>
                    </select>
                  ) : (
                    <select
                      value={member.inputDevice}
                      onChange={(e) =>
                        handleUpdateParticipant(member.id, {
                          inputDevice: e.target.value as InputDevice,
                        })
                      }
                      className="w-full max-w-[165px] min-w-0 bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700 rounded-lg px-2 py-1 font-ui font-bold text-[11px] text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                    >
                      {INPUT_DEVICE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {isPt ? opt.labelPt : opt.labelEn}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={!canMove}
                    onClick={() => handleMoveParticipant(member.id, otherTeam)}
                    aria-label={isBlue ? 'Move to Red' : 'Move to Blue'}
                    className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                      canMove
                        ? 'bg-[#F8FBFF] dark:bg-[#172542] border-[#93C5FD] dark:border-[#2c4e8a] text-[#0A1D3B] dark:text-sky-200 hover:border-[#1668F0]'
                        : 'opacity-30 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={dmSettings.participants.length <= 2}
                    onClick={() => handleRemoveParticipant(member.id)}
                    aria-label={isPt ? 'Remover' : 'Remove'}
                    className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                      dmSettings.participants.length > 2
                        ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FCA5A5] dark:border-red-800 text-[#DC2626] dark:text-red-400'
                        : 'opacity-30 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-bg-ice text-[#0A1D3B] dark:text-slate-100">
      {/* Minimal Top Header */}
      <header className="mb-header-bar w-full px-3 sm:px-6 py-2 [@media(max-height:500px)]:py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2 min-w-0">
          {modeIcon}
          <h1 className="font-ui font-black text-sm sm:text-xl tracking-tight text-[#0A1D3B] dark:text-slate-100 uppercase truncate">
            {modeTitle} · {isPt ? 'JOGADORES E BOTS' : 'PLAYERS & BOTS'}
          </h1>
          <ArcadeSpeedStripes className="hidden lg:flex w-36 shrink-0" />
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <span className="hidden sm:inline font-accent font-black text-xs px-2.5 py-1 rounded-lg bg-[#EAF2FF] dark:bg-[#131e36] border border-[#93C5FD] dark:border-[#2c4e8a] text-[#0A1D3B] dark:text-sky-300 tabular-nums">
            {isTeamMode
              ? `${humanTeamCount} ${isPt ? 'H' : 'H'} · ${botTeamCount} BOT`
              : `${humanBattleCount} ${isPt ? 'H' : 'H'} · ${botBattleCount} BOT`}
          </span>

          {isTeamMode && (
            <div className="flex items-center gap-1 bg-[#DCE9FF] dark:bg-[#0b1324] p-0.5 sm:p-1 rounded-xl border-2 border-[#93C5FD] dark:border-[#2c4e8a]">
              <button
                type="button"
                onClick={() => handleSetConnectivity('offline')}
                className={`px-2 sm:px-2.5 py-1 rounded-lg font-ui font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  dmSettings.connectivity === 'offline'
                    ? 'bg-[#0A1D3B] dark:bg-[#38BDF8] text-white dark:text-[#0A1D3B]'
                    : 'text-[#475569] dark:text-slate-300'
                }`}
              >
                <WifiOff className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>OFFLINE (6)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetConnectivity('online')}
                className={`px-2 sm:px-2.5 py-1 rounded-lg font-ui font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  dmSettings.connectivity === 'online'
                    ? 'bg-[#1668F0] text-white'
                    : 'text-[#475569] dark:text-slate-300'
                }`}
              >
                <Wifi className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>ONLINE (10)</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Viewport-Fit Window */}
      <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 py-2 [@media(max-height:500px)]:py-1.5 flex flex-col overflow-y-auto lg:overflow-hidden">
        <div className="my-auto w-full flex flex-col min-h-0">
          {isTeamMode &&
            !validation.valid &&
            !(
              isOnlineMode &&
              validation.errorCode === 'need_both_teams' &&
              dmSettings.participants.length >= 1
            ) && (
              <div className="mb-2 bg-[#FEF2F2] dark:bg-red-950/50 border-2 border-[#DC2626] rounded-xl px-3.5 py-1.5 flex items-center gap-2 text-xs font-ui font-black text-[#B91C1C] dark:text-red-300 shrink-0">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{isPt ? validation.messagePt : validation.messageEn}</span>
              </div>
            )}

          {!isTeamMode ? (
            /* BATTLE MODE: Single Clean Window with P1-P6 3x2 Grid */
            <div className="mb-panel p-3 sm:p-5 [@media(max-height:480px)]:p-2.5 bg-white dark:bg-[#0f172a] grid grid-cols-1 sm:grid-cols-2 [@media(orientation:landscape)]:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-3 [@media(max-height:480px)]:gap-2">
              {slots.map((slot) => (
                <div
                  key={slot.id}
                  className={`rounded-xl border-2 p-3 [@media(max-height:480px)]:p-2 flex flex-col justify-between gap-2 [@media(max-height:480px)]:gap-1.5 transition-colors ${
                    slot.isAi
                      ? 'bg-[#F8FBFF] dark:bg-[#111c33] border-[#CBD5E1] dark:border-[#2a4980]'
                      : 'bg-[#FFFBEB] dark:bg-[#192642] border-[#F59E0B] dark:border-[#FACC15]'
                  }`}
                >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-10 h-9 rounded-lg border-2 border-[#0F2B5B] font-arcade text-sm flex items-center justify-center shrink-0 ${
                      slot.isAi
                        ? 'bg-[#E2EEFF] dark:bg-[#1e3154] text-[#0A1D3B] dark:text-slate-100'
                        : 'bg-[#FFD014] text-[#0A1D3B]'
                    }`}
                  >
                    P{slot.id}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleBattleSlotAi(slot.id)}
                    className={`px-3 py-1.5 rounded-lg font-ui font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                      slot.isAi ? 'mb-btn-ice' : 'mb-btn-green'
                    }`}
                  >
                    {slot.isAi ? (
                      <>
                        <Cpu className="w-3.5 h-3.5" />
                        <span>BOT</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3.5 h-3.5" />
                        <span>{isPt ? 'HUMANO' : 'HUMAN'}</span>
                      </>
                    )}
                  </button>
                </div>

                {slot.isAi ? (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['easy', 'medium', 'hard'] as const).map((diff) => {
                      const active = slot.aiDifficulty === diff;
                      const label =
                        diff === 'easy'
                          ? isPt
                            ? 'Fácil'
                            : 'Easy'
                          : diff === 'medium'
                          ? 'Normal'
                          : isPt
                          ? 'Difícil'
                          : 'Hard';
                      return (
                        <button
                          key={diff}
                          type="button"
                          onClick={() => {
                            sound.playMenuSelect();
                            updateBattleSlot(slot.id, { aiDifficulty: diff });
                          }}
                          className={`py-1.5 rounded-lg font-ui font-black text-xs cursor-pointer transition-colors ${
                            active
                              ? 'mb-btn-blue'
                              : 'bg-white dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 min-w-0">
                    <Gamepad2 className="w-4 h-4 text-[#1668F0] dark:text-sky-400 shrink-0" />
                    <select
                      value={slot.inputDevice}
                      onChange={(e) => {
                        sound.playMenuSelect();
                        updateBattleSlot(slot.id, {
                          inputDevice: e.target.value as InputDevice,
                        });
                      }}
                      className="flex-1 min-w-0 w-full bg-white dark:bg-[#131e36] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-lg px-2 py-1.5 [@media(max-height:480px)]:py-1 font-ui font-bold text-xs text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                    >
                      {INPUT_DEVICE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {isPt ? opt.labelPt : opt.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          /* DEATHMATCH / DEFENSE: Single Divided Team Window */
          <div className="mb-panel overflow-hidden grid grid-cols-1 [@media(orientation:landscape)]:grid-cols-2 lg:grid-cols-2 divide-y-2 [@media(orientation:landscape)]:divide-y-0 [@media(orientation:landscape)]:divide-x-2 lg:divide-y-0 lg:divide-x-2 divide-[#0F2B5B]/20 dark:divide-[#254885] max-h-full">
            {renderTeamColumn('blue', blueTeam)}
            {renderTeamColumn('red', redTeam)}
          </div>
        )}
        </div>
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

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              sound.playMenuSelect();
              setShowGamepadModal(true);
            }}
            aria-label={isPt ? 'Controles' : 'Controls'}
            className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-xl mb-btn-blue flex items-center gap-1.5 font-ui font-black text-[11px] sm:text-xs uppercase cursor-pointer whitespace-nowrap shrink-0"
          >
            <Gamepad2 className="w-4 h-4 shrink-0" />
            <span className="hidden min-[460px]:inline">{isPt ? 'CONTROLES' : 'CONTROLS'}</span>
          </button>

          <button
            type="button"
            data-autofocus="true"
            disabled={isTeamMode && !canAdvanceTeam}
            onClick={() => {
              if (isTeamMode && !canAdvanceTeam) {
                sound.playMenuCancel();
                return;
              }
              sound.playMenuSelect();
              onAdvanceToCharacterSelect();
            }}
            className={`h-9 sm:h-10 px-3 sm:px-6 rounded-xl flex items-center gap-1.5 sm:gap-2 font-ui font-black text-[11px] sm:text-sm uppercase whitespace-nowrap shrink-0 ${
              isTeamMode && !canAdvanceTeam
                ? 'opacity-45 bg-slate-300 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-2 border-slate-400 cursor-not-allowed'
                : 'mb-btn-gold cursor-pointer'
            }`}
          >
            <span className="min-[460px]:hidden">{isPt ? 'PERSONAGENS' : 'CHARACTERS'}</span>
            <span className="hidden min-[460px]:inline">
              {isPt ? 'ESCOLHER PERSONAGENS' : 'PICK CHARACTERS'}
            </span>
            <ArrowRight className="w-4 h-4 stroke-[2.75] shrink-0" />
          </button>
        </div>
      </footer>

      {showGamepadModal && (
        <Suspense fallback={null}>
          <GamepadMappingModal
            isOpen={showGamepadModal}
            onClose={() => setShowGamepadModal(false)}
            playerDevices={
              isTeamMode
                ? dmSettings.participants.reduce(
                    (acc, p, idx) => ({ ...acc, [idx + 1]: p.inputDevice }),
                    {} as Record<number, InputDevice>
                  )
                : slots.reduce(
                    (acc, s) => ({ ...acc, [s.id]: s.inputDevice }),
                    {} as Record<number, InputDevice>
                  )
            }
            onUpdatePlayerDevice={(playerId, device) => {
              if (isTeamMode) {
                const target = dmSettings.participants[playerId - 1];
                if (target) {
                  handleUpdateParticipant(target.id, { inputDevice: device });
                }
              } else {
                updateBattleSlot(playerId, { inputDevice: device });
              }
            }}
            language={settings.language}
          />
        </Suspense>
      )}
    </div>
  );
};
