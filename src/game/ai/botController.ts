import {
  GameState,
  movePlayer,
  triggerSpecialAbility,
  throwHeldBomb,
  punchForward,
} from '../logic';
import { GRID_COLS, GRID_ROWS } from '../constants';
import { SAFE_TIME, BotPlan, GRID_STRIDE } from './types';
import { HazardMapSystem } from './hazardMap';
import { BotPathfinder } from './pathfinder';
import { BotTacticalBrain } from './tacticalBrain';

export class BotController {
  private botPlans: Record<number, BotPlan> = {};
  private hazardMap = new HazardMapSystem();
  private pathfinder = new BotPathfinder();
  private tacticalBrain = new BotTacticalBrain();
  private activeClaimState: GameState | null = null;
  private activeClaimBotId = 0;
  private frameTick = 0;
  private readonly claimPenaltyBound = (claimKey: number, penaltyAmount: number): number =>
    this.countClaimPenalty(this.activeClaimState!, this.activeClaimBotId, claimKey, penaltyAmount);

  public reset() {
    this.botPlans = {};
    this.activeClaimState = null;
    this.frameTick = 0;
    this.hazardMap.reset();
    this.pathfinder.reset();
  }

  private initializePlan(): BotPlan {
    return {
      mode: 'wandering',
      pathQueue: [],
      safeTile: null,
      waitingForDetonation: false,
      waitTimer: 0,
      thinkCooldown: 0,
      stationaryTimer: 0,
      stuckTimer: 0,
      claimedTargetKey: 0,
      decisionJitter: Math.random() * 0.15,
      personalitySeed: Math.random(),
      mountActionCooldown: 0,
      lastMoveDir: 'none',
      dirCommitTimer: 0,
      blockedTileTimer: 0,
    };
  }

  private countClaimPenalty(state: GameState, botId: number, claimKey: number, penaltyAmount: number): number {
    let penalty = 0;
    for (let i = 0; i < state.players.length; i++) {
      const other = state.players[i];
      if (other.id !== botId && other.isAlive) {
        const otherPlan = this.botPlans[other.id];
        if (otherPlan && otherPlan.claimedTargetKey === claimKey) {
          penalty += penaltyAmount;
        }
      }
    }
    return penalty;
  }

  public update(state: GameState, deltaTime: number) {
    if (state.roundState !== 'active') {
      for (let i = 0; i < state.players.length; i++) {
        const bot = state.players[i];
        if (bot.isAi) bot.isMoving = false;
      }
      return;
    }

    this.frameTick++;
    const cols = state.grid[0]?.length || GRID_COLS;
    const rows = state.grid.length || GRID_ROWS;

    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (!p.isAlive && this.botPlans[p.id]) {
        this.botPlans[p.id].claimedTargetKey = 0;
      }
    }

    for (let i = 0; i < state.players.length; i++) {
      const bot = state.players[i];
      if (!bot.isAi || bot.isTrainingDummy || !bot.isAlive || bot.stunTimer > 0) continue;
      if (bot.vektorPrepTimer && bot.vektorPrepTimer > 0) {
        bot.isMoving = false;
        continue;
      }

      let plan = this.botPlans[bot.id];
      if (!plan) {
        plan = this.initializePlan();
        this.botPlans[bot.id] = plan;
      }

      if (!bot.isMoving) {
        plan.stationaryTimer += deltaTime;
      } else {
        plan.stationaryTimer = 0;
      }
      plan.waitTimer = Math.max(0, plan.waitTimer - deltaTime);
      plan.thinkCooldown = Math.max(0, plan.thinkCooldown - deltaTime);
      plan.mountActionCooldown = Math.max(0, plan.mountActionCooldown - deltaTime);
      plan.dirCommitTimer = Math.max(0, plan.dirCommitTimer - deltaTime);

      const botCellX = Math.max(1, Math.min(cols - 2, Math.round(bot.x)));
      const botCellY = Math.max(1, Math.min(rows - 2, Math.round(bot.y)));

      this.hazardMap.ensureFrameOccupancyAndBaseDanger(state, cols, rows);
      this.hazardMap.stampBotPerFrameGrids(state, bot, cols, rows);
      const dangerGrid = this.hazardMap.getDangerGrid(state, bot, cols, rows);
      const subtileDangerTime = this.hazardMap.getBotSubtileDangerTime(bot, dangerGrid, cols, rows);
      const isCurrentlyInDanger = subtileDangerTime < SAFE_TIME;

      this.activeClaimState = state;
      this.activeClaimBotId = bot.id;

      // 1. Throw held bomb or hurled target
      if (bot.heldBomb) {
        this.tacticalBrain.faceNearestEnemy(state, bot);
        throwHeldBomb(state, bot);
        plan.pathQueue.length = 0;
        plan.mode = 'wandering';
        plan.thinkCooldown = 0;
        continue;
      }

      if (bot.clampHeldTarget) {
        this.tacticalBrain.faceBestClampThrowDirection(state, bot, cols, rows);
        triggerSpecialAbility(state, bot.id);
        plan.pathQueue.length = 0;
        plan.mode = 'wandering';
        plan.thinkCooldown = 0;
        continue;
      }

      // 1B. Smart mount ability evaluation (never spams low-cooldown mounts without blocks/purpose)
      if (
        this.tacticalBrain.trySmartMountAbility(
          state,
          bot,
          plan,
          dangerGrid,
          this.hazardMap,
          botCellX,
          botCellY,
          subtileDangerTime,
          isCurrentlyInDanger,
          cols,
          rows
        )
      ) {
        if (bot.umbraWarp || bot.mountJumpTimer) {
          continue;
        }
      }

      // 1C. Smart character exclusive ability evaluation (Vektor, Aegis, Hopper, Clamp, Sprout)
      if (
        this.tacticalBrain.trySmartCharacterSpecialAbility(
          state,
          bot,
          plan,
          dangerGrid,
          this.hazardMap,
          botCellX,
          botCellY,
          subtileDangerTime,
          isCurrentlyInDanger,
          cols,
          rows
        )
      ) {
        if (bot.isHopping || bot.character === 'vektor') {
          continue;
        }
      }

      if (isCurrentlyInDanger) {
        plan.waitTimer = 0;
        plan.thinkCooldown = 0;
      }

      // 2. Survival & Evasion Priority
      const evadeRouteValid =
        plan.mode === 'evading' &&
        plan.pathQueue.length > 0 &&
        this.pathfinder.isPathValidAndSafe(state, bot, plan, dangerGrid, this.hazardMap, cols, rows);

      if (isCurrentlyInDanger && !evadeRouteValid) {
        plan.waitTimer = 0;
        plan.thinkCooldown = 0;

        if (
          bot.hasPunch &&
          bot.abilityCooldown <= 0 &&
          bot.curseEffect !== 'block_abilities'
        ) {
          const bombDir = this.tacticalBrain.findAdjacentBombDirection(state, bot);
          if (bombDir) {
            bot.direction = bombDir;
            punchForward(state, bot.id);
            bot.abilityCooldown = 0.4;
          }
        }

        const escape = this.pathfinder.calculateEscapePlan(state, bot, dangerGrid, this.hazardMap, cols, rows);
        if (escape && escape.path.length > 0) {
          plan.mode = 'evading';
          plan.pathQueue = escape.path;
          plan.safeTile = escape.safeTile;
          plan.waitingForDetonation = false;
          plan.stuckTimer = 0;
        } else {
          const step = this.pathfinder.findLeastDangerousStep(state, bot, dangerGrid, this.hazardMap, cols, rows);
          if (step !== 'none') {
            movePlayer(state, bot, step, deltaTime);
            continue;
          }
        }
      }

      if (plan.mode === 'evading') {
        if (plan.pathQueue.length > 0) {
          const prevX = bot.x;
          const prevY = bot.y;
          const moveDir = this.pathfinder.followPathQueue(
            state,
            bot,
            plan.pathQueue,
            dangerGrid,
            this.hazardMap,
            cols,
            rows,
            true,
            plan.lastMoveDir
          );
          if (moveDir !== 'none') {
            if (moveDir !== plan.lastMoveDir) {
              plan.lastMoveDir = moveDir;
              plan.dirCommitTimer = 0.12;
            }
            movePlayer(state, bot, moveDir, deltaTime);
            const mdx = bot.x - prevX;
            const mdy = bot.y - prevY;
            if (mdx * mdx + mdy * mdy < 0.000009) {
              plan.stuckTimer += deltaTime;
              if (plan.stuckTimer > 0.24) {
                plan.stuckTimer = 0;
                plan.pathQueue.length = 0;
                plan.safeTile = null;
                plan.waitTimer = 0.55 + Math.random() * 0.35;
                bot.isMoving = false;
              }
            } else {
              plan.stuckTimer = 0;
            }
            continue;
          } else {
            bot.isMoving = false;
          }
        }

        if (isCurrentlyInDanger) {
          const reEscape = this.pathfinder.calculateEscapePlan(state, bot, dangerGrid, this.hazardMap, cols, rows);
          if (reEscape && reEscape.path.length > 0) {
            plan.pathQueue = reEscape.path;
            plan.safeTile = reEscape.safeTile;
            continue;
          }
          const step = this.pathfinder.findLeastDangerousStep(state, bot, dangerGrid, this.hazardMap, cols, rows);
          if (step !== 'none') {
            movePlayer(state, bot, step, deltaTime);
            continue;
          }
        } else {
          plan.mode = 'wandering';
          plan.safeTile = null;
          plan.waitingForDetonation = false;
          plan.stationaryTimer = 0;
          plan.stuckTimer = 0;
          this.tacticalBrain.decideNextAction(
            state,
            bot,
            plan,
            dangerGrid,
            this.hazardMap,
            this.pathfinder,
            this.claimPenaltyBound,
            botCellX,
            botCellY,
            cols,
            rows
          );
        }
      }

      if (plan.mode !== 'evading' && plan.pathQueue.length > 0) {
        const nextTile = plan.pathQueue[0];
        const nextIdx = nextTile.y * GRID_STRIDE + nextTile.x;
        const nextDanger = dangerGrid[nextIdx];
        const tileWalkable = this.hazardMap.isWalkableTile(state, nextTile.x, nextTile.y, bot, false, cols, rows);
        const onlyPlayerBlocked =
          !tileWalkable &&
          this.hazardMap.otherPlayerGrid[nextIdx] === 1 &&
          state.grid[nextTile.y]?.[nextTile.x]?.type === 'empty' &&
          this.hazardMap.activeBombGrid[nextIdx] === 0;

        if (nextDanger < SAFE_TIME || (!tileWalkable && !onlyPlayerBlocked)) {
          plan.pathQueue.length = 0;
          plan.thinkCooldown = 0;
          plan.blockedTileTimer = 0;
        } else if (onlyPlayerBlocked) {
          plan.blockedTileTimer += deltaTime;
          if (plan.blockedTileTimer > 0.22) {
            plan.pathQueue.length = 0;
            plan.thinkCooldown = 0;
            plan.blockedTileTimer = 0;
          }
        } else {
          plan.blockedTileTimer = 0;
        }
      }

      if (plan.waitTimer > 0 && !isCurrentlyInDanger && !this.hazardMap.hasNearbyDanger(dangerGrid, botCellX, botCellY, cols, rows)) {
        bot.isMoving = false;
        continue;
      } else {
        plan.waitTimer = 0;
      }

      if (plan.stationaryTimer >= 0.6 + plan.decisionJitter && !isCurrentlyInDanger) {
        plan.pathQueue.length = 0;
        plan.mode = 'wandering';
        plan.stationaryTimer = 0;
        plan.thinkCooldown = 0;
        this.tacticalBrain.decideNextAction(
          state,
          bot,
          plan,
          dangerGrid,
          this.hazardMap,
          this.pathfinder,
          this.claimPenaltyBound,
          botCellX,
          botCellY,
          cols,
          rows
        );
      }

      if (plan.pathQueue.length === 0 && plan.thinkCooldown <= 0) {
        const canDeferSafeReplan =
          !isCurrentlyInDanger &&
          !this.hazardMap.hasNearbyDanger(dangerGrid, botCellX, botCellY, cols, rows) &&
          ((this.frameTick + bot.id) & 1) !== 0;

        if (!canDeferSafeReplan) {
          this.tacticalBrain.decideNextAction(
            state,
            bot,
            plan,
            dangerGrid,
            this.hazardMap,
            this.pathfinder,
            this.claimPenaltyBound,
            botCellX,
            botCellY,
            cols,
            rows
          );
          if (plan.pathQueue.length === 0 && plan.waitTimer <= 0) {
            plan.thinkCooldown = 0.18;
          }
        }
      }

      if (plan.pathQueue.length > 0) {
        const prevX = bot.x;
        const prevY = bot.y;
        const moveDir = this.pathfinder.followPathQueue(
          state,
          bot,
          plan.pathQueue,
          dangerGrid,
          this.hazardMap,
          cols,
          rows,
          false,
          plan.lastMoveDir
        );
        if (moveDir !== 'none') {
          if (moveDir !== plan.lastMoveDir) {
            plan.lastMoveDir = moveDir;
            plan.dirCommitTimer = 0.14;
          }
          movePlayer(state, bot, moveDir, deltaTime);
          const mdx = bot.x - prevX;
          const mdy = bot.y - prevY;
          if (mdx * mdx + mdy * mdy < 0.000009) {
            plan.stuckTimer += deltaTime;
            if (plan.stuckTimer > 0.25) {
              plan.pathQueue.length = 0;
              plan.stuckTimer = 0;
              plan.thinkCooldown = 0;
              plan.waitTimer = 0.55 + Math.random() * 0.35;
              bot.isMoving = false;
            }
          } else {
            plan.stuckTimer = 0;
          }
        } else {
          bot.isMoving = false;
        }
      }
    }

    this.hazardMap.invalidateStateCache();
  }
}
