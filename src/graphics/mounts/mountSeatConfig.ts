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
      return { pelvisWorldY: 1.239, seatWorldZ: 0.053, legPitch: 0.78, legSplay: 0.42 };
    case 'pink_digger':
      return { pelvisWorldY: 0.866, seatWorldZ: -0.074, legPitch: 0.78, legSplay: 0.31 };
    case 'red_flyer':
      return { pelvisWorldY: 0.899, seatWorldZ: -0.200, legPitch: 0.78, legSplay: 0.36 };
    case 'golden_lion':
      return { pelvisWorldY: 0.854, seatWorldZ: -0.206, legPitch: 0.78, legSplay: 0.30 };
    case 'frost_dragon':
      return { pelvisWorldY: 0.824, seatWorldZ: -0.074, legPitch: 0.78, legSplay: 0.28 };
    case 'shadow_panther':
      return { pelvisWorldY: 0.773, seatWorldZ: -0.095, legPitch: 0.78, legSplay: 0.28 };
    default:
      return { pelvisWorldY: 0.899, seatWorldZ: -0.095, legPitch: 0.78, legSplay: 0.28 };
  }
}
