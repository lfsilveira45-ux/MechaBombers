/**
 * MechaBombers - Unified Persistent Touch Controls for Story Mode
 * Used identically inside Orbital Station Alpha (story_bridge) and Planetary Sectors (story_play).
 * Honors exact normalized positions, scales, visibility, and joystick sensitivity from mb_hud_layout_v1.
 */

import React, { useMemo } from 'react';
import { Direction, PlayerStats } from '../../game/types';
import {
  HUDElementId,
  HUDLayoutConfig,
  SafeViewportRect,
  resolveAllHUDPositions,
} from '../../game/hudLayout';
import { VirtualJoystick } from '../hud/VirtualJoystick';
import { ActionButton } from '../hud/ActionButton';

interface StoryTouchControlsProps {
  hudLayout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  player: PlayerStats | null;
  playerCount?: number;
  isPt: boolean;
  isShipInterior?: boolean;
  onAnalogChange: (dir: Direction, normX: number, normY: number, magnitude: number) => void;
  onBombDown: () => void;
  onBombUp: () => void;
  onGloveDown: () => void;
  onGloveUp: () => void;
  onPunchDown: () => void;
  onSpecialDown: () => void;
  onMountAbilityDown: () => void;
  onStationInteract?: () => void;
  canStationInteract?: boolean;
}

export const StoryTouchControls: React.FC<StoryTouchControlsProps> = React.memo(({
  hudLayout,
  safeRect,
  player,
  playerCount = 1,
  isPt,
  isShipInterior = false,
  onAnalogChange,
  onBombDown,
  onBombUp,
  onGloveDown,
  onGloveUp,
  onPunchDown,
  onSpecialDown,
  onMountAbilityDown,
  onStationInteract,
  canStationInteract = false,
}) => {
  const positions = useMemo(
    () => resolveAllHUDPositions(hudLayout, safeRect, Math.max(1, playerCount)),
    [hudLayout, safeRect, playerCount]
  );

  const p = player;
  const specCdMax = p?.specialMaxCooldown || 10;
  const specCdRem = p?.specialCooldown || 0;
  const mountCdMax = p?.mountMaxCooldown || 30;
  const mountCdRem = p?.mountCooldown || 0;

  const isVisible = (id: HUDElementId) => hudLayout.elements[id]?.visible !== false;

  const wrap = (id: HUDElementId, content: React.ReactNode) => {
    const pos = positions[id];
    if (!pos || !isVisible(id)) return null;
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
        className="absolute flex items-center justify-center pointer-events-auto z-20"
      >
        {content}
      </div>
    );
  };

  return (
    <>
      {wrap(
        'joystick',
        <VirtualJoystick
          scale={positions.joystick.effectiveScale}
          sensitivity={hudLayout.joystickSensitivity}
          onAnalogChange={onAnalogChange}
        />
      )}

      {/* Bomb / Primary Action (inside station near terminal, acts as Interact!) */}
      {wrap(
        'bombButton',
        <ActionButton
          kind="bomb"
          baseSize={84}
          scale={positions.bombButton.effectiveScale}
          available={
            isShipInterior
              ? canStationInteract
              : Boolean(p?.isAlive && p.stunTimer <= 0 && !p.heldBomb && p.activeBombs < p.maxBombs)
          }
          activeState={isShipInterior && canStationInteract}
          title={
            isShipInterior
              ? isPt
                ? 'Interagir / Confirmar'
                : 'Interact / Confirm'
              : isPt
              ? 'Soltar Bomba'
              : 'Place Bomb'
          }
          onPressStart={isShipInterior && canStationInteract && onStationInteract ? onStationInteract : onBombDown}
          onPressEnd={isShipInterior ? undefined : onBombUp}
        />
      )}

      {/* Glove */}
      {!isShipInterior && (p?.hasThrow || Boolean(p?.heldBomb)) &&
        wrap(
          'gloveButton',
          <ActionButton
            kind="glove"
            baseSize={74}
            scale={positions.gloveButton.effectiveScale}
            available={Boolean(p?.isAlive && p.stunTimer <= 0)}
            activeState={Boolean(p?.heldBomb)}
            title={isPt ? 'Luva (Segurar / Arremessar)' : 'Glove (Grab / Throw)'}
            onPressStart={onGloveDown}
            onPressEnd={onGloveUp}
          />
        )}

      {/* Punch */}
      {!isShipInterior && p?.hasPunch &&
        wrap(
          'punchButton',
          <ActionButton
            kind="punch"
            baseSize={84}
            scale={positions.punchButton.effectiveScale}
            available={Boolean(p?.isAlive && p.stunTimer <= 0 && p.abilityCooldown <= 0)}
            cooldownRemaining={p.abilityCooldown}
            cooldownMax={0.38}
            title={isPt ? 'Soco (Socar Bombas)' : 'Punch'}
            onPressStart={onPunchDown}
          />
        )}

      {/* Special */}
      {!isShipInterior &&
        wrap(
          'specialButton',
          <ActionButton
            kind="special"
            baseSize={74}
            scale={positions.specialButton.effectiveScale}
            available={Boolean(p?.isAlive && p.stunTimer <= 0 && specCdRem <= 0.05)}
            activeState={Boolean(p?.specialPrepared || p?.isShieldedByAegis || p?.clampHeldTarget)}
            cooldownRemaining={specCdRem}
            cooldownMax={specCdMax}
            title={isPt ? 'Habilidade Especial' : 'Special Ability'}
            onPressStart={onSpecialDown}
          />
        )}

      {/* Mount */}
      {!isShipInterior && p?.mount &&
        wrap(
          'mountButton',
          <ActionButton
            kind="mount"
            baseSize={74}
            scale={positions.mountButton.effectiveScale}
            available={Boolean(p?.isAlive && p.stunTimer <= 0 && mountCdRem <= 0.05)}
            activeState={Boolean(p?.isElevatedOnBlock || (p?.mountAbilityAnimationTimer && p.mountAbilityAnimationTimer > 0))}
            cooldownRemaining={mountCdRem}
            cooldownMax={mountCdMax}
            title={isPt ? 'Habilidade da Montaria' : 'Mount Ability'}
            onPressStart={onMountAbilityDown}
          />
        )}
    </>
  );
});
