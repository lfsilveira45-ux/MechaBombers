/**
 * MechaBombers - HUDCustomizationScreen
 * Full-screen interactive HUD & Controls Customization Editor:
 * - Static non-interactive 3D arena background (reusing ArenaPreview3D at match camera perspective)
 * - Exact shared HudCanvasLayer rendering all 10 HUD elements
 * - Individual selection, direct drag repositioning, proportional scale resizing
 * - Properties Panel with element info, normalized X/Y %, scale, sensitivity, reset size/position
 * - Clean Preview mode, Reset Defaults, Save, and Back with unsaved-changes confirmation
 */

import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  Eye,
  EyeOff,
  Save,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Check,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { ArenaTheme } from '../game/types';
import {
  HUDElementId,
  HUDLayoutConfig,
  HUD_ELEMENT_META,
  HUD_ELEMENT_ORDER,
  HUD_MAX_SCALE,
  HUD_MIN_SCALE,
  SafeViewportRect,
  clampNormalizedPosition,
  clampScale,
  clampSensitivity,
  cloneHUDLayout,
  createDefaultHUDLayout,
  resolveAllHUDPositions,
} from '../game/hudLayout';
import { sound } from '../audio/soundEngine';
import { appResourceManager } from '../graphics/appResourceManager';
import { ArenaPreview3D } from './ArenaPreview3D';
import { HudCanvasLayer } from './hud/HudCanvasLayer';

interface HUDCustomizationScreenProps {
  theme: ArenaTheme;
  initialLayout: HUDLayoutConfig;
  safeRect: SafeViewportRect;
  isPt: boolean;
  onSaveLayout: (nextLayout: HUDLayoutConfig) => void;
  onClose: () => void;
}

export const HUDCustomizationScreen: React.FC<HUDCustomizationScreenProps> = ({
  theme,
  initialLayout,
  safeRect,
  isPt,
  onSaveLayout,
  onClose,
}) => {
  const [draftLayout, setDraftLayout] = useState<HUDLayoutConfig>(() => cloneHUDLayout(initialLayout));
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(initialLayout));
  const [selectedId, setSelectedId] = useState<HUDElementId>('joystick');
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [showUnsavedPrompt, setShowUnsavedPrompt] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);

  useEffect(() => appResourceManager.acquireBlockingModal(), []);

  const dragStateRef = useRef<{
    id: HUDElementId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(draftLayout) !== savedSnapshot,
    [draftLayout, savedSnapshot]
  );

  const resolvedPositions = useMemo(
    () => resolveAllHUDPositions(draftLayout, safeRect, 6),
    [draftLayout, safeRect]
  );

  const selectedConfig = draftLayout.elements[selectedId];
  const selectedMeta = HUD_ELEMENT_META[selectedId];
  const selectedPos = resolvedPositions[selectedId];

  // Global pointer move/up listeners for smooth drag across the whole viewport
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;

      const targetCenterX = e.clientX - drag.offsetX;
      const targetCenterY = e.clientY - drag.offsetY;

      const rawNormX = (targetCenterX - safeRect.left) / Math.max(1, safeRect.width);
      const rawNormY = (targetCenterY - safeRect.top) / Math.max(1, safeRect.height);

      setDraftLayout((prev) => {
        const el = prev.elements[drag.id];
        const clamped = clampNormalizedPosition(drag.id, rawNormX, rawNormY, el.scale, safeRect, 6);
        return {
          ...prev,
          elements: {
            ...prev.elements,
            [drag.id]: {
              ...el,
              x: clamped.x,
              y: clamped.y,
            },
          },
        };
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [safeRect]);

  const handleElementDragStart = useCallback(
    (id: HUDElementId, e: React.PointerEvent) => {
      if (isPreviewMode) return;
      const currentPos = resolvedPositions[id];
      dragStateRef.current = {
        id,
        pointerId: e.pointerId,
        offsetX: e.clientX - currentPos.centerX,
        offsetY: e.clientY - currentPos.centerY,
      };
      setSelectedId(id);
    },
    [isPreviewMode, resolvedPositions]
  );

  const updateSelectedScale = useCallback(
    (nextScale: number) => {
      setDraftLayout((prev) => {
        const cur = prev.elements[selectedId];
        const clampedScale = clampScale(nextScale);
        const clampedPos = clampNormalizedPosition(
          selectedId,
          cur.x,
          cur.y,
          clampedScale,
          safeRect,
          6
        );
        return {
          ...prev,
          elements: {
            ...prev.elements,
            [selectedId]: {
              ...cur,
              scale: clampedScale,
              x: clampedPos.x,
              y: clampedPos.y,
            },
          },
        };
      });
    },
    [selectedId, safeRect]
  );

  const handleResetSelectedPosition = useCallback(() => {
    sound.playMenuSelect();
    const defaults = createDefaultHUDLayout();
    const defEl = defaults.elements[selectedId];
    setDraftLayout((prev) => {
      const cur = prev.elements[selectedId];
      const clamped = clampNormalizedPosition(selectedId, defEl.x, defEl.y, cur.scale, safeRect, 6);
      return {
        ...prev,
        elements: {
          ...prev.elements,
          [selectedId]: {
            ...cur,
            x: clamped.x,
            y: clamped.y,
          },
        },
      };
    });
  }, [selectedId, safeRect]);

  const handleResetSelectedSize = useCallback(() => {
    sound.playMenuSelect();
    updateSelectedScale(1.0);
  }, [updateSelectedScale]);

  const handleRestoreAllDefaults = useCallback(() => {
    sound.playMenuSelect();
    setDraftLayout(createDefaultHUDLayout());
  }, []);

  const handleSave = useCallback(() => {
    sound.playMenuSelect();
    onSaveLayout(draftLayout);
    setSavedSnapshot(JSON.stringify(draftLayout));
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 1800);
  }, [draftLayout, onSaveLayout]);

  const handleRequestBack = useCallback(() => {
    sound.playMenuCancel();
    if (isDirty) {
      setShowUnsavedPrompt(true);
    } else {
      onClose();
    }
  }, [isDirty, onClose]);

  const cycleSelectedElement = useCallback(
    (delta: number) => {
      sound.playMenuSelect();
      const idx = HUD_ELEMENT_ORDER.indexOf(selectedId);
      const nextIdx = (idx + delta + HUD_ELEMENT_ORDER.length) % HUD_ELEMENT_ORDER.length;
      setSelectedId(HUD_ELEMENT_ORDER[nextIdx]);
    },
    [selectedId]
  );

  return (
    <div className="fixed inset-0 z-50 bg-[#04091a] overflow-hidden select-none">
      {/* 1. Authentic Static 3D Arena Background */}
      <div className="absolute inset-0">
        <ArenaPreview3D
          theme={theme}
          arenaSize={17}
          interactive={false}
          showOverlayControls={false}
        />
      </div>

      {/* Subtle subtle editor framing vignette in edit mode */}
      {!isPreviewMode && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 80px rgba(2, 6, 23, 0.45)',
          }}
        />
      )}

      {/* 2. Shared Interactive HUD Layer */}
      <HudCanvasLayer
        mode={isPreviewMode ? 'preview' : 'edit'}
        layout={draftLayout}
        safeRect={safeRect}
        isPt={isPt}
        timeRemaining={39}
        roundDuration={180}
        showGamepad={true}
        selectedId={selectedId}
        onSelectElement={setSelectedId}
        onElementDragStart={handleElementDragStart}
      />

      {/* 3. Top-Center Editor Action Toolbar (Hidden in Preview mode) */}
      {!isPreviewMode ? (
        <div className="fixed top-2.5 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-[#07132c]/95 border border-[#38bdf8]/80 shadow-[0_8px_28px_rgba(2,6,23,0.65),0_0_18px_rgba(34,211,238,0.2)] max-w-[94vw]">
          <button
            type="button"
            data-back-button="true"
            onClick={handleRequestBack}
            className="px-2.5 py-1.5 rounded-xl bg-[#0f254f] hover:bg-[#173672] border border-[#38bdf8]/45 text-[#e0f2fe] font-ui font-extrabold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isPt ? 'VOLTAR' : 'BACK'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.playMenuSelect();
              setIsPreviewMode(true);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-[#0f254f] hover:bg-[#173672] border border-[#38bdf8]/45 text-[#7dd3fc] font-ui font-extrabold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isPt ? 'VISUALIZAR' : 'PREVIEW'}</span>
          </button>

          <button
            type="button"
            onClick={handleRestoreAllDefaults}
            className="px-2.5 py-1.5 rounded-xl bg-[#0f254f] hover:bg-[#173672] border border-[#f59e0b]/55 text-[#fde68a] font-ui font-extrabold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isPt ? 'RESTAURAR PADRÃO' : 'RESET DEFAULTS'}</span>
            <span className="sm:hidden">{isPt ? 'PADRÃO' : 'RESET'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-b from-[#38bdf8] to-[#0284c7] hover:brightness-110 border border-[#bae6fd] text-[#041026] font-ui font-black text-[11px] flex items-center gap-1 cursor-pointer shadow-[0_0_14px_rgba(56,189,248,0.45)] transition-all"
          >
            {savedBanner ? <Check className="w-3.5 h-3.5 stroke-[2.8]" /> : <Save className="w-3.5 h-3.5" />}
            <span>{savedBanner ? (isPt ? 'SALVO!' : 'SAVED!') : (isPt ? 'SALVAR' : 'SAVE')}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            sound.playMenuSelect();
            setIsPreviewMode(false);
          }}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[#07132c]/95 border border-[#38bdf8]/85 text-[#e0f2fe] font-ui font-black text-xs flex items-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(34,211,238,0.3)] hover:bg-[#0e2656]"
        >
          <EyeOff className="w-4 h-4 text-[#22d3ee]" />
          <span>{isPt ? 'VOLTAR AO EDITOR' : 'EXIT PREVIEW'}</span>
        </button>
      )}

      {/* 4. Compact Properties Panel for Selected Element (Bottom-Center) */}
      {!isPreviewMode && (
        <div className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-40 w-[min(360px,92vw)] rounded-2xl bg-[#07132c]/95 border border-[#38bdf8]/75 shadow-[0_12px_32px_rgba(2,6,23,0.75),0_0_18px_rgba(34,211,238,0.18)] text-[#f0f9ff] overflow-hidden">
          {/* Header Bar */}
          <div className="flex items-center justify-between px-3 py-2 bg-[#0b1f47]/80 border-b border-[#38bdf8]/25">
            <div className="flex items-center gap-1.5 min-w-0">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" />
              <span className="font-ui font-black text-xs text-white truncate">
                {isPt ? selectedMeta.labelPt : selectedMeta.labelEn}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => cycleSelectedElement(-1)}
                title={isPt ? 'Elemento anterior' : 'Previous element'}
                className="p-1 rounded-lg bg-[#0f295c] hover:bg-[#193b7d] border border-[#38bdf8]/35 text-[#bae6fd] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => cycleSelectedElement(1)}
                title={isPt ? 'Próximo elemento' : 'Next element'}
                className="p-1 rounded-lg bg-[#0f295c] hover:bg-[#193b7d] border border-[#38bdf8]/35 text-[#bae6fd] cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsPanelCollapsed((prev) => !prev)}
                title={isPanelCollapsed ? (isPt ? 'Expandir painel' : 'Expand panel') : (isPt ? 'Minimizar painel' : 'Collapse panel')}
                className="p-1 rounded-lg bg-[#0f295c] hover:bg-[#193b7d] border border-[#38bdf8]/35 text-[#bae6fd] cursor-pointer ml-1"
              >
                {isPanelCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {!isPanelCollapsed && (
            <div className="p-3 space-y-2.5 text-xs">
              {/* Coordinates Readout + Quick Reset Position */}
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-2 font-accent font-bold text-[#94a3b8] tabular-nums">
                  <span>
                    X: <strong className="text-[#e0f2fe]">{Math.round(selectedPos.normX * 100)}%</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Y: <strong className="text-[#e0f2fe]">{Math.round(selectedPos.normY * 100)}%</strong>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleResetSelectedPosition}
                  className="px-2 py-1 rounded-lg bg-[#0f254f] hover:bg-[#173672] border border-[#38bdf8]/35 text-[10px] font-ui font-bold text-[#7dd3fc] cursor-pointer"
                >
                  {isPt ? 'Restaurar Posição' : 'Reset Position'}
                </button>
              </div>

              {/* Scale Slider & +/- Controls */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-ui font-bold text-[11px] text-[#cbd5e1]">
                    {isPt ? 'Tamanho / Escala' : 'Size / Scale'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-accent font-black text-xs text-[#facc15] tabular-nums">
                      {selectedConfig.scale.toFixed(2)}x
                    </span>
                    <button
                      type="button"
                      onClick={handleResetSelectedSize}
                      className="px-2 py-0.5 rounded-lg bg-[#0f254f] hover:bg-[#173672] border border-[#38bdf8]/35 text-[10px] font-ui font-bold text-[#7dd3fc] cursor-pointer"
                    >
                      {isPt ? 'Restaurar Tamanho' : 'Reset Size'}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateSelectedScale(selectedConfig.scale - 0.05)}
                    className="w-7 h-7 rounded-lg bg-[#0f254f] hover:bg-[#173672] border border-[#38bdf8]/45 flex items-center justify-center text-[#e0f2fe] cursor-pointer shrink-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>

                  <input
                    type="range"
                    min={HUD_MIN_SCALE}
                    max={HUD_MAX_SCALE}
                    step={0.02}
                    value={selectedConfig.scale}
                    onChange={(e) => updateSelectedScale(parseFloat(e.target.value))}
                    className="flex-1 accent-[#22d3ee] cursor-pointer h-2 bg-[#0f254f] rounded-lg"
                  />

                  <button
                    type="button"
                    onClick={() => updateSelectedScale(selectedConfig.scale + 0.05)}
                    className="w-7 h-7 rounded-lg bg-[#0f254f] hover:bg-[#173672] border border-[#38bdf8]/45 flex items-center justify-center text-[#e0f2fe] cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Joystick Sensitivity quick control when joystick selected */}
              {selectedId === 'joystick' && (
                <div className="pt-1.5 border-t border-[#38bdf8]/20 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-ui font-bold text-[#cbd5e1]">
                      {isPt ? 'Sensibilidade do Analógico' : 'Joystick Sensitivity'}
                    </span>
                    <span className="font-accent font-bold text-[#22d3ee] tabular-nums">
                      {Math.round(draftLayout.joystickSensitivity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.05}
                    value={draftLayout.joystickSensitivity}
                    onChange={(e) =>
                      setDraftLayout((prev) => ({
                        ...prev,
                        joystickSensitivity: clampSensitivity(parseFloat(e.target.value)),
                      }))
                    }
                    className="w-full accent-[#22d3ee] cursor-pointer h-1.5 bg-[#0f254f] rounded-lg"
                  />
                </div>
              )}

              {/* Drag Hint */}
              <div className="text-[10px] text-[#7dd3fc]/75 text-center font-ui">
                {isPt
                  ? 'Arraste qualquer elemento diretamente na tela para reposicionar'
                  : 'Drag any HUD element directly on screen to reposition'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Unsaved Changes Confirmation Modal */}
      {showUnsavedPrompt && (
        <div className="fixed inset-0 z-50 bg-[#020617]/85 flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl p-5 bg-[#07132c] border border-[#38bdf8]/80 shadow-[0_18px_40px_rgba(2,6,23,0.85)] text-center text-[#f0f9ff]">
            <h3 className="font-ui font-black text-sm uppercase tracking-wide text-white mb-2">
              {isPt ? 'ALTERAÇÕES NÃO SALVAS' : 'UNSAVED CHANGES'}
            </h3>
            <p className="font-ui text-xs text-[#cbd5e1] mb-4">
              {isPt
                ? 'Você modificou o layout dos controles. Deseja salvar antes de sair?'
                : 'You modified the HUD layout. Save changes before leaving?'}
            </p>
            <div className="flex flex-col gap-2 font-ui font-black text-xs">
              <button
                type="button"
                onClick={() => {
                  onSaveLayout(draftLayout);
                  setShowUnsavedPrompt(false);
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-[#041026] border border-[#bae6fd] cursor-pointer"
              >
                {isPt ? 'SALVAR E SAIR' : 'SAVE & EXIT'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUnsavedPrompt(false);
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl bg-[#7f1d1d]/70 hover:bg-[#991b1b] text-[#fecaca] border border-[#f87171]/60 cursor-pointer"
              >
                {isPt ? 'DESCARTAR E SAIR' : 'DISCARD & EXIT'}
              </button>
              <button
                type="button"
                onClick={() => setShowUnsavedPrompt(false)}
                className="w-full py-2 rounded-xl bg-[#0f254f] hover:bg-[#173672] text-[#cbd5e1] border border-[#38bdf8]/35 cursor-pointer"
              >
                {isPt ? 'CONTINUAR EDITANDO' : 'KEEP EDITING'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
