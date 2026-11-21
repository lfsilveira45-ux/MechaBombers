import {
  GameState,
  movePlayer,
  triggerSpecialAbility,
  throwHeldBomb,
  punchForward,
  triggerMountAbility,
} from '../logic';
import { GRID_COLS, GRID_ROWS } from '../constants';
import { SAFE_TIME, BotPlan } from './types';
import { HazardMapSystem } from './hazardMap';
import { BotPathfinder } from './pathfinder';
import { BotTacticalBrain } from './tacticalBrain';

export class BotController {
  private botPlans: Record<number, BotPlan> = {};
  private hazardMap = new HazardMapSystem();
  private pathfinder = new BotPathfinder();
  private tacticalBrain = new BotTacticalBrain();

  public reset() {
    this.botPlans = {};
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

      const botCellX = Math.max(1, Math.min(cols - 2, Math.round(bot.x)));
      const botCellY = Math.max(1, Math.min(rows - 2, Math.round(bot.y)));

      this.hazardMap.ensureFrameOccupancyAndBaseDanger(state, cols, rows);
      this.hazardMap.stampBotPerFrameGrids(state, bot, cols, rows);
      const dangerGrid = this.hazardMap.getDangerGrid(state, bot, cols, rows);
      const subtileDangerTime = this.hazardMap.getBotSubtileDangerTime(bot, dangerGrid, cols, rows);
      const isCurrentlyInDanger = subtileDangerTime < SAFE_TIME;

      const claimPenaltyFn = (claimKey: number, penaltyAmount: number) =>
        this.countClaimPenalty(state, bot.id, claimKey, penaltyAmount);

      // 1. Throw held bomb or hurled target
      if (bot.heldBomb) {
        this.tacticalBrain.faceNearestEnemy(state, bot);
        throwHeldBomb(state, bot);
        plan.pathQueue = [];
        plan.mode = 'wandering';
        plan.thinkCooldown = 0;
        continue;
      }

      if (bot.clampHeldTarget) {
        this.tacticalBrain.faceNearestEnemy(state, bot);
        triggerSpecialAbility(state, bot.id);
        plan.pathQueue = [];
        plan.mode = 'wandering';
        plan.thinkCooldown = 0;
        continue;
      }

      if (bot.mount && bot.mountCooldown <= 0) {
        const enemyNearby = state.players.some((p) => p.id !== bot.id && p.isAlive && Math.hypot(p.x - bot.x, p.y - bot.y) < 4.5);
        const facingSoftBlock = this.tacticalBrain.hasSoftBlockInFront(state, bot);
        const facingEnemyOrObstacle = this.tacticalBrain.hasBlockOrEnemyInFront(state, bot);
        if (enemyNearby || isCurrentlyInDanger || facingSoftBlock || facingEnemyOrObstacle || Math.random() < 0.22) {
          triggerMountAbility(state, bot.id);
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

        if (bot.character === 'aegis' && bot.specialCooldown <= 0 && subtileDangerTime < 1.35) {
          triggerSpecialAbility(state, bot.id);
        } else if (
          bot.character === 'hopper' &&
          bot.specialCooldown <= 0 &&
          subtileDangerTime >= 0.85 &&
          this.tacticalBrain.canHopperJumpSafely(state, bot, dangerGrid, cols, rows)
        ) {
          triggerSpecialAbility(state, bot.id);
        } else if (
          bot.hasPunch &&
          bot.abilityCooldown <= 0 &&
          bot.curseEffect !== 'block_abilities' &&
          this.tacticalBrain.hasBombInFront(state, bot)
        ) {
          punchForward(state, bot.id);
          bot.abilityCooldown = 0.4;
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
            true
          );
          if (moveDir !== 'none') {
            movePlayer(state, bot, moveDir, deltaTime);
            const distMoved = Math.hypot(bot.x - prevX, bot.y - prevY);
            if (distMoved < 0.003) {
              plan.stuckTimer += deltaTime;
              if (plan.stuckTimer > 0.15) {
                plan.stuckTimer = 0;
                plan.pathQueue = [];
                plan.safeTile = null;
                plan.waitTimer = 0.6 + Math.random() * 0.4;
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
            claimPenaltyFn,
            botCellX,
            botCellY,
            cols,
            rows
          );
        }
      }

      if (plan.mode !== 'evading' && plan.pathQueue.length > 0) {
        const nextTile = plan.pathQueue[0];
        const nextDanger = dangerGrid[nextTile.y * 64 + nextTile.x];
        if (
          nextDanger < SAFE_TIME ||
          !this.hazardMap.isWalkableTile(state, nextTile.x, nextTile.y, bot, false, cols, rows)
        ) {
          plan.pathQueue = [];
          plan.thinkCooldown = 0;
        }
      }

      if (plan.waitTimer > 0 && !isCurrentlyInDanger && !this.hazardMap.hasNearbyDanger(dangerGrid, botCellX, botCellY, cols, rows)) {
        bot.isMoving = false;
        continue;
      } else {
        plan.waitTimer = 0;
      }

      if (plan.stationaryTimer >= 0.6 + plan.decisionJitter && !isCurrentlyInDanger) {
        plan.pathQueue = [];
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
          claimPenaltyFn,
          botCellX,
          botCellY,
          cols,
          rows
        );
      }

      if (plan.pathQueue.length === 0 && plan.thinkCooldown <= 0) {
        this.tacticalBrain.decideNextAction(
          state,
          bot,
          plan,
          dangerGrid,
          this.hazardMap,
          this.pathfinder,
          claimPenaltyFn,
          botCellX,
          botCellY,
          cols,
          rows
        );
        if (plan.pathQueue.length === 0 && plan.waitTimer <= 0) {
          plan.thinkCooldown = 0.08;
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
          false
        );
        if (moveDir !== 'none') {
          movePlayer(state, bot, moveDir, deltaTime);
          const distMoved = Math.hypot(bot.x - prevX, bot.y - prevY);
          if (distMoved < 0.003) {
            plan.stuckTimer += deltaTime;
            if (plan.stuckTimer > 0.15) {
              plan.pathQueue = [];
              plan.stuckTimer = 0;
              plan.thinkCooldown = 0;
              plan.waitTimer = 0.6 + Math.random() * 0.4;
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
