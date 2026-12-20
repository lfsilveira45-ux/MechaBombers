/**
 * MechaBombers - Bluetooth & Local Gamepad Mapping Modal
 * Detects connected gamepads, allows button testing, and assigns devices to Players 1-6.
 */

import React, { useState, useEffect } from 'react';
import { GameSettings, InputDevice } from '../game/types';
import { inputManager, ConnectedGamepadInfo } from '../game/inputManager';
import { uiAudio } from '../audio/gameAudioBridge';
import { gameAudioEvents } from '../game/events/gameAudioEvents';
import { Gamepad2, X, Bluetooth } from 'lucide-react';

interface ControllerMappingModalProps {
  settings: GameSettings;
  playerDevices: Record<number, InputDevice>;
  onSavePlayerDevices: (assignments: Record<number, InputDevice>) => void;
  onClose: () => void;
}

const PLAYER_ROLES = [
  { id: 1, namePt: 'Player 1 (Canto Superior Esquerdo)', nameEn: 'Player 1 (Top-Left Corner)' },
  { id: 2, namePt: 'Player 2 (Canto Inferior Direito)', nameEn: 'Player 2 (Bottom-Right Corner)' },
  { id: 3, namePt: 'Player 3 (Canto Superior Direito)', nameEn: 'Player 3 (Top-Right Corner)' },
  { id: 4, namePt: 'Player 4 (Canto Inferior Esquerdo)', nameEn: 'Player 4 (Bottom-Left Corner)' },
  { id: 5, namePt: 'Player 5 (Centro Esquerdo)', nameEn: 'Player 5 (Center Left)' },
  { id: 6, namePt: 'Player 6 (Centro Direito)', nameEn: 'Player 6 (Center Right)' },
];

export const ControllerMappingModal: React.FC<ControllerMappingModalProps> = ({
  settings,
  playerDevices,
  onSavePlayerDevices,
  onClose,
}) => {
  const isPt = settings.language === 'pt';
  const [assignments, setAssignments] = useState<Record<number, InputDevice>>({ ...playerDevices });
  const [connectedPads, setConnectedPads] = useState<ConnectedGamepadInfo[]>([]);
  const [activeTestButton, setActiveTestButton] = useState<string | null>(null);

  useEffect(() => {
    const updatePads = () => {
      setConnectedPads(inputManager.getConnectedGamepads());
    };
    updatePads();
    const interval = setInterval(updatePads, 500);

    let animId = 0;
    const testLoop = () => {
      if (typeof navigator !== 'undefined' && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) {
          const pad = pads[i];
          if (pad && pad.connected) {
            for (let b = 0; b < pad.buttons.length; b++) {
              if (pad.buttons[b].pressed) {
                setActiveTestButton(`Gamepad ${i} · Botão ${b}`);
                break;
              }
            }
          }
        }
      }
      animId = requestAnimationFrame(testLoop);
    };
    animId = requestAnimationFrame(testLoop);

    return () => {
      clearInterval(interval);
      cancelAnimationFrame(animId);
    };
  }, []);

  const handleDeviceChange = (playerId: number, dev: InputDevice) => {
    uiAudio.playSelect();
    setAssignments((prev) => ({
      ...prev,
      [playerId]: dev,
    }));
  };

  const handleSave = () => {
    uiAudio.playSelect();
    onSavePlayerDevices(assignments);
    onClose();
  };

  const requestBluetoothPair = async () => {
    uiAudio.playSelect();
    if (typeof navigator !== 'undefined' && (navigator as any).bluetooth) {
      try {
        await (navigator as any).bluetooth.requestDevice({
          acceptAllDevices: true,
        });
        gameAudioEvents.playVictoryFanfare();
      } catch {
        // User cancelled or unsupported
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1D3B]/80 flex items-center justify-center p-4 select-none">
      <div className="mb-panel max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:p-5 border-b-2 border-[#0F2B5B] bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF]">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="w-5 h-5 text-[#F59E0B]" />
            <div>
              <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] uppercase">
                {isPt ? 'MAPEAMENTO DE CONTROLES BLUETOOTH & LOCAL' : 'CONTROLLER & BLUETOOTH MAPPING'}
              </h2>
              <p className="text-[11px] text-[#475569] mt-0.5">
                {isPt ? 'Configure até 6 jogadores simultâneos no mesmo aparelho' : 'Configure up to 6 simultaneous players'}
              </p>
            </div>
          </div>
          <button
            data-back-button="true"
            onClick={() => {
              uiAudio.playCancel();
              onClose();
            }}
            className="p-1.5 mb-btn-ice cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs text-[#334155] bg-white">
          <div className="p-3.5 rounded-xl bg-[#EAF2FF] border-2 border-[#93C5FD] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="font-ui font-black text-xs text-[#0A1D3B] flex items-center gap-2 uppercase">
                <Bluetooth className="w-4 h-4 text-[#1668F0]" />
                <span className="tabular-nums">
                  {isPt
                    ? `CONTROLES DETECTADOS: ${connectedPads.length}`
                    : `DETECTED GAMEPADS: ${connectedPads.length}`}
                </span>
              </div>
              <div className="text-[11px] text-[#475569] mt-1">
                {connectedPads.length > 0
                  ? connectedPads.map((p) => `#${p.index}: ${p.id.substring(0, 28)}...`).join(' | ')
                  : isPt
                  ? 'Nenhum controle USB/Bluetooth conectado. Pressione qualquer botão no controle para ativar.'
                  : 'No gamepad detected. Press any button on your controller to activate.'}
              </div>
              {activeTestButton && (
                <div className="mt-1 text-[11px] text-[#15803D] font-ui font-bold">
                  ★ {isPt ? 'Sinal detectado' : 'Signal received'}: {activeTestButton}
                </div>
              )}
            </div>

            <button
              onClick={requestBluetoothPair}
              className="px-3.5 py-2 mb-btn-blue font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bluetooth className="w-3.5 h-3.5" />
              <span>{isPt ? 'EMPARELHAR' : 'PAIR BT'}</span>
            </button>
          </div>

          <div className="divide-y divide-[#CBD5E1]">
            <div className="font-ui font-black text-xs text-[#0A1D3B] pb-2 uppercase">
              {isPt ? 'ATRIBUIÇÃO DOS 6 JOGADORES NA ARENA:' : 'ASSIGNMENT FOR THE 6 FIGHTERS:'}
            </div>

            {PLAYER_ROLES.map((role) => {
              const currentDev = assignments[role.id] || (role.id === 1 ? 'keyboard_1' : 'cpu');

              return (
                <div
                  key={role.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#FEF08A] border-2 border-[#0F2B5B] text-[#0A1D3B] font-ui font-black text-xs flex items-center justify-center shrink-0">
                      P{role.id}
                    </div>
                    <div>
                      <div className="font-ui font-black text-xs text-[#0A1D3B]">
                        {isPt ? role.namePt : role.nameEn}
                      </div>
                      <div className="text-[11px] text-[#475569]">
                        {currentDev === 'cpu'
                          ? isPt ? 'Controlado pela Inteligência Artificial' : 'Controlled by AI'
                          : isPt ? 'Controlado por Jogador Local' : 'Controlled by Local Human Player'}
                      </div>
                    </div>
                  </div>

                  <select
                    value={currentDev}
                    onChange={(e) => handleDeviceChange(role.id, e.target.value as InputDevice)}
                    className="bg-white border-2 border-[#0F2B5B] text-[#0A1D3B] rounded-lg px-3 py-1.5 font-ui font-bold text-xs cursor-pointer"
                  >
                    <option value="keyboard_1">
                      ⌨ {isPt ? 'Teclado 1 (WASD + Espaço)' : 'Keyboard 1 (WASD + Space)'}
                    </option>
                    <option value="keyboard_2">
                      ⌨ {isPt ? 'Teclado 2 (Setas + Enter/L)' : 'Keyboard 2 (Arrows + Enter)'}
                    </option>
                    <option value="keyboard_3">
                      ⌨ {isPt ? 'Teclado 3 (IJKL + U)' : 'Keyboard 3 (IJKL + U)'}
                    </option>
                    <option value="gamepad_0">🎮 Gamepad 1</option>
                    <option value="gamepad_1">🎮 Gamepad 2</option>
                    <option value="gamepad_2">🎮 Gamepad 3</option>
                    <option value="gamepad_3">🎮 Gamepad 4</option>
                    <option value="gamepad_4">🎮 Gamepad 5</option>
                    <option value="gamepad_5">🎮 Gamepad 6</option>
                    <option value="touch">
                      📱 {isPt ? 'Controles Virtuais de Toque' : 'Touch Virtual Gamepad'}
                    </option>
                    <option value="cpu">🤖 CPU (Bot)</option>
                  </select>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-xl bg-[#EAF2FF] border border-[#93C5FD] text-[11px] text-[#334155] space-y-1">
            <div className="font-ui font-black text-[#0A1D3B] text-xs mb-1">
              {isPt ? 'PADRÃO AUTOMÁTICO XBOX / PLAYSTATION:' : 'AUTOMATIC XBOX / PLAYSTATION DEFAULTS:'}
            </div>
            <div>• A / X: {isPt ? 'Habilidade do Personagem' : 'Character Ability'}</div>
            <div>• B / Bola: {isPt ? 'Soltar Bomba / Usar Luva' : 'Drop Bomb / White Glove'}</div>
            <div>• Y / Triângulo: {isPt ? 'Habilidade do Montável' : 'Mount Ability'}</div>
            <div>• X / Quadrado: {isPt ? 'Usar Soco' : 'Punch'}</div>
            <div>• Start / Select: {isPt ? 'Pausa / Câmera' : 'Pause / Camera'}</div>
            <div>• LB / RB (L1 / R1): {isPt ? 'Trocar Arena (Seletor)' : 'Switch Stage (Selector)'}</div>
          </div>
        </div>

        <div className="p-4 border-t-2 border-[#0F2B5B] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] flex justify-end gap-3">
          <button
            onClick={() => {
              uiAudio.playCancel();
              onClose();
            }}
            className="px-4 py-2 mb-btn-ice font-ui font-black text-xs cursor-pointer whitespace-nowrap"
          >
            {isPt ? 'CANCELAR' : 'CANCEL'}
          </button>
          <button
            onClick={handleSave}
            className="px-5 py-2 mb-btn-gold font-ui font-black text-xs cursor-pointer whitespace-nowrap"
          >
            {isPt ? 'SALVAR MAPEAMENTO' : 'APPLY MAPPING'}
          </button>
        </div>
      </div>
    </div>
  );
};
