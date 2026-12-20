import {
  GRID_COLS,
  GRID_ROWS,
  BASE_SPEED,
  getSpawnPositions,
  CHARACTERS,
} from '../constants';
import {
  GridCell,
  PlayerStats,
  PowerUpType,
  ArenaTheme,
  InputDevice,
  DEFAULT_CUSTOM_ITEMS,
} from '../types';

/**
 * Generate battle grid supporting:
 * - Scalable arena sizes: 15x15, 17x17, 19x19, 21x21
 * - Arena modes: 'standard' (with soft blocks) or 'clean' (Arena Limpa: zero soft blocks, only borders & pillars)
 * - Custom items pool configuration (max 45 items total)
 * - Safe 3x3 center maneuver pocket preventing instant trap/death for center combatant
 */
export function initializeGrid(
  theme: ArenaTheme,
  eggSpawnRate: 'rare' | 'normal' | 'abundant' = 'normal',
  arenaSize: 15 | 17 | 19 | 21 = 17,
  arenaMode: 'standard' | 'clean' = 'standard',
  customItems?: Record<PowerUpType, number>
): GridCell[][] {
  const cols = arenaSize;
  const rows = arenaSize;
  const grid: GridCell[][] = [];
  const centerX = Math.floor(cols / 2);
  const centerY = Math.floor(rows / 2);

  const softBlockCells: GridCell[] = [];
  const emptyFloorCells: GridCell[] = [];

  for (let y = 0; y < rows; y++) {
    const row: GridCell[] = [];
    for (let x = 0; x < cols; x++) {
      // 1. Perimeter boundary walls are hard indestructible blocks
      if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) {
        row.push({ x, y, type: 'hard_block', item: null });
        continue;
      }

      // 2. Center 6-player separation:
      // P5 sits at (centerX - 3, centerY) and P6 at (centerX + 3, centerY),
      // divided by center blocks along x = centerX and guaranteed safe L-shaped pockets on each side.
      if (x === centerX && Math.abs(y - centerY) <= 1) {
        if (y === centerY || arenaMode === 'clean') {
          row.push({ x, y, type: 'hard_block', item: null });
        } else {
          const cell: GridCell = { x, y, type: 'soft_block', item: null };
          softBlockCells.push(cell);
          row.push(cell);
        }
        continue;
      }

      const isP5Pocket =
        Math.abs(x - (centerX - 3)) <= 1 &&
        Math.abs(y - centerY) <= 1 &&
        !(x % 2 === 0 && y % 2 === 0);
      const isP6Pocket =
        Math.abs(x - (centerX + 3)) <= 1 &&
        Math.abs(y - centerY) <= 1 &&
        !(x % 2 === 0 && y % 2 === 0);

      if (isP5Pocket || isP6Pocket) {
        row.push({ x, y, type: 'empty', item: null });
        continue;
      }

      // 3. Clear 4 corner spawn zones (Top-Left, Top-Right, Bottom-Left, Bottom-Right)
      const isTopLeftSpawn = x <= 2 && y <= 2 && x + y <= 3;
      const isTopRightSpawn = x >= cols - 3 && y <= 2 && cols - 1 - x + y <= 3;
      const isBottomLeftSpawn = x <= 2 && y >= rows - 3 && x + (rows - 1 - y) <= 3;
      const isBottomRightSpawn =
        x >= cols - 3 &&
        y >= rows - 3 &&
        cols - 1 - x + (rows - 1 - y) <= 3;

      if (isTopLeftSpawn || isTopRightSpawn || isBottomLeftSpawn || isBottomRightSpawn) {
        row.push({ x, y, type: 'empty', item: null });
        continue;
      }

      // 4. Fixed pillars on every even column and row (except center divider handled above)
      if (x % 2 === 0 && y % 2 === 0) {
        row.push({ x, y, type: 'hard_block', item: null });
        continue;
      }

      // 5. Factory arena conveyor belts (placed clear of P5/P6 center spawns)
      if (theme === 'factory') {
        const midX = Math.floor(cols / 2);
        const midY = Math.floor(rows / 2);
        if (x === midX - 1 && y === midY) {
          row.push({ x, y, type: 'conveyor_right', item: null });
          continue;
        }
        if (x === midX + 1 && y === midY) {
          row.push({ x, y, type: 'conveyor_left', item: null });
          continue;
        }
        if (x === midX && y === midY - 3) {
          row.push({ x, y, type: 'conveyor_down', item: null });
          continue;
        }
        if (x === midX && y === midY + 3) {
          row.push({ x, y, type: 'conveyor_up', item: null });
          continue;
        }
      }

      // 6. Arena Mode check
      if (arenaMode === 'clean') {
        const cell: GridCell = { x, y, type: 'empty', item: null };
        emptyFloorCells.push(cell);
        row.push(cell);
      } else {
        if (Math.random() < 0.65) {
          const cell: GridCell = { x, y, type: 'soft_block', item: null };
          softBlockCells.push(cell);
          row.push(cell);
        } else {
          const cell: GridCell = { x, y, type: 'empty', item: null };
          emptyFloorCells.push(cell);
          row.push(cell);
        }
      }
    }
    grid.push(row);
  }

  // 7. Distribute items according to customItems configuration
  const itemsPool: PowerUpType[] = [];
  const effectiveCustomItems = { ...(customItems || DEFAULT_CUSTOM_ITEMS) };

  let minEggs = 4;
  if (eggSpawnRate === 'rare') minEggs = 2;
  else if (eggSpawnRate === 'normal') minEggs = 4;
  else if (eggSpawnRate === 'abundant') minEggs = 7;
  effectiveCustomItems.egg = Math.max(minEggs, effectiveCustomItems.egg || 0);

  const eggCount = Math.max(0, Math.min(45, Number(effectiveCustomItems.egg) || 0));
  for (let i = 0; i < eggCount && itemsPool.length < 45; i++) {
    itemsPool.push('egg');
  }

  for (const [key, qty] of Object.entries(effectiveCustomItems)) {
    if (key === 'egg') continue;
    const pType = key as PowerUpType;
    const count = Math.max(0, Math.min(45, Number(qty) || 0));
    for (let i = 0; i < count; i++) {
      if (itemsPool.length >= 45) break;
      itemsPool.push(pType);
    }
    if (itemsPool.length >= 45) break;
  }

  // Shuffle items pool (Fisher-Yates)
  for (let i = itemsPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [itemsPool[i], itemsPool[j]] = [itemsPool[j], itemsPool[i]];
  }

  if (arenaMode === 'clean') {
    const availableCells = [...emptyFloorCells];
    for (let i = availableCells.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [availableCells[i], availableCells[j]] = [availableCells[j], availableCells[i]];
    }

    for (let i = 0; i < itemsPool.length && i < availableCells.length; i++) {
      availableCells[i].item = itemsPool[i];
    }
  } else {
    const availableBlocks = [...softBlockCells];
    for (let i = availableBlocks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [availableBlocks[i], availableBlocks[j]] = [availableBlocks[j], availableBlocks[i]];
    }

    for (let i = 0; i < itemsPool.length && i < availableBlocks.length; i++) {
      availableBlocks[i].item = itemsPool[i];
    }
  }

  return grid;
}

/**
 * Initialize players in the classic tactical arena layout:
 * 4 corners + exact center, scaled to any arena size (15, 17, 19, 21)
 */
export function initializePlayers(
  playerConfigs: Array<{
    id: number;
    character: keyof typeof CHARACTERS;
    isAi: boolean;
    aiDifficulty: 'easy' | 'medium' | 'hard';
    inputDevice?: InputDevice;
  }>,
  cols = GRID_COLS,
  rows = GRID_ROWS
): PlayerStats[] {
  const spawns = getSpawnPositions(cols, rows);
  return playerConfigs.map((cfg, idx) => {
    const spawn = spawns[idx % spawns.length];
    const charDef = CHARACTERS[cfg.character];

    return {
      id: cfg.id,
      character: cfg.character,
      name: cfg.isAi ? `CPU ${cfg.id} (${charDef.name.split(' ')[0]})` : `P${cfg.id} (Player)`,
      isAi: cfg.isAi,
      aiDifficulty: cfg.aiDifficulty,
      inputDevice: cfg.inputDevice || (cfg.isAi ? 'cpu' : idx === 0 ? 'keyboard_1' : 'cpu'),
      color: charDef.bodyColor,
      accentColor: charDef.suitColor,
      x: spawn.x,
      y: spawn.y,
      direction: spawn.dir,
      spawnX: spawn.x,
      spawnY: spawn.y,
      spawnDir: spawn.dir,
      isMoving: false,
      maxBombs: 1,
      activeBombs: 0,
      fireRadius: 1,
      speed: BASE_SPEED,
      hasKick: false,
      hasThrow: false,
      hasPunch: false,
      hasHeart: false,
      hasRemote: false,
      hasPierce: false,
      hasRubber: false,
      heldBomb: null,
      heldPlayerId: null,
      isHeldByGlove: null,
      isHoldingBombButton: false,
      stunTimer: 0,
      heartSaved: false,
      heartEffectTimer: 0,
      curseEffect: 'none',
      curseTimer: 0,
      diarrheaTimer: 0,
      curseTransferCooldown: 0,
      mount: null,
      mountCooldown: 0,
      mountMaxCooldown: 30,
      isElevatedOnBlock: false,
      isInvulnerable: false,
      invulnerableTimer: 0,
      isAlive: true,
      deathTimer: 0,
      wins: 0,
      abilityCooldown: 0,
      punchAnimationTimer: 0,
      punchedFlight: null,

      // Exclusive combat ability cooldowns
      specialCooldown:
        cfg.character === 'hopper'
          ? 40.0
          : cfg.character === 'clamp'
          ? (cfg.isAi ? 20.0 : 0.0)
          : cfg.character === 'vektor' || cfg.character === 'nova' || cfg.character === 'echo'
          ? 120.0
          : 60.0,
      specialMaxCooldown:
        cfg.character === 'hopper'
          ? 40.0
          : cfg.character === 'clamp'
          ? (cfg.isAi ? 20.0 : 0.0)
          : cfg.character === 'vektor' || cfg.character === 'nova' || cfg.character === 'echo'
          ? 120.0
          : 60.0,
      specialActiveTimer: 0,
      specialPrepared: false,
      specialAbilityName: charDef.abilityNamePt,
      hasTurboSpeed: false,
      isShieldedByAegis: false,
      echoCadenceActive: false,
      lastBombPlacedTime: 0,
      novaBuffActive: false,
      botBurstFirstBombId: null,
      botBombCooldown: 5.0 + Math.random() * 2.5,
    };
  });
}

const spiralOrderCache = new Map<string, Array<{ x: number; y: number }>>();

export function getSpiralOrder(cols: number = GRID_COLS, rows: number = GRID_ROWS): Array<{ x: number; y: number }> {
  const cacheKey = `${cols}_${rows}`;
  const cached = spiralOrderCache.get(cacheKey);
  if (cached) return cached;

  const list: Array<{ x: number; y: number }> = [];
  let top = 1;
  let bottom = rows - 2;
  let left = 1;
  let right = cols - 2;

  while (top <= bottom && left <= right) {
    for (let x = left; x <= right; x++) list.push({ x, y: top });
    top++;
    for (let y = top; y <= bottom; y++) list.push({ x: right, y });
    right--;
    if (top <= bottom) {
      for (let x = right; x >= left; x--) list.push({ x, y: bottom });
      bottom--;
    }
    if (left <= right) {
      for (let y = bottom; y >= top; y--) list.push({ x: left, y });
      left++;
    }
  }

  spiralOrderCache.set(cacheKey, list);
  return list;
}

/**
 * Generates a bright, open 15x15 Test Room grid with sparse pillars and
 * a dedicated right-hand cluster of soft blocks for testing mounts, items, and abilities.
 */
export function initializeTestRoomGrid(): GridCell[][] {
  const cols = 15;
  const rows = 15;
  const grid: GridCell[][] = [];

  for (let y = 0; y < rows; y++) {
    const row: GridCell[] = [];
    for (let x = 0; x < cols; x++) {
      if (x === 0 || x === cols - 1 || y === 0 || y === rows - 1) {
        row.push({ x, y, type: 'hard_block', item: null });
        continue;
      }

      // Sparse indestructible test pillars for bounce, jump, and cover checks
      if ((x === 4 || x === 8) && (y === 3 || y === 11)) {
        row.push({ x, y, type: 'hard_block', item: null });
        continue;
      }

      // Soft block target column & secondary cluster on the right side
      const isSoftTargetCol = x === 10 && y >= 3 && y <= 11;
      const isSoftCluster = x === 12 && (y === 4 || y === 5 || y === 7 || y === 9 || y === 10);
      if (isSoftTargetCol || isSoftCluster) {
        row.push({ x, y, type: 'soft_block', item: null });
        continue;
      }

      row.push({ x, y, type: 'empty', item: null });
    }
    grid.push(row);
  }

  return grid;
}

