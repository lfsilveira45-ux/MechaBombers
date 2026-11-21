export type SoundCategory = 'ui' | 'combat' | 'bombs' | 'items' | 'specials' | 'match';

export type SoundEventId =
  | 'menu_hover'
  | 'menu_select'
  | 'menu_cancel'
  | 'title_start'
  | 'punch_swing'
  | 'punch_impact'
  | 'character_damage'
  | 'character_death'
  | 'bomb_drop'
  | 'bomb_kick'
  | 'bomb_bounce'
  | 'explosion'
  | 'item_pickup'
  | 'mount_pickup'
  | 'mount_hit'
  | 'mount_ability'
  | 'special_ability_vektor'
  | 'special_ability_bastion'
  | 'special_ability_sprout'
  | 'special_ability_prism'
  | 'special_ability_fuse'
  | 'special_ability_aegis'
  | 'special_ability_hopper'
  | 'special_ability_echo'
  | 'special_ability_clamp'
  | 'special_ability_nova'
  | 'sudden_death_warning'
  | 'falling_block_impact'
  | 'victory_fanfare'
  | 'defeat_fanfare'
  | 'bgm_battle'
  | 'bgm_title';

export interface SoundEventConfig {
  id: SoundEventId;
  namePt: string;
  nameEn: string;
  category: SoundCategory;
  useCustom: boolean;
  customUrl?: string;
  pitchMultiplier: number;
  volumeGain: number;
  waveType?: OscillatorType;
}

export const DEFAULT_SOUND_CONFIGS: SoundEventConfig[] = [
  {
    id: 'menu_hover',
    namePt: 'Navegação (Passar o Mouse / Cursor)',
    nameEn: 'Navigation (Hover / Cursor)',
    category: 'ui',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.7,
    waveType: 'square',
  },
  {
    id: 'menu_select',
    namePt: 'Seleção / Confirmar Botão',
    nameEn: 'Menu Select / Confirm',
    category: 'ui',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'square',
  },
  {
    id: 'menu_cancel',
    namePt: 'Cancelar / Voltar Menu',
    nameEn: 'Menu Cancel / Back',
    category: 'ui',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'title_start',
    namePt: 'Tela Inicial (Pressionar START)',
    nameEn: 'Title Screen (Press START)',
    category: 'ui',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.2,
    waveType: 'square',
  },
  {
    id: 'punch_swing',
    namePt: 'Soco de Luva (Golpe no Ar)',
    nameEn: 'Boxing Glove Punch Swing',
    category: 'combat',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'punch_impact',
    namePt: 'Soco de Luva (Impacto / Dano no Oponente)',
    nameEn: 'Boxing Glove Punch Damage / Impact',
    category: 'combat',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.2,
    waveType: 'sawtooth',
  },
  {
    id: 'character_damage',
    namePt: 'Dano do Personagem (Lava, Choque, Laser, Meteoro)',
    nameEn: 'Character Damage (Lava, Shock, Laser, Meteor)',
    category: 'combat',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sawtooth',
  },
  {
    id: 'character_death',
    namePt: 'Morte / Derrota do Personagem',
    nameEn: 'Character Death / Defeat',
    category: 'combat',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'bomb_drop',
    namePt: 'Colocar Bomba no Chão',
    nameEn: 'Place / Drop Bomb',
    category: 'bombs',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'bomb_kick',
    namePt: 'Chutar / Deslizar Bomba',
    nameEn: 'Kick / Slide Bomb',
    category: 'bombs',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'bomb_bounce',
    namePt: 'Quicar Bomba (Bomba Gelatina / Arremesso)',
    nameEn: 'Bomb Bounce / Rubber Impact',
    category: 'bombs',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'explosion',
    namePt: 'Explosão de Bomba',
    nameEn: 'Bomb Explosion Blast',
    category: 'bombs',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
  },
  {
    id: 'item_pickup',
    namePt: 'Coletar Item / Power-Up',
    nameEn: 'Collect Item / Power-Up',
    category: 'items',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'square',
  },
  {
    id: 'mount_pickup',
    namePt: 'Chocar Ovo / Montar Criatura',
    nameEn: 'Hatch Egg / Mount Creature',
    category: 'items',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_hit',
    namePt: 'Dano / Perda da Montaria',
    nameEn: 'Mount Hit / Sacrifice',
    category: 'items',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_ability',
    namePt: 'Habilidade da Montaria',
    nameEn: 'Mount Special Ability',
    category: 'items',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'special_ability_vektor',
    namePt: 'Vektor (Disparo Laser Supersônico)',
    nameEn: 'Vektor (Supersonic Laser Dash)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_bastion',
    namePt: 'Bastion (Bomba Vulcão Magmático)',
    nameEn: 'Bastion (Magmatic Volcano Bomb)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_sprout',
    namePt: 'Sprout (Mina Terrestre Oculta)',
    nameEn: 'Sprout (Buried Landmine)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sine',
  },
  {
    id: 'special_ability_prism',
    namePt: 'Prism (Sobrecarga Prismática)',
    nameEn: 'Prism (Prismatic Overload)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'square',
  },
  {
    id: 'special_ability_fuse',
    namePt: 'Fuse (Bomba Elétrica de Choque)',
    nameEn: 'Fuse (Electric Shock Bomb)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_aegis',
    namePt: 'Aegis (Barreira Protetora de Força)',
    nameEn: 'Aegis (Protective Shield)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sine',
  },
  {
    id: 'special_ability_hopper',
    namePt: 'Hopper (Salto com Molas)',
    nameEn: 'Hopper (Springboard Leap)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'triangle',
  },
  {
    id: 'special_ability_echo',
    namePt: 'Echo (Eco Explosivo Perimetral)',
    nameEn: 'Echo (Perimeter Blast Wave)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'square',
  },
  {
    id: 'special_ability_clamp',
    namePt: 'Clamp (Garra Manipuladora)',
    nameEn: 'Clamp (Manipulator Claw)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_nova',
    namePt: 'Nova (Bombardeio de Meteoros)',
    nameEn: 'Nova (Solar Meteor Strike)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'square',
  },
  {
    id: 'sudden_death_warning',
    namePt: 'Alerta Hurry Up / Sudden Death',
    nameEn: 'Hurry Up / Sudden Death Siren',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'square',
  },
  {
    id: 'falling_block_impact',
    namePt: 'Queda de Bloco Esmagador',
    nameEn: 'Crushing Block Impact',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.2,
    waveType: 'sawtooth',
  },
  {
    id: 'victory_fanfare',
    namePt: 'Fanfarra de Vitória da Rodada',
    nameEn: 'Round Victory Fanfare',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'square',
  },
  {
    id: 'defeat_fanfare',
    namePt: 'Som de Derrota / Fim da Partida',
    nameEn: 'Match Defeat Fanfare',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'bgm_battle',
    namePt: 'Música de Fundo (Trilha de Batalha)',
    nameEn: 'Background Music (Battle Track)',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_title',
    namePt: 'Música de Fundo (Tela Inicial)',
    nameEn: 'Background Music (Title Screen)',
    category: 'ui',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
];
