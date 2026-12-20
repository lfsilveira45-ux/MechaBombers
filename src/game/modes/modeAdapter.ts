import { botBrain } from '../ai';
import {
  deathmatchBotBrain,
  handleDeathmatchBombButtonAction,
  handleDeathmatchGloveButtonAction,
  moveDeathmatchPlayer,
  triggerDeathmatchMountAbility,
  triggerDeathmatchPlayerAction,
  triggerDeathmatchPunchAction,
  triggerDeathmatchSpecialAbility,
  updateDeathmatchGame,
} from '../deathmatch';
import {
  GameState,
  handleBombButtonAction,
  handleGloveButtonAction,
  movePlayer,
  triggerMountAbility,
  triggerPlayerAction,
  triggerPunchAction,
  triggerSpecialAbility,
  updateGame,
} from '../logic';
import { storyBotBrain } from '../story/storyAi';
import { updateStoryGame } from '../story/storyEngine';
import { Direction, GameScreen, PlayerStats } from '../types';

export interface MatchModeAdapter {
  readonly mode: 'classic' | 'deathmatch' | 'story';
  movePlayer(
    state: GameState,
    player: PlayerStats,
    direction: Direction,
    deltaTime: number,
    speedScale?: number,
    analogX?: number,
    analogY?: number
  ): void;
  handleBombButton(state: GameState, playerId: number, pressedOrHeld: boolean): void;
  handleGloveButton(state: GameState, playerId: number, pressed: boolean, held: boolean): void;
  triggerPunch(state: GameState, playerId: number): boolean;
  triggerAction(state: GameState, playerId: number): boolean;
  triggerSpecial(state: GameState, playerId: number): boolean;
  triggerMount(state: GameState, playerId: number): boolean;
  updateAi(state: GameState, dt: number): void;
  updateSimulation(state: GameState, dt: number): void;
  getVictoryTargetScreen(state: GameState, roundsToWin: number): GameScreen | null;
}

const classicAdapter: MatchModeAdapter = {
  mode: 'classic',
  movePlayer,
  handleBombButton: handleBombButtonAction,
  handleGloveButton: handleGloveButtonAction,
  triggerPunch: triggerPunchAction,
  triggerAction: triggerPlayerAction,
  triggerSpecial: triggerSpecialAbility,
  triggerMount: triggerMountAbility,
  updateAi: (state, dt) => botBrain.update(state, dt),
  updateSimulation: updateGame,
  getVictoryTargetScreen: (state, roundsToWin) => {
    if (state.roundStateTimer > 0.05) return null;
    if (state.roundState === 'match_over') return 'battle_champion';
    for (let i = 0; i < state.players.length; i++) {
      if (state.players[i].wins >= roundsToWin) {
        return 'battle_champion';
      }
    }
    return 'round_victory';
  },
};

const deathmatchAdapter: MatchModeAdapter = {
  mode: 'deathmatch',
  movePlayer: moveDeathmatchPlayer,
  handleBombButton: handleDeathmatchBombButtonAction,
  handleGloveButton: handleDeathmatchGloveButtonAction,
  triggerPunch: triggerDeathmatchPunchAction,
  triggerAction: triggerDeathmatchPlayerAction,
  triggerSpecial: triggerDeathmatchSpecialAbility,
  triggerMount: triggerDeathmatchMountAbility,
  updateAi: (state, dt) => deathmatchBotBrain.update(state, dt),
  updateSimulation: updateDeathmatchGame,
  getVictoryTargetScreen: (state) => {
    if (state.roundState === 'match_over' && state.roundStateTimer <= 0.05) {
      return 'deathmatch_victory';
    }
    return null;
  },
};

const storyAdapter: MatchModeAdapter = {
  mode: 'story',
  movePlayer,
  handleBombButton: handleBombButtonAction,
  handleGloveButton: handleGloveButtonAction,
  triggerPunch: triggerPunchAction,
  triggerAction: triggerPlayerAction,
  triggerSpecial: triggerSpecialAbility,
  triggerMount: triggerMountAbility,
  updateAi: (state, dt) => storyBotBrain.update(state, dt),
  updateSimulation: updateStoryGame,
  getVictoryTargetScreen: () => null,
};

export function getMatchModeAdapter(state: GameState | null | undefined): MatchModeAdapter {
  if (state?.story) return storyAdapter;
  if (state?.deathmatch) return deathmatchAdapter;
  return classicAdapter;
}
