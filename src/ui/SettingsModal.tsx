/**
 * MechaBombers - Light Classic Retro Game Settings Modal
 * Category Tabs:
 * 1. Gráficos & 3D
 * 2. Áudio & Som
 * 3. Geral & Controles
 */

import React, { Suspense, lazy, useState, useEffect } from 'react';
import {
  GameSettings,
  InputDevice,
  GraphicsQualityPreset,
  AntiAliasingMode,
  TargetFps,
  PostProcessingQuality,
} from '../game/types';
import { resolveGraphicsPresetSettings } from '../hooks/useGameSettings';
import { sessionCoordinator } from '../core/sessionCoordinator';
import { isArenaShadowTheme } from '../graphics/scene/lightingManager';
import { uiAudio } from '../audio/gameAudioBridge';
import { gameAudioEvents } from '../game/events/gameAudioEvents';
import {
  X,
  Volume2,
  Music,
  Monitor,
  Globe,
  VolumeX,
  Gamepad2,
  Maximize2,
  Minimize2,
  Sliders,
  Sparkles,
  Zap,
  Gauge,
  Eye,
  Check,
  LayoutGrid,
  Sun,
  Moon
} from 'lucide-react';

const GamepadMappingModal = lazy(() =>
  import('./GamepadMappingModal').then((m) => ({ default: m.GamepadMappingModal }))
);
const AudioStudioModal = lazy(() =>
  import('./AudioStudioModal').then((m) => ({ default: m.AudioStudioModal }))
);

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (newSettings: Partial<GameSettings>) => void;
  onClose: () => void;
  onOpenHudEditor?: () => void;
  playerDevices?: Record<number, InputDevice>;
  onUpdatePlayerDevice?: (playerId: number, device: InputDevice) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
  onOpenHudEditor,
  playerDevices = { 1: 'keyboard_1', 2: 'cpu', 3: 'cpu', 4: 'cpu', 5: 'cpu', 6: 'cpu' },
  onUpdatePlayerDevice = () => {},
}) => {
  const isPt = settings.language === 'pt';
  const [activeTab, setActiveTab] = useState<'graphics' | 'audio' | 'general'>('graphics');
  const [showGamepadModal, setShowGamepadModal] = useState(false);
  const [showAudioStudioModal, setShowAudioStudioModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => !!document.fullscreenElement);

  useEffect(() => sessionCoordinator.acquireBlockingModal(), []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullscreen = async () => {
    uiAudio.playSelect();
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
      }
    } catch (err) {
      console.warn('Fullscreen toggle request failed:', err);
    }
  };

  const handleSfxChange = (val: number) => {
    onUpdateSettings({ sfxVolume: val });
    uiAudio.setSfxVolume(val);
    gameAudioEvents.playBombDrop();
  };

  const handleMusicChange = (val: number) => {
    onUpdateSettings({ musicVolume: val });
    uiAudio.setMusicVolume(val);
  };

  const toggleMuteAll = () => {
    const isMuted = settings.sfxVolume === 0 && settings.musicVolume === 0;
    if (isMuted) {
      uiAudio.setSfxVolume(0.8);
      uiAudio.setMusicVolume(0.45);
      onUpdateSettings({ sfxVolume: 0.8, musicVolume: 0.45 });
      uiAudio.playSelect();
    } else {
      uiAudio.setSfxVolume(0);
      uiAudio.setMusicVolume(0);
      onUpdateSettings({ sfxVolume: 0, musicVolume: 0 });
    }
  };

  const setPreset = (preset: GraphicsQualityPreset) => {
    uiAudio.playSelect();
    if (preset === 'custom') {
      onUpdateSettings({ graphicsPreset: 'custom' });
      return;
    }
    onUpdateSettings({
      graphicsPreset: preset,
      ...resolveGraphicsPresetSettings(preset),
    });
  };

  const isMuted = settings.sfxVolume === 0 && settings.musicVolume === 0;

  const isDark = settings.uiTheme === 'dark';

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1D3B]/80 dark:bg-black/80 flex items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-panel max-w-lg w-full max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-4 bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] dark:from-[#16223b] dark:to-[#0d1628] border-b-2 border-[#0F2B5B] dark:border-[#254885]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] dark:text-slate-100 uppercase tracking-tight">
              {isPt ? 'CONFIGURAÇÕES DO JOGO' : 'GAME SETTINGS'}
            </h2>
          </div>
          <button
            data-back-button="true"
            onClick={() => {
              uiAudio.playCancel();
              onClose();
            }}
            className="p-1.5 mb-btn-ice cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b-2 border-[#CBD5E1] dark:border-slate-700 bg-[#EAF2FF] dark:bg-[#0b1324] p-1.5 gap-1.5 text-xs font-ui font-black">
          <button
            onClick={() => {
              uiAudio.playSelect();
              setActiveTab('graphics');
            }}
            className={`flex-1 py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'graphics'
                ? 'mb-btn-gold'
                : 'bg-white dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400 hover:text-[#0A1D3B] dark:hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isPt ? 'GRÁFICOS' : 'GRAPHICS'}</span>
          </button>

          <button
            onClick={() => {
              uiAudio.playSelect();
              setActiveTab('audio');
            }}
            className={`flex-1 py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'audio'
                ? 'mb-btn-gold'
                : 'bg-white dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400 hover:text-[#0A1D3B] dark:hover:text-white'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{isPt ? 'ÁUDIO' : 'AUDIO'}</span>
          </button>

          <button
            onClick={() => {
              uiAudio.playSelect();
              setActiveTab('general');
            }}
            className={`flex-1 py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'general'
                ? 'mb-btn-gold'
                : 'bg-white dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400 hover:text-[#0A1D3B] dark:hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{isPt ? 'GERAL' : 'GENERAL'}</span>
          </button>
        </div>

        {/* Modal Tab Body with Clean Hairline Dividers */}
        <div className="px-4 sm:px-5 py-2 text-xs text-[#0A1D3B] dark:text-slate-100 bg-white dark:bg-[#0f172a] overflow-y-auto flex-1 divide-y divide-[#CBD5E1] dark:divide-slate-700/80">
          {/* TAB 1: GRAPHICS & 3D PERFORMANCE */}
          {activeTab === 'graphics' && (
            <>
              <div className="py-3.5 space-y-2.5">
                <div className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Sparkles className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{isPt ? 'Preset de Desempenho & Qualidade' : 'Performance & Quality Preset'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() => setPreset('performance')}
                    className={`py-2 px-2 rounded-xl font-ui font-black text-[11px] flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      settings.graphicsPreset === 'performance'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    <Zap className="w-4 h-4 text-[#D97706]" />
                    <span>{isPt ? 'DESEMPENHO' : 'PERFORMANCE'}</span>
                    <span className="text-[10px] opacity-80 font-semibold">{isPt ? 'Máx FPS' : 'Max FPS'}</span>
                  </button>

                  <button
                    onClick={() => setPreset('balanced')}
                    className={`py-2 px-2 rounded-xl font-ui font-black text-[11px] flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      settings.graphicsPreset === 'balanced'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    <Gauge className="w-4 h-4 text-[#16A34A]" />
                    <span>{isPt ? 'EQUILIBRADO' : 'BALANCED'}</span>
                    <span className="text-[10px] opacity-80 font-semibold">{isPt ? 'Nativo' : 'Native'}</span>
                  </button>

                  <button
                    onClick={() => setPreset('ultra')}
                    className={`py-2 px-2 rounded-xl font-ui font-black text-[11px] flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      settings.graphicsPreset === 'ultra'
                        ? 'mb-btn-blue'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>ULTRA</span>
                    <span className="text-[10px] opacity-80 font-semibold">{isPt ? 'Máximo' : 'Max Quality'}</span>
                  </button>

                  <button
                    onClick={() => setPreset('custom')}
                    className={`py-2 px-2 rounded-xl font-ui font-black text-[11px] flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      settings.graphicsPreset === 'custom'
                        ? 'mb-btn-blue'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    <Eye className="w-4 h-4" />
                    <span>CUSTOM</span>
                    <span className="text-[10px] opacity-80 font-semibold">Manual</span>
                  </button>
                </div>
              </div>

              {/* Anti-Aliasing */}
              <div className="py-3.5 space-y-2">
                <div className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Eye className="w-4 h-4 text-[#1668F0] shrink-0" />
                  <span>{isPt ? 'Anti-Aliasing (Suavização)' : 'Anti-Aliasing'}</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'off', labelPt: 'DESLIGADO', labelEn: 'OFF', descPt: 'Zero Lag', descEn: 'Zero Lag' },
                    { id: 'fxaa', labelPt: 'FXAA', labelEn: 'FXAA', descPt: 'Rápido', descEn: 'Fast' },
                    { id: 'msaa_ultra', labelPt: 'MSAA ULTRA', labelEn: 'MSAA ULTRA', descPt: 'Bordas Nítidas', descEn: 'Sharp Edges' },
                  ].map((aa) => (
                    <button
                      key={aa.id}
                      onClick={() => {
                        uiAudio.playSelect();
                        onUpdateSettings({ antiAliasing: aa.id as AntiAliasingMode, graphicsPreset: 'custom' });
                      }}
                      className={`py-2 px-2 rounded-xl text-center font-ui font-black text-[11px] transition-all cursor-pointer flex flex-col items-center ${
                        settings.antiAliasing === aa.id
                          ? 'mb-btn-blue'
                          : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                      }`}
                    >
                      <span>{isPt ? aa.labelPt : aa.labelEn}</span>
                      <span className="text-[10px] font-semibold opacity-80 mt-0.5">{isPt ? aa.descPt : aa.descEn}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* FPS Target & Partículas */}
              <div className="py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="flex items-center gap-1.5 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                    <Gauge className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    <span>Target FPS</span>
                  </span>
                  <div className="flex gap-1.5">
                    {[30, 60, 120].map((fps) => (
                      <button
                        key={fps}
                        onClick={() => {
                          uiAudio.playSelect();
                          onUpdateSettings({ targetFps: fps as TargetFps });
                        }}
                        className={`flex-1 py-2 rounded-xl text-center font-ui font-black text-xs transition-all cursor-pointer tabular-nums ${
                          settings.targetFps === fps
                            ? 'mb-btn-gold'
                            : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                        }`}
                      >
                        {fps}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 sm:pl-4 sm:border-l sm:border-[#CBD5E1] dark:sm:border-slate-700">
                  <span className="flex items-center gap-1.5 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                    <Sparkles className="w-3.5 h-3.5 text-[#1668F0] shrink-0" />
                    <span>{isPt ? 'Partículas 3D' : '3D Particles'}</span>
                  </span>
                  <div className="flex gap-1.5">
                    {[
                      { id: 'low', labelPt: 'BAIXA', labelEn: 'LOW' },
                      { id: 'high', labelPt: 'ALTA', labelEn: 'HIGH' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          uiAudio.playSelect();
                          onUpdateSettings({ particleQuality: p.id as 'low' | 'high', graphicsPreset: 'custom' });
                        }}
                        className={`flex-1 py-2 rounded-xl text-center font-ui font-black text-xs transition-all cursor-pointer ${
                          settings.particleQuality === p.id
                            ? 'mb-btn-blue'
                            : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                        }`}
                      >
                        {isPt ? p.labelPt : p.labelEn}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Resolution Scale (Max DPR) & Dynamic Resolution */}
              <div className="py-3.5 space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                      <Maximize2 className="w-3.5 h-3.5 text-[#1668F0] shrink-0" />
                      <span>{isPt ? 'Escala de Resolução (DPR Máx.)' : 'Resolution Scale (Max DPR)'}</span>
                    </span>
                    <span className="font-accent text-xs font-bold text-[#1668F0] dark:text-sky-400 tabular-nums">
                      {settings.resolutionScale.toFixed(2)}x
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[0.75, 1.0, 1.25, 1.5, 1.75].map((scale) => (
                      <button
                        key={scale}
                        onClick={() => {
                          uiAudio.playSelect();
                          onUpdateSettings({ resolutionScale: scale, graphicsPreset: 'custom' });
                        }}
                        className={`py-1.5 rounded-xl text-center font-ui font-black text-[11px] transition-all cursor-pointer tabular-nums ${
                          Math.abs(settings.resolutionScale - scale) < 0.02
                            ? 'mb-btn-blue'
                            : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                        }`}
                      >
                        {scale}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex flex-col leading-tight">
                    <span className="font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                      {isPt ? 'Resolução Dinâmica (Auto FPS)' : 'Dynamic Resolution (Auto FPS)'}
                    </span>
                    <span className="text-[10px] font-semibold text-[#475569] dark:text-slate-400">
                      {isPt
                        ? 'Ajusta resolução suavemente se o FPS cair'
                        : 'Gently scales resolution if FPS drops'}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateSettings({
                        dynamicResolution: !settings.dynamicResolution,
                        graphicsPreset: 'custom',
                      });
                    }}
                    className={`px-3.5 py-1.5 rounded-xl font-ui font-black text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      settings.dynamicResolution
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    {settings.dynamicResolution ? (isPt ? 'LIGADO' : 'ON') : (isPt ? 'DESL' : 'OFF')}
                  </button>
                </div>
              </div>

              {/* Shadows & Post-Processing */}
              <div className="py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col leading-tight">
                    <span className="font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                      {isPt ? 'Sombras Dinâmicas' : 'Dynamic Shadows'}
                    </span>
                    <span className="text-[10px] font-semibold text-[#475569] dark:text-slate-400">
                      {settings.shadowsEnabled && !isArenaShadowTheme(settings.theme)
                        ? isPt
                          ? 'Inativas neste tema (Cyberpunk/Espaço)'
                          : 'Inactive on this theme (Cyberpunk/Space)'
                        : isPt
                          ? 'Desligar economiza GPU mobile'
                          : 'Off saves mobile GPU'}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateSettings({
                        shadowsEnabled: !settings.shadowsEnabled,
                        graphicsPreset: 'custom',
                      });
                    }}
                    className={`px-3 py-1.5 rounded-xl font-ui font-black text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      settings.shadowsEnabled
                        ? 'mb-btn-blue'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    {settings.shadowsEnabled ? (isPt ? 'LIGADO' : 'ON') : (isPt ? 'DESL' : 'OFF')}
                  </button>
                </div>

                <div className="space-y-2 sm:pl-4 sm:border-l sm:border-[#CBD5E1] dark:sm:border-slate-700">
                  <span className="flex items-center gap-1.5 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                    <Sliders className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                    <span>{isPt ? 'Pós-Processamento' : 'Post-Processing'}</span>
                  </span>
                  <div className="flex gap-1.5">
                    {[
                      { id: 'off', labelPt: 'DESL', labelEn: 'OFF' },
                      { id: 'balanced', labelPt: 'BAL', labelEn: 'BAL' },
                      { id: 'high', labelPt: 'ALTO', labelEn: 'HIGH' },
                    ].map((pfx) => (
                      <button
                        key={pfx.id}
                        onClick={() => {
                          uiAudio.playSelect();
                          onUpdateSettings({
                            postProcessingQuality: pfx.id as PostProcessingQuality,
                            graphicsPreset: 'custom',
                          });
                        }}
                        className={`flex-1 py-1.5 rounded-xl text-center font-ui font-black text-[11px] transition-all cursor-pointer ${
                          settings.postProcessingQuality === pfx.id
                            ? 'mb-btn-blue'
                            : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                        }`}
                      >
                        {isPt ? pfx.labelPt : pfx.labelEn}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Performance Monitor Overlay Toggle */}
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Gauge className="w-4 h-4 text-[#0284C7]" />
                  <span>{isPt ? 'Monitor de Desempenho (FPS / Draw Calls)' : 'Performance Monitor (FPS / Draw Calls)'}</span>
                </span>
                <button
                  onClick={() => {
                    uiAudio.playSelect();
                    onUpdateSettings({ showPerformanceMonitor: !settings.showPerformanceMonitor });
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-ui font-black text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    settings.showPerformanceMonitor
                      ? 'mb-btn-gold'
                      : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                  }`}
                >
                  {settings.showPerformanceMonitor ? (isPt ? 'LIGADO' : 'ON') : (isPt ? 'DESL' : 'OFF')}
                </button>
              </div>

              {/* CRT Scanline Toggle */}
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Monitor className="w-4 h-4 text-[#16A34A]" />
                  <span>{isPt ? 'Filtro Scanlines CRT (Arcade Retro)' : 'Retro Arcade CRT Filter'}</span>
                </span>
                <button
                  onClick={() => {
                    uiAudio.playSelect();
                    onUpdateSettings({ showScanlines: !settings.showScanlines });
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-ui font-black text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    settings.showScanlines
                      ? 'mb-btn-gold'
                      : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                  }`}
                >
                  {settings.showScanlines ? (isPt ? 'LIGADO' : 'ON') : (isPt ? 'DESL' : 'OFF')}
                </button>
              </div>
            </>
          )}

          {/* TAB 2: AUDIO & SOUND */}
          {activeTab === 'audio' && (
            <>
              <div className="py-4 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Sliders className="w-4 h-4 text-[#1668F0] shrink-0" />
                  <span>{isPt ? 'Estúdio de Sons & Assets Customizados' : 'Audio Asset Studio & SFX Customizer'}</span>
                </span>
                <button
                  onClick={() => {
                    uiAudio.playSelect();
                    setShowAudioStudioModal(true);
                  }}
                  className="px-4 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isPt ? 'ABRIR ESTÚDIO' : 'OPEN STUDIO'}
                </button>
              </div>

              <div className="py-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                    <Volume2 className="w-4 h-4 text-[#D97706]" />
                    <span>{isPt ? 'Efeitos Sonoros (SFX)' : 'Sound Effects (SFX)'}</span>
                  </span>
                  <span className="font-accent text-sm text-[#B45309] font-bold tabular-nums">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.sfxVolume}
                  onChange={(e) => handleSfxChange(parseFloat(e.target.value))}
                  className="w-full accent-[#F59E0B] cursor-pointer h-2.5 bg-[#DCE9FF] rounded-lg"
                />
              </div>

              <div className="py-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                    <Music className="w-4 h-4 text-[#1668F0]" />
                    <span>{isPt ? 'Música Chiptune (BGM)' : 'Chiptune Music (BGM)'}</span>
                  </span>
                  <span className="font-accent text-sm text-[#1668F0] font-bold tabular-nums">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.musicVolume}
                  onChange={(e) => handleMusicChange(parseFloat(e.target.value))}
                  className="w-full accent-[#1668F0] cursor-pointer h-2.5 bg-[#DCE9FF] rounded-lg"
                />
              </div>

              <div className="py-4 flex items-center justify-between">
                <span className="text-[#0A1D3B] dark:text-slate-100 font-ui font-extrabold text-xs">{isPt ? 'Silenciar Todo o Áudio' : 'Mute All Audio'}</span>
                <button
                  onClick={toggleMuteAll}
                  className={`px-4 py-2 rounded-xl font-ui font-black text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isMuted
                      ? 'mb-btn-red'
                      : 'mb-btn-ice'
                  }`}
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#16A34A]" />}
                  <span>{isMuted ? (isPt ? 'DESMUTAR' : 'UNMUTE') : (isPt ? 'MUTAR TUDO' : 'MUTE ALL')}</span>
                </button>
              </div>
            </>
          )}

          {/* TAB 3: GENERAL & CONTROLS */}
          {activeTab === 'general' && (
            <>
              {onOpenHudEditor && (
                <div className="py-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                    <LayoutGrid className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <div className="flex flex-col leading-tight">
                      <span>{isPt ? 'Personalizar Controles (HUD)' : 'Customize HUD Controls'}</span>
                      <span className="text-[10px] font-semibold text-[#475569] dark:text-slate-400">
                        {isPt ? 'Posição, tamanho e layout da tela de partida' : 'Position, scale & match HUD layout'}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      uiAudio.playSelect();
                      onOpenHudEditor();
                    }}
                    className="px-3.5 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {isPt ? 'PERSONALIZAR CONTROLES' : 'CUSTOMIZE CONTROLS'}
                  </button>
                </div>
              )}

              <div className="py-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Eye className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <div className="flex flex-col leading-tight">
                    <span>{isPt ? 'Modo História: Enquadrar Arena' : 'Story Mode: Auto-Fit Arena'}</span>
                    <span className="text-[10px] font-semibold text-[#475569] dark:text-slate-400">
                      {isPt
                        ? 'Ajusta a câmera para mostrar todas as extremidades ao entrar na arena'
                        : 'Fits camera to show all arena boundaries upon entering battle'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    uiAudio.playSelect();
                    onUpdateSettings({
                      storyAutoFitArenaCamera: settings.storyAutoFitArenaCamera === false,
                    });
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-ui font-black text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    settings.storyAutoFitArenaCamera !== false
                      ? 'mb-btn-gold'
                      : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                  }`}
                >
                  {settings.storyAutoFitArenaCamera !== false ? (isPt ? 'LIGADO' : 'ON') : (isPt ? 'DESL' : 'OFF')}
                </button>
              </div>

              <div className="py-4 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Gamepad2 className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span>{isPt ? 'Controles Bluetooth / USB' : 'Bluetooth / USB Gamepads'}</span>
                </span>
                <button
                  onClick={() => {
                    uiAudio.playSelect();
                    setShowGamepadModal(true);
                  }}
                  className="px-4 py-2 mb-btn-gold font-ui font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isPt ? 'MAPEAR' : 'MAP'}
                </button>
              </div>

              <div className="py-4 flex items-center justify-between">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Maximize2 className="w-4 h-4 text-[#1668F0]" />
                  <span>{isPt ? 'Modo Tela Cheia' : 'Fullscreen Mode'}</span>
                </span>
                <button
                  onClick={toggleFullscreen}
                  className={`px-4 py-2 rounded-xl font-ui font-black text-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    isFullscreen
                      ? 'mb-btn-gold'
                      : 'mb-btn-ice'
                  }`}
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>{isPt ? 'SAIR' : 'EXIT'}</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>{isPt ? 'ATIVAR' : 'ENABLE'}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="py-4 flex items-center justify-between">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B] dark:text-slate-100">
                  <Globe className="w-4 h-4 text-[#7C3AED]" />
                  <span>{isPt ? 'Idioma da Interface' : 'Language'}</span>
                </span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateSettings({ language: 'pt' });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-ui font-black transition-colors cursor-pointer whitespace-nowrap ${
                      settings.language === 'pt'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    PT-BR
                  </button>
                  <button
                    onClick={() => {
                      uiAudio.playSelect();
                      onUpdateSettings({ language: 'en' });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-ui font-black transition-colors cursor-pointer whitespace-nowrap ${
                      settings.language === 'en'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t-2 border-[#0F2B5B] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] flex items-center justify-between gap-2">
          {onOpenHudEditor ? (
            <button
              onClick={() => {
                uiAudio.playSelect();
                onOpenHudEditor();
              }}
              className="px-3.5 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{isPt ? 'PERSONALIZAR CONTROLES' : 'CUSTOMIZE CONTROLS'}</span>
            </button>
          ) : (
            <div />
          )}

          <button
            onClick={() => {
              uiAudio.playSelect();
              onClose();
            }}
            className="px-6 py-2.5 mb-btn-gold font-ui font-black text-xs sm:text-sm cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <Check className="w-4 h-4" />
            <span>{isPt ? 'CONCLUIR' : 'DONE'}</span>
          </button>
        </div>
      </div>

      {showGamepadModal && (
        <Suspense fallback={null}>
          <GamepadMappingModal
            isOpen={showGamepadModal}
            onClose={() => setShowGamepadModal(false)}
            playerDevices={playerDevices}
            onUpdatePlayerDevice={onUpdatePlayerDevice}
            language={settings.language}
          />
        </Suspense>
      )}

      {showAudioStudioModal && (
        <Suspense fallback={null}>
          <AudioStudioModal
            isOpen={showAudioStudioModal}
            onClose={() => setShowAudioStudioModal(false)}
            language={settings.language}
          />
        </Suspense>
      )}
    </div>
  );
};
