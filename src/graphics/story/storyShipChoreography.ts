/**
 * MechaBombers - Bomber-One Multi-Crew Cockpit Seating & Starboard Ramp Choreography
 *
 * Shared deterministic pose math (zero GC per frame) used by both the 3D ship
 * cabin layout and `characterAnimator.ts` so every human player is visibly
 * seated inside Bomber-One's panoramic glass canopy during flight, steps down
 * from their seat on touchdown, walks to the right-side (+Z) boarding hatch,
 * and walks visibly all the way down the starboard ramp onto the ground.
 */

import type { StoryRuntimeState } from '../../game/story/storyTypes';

export const STORY_LANDING_DURATION = 3.8;
export const STORY_BOARDING_DURATION = 0.72;
export const STORY_TAKEOFF_DURATION = 1.65;

/**
 * Normalized landing sub-phase boundaries inside `landingProgress` (0..1):
 * - 0.00 -> 0.42: Descent glide, wheeled gear extension & touchdown (players seated inside canopy)
 * - 0.42 -> 0.56: Starboard (+Z) descending ramp unfolds smoothly (players stand & turn toward hatch)
 * - 0.56 -> 1.00: Crew visibly exits seats -> walks to starboard hatch -> descends right ramp -> steps to spawn!
 */
export const LANDING_TOUCHDOWN_T = 0.42;
export const LANDING_RAMP_OPEN_T = 0.56;

export const BOMBER_ONE_REST_Y = 0.26;
export const BOMBER_ONE_STARBOARD_HATCH_X = 1.06;
export const BOMBER_ONE_STARBOARD_HATCH_Z = 1.18;

/**
 * Local coordinates inside `shipVessel` (facing +X East; +Z is starboard/right) for up to 6 visible crew seats.
 * Arranged in 2 staggered elevated rows under the large transparent panoramic canopy so
 * every character reads cleanly from the elevated 3/4 camera angle.
 */
export const BOMBER_ONE_CABIN_SEATS: ReadonlyArray<{ x: number; y: number; z: number }> = [
  { x: 1.32, y: 1.44, z: -0.36 }, // P1 Pilot (front-port)
  { x: 1.32, y: 1.44, z: 0.34 },  // P2 Co-Pilot (front-starboard)
  { x: 0.54, y: 1.50, z: -0.50 }, // P3 Mid-port
  { x: 0.54, y: 1.50, z: 0.42 },  // P4 Mid-starboard
  { x: -0.22, y: 1.54, z: -0.36 }, // P5 Aft-port
  { x: -0.22, y: 1.54, z: 0.34 },  // P6 Aft-starboard
];

export interface StoryPlayerShipPose {
  active: boolean;
  visible: boolean;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  isWalking: boolean;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Transforms a ship-local point `(lx, ly, lz)` into world coordinates matching
 * `updateBomberOneVisuals` (`shipVessel.position.set(forwardOffset, 0.26 + altitude, 0)`,
 * `shipVessel.rotation.z = -pitch`).
 */
function shipLocalToWorld(
  story: StoryRuntimeState,
  lx: number,
  ly: number,
  lz: number,
  out: StoryPlayerShipPose
): void {
  const pitch = -story.ship.pitch;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const rx = lx * cosP - ly * sinP;
  const ry = lx * sinP + ly * cosP;
  out.x = story.ship.x + story.ship.forwardOffset + rx;
  out.y = BOMBER_ONE_REST_Y + story.ship.altitude + ry;
  out.z = story.ship.y + lz;
}

/**
 * Computes the exact 3D pose of a human player during Bomber-One flight, boarding,
 * landing, cabin egress, and right-side (+Z) ramp walkout.
 */
export function computeStoryPlayerShipPose(
  story: StoryRuntimeState,
  playerIndex: number,
  totalHumans: number,
  spawnX: number,
  spawnY: number,
  isBoarded: boolean,
  out: StoryPlayerShipPose
): StoryPlayerShipPose {
  const seat = BOMBER_ONE_CABIN_SEATS[playerIndex % BOMBER_ONE_CABIN_SEATS.length];
  const phase = story.phase;

  // Seated riding inside Bomber-One cockpit during boarding, takeoff, transition, or while already boarded
  if (
    isBoarded ||
    phase === 'boarding' ||
    phase === 'takeoff' ||
    phase === 'ready_for_bridge' ||
    phase === 'ready_for_sector'
  ) {
    shipLocalToWorld(story, seat.x, seat.y, seat.z, out);
    out.active = true;
    out.visible = true;
    out.rotY = Math.PI * 0.5; // Facing forward (+X East)
    out.scale = 0.72;
    out.isWalking = false;
    return out;
  }

  // Landing sequence: seated descent -> starboard ramp unfolds -> step down from seat -> walk down right ramp!
  if (phase === 'landing') {
    const prog = clamp01(story.landingProgress ?? 0);
    out.active = true;

    // 1. Airborne descent & touchdown — all players clearly visible seated in the glass cockpit
    if (prog < LANDING_TOUCHDOWN_T) {
      shipLocalToWorld(story, seat.x, seat.y, seat.z, out);
      out.visible = true;
      out.rotY = Math.PI * 0.5;
      out.scale = 0.72;
      out.isWalking = false;
      return out;
    }

    // 2. Touchdown & right-side (+Z) ramp opens — pilots unbuckle, rise slightly & turn toward starboard hatch
    if (prog < LANDING_RAMP_OPEN_T) {
      const standT = smoothstep(
        (prog - LANDING_TOUCHDOWN_T) / (LANDING_RAMP_OPEN_T - LANDING_TOUCHDOWN_T)
      );
      shipLocalToWorld(story, seat.x, seat.y + standT * 0.06, seat.z, out);
      out.visible = true;
      out.rotY = Math.PI * 0.5 * (1 - standT * 0.75);
      out.scale = 0.72 + standT * 0.06;
      out.isWalking = false;
      return out;
    }

    // 3. Staggered crew walkout:
    //    (3a) walk from cockpit seat across cabin deck down to starboard doorway threshold
    //    (3b) walk visibly out & down the sloped right-side (+Z) ramp to pad/floor level
    //    (3c) step cleanly from ramp foot to individual spawn tile
    const disProg = clamp01((prog - LANDING_RAMP_OPEN_T) / (1 - LANDING_RAMP_OPEN_T));
    const count = Math.max(1, totalHumans);
    const staggerSpan = Math.min(0.36, (count - 1) * 0.08);
    const slotStart = count > 1 ? (playerIndex / (count - 1)) * staggerSpan : 0;
    const slotDur = 1 - staggerSpan;
    const localT = (disProg - slotStart) / Math.max(0.28, slotDur);

    const laneX =
      count > 1 ? ((playerIndex % 2 === 0 ? -0.18 : 0.18) + (playerIndex - (count - 1) * 0.5) * 0.04) : 0;
    const hatchLocalX = BOMBER_ONE_STARBOARD_HATCH_X + laneX;
    const hatchLocalZ = BOMBER_ONE_STARBOARD_HATCH_Z;
    const rampStartWorldZ = story.ship.y + hatchLocalZ;
    const rampEndWorldZ = story.ship.rampY;
    const rampStartWorldX = story.ship.x + hatchLocalX;
    const rampEndWorldX = story.ship.rampX + laneX * 0.85;
    const padFloorY = story.isShipInterior ? 0.09 : 0.24;

    if (localT <= 0) {
      shipLocalToWorld(story, seat.x, seat.y + 0.06, seat.z, out);
      out.visible = true;
      out.rotY = Math.atan2(hatchLocalX - seat.x, hatchLocalZ - seat.z);
      out.scale = 0.78;
      out.isWalking = false;
      return out;
    }

    if (localT >= 1) {
      out.x = spawnX;
      out.y = 0;
      out.z = spawnY;
      out.visible = true;
      out.rotY = 0; // Facing South (+Z) ready to explore
      out.scale = 1.0;
      out.isWalking = false;
      return out;
    }

    if (localT < 0.34) {
      // Step 3a: Walk across cabin floor & step down through starboard hatchway onto top of ramp
      const u = smoothstep(localT / 0.34);
      const lx = seat.x + (hatchLocalX - seat.x) * u;
      // Smoothly drop from elevated seat level (1.44..1.54) onto floor (1.22) and step to ramp top (0.62)
      const ly =
        u < 0.55
          ? seat.y + (1.20 - seat.y) * (u / 0.55)
          : 1.20 + (0.58 - 1.20) * ((u - 0.55) / 0.45);
      const lz = seat.z + (hatchLocalZ - seat.z) * u;
      shipLocalToWorld(story, lx, ly, lz, out);
      out.visible = true;
      out.rotY = Math.atan2(hatchLocalX - seat.x, hatchLocalZ - seat.z);
      out.scale = 0.78 + u * 0.12;
      out.isWalking = true;
      return out;
    }

    if (localT < 0.78) {
      // Step 3b: Walk visibly OUT and DOWN the right-side (+Z) boarding ramp onto the landing pad!
      const u = smoothstep((localT - 0.34) / 0.44);
      const topWorldY = BOMBER_ONE_REST_Y + 0.58;
      out.x = rampStartWorldX + (rampEndWorldX - rampStartWorldX) * u;
      out.y = topWorldY + (padFloorY - topWorldY) * u;
      out.z = rampStartWorldZ + (rampEndWorldZ - rampStartWorldZ) * u;
      out.visible = true;
      out.rotY = Math.atan2(rampEndWorldX - rampStartWorldX, rampEndWorldZ - rampStartWorldZ);
      out.scale = 0.90 + u * 0.10;
      out.isWalking = true;
      return out;
    }

    // Step 3c: Walk cleanly off pad edge onto individual spawn tile
    const u = smoothstep((localT - 0.78) / 0.22);
    out.x = rampEndWorldX + (spawnX - rampEndWorldX) * u;
    out.y = padFloorY * (1 - u);
    out.z = rampEndWorldZ + (spawnY - rampEndWorldZ) * u;
    out.visible = true;
    out.rotY = Math.atan2(spawnX - rampEndWorldX, spawnY - rampEndWorldZ);
    out.scale = 1.0;
    out.isWalking = true;
    return out;
  }

  out.active = false;
  out.visible = true;
  out.scale = 1.0;
  out.isWalking = false;
  return out;
}
