/**
 * MechaBombers - Top-Right Match Bar Widgets & Controls Quick Popover
 * Modular independent widgets: Timer, Camera, Controls, Pause (zero sound button).
 */

import React from 'react';
import { Camera, Gamepad2, Pause, Play, Sliders, X } from 'lucide-react';
import { sound } from '../../audio/soundEngine';

interface MatchTimerWidgetProps {
  timeRemaining: number;
  roundDuration: number;
  isPt: boolean;
  scale?: number;
  standalone?: boolean;
}

export const MatchTimerWidget: React.FC<MatchTimerWidgetProps> = React.memo(({
  timeRemaining,
  roundDuration,
  isPt,
  scale = 1,
  standalone = false,
}) => {
  const formatTime = (seconds: number) => {
    if (roundDuration === 0) return '∞';
    const safeSec = Math.max(0, Math.floor(seconds));
    const m = Math.floor(safeSec / 60);
    const s = safeSec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isLow = roundDuration > 0 && timeRemaining <= 30;

  return (
    <div
      style={{
        width: 136,
        height: 54,
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
      }}
      className={`flex items-center justify-center gap-2.5 px-3 select-none ${
        standalone
          ? 'rounded-2xl bg-[#07132c]/92 border border-[#38bdf8]/75 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
          : ''
      }`}
    >
      {/* Glowing Cyan Stopwatch SVG */}
      <svg
        viewBox="0 0 28 28"
        className={`w-6 h-6 shrink-0 ${isLow ? 'text-[#f87171]' : 'text-[#22d3ee]'}`}
        fill="none"
      >
        <path d="M11 3h6M14 3v3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M21 6.5l2 2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        <circle cx="14" cy="16" r="9" stroke="currentColor" strokeWidth="2.1" fill="rgba(8,47,73,0.45)" />
        <path d="M14 11.5v4.5l3 2" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <div className="flex flex-col leading-none">
        <span className="font-ui font-extrabold text-[9px] tracking-[0.12em] uppercase text-[#7dd3fc]">
          {isPt ? 'TEMPO' : 'TIME'}
        </span>
        <span
          className={`font-accent font-black text-[22px] tracking-tight tabular-nums leading-tight ${
            isLow ? 'text-[#f87171] drop-shadow-[0_0_8px_rgba(248,113,113,0.7)]' : 'text-white'
          }`}
        >
          {formatTime(timeRemaining)}
        </span>
      </div>
    </div>
  );
});

interface TopBarIconButtonProps {
  onClick?: () => void;
  title: string;
  scale?: number;
  standalone?: boolean;
  activeHighlight?: boolean;
  disabledInteraction?: boolean;
  locked?: boolean;
  children: React.ReactNode;
}

const TopBarIconButton: React.FC<TopBarIconButtonProps> = ({
  onClick,
  title,
  scale = 1,
  standalone = false,
  activeHighlight = false,
  disabledInteraction = false,
  locked = false,
  children,
}) => {
  return (
    <button
      type="button"
      onClick={disabledInteraction ? undefined : onClick}
      title={title}
      style={{
        width: 50,
        height: 50,
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
      }}
      className={`rounded-full flex items-center justify-center transition-transform select-none ${
        disabledInteraction ? 'pointer-events-none' : 'cursor-pointer active:scale-95'
      } ${
        locked ? 'opacity-40 grayscale' : ''
      } ${
        standalone
          ? 'bg-[#07132c]/92 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
          : 'bg-[#0b1f47]/75'
      } ${
        activeHighlight
          ? 'border-[1.8px] border-[#facc15] text-[#fde047] shadow-[0_0_12px_rgba(250,204,21,0.45),inset_0_0_8px_rgba(250,204,21,0.2)] hover:brightness-110'
          : 'border-[1.5px] border-[#38bdf8]/75 text-[#f0f9ff] shadow-[0_0_10px_rgba(56,189,248,0.28),inset_0_0_8px_rgba(56,189,248,0.14)] hover:border-[#7dd3fc] hover:bg-[#0e295d]/80'
      }`}
    >
      {children}
    </button>
  );
};

export const CameraActionWidget: React.FC<{
  onClick?: () => void;
  title: string;
  scale?: number;
  standalone?: boolean;
  disabledInteraction?: boolean;
  locked?: boolean;
}> = React.memo(({ onClick, title, scale, standalone, disabledInteraction, locked }) => (
  <TopBarIconButton
    onClick={onClick}
    title={title}
    scale={scale}
    standalone={standalone}
    disabledInteraction={disabledInteraction}
    locked={locked}
  >
    <Camera className="w-[21px] h-[21px] stroke-[2.1]" />
  </TopBarIconButton>
));

export const ControlsActionWidget: React.FC<{
  onClick?: () => void;
  title: string;
  active?: boolean;
  scale?: number;
  standalone?: boolean;
  disabledInteraction?: boolean;
}> = React.memo(({ onClick, title, active = true, scale, standalone, disabledInteraction }) => (
  <TopBarIconButton
    onClick={onClick}
    title={title}
    activeHighlight={active}
    scale={scale}
    standalone={standalone}
    disabledInteraction={disabledInteraction}
  >
    <Gamepad2 className="w-[22px] h-[22px] stroke-[2.1]" />
  </TopBarIconButton>
));

export const PauseActionWidget: React.FC<{
  onClick?: () => void;
  title: string;
  isPaused?: boolean;
  scale?: number;
  standalone?: boolean;
  disabledInteraction?: boolean;
}> = React.memo(({ onClick, title, isPaused = false, scale, standalone, disabledInteraction }) => (
  <TopBarIconButton
    onClick={onClick}
    title={title}
    scale={scale}
    standalone={standalone}
    disabledInteraction={disabledInteraction}
  >
    {isPaused ? (
      <Play className="w-[20px] h-[20px] stroke-[2.2] fill-current ml-0.5" />
    ) : (
      <Pause className="w-[20px] h-[20px] stroke-[2.4]" />
    )}
  </TopBarIconButton>
));

export const SettingsActionWidget: React.FC<{
  onClick?: () => void;
  title: string;
  scale?: number;
  standalone?: boolean;
  disabledInteraction?: boolean;
}> = React.memo(({ onClick, title, scale, standalone, disabledInteraction }) => (
  <TopBarIconButton
    onClick={onClick}
    title={title}
    scale={scale}
    standalone={standalone}
    disabledInteraction={disabledInteraction}
  >
    <Sliders className="w-[21px] h-[21px] stroke-[2.1]" />
  </TopBarIconButton>
));

interface ControlsQuickPopoverProps {
  isPt: boolean;
  showGamepad: boolean;
  joystickSensitivity: number;
  onToggleGamepad: () => void;
  onChangeSensitivity: (val: number) => void;
  onOpenGamepadMapping?: () => void;
  onClose: () => void;
}

export const ControlsQuickPopover: React.FC<ControlsQuickPopoverProps> = ({
  isPt,
  showGamepad,
  joystickSensitivity,
  onToggleGamepad,
  onChangeSensitivity,
  onOpenGamepadMapping,
  onClose,
}) => {
  return (
    <div
      className="fixed top-20 right-4 z-40 w-72 rounded-2xl p-4 bg-[#07132c]/95 border border-[#38bdf8]/80 shadow-[0_14px_34px_rgba(2,6,23,0.65),0_0_20px_rgba(34,211,238,0.22)] text-[#f0f9ff] pointer-events-auto select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#38bdf8]/25">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#22d3ee]" />
          <span className="font-ui font-black text-xs uppercase tracking-wider">
            {isPt ? 'OPÇÕES DE CONTROLE' : 'CONTROL OPTIONS'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            sound.playMenuCancel();
            onClose();
          }}
          className="p-1 rounded-lg hover:bg-white/10 text-[#94a3b8] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-3.5 text-xs">
        {/* Toggle Virtual Controls */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-ui font-semibold text-[#cbd5e1]">
            {isPt ? 'Controles na Tela' : 'On-Screen Controls'}
          </span>
          <button
            type="button"
            onClick={() => {
              sound.playMenuSelect();
              onToggleGamepad();
            }}
            className={`px-3 py-1 rounded-lg font-ui font-black text-[11px] border cursor-pointer transition-colors ${
              showGamepad
                ? 'bg-[#facc15] text-[#07132c] border-[#fef08a]'
                : 'bg-[#0f254f] text-[#cbd5e1] border-[#38bdf8]/40'
            }`}
          >
            {showGamepad ? (isPt ? 'VISÍVEL' : 'SHOWN') : (isPt ? 'OCULTO' : 'HIDDEN')}
          </button>
        </div>

        {/* Joystick Sensitivity */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-ui font-semibold text-[#cbd5e1]">
              {isPt ? 'Sensibilidade do Analógico' : 'Joystick Sensitivity'}
            </span>
            <span className="font-accent font-bold text-[#22d3ee] tabular-nums">
              {Math.round(joystickSensitivity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.05"
            value={joystickSensitivity}
            onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
            className="w-full accent-[#22d3ee] cursor-pointer h-2 bg-[#0f254f] rounded-lg"
          />
        </div>

        {/* Keyboard & Gamepad Quick Legend */}
        <div className="rounded-xl p-2.5 bg-[#040d21]/70 border border-[#38bdf8]/20 space-y-1 text-[11px] text-[#94a3b8]">
          <div className="font-ui font-bold text-[#7dd3fc] text-[10px] uppercase tracking-wider">
            {isPt ? 'Teclado & Controles' : 'Keyboard & Gamepad'}
          </div>
          <div>
            {isPt ? 'Mover: WASD / Setas • Bomba: Espaço' : 'Move: WASD / Arrows • Bomb: Space'}
          </div>
          <div>
            {isPt ? 'Ação/Soco: E / Shift • Especial: Q' : 'Action/Punch: E / Shift • Special: Q'}
          </div>
        </div>

        {onOpenGamepadMapping && (
          <button
            type="button"
            onClick={() => {
              sound.playMenuSelect();
              onOpenGamepadMapping();
            }}
            className="w-full py-2 rounded-xl bg-[#0f295c] hover:bg-[#153678] border border-[#38bdf8]/50 font-ui font-extrabold text-[11px] text-[#e0f2fe] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-[#facc15]" />
            <span>{isPt ? 'MAPEAR CONTROLES BLUETOOTH/USB' : 'MAP BLUETOOTH/USB GAMEPAD'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
