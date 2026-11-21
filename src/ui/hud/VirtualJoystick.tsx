/**
 * MechaBombers - VirtualJoystick Component
 * Translucent glowing cyan circular analog joystick with dashed inner ring,
 * 4 directional chevrons, multi-touch pointer capture, continuous proportional vectors,
 * and automatic center-anchored scaling without shifting base coordinates.
 */

import React, { useRef, useState, useCallback, useEffect } from 'react';
import { Direction } from '../../game/types';

interface VirtualJoystickProps {
  scale?: number;
  sensitivity?: number;
  disabledInteraction?: boolean;
  onAnalogChange?: (dir: Direction, normX: number, normY: number, magnitude: number) => void;
}

const BASE_SIZE = 162;
const KNOB_RADIUS_RATIO = 0.245;

export function resolveDirectionFromVector(dx: number, dy: number, deadzone = 0.16): Direction {
  const dist = Math.hypot(dx, dy);
  if (dist < deadzone) return 'none';

  const angle = Math.atan2(dy, dx) * (180 / Math.PI); // -180..180, 0=right, 90=down
  if (angle >= -22.5 && angle < 22.5) return 'right';
  if (angle >= 22.5 && angle < 67.5) return 'down_right';
  if (angle >= 67.5 && angle < 112.5) return 'down';
  if (angle >= 112.5 && angle < 157.5) return 'down_left';
  if (angle >= 157.5 || angle < -157.5) return 'left';
  if (angle >= -157.5 && angle < -112.5) return 'up_left';
  if (angle >= -112.5 && angle < -67.5) return 'up';
  return 'up_right';
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = React.memo(({
  scale = 1,
  sensitivity = 1.0,
  disabledInteraction = false,
  onAnalogChange,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointerIdRef = useRef<number | null>(null);

  const [thumbOffset, setThumbOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<Direction>('none');
  const [isPressed, setIsPressed] = useState(false);

  const emitReset = useCallback(() => {
    activePointerIdRef.current = null;
    setIsPressed(false);
    setThumbOffset({ x: 0, y: 0 });
    setActiveDir('none');
    onAnalogChange?.('none', 0, 0, 0);
  }, [onAnalogChange]);

  useEffect(() => {
    if (disabledInteraction) {
      emitReset();
    }
  }, [disabledInteraction, emitReset]);

  const processPointerPosition = useCallback(
    (clientX: number, clientY: number) => {
      if (!baseRef.current) return;
      const rect = baseRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.5;

      // Measured visual radius accounts for CSS scale automatically via getBoundingClientRect()
      const maxVisualRadius = Math.max(18, rect.width * 0.34);
      const maxLocalRadius = BASE_SIZE * 0.34;

      const rawDx = clientX - centerX;
      const rawDy = clientY - centerY;
      const rawDist = Math.hypot(rawDx, rawDy);

      const clampedRatio = rawDist > 0 ? Math.min(1, rawDist / maxVisualRadius) : 0;
      const angle = rawDist > 0 ? Math.atan2(rawDy, rawDx) : 0;

      // Visual knob offset in unscaled coordinate space (before CSS scale)
      const visualOffsetX = Math.cos(angle) * clampedRatio * maxLocalRadius;
      const visualOffsetY = Math.sin(angle) * clampedRatio * maxLocalRadius;
      setThumbOffset({ x: visualOffsetX, y: visualOffsetY });

      // Apply user sensitivity curve to analog output
      const deadzone = 0.14 / Math.max(0.5, sensitivity);
      const effectiveMag =
        clampedRatio <= deadzone
          ? 0
          : Math.min(1, ((clampedRatio - deadzone) / Math.max(0.1, 1 - deadzone)) * Math.max(0.75, sensitivity));

      const normX = effectiveMag > 0 ? Math.cos(angle) * effectiveMag : 0;
      const normY = effectiveMag > 0 ? Math.sin(angle) * effectiveMag : 0;
      const dir = effectiveMag > 0 ? resolveDirectionFromVector(normX, normY, 0.05) : 'none';

      setActiveDir(dir);
      onAnalogChange?.(dir, normX, normY, effectiveMag);
    },
    [onAnalogChange, sensitivity]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabledInteraction) return;
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerIdRef.current = e.pointerId;
    setIsPressed(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    processPointerPosition(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabledInteraction || activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    processPointerPosition(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    emitReset();
  };

  const upLit = activeDir.includes('up');
  const downLit = activeDir.includes('down');
  const leftLit = activeDir.includes('left');
  const rightLit = activeDir.includes('right');
  const knobSize = Math.round(BASE_SIZE * KNOB_RADIUS_RATIO * 2);

  return (
    <div
      ref={baseRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        width: BASE_SIZE,
        height: BASE_SIZE,
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
        touchAction: 'none',
      }}
      className={`relative rounded-full flex items-center justify-center select-none ${
        disabledInteraction ? 'pointer-events-none' : 'pointer-events-auto cursor-grab active:cursor-grabbing'
      } bg-[#061838]/30 backdrop-blur-[3px] border-[1.5px] border-[#38bdf8]/80 shadow-[0_0_22px_rgba(34,211,238,0.26),inset_0_0_26px_rgba(56,189,248,0.16)]`}
    >
      {/* Inner Dashed Ring Guide */}
      <div
        className="absolute rounded-full border-[1.5px] border-dashed border-[#38bdf8]/45 pointer-events-none"
        style={{
          width: BASE_SIZE * 0.69,
          height: BASE_SIZE * 0.69,
        }}
      />

      {/* 4 Directional Cyan Chevrons */}
      {/* Up Chevron */}
      <svg
        viewBox="0 0 24 14"
        className={`absolute top-3.5 left-1/2 -translate-x-1/2 w-5 h-3 pointer-events-none transition-all duration-75 ${
          upLit ? 'text-[#e0f2fe] scale-115' : 'text-[#22d3ee]/90'
        }`}
        style={{
          filter: upLit
            ? 'drop-shadow(0 0 8px rgba(125,211,252,1))'
            : 'drop-shadow(0 0 4px rgba(34,211,238,0.65))',
        }}
        fill="none"
      >
        <path d="M4 11L12 3L20 11" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* Down Chevron */}
      <svg
        viewBox="0 0 24 14"
        className={`absolute bottom-3.5 left-1/2 -translate-x-1/2 w-5 h-3 pointer-events-none transition-all duration-75 ${
          downLit ? 'text-[#e0f2fe] scale-115' : 'text-[#22d3ee]/90'
        }`}
        style={{
          filter: downLit
            ? 'drop-shadow(0 0 8px rgba(125,211,252,1))'
            : 'drop-shadow(0 0 4px rgba(34,211,238,0.65))',
        }}
        fill="none"
      >
        <path d="M4 3L12 11L20 3" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* Left Chevron */}
      <svg
        viewBox="0 0 14 24"
        className={`absolute left-3.5 top-1/2 -translate-y-1/2 w-3 h-5 pointer-events-none transition-all duration-75 ${
          leftLit ? 'text-[#e0f2fe] scale-115' : 'text-[#22d3ee]/90'
        }`}
        style={{
          filter: leftLit
            ? 'drop-shadow(0 0 8px rgba(125,211,252,1))'
            : 'drop-shadow(0 0 4px rgba(34,211,238,0.65))',
        }}
        fill="none"
      >
        <path d="M11 4L3 12L11 20" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* Right Chevron */}
      <svg
        viewBox="0 0 14 24"
        className={`absolute right-3.5 top-1/2 -translate-y-1/2 w-3 h-5 pointer-events-none transition-all duration-75 ${
          rightLit ? 'text-[#e0f2fe] scale-115' : 'text-[#22d3ee]/90'
        }`}
        style={{
          filter: rightLit
            ? 'drop-shadow(0 0 8px rgba(125,211,252,1))'
            : 'drop-shadow(0 0 4px rgba(34,211,238,0.65))',
        }}
        fill="none"
      >
        <path d="M3 4L11 12L3 20" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* Center Luminous Cyan Thumb Knob */}
      <div
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${thumbOffset.x}px, ${thumbOffset.y}px, 0) scale(${isPressed ? 1.06 : 1})`,
          background:
            'radial-gradient(circle at 35% 32%, rgba(224,242,254,0.88) 0%, rgba(56,189,248,0.72) 48%, rgba(2,132,199,0.82) 100%)',
          boxShadow: isPressed
            ? '0 0 24px rgba(56,189,248,0.95), inset 0 2px 6px rgba(255,255,255,0.65)'
            : '0 0 16px rgba(34,211,238,0.78), inset 0 2px 5px rgba(255,255,255,0.5)',
        }}
        className="rounded-full border-[2px] border-[#bae6fd] pointer-events-none transition-transform duration-75 ease-out"
      />
    </div>
  );
});
