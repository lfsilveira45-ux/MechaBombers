/**
 * MechaBombers — 3D Tactical Arena
 * Main Application Screen Router & Composition Root
 */

import React, { Suspense, lazy, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { ArenaTheme, CharacterId, GameScreen, GameSettings, InputDevice } from './game/types';
import { GameState, rebuildItemRegistry } from './game/logic';
import {
  DEFAULT_PLAYER_SLOTS,
  PlayerSlotConfig,
  VALID_CHARACTER_IDS,
  resolveMatchSlots,
  createMatchState,
  createTestRoomState,
} from './game/matchFactory';
import { botBrain } from './game/ai';
import {
  DeathmatchArenaId,
  DeathmatchParticipantConfig,
  DeathmatchSettings,
  createDeathmatchMatchState,
  createDefaultDeathmatchSettings,
  triggerDefenseCoinToss,
} from './game/deathmatch';
import { getStorySectorDef } from './game/story/storyData';
import {
  createNewStorySave,
  loadStorySave,
  saveStoryCampaign,
} from './game/story/storyStorage';
import {
  createStoryMatchState,
  createStoryShipInteriorState,
  enterStorySpaceship,
} from './game/story/storyEngine';
import { storyBotBrain } from './game/story/storyAi';
import type { StoryCampaignSave, StorySectorId } from './game/story/storyTypes';
import { onlineSession, OnlineRoomState } from './game/online/onlineSession';
import { SceneManager, CameraMode } from './graphics/sceneManager';
import { inputManager } from './game/inputManager';
import { initGameAudioBridge, disposeGameAudioBridge, uiAudio } from './audio/gameAudioBridge';
import { sessionCoordinator } from './core/sessionCoordinator';
import { hudSnapshotStore } from './game/hud/hudSnapshotStore';
import { TitleScreen } from './ui/TitleScreen';
import { ScreenFade } from './ui/ScreenFade';
import { LoadingOverlay } from './ui/LoadingOverlay';
import { appResourceManager } from './graphics/appResourceManager';
import { useSpatialNavigation } from './hooks/useSpatialNavigation';
import { useGameSettings } from './hooks/useGameSettings';
import { useBattleLoop } from './hooks/useBattleLoop';
import { useHudLayout } from './hooks/useHudLayout';

import { ModeSelectScreen, type PlayableGameMode } from './ui/ModeSelectScreen';

function retryImport<T>(loader: () => Promise<T>, retries = 2): Promise<T> {
  return loader().catch((err) => {
    if (retries <= 0) throw err;
    return new Promise<T>((resolve) => {
      window.setTimeout(resolve, 300);
    }).then(() => retryImport(loader, retries - 1));
  });
}

const loadSlotSetup = () => retryImport(() => import('./ui/SlotSetupScreen'));
const loadCharacterSelect = () => retryImport(() => import('./ui/CharacterSelect'));
const loadMatchConfig = () => retryImport(() => import('./ui/MatchConfigScreen'));
const loadArenaSelect = () => retryImport(() => import('./ui/ArenaSelect'));
const loadDmArenaSelect = () => retryImport(() => import('./ui/DeathmatchArenaSelect'));
const loadBattleHudOverlay = () => retryImport(() => import('./ui/BattleHudOverlay'));
const loadVictoryScreen = () => retryImport(() => import('./ui/VictoryScreen'));
const loadDeathmatchSetup = () => retryImport(() => import('./ui/DeathmatchSetupScreen'));
const loadDeathmatchVictory = () => retryImport(() => import('./ui/DeathmatchVictoryScreen'));
const loadOnlineLobby = () => retryImport(() => import('./ui/OnlineLobbyScreen'));
const loadStorySetup = () => retryImport(() => import('./ui/story/StorySetupScreen'));
const loadStoryShipBridge = () => retryImport(() => import('./ui/story/StoryShipBridgeScreen'));

const OnlineLobbyScreen = lazy(() =>
  loadOnlineLobby().then((m) => ({ default: m.OnlineLobbyScreen }))
);
const StorySetupScreen = lazy(() =>
  loadStorySetup().then((m) => ({ default: m.StorySetupScreen }))
);
const StoryShipBridgeScreen = lazy(() =>
  loadStoryShipBridge().then((m) => ({ default: m.StoryShipBridgeScreen }))
);
const SlotSetupScreen = lazy(() =>
  loadSlotSetup().then((m) => ({ default: m.SlotSetupScreen }))
);
const CharacterSelect = lazy(() =>
  loadCharacterSelect().then((m) => ({ default: m.CharacterSelect }))
);
const MatchConfigScreen = lazy(() =>
  loadMatchConfig().then((m) => ({ default: m.MatchConfigScreen }))
);
const ArenaSelect = lazy(() =>
  loadArenaSelect().then((m) => ({ default: m.ArenaSelect }))
);
const DeathmatchArenaSelect = lazy(() =>
  loadDmArenaSelect().then((m) => ({ default: m.DeathmatchArenaSelect }))
);
const BattleHudOverlay = lazy(() =>
  loadBattleHudOverlay().then((m) => ({ default: m.BattleHudOverlay }))
);
const VictoryScreen = lazy(() =>
  loadVictoryScreen().then((m) => ({ default: m.VictoryScreen }))
);
const DeathmatchSetupScreen = lazy(() =>
  loadDeathmatchSetup().then((m) => ({ default: m.DeathmatchSetupScreen }))
);
const DeathmatchVictoryScreen = lazy(() =>
  loadDeathmatchVictory().then((m) => ({ default: m.DeathmatchVictoryScreen }))
);
const SettingsModal = lazy(() =>
  import('./ui/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const HUDCustomizationScreen = lazy(() =>
  import('./ui/HUDCustomizationScreen').then((m) => ({ default: m.HUDCustomizationScreen }))
);
const HowToPlayModal = lazy(() =>
  import('./ui/HowToPlayModal').then((m) => ({ default: m.HowToPlayModal }))
);
const MountsGuideModal = lazy(() =>
  import('./ui/MountsGuideModal').then((m) => ({ default: m.MountsGuideModal }))
);
const EncyclopediaModal = lazy(() =>
  import('./ui/EncyclopediaModal').then((m) => ({ default: m.EncyclopediaModal }))
);

const DEFAULT_STORY_DEVICES: InputDevice[] = [
  'keyboard_1',
  'keyboard_2',
  'gamepad_0',
  'gamepad_1',
  'gamepad_2',
  'gamepad_3',
];

function buildStorySlotsFromParty(
  party: CharacterId[],
  prevSlots: PlayerSlotConfig[] = []
): PlayerSlotConfig[] {
  return party.map((character, idx) => {
    const id = idx + 1;
    const prev = prevSlots.find((s) => s.id === id);
    return {
      id,
      enabled: true,
      isAi: false,
      character,
      isRandom: false,
      aiDifficulty: 'medium',
      inputDevice: prev?.inputDevice || DEFAULT_STORY_DEVICES[idx] || 'gamepad_0',
    };
  });
}

function buildStoryDeviceMap(storySlots: PlayerSlotConfig[]): Record<number, InputDevice> {
  const map: Record<number, InputDevice> = {
    1: 'keyboard_1',
    2: 'keyboard_2',
    3: 'gamepad_0',
    4: 'gamepad_1',
    5: 'gamepad_2',
    6: 'gamepad_3',
  };
  for (const slot of storySlots) {
    if (slot.inputDevice) {
      map[slot.id] = slot.inputDevice;
    }
  }
  return map;
}

function waitAnimationFrames(frameCount = 2): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    const fallbackTimer = window.setTimeout(finish, 260);
    let remaining = Math.max(1, frameCount);
    const step = () => {
      if (settled) return;
      remaining--;
      if (remaining <= 0) {
        window.clearTimeout(fallbackTimer);
        finish();
      } else {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  });
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<GameScreen>('title');
  const [selectedGameMode, setSelectedGameMode] = useState<PlayableGameMode>('battle');
  const [isPaused, setIsPaused] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHudEditor, setShowHudEditor] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showMountsGuide, setShowMountsGuide] = useState(false);
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);
  const [showGamepad, setShowGamepad] = useState<boolean>(
    () => inputManager.getConnectedGamepads().length === 0
  );
  const showGamepadRef = useRef<boolean>(showGamepad);
  useEffect(() => {
    showGamepadRef.current = showGamepad;
  }, [showGamepad]);

  const [matchLoadError, setMatchLoadError] = useState<string | null>(null);
  const loadTokenRef = useRef<number>(0);
  const pendingRetryRef = useRef<(() => void) | null>(null);

  const [isFading, setIsFading] = useState<boolean>(false);
  const [fadeDuration, setFadeDuration] = useState<number>(420);
  const fadeTokenRef = useRef<number>(0);
  const charSelectReadyResolverRef = useRef<(() => void) | null>(null);

  const [storySave, setStorySave] = useState<StoryCampaignSave | null>(() => loadStorySave());
  const storySaveRef = useRef<StoryCampaignSave | null>(storySave);
  useEffect(() => {
    storySaveRef.current = storySave;
  }, [storySave]);

  const [storySelectionActive, setStorySelectionActive] = useState(false);
  const [storyPlayerCount, setStoryPlayerCount] = useState<number>(() => {
    const saved = loadStorySave();
    const count = saved?.partyCharacters?.length || saved?.playerCount || 1;
    return Math.max(1, Math.min(6, count));
  });
  const [storySlots, setStorySlots] = useState<PlayerSlotConfig[]>(() => {
    const saved = loadStorySave();
    const party =
      saved?.partyCharacters && saved.partyCharacters.length > 0
        ? saved.partyCharacters
        : [saved?.pilotCharacter || 'vektor'];
    return buildStorySlotsFromParty(party);
  });
  const storySlotsRef = useRef<PlayerSlotConfig[]>(storySlots);
  useEffect(() => {
    storySlotsRef.current = storySlots;
  }, [storySlots]);

  const [storyBridgeModalOpen, setStoryBridgeModalOpen] = useState(false);
  const storyBridgeModalOpenRef = useRef(false);
  const handleStationModalChange = useCallback((isOpen: boolean) => {
    storyBridgeModalOpenRef.current = isOpen;
    setStoryBridgeModalOpen(isOpen);
  }, []);

  const isUiActive =
    (currentScreen !== 'battle' &&
      currentScreen !== 'test_room' &&
      currentScreen !== 'deathmatch_battle' &&
      currentScreen !== 'story_play' &&
      !(currentScreen === 'story_bridge' && !storyBridgeModalOpen)) ||
    isPaused ||
    matchLoadError !== null ||
    showSettings ||
    showHudEditor ||
    showHowToPlay ||
    showMountsGuide ||
    showEncyclopedia;
  useSpatialNavigation(isUiActive);

  const { hudLayout, safeRect, updateHudLayout } = useHudLayout();

  const [lastWinnerId, setLastWinnerId] = useState<number | null>(null);
  const victoryTransitionTriggeredRef = useRef<boolean>(false);

  const currentScreenRef = useRef<GameScreen>('title');
  const isPausedRef = useRef<boolean>(false);

  useEffect(() => {
    currentScreenRef.current = currentScreen;
    sessionCoordinator.setCurrentScreen(currentScreen);
    if (
      currentScreen !== 'battle' &&
      currentScreen !== 'test_room' &&
      currentScreen !== 'deathmatch_battle' &&
      currentScreen !== 'story_play' &&
      currentScreen !== 'story_bridge'
    ) {
      sessionCoordinator.trimAllIdlePools(0.25);
    }
  }, [currentScreen]);

  useEffect(() => {
    initGameAudioBridge();
    const handleTabHide = () => {
      if (document.hidden) {
        sessionCoordinator.trimAllIdlePools(0.25);
      }
    };
    document.addEventListener('visibilitychange', handleTabHide);
    return () => {
      fadeTokenRef.current++;
      charSelectReadyResolverRef.current?.();
      charSelectReadyResolverRef.current = null;
      document.removeEventListener('visibilitychange', handleTabHide);
      disposeGameAudioBridge();
    };
  }, []);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const sceneManagerRef = useRef<SceneManager | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraMode>('overview');
  const botSpectateTargetRef = useRef<number | null>(null);

  const { settings, settingsRef, handleUpdateSettings } = useGameSettings(sceneManagerRef);

  const handleCharacterGridReady = useCallback(() => {
    if (charSelectReadyResolverRef.current) {
      charSelectReadyResolverRef.current();
      charSelectReadyResolverRef.current = null;
    }
  }, []);

  const preloadTransitionTarget = useCallback(
    (targetScreen?: GameScreen): Promise<unknown> => {
      if (targetScreen === 'mode_select') {
        return Promise.resolve();
      }
      if (targetScreen === 'slot_setup') {
        return loadSlotSetup();
      }
      if (targetScreen === 'character_select') {
        return Promise.all([
          loadCharacterSelect(),
          appResourceManager.preloadAllCharactersForSelect(),
        ]);
      }
      if (targetScreen === 'match_config') {
        return loadMatchConfig();
      }
      if (targetScreen === 'arena_select') {
        const theme = settingsRef.current.theme || 'meadow';
        return Promise.all([
          loadArenaSelect(),
          appResourceManager.preloadArenaAssets(theme),
        ]);
      }
      if (targetScreen === 'dm_arena_select') {
        const theme = deathmatchSettingsRef.current.arenaId || 'meadow';
        return Promise.all([
          loadDmArenaSelect(),
          appResourceManager.preloadArenaAssets(theme),
        ]);
      }
      if (targetScreen === 'deathmatch_setup') {
        return loadDeathmatchSetup();
      }
      if (targetScreen === 'online_lobby') {
        return loadOnlineLobby();
      }
      if (targetScreen === 'story_setup') {
        return loadStorySetup();
      }
      if (targetScreen === 'story_bridge') {
        return loadStoryShipBridge();
      }
      if (targetScreen === 'deathmatch_victory') {
        return loadDeathmatchVictory();
      }
      if (targetScreen === 'round_victory' || targetScreen === 'battle_champion') {
        return loadVictoryScreen();
      }
      if (
        targetScreen === 'battle' ||
        targetScreen === 'test_room' ||
        targetScreen === 'deathmatch_battle' ||
        targetScreen === 'story_play'
      ) {
        return loadBattleHudOverlay();
      }
      return Promise.resolve();
    },
    [settingsRef]
  );

  const transitionWithFade = useCallback(
    (action: () => void, durationMs = 420, targetScreen?: GameScreen) => {
      const token = ++fadeTokenRef.current;
      loadTokenRef.current++;
      setMatchLoadError(null);
      setFadeDuration(durationMs);
      setIsFading(true);

      const fadeOutPromise = new Promise<void>((resolve) => {
        window.setTimeout(resolve, durationMs + 32);
      });
      const preloadPromise = preloadTransitionTarget(targetScreen).catch(() => {});

      void Promise.all([fadeOutPromise, preloadPromise]).then(async () => {
        if (fadeTokenRef.current !== token) return;

        let readinessPromise: Promise<void> = Promise.resolve();
        if (targetScreen === 'character_select') {
          charSelectReadyResolverRef.current?.();
          readinessPromise = new Promise<void>((resolve) => {
            let settled = false;
            const finish = () => {
              if (settled) return;
              settled = true;
              resolve();
            };
            charSelectReadyResolverRef.current = finish;
            window.setTimeout(finish, 1400);
          });
        }

        try {
          action();
        } catch (err) {
          console.error('Error during screen transition:', err);
          charSelectReadyResolverRef.current?.();
          charSelectReadyResolverRef.current = null;
        }

        await readinessPromise;
        if (fadeTokenRef.current !== token) return;

        // Wait for React commit, Suspense resolution, and painted WebGL frame under pure black fade
        await waitAnimationFrames(2);
        if (fadeTokenRef.current !== token) return;
        setIsFading(false);
      });
    },
    [preloadTransitionTarget]
  );

  const gameStateRef = useRef<GameState | null>(null);

  const [slots, setSlots] = useState<PlayerSlotConfig[]>(DEFAULT_PLAYER_SLOTS);
  const activeSlotConfigsRef = useRef<PlayerSlotConfig[]>(slots);

  const [deathmatchSettings, setDeathmatchSettings] = useState<DeathmatchSettings>(() =>
    createDefaultDeathmatchSettings()
  );
  const deathmatchSettingsRef = useRef<DeathmatchSettings>(deathmatchSettings);
  useEffect(() => {
    deathmatchSettingsRef.current = deathmatchSettings;
  }, [deathmatchSettings]);

  const handleUpdateSlots = useCallback((updatedSlots: PlayerSlotConfig[]) => {
    setSlots(updatedSlots);
    activeSlotConfigsRef.current = updatedSlots;
  }, []);

  // Track controllers detected so they auto-migrate their P1..P6 slot to Human in connection order
  const knownPadIndicesRef = useRef<Set<number>>(new Set());
  const lastPadSignatureRef = useRef<string>('');

  const syncAutoDetectedGamepads = useCallback(() => {
    const orderedPads = inputManager.getConnectedGamepads();
    let padSig = '';
    for (let i = 0; i < orderedPads.length; i++) {
      padSig += (i > 0 ? ',' : '') + orderedPads[i].index;
    }
    if (padSig === lastPadSignatureRef.current) return;
    lastPadSignatureRef.current = padSig;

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

    const humans = onlineSession.isOnlineMatch()
      ? state.players.filter((p) => !p.isAi && onlineSession.isLocalPlayer(p.id))
      : state.players.filter((p) => !p.isAi);

    // Battle mode with 2 or more local humans: camera switching is disabled (stay in overview)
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

    // Story Mode:
    // - Inside Space Station: cycle Action -> Tactical -> Far -> Overview (Full Base!)
    // - On Planets: cycle Action -> Tactical -> Far (Arena auto-fits automatically if enabled in Settings)
    if (state.story) {
      const cur = scene.getCameraMode();
      let nextStoryMode: CameraMode;
      if (state.story.isShipInterior) {
        if (cur === 'action') nextStoryMode = 'tactical';
        else if (cur === 'tactical') nextStoryMode = 'far';
        else if (cur === 'far') nextStoryMode = 'overview';
        else nextStoryMode = 'action';
      } else {
        if (cur === 'action') nextStoryMode = 'tactical';
        else if (cur === 'tactical') nextStoryMode = 'far';
        else nextStoryMode = 'action';
      }
      scene.setCameraTargetPlayerId(1);
      scene.setCameraMode(nextStoryMode);
      setCameraMode(nextStoryMode);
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
          (currentScreenRef.current !== 'battle' &&
            currentScreenRef.current !== 'test_room' &&
            currentScreenRef.current !== 'deathmatch_battle' &&
            currentScreenRef.current !== 'story_play' &&
            currentScreenRef.current !== 'story_bridge') ||
          isPausedRef.current ||
          storyBridgeModalOpenRef.current ||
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

  const prepareAndEnterArena = useCallback(
    async (
      targetTheme: ArenaTheme,
      newState: GameState,
      targetScreen: 'battle' | 'test_room' | 'deathmatch_battle' | 'story_play' | 'story_bridge',
      retryFn: () => void,
      resetCameraOverview: boolean
    ) => {
      const token = ++loadTokenRef.current;
      const fadeToken = ++fadeTokenRef.current;
      pendingRetryRef.current = retryFn;
      setMatchLoadError(null);

      // Pure black fade-out (zero loading bar window)
      const fadeOutMs = 380;
      setFadeDuration(fadeOutMs);
      setIsFading(true);

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, fadeOutMs + 32);
      });

      if (loadTokenRef.current !== token || fadeTokenRef.current !== fadeToken) return;

      try {
        await Promise.all([
          appResourceManager.prepareMatchResources({
            theme: targetTheme,
            characters: newState.players.map((p) => p.character),
          }),
          loadBattleHudOverlay(),
        ]);

        if (loadTokenRef.current !== token || fadeTokenRef.current !== fadeToken) return;

        if (sceneManagerRef.current) {
          if (newState.story) {
            sceneManagerRef.current.setCameraTargetPlayerId(1);
            sceneManagerRef.current.setCameraMode('tactical');
          } else if (resetCameraOverview) {
            sceneManagerRef.current.setCameraTargetPlayerId(null);
            sceneManagerRef.current.setCameraMode('overview');
          }
          await sceneManagerRef.current.rebuildArenaAsync(targetTheme, newState);
          if (loadTokenRef.current !== token || fadeTokenRef.current !== fadeToken) return;
          sceneManagerRef.current.updateCameraPosition();
          sceneManagerRef.current.sync(newState, 0);
        }

        if (loadTokenRef.current !== token || fadeTokenRef.current !== fadeToken) return;

        botBrain.reset();
        storyBotBrain.reset();
        gameStateRef.current = newState;
        victoryTransitionTriggeredRef.current = false;
        hudSnapshotStore.publishHudSnapshot({ ...newState });

        if (newState.story) {
          botSpectateTargetRef.current = null;
          setCameraMode('tactical');
        } else if (resetCameraOverview) {
          botSpectateTargetRef.current = null;
          setCameraMode('overview');
        }
        isPausedRef.current = false;
        setIsPaused(false);
        currentScreenRef.current = targetScreen;
        setCurrentScreen(targetScreen);
        await waitAnimationFrames(2);
        if (loadTokenRef.current !== token || fadeTokenRef.current !== fadeToken) return;
        sceneManagerRef.current?.onResize();
        sceneManagerRef.current?.sync(newState, 0);
        setIsFading(false);
      } catch (err) {
        if (loadTokenRef.current !== token || fadeTokenRef.current !== fadeToken) return;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('Error preparing match resources:', err);
        setIsFading(false);
        setMatchLoadError(msg || 'Erro desconhecido ao carregar arena.');
      }
    },
    []
  );

  const returnToTitle = useCallback(() => {
    loadTokenRef.current++;
    pendingRetryRef.current = null;
    setMatchLoadError(null);
    onlineSession.endOnlineMatchSession();
    uiAudio.stopMusic();
    uiAudio.startMusic('title');
    if (gameStateRef.current) {
      gameStateRef.current.players.forEach((p) => {
        p.wins = 0;
      });
    }
    sceneManagerRef.current?.releaseInactiveMatchResources();
    setStorySelectionActive(false);
    currentScreenRef.current = 'title';
    setCurrentScreen('title');
  }, []);

  const startMatch = useCallback(
    (configuredSlots: PlayerSlotConfig[]) => {
      victoryTransitionTriggeredRef.current = false;
      const guaranteedSlots = resolveMatchSlots(configuredSlots, activeSlotConfigsRef.current);
      activeSlotConfigsRef.current = guaranteedSlots;

      const theme = settings.theme || 'meadow';
      const newState = createMatchState(guaranteedSlots, settings);
      void prepareAndEnterArena(
        theme,
        newState,
        'battle',
        () => startMatch(guaranteedSlots),
        true
      );
    },
    [settings, prepareAndEnterArena]
  );

  const restartRound = useCallback(() => {
    victoryTransitionTriggeredRef.current = false;
    if (!gameStateRef.current) return;

    if (onlineSession.isOnlineMatch()) {
      if (!onlineSession.isHost()) {
        // Guests wait for Host's match_init for the next round
        return;
      }
      const prevState = gameStateRef.current;
      const matchSettings = prevState.settings;
      const theme = matchSettings.theme || 'meadow';
      const roundSlots: PlayerSlotConfig[] = prevState.players.map((p) => ({
        id: p.id,
        enabled: true,
        isAi: p.isAi,
        character: p.character,
        isRandom: false,
        aiDifficulty: p.aiDifficulty,
        inputDevice: p.inputDevice,
      }));
      const newState = createMatchState(roundSlots, matchSettings, prevState.players);
      newState.players.forEach((p) => {
        const old = prevState.players.find((op) => op.id === p.id);
        if (old?.name) p.name = old.name;
      });
      onlineSession.rebindLocalInputDevices(newState);
      onlineSession.sendMatchInit(newState);
      void prepareAndEnterArena(theme, newState, 'battle', () => restartRound(), false);
      return;
    }

    const theme = settings.theme || 'meadow';
    const newState = createMatchState(
      activeSlotConfigsRef.current,
      settings,
      gameStateRef.current.players
    );
    void prepareAndEnterArena(theme, newState, 'battle', () => restartRound(), false);
  }, [settings, prepareAndEnterArena]);

  const enterTestRoom = useCallback(() => {
    victoryTransitionTriggeredRef.current = false;
    const initialChar = slots[0]?.character || 'vektor';
    const newState = createTestRoomState(settings, initialChar);
    void prepareAndEnterArena('test_room', newState, 'test_room', () => enterTestRoom(), true);
  }, [settings, slots, prepareAndEnterArena]);

  const resetTestRoom = useCallback(() => {
    const activeChar = gameStateRef.current?.players[0]?.character || slots[0]?.character || 'vektor';
    const newState = createTestRoomState(settings, activeChar);
    void prepareAndEnterArena('test_room', newState, 'test_room', () => resetTestRoom(), false);
  }, [settings, slots, prepareAndEnterArena]);

  const syncTestRoomHud = useCallback(() => {
    if (gameStateRef.current) {
      hudSnapshotStore.publishHudSnapshot({ ...gameStateRef.current });
    }
  }, []);

  const handleToggleGamepad = useCallback(() => {
    setShowGamepad((prev) => !prev);
  }, []);

  const playerDevices = useMemo(() => {
    const isStoryScreen =
      currentScreen === 'story_play' ||
      currentScreen === 'story_bridge' ||
      currentScreen === 'story_setup' ||
      (currentScreen === 'character_select' && storySelectionActive);
    if (isStoryScreen) {
      return buildStoryDeviceMap(storySlots);
    }
    const isTeamScreen =
      currentScreen === 'deathmatch_battle' ||
      currentScreen === 'deathmatch_setup' ||
      currentScreen === 'deathmatch_victory' ||
      currentScreen === 'dm_arena_select' ||
      ((currentScreen === 'slot_setup' ||
        currentScreen === 'character_select' ||
        currentScreen === 'match_config') &&
        (selectedGameMode === 'deathmatch' || selectedGameMode === 'defense'));
    if (isTeamScreen) {
      return deathmatchSettings.participants.reduce(
        (acc, p) => ({ ...acc, [p.id]: p.inputDevice }),
        {} as Record<number, InputDevice>
      );
    }
    return slots.reduce(
      (acc, s) => ({ ...acc, [s.id]: s.inputDevice }),
      {} as Record<number, InputDevice>
    );
  }, [currentScreen, selectedGameMode, deathmatchSettings.participants, slots, storySelectionActive, storySlots]);

  const handleUpdateSlotDevice = useCallback((playerId: number, device: InputDevice) => {
    const isStoryScreen =
      currentScreenRef.current === 'story_play' ||
      currentScreenRef.current === 'story_bridge' ||
      currentScreenRef.current === 'story_setup' ||
      (currentScreenRef.current === 'character_select' && storySelectionActive);
    if (isStoryScreen) {
      setStorySlots((prev) => {
        const updated = prev.map((s) => (s.id === playerId ? { ...s, inputDevice: device } : s));
        storySlotsRef.current = updated;
        return updated;
      });
      if (gameStateRef.current) {
        const target = gameStateRef.current.players.find((p) => p.id === playerId);
        if (target) target.inputDevice = device;
      }
      return;
    }
    const isTeamScreen =
      currentScreenRef.current === 'deathmatch_battle' ||
      currentScreenRef.current === 'deathmatch_setup' ||
      currentScreenRef.current === 'deathmatch_victory' ||
      currentScreenRef.current === 'dm_arena_select' ||
      ((currentScreenRef.current === 'slot_setup' ||
        currentScreenRef.current === 'character_select' ||
        currentScreenRef.current === 'match_config') &&
        (selectedGameMode === 'deathmatch' || selectedGameMode === 'defense'));
    if (isTeamScreen) {
      setDeathmatchSettings((prev) => ({
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === playerId ? { ...p, inputDevice: device } : p
        ),
      }));
      if (gameStateRef.current) {
        const target = gameStateRef.current.players.find((p) => p.id === playerId);
        if (target) target.inputDevice = device;
      }
      return;
    }
    setSlots((prev) => {
      const updated = prev.map((s) => (s.id === playerId ? { ...s, inputDevice: device } : s));
      activeSlotConfigsRef.current = updated;
      return updated;
    });
    if (gameStateRef.current) {
      const target = gameStateRef.current.players.find((p) => p.id === playerId);
      if (target) target.inputDevice = device;
    }
  }, [selectedGameMode, storySelectionActive]);

  const handleRematchMatch = useCallback(() => {
    if (onlineSession.isOnlineMatch()) {
      if (onlineSession.isHost()) {
        onlineSession.startGame();
      }
      return;
    }
    if (currentScreenRef.current === 'deathmatch_battle' || currentScreenRef.current === 'deathmatch_victory') {
      victoryTransitionTriggeredRef.current = false;
      const newState = createDeathmatchMatchState(deathmatchSettings, settings);
      void prepareAndEnterArena(
        deathmatchSettings.arenaId,
        newState,
        'deathmatch_battle',
        () => handleRematchMatch(),
        true
      );
      return;
    }
    startMatch(activeSlotConfigsRef.current);
  }, [startMatch, deathmatchSettings, settings, prepareAndEnterArena]);

  const startDeathmatchMatch = useCallback(() => {
    if (deathmatchSettings.connectivity === 'online') {
      const humans = deathmatchSettings.participants.filter((p) => !p.isAi);
      const botsCount = deathmatchSettings.participants.filter((p) => p.isAi).length;
      const pickChar = (p?: DeathmatchParticipantConfig): CharacterId => {
        if (!p || p.isRandom) {
          return VALID_CHARACTER_IDS[Math.floor(Math.random() * VALID_CHARACTER_IDS.length)];
        }
        return p.character;
      };

      const firstHuman = humans[0];
      const firstName = firstHuman?.name?.trim() || 'Player 1';
      const firstChar = pickChar(firstHuman);
      const firstDev: InputDevice =
        firstHuman && firstHuman.inputDevice !== 'cpu' ? firstHuman.inputDevice : 'keyboard_1';
      const firstTeam: 'blue' | 'red' = firstHuman?.team ?? 'blue';

      const extraParticipants = humans.slice(1, 4).map((h, idx) => ({
        name: h.name?.trim() || `Player ${idx + 2}`,
        team: h.team,
        character: pickChar(h),
        inputDevice: h.inputDevice !== 'cpu' ? h.inputDevice : ('keyboard_2' as InputDevice),
      }));

      onlineSession.clearError();
      onlineSession.createRoom(firstName, firstChar, firstDev, {
        team: firstTeam,
        config: {
          mode: deathmatchSettings.modeVariant ?? 'deathmatch',
          arenaTheme: deathmatchSettings.arenaId,
          arenaSize: deathmatchSettings.sizePreset,
          durationSec: deathmatchSettings.durationSec,
          roundsToWin: 3,
          botFillCount: Math.min(8, botsCount),
          bombsDestroyItems: deathmatchSettings.bombsDestroyItems ?? true,
        },
        extraParticipants,
      });

      transitionWithFade(() => setCurrentScreen('online_lobby'), 360, 'online_lobby');
      return;
    }

    victoryTransitionTriggeredRef.current = false;
    const newState = createDeathmatchMatchState(deathmatchSettings, settings);
    void prepareAndEnterArena(
      deathmatchSettings.arenaId,
      newState,
      'deathmatch_battle',
      () => startDeathmatchMatch(),
      true
    );
  }, [deathmatchSettings, settings, prepareAndEnterArena, transitionWithFade]);

  const handleTriggerDefenseCoinToss = useCallback(() => {
    const st = gameStateRef.current;
    if (!st) return;
    if (onlineSession.isOnlineMatch() && !onlineSession.isHost()) return;
    if (triggerDefenseCoinToss(st)) {
      if (onlineSession.isOnlineMatch()) {
        onlineSession.sendMatchStateIfDue(st, true);
      }
      hudSnapshotStore.publishHudSnapshot({ ...st });
    }
  }, []);

  // Story Mode ("Operação Núcleo Prismático") Handlers
  const handleSelectStoryMode = useCallback(() => {
    const saved = loadStorySave();
    setStorySelectionActive(false);
    setStorySave(saved);
    if (saved) {
      const party =
        saved.partyCharacters && saved.partyCharacters.length > 0
          ? saved.partyCharacters
          : [saved.pilotCharacter || 'vektor'];
      const synced = buildStorySlotsFromParty(party, storySlotsRef.current);
      storySlotsRef.current = synced;
      setStorySlots(synced);
      setStoryPlayerCount(Math.max(1, Math.min(6, party.length)));
    }
    transitionWithFade(() => setCurrentScreen('story_setup'), 360, 'story_setup');
  }, [transitionWithFade]);

  const enterStoryShipInterior = useCallback(
    (activeSave: StoryCampaignSave, deviceOverride?: Record<number, InputDevice>) => {
      handleStationModalChange(false);
      const devMap = deviceOverride || buildStoryDeviceMap(storySlotsRef.current);
      const interiorState = createStoryShipInteriorState(activeSave, settingsRef.current, devMap);
      void prepareAndEnterArena(
        'space_station',
        interiorState,
        'story_bridge',
        () => enterStoryShipInterior(activeSave, devMap),
        false
      );
    },
    [prepareAndEnterArena, settingsRef, handleStationModalChange]
  );

  const handleConfirmStoryPlayerCount = useCallback(
    (count: number) => {
      const clamped = Math.max(1, Math.min(6, count));
      const party: CharacterId[] = Array.from(
        { length: clamped },
        (_, i) => VALID_CHARACTER_IDS[i % VALID_CHARACTER_IDS.length]
      );
      const nextSlots = buildStorySlotsFromParty(party, storySlotsRef.current);
      storySlotsRef.current = nextSlots;
      setStoryPlayerCount(clamped);
      setStorySlots(nextSlots);
      setStorySelectionActive(true);
      transitionWithFade(() => setCurrentScreen('character_select'), 380, 'character_select');
    },
    [transitionWithFade]
  );

  const handleCompleteStorySelection = useCallback(
    (resolvedSlots: PlayerSlotConfig[]) => {
      const safeSlots =
        resolvedSlots.length > 0
          ? resolvedSlots
          : buildStorySlotsFromParty(['vektor'], storySlotsRef.current);
      const partyChars = safeSlots.map((s) => s.character);
      const nextSave = createNewStorySave(partyChars[0], partyChars);
      saveStoryCampaign(nextSave);
      storySaveRef.current = nextSave;
      setStorySave(nextSave);
      storySlotsRef.current = safeSlots;
      setStorySlots(safeSlots);
      setStoryPlayerCount(safeSlots.length);
      setStorySelectionActive(false);
      const devMap = buildStoryDeviceMap(safeSlots);
      enterStoryShipInterior(nextSave, devMap);
    },
    [enterStoryShipInterior]
  );

  const handleContinueStoryCampaign = useCallback(
    (save: StoryCampaignSave) => {
      const party =
        save.partyCharacters && save.partyCharacters.length > 0
          ? save.partyCharacters
          : [save.pilotCharacter || 'vektor'];
      const synced = buildStorySlotsFromParty(party, storySlotsRef.current);
      storySlotsRef.current = synced;
      setStorySlots(synced);
      setStoryPlayerCount(Math.max(1, Math.min(6, party.length)));
      setStorySelectionActive(false);
      storySaveRef.current = save;
      setStorySave(save);
      enterStoryShipInterior(save, buildStoryDeviceMap(synced));
    },
    [enterStoryShipInterior]
  );

  const handleLandInStorySector = useCallback(
    (sectorId: StorySectorId) => {
      const activeSave = loadStorySave() || storySaveRef.current || createNewStorySave('vektor');
      activeSave.currentSectorId = sectorId;
      saveStoryCampaign(activeSave);
      storySaveRef.current = activeSave;
      setStorySave(activeSave);

      const sectorDef = getStorySectorDef(sectorId);
      const devMap = buildStoryDeviceMap(storySlotsRef.current);
      const liveShipHumans = gameStateRef.current?.story?.isShipInterior
        ? gameStateRef.current.players.filter((p) => !p.isAi)
        : [];
      for (const lh of liveShipHumans) {
        if (lh.inputDevice && lh.inputDevice !== 'cpu') {
          devMap[lh.id] = lh.inputDevice;
        }
      }
      if (liveShipHumans.length > 0) {
        const syncedSlots = buildStorySlotsFromParty(
          liveShipHumans.sort((a, b) => a.id - b.id).map((h) => h.character),
          storySlotsRef.current
        ).map((s) => ({ ...s, inputDevice: devMap[s.id] || s.inputDevice }));
        storySlotsRef.current = syncedSlots;
        setStorySlots(syncedSlots);
        setStoryPlayerCount(syncedSlots.length);
      }
      const newState = createStoryMatchState(sectorId, activeSave, settingsRef.current, devMap);
      void prepareAndEnterArena(
        sectorDef.theme,
        newState,
        'story_play',
        () => handleLandInStorySector(sectorId),
        false
      );
    },
    [prepareAndEnterArena, settingsRef]
  );

  const handleEnterStorySpaceship = useCallback((playerId?: number) => {
    const st = gameStateRef.current;
    if (!st?.story) return;
    if (enterStorySpaceship(st, playerId)) {
      hudSnapshotStore.publishHudSnapshot({ ...st });
    }
  }, []);

  const handleStoryReadyForBridge = useCallback(() => {
    const latest = loadStorySave() || storySaveRef.current || createNewStorySave('vektor');
    storySaveRef.current = latest;
    setStorySave(latest);
    enterStoryShipInterior(latest);
  }, [enterStoryShipInterior]);

  const handleRetryStorySector = useCallback(() => {
    const sectorId =
      gameStateRef.current?.story?.sectorId || storySaveRef.current?.currentSectorId || 'meadow';
    handleLandInStorySector(sectorId);
  }, [handleLandInStorySector]);

  const handleReturnToStoryBridge = useCallback(() => {
    const latest = loadStorySave() || storySaveRef.current || createNewStorySave('vektor');
    storySaveRef.current = latest;
    setStorySave(latest);
    enterStoryShipInterior(latest);
  }, [enterStoryShipInterior]);

  // Real-time Hybrid Online + Local Multiplayer Session Lifecycle
  useEffect(() => {
    const buildOnlineMatch = ({ room, botFillCount }: { room: OnlineRoomState; botFillCount: number }) => {
      if (!onlineSession.isHost()) return;
      victoryTransitionTriggeredRef.current = false;

      const baseSettings = settingsRef.current;
      const roomSettings: GameSettings = {
        ...baseSettings,
        theme: room.config.arenaTheme,
        arenaSize: room.config.arenaSize,
        roundDuration: room.config.durationSec,
        roundsToWin: room.config.roundsToWin,
        bombsDestroyItems: room.config.bombsDestroyItems ?? baseSettings.bombsDestroyItems ?? true,
      };

      if (room.config.mode === 'deathmatch' || room.config.mode === 'defense') {
        const baseDm = createDefaultDeathmatchSettings();
        const participants: DeathmatchParticipantConfig[] = room.participants.map((p, idx) => ({
          id: p.assignedPlayerId ?? idx + 1,
          team: p.team,
          character: p.character,
          isRandom: false,
          isAi: false,
          aiDifficulty: 'medium',
          inputDevice: p.inputDevice,
          name: p.name,
        }));

        let nextId = participants.reduce((max, p) => Math.max(max, p.id), 0) + 1;
        let blueCount = participants.filter((p) => p.team === 'blue').length;
        let redCount = participants.filter((p) => p.team === 'red').length;

        for (let i = 0; i < botFillCount; i++) {
          const team = blueCount <= redCount ? 'blue' : 'red';
          if (team === 'blue') blueCount++;
          else redCount++;
          participants.push({
            id: nextId++,
            team,
            character: VALID_CHARACTER_IDS[(participants.length + i) % VALID_CHARACTER_IDS.length],
            isRandom: true,
            isAi: true,
            aiDifficulty: 'medium',
            inputDevice: 'cpu',
            name: `BOT ${i + 1}`,
          });
        }

        const dmCfg: DeathmatchSettings = {
          ...baseDm,
          loseItemsOnDeath: deathmatchSettingsRef.current.loseItemsOnDeath,
          bombsDestroyItems: room.config.bombsDestroyItems ?? deathmatchSettingsRef.current.bombsDestroyItems ?? true,
          itemRain: deathmatchSettingsRef.current.itemRain,
          mountEggs: deathmatchSettingsRef.current.mountEggs,
          modeVariant: room.config.mode === 'defense' ? 'defense' : 'deathmatch',
          connectivity: 'online',
          arenaId: room.config.arenaTheme as DeathmatchArenaId,
          sizePreset: room.config.arenaSize,
          durationSec: room.config.durationSec,
          participants,
        };

        const newState = createDeathmatchMatchState(dmCfg, roomSettings);
        newState.players.forEach((p) => {
          const cfg = participants.find((c) => c.id === p.id);
          if (cfg?.name) p.name = cfg.name;
        });

        onlineSession.rebindLocalInputDevices(newState);
        onlineSession.sendMatchInit(newState);
        void prepareAndEnterArena(
          dmCfg.arenaId,
          newState,
          'deathmatch_battle',
          () => onlineSession.startGame(),
          true
        );
      } else {
        const matchSlots: PlayerSlotConfig[] = room.participants.map((p, idx) => ({
          id: p.assignedPlayerId ?? idx + 1,
          enabled: true,
          isAi: false,
          character: p.character,
          isRandom: false,
          aiDifficulty: 'medium',
          inputDevice: p.inputDevice,
        }));

        let nextId = matchSlots.reduce((max, s) => Math.max(max, s.id), 0) + 1;
        const botNames = new Map<number, string>();
        for (let i = 0; i < botFillCount && matchSlots.length < 6; i++) {
          const id = nextId++;
          matchSlots.push({
            id,
            enabled: true,
            isAi: true,
            character: VALID_CHARACTER_IDS[(matchSlots.length + i) % VALID_CHARACTER_IDS.length],
            isRandom: true,
            aiDifficulty: 'medium',
            inputDevice: 'cpu',
          });
          botNames.set(id, `BOT ${i + 1}`);
        }

        const newState = createMatchState(matchSlots, roomSettings);
        newState.players.forEach((p) => {
          const participant = room.participants.find((rp) => rp.assignedPlayerId === p.id);
          if (participant?.name) {
            p.name = participant.name;
          } else {
            const bName = botNames.get(p.id);
            if (bName) p.name = bName;
          }
        });

        onlineSession.rebindLocalInputDevices(newState);
        onlineSession.sendMatchInit(newState);
        void prepareAndEnterArena(
          room.config.arenaTheme,
          newState,
          'battle',
          () => onlineSession.startGame(),
          true
        );
      }
    };

    const unsubStarted = onlineSession.onGameStarted(buildOnlineMatch);

    const unsubInit = onlineSession.onMatchInit(({ state: initState }) => {
      if (onlineSession.isHost()) return;
      victoryTransitionTriggeredRef.current = false;

      const localPrefs = settingsRef.current;
      initState.settings = {
        ...localPrefs,
        theme: initState.settings.theme,
        arenaSize: initState.settings.arenaSize,
        arenaMode: initState.settings.arenaMode,
        roundDuration: initState.settings.roundDuration,
        roundsToWin: initState.settings.roundsToWin,
        suddenDeath: initState.settings.suddenDeath,
        eggSpawnRate: initState.settings.eggSpawnRate,
        customItems: initState.settings.customItems,
        bombsDestroyItems: initState.settings.bombsDestroyItems,
      };

      onlineSession.rebindLocalInputDevices(initState);
      rebuildItemRegistry(initState);

      const isDm = Boolean(initState.deathmatch);
      const targetScreen = isDm ? 'deathmatch_battle' : 'battle';
      const targetTheme = (initState.deathmatch?.arenaId || initState.settings.theme || 'meadow') as ArenaTheme;
      const isContinuationRound =
        !isDm &&
        (currentScreenRef.current === 'round_victory' || currentScreenRef.current === 'battle');

      void prepareAndEnterArena(
        targetTheme,
        initState,
        targetScreen,
        () => {},
        !isContinuationRound
      );
    });

    const unsubReturnLobby = onlineSession.onReturnToLobby(() => {
      victoryTransitionTriggeredRef.current = false;
      uiAudio.stopMusic();
      uiAudio.startMusic('character_select');
      transitionWithFade(() => setCurrentScreen('online_lobby'), 360, 'online_lobby');
    });

    return () => {
      unsubStarted();
      unsubInit();
      unsubReturnLobby();
    };
  }, [prepareAndEnterArena, settingsRef, transitionWithFade]);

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
    setLastWinnerId,
    setCurrentScreen,
    transitionWithFade,
    onCycleCamera: handleCycleCamera,
    showGamepadRef,
    onStoryReadyForBridge: handleStoryReadyForBridge,
    onStoryReadyForSector: handleLandInStorySector,
    suppressPlayerInputRef: storyBridgeModalOpenRef,
  });

  // Unified BGM Music Controller across screen transitions
  useEffect(() => {
    if (currentScreen === 'title') {
      uiAudio.startMusic('title');
    } else if (
      currentScreen === 'mode_select' ||
      currentScreen === 'slot_setup' ||
      currentScreen === 'character_select' ||
      currentScreen === 'match_config' ||
      currentScreen === 'arena_select' ||
      currentScreen === 'dm_arena_select' ||
      currentScreen === 'deathmatch_setup' ||
      currentScreen === 'online_lobby' ||
      currentScreen === 'story_setup' ||
      currentScreen === 'story_bridge'
    ) {
      uiAudio.startMusic('character_select');
    } else if (
      currentScreen === 'battle' ||
      currentScreen === 'test_room' ||
      currentScreen === 'story_play'
    ) {
      uiAudio.startMusic(
        'battle',
        currentScreen === 'test_room'
          ? 'test_room'
          : gameStateRef.current?.settings.theme || settings.theme
      );
    } else if (currentScreen === 'deathmatch_battle') {
      uiAudio.startMusic(
        'battle',
        gameStateRef.current?.deathmatch?.arenaId || deathmatchSettings.arenaId
      );
    } else if (
      currentScreen === 'round_victory' ||
      currentScreen === 'battle_champion' ||
      currentScreen === 'deathmatch_victory'
    ) {
      uiAudio.startMusic('victory');
    }
  }, [currentScreen, settings.theme, deathmatchSettings.arenaId]);

  const isPlayableViewport =
    currentScreen === 'battle' ||
    currentScreen === 'test_room' ||
    currentScreen === 'deathmatch_battle' ||
    currentScreen === 'story_play' ||
    currentScreen === 'story_bridge';

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-black text-[#0A1D3B] dark:text-slate-100 select-none">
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
            onUpdateSettings={handleUpdateSettings}
            onPlay={() =>
              transitionWithFade(() => setCurrentScreen('mode_select'), 360, 'mode_select')
            }
            onOpenSettings={() => setShowSettings(true)}
            onOpenEncyclopedia={() => setShowEncyclopedia(true)}
            onOpenOnlineLobby={() =>
              transitionWithFade(() => setCurrentScreen('online_lobby'), 360, 'online_lobby')
            }
          />
        </div>
      )}

      {/* Step 1: Game Mode Selection (História, Batalha, Death Match, Defensivo, Treino) */}
      {currentScreen === 'mode_select' && (
        <div className="absolute inset-0 z-10">
          <ModeSelectScreen
            settings={settings}
            onSelectStory={handleSelectStoryMode}
            onSelectMode={(mode) => {
              setStorySelectionActive(false);
              setSelectedGameMode(mode);
              if (mode === 'deathmatch' || mode === 'defense') {
                setDeathmatchSettings((prev) => ({ ...prev, modeVariant: mode }));
              }
              transitionWithFade(() => setCurrentScreen('slot_setup'), 360, 'slot_setup');
            }}
            onSelectTraining={enterTestRoom}
            onBack={() => transitionWithFade(() => setCurrentScreen('title'), 360, 'title')}
          />
        </div>
      )}

      {/* Story Mode Setup & Local Co-op Player Count Selection */}
      {currentScreen === 'story_setup' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <StorySetupScreen
              settings={settings}
              existingSave={storySave}
              initialPlayerCount={storyPlayerCount}
              onContinueCampaign={handleContinueStoryCampaign}
              onConfirmPlayerCount={handleConfirmStoryPlayerCount}
              onBack={() =>
                transitionWithFade(() => setCurrentScreen('mode_select'), 360, 'mode_select')
              }
            />
          </Suspense>
        </div>
      )}

      {/* Story Mode Explorable 3D Bomber-One Interior HUD & Station Modals */}
      {currentScreen === 'story_bridge' && storySave && (
        <div className="absolute inset-0 z-10 pointer-events-none">
          <Suspense fallback={null}>
            <StoryShipBridgeScreen
              settings={settings}
              save={storySave}
              gameStateRef={gameStateRef}
              hudLayout={hudLayout}
              safeRect={safeRect}
              showGamepad={showGamepad}
              cameraMode={cameraMode}
              onUpdateHudLayout={updateHudLayout}
              onToggleGamepad={handleToggleGamepad}
              onOpenSettings={() => setShowSettings(true)}
              onLandInSector={handleLandInStorySector}
              onCycleCamera={handleCycleCamera}
              onStationModalChange={handleStationModalChange}
              onExitToModeSelect={() =>
                transitionWithFade(
                  () => {
                    sceneManagerRef.current?.releaseInactiveMatchResources();
                    currentScreenRef.current = 'mode_select';
                    setCurrentScreen('mode_select');
                  },
                  380,
                  'mode_select'
                )
              }
            />
          </Suspense>
        </div>
      )}

      {/* Step 2: Dedicated Bot & Player Position Configuration */}
      {currentScreen === 'slot_setup' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <SlotSetupScreen
              mode={selectedGameMode}
              settings={settings}
              slots={slots}
              onUpdateSlots={handleUpdateSlots}
              dmSettings={deathmatchSettings}
              onUpdateDmSettings={setDeathmatchSettings}
              onAdvanceToCharacterSelect={() =>
                transitionWithFade(
                  () => setCurrentScreen('character_select'),
                  380,
                  'character_select'
                )
              }
              onBack={() =>
                transitionWithFade(() => setCurrentScreen('mode_select'), 360, 'mode_select')
              }
            />
          </Suspense>
        </div>
      )}

      {/* Online + Local Hybrid Multiplayer Lobby */}
      {currentScreen === 'online_lobby' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <OnlineLobbyScreen
              settings={settings}
              onBack={() => transitionWithFade(() => setCurrentScreen('title'), 420, 'title')}
            />
          </Suspense>
        </div>
      )}

      {/* Step 3: Sequential Single-Character Selection (P1 -> P2 -> ... -> PN) */}
      {currentScreen === 'character_select' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <CharacterSelect
              mode={selectedGameMode}
              storyMode={storySelectionActive}
              settings={settings}
              slots={storySelectionActive ? storySlots : slots}
              onUpdateSlots={storySelectionActive ? setStorySlots : handleUpdateSlots}
              dmSettings={deathmatchSettings}
              onUpdateDmSettings={setDeathmatchSettings}
              onGridReady={handleCharacterGridReady}
              onCompleteStory={handleCompleteStorySelection}
              onAdvanceToNextStep={() =>
                transitionWithFade(() => setCurrentScreen('match_config'), 380, 'match_config')
              }
              onBack={() => {
                if (storySelectionActive) {
                  setStorySelectionActive(false);
                  transitionWithFade(() => setCurrentScreen('story_setup'), 380, 'story_setup');
                } else {
                  transitionWithFade(() => setCurrentScreen('slot_setup'), 380, 'slot_setup');
                }
              }}
            />
          </Suspense>
        </div>
      )}

      {/* Step 4: Match & Scenario Rules Configuration */}
      {currentScreen === 'match_config' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <MatchConfigScreen
              mode={selectedGameMode}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              dmSettings={deathmatchSettings}
              onUpdateDmSettings={setDeathmatchSettings}
              onAdvanceToArenaSelect={() => {
                if (selectedGameMode === 'battle') {
                  transitionWithFade(() => setCurrentScreen('arena_select'), 380, 'arena_select');
                } else {
                  transitionWithFade(
                    () => setCurrentScreen('dm_arena_select'),
                    380,
                    'dm_arena_select'
                  );
                }
              }}
              onBack={() =>
                transitionWithFade(
                  () => setCurrentScreen('character_select'),
                  380,
                  'character_select'
                )
              }
            />
          </Suspense>
        </div>
      )}

      {/* Step 5 (Battle): Classic Battle Arena Selection (Preserved Intact) */}
      {currentScreen === 'arena_select' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <ArenaSelect
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              slots={slots}
              onUpdateSlots={handleUpdateSlots}
              onStartBattle={() => startMatch(slots)}
              onBack={() =>
                transitionWithFade(() => setCurrentScreen('match_config'), 380, 'match_config')
              }
            />
          </Suspense>
        </div>
      )}

      {/* Step 5 (Deathmatch / Defense): Open Rectangular 3D Arena Selection */}
      {currentScreen === 'dm_arena_select' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <DeathmatchArenaSelect
              settings={settings}
              dmSettings={deathmatchSettings}
              onUpdateDmSettings={setDeathmatchSettings}
              onStartDeathmatch={startDeathmatchMatch}
              onBack={() =>
                transitionWithFade(() => setCurrentScreen('match_config'), 380, 'match_config')
              }
            />
          </Suspense>
        </div>
      )}

      {/* Screen 4: Battle & Test Room Overlays */}
      {isPlayableViewport && (
        <Suspense fallback={null}>
          <BattleHudOverlay
            currentScreen={currentScreen}
            isPaused={isPaused}
            gameStateRef={gameStateRef}
            sceneManagerRef={sceneManagerRef}
            hudLayout={hudLayout}
            safeRect={safeRect}
            onUpdateHudLayout={updateHudLayout}
            onPauseToggle={setIsPaused}
            onRestartRound={restartRound}
            onResetTestRoom={resetTestRoom}
            onRematchMatch={handleRematchMatch}
            onReturnToTitle={() => transitionWithFade(returnToTitle, 420, 'title')}
            onSyncTestRoomHud={syncTestRoomHud}
            onExitTestRoom={() => transitionWithFade(returnToTitle, 420, 'title')}
            showGamepad={showGamepad}
            onToggleGamepad={handleToggleGamepad}
            cameraMode={cameraMode}
            onCycleCamera={handleCycleCamera}
            playerDevices={playerDevices}
            onUpdatePlayerDevice={handleUpdateSlotDevice}
            language={settings.language}
            showPerformanceMonitor={settings.showPerformanceMonitor}
            onOpenSettings={() => setShowSettings(true)}
            onTriggerDefenseCoinToss={handleTriggerDefenseCoinToss}
            onEnterStorySpaceship={handleEnterStorySpaceship}
            onRetryStorySector={handleRetryStorySector}
            onReturnToStoryBridge={handleReturnToStoryBridge}
          />
        </Suspense>
      )}

      {/* Screen 5 & 6: Round Victory & Battle Champion */}
      {(currentScreen === 'round_victory' || currentScreen === 'battle_champion') && gameStateRef.current && (
        <div className="absolute inset-0 z-20">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <VictoryScreen
              state={gameStateRef.current}
              winnerPlayerId={lastWinnerId}
              isMatchChampion={currentScreen === 'battle_champion'}
              onRoundComplete={restartRound}
              onMatchComplete={() => {
                if (onlineSession.isOnlineMatch()) {
                  if (onlineSession.isHost()) {
                    onlineSession.returnToLobby();
                  }
                  return;
                }
                transitionWithFade(returnToTitle, 420, 'title');
              }}
            />
          </Suspense>
        </div>
      )}

      {/* Arena Deathmatch Setup Screen */}
      {currentScreen === 'deathmatch_setup' && (
        <div className="absolute inset-0 z-10">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <DeathmatchSetupScreen
              settings={settings}
              dmSettings={deathmatchSettings}
              onUpdateDmSettings={setDeathmatchSettings}
              onStartDeathmatch={startDeathmatchMatch}
              onBack={() => transitionWithFade(() => setCurrentScreen('title'), 420, 'title')}
            />
          </Suspense>
        </div>
      )}

      {/* Arena Deathmatch Results Screen */}
      {currentScreen === 'deathmatch_victory' && gameStateRef.current && (
        <div className="absolute inset-0 z-20">
          <Suspense fallback={<div className="w-full h-full bg-black" />}>
            <DeathmatchVictoryScreen
              state={gameStateRef.current}
              onRematch={handleRematchMatch}
              onConfigure={() => {
                if (onlineSession.isOnlineMatch()) {
                  if (onlineSession.isHost()) {
                    onlineSession.returnToLobby();
                  } else {
                    transitionWithFade(returnToTitle, 420, 'title');
                  }
                  return;
                }
                setSelectedGameMode(
                  deathmatchSettings.modeVariant === 'defense' ? 'defense' : 'deathmatch'
                );
                transitionWithFade(() => setCurrentScreen('slot_setup'), 420, 'slot_setup');
              }}
              onReturnToTitle={() => transitionWithFade(returnToTitle, 420, 'title')}
            />
          </Suspense>
        </div>
      )}

      <ScreenFade active={isFading} durationMs={fadeDuration} />

      <LoadingOverlay
        visible={matchLoadError !== null}
        error={matchLoadError}
        language={settings.language}
        onRetry={() => {
          pendingRetryRef.current?.();
        }}
        onCancel={() => {
          loadTokenRef.current++;
          pendingRetryRef.current = null;
          setMatchLoadError(null);
        }}
      />

      {showSettings && !showHudEditor && (
        <Suspense fallback={null}>
          <SettingsModal
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onClose={() => setShowSettings(false)}
            onOpenHudEditor={() => {
              setShowSettings(false);
              setShowHudEditor(true);
            }}
            playerDevices={playerDevices}
            onUpdatePlayerDevice={handleUpdateSlotDevice}
          />
        </Suspense>
      )}

      {showHudEditor && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {showHowToPlay && (
        <Suspense fallback={null}>
          <HowToPlayModal settings={settings} onClose={() => setShowHowToPlay(false)} />
        </Suspense>
      )}

      {showMountsGuide && (
        <Suspense fallback={null}>
          <MountsGuideModal settings={settings} onClose={() => setShowMountsGuide(false)} />
        </Suspense>
      )}

      {showEncyclopedia && (
        <Suspense fallback={null}>
          <EncyclopediaModal settings={settings} onClose={() => setShowEncyclopedia(false)} />
        </Suspense>
      )}

      {settings.showScanlines && (
        <div className="absolute inset-0 pointer-events-none scanlines z-30" />
      )}
    </main>
  );
}
