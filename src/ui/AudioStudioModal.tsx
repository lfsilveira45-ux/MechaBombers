/**
 * MechaBombers - Audio Asset Studio
 * Full UI studio to view, test, customize, pitch-shift, and upload custom audio assets.
 */

import React, { useState, useRef } from 'react';
import { sound, SoundCategory, SoundEventConfig, SoundEventId } from '../audio/soundEngine';
import { X, Play, RotateCcw, Upload, Download, Sliders, Sparkles } from 'lucide-react';

interface AudioStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'pt' | 'en';
}

export const AudioStudioModal: React.FC<AudioStudioModalProps> = ({
  onClose,
  language = 'pt',
}) => {
  const isPt = language === 'pt';
  const [activeCategory, setActiveCategory] = useState<SoundCategory>('ui');
  const [configs, setConfigs] = useState<SoundEventConfig[]>(() => sound.getSoundConfigs());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetUploadId, setTargetUploadId] = useState<SoundEventId | null>(null);

  const categories: Array<{ id: SoundCategory; labelPt: string; labelEn: string }> = [
    { id: 'ui', labelPt: '🕹️ Interface & Menus', labelEn: '🕹️ Interface & UI' },
    { id: 'combat', labelPt: '🥊 Combate & Socos', labelEn: '🥊 Combat & Punches' },
    { id: 'bombs', labelPt: '💣 Bombas & Explosões', labelEn: '💣 Bombs & Explosions' },
    { id: 'items', labelPt: '💎 Itens & Montarias', labelEn: '💎 Power-Ups & Mounts' },
    { id: 'specials', labelPt: '⚡ Habilidades (10)', labelEn: '⚡ 10 Character Skills' },
    { id: 'match', labelPt: '🏆 Partida & BGM', labelEn: '🏆 Match & BGM' },
  ];

  const handleUpdate = (id: SoundEventId, partial: Partial<SoundEventConfig>) => {
    sound.updateSoundConfig(id, partial);
    setConfigs(sound.getSoundConfigs());
  };

  const handleTestSound = (id: SoundEventId) => {
    switch (id) {
      case 'menu_hover': sound.playMenuHover(); break;
      case 'menu_select': sound.playMenuSelect(); break;
      case 'menu_cancel': sound.playMenuCancel(); break;
      case 'title_start': sound.playTitleStart(); break;
      case 'punch_swing': sound.playPunchSwing(); break;
      case 'punch_impact': sound.playPunchImpact(); break;
      case 'character_damage': sound.playCharacterDamage(); break;
      case 'character_death': sound.playPlayerDie(); break;
      case 'bomb_drop': sound.playBombDrop(); break;
      case 'bomb_kick': sound.playBombKick(); break;
      case 'bomb_bounce': sound.playBombBounce(); break;
      case 'explosion': sound.playExplosion(); break;
      case 'item_pickup': sound.playItemPickup(); break;
      case 'mount_pickup': sound.playMountPickup(); break;
      case 'mount_hit': sound.playMountHit(); break;
      case 'mount_ability': sound.playMountAbility(); break;
      case 'special_ability_vektor': sound.playSpecialAbility('vektor'); break;
      case 'special_ability_bastion': sound.playSpecialAbility('bastion'); break;
      case 'special_ability_sprout': sound.playSpecialAbility('sprout'); break;
      case 'special_ability_prism': sound.playSpecialAbility('prism'); break;
      case 'special_ability_fuse': sound.playSpecialAbility('fuse'); break;
      case 'special_ability_aegis': sound.playSpecialAbility('aegis'); break;
      case 'special_ability_hopper': sound.playSpecialAbility('hopper'); break;
      case 'special_ability_echo': sound.playSpecialAbility('echo'); break;
      case 'special_ability_clamp': sound.playSpecialAbility('clamp'); break;
      case 'special_ability_nova': sound.playSpecialAbility('nova'); break;
      case 'sudden_death_warning': sound.playHurryUp(); break;
      case 'falling_block_impact': sound.playFallingBlockImpact(); break;
      case 'victory_fanfare': sound.playVictoryFanfare(); break;
      case 'defeat_fanfare': sound.playDefeatFanfare(); break;
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !targetUploadId) return;

    if (file.size > 8 * 1024 * 1024) {
      showToast(isPt ? 'O arquivo deve ter menos de 8MB' : 'File size must be under 8MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        handleUpdate(targetUploadId, { useCustom: true, customUrl: dataUrl });
        showToast(isPt ? 'Asset de áudio personalizado aplicado!' : 'Custom audio asset uploaded!');
        handleTestSound(targetUploadId);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const triggerUploadFor = (id: SoundEventId) => {
    setTargetUploadId(id);
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleExportJSON = () => {
    const jsonStr = sound.exportSoundConfigsJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mechabombers_audio_studio_config.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(isPt ? 'Configuração de áudio exportada!' : 'Audio configuration exported!');
  };

  const handleResetAll = () => {
    sound.resetAllSoundConfigs();
    setConfigs(sound.getSoundConfigs());
    showToast(isPt ? 'Todos os sons foram restaurados aos padrões!' : 'All sounds reset to defaults!');
  };

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const filteredConfigs = configs.filter((c) => c.category === activeCategory);

  return (
    <div className="fixed inset-0 z-[60] bg-[#0A1D3B]/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a"
        onChange={handleFileUpload}
        className="hidden"
      />

      <div className="mb-panel max-w-4xl w-full h-[90dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] border-b-2 border-[#0F2B5B] flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#FEF08A] border-2 border-[#0F2B5B] text-[#0A1D3B]">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] flex items-center gap-2 uppercase">
                <span>{isPt ? 'ESTÚDIO DE ASSETS DE ÁUDIO' : 'AUDIO ASSET STUDIO'}</span>
                <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              </h2>
              <p className="text-[11px] text-[#475569] mt-0.5">
                {isPt
                  ? 'Personalize ou envie sons customizados para cada evento do jogo'
                  : 'Customize or upload custom audio assets for every game event'}
              </p>
            </div>
          </div>

          <button
            data-back-button="true"
            onClick={() => {
              sound.playMenuCancel();
              onClose();
            }}
            className="p-1.5 mb-btn-ice cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Categories Tab Bar */}
        <div className="bg-[#EAF2FF] border-b-2 border-[#CBD5E1] p-2 flex gap-1.5 overflow-x-auto shrink-0">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                sound.playMenuHover();
                setActiveCategory(cat.id);
              }}
              className={`px-3 py-2 rounded-xl font-ui font-black text-xs flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                activeCategory === cat.id
                  ? 'mb-btn-gold'
                  : 'bg-white border-2 border-[#93C5FD] text-[#1E3A8A] hover:border-[#0F2B5B]'
              }`}
            >
              <span>{isPt ? cat.labelPt : cat.labelEn}</span>
            </button>
          ))}
        </div>

        {/* Status Toast Notification */}
        {statusMessage && (
          <div className="bg-[#FEF08A] border-b-2 border-[#0F2B5B] px-4 py-2 text-[#0A1D3B] text-xs font-ui font-black flex items-center justify-between">
            <span>{statusMessage}</span>
            <X className="w-4 h-4 cursor-pointer" onClick={() => setStatusMessage(null)} />
          </div>
        )}

        {/* Sound Events List */}
        <div className="px-4 sm:px-6 py-2 divide-y divide-[#CBD5E1] overflow-y-auto flex-1 bg-white">
          {filteredConfigs.map((cfg) => {
            const isCustom = cfg.useCustom;
            return (
              <div key={cfg.id} className="py-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => handleTestSound(cfg.id)}
                      className="px-3 py-2 mb-btn-gold cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                      title={isPt ? 'Testar Som' : 'Play Test'}
                    >
                      <Play className="w-3.5 h-3.5 fill-current text-[#0A1D3B]" />
                      <span className="font-ui font-black text-xs">{isPt ? 'OUVIR' : 'TEST'}</span>
                    </button>
                    <div>
                      <h3 className="font-ui font-black text-xs sm:text-sm text-[#0A1D3B]">
                        {isPt ? cfg.namePt : cfg.nameEn}
                      </h3>
                      <span className="text-[10px] font-accent text-[#64748B] uppercase">
                        ID: {cfg.id}
                      </span>
                    </div>
                  </div>

                  {/* Mode Selector Toggle */}
                  <div className="flex gap-1.5 bg-[#EAF2FF] p-1 rounded-xl border-2 border-[#93C5FD]">
                    <button
                      onClick={() => handleUpdate(cfg.id, { useCustom: false })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-ui font-black transition-all cursor-pointer whitespace-nowrap ${
                        !isCustom
                          ? 'bg-[#0A1D3B] text-white'
                          : 'text-[#475569] hover:text-[#0A1D3B]'
                      }`}
                    >
                      {isPt ? '🎹 Synth 16-bit' : '🎹 16-bit Synth'}
                    </button>
                    <button
                      onClick={() => handleUpdate(cfg.id, { useCustom: true })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-ui font-black transition-all cursor-pointer whitespace-nowrap ${
                        isCustom
                          ? 'bg-[#1668F0] text-white'
                          : 'text-[#475569] hover:text-[#0A1D3B]'
                      }`}
                    >
                      {isPt ? '🎵 Custom' : '🎵 Custom'}
                    </button>
                  </div>
                </div>

                {isCustom ? (
                  <div className="p-3 rounded-xl bg-[#EFF6FF] border-2 border-[#93C5FD] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#1E3A8A] font-ui font-bold text-xs">
                        {isPt ? 'URL ou Arquivo (.mp3, .wav):' : 'Audio URL or File (.mp3, .wav):'}
                      </span>
                      <button
                        onClick={() => triggerUploadFor(cfg.id)}
                        className="px-3 py-1 mb-btn-blue font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isPt ? 'ENVIAR' : 'UPLOAD'}</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      placeholder="https://exemplo.com/som.mp3 ou Data URI..."
                      value={cfg.customUrl || ''}
                      onChange={(e) => handleUpdate(cfg.id, { customUrl: e.target.value })}
                      className="w-full bg-white border-2 border-[#93C5FD] focus:border-[#0F2B5B] rounded-lg px-3 py-1.5 text-[#0A1D3B] text-xs font-mono outline-none"
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#EAF2FF] border border-[#93C5FD] text-xs">
                    <span className="text-[#475569] font-ui font-bold text-xs">
                      {isPt ? 'Forma de Onda:' : 'Waveform:'}
                    </span>
                    <div className="flex gap-1">
                      {(['square', 'triangle', 'sawtooth', 'sine'] as OscillatorType[]).map((wave) => (
                        <button
                          key={wave}
                          onClick={() => handleUpdate(cfg.id, { waveType: wave })}
                          className={`px-2.5 py-1 rounded-lg text-[10px] uppercase font-accent font-bold transition-all cursor-pointer ${
                            (cfg.waveType || 'square') === wave
                              ? 'bg-[#FACC15] text-[#0A1D3B] border-2 border-[#0F2B5B]'
                              : 'bg-white text-[#475569] border border-[#CBD5E1] hover:text-[#0A1D3B]'
                          }`}
                        >
                          {wave}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#CBD5E1]">
                    <div className="flex justify-between mb-1 text-[11px]">
                      <span className="text-[#475569] font-semibold">{isPt ? 'Tom / Pitch:' : 'Pitch:'}</span>
                      <span className="font-accent text-[#B45309] font-bold tabular-nums">
                        {cfg.pitchMultiplier.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.3"
                      max="2.5"
                      step="0.05"
                      value={cfg.pitchMultiplier}
                      onChange={(e) => handleUpdate(cfg.id, { pitchMultiplier: parseFloat(e.target.value) })}
                      className="w-full accent-[#F59E0B] h-2 bg-[#DCE9FF] rounded-lg cursor-pointer"
                    />
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#F8FBFF] border border-[#CBD5E1]">
                    <div className="flex justify-between mb-1 text-[11px]">
                      <span className="text-[#475569] font-semibold">{isPt ? 'Ganho Volume:' : 'Volume Gain:'}</span>
                      <span className="font-accent text-[#1668F0] font-bold tabular-nums">
                        {Math.round(cfg.volumeGain * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.0"
                      max="2.0"
                      step="0.05"
                      value={cfg.volumeGain}
                      onChange={(e) => handleUpdate(cfg.id, { volumeGain: parseFloat(e.target.value) })}
                      className="w-full accent-[#1668F0] h-2 bg-[#DCE9FF] rounded-lg cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Studio Footer */}
        <div className="p-4 border-t-2 border-[#0F2B5B] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={handleResetAll}
              className="px-3 py-2 mb-btn-ice font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isPt ? 'RESTAURAR PADRÕES' : 'RESET ALL'}</span>
            </button>
            <button
              onClick={handleExportJSON}
              className="px-3 py-2 mb-btn-ice font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isPt ? 'EXPORTAR JSON' : 'EXPORT JSON'}</span>
            </button>
          </div>

          <button
            onClick={() => {
              sound.playMenuSelect();
              onClose();
            }}
            className="px-6 py-2 mb-btn-gold font-ui font-black text-xs sm:text-sm cursor-pointer whitespace-nowrap"
          >
            {isPt ? 'CONCLUIR & SALVAR' : 'DONE & SAVE'}
          </button>
        </div>
      </div>
    </div>
  );
};
