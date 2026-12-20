import { useEffect, MutableRefObject } from 'react';
import { GameScreen, GameSettings } from '../game/types';
import { GameState } from '../game/logic';
import { createMatchState, PlayerSlotConfig } from '../game/matchFactory';
import { getMatchModeAdapter } from '../game/modes/modeAdapter';
import { gameAudioEvents } from '../game/events/gameAudioEvents';
import { hudSnapshotStore } from '../game/hud/hudSnapshotStore';
import { HudSyncMonitor } from '../game/hud/hudSyncMonitor';
import { SceneManager } from '../graphics/sceneManager';
import { inputManager } from '../game/inputManager';
import { onlineSession } from '../game/online/onlineSession';
import {
  cancelStoryDropIn,
  confirmStoryDropIn,
  cycleStoryDropIn,
  respawnStoryPlayerInShip,
  startStoryDropIn,
} from '../game/story/storyEngine';
import { STORY_MAX_PLAYERS, type StorySectorId } from '../game/story/storyTypes';
import type { InputDevice } from '../game/types';

const STORY_DROPIN_DEVICES: ReadonlyArray<InputDevice> = [
  'keyboard_1',
  'keyboard_2',
  'keyboard_3',
  'gamepad_0',
  'gamepad_1',
  'gamepad_2',
  'gamepad_3',
  'gamepad_4',
  'gamepad_5',
];

const FIXED_SIM_DT = 1 / 60;
const MAX_SIM_SUBSTEPS = 4;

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
  setLastWinnerId: React.Dispatch<React.SetStateAction<number | null>>;
  setCurrentScreen: React.Dispatch<React.SetStateAction<GameScreen>>;
  transitionWithFade: (action: () => void, durationMs?: number, targetScreen?: GameScreen) => void;
  onCycleCamera: () => void;
  showGamepadRef?: MutableRefObject<boolean>;
  onStoryReadyForBridge?: () => void;
  onStoryReadyForSector?: (sectorId: StorySectorId) => void;
  suppressPlayerInputRef?: MutableRefObject<boolean>;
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
  setLastWinnerId,
  setCurrentScreen,
  transitionWithFade,
  onCycleCamera,
  showGamepadRef,
  onStoryReadyForBridge,
  onStoryReadyForSector,
  suppressPlayerInputRef,
}: UseBattleLoopOptions) {
  // Three.js scene initialization (mount / unmount once)
  useEffect(() => {
    if (!canvasContainerRef.current) return;

    const sceneManager = new SceneManager(canvasContainerRef.current, settingsRef.current);
    sceneManagerRef.current = sceneManager;

    const initialState = createMatchState(
      activeSlotConfigsRef.current,
      settingsRef.current,
      undefined,
      0.8
    );

    gameStateRef.current = initialState;
    hudSnapshotStore.publishHudSnapshot({ ...initialState });

    if (
      currentScreenRef.current === 'battle' ||
      currentScreenRef.current === 'test_room' ||
      currentScreenRef.current === 'deathmatch_battle' ||
      currentScreenRef.current === 'story_play' ||
      currentScreenRef.current === 'story_bridge'
    ) {
      sceneManager.rebuildArena(settingsRef.current.theme, initialState);
      sceneManager.updateCameraPosition();
    }

    return () => {
      sceneManager.dispose();
      sceneManagerRef.current = null;
    };
  }, []);

  // Decoupled fixed-timestep simulation (60Hz) + targetFps-throttled render loop
  useEffect(() => {
    const isPlayableScreen =
      currentScreen === 'battle' ||
      currentScreen === 'test_room' ||
      currentScreen === 'deathmatch_battle' ||
      currentScreen === 'story_play' ||
      currentScreen === 'story_bridge';
    const isOnlineActive = onlineSession.isOnlineMatch();
    if (!isPlayableScreen || (isPaused && !isOnlineActive)) {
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

    const unsubOnlineState = onlineSession.onMatchState((netSnap) => {
      if (!onlineSession.isOnlineMatch() || onlineSession.isHost()) return;
      const st = gameStateRef.current;
      if (st) {
        onlineSession.applyGuestSnapshot(st, netSnap);
      }
    });

    const initialTargetFps = settingsRef.current.targetFps || 60;
    let lastClockTime = performance.now();
    let lastRenderTime = lastClockTime - 1000 / initialTargetFps;
    let simAccumulator = 0;
    let animId = 0;
    let lastDropInDir: 'none' | 'left' | 'right' = 'none';

    const hudMonitor = new HudSyncMonitor();
    const isLocalOnlinePlayer = (id: number) => onlineSession.isLocalPlayer(id);

    const resetClocks = () => {
      lastClockTime = performance.now();
      simAccumulator = 0;
      const fps = settingsRef.current.targetFps || 60;
      lastRenderTime = lastClockTime - 1000 / fps;
    };

    const handleVisibilityChange = () => resetClocks();
    const handleWindowBlur = () => resetClocks();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    const stepSimulation = (state: GameState, dt: number) => {
      const adapter = getMatchModeAdapter(state);
      const isOnline = onlineSession.isOnlineMatch();
      const isOnlineHost = isOnline && onlineSession.isHost();
      const isOnlineGuest = isOnline && !isOnlineHost;

      let humanCount = 0;
      let pauseToggledThisStep = false;
      let cameraToggledThisStep = false;

      if (isOnlineGuest) {
        for (let i = 0; i < state.players.length; i++) {
          const player = state.players[i];
          if (!player.isAi && onlineSession.isLocalPlayer(player.id)) {
            humanCount++;
            const input = inputManager.pollPlayerInput(player.inputDevice);
            if (!isPausedRef.current) {
              if (player.isAlive && state.roundState === 'active') {
                onlineSession.sendLocalInput(player.id, input);
              }
              if (input.pausePressed && !pauseToggledThisStep && inputManager.canTogglePauseNow()) {
                pauseToggledThisStep = true;
                setIsPaused((prev) => !prev);
              }
              if (input.cameraPressed && !cameraToggledThisStep) {
                cameraToggledThisStep = true;
                onCycleCamera();
              }
            } else if (input.pausePressed && !pauseToggledThisStep && inputManager.canTogglePauseNow()) {
              pauseToggledThisStep = true;
              setIsPaused(false);
            }
          }
        }
        onlineSession.interpolateGuestPlayers(state, dt);
        if (state.roundState === 'match_over') {
          onlineSession.stepGuestDefenseDestruction(state, dt);
        }
        inputManager.postUpdate();
        return;
      }

      // 1. Human player multi-device input polling (Offline OR Online Host)
      for (let i = 0; i < state.players.length; i++) {
        const player = state.players[i];
        if (!player.isAi) {
          const isRemoteOnHost = isOnlineHost && !onlineSession.isLocalPlayer(player.id);
          if (!isRemoteOnHost) humanCount++;

          const modalLocked = Boolean(suppressPlayerInputRef?.current);
          const input = isRemoteOnHost
            ? onlineSession.consumeRemoteInput(player.id)
            : isPausedRef.current || modalLocked
            ? null
            : inputManager.pollPlayerInput(player.inputDevice);

          if (!isRemoteOnHost && isPausedRef.current) {
            const pauseCheck = inputManager.pollPlayerInput(player.inputDevice);
            if (pauseCheck.pausePressed && !pauseToggledThisStep && inputManager.canTogglePauseNow()) {
              pauseToggledThisStep = true;
              setIsPaused(false);
            }
          }

          if (input && player.isAlive && state.roundState === 'active') {
            if (input.direction !== 'none' || input.analogX * input.analogX + input.analogY * input.analogY > 0.01) {
              const speedScale =
                input.analogMagnitude > 0
                  ? Math.max(0.32, Math.min(1.0, input.analogMagnitude))
                  : 1.0;
              adapter.movePlayer(
                state,
                player,
                input.direction,
                dt,
                speedScale,
                input.analogX,
                input.analogY
              );
            } else {
              player.isMoving = false;
            }

            adapter.handleBombButton(state, player.id, input.bombHeld || input.bombPressed);
            adapter.handleGloveButton(state, player.id, input.glovePressed, input.gloveHeld);
            if (input.punchPressed) adapter.triggerPunch(state, player.id);
            if (input.actionPressed) adapter.triggerAction(state, player.id);
            if (input.specialPressed) adapter.triggerSpecial(state, player.id);
            if (input.mountPressed) adapter.triggerMount(state, player.id);
          } else {
            player.isMoving = false;
          }

          if (input && !isRemoteOnHost && !state.story?.isShipInterior) {
            if (input.pausePressed && !pauseToggledThisStep && inputManager.canTogglePauseNow()) {
              pauseToggledThisStep = true;
              setIsPaused((prev) => !prev);
            }

            if (input.cameraPressed && !cameraToggledThisStep) {
              cameraToggledThisStep = true;
              onCycleCamera();
            }
          }
          if (input && !isRemoteOnHost && state.story?.isShipInterior) {
            if (input.cameraPressed && !cameraToggledThisStep) {
              cameraToggledThisStep = true;
              onCycleCamera();
            }
            // Fallen player presses START inside Bomber-One to respawn at ship center
            if (!player.isAlive && input.pausePressed) {
              respawnStoryPlayerInShip(state, player.id);
              hudSnapshotStore.publishHudSnapshot({ ...state });
            }
          }
        }
      }

      // Drop-in co-op inside Space Station Hangar (up to 6 players): unassigned devices press START
      if (
        state.story?.isShipInterior &&
        state.story.phase === 'ship_interior' &&
        !isPausedRef.current &&
        !suppressPlayerInputRef?.current
      ) {
        const story = state.story;
        const pending = story.pendingDropIn;
        if (pending) {
          const dInput = inputManager.pollPlayerInput(pending.device as InputDevice);
          const dirNow: 'none' | 'left' | 'right' =
            dInput.direction === 'left' || dInput.analogX < -0.55
              ? 'left'
              : dInput.direction === 'right' || dInput.analogX > 0.55
              ? 'right'
              : 'none';
          if (dirNow !== lastDropInDir) {
            if (dirNow === 'left') cycleStoryDropIn(state, -1);
            else if (dirNow === 'right') cycleStoryDropIn(state, 1);
            lastDropInDir = dirNow;
          }
          if (dInput.bombPressed) {
            const spawned = confirmStoryDropIn(state);
            if (spawned) {
              hudSnapshotStore.publishHudSnapshot({ ...state });
            }
            lastDropInDir = 'none';
          } else if (dInput.pausePressed || dInput.mountPressed) {
            cancelStoryDropIn(state);
            lastDropInDir = 'none';
          }
        } else {
          lastDropInDir = 'none';
          const currentHumans = state.players.filter((p) => !p.isAi);
          if (currentHumans.length < STORY_MAX_PLAYERS) {
            const usedDevices = new Set(currentHumans.map((p) => p.inputDevice));
            for (let di = 0; di < STORY_DROPIN_DEVICES.length; di++) {
              const dev = STORY_DROPIN_DEVICES[di];
              if (usedDevices.has(dev)) continue;
              const probe = inputManager.pollPlayerInput(dev);
              if (probe.pausePressed) {
                if (startStoryDropIn(state, dev)) {
                  hudSnapshotStore.publishHudSnapshot({ ...state });
                }
                break;
              }
            }
          }
        }
      }

      if (humanCount === 0) {
        const sysEdges = inputManager.pollSystemGamepadEdges();
        if (sysEdges.pausePressed && !pauseToggledThisStep && inputManager.canTogglePauseNow()) {
          pauseToggledThisStep = true;
          setIsPaused((prev) => !prev);
        }
        if (sysEdges.cameraPressed && !cameraToggledThisStep) {
          cameraToggledThisStep = true;
          onCycleCamera();
        }
      }

      // 2. AI Bots update (fixed timestep)
      if (state.roundState === 'active') {
        const aiStart = performance.now();
        adapter.updateAi(state, dt);
        sceneManagerRef.current?.recordAiDuration(performance.now() - aiStart);
      }

      // 3. Simulation step (fixed timestep)
      adapter.updateSimulation(state, dt);

      // 4. Broadcast authoritative online state snapshot if Host
      if (isOnlineHost) {
        const isTerminal = state.roundState === 'round_over' || state.roundState === 'match_over';
        onlineSession.sendMatchStateIfDue(state, isTerminal);
      }

      // 5. Record edge states exactly once per consumed simulation step
      inputManager.postUpdate();
    };

    const loop = (currentTime: number) => {
      try {
        const state = gameStateRef.current;
        const sceneManager = sceneManagerRef.current;
        const activeScreen = currentScreenRef.current;
        const activePlay =
          state &&
          sceneManager &&
          (activeScreen === 'battle' ||
            activeScreen === 'test_room' ||
            activeScreen === 'deathmatch_battle' ||
            activeScreen === 'story_play' ||
            activeScreen === 'story_bridge') &&
          (!isPausedRef.current || onlineSession.isOnlineMatch()) &&
          !document.hidden;

        if (activePlay && state && sceneManager) {
          const rawWallDt = Math.max(0, (currentTime - lastClockTime) * 0.001);
          lastClockTime = currentTime;
          const clampedWallDt = Math.min(rawWallDt, 0.1);
          simAccumulator = Math.min(
            simAccumulator + clampedWallDt,
            FIXED_SIM_DT * MAX_SIM_SUBSTEPS
          );

          let substeps = 0;
          let ranStep = false;
          while (simAccumulator >= FIXED_SIM_DT && substeps < MAX_SIM_SUBSTEPS) {
            const simStart = performance.now();
            stepSimulation(state, FIXED_SIM_DT);
            sceneManager.recordSimulationDuration(performance.now() - simStart);
            simAccumulator -= FIXED_SIM_DT;
            substeps++;
            ranStep = true;
          }

          // Story Mode: Bomber-One completed departure flight -> transition cleanly to Space Station or chosen sector
          if (
            ranStep &&
            state.story?.phase === 'ready_for_bridge' &&
            !victoryTransitionTriggeredRef.current
          ) {
            victoryTransitionTriggeredRef.current = true;
            onStoryReadyForBridge?.();
          }
          if (
            ranStep &&
            state.story?.phase === 'ready_for_sector' &&
            state.story.pendingLaunchSectorId &&
            !victoryTransitionTriggeredRef.current
          ) {
            const nextSectorId = state.story.pendingLaunchSectorId;
            state.story.pendingLaunchSectorId = null;
            victoryTransitionTriggeredRef.current = true;
            onStoryReadyForSector?.(nextSectorId);
          }

          // Automatic victory screen transition after celebration / match end
          if (
            ranStep &&
            !state.isTestRoom &&
            !state.story &&
            (state.roundState === 'round_over' || state.roundState === 'match_over') &&
            !victoryTransitionTriggeredRef.current
          ) {
            const adapter = getMatchModeAdapter(state);
            const nextScreen = adapter.getVictoryTargetScreen(
              state,
              settingsRef.current.roundsToWin
            );
            if (nextScreen) {
              victoryTransitionTriggeredRef.current = true;
              if (adapter.mode === 'classic') {
                setLastWinnerId(state.winnerPlayerId);
              }
              transitionWithFade(
                () => {
                  currentScreenRef.current = nextScreen;
                  setCurrentScreen(nextScreen);
                },
                450,
                nextScreen
              );
            }
          }

          // Render frequency throttling honoring targetFps (30 / 60 / 120 FPS)
          const targetFps = settingsRef.current.targetFps || 60;
          const minRenderMs = 1000 / targetFps;
          const elapsedSinceRender = currentTime - lastRenderTime;
          const shouldRender =
            targetFps >= 120 || elapsedSinceRender >= minRenderMs - 2.6;

          if (shouldRender) {
            const renderDt = Math.min(0.1, Math.max(0.001, elapsedSinceRender * 0.001));
            if (targetFps >= 120) {
              lastRenderTime = currentTime;
            } else {
              lastRenderTime =
                elapsedSinceRender >= minRenderMs
                  ? currentTime - Math.min(elapsedSinceRender - minRenderMs, minRenderMs * 0.25)
                  : currentTime;
            }

            hudMonitor.syncIfDirty(
              state,
              Boolean(showGamepadRef?.current),
              onlineSession.isOnlineMatch(),
              isLocalOnlinePlayer
            );

            sceneManager.sync(state, renderDt);
          }
        } else {
          lastClockTime = currentTime;
        }
      } catch (err) {
        console.warn('Safe catch in game loop:', err);
      }

      if (
        (currentScreenRef.current === 'battle' ||
          currentScreenRef.current === 'test_room' ||
          currentScreenRef.current === 'deathmatch_battle' ||
          currentScreenRef.current === 'story_play' ||
          currentScreenRef.current === 'story_bridge') &&
        (!isPausedRef.current || onlineSession.isOnlineMatch())
      ) {
        animId = requestAnimationFrame(loop);
      }
    };

    animId = requestAnimationFrame(loop);
    return () => {
      unsubOnlineState();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      cancelAnimationFrame(animId);
    };
  }, [currentScreen, isPaused, transitionWithFade, onCycleCamera, onStoryReadyForBridge, onStoryReadyForSector]);
}
