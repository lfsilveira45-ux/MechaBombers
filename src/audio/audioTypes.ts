export type AudioArenaThemeId =
  | 'meadow'
  | 'lava'
  | 'factory'
  | 'desert'
  | 'cyberpunk'
  | 'ice_castle'
  | 'space_station'
  | 'toxic_sewer'
  | 'candy_park'
  | 'haunted_graveyard'
  | 'test_room';

export type SoundCategory =
  | 'ui'
  | 'combat'
  | 'bombs'
  | 'mounts'
  | 'specials'
  | 'match'
  | 'environments';

export type AudioEnvironmentId = AudioArenaThemeId | 'menus';

export type SoundEventId =
  | 'menu_hover'
  | 'menu_select'
  | 'menu_cancel'
  | 'title_start'
  | 'punch_swing'
  | 'punch_impact'
  | 'character_damage'
  | 'character_death'
  | 'glove_grab'
  | 'glove_throw'
  | 'bomb_drop'
  | 'bomb_kick'
  | 'bomb_bounce'
  | 'explosion'
  | 'item_pickup'
  | 'mount_pickup'
  | 'mount_hit'
  | 'mount_death'
  | 'mount_ability'
  | 'frost_freeze'
  | 'special_ability_vektor'
  | 'special_ability_bastion'
  | 'special_ability_sprout'
  | 'special_ability_prism'
  | 'special_ability_fuse'
  | 'special_ability_aegis'
  | 'special_ability_hopper'
  | 'hopper_land'
  | 'special_ability_echo'
  | 'special_ability_clamp'
  | 'special_ability_clamp_throw'
  | 'special_ability_nova'
  | 'nova_meteor_impact'
  | 'sudden_death_warning'
  | 'whistle_start'
  | 'spawn_warning_item'
  | 'spawn_warning_egg'
  | 'falling_block_impact'
  | 'victory_fanfare'
  | 'defeat_fanfare'
  | 'bgm_battle'
  | 'bgm_title'
  | 'bgm_character_select'
  | 'bgm_victory'
  | 'bgm_meadow'
  | 'bgm_lava'
  | 'bgm_factory'
  | 'bgm_desert'
  | 'bgm_cyberpunk'
  | 'bgm_ice_castle'
  | 'bgm_space_station'
  | 'bgm_toxic_sewer'
  | 'bgm_candy_park'
  | 'bgm_haunted_graveyard'
  | 'mount_ability_blue_raptor'
  | 'mount_ability_green_turtle'
  | 'mount_ability_pink_digger'
  | 'mount_ability_red_flyer'
  | 'mount_ability_golden_lion'
  | 'mount_ability_frost_dragon'
  | 'mount_ability_shadow_panther'
  | 'mount_projectile_missile'
  | 'mount_projectile_plasma'
  | 'mount_projectile_frost'
  | 'scenario_zombie_groan'
  | 'scenario_claw_scrape'
  | 'scenario_volcano_eruption'
  | 'ambient_meadow'
  | 'ambient_lava'
  | 'ambient_factory'
  | 'ambient_desert'
  | 'ambient_cyberpunk'
  | 'ambient_ice_castle'
  | 'ambient_space_station'
  | 'ambient_toxic_sewer'
  | 'ambient_candy_park'
  | 'ambient_haunted_graveyard'
  | 'scenario_meadow_v1'
  | 'scenario_meadow_v2'
  | 'scenario_lava_v1'
  | 'scenario_lava_v2'
  | 'scenario_factory_v1'
  | 'scenario_factory_v2'
  | 'scenario_desert_v1'
  | 'scenario_desert_v2'
  | 'scenario_cyber_v1'
  | 'scenario_cyber_v2'
  | 'scenario_ice_v1'
  | 'scenario_ice_v2'
  | 'scenario_space_v1'
  | 'scenario_space_v2'
  | 'scenario_sewer_v1'
  | 'scenario_sewer_v2'
  | 'scenario_candy_v1'
  | 'scenario_candy_v2'
  | 'scenario_graveyard_v1'
  | 'scenario_graveyard_v2';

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
  enabled?: boolean;
  environmentId?: AudioEnvironmentId;
  slotKind?: 'music' | 'scenario';
}

export interface CustomSoundVariant {
  uid: string;
  parentId: SoundEventId;
  environmentId?: AudioEnvironmentId;
  slotKind?: 'music' | 'scenario' | 'sfx';
  name: string;
  useCustom: boolean;
  customUrl?: string;
  pitchMultiplier: number;
  volumeGain: number;
  waveType?: OscillatorType;
  enabled: boolean;
}

export interface AudioEnvironmentMeta {
  id: AudioEnvironmentId;
  labelPt: string;
  labelEn: string;
  musicIds: SoundEventId[];
  scenarioIds: SoundEventId[];
  defaultScenarioParentId: SoundEventId;
  defaultMusicParentId: SoundEventId;
}

export const AUDIO_ENVIRONMENTS: AudioEnvironmentMeta[] = [
  {
    id: 'menus',
    labelPt: 'Menus & Telas',
    labelEn: 'Menus & Screens',
    musicIds: ['bgm_title', 'bgm_character_select', 'bgm_victory'],
    scenarioIds: [],
    defaultMusicParentId: 'bgm_title',
    defaultScenarioParentId: 'menu_select',
  },
  {
    id: 'meadow',
    labelPt: 'Pradaria Pré-Histórica',
    labelEn: 'Prehistoric Meadow',
    musicIds: ['bgm_meadow'],
    scenarioIds: ['ambient_meadow', 'scenario_meadow_v1', 'scenario_meadow_v2'],
    defaultMusicParentId: 'bgm_meadow',
    defaultScenarioParentId: 'ambient_meadow',
  },
  {
    id: 'lava',
    labelPt: 'Fundição Vulcânica',
    labelEn: 'Volcanic Foundry',
    musicIds: ['bgm_lava'],
    scenarioIds: [
      'ambient_lava',
      'scenario_volcano_eruption',
      'scenario_lava_v1',
      'scenario_lava_v2',
    ],
    defaultMusicParentId: 'bgm_lava',
    defaultScenarioParentId: 'ambient_lava',
  },
  {
    id: 'factory',
    labelPt: 'Fábrica Mecanizada',
    labelEn: 'Cyber Factory',
    musicIds: ['bgm_factory'],
    scenarioIds: [
      'ambient_factory',
      'scenario_claw_scrape',
      'scenario_factory_v1',
      'scenario_factory_v2',
    ],
    defaultMusicParentId: 'bgm_factory',
    defaultScenarioParentId: 'ambient_factory',
  },
  {
    id: 'desert',
    labelPt: 'Ruínas Antigas',
    labelEn: 'Ancient Ruins',
    musicIds: ['bgm_desert'],
    scenarioIds: ['ambient_desert', 'scenario_desert_v1', 'scenario_desert_v2'],
    defaultMusicParentId: 'bgm_desert',
    defaultScenarioParentId: 'ambient_desert',
  },
  {
    id: 'cyberpunk',
    labelPt: 'Neo-Tóquio Neon',
    labelEn: 'Cyberpunk City',
    musicIds: ['bgm_cyberpunk'],
    scenarioIds: ['ambient_cyberpunk', 'scenario_cyber_v1', 'scenario_cyber_v2'],
    defaultMusicParentId: 'bgm_cyberpunk',
    defaultScenarioParentId: 'ambient_cyberpunk',
  },
  {
    id: 'ice_castle',
    labelPt: 'Cidadela Glacial',
    labelEn: 'Frozen Citadel',
    musicIds: ['bgm_ice_castle'],
    scenarioIds: ['ambient_ice_castle', 'scenario_ice_v1', 'scenario_ice_v2'],
    defaultMusicParentId: 'bgm_ice_castle',
    defaultScenarioParentId: 'ambient_ice_castle',
  },
  {
    id: 'space_station',
    labelPt: 'Estação Orbital Cosmos',
    labelEn: 'Space Station',
    musicIds: ['bgm_space_station'],
    scenarioIds: ['ambient_space_station', 'scenario_space_v1', 'scenario_space_v2'],
    defaultMusicParentId: 'bgm_space_station',
    defaultScenarioParentId: 'ambient_space_station',
  },
  {
    id: 'toxic_sewer',
    labelPt: 'Laboratório Biotóxico',
    labelEn: 'Toxic Sewer',
    musicIds: ['bgm_toxic_sewer'],
    scenarioIds: ['ambient_toxic_sewer', 'scenario_sewer_v1', 'scenario_sewer_v2'],
    defaultMusicParentId: 'bgm_toxic_sewer',
    defaultScenarioParentId: 'ambient_toxic_sewer',
  },
  {
    id: 'candy_park',
    labelPt: 'Mundo Doce',
    labelEn: 'Candy Park',
    musicIds: ['bgm_candy_park'],
    scenarioIds: ['ambient_candy_park', 'scenario_candy_v1', 'scenario_candy_v2'],
    defaultMusicParentId: 'bgm_candy_park',
    defaultScenarioParentId: 'ambient_candy_park',
  },
  {
    id: 'haunted_graveyard',
    labelPt: 'Cemitério das Sombras',
    labelEn: 'Haunted Graveyard',
    musicIds: ['bgm_haunted_graveyard'],
    scenarioIds: [
      'ambient_haunted_graveyard',
      'scenario_zombie_groan',
      'scenario_graveyard_v1',
      'scenario_graveyard_v2',
    ],
    defaultMusicParentId: 'bgm_haunted_graveyard',
    defaultScenarioParentId: 'ambient_haunted_graveyard',
  },
];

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
    id: 'glove_grab',
    namePt: 'Luva Branca (Pegar Bomba ou Jogador)',
    nameEn: 'White Glove (Grab Bomb or Player)',
    category: 'combat',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'glove_throw',
    namePt: 'Luva Branca (Arremessar Bomba ou Jogador)',
    nameEn: 'White Glove (Throw Bomb or Player)',
    category: 'combat',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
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
    useCustom: true,
    customUrl: '/assets/aistudio/Bomb_explosion_a4f87fb0.mp3',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'item_pickup',
    namePt: 'Coletar Item / Power-Up',
    nameEn: 'Collect Item / Power-Up',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/Item_collect_d81c0cad.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'square',
  },
  {
    id: 'mount_pickup',
    namePt: 'Chocar Ovo / Montar Criatura',
    nameEn: 'Hatch Egg / Mount Creature',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/egg_hatch_pop_82fdd9d9.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_hit',
    namePt: 'Dano na Montaria (Atordoamento)',
    nameEn: 'Mount Hit / Stun',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_death',
    namePt: 'Sacrifício / Perda Fatal da Montaria',
    nameEn: 'Mount Sacrifice / Fatal Loss',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_ability',
    namePt: 'Habilidade de Montaria (Genérico)',
    nameEn: 'Mount Special Ability (Generic)',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'mount_ability_blue_raptor',
    namePt: 'Aoba (Salto de Raptor)',
    nameEn: 'Aoba (Raptor Leap)',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'mount_ability_green_turtle',
    namePt: 'Pakupaku (Carga do Canhão / Habilidade)',
    nameEn: 'Pakupaku (Cannon Upcharge / Ability)',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/Pakupaku_cannon_upcharge_fd1e282d.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'mount_ability_pink_digger',
    namePt: 'Mogumogu (Escavação de Toupeira)',
    nameEn: 'Mogumogu (Mole Drill)',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_ability_red_flyer',
    namePt: 'Bazooka (Abrir Boca / Carga de Plasma)',
    nameEn: 'Bazooka (Mouth Open / Plasma Charge)',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/Bazooka_mouth_open_19a22c34.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_ability_golden_lion',
    namePt: 'Solleon (Rugido Solar)',
    nameEn: 'Solleon (Solar Roar)',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/Solleon_roar_43e9bf87.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_ability_frost_dragon',
    namePt: 'Borealis (Sopro Glacial)',
    nameEn: 'Borealis (Glacial Breath)',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/Borealis_spit_1415ddef.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'mount_ability_shadow_panther',
    namePt: 'Umbra (Buraco Negro / Salto Sombrio)',
    nameEn: 'Umbra (Black Hole / Shadow Warp)',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/Umbra_black_hole_dc3a2c1c.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'mount_projectile_missile',
    namePt: 'Projétil (Lançamento de Míssil do Pakupaku)',
    nameEn: 'Projectile (Pakupaku Missile Launch)',
    category: 'mounts',
    useCustom: true,
    customUrl: '/assets/aistudio/Pakupaku_cannon_missile_launch_49f42804.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'mount_projectile_plasma',
    namePt: 'Projétil (Raio de Plasma do Bazooka)',
    nameEn: 'Projectile (Bazooka Plasma Beam)',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'square',
  },
  {
    id: 'mount_projectile_frost',
    namePt: 'Projétil (Baforada de Gelo do Borealis)',
    nameEn: 'Projectile (Borealis Frost Breath)',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'frost_freeze',
    namePt: 'Borealis (Alvo Congelado)',
    nameEn: 'Borealis (Target Frozen)',
    category: 'mounts',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'special_ability_vektor',
    namePt: 'Vektor (Super Velocidade / Disparo Laser)',
    nameEn: 'Vektor (Super Speed / Laser Dash)',
    category: 'specials',
    useCustom: true,
    customUrl: '/assets/aistudio/Vektor_super_speed_1a8bffd9.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_bastion',
    namePt: 'Bastion (Lava Vulcânica Pós-Explosão)',
    nameEn: 'Bastion (Post-Blast Lava Bubble)',
    category: 'specials',
    useCustom: true,
    customUrl: '/assets/aistudio/Bastion_lava_bubble_ecbe0eec.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_sprout',
    namePt: 'Sprout (Explosão da Mina Terrestre)',
    nameEn: 'Sprout (Buried Landmine Blast)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'sine',
  },
  {
    id: 'special_ability_prism',
    namePt: 'Prism (Sobrecarga Prismática Pós-Explosão)',
    nameEn: 'Prism (Post-Blast Prismatic Overload)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'square',
  },
  {
    id: 'special_ability_fuse',
    namePt: 'Fuse (Eletricidade da Bomba Pós-Explosão)',
    nameEn: 'Fuse (Post-Blast Electric Shock)',
    category: 'specials',
    useCustom: true,
    customUrl: '/assets/aistudio/Fuse_bomb_eletricity_f4fde660.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_aegis',
    namePt: 'Aegis (Formação da Barreira Protetora)',
    nameEn: 'Aegis (Protective Barrier Forming)',
    category: 'specials',
    useCustom: true,
    customUrl: '/assets/aistudio/Aegis_barrier_forming_0a8dc92d.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'special_ability_hopper',
    namePt: 'Hopper (Salto com Molas)',
    nameEn: 'Hopper (Springboard Leap)',
    category: 'specials',
    useCustom: true,
    customUrl: '/assets/aistudio/spring_leg_boing_7be42373.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'hopper_land',
    namePt: 'Hopper (Pouso do Salto)',
    nameEn: 'Hopper (Spring Landing)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'special_ability_echo',
    namePt: 'Echo (Eco Explosivo Perimetral Pós-Explosão)',
    nameEn: 'Echo (Post-Blast Perimeter Wave)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'square',
  },
  {
    id: 'special_ability_clamp',
    namePt: 'Clamp (Garra Pegando / Articulação)',
    nameEn: 'Clamp (Claw Articulating / Grab)',
    category: 'specials',
    useCustom: true,
    customUrl: '/assets/aistudio/Clamp_claw_articulating_ddb0cc61.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_clamp_throw',
    namePt: 'Clamp (Garra Lançando Bomba / Oponente)',
    nameEn: 'Clamp (Claw Throwing Target)',
    category: 'specials',
    useCustom: true,
    customUrl: '/assets/aistudio/Clamp_claw_throwing_22b3bb28.wav',
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'special_ability_nova',
    namePt: 'Nova (Bombardeio Solar Pós-Explosão)',
    nameEn: 'Nova (Post-Blast Solar Meteor Call)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.1,
    waveType: 'square',
  },
  {
    id: 'nova_meteor_impact',
    namePt: 'Nova (Impacto de Meteoro)',
    nameEn: 'Nova (Meteor Impact)',
    category: 'specials',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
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
    id: 'whistle_start',
    namePt: 'Apito (Início / Armadilha Ativada)',
    nameEn: 'Whistle (Start / Trap Triggered)',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
  },
  {
    id: 'spawn_warning_item',
    namePt: 'Alerta de Chuva de Itens (Deathmatch)',
    nameEn: 'Item Rain Warning (Deathmatch)',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sine',
  },
  {
    id: 'spawn_warning_egg',
    namePt: 'Alerta de Ovo de Montável (Deathmatch)',
    nameEn: 'Mount Egg Warning (Deathmatch)',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'triangle',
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
    namePt: 'Trilha de Batalha (Fallback Geral)',
    nameEn: 'Battle Music (Global Fallback)',
    category: 'match',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  // ── Environment & Menu Music Tracks ──────────────────────────────────────
  {
    id: 'bgm_title',
    namePt: 'Música: Tela Inicial (Menu Principal)',
    nameEn: 'Music: Title Screen (Main Menu)',
    category: 'environments',
    environmentId: 'menus',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_character_select',
    namePt: 'Música: Seleção de Personagens & Arena',
    nameEn: 'Music: Character & Arena Select',
    category: 'environments',
    environmentId: 'menus',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_victory',
    namePt: 'Música: Tela de Vitória / Pódio',
    nameEn: 'Music: Victory / Podium Screen',
    category: 'environments',
    environmentId: 'menus',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_meadow',
    namePt: 'Música: Pradaria Pré-Histórica',
    nameEn: 'Music: Prehistoric Meadow',
    category: 'environments',
    environmentId: 'meadow',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_lava',
    namePt: 'Música: Fundição Vulcânica',
    nameEn: 'Music: Volcanic Foundry',
    category: 'environments',
    environmentId: 'lava',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_factory',
    namePt: 'Música: Fábrica Mecanizada',
    nameEn: 'Music: Cyber Factory',
    category: 'environments',
    environmentId: 'factory',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_desert',
    namePt: 'Música: Ruínas Antigas',
    nameEn: 'Music: Ancient Ruins',
    category: 'environments',
    environmentId: 'desert',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_cyberpunk',
    namePt: 'Música: Neo-Tóquio Neon',
    nameEn: 'Music: Cyberpunk City',
    category: 'environments',
    environmentId: 'cyberpunk',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_ice_castle',
    namePt: 'Música: Cidadela Glacial',
    nameEn: 'Music: Frozen Citadel',
    category: 'environments',
    environmentId: 'ice_castle',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_space_station',
    namePt: 'Música: Estação Orbital Cosmos',
    nameEn: 'Music: Space Station',
    category: 'environments',
    environmentId: 'space_station',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_toxic_sewer',
    namePt: 'Música: Laboratório Biotóxico',
    nameEn: 'Music: Toxic Sewer',
    category: 'environments',
    environmentId: 'toxic_sewer',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_candy_park',
    namePt: 'Música: Mundo Doce de Fantasia',
    nameEn: 'Music: Candy Park',
    category: 'environments',
    environmentId: 'candy_park',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  {
    id: 'bgm_haunted_graveyard',
    namePt: 'Música: Cemitério das Sombras',
    nameEn: 'Music: Haunted Graveyard',
    category: 'environments',
    environmentId: 'haunted_graveyard',
    slotKind: 'music',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
  },
  // ── Environment Scenario Elements & Ambience ──────────────────────────────
  {
    id: 'ambient_meadow',
    namePt: 'Ambiente Base: Pradaria',
    nameEn: 'Base Ambience: Meadow',
    category: 'environments',
    environmentId: 'meadow',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'scenario_meadow_v1',
    namePt: 'Pradaria: Vento / Pássaros (Var. 1)',
    nameEn: 'Meadow: Breeze / Birds (Var. 1)',
    category: 'environments',
    environmentId: 'meadow',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'scenario_meadow_v2',
    namePt: 'Pradaria: Folhagem / Riacho (Var. 2)',
    nameEn: 'Meadow: Foliage / Brook (Var. 2)',
    category: 'environments',
    environmentId: 'meadow',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'triangle',
  },
  {
    id: 'ambient_lava',
    namePt: 'Ambiente Base: Fundição Vulcânica',
    nameEn: 'Base Ambience: Volcanic Foundry',
    category: 'environments',
    environmentId: 'lava',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_volcano_eruption',
    namePt: 'Elemento: Vulcões da Forja Vulcanizada',
    nameEn: 'Element: Volcanic Forge Eruption',
    category: 'environments',
    environmentId: 'lava',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.2,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_lava_v1',
    namePt: 'Vulcão: Magma Borbulhante (Var. 1)',
    nameEn: 'Lava: Bubbling Magma (Var. 1)',
    category: 'environments',
    environmentId: 'lava',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.9,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_lava_v2',
    namePt: 'Vulcão: Vapor Térmico (Var. 2)',
    nameEn: 'Lava: Thermal Steam (Var. 2)',
    category: 'environments',
    environmentId: 'lava',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.9,
    waveType: 'square',
  },
  {
    id: 'ambient_factory',
    namePt: 'Ambiente Base: Fábrica Mecanizada',
    nameEn: 'Base Ambience: Cyber Factory',
    category: 'environments',
    environmentId: 'factory',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'square',
  },
  {
    id: 'scenario_claw_scrape',
    namePt: 'Elemento: Garras Mecânicas / Engrenagens',
    nameEn: 'Element: Mechanical Claws / Gears',
    category: 'environments',
    environmentId: 'factory',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 1.0,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_factory_v1',
    namePt: 'Fábrica: Esteira / Pistão (Var. 1)',
    nameEn: 'Factory: Conveyor / Piston (Var. 1)',
    category: 'environments',
    environmentId: 'factory',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'square',
  },
  {
    id: 'scenario_factory_v2',
    namePt: 'Fábrica: Sirene / Solda (Var. 2)',
    nameEn: 'Factory: Spark / Steam Valve (Var. 2)',
    category: 'environments',
    environmentId: 'factory',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sawtooth',
  },
  {
    id: 'ambient_desert',
    namePt: 'Ambiente Base: Ruínas Antigas',
    nameEn: 'Base Ambience: Ancient Ruins',
    category: 'environments',
    environmentId: 'desert',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'triangle',
  },
  {
    id: 'scenario_desert_v1',
    namePt: 'Deserto: Rajada de Areia (Var. 1)',
    nameEn: 'Desert: Sand Gust (Var. 1)',
    category: 'environments',
    environmentId: 'desert',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'triangle',
  },
  {
    id: 'scenario_desert_v2',
    namePt: 'Deserto: Eco das Ruínas (Var. 2)',
    nameEn: 'Desert: Ruins Echo (Var. 2)',
    category: 'environments',
    environmentId: 'desert',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'ambient_cyberpunk',
    namePt: 'Ambiente Base: Neo-Tóquio Neon',
    nameEn: 'Base Ambience: Cyberpunk City',
    category: 'environments',
    environmentId: 'cyberpunk',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_cyber_v1',
    namePt: 'Cyberpunk: Holograma / Tráfego (Var. 1)',
    nameEn: 'Cyberpunk: Hologram / Traffic (Var. 1)',
    category: 'environments',
    environmentId: 'cyberpunk',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'square',
  },
  {
    id: 'scenario_cyber_v2',
    namePt: 'Cyberpunk: Zumbido Neon (Var. 2)',
    nameEn: 'Cyberpunk: Neon Hum (Var. 2)',
    category: 'environments',
    environmentId: 'cyberpunk',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sawtooth',
  },
  {
    id: 'ambient_ice_castle',
    namePt: 'Ambiente Base: Cidadela Glacial',
    nameEn: 'Base Ambience: Frozen Citadel',
    category: 'environments',
    environmentId: 'ice_castle',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'scenario_ice_v1',
    namePt: 'Gelo: Cristais / Nevasca (Var. 1)',
    nameEn: 'Ice: Crystal Chime / Blizzard (Var. 1)',
    category: 'environments',
    environmentId: 'ice_castle',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'scenario_ice_v2',
    namePt: 'Gelo: Estalido Glacial (Var. 2)',
    nameEn: 'Ice: Frost Crack (Var. 2)',
    category: 'environments',
    environmentId: 'ice_castle',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'triangle',
  },
  {
    id: 'ambient_space_station',
    namePt: 'Ambiente Base: Estação Orbital Cosmos',
    nameEn: 'Base Ambience: Space Station',
    category: 'environments',
    environmentId: 'space_station',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'square',
  },
  {
    id: 'scenario_space_v1',
    namePt: 'Espaço: Radar / Pulso Orbital (Var. 1)',
    nameEn: 'Space: Radar / Orbital Pulse (Var. 1)',
    category: 'environments',
    environmentId: 'space_station',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'square',
  },
  {
    id: 'scenario_space_v2',
    namePt: 'Espaço: Vácuo / Turbina (Var. 2)',
    nameEn: 'Space: Airlock / Thruster (Var. 2)',
    category: 'environments',
    environmentId: 'space_station',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'ambient_toxic_sewer',
    namePt: 'Ambiente Base: Laboratório Biotóxico',
    nameEn: 'Base Ambience: Toxic Sewer',
    category: 'environments',
    environmentId: 'toxic_sewer',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_sewer_v1',
    namePt: 'Biotóxico: Bolhas Ácidas (Var. 1)',
    nameEn: 'Sewer: Acid Bubbles (Var. 1)',
    category: 'environments',
    environmentId: 'toxic_sewer',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_sewer_v2',
    namePt: 'Biotóxico: Gotejamento Químico (Var. 2)',
    nameEn: 'Sewer: Chemical Drip (Var. 2)',
    category: 'environments',
    environmentId: 'toxic_sewer',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'triangle',
  },
  {
    id: 'ambient_candy_park',
    namePt: 'Ambiente Base: Mundo Doce',
    nameEn: 'Base Ambience: Candy Park',
    category: 'environments',
    environmentId: 'candy_park',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'scenario_candy_v1',
    namePt: 'Doce: Sinos / Carrossel (Var. 1)',
    nameEn: 'Candy: Chimes / Carousel (Var. 1)',
    category: 'environments',
    environmentId: 'candy_park',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sine',
  },
  {
    id: 'scenario_candy_v2',
    namePt: 'Doce: Estalo de Caramelo (Var. 2)',
    nameEn: 'Candy: Sugar Pop (Var. 2)',
    category: 'environments',
    environmentId: 'candy_park',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'square',
  },
  {
    id: 'ambient_haunted_graveyard',
    namePt: 'Ambiente Base: Cemitério das Sombras',
    nameEn: 'Base Ambience: Haunted Graveyard',
    category: 'environments',
    environmentId: 'haunted_graveyard',
    slotKind: 'scenario',
    useCustom: false,
    pitchMultiplier: 1.0,
    volumeGain: 0.8,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_zombie_groan',
    namePt: 'Elemento: Zumbi do Cemitério (Gemido 1)',
    nameEn: 'Element: Graveyard Zombie (Groan)',
    category: 'environments',
    environmentId: 'haunted_graveyard',
    slotKind: 'scenario',
    useCustom: true,
    customUrl: '/assets/aistudio/zombie_groan_b50dc5da.wav',
    pitchMultiplier: 1.0,
    volumeGain: 0.95,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_graveyard_v1',
    namePt: 'Elemento: Zumbi do Cemitério (Gemido Grave)',
    nameEn: 'Element: Graveyard Zombie (Low Groan)',
    category: 'environments',
    environmentId: 'haunted_graveyard',
    slotKind: 'scenario',
    useCustom: true,
    customUrl: '/assets/aistudio/zombie_low_groan_8ebaa0b4.wav',
    pitchMultiplier: 1.0,
    volumeGain: 0.95,
    waveType: 'sawtooth',
  },
  {
    id: 'scenario_graveyard_v2',
    namePt: 'Elemento: Zumbi do Cemitério (Lamento)',
    nameEn: 'Element: Graveyard Zombie (Low Moan)',
    category: 'environments',
    environmentId: 'haunted_graveyard',
    slotKind: 'scenario',
    useCustom: true,
    customUrl: '/assets/aistudio/zombie_low_moan_396f8d30.wav',
    pitchMultiplier: 1.0,
    volumeGain: 0.95,
    waveType: 'triangle',
  },
];
