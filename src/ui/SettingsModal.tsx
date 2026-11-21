/**
 * MechaBombers - Light Classic Retro Game Settings Modal
 * Category Tabs:
 * 1. Gráficos & 3D
 * 2. Áudio & Som
 * 3. Geral & Controles
 */

import React, { useState, useEffect } from 'react';
import { GameSettings, InputDevice, GraphicsQualityPreset, AntiAliasingMode, TargetFps } from '../game/types';
import { sound } from '../audio/soundEngine';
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
  LayoutGrid
} from 'lucide-react';
import { GamepadMappingModal } from './GamepadMappingModal';
import { AudioStudioModal } from './AudioStudioModal';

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
    sound.playMenuSelect();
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
    sound.setSfxVolume(val);
    sound.playBombDrop();
  };

  const handleMusicChange = (val: number) => {
    onUpdateSettings({ musicVolume: val });
    sound.setMusicVolume(val);
  };

  const toggleMuteAll = () => {
    const isMuted = settings.sfxVolume === 0 && settings.musicVolume === 0;
    if (isMuted) {
      sound.setSfxVolume(0.8);
      sound.setMusicVolume(0.45);
      onUpdateSettings({ sfxVolume: 0.8, musicVolume: 0.45 });
      sound.playMenuSelect();
    } else {
      sound.setSfxVolume(0);
      sound.setMusicVolume(0);
      onUpdateSettings({ sfxVolume: 0, musicVolume: 0 });
    }
  };

  const setPreset = (preset: GraphicsQualityPreset) => {
    sound.playMenuSelect();
    if (preset === 'performance') {
      onUpdateSettings({
        graphicsPreset: 'performance',
        antiAliasing: 'off',
        particleQuality: 'low',
        targetFps: 60,
      });
    } else if (preset === 'balanced') {
      onUpdateSettings({
        graphicsPreset: 'balanced',
        antiAliasing: 'fxaa',
        particleQuality: 'high',
        targetFps: 60,
      });
    } else if (preset === 'ultra') {
      onUpdateSettings({
        graphicsPreset: 'ultra',
        antiAliasing: 'msaa_ultra',
        particleQuality: 'high',
        targetFps: 120,
      });
    } else {
      onUpdateSettings({ graphicsPreset: 'custom' });
    }
  };

  const isMuted = settings.sfxVolume === 0 && settings.musicVolume === 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1D3B]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 select-none">
      <div className="mb-panel max-w-lg w-full max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-4 bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] border-b-2 border-[#0F2B5B]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] uppercase tracking-tight">
              {isPt ? 'CONFIGURAÇÕES DO JOGO' : 'GAME SETTINGS'}
            </h2>
          </div>
          <button
            data-back-button="true"
            onClick={() => {
              sound.playMenuCancel();
              onClose();
            }}
            className="p-1.5 mb-btn-ice cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b-2 border-[#CBD5E1] bg-[#EAF2FF] p-1.5 gap-1.5 text-xs font-ui font-black">
          <button
            onClick={() => {
              sound.playMenuSelect();
              setActiveTab('graphics');
            }}
            className={`flex-1 py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'graphics'
                ? 'mb-btn-gold'
                : 'bg-white border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B] hover:text-[#0A1D3B]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isPt ? 'GRÁFICOS' : 'GRAPHICS'}</span>
          </button>

          <button
            onClick={() => {
              sound.playMenuSelect();
              setActiveTab('audio');
            }}
            className={`flex-1 py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'audio'
                ? 'mb-btn-gold'
                : 'bg-white border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B] hover:text-[#0A1D3B]'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>{isPt ? 'ÁUDIO' : 'AUDIO'}</span>
          </button>

          <button
            onClick={() => {
              sound.playMenuSelect();
              setActiveTab('general');
            }}
            className={`flex-1 py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'general'
                ? 'mb-btn-gold'
                : 'bg-white border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B] hover:text-[#0A1D3B]'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{isPt ? 'GERAL' : 'GENERAL'}</span>
          </button>
        </div>

        {/* Modal Tab Body with Clean Hairline Dividers */}
        <div className="px-4 sm:px-5 py-2 text-xs text-[#0A1D3B] bg-white overflow-y-auto flex-1 divide-y divide-[#CBD5E1]">
          {/* TAB 1: GRAPHICS & 3D PERFORMANCE */}
          {activeTab === 'graphics' && (
            <>
              <div className="py-3.5 space-y-2.5">
                <div className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
                  <Sparkles className="w-4 h-4 text-[#16A34A] shrink-0" />
                  <span>{isPt ? 'Preset de Desempenho & Qualidade' : 'Performance & Quality Preset'}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() => setPreset('performance')}
                    className={`py-2 px-2 rounded-xl font-ui font-black text-[11px] flex flex-col items-center gap-1 transition-all cursor-pointer ${
                      settings.graphicsPreset === 'performance'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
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
                        : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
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
                        : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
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
                        : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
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
                <div className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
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
                        sound.playMenuSelect();
                        onUpdateSettings({ antiAliasing: aa.id as AntiAliasingMode, graphicsPreset: 'custom' });
                      }}
                      className={`py-2 px-2 rounded-xl text-center font-ui font-black text-[11px] transition-all cursor-pointer flex flex-col items-center ${
                        settings.antiAliasing === aa.id
                          ? 'mb-btn-blue'
                          : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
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
                  <span className="flex items-center gap-1.5 font-ui font-extrabold text-xs text-[#0A1D3B]">
                    <Gauge className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    <span>Target FPS</span>
                  </span>
                  <div className="flex gap-1.5">
                    {[30, 60, 120].map((fps) => (
                      <button
                        key={fps}
                        onClick={() => {
                          sound.playMenuSelect();
                          onUpdateSettings({ targetFps: fps as TargetFps });
                        }}
                        className={`flex-1 py-2 rounded-xl text-center font-ui font-black text-xs transition-all cursor-pointer tabular-nums ${
                          settings.targetFps === fps
                            ? 'mb-btn-gold'
                            : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
                        }`}
                      >
                        {fps}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 sm:pl-4 sm:border-l sm:border-[#CBD5E1]">
                  <span className="flex items-center gap-1.5 font-ui font-extrabold text-xs text-[#0A1D3B]">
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
                          sound.playMenuSelect();
                          onUpdateSettings({ particleQuality: p.id as 'low' | 'high', graphicsPreset: 'custom' });
                        }}
                        className={`flex-1 py-2 rounded-xl text-center font-ui font-black text-xs transition-all cursor-pointer ${
                          settings.particleQuality === p.id
                            ? 'mb-btn-blue'
                            : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
                        }`}
                      >
                        {isPt ? p.labelPt : p.labelEn}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* CRT Scanline Toggle */}
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
                  <Monitor className="w-4 h-4 text-[#16A34A]" />
                  <span>{isPt ? 'Filtro Scanlines CRT (Arcade Retro)' : 'Retro Arcade CRT Filter'}</span>
                </span>
                <button
                  onClick={() => {
                    sound.playMenuSelect();
                    onUpdateSettings({ showScanlines: !settings.showScanlines });
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-ui font-black text-xs transition-colors cursor-pointer whitespace-nowrap ${
                    settings.showScanlines
                      ? 'mb-btn-gold'
                      : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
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
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
                  <Sliders className="w-4 h-4 text-[#1668F0] shrink-0" />
                  <span>{isPt ? 'Estúdio de Sons & Assets Customizados' : 'Audio Asset Studio & SFX Customizer'}</span>
                </span>
                <button
                  onClick={() => {
                    sound.playMenuSelect();
                    setShowAudioStudioModal(true);
                  }}
                  className="px-4 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isPt ? 'ABRIR ESTÚDIO' : 'OPEN STUDIO'}
                </button>
              </div>

              <div className="py-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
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
                  <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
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
                <span className="text-[#0A1D3B] font-ui font-extrabold text-xs">{isPt ? 'Silenciar Todo o Áudio' : 'Mute All Audio'}</span>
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
                  <div className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
                    <LayoutGrid className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <div className="flex flex-col leading-tight">
                      <span>{isPt ? 'Personalizar Controles (HUD)' : 'Customize HUD Controls'}</span>
                      <span className="text-[10px] font-semibold text-[#475569]">
                        {isPt ? 'Posição, tamanho e layout da tela de partida' : 'Position, scale & match HUD layout'}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      sound.playMenuSelect();
                      onOpenHudEditor();
                    }}
                    className="px-3.5 py-2 mb-btn-blue font-ui font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {isPt ? 'PERSONALIZAR CONTROLES' : 'CUSTOMIZE CONTROLS'}
                  </button>
                </div>
              )}

              <div className="py-4 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
                  <Gamepad2 className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span>{isPt ? 'Controles Bluetooth / USB' : 'Bluetooth / USB Gamepads'}</span>
                </span>
                <button
                  onClick={() => {
                    sound.playMenuSelect();
                    setShowGamepadModal(true);
                  }}
                  className="px-4 py-2 mb-btn-gold font-ui font-black text-xs cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isPt ? 'MAPEAR' : 'MAP'}
                </button>
              </div>

              <div className="py-4 flex items-center justify-between">
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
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
                <span className="flex items-center gap-2 font-ui font-extrabold text-xs text-[#0A1D3B]">
                  <Globe className="w-4 h-4 text-[#7C3AED]" />
                  <span>{isPt ? 'Idioma da Interface' : 'Language'}</span>
                </span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateSettings({ language: 'pt' });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-ui font-black transition-colors cursor-pointer whitespace-nowrap ${
                      settings.language === 'pt'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
                    }`}
                  >
                    PT-BR
                  </button>
                  <button
                    onClick={() => {
                      sound.playMenuSelect();
                      onUpdateSettings({ language: 'en' });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-ui font-black transition-colors cursor-pointer whitespace-nowrap ${
                      settings.language === 'en'
                        ? 'mb-btn-gold'
                        : 'bg-[#EFF6FF] border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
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
                sound.playMenuSelect();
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
              sound.playMenuSelect();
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
        <GamepadMappingModal
          isOpen={showGamepadModal}
          onClose={() => setShowGamepadModal(false)}
          playerDevices={playerDevices}
          onUpdatePlayerDevice={onUpdatePlayerDevice}
          language={settings.language}
        />
      )}

      {showAudioStudioModal && (
        <AudioStudioModal
          isOpen={showAudioStudioModal}
          onClose={() => setShowAudioStudioModal(false)}
          language={settings.language}
        />
      )}
    </div>
  );
};
