import { MountType } from '../../game/types';

export interface MountSeatConfig {
  /** World-space Y height where the mount's saddle cushion top supports the robot pelvis */
  pelvisWorldY: number;
  /** World-space forward (+Z) offset of the saddle center when facing +Z */
  seatWorldZ: number;
  /** Forward leg pitch (rad) so boot soles land cleanly on footrest stirrups */
  legPitch: number;
  /** Lateral leg splay (rad) matching each mount's hull width and stirrup spread */
  legSplay: number;
}

/**
 * Exact sculpted saddle world-space seat coordinates (root scale 1.98 * container scale 1.06 = 2.0988, 1.50x mounts).
 */
export function getMountSeatConfig(mountType: MountType): MountSeatConfig {
  switch (mountType) {
    case 'blue_raptor':
      return { pelvisWorldY: 0.899, seatWorldZ: -0.095, legPitch: 0.78, legSplay: 0.28 };
    case 'green_turtle':
      return { pelvisWorldY: 0.911, seatWorldZ: -0.185, legPitch: 0.78, legSplay: 0.44 };
    case 'pink_digger':
      return { pelvisWorldY: 0.873, seatWorldZ: -0.185, legPitch: 0.78, legSplay: 0.42 };
    case 'red_flyer':
      return { pelvisWorldY: 0.884, seatWorldZ: -0.237, legPitch: 0.76, legSplay: 0.42 };
    case 'golden_lion':
      return { pelvisWorldY: 0.879, seatWorldZ: -0.256, legPitch: 0.78, legSplay: 0.34 };
    case 'frost_dragon':
      return { pelvisWorldY: 1.023, seatWorldZ: -0.110, legPitch: 0.78, legSplay: 0.34 };
    case 'shadow_panther':
      // torso(0, 0.252, 0.016) + pilotSeat(0, 0.108, 0.038) + cushionTop(y=+0.016, z=-0.004) = (0.376, 0.050) * 2.0988
      return { pelvisWorldY: 0.789, seatWorldZ: -0.105, legPitch: 0.78, legSplay: 0.30 };
    default:
      return { pelvisWorldY: 0.899, seatWorldZ: -0.095, legPitch: 0.78, legSplay: 0.28 };
  }
}
