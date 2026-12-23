/**
 * MechaBombers - 3D HD Constants
 * Arena, character, mount, and power-up specifications.
 */

import { CharacterId, ArenaTheme, MountType, PowerUpType } from './types';

// Arena size: 17 columns x 17 rows (odd-numbered grid with centered pillar layout)
export const GRID_COLS = 17;
export const GRID_ROWS = 17;

// Tile dimension in 3D world space
export const TILE_SIZE = 1.0;

// Bomb countdown in seconds
export const BOMB_FUSE_TIME = 2.6;

// Flame duration in seconds (longer to allow for fire trail spreading)
export const FLAME_DURATION = 0.7;

// Base player speeds in tiles/sec (snappy and agile)
export const BASE_SPEED = 3.0;
export const SPEED_STEP = 0.45;
export const MAX_SPEED = 6.8;

// Spawn positions for any odd-dimension grid (up to 6 players: 4 corners + P5/P6 in center separated by blocks)
export function getSpawnPositions(cols = GRID_COLS, rows = GRID_ROWS): Array<{ x: number; y: number; dir: 'down' | 'up' | 'right' | 'left' }> {
  const cx = Math.floor(cols / 2);
  const cy = Math.floor(rows / 2);
  return [
    { x: 1, y: 1, dir: 'down' },                 // Player 1 - Top Left
    { x: cols - 2, y: rows - 2, dir: 'up' },     // Player 2 - Bottom Right
    { x: cols - 2, y: 1, dir: 'down' },          // Player 3 - Top Right
    { x: 1, y: rows - 2, dir: 'up' },            // Player 4 - Bottom Left
    { x: cx - 3, y: cy, dir: 'left' },           // Player 5 - Left-Center
    { x: cx + 3, y: cy, dir: 'right' },          // Player 6 - Right-Center
  ];
}

export const SPAWN_POSITIONS = getSpawnPositions(GRID_COLS, GRID_ROWS);

export interface LavaVolcanoPos {
  id: number;
  x: number;
  z: number;
  craterY: number;
  radius: number;
  height: number;
  seed: number;
}

/**
 * Shared coordinates for the 6 small ground-born volcanoes around the Volcanic Foundry arena.
 * Battle arena borders/curbs/pylons span X in [-1.5, cols + 0.5], Z in [-1.5, rows + 0.5].
 * Every volcano skirt stays strictly outside those bounds with generous clearance.
 */
export function getLavaVolcanoPositions(cols = GRID_COLS, rows = GRID_ROWS): LavaVolcanoPos[] {
  const centerX = (cols - 1) / 2;
  return [
    {
      id: 0,
      x: -3.28,
      z: Math.max(1.2, Math.round(rows * 0.22)),
      craterY: 1.56,
      radius: 1.24,
      height: 1.74,
      seed: 101,
    },
    {
      id: 1,
      x: -3.38,
      z: Math.min(rows - 2.2, Math.round(rows * 0.72)),
      craterY: 1.46,
      radius: 1.22,
      height: 1.62,
      seed: 202,
    },
    {
      id: 2,
      x: cols + 2.28,
      z: Math.max(1.4, Math.round(rows * 0.24)),
      craterY: 1.58,
      radius: 1.24,
      height: 1.76,
      seed: 303,
    },
    {
      id: 3,
      x: cols + 2.38,
      z: Math.min(rows - 2.0, Math.round(rows * 0.74)),
      craterY: 1.48,
      radius: 1.22,
      height: 1.64,
      seed: 404,
    },
    {
      id: 4,
      x: Math.max(0.4, centerX - 4.1),
      z: -3.28,
      craterY: 1.54,
      radius: 1.24,
      height: 1.70,
      seed: 505,
    },
    {
      id: 5,
      x: Math.min(cols - 1.4, centerX + 4.1),
      z: -3.32,
      craterY: 1.62,
      radius: 1.26,
      height: 1.80,
      seed: 606,
    },
  ];
}


export interface CharacterDef {
  id: CharacterId;
  name: string;
  title: string;
  bodyColor: string;
  suitColor: string;
  beltColor: string;
  antennaColor: string;
  visorColor: string;
  speedStat: number;      // 1 to 5
  fireStat: number;       // 1 to 5
  bombStat: number;       // 1 to 5
  defenseStat: number;    // 1 to 5
  difficultyRating: 'easy' | 'medium' | 'hard' | 'pro';
  abilityTypePt: string;
  abilityTypeEn: string;
  abilityCooldownPt: string;
  abilityCooldownEn: string;
  abilityNamePt: string;
  abilityNameEn: string;
  abilityDescPt: string;
  abilityDescEn: string;
  descriptionPt: string;
  descriptionEn: string;
  specialTraitPt: string;
  specialTraitEn: string;
  tacticalComboPt: string;
  tacticalComboEn: string;
}

export const CHARACTER_BOMB_COLORS: Record<CharacterId, string> = {
  vektor: '#2563eb',
  bastion: '#f97316',
  sprout: '#15803d',
  prism: '#9333ea',
  fuse: '#facc15',
  aegis: '#14b8a6',
  hopper: '#ec4899',
  echo: '#00e5ff',
  clamp: '#84cc16',
  nova: '#dc2626',
};

export function getCharacterBombColor(character: CharacterId): string {
  return CHARACTER_BOMB_COLORS[character] || '#2563eb';
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  vektor: {
    id: 'vektor',
    name: 'Vektor',
    title: 'O Acelerador Supersônico',
    bodyColor: '#ffffff',
    suitColor: '#1d4ed8',
    beltColor: '#3b82f6',
    antennaColor: '#38bdf8',
    visorColor: '#00d2ff',
    speedStat: 5,
    fireStat: 3,
    bombStat: 3,
    defenseStat: 2,
    difficultyRating: 'medium',
    abilityTypePt: 'Mobilidade & Rastro Laser',
    abilityTypeEn: 'Mobility & Laser Trail',
    abilityCooldownPt: '120 seg (1x por partida)',
    abilityCooldownEn: '120s (1x per match)',
    abilityNamePt: 'Disparo Laser Supersônico',
    abilityNameEn: 'Supersonic Laser Dash',
    abilityDescPt: 'Assume posição de arrancada por 2s e desperta em disparo supersônico de até 10 blocos, deixando rastro de laser letal por 3s. Vektor é 100% imune.',
    abilityDescEn: 'Enters a 2s sprinter launch stance before surging up to 10 blocks, leaving a lethal laser trail for 3s. Vektor is 100% immune.',
    descriptionPt: 'Unidade protótipo de alta velocidade fabricada na Estação Orbital Cosmos. Sua armadura branca perolada possui placas azul-cobalto e aletas aerodinâmicas.',
    descriptionEn: 'High-speed prototype unit engineered at the Cosmos Orbital Station. Pearlescent white chassis with cobalt blue fins.',
    specialTraitPt: 'Imunidade total durante o arranque supersônico e corte de rotas de fuga.',
    specialTraitEn: 'Total immunity during supersonic dash and instant escape route denial.',
    tacticalComboPt: 'Corra pelo corredor principal soltando bombas e ative o Disparo Supersônico para fechar a rota de fuga do adversário com a barreira laser!',
    tacticalComboEn: 'Dash down the main corridor placing bombs and trigger Supersonic Dash to seal the rival’s escape path with the laser barrier!',
  },
  bastion: {
    id: 'bastion',
    name: 'Bastion',
    title: 'O Demônio Vulcânico',
    bodyColor: '#2f1b10',
    suitColor: '#1e110a',
    beltColor: '#ff5500',
    antennaColor: '#ff6a00',
    visorColor: '#ff7b00',
    speedStat: 2,
    fireStat: 4,
    bombStat: 4,
    defenseStat: 5,
    difficultyRating: 'easy',
    abilityTypePt: 'Área & Magma Persistente',
    abilityTypeEn: 'Area & Persistent Magma',
    abilityCooldownPt: '60 seg',
    abilityCooldownEn: '60s',
    abilityNamePt: 'Bomba Vulcão Magmático',
    abilityNameEn: 'Magma Volcano Bomb',
    abilityDescPt: 'Planta uma bomba vulcânica que espalha lava ardente por 7s no alcance da explosão. Bastion é 100% imune.',
    abilityDescEn: 'Plants a volcano bomb that spreads searing lava for 7s across its blast radius. Bastion is 100% immune.',
    descriptionPt: 'Forjado nas profundezas da Planície Infernal. Chassis pesado em rocha basáltica com lava fluindo por suas articulações incandescentes.',
    descriptionEn: 'Forged in the depths of the Infernal Plain. Heavy basalt rock chassis with molten magma pulsing through incandescent joints.',
    specialTraitPt: 'Lava vulcânica persistente por 7s intransponível para inimigos.',
    specialTraitEn: 'Persistent 7s volcanic lava impassable to opponents.',
    tacticalComboPt: 'Arme armadilhas de lava em cruzamentos estreitos. A lava persistente por 7s impede que oponentes se aproximem enquanto as bombas explodem.',
    tacticalComboEn: 'Lay lava traps at narrow intersections. Persistent 7s lava prevents rivals from advancing while bombs detonate.',
  },
  sprout: {
    id: 'sprout',
    name: 'Sprout',
    title: 'O Engenheiro Oculto',
    bodyColor: '#f8fafc',
    suitColor: '#16a34a',
    beltColor: '#15803d',
    antennaColor: '#22c55e',
    visorColor: '#4ade80',
    speedStat: 3,
    fireStat: 3,
    bombStat: 4,
    defenseStat: 3,
    difficultyRating: 'hard',
    abilityTypePt: 'Emboscada & Mina Terrestre',
    abilityTypeEn: 'Ambush & Landmine',
    abilityCooldownPt: '60 seg',
    abilityCooldownEn: '60s',
    abilityNamePt: 'Mina Terrestre Oculta',
    abilityNameEn: 'Buried Landmine',
    abilityDescPt: 'Planta uma mina enterrada por 30s que explode quando um oponente pisa. Sprout é 100% imune e não a ativa.',
    abilityDescEn: 'Plants a buried landmine for 30s that detonates instantly when an opponent steps on it. Sprout is immune and never triggers it.',
    descriptionPt: 'Botânico mecânico da Pradaria Pré-Histórica. Carapaça verde-esmeralda com antena de broto e mochila geradora de esporos.',
    descriptionEn: 'Mechanical botanist from the Prehistoric Meadow. Emerald green shell with sprout antenna and spore generator pack.',
    specialTraitPt: 'Mina invisível com caule de 2 folhas que surpreende adversários.',
    specialTraitEn: 'Concealed 2-leaf stem landmine springing instant ambushes.',
    tacticalComboPt: 'Enterre a mina no meio de moitas de itens recém-destruídos. Oponentes famintos por power-ups pisarão na mina sem perceber!',
    tacticalComboEn: 'Bury landmines inside freshly cleared soft block item drops. Rivals rushing for power-ups will step on them unaware!',
  },
  prism: {
    id: 'prism',
    name: 'Prism',
    title: 'O Refrator Cristalino',
    bodyColor: '#6b21a8',
    suitColor: '#eab308',
    beltColor: '#facc15',
    antennaColor: '#e879f9',
    visorColor: '#00e5ff',
    speedStat: 3,
    fireStat: 5,
    bombStat: 3,
    defenseStat: 2,
    difficultyRating: 'pro',
    abilityTypePt: 'Ofensiva Diagona! X',
    abilityTypeEn: 'Diagonal X-Pattern',
    abilityCooldownPt: '60 seg',
    abilityCooldownEn: '60s',
    abilityNamePt: 'Sobrecarga Prismática',
    abilityNameEn: 'Prismatic Overload',
    abilityDescPt: 'A próxima bomba produz explosão em cruz e 4 extensões diagonais em X. Prism é 100% imune.',
    abilityDescEn: 'Next bomb produces cardinal blast plus 4 diagonal flame rays in an X pattern. Prism is 100% immune.',
    descriptionPt: 'Mecha místico construído com cristais da Cidadela Glacial. Armadura violeta imperial com espinhos prismáticos nos ombros.',
    descriptionEn: 'Mystic mecha crafted with crystals from the Frozen Ice Citadel. Royal violet armor with faceted crystal pylons.',
    specialTraitPt: 'Dispersão explosiva em padrão X cobrindo ângulos mortos.',
    specialTraitEn: 'X-pattern explosive spread covering diagonal blindspots.',
    tacticalComboPt: 'Ative a Sobrecarga Prismática e posicione a bomba no centro do mapa para atingir simultaneamente quem tenta se esconder nas diagonais.',
    tacticalComboEn: 'Activate Prismatic Overload and drop the bomb in map center to strike players taking cover in diagonal corners.',
  },
  fuse: {
    id: 'fuse',
    name: 'Fuse',
    title: 'O Cronometrista elétrico',
    bodyColor: '#18181b',
    suitColor: '#f59e0b',
    beltColor: '#d97706',
    antennaColor: '#ff8c00',
    visorColor: '#ff8c00',
    speedStat: 4,
    fireStat: 3,
    bombStat: 4,
    defenseStat: 3,
    difficultyRating: 'medium',
    abilityTypePt: 'Eletrochoque & Paralisia',
    abilityTypeEn: 'Electric Shock & Stun',
    abilityCooldownPt: '60 seg',
    abilityCooldownEn: '60s',
    abilityNamePt: 'Bomba Elétrica de Choque',
    abilityNameEn: 'Electric Shock Bomb',
    abilityDescPt: 'Bomba azul elétrica que libera choque persistente por 5s onde o fogo atingir, eliminando quem tocar. Fuse é 100% imune.',
    abilityDescEn: 'Electric blue bomb spreading shock particles for 5s across blast area, eliminating anyone touching it. Fuse is 100% immune.',
    descriptionPt: 'Especialista em demolição da Cidade Cyberpunk. Armadura grafite pesada com sinalizações laranja e temporizador digital na testa.',
    descriptionEn: 'Demolition specialist from the Cyberpunk Neon City. Heavy graphite plating with hazard orange accents and digital forehead fuse.',
    specialTraitPt: 'Campo de eletrochoque letal ativo por 5s.',
    specialTraitEn: 'Lethal electric shock field active for 5s.',
    tacticalComboPt: 'Combine o Chute de Bomba com a Bomba de Choque para empurrar o campo elétrico diretamente contra grupos de oponentes.',
    tacticalComboEn: 'Combine Bomb Kick with the Shock Bomb to slide a persistent lethal electric hazard directly into enemy clusters.',
  },
  aegis: {
    id: 'aegis',
    name: 'Aegis',
    title: 'O Guardião Inquebrável',
    bodyColor: '#ffffff',
    suitColor: '#0d9488',
    beltColor: '#14b8a6',
    antennaColor: '#2dd4bf',
    visorColor: '#0284c7',
    speedStat: 3,
    fireStat: 3,
    bombStat: 3,
    defenseStat: 5,
    difficultyRating: 'easy',
    abilityTypePt: 'Defensiva & Invulnerável',
    abilityTypeEn: 'Defense & Invulnerability',
    abilityCooldownPt: '60 seg',
    abilityCooldownEn: '60s',
    abilityNamePt: 'Barreira Protetora',
    abilityNameEn: 'Protective Barrier',
    abilityDescPt: 'Escudo de força impenetrável por 3,5s que protege contra explosões e detona magia letal em 2 blocos ao terminar.',
    abilityDescEn: 'Impenetrable 3.5s force barrier that blocks explosions and detonates a lethal 2-block magic burst when it expires.',
    descriptionPt: 'Guardião tático de segurança. Armadura cerâmica branca com placas turquesa e emissor de escudo no antebraço esquerdo.',
    descriptionEn: 'Tactical security guardian. White ceramic armor with turquoise plating and forearm energy shield generator.',
    specialTraitPt: 'Sobrevivência garantida em situações de encurralamento.',
    specialTraitEn: 'Guaranteed survival when cornered or trapped.',
    tacticalComboPt: 'Crie uma situação de encurralamento fatal colocando bombas de todos os lados e ative a Barreira Protetora para sobreviver no centro do fogo!',
    tacticalComboEn: 'Trap yourself and opponents inside a tight blast ring, then activate Protective Barrier to emerge unscathed!',
  },
  hopper: {
    id: 'hopper',
    name: 'Hopper',
    title: 'O Acrobata de Molas',
    bodyColor: '#facc15',
    suitColor: '#eab308',
    beltColor: '#ec4899',
    antennaColor: '#ff22aa',
    visorColor: '#ff22aa',
    speedStat: 4,
    fireStat: 2,
    bombStat: 3,
    defenseStat: 2,
    difficultyRating: 'medium',
    abilityTypePt: 'Evasão & Salto Elástico',
    abilityTypeEn: 'Evasion & Elastic Leap',
    abilityCooldownPt: '40 seg',
    abilityCooldownEn: '40s',
    abilityNamePt: 'Salto com Molas',
    abilityNameEn: 'Springboard Leap',
    abilityDescPt: 'Comprime as molas das pernas e salta até 10 blocos à frente transpondo obstáculos e bombas.',
    abilityDescEn: 'Compresses leg springs and leaps up to 10 blocks forward over obstacles and bombs.',
    descriptionPt: 'Acrobata mecânico do Parque Doce. Armadura amarelo-ouro com antenas curvas tipo coelho e pernas com amortecedores pneumáticos.',
    descriptionEn: 'Mechanical acrobat from Sweet Candy Kingdom. Golden yellow armor with rabbit spring antennae and pneumatic shock legs.',
    specialTraitPt: 'Salto elástico de longo alcance transpondo bombas e corredores.',
    specialTraitEn: 'Long-range elastic spring leap crossing bombs and corridors.',
    tacticalComboPt: 'Salte por cima de fileiras duplas de bombas instaladas por oponentes para pegar itens valiosos no lado oposto ou escapar de encurralamentos.',
    tacticalComboEn: 'Leap directly over double bomb barricades placed by rivals to snatch power-ups or escape deadly corners.',
  },
  echo: {
    id: 'echo',
    name: 'Echo',
    title: 'O Rastreador Sonar',
    bodyColor: '#f8fafc',
    suitColor: '#1d4ed8',
    beltColor: '#2563eb',
    antennaColor: '#00e5ff',
    visorColor: '#00e5ff',
    speedStat: 3,
    fireStat: 4,
    bombStat: 3,
    defenseStat: 3,
    difficultyRating: 'pro',
    abilityTypePt: 'Ressonância & Perímetro',
    abilityTypeEn: 'Resonance & Perimeter',
    abilityCooldownPt: '120 seg',
    abilityCooldownEn: '120s',
    abilityNamePt: 'Eco Explosivo',
    abilityNameEn: 'Explosive Echo',
    abilityDescPt: 'Ao explodir a bomba, a detonação ecoa nas extremidades da arena percorrendo o poder de fogo de Echo.',
    abilityDescEn: 'Detonating bomb echoes blasts across arena perimeter edges with Echo’s fire power.',
    descriptionPt: 'Operador de radar e sonar da Estação Orbital. Armadura azul-marinho com placas prateadas e mini parabólica no capacete.',
    descriptionEn: 'Radar and sonar specialist from Cosmos Station. Navy blue armor with silver plates and satellite dish antenna atop helmet.',
    specialTraitPt: 'Réplicas explosivas ressonantes nas bordas da arena.',
    specialTraitEn: 'Resonant explosive shockwaves echoing along arena edges.',
    tacticalComboPt: 'Solte a bomba perto de uma parede lateral e ative o Eco para que as bordas opostas da arena explodam simultaneamente em um ataque surpresa.',
    tacticalComboEn: 'Drop a bomb near a side wall and trigger Explosive Echo to detonate the opposite arena borders in a surprise ambush.',
  },
  clamp: {
    id: 'clamp',
    name: 'Clamp',
    title: 'O Manipulador Titânico',
    bodyColor: '#0d9488',
    suitColor: '#d97706',
    beltColor: '#b45309',
    antennaColor: '#f59e0b',
    visorColor: '#00f0ff',
    speedStat: 3,
    fireStat: 3,
    bombStat: 4,
    defenseStat: 4,
    difficultyRating: 'hard',
    abilityTypePt: 'Garra & Arremesso',
    abilityTypeEn: 'Grapple & Throw',
    abilityCooldownPt: 'Instantâneo (Sem Recarga)',
    abilityCooldownEn: 'Instant (No Cooldown)',
    abilityNamePt: 'Garra Manipuladora',
    abilityNameEn: 'Manipulator Claw',
    abilityDescPt: 'Agarra bombas e personagens com a garra por até 5s e os arremessa até 10 blocos à frente.',
    abilityDescEn: 'Grabs bombs and characters with claw for up to 5s and hurls them up to 10 blocks forward.',
    descriptionPt: 'Engenheiro cibernético do Laboratório Biotóxico. Placas de cobre envelhecido e enorme garra mecânica articulada no braço direito.',
    descriptionEn: 'Cybernetic engineer from Biotoxic Sewer. Weathered copper armor with a colossal articulated mechanical claw arm.',
    specialTraitPt: 'Manipulação de bombas e jogadores com arremesso de até 10 blocos.',
    specialTraitEn: 'Grabbing and hurling bombs or players up to 10 blocks.',
    tacticalComboPt: 'Agarre a bomba prestes a explodir de um oponente e arremesse-a diretamente nas costas dele a 10 blocos de distância!',
    tacticalComboEn: 'Grab an opponent’s ticking bomb out of mid-air and hurl it right back at their spine 10 tiles away!',
  },
  nova: {
    id: 'nova',
    name: 'Nova',
    title: 'A Sobrecarga Solar',
    bodyColor: '#f8fafc',
    suitColor: '#dc2626',
    beltColor: '#facc15',
    antennaColor: '#facc15',
    visorColor: '#ff1e38',
    speedStat: 4,
    fireStat: 5,
    bombStat: 3,
    defenseStat: 3,
    difficultyRating: 'pro',
    abilityTypePt: 'Bombardeio Celestial',
    abilityTypeEn: 'Celestial Bombardment',
    abilityCooldownPt: '120 seg',
    abilityCooldownEn: '120s',
    abilityNamePt: 'Bombardeio de Meteoros',
    abilityNameEn: 'Meteor Bombardment',
    abilityDescPt: 'Bomba solar que faz chover 3 bombas meteoros aleatoriamente na arena, explodindo ao tocar o chão. Nova é 100% imune.',
    abilityDescEn: 'Solar bomb triggering 3 random falling meteor bombs exploding upon ground contact. Nova is 100% immune.',
    descriptionPt: 'Líder da frota solar. Armadura branca com placas vermelhas, crista alada dourada e reator de fusão nuclear no peito.',
    descriptionEn: 'Leader of the solar mecha armada. Pristine white armor with crimson plates, winged golden crest, and nuclear fusion chest core.',
    specialTraitPt: 'Chuva celestial de 3 meteoros com impacto imediato.',
    specialTraitEn: 'Celestial rainfall of 3 meteors with instant ground detonation.',
    tacticalComboPt: 'Ative o Bombardeio de Meteoros em arenas abertas para forçar os oponentes a se moverem diretamente para dentro do seu raio de bombas convencionais!',
    tacticalComboEn: 'Trigger Meteor Bombardment in open arenas to flush opponents out of cover directly into your main bomb grid!',
  },
};

export interface MountDef {
  type: MountType;
  namePt: string;
  nameEn: string;
  color: string;
  accent: string;
  abilityType: 'destruction' | 'projectile' | 'mobility';
  abilityNamePt: string;
  abilityNameEn: string;
  abilityPt: string;
  abilityEn: string;
  descriptionPt: string;
  descriptionEn: string;
}

export const MOUNTS: Record<MountType, MountDef> = {
  blue_raptor: {
    type: 'blue_raptor',
    namePt: 'Aoba (Raptor Biomecânico)',
    nameEn: 'Aoba (Mecha Raptor)',
    color: '#0284c7',
    accent: '#38bdf8',
    abilityType: 'mobility',
    abilityNamePt: 'Salto e Escalada de Blocos',
    abilityNameEn: 'Block Leap & Climb',
    abilityPt: 'Salta para cima de um bloco macio à frente (1s recarga), anda livremente entre blocos e desce para o chão.',
    abilityEn: 'Leaps on top of a soft block in front (1s cooldown), moves freely across soft blocks, and steps back down.',
    descriptionPt: 'Velociraptor biomecânico branco perolado e azul-cobalto com propulsores de salto vertical.',
    descriptionEn: 'Agile pearl-white and cobalt-blue biomechanical velociraptor with jump thrusters.',
  },
  green_turtle: {
    type: 'green_turtle',
    namePt: 'Pakupaku (Tartaruga Blindada)',
    nameEn: 'Pakupaku (Armored Turtle)',
    color: '#16a34a',
    accent: '#fbbf24',
    abilityType: 'projectile',
    abilityNamePt: 'Salva de Mísseis',
    abilityNameEn: 'Missile Salvo',
    abilityPt: 'Dispara uma salva de mísseis com trajetória 3D que explode ao impacto em raio de até 3 blocos (30s recarga). Imune à própria explosão.',
    abilityEn: 'Fires a missile salvo exploding on impact up to 3 blocks radius (30s cooldown). Immune to own blast.',
    descriptionPt: 'Tartaruga tanque blindada com carapaça reforçada e bateria pesada de mísseis dorsais.',
    descriptionEn: 'Heavy armored turtle featuring a reinforced domed shell and dorsal missile launcher.',
  },
  pink_digger: {
    type: 'pink_digger',
    namePt: 'Mogumogu (Toupeira Perfuradora)',
    nameEn: 'Mogumogu (Drill Mole)',
    color: '#f97316',
    accent: '#fbbf24',
    abilityType: 'destruction',
    abilityNamePt: 'Escavação Brutal',
    abilityNameEn: 'Brutal Digging',
    abilityPt: 'Gira a broca frontal e destrói blocos macios à frente sequencialmente sem necessidade de bombas (1s recarga).',
    abilityEn: 'Spins front drill and directly destroys soft blocks in front sequentially without bombs (1s cooldown).',
    descriptionPt: 'Máquina perfuradora laranja e grafite com broca helicoidal frontal de alta rotação.',
    descriptionEn: 'Orange and graphite armored mining mole equipped with a high-speed helical front drill.',
  },
  red_flyer: {
    type: 'red_flyer',
    namePt: 'Bazooka (Sapo Mecânico)',
    nameEn: 'Bazooka (Cannon Frog)',
    color: '#65a30d',
    accent: '#e879f9',
    abilityType: 'projectile',
    abilityNamePt: 'Disparo Garganta de Plasma',
    abilityNameEn: 'Plasma Throat Shot',
    abilityPt: 'Abre a mandíbula revelando canhão interno e dispara raio de plasma que detona obstáculos (30s recarga). Imune ao próprio disparo.',
    abilityEn: 'Opens jaw revealing internal cannon to fire a straight plasma beam detonating obstacles (30s cooldown). Immune to own blast.',
    descriptionPt: 'Sapo biomecânico verde-limão que oculta um canhão de plasma dentro da mandíbula articulada.',
    descriptionEn: 'Sleek lime-green mechanical frog concealing a high-yield plasma cannon inside its hinged throat.',
  },
  golden_lion: {
    type: 'golden_lion',
    namePt: 'Solleon (Leão Solar)',
    nameEn: 'Solleon (Solar Lion)',
    color: '#f59e0b',
    accent: '#fde047',
    abilityType: 'destruction',
    abilityNamePt: 'Rugido Solar',
    abilityNameEn: 'Solar Roar',
    abilityPt: 'Emite onda de choque circular que empurra oponentes para trás e desloca bombas na área (30s recarga).',
    abilityEn: 'Emits circular expanding shockwave pushing enemies away and sliding nearby bombs (30s cooldown).',
    descriptionPt: 'Leão solar majestoso com juba radial em lâminas douradas reflexivas.',
    descriptionEn: 'Majestic solar lion crowned with radiant layered golden mane blades.',
  },
  frost_dragon: {
    type: 'frost_dragon',
    namePt: 'Borealis (Dragão de Gelo)',
    nameEn: 'Borealis (Frost Dragon)',
    color: '#0284c7',
    accent: '#67e8f9',
    abilityType: 'projectile',
    abilityNamePt: 'Sopro Glacial',
    abilityNameEn: 'Glacial Breath',
    abilityPt: 'Dispara baforada glacial em linha reta; oponentes atingidos são congelados em gelo por 4s sem se mover (30s recarga).',
    abilityEn: 'Fires straight glacial breath; struck opponents are frozen solid in ice for 4s (30s cooldown).',
    descriptionPt: 'Dragão branco glacial com asas cristalinas translúcidas e sopro zero absoluto.',
    descriptionEn: 'Sleek ice dragon with glowing translucent cyan crystal wings and absolute-zero breath.',
  },
  shadow_panther: {
    type: 'shadow_panther',
    namePt: 'Umbra (Pantera Sombria)',
    nameEn: 'Umbra (Shadow Panther)',
    color: '#7e22ce',
    accent: '#e879f9',
    abilityType: 'mobility',
    abilityNamePt: 'Salto das Sombras',
    abilityNameEn: 'Shadow Leap',
    abilityPt: 'Teleporta instantaneamente para uma célula vazia à frente, deixando uma explosão de sombra na origem (30s recarga). Imune à própria sombra.',
    abilityEn: 'Instantly shadow teleports to a valid empty cell forward, leaving an explosive shadow blast at origin (30s cooldown). Immune to own blast.',
    descriptionPt: 'Pantera furtiva preto-obsidiana envolta em energia do vácuo e saltos dimensionais.',
    descriptionEn: 'Obsidian stealth panther cloaked in void energy capable of instantaneous dimensional leaps.',
  },
};

export interface ArenaDef {
  theme: ArenaTheme;
  namePt: string;
  nameEn: string;
  subtitlePt: string;
  subtitleEn: string;
  groundColor: string;
  groundSubColor: string;
  wallColor: string;
  softBlockColor: string;
  accentLight: string;
  fogColor: string;
  hasConveyors?: boolean;
}

export const ARENAS: Record<ArenaTheme, ArenaDef> = {
  meadow: {
    theme: 'meadow',
    namePt: 'Pradaria Pré-Histórica',
    nameEn: 'Prehistoric Meadow',
    subtitlePt: 'Arena clássica de pedra, grama e blocos de musgo',
    subtitleEn: 'Classic stone, lush grass and mossy soft blocks',
    groundColor: '#4ade80',
    groundSubColor: '#22c55e',
    wallColor: '#64748b',
    softBlockColor: '#a16207',
    accentLight: '#fef08a',
    fogColor: '#0f172a',
  },
  lava: {
    theme: 'lava',
    namePt: 'Planície Infernal',
    nameEn: 'Infernal Plain',
    subtitlePt: 'Rios de magma incandescente, fósseis colossais e rocha basáltica',
    subtitleEn: 'Incandescent magma rivers, colossal fossils and basalt crags',
    groundColor: '#451a03',
    groundSubColor: '#78350f',
    wallColor: '#334155',
    softBlockColor: '#ea580c',
    accentLight: '#fdba74',
    fogColor: '#1c1917',
  },
  factory: {
    theme: 'factory',
    namePt: 'Fábrica Mecanizada',
    nameEn: 'Cyber Factory',
    subtitlePt: 'Esteiras rolantes que movimentam bombas e jogadores',
    subtitleEn: 'Functional conveyor belts that slide bombs and players',
    groundColor: '#334155',
    groundSubColor: '#1e293b',
    wallColor: '#475569',
    softBlockColor: '#0284c7',
    accentLight: '#38bdf8',
    fogColor: '#0f172a',
    hasConveyors: true,
  },
  desert: {
    theme: 'desert',
    namePt: 'Ruínas Antigas',
    nameEn: 'Ancient Ruins',
    subtitlePt: 'Arenito dourado, pilares esculpidos e urnas secretas',
    subtitleEn: 'Golden sandstone, carved pillars and treasure urns',
    groundColor: '#fde047',
    groundSubColor: '#eab308',
    wallColor: '#78716c',
    softBlockColor: '#ca8a04',
    accentLight: '#fef3c7',
    fogColor: '#1c1917',
  },
  cyberpunk: {
    theme: 'cyberpunk',
    namePt: 'Neo-Tóquio Neon',
    nameEn: 'Cyberpunk Neon City',
    subtitlePt: 'Piso de malha holográfica, dutos de néon azul e pilares ciber',
    subtitleEn: 'Holographic grid, glowing neon conduits and cyber pillars',
    groundColor: '#0f172a',
    groundSubColor: '#1e1b4b',
    wallColor: '#4c1d95',
    softBlockColor: '#ec4899',
    accentLight: '#06b6d4',
    fogColor: '#090514',
  },
  ice_castle: {
    theme: 'ice_castle',
    namePt: 'Cidadela Glacial',
    nameEn: 'Frozen Ice Citadel',
    subtitlePt: 'Gelo cristalino, pilares congelados e caixas com geada',
    subtitleEn: 'Crystalline ice floor, frozen pillars and glowing frost blocks',
    groundColor: '#0284c7',
    groundSubColor: '#0369a1',
    wallColor: '#1e293b',
    softBlockColor: '#38bdf8',
    accentLight: '#e0f2fe',
    fogColor: '#0284c7',
  },
  space_station: {
    theme: 'space_station',
    namePt: 'Estação Orbital Cosmos',
    nameEn: 'Cosmos Space Station',
    subtitlePt: 'Deck metálico espacial, nébulas cósmicas e energia estelar',
    subtitleEn: 'Plated space deck, cosmic nebula vistas and stellar energy cores',
    groundColor: '#111827',
    groundSubColor: '#1f2937',
    wallColor: '#374151',
    softBlockColor: '#8b5cf6',
    accentLight: '#a855f7',
    fogColor: '#030712',
  },
  toxic_sewer: {
    theme: 'toxic_sewer',
    namePt: 'Laboratório Biotóxico',
    nameEn: 'Biotoxic Sewer Core',
    subtitlePt: 'Resíduos ácidos, tubulações mutantes e lodo fluorescente',
    subtitleEn: 'Fluorescent bio-slime, acidic waste pipes and mutated containers',
    groundColor: '#14532d',
    groundSubColor: '#052e16',
    wallColor: '#3f6212',
    softBlockColor: '#84cc16',
    accentLight: '#a3e635',
    fogColor: '#052e16',
  },
  candy_park: {
    theme: 'candy_park',
    namePt: 'Mundo Doce de Fantasia',
    nameEn: 'Sweet Candy Kingdom',
    subtitlePt: 'Piso de biscoito e chocolate, pirulitos e blocos de bolo',
    subtitleEn: 'Wafer grid, candy cane pillars and frosted gingerbread blocks',
    groundColor: '#f43f5e',
    groundSubColor: '#be123c',
    wallColor: '#f472b6',
    softBlockColor: '#fbbf24',
    accentLight: '#fef08a',
    fogColor: '#881337',
  },
  haunted_graveyard: {
    theme: 'haunted_graveyard',
    namePt: 'Cemitério das Sombras',
    nameEn: 'Haunted Shadow Graveyard',
    subtitlePt: 'Calçamento antigo de cemitério, lápides e luar espectral',
    subtitleEn: 'Ancient cobblestone graves, glowing tombstones and spectral moonlight',
    groundColor: '#2e1065',
    groundSubColor: '#1e1b4b',
    wallColor: '#334155',
    softBlockColor: '#a855f7',
    accentLight: '#c084fc',
    fogColor: '#090514',
  },
  test_room: {
    theme: 'test_room',
    namePt: 'Sala de Teste',
    nameEn: 'Test Room',
    subtitlePt: 'Laboratório branco iluminado para testar personagens, montáveis e itens',
    subtitleEn: 'Bright white illuminated lab to test characters, mounts, and items',
    groundColor: '#ffffff',
    groundSubColor: '#f1f5f9',
    wallColor: '#e2e8f0',
    softBlockColor: '#cbd5e1',
    accentLight: '#38bdf8',
    fogColor: '#f8fafc',
  },
};

export const POWER_UP_WEIGHTS: Array<{ type: PowerUpType; weight: number }> = [
  { type: 'bomb_up', weight: 26 },     // Bomba (+1 bomba, acumulativo)
  { type: 'fire_up', weight: 26 },     // Fogo com rosto Amigável (+1 raio, acumulativo)
  { type: 'speed_up', weight: 20 },    // Patins azuis (velocidade, acumulativo)
  { type: 'bomb_kick', weight: 12 },   // Perna chutando bomba
  { type: 'bomb_throw', weight: 10 },  // Luva branca (pegar na mão e arremessar)
  { type: 'punch', weight: 10 },       // Luva de boxe (soquear bombas e personagens)
  { type: 'pierce_bomb', weight: 8 },  // Bomba com espinhos (penetra caixas)
  { type: 'rubber_bomb', weight: 8 },  // Bomba gelatina (quica aleatoriamente)
  { type: 'skull', weight: 6 },        // Caveira (maldições clássicas)
  { type: 'egg', weight: 15 },         // Ovo de montaria mecânico robótico
  // full_fire e heart são itens raros (1 por partida) distribuídos exclusivamente em initializeGrid
];
