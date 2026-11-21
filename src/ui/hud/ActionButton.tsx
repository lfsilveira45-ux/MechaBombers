/**
 * MechaBombers - ActionButton HUD Component
 * Renders each of the 4 circular glowing action buttons:
 * - bomb (Yellow/Gold): SOLTAR BOMBA
 * - glove (Green): LUVA
 * - punch (Red): SOCO
 * - special (Purple): HABILIDADE ESPECIAL
 * Supports press scale feedback, cooldown radial ring, availability states,
 * and strict multi-touch pointer capture with zero duplicate triggers.
 */

import React, { useRef, useState } from 'react';

export type ActionButtonKind = 'bomb' | 'glove' | 'punch' | 'special' | 'mount';

interface ActionButtonProps {
  kind: ActionButtonKind;
  scale?: number;
  baseSize?: number;
  cooldownRemaining?: number;
  cooldownMax?: number;
  available?: boolean;
  activeState?: boolean;
  disabledInteraction?: boolean;
  title?: string;
  onPressStart?: () => void;
  onPressEnd?: () => void;
}

const THEME_CONFIG: Record<
  ActionButtonKind,
  {
    borderColor: string;
    glowColor: string;
    bgRadial: string;
    ringStroke: string;
  }
> = {
  bomb: {
    borderColor: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.72)',
    bgRadial: 'radial-gradient(circle at 38% 32%, rgba(254, 240, 138, 0.28) 0%, rgba(180, 83, 9, 0.44) 68%, rgba(30, 18, 4, 0.72) 100%)',
    ringStroke: '#fef08a',
  },
  glove: {
    borderColor: '#22c55e',
    glowColor: 'rgba(34, 197, 94, 0.68)',
    bgRadial: 'radial-gradient(circle at 38% 32%, rgba(134, 239, 172, 0.25) 0%, rgba(21, 128, 61, 0.42) 68%, rgba(5, 30, 16, 0.72) 100%)',
    ringStroke: '#86efac',
  },
  punch: {
    borderColor: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.72)',
    bgRadial: 'radial-gradient(circle at 38% 32%, rgba(252, 165, 165, 0.26) 0%, rgba(185, 28, 28, 0.44) 68%, rgba(36, 8, 8, 0.72) 100%)',
    ringStroke: '#fca5a5',
  },
  special: {
    borderColor: '#a855f7',
    glowColor: 'rgba(168, 85, 247, 0.72)',
    bgRadial: 'radial-gradient(circle at 38% 32%, rgba(216, 180, 254, 0.28) 0%, rgba(107, 33, 168, 0.46) 68%, rgba(24, 9, 44, 0.74) 100%)',
    ringStroke: '#d8b4fe',
  },
  mount: {
    borderColor: '#22d3ee',
    glowColor: 'rgba(34, 211, 238, 0.78)',
    bgRadial: 'radial-gradient(circle at 38% 32%, rgba(207, 250, 254, 0.3) 0%, rgba(8, 145, 178, 0.48) 68%, rgba(4, 20, 36, 0.78) 100%)',
    ringStroke: '#a5f3fc',
  },
};

function renderActionSvg(kind: ActionButtonKind) {
  switch (kind) {
    case 'bomb':
      return (
        <svg viewBox="0 0 64 64" className="w-[58%] h-[58%] pointer-events-none" fill="none">
          <defs>
            <radialGradient id="hudBombGrad" cx="35%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </radialGradient>
          </defs>
          {/* Bomb fuse & spark */}
          <path d="M40 16c2-5 6-7 10-6" stroke="#fde68a" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M51 7l2-3M54 11l3-1M51 14l2 3M48 8l-2-2" stroke="#fef08a" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="51" cy="10.5" r="2.5" fill="#ffffff" />
          {/* Bomb cap */}
          <rect x="26" y="13" width="12" height="7" rx="2.5" fill="#d97706" stroke="#fef08a" strokeWidth="1.5" />
          {/* Bomb sphere */}
          <circle cx="31" cy="37" r="19" fill="url(#hudBombGrad)" stroke="#fef08a" strokeWidth="1.8" />
          {/* Specular highlight */}
          <ellipse cx="24" cy="30" rx="5.5" ry="3.2" transform="rotate(-32 24 30)" fill="rgba(255,255,255,0.65)" />
        </svg>
      );

    case 'glove':
      return (
        <svg viewBox="0 0 64 64" className="w-[58%] h-[58%] pointer-events-none" fill="none">
          <defs>
            <linearGradient id="hudGloveGrad" x1="16" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#dcfce7" />
              <stop offset="55%" stopColor="#86efac" />
              <stop offset="100%" stopColor="#16a34a" />
            </linearGradient>
          </defs>
          {/* Open grab gloved hand tilted playfully */}
          <g transform="rotate(-14 32 32)">
            <path
              d="M20 35V20a2.6 2.6 0 0 1 5.2 0v10h1.6V15.5a2.6 2.6 0 0 1 5.2 0V30h1.6V17a2.6 2.6 0 0 1 5.2 0v13.5h1.6V22a2.5 2.5 0 0 1 5 0v18.5c0 6.5-4.8 11.5-11.5 11.5h-4.5c-5.4 0-9.6-3.8-11.2-9l-3.4-9.4a2.7 2.7 0 0 1 5-1.9l2.4 5.3h.8z"
              fill="url(#hudGloveGrad)"
              stroke="#f0fdf4"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <rect x="21" y="45.5" width="21" height="5" rx="2.5" fill="#15803d" stroke="#bbf7d0" strokeWidth="1.2" />
          </g>
        </svg>
      );

    case 'punch':
      return (
        <svg viewBox="0 0 64 64" className="w-[58%] h-[58%] pointer-events-none" fill="none">
          <defs>
            <radialGradient id="hudBoxingGrad" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fecaca" />
              <stop offset="45%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#991b1b" />
            </radialGradient>
          </defs>
          <g transform="rotate(14 32 32)">
            {/* Main boxing glove fist */}
            <path
              d="M17 26c0-8.2 6.8-13.5 16.5-13.5 8.8 0 14.5 5.2 14.5 13 0 5.5-2.6 9.8-5.5 12.2v5.8H22.5v-5.3c-3.5-2.3-5.5-6.6-5.5-12.2z"
              fill="url(#hudBoxingGrad)"
              stroke="#fee2e2"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            {/* Thumb */}
            <path
              d="M19 29c-4.5 0-6.8 3.2-6.2 7 .5 3.3 3.4 5.2 7.4 5.2h4"
              fill="#dc2626"
              stroke="#fee2e2"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Wrist cuff */}
            <rect x="21.5" y="43.5" width="21.5" height="7" rx="2.5" fill="#f8fafc" stroke="#fca5a5" strokeWidth="1.5" />
            <ellipse cx="29" cy="21" rx="6" ry="3" transform="rotate(-18 29 21)" fill="rgba(255,255,255,0.5)" />
          </g>
        </svg>
      );

    case 'special':
      return (
        <svg viewBox="0 0 64 64" className="w-[58%] h-[58%] pointer-events-none" fill="none">
          <defs>
            <linearGradient id="hudFlameGrad" x1="20" y1="10" x2="46" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#f5d0fe" />
              <stop offset="50%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#7e22ce" />
            </linearGradient>
          </defs>
          {/* Swirling cosmic energy flame / orb matching reference */}
          <path
            d="M36 10c-2 8 6 12 8 20 1.8 7.5-2.2 17-12 19-9.5 1.8-16.5-5.5-16.5-14.5 0-6.8 4.2-12.5 9.2-16.2-.8 4.5 1.5 7 3.8 7.5-.8-6.5 2.5-12.5 7.5-15.8z"
            fill="url(#hudFlameGrad)"
            stroke="#f5d0fe"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="31.5" cy="36.5" r="7.5" fill="#2e1065" stroke="#e9d5ff" strokeWidth="2" />
          <circle cx="30" cy="35" r="2.6" fill="#fae8ff" />
        </svg>
      );

    case 'mount':
      return (
        <svg viewBox="0 0 64 64" className="w-[62%] h-[62%] pointer-events-none" fill="none">
          <defs>
            <radialGradient id="hudMountGrad" cx="35%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#cffafe" />
              <stop offset="45%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#0e7490" />
            </radialGradient>
            <linearGradient id="hudHornsGrad" x1="16" y1="12" x2="48" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          {/* Curved beast horns */}
          <path
            d="M17 26c-4-8-1-16 5-18 2 5 0 11-5 18zM47 26c4-8 1-16-5-18-2 5 0 11 5 18z"
            fill="url(#hudHornsGrad)"
            stroke="#bae6fd"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Armored creature skull / snout */}
          <path
            d="M20 25c0-4 5-8 12-8s12 4 12 8c0 7-3 15-8 23h-8c-5-8-8-16-8-23z"
            fill="url(#hudMountGrad)"
            stroke="#e0f2fe"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Brow plating */}
          <path
            d="M22 28h20l-4 6H26l-4-6z"
            fill="#083344"
            stroke="#38bdf8"
            strokeWidth="1.2"
          />
          {/* Glowing neon visor eyes */}
          <polygon points="25,30 31,30 29,33 24,33" fill="#38bdf8" />
          <polygon points="39,30 33,30 35,33 40,33" fill="#38bdf8" />
          {/* Front snout vents */}
          <line x1="28" y1="41" x2="30" y2="41" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
          <line x1="34" y1="41" x2="36" y2="41" stroke="#bae6fd" strokeWidth="2" strokeLinecap="round" />
          {/* Cheek energy nodes */}
          <circle cx="21" cy="33" r="2" fill="#38bdf8" />
          <circle cx="43" cy="33" r="2" fill="#38bdf8" />
        </svg>
      );
  }
}

export const ActionButton: React.FC<ActionButtonProps> = React.memo(({
  kind,
  scale = 1,
  baseSize = 84,
  cooldownRemaining = 0,
  cooldownMax = 0,
  available = true,
  activeState = false,
  disabledInteraction = false,
  title,
  onPressStart,
  onPressEnd,
}) => {
  const activePointerRef = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);
  const [unavailableFlash, setUnavailableFlash] = useState(false);

  const theme = THEME_CONFIG[kind];
  const onCooldown = cooldownRemaining > 0.05 && cooldownMax > 0;
  const cdRatio = onCooldown ? Math.max(0, Math.min(1, cooldownRemaining / cooldownMax)) : 0;

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - cdRatio);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabledInteraction) return;
    if (activePointerRef.current !== null && activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerRef.current = e.pointerId;
    setPressed(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}

    if (!available || onCooldown) {
      setUnavailableFlash(true);
      window.setTimeout(() => setUnavailableFlash(false), 180);
    }
    onPressStart?.();
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointerRef.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerRef.current = null;
    setPressed(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    onPressEnd?.();
  };

  return (
    <button
      type="button"
      title={title}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        width: baseSize,
        height: baseSize,
        transform: `scale(${scale * (pressed ? 0.91 : 1)})`,
        transformOrigin: 'center center',
        touchAction: 'none',
        background: theme.bgRadial,
        borderColor: unavailableFlash ? '#f87171' : onCooldown ? 'rgba(148, 163, 184, 0.45)' : theme.borderColor,
        boxShadow: onCooldown
          ? '0 0 8px rgba(100, 116, 139, 0.25), inset 0 0 6px rgba(15, 23, 42, 0.6)'
          : activeState
          ? `0 0 26px ${theme.glowColor}, inset 0 0 18px ${theme.glowColor}`
          : pressed
          ? `0 0 24px ${theme.glowColor}, inset 0 0 14px rgba(255,255,255,0.35)`
          : `0 0 18px ${theme.glowColor}, inset 0 0 10px rgba(255,255,255,0.16)`,
      }}
      className={`relative rounded-full border-[2px] flex items-center justify-center backdrop-blur-[3px] transition-all duration-150 select-none ${
        disabledInteraction ? 'pointer-events-none' : 'pointer-events-auto cursor-pointer'
      } ${
        onCooldown
          ? 'opacity-40 grayscale contrast-75 brightness-75'
          : !available
          ? 'opacity-55 saturate-75'
          : 'opacity-100 saturate-100'
      }`}
    >
      {/* Inner thin specular ring */}
      <span
        className="absolute inset-[3px] rounded-full border border-white/25 pointer-events-none"
      />

      {/* Icon */}
      <div className="w-full h-full flex items-center justify-center">
        {renderActionSvg(kind)}
      </div>

      {/* Cooldown Radial Overlay */}
      {onCooldown && (
        <div className="absolute inset-0 rounded-full bg-[#040a18]/65 flex items-center justify-center pointer-events-none">
          <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="6"
            />
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke={theme.ringStroke}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="font-accent font-black text-base text-white tabular-nums drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            {Math.ceil(cooldownRemaining)}
          </span>
        </div>
      )}
    </button>
  );
});
