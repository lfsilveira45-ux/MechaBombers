/**
 * MechaBombers — 3D Tactical Arena
 * Main Application Screen Router & Composition Root
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameScreen, InputDevice } from './game/types';
import { GameState } from './game/logic';
import {
  DEFAULT_PLAYER_SLOTS,
  PlayerSlotConfig,
  resolveMatchSlots,
  createMatchState,
  createTestRoomState,
} from './game/matchFactory';
import { botBrain } from './game/ai';
import { SceneManager, CameraMode } from './graphics/sceneManager';
import { inputManager } from './game/inputManager';
import { sound } from './audio/soundEngine';
import { TitleScreen } from './ui/TitleScreen';
import { CharacterSelect } from './ui/CharacterSelect';
import { ArenaSelect } from './ui/ArenaSelect';
import { VictoryScreen } from './ui/VictoryScreen';
import { ScreenFade } from './ui/ScreenFade';
import { GameHUD } from './ui/GameHUD';
import { TestRoomToolbar } from './ui/TestRoomToolbar';
import { SettingsModal } from './ui/SettingsModal';
import { HUDCustomizationScreen } from './ui/HUDCustomizationScreen';
import { HowToPlayModal } from './ui/HowToPlayModal';
import { MountsGuideModal } from './ui/MountsGuideModal';
import { EncyclopediaModal } from './ui/EncyclopediaModal';
import { useSpatialNavigation } from './hooks/useSpatialNavigation';
import { useGameSettings } from './hooks/useGameSettings';
import { useBattleLoop } from './hooks/useBattleLoop';
import { useHudLayout } from './hooks/useHudLayout';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<GameScreen>('title');
  const [isPaused, setIsPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHudEditor, setShowHudEditor] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showMountsGuide, setShowMountsGuide] = useState(false);
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);
  const [showGamepad, setShowGamepad] = useState<boolean>(
    () => inputManager.getConnectedGamepads().length === 0
  );

  const isUiActive =
    (currentScreen !== 'battle' && currentScreen !== 'test_room') ||
    isPaused ||
    showSettings ||
    showHudEditor ||
    showHowToPlay ||
    showMountsGuide ||
    showEncyclopedia;
  useSpatialNavigation(isUiActive);

  const { hudLayout, safeRect, updateHudLayout } = useHudLayout();

  const [isFading, setIsFading] = useState<boolean>(false);
  const [fadeDuration, setFadeDuration] = useState<number>(450);

  const [lastWinnerId, setLastWinnerId] = useState<number | null>(null);
  const victoryTransitionTriggeredRef = useRef<boolean>(false);

  const currentScreenRef = useRef<GameScreen>('title');
  const isPausedRef = useRef<boolean>(false);

  useEffect(() => {
    currentScreenRef.current = currentScreen;
  }, [currentScreen]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const transitionWithFade = useCallback((action: () => void, durationMs = 450) => {
    setFadeDuration(durationMs);
    setIsFading(true);
    setTimeout(() => {
      try {
        action();
      } catch (err) {
        console.error('Error during screen transition:', err);
      } finally {
        setTimeout(() => {
          setIsFading(false);
        }, 50);
      }
    }, durationMs);
  }, []);

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const sceneManagerRef = useRef<SceneManager | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const botSpectateTargetRef = useRef<number | null>(null);

  const { settings, settingsRef, handleUpdateSettings } = useGameSettings(sceneManagerRef);

  const gameStateRef = useRef<GameState | null>(null);
  const [hudState, setHudState] = useState<GameState | null>(null);

  const [slots, setSlots] = useState<PlayerSlotConfig[]>(DEFAULT_PLAYER_SLOTS);
  const activeSlotConfigsRef = useRef<PlayerSlotConfig[]>(slots);

  const handleUpdateSlots = useCallback((updatedSlots: PlayerSlotConfig[]) => {
    setSlots(updatedSlots);
    activeSlotConfigsRef.current = updatedSlots;
  }, []);

  // Track controllers detected so they auto-migrate their P1..P6 slot to Human in connection order
  const knownPadIndicesRef = useRef<Set<number>>(new Set());

  const syncAutoDetectedGamepads = useCallback(() => {
    const orderedPads = inputManager.getConnectedGamepads();
    const activeIdxSet = new Set(orderedPads.map((p) => p.index));

    // Forget pads that disconnected so reconnecting them re-triggers auto-human assignment
    knownPadIndicesRef.current.forEach((idx) => {
      if (!activeIdxSet.has(idx)) {
        knownPadIndicesRef.current.delete(idx);
      }
    });

    const newlyDetected = orderedPads.filter((p) => !knownPadIndicesRef.current.has(p.index));
    if (newlyDetected.length === 0) return;

    // Auto-hide virtual touchscreen controls whenever a physical controller is detected
    setShowGamepad(false);
    newlyDetected.forEach((p) => knownPadIndicesRef.current.add(p.index));

    setSlots((prev) => {
      let next = prev.map((s) => ({ ...s }));
      orderedPads.slice(0, 6).forEach((pad, orderPos) => {
        const isNew = newlyDetected.some((np) => np.index === pad.index);
        if (!isNew) return;
        const targetSlotId = orderPos + 1;
        const devKey = `gamepad_${pad.index}` as InputDevice;

        // Release this gamepad from any stale slot before assigning to its connection-order slot
        next = next.map((s) => {
          if (s.id === targetSlotId) {
            return { ...s, isAi: false, inputDevice: devKey };
          }
          if (s.inputDevice === devKey) {
            return { ...s, isAi: true, inputDevice: 'cpu' };
          }
          return s;
        });
      });
      activeSlotConfigsRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    syncAutoDetectedGamepads();
    const onPadConnected = () => {
      setShowGamepad(false);
      syncAutoDetectedGamepads();
    };
    const onPadDisconnected = () => {
      syncAutoDetectedGamepads();
    };
    window.addEventListener('gamepadconnected', onPadConnected);
    window.addEventListener('gamepaddisconnected', onPadDisconnected);

    const intervalId = window.setInterval(() => {
      syncAutoDetectedGamepads();
    }, 450);

    // Re-show touchscreen controls ONLY when the screen is touched again
    const handleTouchScreenRestore = (e: Event) => {
      if (e.type === 'touchstart' || (e as PointerEvent).pointerType === 'touch') {
        setShowGamepad(true);
      }
    };
    window.addEventListener('touchstart', handleTouchScreenRestore, { passive: true, capture: true });
    window.addEventListener('pointerdown', handleTouchScreenRestore, { passive: true, capture: true });

    return () => {
      window.removeEventListener('gamepadconnected', onPadConnected);
      window.removeEventListener('gamepaddisconnected', onPadDisconnected);
      window.removeEventListener('touchstart', handleTouchScreenRestore, true);
      window.removeEventListener('pointerdown', handleTouchScreenRestore, true);
      window.clearInterval(intervalId);
    };
  }, [syncAutoDetectedGamepads]);

  const handleCycleCamera = useCallback(() => {
    const scene = sceneManagerRef.current;
    const state = gameStateRef.current;
    if (!scene) return;

    if (!state) {
      scene.setCameraTargetPlayerId(null);
      const nextMode = scene.cycleCameraMode();
      setCameraMode(nextMode);
      return;
    }

    const humans = state.players.filter((p) => !p.isAi);

    // Battle mode with 2 or more humans: camera switching is disabled (stay in overview)
    if (!state.isTestRoom && humans.length >= 2) {
      botSpectateTargetRef.current = null;
      scene.setCameraTargetPlayerId(null);
      scene.setCameraMode('overview');
      setCameraMode('overview');
      return;
    }

    // All-bot battle (0 humans): cycle bot-by-bot then back to normal arena overview
    if (!state.isTestRoom && humans.length === 0) {
      const aliveBotIds = state.players.filter((p) => p.isAlive).map((p) => p.id);
      if (aliveBotIds.length === 0) {
        botSpectateTargetRef.current = null;
        scene.setCameraTargetPlayerId(null);
        scene.setCameraMode('overview');
        setCameraMode('overview');
        return;
      }

      const cycleList: (number | null)[] = [...aliveBotIds, null];
      const currentTarget = botSpectateTargetRef.current;
      const curIdx = currentTarget === null ? -1 : aliveBotIds.indexOf(currentTarget);
      const nextTarget =
        curIdx >= 0
          ? cycleList[(curIdx + 1) % cycleList.length]
          : aliveBotIds[0];

      botSpectateTargetRef.current = nextTarget;
      if (nextTarget === null) {
        scene.setCameraTargetPlayerId(null);
        scene.setCameraMode('overview');
        setCameraMode('overview');
      } else {
        scene.setCameraTargetPlayerId(nextTarget);
        scene.setCameraMode('tactical');
        setCameraMode('tactical');
      }
      return;
    }

    // Test Room OR single-human battle: cycle Overview -> Tactical -> Action around the human player
    const focusId = humans[0]?.id ?? 1;
    const nextMode = scene.cycleCameraMode();
    if (nextMode === 'overview') {
      scene.setCameraTargetPlayerId(null);
    } else {
      scene.setCameraTargetPlayerId(focusId);
    }
    setCameraMode(nextMode);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyC' || e.key.toLowerCase() === 'c') {
        if (
          (currentScreenRef.current !== 'battle' && currentScreenRef.current !== 'test_room') ||
          isPausedRef.current ||
          inputManager.isUiNavigationSuppressed()
        ) {
          return;
        }
        if ((e.target as HTMLElement)?.tagName !== 'INPUT') {
          handleCycleCamera();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCycleCamera]);

  const returnToTitle = useCallback(() => {
    sound.stopMusic();
    sound.startMusic('title');
    if (gameStateRef.current) {
      gameStateRef.current.players.forEach((p) => {
        p.wins = 0;
      });
    }
    currentScreenRef.current = 'title';
    setCurrentScreen('title');
  }, []);

  const startMatch = useCallback(
    (configuredSlots: PlayerSlotConfig[]) => {
      victoryTransitionTriggeredRef.current = false;
      const guaranteedSlots = resolveMatchSlots(configuredSlots, activeSlotConfigsRef.current);
      activeSlotConfigsRef.current = guaranteedSlots;

      const newState = createMatchState(guaranteedSlots, settings);

      botBrain.reset();
      gameStateRef.current = newState;
      setHudState({ ...newState });

      currentScreenRef.current = 'battle';
      isPausedRef.current = false;
      setCurrentScreen('battle');
      setIsPaused(false);
      botSpectateTargetRef.current = null;
      setCameraMode('overview');

      if (sceneManagerRef.current) {
        try {
          sceneManagerRef.current.setCameraTargetPlayerId(null);
          sceneManagerRef.current.setCameraMode('overview');
          sceneManagerRef.current.rebuildArena(settings.theme || 'meadow', newState);
          sceneManagerRef.current.updateCameraPosition();
          sceneManagerRef.current.sync(newState, 0);
        } catch (err) {
          console.warn('Safe catch in rebuildArena during startMatch:', err);
        }
      }
    },
    [settings]
  );

  const restartRound = useCallback(() => {
    victoryTransitionTriggeredRef.current = false;
    if (!gameStateRef.current) return;

    const newState = createMatchState(
      activeSlotConfigsRef.current,
      settings,
      gameStateRef.current.players
    );

    botBrain.reset();
    gameStateRef.current = newState;
    setHudState({ ...newState });
    isPausedRef.current = false;
    setIsPaused(false);

    if (sceneManagerRef.current) {
      try {
        sceneManagerRef.current.rebuildArena(settings.theme || 'meadow', newState);
        sceneManagerRef.current.updateCameraPosition();
        sceneManagerRef.current.sync(newState, 0);
      } catch (err) {
        console.warn('Safe catch in rebuildArena during restartRound:', err);
      }
    }
  }, [settings]);

  const enterTestRoom = useCallback(() => {
    victoryTransitionTriggeredRef.current = false;
    const initialChar = slots[0]?.character || 'vektor';
    const newState = createTestRoomState(settings, initialChar);

    botBrain.reset();
    gameStateRef.current = newState;
    setHudState({ ...newState });

    currentScreenRef.current = 'test_room';
    isPausedRef.current = false;
    setCurrentScreen('test_room');
    setIsPaused(false);

    if (sceneManagerRef.current) {
      try {
        sceneManagerRef.current.rebuildArena('test_room', newState);
        sceneManagerRef.current.updateCameraPosition();
        sceneManagerRef.current.sync(newState, 0);
      } catch (err) {
        console.warn('Safe catch in rebuildArena during enterTestRoom:', err);
      }
    }
  }, [settings, slots]);

  const resetTestRoom = useCallback(() => {
    const activeChar = gameStateRef.current?.players[0]?.character || slots[0]?.character || 'vektor';
    const newState = createTestRoomState(settings, activeChar);
    botBrain.reset();
    gameStateRef.current = newState;
    setHudState({ ...newState });
    isPausedRef.current = false;
    setIsPaused(false);

    if (sceneManagerRef.current) {
      try {
        sceneManagerRef.current.rebuildArena('test_room', newState);
        sceneManagerRef.current.updateCameraPosition();
        sceneManagerRef.current.sync(newState, 0);
      } catch (err) {
        console.warn('Safe catch in rebuildArena during resetTestRoom:', err);
      }
    }
  }, [settings, slots]);

  const syncTestRoomHud = useCallback(() => {
    if (gameStateRef.current) {
      setHudState({ ...gameStateRef.current });
    }
  }, []);

  const handleToggleGamepad = useCallback(() => {
    setShowGamepad((prev) => !prev);
  }, []);

  useBattleLoop({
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
    onCycleCamera: handleCycleCamera,
  });

  // Unified BGM Music Controller across screen transitions
  useEffect(() => {
    if (currentScreen === 'title') {
      sound.startMusic('title');
    } else if (currentScreen === 'character_select' || currentScreen === 'arena_select') {
      sound.startMusic('character_select');
    } else if (currentScreen === 'battle' || currentScreen === 'test_room') {
      sound.startMusic('battle', currentScreen === 'test_room' ? 'test_room' : settings.theme);
    } else if (currentScreen === 'round_victory' || currentScreen === 'battle_champion') {
      sound.startMusic('victory');
    }
  }, [currentScreen, settings.theme]);

  const isPlayableViewport = currentScreen === 'battle' || currentScreen === 'test_room';
  const humanPlayerCount = hudState ? hudState.players.filter((p) => !p.isAi).length : 1;
  const canCycleCamera = currentScreen === 'test_room' || humanPlayerCount < 2;

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden mb-bg-ice text-[#0A1D3B] select-none">
      {/* 3D WebGL Canvas Layer */}
      <div
        ref={canvasContainerRef}
        className={isPlayableViewport ? 'absolute inset-0 w-full h-full z-0 block' : 'hidden'}
      />

      {/* Screen 1: Title Screen */}
      {currentScreen === 'title' && (
        <div className="absolute inset-0 z-10">
          <TitleScreen
            settings={settings}
            onStartBattle={() => transitionWithFade(() => setCurrentScreen('character_select'))}
            onSelectStage={() => transitionWithFade(() => setCurrentScreen('character_select'))}
            onOpenSettings={() => setShowSettings(true)}
            onOpenEncyclopedia={() => setShowEncyclopedia(true)}
            onOpenTestRoom={() => transitionWithFade(enterTestRoom)}
          />
        </div>
      )}

      {/* Screen 2: Character Selection & Configuration */}
      {currentScreen === 'character_select' && (
        <div className="absolute inset-0 z-10">
          <CharacterSelect
            settings={settings}
            slots={slots}
            onUpdateSlots={handleUpdateSlots}
            onAdvanceToArenaSelect={() => transitionWithFade(() => setCurrentScreen('arena_select'))}
            onBack={() => transitionWithFade(() => setCurrentScreen('title'))}
          />
        </div>
      )}

      {/* Screen 3: Arena Selection & Configuration */}
      {currentScreen === 'arena_select' && (
        <div className="absolute inset-0 z-10">
          <ArenaSelect
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            slots={slots}
            onUpdateSlots={handleUpdateSlots}
            onStartBattle={() => {
              transitionWithFade(() => {
                startMatch(slots);
              });
            }}
            onBack={() => transitionWithFade(() => setCurrentScreen('character_select'))}
          />
        </div>
      )}

      {/* Screen 4: Battle & Test Room Overlays */}
      {isPlayableViewport && hudState && (
        <div className="absolute inset-0 z-10 pointer-events-none">
          <GameHUD
            state={hudState}
            hudLayout={hudLayout}
            safeRect={safeRect}
            onUpdateHudLayout={updateHudLayout}
            onPauseToggle={setIsPaused}
            isPaused={isPaused}
            onRestartRound={currentScreen === 'test_room' ? resetTestRoom : restartRound}
            onRematchMatch={() => startMatch(activeSlotConfigsRef.current)}
            onReturnToTitle={returnToTitle}
            showGamepad={showGamepad}
            onToggleGamepad={handleToggleGamepad}
            cameraMode={cameraMode}
            canCycleCamera={canCycleCamera}
            onCycleCamera={handleCycleCamera}
            playerDevices={slots.reduce(
              (acc, s) => ({ ...acc, [s.id]: s.inputDevice }),
              {} as Record<number, InputDevice>
            )}
            onUpdatePlayerDevice={(playerId, device) => {
              const updated = slots.map((s) => (s.id === playerId ? { ...s, inputDevice: device } : s));
              handleUpdateSlots(updated);
              if (gameStateRef.current) {
                const target = gameStateRef.current.players.find((p) => p.id === playerId);
                if (target) target.inputDevice = device;
              }
            }}
          />

          {currentScreen === 'test_room' && !isPaused && gameStateRef.current && (
            <TestRoomToolbar
              gameState={gameStateRef.current}
              hudPlayer={hudState.players[0]}
              isPt={settings.language === 'pt'}
              onSyncHud={syncTestRoomHud}
              onResetRoom={resetTestRoom}
              onExitTestRoom={() => transitionWithFade(returnToTitle)}
            />
          )}
        </div>
      )}

      {/* Screen 5 & 6: Round Victory & Battle Champion */}
      {(currentScreen === 'round_victory' || currentScreen === 'battle_champion') && gameStateRef.current && (
        <div className="absolute inset-0 z-20">
          <VictoryScreen
            state={gameStateRef.current}
            winnerPlayerId={lastWinnerId}
            isMatchChampion={currentScreen === 'battle_champion'}
            onRoundComplete={() => {
              transitionWithFade(() => {
                restartRound();
                currentScreenRef.current = 'battle';
                setCurrentScreen('battle');
              });
            }}
            onMatchComplete={() => {
              transitionWithFade(() => {
                returnToTitle();
              });
            }}
          />
        </div>
      )}

      <ScreenFade active={isFading} durationMs={fadeDuration} />

      {showSettings && !showHudEditor && (
        <SettingsModal
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onClose={() => setShowSettings(false)}
          onOpenHudEditor={() => {
            setShowSettings(false);
            setShowHudEditor(true);
          }}
          playerDevices={slots.reduce(
            (acc, s) => ({ ...acc, [s.id]: s.inputDevice }),
            {} as Record<number, InputDevice>
          )}
          onUpdatePlayerDevice={(playerId, device) => {
            const updated = slots.map((s) => (s.id === playerId ? { ...s, inputDevice: device } : s));
            handleUpdateSlots(updated);
          }}
        />
      )}

      {showHudEditor && (
        <HUDCustomizationScreen
          theme={settings.theme || 'factory'}
          initialLayout={hudLayout}
          safeRect={safeRect}
          isPt={settings.language === 'pt'}
          onSaveLayout={updateHudLayout}
          onClose={() => {
            setShowHudEditor(false);
            setShowSettings(true);
          }}
        />
      )}

      {showHowToPlay && (
        <HowToPlayModal settings={settings} onClose={() => setShowHowToPlay(false)} />
      )}

      {showMountsGuide && (
        <MountsGuideModal settings={settings} onClose={() => setShowMountsGuide(false)} />
      )}

      {showEncyclopedia && (
        <EncyclopediaModal settings={settings} onClose={() => setShowEncyclopedia(false)} />
      )}

      {settings.showScanlines && (
        <div className="absolute inset-0 pointer-events-none scanlines z-30" />
      )}
    </main>
  );
}
