/**
 * MechaBombers - Story Mode Logical Puzzles, Locked Sub-Gates & Secret Vaults
 * Every 185x105 planetary sector features:
 * - A unique, thematic logical challenge gating the Battle Arena entrance seal
 * - Interactive floor conduits & energy gates
 * - A hidden Secret Vault rewarding exploration with rare power-ups
 */

import { gameAudioEvents } from '../events/gameAudioEvents';
import type { GameState } from '../engine/types';
import { setGridCellItem } from '../engine/types';
import type { PowerUpType } from '../types';
import { pushStoryAlert } from './storyCombatResolver';
import type {
  StoryPuzzleGate,
  StoryPuzzleNode,
  StoryPuzzleState,
  StorySecretVault,
  StorySectorId,
} from './storyTypes';

export interface StorySectorPuzzleBlueprint {
  puzzle: StoryPuzzleState;
  secret: {
    id: string;
    titlePt: string;
    titleEn: string;
    centerX: number;
    centerY: number;
    hintColor: string;
    rewards: Array<{ dx: number; dy: number; item: PowerUpType }>;
  };
  /** Optional walled relay bay coordinates carved directly into the sector grid */
  relayRooms?: Array<{
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    doorX: number;
    doorMinY: number;
    doorMaxY: number;
  }>;
}

const ARENA_GATE_CENTER = { x: 132, y: 52 } as const;

export function createSectorPuzzleBlueprint(sectorId: StorySectorId): StorySectorPuzzleBlueprint {
  switch (sectorId) {
    case 'meadow':
      return {
        puzzle: {
          kind: 'sequence_switches',
          titlePt: 'DESPERTAR DOS 3 TOTENS DA FLORESTA',
          titleEn: 'AWAKEN THE 3 FOREST TOTEMS',
          hintPt: 'Ative os totens na ordem I → II → III (pise ou use uma bomba) para abrir a Arena!',
          hintEn: 'Trigger totems in order I → II → III (step or bomb) to unseal the Arena!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [],
          nodes: [
            { id: 'm_1', kind: 'sequence_pad', order: 1, x: 52, y: 24, color: '#22c55e', active: false, cooldown: 0, pulse: 0 },
            { id: 'm_2', kind: 'sequence_pad', order: 2, x: 86, y: 80, color: '#facc15', active: false, cooldown: 0, pulse: 0 },
            { id: 'm_3', kind: 'sequence_pad', order: 3, x: 112, y: 34, color: '#38bdf8', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        secret: {
          id: 'secret_meadow',
          titlePt: 'CLAREIRA ANCESTRAL SECRETA',
          titleEn: 'SECRET ANCIENT GLADE',
          centerX: 28,
          centerY: 16,
          hintColor: '#86efac',
          rewards: [
            { dx: -1, dy: 0, item: 'heart' },
            { dx: 0, dy: 0, item: 'full_fire' },
            { dx: 1, dy: 0, item: 'egg' },
          ],
        },
      };

    case 'desert':
      return {
        puzzle: {
          kind: 'match_symbols',
          titlePt: 'PARES SOLARES DO FARAÓ',
          titleEn: 'PHARAOH SOLAR PAIRS',
          hintPt: 'Ative os 2 selos DOURADOS juntos e os 2 selos AZUIS juntos para abrir a Arena!',
          hintEn: 'Match the 2 GOLD seals together and the 2 CYAN seals together to unseal the Arena!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [],
          nodes: [
            { id: 'd_sun_a', kind: 'symbol_pad', symbol: 'sun', x: 50, y: 28, color: '#facc15', active: false, cooldown: 0, pulse: 0 },
            { id: 'd_sun_b', kind: 'symbol_pad', symbol: 'sun', x: 108, y: 76, color: '#facc15', active: false, cooldown: 0, pulse: 0 },
            { id: 'd_oas_a', kind: 'symbol_pad', symbol: 'oasis', x: 54, y: 76, color: '#38bdf8', active: false, cooldown: 0, pulse: 0 },
            { id: 'd_oas_b', kind: 'symbol_pad', symbol: 'oasis', x: 106, y: 28, color: '#38bdf8', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        secret: {
          id: 'secret_desert',
          titlePt: 'CÂMARA DO FARAÓ ESCONDIDA',
          titleEn: 'HIDDEN PHARAOH CHAMBER',
          centerX: 174,
          centerY: 16,
          hintColor: '#fde047',
          rewards: [
            { dx: -1, dy: 0, item: 'vest' },
            { dx: 0, dy: 0, item: 'pierce_bomb' },
            { dx: 1, dy: 0, item: 'heart' },
          ],
        },
      };

    case 'candy_park':
      return {
        puzzle: {
          kind: 'sequence_switches',
          titlePt: 'SINFONIA AÇUCARADA',
          titleEn: 'SUGAR SYMPHONY',
          hintPt: 'Toque os 4 botões doces em ordem 1 → 2 → 3 → 4 para liberar o Parque!',
          hintEn: 'Press the 4 candy pads in order 1 → 2 → 3 → 4 to unlock the Park Arena!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [],
          nodes: [
            { id: 'c_1', kind: 'sequence_pad', order: 1, x: 46, y: 52, color: '#f472b6', active: false, cooldown: 0, pulse: 0 },
            { id: 'c_2', kind: 'sequence_pad', order: 2, x: 74, y: 22, color: '#facc15', active: false, cooldown: 0, pulse: 0 },
            { id: 'c_3', kind: 'sequence_pad', order: 3, x: 74, y: 82, color: '#34d399', active: false, cooldown: 0, pulse: 0 },
            { id: 'c_4', kind: 'sequence_pad', order: 4, x: 112, y: 52, color: '#38bdf8', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        secret: {
          id: 'secret_candy',
          titlePt: 'COFRE DE DOCES DOURADOS',
          titleEn: 'GOLDEN CANDY VAULT',
          centerX: 30,
          centerY: 88,
          hintColor: '#f9a8d4',
          rewards: [
            { dx: -1, dy: 0, item: 'speed_up' },
            { dx: 0, dy: 0, item: 'egg' },
            { dx: 1, dy: 0, item: 'remote_bomb' },
          ],
        },
      };

    case 'factory':
      return {
        puzzle: {
          kind: 'blast_generators',
          titlePt: 'CIRCUITO DAS ENGRENAGENS',
          titleEn: 'COGWORK CIRCUIT',
          hintPt: 'Pise nos interruptores para abrir os portões e exploda os 3 Dínamos!',
          hintEn: 'Step on switches to unlock bays and blast all 3 Dynamo Relays!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [
            {
              id: 'fac_gate_n',
              x: 84,
              y: 26,
              width: 1,
              height: 3,
              color: '#facc15',
              isOpen: false,
              labelPt: 'BAIA NORTE',
              labelEn: 'NORTH BAY',
            },
            {
              id: 'fac_gate_s',
              x: 84,
              y: 78,
              width: 1,
              height: 3,
              color: '#38bdf8',
              isOpen: false,
              labelPt: 'BAIA SUL',
              labelEn: 'SOUTH BAY',
            },
          ],
          nodes: [
            { id: 'f_sw_n', kind: 'gate_switch', unlocksGateId: 'fac_gate_n', x: 56, y: 38, color: '#facc15', active: false, cooldown: 0, pulse: 0 },
            { id: 'f_sw_s', kind: 'gate_switch', unlocksGateId: 'fac_gate_s', x: 56, y: 66, color: '#38bdf8', active: false, cooldown: 0, pulse: 0 },
            { id: 'f_gen_1', kind: 'generator_core', x: 93, y: 26, color: '#f59e0b', active: false, cooldown: 0, pulse: 0 },
            { id: 'f_gen_2', kind: 'generator_core', x: 93, y: 78, color: '#f59e0b', active: false, cooldown: 0, pulse: 0 },
            { id: 'f_gen_3', kind: 'generator_core', x: 112, y: 52, color: '#ef4444', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        relayRooms: [
          { minX: 84, maxX: 98, minY: 20, maxY: 32, doorX: 84, doorMinY: 25, doorMaxY: 27 },
          { minX: 84, maxX: 98, minY: 72, maxY: 84, doorX: 84, doorMinY: 77, doorMaxY: 79 },
        ],
        secret: {
          id: 'secret_factory',
          titlePt: 'RESERVA DO ENGENHEIRO',
          titleEn: 'ENGINEER STASH',
          centerX: 174,
          centerY: 88,
          hintColor: '#facc15',
          rewards: [
            { dx: -1, dy: 0, item: 'bomb_up' },
            { dx: 0, dy: 0, item: 'full_fire' },
            { dx: 1, dy: 0, item: 'vest' },
          ],
        },
      };

    case 'toxic_sewer':
      return {
        puzzle: {
          kind: 'blast_generators',
          titlePt: 'ESTAÇÃO DE PURIFICAÇÃO',
          titleEn: 'PURIFICATION STATION',
          hintPt: 'Abra as comportas com as placas verdes e exploda os 3 Bio-Filtros!',
          hintEn: 'Unlock the valves with green plates and bomb all 3 Bio-Filters!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [
            {
              id: 'tox_gate_n',
              x: 92,
              y: 28,
              width: 1,
              height: 3,
              color: '#4ade80',
              isOpen: false,
              labelPt: 'COMPORTA ÁCIDA N',
              labelEn: 'ACID VALVE N',
            },
            {
              id: 'tox_gate_s',
              x: 92,
              y: 76,
              width: 1,
              height: 3,
              color: '#a855f7',
              isOpen: false,
              labelPt: 'COMPORTA ÁCIDA S',
              labelEn: 'ACID VALVE S',
            },
          ],
          nodes: [
            { id: 't_sw_n', kind: 'gate_switch', unlocksGateId: 'tox_gate_n', x: 64, y: 28, color: '#4ade80', active: false, cooldown: 0, pulse: 0 },
            { id: 't_sw_s', kind: 'gate_switch', unlocksGateId: 'tox_gate_s', x: 64, y: 76, color: '#a855f7', active: false, cooldown: 0, pulse: 0 },
            { id: 't_gen_1', kind: 'generator_core', x: 101, y: 28, color: '#84cc16', active: false, cooldown: 0, pulse: 0 },
            { id: 't_gen_2', kind: 'generator_core', x: 101, y: 76, color: '#84cc16', active: false, cooldown: 0, pulse: 0 },
            { id: 't_gen_3', kind: 'generator_core', x: 52, y: 52, color: '#22d3ee', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        relayRooms: [
          { minX: 92, maxX: 106, minY: 22, maxY: 34, doorX: 92, doorMinY: 27, doorMaxY: 29 },
          { minX: 92, maxX: 106, minY: 70, maxY: 82, doorX: 92, doorMinY: 75, doorMaxY: 77 },
        ],
        secret: {
          id: 'secret_toxic',
          titlePt: 'CÁPSULA DE ANTÍDOTO SECRETA',
          titleEn: 'SECRET ANTIDOTE VAULT',
          centerX: 28,
          centerY: 86,
          hintColor: '#84cc16',
          rewards: [
            { dx: -1, dy: 0, item: 'heart' },
            { dx: 0, dy: 0, item: 'rubber_bomb' },
            { dx: 1, dy: 0, item: 'vest' },
          ],
        },
      };

    case 'ice_castle':
      return {
        puzzle: {
          kind: 'match_symbols',
          titlePt: 'ESPELHO GLACIAL',
          titleEn: 'GLACIAL MIRROR',
          hintPt: 'Combine os pares de cristal: 2 GELO (azul) e 2 AURORA (violeta) para abrir a Arena!',
          hintEn: 'Pair matching crystal pads: 2 FROST (cyan) and 2 AURORA (violet) to unlock the Arena!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [],
          nodes: [
            { id: 'i_fr_a', kind: 'symbol_pad', symbol: 'frost', x: 48, y: 26, color: '#38bdf8', active: false, cooldown: 0, pulse: 0 },
            { id: 'i_fr_b', kind: 'symbol_pad', symbol: 'frost', x: 104, y: 78, color: '#38bdf8', active: false, cooldown: 0, pulse: 0 },
            { id: 'i_au_a', kind: 'symbol_pad', symbol: 'aurora', x: 48, y: 78, color: '#c084fc', active: false, cooldown: 0, pulse: 0 },
            { id: 'i_au_b', kind: 'symbol_pad', symbol: 'aurora', x: 104, y: 26, color: '#c084fc', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        secret: {
          id: 'secret_ice',
          titlePt: 'GRUTA DE CRISTAL OCULTA',
          titleEn: 'HIDDEN CRYSTAL GROTTO',
          centerX: 174,
          centerY: 52,
          hintColor: '#7dd3fc',
          rewards: [
            { dx: -1, dy: 0, item: 'heart' },
            { dx: 0, dy: 0, item: 'remote_bomb' },
            { dx: 1, dy: 0, item: 'full_fire' },
          ],
        },
      };

    case 'lava':
      return {
        puzzle: {
          kind: 'blast_generators',
          titlePt: 'VÁLVULAS DE RESFRIAMENTO',
          titleEn: 'COOLING VALVES',
          hintPt: 'Pise na placa de obsidiana para abrir o cofre e exploda as 3 Válvulas de Magma!',
          hintEn: 'Step on the obsidian plate to unlock the vault and blast all 3 Magma Valves!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [
            {
              id: 'lava_gate_c',
              x: 96,
              y: 52,
              width: 1,
              height: 3,
              color: '#f97316',
              isOpen: false,
              labelPt: 'COMPORTA TÉRMICA',
              labelEn: 'THERMAL LOCK',
            },
          ],
          nodes: [
            { id: 'l_sw', kind: 'gate_switch', unlocksGateId: 'lava_gate_c', x: 64, y: 26, color: '#f97316', active: false, cooldown: 0, pulse: 0 },
            { id: 'l_gen_1', kind: 'generator_core', x: 64, y: 78, color: '#ef4444', active: false, cooldown: 0, pulse: 0 },
            { id: 'l_gen_2', kind: 'generator_core', x: 105, y: 52, color: '#fb923c', active: false, cooldown: 0, pulse: 0 },
            { id: 'l_gen_3', kind: 'generator_core', x: 114, y: 24, color: '#ef4444', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        relayRooms: [
          { minX: 96, maxX: 110, minY: 46, maxY: 58, doorX: 96, doorMinY: 51, doorMaxY: 53 },
        ],
        secret: {
          id: 'secret_lava',
          titlePt: 'FORJA DE OBSIDIANA SECRETA',
          titleEn: 'SECRET OBSIDIAN FORGE',
          centerX: 28,
          centerY: 16,
          hintColor: '#fb923c',
          rewards: [
            { dx: -1, dy: 0, item: 'pierce_bomb' },
            { dx: 0, dy: 0, item: 'full_fire' },
            { dx: 1, dy: 0, item: 'heart' },
          ],
        },
      };

    case 'haunted_graveyard':
      return {
        puzzle: {
          kind: 'sequence_switches',
          titlePt: 'RITUAL DAS 3 LÁPIDES',
          titleEn: 'THREE TOMBS RITUAL',
          hintPt: 'Acenda os 3 braseiros espectrais na ordem I → II → III para romper o selo!',
          hintEn: 'Light the 3 spectral braziers in order I → II → III to shatter the seal!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [],
          nodes: [
            { id: 'g_1', kind: 'sequence_pad', order: 1, x: 58, y: 78, color: '#a855f7', active: false, cooldown: 0, pulse: 0 },
            { id: 'g_2', kind: 'sequence_pad', order: 2, x: 84, y: 22, color: '#e879f9', active: false, cooldown: 0, pulse: 0 },
            { id: 'g_3', kind: 'sequence_pad', order: 3, x: 112, y: 68, color: '#22d3ee', active: false, cooldown: 0, pulse: 0 },
          ],
        },
        secret: {
          id: 'secret_grave',
          titlePt: 'CRIPTA DOURADA ESQUECIDA',
          titleEn: 'FORGOTTEN GOLDEN CRYPT',
          centerX: 174,
          centerY: 88,
          hintColor: '#e879f9',
          rewards: [
            { dx: -1, dy: 0, item: 'vest' },
            { dx: 0, dy: 0, item: 'egg' },
            { dx: 1, dy: 0, item: 'heart' },
          ],
        },
      };

    case 'cyberpunk':
      return {
        puzzle: {
          kind: 'toggle_lights',
          titlePt: 'MATRIZ FIREWALL NEON',
          titleEn: 'NEON FIREWALL MATRIX',
          hintPt: 'Ligue todos os 5 NÓS ao mesmo tempo! Cada nó inverte os vizinhos conectados.',
          hintEn: 'Light all 5 NODES together! Each node flips its linked neighbors.',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [],
          // Verified GF(2) solvable in 3 moves: step on S, W, E -> center flips 3x (true), all outers true.
          nodes: [
            { id: 'cy_c', kind: 'light_node', x: 84, y: 52, color: '#06b6d4', active: false, links: ['cy_n', 'cy_s', 'cy_e', 'cy_w'], cooldown: 0, pulse: 0 },
            { id: 'cy_n', kind: 'light_node', x: 84, y: 40, color: '#06b6d4', active: true, links: ['cy_c'], cooldown: 0, pulse: 0 },
            { id: 'cy_s', kind: 'light_node', x: 84, y: 64, color: '#06b6d4', active: false, links: ['cy_c'], cooldown: 0, pulse: 0 },
            { id: 'cy_w', kind: 'light_node', x: 72, y: 52, color: '#ec4899', active: false, links: ['cy_c'], cooldown: 0, pulse: 0 },
            { id: 'cy_e', kind: 'light_node', x: 96, y: 52, color: '#ec4899', active: false, links: ['cy_c'], cooldown: 0, pulse: 0 },
          ],
        },
        secret: {
          id: 'secret_cyber',
          titlePt: 'SERVIDOR CLANDESTINO VIP',
          titleEn: 'SECRET BACKDOOR SERVER',
          centerX: 174,
          centerY: 16,
          hintColor: '#22d3ee',
          rewards: [
            { dx: -1, dy: 0, item: 'remote_bomb' },
            { dx: 0, dy: 0, item: 'full_fire' },
            { dx: 1, dy: 0, item: 'speed_up' },
          ],
        },
      };

    case 'space_station':
    default:
      return {
        puzzle: {
          kind: 'toggle_lights',
          titlePt: 'NÚCLEO IMPERIAL DE 5 NÓS',
          titleEn: '5-NODE IMPERIAL CORE',
          hintPt: 'Abra a ala leste no interruptor dourado e ilumine os 5 Nós do Núcleo!',
          hintEn: 'Unlock the east wing with the gold switch and ignite all 5 Core Nodes!',
          solved: false,
          sequenceStep: 1,
          matchedSymbols: [],
          selectedSymbolNodeId: null,
          conduitTarget: { ...ARENA_GATE_CENTER },
          subGates: [
            {
              id: 'sp_gate_e',
              x: 96,
              y: 52,
              width: 1,
              height: 3,
              color: '#facc15',
              isOpen: false,
              labelPt: 'COMPORTA IMPERIAL',
              labelEn: 'IMPERIAL LOCK',
            },
          ],
          // Verified solvable: flip sp_sw -> open sp_e; then flip sp_n (N,C), sp_e (E,C), wait:
          // Give clean symmetric links: center toggles N,S,W,E; each outer toggles itself+center.
          // Start [center=true, N=false, S=false, W=false, E=false] -> hit Center -> [0,1,1,1,1] ... wait:
          // Actually hitting N(1,0,0,0,1), S, W, E from [1,0,0,0,0] toggles Center 4 times (even!) -> [1,1,1,1,1]! Totally logical & fun!
          nodes: [
            { id: 'sp_sw', kind: 'gate_switch', unlocksGateId: 'sp_gate_e', x: 52, y: 24, color: '#facc15', active: false, cooldown: 0, pulse: 0 },
            { id: 'sp_c', kind: 'light_node', x: 84, y: 52, color: '#facc15', active: true, links: ['sp_n', 'sp_s', 'sp_w', 'sp_e'], cooldown: 0, pulse: 0 },
            { id: 'sp_n', kind: 'light_node', x: 84, y: 40, color: '#38bdf8', active: false, links: ['sp_c'], cooldown: 0, pulse: 0 },
            { id: 'sp_s', kind: 'light_node', x: 84, y: 64, color: '#38bdf8', active: false, links: ['sp_c'], cooldown: 0, pulse: 0 },
            { id: 'sp_w', kind: 'light_node', x: 72, y: 52, color: '#ef4444', active: false, links: ['sp_c'], cooldown: 0, pulse: 0 },
            { id: 'sp_e', kind: 'light_node', x: 104, y: 52, color: '#ef4444', active: false, links: ['sp_c'], cooldown: 0, pulse: 0 },
          ],
        },
        relayRooms: [
          { minX: 96, maxX: 112, minY: 46, maxY: 58, doorX: 96, doorMinY: 51, doorMaxY: 53 },
        ],
        secret: {
          id: 'secret_space',
          titlePt: 'CÂMARA REAL DE DRONEX',
          titleEn: 'DRONEX ROYAL VAULT',
          centerX: 30,
          centerY: 88,
          hintColor: '#facc15',
          rewards: [
            { dx: -1, dy: 0, item: 'heart' },
            { dx: 0, dy: 0, item: 'full_fire' },
            { dx: 1, dy: 0, item: 'vest' },
          ],
        },
      };
  }
}

export function isStoryPuzzleGateBlocked(
  state: GameState,
  gx: number,
  gy: number
): boolean {
  const puzzle = state.story?.puzzle;
  if (!puzzle) return false;

  // Sub-gates inside puzzle bays
  for (let i = 0; i < puzzle.subGates.length; i++) {
    const gate = puzzle.subGates[i];
    if (gate.isOpen) continue;
    const halfH = Math.floor(gate.height / 2);
    if (gx === gate.x && gy >= gate.y - halfH && gy <= gate.y + halfH) {
      return true;
    }
  }
  return false;
}

export function isArenaEntrySealedByPuzzle(state: GameState): boolean {
  const story = state.story;
  if (!story || story.isShipInterior || story.sectorCleared) return false;
  if (!story.puzzle) return false;
  return !story.puzzle.solved;
}

function solveSectorPuzzle(state: GameState): void {
  const story = state.story;
  const puzzle = story?.puzzle;
  if (!story || !puzzle || puzzle.solved) return;
  puzzle.solved = true;
  gameAudioEvents.playVictoryFanfare();
  pushStoryAlert(
    story,
    `puzzle_solved_${story.sectorId}`,
    'SELO DA ARENA DESBLOQUEADO!',
    'ARENA SEAL UNLOCKED!',
    `${puzzle.titlePt} resolvido! Avance para a Arena de Batalha a leste!`,
    `${puzzle.titleEn} solved! Advance to the Battle Arena in the east!`,
    'victory',
    5.5
  );
}

function activatePuzzleNode(state: GameState, node: StoryPuzzleNode): void {
  const story = state.story;
  const puzzle = story?.puzzle;
  if (!story || !puzzle) return;

  node.cooldown = 0.85;
  node.pulse = 1.0;

  if (node.kind === 'gate_switch') {
    if (node.active) return;
    node.active = true;
    if (node.unlocksGateId) {
      const gate = puzzle.subGates.find((g) => g.id === node.unlocksGateId);
      if (gate && !gate.isOpen) {
        gate.isOpen = true;
        gameAudioEvents.playClampGrab();
        pushStoryAlert(
          story,
          `subgate_${gate.id}`,
          `${gate.labelPt} ABERTA!`,
          `${gate.labelEn} UNLOCKED!`,
          'A barreira de energia cedeu. Avance para o interior!',
          'The energy barrier dropped. Advance inside!',
          'info',
          3.2
        );
      }
    }
    return;
  }

  if (puzzle.solved) return;

  if (node.kind === 'sequence_pad') {
    const seqNodes = puzzle.nodes.filter((n) => n.kind === 'sequence_pad');
    if (node.active) return;
    if (node.order === puzzle.sequenceStep) {
      node.active = true;
      puzzle.sequenceStep += 1;
      gameAudioEvents.playItemPickup();
      if (puzzle.sequenceStep > seqNodes.length) {
        solveSectorPuzzle(state);
      } else {
        pushStoryAlert(
          story,
          `seq_ok_${node.id}`,
          `TOTEM ${node.order}/${seqNodes.length} ATIVADO!`,
          `TOTEM ${node.order}/${seqNodes.length} ACTIVATED!`,
          `Próximo objetivo: Selo ${puzzle.sequenceStep}.`,
          `Next target: Seal ${puzzle.sequenceStep}.`,
          'info',
          2.6
        );
      }
    } else {
      // Wrong order -> reset sequence cleanly
      for (const sn of seqNodes) {
        sn.active = false;
        sn.pulse = 0.65;
        sn.cooldown = 0.6;
      }
      puzzle.sequenceStep = 1;
      gameAudioEvents.playMountHit();
      pushStoryAlert(
        story,
        `seq_reset_${Math.floor((state.simTime ?? 0) * 10)}`,
        'ORDEM INCORRETA!',
        'WRONG ORDER!',
        'Os totens reiniciaram. Comece novamente pelo Selo I!',
        'The totems reset. Start again from Seal I!',
        'warning',
        3.0
      );
    }
    return;
  }

  if (node.kind === 'symbol_pad') {
    if (node.active) return;
    const sym = node.symbol || '';
    if (puzzle.matchedSymbols.includes(sym)) return;

    if (!puzzle.selectedSymbolNodeId) {
      node.active = true;
      puzzle.selectedSymbolNodeId = node.id;
      gameAudioEvents.playMenuSelect();
      return;
    }

    const prev = puzzle.nodes.find((n) => n.id === puzzle.selectedSymbolNodeId);
    if (!prev || prev.id === node.id) return;

    if (prev.symbol === sym) {
      node.active = true;
      prev.active = true;
      puzzle.matchedSymbols.push(sym);
      puzzle.selectedSymbolNodeId = null;
      gameAudioEvents.playItemPickup();

      const uniqueSymbols = new Set(
        puzzle.nodes.filter((n) => n.kind === 'symbol_pad').map((n) => n.symbol || '')
      );
      if (puzzle.matchedSymbols.length >= uniqueSymbols.size) {
        solveSectorPuzzle(state);
      } else {
        pushStoryAlert(
          story,
          `sym_pair_${sym}`,
          'PAR SINCRONIZADO!',
          'PAIR MATCHED!',
          'Resta encontrar o outro par de selos!',
          'Find the remaining symbol pair!',
          'info',
          2.8
        );
      }
    } else {
      prev.active = false;
      prev.cooldown = 0.65;
      prev.pulse = 0.6;
      node.active = false;
      node.cooldown = 0.65;
      puzzle.selectedSymbolNodeId = null;
      gameAudioEvents.playMountHit();
      pushStoryAlert(
        story,
        `sym_mismatch_${Math.floor((state.simTime ?? 0) * 10)}`,
        'SELOS DIFERENTES!',
        'MISMATCHED SEALS!',
        'Combine dois selos da mesma cor!',
        'Match two seals of the same color!',
        'warning',
        2.8
      );
    }
    return;
  }

  if (node.kind === 'generator_core') {
    if (node.active) return;
    node.active = true;
    gameAudioEvents.playExplosion();
    gameAudioEvents.playItemPickup();
    const gens = puzzle.nodes.filter((n) => n.kind === 'generator_core');
    const done = gens.filter((g) => g.active).length;
    if (done >= gens.length) {
      solveSectorPuzzle(state);
    } else {
      pushStoryAlert(
        story,
        `gen_ok_${node.id}`,
        `NÚCLEO ATIVADO (${done}/${gens.length})!`,
        `CORE CHARGED (${done}/${gens.length})!`,
        'Continue energizando os demais reatores pelo mapa.',
        'Keep charging the remaining cores across the map.',
        'info',
        2.8
      );
    }
    return;
  }

  if (node.kind === 'light_node') {
    node.active = !node.active;
    if (node.links) {
      for (const linkId of node.links) {
        const linked = puzzle.nodes.find((n) => n.id === linkId);
        if (linked) {
          linked.active = !linked.active;
          linked.pulse = 0.85;
        }
      }
    }
    gameAudioEvents.playMenuSelect();
    const lights = puzzle.nodes.filter((n) => n.kind === 'light_node');
    if (lights.length > 0 && lights.every((l) => l.active)) {
      solveSectorPuzzle(state);
    }
  }
}

/**
 * Steps all Story Mode puzzles (foot-step triggers, bomb-blast triggers) and Secret Vault discoveries.
 */
export function updateStoryPuzzlesAndSecrets(state: GameState, deltaTime: number): void {
  const story = state.story;
  if (!story || story.isShipInterior) return;

  const aliveHumans = state.players.filter(
    (p) => !p.isAi && p.isAlive && !story.boardedPlayerIds.includes(p.id)
  );

  // 1. Secret Vault Discovery Check (triggers cleanly upon stepping through the real entrance into the chamber)
  for (let i = 0; i < story.secrets.length; i++) {
    const sec = story.secrets[i];
    if (sec.discovered) continue;
    for (let h = 0; h < aliveHumans.length; h++) {
      const p = aliveHumans[h];
      const inBounds =
        p.x >= sec.minX + 0.6 &&
        p.x <= sec.maxX - 0.6 &&
        p.y >= sec.minY + 0.6 &&
        p.y <= sec.maxY - 0.6;
      const dx = p.x - sec.centerX;
      const dy = p.y - sec.centerY;
      if (inBounds || dx * dx + dy * dy <= sec.radius * sec.radius) {
        sec.discovered = true;
        story.secretsFound += 1;
        gameAudioEvents.playVictoryFanfare();
        pushStoryAlert(
          story,
          `secret_${sec.id}`,
          `SEGREDO DESCOBERTO: ${sec.titlePt}!`,
          `SECRET FOUND: ${sec.titleEn}!`,
          'Itens raros revelados nesta câmara oculta!',
          'Rare upgrades uncovered inside this hidden vault!',
          'victory',
          4.8
        );
        break;
      }
    }
  }

  const puzzle = story.puzzle;
  if (!puzzle) return;

  // 2. Step cooldowns & pulse visuals, then test player foot triggers and bomb flame hits
  for (let i = 0; i < puzzle.nodes.length; i++) {
    const node = puzzle.nodes[i];
    if (node.cooldown > 0) node.cooldown = Math.max(0, node.cooldown - deltaTime);
    if (node.pulse > 0) node.pulse = Math.max(0, node.pulse - deltaTime * 2.2);
    if (node.cooldown > 0) continue;

    // Bomb flame trigger (works on ALL node types, and is the required trigger for generator_core!)
    let triggered = false;
    for (let f = 0; f < state.flames.length; f++) {
      const fl = state.flames[f];
      if (Math.abs(fl.x - node.x) <= 0.6 && Math.abs(fl.y - node.y) <= 0.6) {
        activatePuzzleNode(state, node);
        triggered = true;
        break;
      }
    }
    if (triggered) continue;

    // Footstep trigger (for floor pads, switches, symbols, and light nodes — NOT generator_core!)
    if (node.kind === 'generator_core') continue;
    for (let h = 0; h < aliveHumans.length; h++) {
      const p = aliveHumans[h];
      const dx = p.x - node.x;
      const dy = p.y - node.y;
      if (dx * dx + dy * dy <= 0.72 * 0.72) {
        activatePuzzleNode(state, node);
        break;
      }
    }
  }
}

export function getSecretRoomLayout(
  centerX: number,
  centerY: number,
  cols = 185,
  rows = 105
): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  openSide: 'north' | 'south' | 'west' | 'east';
  doorX: number;
  doorY: number;
} {
  const minX = Math.max(2, centerX - 4);
  const maxX = Math.min(cols - 3, centerX + 4);
  const minY = Math.max(2, centerY - 3);
  const maxY = Math.min(rows - 3, centerY + 3);
  const openSide: 'west' | 'north' | 'south' =
    centerX > cols / 2 ? 'west' : centerY < rows / 2 ? 'south' : 'north';
  const doorX = openSide === 'west' ? minX : centerX;
  const doorY = openSide === 'north' ? minY : openSide === 'south' ? maxY : centerY;
  return { minX, maxX, minY, maxY, openSide, doorX, doorY };
}

export function stampPuzzleSecretRewards(
  grid: GameState['grid'],
  stateRef: GameState,
  bp: StorySectorPuzzleBlueprint
): void {
  const { centerX, centerY, rewards } = bp.secret;
  for (const r of rewards) {
    const rx = centerX + r.dx;
    const ry = centerY + r.dy;
    const cell = grid[ry]?.[rx];
    if (cell && cell.type === 'empty') {
      setGridCellItem(stateRef, rx, ry, r.item);
    }
  }
}
