import React, { MutableRefObject, Suspense, lazy, useEffect, useState } from 'react';
import { GameScreen, InputDevice } from '../game/types';
import { GameState } from '../game/logic';
import { HUDLayoutConfig, SafeViewportRect } from '../game/hudLayout';
import { CameraMode, SceneManager } from '../graphics/sceneManager';
import { appResourceManager } from '../graphics/appResourceManager';
import { GameHUD } from './GameHUD';
import { onlineSession } from '../game/online/onlineSession';

const TestRoomToolbar = lazy(() =>
  import('./TestRoomToolbar').then((m) => ({ default: m.TestRoomToolbar }))
);
const PerformanceMonitor = lazy(() =>
  import('./PerformanceMonitor').then((m) => ({ default: m.PerformanceMonitor }))
);
const DeathmatchHud = lazy(() =>
  import('./DeathmatchHud').then((m) => ({ default: m.DeathmatchHud }))
);

interface BattleHudOverlayProps {
  currentScreen: GameScreen;
  isPaused: boolean;
  gameStateRef: MutableRefObject<GameState | null>;
  sceneManagerRef: MutableRefObject<SceneManager | null>;
  hudLayout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  onUpdateHudLayout: (nextLayout: HUDLayoutConfig) => void;
  onPauseToggle: (paused: boolean) => void;
  onRestartRound: () => void;
  onResetTestRoom: () => void;
  onRematchMatch: () => void;
  onReturnToTitle: () => void;
  onSyncTestRoomHud: () => void;
  onExitTestRoom: () => void;
  showGamepad: boolean;
  onToggleGamepad: () => void;
  cameraMode: CameraMode;
  onCycleCamera: () => void;
  playerDevices: Record<number, InputDevice>;
  onUpdatePlayerDevice: (playerId: number, device: InputDevice) => void;
  language: 'pt' | 'en';
  showPerformanceMonitor?: boolean;
  onOpenSettings: () => void;
  onTriggerDefenseCoinToss?: () => void;
}

export const BattleHudOverlay: React.FC<BattleHudOverlayProps> = React.memo(({
  currentScreen,
  isPaused,
  gameStateRef,
  sceneManagerRef,
  hudLayout,
  safeRect,
  onUpdateHudLayout,
  onPauseToggle,
  onRestartRound,
  onResetTestRoom,
  onRematchMatch,
  onReturnToTitle,
  onSyncTestRoomHud,
  onExitTestRoom,
  showGamepad,
  onToggleGamepad,
  cameraMode,
  onCycleCamera,
  playerDevices,
  onUpdatePlayerDevice,
  language,
  showPerformanceMonitor,
  onOpenSettings,
  onTriggerDefenseCoinToss,
}) => {
  const [hudState, setHudState] = useState<GameState | null>(() =>
    appResourceManager.getLastHudSnapshot()
  );

  useEffect(() => {
    return appResourceManager.subscribeHudSnapshot((snapshot) => {
      setHudState(snapshot);
    });
  }, []);

  if (!hudState) return null;

  const humanPlayerCount = onlineSession.isOnlineMatch()
    ? hudState.players.filter((p) => !p.isAi && onlineSession.isLocalPlayer(p.id)).length
    : hudState.players.filter((p) => !p.isAi).length;
  const canCycleCamera = currentScreen === 'test_room' || humanPlayerCount < 2;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none">
      {hudState.deathmatch ? (
        <Suspense fallback={null}>
          <DeathmatchHud
            state={hudState}
            sceneManagerRef={sceneManagerRef}
            hudLayout={hudLayout}
            safeRect={safeRect}
            onUpdateHudLayout={onUpdateHudLayout}
            onPauseToggle={onPauseToggle}
            isPaused={isPaused}
            onRestartMatch={onRematchMatch}
            onReturnToTitle={onReturnToTitle}
            showGamepad={showGamepad}
            onToggleGamepad={onToggleGamepad}
            cameraMode={cameraMode}
            canCycleCamera={canCycleCamera}
            onCycleCamera={onCycleCamera}
            playerDevices={playerDevices}
            onUpdatePlayerDevice={onUpdatePlayerDevice}
            onOpenSettings={onOpenSettings}
            onTriggerDefenseCoinToss={onTriggerDefenseCoinToss}
          />
        </Suspense>
      ) : (
        <GameHUD
          state={hudState}
          hudLayout={hudLayout}
          safeRect={safeRect}
          onUpdateHudLayout={onUpdateHudLayout}
          onPauseToggle={onPauseToggle}
          isPaused={isPaused}
          onRestartRound={currentScreen === 'test_room' ? onResetTestRoom : onRestartRound}
          onRematchMatch={onRematchMatch}
          onReturnToTitle={onReturnToTitle}
          showGamepad={showGamepad}
          onToggleGamepad={onToggleGamepad}
          cameraMode={cameraMode}
          canCycleCamera={canCycleCamera}
          onCycleCamera={onCycleCamera}
          playerDevices={playerDevices}
          onUpdatePlayerDevice={onUpdatePlayerDevice}
          onOpenSettings={onOpenSettings}
        />
      )}

      {currentScreen === 'test_room' && !isPaused && gameStateRef.current && (
        <Suspense fallback={null}>
          <TestRoomToolbar
            gameState={gameStateRef.current}
            hudPlayer={hudState.players[0]}
            isPt={language === 'pt'}
            onSyncHud={onSyncTestRoomHud}
            onResetRoom={onResetTestRoom}
            onExitTestRoom={onExitTestRoom}
          />
        </Suspense>
      )}

      {showPerformanceMonitor && (
        <Suspense fallback={null}>
          <PerformanceMonitor sceneManagerRef={sceneManagerRef} language={language} />
        </Suspense>
      )}
    </div>
  );
});
