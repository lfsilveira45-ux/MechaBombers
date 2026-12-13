/**
 * MechaBombers - Arena Deathmatch Setup Screen
 * Free asymmetric team selection, Offline (3v3 / 6 max) vs Online (5v5 / 10 max) caps,
 * all 10 rectangular open arenas (30x15 to 42x21), configurable duration,
 * Item Rain (Auto 20% or Custom, 1-6 drops, per-item toggles), and Mount Egg configuration.
 */

import React, { useEffect, useMemo } from 'react';
import {
  ARENAS,
  CHARACTERS,
  MOUNTS,
} from '../game/constants';
import { VALID_CHARACTER_IDS } from '../game/matchFactory';
import { CharacterId, GameSettings, InputDevice, MountType } from '../game/types';
import {
  AVAILABLE_DEATHMATCH_ARENAS,
  DEATHMATCH_ALL_MOUNTS,
  DEATHMATCH_ELIGIBLE_ITEMS,
  DEATHMATCH_RESPAWN_SECONDS,
  DEATHMATCH_SIZE_PRESETS,
  DeathmatchArenaId,
  DeathmatchConnectivity,
  DeathmatchEligibleItem,
  DeathmatchModeVariant,
  DeathmatchParticipantConfig,
  DeathmatchSettings,
  DeathmatchSizePreset,
  TeamId,
  canAddParticipantToTeam,
  canMoveParticipantToTeam,
  clampDeathmatchDuration,
  clampDropsPerRain,
  computeItemRainInterval,
  getConnectivityLimits,
  getDeathmatchArenaDefinition,
  getDeathmatchDimensions,
  validateDeathmatchRoster,
} from '../game/deathmatch';
import { appResourceManager } from '../graphics/appResourceManager';
import { sound } from '../audio/soundEngine';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Clock,
  CloudRain,
  Egg,
  Factory,
  Flame,
  Gamepad2,
  Ghost,
  Gift,
  Plus,
  Shield,
  Shuffle,
  ShieldAlert,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Swords,
  Trash2,
  Trees,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';

interface DeathmatchSetupScreenProps {
  settings: GameSettings;
  dmSettings: DeathmatchSettings;
  onUpdateDmSettings: (next: DeathmatchSettings) => void;
  onStartDeathmatch: () => void;
  onBack: () => void;
}

const ITEM_LABELS: Record<DeathmatchEligibleItem, { pt: string; en: string }> = {
  bomb_up: { pt: 'Bomba Extra (+1)', en: 'Bomb Up (+1)' },
  fire_up: { pt: 'Alcance Fogo (+1)', en: 'Fire Up (+1)' },
  speed_up: { pt: 'Patins Velocidade', en: 'Speed Up' },
  full_fire: { pt: 'Fogo Máximo', en: 'Full Fire' },
  bomb_kick: { pt: 'Chutar Bomba', en: 'Bomb Kick' },
  bomb_throw: { pt: 'Luva Arremesso', en: 'Power Glove' },
  punch: { pt: 'Luva de Soco', en: 'Boxing Punch' },
  heart: { pt: 'Coração Extra', en: 'Extra Heart' },
  pierce_bomb: { pt: 'Bomba Perfurante', en: 'Pierce Bomb' },
  rubber_bomb: { pt: 'Bomba Gelatina', en: 'Rubber Bomb' },
  vest: { pt: 'Colete Protetor', en: 'Armor Vest' },
  skull: { pt: 'Caveira (Caos)', en: 'Skull Hazard' },
};

const DURATION_PRESETS = [60, 120, 180, 300, 480, 600, 900];

const ARENA_ICONS: Record<DeathmatchArenaId, React.ReactNode> = {
  meadow: <Trees className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />,
  lava: <Flame className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />,
  factory: <Factory className="w-4 h-4 text-blue-700 dark:text-sky-400 shrink-0" />,
  desert: <Sun className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />,
  cyberpunk: <Zap className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />,
  ice_castle: <Snowflake className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />,
  space_station: <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />,
  toxic_sewer: <Skull className="w-4 h-4 text-lime-600 dark:text-lime-400 shrink-0" />,
  candy_park: <Gift className="w-4 h-4 text-pink-600 dark:text-pink-400 shrink-0" />,
  haunted_graveyard: <Ghost className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" />,
};

export const DeathmatchSetupScreen: React.FC<DeathmatchSetupScreenProps> = ({
  settings,
  dmSettings,
  onUpdateDmSettings,
  onStartDeathmatch,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const modeVariant: DeathmatchModeVariant = dmSettings.modeVariant ?? 'deathmatch';
  const isDefense = modeVariant === 'defense';
  const limits = getConnectivityLimits(dmSettings.connectivity);
  const validation = useMemo(
    () => validateDeathmatchRoster(dmSettings.participants, dmSettings.connectivity),
    [dmSettings.participants, dmSettings.connectivity]
  );

  const computedRainInterval = computeItemRainInterval(
    dmSettings.durationSec,
    dmSettings.itemRain
  );
  const selectedArena = useMemo(
    () => getDeathmatchArenaDefinition(dmSettings.arenaId),
    [dmSettings.arenaId]
  );
  useEffect(() => {
    void appResourceManager.preloadArenaAssets(selectedArena.theme);
  }, [selectedArena.theme]);

  const dims = getDeathmatchDimensions(dmSettings.sizePreset);
  const blueTeam = dmSettings.participants.filter((p) => p.team === 'blue');
  const redTeam = dmSettings.participants.filter((p) => p.team === 'red');

  const enabledItemCount = DEATHMATCH_ELIGIBLE_ITEMS.filter(
    (k) => dmSettings.itemRain.enabledItems[k]
  ).length;
  const enabledMountCount = DEATHMATCH_ALL_MOUNTS.filter(
    (m) => dmSettings.mountEggs.enabledMounts[m]
  ).length;

  const isOnlineMode = dmSettings.connectivity === 'online';
  const canStart =
    validation.valid ||
    (isOnlineMode &&
      dmSettings.participants.length >= 1 &&
      validation.errorCode === 'need_both_teams');

  const handleSetConnectivity = (connectivity: DeathmatchConnectivity) => {
    sound.playMenuSelect();
    const { maxPerTeam, maxTotal } = getConnectivityLimits(connectivity);
    // Keep as many participants as fit without auto-balancing teams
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

  const formatDurationLabel = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s === 0 ? `${m} min` : `${m}m ${s}s`;
  };

  const renderTeamColumn = (team: TeamId, members: DeathmatchParticipantConfig[]) => {
    const isBlue = team === 'blue';
    const canAdd = canAddParticipantToTeam(
      dmSettings.participants,
      team,
      dmSettings.connectivity
    );

    return (
      <div
        className={`rounded-2xl border-2 p-3 sm:p-4 space-y-3 ${
          isBlue
            ? 'bg-[#EFF6FF]/90 dark:bg-[#0f1d3a] border-[#2563EB] dark:border-[#3b82f6]'
            : 'bg-[#FEF2F2]/90 dark:bg-[#2a1219] border-[#DC2626] dark:border-[#ef4444]'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/10 dark:border-white/10">
          <div className="flex items-center gap-2">
            <span
              className={`w-3 h-3 rounded-sm ${
                isBlue ? 'bg-[#2563EB]' : 'bg-[#DC2626]'
              }`}
            />
            <h3
              className={`font-ui font-black text-sm uppercase ${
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
            </h3>
            <span className="font-accent font-bold text-xs px-2 py-0.5 rounded bg-white/80 dark:bg-black/30 text-[#0A1D3B] dark:text-slate-200 tabular-nums">
              {members.length}/{limits.maxPerTeam}
            </span>
          </div>

          <button
            type="button"
            disabled={!canAdd}
            onClick={() => handleAddParticipant(team)}
            className={`px-3 py-1.5 rounded-xl font-ui font-black text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer transition-opacity ${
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

        <div className="space-y-2.5">
          {members.length === 0 && (
            <div className="py-5 text-center text-xs font-ui font-bold text-[#64748B] dark:text-slate-400 border border-dashed border-black/20 dark:border-white/20 rounded-xl">
              {isPt
                ? 'Adicione ao menos 1 lutador nesta equipe'
                : 'Add at least 1 fighter to this team'}
            </div>
          )}

          {members.map((member) => {
            const charDef = CHARACTERS[member.character];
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
                className="bg-white dark:bg-[#0b1324] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-xl p-2.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-[#0A1D3B] shrink-0"
                      style={{ backgroundColor: charDef.suitColor }}
                    />
                    <span className="font-ui font-black text-xs text-[#0A1D3B] dark:text-slate-100">
                      #{member.id} · {member.isAi ? 'CPU' : isPt ? 'HUMANO' : 'HUMAN'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playMenuSelect();
                        handleUpdateParticipant(member.id, {
                          isAi: !member.isAi,
                          inputDevice: !member.isAi ? 'cpu' : 'keyboard_1',
                        });
                      }}
                      className={`px-2 py-1 rounded-lg font-ui font-black text-[10px] uppercase border cursor-pointer whitespace-nowrap ${
                        member.isAi
                          ? 'bg-[#EAF2FF] dark:bg-[#172542] text-[#1E3A8A] dark:text-sky-200 border-[#93C5FD] dark:border-[#2c4e8a]'
                          : 'bg-[#FEF08A] text-[#0A1D3B] border-[#0F2B5B]'
                      }`}
                    >
                      {member.isAi ? 'CPU' : isPt ? 'JOGADOR' : 'PLAYER'}
                    </button>

                    <button
                      type="button"
                      disabled={!canMove}
                      onClick={() => handleMoveParticipant(member.id, otherTeam)}
                      title={
                        isBlue
                          ? isPt
                            ? 'Mover para Equipe Vermelha'
                            : 'Move to Team Red'
                          : isPt
                          ? 'Mover para Equipe Azul'
                          : 'Move to Team Blue'
                      }
                      className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                        canMove
                          ? 'bg-[#F8FBFF] dark:bg-[#172542] border-[#93C5FD] dark:border-[#2c4e8a] text-[#0A1D3B] dark:text-sky-200 hover:border-[#1668F0]'
                          : 'opacity-35 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={dmSettings.participants.length <= 2}
                      onClick={() => handleRemoveParticipant(member.id)}
                      title={isPt ? 'Remover participante' : 'Remove participant'}
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        dmSettings.participants.length > 2
                          ? 'bg-[#FEF2F2] dark:bg-red-950/40 border-[#FCA5A5] dark:border-red-800 text-[#DC2626] dark:text-red-400'
                          : 'opacity-35 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Character + Difficulty/Device selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <select
                      value={member.isRandom ? 'random' : member.character}
                      onChange={(e) => {
                        sound.playMenuHover();
                        if (e.target.value === 'random') {
                          handleUpdateParticipant(member.id, { isRandom: true });
                        } else {
                          handleUpdateParticipant(member.id, {
                            isRandom: false,
                            character: e.target.value as CharacterId,
                          });
                        }
                      }}
                      className="flex-1 bg-[#F8FBFF] dark:bg-[#131e36] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-lg px-2 py-1.5 font-ui font-bold text-xs text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="random">
                        {isPt ? '🎲 Aleatório' : '🎲 Random'}
                      </option>
                      {VALID_CHARACTER_IDS.map((cid) => (
                        <option key={cid} value={cid}>
                          {CHARACTERS[cid].name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playMenuHover();
                        const pick =
                          VALID_CHARACTER_IDS[
                            Math.floor(Math.random() * VALID_CHARACTER_IDS.length)
                          ];
                        handleUpdateParticipant(member.id, {
                          isRandom: false,
                          character: pick,
                        });
                      }}
                      className="p-1.5 rounded-lg bg-[#EAF2FF] dark:bg-[#172542] border border-[#93C5FD] dark:border-[#2c4e8a] text-[#1668F0] dark:text-sky-300 cursor-pointer"
                      title={isPt ? 'Sortear personagem' : 'Randomize character'}
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {member.isAi ? (
                    <select
                      value={member.aiDifficulty}
                      onChange={(e) =>
                        handleUpdateParticipant(member.id, {
                          aiDifficulty: e.target.value as 'easy' | 'medium' | 'hard',
                        })
                      }
                      className="bg-[#F8FBFF] dark:bg-[#131e36] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-lg px-2 py-1.5 font-ui font-bold text-xs text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                    >
                      <option value="easy">{isPt ? 'IA: Fácil' : 'AI: Easy'}</option>
                      <option value="medium">{isPt ? 'IA: Normal' : 'AI: Medium'}</option>
                      <option value="hard">{isPt ? 'IA: Difícil' : 'AI: Hard'}</option>
                    </select>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Gamepad2 className="w-4 h-4 text-[#1668F0] dark:text-sky-400 shrink-0" />
                      <select
                        value={member.inputDevice}
                        onChange={(e) =>
                          handleUpdateParticipant(member.id, {
                            inputDevice: e.target.value as InputDevice,
                          })
                        }
                        className="flex-1 bg-[#F8FBFF] dark:bg-[#131e36] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-lg px-2 py-1.5 font-ui font-bold text-xs text-[#0A1D3B] dark:text-slate-100 outline-none cursor-pointer"
                      >
                        <option value="keyboard_1">
                          {isPt ? 'Teclado 1 (WASD)' : 'Keyboard 1 (WASD)'}
                        </option>
                        <option value="keyboard_2">
                          {isPt ? 'Teclado 2 (Setas)' : 'Keyboard 2 (Arrows)'}
                        </option>
                        <option value="gamepad_0">Gamepad 1</option>
                        <option value="gamepad_1">Gamepad 2</option>
                        <option value="gamepad_2">Gamepad 3</option>
                        <option value="gamepad_3">Gamepad 4</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="w-full h-[100dvh] flex flex-col bg-[#EAF2FF] dark:bg-[#081020] text-[#0A1D3B] dark:text-slate-100 select-none overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 bg-gradient-to-b from-white to-[#DCE9FF] dark:from-[#16223b] dark:to-[#0c1426] border-b-2 border-[#0F2B5B] dark:border-[#254885] px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-back-button="true"
            onClick={() => {
              sound.playMenuCancel();
              onBack();
            }}
            className="px-3 py-2 mb-btn-ice font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
          </button>

          <div>
            <h1 className="font-ui font-black text-base sm:text-xl uppercase tracking-tight text-[#0A1D3B] dark:text-white flex items-center gap-2">
              {isDefense ? (
                <Shield className="w-5 h-5 text-[#FACC15]" />
              ) : (
                <Swords className="w-5 h-5 text-[#F59E0B]" />
              )}
              <span>{isDefense ? (isPt ? 'MODO DEFENSIVO' : 'DEFENSIVE MODE') : 'ARENA DEATHMATCH'}</span>
            </h1>
            <p className="text-[11px] font-ui font-semibold text-[#475569] dark:text-slate-400">
              {isDefense
                ? isPt
                  ? 'Duas torres de 500 HP · Escudos abrem por 20s a cada 1 min · Fogo amigo desativado'
                  : 'Two 500 HP towers · Shields open 20s every 1 min · Friendly fire disabled'
                : isPt
                ? 'Combate em equipes assimétricas · Campo aberto 360° · Respawn em 5s'
                : 'Asymmetric team combat · Open 360° arena · Fixed 5s respawn'}
            </p>
          </div>
        </div>

        {/* Mode Variant + Connectivity Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-[#DCE9FF] dark:bg-[#0b1324] p-1 rounded-xl border-2 border-[#93C5FD] dark:border-[#2c4e8a]">
            <button
              type="button"
              onClick={() => {
                sound.playMenuSelect();
                onUpdateDmSettings({ ...dmSettings, modeVariant: 'deathmatch' });
              }}
              className={`px-3 py-1.5 rounded-lg font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                !isDefense
                  ? 'bg-[#DC2626] text-white'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>DEATHMATCH</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playMenuSelect();
                onUpdateDmSettings({ ...dmSettings, modeVariant: 'defense' });
              }}
              className={`px-3 py-1.5 rounded-lg font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isDefense
                  ? 'bg-[#0891B2] text-[#FEF08A]'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{isPt ? 'DEFENSIVO' : 'DEFENSE'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-[#DCE9FF] dark:bg-[#0b1324] p-1 rounded-xl border-2 border-[#93C5FD] dark:border-[#2c4e8a]">
            <button
              type="button"
              onClick={() => handleSetConnectivity('offline')}
              className={`px-3 py-1.5 rounded-lg font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                dmSettings.connectivity === 'offline'
                  ? 'bg-[#0A1D3B] dark:bg-[#38BDF8] text-white dark:text-[#0A1D3B]'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>{isPt ? 'OFFLINE (3v3 · 6 máx)' : 'OFFLINE (3v3 · 6 max)'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetConnectivity('online')}
              className={`px-3 py-1.5 rounded-lg font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                dmSettings.connectivity === 'online'
                  ? 'bg-[#1668F0] text-white'
                  : 'text-[#475569] dark:text-slate-300'
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>{isPt ? 'ONLINE (5v5 · 10 máx)' : 'ONLINE (5v5 · 10 max)'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Configuration Body */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-5 max-w-6xl w-full mx-auto">
        {/* Rule Notice & Validation Banner */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-xl p-3 flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#1668F0] dark:text-sky-400 shrink-0" />
            <div>
              <div className="font-ui font-black uppercase">
                {isPt ? 'Escolha Livre de Equipes' : 'Free Asymmetric Teams'}
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400 tabular-nums">
                {isPt
                  ? `Participantes: ${validation.totalCount}/${limits.maxTotal} (sem balanceamento forçado)`
                  : `Fighters: ${validation.totalCount}/${limits.maxTotal} (no forced auto-balance)`}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-xl p-3 flex items-center gap-2.5">
            {isDefense ? (
              <Shield className="w-5 h-5 text-[#0891B2] dark:text-sky-400 shrink-0" />
            ) : (
              <Flame className="w-5 h-5 text-[#DC2626] dark:text-red-400 shrink-0" />
            )}
            <div>
              {isDefense ? (
                <>
                  <div className="font-ui font-black uppercase">
                    {isPt ? 'Torres 500 HP · Sem Fogo Amigo' : '500 HP Towers · No Friendly Fire'}
                  </div>
                  <div className="text-[11px] text-[#475569] dark:text-slate-400">
                    {isPt
                      ? 'Cara/Coroa inicial · Escudo alterna a cada 60s (20s aberto com relógio congelado)'
                      : 'Opening coin toss · Shields alternate every 60s (20s open, clock frozen)'}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-ui font-black uppercase">
                    {isPt ? 'Fogo Amigo Sempre Ativo' : 'Friendly Fire Always ON'}
                  </div>
                  <div className="text-[11px] text-[#475569] dark:text-slate-400">
                    {isPt
                      ? 'Abater aliado ou a si mesmo dá 0 pontos'
                      : 'Friendly kills & self-kills award 0 points'}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-xl p-3 flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#F59E0B] shrink-0" />
            <div>
              <div className="font-ui font-black uppercase tabular-nums">
                {isPt
                  ? `Respawn Fixo: ${DEATHMATCH_RESPAWN_SECONDS}s`
                  : `Fixed Respawn: ${DEATHMATCH_RESPAWN_SECONDS}s`}
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400">
                {isPt
                  ? 'Renasce com escudo temporário seguro'
                  : 'Respawns with temporary protection shield'}
              </div>
            </div>
          </div>
        </div>

        {!validation.valid &&
          !(isOnlineMode && validation.errorCode === 'need_both_teams' && dmSettings.participants.length >= 1) && (
            <div className="bg-[#FEF2F2] dark:bg-red-950/50 border-2 border-[#DC2626] rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs font-ui font-black text-[#B91C1C] dark:text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{isPt ? validation.messagePt : validation.messageEn}</span>
            </div>
          )}

        {isOnlineMode && (
          <div className="bg-[#EFF6FF] dark:bg-sky-950/40 border-2 border-[#38BDF8] rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs font-ui font-bold text-[#0369A1] dark:text-sky-300">
            <Wifi className="w-4 h-4 shrink-0" />
            <span>
              {isPt
                ? 'Modo Online: clicar em iniciar abrirá uma sala de espera pública onde jogadores reais poderão entrar.'
                : 'Online Mode: clicking launch opens a public waiting room where real players can join.'}
            </span>
          </div>
        )}

        {/* Section 1: Team Rosters */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {renderTeamColumn('blue', blueTeam)}
          {renderTeamColumn('red', redTeam)}
        </section>

        {/* Section 2: Arena & Match Duration */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Arena Selection (All 10 Open Deathmatch Arenas) */}
          <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-ui font-black text-sm uppercase">
                {isPt ? 'Arena & Dimensões' : 'Arena & Dimensions'}
              </h3>
              <span className="font-accent font-bold text-xs text-[#1668F0] dark:text-sky-400 tabular-nums">
                {dims.cols} × {dims.rows} ({dims.cols * dims.rows} m²)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {AVAILABLE_DEATHMATCH_ARENAS.map((arena) => {
                const isSelected = selectedArena.id === arena.id;
                return (
                  <button
                    key={arena.id}
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        arenaId: arena.id,
                      });
                    }}
                    className={`p-2 rounded-xl border-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-[#EEF5FF] dark:bg-[#172848] border-[#1668F0] dark:border-sky-400 ring-2 ring-[#1668F0]/25'
                        : 'bg-[#F8FBFF] dark:bg-[#172542]/70 border-[#CBD5E1] dark:border-slate-700 hover:border-[#60A5FA]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-6 h-6 rounded-lg border border-black/20 dark:border-white/15 flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${ARENAS[arena.theme].groundColor}33` }}
                      >
                        {ARENA_ICONS[arena.id]}
                      </span>
                      <span
                        className={`font-ui font-black text-xs truncate ${
                          isSelected
                            ? 'text-[#0A369D] dark:text-sky-300'
                            : 'text-[#0A1D3B] dark:text-slate-200'
                        }`}
                      >
                        {isPt ? arena.namePt : arena.nameEn}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="w-3.5 h-3.5 rounded border border-black/25 dark:border-white/25"
                        style={{ backgroundColor: ARENAS[arena.theme].groundColor }}
                      />
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#1668F0] dark:text-sky-400" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="p-2.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/35 border border-[#22C55E]/70 dark:border-emerald-700 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-ui font-black text-xs text-[#065F46] dark:text-emerald-300 truncate">
                  {isPt ? selectedArena.namePt : selectedArena.nameEn}
                </div>
                <div className="text-[11px] text-[#047857] dark:text-emerald-400/90 mt-0.5">
                  {isPt ? selectedArena.subtitlePt : selectedArena.subtitleEn}
                </div>
              </div>
              <span className="font-accent font-black text-[10px] uppercase px-2 py-1 rounded-lg bg-white/80 dark:bg-emerald-900/60 text-[#065F46] dark:text-emerald-200 border border-[#22C55E]/50 shrink-0">
                {isPt ? 'Arena Aberta' : 'Open Arena'}
              </span>
            </div>

            <div>
              <div className="text-[11px] font-ui font-bold text-[#475569] dark:text-slate-400 mb-1.5 uppercase">
                {isPt ? 'Tamanho Retangular da Arena Aberta' : 'Open Rectangular Arena Size'}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {DEATHMATCH_SIZE_PRESETS.map((preset: DeathmatchSizePreset) => {
                  const pDims = getDeathmatchDimensions(preset);
                  const active = dmSettings.sizePreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        sound.playMenuSelect();
                        onUpdateDmSettings({ ...dmSettings, sizePreset: preset });
                      }}
                      className={`py-2 px-2 rounded-xl font-accent font-black text-xs cursor-pointer tabular-nums ${
                        active
                          ? 'mb-btn-gold'
                          : 'bg-[#F8FBFF] dark:bg-[#172542] border-2 border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200'
                      }`}
                    >
                      {pDims.cols}×{pDims.rows}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Match Duration (Classic Deathmatch) or Endless Tower Rule (Defense Mode) */}
          <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-2xl p-4 space-y-3">
            {isDefense ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-ui font-black text-sm uppercase flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                    <span>{isPt ? 'Condição de Vitória' : 'Victory Condition'}</span>
                  </h3>
                  <span className="font-accent font-black text-xs text-[#0284C7] dark:text-sky-400 uppercase">
                    {isPt ? 'SEM RELÓGIO' : 'NO TIMER'}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700 text-xs font-ui font-bold text-[#334155] dark:text-slate-200 leading-relaxed space-y-1">
                  <p>
                    {isPt
                      ? 'O Modo Defensivo não possui limite de tempo: a partida continua até que o cristal de uma das torres (500 HP) seja destruído.'
                      : 'Defensive Mode has no time limit: the match continues until one team’s crystal tower (500 HP) is destroyed.'}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    {isPt
                      ? 'Os escudos alternam a cada 60s e ficam vulneráveis por 20s.'
                      : 'Tower shields alternate every 60s and remain vulnerable for 20s.'}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-ui font-black text-sm uppercase flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#F59E0B]" />
                    <span>{isPt ? 'Duração da Partida' : 'Match Duration'}</span>
                  </h3>
                  <span className="font-accent font-black text-base text-[#B45309] dark:text-amber-400 tabular-nums">
                    {formatDurationLabel(dmSettings.durationSec)}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {DURATION_PRESETS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        sound.playMenuSelect();
                        onUpdateDmSettings({
                          ...dmSettings,
                          durationSec: clampDeathmatchDuration(sec),
                        });
                      }}
                      className={`px-3 py-1.5 rounded-xl font-accent font-bold text-xs cursor-pointer tabular-nums ${
                        dmSettings.durationSec === sec
                          ? 'mb-btn-gold'
                          : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200'
                      }`}
                    >
                      {formatDurationLabel(sec)}
                    </button>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700 space-y-1.5">
                  <div className="flex justify-between text-[11px] font-ui font-bold text-[#475569] dark:text-slate-300">
                    <span>{isPt ? 'Ajuste Fino (1 min — 15 min)' : 'Fine Tune (1 min — 15 min)'}</span>
                    <span className="tabular-nums">{dmSettings.durationSec}s</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={900}
                    step={30}
                    value={dmSettings.durationSec}
                    onChange={(e) =>
                      onUpdateDmSettings({
                        ...dmSettings,
                        durationSec: clampDeathmatchDuration(Number(e.target.value)),
                      })
                    }
                    className="w-full accent-[#F59E0B] cursor-pointer"
                  />
                </div>
              </>
            )}
          </div>
        </section>

        {/* Section 3: Item Rain & Mount Eggs */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Item Rain */}
          <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-ui font-black text-sm uppercase flex items-center gap-2">
                <CloudRain className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                <span>{isPt ? 'Chuva de Itens' : 'Item Rain'}</span>
              </h3>
              <span className="font-accent font-bold text-xs text-[#0284C7] dark:text-sky-400 tabular-nums">
                {isPt
                  ? `A cada ${computedRainInterval}s · ${dmSettings.itemRain.dropsPerRain} itens`
                  : `Every ${computedRainInterval}s · ${dmSettings.itemRain.dropsPerRain} items`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playMenuSelect();
                  onUpdateDmSettings({
                    ...dmSettings,
                    itemRain: { ...dmSettings.itemRain, mode: 'auto' },
                  });
                }}
                className={`py-2 px-3 rounded-xl font-ui font-black text-xs cursor-pointer ${
                  dmSettings.itemRain.mode === 'auto'
                    ? 'mb-btn-blue'
                    : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
                }`}
              >
                {isPt ? 'Automático (20%)' : 'Auto (20%)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playMenuSelect();
                  onUpdateDmSettings({
                    ...dmSettings,
                    itemRain: { ...dmSettings.itemRain, mode: 'custom' },
                  });
                }}
                className={`py-2 px-3 rounded-xl font-ui font-black text-xs cursor-pointer ${
                  dmSettings.itemRain.mode === 'custom'
                    ? 'mb-btn-blue'
                    : 'bg-[#F8FBFF] dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
                }`}
              >
                {isPt ? 'Intervalo Custom' : 'Custom Interval'}
              </button>
            </div>

            {dmSettings.itemRain.mode === 'custom' && (
              <div className="p-2.5 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700">
                <div className="flex justify-between text-[11px] font-ui font-bold mb-1">
                  <span>{isPt ? 'Intervalo entre chuvas:' : 'Interval between rains:'}</span>
                  <span className="tabular-nums">{dmSettings.itemRain.customIntervalSec}s</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={180}
                  step={5}
                  value={dmSettings.itemRain.customIntervalSec}
                  onChange={(e) =>
                    onUpdateDmSettings({
                      ...dmSettings,
                      itemRain: {
                        ...dmSettings.itemRain,
                        customIntervalSec: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[#1668F0] cursor-pointer"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700">
              <span className="text-xs font-ui font-bold">
                {isPt ? 'Itens por Chuva (1-6):' : 'Drops per Rain (1-6):'}
              </span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateDmSettings({
                        ...dmSettings,
                        itemRain: {
                          ...dmSettings.itemRain,
                          dropsPerRain: clampDropsPerRain(n),
                        },
                      });
                    }}
                    className={`w-7 h-7 rounded-lg font-accent font-black text-xs cursor-pointer tabular-nums ${
                      dmSettings.itemRain.dropsPerRain === n
                        ? 'mb-btn-gold'
                        : 'bg-white dark:bg-[#172542] border border-[#CBD5E1] dark:border-slate-700'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-ui font-bold text-[#475569] dark:text-slate-400">
                <span>
                  {isPt
                    ? `Itens Habilitados (${enabledItemCount}/${DEATHMATCH_ELIGIBLE_ITEMS.length})`
                    : `Enabled Items (${enabledItemCount}/${DEATHMATCH_ELIGIBLE_ITEMS.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const enableAll = enabledItemCount < DEATHMATCH_ELIGIBLE_ITEMS.length;
                    const updated = { ...dmSettings.itemRain.enabledItems };
                    for (const k of DEATHMATCH_ELIGIBLE_ITEMS) {
                      updated[k] = enableAll;
                    }
                    onUpdateDmSettings({
                      ...dmSettings,
                      itemRain: { ...dmSettings.itemRain, enabledItems: updated },
                    });
                  }}
                  className="text-[#1668F0] dark:text-sky-400 underline cursor-pointer"
                >
                  {enabledItemCount < DEATHMATCH_ELIGIBLE_ITEMS.length
                    ? isPt
                      ? 'Marcar Todos'
                      : 'Select All'
                    : isPt
                    ? 'Desmarcar Todos'
                    : 'Clear All'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
                {DEATHMATCH_ELIGIBLE_ITEMS.map((itemKey) => {
                  const checked = Boolean(dmSettings.itemRain.enabledItems[itemKey]);
                  return (
                    <label
                      key={itemKey}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border cursor-pointer font-ui font-bold ${
                        checked
                          ? 'bg-[#EFF6FF] dark:bg-[#172542] border-[#93C5FD] dark:border-[#2c4e8a]'
                          : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          onUpdateDmSettings({
                            ...dmSettings,
                            itemRain: {
                              ...dmSettings.itemRain,
                              enabledItems: {
                                ...dmSettings.itemRain.enabledItems,
                                [itemKey]: e.target.checked,
                              },
                            },
                          })
                        }
                        className="accent-[#1668F0] cursor-pointer shrink-0"
                      />
                      <span className="truncate">
                        {isPt ? ITEM_LABELS[itemKey].pt : ITEM_LABELS[itemKey].en}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Mount Eggs */}
          <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-ui font-black text-sm uppercase flex items-center gap-2">
                <Egg className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
                <span>{isPt ? 'Ovos de Montáveis' : 'Mount Eggs'}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  sound.playMenuSelect();
                  onUpdateDmSettings({
                    ...dmSettings,
                    mountEggs: {
                      ...dmSettings.mountEggs,
                      enabled: !dmSettings.mountEggs.enabled,
                    },
                  });
                }}
                className={`px-3 py-1 rounded-lg font-ui font-black text-xs cursor-pointer ${
                  dmSettings.mountEggs.enabled ? 'mb-btn-gold' : 'mb-btn-ice opacity-75'
                }`}
              >
                {dmSettings.mountEggs.enabled
                  ? isPt
                    ? 'ATIVADO'
                    : 'ENABLED'
                  : isPt
                  ? 'DESATIVADO'
                  : 'DISABLED'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700">
                <div className="flex justify-between text-[11px] font-ui font-bold mb-1">
                  <span>{isPt ? 'Frequência de Ovos:' : 'Egg Interval:'}</span>
                  <span className="tabular-nums">{dmSettings.mountEggs.intervalSec}s</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={120}
                  step={5}
                  disabled={!dmSettings.mountEggs.enabled}
                  value={dmSettings.mountEggs.intervalSec}
                  onChange={(e) =>
                    onUpdateDmSettings({
                      ...dmSettings,
                      mountEggs: {
                        ...dmSettings.mountEggs,
                        intervalSec: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[#16A34A] cursor-pointer"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700">
                <div className="flex justify-between text-[11px] font-ui font-bold mb-1">
                  <span>{isPt ? 'Máx. Ovos na Arena:' : 'Max Active Eggs:'}</span>
                  <span className="tabular-nums">{dmSettings.mountEggs.maxActiveEggs}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  disabled={!dmSettings.mountEggs.enabled}
                  value={dmSettings.mountEggs.maxActiveEggs}
                  onChange={(e) =>
                    onUpdateDmSettings({
                      ...dmSettings,
                      mountEggs: {
                        ...dmSettings.mountEggs,
                        maxActiveEggs: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full accent-[#16A34A] cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-ui font-bold text-[#475569] dark:text-slate-400">
                {isPt
                  ? `Montáveis Permitidos (${enabledMountCount}/${DEATHMATCH_ALL_MOUNTS.length})`
                  : `Allowed Mounts (${enabledMountCount}/${DEATHMATCH_ALL_MOUNTS.length})`}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                {DEATHMATCH_ALL_MOUNTS.map((mountId: MountType) => {
                  const checked = Boolean(dmSettings.mountEggs.enabledMounts[mountId]);
                  const def = MOUNTS[mountId];
                  return (
                    <label
                      key={mountId}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer font-ui font-bold ${
                        checked && dmSettings.mountEggs.enabled
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/35 border-[#86EFAC] dark:border-emerald-700'
                          : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!dmSettings.mountEggs.enabled}
                        checked={checked}
                        onChange={(e) =>
                          onUpdateDmSettings({
                            ...dmSettings,
                            mountEggs: {
                              ...dmSettings.mountEggs,
                              enabledMounts: {
                                ...dmSettings.mountEggs.enabledMounts,
                                [mountId]: e.target.checked,
                              },
                            },
                          })
                        }
                        className="accent-[#16A34A] cursor-pointer shrink-0"
                      />
                      <span className="truncate">{isPt ? def.namePt : def.nameEn}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Item Retention on Death & Explosion Destruction Configuration */}
        <section className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-2xl p-4 divide-y divide-[#CBD5E1] dark:divide-slate-700/80 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-ui font-black text-xs uppercase">
                {isPt ? 'Perder Itens ao Morrer' : 'Lose Items on Death'}
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400">
                {isPt
                  ? 'Se ativado, itens acumulados são perdidos ao morrer. Se desativado, o personagem mantém seus power-ups.'
                  : 'If enabled, collected items are lost upon death. If disabled, character keeps power-ups.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playMenuSelect();
                onUpdateDmSettings({
                  ...dmSettings,
                  loseItemsOnDeath: !dmSettings.loseItemsOnDeath,
                });
              }}
              className={`px-4 py-2 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                dmSettings.loseItemsOnDeath ? 'mb-btn-red' : 'mb-btn-blue'
              }`}
            >
              {dmSettings.loseItemsOnDeath
                ? isPt ? 'PERDER ITENS (PADRÃO)' : 'LOSE ITEMS (DEFAULT)'
                : isPt ? 'MANTER ITENS AO MORRER' : 'KEEP ITEMS ON DEATH'}
            </button>
          </div>

          <div className="pt-3 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="font-ui font-black text-xs uppercase">
                {isPt ? 'Bombas Destroem Itens e Ovos' : 'Bombs Destroy Items & Eggs'}
              </div>
              <div className="text-[11px] text-[#475569] dark:text-slate-400">
                {isPt
                  ? 'Se ativado, explosões de bombas destroem itens e ovos na arena. Se desativado, eles sobrevivem às explosões.'
                  : 'If enabled, bomb explosions destroy exposed items and mount eggs. If disabled, items and eggs survive blasts.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playMenuSelect();
                onUpdateDmSettings({
                  ...dmSettings,
                  bombsDestroyItems: dmSettings.bombsDestroyItems === false,
                });
              }}
              className={`px-4 py-2 rounded-xl font-ui font-black text-xs cursor-pointer whitespace-nowrap ${
                dmSettings.bombsDestroyItems !== false ? 'mb-btn-red' : 'mb-btn-blue'
              }`}
            >
              {dmSettings.bombsDestroyItems !== false
                ? isPt ? 'ATIVADO (PADRÃO)' : 'ENABLED (DEFAULT)'
                : isPt ? 'DESATIVADO' : 'DISABLED'}
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Launch Bar */}
      <footer className="shrink-0 bg-gradient-to-t from-white to-[#DCE9FF] dark:from-[#0c1426] dark:to-[#131e36] border-t-2 border-[#0F2B5B] dark:border-[#254885] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-ui font-bold text-[#475569] dark:text-slate-300 tabular-nums">
          {isDefense
            ? isPt
              ? `Azul ${blueTeam.length} × ${redTeam.length} Vermelho · ${dims.cols}×${dims.rows} · Até destruir a torre`
              : `Blue ${blueTeam.length} × ${redTeam.length} Red · ${dims.cols}×${dims.rows} · Until tower falls`
            : isPt
            ? `Azul ${blueTeam.length} × ${redTeam.length} Vermelho · ${dims.cols}×${dims.rows} · ${formatDurationLabel(dmSettings.durationSec)}`
            : `Blue ${blueTeam.length} × ${redTeam.length} Red · ${dims.cols}×${dims.rows} · ${formatDurationLabel(dmSettings.durationSec)}`}
        </div>

        <button
          type="button"
          data-autofocus="true"
          disabled={!canStart}
          onClick={() => {
            if (!canStart) {
              sound.playMenuCancel();
              return;
            }
            sound.playTitleStart();
            onStartDeathmatch();
          }}
          className={`px-7 py-3 rounded-xl font-ui font-black text-sm uppercase flex items-center gap-2 whitespace-nowrap ${
            canStart
              ? 'mb-btn-gold cursor-pointer'
              : 'opacity-45 bg-slate-300 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-2 border-slate-400 cursor-not-allowed'
          }`}
        >
          {isOnlineMode ? (
            <Wifi className="w-4 h-4" />
          ) : isDefense ? (
            <Shield className="w-4 h-4" />
          ) : (
            <Swords className="w-4 h-4" />
          )}
          <span>
            {isOnlineMode
              ? isDefense
                ? isPt
                  ? 'ABRIR SALA ONLINE (DEFENSIVO)'
                  : 'OPEN ONLINE ROOM (DEFENSE)'
                : isPt
                ? 'ABRIR SALA ONLINE (DEATHMATCH)'
                : 'OPEN ONLINE ROOM (DEATHMATCH)'
              : isDefense
              ? isPt
                ? 'INICIAR MODO DEFENSIVO'
                : 'START DEFENSIVE MODE'
              : isPt
              ? 'INICIAR ARENA DEATHMATCH'
              : 'START ARENA DEATHMATCH'}
          </span>
        </button>
      </footer>
    </div>
  );
};
