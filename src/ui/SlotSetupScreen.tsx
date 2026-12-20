/**
 * MechaBombers - Commercial Match Squad & Player Position Setup Screen
 * Tactical unit assignment grid for Battle (P1-P6) and Asymmetric Blue vs Red
 * Team Builder for Deathmatch & Defensive modes.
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
import { uiAudio } from '../audio/gameAudioBridge';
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
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { MatchSetupStepper } from './MatchSetupStepper';
import { LobbyIllustrationBackdrop } from './LobbyIllustrationBackdrop';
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
    uiAudio.playSelect();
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

  const applyHumanCountPreset = (humanCount: number) => {
    uiAudio.playSelect();
    const updated: PlayerSlotConfig[] = [];
    const assignedDevices: Record<number, InputDevice> = {};
    for (const s of slots) {
      const nextAi = s.id > humanCount;
      const dev = getSmartDefaultDevice(s.id, nextAi, assignedDevices);
      assignedDevices[s.id] = dev;
      updated.push({
        ...s,
        isAi: nextAi,
        inputDevice: dev,
      });
    }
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
    uiAudio.playSelect();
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
      uiAudio.playCancel();
      return;
    }
    uiAudio.playSelect();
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
      uiAudio.playCancel();
      return;
    }
    uiAudio.playSelect();
    handleUpdateParticipant(id, { team: targetTeam });
  };

  const handleRemoveParticipant = (id: number) => {
    if (dmSettings.participants.length <= 2) {
      uiAudio.playCancel();
      return;
    }
    uiAudio.playCancel();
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

  const modeAccentColor =
    mode === 'battle' ? '#F59E0B' : isDefense ? '#06B6D4' : '#DC2626';

  const modeIcon =
    mode === 'battle' ? (
      <Swords className="w-4 h-4 sm:w-5 sm:h-5 text-[#0A1D3B] shrink-0" />
    ) : isDefense ? (
      <Shield className="w-4 h-4 sm:w-5 sm:h-5 text-[#041824] shrink-0" />
    ) : (
      <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-white shrink-0" />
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
            ? 'bg-gradient-to-b from-[#EFF6FF] to-[#E2ECFF] dark:from-[#0e1c3a] dark:to-[#091226]'
            : 'bg-gradient-to-b from-[#FEF2F2] to-[#FCE4E4] dark:from-[#261018] dark:to-[#160a10]'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b-2 shrink-0 ${
            isBlue
              ? 'border-[#2563EB]/30 dark:border-blue-500/30'
              : 'border-[#DC2626]/30 dark:border-red-500/30'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-1.5 h-6 rounded-sm shrink-0 ${
                isBlue ? 'bg-[#2563EB]' : 'bg-[#DC2626]'
              }`}
            />
            <div className="min-w-0">
              <h2
                className={`font-ui font-black text-xs sm:text-sm uppercase tracking-wide truncate ${
                  isBlue
                    ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                    : 'text-[#B91C1C] dark:text-[#F87171]'
                }`}
              >
                {isBlue
                  ? isPt
                    ? 'ESQUADRÃO AZUL'
                    : 'BLUE SQUAD'
                  : isPt
                  ? 'ESQUADRÃO VERMELHO'
                  : 'RED SQUAD'}
              </h2>
            </div>
            <span
              className={`font-accent font-black text-xs px-2 py-0.5 rounded-md border tabular-nums shrink-0 ${
                isBlue
                  ? 'bg-white dark:bg-[#0a1428] border-[#93C5FD] dark:border-blue-700 text-[#1D4ED8] dark:text-blue-300'
                  : 'bg-white dark:bg-[#1a0b10] border-[#FCA5A5] dark:border-red-800 text-[#B91C1C] dark:text-red-300'
              }`}
            >
              {members.length}/{limits.maxPerTeam}
            </span>
          </div>

          <button
            type="button"
            disabled={!canAdd}
            onClick={() => handleAddParticipant(team)}
            className={`px-3 py-1.5 rounded-lg font-ui font-black text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-opacity ${
              canAdd
                ? isBlue
                  ? 'mb-btn-blue'
                  : 'mb-btn-red'
                : 'opacity-40 bg-slate-300 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-400 cursor-not-allowed'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isPt ? 'ADICIONAR' : 'ADD'}</span>
          </button>
        </div>

        <div className="space-y-2 overflow-y-auto pr-0.5 flex-1 min-h-0">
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
                className={`bg-white dark:bg-[#0b1324] border-2 rounded-xl px-2.5 py-2 flex items-center justify-between gap-2 shadow-sm transition-colors ${
                  member.isAi
                    ? 'border-[#CBD5E1] dark:border-slate-700/90'
                    : isBlue
                    ? 'border-[#3B82F6] dark:border-blue-400'
                    : 'border-[#EF4444] dark:border-red-400'
                }`}
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`w-9 h-7 flex items-center justify-center rounded-md border border-[#0F2B5B] font-arcade text-[11px] shrink-0 ${
                      isBlue ? 'bg-[#2563EB] text-white' : 'bg-[#DC2626] text-white'
                    }`}
                  >
                    P{pNumber}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      uiAudio.playSelect();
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
                    className={`h-7 px-2.5 rounded-md font-ui font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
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
                      className="w-full max-w-[130px] h-7 min-w-0 bg-[#F4F8FF] dark:bg-[#131e36] border border-[#94A3B8] dark:border-slate-600 rounded-md px-2 font-ui font-bold text-[11px] text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="easy">{isPt ? 'IA: Fácil' : 'AI: Easy'}</option>
                      <option value="medium">{isPt ? 'IA: Normal' : 'AI: Normal'}</option>
                      <option value="hard">{isPt ? 'IA: Difícil' : 'AI: Hard'}</option>
                    </select>
                  ) : (
                    <select
                      value={member.inputDevice}
                      onChange={(e) =>
                        handleUpdateParticipant(member.id, {
                          inputDevice: e.target.value as InputDevice,
                        })
                      }
                      className="w-full max-w-[165px] h-7 min-w-0 bg-[#F4F8FF] dark:bg-[#131e36] border border-[#94A3B8] dark:border-slate-600 rounded-md px-2 font-ui font-bold text-[11px] text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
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
                    className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer shrink-0 ${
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
                    className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer shrink-0 ${
                      dmSettings.participants.length > 2
                        ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FCA5A5] dark:border-red-800 text-[#DC2626] dark:text-red-400 hover:bg-[#FEE2E2]'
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
    <div className="relative w-full h-[100dvh] flex flex-col select-none overflow-hidden mb-lobby-bg text-[#0A1D3B] dark:text-slate-100">
      <LobbyIllustrationBackdrop variant={isTeamMode ? 'versus' : 'squad'} />

      {/* Top Command Header */}
      <header className="mb-header-bar w-full px-3 sm:px-6 py-2.5 [@media(max-height:500px)]:py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg border-2 border-[#0F2B5B] flex items-center justify-center shrink-0 shadow-[0_2px_0_#0F2B5B]"
            style={{ backgroundColor: modeAccentColor }}
          >
            {modeIcon}
          </div>
          <div className="min-w-0">
            <div className="text-[9px] font-ui font-black tracking-[0.14em] text-[#1668F0] dark:text-sky-400 uppercase leading-none">
              {modeTitle}
            </div>
            <h1 className="font-ui font-black text-sm sm:text-lg tracking-tight text-[#0A1D3B] dark:text-slate-100 uppercase truncate leading-tight">
              {isPt ? 'FORMAÇÃO DE ESQUADRÕES' : 'SQUAD FORMATION'}
            </h1>
          </div>
        </div>

        <MatchSetupStepper currentStep="slots" isPt={isPt} />

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          <div className="hidden sm:flex items-center gap-1.5 font-accent font-black text-xs px-2.5 py-1 rounded-md bg-[#EAF2FF] dark:bg-[#131e36] border border-[#93C5FD] dark:border-[#2c4e8a] text-[#0A1D3B] dark:text-sky-300 tabular-nums">
            <Users className="w-3.5 h-3.5 text-[#1668F0] dark:text-sky-400" />
            <span>
              {isTeamMode
                ? `${humanTeamCount} ${isPt ? 'HUM' : 'HUM'} · ${botTeamCount} BOT`
                : `${humanBattleCount} ${isPt ? 'HUM' : 'HUM'} · ${botBattleCount} BOT`}
            </span>
          </div>

          {isTeamMode && (
            <div className="flex items-center gap-1 bg-[#DCE9FF] dark:bg-[#0b1324] p-1 rounded-lg border-2 border-[#0F2B5B]/25 dark:border-[#2c4e8a]">
              <button
                type="button"
                onClick={() => handleSetConnectivity('offline')}
                className={`px-2.5 py-1 rounded-md font-ui font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
                  dmSettings.connectivity === 'offline'
                    ? 'bg-[#0A1D3B] dark:bg-[#38BDF8] text-white dark:text-[#0A1D3B]'
                    : 'text-[#475569] dark:text-slate-300'
                }`}
              >
                <WifiOff className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>LOCAL (6)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetConnectivity('online')}
                className={`px-2.5 py-1 rounded-md font-ui font-black text-[10px] sm:text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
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

      {/* Main Viewport-Fit Workspace */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 [@media(max-height:500px)]:py-1.5 flex flex-col overflow-y-auto lg:overflow-hidden">
        <div className="my-auto w-full flex flex-col min-h-0 gap-2.5">
          {/* Quick Human Roster Presets (Battle Mode) */}
          {!isTeamMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 shrink-0">
              <span className="px-2.5 py-1 rounded-md bg-white/85 dark:bg-[#091122]/85 backdrop-blur-sm border border-[#0F2B5B]/20 dark:border-sky-400/25 text-[11px] font-ui font-black uppercase tracking-wider text-[#0A1D3B] dark:text-slate-200">
                {isPt ? 'PREDEFINIÇÕES RÁPIDAS' : 'QUICK PRESETS'}
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { count: 1, pt: '1P vs 5 Bots', en: '1P vs 5 Bots' },
                  { count: 2, pt: '2P Local', en: '2P Local' },
                  { count: 3, pt: '3P Local', en: '3P Local' },
                  { count: 4, pt: '4P Local', en: '4P Local' },
                  { count: 0, pt: 'Todos Bots', en: 'All Bots' },
                ].map((preset) => {
                  const active = humanBattleCount === preset.count;
                  return (
                    <button
                      key={preset.count}
                      type="button"
                      onClick={() => applyHumanCountPreset(preset.count)}
                      className={`px-2.5 py-1 rounded-md font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap border transition-colors ${
                        active
                          ? 'bg-[#FFD014] text-[#0A1D3B] border-[#0F2B5B] shadow-[0_2px_0_#0F2B5B]'
                          : 'bg-white/90 dark:bg-[#111c33] text-[#334155] dark:text-slate-300 border-[#CBD5E1] dark:border-slate-700 hover:border-[#1668F0]'
                      }`}
                    >
                      {isPt ? preset.pt : preset.en}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isTeamMode &&
            !validation.valid &&
            !(
              isOnlineMode &&
              validation.errorCode === 'need_both_teams' &&
              dmSettings.participants.length >= 1
            ) && (
              <div className="bg-[#FEF2F2] dark:bg-red-950/60 border-2 border-[#DC2626] rounded-xl px-3.5 py-2 flex items-center gap-2 text-xs font-ui font-black text-[#B91C1C] dark:text-red-300 shrink-0">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{isPt ? validation.messagePt : validation.messageEn}</span>
              </div>
            )}

          {!isTeamMode ? (
            /* BATTLE MODE: Commercial 6-Slot Command Grid */
            <div className="mb-lobby-panel p-3 sm:p-4 [@media(max-height:480px)]:p-2.5 grid grid-cols-1 sm:grid-cols-2 [@media(orientation:landscape)]:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-3 [@media(max-height:480px)]:gap-2">
              {slots.map((slot) => {
                const isHuman = !slot.isAi;
                return (
                  <div
                    key={slot.id}
                    className={`relative overflow-hidden rounded-xl border-2 p-3 [@media(max-height:480px)]:p-2 flex flex-col justify-between gap-2.5 [@media(max-height:480px)]:gap-1.5 transition-all ${
                      isHuman
                        ? 'bg-gradient-to-b from-[#FFFBEB] to-[#FEF3C7]/65 dark:from-[#1d2a48] dark:to-[#131e36] border-[#F59E0B] dark:border-[#FACC15] shadow-[0_3px_0_rgba(217,119,6,0.35)]'
                        : 'bg-[#F8FBFF] dark:bg-[#0e172a] border-[#CBD5E1] dark:border-[#243d6e]'
                    }`}
                  >
                    {/* Top unit bar */}
                    <div
                      className={`absolute top-0 left-0 right-0 h-1 ${
                        isHuman ? 'bg-[#F59E0B]' : 'bg-[#3B82F6]/45 dark:bg-sky-500/35'
                      }`}
                    />

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-10 h-8 rounded-md border-2 border-[#0F2B5B] font-arcade text-sm flex items-center justify-center shrink-0 ${
                            isHuman
                              ? 'bg-[#FFD014] text-[#0A1D3B]'
                              : 'bg-[#E2EEFF] dark:bg-[#1a2c4e] text-[#0A1D3B] dark:text-slate-100'
                          }`}
                        >
                          P{slot.id}
                        </span>
                        <span className="font-ui font-black text-[10px] tracking-wider uppercase text-[#64748B] dark:text-slate-400">
                          {isHuman
                            ? isPt
                              ? 'JOGADOR'
                              : 'PLAYER'
                            : isPt
                            ? 'UNIDADE IA'
                            : 'AI UNIT'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleBattleSlotAi(slot.id)}
                        className={`h-8 px-3 rounded-lg font-ui font-black text-[11px] uppercase flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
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
                      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#E2ECFF]/75 dark:bg-[#080f1e] border border-[#CBD5E1] dark:border-slate-700/80">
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
                          const activeClass =
                            diff === 'easy'
                              ? 'bg-[#10B981] text-white border-[#047857]'
                              : diff === 'medium'
                              ? 'bg-[#1668F0] text-white border-[#0A2458]'
                              : 'bg-[#DC2626] text-white border-[#7F1D1D]';
                          return (
                            <button
                              key={diff}
                              type="button"
                              onClick={() => {
                                uiAudio.playSelect();
                                updateBattleSlot(slot.id, { aiDifficulty: diff });
                              }}
                              className={`py-1.5 rounded-md font-ui font-black text-[11px] cursor-pointer transition-colors border ${
                                active
                                  ? activeClass
                                  : 'bg-transparent border-transparent text-[#475569] dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-800/70'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0 bg-white dark:bg-[#0b1324] border-2 border-[#0F2B5B]/25 dark:border-slate-600 rounded-lg px-2.5 h-9">
                        <Gamepad2 className="w-4 h-4 text-[#1668F0] dark:text-sky-400 shrink-0" />
                        <select
                          value={slot.inputDevice}
                          onChange={(e) => {
                            uiAudio.playSelect();
                            updateBattleSlot(slot.id, {
                              inputDevice: e.target.value as InputDevice,
                            });
                          }}
                          className="flex-1 min-w-0 w-full bg-transparent font-ui font-black text-xs text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                        >
                          {INPUT_DEVICE_OPTIONS.map((opt) => (
                            <option
                              key={opt.value}
                              value={opt.value}
                              className="bg-white dark:bg-[#0f172a] text-[#0A1D3B] dark:text-slate-100"
                            >
                              {isPt ? opt.labelPt : opt.labelEn}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* DEATHMATCH / DEFENSE: Divided Versus Roster Panel */
            <div className="mb-lobby-panel overflow-hidden grid grid-cols-1 [@media(orientation:landscape)]:grid-cols-2 lg:grid-cols-2 divide-y-2 [@media(orientation:landscape)]:divide-y-0 [@media(orientation:landscape)]:divide-x-2 lg:divide-y-0 lg:divide-x-2 divide-[#0F2B5B]/25 dark:divide-[#23437d] max-h-full">
              {renderTeamColumn('blue', blueTeam)}
              {renderTeamColumn('red', redTeam)}
            </div>
          )}
        </div>
      </main>

      {/* External Commercial Action Bar */}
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
          {isTeamMode ? (
            <>
              <span className="text-[#2563EB] dark:text-blue-400">
                {isPt ? `AZUL ${blueTeam.length}` : `BLUE ${blueTeam.length}`}
              </span>
              <span className="opacity-45">×</span>
              <span className="text-[#DC2626] dark:text-red-400">
                {isPt ? `VERMELHO ${redTeam.length}` : `RED ${redTeam.length}`}
              </span>
              <span className="opacity-45">·</span>
              <span>{isOnlineMode ? 'ONLINE' : 'LOCAL'}</span>
            </>
          ) : (
            <span>
              {humanBattleCount} {isPt ? 'HUMANOS' : 'HUMANS'} · {botBattleCount} BOTS
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              uiAudio.playSelect();
              setShowGamepadModal(true);
            }}
            aria-label={isPt ? 'Controles' : 'Controls'}
            className="h-10 sm:h-11 px-3 sm:px-4 rounded-xl mb-btn-blue flex items-center gap-1.5 font-ui font-black text-[11px] sm:text-xs uppercase cursor-pointer whitespace-nowrap shrink-0"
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
                uiAudio.playCancel();
                return;
              }
              uiAudio.playSelect();
              onAdvanceToCharacterSelect();
            }}
            className={`h-10 sm:h-11 px-4 sm:px-6 rounded-xl flex items-center gap-2 font-ui font-black text-[11px] sm:text-sm uppercase whitespace-nowrap shrink-0 ${
              isTeamMode && !canAdvanceTeam
                ? 'opacity-45 bg-slate-300 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-2 border-slate-400 cursor-not-allowed'
                : 'mb-btn-gold cursor-pointer'
            }`}
          >
            <span className="min-[460px]:hidden">{isPt ? 'MECHAS' : 'MECHAS'}</span>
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
