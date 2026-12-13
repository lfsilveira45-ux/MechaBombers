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
    parts.clampRig.clawHead.rotation.set(0.04, -0.14, 0.04);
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
        rig.cranePivot.rotation.set(bobX, Math.sin(time * 2.4) * 0.04, 0);
        const segBRotX = -step * 0.05;
        rig.segB.rotation.set(segBRotX, 0, 0);
        updateClampCranePistons(rig, segBRotX);
        rig.clawHead.rotation.set(0.04 - bobX * 0.6, -0.14, 0.04);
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
 * Subtle personality-driven idle quirks when standing still (non-intrusive).
 */
export function animateCharacterIdleQuirks(
  charId: CharacterId,
  time: number,
  parts: CharacterAnimParts,
  options?: { overrideHead?: boolean; overrideArms?: boolean }
): void {
  const {
    head,
    torso,
    leftArm,
    rightArm,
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

  const breath = Math.sin(time * 2.4);
  if (torso) {
    torso.rotation.set(0, 0, 0);
    if (charId === 'bastion') {
      const magmaBreath = Math.sin(time * 2.1);
      torso.scale.set(1 - magmaBreath * 0.006, 1 + magmaBreath * 0.014, 1 - magmaBreath * 0.006);
    } else {
      torso.scale.set(1 - breath * 0.008, 1 + breath * 0.018, 1 - breath * 0.008);
    }
  }
  if (!options?.overrideHead && head) {
    head.rotation.set(
      Math.sin(time * 1.9) * (charId === 'bastion' ? 0.018 : 0.025),
      Math.sin(time * 1.1) * (charId === 'bastion' ? 0.032 : 0.045),
      0
    );
  }
  if (!options?.overrideArms && leftArm && rightArm) {
    const sway = Math.sin(time * 2.0) * 0.035;
    if (charId === 'aegis') {
      leftArm.rotation.set(-0.32, 0.20, -0.14);
      rightArm.rotation.set(sway, 0, 0.14);
    } else if (charId === 'bastion') {
      leftArm.rotation.set(sway * 0.75, 0, -0.24);
      rightArm.rotation.set(-sway * 0.75, 0, 0.24);
    } else if (charId === 'sprout') {
      leftArm.rotation.set(sway * 0.9, 0, -0.16);
      rightArm.rotation.set(-sway * 0.9, 0, 0.16);
    } else if (charId === 'prism') {
      leftArm.rotation.set(sway * 0.85, 0, -0.20);
      rightArm.rotation.set(-sway * 0.85, 0, 0.20);
    } else if (charId === 'fuse') {
      leftArm.rotation.set(sway * 0.85, 0, -0.20);
      rightArm.rotation.set(-sway * 0.85, 0, 0.20);
    } else if (charId === 'echo') {
      leftArm.rotation.set(-0.04 + sway * 0.85, 0, -0.16);
      rightArm.rotation.set(-0.04 - sway * 0.85, 0, 0.16);
    } else {
      leftArm.rotation.set(sway, 0, -0.10);
      rightArm.rotation.set(-sway, 0, 0.10);
    }
  }

  if (charId === 'bastion') {
    const hornPulse = Math.sin(time * 2.1) * 0.008;
    if (leftHorn) leftHorn.rotation.set(0, 0, -hornPulse);
    if (rightHorn) rightHorn.rotation.set(0, 0, hornPulse);
  } else if (charId === 'hopper' && leftEar && rightEar) {
    const twitch = Math.sin(time * 4.2) * 0.065;
    leftEar.rotation.set(-0.16 + twitch * 0.55, 0.10, 0.34 + twitch * 0.85);
    rightEar.rotation.set(-0.16 + twitch * 0.55, -0.10, -0.34 - twitch * 0.85);
  } else if (charId === 'echo' && dishGroup) {
    dishGroup.rotation.set(0.32, 0.06 + Math.sin(time * 1.6) * 0.36, -0.34);
  } else if (charId === 'sprout') {
    if (sproutTop) {
      sproutTop.rotation.set(Math.sin(time * 2.1) * 0.045, 0, Math.cos(time * 1.6) * 0.055);
    }
    if (leafStem) {
      leafStem.rotation.set(Math.sin(time * 2.6 - 0.4) * 0.025, 0, Math.cos(time * 2.1) * 0.03);
    }
    if (leftLeaf) {
      leftLeaf.rotation.set(Math.sin(time * 2.4 + 0.3) * 0.045, 0, -Math.sin(time * 1.9) * 0.05);
    }
    if (rightLeaf) {
      rightLeaf.rotation.set(Math.sin(time * 2.4 + 1.1) * 0.045, 0, Math.sin(time * 1.9 + 0.5) * 0.05);
    }
  } else if (charId === 'aegis' && aegisKiteShield) {
    aegisKiteShield.rotation.set(0.04, -0.58 + Math.sin(time * 2.0) * 0.025, 0);
  } else if (charId === 'clamp' && parts.clampRig) {
    const rig = parts.clampRig;
    const craneWave = Math.sin(time * 2.0);
    const segBRotX = Math.sin(time * 1.7) * 0.05;
    rig.cranePivot.rotation.set(craneWave * 0.035, Math.sin(time * 1.1) * 0.04, 0);
    rig.segB.rotation.set(segBRotX, 0, 0);
    updateClampCranePistons(rig, segBRotX);
    rig.clawHead.rotation.set(0.04 - segBRotX * 0.7, -0.14, 0.04);
    const jawIdle = 0.05 + (Math.sin(time * 2.6) * 0.5 + 0.5) * 0.09;
    rig.leftJaw.rotation.set(0, 0, -jawIdle);
    rig.rightJaw.rotation.set(0, 0, jawIdle);
  } else if (charId === 'nova' && parts.novaRig) {
    const nRig = parts.novaRig;
    const lr = nRig.baseLauncherRot;
    const ar = nRig.baseAntennaRot;
    const podIdle = Math.sin(time * 2.2) * 0.022;
    const antWave = Math.sin(time * 3.1) * 0.018;
    nRig.leftLauncher.rotation.set(lr.x + podIdle, -lr.y, -lr.z - podIdle * 0.5);
    nRig.rightLauncher.rotation.set(lr.x + podIdle, lr.y, lr.z + podIdle * 0.5);
    nRig.leftAntenna.rotation.set(ar.x + antWave, -ar.y, ar.z);
    nRig.rightAntenna.rotation.set(ar.x + antWave, ar.y, -ar.z);
    nRig.solarChestCore.scale.setScalar(1.0 + Math.sin(time * 2.8) * 0.024);
  }
}
