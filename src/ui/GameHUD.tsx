/**
 * MechaBombers - Glossy Sci-Fi In-Game HUD
 * Modular, customizable HUD powered by shared HudCanvasLayer,
 * real Match State, and multi-touch/analog inputManager bindings.
 */

import React, { useState, useCallback } from 'react';
import { GameState } from '../game/logic';
import { Direction, InputDevice } from '../game/types';
import { HUDLayoutConfig, SafeViewportRect } from '../game/hudLayout';
import { inputManager } from '../game/inputManager';
import { CameraMode } from '../graphics/sceneManager';
import { HudCanvasLayer } from './hud/HudCanvasLayer';
import { ControlsQuickPopover } from './hud/MatchTopControls';
import { GamepadMappingModal } from './GamepadMappingModal';

interface GameHUDProps {
  state: GameState;
  hudLayout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  onUpdateHudLayout: (nextLayout: HUDLayoutConfig) => void;
  onPauseToggle: (paused: boolean) => void;
  isPaused: boolean;
  onRestartRound: () => void;
  onRematchMatch?: () => void;
  onReturnToTitle: () => void;
  showGamepad: boolean;
  onToggleGamepad: () => void;
  cameraMode: CameraMode;
  canCycleCamera?: boolean;
  onCycleCamera: () => void;
  playerDevices?: Record<number, InputDevice>;
  onUpdatePlayerDevice?: (playerId: number, device: InputDevice) => void;
}

export const GameHUD: React.FC<GameHUDProps> = React.memo(({
  state,
  hudLayout,
  safeRect,
  onUpdateHudLayout,
  onPauseToggle,
  isPaused,
  onRestartRound,
  onReturnToTitle,
  showGamepad,
  onToggleGamepad,
  canCycleCamera = true,
  onCycleCamera,
  playerDevices,
  onUpdatePlayerDevice,
}) => {
  const isPt = state.settings.language === 'pt';
  const [showControlsMenu, setShowControlsMenu] = useState(false);
  const [showGamepadMapping, setShowGamepadMapping] = useState(false);

  const activeHumanPlayer =
    state.players.find((p) => !p.isAi) || state.players[0] || null;

  const handleAnalogChange = useCallback(
    (dir: Direction, normX: number, normY: number, magnitude: number) => {
      inputManager.setTouchAnalog(dir, normX, normY, magnitude);
    },
    []
  );

  const handleBombDown = useCallback(() => {
    inputManager.setTouchBomb(true);
  }, []);
  const handleBombUp = useCallback(() => {
    inputManager.setTouchBomb(false);
  }, []);

  const handleGloveDown = useCallback(() => {
    inputManager.setTouchGlove(true);
  }, []);
  const handleGloveUp = useCallback(() => {
    inputManager.setTouchGlove(false);
  }, []);

  const handlePunchDown = useCallback(() => {
    inputManager.triggerTouchPunch();
  }, []);

  const handleSpecialDown = useCallback(() => {
    inputManager.triggerTouchSpecial();
  }, []);

  const handleMountAbilityDown = useCallback(() => {
    inputManager.triggerTouchMountAbility();
  }, []);

  const handleSensitivityChange = useCallback(
    (val: number) => {
      onUpdateHudLayout({
        ...hudLayout,
        joystickSensitivity: val,
      });
    },
    [hudLayout, onUpdateHudLayout]
  );

  const handleToggleControlsMenu = useCallback(() => {
    setShowControlsMenu((prev) => !prev);
  }, []);

  const handleTogglePause = useCallback(() => {
    setShowControlsMenu(false);
    onPauseToggle(!isPaused);
  }, [isPaused, onPauseToggle]);

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-20">
      <HudCanvasLayer
        mode="play"
        layout={hudLayout}
        safeRect={safeRect}
        isPt={isPt}
        players={state.players}
        timeRemaining={state.timeRemaining}
        roundDuration={state.settings.roundDuration}
        isPaused={isPaused}
        showGamepad={showGamepad && !isPaused}
        activeHumanPlayer={activeHumanPlayer}
        canCycleCamera={canCycleCamera}
        onCycleCamera={onCycleCamera}
        onToggleControlsMenu={handleToggleControlsMenu}
        onTogglePause={handleTogglePause}
        onAnalogChange={handleAnalogChange}
        onBombDown={handleBombDown}
        onBombUp={handleBombUp}
        onGloveDown={handleGloveDown}
        onGloveUp={handleGloveUp}
        onPunchDown={handlePunchDown}
        onSpecialDown={handleSpecialDown}
        onMountAbilityDown={handleMountAbilityDown}
      />

      {/* Sudden Death Warning Banner ("Morte Súbita!") */}
      {state.suddenDeathBannerTimer && state.suddenDeathBannerTimer > 0 && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-50 overflow-hidden">
          {(() => {
            const timer = state.suddenDeathBannerTimer!;
            const elapsed = 3.0 - timer;
            const slideProgress = Math.min(1, elapsed / 0.35);
            const easeOut = 1 - Math.pow(1 - slideProgress, 3);
            const offsetLeft = (1 - easeOut) * -450;
            const offsetRight = (1 - easeOut) * 450;
            const opacity = timer < 0.5 ? timer / 0.5 : 1;

            return (
              <div
                className="flex items-center justify-center gap-2 sm:gap-4 px-4 py-2"
                style={{ opacity }}
              >
                <div
                  className="font-ui font-black italic tracking-wider text-2xl sm:text-3xl md:text-5xl text-transparent bg-clip-text bg-gradient-to-b from-[#ff6666] via-[#e60000] to-[#730000] transform skew-x-[-15deg]"
                  style={{
                    transform: `translateX(${offsetLeft}px) skewX(-15deg)`,
                    textShadow: '0 3px 0 #3d0000, 0 6px 14px rgba(255,0,0,0.8), inset 0 2px 2px rgba(255,255,255,0.6)',
                    WebkitTextStroke: '1.5px #ff9999',
                  }}
                >
                  Morte
                </div>
                <div
                  className="font-ui font-black italic tracking-wider text-2xl sm:text-3xl md:text-5xl text-transparent bg-clip-text bg-gradient-to-b from-[#ff6666] via-[#e60000] to-[#730000] transform skew-x-[-15deg]"
                  style={{
                    transform: `translateX(${offsetRight}px) skewX(-15deg)`,
                    textShadow: '0 3px 0 #3d0000, 0 6px 14px rgba(255,0,0,0.8), inset 0 2px 2px rgba(255,255,255,0.6)',
                    WebkitTextStroke: '1.5px #ff9999',
                  }}
                >
                  Súbita!
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Non-disruptive Controls Quick Options Popover */}
      {showControlsMenu && !isPaused && (
        <ControlsQuickPopover
          isPt={isPt}
          showGamepad={showGamepad}
          joystickSensitivity={hudLayout.joystickSensitivity}
          onToggleGamepad={onToggleGamepad}
          onChangeSensitivity={handleSensitivityChange}
          onOpenGamepadMapping={
            playerDevices && onUpdatePlayerDevice
              ? () => {
                  setShowControlsMenu(false);
                  setShowGamepadMapping(true);
                }
              : undefined
          }
          onClose={() => setShowControlsMenu(false)}
        />
      )}

      {/* Bluetooth / USB Gamepad Mapping Modal */}
      {showGamepadMapping && playerDevices && onUpdatePlayerDevice && (
        <div className="pointer-events-auto">
          <GamepadMappingModal
            isOpen={showGamepadMapping}
            onClose={() => setShowGamepadMapping(false)}
            playerDevices={playerDevices}
            onUpdatePlayerDevice={onUpdatePlayerDevice}
            language={state.settings.language}
          />
        </div>
      )}

      {/* Pause Menu Modal */}
      {isPaused && (
        <div className="absolute inset-0 bg-[#0A1D3B]/65 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto z-50">
          <div className="mb-panel p-6 max-w-xs w-full text-center">
            <h3 className="font-ui font-black text-lg text-[#0A1D3B] mb-5 uppercase pb-3 border-b-2 border-[#CBD5E1]">
              {isPt ? 'JOGO PAUSADO' : 'PAUSED'}
            </h3>
            <div className="flex flex-col gap-3 font-ui font-black text-sm">
              <button
                data-autofocus="true"
                onClick={() => onPauseToggle(false)}
                className="w-full py-3 rounded-full mb-btn-gold cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'CONTINUAR' : 'RESUME'}
              </button>
              <button
                onClick={() => {
                  onPauseToggle(false);
                  onRestartRound();
                }}
                className="w-full py-3 rounded-full mb-btn-ice cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'REINICIAR ROUND' : 'RESTART'}
              </button>
              <button
                onClick={() => {
                  onPauseToggle(false);
                  onReturnToTitle();
                }}
                className="w-full py-3 rounded-full mb-btn-red cursor-pointer whitespace-nowrap"
              >
                {isPt ? 'SAIR PARA TÍTULO' : 'EXIT'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
