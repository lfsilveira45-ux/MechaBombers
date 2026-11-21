import * as THREE from 'three';
import { MountType } from '../../game/types';

export interface MountAnimateOptions {
  /** True when the mount is actively firing its ability in battle (opens Bazooka/Solleon/Borealis mouth cannon/jaw, surges Mogumogu drill) */
  attackActive?: boolean;
  /** True when rendered in gameplay arena (keeps Bazooka mouth closed unless attackActive is true) */
  inGame?: boolean;
  /** Normalized 0..1 progress of Aoba's vertical jump */
  jumpProgress?: number;
}

export function animateMountMesh(
  mountGroup: THREE.Group,
  mountType: MountType,
  isMoving: boolean,
  time: number,
  options?: MountAnimateOptions
): void {
  let parts = mountGroup.userData.animParts as Record<string, THREE.Object3D | undefined> | undefined;
  if (!parts) {
    parts = {
      leftLeg: mountGroup.getObjectByName('leftLeg'),
      rightLeg: mountGroup.getObjectByName('rightLeg'),
      frontLeftLeg: mountGroup.getObjectByName('frontLeftLeg'),
      frontRightLeg: mountGroup.getObjectByName('frontRightLeg'),
      backLeftLeg: mountGroup.getObjectByName('backLeftLeg'),
      backRightLeg: mountGroup.getObjectByName('backRightLeg'),
      leftArm: mountGroup.getObjectByName('leftArm'),
      rightArm: mountGroup.getObjectByName('rightArm'),
      leftWing: mountGroup.getObjectByName('leftWing'),
      rightWing: mountGroup.getObjectByName('rightWing'),
      tail: mountGroup.getObjectByName('tail'),
      head: mountGroup.getObjectByName('head'),
      jaw: mountGroup.getObjectByName('jaw'),
      internalCannon: mountGroup.getObjectByName('internalCannon'),
      drill: mountGroup.getObjectByName('drill'),
      mane: mountGroup.getObjectByName('mane'),
      cannon: mountGroup.getObjectByName('cannon'),
      cannonBarrel: mountGroup.getObjectByName('cannonBarrel'),
      leftTread: mountGroup.getObjectByName('leftTread'),
      rightTread: mountGroup.getObjectByName('rightTread'),
    };
    const roadWheels: THREE.Object3D[] = [];
    mountGroup.traverse((obj) => {
      if (obj.name.startsWith('roadWheel_')) {
        roadWheels.push(obj);
      }
    });
    mountGroup.userData.roadWheels = roadWheels;
    mountGroup.userData.animParts = parts;
  }

  const strideFreq = isMoving ? 15 : 2.8;
  const strideAmp = isMoving ? 0.44 : 0.045;
  const walkCycle = Math.sin(time * strideFreq);

  if (mountType === 'blue_raptor') {
    const { leftLeg, rightLeg, leftArm, rightArm, tail, head, jaw } = parts;
    if (options?.jumpProgress !== undefined) {
      const jp = Math.sin(options.jumpProgress * Math.PI);
      if (leftLeg) leftLeg.rotation.x = -0.35 + jp * 0.78;
      if (rightLeg) rightLeg.rotation.x = -0.22 + jp * 0.62;
      if (leftArm) leftArm.rotation.x = -0.75 * jp;
      if (rightArm) rightArm.rotation.x = -0.75 * jp;
      if (tail) {
        tail.rotation.y = 0;
        tail.rotation.x = -0.34 * jp;
      }
      if (head) head.rotation.x = -0.28 * jp;
      if (jaw) jaw.rotation.x = -0.38 * jp;
    } else {
      if (leftLeg) leftLeg.rotation.x = walkCycle * strideAmp;
      if (rightLeg) rightLeg.rotation.x = -walkCycle * strideAmp;
      if (leftArm) leftArm.rotation.x = -walkCycle * strideAmp * 0.55;
      if (rightArm) rightArm.rotation.x = walkCycle * strideAmp * 0.55;
      if (tail) {
        tail.rotation.x = 0;
        tail.rotation.y = Math.sin(time * (isMoving ? 10 : 3.2)) * 0.22;
      }
      if (head) head.rotation.x = Math.sin(time * 5.5) * 0.05;
      if (jaw) {
        jaw.rotation.x = isMoving ? -(0.06 + Math.abs(Math.sin(time * 11)) * 0.14) : -Math.max(0, Math.sin(time * 2.2)) * 0.06;
      }
    }
  } else if (mountType === 'green_turtle') {
    const { frontLeftLeg: fl, frontRightLeg: fr, backLeftLeg: bl, backRightLeg: br, head, cannon } = parts;
    if (fl) fl.rotation.x = walkCycle * strideAmp * 0.65;
    if (fr) fr.rotation.x = -walkCycle * strideAmp * 0.65;
    if (bl) bl.rotation.x = -walkCycle * strideAmp * 0.65;
    if (br) br.rotation.x = walkCycle * strideAmp * 0.65;
    if (head) head.position.z = -0.30 + Math.sin(time * (isMoving ? 8 : 2.5)) * 0.025;
    if (cannon) {
      cannon.rotation.x = 0.038 + Math.sin(time * (isMoving ? 6 : 2)) * 0.024 + (options?.attackActive ? 0.08 : 0);
      cannon.position.z = 0.065 + (options?.attackActive ? 0.045 : 0);
    }
  } else if (mountType === 'pink_digger') {
    const { drill, leftArm, rightArm } = parts;
    const roadWheels = mountGroup.userData.roadWheels as THREE.Object3D[] | undefined;
    if (drill) {
      drill.rotation.z = time * (options?.attackActive ? 54 : isMoving ? 24 : 7);
      drill.position.z = -0.232 - (options?.attackActive ? 0.065 + Math.sin(time * 32) * 0.03 : 0);
    }
    if (leftArm) leftArm.rotation.x = Math.sin(time * (isMoving ? 14 : 4)) * 0.22;
    if (rightArm) rightArm.rotation.x = -Math.sin(time * (isMoving ? 14 : 4)) * 0.22;
    if (roadWheels) {
      const spin = time * (isMoving ? 14 : 3.5);
      for (let i = 0; i < roadWheels.length; i++) {
        roadWheels[i].rotation.x = spin;
      }
    }
  } else if (mountType === 'red_flyer') {
    const { frontLeftLeg: fl, frontRightLeg: fr, backLeftLeg: bl, backRightLeg: br, head, jaw, internalCannon } = parts;
    const hopCycle = Math.sin(time * (isMoving ? 13 : 2.4));

    if (fl) fl.rotation.x = isMoving ? hopCycle * 0.38 : 0;
    if (fr) fr.rotation.x = isMoving ? hopCycle * 0.38 : 0;
    if (bl) bl.rotation.x = isMoving ? -hopCycle * 0.42 : 0;
    if (br) br.rotation.x = isMoving ? -hopCycle * 0.42 : 0;
    if (head) head.rotation.x = isMoving ? Math.sin(time * 13) * 0.06 : Math.sin(time * 2.4) * 0.025;

    let openAmount = 0;
    if (options?.attackActive) {
      openAmount = 1.0;
    } else if (!options?.inGame) {
      const cycle = time % 5.0;
      if (cycle > 2.4 && cycle < 4.5) {
        const sub = (cycle - 2.4) / 2.1;
        openAmount = Math.sin(sub * Math.PI);
        openAmount = Math.min(1, openAmount * 1.45);
      }
    }

    if (jaw) {
      jaw.rotation.x = -0.82 * openAmount;
    }
    if (internalCannon) {
      if (openAmount > 0.08) {
        internalCannon.visible = true;
        const deploy = Math.min(1, (openAmount - 0.08) / 0.45);
        internalCannon.scale.setScalar(0.15 + deploy * 0.85);
        internalCannon.position.set(0, -0.028 * deploy, 0.04 - deploy * 0.075);
      } else {
        internalCannon.visible = false;
        internalCannon.scale.setScalar(0.01);
        internalCannon.position.set(0, -0.015, 0.05);
      }
    }
  } else if (mountType === 'golden_lion') {
    const { frontLeftLeg: fl, frontRightLeg: fr, backLeftLeg: bl, backRightLeg: br, tail, mane, head, jaw } = parts;
    if (fl) fl.rotation.x = walkCycle * strideAmp;
    if (fr) fr.rotation.x = -walkCycle * strideAmp;
    if (bl) bl.rotation.x = -walkCycle * strideAmp;
    if (br) br.rotation.x = walkCycle * strideAmp;
    if (tail) tail.rotation.y = Math.sin(time * (isMoving ? 9 : 3)) * 0.28;

    if (options?.attackActive) {
      if (head) head.rotation.x = 0.22;
      if (jaw) jaw.rotation.x = -0.72;
      if (mane) {
        const roarPulse = 1.18 + Math.sin(time * 28) * 0.08;
        mane.scale.set(roarPulse, roarPulse, 1);
      }
    } else {
      if (head) head.rotation.x = Math.sin(time * 4) * 0.04;
      if (jaw) jaw.rotation.x = 0;
      if (mane) {
        const pulse = 1.0 + Math.sin(time * 8) * 0.035;
        mane.scale.set(pulse, pulse, 1);
      }
    }
  } else if (mountType === 'frost_dragon') {
    const { leftWing, rightWing, tail, frontLeftLeg: fl, frontRightLeg: fr, backLeftLeg: bl, backRightLeg: br, head, jaw } = parts;
    const flapSpeed = isMoving ? 14 : 4.2;
    const flapAmp = isMoving ? 0.34 : 0.14;
    const wingFlap = options?.attackActive ? 0.42 : Math.sin(time * flapSpeed) * flapAmp;

    if (leftWing) leftWing.rotation.z = wingFlap;
    if (rightWing) rightWing.rotation.z = -wingFlap;
    if (tail) tail.rotation.y = Math.sin(time * 6.5) * 0.24;
    if (fl) fl.rotation.x = walkCycle * strideAmp * 0.8;
    if (fr) fr.rotation.x = -walkCycle * strideAmp * 0.8;
    if (bl) bl.rotation.x = -walkCycle * strideAmp * 0.8;
    if (br) br.rotation.x = walkCycle * strideAmp * 0.8;
    if (options?.attackActive) {
      if (head) head.rotation.x = 0.14;
      if (jaw) jaw.rotation.x = -0.64;
    } else {
      if (head) head.rotation.x = Math.sin(time * 2.5) * 0.03;
      if (jaw) jaw.rotation.x = 0;
    }
  } else if (mountType === 'shadow_panther') {
    const { frontLeftLeg: fl, frontRightLeg: fr, backLeftLeg: bl, backRightLeg: br, tail, head } = parts;
    if (fl) fl.rotation.x = walkCycle * strideAmp * 1.05;
    if (fr) fr.rotation.x = -walkCycle * strideAmp * 1.05;
    if (bl) bl.rotation.x = -walkCycle * strideAmp * 1.05;
    if (br) br.rotation.x = walkCycle * strideAmp * 1.05;
    if (head) head.rotation.y = Math.sin(time * 2.2) * 0.08;
    if (tail) {
      tail.rotation.y = Math.sin(time * (isMoving ? 11 : 4)) * 0.34;
      tail.rotation.z = Math.cos(time * (isMoving ? 9 : 3)) * 0.14;
    }
  }
}
