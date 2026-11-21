import { useEffect, MutableRefObject } from 'react';
import { GameScreen, GameSettings } from '../game/types';
import {
  GameState,
  updateGame,
  movePlayer,
  handleBombButtonAction,
  handleGloveButtonAction,
  triggerPlayerAction,
  triggerPunchAction,
  triggerSpecialAbility,
  triggerMountAbility,
} from '../game/logic';
import { createMatchState, PlayerSlotConfig } from '../game/matchFactory';
import { botBrain } from '../game/ai';
import { SceneManager } from '../graphics/sceneManager';
import { inputManager } from '../game/inputManager';

interface UseBattleLoopOptions {
  canvasContainerRef: MutableRefObject<HTMLDivElement | null>;
  sceneManagerRef: MutableRefObject<SceneManager | null>;
  gameStateRef: MutableRefObject<GameState | null>;
  settingsRef: MutableRefObject<GameSettings>;
  activeSlotConfigsRef: MutableRefObject<PlayerSlotConfig[]>;
  currentScreen: GameScreen;
  currentScreenRef: MutableRefObject<GameScreen>;
  isPaused: boolean;
  isPausedRef: MutableRefObject<boolean>;
  victoryTransitionTriggeredRef: MutableRefObject<boolean>;
  setIsPaused: React.Dispatch<React.SetStateAction<boolean>>;
  setHudState: React.Dispatch<React.SetStateAction<GameState | null>>;
  setLastWinnerId: React.Dispatch<React.SetStateAction<number | null>>;
  setCurrentScreen: React.Dispatch<React.SetStateAction<GameScreen>>;
  transitionWithFade: (action: () => void, durationMs?: number) => void;
  onCycleCamera: () => void;
}

export function useBattleLoop({
  canvasContainerRef,
  sceneManagerRef,
  gameStateRef,
  settingsRef,
  activeSlotConfigsRef,
  currentScreen,
  currentScreenRef,
  isPaused,
  isPausedRef,
  victoryTransitionTriggeredRef,
  setIsPaused,
  setHudState,
  setLastWinnerId,
  setCurrentScreen,
  transitionWithFade,
  onCycleCamera,
}: UseBattleLoopOptions) {
  // Three.js scene initialization (mount / unmount once)
  useEffect(() => {
    if (!canvasContainerRef.current) return;

    const sceneManager = new SceneManager(canvasContainerRef.current);
    sceneManagerRef.current = sceneManager;

    const initialState = createMatchState(
      activeSlotConfigsRef.current,
      settingsRef.current,
      undefined,
      0.8
    );

    gameStateRef.current = initialState;
    setHudState({ ...initialState });
    sceneManager.rebuildArena(settingsRef.current.theme, initialState);
    sceneManager.updateCameraPosition();

    return () => {
      sceneManager.dispose();
      sceneManagerRef.current = null;
    };
  }, []);

  // Gated 60fps simulation & render loop (active during unpaused battle or test_room)
  useEffect(() => {
    const isPlayableScreen = currentScreen === 'battle' || currentScreen === 'test_room';
    if (!isPlayableScreen || isPaused) {
      if (isPlayableScreen && isPaused) {
        const handlePausedEsc = (e: KeyboardEvent) => {
          if (inputManager.isUiNavigationSuppressed()) return;
          if (e.code === 'Escape' || e.key === 'Escape') {
            if (inputManager.canTogglePauseNow()) {
              setIsPaused(false);
            }
          }
        };
        window.addEventListener('keydown', handlePausedEsc);

        // Also poll Start / Pause button on connected gamepads to close Pause when pressed again
        let pauseRafId = 0;
        const pollPauseButton = () => {
          if (inputManager.pollAnyGamepadPauseEdge() && inputManager.canTogglePauseNow()) {
            setIsPaused(false);
            return;
          }
          pauseRafId = requestAnimationFrame(pollPauseButton);
        };
        pauseRafId = requestAnimationFrame(pollPauseButton);

        return () => {
          window.removeEventListener('keydown', handlePausedEsc);
          cancelAnimationFrame(pauseRafId);
        };
      }
      return;
    }

    let lastTime = performance.now();
    let lastHudSig = '';
    let animId = 0;

    const loop = (currentTime: number) => {
      try {
        const deltaTime = Math.min((currentTime - lastTime) * 0.001, 0.05);
        lastTime = currentTime;

        const state = gameStateRef.current;
        const sceneManager = sceneManagerRef.current;
        const activeScreen = currentScreenRef.current;

        if (state && sceneManager && (activeScreen === 'battle' || activeScreen === 'test_room') && !isPausedRef.current) {
          let humanCount = 0;
          let pauseToggledThisFrame = false;
          let cameraToggledThisFrame = false;

          // 1. Human player multi-device input polling
          for (let i = 0; i < state.players.length; i++) {
            const player = state.players[i];
            if (!player.isAi) {
              humanCount++;
              const input = inputManager.pollPlayerInput(player.inputDevice);

              if (player.isAlive && state.roundState === 'active') {
                if (input.direction !== 'none') {
                  const speedScale = input.analogMagnitude > 0 ? Math.max(0.32, Math.min(1.0, input.analogMagnitude)) : 1.0;
                  movePlayer(state, player, input.direction, deltaTime, speedScale, input.analogX, input.analogY);
                } else {
                  player.isMoving = false;
                }

                handleBombButtonAction(state, player.id, input.bombHeld || input.bombPressed);
                handleGloveButtonAction(state, player.id, input.glovePressed, input.gloveHeld);

                if (input.punchPressed) {
                  triggerPunchAction(state, player.id);
                }

                if (input.actionPressed) {
                  triggerPlayerAction(state, player.id);
                }

                if (input.specialPressed) {
                  triggerSpecialAbility(state, player.id);
                }

                if (input.mountPressed) {
                  triggerMountAbility(state, player.id);
                }
              } else {
                player.isMoving = false;
              }

              if (input.pausePressed && !pauseToggledThisFrame && inputManager.canTogglePauseNow()) {
                pauseToggledThisFrame = true;
                setIsPaused((prev) => !prev);
              }

              if (input.cameraPressed && !cameraToggledThisFrame) {
                cameraToggledThisFrame = true;
                onCycleCamera();
              }
            }
          }

          // All-bot match (0 human players): still listen for Start (Pause) & Select (Cycle bot camera)
          if (humanCount === 0) {
            const sysEdges = inputManager.pollSystemGamepadEdges();
            if (sysEdges.pausePressed && !pauseToggledThisFrame && inputManager.canTogglePauseNow()) {
              pauseToggledThisFrame = true;
              setIsPaused((prev) => !prev);
            }
            if (sysEdges.cameraPressed && !cameraToggledThisFrame) {
              cameraToggledThisFrame = true;
              onCycleCamera();
            }
          }

          // 2. AI Bots update
          if (state.roundState === 'active') {
            botBrain.update(state, deltaTime);
          }

          // 3. Grid simulation step
          updateGame(state, deltaTime);

          // 4. Record edge inputs
          inputManager.postUpdate();

          // 5. Automatic victory screen transition after celebration timer
          if (
            !state.isTestRoom &&
            (state.roundState === 'round_over' || state.roundState === 'match_over') &&
            !victoryTransitionTriggeredRef.current
          ) {
            if (state.roundStateTimer <= 0.05) {
              victoryTransitionTriggeredRef.current = true;
              setLastWinnerId(state.winnerPlayerId);

              let isChampion = state.roundState === 'match_over';
              if (!isChampion) {
                for (let pi = 0; pi < state.players.length; pi++) {
                  if (state.players[pi].wins >= settingsRef.current.roundsToWin) {
                    isChampion = true;
                    break;
                  }
                }
              }

              transitionWithFade(() => {
                const nextScreen: GameScreen = isChampion ? 'battle_champion' : 'round_victory';
                currentScreenRef.current = nextScreen;
                setCurrentScreen(nextScreen);
              }, 450);
            }
          }

          // 6. HUD dirty-check reconciliation
          let sig = `${state.roundState}|${Math.floor(state.timeRemaining)}|${state.winnerPlayerId ?? -1}`;
          for (let pi = 0; pi < state.players.length; pi++) {
            const pl = state.players[pi];
            sig += `|${pl.id}:${pl.character}:${pl.isAlive ? 1 : 0}:${pl.wins}:${pl.mount || ''}:${pl.hasHeart ? 1 : 0}:${pl.hasThrow ? 1 : 0}:${pl.hasPunch ? 1 : 0}:${pl.hasKick ? 1 : 0}:${pl.hasPierce ? 1 : 0}:${pl.hasRubber ? 1 : 0}:${pl.hasRemote ? 1 : 0}:${pl.heldBomb ? 1 : 0}:${pl.heldPlayerId ?? 0}:${pl.isHeldByGlove ?? 0}:${pl.activeBombs}/${pl.maxBombs}:${pl.fireRadius}:${pl.speed.toFixed(2)}:${pl.specialPrepared ? 1 : 0}:${pl.isShieldedByAegis ? 1 : 0}:${pl.curseEffect}:${pl.isTrainingDummy ? 1 : 0}:${Math.ceil((pl.specialCooldown || 0) * 4)}:${Math.ceil((pl.mountCooldown || 0) * 4)}:${Math.ceil((pl.abilityCooldown || 0) * 10)}`;
          }
          if (sig !== lastHudSig) {
            lastHudSig = sig;
            setHudState({ ...state });
          }

          // 7. Three.js scene sync & render
          sceneManager.sync(state, deltaTime);
        }
      } catch (err) {
        console.warn('Safe catch in game loop:', err);
      }

      if ((currentScreenRef.current === 'battle' || currentScreenRef.current === 'test_room') && !isPausedRef.current) {
        animId = requestAnimationFrame(loop);
      }
    };

    animId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(animId);
    };
  }, [currentScreen, isPaused, transitionWithFade, onCycleCamera]);
}
