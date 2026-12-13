/**
 * MechaBombers - Audio Asset Studio
 * Full UI studio to organize environments (BGM & scenario ambience separately),
 * add custom sounds/variants one by one, edit pitch/gain live, and import/export packs.
 */

import React, { useState, useRef } from 'react';
import {
  sound,
  AUDIO_ENVIRONMENTS,
  AudioEnvironmentId,
  CustomSoundVariant,
  SoundCategory,
  SoundEventConfig,
  SoundEventId,
} from '../audio/soundEngine';
import {
  X,
  Play,
  Square,
  RotateCcw,
  Upload,
  Download,
  FileUp,
  Sliders,
  Sparkles,
  Plus,
  Trash2,
  Music,
  Volume2,
} from 'lucide-react';

interface AudioStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'pt' | 'en';
}

type UploadTarget =
  | { kind: 'config'; id: SoundEventId }
  | { kind: 'variant'; uid: string };

export const AudioStudioModal: React.FC<AudioStudioModalProps> = ({
  onClose,
  language = 'pt',
}) => {
  const isPt = language === 'pt';
  const [activeCategory, setActiveCategory] = useState<SoundCategory>('environments');
  const [selectedEnvId, setSelectedEnvId] = useState<AudioEnvironmentId>('meadow');
  const [configs, setConfigs] = useState<SoundEventConfig[]>(() => sound.getSoundConfigs());
  const [variants, setVariants] = useState<CustomSoundVariant[]>(() => sound.getCustomVariants());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPreviewingMusic, setIsPreviewingMusic] = useState<boolean>(false);

  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonFileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTarget, setUploadTarget] = useState<UploadTarget | null>(null);

  const categories: Array<{ id: SoundCategory; labelPt: string; labelEn: string }> = [
    { id: 'environments', labelPt: '🌍 Ambientes & Cenários', labelEn: '🌍 Environments & BGM' },
    { id: 'ui', labelPt: '🕹️ Interface & Menus', labelEn: '🕹️ Interface & UI' },
    { id: 'combat', labelPt: '🥊 Combate & Socos', labelEn: '🥊 Combat & Punches' },
    { id: 'bombs', labelPt: '💣 Bombas & Explosões', labelEn: '💣 Bombs & Explosions' },
    { id: 'mounts', labelPt: '🦖 Montáveis & Itens', labelEn: '🦖 Mounts & Items' },
    { id: 'specials', labelPt: '⚡ Habilidades Especiais', labelEn: '⚡ Character Skills' },
    { id: 'match', labelPt: '🏆 Partida', labelEn: '🏆 Match' },
  ];

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(null), 3500);
  };

  const refreshAudioState = () => {
    setConfigs(sound.getSoundConfigs());
    setVariants(sound.getCustomVariants());
  };

  const handleUpdateConfig = (id: SoundEventId, partial: Partial<SoundEventConfig>) => {
    sound.updateSoundConfig(id, partial);
    refreshAudioState();
  };

  const handleResetSingleConfig = (id: SoundEventId) => {
    sound.resetSoundConfig(id);
    refreshAudioState();
    showToast(isPt ? 'Som restaurado para o padrão!' : 'Sound reset to default!');
  };

  const handleUpdateVariant = (uid: string, partial: Partial<CustomSoundVariant>) => {
    sound.updateCustomVariant(uid, partial);
    refreshAudioState();
  };

  const handleRemoveVariant = (uid: string) => {
    sound.playMenuCancel();
    sound.removeCustomVariant(uid);
    refreshAudioState();
    showToast(isPt ? 'Som removido!' : 'Sound removed!');
  };

  const handleAddVariant = (params: {
    parentId: SoundEventId;
    environmentId?: AudioEnvironmentId;
    slotKind: 'music' | 'scenario' | 'sfx';
    defaultName: string;
    waveType?: OscillatorType;
  }) => {
    sound.playMenuSelect();
    const created = sound.addCustomVariant({
      parentId: params.parentId,
      environmentId: params.environmentId,
      slotKind: params.slotKind,
      name: params.defaultName,
      useCustom: false,
      pitchMultiplier: 1.0,
      volumeGain: 1.0,
      waveType: params.waveType ?? 'sine',
      enabled: true,
    });
    refreshAudioState();
    showToast(
      isPt
        ? `"${created.name}" adicionado! Edite pitch, ganho ou envie um áudio.`
        : `"${created.name}" added! Edit pitch, gain, or upload audio.`
    );
  };

  const handleTestConfig = (cfg: SoundEventConfig) => {
    const isMusic = cfg.id.startsWith('bgm_');
    if (isMusic) {
      setIsPreviewingMusic(true);
    }
    sound.playByEventId(cfg.id, {
      pitchMultiplier: cfg.pitchMultiplier,
      volumeGain: cfg.volumeGain,
      useCustom: cfg.useCustom,
      customUrl: cfg.customUrl,
      waveType: cfg.waveType,
    });
  };

  const handleTestVariant = (variant: CustomSoundVariant) => {
    const isMusic = variant.parentId.startsWith('bgm_');
    if (isMusic) {
      setIsPreviewingMusic(true);
    }
    sound.playCustomVariantEntry(variant);
  };

  const handleStopMusicPreview = () => {
    sound.stopMusic();
    setIsPreviewingMusic(false);
  };

  const triggerAudioUpload = (target: UploadTarget) => {
    setUploadTarget(target);
    audioFileInputRef.current?.click();
  };

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTarget) return;

    if (file.size > 8 * 1024 * 1024) {
      showToast(isPt ? 'O arquivo deve ter menos de 8MB' : 'File size must be under 8MB');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) return;

      if (uploadTarget.kind === 'config') {
        handleUpdateConfig(uploadTarget.id, { useCustom: true, customUrl: dataUrl });
        const updated = sound.getSoundConfig(uploadTarget.id);
        handleTestConfig(updated);
      } else {
        handleUpdateVariant(uploadTarget.uid, { useCustom: true, customUrl: dataUrl });
        const updatedVar = sound.getCustomVariants().find((v) => v.uid === uploadTarget.uid);
        if (updatedVar) handleTestVariant(updatedVar);
      }
      showToast(isPt ? 'Asset de áudio personalizado aplicado!' : 'Custom audio asset uploaded!');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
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

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (text && sound.importSoundConfigsJSON(text)) {
        refreshAudioState();
        showToast(isPt ? 'Pacote de áudio importado com sucesso!' : 'Audio pack imported!');
      } else {
        showToast(isPt ? 'Arquivo JSON inválido.' : 'Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetAll = () => {
    sound.stopMusic();
    setIsPreviewingMusic(false);
    sound.resetAllSoundConfigs();
    refreshAudioState();
    showToast(isPt ? 'Todos os sons foram restaurados aos padrões!' : 'All sounds reset to defaults!');
  };

  const renderAudioControlsCard = (opts: {
    keyId: string;
    title: string;
    subtitle: string;
    isMusic: boolean;
    enabled: boolean;
    useCustom: boolean;
    customUrl?: string;
    waveType?: OscillatorType;
    pitchMultiplier: number;
    volumeGain: number;
    isCustomVariant: boolean;
    onPlay: () => void;
    onToggleEnabled: (val: boolean) => void;
    onChangeName?: (val: string) => void;
    onChangeUseCustom: (val: boolean) => void;
    onChangeUrl: (val: string) => void;
    onTriggerUpload: () => void;
    onChangeWave: (wave: OscillatorType) => void;
    onChangePitch: (val: number) => void;
    onChangeGain: (val: number) => void;
    onResetOrDelete: () => void;
    onAddVariant?: () => void;
  }) => {
    return (
      <div
        key={opts.keyId}
        className={`rounded-xl border-2 p-3 sm:p-4 space-y-3 transition-colors ${
          opts.isCustomVariant
            ? 'bg-[#F8FBFF] dark:bg-[#131f38] border-[#93C5FD] dark:border-[#2c4e8a]'
            : 'bg-white dark:bg-[#0f172a] border-[#CBD5E1] dark:border-slate-700'
        } ${!opts.enabled ? 'opacity-65' : ''}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap min-w-0 flex-1">
            <button
              onClick={opts.onPlay}
              className="px-3 py-2 mb-btn-gold cursor-pointer flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              title={isPt ? 'Testar Som' : 'Play Test'}
            >
              <Play className="w-3.5 h-3.5 fill-current text-[#0A1D3B]" />
              <span className="font-ui font-black text-xs">{isPt ? 'OUVIR' : 'TEST'}</span>
            </button>

            {opts.isMusic && isPreviewingMusic && (
              <button
                onClick={handleStopMusicPreview}
                className="px-2.5 py-2 mb-btn-red cursor-pointer flex items-center gap-1 shrink-0 whitespace-nowrap"
                title={isPt ? 'Parar Música' : 'Stop Music'}
              >
                <Square className="w-3 h-3 fill-current" />
                <span className="font-ui font-black text-[11px]">{isPt ? 'PARAR' : 'STOP'}</span>
              </button>
            )}

            <div className="min-w-0 flex-1">
              {opts.isCustomVariant && opts.onChangeName ? (
                <input
                  type="text"
                  value={opts.title}
                  onChange={(e) => opts.onChangeName?.(e.target.value)}
                  className="w-full max-w-xs bg-white dark:bg-[#0b1324] border-2 border-[#93C5FD] dark:border-[#2c4e8a] focus:border-[#0F2B5B] dark:focus:border-sky-400 rounded-lg px-2.5 py-1 font-ui font-black text-xs sm:text-sm text-[#0A1D3B] dark:text-slate-100 outline-none"
                  placeholder={isPt ? 'Nome do som...' : 'Sound name...'}
                />
              ) : (
                <h3 className="font-ui font-black text-xs sm:text-sm text-[#0A1D3B] dark:text-slate-100 truncate">
                  {opts.title}
                </h3>
              )}
              <div className="text-[10px] font-accent text-[#64748B] dark:text-slate-400 uppercase mt-0.5">
                {opts.subtitle}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Enable/Disable checkbox */}
            <label className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EAF2FF] dark:bg-[#172542] border border-[#93C5FD] dark:border-[#2c4e8a] cursor-pointer text-[11px] font-ui font-bold text-[#0A1D3B] dark:text-slate-200 whitespace-nowrap">
              <input
                type="checkbox"
                checked={opts.enabled}
                onChange={(e) => opts.onToggleEnabled(e.target.checked)}
                className="accent-[#1668F0] w-3.5 h-3.5 cursor-pointer"
              />
              <span>{opts.enabled ? (isPt ? 'Ativo' : 'Active') : (isPt ? 'Mudo' : 'Muted')}</span>
            </label>

            {/* Synth vs Custom Toggle */}
            <div className="flex gap-1 bg-[#EAF2FF] dark:bg-[#132242] p-1 rounded-xl border-2 border-[#93C5FD] dark:border-[#2c4e8a]">
              <button
                onClick={() => opts.onChangeUseCustom(false)}
                className={`px-2 py-1 rounded-lg text-[11px] font-ui font-black transition-all cursor-pointer whitespace-nowrap ${
                  !opts.useCustom
                    ? 'bg-[#0A1D3B] dark:bg-[#38BDF8] text-white dark:text-[#0A1D3B]'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0A1D3B] dark:hover:text-white'
                }`}
              >
                {isPt ? '🎹 Synth' : '🎹 Synth'}
              </button>
              <button
                onClick={() => opts.onChangeUseCustom(true)}
                className={`px-2 py-1 rounded-lg text-[11px] font-ui font-black transition-all cursor-pointer whitespace-nowrap ${
                  opts.useCustom
                    ? 'bg-[#1668F0] text-white'
                    : 'text-[#475569] dark:text-slate-300 hover:text-[#0A1D3B] dark:hover:text-white'
                }`}
              >
                {isPt ? '🎵 Custom' : '🎵 Custom'}
              </button>
            </div>

            {opts.onAddVariant && (
              <button
                onClick={opts.onAddVariant}
                className="px-2.5 py-1.5 mb-btn-blue font-ui font-black text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title={isPt ? 'Adicionar novo som variante' : 'Add sound variant'}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isPt ? 'Adicionar Som' : 'Add Sound'}</span>
              </button>
            )}

            <button
              onClick={opts.onResetOrDelete}
              className={`p-1.5 rounded-lg border-2 cursor-pointer transition-colors ${
                opts.isCustomVariant
                  ? 'border-[#FCA5A5] dark:border-red-800 bg-[#FEF2F2] dark:bg-red-950/50 text-[#DC2626] dark:text-red-400 hover:bg-[#FEE2E2]'
                  : 'border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-[#172542] text-[#475569] dark:text-slate-300 hover:border-[#0F2B5B]'
              }`}
              title={
                opts.isCustomVariant
                  ? isPt
                    ? 'Excluir este som'
                    : 'Delete sound'
                  : isPt
                  ? 'Restaurar som padrão'
                  : 'Reset to default'
              }
            >
              {opts.isCustomVariant ? <Trash2 className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Source Input: Custom Upload/URL OR Synth Waveform */}
        {opts.useCustom ? (
          <div className="p-2.5 rounded-xl bg-[#EFF6FF] dark:bg-[#132242] border-2 border-[#93C5FD] dark:border-[#2c4e8a] space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#1E3A8A] dark:text-sky-300 font-ui font-bold text-xs">
                {isPt ? 'URL ou Arquivo (.mp3, .wav, .ogg):' : 'Audio URL or File (.mp3, .wav, .ogg):'}
              </span>
              <button
                onClick={opts.onTriggerUpload}
                className="px-3 py-1 mb-btn-blue font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isPt ? 'ENVIAR ARQUIVO' : 'UPLOAD FILE'}</span>
              </button>
            </div>
            <input
              type="text"
              placeholder="https://exemplo.com/som.mp3 ou Data URI..."
              value={opts.customUrl || ''}
              onChange={(e) => opts.onChangeUrl(e.target.value)}
              className="w-full bg-white dark:bg-[#0f172a] border-2 border-[#93C5FD] dark:border-[#2c4e8a] focus:border-[#0F2B5B] dark:focus:border-sky-400 rounded-lg px-3 py-1.5 text-[#0A1D3B] dark:text-slate-100 text-xs font-mono outline-none"
            />
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#EAF2FF] dark:bg-[#132242] border border-[#93C5FD] dark:border-[#2c4e8a] text-xs">
            <span className="text-[#475569] dark:text-slate-300 font-ui font-bold text-xs">
              {isPt ? 'Forma de Onda (Synth):' : 'Synth Waveform:'}
            </span>
            <div className="flex gap-1 flex-wrap">
              {(['square', 'triangle', 'sawtooth', 'sine'] as OscillatorType[]).map((wave) => (
                <button
                  key={wave}
                  onClick={() => opts.onChangeWave(wave)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] uppercase font-accent font-bold transition-all cursor-pointer ${
                    (opts.waveType || 'square') === wave
                      ? 'bg-[#FACC15] text-[#0A1D3B] border-2 border-[#0F2B5B]'
                      : 'bg-white dark:bg-[#172542] text-[#475569] dark:text-slate-300 border border-[#CBD5E1] dark:border-slate-700 hover:text-[#0A1D3B] dark:hover:text-white'
                  }`}
                >
                  {wave}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Live Pitch & Gain Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-2.5 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700">
            <div className="flex justify-between mb-1 text-[11px]">
              <span className="text-[#475569] dark:text-slate-300 font-semibold">
                {isPt ? 'Tom / Pitch:' : 'Pitch:'}
              </span>
              <span className="font-accent text-[#B45309] dark:text-amber-400 font-bold tabular-nums">
                {opts.pitchMultiplier.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min="0.3"
              max="2.5"
              step="0.05"
              value={opts.pitchMultiplier}
              onChange={(e) => opts.onChangePitch(parseFloat(e.target.value))}
              className="w-full accent-[#F59E0B] h-2 bg-[#DCE9FF] dark:bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          <div className="p-2.5 rounded-xl bg-[#F8FBFF] dark:bg-[#131e36] border border-[#CBD5E1] dark:border-slate-700">
            <div className="flex justify-between mb-1 text-[11px]">
              <span className="text-[#475569] dark:text-slate-300 font-semibold">
                {isPt ? 'Ganho Volume:' : 'Volume Gain:'}
              </span>
              <span className="font-accent text-[#1668F0] dark:text-sky-400 font-bold tabular-nums">
                {Math.round(opts.volumeGain * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.0"
              max="2.0"
              step="0.05"
              value={opts.volumeGain}
              onChange={(e) => opts.onChangeGain(parseFloat(e.target.value))}
              className="w-full accent-[#1668F0] h-2 bg-[#DCE9FF] dark:bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>
        </div>
      </div>
    );
  };

  const renderBaseConfigItem = (cfg: SoundEventConfig, allowAddVariant: boolean) => {
    const isMusic = cfg.id.startsWith('bgm_');
    return renderAudioControlsCard({
      keyId: cfg.id,
      title: isPt ? cfg.namePt : cfg.nameEn,
      subtitle: `ID: ${cfg.id}`,
      isMusic,
      enabled: cfg.enabled !== false,
      useCustom: cfg.useCustom,
      customUrl: cfg.customUrl,
      waveType: cfg.waveType,
      pitchMultiplier: cfg.pitchMultiplier,
      volumeGain: cfg.volumeGain,
      isCustomVariant: false,
      onPlay: () => handleTestConfig(cfg),
      onToggleEnabled: (val) => handleUpdateConfig(cfg.id, { enabled: val }),
      onChangeUseCustom: (val) => handleUpdateConfig(cfg.id, { useCustom: val }),
      onChangeUrl: (val) => handleUpdateConfig(cfg.id, { customUrl: val }),
      onTriggerUpload: () => triggerAudioUpload({ kind: 'config', id: cfg.id }),
      onChangeWave: (wave) => handleUpdateConfig(cfg.id, { waveType: wave }),
      onChangePitch: (val) => handleUpdateConfig(cfg.id, { pitchMultiplier: val }),
      onChangeGain: (val) => handleUpdateConfig(cfg.id, { volumeGain: val }),
      onResetOrDelete: () => handleResetSingleConfig(cfg.id),
      onAddVariant: allowAddVariant
        ? () => {
            const count = variants.filter((v) => v.parentId === cfg.id).length + 1;
            handleAddVariant({
              parentId: cfg.id,
              environmentId: cfg.environmentId,
              slotKind: isMusic ? 'music' : cfg.slotKind === 'scenario' ? 'scenario' : 'sfx',
              defaultName: `${isPt ? cfg.namePt : cfg.nameEn} (${isPt ? 'Var.' : 'Var.'} ${count})`,
              waveType: cfg.waveType ?? 'sine',
            });
          }
        : undefined,
    });
  };

  const renderVariantItem = (variant: CustomSoundVariant) => {
    const isMusic = variant.parentId.startsWith('bgm_');
    return renderAudioControlsCard({
      keyId: variant.uid,
      title: variant.name,
      subtitle: `${isPt ? 'Som Adicionado' : 'Added Sound'} • ${variant.parentId}`,
      isMusic,
      enabled: variant.enabled,
      useCustom: variant.useCustom,
      customUrl: variant.customUrl,
      waveType: variant.waveType,
      pitchMultiplier: variant.pitchMultiplier,
      volumeGain: variant.volumeGain,
      isCustomVariant: true,
      onPlay: () => handleTestVariant(variant),
      onToggleEnabled: (val) => handleUpdateVariant(variant.uid, { enabled: val }),
      onChangeName: (val) => handleUpdateVariant(variant.uid, { name: val }),
      onChangeUseCustom: (val) => handleUpdateVariant(variant.uid, { useCustom: val }),
      onChangeUrl: (val) => handleUpdateVariant(variant.uid, { customUrl: val }),
      onTriggerUpload: () => triggerAudioUpload({ kind: 'variant', uid: variant.uid }),
      onChangeWave: (wave) => handleUpdateVariant(variant.uid, { waveType: wave }),
      onChangePitch: (val) => handleUpdateVariant(variant.uid, { pitchMultiplier: val }),
      onChangeGain: (val) => handleUpdateVariant(variant.uid, { volumeGain: val }),
      onResetOrDelete: () => handleRemoveVariant(variant.uid),
    });
  };

  const selectedEnv =
    AUDIO_ENVIRONMENTS.find((e) => e.id === selectedEnvId) || AUDIO_ENVIRONMENTS[0];
  const envMusicConfigs = configs.filter((c) => selectedEnv.musicIds.includes(c.id));
  const envScenarioConfigs = configs.filter((c) => selectedEnv.scenarioIds.includes(c.id));
  const envMusicVariants = variants.filter(
    (v) => v.environmentId === selectedEnv.id && v.slotKind === 'music'
  );
  const envScenarioVariants = variants.filter(
    (v) => v.environmentId === selectedEnv.id && v.slotKind === 'scenario'
  );

  const filteredCategoryConfigs = configs.filter((c) => c.category === activeCategory);

  return (
    <div className="fixed inset-0 z-[60] bg-[#0A1D3B]/80 dark:bg-black/80 flex items-center justify-center p-2 sm:p-4 select-none">
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a"
        onChange={handleAudioFileUpload}
        className="hidden"
      />
      <input
        ref={jsonFileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportJSON}
        className="hidden"
      />

      <div className="mb-panel max-w-5xl w-full h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 bg-gradient-to-b from-[#FFFFFF] to-[#E2EEFF] dark:from-[#16223b] dark:to-[#0d1628] border-b-2 border-[#0F2B5B] dark:border-[#254885] flex items-center justify-between shrink-0 gap-2">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#FEF08A] border-2 border-[#0F2B5B] text-[#0A1D3B]">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-ui font-black text-sm sm:text-base text-[#0A1D3B] dark:text-slate-100 flex items-center gap-2 uppercase">
                <span>{isPt ? 'ESTÚDIO DE ASSETS DE ÁUDIO' : 'AUDIO ASSET STUDIO'}</span>
                <Sparkles className="w-4 h-4 text-[#F59E0B]" />
              </h2>
              <p className="text-[11px] text-[#475569] dark:text-slate-400 mt-0.5">
                {isPt
                  ? 'Músicas e elementos de cenário separados por ambiente. Adicione novos sons e edite pitch/ganho livremente.'
                  : 'Environment music & scenario ambience separated cleanly. Add sounds one-by-one and tune pitch/gain live.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isPreviewingMusic && (
              <button
                onClick={handleStopMusicPreview}
                className="px-3 py-1.5 mb-btn-red font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{isPt ? 'PARAR MÚSICA' : 'STOP MUSIC'}</span>
              </button>
            )}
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
        </div>

        {/* Categories Tab Bar */}
        <div className="bg-[#EAF2FF] dark:bg-[#0b1324] border-b-2 border-[#CBD5E1] dark:border-slate-700 p-2 flex gap-1.5 overflow-x-auto shrink-0">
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
                  : 'bg-white dark:bg-[#172542] border-2 border-[#93C5FD] dark:border-[#2c4e8a] text-[#1E3A8A] dark:text-sky-200 hover:border-[#0F2B5B] dark:hover:border-sky-400'
              }`}
            >
              <span>{isPt ? cat.labelPt : cat.labelEn}</span>
            </button>
          ))}
        </div>

        {/* Status Toast Notification */}
        {statusMessage && (
          <div className="bg-[#FEF08A] border-b-2 border-[#0F2B5B] px-4 py-2 text-[#0A1D3B] text-xs font-ui font-black flex items-center justify-between shrink-0">
            <span>{statusMessage}</span>
            <X className="w-4 h-4 cursor-pointer" onClick={() => setStatusMessage(null)} />
          </div>
        )}

        {/* Studio Main Content */}
        <div className="px-4 sm:px-6 py-4 overflow-y-auto flex-1 bg-[#F1F6FF] dark:bg-[#0b1324] space-y-5">
          {activeCategory === 'environments' ? (
            <>
              {/* Environment Selector Grid */}
              <div className="bg-white dark:bg-[#0f172a] border-2 border-[#CBD5E1] dark:border-slate-700 rounded-2xl p-3">
                <div className="text-[11px] font-ui font-black uppercase text-[#475569] dark:text-slate-400 mb-2">
                  {isPt ? 'Selecione o Ambiente / Cenário' : 'Select Environment / Arena'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {AUDIO_ENVIRONMENTS.map((env) => {
                    const envCustomCount = variants.filter((v) => v.environmentId === env.id).length;
                    const active = selectedEnvId === env.id;
                    return (
                      <button
                        key={env.id}
                        onClick={() => {
                          sound.playMenuHover();
                          setSelectedEnvId(env.id);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-ui font-black transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                          active
                            ? 'mb-btn-blue'
                            : 'bg-[#F8FBFF] dark:bg-[#172542] border-2 border-[#CBD5E1] dark:border-slate-700 text-[#0A1D3B] dark:text-slate-200 hover:border-[#1668F0]'
                        }`}
                      >
                        <span>{isPt ? env.labelPt : env.labelEn}</span>
                        {envCustomCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FACC15] text-[#0A1D3B] text-[10px] font-accent tabular-nums">
                            +{envCustomCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 1: Environment Music (BGM) */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0f172a] border-2 border-[#0F2B5B] dark:border-[#254885] rounded-2xl p-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-[#DBEAFE] dark:bg-sky-900/50 text-[#1668F0] dark:text-sky-300 border border-[#93C5FD] dark:border-sky-700">
                      <Music className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-ui font-black text-xs sm:text-sm uppercase text-[#0A1D3B] dark:text-slate-100">
                        {isPt
                          ? `Música de Fundo — ${selectedEnv.labelPt}`
                          : `Background Music — ${selectedEnv.labelEn}`}
                      </h3>
                      <p className="text-[11px] text-[#475569] dark:text-slate-400">
                        {isPt
                          ? 'Trilha musical em loop deste ambiente. Você pode editar ou adicionar músicas personalizadas.'
                          : 'Looping music track(s) for this environment. Edit defaults or add custom music.'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const nextIdx = envMusicVariants.length + 1;
                      handleAddVariant({
                        parentId: selectedEnv.defaultMusicParentId,
                        environmentId: selectedEnv.id,
                        slotKind: 'music',
                        defaultName: isPt
                          ? `Música ${selectedEnv.labelPt} #${nextIdx}`
                          : `${selectedEnv.labelEn} Music #${nextIdx}`,
                        waveType: 'square',
                      });
                    }}
                    className="px-3.5 py-2 mb-btn-gold font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isPt ? 'Adicionar Música' : 'Add Music'}</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {envMusicConfigs.map((cfg) => renderBaseConfigItem(cfg, false))}
                  {envMusicVariants.map((variant) => renderVariantItem(variant))}
                </div>
              </section>

              {/* Section 2: Scenario Elements & Ambience */}
              {selectedEnv.id !== 'menus' && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0f172a] border-2 border-[#0F2B5B] dark:border-[#254885] rounded-2xl p-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-[#DCFCE7] dark:bg-emerald-900/50 text-[#15803D] dark:text-emerald-300 border border-[#86EFAC] dark:border-emerald-700">
                        <Volume2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-ui font-black text-xs sm:text-sm uppercase text-[#0A1D3B] dark:text-slate-100">
                          {isPt
                            ? `Elementos de Cenário & Ambiente — ${selectedEnv.labelPt}`
                            : `Scenario Elements & Ambience — ${selectedEnv.labelEn}`}
                        </h3>
                        <p className="text-[11px] text-[#475569] dark:text-slate-400">
                          {isPt
                            ? 'Reproduzidos aleatoriamente em janelas de tempo variadas durante a partida, sem interromper uns aos outros.'
                            : 'Played in varied non-fixed intervals during battle without interrupting overlapping sounds.'}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        const nextIdx = envScenarioVariants.length + 1;
                        handleAddVariant({
                          parentId: selectedEnv.defaultScenarioParentId,
                          environmentId: selectedEnv.id,
                          slotKind: 'scenario',
                          defaultName: isPt
                            ? `Som Cenário ${selectedEnv.labelPt} #${nextIdx}`
                            : `${selectedEnv.labelEn} Ambience #${nextIdx}`,
                          waveType: 'sine',
                        });
                      }}
                      className="px-3.5 py-2 mb-btn-blue font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{isPt ? 'Adicionar Som de Cenário' : 'Add Scenario Sound'}</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {envScenarioConfigs.map((cfg) => renderBaseConfigItem(cfg, false))}
                    {envScenarioVariants.map((variant) => renderVariantItem(variant))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <div className="space-y-4">
              {filteredCategoryConfigs.map((cfg) => {
                const childVariants = variants.filter((v) => v.parentId === cfg.id);
                return (
                  <div key={cfg.id} className="space-y-2.5">
                    {renderBaseConfigItem(cfg, true)}
                    {childVariants.length > 0 && (
                      <div className="pl-4 sm:pl-6 border-l-4 border-[#93C5FD] dark:border-[#2c4e8a] space-y-2.5">
                        {childVariants.map((variant) => renderVariantItem(variant))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Studio Footer */}
        <div className="p-4 border-t-2 border-[#0F2B5B] dark:border-[#254885] bg-gradient-to-b from-[#F1F6FF] to-[#DFECFF] dark:from-[#131e36] dark:to-[#0c1426] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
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
            <button
              onClick={() => jsonFileInputRef.current?.click()}
              className="px-3 py-2 mb-btn-ice font-ui font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>{isPt ? 'IMPORTAR JSON' : 'IMPORT JSON'}</span>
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
