/**
 * MechaBombers - Bluetooth & Gamepad Controller Mapping Modal
 * Supports button-by-button remapping with UI lock protection,
 * Xbox/PS automatic defaults, and 6-player connection-order assignment.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  inputManager,
  ConnectedGamepadInfo,
  DEFAULT_GAMEPAD_MAPPING,
  GamepadButtonMapping,
  RemappableGamepadAction,
} from '../game/inputManager';
import { sound } from '../audio/soundEngine';
import { appResourceManager } from '../graphics/appResourceManager';
import {
  Gamepad2,
  X,
  Check,
  RefreshCw,
  Sliders,
  HelpCircle,
  Flame,
  Bomb,
  Play,
  RotateCcw,
  Camera,
  Swords,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Wand2,
} from 'lucide-react';
import { InputDevice } from '../game/types';

interface GamepadMappingModalProps {
  isOpen: boolean;
  onClose: () => void;
  playerDevices: Record<number, InputDevice>;
  onUpdatePlayerDevice: (playerId: number, device: InputDevice) => void;
  language: 'pt' | 'en';
}

interface ActionFieldMeta {
  key: RemappableGamepadAction;
  labelPt: string;
  labelEn: string;
  hintPt: string;
  hintEn: string;
  defaultBadge: string;
  icon: React.ReactNode;
}

const ACTION_FIELDS: ActionFieldMeta[] = [
  {
    key: 'special',
    labelPt: 'Habilidade do Personagem',
    labelEn: 'Character Ability',
    hintPt: 'Xbox: A · PS: X',
    hintEn: 'Xbox: A · PS: Cross',
    defaultBadge: 'A / ✕',
    icon: <Flame className="w-3.5 h-3.5 text-[#7C3AED]" />,
  },
  {
    key: 'bomb',
    labelPt: 'Soltar Bomba / Luva Branca',
    labelEn: 'Drop Bomb / White Glove',
    hintPt: 'Xbox: B · PS: Bola',
    hintEn: 'Xbox: B · PS: Circle',
    defaultBadge: 'B / ○',
    icon: <Bomb className="w-3.5 h-3.5 text-[#DC2626]" />,
  },
  {
    key: 'mountAbility',
    labelPt: 'Habilidade do Montável',
    labelEn: 'Mount Ability',
    hintPt: 'Xbox: Y · PS: Triângulo',
    hintEn: 'Xbox: Y · PS: Triangle',
    defaultBadge: 'Y / △',
    icon: <Wand2 className="w-3.5 h-3.5 text-[#D97706]" />,
  },
  {
    key: 'punch',
    labelPt: 'Usar Soco',
    labelEn: 'Punch',
    hintPt: 'Xbox: X · PS: Quadrado',
    hintEn: 'Xbox: X · PS: Square',
    defaultBadge: 'X / □',
    icon: <Swords className="w-3.5 h-3.5 text-[#0284C7]" />,
  },
  {
    key: 'pause',
    labelPt: 'Pausa (Abrir / Fechar)',
    labelEn: 'Pause (Toggle)',
    hintPt: 'Start / Options',
    hintEn: 'Start / Options',
    defaultBadge: 'START',
    icon: <Play className="w-3.5 h-3.5 text-[#16A34A]" />,
  },
  {
    key: 'camera',
    labelPt: 'Alterar Câmera',
    labelEn: 'Switch Camera',
    hintPt: 'Select / Share',
    hintEn: 'Select / Share',
    defaultBadge: 'SELECT',
    icon: <Camera className="w-3.5 h-3.5 text-[#0F2B5B]" />,
  },
  {
    key: 'stageLeft',
    labelPt: 'Arena Esquerda (Seletor)',
    labelEn: 'Stage Left (Selector)',
    hintPt: 'LB / L1',
    hintEn: 'LB / L1',
    defaultBadge: 'LB / L1',
    icon: <ChevronLeft className="w-3.5 h-3.5 text-[#1668F0]" />,
  },
  {
    key: 'stageRight',
    labelPt: 'Arena Direita (Seletor)',
    labelEn: 'Stage Right (Selector)',
    hintPt: 'RB / R1',
    hintEn: 'RB / R1',
    defaultBadge: 'RB / R1',
    icon: <ChevronRight className="w-3.5 h-3.5 text-[#1668F0]" />,
  },
  {
    key: 'moveUp',
    labelPt: 'Mover Cima (D-Pad)',
    labelEn: 'Move Up (D-Pad)',
    hintPt: 'Seta Cima / Analógico',
    hintEn: 'D-Pad Up / Stick',
    defaultBadge: '↑',
    icon: <ArrowUp className="w-3.5 h-3.5 text-[#0A1D3B]" />,
  },
  {
    key: 'moveDown',
    labelPt: 'Mover Baixo (D-Pad)',
    labelEn: 'Move Down (D-Pad)',
    hintPt: 'Seta Baixo / Analógico',
    hintEn: 'D-Pad Down / Stick',
    defaultBadge: '↓',
    icon: <ArrowDown className="w-3.5 h-3.5 text-[#0A1D3B]" />,
  },
  {
    key: 'moveLeft',
    labelPt: 'Mover Esquerda (D-Pad)',
    labelEn: 'Move Left (D-Pad)',
    hintPt: 'Seta Esq. / Analógico',
    hintEn: 'D-Pad Left / Stick',
    defaultBadge: '←',
    icon: <ArrowLeft className="w-3.5 h-3.5 text-[#0A1D3B]" />,
  },
  {
    key: 'moveRight',
    labelPt: 'Mover Direita (D-Pad)',
    labelEn: 'Move Right (D-Pad)',
    hintPt: 'Seta Dir. / Analógico',
    hintEn: 'D-Pad Right / Stick',
    defaultBadge: '→',
    icon: <ArrowRight className="w-3.5 h-3.5 text-[#0A1D3B]" />,
  },
];

function getButtonTagForMapping(idx: number, m: GamepadButtonMapping): string {
  const tags: string[] = [];
  if (idx === m.special) tags.push('Hab');
  if (idx === m.bomb) tags.push('Bomba');
  if (idx === m.punch) tags.push('Soco');
  if (idx === m.mountAbility) tags.push('Mont');
  if (idx === m.stageLeft) tags.push('LB');
  if (idx === m.stageRight) tags.push('RB');
  if (idx === m.camera) tags.push('Cam');
  if (idx === m.pause) tags.push('Pause');
  return tags.length > 0 ? ` (${tags.join('/')})` : '';
}

export const GamepadMappingModal: React.FC<GamepadMappingModalProps> = ({
  isOpen,
  onClose,
  playerDevices,
  onUpdatePlayerDevice,
  language,
}) => {
  const isPt = language === 'pt';
  const [connectedPads, setConnectedPads] = useState<ConnectedGamepadInfo[]>([]);
  const [selectedPadIndex, setSelectedPadIndex] = useState<number>(0);
  const [pressedButtonsLive, setPressedButtonsLive] = useState<boolean[]>([]);
  const [mapping, setMapping] = useState<GamepadButtonMapping>(() =>
    inputManager.getMapping(0)
  );
  const [listeningFor, setListeningFor] = useState<RemappableGamepadAction | null>(null);
  const prevPollButtonsRef = useRef<boolean[]>([]);
  const listeningInitializedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    return appResourceManager.acquireBlockingModal();
  }, [isOpen]);

  // Lock spatial UI nav and Back/Select/Esc while mapping a button
  useEffect(() => {
    inputManager.setRemappingListening(listeningFor !== null);
    listeningInitializedRef.current = false;
    return () => {
      if (listeningFor !== null) {
        inputManager.setRemappingListening(false);
      }
    };
  }, [listeningFor]);

  useEffect(() => {
    if (!isOpen) return;
    setMapping(inputManager.getMapping(selectedPadIndex));
  }, [isOpen, selectedPadIndex]);

  useEffect(() => {
    if (!isOpen) return;

    let animId = 0;
    const pollLoop = () => {
      const pads = inputManager.getConnectedGamepads();
      setConnectedPads(pads);

      if (pads.length > 0 && !pads.some((p) => p.index === selectedPadIndex)) {
        setSelectedPadIndex(pads[0].index);
      }

      if (typeof navigator !== 'undefined' && navigator.getGamepads) {
        const rawPads = navigator.getGamepads();
        const activePad = rawPads[selectedPadIndex];
        if (activePad && activePad.connected) {
          const btnStates = activePad.buttons.map((b) => !!b?.pressed);
          setPressedButtonsLive(btnStates);

          if (listeningFor) {
            // Seed previous button snapshot on first listening frame so a button still held from clicking Remap doesn't misfire
            if (!listeningInitializedRef.current) {
              prevPollButtonsRef.current = btnStates;
              listeningInitializedRef.current = true;
            } else {
              for (let b = 0; b < btnStates.length; b++) {
                if (btnStates[b] && !prevPollButtonsRef.current[b]) {
                  inputManager.notifyButtonCaptured(selectedPadIndex, b);
                  inputManager.setMapping(selectedPadIndex, { [listeningFor]: b });
                  setMapping(inputManager.getMapping(selectedPadIndex));
                  sound.playMenuSelect();
                  setListeningFor(null);
                  break;
                }
              }
              prevPollButtonsRef.current = btnStates;
            }
          } else {
            prevPollButtonsRef.current = btnStates;
          }
        } else {
          setPressedButtonsLive([]);
          prevPollButtonsRef.current = [];
        }
      }

      animId = requestAnimationFrame(pollLoop);
    };

    animId = requestAnimationFrame(pollLoop);
    return () => {
      cancelAnimationFrame(animId);
      inputManager.setRemappingListening(false);
    };
  }, [isOpen, selectedPadIndex, listeningFor]);

  if (!isOpen) return null;

  const currentMapping = inputManager.getMapping(selectedPadIndex) || mapping;

  const handleResetDefaults = () => {
    sound.playMenuSelect();
    inputManager.resetMapping(selectedPadIndex);
    setMapping(inputManager.getMapping(selectedPadIndex));
    setListeningFor(null);
  };

  const handleAutoAssignAll = () => {
    sound.playMenuSelect();
    const ordered = inputManager.getConnectedGamepads();
    for (let pId = 1; pId <= 6; pId++) {
      const pad = ordered[pId - 1];
      if (pad) {
        onUpdatePlayerDevice(pId, `gamepad_${pad.index}` as InputDevice);
      } else if (pId === 1) {
        onUpdatePlayerDevice(pId, 'keyboard_1');
      } else {
        onUpdatePlayerDevice(pId, 'cpu');
      }
    }
  };

  const handleRequestClose = () => {
    if (listeningFor || inputManager.isUiNavigationSuppressed()) return;
    sound.playMenuCancel();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0A1D3B]/80 dark:bg-black/80 select-none">
      <div className="mb-panel relative w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] dark:from-[#16223b] dark:to-[#0d1628] border-b-2 border-[#0F2B5B] dark:border-[#254885]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#FEF08A] text-[#0A1D3B] border-2 border-[#0F2B5B]">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] dark:text-slate-100 uppercase">
                {isPt ? 'CONTROLES BLUETOOTH & MAPEAMENTO' : 'BLUETOOTH GAMEPAD SETUP'}
              </h2>
              <p className="text-xs text-[#475569] dark:text-slate-400 mt-0.5">
                {isPt
                  ? 'Detecção automática por ordem de conexão + mapeamento botão por botão (P1–P6)'
                  : 'Auto connection-order detection + button-by-button remapping (P1–P6)'}
              </p>
            </div>
          </div>
          <button
            data-back-button="true"
            disabled={listeningFor !== null}
            onClick={handleRequestClose}
            className={`p-1.5 mb-btn-ice ${listeningFor ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto divide-y divide-[#CBD5E1] dark:divide-slate-700/80 flex-1 bg-white dark:bg-[#0f172a]">
          {/* Section 1: Connected Controllers */}
          <div className="pb-4">
            <div className="flex flex-wrap items-center justify-between mb-3 gap-2">
              <span className="font-ui font-black text-xs text-[#0A1D3B] dark:text-slate-100 flex items-center gap-2 uppercase">
                <RefreshCw className="w-3.5 h-3.5 text-[#1668F0]" />
                {isPt ? 'CONTROLES DETECTADOS (ORDEM DE CONEXÃO):' : 'DETECTED GAMEPADS (CONNECTION ORDER):'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={listeningFor !== null}
                  onClick={handleAutoAssignAll}
                  className="px-2.5 py-1 mb-btn-blue font-ui font-black text-[11px] uppercase cursor-pointer whitespace-nowrap"
                >
                  {isPt ? 'Auto-Atribuir P1–P6' : 'Auto-Assign P1–P6'}
                </button>
                <span className="text-xs font-accent tabular-nums font-bold text-[#14532D] dark:text-emerald-300 bg-[#DCFCE7] dark:bg-emerald-950/70 px-2.5 py-0.5 rounded-lg border border-[#15803D] dark:border-emerald-700">
                  {connectedPads.length}{' '}
                  {connectedPads.length === 1
                    ? isPt ? 'Conectado' : 'Connected'
                    : isPt ? 'Conectados' : 'Connected'}
                </span>
              </div>
            </div>

            {connectedPads.length === 0 ? (
              <div className="p-3.5 rounded-xl bg-[#FEF9C3] dark:bg-amber-950/35 border-2 border-[#0F2B5B] dark:border-amber-700/60 text-[#0A1D3B] dark:text-slate-100 text-xs flex items-start gap-3">
                <HelpCircle className="w-5 h-5 text-[#B45309] dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold mb-1">
                    {isPt
                      ? 'Nenhum controle Bluetooth/USB detectado no momento.'
                      : 'No Bluetooth/USB controllers detected yet.'}
                  </p>
                  <p className="text-[#475569] dark:text-slate-300">
                    {isPt
                      ? '1. Pareie o controle no Bluetooth (Xbox, DualSense/PS, Switch Pro, 8BitDo).'
                      : '1. Pair your controller via Bluetooth (Xbox, PlayStation, Switch Pro, 8BitDo).'}
                    <br />
                    {isPt
                      ? '2. Pressione qualquer botão no controle — ele será atribuído automaticamente a P1..P6 pela ordem de conexão!'
                      : '2. Press any button on the controller — it auto-assigns P1..P6 in connection order!'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {connectedPads.map((pad) => (
                  <button
                    key={pad.index}
                    type="button"
                    disabled={listeningFor !== null}
                    onClick={() => {
                      sound.playMenuSelect();
                      setSelectedPadIndex(pad.index);
                    }}
                    className={`p-2.5 rounded-xl text-left flex items-center justify-between transition-all cursor-pointer ${
                      selectedPadIndex === pad.index
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#0A1D3B] dark:text-slate-100 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Gamepad2 className="w-4 h-4 shrink-0" />
                      <div className="truncate">
                        <div className="font-ui font-black text-xs truncate">
                          P{pad.connectionSlot + 1} · #{pad.index + 1}: {pad.id.split('(')[0] || 'Gamepad'}
                        </div>
                        <div className="text-[11px] opacity-80">
                          {pad.buttonsCount} {isPt ? 'botões' : 'buttons'}
                        </div>
                      </div>
                    </div>
                    {selectedPadIndex === pad.index && <Check className="w-4 h-4 shrink-0 ml-2" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Section 2: Button-by-Button Remapping + Live Test */}
          <div className="py-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-ui font-black text-xs text-[#1668F0] dark:text-sky-400 flex items-center gap-2 uppercase">
                <Sliders className="w-3.5 h-3.5" />
                {isPt
                  ? `MAPEAMENTO BOTÃO POR BOTÃO — CONTROLE #${selectedPadIndex + 1}`
                  : `BUTTON-BY-BUTTON REMAPPING — GAMEPAD #${selectedPadIndex + 1}`}
              </span>
              <div className="flex items-center gap-2">
                {listeningFor && (
                  <button
                    type="button"
                    onClick={() => setListeningFor(null)}
                    className="text-[11px] px-2.5 py-1 mb-btn-red cursor-pointer font-ui font-black uppercase"
                  >
                    {isPt ? 'Cancelar Captura' : 'Cancel Capture'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={listeningFor !== null}
                  onClick={handleResetDefaults}
                  className="text-[11px] flex items-center gap-1 px-2.5 py-1 mb-btn-ice cursor-pointer font-ui font-bold"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isPt ? 'Padrão Xbox / PS' : 'Reset Xbox / PS Defaults'}</span>
                </button>
              </div>
            </div>

            {listeningFor && (
              <div className="p-3 rounded-xl bg-[#FEF08A] border-2 border-[#0F2B5B] ring-2 ring-[#F59E0B] text-[#0A1D3B] text-xs font-ui font-black flex items-center justify-between gap-2">
                <span>
                  {isPt
                    ? `AGUARDANDO BOTÃO PARA: "${ACTION_FIELDS.find((f) => f.key === listeningFor)?.labelPt}" (Navegação de menu bloqueada até mapear)`
                    : `PRESS ANY CONTROLLER BUTTON FOR: "${ACTION_FIELDS.find((f) => f.key === listeningFor)?.labelEn}" (UI navigation locked until mapped)`}
                </span>
              </div>
            )}

            {connectedPads.length > 0 && pressedButtonsLive.length > 0 && (
              <div className="p-2.5 rounded-xl bg-[#EAF2FF] dark:bg-[#132242] border-2 border-[#93C5FD] dark:border-[#2c4e8a]">
                <div className="flex flex-wrap gap-1">
                  {pressedButtonsLive.map((isPressed, idx) => (
                    <div
                      key={idx}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-accent font-bold transition-all tabular-nums ${
                        isPressed
                          ? 'bg-[#FACC15] text-[#0A1D3B] border-2 border-[#0F2B5B] scale-105'
                          : 'bg-white dark:bg-[#172542] text-[#475569] dark:text-slate-300 border border-[#CBD5E1] dark:border-slate-700'
                      }`}
                    >
                      B{idx}
                      {getButtonTagForMapping(idx, currentMapping)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {ACTION_FIELDS.map((field) => {
                const isListeningThis = listeningFor === field.key;
                const mappedBtnIdx = currentMapping[field.key];
                return (
                  <div
                    key={field.key}
                    className={`p-2.5 rounded-xl border-2 flex items-center justify-between gap-2 transition-all ${
                      isListeningThis
                        ? 'bg-[#FEF9C3] dark:bg-amber-950/50 border-[#F59E0B] shadow-md'
                        : 'bg-[#F8FBFF] dark:bg-[#131e36] border-[#CBD5E1] dark:border-[#2c4e8a]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[#0A1D3B] dark:text-slate-100 font-ui font-black text-[11px] flex items-center gap-1.5 truncate">
                        {field.icon}
                        <span className="truncate">{isPt ? field.labelPt : field.labelEn}</span>
                      </div>
                      <div className="text-[10px] text-[#475569] dark:text-slate-400 font-semibold">
                        {isPt ? field.hintPt : field.hintEn} ·{' '}
                        <span className="text-[#0F2B5B] dark:text-sky-300 font-bold">B{mappedBtnIdx}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        sound.playMenuMove();
                        setListeningFor(isListeningThis ? null : field.key);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-ui font-black uppercase cursor-pointer whitespace-nowrap shrink-0 ${
                        isListeningThis ? 'mb-btn-gold' : 'mb-btn-ice'
                      }`}
                    >
                      {isListeningThis
                        ? isPt ? 'Aperte...' : 'Press...'
                        : `B${mappedBtnIdx}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: Player 1 to 6 Input Device Assignment */}
          <div className="pt-4">
            <div className="font-ui font-black text-xs text-[#0A1D3B] dark:text-slate-100 flex items-center gap-2 mb-3 uppercase">
              <Gamepad2 className="w-4 h-4 text-[#F59E0B]" />
              {isPt ? 'ATRIBUIÇÃO AOS 6 JOGADORES:' : 'ASSIGN DEVICES TO ALL 6 PLAYERS:'}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {[1, 2, 3, 4, 5, 6].map((pId) => {
                const currentDev = playerDevices[pId] || (pId === 1 ? 'keyboard_1' : 'cpu');

                return (
                  <div
                    key={pId}
                    className="p-2 rounded-xl bg-[#EAF2FF] dark:bg-[#132242] border-2 border-[#93C5FD] dark:border-[#2c4e8a] flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-ui font-black text-xs text-[#0A1D3B] dark:text-slate-100">
                        {isPt ? `JOG ${pId}` : `P${pId}`}
                      </span>
                      <span className="text-[10px] text-[#1668F0] dark:text-sky-400 font-accent font-bold">
                        {pId === 1
                          ? 'Top-L'
                          : pId === 2
                          ? 'Bot-R'
                          : pId === 3
                          ? 'Top-R'
                          : pId === 4
                          ? 'Bot-L'
                          : pId === 5
                          ? 'Ctr-L'
                          : 'Ctr-R'}
                      </span>
                    </div>

                    <select
                      value={currentDev}
                      disabled={listeningFor !== null}
                      onChange={(e) => {
                        sound.playMenuSelect();
                        onUpdatePlayerDevice(pId, e.target.value as InputDevice);
                      }}
                      className="w-full bg-white dark:bg-[#172542] text-[11px] font-ui font-bold text-[#0A1D3B] dark:text-slate-100 border-2 border-[#0F2B5B] dark:border-[#335596] rounded-lg px-1.5 py-1 focus:outline-none cursor-pointer"
                    >
                      <option value="cpu">🤖 CPU (Bot)</option>
                      <option value="keyboard_1">⌨ Teclado 1</option>
                      <option value="keyboard_2">⌨ Teclado 2</option>
                      <option value="keyboard_3">⌨ Teclado 3</option>
                      <option value="touch">📱 Touch</option>
                      <option value="gamepad_0">🎮 Pad #1</option>
                      <option value="gamepad_1">🎮 Pad #2</option>
                      <option value="gamepad_2">🎮 Pad #3</option>
                      <option value="gamepad_3">🎮 Pad #4</option>
                      <option value="gamepad_4">🎮 Pad #5</option>
                      <option value="gamepad_5">🎮 Pad #6</option>
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] dark:from-[#131e36] dark:to-[#0c1426] border-t-2 border-[#0F2B5B] dark:border-[#254885] flex justify-end">
          <button
            type="button"
            disabled={listeningFor !== null}
            onClick={() => {
              if (listeningFor || inputManager.isUiNavigationSuppressed()) return;
              sound.playMenuSelect();
              onClose();
            }}
            className={`px-6 py-2 mb-btn-gold font-ui font-black text-xs sm:text-sm whitespace-nowrap ${
              listeningFor ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            {isPt ? 'CONCLUÍDO & SALVAR' : 'DONE & SAVE'}
          </button>
        </div>
      </div>
    </div>
  );
};
