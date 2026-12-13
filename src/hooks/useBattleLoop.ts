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
import {
  deathmatchBotBrain,
  handleDeathmatchBombButtonAction,
  handleDeathmatchGloveButtonAction,
  moveDeathmatchPlayer,
  triggerDeathmatchMountAbility,
  triggerDeathmatchPlayerAction,
  triggerDeathmatchPunchAction,
  triggerDeathmatchSpecialAbility,
  updateDeathmatchGame,
} from '../game/deathmatch';
import { SceneManager } from '../graphics/sceneManager';
import { appResourceManager } from '../graphics/appResourceManager';
import { inputManager } from '../game/inputManager';
import { sound } from '../audio/soundEngine';
import { onlineSession } from '../game/online/onlineSession';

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
    appResourceManager.publishHudSnapshot({ ...initialState });

    // Only build full 3D arena immediately if already entering playable screen;
    // Title screen -> startMatch/enterTestRoom calls rebuildArena right before play.
    if (
      currentScreenRef.current === 'battle' ||
      currentScreenRef.current === 'test_room' ||
      currentScreenRef.current === 'deathmatch_battle'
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
      currentScreen === 'deathmatch_battle';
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
    let scenarioAmbientTimer = 2.0;
    let animId = 0;

    // Zero-allocation HUD dirty-check cache (eliminates per-frame string concatenations)
    let hudInitialized = false;
    let lastRoundState = '';
    let lastFloorTime = -1;
    let lastWinnerId = -2;
    let lastSdBannerActive = -1;
    let lastTrackTouch = false;
    let lastActiveHumanId = -2;
    let lastPlayerCount = -1;
    let lastDmBlueScore = -1;
    let lastDmRedScore = -1;
    let lastDmTotalEvents = -1;
    let lastDmPendingCount = -1;
    let lastDmAlertId = '';
    let lastDmCoinPhase = '';
    let lastDmCoinTimerQ = -1;
    let lastDmBlueTowerHp = -1;
    let lastDmRedTowerHp = -1;
    let lastDmActiveOpenTeam = '';
    let lastDmWindowTimerSec = -1;
    let lastDmDestroyedTeam = '';
    let lastDmWinnerAnnounced = -1;
    let lastDmTimeOutActive = -1;
    const hudPlayerCache = Array.from({ length: 12 }, () => ({
      id: -1,
      character: '',
      isAlive: false,
      wins: -1,
      mount: '',
      flagsMask: -1,
      heldPlayerId: -1,
      isHeldByGlove: -1,
      activeBombs: -1,
      maxBombs: -1,
      fireRadius: -1,
      speedQ: -1,
      curseEffect: '',
      specQ: -1,
      mountQ: -1,
      abilQ: -1,
      respawnQ: -1,
      dmKills: -1,
      dmDeaths: -1,
      touchFlagsMask: -1,
    }));

    const resetClocks = () => {
      lastClockTime = performance.now();
      simAccumulator = 0;
      const fps = settingsRef.current.targetFps || 60;
      lastRenderTime = lastClockTime - 1000 / fps;
    };

    const handleVisibilityChange = () => {
      resetClocks();
    };
    const handleWindowBlur = () => {
      resetClocks();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    const stepSimulation = (state: GameState, dt: number) => {
      const isDeathmatch = Boolean(state.deathmatch);
      const isOnline = onlineSession.isOnlineMatch();
      const isOnlineHost = isOnline && onlineSession.isHost();
      const isOnlineGuest = isOnline && !isOnlineHost;

      let humanCount = 0;
      let pauseToggledThisStep = false;
      let cameraToggledThisStep = false;

      if (isOnlineGuest) {
        // Online Guest: poll only local human players on this device and stream inputs to Host
        for (let i = 0; i < state.players.length; i++) {
          const player = state.players[i];
          if (!player.isAi && onlineSession.isLocalPlayer(player.id)) {
            humanCount++;
            if (!isPausedRef.current) {
              const input = inputManager.pollPlayerInput(player.inputDevice);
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
            } else {
              const input = inputManager.pollPlayerInput(player.inputDevice);
              if (input.pausePressed && !pauseToggledThisStep && inputManager.canTogglePauseNow()) {
                pauseToggledThisStep = true;
                setIsPaused(false);
              }
            }
          }
        }
        onlineSession.interpolateGuestPlayers(state, dt);
        if (state.roundState === 'match_over' && state.deathmatch?.defense?.destroyedTowerTeam) {
          state.deathmatch.defense.destructionElapsed += dt;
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

          const input = isRemoteOnHost
            ? onlineSession.consumeRemoteInput(player.id)
            : isPausedRef.current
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
            if (input.direction !== 'none' || Math.hypot(input.analogX, input.analogY) > 0.1) {
              const speedScale =
                input.analogMagnitude > 0
                  ? Math.max(0.32, Math.min(1.0, input.analogMagnitude))
                  : 1.0;
              if (isDeathmatch) {
                moveDeathmatchPlayer(
                  state,
                  player,
                  input.direction,
                  dt,
                  speedScale,
                  input.analogX,
                  input.analogY
                );
              } else {
                movePlayer(
                  state,
                  player,
                  input.direction,
                  dt,
                  speedScale,
                  input.analogX,
                  input.analogY
                );
              }
            } else {
              player.isMoving = false;
            }

            if (isDeathmatch) {
              handleDeathmatchBombButtonAction(state, player.id, input.bombHeld || input.bombPressed);
              handleDeathmatchGloveButtonAction(state, player.id, input.glovePressed, input.gloveHeld);
              if (input.punchPressed) triggerDeathmatchPunchAction(state, player.id);
              if (input.actionPressed) triggerDeathmatchPlayerAction(state, player.id);
              if (input.specialPressed) triggerDeathmatchSpecialAbility(state, player.id);
              if (input.mountPressed) triggerDeathmatchMountAbility(state, player.id);
            } else {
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
            }
          } else {
            player.isMoving = false;
          }

          if (input && !isRemoteOnHost) {
            if (input.pausePressed && !pauseToggledThisStep && inputManager.canTogglePauseNow()) {
              pauseToggledThisStep = true;
              setIsPaused((prev) => !prev);
            }

            if (input.cameraPressed && !cameraToggledThisStep) {
              cameraToggledThisStep = true;
              onCycleCamera();
            }
          }
        }
      }

      // All-bot match (0 human players): still listen for Start (Pause) & Select (Cycle bot camera)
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
        if (isDeathmatch) {
          deathmatchBotBrain.update(state, dt);
        } else {
          botBrain.update(state, dt);
        }
        sceneManagerRef.current?.recordAiDuration(performance.now() - aiStart);
      }

      // 3. Simulation step (fixed timestep)
      if (isDeathmatch) {
        updateDeathmatchGame(state, dt);
      } else {
        updateGame(state, dt);
      }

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
            activeScreen === 'deathmatch_battle') &&
          (!isPausedRef.current || onlineSession.isOnlineMatch()) &&
          !document.hidden;

        if (activePlay && state && sceneManager) {
          // 1. Fixed-timestep simulation accumulation (decoupled from render FPS)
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

          if (state.roundState === 'active') {
            scenarioAmbientTimer -= clampedWallDt;
            if (scenarioAmbientTimer <= 0) {
              sound.playScenarioVariant(state.deathmatch?.arenaId || settingsRef.current.theme);
              scenarioAmbientTimer = 2.5 + Math.random() * 5.0;
            }
          }

          // 2. Automatic victory screen transition after celebration / match end
          if (
            ranStep &&
            !state.isTestRoom &&
            (state.roundState === 'round_over' || state.roundState === 'match_over') &&
            !victoryTransitionTriggeredRef.current
          ) {
            if (state.deathmatch) {
              if (state.roundState === 'match_over' && state.roundStateTimer <= 0.05) {
                victoryTransitionTriggeredRef.current = true;
                transitionWithFade(
                  () => {
                    currentScreenRef.current = 'deathmatch_victory';
                    setCurrentScreen('deathmatch_victory');
                  },
                  450,
                  'deathmatch_victory'
                );
              }
            } else if (state.roundStateTimer <= 0.05) {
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

              const nextScreen: GameScreen = isChampion ? 'battle_champion' : 'round_victory';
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

          // 3. Render frequency throttling honoring targetFps (30 / 60 / 120 FPS)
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

            // Zero-allocation HUD dirty-check reconciliation synced with render ticks
            const trackTouchButtons = Boolean(showGamepadRef?.current);
            let activeHumanId = -1;
            if (trackTouchButtons) {
              const online = onlineSession.isOnlineMatch();
              for (let pi = 0; pi < state.players.length; pi++) {
                const candidate = state.players[pi];
                if (!candidate.isAi && (!online || onlineSession.isLocalPlayer(candidate.id))) {
                  activeHumanId = candidate.id;
                  break;
                }
              }
              if (activeHumanId === -1 && state.players.length > 0) {
                activeHumanId = state.players[0].id;
              }
            }
            const floorTime = Math.floor(state.timeRemaining);
            const winnerId = state.winnerPlayerId ?? -1;
            const sdBannerActive =
              state.suddenDeathBannerTimer && state.suddenDeathBannerTimer > 0 ? 1 : 0;
            const dm = state.deathmatch;
            const dmBlueScore = dm ? dm.teamScores.blue : -1;
            const dmRedScore = dm ? dm.teamScores.red : -1;
            const dmTotalEvents = dm ? dm.totalEventsCount : -1;
            const dmPendingCount = dm ? dm.pendingSpawns.length : -1;
            const dmAlertId = dm?.activeHudAlert && dm.activeHudAlert.timer > 0 ? dm.activeHudAlert.id : '';
            const def = dm?.defense;
            const dmCoinPhase = def ? def.coinToss.phase : '';
            const dmCoinTimerQ = def ? Math.ceil(def.coinToss.phaseTimer * 30) : -1;
            const dmBlueTowerHp = def ? Math.ceil(def.towers.blue.hp) : -1;
            const dmRedTowerHp = def ? Math.ceil(def.towers.red.hp) : -1;
            const dmActiveOpenTeam = def?.activeOpenTeam || '';
            const dmWindowTimerSec = def
              ? Math.ceil(def.activeOpenTeam ? def.openWindowRemaining : def.nextCycleRemaining)
              : -1;
            const dmDestroyedTeam = def?.destroyedTowerTeam || '';
            const dmWinnerAnnounced = def?.winnerAnnounced ? 1 : 0;
            const dmTimeOutActive = dm?.timeOutActive ? 1 : 0;

            let hudDirty =
              !hudInitialized ||
              lastRoundState !== state.roundState ||
              lastFloorTime !== floorTime ||
              lastWinnerId !== winnerId ||
              lastSdBannerActive !== sdBannerActive ||
              lastTrackTouch !== trackTouchButtons ||
              lastActiveHumanId !== activeHumanId ||
              lastPlayerCount !== state.players.length ||
              lastDmBlueScore !== dmBlueScore ||
              lastDmRedScore !== dmRedScore ||
              lastDmTotalEvents !== dmTotalEvents ||
              lastDmPendingCount !== dmPendingCount ||
              lastDmAlertId !== dmAlertId ||
              lastDmCoinPhase !== dmCoinPhase ||
              lastDmCoinTimerQ !== dmCoinTimerQ ||
              lastDmBlueTowerHp !== dmBlueTowerHp ||
              lastDmRedTowerHp !== dmRedTowerHp ||
              lastDmActiveOpenTeam !== dmActiveOpenTeam ||
              lastDmWindowTimerSec !== dmWindowTimerSec ||
              lastDmDestroyedTeam !== dmDestroyedTeam ||
              lastDmWinnerAnnounced !== dmWinnerAnnounced ||
              lastDmTimeOutActive !== dmTimeOutActive;

            const count = Math.min(state.players.length, hudPlayerCache.length);
            for (let pi = 0; pi < count; pi++) {
              const pl = state.players[pi];
              const slot = hudPlayerCache[pi];
              const mountStr = pl.mount || '';
              const flagsMask =
                (pl.hasHeart ? 1 : 0) |
                (pl.hasThrow ? 2 : 0) |
                (pl.hasPunch ? 4 : 0) |
                (pl.hasKick ? 8 : 0) |
                (pl.hasPierce ? 16 : 0) |
                (pl.hasRubber ? 32 : 0) |
                (pl.hasRemote ? 64 : 0) |
                (pl.heldBomb ? 128 : 0) |
                (pl.specialPrepared ? 256 : 0) |
                (pl.isShieldedByAegis ? 512 : 0) |
                (pl.isTrainingDummy ? 1024 : 0);
              const heldId = pl.heldPlayerId ?? 0;
              const heldByGlove = pl.isHeldByGlove ?? 0;
              const speedQ = Math.round(pl.speed * 100);
              const respawnQ = pl.isAlive ? 0 : Math.ceil((pl.respawnTimer || 0) * 10);
              const dmStats = dm?.playerStats[pl.id];
              const dmKills = dmStats ? dmStats.kills : 0;
              const dmDeaths = dmStats ? dmStats.deaths : 0;

              let specQ = 0;
              let mountQ = 0;
              let abilQ = 0;
              let touchFlagsMask = 0;
              if (trackTouchButtons && pl.id === activeHumanId) {
                specQ = Math.ceil((pl.specialCooldown || 0) * 4);
                mountQ = Math.ceil((pl.mountCooldown || 0) * 4);
                abilQ = Math.ceil((pl.abilityCooldown || 0) * 10);
                touchFlagsMask =
                  (pl.isElevatedOnBlock ? 1 : 0) |
                  (pl.clampHeldTarget ? 2 : 0) |
                  (pl.stunTimer > 0 ? 4 : 0) |
                  (pl.mountAbilityAnimationTimer && pl.mountAbilityAnimationTimer > 0 ? 8 : 0);
              }

              if (
                !hudInitialized ||
                slot.id !== pl.id ||
                slot.character !== pl.character ||
                slot.isAlive !== pl.isAlive ||
                slot.wins !== pl.wins ||
                slot.mount !== mountStr ||
                slot.flagsMask !== flagsMask ||
                slot.heldPlayerId !== heldId ||
                slot.isHeldByGlove !== heldByGlove ||
                slot.activeBombs !== pl.activeBombs ||
                slot.maxBombs !== pl.maxBombs ||
                slot.fireRadius !== pl.fireRadius ||
                slot.speedQ !== speedQ ||
                slot.curseEffect !== pl.curseEffect ||
                slot.specQ !== specQ ||
                slot.mountQ !== mountQ ||
                slot.abilQ !== abilQ ||
                slot.respawnQ !== respawnQ ||
                slot.dmKills !== dmKills ||
                slot.dmDeaths !== dmDeaths ||
                slot.touchFlagsMask !== touchFlagsMask
              ) {
                hudDirty = true;
                slot.id = pl.id;
                slot.character = pl.character;
                slot.isAlive = pl.isAlive;
                slot.wins = pl.wins;
                slot.mount = mountStr;
                slot.flagsMask = flagsMask;
                slot.heldPlayerId = heldId;
                slot.isHeldByGlove = heldByGlove;
                slot.activeBombs = pl.activeBombs;
                slot.maxBombs = pl.maxBombs;
                slot.fireRadius = pl.fireRadius;
                slot.speedQ = speedQ;
                slot.curseEffect = pl.curseEffect;
                slot.specQ = specQ;
                slot.mountQ = mountQ;
                slot.abilQ = abilQ;
                slot.respawnQ = respawnQ;
                slot.dmKills = dmKills;
                slot.dmDeaths = dmDeaths;
                slot.touchFlagsMask = touchFlagsMask;
              }
            }

            if (hudDirty) {
              hudInitialized = true;
              lastRoundState = state.roundState;
              lastFloorTime = floorTime;
              lastWinnerId = winnerId;
              lastSdBannerActive = sdBannerActive;
              lastTrackTouch = trackTouchButtons;
              lastActiveHumanId = activeHumanId;
              lastPlayerCount = state.players.length;
              lastDmBlueScore = dmBlueScore;
              lastDmRedScore = dmRedScore;
              lastDmTotalEvents = dmTotalEvents;
              lastDmPendingCount = dmPendingCount;
              lastDmAlertId = dmAlertId;
              lastDmCoinPhase = dmCoinPhase;
              lastDmCoinTimerQ = dmCoinTimerQ;
              lastDmBlueTowerHp = dmBlueTowerHp;
              lastDmRedTowerHp = dmRedTowerHp;
              lastDmActiveOpenTeam = dmActiveOpenTeam;
              lastDmWindowTimerSec = dmWindowTimerSec;
              lastDmDestroyedTeam = dmDestroyedTeam;
              lastDmWinnerAnnounced = dmWinnerAnnounced;
              lastDmTimeOutActive = dmTimeOutActive;
              appResourceManager.publishHudSnapshot({ ...state });
            }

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
          currentScreenRef.current === 'deathmatch_battle') &&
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
  }, [currentScreen, isPaused, transitionWithFade, onCycleCamera]);
}
