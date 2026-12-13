/**
 * MechaBombers - Real Online + Local Hybrid Multiplayer Lobby Screen
 */

import React, { useState, useEffect } from 'react';
import { ArenaTheme, CharacterId, GameSettings, InputDevice } from '../game/types';
import { CHARACTERS, ARENAS } from '../game/constants';
import {
  onlineSession,
  OnlineRoomState,
  OnlineSessionSnapshot,
} from '../game/online/onlineSession';
import { sound } from '../audio/soundEngine';
import {
  Globe,
  Users,
  Play,
  ArrowLeft,
  Copy,
  Check,
  Plus,
  Trash2,
  Bot,
  Gamepad2,
  Crown,
  Wifi,
  RefreshCw,
  Zap,
  Shield,
  Swords,
} from 'lucide-react';

interface OnlineLobbyScreenProps {
  settings: GameSettings;
  onBack: () => void;
}

const ARENA_THEMES: ArenaTheme[] = [
  'meadow',
  'lava',
  'factory',
  'desert',
  'cyberpunk',
  'ice_castle',
  'space_station',
  'toxic_sewer',
  'candy_park',
  'haunted_graveyard',
];

const INPUT_DEVICE_OPTIONS: Array<{ value: InputDevice; labelPt: string; labelEn: string }> = [
  { value: 'keyboard_1', labelPt: 'Teclado 1 (WASD / Setas)', labelEn: 'Keyboard 1 (WASD / Arrows)' },
  { value: 'keyboard_2', labelPt: 'Teclado 2 (IJKL / Num)', labelEn: 'Keyboard 2 (IJKL / Num)' },
  { value: 'keyboard_3', labelPt: 'Teclado 3 (TFGH)', labelEn: 'Keyboard 3 (TFGH)' },
  { value: 'gamepad_0', labelPt: 'Controle USB/BT 1', labelEn: 'Gamepad 1' },
  { value: 'gamepad_1', labelPt: 'Controle USB/BT 2', labelEn: 'Gamepad 2' },
  { value: 'gamepad_2', labelPt: 'Controle USB/BT 3', labelEn: 'Gamepad 3' },
  { value: 'gamepad_3', labelPt: 'Controle USB/BT 4', labelEn: 'Gamepad 4' },
];

export const OnlineLobbyScreen: React.FC<OnlineLobbyScreenProps> = ({
  settings,
  onBack,
}) => {
  const isPt = settings.language === 'pt';
  const [session, setSession] = useState<OnlineSessionSnapshot>(() =>
    onlineSession.getSnapshot()
  );
  const [playerName, setPlayerName] = useState(
    () => `Piloto_${Math.floor(Math.random() * 900 + 100)}`
  );
  const [initialCharacter, setInitialCharacter] = useState<CharacterId>('vektor');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    onlineSession.connect();
    onlineSession.requestRoomsList();
    return onlineSession.subscribe((snap) => {
      setSession(snap);
    });
  }, []);

  const room: OnlineRoomState | null = session.room;
  const isHost = session.isHost;
  const localPlayers = room
    ? room.participants.filter((p) => p.ownerClientId === session.clientId)
    : [];
  const isTeamMode = room?.config.mode === 'deathmatch' || room?.config.mode === 'defense';
  const maxCapacity = isTeamMode ? 10 : 6;

  const handleCreateRoom = () => {
    onlineSession.clearError();
    sound.playMenuSelect();
    onlineSession.createRoom(playerName, initialCharacter, 'keyboard_1');
  };

  const handleQuickJoin = () => {
    onlineSession.clearError();
    sound.playMenuSelect();
    onlineSession.quickJoin(playerName, initialCharacter, 'keyboard_1');
  };

  const handleJoinRoom = (explicitCode?: string) => {
    onlineSession.clearError();
    const targetCode = (explicitCode ?? roomCodeInput).trim().toUpperCase();
    if (!targetCode) return;
    sound.playMenuSelect();
    onlineSession.joinRoom(targetCode, playerName, initialCharacter, 'keyboard_1');
  };

  const handleCopyCode = () => {
    if (!room?.code) return;
    navigator.clipboard?.writeText(room.code);
    setCopiedCode(true);
    sound.playMenuSelect();
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleBack = () => {
    sound.playMenuCancel();
    if (room) {
      onlineSession.leaveRoom();
    } else {
      onBack();
    }
  };

  return (
    <div className="absolute inset-0 z-20 bg-[#071020] text-white flex flex-col select-none overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-[#0d1833] border-b-2 border-[#1e3a8a] shrink-0">
        <div className="flex items-center gap-3">
          <button
            data-back-button="true"
            onClick={handleBack}
            className="p-2 rounded-xl bg-[#172a4e] border-2 border-[#38bdf8] text-sky-200 hover:bg-[#1e3a8a] cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#38bdf8]" />
            <h1 className="font-ui font-black text-sm sm:text-lg tracking-wider uppercase text-white">
              {isPt ? 'MULTIPLAYER ONLINE + LOCAL' : 'ONLINE + LOCAL MULTIPLAYER'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-accent tracking-wider">
          <Wifi className={`w-4 h-4 ${session.connected ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span className={session.connected ? 'text-emerald-300' : 'text-amber-300'}>
            {session.connected
              ? isPt
                ? 'Servidor Conectado'
                : 'Server Connected'
              : isPt
              ? 'Conectando...'
              : 'Connecting...'}
          </span>
        </div>
      </header>

      {!room ? (
        /* Create / Quick Join / Waiting Rooms Browser Screen */
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Profile + Create / Quick Join / Code Join */}
            <div className="lg:col-span-5 p-5 sm:p-6 bg-[#0b162c] border-2 border-[#38bdf8]/60 rounded-2xl shadow-[0_12px_36px_rgba(2,6,23,0.85)] space-y-4">
              <div className="text-center space-y-1">
                <p className="font-ui font-bold text-xs text-sky-300 uppercase tracking-wider">
                  {isPt
                    ? 'Jogue com jogadores reais online e amigos locais'
                    : 'Play with real players online and local friends'}
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block font-ui font-bold text-[11px] uppercase text-slate-300 mb-1">
                    {isPt ? 'Seu Apelido' : 'Your Nickname'}
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    maxLength={16}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#040c1a] border-2 border-[#38bdf8]/40 text-white font-ui font-bold text-xs focus:border-[#38bdf8] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-ui font-bold text-[11px] uppercase text-slate-300 mb-1">
                    {isPt ? 'Seu Mecha Inicial' : 'Initial Mecha'}
                  </label>
                  <select
                    value={initialCharacter}
                    onChange={(e) => setInitialCharacter(e.target.value as CharacterId)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#040c1a] border-2 border-[#38bdf8]/40 text-white font-ui font-bold text-xs focus:border-[#38bdf8] outline-none uppercase"
                  >
                    {Object.entries(CHARACTERS).map(([id, char]) => (
                      <option key={id} value={id}>
                        {char.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {session.error && (
                <div className="p-3 rounded-xl bg-red-950/80 border-2 border-red-500 text-red-200 font-ui text-xs text-center">
                  {session.error}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  data-autofocus="true"
                  onClick={handleQuickJoin}
                  disabled={!session.connected}
                  className="w-full py-3.5 rounded-xl mb-btn-gold font-ui font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" />
                  <span>{isPt ? 'PARTIDA RÁPIDA ONLINE' : 'QUICK ONLINE MATCH'}</span>
                </button>

                <button
                  onClick={handleCreateRoom}
                  disabled={!session.connected}
                  className="w-full py-3 rounded-xl bg-[#1668F0] hover:bg-[#2563EB] border-2 border-[#60A5FA] text-white font-ui font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Users className="w-4 h-4" />
                  <span>{isPt ? 'CRIAR NOVA SALA' : 'CREATE NEW ROOM'}</span>
                </button>

                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-700" />
                  <span className="flex-shrink mx-3 text-[11px] font-ui text-slate-400 uppercase">
                    {isPt ? 'ou entrar por código' : 'or join by code'}
                  </span>
                  <div className="flex-grow border-t border-slate-700" />
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={isPt ? 'CÓDIGO' : 'CODE'}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                    maxLength={6}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#040c1a] border-2 border-[#38bdf8]/40 text-white font-accent font-black text-lg tracking-widest text-center uppercase focus:border-[#38bdf8] outline-none"
                  />
                  <button
                    onClick={() => handleJoinRoom()}
                    disabled={!session.connected || !roomCodeInput.trim()}
                    className="px-5 py-2.5 rounded-xl bg-[#1e3a8a] border-2 border-[#38bdf8] text-white font-ui font-black text-xs hover:bg-[#2563eb] cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {isPt ? 'ENTRAR' : 'JOIN'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: Live Public Waiting Rooms List */}
            <div className="lg:col-span-7 p-5 sm:p-6 bg-[#0b162c] border-2 border-slate-700 rounded-2xl shadow-[0_12px_36px_rgba(2,6,23,0.85)] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#38bdf8]" />
                  <h2 className="font-ui font-black text-xs sm:text-sm uppercase text-white tracking-wider">
                    {isPt
                      ? `Salas de Espera Abertas (${session.publicRooms.length})`
                      : `Open Waiting Rooms (${session.publicRooms.length})`}
                  </h2>
                </div>
                <button
                  onClick={() => {
                    sound.playMenuSelect();
                    onlineSession.requestRoomsList();
                  }}
                  disabled={!session.connected}
                  className="px-3 py-1.5 rounded-lg bg-[#172a4e] border border-[#38bdf8]/60 hover:bg-[#1e3a8a] text-sky-200 font-ui font-bold text-[11px] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isPt ? 'Atualizar' : 'Refresh'}</span>
                </button>
              </div>

              {session.publicRooms.length === 0 ? (
                <div className="py-12 px-4 rounded-xl bg-[#040c1a]/80 border-2 border-dashed border-slate-700 text-center space-y-2">
                  <Users className="w-8 h-8 text-sky-400/60 mx-auto" />
                  <p className="font-ui font-bold text-xs text-slate-300">
                    {isPt
                      ? 'Nenhuma sala de espera aberta no momento.'
                      : 'No open waiting rooms right now.'}
                  </p>
                  <p className="font-ui text-[11px] text-slate-400">
                    {isPt
                      ? 'Clique em "Criar Nova Sala" ou "Partida Rápida" para abrir uma sala e aguardar outros jogadores!'
                      : 'Click "Create New Room" or "Quick Match" to host a waiting room for others to join!'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {session.publicRooms.map((pr) => {
                    const arenaName = isPt
                      ? ARENAS[pr.arenaTheme]?.namePt || pr.arenaTheme
                      : ARENAS[pr.arenaTheme]?.nameEn || pr.arenaTheme;
                    const modeBadge =
                      pr.mode === 'defense'
                        ? { label: isPt ? 'DEFENSIVO' : 'DEFENSE', cls: 'bg-sky-600/80 text-amber-200 border-sky-400', Icon: Shield }
                        : pr.mode === 'deathmatch'
                        ? { label: 'DEATHMATCH', cls: 'bg-red-600/80 text-white border-red-400', Icon: Swords }
                        : { label: isPt ? 'BATALHA' : 'BATTLE', cls: 'bg-amber-500 text-[#071020] border-amber-300', Icon: Zap };
                    const ModeIcon = modeBadge.Icon;

                    return (
                      <div
                        key={pr.code}
                        className="p-3.5 rounded-xl bg-[#071020] border-2 border-slate-700 hover:border-[#38bdf8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-accent font-black text-base tracking-widest text-[#38bdf8]">
                              {pr.code}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded border font-ui font-black text-[10px] uppercase flex items-center gap-1 ${modeBadge.cls}`}
                            >
                              <ModeIcon className="w-3 h-3" />
                              <span>{modeBadge.label}</span>
                            </span>
                            <span className="font-ui font-bold text-xs text-white truncate">
                              {isPt ? `Host: ${pr.hostName}` : `Host: ${pr.hostName}`}
                            </span>
                          </div>
                          <div className="text-[11px] font-accent text-slate-300 flex items-center gap-2 flex-wrap">
                            <span>{arenaName} ({pr.arenaSize}×{pr.arenaSize})</span>
                            <span>•</span>
                            <span className="text-emerald-300 font-bold">
                              {pr.playerCount}/{pr.maxCapacity} {isPt ? 'jogadores' : 'players'}
                            </span>
                            {pr.botFillCount > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-slate-400">+{pr.botFillCount} bots</span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => handleJoinRoom(pr.code)}
                          disabled={!session.connected}
                          className="px-4 py-2 rounded-xl bg-[#1668F0] hover:bg-[#2563EB] border border-[#60A5FA] text-white font-ui font-black text-xs uppercase cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          {isPt ? 'ENTRAR NA SALA' : 'JOIN ROOM'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Active Room Lobby */
        <div className="flex-1 p-3 sm:p-5 max-w-6xl w-full mx-auto flex flex-col gap-4 overflow-y-auto">
          {/* Room Code & Launch Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-[#0f1d38] border-2 border-[#38bdf8] rounded-2xl gap-3">
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <span className="text-[11px] font-ui font-bold text-slate-300 uppercase">
                {isPt ? 'Código da Sala:' : 'Room Code:'}
              </span>
              <span className="font-accent font-black text-2xl sm:text-3xl tracking-widest text-[#38bdf8]">
                {room.code}
              </span>
              <button
                onClick={handleCopyCode}
                className="p-2 rounded-lg bg-[#172a4e] border border-[#38bdf8] hover:bg-[#1e3a8a] text-white cursor-pointer flex items-center gap-1 text-[10px] font-ui font-bold"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isPt ? 'Copiado' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isPt ? 'Copiar' : 'Copy'}</span>
                  </>
                )}
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-[#071020] border border-sky-500/40 text-[10px] font-ui text-sky-300">
                {room.connectedClientCount} {isPt ? 'dispositivo(s) conectado(s)' : 'device(s) connected'}
              </span>
            </div>

            {isHost ? (
              <button
                onClick={() => {
                  sound.playMenuSelect();
                  onlineSession.startGame();
                }}
                disabled={room.participants.length + room.config.botFillCount < 2}
                className="px-6 py-3 rounded-xl mb-btn-gold font-ui font-black text-xs sm:text-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isPt ? 'INICIAR PARTIDA ONLINE' : 'START ONLINE MATCH'}</span>
              </button>
            ) : (
              <div className="px-4 py-2 rounded-xl bg-amber-950/50 border border-amber-400/50 font-ui font-bold text-xs text-amber-300">
                {isPt ? 'Aguardando anfitrião iniciar...' : 'Waiting for host to start...'}
              </div>
            )}
          </div>

          {session.error && (
            <div className="p-3 rounded-xl bg-red-950/80 border-2 border-red-500 text-red-200 font-ui text-xs text-center">
              {session.error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: Local Players Management (Couch + Online Hybrid!) */}
            <div className="lg:col-span-7 bg-[#0b162c] p-4 border-2 border-slate-700 rounded-2xl space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-4 h-4 text-[#38bdf8]" />
                  <h3 className="font-ui font-black text-xs sm:text-sm text-white uppercase">
                    {isPt
                      ? `Jogadores Locais neste Dispositivo (${localPlayers.length}/4)`
                      : `Local Players on This Device (${localPlayers.length}/4)`}
                  </h3>
                </div>
                <button
                  onClick={() => {
                    sound.playMenuSelect();
                    onlineSession.addLocalPlayer();
                  }}
                  disabled={localPlayers.length >= 4 || room.participants.length >= maxCapacity}
                  className="px-3 py-1.5 rounded-lg bg-[#1668F0] hover:bg-[#2563EB] text-white font-ui font-black text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isPt ? 'Adicionar Local' : 'Add Local'}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {localPlayers.map((lp, idx) => (
                  <div
                    key={lp.slotKey}
                    className="p-3 rounded-xl bg-[#071020] border border-[#38bdf8]/40 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="px-2 py-0.5 rounded bg-[#1e3a8a] text-sky-200 font-accent text-xs font-bold">
                          L{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={lp.name}
                          maxLength={16}
                          onChange={(e) =>
                            onlineSession.updateLocalPlayer(lp.slotKey, { name: e.target.value })
                          }
                          className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#0d1833] border border-slate-600 text-white font-ui font-bold text-xs outline-none focus:border-[#38bdf8]"
                        />
                      </div>
                      {localPlayers.length > 1 && (
                        <button
                          onClick={() => {
                            sound.playMenuCancel();
                            onlineSession.removeLocalPlayer(lp.slotKey);
                          }}
                          className="p-1.5 rounded-lg bg-red-950/60 border border-red-500/60 text-red-300 hover:bg-red-900 cursor-pointer"
                          title={isPt ? 'Remover jogador local' : 'Remove local player'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={lp.character}
                        onChange={(e) => {
                          sound.playMenuSelect();
                          onlineSession.updateLocalPlayer(lp.slotKey, {
                            character: e.target.value as CharacterId,
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0d1833] border border-slate-600 text-white font-ui font-bold text-[11px] uppercase outline-none"
                      >
                        {Object.entries(CHARACTERS).map(([id, c]) => (
                          <option key={id} value={id}>
                            {c.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={lp.inputDevice}
                        onChange={(e) => {
                          sound.playMenuSelect();
                          onlineSession.updateLocalPlayer(lp.slotKey, {
                            inputDevice: e.target.value as InputDevice,
                          });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0d1833] border border-slate-600 text-sky-200 font-ui font-bold text-[11px] outline-none"
                      >
                        {INPUT_DEVICE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {isPt ? opt.labelPt : opt.labelEn}
                          </option>
                        ))}
                      </select>

                      {isTeamMode && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => {
                              sound.playMenuSelect();
                              onlineSession.updateLocalPlayer(lp.slotKey, { team: 'blue' });
                            }}
                            className={`py-1.5 rounded-lg font-ui font-black text-[10px] border cursor-pointer ${
                              lp.team === 'blue'
                                ? 'bg-blue-600 border-blue-300 text-white'
                                : 'bg-[#0d1833] border-slate-700 text-slate-400'
                            }`}
                          >
                            {isPt ? 'AZUL' : 'BLUE'}
                          </button>
                          <button
                            onClick={() => {
                              sound.playMenuSelect();
                              onlineSession.updateLocalPlayer(lp.slotKey, { team: 'red' });
                            }}
                            className={`py-1.5 rounded-lg font-ui font-black text-[10px] border cursor-pointer ${
                              lp.team === 'red'
                                ? 'bg-red-600 border-red-300 text-white'
                                : 'bg-[#0d1833] border-slate-700 text-slate-400'
                            }`}
                          >
                            {isPt ? 'VERM' : 'RED'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Match Settings (Host controls, Guests view) */}
            <div className="lg:col-span-5 bg-[#0b162c] p-4 border-2 border-slate-700 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-ui font-black text-xs sm:text-sm text-white uppercase">
                  {isPt ? 'Configuração da Partida' : 'Match Settings'}
                </h3>
                {!isHost && (
                  <span className="text-[10px] font-ui text-slate-400 uppercase">
                    {isPt ? 'Controlado pelo Anfitrião' : 'Host Controlled'}
                  </span>
                )}
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[10px] font-ui font-bold text-slate-400 uppercase mb-1">
                    {isPt ? 'Modo de Jogo' : 'Game Mode'}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      disabled={!isHost}
                      onClick={() => onlineSession.updateRoomConfig({ mode: 'deathmatch' })}
                      className={`py-2 px-1.5 rounded-xl border-2 font-ui font-black text-[10px] cursor-pointer disabled:cursor-default ${
                        room.config.mode === 'deathmatch'
                          ? 'bg-red-600/80 border-red-300 text-white'
                          : 'bg-[#071020] border-slate-700 text-slate-400'
                      }`}
                    >
                      DEATHMATCH (10)
                    </button>
                    <button
                      disabled={!isHost}
                      onClick={() => onlineSession.updateRoomConfig({ mode: 'defense' })}
                      className={`py-2 px-1.5 rounded-xl border-2 font-ui font-black text-[10px] cursor-pointer disabled:cursor-default ${
                        room.config.mode === 'defense'
                          ? 'bg-sky-600/90 border-amber-300 text-white'
                          : 'bg-[#071020] border-slate-700 text-slate-400'
                      }`}
                    >
                      {isPt ? 'DEFENSIVO (10)' : 'DEFENSE (10)'}
                    </button>
                    <button
                      disabled={!isHost}
                      onClick={() => onlineSession.updateRoomConfig({ mode: 'battle' })}
                      className={`py-2 px-1.5 rounded-xl border-2 font-ui font-black text-[10px] cursor-pointer disabled:cursor-default ${
                        room.config.mode === 'battle'
                          ? 'bg-amber-500 border-amber-200 text-[#071020]'
                          : 'bg-[#071020] border-slate-700 text-slate-400'
                      }`}
                    >
                      {isPt ? 'BATALHA (6)' : 'BATTLE (6)'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-ui font-bold text-slate-400 uppercase mb-1">
                    {isPt ? 'Cenário da Arena' : 'Arena Stage'}
                  </label>
                  <select
                    disabled={!isHost}
                    value={room.config.arenaTheme}
                    onChange={(e) =>
                      onlineSession.updateRoomConfig({ arenaTheme: e.target.value as ArenaTheme })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#071020] border border-slate-600 text-white font-ui font-bold text-xs outline-none disabled:opacity-75"
                  >
                    {ARENA_THEMES.map((theme) => (
                      <option key={theme} value={theme}>
                        {isPt ? ARENAS[theme].namePt : ARENAS[theme].nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-ui font-bold text-slate-400 uppercase mb-1">
                      {isPt ? 'Tamanho' : 'Arena Size'}
                    </label>
                    <select
                      disabled={!isHost}
                      value={room.config.arenaSize}
                      onChange={(e) =>
                        onlineSession.updateRoomConfig({
                          arenaSize: Number(e.target.value) as 15 | 17 | 19 | 21,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#071020] border border-slate-600 text-white font-ui font-bold text-xs outline-none disabled:opacity-75"
                    >
                      {[15, 17, 19, 21].map((sz) => (
                        <option key={sz} value={sz}>
                          {sz}x{sz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-ui font-bold text-slate-400 uppercase mb-1">
                      {isPt ? 'Duração' : 'Duration'}
                    </label>
                    {room.config.mode === 'defense' ? (
                      <div className="w-full px-3 py-2 rounded-xl bg-[#071020] border border-sky-700/60 text-sky-300 font-ui font-bold text-xs">
                        {isPt ? 'Sem limite (Torre 500 HP)' : 'No Limit (500 HP Tower)'}
                      </div>
                    ) : (
                      <select
                        disabled={!isHost}
                        value={room.config.durationSec}
                        onChange={(e) =>
                          onlineSession.updateRoomConfig({ durationSec: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#071020] border border-slate-600 text-white font-ui font-bold text-xs outline-none disabled:opacity-75"
                      >
                        {[120, 180, 240, 300, 480].map((sec) => (
                          <option key={sec} value={sec}>
                            {Math.floor(sec / 60)}:00
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div>
                  <label className="flex items-center justify-between text-[10px] font-ui font-bold text-slate-400 uppercase mb-1">
                    <span className="flex items-center gap-1">
                      <Bot className="w-3.5 h-3.5 text-sky-400" />
                      {isPt ? 'Bots de IA Adicionais' : 'Extra AI Bots'}
                    </span>
                    <span className="text-sky-300 font-accent text-sm">{room.config.botFillCount}</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, maxCapacity - room.participants.length)}
                    disabled={!isHost}
                    value={Math.min(
                      room.config.botFillCount,
                      Math.max(0, maxCapacity - room.participants.length)
                    )}
                    onChange={(e) =>
                      onlineSession.updateRoomConfig({ botFillCount: Number(e.target.value) })
                    }
                    className="w-full accent-[#38bdf8] cursor-pointer disabled:opacity-50"
                  />
                </div>

                <div className="pt-2 border-t border-slate-700/80 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-ui font-bold text-slate-300 uppercase">
                      {isPt ? 'Bombas Destroem Itens e Ovos' : 'Bombs Destroy Items & Eggs'}
                    </div>
                  </div>
                  <button
                    disabled={!isHost}
                    onClick={() => {
                      sound.playMenuSelect();
                      onlineSession.updateRoomConfig({
                        bombsDestroyItems: room.config.bombsDestroyItems === false,
                      });
                    }}
                    className={`px-3 py-1.5 rounded-xl border-2 font-ui font-black text-[10px] cursor-pointer disabled:cursor-default disabled:opacity-75 ${
                      room.config.bombsDestroyItems !== false
                        ? 'bg-red-600/85 border-red-300 text-white'
                        : 'bg-[#071020] border-slate-600 text-slate-300'
                    }`}
                  >
                    {room.config.bombsDestroyItems !== false
                      ? isPt ? 'SIM' : 'YES'
                      : isPt ? 'NÃO' : 'NO'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* All Connected Combatants in Room */}
          <div className="bg-[#0b162c] p-4 border-2 border-slate-700 rounded-2xl space-y-3">
            <h3 className="font-ui font-black text-xs sm:text-sm text-white uppercase flex items-center gap-2">
              <Users className="w-4 h-4 text-[#38bdf8]" />
              <span>
                {isPt
                  ? `Todos os Jogadores na Sala (${room.participants.length}/${maxCapacity})`
                  : `All Players in Room (${room.participants.length}/${maxCapacity})`}
              </span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {room.participants.map((p) => {
                const char = CHARACTERS[p.character] || CHARACTERS.vektor;
                const isMine = p.ownerClientId === session.clientId;
                const isRoomHost = p.ownerClientId === room.hostClientId;
                const isBlue = p.team === 'blue';

                return (
                  <div
                    key={p.slotKey}
                    className={`p-3 rounded-xl border-2 flex items-center justify-between gap-2 ${
                      isTeamMode
                        ? isBlue
                          ? 'bg-blue-950/40 border-blue-500/70'
                          : 'bg-red-950/40 border-red-500/70'
                        : 'bg-[#071020] border-sky-500/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-ui font-black text-xs text-white truncate flex items-center gap-1">
                        {isRoomHost && p.localIndex === 0 && (
                          <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        )}
                        <span className="truncate">{p.name}</span>
                      </div>
                      <div className="text-[10px] font-accent text-slate-300 flex items-center gap-1.5">
                        <span>{char.name}</span>
                        <span>•</span>
                        <span className={isMine ? 'text-emerald-300' : 'text-sky-300'}>
                          {isMine ? (isPt ? 'Local' : 'Local') : 'Online'}
                        </span>
                      </div>
                    </div>
                    {isTeamMode && (
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-ui font-bold uppercase shrink-0 ${
                          isBlue ? 'bg-blue-600 text-white' : 'bg-red-600 text-white'
                        }`}
                      >
                        {isPt ? (isBlue ? 'AZUL' : 'VERM') : p.team}
                      </span>
                    )}
                  </div>
                );
              })}
              {Array.from({
                length: Math.min(
                  room.config.botFillCount,
                  Math.max(0, maxCapacity - room.participants.length)
                ),
              }).map((_, i) => (
                <div
                  key={`bot_${i}`}
                  className="p-3 rounded-xl border-2 border-dashed border-slate-600 bg-[#071020]/60 flex items-center justify-between"
                >
                  <div>
                    <div className="font-ui font-bold text-xs text-slate-300 flex items-center gap-1">
                      <Bot className="w-3.5 h-3.5 text-slate-400" />
                      <span>CPU BOT {i + 1}</span>
                    </div>
                    <div className="text-[10px] font-accent text-slate-400">
                      {isPt ? 'Personagem Aleatório' : 'Random Mecha'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
