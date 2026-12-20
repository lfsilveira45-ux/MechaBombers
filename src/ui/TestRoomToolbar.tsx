import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  LogOut,
  Zap,
  User,
  Package,
  RefreshCw,
  Bot,
  Plus,
  Minus,
  Swords,
  Shield,
  Trash2,
} from 'lucide-react';
import { CharacterId, MountType, PowerUpType, PlayerStats } from '../game/types';
import { BASE_SPEED, CHARACTERS, MAX_SPEED, MOUNTS, SPEED_STEP } from '../game/constants';
import { GameState, collectItem } from '../game/logic';
import {
  MAX_TEST_BOTS,
  addTestRoomBot,
  removeTestRoomBot,
} from '../game/matchFactory';
import { MOUNT_TYPES } from '../game/engine/types';
import { uiAudio } from '../audio/gameAudioBridge';
import { gameAudioEvents } from '../game/events/gameAudioEvents';

interface TestRoomToolbarProps {
  gameState: GameState;
  hudPlayer: PlayerStats;
  isPt: boolean;
  onSyncHud: () => void;
  onResetRoom: () => void;
  onExitTestRoom: () => void;
}

type TestTab = 'characters' | 'mounts' | 'items' | 'bots';

interface TestItemDef {
  type: PowerUpType;
  labelPt: string;
  labelEn: string;
  badge: string;
  isActive?: (p: PlayerStats) => boolean;
}

const TEST_ITEMS: TestItemDef[] = [
  { type: 'bomb_up', labelPt: '+1 Bomba', labelEn: '+1 Bomb', badge: '💣' },
  { type: 'fire_up', labelPt: '+1 Fogo', labelEn: '+1 Fire', badge: '🔥' },
  { type: 'speed_up', labelPt: '+Velocidade', labelEn: '+Speed', badge: '⚡' },
  { type: 'full_fire', labelPt: 'Fogo Máx (15)', labelEn: 'Full Fire (15)', badge: '💥' },
  { type: 'bomb_kick', labelPt: 'Chute', labelEn: 'Kick', badge: '👟', isActive: (p) => p.hasKick },
  { type: 'bomb_throw', labelPt: 'Luva Branca', labelEn: 'Glove', badge: '🧤', isActive: (p) => p.hasThrow },
  { type: 'punch', labelPt: 'Luva Boxe', labelEn: 'Punch', badge: '🥊', isActive: (p) => p.hasPunch },
  { type: 'pierce_bomb', labelPt: 'Espinhos', labelEn: 'Pierce', badge: '⚙️', isActive: (p) => p.hasPierce },
  { type: 'rubber_bomb', labelPt: 'Gelatina', labelEn: 'Rubber', badge: '🫧', isActive: (p) => p.hasRubber },
  { type: 'remote_bomb', labelPt: 'Remota', labelEn: 'Remote', badge: '📡', isActive: (p) => p.hasRemote },
  { type: 'heart', labelPt: 'Coração', labelEn: 'Heart', badge: '❤️', isActive: (p) => p.hasHeart },
  { type: 'vest', labelPt: 'Colete (10s)', labelEn: 'Vest (10s)', badge: '🛡️', isActive: (p) => p.isInvulnerable },
  { type: 'skull', labelPt: 'Caveira', labelEn: 'Skull', badge: '💀', isActive: (p) => p.curseEffect !== 'none' },
];

const BOT_GEAR_TOGGLES: Array<{
  key: 'hasKick' | 'hasThrow' | 'hasPunch' | 'hasPierce' | 'hasRubber' | 'hasRemote' | 'hasHeart' | 'isInvulnerable';
  badge: string;
  labelPt: string;
  labelEn: string;
}> = [
  { key: 'hasKick', badge: '👟', labelPt: 'Chute', labelEn: 'Kick' },
  { key: 'hasThrow', badge: '🧤', labelPt: 'Luva', labelEn: 'Glove' },
  { key: 'hasPunch', badge: '🥊', labelPt: 'Soco', labelEn: 'Punch' },
  { key: 'hasPierce', badge: '⚙️', labelPt: 'Espinhos', labelEn: 'Pierce' },
  { key: 'hasRubber', badge: '🫧', labelPt: 'Gelatina', labelEn: 'Rubber' },
  { key: 'hasRemote', badge: '📡', labelPt: 'Remota', labelEn: 'Remote' },
  { key: 'hasHeart', badge: '❤️', labelPt: 'Coração', labelEn: 'Heart' },
  { key: 'isInvulnerable', badge: '🛡️', labelPt: 'Colete', labelEn: 'Vest' },
];

const CHARACTER_LIST = Object.values(CHARACTERS);

export const TestRoomToolbar: React.FC<TestRoomToolbarProps> = ({
  gameState,
  hudPlayer,
  isPt,
  onSyncHud,
  onResetRoom,
  onExitTestRoom,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<TestTab>('characters');
  const [selectedBotId, setSelectedBotId] = useState<number>(2);

  const getPlayer = (): PlayerStats | undefined =>
    gameState.players.find((p) => !p.isAi) || gameState.players[0];

  const bots = gameState.players.filter((p) => p.isAi);
  const activeBot = bots.find((b) => b.id === selectedBotId) || bots[0];

  const handleSelectCharacter = (charId: CharacterId) => {
    const p = getPlayer();
    if (!p) return;
    const def = CHARACTERS[charId];
    p.character = charId;
    p.color = def.bodyColor;
    p.accentColor = def.suitColor;
    p.specialAbilityName = isPt ? def.abilityNamePt : def.abilityNameEn;
    p.specialCooldown = 0;
    p.specialMaxCooldown =
      charId === 'hopper'
        ? 40.0
        : charId === 'clamp'
        ? 0.0
        : charId === 'vektor' || charId === 'nova' || charId === 'echo'
        ? 120.0
        : 60.0;
    p.specialActiveTimer = 0;
    p.specialPrepared = false;
    p.hasTurboSpeed = false;
    p.isShieldedByAegis = false;
    p.echoCadenceActive = false;
    p.novaBuffActive = false;
    p.clampHeldTarget = null;
    p.isHopping = false;
    uiAudio.playSelect();
    onSyncHud();
  };

  const handleSelectMount = (mountType: MountType | null) => {
    const p = getPlayer();
    if (!p) return;
    p.mount = mountType;
    p.isElevatedOnBlock = false;
    p.mountJumpTimer = 0;
    p.mountAbilityAnimationTimer = 0;
    p.umbraWarp = null;
    p.mountCooldown = 0;
    p.mountCooldowns = {};
    if (mountType) {
      p.mountMaxCooldown =
        mountType === 'blue_raptor' || mountType === 'pink_digger' ? 1.0 : 30.0;
      p.mountingTimer = 0.55;
      gameAudioEvents.playMountPickup();
    } else {
      uiAudio.playMove();
    }
    onSyncHud();
  };

  const handleGiveItem = (item: PowerUpType) => {
    const p = getPlayer();
    if (!p) return;
    collectItem(p, item);
    onSyncHud();
  };

  const handleResetCooldowns = () => {
    const p = getPlayer();
    if (!p) return;
    p.specialCooldown = 0;
    p.mountCooldown = 0;
    p.abilityCooldown = 0;
    p.mountCooldowns = {};
    p.curseEffect = 'none';
    p.curseTimer = 0;
    p.frozenTimer = 0;
    p.stunTimer = 0;
    p.umbraWarp = null;
    p.mountJumpTimer = 0;
    p.mountAbilityAnimationTimer = 0;
    uiAudio.playSelect();
    onSyncHud();
  };

  const handleResetPlayerStats = () => {
    const p = getPlayer();
    if (!p) return;
    p.maxBombs = 1;
    p.fireRadius = 1;
    p.speed = BASE_SPEED;
    p.hasKick = false;
    p.hasThrow = false;
    p.hasPunch = false;
    p.hasHeart = false;
    p.hasRemote = false;
    p.hasPierce = false;
    p.hasRubber = false;
    p.isInvulnerable = false;
    p.invulnerableTimer = 0;
    p.curseEffect = 'none';
    p.curseTimer = 0;
    p.heldBomb = null;
    p.mount = null;
    p.isElevatedOnBlock = false;
    uiAudio.playMove();
    onSyncHud();
  };

  // --- Bot Management Handlers (up to 9 bots) ---
  const handleAddBot = () => {
    const newBot = addTestRoomBot(gameState, true);
    if (newBot) {
      uiAudio.playSelect();
      setSelectedBotId(newBot.id);
      onSyncHud();
    } else {
      uiAudio.playCancel();
    }
  };

  const handleRemoveBot = (botId: number) => {
    if (bots.length <= 1) return;
    if (removeTestRoomBot(gameState, botId)) {
      uiAudio.playCancel();
      const remaining = gameState.players.filter((p) => p.isAi);
      if (remaining.length > 0 && selectedBotId === botId) {
        setSelectedBotId(remaining[0].id);
      }
      onSyncHud();
    }
  };

  const handleToggleBotBehavior = (bot: PlayerStats) => {
    bot.isTrainingDummy = !bot.isTrainingDummy;
    bot.isMoving = false;
    uiAudio.playSelect();
    onSyncHud();
  };

  const handleSetAllBotsBehavior = (battleAi: boolean) => {
    bots.forEach((b) => {
      b.isTrainingDummy = !battleAi;
      if (!battleAi) b.isMoving = false;
    });
    uiAudio.playSelect();
    onSyncHud();
  };

  const getBotSpeedSteps = (bot: PlayerStats): number =>
    Math.max(0, Math.round((bot.speed - BASE_SPEED) / SPEED_STEP));

  const adjustBotNumberStat = (
    bot: PlayerStats,
    stat: 'bombs' | 'fire' | 'speed',
    delta: number
  ) => {
    uiAudio.playMove();
    if (stat === 'bombs') {
      bot.maxBombs = Math.max(1, Math.min(10, bot.maxBombs + delta));
    } else if (stat === 'fire') {
      bot.fireRadius = Math.max(1, Math.min(15, bot.fireRadius + delta));
    } else {
      const steps = Math.max(0, Math.min(8, getBotSpeedSteps(bot) + delta));
      bot.speed = Math.min(MAX_SPEED, BASE_SPEED + steps * SPEED_STEP);
    }
    onSyncHud();
  };

  const toggleBotGear = (
    bot: PlayerStats,
    key: 'hasKick' | 'hasThrow' | 'hasPunch' | 'hasPierce' | 'hasRubber' | 'hasRemote' | 'hasHeart' | 'isInvulnerable'
  ) => {
    uiAudio.playSelect();
    if (key === 'isInvulnerable') {
      bot.isInvulnerable = !bot.isInvulnerable;
      bot.invulnerableTimer = bot.isInvulnerable ? 12 : 0;
    } else {
      bot[key] = !bot[key];
    }
    onSyncHud();
  };

  const handleSetBotMount = (bot: PlayerStats, mountType: MountType | null) => {
    bot.mount = mountType;
    bot.isElevatedOnBlock = false;
    bot.mountJumpTimer = 0;
    bot.mountAbilityAnimationTimer = 0;
    bot.mountCooldown = 0;
    bot.mountCooldowns = {};
    if (mountType) {
      bot.mountMaxCooldown =
        mountType === 'blue_raptor' || mountType === 'pink_digger' ? 1.0 : 30.0;
      bot.mountingTimer = 0.55;
      gameAudioEvents.playMountPickup();
    } else {
      uiAudio.playMove();
    }
    onSyncHud();
  };

  const handleResetBotItems = (bot: PlayerStats) => {
    bot.maxBombs = 1;
    bot.fireRadius = 1;
    bot.speed = BASE_SPEED;
    bot.hasKick = false;
    bot.hasThrow = false;
    bot.hasPunch = false;
    bot.hasPierce = false;
    bot.hasRubber = false;
    bot.hasRemote = false;
    bot.hasHeart = false;
    bot.isInvulnerable = false;
    bot.invulnerableTimer = 0;
    bot.mount = null;
    uiAudio.playMove();
    onSyncHud();
  };

  return (
    <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-auto max-w-[580px] w-[94vw]">
      {/* Compact Top Control Bar */}
      <div className="mb-panel px-2.5 py-1.5 rounded-full flex items-center gap-1.5 sm:gap-2 shadow-[0_4px_0_#0F2B5B]">
        <button
          onClick={() => {
            uiAudio.playMove();
            setIsOpen((prev) => !prev);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0A1D3B] text-white font-ui font-black text-[11px] uppercase tracking-wide cursor-pointer hover:bg-[#1668F0] transition-colors whitespace-nowrap shrink-0"
        >
          <span>{isPt ? 'SALA DE TESTE' : 'TEST LAB'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={handleResetCooldowns}
          title={isPt ? 'Zerar Recargas' : 'Reset Cooldowns'}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full mb-btn-gold font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap shrink-0"
        >
          <Zap className="w-3.5 h-3.5 text-[#0A1D3B]" />
          <span className="hidden sm:inline">{isPt ? 'Zerar CD' : 'Reset CD'}</span>
        </button>

        <button
          onClick={() => {
            uiAudio.playSelect();
            onResetRoom();
          }}
          title={isPt ? 'Resetar Blocos e Sala' : 'Reset Room'}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full mb-btn-ice font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#1668F0]" />
          <span className="hidden sm:inline">{isPt ? 'Resetar' : 'Reset'}</span>
        </button>

        <button
          onClick={() => {
            uiAudio.playMove();
            onExitTestRoom();
          }}
          title={isPt ? 'Sair da Sala' : 'Exit Room'}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full mb-btn-red font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isPt ? 'Sair' : 'Exit'}</span>
        </button>
      </div>

      {/* Collapsible Studio Workbench Drawer */}
      {isOpen && (
        <div className="mt-2 w-full mb-panel rounded-2xl p-3 bg-white/95 dark:bg-[#0f172a]/95 border-2 border-[#0F2B5B] dark:border-[#254885] shadow-[0_6px_0_#0F2B5B] dark:shadow-[0_6px_0_#040812] text-[#0A1D3B] dark:text-slate-100 max-h-[65dvh] overflow-y-auto">
          {/* Section Tabs */}
          <div className="flex items-center gap-1.5 mb-2.5 border-b border-slate-200 dark:border-slate-700 pb-2">
            <button
              onClick={() => setActiveTab('characters')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg font-ui font-black text-[11px] uppercase cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'characters'
                  ? 'bg-[#1668F0] text-white'
                  : 'bg-slate-100 dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1e325a]'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>{isPt ? 'Personagens' : 'Chars'}</span>
            </button>

            <button
              onClick={() => setActiveTab('mounts')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg font-ui font-black text-[11px] uppercase cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'mounts'
                  ? 'bg-[#1668F0] text-white'
                  : 'bg-slate-100 dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1e325a]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isPt ? 'Montáveis' : 'Mounts'}</span>
            </button>

            <button
              onClick={() => setActiveTab('items')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg font-ui font-black text-[11px] uppercase cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'items'
                  ? 'bg-[#1668F0] text-white'
                  : 'bg-slate-100 dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1e325a]'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>{isPt ? 'Itens' : 'Items'}</span>
            </button>

            <button
              onClick={() => setActiveTab('bots')}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg font-ui font-black text-[11px] uppercase cursor-pointer transition-colors whitespace-nowrap ${
                activeTab === 'bots'
                  ? 'bg-[#1668F0] text-white'
                  : 'bg-slate-100 dark:bg-[#172542] text-[#0A1D3B] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#1e325a]'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Bots ({bots.length}/{MAX_TEST_BOTS})</span>
            </button>
          </div>

          {/* Tab 1: Characters */}
          {activeTab === 'characters' && (
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {CHARACTER_LIST.map((char) => {
                  const selected = hudPlayer.character === char.id;
                  return (
                    <button
                      key={char.id}
                      onClick={() => handleSelectCharacter(char.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-left font-ui font-black text-[11px] uppercase cursor-pointer transition-all whitespace-nowrap truncate ${
                        selected
                          ? 'bg-[#0A1D3B] dark:bg-[#1d4ed8] text-[#FFD014] border-[#0A1D3B] dark:border-[#60a5fa] shadow-xs'
                          : 'bg-slate-50 dark:bg-[#131e36] text-[#0A1D3B] dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-[#1668F0] dark:hover:border-sky-400'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: char.visorColor }}
                      />
                      <span className="truncate">{char.name}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-400 text-center">
                {isPt ? 'Habilidade:' : 'Ability:'}{' '}
                <strong className="text-[#0A1D3B] dark:text-slate-100">
                  {isPt
                    ? CHARACTERS[hudPlayer.character].abilityNamePt
                    : CHARACTERS[hudPlayer.character].abilityNameEn}
                </strong>
                {' · '}
                {isPt ? 'Botão A / X ou Tecla Q' : 'Button A / X or Key Q'}
              </p>
            </div>
          )}

          {/* Tab 2: Mounts */}
          {activeTab === 'mounts' && (
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <button
                  onClick={() => handleSelectMount(null)}
                  className={`flex items-center justify-center px-2.5 py-1.5 rounded-lg border font-ui font-black text-[11px] uppercase cursor-pointer transition-all whitespace-nowrap ${
                    hudPlayer.mount === null
                      ? 'bg-[#0A1D3B] dark:bg-[#1d4ed8] text-[#FFD014] border-[#0A1D3B] dark:border-[#60a5fa]'
                      : 'bg-slate-50 dark:bg-[#131e36] text-[#0A1D3B] dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-[#1668F0] dark:hover:border-sky-400'
                  }`}
                >
                  {isPt ? 'Nenhum' : 'None'}
                </button>
                {MOUNT_TYPES.map((mType) => {
                  const def = MOUNTS[mType];
                  const selected = hudPlayer.mount === mType;
                  const shortName = (isPt ? def.namePt : def.nameEn).split(' ')[0];
                  return (
                    <button
                      key={mType}
                      onClick={() => handleSelectMount(mType)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-left font-ui font-black text-[11px] uppercase cursor-pointer transition-all whitespace-nowrap truncate ${
                        selected
                          ? 'bg-[#0A1D3B] dark:bg-[#1d4ed8] text-[#FFD014] border-[#0A1D3B] dark:border-[#60a5fa]'
                          : 'bg-slate-50 dark:bg-[#131e36] text-[#0A1D3B] dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-[#1668F0] dark:hover:border-sky-400'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: def.color }}
                      />
                      <span className="truncate">{shortName}</span>
                    </button>
                  );
                })}
              </div>
              {hudPlayer.mount && (
                <p className="mt-2 text-[11px] font-semibold text-slate-600 dark:text-slate-400 text-center">
                  <strong className="text-[#0A1D3B] dark:text-slate-100">
                    {isPt ? MOUNTS[hudPlayer.mount].abilityNamePt : MOUNTS[hudPlayer.mount].abilityNameEn}
                  </strong>
                  {' · '}
                  {isPt ? 'Botão Y / Triângulo ou Tecla R' : 'Button Y / Triangle or Key R'}
                </p>
              )}
            </div>
          )}

          {/* Tab 3: Items & Stats */}
          {activeTab === 'items' && (
            <div>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {TEST_ITEMS.map((item) => {
                  const active = item.isActive ? item.isActive(hudPlayer) : false;
                  return (
                    <button
                      key={item.type}
                      onClick={() => handleGiveItem(item.type)}
                      className={`flex items-center gap-1 px-2 py-1.5 rounded-lg border font-ui font-bold text-[11px] cursor-pointer transition-all whitespace-nowrap truncate ${
                        active
                          ? 'bg-[#1668F0] text-white border-[#0F2B5B] dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-[#131e36] text-[#0A1D3B] dark:text-slate-100 border-slate-200 dark:border-slate-700 hover:border-[#1668F0] dark:hover:border-sky-400'
                      }`}
                    >
                      <span className="shrink-0">{item.badge}</span>
                      <span className="truncate">{isPt ? item.labelPt : item.labelEn}</span>
                    </button>
                  );
                })}
                <button
                  onClick={handleResetPlayerStats}
                  className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3 shrink-0" />
                  <span>{isPt ? 'Limpar' : 'Clear'}</span>
                </button>
              </div>
              <div className="mt-2 flex items-center justify-center gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-400 tabular-nums">
                <span>
                  {isPt ? 'Bombas:' : 'Bombs:'} <strong className="text-[#0A1D3B] dark:text-slate-100">{hudPlayer.maxBombs}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isPt ? 'Fogo:' : 'Fire:'} <strong className="text-[#0A1D3B] dark:text-slate-100">{hudPlayer.fireRadius}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isPt ? 'Veloc.:' : 'Speed:'}{' '}
                  <strong className="text-[#0A1D3B] dark:text-slate-100">{hudPlayer.speed.toFixed(1)}</strong>
                </span>
              </div>
            </div>
          )}

          {/* Tab 4: Bots (Up to 9 bots, separate AI behavior & per-bot item quantities) */}
          {activeTab === 'bots' && (
            <div className="space-y-2.5">
              {/* Top Bots Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  onClick={handleAddBot}
                  disabled={bots.length >= MAX_TEST_BOTS}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-ui font-black text-[11px] uppercase whitespace-nowrap ${
                    bots.length >= MAX_TEST_BOTS
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                      : 'mb-btn-gold cursor-pointer'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isPt ? `Adicionar Bot (${bots.length}/${MAX_TEST_BOTS})` : `Add Bot (${bots.length}/${MAX_TEST_BOTS})`}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleSetAllBotsBehavior(false)}
                    className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-[#172542] hover:bg-slate-200 dark:hover:bg-[#1e325a] border border-slate-300 dark:border-slate-700 text-[#0A1D3B] dark:text-slate-100 font-ui font-bold text-[10px] uppercase cursor-pointer whitespace-nowrap"
                  >
                    {isPt ? 'Todos Alvos' : 'All Dummies'}
                  </button>
                  <button
                    onClick={() => handleSetAllBotsBehavior(true)}
                    className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-300 font-ui font-bold text-[10px] uppercase cursor-pointer whitespace-nowrap"
                  >
                    {isPt ? 'Todos Batalha' : 'All Battle'}
                  </button>
                </div>
              </div>

              {/* Bot Selector Chips */}
              <div className="flex flex-wrap gap-1.5">
                {bots.map((bot, idx) => {
                  const isSelected = activeBot?.id === bot.id;
                  const isBattleAi = !bot.isTrainingDummy;
                  return (
                    <div
                      key={bot.id}
                      onClick={() => {
                        uiAudio.playMove();
                        setSelectedBotId(bot.id);
                      }}
                      className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border font-ui font-black text-[11px] cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#0A1D3B] dark:bg-[#1d4ed8] text-[#FFD014] border-[#0A1D3B] dark:border-[#60a5fa]'
                          : 'bg-slate-50 dark:bg-[#131e36] text-[#0A1D3B] dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:border-[#1668F0] dark:hover:border-sky-400'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: bot.color }}
                      />
                      <span>B{idx + 1}</span>
                      <span
                        className={`text-[9px] px-1 rounded ${
                          isBattleAi
                            ? 'bg-rose-500 text-white'
                            : 'bg-sky-100 dark:bg-sky-900 text-[#0F2B5B] dark:text-sky-200'
                        }`}
                      >
                        {isBattleAi ? 'IA' : isPt ? 'Alvo' : 'Idle'}
                      </span>
                      {bots.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveBot(bot.id);
                          }}
                          title={isPt ? 'Remover Bot' : 'Remove Bot'}
                          className="ml-0.5 text-rose-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Selected Bot Individual Behavior + Per-Bot Item Quantities */}
              {activeBot && (
                <div className="p-2.5 rounded-xl bg-[#F1F6FF] dark:bg-[#132242] border border-[#93C5FD] dark:border-[#2c4e8a] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-ui font-black text-xs text-[#0A1D3B] dark:text-slate-100">
                        {activeBot.name} ({CHARACTERS[activeBot.character]?.name})
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleToggleBotBehavior(activeBot)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-ui font-black text-[10px] uppercase cursor-pointer whitespace-nowrap ${
                          !activeBot.isTrainingDummy ? 'mb-btn-red' : 'mb-btn-blue'
                        }`}
                      >
                        {!activeBot.isTrainingDummy ? (
                          <>
                            <Swords className="w-3 h-3" />
                            <span>{isPt ? 'Batalha IA: ATIVO' : 'Battle AI: ON'}</span>
                          </>
                        ) : (
                          <>
                            <Shield className="w-3 h-3" />
                            <span>{isPt ? 'Modo: Parado (Alvo)' : 'Mode: Idle Dummy'}</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleResetBotItems(activeBot)}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-[#172542] border border-slate-300 dark:border-rose-700/70 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 font-ui font-black text-[10px] uppercase cursor-pointer"
                      >
                        {isPt ? 'Zerar Itens' : 'Clear'}
                      </button>
                    </div>
                  </div>

                  {/* Separate Quantity Steppers (Bombs, Fire, Speed) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      {
                        stat: 'bombs' as const,
                        label: isPt ? '💣 Bombas' : '💣 Bombs',
                        val: activeBot.maxBombs,
                        min: 1,
                        max: 10,
                      },
                      {
                        stat: 'fire' as const,
                        label: isPt ? '🔥 Fogo' : '🔥 Fire',
                        val: activeBot.fireRadius,
                        min: 1,
                        max: 15,
                      },
                      {
                        stat: 'speed' as const,
                        label: isPt ? '⚡ Veloc.' : '⚡ Speed',
                        val: getBotSpeedSteps(activeBot),
                        min: 0,
                        max: 8,
                      },
                    ].map((s) => (
                      <div
                        key={s.stat}
                        className="bg-white dark:bg-[#0f172a] rounded-lg border border-slate-300 dark:border-slate-700 p-1.5 flex flex-col items-center gap-1"
                      >
                        <span className="text-[10px] font-ui font-black text-[#0A1D3B] dark:text-slate-100">{s.label}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => adjustBotNumberStat(activeBot, s.stat, -1)}
                            disabled={s.val <= s.min}
                            className="w-5 h-5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[#0A1D3B] dark:text-slate-100 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-accent font-black text-xs w-5 text-center tabular-nums text-[#0A1D3B] dark:text-slate-100">
                            {s.val}
                          </span>
                          <button
                            onClick={() => adjustBotNumberStat(activeBot, s.stat, 1)}
                            disabled={s.val >= s.max}
                            className="w-5 h-5 rounded bg-[#FEF08A] border border-[#0F2B5B] text-[#0A1D3B] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Per-bot Item Toggles (0 / 1) */}
                  <div className="grid grid-cols-4 gap-1">
                    {BOT_GEAR_TOGGLES.map((gear) => {
                      const active = !!activeBot[gear.key];
                      return (
                        <button
                          key={gear.key}
                          onClick={() => toggleBotGear(activeBot, gear.key)}
                          className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded-md border font-ui font-bold text-[10px] cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#1668F0] text-white border-[#0F2B5B] dark:border-sky-400'
                              : 'bg-white dark:bg-[#0f172a] text-[#0A1D3B] dark:text-slate-200 border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          <span className="truncate">
                            {gear.badge} {isPt ? gear.labelPt : gear.labelEn}
                          </span>
                          <span className="font-accent font-black">{active ? '1' : '0'}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Per-bot Mount & Character Selector */}
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <select
                      value={activeBot.character}
                      onChange={(e) => {
                        const cId = e.target.value as CharacterId;
                        const def = CHARACTERS[cId];
                        activeBot.character = cId;
                        activeBot.color = def.bodyColor;
                        activeBot.accentColor = def.suitColor;
                        uiAudio.playSelect();
                        onSyncHud();
                      }}
                      className="bg-white dark:bg-[#172542] border border-[#0F2B5B] dark:border-[#335596] rounded-lg px-2 py-1 text-[11px] font-ui font-bold text-[#0A1D3B] dark:text-slate-100 cursor-pointer"
                    >
                      {CHARACTER_LIST.map((c) => (
                        <option key={c.id} value={c.id}>
                          🤖 {c.name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={activeBot.mount || ''}
                      onChange={(e) =>
                        handleSetBotMount(
                          activeBot,
                          e.target.value ? (e.target.value as MountType) : null
                        )
                      }
                      className="bg-white dark:bg-[#172542] border border-[#0F2B5B] dark:border-[#335596] rounded-lg px-2 py-1 text-[11px] font-ui font-bold text-[#0A1D3B] dark:text-slate-100 cursor-pointer"
                    >
                      <option value="">{isPt ? 'Sem Montável' : 'No Mount'}</option>
                      {MOUNT_TYPES.map((mType) => (
                        <option key={mType} value={mType}>
                          🐾 {(isPt ? MOUNTS[mType].namePt : MOUNTS[mType].nameEn).split(' ')[0]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
