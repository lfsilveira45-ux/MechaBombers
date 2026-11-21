/**
 * MechaBombers - Virtual Arcade Gamepad
 * Crisp glossy gamepad controls, 4-color ABXY diamond,
 * full hold/drag mechanics, and Chrome Android guide modal.
 */

import React, { useState, useRef, useCallback } from 'react';
import { Direction } from '../game/types';
import { X, Smartphone } from 'lucide-react';

interface TouchControlsProps {
  onDirectionChange: (dir: Direction) => void;
  onBombDown: () => void;
  onBombUp: () => void;
  onActionDown: () => void;
  onActionUp: () => void;
  onStopOrPunchDown?: () => void;
  onStopOrPunchUp?: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = React.memo(({
  onDirectionChange,
  onBombDown,
  onBombUp,
  onActionDown,
  onActionUp,
  onStopOrPunchDown,
  onStopOrPunchUp,
}) => {
  const joystickBaseRef = useRef<HTMLDivElement>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<Direction>('none');
  const [isDragging, setIsDragging] = useState(false);
  const pointerIdRef = useRef<number | null>(null);

  const [showChromeGuide, setShowChromeGuide] = useState(false);

  const handleContextMenu = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    e.stopPropagation();
    return false;
  };

  const updateJoystick = useCallback(
    (clientX: number, clientY: number) => {
      if (!joystickBaseRef.current) return;
      const rect = joystickBaseRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = clientX - centerX;
      const deltaY = clientY - centerY;
      const distance = Math.hypot(deltaX, deltaY);
      const maxRadius = rect.width * 0.36;

      const clampedDist = Math.min(distance, maxRadius);
      const angle = Math.atan2(deltaY, deltaX);
      const knobX = Math.cos(angle) * clampedDist;
      const knobY = Math.sin(angle) * clampedDist;
      setKnobPos({ x: knobX, y: knobY });

      if (distance < 12) {
        if (activeDir !== 'none') {
          setActiveDir('none');
          onDirectionChange('none');
        }
        return;
      }

      const deg = (angle * 180) / Math.PI;
      let newDir: Direction = 'none';

      if (deg >= -135 && deg < -45) {
        newDir = 'up';
      } else if (deg >= 45 && deg < 135) {
        newDir = 'down';
      } else if (deg >= -45 && deg < 45) {
        newDir = 'right';
      } else {
        newDir = 'left';
      }

      if (newDir !== activeDir) {
        setActiveDir(newDir);
        onDirectionChange(newDir);
      }
    },
    [activeDir, onDirectionChange]
  );

  const handleJoystickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    setIsDragging(true);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoystickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoystickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
    pointerIdRef.current = null;
    setIsDragging(false);
    setKnobPos({ x: 0, y: 0 });
    setActiveDir('none');
    onDirectionChange('none');
  };

  return (
    <>
      <div
        onContextMenu={handleContextMenu}
        className="absolute bottom-2 inset-x-0 pointer-events-none flex items-end justify-between px-3 sm:px-8 pb-2 select-none z-40 touch-none"
        style={{
          touchAction: 'none',
          WebkitTouchCallout: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
        }}
      >
        {/* Left: SNES Light-Gray Virtual Joystick */}
        <div className="relative pointer-events-auto flex flex-col items-center select-none touch-none">
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              setShowChromeGuide(true);
            }}
            className="mb-2 px-2.5 py-1 rounded-lg bg-[#FFFDF7]/95 border-2 border-[#1E293B] shadow-[0_2px_0_#1E293B] text-[10px] text-[#182238] font-ui font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Dica: Como desativar menus e pesquisas do Chrome ao segurar botões"
          >
            <Smartphone className="w-3 h-3 text-[#2563EB]" />
            <span>Dica Chrome Android</span>
          </button>

          {/* Joystick Base Circle - Classic SNES Shell */}
          <div
            ref={joystickBaseRef}
            onPointerDown={handleJoystickPointerDown}
            onPointerMove={handleJoystickPointerMove}
            onPointerUp={handleJoystickPointerUp}
            onPointerCancel={handleJoystickPointerUp}
            onContextMenu={handleContextMenu}
            className={`relative w-36 h-36 sm:w-42 sm:h-42 rounded-full bg-[#E5E7EB]/90 border-3 border-[#1E293B] shadow-[0_4px_0_#1E293B,inset_0_2px_0_#FFFFFF] flex items-center justify-center cursor-grab active:cursor-grabbing touch-none ${
              isDragging ? 'ring-2 ring-[#FACC15]' : ''
            }`}
            style={{
              touchAction: 'none',
              WebkitTouchCallout: 'none',
              WebkitUserSelect: 'none',
            }}
          >
            {/* Cardinal Direction Notches */}
            <div className={`absolute top-2.5 w-2.5 h-2.5 rounded-full border border-[#1E293B] ${activeDir === 'up' ? 'bg-[#FACC15] scale-125' : 'bg-[#94A3B8]'} transition-all`} />
            <div className={`absolute bottom-2.5 w-2.5 h-2.5 rounded-full border border-[#1E293B] ${activeDir === 'down' ? 'bg-[#FACC15] scale-125' : 'bg-[#94A3B8]'} transition-all`} />
            <div className={`absolute left-2.5 w-2.5 h-2.5 rounded-full border border-[#1E293B] ${activeDir === 'left' ? 'bg-[#FACC15] scale-125' : 'bg-[#94A3B8]'} transition-all`} />
            <div className={`absolute right-2.5 w-2.5 h-2.5 rounded-full border border-[#1E293B] ${activeDir === 'right' ? 'bg-[#FACC15] scale-125' : 'bg-[#94A3B8]'} transition-all`} />

            {/* Concentric Guide Ring */}
            <div className="absolute w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-dashed border-[#94A3B8] pointer-events-none" />

            {/* Draggable Thumbstick Knob */}
            <div
              className={`absolute w-16 h-16 sm:w-18 sm:h-18 rounded-full border-3 border-[#1E293B] flex items-center justify-center pointer-events-none transition-transform duration-75 ${
                isDragging
                  ? 'bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] shadow-[0_3px_0_#1E293B]'
                  : 'bg-gradient-to-b from-[#FFFFFF] to-[#CBD5E1] shadow-[0_3px_0_#1E293B]'
              }`}
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            >
              <div className="w-6 h-6 rounded-full bg-[#E2E8F0] border-2 border-[#64748B] flex items-center justify-center">
                <div className={`w-2.5 h-2.5 rounded-full ${isDragging ? 'bg-[#182238]' : 'bg-[#2563EB]'}`} />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Authentic Super Famicom / SNES 4-Color Diamond */}
        <div
          onContextMenu={handleContextMenu}
          className="relative w-44 h-40 sm:w-48 sm:h-44 pointer-events-auto flex items-center justify-center select-none touch-none"
          style={{
            touchAction: 'none',
            WebkitTouchCallout: 'none',
            WebkitUserSelect: 'none',
          }}
        >
          {/* Classic Light-Gray Angled Shell */}
          <div className="absolute inset-0 bg-[#E5E7EB]/90 rounded-3xl border-3 border-[#1E293B] shadow-[0_5px_0_#1E293B,inset_0_2px_0_#FFFFFF] rotate-[-12deg] pointer-events-none" />

          {/* (X) Top Blue Button - Soco / Parar Bomba */}
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (onStopOrPunchDown) onStopOrPunchDown();
              else onActionDown();
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (onStopOrPunchUp) onStopOrPunchUp();
              else onActionUp();
            }}
            onPointerLeave={(e) => {
              e.preventDefault();
              if (onStopOrPunchUp) onStopOrPunchUp();
              else onActionUp();
            }}
            onPointerCancel={(e) => {
              e.preventDefault();
              if (onStopOrPunchUp) onStopOrPunchUp();
              else onActionUp();
            }}
            onContextMenu={handleContextMenu}
            className="absolute top-1 left-16 sm:left-18 w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-b from-[#60A5FA] to-[#2563EB] active:scale-90 text-white font-pixel text-xs font-bold border-2 border-[#1E293B] shadow-[0_3px_0_#1E293B] flex flex-col items-center justify-center z-20 cursor-pointer touch-none"
            title="Botão X: Parar Bomba / Soco"
            style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
          >
            <span className="text-xs">X</span>
            <span className="text-[8px] font-sans font-bold">SOCO</span>
          </button>

          {/* (Y) Left Green Button - Luva / Habilidade */}
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onActionDown();
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onActionUp();
            }}
            onPointerLeave={(e) => {
              e.preventDefault();
              onActionUp();
            }}
            onPointerCancel={(e) => {
              e.preventDefault();
              onActionUp();
            }}
            onContextMenu={handleContextMenu}
            className="absolute top-12 sm:top-14 left-2 w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-b from-[#4ADE80] to-[#16A34A] active:scale-90 text-white font-pixel text-xs font-bold border-2 border-[#1E293B] shadow-[0_3px_0_#1E293B] flex flex-col items-center justify-center z-20 cursor-pointer touch-none"
            title="Botão Y: Luva / Habilidade"
            style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
          >
            <span className="text-xs">Y</span>
            <span className="text-[8px] font-sans font-bold">LUVA</span>
          </button>

          {/* (B) Bottom Yellow Button - Pulo / Montaria */}
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onActionDown();
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onActionUp();
            }}
            onPointerLeave={(e) => {
              e.preventDefault();
              onActionUp();
            }}
            onPointerCancel={(e) => {
              e.preventDefault();
              onActionUp();
            }}
            onContextMenu={handleContextMenu}
            className="absolute bottom-2 left-16 sm:left-18 w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-b from-[#FEF08A] to-[#EAB308] active:scale-90 text-[#182238] font-pixel text-xs font-bold border-2 border-[#1E293B] shadow-[0_3px_0_#1E293B] flex flex-col items-center justify-center z-20 cursor-pointer touch-none"
            title="Botão B: Habilidade de Montaria (Pulo / Investida)"
            style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
          >
            <span className="text-xs font-bold">B</span>
            <span className="text-[8px] font-sans font-bold">PULO</span>
          </button>

          {/* (A) Right Red Button - Primary Bomb */}
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onBombDown();
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onBombUp();
            }}
            onPointerLeave={(e) => {
              e.preventDefault();
              onBombUp();
            }}
            onPointerCancel={(e) => {
              e.preventDefault();
              onBombUp();
            }}
            onContextMenu={handleContextMenu}
            className="absolute top-12 sm:top-14 right-2 w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-gradient-to-b from-[#F87171] to-[#DC2626] active:scale-90 text-white font-pixel text-sm font-bold border-3 border-[#1E293B] shadow-[0_4px_0_#1E293B] flex flex-col items-center justify-center z-20 cursor-pointer touch-none"
            title="Botão A: Soltar Bomba"
            style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
          >
            <span className="text-sm font-bold">A</span>
            <span className="text-[8px] font-sans font-extrabold uppercase">BOMBA</span>
          </button>
        </div>
      </div>

      {/* Chrome Android Guidance Modal */}
      {showChromeGuide && (
        <div className="fixed inset-0 z-50 bg-[#0A1D3B]/60 backdrop-blur-xs flex items-center justify-center p-4 pointer-events-auto">
          <div className="mb-panel relative w-full max-w-md p-5 text-[#0A1D3B]">
            <button
              onClick={() => setShowChromeGuide(false)}
              className="absolute top-3.5 right-3.5 p-1.5 mb-btn-ice cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 mb-3 text-[#1668F0]">
              <Smartphone className="w-5 h-5" />
              <h3 className="font-ui font-black text-sm uppercase text-[#0A1D3B]">Como Evitar Menus do Chrome</h3>
            </div>

            <p className="text-xs text-[#475569] mb-4 leading-relaxed">
              O Google Chrome no Android possui um recurso chamado <strong>"Tocar para pesquisar"</strong> (Touch to Search)
              que abre sugestões do Google ao segurar toques na tela.
            </p>

            <div className="divide-y divide-[#CBD5E1] border-y border-[#CBD5E1] text-xs text-[#0A1D3B]">
              <div className="py-2.5 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-[#1668F0] text-white font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  No Chrome, toque nos <strong>3 pontinhos</strong> (canto superior direito) e abra <strong>Configurações</strong>.
                </span>
              </div>
              <div className="py-2.5 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-[#1668F0] text-white font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                  2
                </span>
                <span>
                  Toque em <strong>Serviços do Google</strong>.
                </span>
              </div>
              <div className="py-2.5 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-[#1668F0] text-white font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  Toque em <strong>Tocar para pesquisar</strong> e <strong>desative</strong> a opção.
                </span>
              </div>
              <div className="py-2.5 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-md bg-[#FACC15] border border-[#0F2B5B] text-[#0A1D3B] font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                  ★
                </span>
                <span>
                  <strong>Dica Pro:</strong> Escolha <strong>"Instalar aplicativo"</strong> ou <strong>"Adicionar à tela inicial"</strong> para jogar em tela cheia sem interferências do navegador.
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowChromeGuide(false)}
              className="mt-4 w-full py-2.5 mb-btn-blue font-ui font-black text-xs cursor-pointer"
            >
              ENTENDI, VOLTAR AO JOGO
            </button>
          </div>
        </div>
      )}
    </>
  );
});
