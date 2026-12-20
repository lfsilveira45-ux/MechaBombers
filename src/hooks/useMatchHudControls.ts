import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameState } from '../game/logic';
import { inputManager } from '../game/inputManager';
import { onlineSession } from '../game/online/onlineSession';
import { Direction, PlayerStats } from '../game/types';
import { CameraMode } from '../graphics/sceneManager';

export function useMatchHudControls(state: GameState | null, cameraMode: CameraMode) {
  const [cameraToast, setCameraToast] = useState<CameraMode | null>(null);
  const prevCameraModeRef = useRef<CameraMode>(cameraMode);

  useEffect(() => {
    if (prevCameraModeRef.current === cameraMode) return;
    prevCameraModeRef.current = cameraMode;
    setCameraToast(cameraMode);
    const timer = window.setTimeout(() => setCameraToast(null), 1700);
    return () => window.clearTimeout(timer);
  }, [cameraMode]);

  const isOnline = onlineSession.isOnlineMatch();
  const canTriggerCoinToss = !isOnline || onlineSession.isHost();

  const activeHumanPlayer: PlayerStats | null = useMemo(() => {
    if (!state || state.players.length === 0) return null;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (!p.isAi && (!isOnline || onlineSession.isLocalPlayer(p.id))) {
        return p;
      }
    }
    return state.players[0];
  }, [state, isOnline]);

  const hasLocalHuman = useMemo(() => {
    if (!state) return false;
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (!p.isAi && (!isOnline || onlineSession.isLocalPlayer(p.id))) {
        return true;
      }
    }
    return false;
  }, [state, isOnline]);

  const handleAnalogChange = useCallback(
    (dir: Direction, normX: number, normY: number, magnitude: number) => {
      inputManager.setTouchAnalog(dir, normX, normY, magnitude);
    },
    []
  );

  const handleBombDown = useCallback(() => inputManager.setTouchBomb(true), []);
  const handleBombUp = useCallback(() => inputManager.setTouchBomb(false), []);
  const handleGloveDown = useCallback(() => inputManager.setTouchGlove(true), []);
  const handleGloveUp = useCallback(() => inputManager.setTouchGlove(false), []);
  const handlePunchDown = useCallback(() => inputManager.triggerTouchPunch(), []);
  const handleSpecialDown = useCallback(() => inputManager.triggerTouchSpecial(), []);
  const handleMountAbilityDown = useCallback(() => inputManager.triggerTouchMountAbility(), []);

  return {
    cameraToast,
    activeHumanPlayer,
    hasLocalHuman,
    canTriggerCoinToss,
    handleAnalogChange,
    handleBombDown,
    handleBombUp,
    handleGloveDown,
    handleGloveUp,
    handlePunchDown,
    handleSpecialDown,
    handleMountAbilityDown,
  };
}
