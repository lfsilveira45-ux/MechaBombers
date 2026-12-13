/**
 * MechaBombers - Input & Gamepad Manager
 * Handles multi-device local input:
 * - Bluetooth & USB Gamepads (Standard Gamepad API)
 * - Connection-order auto-detection for Players 1..6
 * - Button-by-button remapping with localStorage persistence & UI lock
 * - Multiple Keyboard layouts for couch multiplayer
 * - Virtual Touch Arcade Controls
 */

import { Direction, InputDevice } from './types';

export interface GamepadButtonMapping {
  special: number;      // Button index (default: 0 - A / Cross -> Character Ability)
  bomb: number;         // Button index (default: 1 - B / Circle -> Bomb / White Glove)
  punch: number;        // Button index (default: 2 - X / Square -> Punch)
  mountAbility: number; // Button index (default: 3 - Y / Triangle -> Mount Ability)
  stageLeft: number;    // Button index (default: 4 - LB / L1 -> Arena Select Left)
  stageRight: number;   // Button index (default: 5 - RB / R1 -> Arena Select Right)
  camera: number;       // Button index (default: 8 - Select / Share -> Camera Mode)
  pause: number;        // Button index (default: 9 - Start / Options -> Pause / Resume)
  moveUp: number;       // Button index (default: 12 - D-Pad Up)
  moveDown: number;     // Button index (default: 13 - D-Pad Down)
  moveLeft: number;     // Button index (default: 14 - D-Pad Left)
  moveRight: number;    // Button index (default: 15 - D-Pad Right)
  dpadThreshold: number; // Analog stick deadzone (default: 0.35)
}

export type RemappableGamepadAction = Exclude<keyof GamepadButtonMapping, 'dpadThreshold'>;

export const DEFAULT_GAMEPAD_MAPPING: GamepadButtonMapping = {
  special: 0,      // A / Cross
  bomb: 1,         // B / Circle
  punch: 2,        // X / Square
  mountAbility: 3, // Y / Triangle
  stageLeft: 4,    // LB / L1
  stageRight: 5,   // RB / R1
  camera: 8,       // Select / Share
  pause: 9,        // Start / Options
  moveUp: 12,
  moveDown: 13,
  moveLeft: 14,
  moveRight: 15,
  dpadThreshold: 0.35,
};

export interface PlayerInputSnapshot {
  direction: Direction;
  analogX: number;
  analogY: number;
  analogMagnitude: number;
  bombPressed: boolean;
  bombHeld: boolean;
  actionPressed: boolean;
  actionHeld: boolean;
  glovePressed: boolean;
  gloveHeld: boolean;
  punchPressed: boolean;
  specialPressed: boolean;
  mountPressed: boolean;
  pausePressed: boolean;
  cameraPressed: boolean;
}

export interface ConnectedGamepadInfo {
  index: number;
  id: string;
  connected: boolean;
  timestamp: number;
  mapping: string;
  buttonsCount: number;
  axesCount: number;
  connectionSlot: number; // 0..5 -> P1..P6 order
}

const STORAGE_KEY_MAPPINGS = 'mb_gamepad_mappings_v2';

class InputManager {
  private pressedKeys: Set<string> = new Set();
  private prevKeyStates: Set<string> = new Set();
  private keysDirty: boolean = false;

  // Track previous button states for gameplay edge triggering per pad
  private prevGamepadButtons: Map<number, boolean[]> = new Map();
  private curGamepadButtons: Map<number, boolean[]> = new Map();
  // Separate edge trackers for UI / Pause / System / Stage selectors so they never conflict
  private prevEdgeButtons: Map<string, boolean[]> = new Map();

  // Per-frame cached navigator.getGamepads() result & pooled snapshot objects
  private frameGamepads: (Gamepad | null)[] | null = null;
  private snapshotPool: Map<InputDevice, PlayerInputSnapshot> = new Map();

  // Connection order tracking (pad indices sorted by connection order)
  private connectionOrder: number[] = [];

  // Remapping UI lock: prevents confirm/back/esc/select actions while mapping or right after capture
  private isListeningForRemap: boolean = false;
  private capturedReleaseHold: { padIndex: number; buttonIndex: number } | null = null;
  private remapLockUntilMs: number = 0;

  // Pause debounce to prevent Start button bounce between paused/unpaused loops
  private lastPauseToggleMs: number = 0;

  private touchDirection: Direction = 'none';
  private touchAnalogX: number = 0;
  private touchAnalogY: number = 0;
  private touchAnalogMagnitude: number = 0;
  private touchBomb: boolean = false;
  private touchAction: boolean = false;
  private touchBombHeld: boolean = false;
  private prevTouchBombHeld: boolean = false;
  private touchActionHeld: boolean = false;
  private prevTouchActionHeld: boolean = false;
  private touchGlove: boolean = false;
  private touchGloveHeld: boolean = false;
  private prevTouchGloveHeld: boolean = false;
  private touchPunch: boolean = false;
  private touchSpecial: boolean = false;
  private touchMount: boolean = false;

  // Custom button mappings per gamepad index
  private gamepadMappings: Map<number, GamepadButtonMapping> = new Map();

  constructor() {
    this.loadMappingsFromStorage();
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);
      window.addEventListener('gamepadconnected', this.handleGamepadConnected);
      window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
      this.syncConnectionOrder();
    }
  }

  private loadMappingsFromStorage() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_MAPPINGS);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, Partial<GamepadButtonMapping>>;
      Object.entries(parsed).forEach(([idxStr, map]) => {
        const idx = Number(idxStr);
        if (!Number.isNaN(idx) && map && typeof map === 'object') {
          this.gamepadMappings.set(idx, { ...DEFAULT_GAMEPAD_MAPPING, ...map });
        }
      });
    } catch {
      // Ignore malformed storage
    }
  }

  private saveMappingsToStorage() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const obj: Record<number, GamepadButtonMapping> = {};
      this.gamepadMappings.forEach((val, key) => {
        obj[key] = val;
      });
      window.localStorage.setItem(STORAGE_KEY_MAPPINGS, JSON.stringify(obj));
    } catch {
      // Ignore storage quota errors
    }
  }

  private handleGamepadConnected = (e: GamepadEvent) => {
    const idx = e.gamepad.index;
    if (!this.connectionOrder.includes(idx)) {
      this.connectionOrder.push(idx);
    }
  };

  private handleGamepadDisconnected = (e: GamepadEvent) => {
    const idx = e.gamepad.index;
    this.connectionOrder = this.connectionOrder.filter((i) => i !== idx);
    this.prevGamepadButtons.delete(idx);
  };

  public syncConnectionOrder() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const activeSet = new Set<number>();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (pad && pad.connected) {
        activeSet.add(pad.index);
        if (!this.connectionOrder.includes(pad.index)) {
          this.connectionOrder.push(pad.index);
        }
      }
    }
    this.connectionOrder = this.connectionOrder.filter((idx) => activeSet.has(idx));
  }

  public getConnectionOrder(): number[] {
    this.syncConnectionOrder();
    return [...this.connectionOrder];
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
      ].includes(e.code)
    ) {
      if ((e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault();
      }
    }
    this.pressedKeys.add(e.code);
    if (e.key) {
      this.pressedKeys.add(e.key.toLowerCase());
    }
    this.keysDirty = true;
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.pressedKeys.delete(e.code);
    if (e.key) {
      this.pressedKeys.delete(e.key.toLowerCase());
    }
    this.keysDirty = true;
  };

  /**
   * Remapping lock API:
   * While mapping a button (or until the mapped button is released + short grace window),
   * UI navigation, confirm, back, and Escape closing are suppressed so mapping B/A/Start/Select
   * never closes the settings modal or triggers UI actions.
   */
  public setRemappingListening(active: boolean) {
    this.isListeningForRemap = active;
    if (!active) {
      this.remapLockUntilMs = Math.max(this.remapLockUntilMs, performance.now() + 260);
    }
  }

  public notifyButtonCaptured(padIndex: number, buttonIndex: number) {
    this.capturedReleaseHold = { padIndex, buttonIndex };
    this.remapLockUntilMs = performance.now() + 450;
    this.isListeningForRemap = false;
  }

  public isUiNavigationSuppressed(): boolean {
    if (this.isListeningForRemap) return true;
    const now = performance.now();
    if (this.capturedReleaseHold) {
      if (typeof navigator !== 'undefined' && navigator.getGamepads) {
        const pad = navigator.getGamepads()[this.capturedReleaseHold.padIndex];
        if (pad && pad.connected && pad.buttons[this.capturedReleaseHold.buttonIndex]?.pressed) {
          this.remapLockUntilMs = Math.max(this.remapLockUntilMs, now + 260);
          return true;
        }
      }
      this.capturedReleaseHold = null;
    }
    return now < this.remapLockUntilMs;
  }

  public canTogglePauseNow(): boolean {
    const now = performance.now();
    if (now - this.lastPauseToggleMs < 240) return false;
    this.lastPauseToggleMs = now;
    return true;
  }

  /**
   * Set on-screen virtual touch controls state
   */
  public setTouchDirection(dir: Direction) {
    this.touchDirection = dir;
    if (dir === 'none') {
      this.touchAnalogX = 0;
      this.touchAnalogY = 0;
      this.touchAnalogMagnitude = 0;
    }
  }

  public setTouchAnalog(dir: Direction, normX: number, normY: number, magnitude: number) {
    this.touchDirection = dir;
    this.touchAnalogX = normX;
    this.touchAnalogY = normY;
    this.touchAnalogMagnitude = Math.max(0, Math.min(1, magnitude));
  }

  public setTouchBomb(held: boolean) {
    this.touchBombHeld = held;
    if (held) {
      this.touchBomb = true;
    }
  }

  public setTouchAction(held: boolean) {
    this.touchActionHeld = held;
    if (held) {
      this.touchAction = true;
    }
  }

  public setTouchGlove(held: boolean) {
    this.touchGloveHeld = held;
    if (held) {
      this.touchGlove = true;
    }
  }

  public triggerTouchPunch() {
    this.touchPunch = true;
  }

  public triggerTouchSpecial() {
    this.touchSpecial = true;
  }

  public triggerTouchMountAbility() {
    this.touchMount = true;
  }

  public triggerTouchBomb() {
    this.touchBomb = true;
  }

  public triggerTouchAction() {
    this.touchAction = true;
  }

  /**
   * Get list of currently connected gamepads sorted in strict connection order
   */
  public getConnectedGamepads(): ConnectedGamepadInfo[] {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return [];
    this.syncConnectionOrder();

    const pads = navigator.getGamepads();
    const result: ConnectedGamepadInfo[] = [];

    for (let orderSlot = 0; orderSlot < this.connectionOrder.length; orderSlot++) {
      const idx = this.connectionOrder[orderSlot];
      const pad = pads[idx];
      if (pad && pad.connected) {
        result.push({
          index: pad.index,
          id: pad.id,
          connected: pad.connected,
          timestamp: pad.timestamp,
          mapping: pad.mapping,
          buttonsCount: pad.buttons.length,
          axesCount: pad.axes.length,
          connectionSlot: orderSlot,
        });
      }
    }

    return result;
  }

  /**
   * Internal non-allocating frame-cached accessor for navigator.getGamepads()
   */
  private getFrameGamepads(): (Gamepad | null)[] {
    if (this.frameGamepads) return this.frameGamepads;
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      this.frameGamepads = [];
      return this.frameGamepads;
    }
    this.frameGamepads = navigator.getGamepads() as (Gamepad | null)[];
    return this.frameGamepads;
  }

  public getMappingRef(gamepadIndex: number): Readonly<GamepadButtonMapping> {
    return this.gamepadMappings.get(gamepadIndex) || DEFAULT_GAMEPAD_MAPPING;
  }

  /**
   * Get or set button mappings for a specific gamepad
   */
  public getMapping(gamepadIndex: number): GamepadButtonMapping {
    return this.gamepadMappings.get(gamepadIndex) || { ...DEFAULT_GAMEPAD_MAPPING };
  }

  public setMapping(gamepadIndex: number, mapping: Partial<GamepadButtonMapping>) {
    const cur = this.getMapping(gamepadIndex);
    this.gamepadMappings.set(gamepadIndex, { ...cur, ...mapping });
    this.saveMappingsToStorage();
  }

  public resetMapping(gamepadIndex: number) {
    this.gamepadMappings.set(gamepadIndex, { ...DEFAULT_GAMEPAD_MAPPING });
    this.saveMappingsToStorage();
  }

  /**
   * Poll edge triggers on a specific namespace across all connected pads
   */
  private pollEdgeAcrossConnectedPads(
    namespace: string,
    selector: (mapping: Readonly<GamepadButtonMapping>) => number
  ): boolean {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
    const pads = navigator.getGamepads();
    let triggered = false;

    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      const key = `${namespace}_${pad.index}`;
      let prev = this.prevEdgeButtons.get(key);
      if (!prev) {
        prev = [];
        this.prevEdgeButtons.set(key, prev);
      }
      const targetBtn = selector(this.getMappingRef(pad.index));

      for (let b = 0; b < pad.buttons.length; b++) {
        const down = !!pad.buttons[b]?.pressed;
        const wasDown = !!prev[b];
        prev[b] = down;
        if (b === targetBtn && down && !wasDown) {
          triggered = true;
        }
      }
    }

    return triggered;
  }

  /**
   * Used while game is paused so pressing Start (mapped pause button) closes Pause!
   */
  public pollAnyGamepadPauseEdge(): boolean {
    if (this.isUiNavigationSuppressed()) return false;
    return this.pollEdgeAcrossConnectedPads('paused_modal', (m) => m.pause);
  }

  /**
   * Used during all-bot battles (0 humans) so Start still pauses and Select cycles bot-by-bot camera!
   */
  public pollSystemGamepadEdges(): { pausePressed: boolean; cameraPressed: boolean } {
    if (this.isUiNavigationSuppressed() || typeof navigator === 'undefined' || !navigator.getGamepads) {
      return { pausePressed: false, cameraPressed: false };
    }
    const pads = this.getFrameGamepads();
    let pausePressed = false;
    let cameraPressed = false;

    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      const key = `sys_spectate_${pad.index}`;
      let prev = this.prevEdgeButtons.get(key);
      if (!prev) {
        prev = [];
        this.prevEdgeButtons.set(key, prev);
      }
      const mapping = this.getMappingRef(pad.index);

      for (let b = 0; b < pad.buttons.length; b++) {
        const down = !!pad.buttons[b]?.pressed;
        const wasDown = !!prev[b];
        prev[b] = down;
        if (b === mapping.pause && down && !wasDown) pausePressed = true;
        if (b === mapping.camera && down && !wasDown) cameraPressed = true;
      }
    }
    return { pausePressed, cameraPressed };
  }

  /**
   * Used ONLY in Arena Select for LB/L1 (left) and RB/R1 (right) stage switching.
   */
  public pollStageSwitchEdges(): { left: boolean; right: boolean } {
    if (this.isUiNavigationSuppressed() || typeof navigator === 'undefined' || !navigator.getGamepads) {
      return { left: false, right: false };
    }
    const pads = navigator.getGamepads();
    let left = false;
    let right = false;

    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) continue;
      const key = `stage_sel_${pad.index}`;
      let prev = this.prevEdgeButtons.get(key);
      if (!prev) {
        prev = [];
        this.prevEdgeButtons.set(key, prev);
      }
      const mapping = this.getMappingRef(pad.index);

      for (let b = 0; b < pad.buttons.length; b++) {
        const down = !!pad.buttons[b]?.pressed;
        const wasDown = !!prev[b];
        prev[b] = down;
        if (b === mapping.stageLeft && down && !wasDown) left = true;
        if (b === mapping.stageRight && down && !wasDown) right = true;
      }
    }

    return { left, right };
  }

  /**
   * Poll input for a specific assigned device
   */
  public pollPlayerInput(device: InputDevice): PlayerInputSnapshot {
    let result = this.snapshotPool.get(device);
    if (!result) {
      result = {
        direction: 'none',
        analogX: 0,
        analogY: 0,
        analogMagnitude: 1,
        bombPressed: false,
        bombHeld: false,
        actionPressed: false,
        actionHeld: false,
        glovePressed: false,
        gloveHeld: false,
        punchPressed: false,
        specialPressed: false,
        mountPressed: false,
        pausePressed: false,
        cameraPressed: false,
      };
      this.snapshotPool.set(device, result);
    } else {
      result.direction = 'none';
      result.analogX = 0;
      result.analogY = 0;
      result.analogMagnitude = 1;
      result.bombPressed = false;
      result.bombHeld = false;
      result.actionPressed = false;
      result.actionHeld = false;
      result.glovePressed = false;
      result.gloveHeld = false;
      result.punchPressed = false;
      result.specialPressed = false;
      result.mountPressed = false;
      result.pausePressed = false;
      result.cameraPressed = false;
    }

    if (device === 'cpu') {
      return result;
    }

    // --- 1. Keyboard Layout 1 (Primary Keyboard: WASD / Arrow Keys + Touch) ---
    if (device === 'keyboard_1') {
      const keyUp = this.pressedKeys.has('KeyW') || this.pressedKeys.has('w') || this.pressedKeys.has('ArrowUp');
      const keyDown = this.pressedKeys.has('KeyS') || this.pressedKeys.has('s') || this.pressedKeys.has('ArrowDown');
      const keyLeft = this.pressedKeys.has('KeyA') || this.pressedKeys.has('a') || this.pressedKeys.has('ArrowLeft');
      const keyRight = this.pressedKeys.has('KeyD') || this.pressedKeys.has('d') || this.pressedKeys.has('ArrowRight');

      if (keyUp || keyDown || keyLeft || keyRight) {
        if (keyUp) result.direction = 'up';
        else if (keyDown) result.direction = 'down';
        else if (keyLeft) result.direction = 'left';
        else if (keyRight) result.direction = 'right';
        result.analogMagnitude = 1;
      } else if (this.touchDirection !== 'none') {
        result.direction = this.touchDirection;
        result.analogX = this.touchAnalogX;
        result.analogY = this.touchAnalogY;
        result.analogMagnitude = this.touchAnalogMagnitude > 0 ? this.touchAnalogMagnitude : 1;
      }

      const bombKey =
        this.pressedKeys.has('Space') ||
        this.pressedKeys.has(' ') ||
        this.pressedKeys.has('KeyJ') ||
        this.pressedKeys.has('j') ||
        this.pressedKeys.has('Enter') ||
        this.pressedKeys.has('Numpad0') ||
        this.touchBombHeld ||
        this.touchBomb;

      result.bombHeld = !!bombKey;

      const prevBombKey =
        this.prevKeyStates.has('Space') ||
        this.prevKeyStates.has(' ') ||
        this.prevKeyStates.has('KeyJ') ||
        this.prevKeyStates.has('j') ||
        this.prevKeyStates.has('Enter') ||
        this.prevKeyStates.has('Numpad0') ||
        this.prevTouchBombHeld;

      if ((bombKey && !prevBombKey) || this.touchBomb) {
        result.bombPressed = true;
        this.touchBomb = false;
      }

      const actionKey =
        this.pressedKeys.has('KeyE') ||
        this.pressedKeys.has('e') ||
        this.pressedKeys.has('KeyK') ||
        this.pressedKeys.has('k') ||
        this.pressedKeys.has('ShiftRight') ||
        this.pressedKeys.has('Numpad1') ||
        this.touchActionHeld ||
        this.touchAction;

      result.actionHeld = !!actionKey;

      const prevActionKey =
        this.prevKeyStates.has('KeyE') ||
        this.prevKeyStates.has('e') ||
        this.prevKeyStates.has('KeyK') ||
        this.prevKeyStates.has('k') ||
        this.prevKeyStates.has('ShiftRight') ||
        this.prevKeyStates.has('Numpad1') ||
        this.prevTouchActionHeld;

      if ((actionKey && !prevActionKey) || this.touchAction) {
        result.actionPressed = true;
        this.touchAction = false;
      }

      result.gloveHeld = this.touchGloveHeld || this.touchGlove;
      if ((this.touchGloveHeld && !this.prevTouchGloveHeld) || this.touchGlove) {
        result.glovePressed = true;
        this.touchGlove = false;
      }
      if (this.touchPunch) {
        result.punchPressed = true;
        this.touchPunch = false;
      }

      const specialKey =
        this.pressedKeys.has('KeyQ') ||
        this.pressedKeys.has('q') ||
        this.pressedKeys.has('KeyF') ||
        this.pressedKeys.has('f') ||
        this.pressedKeys.has('ShiftLeft');

      const prevSpecialKey =
        this.prevKeyStates.has('KeyQ') ||
        this.prevKeyStates.has('q') ||
        this.prevKeyStates.has('KeyF') ||
        this.prevKeyStates.has('f') ||
        this.prevKeyStates.has('ShiftLeft');

      if ((specialKey && !prevSpecialKey) || this.touchSpecial) {
        result.specialPressed = true;
        this.touchSpecial = false;
      }

      const mountKey =
        this.pressedKeys.has('KeyR') ||
        this.pressedKeys.has('r') ||
        this.pressedKeys.has('KeyV') ||
        this.pressedKeys.has('v');

      const prevMountKey =
        this.prevKeyStates.has('KeyR') ||
        this.prevKeyStates.has('r') ||
        this.prevKeyStates.has('KeyV') ||
        this.prevKeyStates.has('v');

      if ((mountKey && !prevMountKey) || this.touchMount) {
        result.mountPressed = true;
        this.touchMount = false;
      }

      const punchKey = this.pressedKeys.has('KeyX') || this.pressedKeys.has('x');
      const prevPunchKey = this.prevKeyStates.has('KeyX') || this.prevKeyStates.has('x');
      if (punchKey && !prevPunchKey) {
        result.punchPressed = true;
      }

      if (this.pressedKeys.has('Escape') && !this.prevKeyStates.has('Escape')) {
        result.pausePressed = true;
      }
    }

    // --- 2. Keyboard Layout 2 (Arrow Keys + Enter/Num0 + RShift/Num1) ---
    else if (device === 'keyboard_2') {
      if (this.pressedKeys.has('ArrowUp')) result.direction = 'up';
      else if (this.pressedKeys.has('ArrowDown')) result.direction = 'down';
      else if (this.pressedKeys.has('ArrowLeft')) result.direction = 'left';
      else if (this.pressedKeys.has('ArrowRight')) result.direction = 'right';

      const bombKey =
        this.pressedKeys.has('Enter') ||
        this.pressedKeys.has('Numpad0') ||
        this.pressedKeys.has('KeyM') ||
        this.pressedKeys.has('m');
      result.bombHeld = !!bombKey;

      const prevBombKey =
        this.prevKeyStates.has('Enter') ||
        this.prevKeyStates.has('Numpad0') ||
        this.prevKeyStates.has('KeyM') ||
        this.prevKeyStates.has('m');
      if (bombKey && !prevBombKey) {
        result.bombPressed = true;
      }

      const actionKey =
        this.pressedKeys.has('ShiftRight') ||
        this.pressedKeys.has('Numpad1') ||
        this.pressedKeys.has('KeyN') ||
        this.pressedKeys.has('n');
      result.actionHeld = !!actionKey;

      const prevActionKey =
        this.prevKeyStates.has('ShiftRight') ||
        this.prevKeyStates.has('Numpad1') ||
        this.prevKeyStates.has('KeyN') ||
        this.prevKeyStates.has('n');
      if (actionKey && !prevActionKey) {
        result.actionPressed = true;
      }
    }

    // --- 3. Keyboard Layout 3 (IJKL + U + O) ---
    else if (device === 'keyboard_3') {
      if (this.pressedKeys.has('KeyI') || this.pressedKeys.has('i')) result.direction = 'up';
      else if (this.pressedKeys.has('KeyK') || this.pressedKeys.has('k')) result.direction = 'down';
      else if (this.pressedKeys.has('KeyJ') || this.pressedKeys.has('j')) result.direction = 'left';
      else if (this.pressedKeys.has('KeyL') || this.pressedKeys.has('l')) result.direction = 'right';

      const bombKey = this.pressedKeys.has('KeyU') || this.pressedKeys.has('u');
      result.bombHeld = !!bombKey;
      const prevBombKey = this.prevKeyStates.has('KeyU') || this.prevKeyStates.has('u');
      if (bombKey && !prevBombKey) {
        result.bombPressed = true;
      }

      const actionKey = this.pressedKeys.has('KeyO') || this.pressedKeys.has('o');
      result.actionHeld = !!actionKey;
      const prevActionKey = this.prevKeyStates.has('KeyO') || this.prevKeyStates.has('o');
      if (actionKey && !prevActionKey) {
        result.actionPressed = true;
      }
    }

    // --- 4. Touch Screen Virtual Gamepad ---
    else if (device === 'touch') {
      result.direction = this.touchDirection;
      result.analogX = this.touchAnalogX;
      result.analogY = this.touchAnalogY;
      result.analogMagnitude = this.touchAnalogMagnitude > 0 ? this.touchAnalogMagnitude : 1;
      result.bombHeld = this.touchBombHeld || this.touchBomb;
      result.actionHeld = this.touchActionHeld || this.touchAction;
      result.gloveHeld = this.touchGloveHeld || this.touchGlove;
      if ((this.touchBombHeld && !this.prevTouchBombHeld) || this.touchBomb) {
        result.bombPressed = true;
        this.touchBomb = false;
      }
      if ((this.touchActionHeld && !this.prevTouchActionHeld) || this.touchAction) {
        result.actionPressed = true;
        this.touchAction = false;
      }
      if ((this.touchGloveHeld && !this.prevTouchGloveHeld) || this.touchGlove) {
        result.glovePressed = true;
        this.touchGlove = false;
      }
      if (this.touchPunch) {
        result.punchPressed = true;
        this.touchPunch = false;
      }
      if (this.touchSpecial) {
        result.specialPressed = true;
        this.touchSpecial = false;
      }
      if (this.touchMount) {
        result.mountPressed = true;
        this.touchMount = false;
      }
    }

    // --- 5. Bluetooth & USB Gamepad Devices (gamepad_0 to gamepad_5 strictly per pad index) ---
    else if (device.startsWith('gamepad_')) {
      const padIdx = parseInt(device.slice(8), 10);
      const pads = this.getFrameGamepads();
      const pad = pads[padIdx];

      if (pad && pad.connected) {
        const mapping = this.getMappingRef(padIdx);
        const th = mapping.dpadThreshold;

        // Read mapped D-Pad buttons + Left Analog Stick
        const ax0 = pad.axes[0] ?? 0;
        const ax1 = pad.axes[1] ?? 0;
        const buttons = pad.buttons;
        const dpadUp = !!buttons[mapping.moveUp]?.pressed || ax1 < -th;
        const dpadDown = !!buttons[mapping.moveDown]?.pressed || ax1 > th;
        const dpadLeft = !!buttons[mapping.moveLeft]?.pressed || ax0 < -th;
        const dpadRight = !!buttons[mapping.moveRight]?.pressed || ax0 > th;

        if (dpadUp) result.direction = 'up';
        else if (dpadDown) result.direction = 'down';
        else if (dpadLeft) result.direction = 'left';
        else if (dpadRight) result.direction = 'right';

        const magSq = ax0 * ax0 + ax1 * ax1;
        if (magSq > th * th) {
          result.analogX = ax0;
          result.analogY = ax1;
          result.analogMagnitude = Math.min(1, Math.sqrt(magSq));
        } else {
          result.analogMagnitude = 1;
        }

        const prevButtons = this.prevGamepadButtons.get(padIdx);
        let curButtons = this.curGamepadButtons.get(padIdx);
        if (!curButtons) {
          curButtons = new Array<boolean>(buttons.length).fill(false);
          this.curGamepadButtons.set(padIdx, curButtons);
        } else if (curButtons.length !== buttons.length) {
          curButtons.length = buttons.length;
        }

        for (let b = 0; b < buttons.length; b++) {
          const isDown = !!buttons[b]?.pressed;
          const wasDown = prevButtons ? !!prevButtons[b] : false;
          curButtons[b] = isDown;

          // B / Circle: Drop Bomb OR White Glove (held & pressed)
          if (b === mapping.bomb) {
            if (isDown) result.bombHeld = true;
            if (isDown && !wasDown) result.bombPressed = true;
          }

          // A / Cross: Character Special Ability
          if (b === mapping.special && isDown && !wasDown) {
            result.specialPressed = true;
          }

          // Y / Triangle: Mount Ability
          if (b === mapping.mountAbility && isDown && !wasDown) {
            result.mountPressed = true;
          }

          // X / Square: Punch
          if (b === mapping.punch && isDown && !wasDown) {
            result.punchPressed = true;
          }

          // Select / Share: Camera Mode Switch
          if (b === mapping.camera && isDown && !wasDown) {
            result.cameraPressed = true;
          }

          // Start / Options: Pause / Unpause
          if (b === mapping.pause && isDown && !wasDown) {
            result.pausePressed = true;
          }
        }
      }
    }

    return result;
  }

  /**
   * Called at end of frame loop to record edge states
   */
  public postUpdate() {
    if (this.keysDirty) {
      this.prevKeyStates.clear();
      this.pressedKeys.forEach((k) => this.prevKeyStates.add(k));
      this.keysDirty = false;
    }

    // Swap per-pad current button buffers into prevGamepadButtons in-place
    if (this.curGamepadButtons.size > 0) {
      this.curGamepadButtons.forEach((curBuf, padIdx) => {
        const prevBuf = this.prevGamepadButtons.get(padIdx);
        if (prevBuf) {
          this.curGamepadButtons.set(padIdx, prevBuf);
        } else {
          this.curGamepadButtons.set(padIdx, new Array<boolean>(curBuf.length).fill(false));
        }
        this.prevGamepadButtons.set(padIdx, curBuf);
      });
    }

    this.frameGamepads = null;
    this.prevTouchBombHeld = this.touchBombHeld;
    this.prevTouchActionHeld = this.touchActionHeld;
    this.prevTouchGloveHeld = this.touchGloveHeld;
    this.touchBomb = false;
    this.touchAction = false;
    this.touchGlove = false;
    this.touchPunch = false;
    this.touchSpecial = false;
    this.touchMount = false;
  }

  public dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.handleKeyDown);
      window.removeEventListener('keyup', this.handleKeyUp);
      window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
      window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
    }
  }
}

export const inputManager = new InputManager();

/**
 * Intelligently returns a unique input device for a player slot (P1..P6),
 * distributing connected gamepads in connection order without overlap!
 */
export function getSmartDefaultDevice(
  playerId: number,
  isAi: boolean,
  existingDevices: Record<number, InputDevice> = {}
): InputDevice {
  if (isAi) return 'cpu';

  const connectedPads = inputManager.getConnectedGamepads();
  const usedDevices = new Set(
    Object.entries(existingDevices)
      .filter(([pId, dev]) => Number(pId) !== playerId && dev !== 'cpu')
      .map(([_, dev]) => dev)
  );

  // Assign N-th connected pad in connection order to Player N (0-indexed)
  const orderedPad = connectedPads[playerId - 1];
  if (orderedPad) {
    const devKey = `gamepad_${orderedPad.index}` as InputDevice;
    if (!usedDevices.has(devKey)) {
      return devKey;
    }
  }

  // Player 1 defaults to Primary Keyboard if no dedicated pad 1
  if (playerId === 1 && !usedDevices.has('keyboard_1')) {
    return 'keyboard_1';
  }

  // Fallback: assign any unused connected gamepad
  for (const pad of connectedPads) {
    const devKey = `gamepad_${pad.index}` as InputDevice;
    if (!usedDevices.has(devKey)) {
      return devKey;
    }
  }

  // Fallback to distinct keyboard layouts
  if (playerId === 2 && !usedDevices.has('keyboard_2')) return 'keyboard_2';
  if (playerId === 3 && !usedDevices.has('keyboard_3')) return 'keyboard_3';
  if (!usedDevices.has('touch')) return 'touch';

  return playerId === 1 ? 'keyboard_1' : 'keyboard_2';
}
