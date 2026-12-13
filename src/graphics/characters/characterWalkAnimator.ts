/**
 * MechaBombers - Dedicated Character Walk & Idle Animation Library
 * Gives every single character (Vektor, Bastion, Sprout, Prism, Fuse, Aegis,
 * Hopper, Echo, Clamp, Nova) a distinct biomechanical walk gait and idle quirk
 * shared seamlessly across battle gameplay and 3D UI showcases.
 */

import * as THREE from 'three';
import { CharacterId } from '../../game/types';
import { applyHopperSpringLeg, HOPPER_SPRING_HEIGHT } from './robotShared';
import { type ClampRigRefs, updateClampCranePistons } from './clampModel';
import { type NovaRigRefs } from './novaModel';

export interface CharacterAnimParts {
  head?: THREE.Object3D | null;
  torso?: THREE.Object3D | null;
  leftArm?: THREE.Object3D | null;
  rightArm?: THREE.Object3D | null;
  leftLeg?: THREE.Object3D | null;
  rightLeg?: THREE.Object3D | null;
  leftEar?: THREE.Object3D | null;
  rightEar?: THREE.Object3D | null;
  leftHorn?: THREE.Object3D | null;
  rightHorn?: THREE.Object3D | null;
  dishGroup?: THREE.Object3D | null;
  sproutTop?: THREE.Object3D | null;
  leafStem?: THREE.Object3D | null;
  leftLeaf?: THREE.Object3D | null;
  rightLeaf?: THREE.Object3D | null;
  aegisKiteShield?: THREE.Object3D | null;
  clampCrane?: THREE.Object3D | null;
  clampClaw?: THREE.Object3D | null;
  clampLeftJaw?: THREE.Object3D | null;
  clampRightJaw?: THREE.Object3D | null;
  clampRig?: ClampRigRefs | null;
  novaRig?: NovaRigRefs | null;
}

export interface CharacterWalkOptions {
  overrideArms?: boolean;
  overrideLegs?: boolean;
  overrideHead?: boolean;
  overrideClamp?: boolean;
}

export interface CharacterWalkMotionResult {
  bounceY: number;
  bodyPitchX: number;
  bodyRollZ: number;
}

export interface CharacterIdleMotionResult {
  offsetY: number;
  bodyPitchX: number;
  bodyRollZ: number;
}

export function extractCharacterAnimParts(root: THREE.Object3D): CharacterAnimParts {
  const head = root.getObjectByName('head') || null;
  return {
    head,
    torso: root.getObjectByName('torso') || null,
    leftArm: root.getObjectByName('leftArm') || null,
    rightArm: root.getObjectByName('rightArm') || null,
    leftLeg: root.getObjectByName('leftLeg') || null,
    rightLeg: root.getObjectByName('rightLeg') || null,
    leftEar: head?.getObjectByName('leftEar') || null,
    rightEar: head?.getObjectByName('rightEar') || null,
    leftHorn: head?.getObjectByName('leftHorn') || null,
    rightHorn: head?.getObjectByName('rightHorn') || null,
    dishGroup: head?.getObjectByName('dishGroup') || null,
    sproutTop: head?.getObjectByName('sproutTop') || null,
    leafStem: head?.getObjectByName('leafStem') || null,
    leftLeaf: head?.getObjectByName('leftLeaf') || null,
    rightLeaf: head?.getObjectByName('rightLeaf') || null,
    aegisKiteShield: root.getObjectByName('aegisKiteShield') || null,
    clampCrane: root.getObjectByName('clamp_scorpion_crane') || null,
    clampClaw: root.getObjectByName('clamp_claw') || null,
    clampLeftJaw: root.getObjectByName('LeftJaw') || null,
    clampRightJaw: root.getObjectByName('RightJaw') || null,
    clampRig: (root.userData?.clampRig as ClampRigRefs | undefined) || null,
    novaRig: (root.userData?.novaRig as NovaRigRefs | undefined) || null,
  };
}

/**
 * Resets upper-body & signature bone rotations back to clean neutral stance
 * when stopping from a walk or entering special overrides (mount, death, etc.).
 */
export function resetCharacterWalkPosture(
  parts: CharacterAnimParts,
  options?: { keepHead?: boolean; keepArms?: boolean; keepLegs?: boolean; keepClamp?: boolean }
): void {
  if (parts.torso) {
    parts.torso.rotation.set(0, 0, 0);
    parts.torso.scale.set(1, 1, 1);
  }
  if (parts.head && !options?.keepHead) {
    parts.head.rotation.set(0, 0, 0);
  }
  if (!options?.keepLegs) {
    if (parts.leftLeg) {
      applyHopperSpringLeg(parts.leftLeg, 1);
      parts.leftLeg.rotation.set(0, 0, 0);
    }
    if (parts.rightLeg) {
      applyHopperSpringLeg(parts.rightLeg, 1);
      parts.rightLeg.rotation.set(0, 0, 0);
    }
  }
  if (parts.leftEar) parts.leftEar.rotation.set(-0.16, 0.10, 0.34);
  if (parts.rightEar) parts.rightEar.rotation.set(-0.16, -0.10, -0.34);
  if (!options?.keepArms) {
    if (parts.leftArm) parts.leftArm.rotation.set(0, 0, 0);
    if (parts.rightArm) parts.rightArm.rotation.set(0, 0, 0);
  }
  if (parts.sproutTop) {
    parts.sproutTop.rotation.set(0, 0, 0);
  }
  if (parts.leafStem) {
    parts.leafStem.rotation.set(0, 0, 0);
  }
  if (parts.leftLeaf) {
    parts.leftLeaf.rotation.set(0, 0, 0);
  }
  if (parts.rightLeaf) {
    parts.rightLeaf.rotation.set(0, 0, 0);
  }
  if (parts.aegisKiteShield) {
    parts.aegisKiteShield.rotation.set(0.04, -0.42, 0);
  }
  if (parts.leftHorn) {
    parts.leftHorn.rotation.set(0, 0, 0);
  }
  if (parts.rightHorn) {
    parts.rightHorn.rotation.set(0, 0, 0);
  }
  if (parts.dishGroup) {
    parts.dishGroup.rotation.set(0.32, 0.06, -0.34);
  }
  if (parts.clampCrane && !options?.keepClamp) {
    parts.clampCrane.rotation.set(0, 0, 0);
  }
  if (parts.clampRig && !options?.keepClamp) {
    parts.clampRig.segB.rotation.set(0, 0, 0);
    updateClampCranePistons(parts.clampRig, 0);
    parts.clampRig.clawHead.rotation.set(0.04, -0.06, 0.04);
    parts.clampRig.leftJaw.rotation.set(0, 0, 0);
    parts.clampRig.rightJaw.rotation.set(0, 0, 0);
  }
  if (parts.novaRig) {
    const nRig = parts.novaRig;
    const lr = nRig.baseLauncherRot;
    const ar = nRig.baseAntennaRot;
    nRig.leftLauncher.rotation.set(lr.x, -lr.y, -lr.z);
    nRig.rightLauncher.rotation.set(lr.x, lr.y, lr.z);
    nRig.leftDoor.rotation.set(0, 0, 0);
    nRig.rightDoor.rotation.set(0, 0, 0);
    nRig.leftAntenna.rotation.set(ar.x, -ar.y, ar.z);
    nRig.rightAntenna.rotation.set(ar.x, ar.y, -ar.z);
    nRig.solarChestCore.scale.setScalar(1);
    const missileY = [0.114, 0.024, -0.066];
    for (let i = 0; i < 3; i++) {
      nRig.leftMissiles[i].position.set(-0.088, missileY[i], 0);
      nRig.leftMissiles[i].scale.setScalar(1);
      nRig.leftMissiles[i].visible = true;
      nRig.rightMissiles[i].position.set(0.088, missileY[i], 0);
      nRig.rightMissiles[i].scale.setScalar(1);
      nRig.rightMissiles[i].visible = true;
    }
  }
}

/**
 * Dedicated per-character walk cycle.
 * Positive leg rotation.x swings leg backward (-Z); negative swings leg forward (+Z).
 * Negative arm rotation.x swings arm forward (+Z).
 */
export function animateCharacterWalk(
  charId: CharacterId,
  time: number,
  parts: CharacterAnimParts,
  options?: CharacterWalkOptions
): CharacterWalkMotionResult {
  const {
    head,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEar,
    rightEar,
    leftHorn,
    rightHorn,
    dishGroup,
    sproutTop,
    leafStem,
    leftLeaf,
    rightLeaf,
    aegisKiteShield,
  } = parts;

  const moveArms = !options?.overrideArms;
  const moveLegs = !options?.overrideLegs;
  const moveHead = !options?.overrideHead;

  let bounceY = 0;
  let bodyPitchX = 0;
  let bodyRollZ = 0;

  switch (charId) {
    case 'vektor': {
      // Lean cyber-sprint: athletic forward pitch, crisp knee drive, tucked sprint arms
      const f = 18.5;
      const p = time * f;
      const s = Math.sin(p);
      const c2 = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = c2 * 0.068;
      bodyPitchX = 0.08;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.74, 0, 0);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.74, 0, 0);
        }
      }
      if (moveArms) {
        if (leftArm) leftArm.rotation.set(-0.32 - s * 0.72, 0.14, -0.14);
        if (rightArm) rightArm.rotation.set(-0.32 + s * 0.72, -0.14, 0.14);
      }
      if (torso) {
        torso.rotation.set(0.12, -s * 0.13, s * 0.04);
        torso.scale.set(1, 1, 1);
      }
      if (moveHead && head) {
        head.rotation.set(-0.06, s * 0.05, 0);
      }
      break;
    }

    case 'bastion': {
      // Heavy Forge Juggernaut Stomp: slower, weighty stride with broad shoulder roll & horn tremor
      const f = 11.4;
      const p = time * f;
      const s = Math.sin(p);
      // Heavy flat-footed plant wave
      const plant = Math.sin(p) + 0.18 * Math.sin(p * 3);
      const impact = 1 - Math.abs(s);
      bounceY = impact * 0.036;
      bodyRollZ = s * 0.048;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(plant * 0.44, 0, -0.07);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-plant * 0.44, 0, 0.07);
        }
      }
      if (moveArms) {
        // Wide arm flare so giant spiked pauldrons and heavy gauntlets clear the chest cleanly
        if (leftArm) leftArm.rotation.set(-s * 0.38, 0, -0.26);
        if (rightArm) rightArm.rotation.set(s * 0.38, 0, 0.26);
      }
      if (torso) {
        torso.rotation.set(0.08, -s * 0.09, s * 0.075);
        torso.scale.set(1.015, 0.99 + impact * 0.02, 1.015);
      }
      if (moveHead && head) {
        head.rotation.set(0.04 + impact * 0.035, s * 0.035, -s * 0.03);
      }
      const hornTremor = Math.sin(p * 2) * 0.016;
      if (leftHorn) leftHorn.rotation.set(hornTremor, 0, -hornTremor * 0.5);
      if (rightHorn) rightHorn.rotation.set(hornTremor, 0, hornTremor * 0.5);
      break;
    }

    case 'sprout': {
      // Cheerful Botanical Skip: lively high-step prance + bouncing dual-leaf stalk
      const f = 15.8;
      const p = time * f;
      const s = Math.sin(p);
      const hop = Math.pow(0.5 - 0.5 * Math.cos(p * 2), 0.8);
      bounceY = hop * 0.088;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.64, 0, -0.04);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.64, 0, 0.04);
        }
      }
      if (moveArms) {
        if (leftArm) leftArm.rotation.set(-s * 0.62, 0, -0.20 - Math.max(0, -s) * 0.10);
        if (rightArm) rightArm.rotation.set(s * 0.62, 0, 0.20 + Math.max(0, s) * 0.10);
      }
      if (torso) {
        torso.rotation.set(0.04, -s * 0.10, s * 0.065);
        torso.scale.set(1, 1 + hop * 0.03, 1);
      }
      if (moveHead && head) {
        head.rotation.set(-0.02 - hop * 0.05, s * 0.06, -s * 0.06);
      }
      if (sproutTop) {
        sproutTop.rotation.set(-0.07 - hop * 0.16, 0, s * 0.14);
      }
      if (leafStem) {
        leafStem.rotation.set(Math.sin(p * 2 - 0.5) * 0.05, 0, Math.cos(p) * 0.04);
      }
      if (leftLeaf) {
        leftLeaf.rotation.set(Math.sin(p * 2 - 0.8) * 0.09, 0, -Math.sin(p * 2 - 0.6) * 0.11);
      }
      if (rightLeaf) {
        rightLeaf.rotation.set(Math.sin(p * 2 - 1.1) * 0.09, 0, Math.sin(p * 2 - 0.9) * 0.11);
      }
      break;
    }

    case 'prism': {
      // Royal Crystal Hover-Glide: poised aristocratic stride with smooth hover cushion
      const f = 14.2;
      const p = time * f;
      const s = Math.sin(p);
      const glide = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = 0.025 + glide * 0.032;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.50, 0, 0);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.50, 0, 0);
        }
      }
      if (moveArms) {
        // Elegant flared royal poise
        if (leftArm) leftArm.rotation.set(-0.10 - s * 0.34, 0, -0.24);
        if (rightArm) rightArm.rotation.set(-0.10 + s * 0.34, 0, 0.24);
      }
      if (torso) {
        torso.rotation.set(-0.03, -s * 0.07, s * 0.025);
        torso.scale.set(1, 1, 1);
      }
      if (moveHead && head) {
        head.rotation.set(-0.04, s * 0.04, 0);
      }
      break;
    }

    case 'fuse': {
      // Hyper Pyro Bomber Scurry: rapid high-cadence piston steps + hunched lean
      const f = 21.5;
      const p = time * f;
      const s = Math.sin(p);
      const hop = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = hop * 0.056;
      bodyPitchX = 0.07;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.66, 0, 0);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.66, 0, 0);
        }
      }
      if (moveArms) {
        if (leftArm) leftArm.rotation.set(-0.36 - s * 0.68, 0, -0.22);
        if (rightArm) rightArm.rotation.set(-0.36 + s * 0.68, 0, 0.22);
      }
      if (torso) {
        torso.rotation.set(0.16, -s * 0.14, s * 0.06);
        torso.scale.set(1, 1, 1);
      }
      if (moveHead && head) {
        head.rotation.set(0.06 + hop * 0.06, s * 0.07, 0);
      }
      break;
    }

    case 'aegis': {
      // Disciplined Shield Vanguard March: kite shield held forward-guarding, sturdy step
      const f = 13.8;
      const p = time * f;
      const s = Math.sin(p);
      const step = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = step * 0.038;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.54, 0, -0.04);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.54, 0, 0.04);
        }
      }
      if (moveArms) {
        // Left arm braces the golden kite shield across the front
        if (leftArm) leftArm.rotation.set(-0.56 - s * 0.14, 0.26, -0.16);
        if (rightArm) rightArm.rotation.set(s * 0.48, 0, 0.18);
      }
      if (aegisKiteShield) {
        aegisKiteShield.rotation.set(0.06, -0.46 + s * 0.06, 0);
      }
      if (torso) {
        torso.rotation.set(0.04, 0.12 - s * 0.06, s * 0.04);
        torso.scale.set(1, 1, 1);
      }
      if (moveHead && head) {
        head.rotation.set(0, -0.08 + s * 0.04, 0);
      }
      break;
    }

    case 'hopper': {
      // Elastic Spring-Coil Pogo Hop-Stride: true helical coil compression/stretch + ear flop!
      const f = 13.2;
      const p = time * f;
      const hop = 0.5 - 0.5 * Math.cos(p);
      const launchVel = Math.sin(p);
      const alt = Math.sin(p * 0.5);
      const springScaleY = 0.64 + hop * 0.56;
      bounceY = hop * 0.15 - Math.max(0, 1 - springScaleY) * HOPPER_SPRING_HEIGHT * 0.85;
      bodyPitchX = 0.06 - launchVel * 0.05;

      if (moveLegs) {
        if (leftLeg) {
          applyHopperSpringLeg(leftLeg, springScaleY);
          leftLeg.rotation.set(-0.16 + alt * 0.30 - hop * 0.18, 0, -0.04);
        }
        if (rightLeg) {
          applyHopperSpringLeg(rightLeg, springScaleY);
          rightLeg.rotation.set(-0.16 - alt * 0.30 - hop * 0.18, 0, 0.04);
        }
      }
      if (moveArms) {
        if (leftArm) leftArm.rotation.set(-0.56 + launchVel * 0.22, 0, -0.22);
        if (rightArm) rightArm.rotation.set(-0.56 + launchVel * 0.22, 0, 0.22);
      }
      if (torso) {
        torso.rotation.set(0.11 - hop * 0.09, -alt * 0.08, 0);
        torso.scale.set(1.03 - hop * 0.04, 0.96 + hop * 0.06, 1.03 - hop * 0.04);
      }
      if (moveHead && head) {
        head.rotation.set(-0.04 - launchVel * 0.06, alt * 0.05, 0);
      }
      // Articulated ears trail gracefully behind vertical acceleration
      const earTrail = Math.sin(p - 0.65);
      if (leftEar) leftEar.rotation.set(-0.16 + earTrail * 0.24, 0.10, 0.34 + earTrail * 0.10);
      if (rightEar) rightEar.rotation.set(-0.16 + earTrail * 0.24, -0.10, -0.34 - earTrail * 0.10);
      break;
    }

    case 'echo': {
      // Agile Cyber-Communications Recon Stride: crisp athletic march + stabilized radar dish sweep
      const f = 17.0;
      const p = time * f;
      const s = Math.sin(p);
      const step = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = step * 0.036;
      bodyPitchX = 0.055;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.64, 0, -0.03);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.64, 0, 0.03);
        }
      }
      if (moveArms) {
        if (leftArm) leftArm.rotation.set(-0.18 - s * 0.56, 0, -0.18);
        if (rightArm) rightArm.rotation.set(-0.18 + s * 0.56, 0, 0.18);
      }
      if (torso) {
        torso.rotation.set(0.08, -s * 0.11, s * 0.032);
        torso.scale.set(1, 1, 1);
      }
      if (moveHead && head) {
        head.rotation.set(-0.05, Math.sin(time * 3.6) * 0.09, 0);
      }
      if (dishGroup) {
        dishGroup.rotation.set(0.32 - step * 0.04, 0.06 + Math.sin(time * 4.5) * 0.42, -0.34);
      }
      break;
    }

    case 'clamp': {
      // Heavy Industrial Crane-Walker Stride: sturdy stomp + synchronized hydraulic crane bob
      const f = 13.8;
      const p = time * f;
      const s = Math.sin(p);
      const step = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = step * 0.044;
      bodyRollZ = s * 0.035;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.54, 0, -0.07);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.54, 0, 0.07);
        }
      }
      if (moveArms) {
        if (leftArm) leftArm.rotation.set(-s * 0.54, 0, -0.20);
        if (rightArm) rightArm.rotation.set(-0.16 + s * 0.36, 0, 0.24);
      }
      if (torso) {
        torso.rotation.set(0.09, -0.05 - s * 0.11, s * 0.06);
        torso.scale.set(1, 1, 1);
      }
      if (moveHead && head) {
        head.rotation.set(0.02, 0.04 + s * 0.05, 0);
      }
      if (!options?.overrideClamp && parts.clampRig) {
        const rig = parts.clampRig;
        const bobX = step * 0.06;
        rig.cranePivot.rotation.set(bobX, Math.sin(time * 2.4) * 0.025, 0);
        const segBRotX = -step * 0.05;
        rig.segB.rotation.set(segBRotX, 0, 0);
        updateClampCranePistons(rig, segBRotX);
        rig.clawHead.rotation.set(0.04 - bobX * 0.6, -0.06, 0.04);
        const jawSwing = 0.06 + step * 0.06;
        rig.leftJaw.rotation.set(0, 0, -jawSwing);
        rig.rightJaw.rotation.set(0, 0, jawSwing);
      }
      break;
    }

    case 'nova':
    default: {
      // Solar Hero Vanguard Stride: proud chest-up march with dorsal launcher & antenna stabilization
      const f = 16.4;
      const p = time * f;
      const s = Math.sin(p);
      const step = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = step * 0.056;
      bodyPitchX = 0.045;

      if (moveLegs) {
        if (leftLeg) {
          leftLeg.scale.set(1, 1, 1);
          leftLeg.rotation.set(s * 0.60, 0, -0.04);
        }
        if (rightLeg) {
          rightLeg.scale.set(1, 1, 1);
          rightLeg.rotation.set(-s * 0.60, 0, 0.04);
        }
      }
      if (moveArms) {
        if (leftArm) leftArm.rotation.set(-0.14 - s * 0.58, 0, -0.20);
        if (rightArm) rightArm.rotation.set(-0.14 + s * 0.58, 0, 0.20);
      }
      if (torso) {
        torso.rotation.set(0.06, -s * 0.10, s * 0.04);
        torso.scale.set(1, 1, 1);
      }
      if (moveHead && head) {
        head.rotation.set(-0.04, s * 0.05, 0);
      }
      if (parts.novaRig) {
        const nRig = parts.novaRig;
        const lr = nRig.baseLauncherRot;
        const ar = nRig.baseAntennaRot;
        nRig.leftLauncher.rotation.set(lr.x + step * 0.055, -lr.y, -lr.z + s * 0.028);
        nRig.rightLauncher.rotation.set(lr.x + step * 0.055, lr.y, lr.z + s * 0.028);
        nRig.leftAntenna.rotation.set(ar.x - step * 0.035, -ar.y, ar.z);
        nRig.rightAntenna.rotation.set(ar.x - step * 0.035, ar.y, -ar.z);
        const corePulse = 1.0 + step * 0.035;
        nRig.solarChestCore.scale.setScalar(corePulse);
      }
      break;
    }
  }

  return { bounceY, bodyPitchX, bodyRollZ };
}

/**
 * Dedicated per-character mechanical & personality-driven robotic idle animation.
 * Zero organic chest breathing or torso inflation — every robot runs crisp servo,
 * hydraulic, magnetic-levitation, or sensor-calibration idle routines.
 */
export function animateCharacterIdleQuirks(
  charId: CharacterId,
  time: number,
  parts: CharacterAnimParts,
  options?: { overrideHead?: boolean; overrideArms?: boolean; overrideLegs?: boolean }
): CharacterIdleMotionResult {
  const {
    head,
    torso,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEar,
    rightEar,
    leftHorn,
    rightHorn,
    dishGroup,
    sproutTop,
    leafStem,
    leftLeaf,
    rightLeaf,
    aegisKiteShield,
  } = parts;

  const moveHead = !options?.overrideHead;
  const moveArms = !options?.overrideArms;
  const moveLegs = !options?.overrideLegs;

  // Ensure rigid metallic chassis never scales like organic lungs
  if (torso) {
    torso.scale.set(1, 1, 1);
  }

  let offsetY = 0;
  let bodyPitchX = 0;
  let bodyRollZ = 0;

  // Helper for crisp robotic stepped servo poses (smooth glide then clean hold)
  const servoStep = (t: number, period: number, points: number[]): number => {
    const segCount = points.length;
    const phase = ((t % period) + period) % period;
    const segDur = period / segCount;
    const idx = Math.floor(phase / segDur) % segCount;
    const nextIdx = (idx + 1) % segCount;
    const local = (phase - idx * segDur) / segDur;
    // Hold for 68% of segment, crisp eased transition in final 32%
    const moveT = THREE.MathUtils.clamp((local - 0.68) / 0.32, 0, 1);
    const eased = moveT * moveT * (3 - 2 * moveT);
    return THREE.MathUtils.lerp(points[idx], points[nextIdx], eased);
  };

  switch (charId) {
    case 'vektor': {
      // Cyber Sprinter Calibration: crisp optic target-locks, aerodynamic weight shift & wrist thruster checks
      const headYaw = servoStep(time, 5.2, [0, 0.16, 0.16, -0.14, 0]);
      const headPitch = servoStep(time, 5.2, [-0.03, -0.05, 0.02, -0.04, -0.03]);
      const stanceShift = servoStep(time, 4.4, [-1, -1, 1, 1]);
      const checkBurst = Math.pow(Math.max(0, Math.sin(time * 2.2)), 14);
      bodyPitchX = 0.035;
      bodyRollZ = stanceShift * 0.018;

      if (torso) {
        torso.rotation.set(0.05, headYaw * 0.35, stanceShift * 0.024);
      }
      if (moveHead && head) {
        head.rotation.set(headPitch, headYaw, -stanceShift * 0.02);
      }
      if (moveLegs) {
        if (leftLeg) leftLeg.rotation.set(stanceShift > 0 ? -0.06 : 0.04, 0, -0.04);
        if (rightLeg) rightLeg.rotation.set(stanceShift > 0 ? 0.04 : -0.06, 0, 0.04);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.28 - checkBurst * 0.18, 0.12, -0.15 - checkBurst * 0.06);
        rightArm.rotation.set(-0.24 + stanceShift * 0.05, -0.12, 0.15);
      }
      break;
    }

    case 'bastion': {
      // Magma Forge Pressure-Vent & Turret Scan: hydraulic vent drop, steam tremor in horns, heavy turret sweep
      const ventCycle = time % 4.6;
      const ventDrop =
        ventCycle > 2.6 && ventCycle < 3.45
          ? Math.sin(((ventCycle - 2.6) / 0.85) * Math.PI)
          : 0;
      const turretYaw = servoStep(time, 6.4, [0, 0.08, 0.08, -0.08, 0]);
      const forgeRumble = ventDrop * Math.sin(time * 42) * 0.014;
      offsetY = -ventDrop * 0.022;
      bodyPitchX = ventDrop * 0.045;

      if (torso) {
        torso.rotation.set(0.03 + ventDrop * 0.06, turretYaw, forgeRumble * 0.5);
      }
      if (moveHead && head) {
        head.rotation.set(0.02 + ventDrop * 0.08, turretYaw * 1.35, 0);
      }
      if (moveLegs) {
        if (leftLeg) leftLeg.rotation.set(-ventDrop * 0.10, 0, -0.05);
        if (rightLeg) rightLeg.rotation.set(-ventDrop * 0.10, 0, 0.05);
      }
      if (moveArms && leftArm && rightArm) {
        const fistClench = Math.pow(Math.max(0, Math.sin(time * 1.8)), 10) * 0.12;
        leftArm.rotation.set(-0.10 - fistClench + ventDrop * 0.10, 0, -0.26 - ventDrop * 0.06);
        rightArm.rotation.set(-0.10 + fistClench * 0.4 + ventDrop * 0.10, 0, 0.26 + ventDrop * 0.06);
      }
      if (leftHorn) leftHorn.rotation.set(forgeRumble * 1.4, 0, -ventDrop * 0.035);
      if (rightHorn) rightHorn.rotation.set(forgeRumble * 1.4, 0, ventDrop * 0.035);
      break;
    }

    case 'sprout': {
      // Botanical Solar-Tracker: crisp sun-angle servo nods, cheerful foot tap & fluttering dual leaves
      const sunYaw = servoStep(time, 5.4, [-0.10, 0.04, 0.12, -0.04]);
      const sunPitch = servoStep(time, 5.4, [-0.08, -0.12, -0.05, 0.02]);
      const tapCycle = time % 3.2;
      const footTap =
        tapCycle > 1.2 && tapCycle < 2.1
          ? Math.abs(Math.sin(((tapCycle - 1.2) / 0.9) * Math.PI * 2)) * 0.16
          : 0;
      const sway = Math.sin(time * 1.6);
      offsetY = footTap * 0.035;
      bodyRollZ = sway * 0.022;

      if (torso) {
        torso.rotation.set(0, sunYaw * 0.35, sway * 0.035);
      }
      if (moveHead && head) {
        head.rotation.set(sunPitch, sunYaw, -sway * 0.045);
      }
      if (moveLegs) {
        if (leftLeg) leftLeg.rotation.set(0, 0, -0.03);
        if (rightLeg) rightLeg.rotation.set(-footTap, 0, 0.03);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.08 + sway * 0.08, 0, -0.20 - footTap * 0.18);
        rightArm.rotation.set(-0.08 - sway * 0.08, 0, 0.20 + footTap * 0.18);
      }
      if (sproutTop) {
        sproutTop.rotation.set(sunPitch * 0.6 + Math.sin(time * 2.8) * 0.04, 0, Math.cos(time * 2.0) * 0.08);
      }
      if (leafStem) {
        leafStem.rotation.set(Math.sin(time * 3.1 - 0.4) * 0.03, 0, Math.cos(time * 2.2) * 0.04);
      }
      const leafFlutter = 0.06 + footTap * 0.25;
      if (leftLeaf) {
        leftLeaf.rotation.set(Math.sin(time * 3.6 + 0.3) * leafFlutter, 0, -Math.sin(time * 2.6) * leafFlutter);
      }
      if (rightLeaf) {
        rightLeaf.rotation.set(Math.sin(time * 3.6 + 1.1) * leafFlutter, 0, Math.sin(time * 2.6 + 0.5) * leafFlutter);
      }
      break;
    }

    case 'prism': {
      // Royal Crystalline Gyro-Hover: weightless magnetic levitation & poised prism-gauntlet inspection
      const floatWave = Math.sin(time * 1.9);
      const orbitYaw = Math.sin(time * 0.95);
      const inspectCycle = time % 5.8;
      const inspectAmt =
        inspectCycle > 2.2 && inspectCycle < 4.2
          ? Math.sin(((inspectCycle - 2.2) / 2.0) * Math.PI)
          : 0;
      offsetY = 0.036 + floatWave * 0.022;
      bodyRollZ = orbitYaw * 0.020;

      if (torso) {
        torso.rotation.set(-0.025 + Math.cos(time * 1.4) * 0.018, orbitYaw * 0.07, orbitYaw * 0.026);
      }
      if (moveHead && head) {
        head.rotation.set(-0.03 + inspectAmt * 0.08, -orbitYaw * 0.06 + inspectAmt * 0.16, orbitYaw * 0.024);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.12 + floatWave * 0.04, 0.10, -0.24 - floatWave * 0.03);
        rightArm.rotation.set(-0.12 - inspectAmt * 0.52, -0.10 - inspectAmt * 0.22, 0.24 + floatWave * 0.03);
      }
      break;
    }

    case 'fuse': {
      // High-Voltage Dynamo Capacitor Routine: crisp electric servo ticks & alternating dynamo arm pumps
      const tickA = Math.pow(Math.max(0, Math.sin(time * 3.1)), 14);
      const tickB = Math.pow(Math.max(0, Math.sin(time * 4.7 + 1.1)), 16);
      const pumpCycle = time % 4.0;
      const pumpPhase = pumpCycle > 1.8 && pumpCycle < 2.9 ? (pumpCycle - 1.8) / 1.1 : 0;
      const armPump = pumpPhase > 0 ? Math.sin(pumpPhase * Math.PI * 2) * 0.18 : 0;
      const headTick = servoStep(time, 3.8, [0, 0.12, -0.10, 0.05, 0]);
      bodyPitchX = 0.045;
      offsetY = Math.abs(armPump) * 0.035;

      if (torso) {
        torso.rotation.set(0.06, headTick * 0.35, (tickA - tickB) * 0.028);
      }
      if (moveHead && head) {
        head.rotation.set(0.02 - tickB * 0.06, headTick, (tickA - tickB) * 0.055);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.24 + armPump - tickA * 0.08, 0, -0.22);
        rightArm.rotation.set(-0.24 - armPump - tickB * 0.08, 0, 0.22);
      }
      break;
    }

    case 'aegis': {
      // Shield Sentinel Patrol Check: crisp 3-bearing sentry head sweep + deliberate kite-shield guard check
      const sentryYaw = servoStep(time, 6.0, [-0.14, 0, 0.14, 0]);
      const guardCycle = time % 5.2;
      const guardLift =
        guardCycle > 2.0 && guardCycle < 3.8
          ? Math.sin(((guardCycle - 2.0) / 1.8) * Math.PI)
          : 0;
      offsetY = 0;

      if (torso) {
        torso.rotation.set(0.02, 0.08 + sentryYaw * 0.35 + guardLift * 0.10, 0);
      }
      if (moveHead && head) {
        head.rotation.set(-guardLift * 0.03, -0.05 + sentryYaw, 0);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.38 - guardLift * 0.24, 0.22 + guardLift * 0.16, -0.14);
        rightArm.rotation.set(-0.14 - guardLift * 0.08, 0, 0.18);
      }
      if (aegisKiteShield) {
        aegisKiteShield.rotation.set(0.04 + guardLift * 0.06, -0.54 + guardLift * 0.24, 0);
      }
      break;
    }

    case 'hopper': {
      // Elastic Pogo-Coil Diagnostics: crisp double-bounce spring tests + independent antenna-ear telemetry
      const hopCycle = time % 3.6;
      let springCompression = 1.0;
      let hopLift = 0;
      if (hopCycle > 1.8 && hopCycle < 2.65) {
        const sub = (hopCycle - 1.8) / 0.85;
        const bounce = Math.abs(Math.sin(sub * Math.PI * 2));
        springCompression = 0.78 + bounce * 0.34;
        hopLift = bounce * 0.075;
      } else {
        // Preload micro-coil settle
        springCompression = 0.96 + Math.sin(time * 2.2) * 0.02;
      }
      offsetY = hopLift - Math.max(0, 1 - springCompression) * HOPPER_SPRING_HEIGHT;
      bodyPitchX = 0.025 - hopLift * 0.35;

      if (moveLegs) {
        if (leftLeg) {
          applyHopperSpringLeg(leftLeg, springCompression);
          leftLeg.rotation.set(0, 0, 0);
        }
        if (rightLeg) {
          applyHopperSpringLeg(rightLeg, springCompression);
          rightLeg.rotation.set(0, 0, 0);
        }
      }
      const headLock = servoStep(time, 4.2, [0, 0.10, 0.10, -0.12, 0]);
      if (torso) {
        torso.rotation.set(0.04 - hopLift * 0.3, headLock * 0.3, 0);
      }
      if (moveHead && head) {
        head.rotation.set(-0.02 - hopLift * 0.25, headLock, Math.sin(time * 2.0) * 0.02);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.34 - hopLift * 1.4, 0, -0.16 - hopLift * 0.6);
        rightArm.rotation.set(-0.34 - hopLift * 1.4, 0, 0.16 + hopLift * 0.6);
      }
      if (leftEar && rightEar) {
        const earTickL = servoStep(time, 3.0, [0, 0.18, -0.05, 0.12, 0]);
        const earTickR = servoStep(time + 0.4, 3.0, [0, -0.04, 0.20, 0.08, 0]);
        leftEar.rotation.set(-0.16 + earTickL * 0.55 - hopLift * 0.8, 0.10, 0.34 + earTickL);
        rightEar.rotation.set(-0.16 + earTickR * 0.55 - hopLift * 0.8, -0.10, -0.34 - earTickR);
      }
      break;
    }

    case 'echo': {
      // Tactical Radar Recon Sweep: dish sweeps bearings, locks signal, head pivots to triangulate
      const dishSweep = servoStep(time, 5.6, [-0.46, -0.46, 0.08, 0.48, 0.48, 0]);
      const pingPulse = Math.pow(Math.max(0, Math.sin(time * 3.4)), 12);
      offsetY = 0;

      if (torso) {
        torso.rotation.set(0.02, dishSweep * 0.16, 0);
      }
      if (moveHead && head) {
        head.rotation.set(-0.03 + pingPulse * 0.04, dishSweep * 0.28, 0);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.12, 0, -0.16);
        // Right forearm subtly raises to monitor wrist comm readout during signal lock
        rightArm.rotation.set(-0.24 - Math.abs(dishSweep) * 0.18, -0.14, 0.18);
      }
      if (dishGroup) {
        dishGroup.rotation.set(0.32 - pingPulse * 0.06, 0.06 + dishSweep, -0.34);
      }
      break;
    }

    case 'clamp': {
      // Industrial Crane & Pincer Calibration: dorsal boom lifts & checks clearance + crisp pincer clacks
      const craneCycle = time % 5.4;
      const boomLift =
        craneCycle > 1.6 && craneCycle < 4.2
          ? Math.sin(((craneCycle - 1.6) / 2.6) * Math.PI)
          : 0;
      const jawSnap =
        craneCycle > 2.2 && craneCycle < 3.6
          ? Math.abs(Math.sin(((craneCycle - 2.2) / 1.4) * Math.PI * 2)) * 0.24
          : 0.04;
      const headLook = servoStep(time, 5.4, [0.02, -0.06, 0.10, 0.02]);
      offsetY = 0;

      if (torso) {
        torso.rotation.set(0.03, -0.04 + headLook * 0.35, 0);
      }
      if (moveHead && head) {
        head.rotation.set(0.01 - boomLift * 0.04, 0.04 + headLook, 0);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.04 + boomLift * 0.08, 0, -0.18);
        rightArm.rotation.set(-0.18 - boomLift * 0.12, 0, 0.22);
      }
      if (parts.clampRig) {
        const rig = parts.clampRig;
        const segBRotX = -0.02 + boomLift * 0.10;
        rig.cranePivot.rotation.set(boomLift * 0.14, Math.sin(time * 0.9) * 0.05, 0);
        rig.segB.rotation.set(segBRotX, 0, 0);
        updateClampCranePistons(rig, segBRotX);
        rig.clawHead.rotation.set(0.04 - segBRotX * 0.7, -0.06 + headLook * 0.4, 0.04);
        rig.leftJaw.rotation.set(0, 0, -jawSnap);
        rig.rightJaw.rotation.set(0, 0, jawSnap);
      }
      break;
    }

    case 'nova':
    default: {
      // Solar Vanguard Hover-Trim: proud zero-G thruster hover + alternating dorsal launcher pod checks
      const hover = Math.sin(time * 2.0);
      const podCheck = Math.sin(time * 1.4);
      const headScan = servoStep(time, 5.8, [0, 0.10, 0, -0.10]);
      offsetY = 0.018 + hover * 0.016;
      bodyRollZ = Math.sin(time * 1.1) * 0.014;

      if (torso) {
        torso.rotation.set(-0.025, headScan * 0.3, Math.sin(time * 1.1) * 0.015);
      }
      if (moveHead && head) {
        head.rotation.set(-0.03 + hover * 0.015, headScan, 0);
      }
      if (moveArms && leftArm && rightArm) {
        leftArm.rotation.set(-0.12 + hover * 0.03, 0, -0.18);
        rightArm.rotation.set(-0.12 - hover * 0.03, 0, 0.18);
      }
      if (parts.novaRig) {
        const nRig = parts.novaRig;
        const lr = nRig.baseLauncherRot;
        const ar = nRig.baseAntennaRot;
        const leftPod = Math.max(0, podCheck) * 0.055;
        const rightPod = Math.max(0, -podCheck) * 0.055;
        const antWave = servoStep(time, 4.4, [0, 0.04, -0.03, 0]);
        nRig.leftLauncher.rotation.set(lr.x + leftPod, -lr.y, -lr.z - leftPod * 0.4);
        nRig.rightLauncher.rotation.set(lr.x + rightPod, lr.y, lr.z + rightPod * 0.4);
        nRig.leftAntenna.rotation.set(ar.x + antWave, -ar.y, ar.z);
        nRig.rightAntenna.rotation.set(ar.x - antWave, ar.y, -ar.z);
        nRig.solarChestCore.scale.setScalar(1.0 + Math.sin(time * 3.2) * 0.028);
      }
      break;
    }
  }

  return { offsetY, bodyPitchX, bodyRollZ };
}
