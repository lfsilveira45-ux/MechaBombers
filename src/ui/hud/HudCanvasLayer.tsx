/**
 * MechaBombers - Shared HudCanvasLayer
 * Renders the exact same 10 modular HUD elements in both live gameplay ('play' / 'preview')
 * and HUD Customization Editor ('edit'), guaranteeing 1:1 visual & positional fidelity.
 */

import React, { useMemo } from 'react';
import { Direction, PlayerStats } from '../../game/types';
import {
  HUDElementId,
  HUDLayoutConfig,
  HUD_ELEMENT_META,
  SafeViewportRect,
  areTopBarItemsGrouped,
  resolveAllHUDPositions,
} from '../../game/hudLayout';
import {
  PlayerStatusPanel,
  HudPlayerEntry,
  EDITOR_PREVIEW_PLAYERS,
  mapMatchPlayersToHud,
} from './PlayerStatusPanel';
import {
  MatchTimerWidget,
  CameraActionWidget,
  ControlsActionWidget,
  PauseActionWidget,
} from './MatchTopControls';
import { VirtualJoystick } from './VirtualJoystick';
import { ActionButton } from './ActionButton';

export interface HudCanvasLayerProps {
  mode: 'play' | 'edit' | 'preview';
  layout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  isPt: boolean;
  // Live gameplay state (optional in editor preview)
  players?: PlayerStats[];
  timeRemaining?: number;
  roundDuration?: number;
  isPaused?: boolean;
  showGamepad?: boolean;
  // Active human player stats for action button states
  activeHumanPlayer?: PlayerStats | null;
  canCycleCamera?: boolean;
  // Gameplay interactions
  onCycleCamera?: () => void;
  onToggleControlsMenu?: () => void;
  onTogglePause?: () => void;
  onAnalogChange?: (dir: Direction, normX: number, normY: number, magnitude: number) => void;
  onBombDown?: () => void;
  onBombUp?: () => void;
  onGloveDown?: () => void;
  onGloveUp?: () => void;
  onPunchDown?: () => void;
  onSpecialDown?: () => void;
  onMountAbilityDown?: () => void;
  onMountAbilityUp?: () => void;
  // Editor interaction handlers
  selectedId?: HUDElementId | null;
  onSelectElement?: (id: HUDElementId) => void;
  onElementDragStart?: (id: HUDElementId, e: React.PointerEvent) => void;
}

export const HudCanvasLayer: React.FC<HudCanvasLayerProps> = React.memo(({
  mode,
  layout,
  safeRect,
  isPt,
  players,
  timeRemaining = 39,
  roundDuration = 180,
  isPaused = false,
  showGamepad = true,
  activeHumanPlayer,
  canCycleCamera = true,
  onCycleCamera,
  onToggleControlsMenu,
  onTogglePause,
  onAnalogChange,
  onBombDown,
  onBombUp,
  onGloveDown,
  onGloveUp,
  onPunchDown,
  onSpecialDown,
  onMountAbilityDown,
  onMountAbilityUp,
  selectedId = null,
  onSelectElement,
  onElementDragStart,
}) => {
  const isEdit = mode === 'edit';
  const disableWidgetInteraction = mode !== 'play';

  const hudPlayers: HudPlayerEntry[] = useMemo(() => {
    if (players && players.length > 0) {
      return mapMatchPlayersToHud(players);
    }
    return EDITOR_PREVIEW_PLAYERS;
  }, [players]);

  const positions = useMemo(
    () => resolveAllHUDPositions(layout, safeRect, hudPlayers.length),
    [layout, safeRect, hudPlayers.length]
  );

  const topBarGrouped = useMemo(
    () => areTopBarItemsGrouped(layout, safeRect),
    [layout, safeRect]
  );

  // Unified Top-Right Glass Capsule when top bar widgets are grouped
  const topBarGroupBox = useMemo(() => {
    if (!topBarGrouped) return null;
    const ids: HUDElementId[] = ['timer', 'cameraButton', 'controlsButton', 'pauseButton'];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const id of ids) {
      const p = positions[id];
      minX = Math.min(minX, p.centerX - p.width * 0.5);
      maxX = Math.max(maxX, p.centerX + p.width * 0.5);
      minY = Math.min(minY, p.centerY - p.height * 0.5);
      maxY = Math.max(maxY, p.centerY + p.height * 0.5);
    }
    const padX = 12 * positions.timer.effectiveScale;
    const padY = 6 * positions.timer.effectiveScale;
    const dividerX = positions.timer.centerX + positions.timer.width * 0.5 + 3 * positions.timer.effectiveScale;
    return {
      left: minX - padX,
      top: minY - padY,
      width: maxX - minX + padX * 2,
      height: maxY - minY + padY * 2,
      dividerOffsetX: dividerX - (minX - padX),
    };
  }, [topBarGrouped, positions]);

  // Action button dynamic state derived strictly from real active human player
  const p = activeHumanPlayer;
  const bombAvailable = p
    ? p.isAlive && p.stunTimer <= 0 && !p.heldBomb && p.activeBombs < p.maxBombs
    : true;
  const gloveAvailable = p
    ? p.isAlive && p.stunTimer <= 0 && (p.hasThrow || Boolean(p.heldBomb))
    : true;
  const gloveActive = p ? Boolean(p.heldBomb) : false;
  const punchAvailable = p
    ? p.isAlive && p.stunTimer <= 0 && p.hasPunch && p.abilityCooldown <= 0
    : true;
  const specialCooldownRemaining = p ? p.specialCooldown || 0 : 0;
  const specialCooldownMax = p ? p.specialMaxCooldown || 12 : 12;
  const specialAvailable = p
    ? p.isAlive &&
      p.stunTimer <= 0 &&
      (specialCooldownRemaining <= 0.05 || (p.character === 'clamp' && Boolean(p.clampHeldTarget)))
    : true;
  const specialActive = p
    ? Boolean(p.specialPrepared || p.isShieldedByAegis || p.clampHeldTarget)
    : false;

  const mountCooldownRemaining = p ? p.mountCooldown || 0 : 0;
  const mountCooldownMax = p
    ? p.mountMaxCooldown || (p.mount === 'blue_raptor' || p.mount === 'pink_digger' ? 1.0 : 30.0)
    : 30.0;
  const mountAvailable = p
    ? p.isAlive && p.stunTimer <= 0 && Boolean(p.mount) && mountCooldownRemaining <= 0.05
    : true;
  const mountActive = p
    ? Boolean(p.isElevatedOnBlock || (p.mountAbilityAnimationTimer && p.mountAbilityAnimationTimer > 0))
    : false;

  const renderPositionedWrapper = (
    id: HUDElementId,
    content: React.ReactNode,
    zIndexClass = 'z-10'
  ) => {
    const pos = positions[id];
    const isSelected = isEdit && selectedId === id;
    const meta = HUD_ELEMENT_META[id];

    // Hide touch joystick & action buttons in 'play' mode when touch controls toggle is hidden or when match has only bots
    const hasHumanPlayer = players ? players.some((pl) => !pl.isAi) : true;
    if (
      mode === 'play' &&
      (!showGamepad || !hasHumanPlayer) &&
      (id === 'joystick' ||
        id === 'bombButton' ||
        id === 'gloveButton' ||
        id === 'punchButton' ||
        id === 'specialButton' ||
        id === 'mountButton')
    ) {
      return null;
    }

    // Dynamic gameplay visibility based on player inventory and mount:
    if (mode === 'play') {
      // 1. Glove button: ONLY visible if player has collected bomb_throw glove or is holding a bomb
      if (id === 'gloveButton' && !(p?.hasThrow || Boolean(p?.heldBomb))) {
        return null;
      }
      // 2. Punch button: ONLY visible if player has collected boxing glove item
      if (id === 'punchButton' && !p?.hasPunch) {
        return null;
      }
      // 3. Mount button: ONLY visible if player is riding a mount
      if (id === 'mountButton' && !p?.mount) {
        return null;
      }
    }

    return (
      <div
        key={id}
        data-hud-id={id}
        style={{
          left: pos.centerX,
          top: pos.centerY,
          width: pos.width,
          height: pos.height,
          transform: 'translate(-50%, -50%)',
        }}
        onPointerDown={
          isEdit
            ? (e) => {
                e.stopPropagation();
                onSelectElement?.(id);
                onElementDragStart?.(id, e);
              }
            : undefined
        }
        onClick={
          isEdit
            ? (e) => {
                e.stopPropagation();
                onSelectElement?.(id);
              }
            : undefined
        }
        className={`absolute flex items-center justify-center ${zIndexClass} ${
          isEdit
            ? 'pointer-events-auto cursor-move touch-none'
            : id === 'playerPanel' || id === 'timer'
            ? 'pointer-events-none'
            : 'pointer-events-auto'
        }`}
      >
        {content}

        {/* Editor Selection Highlight Box & Corner Handles */}
        {isEdit && (
          <div
            className={`absolute -inset-1.5 rounded-xl pointer-events-none transition-all ${
              isSelected
                ? 'border-2 border-[#facc15] bg-[#facc15]/10 shadow-[0_0_16px_rgba(250,204,21,0.55)]'
                : 'border border-dashed border-[#38bdf8]/45 hover:border-[#38bdf8]/90'
            }`}
          >
            {isSelected && (
              <>
                <span className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-[#facc15] border border-[#07132c]" />
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#facc15] border border-[#07132c]" />
                <span className="absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full bg-[#facc15] border border-[#07132c]" />
                <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#facc15] border border-[#07132c]" />
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#07132c]/95 border border-[#facc15] text-[9px] font-ui font-black text-[#facc15] whitespace-nowrap shadow">
                  {isPt ? meta.labelPt : meta.labelEn}
                </span>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
      {/* Shared Top-Right Capsule Backdrop when aligned */}
      {topBarGroupBox && (
        <div
          style={{
            left: topBarGroupBox.left,
            top: topBarGroupBox.top,
            width: topBarGroupBox.width,
            height: topBarGroupBox.height,
          }}
          className="absolute rounded-full bg-[#07132c]/92 border border-[#38bdf8]/75 shadow-[0_0_20px_rgba(34,211,238,0.22),inset_0_1px_0_rgba(186,230,253,0.18)] pointer-events-none z-10"
        >
          <div
            style={{ left: topBarGroupBox.dividerOffsetX }}
            className="absolute top-[18%] bottom-[18%] w-[1px] bg-[#38bdf8]/35"
          />
        </div>
      )}

      {/* 1. Player Status Panel */}
      {renderPositionedWrapper(
        'playerPanel',
        <PlayerStatusPanel players={hudPlayers} scale={positions.playerPanel.effectiveScale} />,
        'z-10'
      )}

      {/* 2. Top-Right Timer & Controls */}
      {renderPositionedWrapper(
        'timer',
        <MatchTimerWidget
          timeRemaining={timeRemaining}
          roundDuration={roundDuration}
          isPt={isPt}
          scale={positions.timer.effectiveScale}
          standalone={!topBarGrouped}
        />,
        'z-20'
      )}

      {renderPositionedWrapper(
        'cameraButton',
        <CameraActionWidget
          onClick={canCycleCamera ? onCycleCamera : undefined}
          title={
            canCycleCamera
              ? isPt ? 'Alternar Câmera (C / Select)' : 'Cycle Camera (C / Select)'
              : isPt ? 'Câmera fixa em batalha 2+ jogadores' : 'Camera locked in 2+ player battle'
          }
          scale={positions.cameraButton.effectiveScale}
          standalone={!topBarGrouped}
          disabledInteraction={disableWidgetInteraction || !canCycleCamera}
          locked={!canCycleCamera}
        />,
        'z-20'
      )}

      {renderPositionedWrapper(
        'controlsButton',
        <ControlsActionWidget
          onClick={onToggleControlsMenu}
          title={isPt ? 'Controles' : 'Controls'}
          active={showGamepad}
          scale={positions.controlsButton.effectiveScale}
          standalone={!topBarGrouped}
          disabledInteraction={disableWidgetInteraction}
        />,
        'z-20'
      )}

      {renderPositionedWrapper(
        'pauseButton',
        <PauseActionWidget
          onClick={onTogglePause}
          title={isPt ? 'Pausar' : 'Pause'}
          isPaused={isPaused}
          scale={positions.pauseButton.effectiveScale}
          standalone={!topBarGrouped}
          disabledInteraction={disableWidgetInteraction}
        />,
        'z-20'
      )}

      {/* 3. Virtual Joystick */}
      {renderPositionedWrapper(
        'joystick',
        <VirtualJoystick
          scale={positions.joystick.effectiveScale}
          sensitivity={layout.joystickSensitivity}
          disabledInteraction={disableWidgetInteraction}
          onAnalogChange={onAnalogChange}
        />,
        'z-20'
      )}

      {/* 4. Independent Action Buttons */}
      {renderPositionedWrapper(
        'gloveButton',
        <ActionButton
          kind="glove"
          baseSize={74}
          scale={positions.gloveButton.effectiveScale}
          available={gloveAvailable}
          activeState={gloveActive}
          disabledInteraction={disableWidgetInteraction}
          title={isPt ? 'Luva (Segurar / Arremessar)' : 'Glove (Grab / Throw)'}
          onPressStart={onGloveDown}
          onPressEnd={onGloveUp}
        />,
        'z-20'
      )}

      {renderPositionedWrapper(
        'punchButton',
        <ActionButton
          kind="punch"
          baseSize={84}
          scale={positions.punchButton.effectiveScale}
          available={punchAvailable}
          cooldownRemaining={p && p.hasPunch ? p.abilityCooldown : 0}
          cooldownMax={0.38}
          disabledInteraction={disableWidgetInteraction}
          title={isPt ? 'Soco (Socar Bombas)' : 'Punch'}
          onPressStart={onPunchDown}
        />,
        'z-20'
      )}

      {renderPositionedWrapper(
        'specialButton',
        <ActionButton
          kind="special"
          baseSize={74}
          scale={positions.specialButton.effectiveScale}
          available={specialAvailable}
          activeState={specialActive}
          cooldownRemaining={specialCooldownRemaining}
          cooldownMax={specialCooldownMax}
          disabledInteraction={disableWidgetInteraction}
          title={isPt ? 'Habilidade Especial' : 'Special Ability'}
          onPressStart={onSpecialDown}
        />,
        'z-20'
      )}

      {renderPositionedWrapper(
        'mountButton',
        <ActionButton
          kind="mount"
          baseSize={74}
          scale={positions.mountButton.effectiveScale}
          available={mountAvailable}
          activeState={mountActive}
          cooldownRemaining={mountCooldownRemaining}
          cooldownMax={mountCooldownMax}
          disabledInteraction={disableWidgetInteraction}
          title={isPt ? 'Habilidade da Montaria' : 'Mount Ability'}
          onPressStart={onMountAbilityDown}
          onPressEnd={onMountAbilityUp}
        />,
        'z-20'
      )}

      {renderPositionedWrapper(
        'bombButton',
        <ActionButton
          kind="bomb"
          baseSize={84}
          scale={positions.bombButton.effectiveScale}
          available={bombAvailable}
          disabledInteraction={disableWidgetInteraction}
          title={isPt ? 'Soltar Bomba' : 'Place Bomb'}
          onPressStart={onBombDown}
          onPressEnd={onBombUp}
        />,
        'z-20'
      )}
    </div>
  );
});
