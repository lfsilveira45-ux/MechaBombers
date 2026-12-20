/**
 * MechaBombers - 3D HD Core Game Logic & Grid Simulation Facade
 * Re-exports decoupled engine modules so all external callers continue seamlessly.
 */
export type { GameState } from './engine/types';
export { getCols, getRows, setGridCellItem, rebuildItemRegistry } from './engine/types';
export { initializeGrid, initializeTestRoomGrid, initializePlayers, getSpiralOrder } from './engine/gridGenerator';
export {
  tryPlaceBomb,
  handleBombButtonAction,
  handleGloveButtonAction,
  throwHeldBomb,
  punchForward,
  detonateBomb,
  resolveBombLandingTile,
} from './engine/bombSystem';
export { movePlayer, collectItem, scatterLostItems, checkCurseTransfers, dismountPlayer, killPlayer } from './engine/movementSystem';
export { triggerPlayerAction, triggerPunchAction, triggerSpecialAbility, triggerMountAbility, hurlClampTarget } from './engine/abilitySystem';
export { updateGame } from './engine/simulationLoop';
