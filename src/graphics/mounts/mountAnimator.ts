/**
 * MechaBombers - Dedicated Mount Walk & Idle Animation Library
 * Every mount species has a biomechanically distinct gait & idle posture:
 * - Aoba (blue_raptor): snappy bipedal raptor sprint + head stabilization + whip tail
 * - Pakupaku (green_turtle): heavy diagonal quadruped march + shell roll + pumping neck & cannon
 * - Mogumogu (pink_digger): heavy 4-legged mole digging gait + articulated snout/whiskers + 3D helical drill
 * - Bazooka (red_flyer): bounding amphibian frog-jet leaps + dual hind-leg kick & front-leg catch
 * - Solleon (golden_lion): regal asymmetric feline gallop + undulating spine + flaring solar mane
 * - Borealis (frost_dragon): majestic winged wyvern stride-glide + sweeping wings + serpentine neck/tail
 * - Umbra (shadow_panther): low-slung stealth panther prowl + sinuous spine flex + S-wave whip tail
 */

import * as THREE from 'three';
import { MountType } from '../../game/types';

export interface MountAnimateOptions {
  /** True when the mount is actively firing/preparing its ability in battle */
  attackActive?: boolean;
  /** Normalized 0..1 progress across the total ability animation (0 = start, 1 = end) */
  attackProgress?: number;
  /** True during the pre-fire wind-up phase before the projectile/effect launches */
  attackWindup?: boolean;
  /** Fraction of attackProgress [0..1] spent in wind-up before discharge */
  windupRatio?: number;
  /** True when rendered in gameplay arena (keeps Bazooka mouth closed unless attackActive is true) */
  inGame?: boolean;
  /** Normalized 0..1 progress of Aoba's vertical jump */
  jumpProgress?: number;
}

export interface MountWalkMotion {
  bounceY: number;
  riderPitchX: number;
  riderRollZ: number;
}

function getBasePosY(obj: THREE.Object3D): number {
  if (obj.userData.animBaseY === undefined) {
    obj.userData.animBaseY = obj.position.y;
  }
  return obj.userData.animBaseY as number;
}

function getBasePosZ(obj: THREE.Object3D): number {
  if (obj.userData.animBaseZ === undefined) {
    obj.userData.animBaseZ = obj.position.z;
  }
  return obj.userData.animBaseZ as number;
}

export function animateMountMesh(
  mountGroup: THREE.Group,
  mountType: MountType,
  isMoving: boolean,
  time: number,
  options?: MountAnimateOptions
): MountWalkMotion {
  let parts = mountGroup.userData.animParts as Record<string, THREE.Object3D | undefined> | undefined;
  if (!parts) {
    parts = {
      torso: mountGroup.getObjectByName('torso'),
      neck: mountGroup.getObjectByName('neck'),
      neckSeg1: mountGroup.getObjectByName('neckSeg1'),
      neckSeg2: mountGroup.getObjectByName('neckSeg2'),
      shell: mountGroup.getObjectByName('shell'),
      chassis: mountGroup.getObjectByName('chassis'),
      leftLeg: mountGroup.getObjectByName('leftLeg'),
      rightLeg: mountGroup.getObjectByName('rightLeg'),
      frontLeftLeg: mountGroup.getObjectByName('frontLeftLeg'),
      frontRightLeg: mountGroup.getObjectByName('frontRightLeg'),
      backLeftLeg: mountGroup.getObjectByName('backLeftLeg'),
      backRightLeg: mountGroup.getObjectByName('backRightLeg'),
      frontLeftLower: mountGroup.getObjectByName('frontLeftLower'),
      frontRightLower: mountGroup.getObjectByName('frontRightLower'),
      backLeftLower: mountGroup.getObjectByName('backLeftLower'),
      backRightLower: mountGroup.getObjectByName('backRightLower'),
      frontLeftPaw: mountGroup.getObjectByName('frontLeftPaw'),
      frontRightPaw: mountGroup.getObjectByName('frontRightPaw'),
      backLeftPaw: mountGroup.getObjectByName('backLeftPaw'),
      backRightPaw: mountGroup.getObjectByName('backRightPaw'),
      frontLeftFoot: mountGroup.getObjectByName('frontLeftFoot'),
      frontRightFoot: mountGroup.getObjectByName('frontRightFoot'),
      backLeftFoot: mountGroup.getObjectByName('backLeftFoot'),
      backRightFoot: mountGroup.getObjectByName('backRightFoot'),
      leftArm: mountGroup.getObjectByName('leftArm'),
      rightArm: mountGroup.getObjectByName('rightArm'),
      leftWing: mountGroup.getObjectByName('leftWing'),
      rightWing: mountGroup.getObjectByName('rightWing'),
      leftWingOuter: mountGroup.getObjectByName('leftWingOuter'),
      rightWingOuter: mountGroup.getObjectByName('rightWingOuter'),
      tail: mountGroup.getObjectByName('tail'),
      tailSeg1: mountGroup.getObjectByName('tailSeg1'),
      tailSeg2: mountGroup.getObjectByName('tailSeg2'),
      tailSeg3: mountGroup.getObjectByName('tailSeg3'),
      head: mountGroup.getObjectByName('head'),
      jaw: mountGroup.getObjectByName('jaw'),
      eyeLeft: mountGroup.getObjectByName('eyeLeft'),
      eyeRight: mountGroup.getObjectByName('eyeRight'),
      earLeft: mountGroup.getObjectByName('earLeft'),
      earRight: mountGroup.getObjectByName('earRight'),
      snout: mountGroup.getObjectByName('snout'),
      whiskerLeft: mountGroup.getObjectByName('whiskerLeft'),
      whiskerRight: mountGroup.getObjectByName('whiskerRight'),
      internalCannon: mountGroup.getObjectByName('internalCannon'),
      drill: mountGroup.getObjectByName('drill'),
      mane: mountGroup.getObjectByName('mane'),
      cannon: mountGroup.getObjectByName('cannon'),
      cannonBarrel: mountGroup.getObjectByName('cannonBarrel'),
      cannonCore: mountGroup.getObjectByName('cannonCore'),
      leftTread: mountGroup.getObjectByName('leftTread'),
      rightTread: mountGroup.getObjectByName('rightTread'),
    };
    if (parts.cannonCore && (parts.cannonCore as THREE.Mesh).isMesh) {
      const coreMesh = parts.cannonCore as THREE.Mesh;
      if (coreMesh.material && !Array.isArray(coreMesh.material) && coreMesh.material.userData?.isSharedCache) {
        const cloned = coreMesh.material.clone();
        cloned.userData.isSharedCache = false;
        coreMesh.material = cloned;
      }
    }
    const roadWheels: THREE.Object3D[] = [];
    let drillEnergyMat: THREE.MeshStandardMaterial | null = null;
    let bazookaEnergyMat: THREE.MeshStandardMaterial | null = null;
    const solleonSolarCloneMap = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    const solleonSolarMats: Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }> = [];
    const borealisCloneMap = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    const borealisEnergyMats: Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }> = [];
    const umbraCloneMap = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    const umbraEnergyMats: Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }> = [];
    mountGroup.traverse((obj) => {
      if (obj.name.startsWith('roadWheel_')) {
        roadWheels.push(obj);
      } else if (obj.name === 'drillEnergy' && (obj as THREE.Mesh).isMesh) {
        const em = obj as THREE.Mesh;
        if (!Array.isArray(em.material) && em.material) {
          if (!drillEnergyMat) {
            if (em.material.userData?.isSharedCache) {
              const cloned = em.material.clone() as THREE.MeshStandardMaterial;
              cloned.userData.isSharedCache = false;
              drillEnergyMat = cloned;
            } else {
              drillEnergyMat = em.material as THREE.MeshStandardMaterial;
            }
          }
          em.material = drillEnergyMat;
        }
      } else if (obj.name === 'bazookaCannonEnergy' && (obj as THREE.Mesh).isMesh) {
        const em = obj as THREE.Mesh;
        if (!Array.isArray(em.material) && em.material) {
          if (!bazookaEnergyMat) {
            if (em.material.userData?.isSharedCache) {
              const cloned = em.material.clone() as THREE.MeshStandardMaterial;
              cloned.userData.isSharedCache = false;
              bazookaEnergyMat = cloned;
            } else {
              bazookaEnergyMat = em.material as THREE.MeshStandardMaterial;
            }
          }
          em.material = bazookaEnergyMat;
        }
      } else if (obj.name === 'solleonSolarEnergy' && (obj as THREE.Mesh).isMesh) {
        const em = obj as THREE.Mesh;
        if (!Array.isArray(em.material) && em.material) {
          let clonedMat = solleonSolarCloneMap.get(em.material);
          if (!clonedMat) {
            if (em.material.userData?.isSharedCache) {
              clonedMat = em.material.clone() as THREE.MeshStandardMaterial;
              clonedMat.userData.isSharedCache = false;
            } else {
              clonedMat = em.material as THREE.MeshStandardMaterial;
            }
            solleonSolarCloneMap.set(em.material, clonedMat);
            solleonSolarMats.push({
              mat: clonedMat,
              baseIntensity: clonedMat.emissiveIntensity ?? 1.18,
            });
          }
          em.material = clonedMat;
        }
      } else if (obj.name === 'borealisEnergy' && (obj as THREE.Mesh).isMesh) {
        const em = obj as THREE.Mesh;
        if (!Array.isArray(em.material) && em.material) {
          let clonedMat = borealisCloneMap.get(em.material);
          if (!clonedMat) {
            if (em.material.userData?.isSharedCache) {
              clonedMat = em.material.clone() as THREE.MeshStandardMaterial;
              clonedMat.userData.isSharedCache = false;
            } else {
              clonedMat = em.material as THREE.MeshStandardMaterial;
            }
            borealisCloneMap.set(em.material, clonedMat);
            borealisEnergyMats.push({
              mat: clonedMat,
              baseIntensity: clonedMat.emissiveIntensity ?? 1.10,
            });
          }
          em.material = clonedMat;
        }
      } else if (obj.name === 'umbraEnergy' && (obj as THREE.Mesh).isMesh) {
        const em = obj as THREE.Mesh;
        if (!Array.isArray(em.material) && em.material) {
          let clonedMat = umbraCloneMap.get(em.material);
          if (!clonedMat) {
            if (em.material.userData?.isSharedCache) {
              clonedMat = em.material.clone() as THREE.MeshStandardMaterial;
              clonedMat.userData.isSharedCache = false;
            } else {
              clonedMat = em.material as THREE.MeshStandardMaterial;
            }
            umbraCloneMap.set(em.material, clonedMat);
            umbraEnergyMats.push({
              mat: clonedMat,
              baseIntensity: clonedMat.emissiveIntensity ?? 1.38,
            });
          }
          em.material = clonedMat;
        }
      }
    });
    mountGroup.userData.roadWheels = roadWheels;
    if (drillEnergyMat) {
      mountGroup.userData.drillEnergyMat = drillEnergyMat;
    }
    if (bazookaEnergyMat) {
      mountGroup.userData.bazookaEnergyMat = bazookaEnergyMat;
    }
    if (solleonSolarMats.length > 0) {
      mountGroup.userData.solleonSolarMats = solleonSolarMats;
    }
    if (borealisEnergyMats.length > 0) {
      mountGroup.userData.borealisEnergyMats = borealisEnergyMats;
    }
    if (umbraEnergyMats.length > 0) {
      mountGroup.userData.umbraEnergyMats = umbraEnergyMats;
    }
    mountGroup.userData.animParts = parts;
  }

  const servoStep = (t: number, period: number, points: number[]): number => {
    const segCount = points.length;
    const phase = ((t % period) + period) % period;
    const segDur = period / segCount;
    const idx = Math.floor(phase / segDur) % segCount;
    const nextIdx = (idx + 1) % segCount;
    const local = (phase - idx * segDur) / segDur;
    const moveT = THREE.MathUtils.clamp((local - 0.68) / 0.32, 0, 1);
    const eased = moveT * moveT * (3 - 2 * moveT);
    return THREE.MathUtils.lerp(points[idx], points[nextIdx], eased);
  };

  let bounceY = 0;
  let riderPitchX = 0;
  let riderRollZ = 0;

  if (mountType === 'blue_raptor') {
    const {
      torso,
      neck,
      neckSeg1,
      neckSeg2,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      tail,
      tailSeg1,
      tailSeg2,
      tailSeg3,
      head,
      jaw,
    } = parts;

    const applyTailWave = (basePitch: number, yawAmp: number, freq: number, phaseStep: number) => {
      if (tail) {
        tail.rotation.x = basePitch;
        tail.rotation.y = Math.sin(time * freq) * yawAmp;
      }
      if (tailSeg1) {
        tailSeg1.rotation.x = -0.26 + basePitch * 0.45;
        tailSeg1.rotation.y = Math.sin(time * freq - phaseStep) * yawAmp * 0.75;
      }
      if (tailSeg2) {
        tailSeg2.rotation.x = -0.34 + basePitch * 0.35;
        tailSeg2.rotation.y = Math.sin(time * freq - phaseStep * 2) * yawAmp * 0.85;
      }
      if (tailSeg3) {
        tailSeg3.rotation.x = -0.36 + basePitch * 0.25;
        tailSeg3.rotation.y = Math.sin(time * freq - phaseStep * 3) * yawAmp * 0.95;
      }
    };

    if (options?.jumpProgress !== undefined) {
      const jpRaw = THREE.MathUtils.clamp(options.jumpProgress, 0, 1);
      if (jpRaw <= 0.24) {
        // Phase 1: grounded crouch/coil preparation before leaping
        const coil = Math.sin((jpRaw / 0.24) * Math.PI * 0.5);
        bounceY = -0.075 * coil;
        riderPitchX = 0.12 * coil;
        if (torso) torso.rotation.set(0.22 * coil, 0, 0);
        if (neck) neck.rotation.set(-0.14 * coil, 0, 0);
        if (neckSeg1) neckSeg1.rotation.set(-0.08 * coil, 0, 0);
        if (neckSeg2) neckSeg2.rotation.set(-0.06 * coil, 0, 0);
        if (leftLeg) leftLeg.rotation.set(0.42 * coil, 0, 0);
        if (rightLeg) rightLeg.rotation.set(0.42 * coil, 0, 0);
        if (leftArm) leftArm.rotation.set(0.45 * coil, 0, 0);
        if (rightArm) rightArm.rotation.set(0.45 * coil, 0, 0);
        applyTailWave(0.24 * coil, 0.04, 8.0, 0.5);
        if (head) head.rotation.set(-0.16 * coil, 0, 0);
        if (jaw) jaw.rotation.x = -0.10 * coil;
      } else if (jpRaw <= 0.90) {
        // Phase 2: airborne raptor leap arc + mid-air roar
        const airT = (jpRaw - 0.24) / 0.66;
        const jp = Math.sin(airT * Math.PI);
        bounceY = 0;
        riderPitchX = 0.14 * jp;
        if (torso) torso.rotation.set(-0.24 * jp, 0, 0);
        if (neck) neck.rotation.set(0.14 * jp, 0, 0);
        if (neckSeg1) neckSeg1.rotation.set(0.08 * jp, 0, 0);
        if (neckSeg2) neckSeg2.rotation.set(0.06 * jp, 0, 0);
        if (leftLeg) leftLeg.rotation.set(-0.35 + jp * 0.78, 0, 0);
        if (rightLeg) rightLeg.rotation.set(-0.22 + jp * 0.62, 0, 0);
        if (leftArm) leftArm.rotation.set(-0.82 * jp, 0, 0);
        if (rightArm) rightArm.rotation.set(-0.82 * jp, 0, 0);
        applyTailWave(-0.32 * jp, 0.06, 12.0, 0.6);
        if (head) head.rotation.set(-0.28 * jp, 0, 0);
        if (jaw) jaw.rotation.x = -0.44 * jp;
      } else {
        // Phase 3: soft knee-cushion landing settle
        const land = Math.sin(((jpRaw - 0.90) / 0.10) * Math.PI);
        bounceY = -0.055 * land;
        riderPitchX = 0.08 * land;
        if (torso) torso.rotation.set(0.14 * land, 0, 0);
        if (neck) neck.rotation.set(-0.08 * land, 0, 0);
        if (neckSeg1) neckSeg1.rotation.set(-0.04 * land, 0, 0);
        if (neckSeg2) neckSeg2.rotation.set(-0.04 * land, 0, 0);
        if (leftLeg) leftLeg.rotation.set(0.30 * land, 0, 0);
        if (rightLeg) rightLeg.rotation.set(0.30 * land, 0, 0);
        if (leftArm) leftArm.rotation.set(0.24 * land, 0, 0);
        if (rightArm) rightArm.rotation.set(0.24 * land, 0, 0);
        applyTailWave(0.18 * land, 0.05, 8.0, 0.5);
        if (head) head.rotation.set(-0.12 * land, 0, 0);
        if (jaw) jaw.rotation.x = -0.10 * land;
      }
    } else if (isMoving) {
      // Snappy bipedal velociraptor sprint + stabilized head + whip tail
      const p = time * 17.5;
      const stride = Math.sin(p);
      const lift = 0.5 - 0.5 * Math.cos(p * 2);
      bounceY = lift * 0.095;
      riderPitchX = 0.09;
      riderRollZ = stride * 0.04;

      if (torso) {
        torso.rotation.set(-0.15 + Math.cos(p * 2) * 0.03, stride * 0.07, -stride * 0.04);
      }
      if (neck) neck.rotation.set(0.08 + Math.sin(p * 2) * 0.04, 0, 0);
      if (neckSeg1) neckSeg1.rotation.set(0.04 + Math.sin(p * 2 - 0.4) * 0.03, 0, 0);
      if (neckSeg2) neckSeg2.rotation.set(0.03, 0, 0);
      if (leftLeg) leftLeg.rotation.set(stride * 0.55, 0, 0);
      if (rightLeg) rightLeg.rotation.set(-stride * 0.55, 0, 0);
      if (leftArm) leftArm.rotation.set(-0.24 - stride * 0.34, 0, 0);
      if (rightArm) rightArm.rotation.set(-0.24 + stride * 0.34, 0, 0);
      applyTailWave(0.06 + Math.cos(p * 2) * 0.05, 0.22, 9.5, 0.65);
      if (head) head.rotation.set(0.04 - Math.sin(p * 2) * 0.05, 0, 0);
      if (jaw) jaw.rotation.x = -(0.09 + Math.abs(Math.sin(time * 10.5)) * 0.14);
    } else {
      // Cyber Raptor Idle: stepped sensor head-cocks, alternating talon tap & counter-balance whip tail (zero breathing)
      const headYaw = servoStep(time, 5.2, [0, 0.22, 0.22, -0.20, 0.04, 0]);
      const headRoll = servoStep(time, 5.2, [0, 0.09, -0.04, -0.09, 0.04, 0]);
      const tapCycle = time % 3.8;
      const talonTap =
        tapCycle > 1.4 && tapCycle < 2.2
          ? Math.abs(Math.sin(((tapCycle - 1.4) / 0.8) * Math.PI * 2)) * 0.14
          : 0;
      const jawClick =
        tapCycle > 2.6 && tapCycle < 2.95
          ? Math.sin(((tapCycle - 2.6) / 0.35) * Math.PI) * 0.16
          : 0;

      bounceY = talonTap * 0.03;
      riderPitchX = 0;
      if (torso) torso.rotation.set(-0.04, headYaw * 0.18, 0);
      if (neck) neck.rotation.set(0.04, headYaw * 0.28, 0);
      if (neckSeg1) neckSeg1.rotation.set(0.02, headYaw * 0.24, 0);
      if (neckSeg2) neckSeg2.rotation.set(0.01, headYaw * 0.16, 0);
      if (leftLeg) leftLeg.rotation.set(0.03 - talonTap, 0, 0);
      if (rightLeg) rightLeg.rotation.set(-0.03, 0, 0);
      if (leftArm) leftArm.rotation.set(-0.18 + talonTap * 0.4, 0, 0);
      if (rightArm) rightArm.rotation.set(-0.18 - Math.sin(time * 1.4) * 0.05, 0, 0);
      applyTailWave(0.02, 0.20, 2.8, 0.62);

      // Subtle showcase roar/alert scan when not in active combat
      let roarAmt = 0;
      if (!options?.inGame) {
        const cycle = time % 6.0;
        if (cycle > 3.2 && cycle < 4.8) {
          roarAmt = Math.sin(((cycle - 3.2) / 1.6) * Math.PI);
        }
      }
      if (head) {
        head.rotation.set(-roarAmt * 0.18, headYaw * (1 - roarAmt * 0.7), headRoll * (1 - roarAmt));
      }
      if (jaw) {
        jaw.rotation.x = -(0.02 + jawClick + roarAmt * 0.36);
      }
    }
  } else if (mountType === 'green_turtle') {
    const {
      shell,
      frontLeftLeg: fl,
      frontRightLeg: fr,
      backLeftLeg: bl,
      backRightLeg: br,
      neck,
      head,
      jaw,
      cannon,
      cannonBarrel,
      cannonCore,
      tail,
    } = parts;

    const coreMat =
      cannonCore && (cannonCore as THREE.Mesh).isMesh
        ? ((cannonCore as THREE.Mesh).material as THREE.MeshStandardMaterial)
        : undefined;

    if (options?.attackActive) {
      const ap = THREE.MathUtils.clamp(options.attackProgress ?? 0.5, 0, 1);
      const wr = THREE.MathUtils.clamp(options.windupRatio ?? 0.49, 0.15, 0.85);
      const barrelBaseZ = cannonBarrel ? getBasePosZ(cannonBarrel) : 0;
      const cannonBaseZ = cannon ? getBasePosZ(cannon) : -0.145;
      if (ap < wr) {
        // Phase 1: plant 4 legs, tuck head, elevate & charge single carapace launcher core
        const w = Math.sin((ap / wr) * Math.PI * 0.5);
        const hum = Math.sin(time * 52) * 0.012 * w;
        bounceY = -0.024 * w;
        riderPitchX = -0.08 * w;
        if (shell) shell.rotation.set(-0.10 * w, 0, hum);
        if (fl) fl.rotation.set(-0.18 * w, 0, 0.05 * w);
        if (fr) fr.rotation.set(-0.18 * w, 0, -0.05 * w);
        if (bl) bl.rotation.set(0.18 * w, 0, 0.05 * w);
        if (br) br.rotation.set(0.18 * w, 0, -0.05 * w);
        if (neck) neck.rotation.set(-0.08 * w, 0, 0);
        if (head) {
          const hz = getBasePosZ(head);
          head.position.z = hz + 0.024 * w;
          head.rotation.set(-0.08 * w, 0, 0);
        }
        if (jaw) jaw.rotation.x = -0.12 * w;
        if (cannon) {
          cannon.rotation.x = 0.04 + 0.24 * w + hum * 1.2;
          cannon.position.z = cannonBaseZ + 0.014 * w;
        }
        if (cannonBarrel) {
          cannonBarrel.position.z = barrelBaseZ - 0.014 * w;
        }
        if (cannonCore) {
          const s = 1.0 + 0.24 * w + Math.abs(Math.sin(time * 36)) * 0.08 * w;
          cannonCore.scale.set(s, s, 0.45 * s);
        }
        if (coreMat && coreMat.emissiveIntensity !== undefined) {
          coreMat.emissiveIntensity = 1.18 + 0.45 * w;
        }
        if (tail) tail.rotation.set(0.46 + 0.14 * w, Math.sin(time * 14) * 0.10 * w, 0);
      } else {
        // Phase 2: missile launch recoil along cannonBarrel & smooth recovery
        const f = (ap - wr) / Math.max(0.01, 1 - wr);
        const kick = Math.exp(-f * 5.0) * Math.sin(Math.min(1, f * 3.6) * Math.PI * 0.5);
        const settle = 1 - f;
        bounceY = 0.022 * kick;
        riderPitchX = 0.10 * kick;
        if (shell) shell.rotation.set(-0.10 * settle + 0.12 * kick, 0, 0);
        if (fl) fl.rotation.set(-0.18 * settle + 0.10 * kick, 0, 0.05 * settle);
        if (fr) fr.rotation.set(-0.18 * settle + 0.10 * kick, 0, -0.05 * settle);
        if (bl) bl.rotation.set(0.18 * settle, 0, 0.05 * settle);
        if (br) br.rotation.set(0.18 * settle, 0, -0.05 * settle);
        if (neck) neck.rotation.set(-0.08 * settle + 0.06 * kick, 0, 0);
        if (head) {
          const hz = getBasePosZ(head);
          head.position.z = hz + 0.024 * settle - 0.018 * kick;
          head.rotation.set(0.06 * kick, 0, 0);
        }
        if (jaw) jaw.rotation.x = -0.20 * kick;
        if (cannon) {
          cannon.rotation.x = 0.04 + 0.24 * settle - 0.10 * kick;
          cannon.position.z = cannonBaseZ + 0.014 * settle;
        }
        if (cannonBarrel) {
          cannonBarrel.position.z = barrelBaseZ + 0.052 * kick;
        }
        if (cannonCore) {
          const s = 1.0 + 0.22 * kick;
          cannonCore.scale.set(s, s, 0.45 * s);
        }
        if (coreMat && coreMat.emissiveIntensity !== undefined) {
          coreMat.emissiveIntensity = 1.18 + 0.52 * kick + 0.22 * settle;
        }
        if (tail) tail.rotation.set(0.46 - 0.10 * kick, Math.sin(time * 8) * 0.12 * settle, 0);
      }
    } else if (isMoving) {
      // Heavy armored tortoise march: coordinated diagonal gait + shell waddle + head bob
      const p = time * 9.5;
      const stride = Math.sin(p);
      const lift = 0.5 - 0.5 * Math.cos(p * 2);
      const cannonBaseZ = cannon ? getBasePosZ(cannon) : -0.145;
      const barrelBaseZ = cannonBarrel ? getBasePosZ(cannonBarrel) : 0;
      bounceY = lift * 0.038;
      riderRollZ = stride * 0.048;

      if (shell) {
        shell.rotation.set(Math.cos(p * 2) * 0.022, stride * 0.040, stride * 0.052);
      }
      if (fl) fl.rotation.set(stride * 0.36, stride * 0.08, 0);
      if (fr) fr.rotation.set(-stride * 0.36, stride * 0.08, 0);
      if (bl) bl.rotation.set(-stride * 0.36, -stride * 0.08, 0);
      if (br) br.rotation.set(stride * 0.36, -stride * 0.08, 0);
      if (neck) neck.rotation.set(Math.sin(p * 2) * 0.035, 0, 0);
      if (head) {
        const hz = getBasePosZ(head);
        head.position.z = hz + Math.sin(p * 2) * 0.016;
        head.rotation.set(Math.sin(p * 2) * 0.04, 0, 0);
      }
      if (jaw) jaw.rotation.x = -(0.03 + Math.abs(Math.sin(p)) * 0.05);
      if (cannon) {
        cannon.rotation.x = 0.04 + Math.sin(p * 2 - 0.5) * 0.03;
        cannon.position.z = cannonBaseZ;
      }
      if (cannonBarrel) cannonBarrel.position.z = barrelBaseZ;
      if (cannonCore) {
        const s = 1.0 + Math.sin(time * 5.0) * 0.05;
        cannonCore.scale.set(s, s, 0.45 * s);
      }
      if (coreMat && coreMat.emissiveIntensity !== undefined) {
        coreMat.emissiveIntensity = 1.18 + Math.sin(time * 5.0) * 0.08;
      }
      if (tail) tail.rotation.set(0.46 + Math.cos(p * 2) * 0.04, stride * 0.14, 0);
    } else {
      // Heavy Artillery Tortoise Idle: telescopic periscope head peek, dorsal cannon calibration & firm stance
      const periscopeYaw = servoStep(time, 5.8, [0, 0.15, 0.15, -0.15, 0]);
      const peekExt = servoStep(time, 5.8, [0, 0.028, 0.028, 0.018, 0]);
      const cannonCheck = servoStep(time, 4.8, [0.04, 0.16, 0.16, 0.04]);
      const cannonBaseZ = cannon ? getBasePosZ(cannon) : -0.145;
      const barrelBaseZ = cannonBarrel ? getBasePosZ(cannonBarrel) : 0;
      bounceY = 0;
      riderRollZ = 0;
      if (shell) shell.rotation.set(0, periscopeYaw * 0.12, 0);
      if (fl) fl.rotation.set(0, 0, 0);
      if (fr) fr.rotation.set(0, 0, 0);
      if (bl) bl.rotation.set(0, 0, 0);
      if (br) br.rotation.set(0, 0, 0);
      if (neck) neck.rotation.set(0, periscopeYaw * 0.45, 0);
      if (head) {
        const hz = getBasePosZ(head);
        head.position.z = hz - peekExt;
        head.rotation.set(-0.02, periscopeYaw * 0.75, 0);
      }
      if (jaw) jaw.rotation.x = -0.02;
      if (cannon) {
        cannon.rotation.x = cannonCheck;
        cannon.position.z = cannonBaseZ;
      }
      if (cannonBarrel) cannonBarrel.position.z = barrelBaseZ - (cannonCheck - 0.04) * 0.06;
      if (cannonCore) {
        const s = 1.0 + Math.sin(time * 3.6) * 0.05;
        cannonCore.scale.set(s, s, 0.45 * s);
      }
      if (coreMat && coreMat.emissiveIntensity !== undefined) {
        coreMat.emissiveIntensity = 1.18 + Math.sin(time * 3.6) * 0.12;
      }
      if (tail) tail.rotation.set(0.46, Math.sin(time * 2.4) * 0.12, 0);
    }
  } else if (mountType === 'pink_digger') {
    const {
      torso,
      head,
      snout,
      whiskerLeft,
      whiskerRight,
      drill,
      tail,
      frontLeftLeg: fl,
      frontRightLeg: fr,
      backLeftLeg: bl,
      backRightLeg: br,
      frontLeftLower: fll,
      frontRightLower: frl,
      backLeftLower: bll,
      backRightLower: brl,
      frontLeftPaw: flp,
      frontRightPaw: frp,
      backLeftPaw: blp,
      backRightPaw: brp,
    } = parts;
    const drillEnergyMat = mountGroup.userData.drillEnergyMat as THREE.MeshStandardMaterial | undefined;

    const resetLegArticulation = (
      legObj: THREE.Object3D | undefined,
      lowerObj: THREE.Object3D | undefined,
      pawObj: THREE.Object3D | undefined,
      baseRotY: number
    ) => {
      if (legObj) legObj.rotation.set(0, baseRotY, 0);
      if (lowerObj) lowerObj.rotation.set(0, 0, 0);
      if (pawObj) pawObj.rotation.set(0, 0, 0);
    };

    if (options?.attackActive) {
      const hasProgress = options.attackProgress !== undefined;
      const ap = THREE.MathUtils.clamp(options.attackProgress ?? 0.55, 0, 1);
      const wr = THREE.MathUtils.clamp(options.windupRatio ?? 0.41, 0.15, 0.85);
      const dz = drill ? getBasePosZ(drill) : -0.052;
      const ty = torso ? getBasePosY(torso) : 0.215;

      if (hasProgress && ap < wr) {
        // Phase 1: brace digging legs, coil back & spool up helical drill RPM + orange glow surge
        const w = Math.sin((ap / wr) * Math.PI * 0.5);
        const vib = Math.sin(time * 48) * 0.008 * w;
        bounceY = -0.024 * w + Math.abs(Math.sin(time * 42)) * 0.006 * w;
        riderPitchX = -0.07 * w;
        if (torso) {
          torso.position.y = ty - 0.016 * w + vib;
          torso.rotation.set(0.085 * w, 0, Math.sin(time * 44) * 0.022 * w);
        }
        if (drill) {
          drill.rotation.z = time * (20 + w * 48);
          drill.position.z = dz + 0.026 * w - Math.abs(Math.sin(time * 46)) * 0.012 * w;
        }
        if (drillEnergyMat) {
          drillEnergyMat.emissiveIntensity = 1.15 + w * 0.45;
        }
        if (head) head.rotation.set(0.08 * w, 0, 0);
        if (snout) snout.rotation.set(-0.08 * w, 0, 0);
        if (whiskerLeft) whiskerLeft.rotation.set(0, 0.14 * w + Math.sin(time * 32) * 0.06, 0);
        if (whiskerRight) whiskerRight.rotation.set(0, -0.14 * w - Math.sin(time * 32) * 0.06, 0);

        if (fl) fl.rotation.set(-0.22 * w, 0.14, 0.10 * w);
        if (fr) fr.rotation.set(-0.22 * w, -0.14, -0.10 * w);
        if (bl) bl.rotation.set(0.24 * w, -0.08, 0.06 * w);
        if (br) br.rotation.set(0.24 * w, 0.08, -0.06 * w);
        if (fll) fll.rotation.set(0.30 * w, 0, 0);
        if (frl) frl.rotation.set(0.30 * w, 0, 0);
        if (bll) bll.rotation.set(-0.22 * w, 0, 0);
        if (brl) brl.rotation.set(-0.22 * w, 0, 0);
        if (flp) flp.rotation.set(-0.08 * w, 0, 0);
        if (frp) frp.rotation.set(-0.08 * w, 0, 0);
        if (blp) blp.rotation.set(-0.04 * w, 0, 0);
        if (brp) brp.rotation.set(-0.04 * w, 0, 0);
        if (tail) tail.rotation.set(0.50 + 0.16 * w, Math.sin(time * 24) * 0.12 * w, 0);
      } else {
        // Phase 2: peak pressurized drill spin + forward lunge + smooth deceleration at tail end
        const f = hasProgress ? (ap - wr) / Math.max(0.01, 1 - wr) : 0.45;
        const lunge = hasProgress
          ? Math.sin(Math.min(1, f * 1.15) * Math.PI)
          : 0.72 + Math.sin(time * 6.5) * 0.18;
        const vib = Math.sin(time * 54) * 0.010 * lunge;
        bounceY = Math.abs(Math.sin(time * 42)) * 0.010 * lunge - 0.014 * lunge;
        riderPitchX = 0.085 * lunge;

        if (torso) {
          torso.position.y = ty + vib;
          torso.rotation.set(-0.095 * lunge, 0, Math.sin(time * 38) * 0.025 * lunge);
        }
        if (drill) {
          drill.rotation.z = time * (hasProgress ? 78 * (1 - f * 0.35) : 56);
          drill.position.z = dz - (0.068 * lunge + Math.sin(time * 52) * 0.014 * lunge);
        }
        if (drillEnergyMat) {
          drillEnergyMat.emissiveIntensity = 1.28 + 0.42 * lunge + Math.sin(time * 34) * 0.10 * lunge;
        }
        if (head) head.rotation.set(-0.06 * lunge, 0, 0);
        if (snout) snout.rotation.set(0.06 * lunge, 0, 0);
        if (whiskerLeft) whiskerLeft.rotation.set(0, -0.10 * lunge + Math.sin(time * 38) * 0.08, 0);
        if (whiskerRight) whiskerRight.rotation.set(0, 0.10 * lunge - Math.sin(time * 38) * 0.08, 0);

        if (fl) fl.rotation.set(0.28 * lunge, 0.14, 0.08 * lunge);
        if (fr) fr.rotation.set(0.28 * lunge, -0.14, -0.08 * lunge);
        if (bl) bl.rotation.set(-0.24 * lunge, -0.08, 0.06 * lunge);
        if (br) br.rotation.set(-0.24 * lunge, 0.08, -0.06 * lunge);
        if (fll) fll.rotation.set(-0.18 * lunge, 0, 0);
        if (frl) frl.rotation.set(-0.18 * lunge, 0, 0);
        if (bll) bll.rotation.set(0.20 * lunge, 0, 0);
        if (brl) brl.rotation.set(0.20 * lunge, 0, 0);
        if (flp) flp.rotation.set(-0.12 * lunge, 0, 0);
        if (frp) frp.rotation.set(-0.12 * lunge, 0, 0);
        if (blp) blp.rotation.set(0.06 * lunge, 0, 0);
        if (brp) brp.rotation.set(0.06 * lunge, 0, 0);
        if (tail) tail.rotation.set(0.50 - 0.12 * lunge, Math.sin(time * 22) * 0.18 * lunge, 0);
      }
    } else if (isMoving) {
      // Coordinated 4-legged quadruped mole digging walk/run gait with lower-leg & paw articulation
      const p = time * 10.5;
      const stride = Math.sin(p);
      const liftA = Math.max(0, Math.cos(p));
      const liftB = Math.max(0, -Math.cos(p));

      bounceY = (0.5 - 0.5 * Math.cos(p * 2)) * 0.024;
      riderPitchX = Math.cos(p * 2) * 0.024 + 0.025;
      riderRollZ = stride * 0.026;

      if (torso) {
        const ty = getBasePosY(torso);
        torso.position.y = ty + Math.cos(p * 2) * 0.008;
        torso.rotation.set(-0.025 + Math.cos(p * 2) * 0.024, stride * 0.028, stride * 0.030);
      }

      // Diagonal pairs: (fl + br) vs (fr + bl)
      if (fl) fl.rotation.set(stride * 0.34, 0.14, 0.04);
      if (fll) fll.rotation.set(-0.28 * liftA + 0.06, 0, 0);
      if (flp) flp.rotation.set(0.24 * liftA - stride * 0.08, 0, 0);

      if (br) br.rotation.set(stride * 0.32, 0.08, -0.03);
      if (brl) brl.rotation.set(-0.24 * liftA + 0.04, 0, 0);
      if (brp) brp.rotation.set(0.20 * liftA - stride * 0.06, 0, 0);

      if (fr) fr.rotation.set(-stride * 0.34, -0.14, -0.04);
      if (frl) frl.rotation.set(-0.28 * liftB + 0.06, 0, 0);
      if (frp) frp.rotation.set(0.24 * liftB + stride * 0.08, 0, 0);

      if (bl) bl.rotation.set(-stride * 0.32, -0.08, 0.03);
      if (bll) bll.rotation.set(-0.24 * liftB + 0.04, 0, 0);
      if (blp) blp.rotation.set(0.20 * liftB + stride * 0.06, 0, 0);

      if (head) {
        head.rotation.set(-Math.cos(p * 2) * 0.022, -stride * 0.04, 0);
      }
      if (snout) {
        snout.rotation.set(Math.sin(time * 7.5) * 0.03, 0, 0);
      }
      if (whiskerLeft) whiskerLeft.rotation.set(0, Math.sin(time * 12) * 0.09, Math.cos(time * 9) * 0.04);
      if (whiskerRight) whiskerRight.rotation.set(0, -Math.sin(time * 12) * 0.09, -Math.cos(time * 9) * 0.04);

      if (drill) {
        drill.rotation.z = time * 8.5;
        drill.position.z = getBasePosZ(drill);
      }
      if (drillEnergyMat) {
        drillEnergyMat.emissiveIntensity = 1.24 + Math.sin(time * 6.0) * 0.12;
      }
      if (tail) {
        tail.rotation.set(0.50 + Math.cos(p * 2) * 0.05, stride * 0.14, 0);
      }
    } else {
      // Mecha Excavator Mole Idle: radar whisker-sweeps, periodic drill test spin-ups & front-paw ground taps
      const drillCycle = time % 4.2;
      const drillTest =
        drillCycle > 2.3 && drillCycle < 3.25
          ? Math.sin(((drillCycle - 2.3) / 0.95) * Math.PI)
          : 0;
      const radarYaw = servoStep(time, 5.0, [0, 0.12, 0.12, -0.12, 0]);
      const pawTap =
        drillCycle > 0.8 && drillCycle < 1.5
          ? Math.abs(Math.sin(((drillCycle - 0.8) / 0.7) * Math.PI * 2)) * 0.14
          : 0;
      const whiskerScan = Math.sin(time * 7.2);

      bounceY = 0;
      riderPitchX = drillTest * 0.018;
      riderRollZ = Math.sin(time * 38) * 0.008 * drillTest;

      if (torso) {
        const ty = getBasePosY(torso);
        torso.position.y = ty + Math.sin(time * 42) * 0.003 * drillTest;
        torso.rotation.set(drillTest * 0.025, radarYaw * 0.25, Math.sin(time * 38) * 0.010 * drillTest);
      }

      resetLegArticulation(fl, fll, flp, 0.14);
      resetLegArticulation(fr, frl, frp, -0.14);
      resetLegArticulation(bl, bll, blp, -0.08);
      resetLegArticulation(br, brl, brp, 0.08);
      if (fl) fl.rotation.x = -pawTap;
      if (fll) fll.rotation.x = pawTap * 0.5;

      if (head) {
        head.rotation.set(-0.02 + drillTest * 0.03, radarYaw, 0);
      }
      if (snout) {
        snout.rotation.set(whiskerScan * 0.04, radarYaw * 0.35, 0);
      }
      if (whiskerLeft) {
        whiskerLeft.rotation.set(0, whiskerScan * 0.10, Math.sin(time * 4.4) * 0.04);
      }
      if (whiskerRight) {
        whiskerRight.rotation.set(0, -whiskerScan * 0.10, -Math.sin(time * 4.4) * 0.04);
      }

      // Brief diagnostic drill calibration spin
      if (drill) {
        drill.rotation.z = drillTest > 0.01 ? time * 24 * drillTest : 0;
        drill.position.z = getBasePosZ(drill) - drillTest * 0.014;
      }
      if (drillEnergyMat) {
        drillEnergyMat.emissiveIntensity = 1.18 + drillTest * 0.42;
      }
      if (tail) {
        tail.rotation.set(0.50, Math.sin(time * 2.6) * 0.12, 0);
      }
    }
  } else if (mountType === 'red_flyer') {
    const {
      torso,
      frontLeftLeg: fl,
      frontRightLeg: fr,
      backLeftLeg: bl,
      backRightLeg: br,
      frontLeftLower: fll,
      frontRightLower: frl,
      backLeftLower: bll,
      backRightLower: brl,
      frontLeftFoot: flf,
      frontRightFoot: frf,
      backLeftFoot: blf,
      backRightFoot: brf,
      head,
      jaw,
      eyeLeft,
      eyeRight,
      internalCannon,
    } = parts;
    const bazookaEnergyMat = mountGroup.userData.bazookaEnergyMat as THREE.MeshStandardMaterial | undefined;

    const setLegPose = (
      leg: THREE.Object3D | undefined,
      lower: THREE.Object3D | undefined,
      foot: THREE.Object3D | undefined,
      baseY: number,
      baseZ: number,
      hipX: number,
      lowerX: number,
      footX: number
    ) => {
      if (leg) leg.rotation.set(hipX, baseY, baseZ);
      if (lower) lower.rotation.set(lowerX, 0, 0);
      if (foot) foot.rotation.set(footX, 0, 0);
    };

    let openAmount = 0;
    let cannonDeploy = 0;
    let eyePitch = 0;
    let eyeYaw = 0;
    let energyIntensity = 1.12;

    if (options?.attackActive) {
      const hasProgress = options.attackProgress !== undefined;
      if (!hasProgress) {
        // Continuous showcase pose (e.g. TitleArena3D jet_cannon_hop): wide jaw & deployed glowing plasma cannon
        const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
        openAmount = 0.94;
        cannonDeploy = 1.0;
        energyIntensity = 1.32 + pulse * 0.28;
        bounceY = 0;
        riderPitchX = -0.05;
        if (torso) {
          torso.position.y = getBasePosY(torso);
          torso.rotation.set(-0.08, 0, 0);
        }
        if (head) head.rotation.set(-0.14, 0, 0);
        setLegPose(fl, fll, flf, 0.14, 0.14, -0.18, 0.24, -0.06);
        setLegPose(fr, frl, frf, -0.14, -0.14, -0.18, 0.24, -0.06);
        setLegPose(bl, bll, blf, 0.18, 0.15, 0.24, -0.28, 0.04);
        setLegPose(br, brl, brf, -0.18, -0.15, 0.24, -0.28, 0.04);
      } else {
        const ap = THREE.MathUtils.clamp(options.attackProgress ?? 0.5, 0, 1);
        const wr = THREE.MathUtils.clamp(options.windupRatio ?? 0.44, 0.15, 0.85);
        if (ap < wr) {
          // Phase 1: crouch stance -> jaw hinges open -> internal cannon extends forward & charges magenta core
          const w = ap / wr;
          const brace = Math.sin(w * Math.PI * 0.5);
          openAmount = THREE.MathUtils.clamp(w / 0.62, 0, 1);
          cannonDeploy = THREE.MathUtils.clamp((w - 0.22) / 0.64, 0, 1);
          energyIntensity = 1.15 + cannonDeploy * 0.48;
          bounceY = -0.042 * brace;
          riderPitchX = -0.065 * brace;
          eyePitch = 0.08 * brace;
          if (torso) {
            torso.position.y = getBasePosY(torso) - 0.014 * brace;
            torso.rotation.set(-0.13 * brace, 0, 0);
          }
          if (head) head.rotation.set(-0.15 * brace, 0, 0);
          setLegPose(fl, fll, flf, 0.14, 0.16, -0.20 * brace, 0.26 * brace, -0.06 * brace);
          setLegPose(fr, frl, frf, -0.14, -0.16, -0.20 * brace, 0.26 * brace, -0.06 * brace);
          setLegPose(bl, bll, blf, 0.18, 0.18, 0.26 * brace, -0.32 * brace, 0.06 * brace);
          setLegPose(br, brl, brf, -0.18, -0.18, 0.26 * brace, -0.32 * brace, 0.06 * brace);
        } else {
          // Phase 2: plasma discharge surge + recoil -> retract cannon -> smooth jaw closure
          const f = (ap - wr) / Math.max(0.01, 1 - wr);
          const holdBlast = f < 0.66 ? 1.0 : Math.max(0, 1 - (f - 0.66) / 0.34);
          const recoil = Math.exp(-f * 4.4) * Math.sin(Math.min(1, f * 3.0) * Math.PI * 0.5);
          const tremor = f < 0.58 ? Math.sin(time * 52) * 0.022 : 0;
          openAmount = holdBlast;
          cannonDeploy = THREE.MathUtils.clamp((holdBlast - 0.12) / 0.52, 0, 1);
          energyIntensity = 1.18 + 0.52 * holdBlast + 0.12 * recoil;
          bounceY = 0.018 * recoil - 0.026 * holdBlast;
          riderPitchX = 0.095 * recoil - 0.03 * holdBlast;
          if (torso) {
            torso.position.y = getBasePosY(torso) - 0.008 * holdBlast;
            torso.rotation.set(-0.12 * holdBlast + 0.16 * recoil, 0, tremor);
          }
          if (head) head.rotation.set(-0.16 * holdBlast + 0.11 * recoil + tremor * 0.6, 0, 0);
          setLegPose(fl, fll, flf, 0.14, 0.16, -0.16 * holdBlast, 0.20 * holdBlast, -0.04 * holdBlast);
          setLegPose(fr, frl, frf, -0.14, -0.16, -0.16 * holdBlast, 0.20 * holdBlast, -0.04 * holdBlast);
          setLegPose(bl, bll, blf, 0.18, 0.17, 0.20 * holdBlast, -0.24 * holdBlast, 0.04 * holdBlast);
          setLegPose(br, brl, brf, -0.18, -0.17, 0.20 * holdBlast, -0.24 * holdBlast, 0.04 * holdBlast);
        }
      }
    } else if (options?.jumpProgress !== undefined) {
      // Dedicated toad jump: crouch anticipation -> explosive hind launch -> tucked leap -> cushioned landing
      const jp = THREE.MathUtils.clamp(options.jumpProgress, 0, 1);
      const airArc = Math.sin(jp * Math.PI);
      const crouch = jp < 0.16 ? Math.sin((jp / 0.16) * Math.PI) : jp > 0.84 ? Math.sin(((1 - jp) / 0.16) * Math.PI) : 0;
      const pitch = jp < 0.5 ? -0.22 * airArc : 0.16 * airArc;
      bounceY = -0.045 * crouch;
      riderPitchX = pitch * 0.65;
      if (torso) {
        torso.position.y = getBasePosY(torso) - 0.018 * crouch;
        torso.rotation.set(pitch, 0, 0);
      }
      if (head) head.rotation.set(-pitch * 0.45, 0, 0);
      setLegPose(fl, fll, flf, 0.14, 0.14, -0.44 * airArc + 0.18 * crouch, 0.34 * crouch + 0.28 * airArc, 0.18 * airArc);
      setLegPose(fr, frl, frf, -0.14, -0.14, -0.44 * airArc + 0.18 * crouch, 0.34 * crouch + 0.28 * airArc, 0.18 * airArc);
      setLegPose(bl, bll, blf, 0.18, 0.15, 0.62 * airArc - 0.24 * crouch, -0.58 * airArc + 0.32 * crouch, 0.26 * airArc);
      setLegPose(br, brl, brf, -0.18, -0.15, 0.62 * airArc - 0.24 * crouch, -0.58 * airArc + 0.32 * crouch, 0.26 * airArc);
    } else if (isMoving) {
      // Energetic toad bounding hop / muscular quadruped walk-hop with lower-leg & foot articulation
      const p = time * 10.6;
      const rawHop = Math.max(0, Math.sin(p));
      const hopLift = Math.pow(rawHop, 0.72);
      const pitchWave = Math.cos(p);

      bounceY = hopLift * 0.165;
      riderPitchX = -pitchWave * 0.085;
      riderRollZ = Math.sin(p * 0.5) * 0.016;

      if (torso) {
        torso.position.y = getBasePosY(torso);
        torso.rotation.set(pitchWave * 0.14, 0, Math.sin(p * 0.5) * 0.018);
      }
      if (head) head.rotation.set(-pitchWave * 0.07, 0, 0);

      setLegPose(
        fl, fll, flf, 0.14, 0.14,
        -0.42 * hopLift + 0.10,
        0.26 * hopLift - 0.06,
        0.18 * hopLift
      );
      setLegPose(
        fr, frl, frf, -0.14, -0.14,
        -0.42 * hopLift + 0.10,
        0.26 * hopLift - 0.06,
        0.18 * hopLift
      );
      setLegPose(
        bl, bll, blf, 0.18, 0.15,
        0.54 * hopLift - 0.14,
        -0.44 * hopLift + 0.10,
        0.22 * hopLift
      );
      setLegPose(
        br, brl, brf, -0.18, -0.15,
        0.54 * hopLift - 0.14,
        -0.44 * hopLift + 0.10,
        0.22 * hopLift
      );
    } else {
      // Cyber-Amphibian Plasma Rig Idle: crisp optic-turret eye saccades, grounded spring poise & latch click
      const headScan = servoStep(time, 5.4, [0, 0.07, 0.07, -0.07, 0]);
      const latchCycle = time % 4.6;
      const latchClick =
        latchCycle > 1.8 && latchCycle < 2.15
          ? Math.sin(((latchCycle - 1.8) / 0.35) * Math.PI) * 0.06
          : 0;
      bounceY = 0;
      riderPitchX = 0;
      riderRollZ = 0;

      if (torso) {
        torso.position.y = getBasePosY(torso);
        torso.rotation.set(-0.02, headScan * 0.25, 0);
      }
      if (head) {
        head.rotation.set(-0.02, headScan, 0);
      }

      // Crisp stepped binocular optic-turret tracking
      eyeYaw = servoStep(time, 3.6, [0, 0.16, -0.14, 0.08, -0.04]);
      eyePitch = servoStep(time, 3.6, [0, 0.06, -0.05, 0.04, 0]);
      energyIntensity = 1.14 + Math.sin(time * 3.4) * 0.10;

      // Grounded hydraulic leg posture
      setLegPose(fl, fll, flf, 0.14, 0.14, 0, 0, 0);
      setLegPose(fr, frl, frf, -0.14, -0.14, 0, 0, 0);
      setLegPose(bl, bll, blf, 0.18, 0.15, 0, 0, 0);
      setLegPose(br, brl, brf, -0.18, -0.15, 0, 0, 0);

      // Mouth stays firmly sealed unless performing latch-test click or UI showcase cannon peek
      openAmount = latchClick;
      if (!options?.inGame && options?.attackActive === undefined) {
        const cycle = time % 5.4;
        if (cycle > 2.8 && cycle < 4.9) {
          const sub = (cycle - 2.8) / 2.1;
          openAmount = Math.min(1, Math.sin(sub * Math.PI) * 1.45);
          cannonDeploy = openAmount > 0.12 ? Math.min(1, (openAmount - 0.12) / 0.45) : 0;
          energyIntensity = 1.14 + cannonDeploy * 0.36;
        }
      }
    }

    if (eyeLeft) {
      eyeLeft.rotation.set(eyePitch, 0.36 + eyeYaw, 0);
    }
    if (eyeRight) {
      eyeRight.rotation.set(eyePitch, -0.36 + eyeYaw * 0.85, 0);
    }

    if (jaw) {
      jaw.rotation.x = -0.96 * openAmount;
    }
    if (internalCannon) {
      if (cannonDeploy > 0.02) {
        internalCannon.visible = true;
        internalCannon.scale.setScalar(0.22 + cannonDeploy * 0.84);
        internalCannon.position.set(0, -0.034 - 0.004 * cannonDeploy, 0.045 - cannonDeploy * 0.190);
      } else {
        internalCannon.visible = false;
        internalCannon.scale.setScalar(0.01);
        internalCannon.position.set(0, -0.034, 0.045);
      }
    }
    if (bazookaEnergyMat) {
      bazookaEnergyMat.emissiveIntensity = energyIntensity;
    }
  } else if (mountType === 'golden_lion') {
    const {
      torso,
      neck,
      frontLeftLeg: fl,
      frontRightLeg: fr,
      backLeftLeg: bl,
      backRightLeg: br,
      frontLeftLower: fll,
      frontRightLower: frl,
      backLeftLower: bll,
      backRightLower: brl,
      frontLeftFoot: flf,
      frontRightFoot: frf,
      backLeftFoot: blf,
      backRightFoot: brf,
      tail,
      tailSeg1,
      tailSeg2,
      mane,
      head,
      jaw,
      earLeft,
      earRight,
    } = parts;

    const solleonSolarMats = mountGroup.userData.solleonSolarMats as
      | Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }>
      | undefined;

    const setLionLeg = (
      leg: THREE.Object3D | undefined,
      lower: THREE.Object3D | undefined,
      foot: THREE.Object3D | undefined,
      hipX: number,
      lowerX: number,
      footX: number
    ) => {
      if (leg) leg.rotation.set(hipX, 0, 0);
      if (lower) lower.rotation.set(lowerX, 0, 0);
      if (foot) foot.rotation.set(footX, 0, 0);
    };

    const applyLionTailWave = (basePitch: number, segPitch: number, yawAmp: number, freq: number) => {
      if (tail) {
        tail.rotation.set(basePitch, Math.sin(time * freq) * yawAmp, 0);
      }
      if (tailSeg1) {
        tailSeg1.rotation.set(segPitch, Math.sin(time * freq - 0.65) * yawAmp * 0.72, 0);
      }
      if (tailSeg2) {
        tailSeg2.rotation.set(segPitch * 0.85, Math.sin(time * freq - 1.30) * yawAmp * 0.85, 0);
      }
    };

    let solarBoost = 0;

    if (options?.attackActive) {
      const ap = THREE.MathUtils.clamp(options.attackProgress ?? 0.5, 0, 1);
      const wr = THREE.MathUtils.clamp(options.windupRatio ?? 0.35, 0.15, 0.85);
      if (head) head.rotation.order = 'YXZ';
      if (ap < wr) {
        // Phase 1: crouch predator coil, pin ears, lower neck & flare solar core before roar
        const w = Math.sin((ap / wr) * Math.PI * 0.5);
        bounceY = -0.048 * w;
        riderPitchX = -0.09 * w;
        solarBoost = 0.48 * w;
        if (torso) {
          torso.position.y = getBasePosY(torso) - 0.014 * w;
          torso.rotation.set(-0.15 * w, 0, 0);
        }
        if (neck) neck.rotation.set(-0.14 * w, 0, 0);
        if (head) head.rotation.set(-0.22 * w, 0, 0);
        if (jaw) jaw.rotation.x = -0.18 * w;
        if (earLeft) earLeft.rotation.set(0.24 - 0.24 * w, -0.26, 0.54);
        if (earRight) earRight.rotation.set(0.24 - 0.24 * w, 0.26, -0.54);
        setLionLeg(fl, fll, flf, -0.24 * w, 0.30 * w, -0.06 * w);
        setLionLeg(fr, frl, frf, -0.24 * w, 0.30 * w, -0.06 * w);
        setLionLeg(bl, bll, blf, 0.26 * w, -0.32 * w, 0.06 * w);
        setLionLeg(br, brl, brf, 0.26 * w, -0.32 * w, 0.06 * w);
        if (mane) {
          const s = 1 + 0.14 * w;
          mane.scale.set(s, s, s);
        }
        applyLionTailWave(0.20 * w, 0.10 * w, 0.16, 12.0);
      } else {
        // Phase 2: Majestic Rugido Solar burst — throw head back, roar wide, flare golden mane!
        const f = (ap - wr) / Math.max(0.01, 1 - wr);
        const roar = Math.sin(Math.min(1, f * 1.15) * Math.PI);
        const tremor = Math.sin(time * 46) * 0.028 * roar;
        bounceY = 0.042 * roar;
        riderPitchX = 0.11 * roar;
        solarBoost = 0.85 * roar;
        if (torso) {
          torso.position.y = getBasePosY(torso);
          torso.rotation.set(0.16 * roar, 0, tremor);
        }
        if (neck) neck.rotation.set(0.16 * roar, 0, 0);
        if (head) head.rotation.set(0.24 * roar + tremor, 0, 0);
        if (jaw) jaw.rotation.x = -0.82 * roar;
        if (earLeft) earLeft.rotation.set(0.24 - 0.30 * roar, -0.26, 0.54 + 0.10 * roar);
        if (earRight) earRight.rotation.set(0.24 - 0.30 * roar, 0.26, -0.54 - 0.10 * roar);
        setLionLeg(fl, fll, flf, -0.18 * roar, 0.22 * roar, -0.04 * roar);
        setLionLeg(fr, frl, frf, -0.18 * roar, 0.22 * roar, -0.04 * roar);
        setLionLeg(bl, bll, blf, 0.20 * roar, -0.24 * roar, 0.04 * roar);
        setLionLeg(br, brl, brf, 0.20 * roar, -0.24 * roar, 0.04 * roar);
        if (mane) {
          const s = 1 + 0.14 * roar + Math.sin(time * 32) * 0.025 * roar;
          mane.scale.set(s, s, s);
        }
        applyLionTailWave(-0.18 * roar, -0.10 * roar, 0.32 * roar, 17.0);
      }
    } else if (isMoving) {
      // True asymmetric feline bounding gallop with spinal flexion, stifle/wrist bend & flared mane
      const p = time * 14.5;
      const bound = 0.5 - 0.5 * Math.cos(p);
      const fLPhase = p;
      const fRPhase = p + 0.65;
      const bLPhase = p + Math.PI + 0.30;
      const bRPhase = p + Math.PI + 0.95;

      bounceY = bound * 0.102;
      riderPitchX = Math.sin(p) * 0.068;
      riderRollZ = Math.cos(p) * 0.026;
      solarBoost = 0.22 + Math.sin(p) * 0.08;

      const flHip = Math.sin(fLPhase) * 0.46;
      const frHip = Math.sin(fRPhase) * 0.46;
      const blHip = Math.sin(bLPhase) * 0.50;
      const brHip = Math.sin(bRPhase) * 0.50;

      const flLift = Math.max(0, Math.cos(fLPhase));
      const frLift = Math.max(0, Math.cos(fRPhase));
      const blLift = Math.max(0, -Math.cos(bLPhase));
      const brLift = Math.max(0, -Math.cos(bRPhase));

      setLionLeg(fl, fll, flf, flHip, 0.36 * flLift - 0.06, -0.24 * flLift - flHip * 0.18);
      setLionLeg(fr, frl, frf, frHip, 0.36 * frLift - 0.06, -0.24 * frLift - frHip * 0.18);
      setLionLeg(bl, bll, blf, blHip, -0.34 * blLift + 0.06, 0.22 * blLift - blHip * 0.16);
      setLionLeg(br, brl, brf, brHip, -0.34 * brLift + 0.06, 0.22 * brLift - brHip * 0.16);

      if (torso) {
        torso.position.y = getBasePosY(torso);
        torso.rotation.set(Math.sin(p + 0.4) * 0.082, 0, Math.cos(p) * 0.032);
      }
      if (neck) {
        neck.rotation.set(-Math.sin(p + 0.4) * 0.045, 0, 0);
      }
      if (head) {
        head.rotation.order = 'YXZ';
        head.rotation.set(-Math.sin(p + 0.4) * 0.045, 0, 0);
      }
      if (jaw) jaw.rotation.x = -(0.04 + Math.max(0, Math.sin(p)) * 0.06);
      if (earLeft) earLeft.rotation.set(0.20 + Math.sin(p) * 0.04, -0.26, 0.54);
      if (earRight) earRight.rotation.set(0.20 + Math.sin(p) * 0.04, 0.26, -0.54);
      if (mane) {
        const pulse = 1 + Math.sin(time * 14.5) * 0.032;
        mane.scale.set(pulse, pulse, pulse);
      }
      applyLionTailWave(0.06 + Math.cos(p) * 0.09, Math.sin(p - 0.4) * 0.10, 0.26, 8.2);
    } else {
      // Regal Solar Cyber-Lion Idle: grounded sentinel stance, smooth feline patrol scan, ear flicks & tail sweep
      const pawShift = servoStep(time, 5.6, [0, 0.05, 0, -0.05]);
      bounceY = 0;
      riderPitchX = 0;
      solarBoost = 0.14 * (Math.sin(time * 3.0) * 0.5 + 0.5);

      setLionLeg(fl, fll, flf, pawShift, -pawShift * 0.8, 0);
      setLionLeg(fr, frl, frf, -pawShift * 0.5, pawShift * 0.4, 0);
      setLionLeg(bl, bll, blf, 0, 0, 0);
      setLionLeg(br, brl, brf, 0, 0, 0);

      if (torso) {
        torso.position.y = getBasePosY(torso);
        torso.rotation.set(0, pawShift * 0.45, 0);
      }
      if (mane) {
        mane.scale.set(1, 1, 1);
      }
      applyLionTailWave(0.02, 0.04, 0.24, 3.0);

      // Crisp independent mechanical ear radar flicks
      const earCycle = time % 4.6;
      const earFlickL = earCycle > 1.2 && earCycle < 1.55 ? Math.sin(((earCycle - 1.2) / 0.35) * Math.PI) * 0.16 : 0;
      const earFlickR = earCycle > 3.1 && earCycle < 3.45 ? Math.sin(((earCycle - 3.1) / 0.35) * Math.PI) * 0.16 : 0;
      if (earLeft) earLeft.rotation.set(0.24 - earFlickL, -0.26, 0.54 + earFlickL * 0.6);
      if (earRight) earRight.rotation.set(0.24 - earFlickR, 0.26, -0.54 - earFlickR * 0.6);

      if (head) {
        head.rotation.order = 'YXZ';
        let lookState = mountGroup.userData.solleonLookState as
          | {
              lastTime: number;
              nextSwitchTime: number;
              curYaw: number;
              curPitch: number;
              curRoll: number;
              targetYaw: number;
              targetPitch: number;
              targetRoll: number;
            }
          | undefined;

        if (!lookState) {
          lookState = {
            lastTime: time,
            nextSwitchTime: time + 0.8 + Math.random() * 1.4,
            curYaw: 0,
            curPitch: 0.03,
            curRoll: 0,
            targetYaw: (Math.random() - 0.5) * 0.45,
            targetPitch: 0.02 + Math.random() * 0.08,
            targetRoll: 0,
          };
          mountGroup.userData.solleonLookState = lookState;
        }

        if (time < lookState.lastTime || time - lookState.lastTime > 1.0) {
          lookState.lastTime = time;
          lookState.nextSwitchTime = time + 1.0 + Math.random() * 1.6;
        }

        const dt = Math.max(0.001, Math.min(0.1, time - lookState.lastTime));
        lookState.lastTime = time;

        if (time >= lookState.nextSwitchTime) {
          const rollDice = Math.random();
          if (rollDice < 0.22) {
            lookState.targetYaw = (Math.random() - 0.5) * 0.14;
            lookState.targetPitch = 0.02 + Math.random() * 0.09;
            lookState.targetRoll = (Math.random() - 0.5) * 0.04;
          } else {
            const dir = rollDice < 0.61 ? 1 : -1;
            lookState.targetYaw = dir * (0.20 + Math.random() * 0.22);
            lookState.targetPitch = -0.06 + Math.random() * 0.18;
            lookState.targetRoll = -dir * (0.02 + Math.random() * 0.045);
          }
          lookState.nextSwitchTime = time + 1.4 + Math.random() * 1.8;
        }

        lookState.curYaw = THREE.MathUtils.damp(lookState.curYaw, lookState.targetYaw, 4.6, dt);
        lookState.curPitch = THREE.MathUtils.damp(lookState.curPitch, lookState.targetPitch, 4.4, dt);
        lookState.curRoll = THREE.MathUtils.damp(lookState.curRoll, lookState.targetRoll, 4.2, dt);

        if (neck) {
          neck.rotation.set(lookState.curPitch * 0.28, lookState.curYaw * 0.25, 0);
        }
        head.rotation.set(lookState.curPitch * 0.78, lookState.curYaw * 0.78, lookState.curRoll);
      }
      if (jaw) jaw.rotation.x = 0;
    }

    if (solleonSolarMats) {
      for (let i = 0; i < solleonSolarMats.length; i++) {
        const entry = solleonSolarMats[i];
        entry.mat.emissiveIntensity = Math.max(0.75, entry.baseIntensity + solarBoost);
      }
    }
  } else if (mountType === 'frost_dragon') {
    const {
      torso,
      neck,
      neckSeg1,
      neckSeg2,
      leftWing,
      rightWing,
      leftWingOuter,
      rightWingOuter,
      tail,
      tailSeg1,
      tailSeg2,
      frontLeftLeg: fl,
      frontRightLeg: fr,
      backLeftLeg: bl,
      backRightLeg: br,
      frontLeftLower: fll,
      frontRightLower: frl,
      backLeftLower: bll,
      backRightLower: brl,
      frontLeftFoot: flf,
      frontRightFoot: frf,
      backLeftFoot: blf,
      backRightFoot: brf,
      head,
      jaw,
    } = parts;
    const borealisEnergyMats = mountGroup.userData.borealisEnergyMats as
      | Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }>
      | undefined;
    let frostBoost = 0;

    const setDragonLeg = (
      hip: THREE.Object3D | undefined,
      lower: THREE.Object3D | undefined,
      foot: THREE.Object3D | undefined,
      hipX: number,
      lowerX: number,
      footX: number,
      splayZ = 0
    ) => {
      if (hip) hip.rotation.set(hipX, 0, splayZ);
      if (lower) lower.rotation.x = lowerX;
      if (foot) foot.rotation.x = footX;
    };

    // Strict seat-safe wing helper:
    // leftWing extends -X: rotation.y >= 0.12 sweeps backward (+Z), rotation.z < 0 lifts upward (+Y)
    // rightWing extends +X: rotation.y <= -0.12 sweeps backward (+Z), rotation.z > 0 lifts upward (+Y)
    const setDragonWings = (pitchX: number, sweepBackY: number, liftZ: number, outerSweepY: number, outerLiftZ: number) => {
      const safeSweep = Math.max(0.10, sweepBackY);
      const safeLift = THREE.MathUtils.clamp(liftZ, -0.22, 0.42);
      const safeOuterSweep = Math.max(0.0, outerSweepY);
      const safeOuterLift = THREE.MathUtils.clamp(outerLiftZ, -0.28, 0.36);

      if (leftWing) leftWing.rotation.set(pitchX, safeSweep, -safeLift);
      if (rightWing) rightWing.rotation.set(pitchX, -safeSweep, safeLift);
      if (leftWingOuter) leftWingOuter.rotation.set(0, safeOuterSweep, -safeOuterLift);
      if (rightWingOuter) rightWingOuter.rotation.set(0, -safeOuterSweep, safeOuterLift);
    };

    const setDragonNeck = (basePitch: number, yaw: number, segWave: number) => {
      if (neck) neck.rotation.set(basePitch * 0.42, yaw * 0.35, 0);
      if (neckSeg1) neckSeg1.rotation.set(basePitch * 0.34 + segWave * 0.06, yaw * 0.32, 0);
      if (neckSeg2) neckSeg2.rotation.set(basePitch * 0.24 - segWave * 0.05, yaw * 0.33, 0);
    };

    const applyDragonTailWave = (basePitch: number, yawAmp: number, freq: number) => {
      if (tail) tail.rotation.set(basePitch, Math.sin(time * freq) * yawAmp * 0.45, 0);
      if (tailSeg1) tailSeg1.rotation.set(basePitch * 0.35, Math.sin(time * freq - 0.85) * yawAmp * 0.65, 0);
      if (tailSeg2) tailSeg2.rotation.set(basePitch * 0.25, Math.sin(time * freq - 1.70) * yawAmp * 0.85, 0);
    };

    // Showcase Sopro Glacial in UI galleries when attackActive is undefined and !inGame
    let isAttacking = Boolean(options?.attackActive);
    let ap = THREE.MathUtils.clamp(options?.attackProgress ?? 0.5, 0, 1);
    const wr = THREE.MathUtils.clamp(options?.windupRatio ?? 0.39, 0.15, 0.85);
    if (!isAttacking && !options?.inGame && options?.attackActive === undefined) {
      const cycle = time % 5.8;
      if (cycle > 2.9 && cycle < 4.7) {
        isAttacking = true;
        ap = (cycle - 2.9) / 1.8;
      }
    }

    if (isAttacking) {
      if (ap < wr) {
        // Phase 1: Glacial inhale — rear chest (+X) & S-neck (+X) up/back, flare wings wide, open jaw downward (-X)
        const w = Math.sin((ap / wr) * Math.PI * 0.5);
        bounceY = 0.048 * w;
        riderPitchX = -0.09 * w;
        frostBoost = 0.72 * w;
        if (torso) {
          torso.position.y = getBasePosY(torso);
          torso.rotation.set(0.15 * w, 0, 0);
        }
        setDragonNeck(0.22 * w, 0, w);
        if (head) head.rotation.set(0.12 * w, 0, 0);
        if (jaw) jaw.rotation.x = -0.18 * w;
        setDragonWings(0.10 * w, 0.20 + 0.16 * w, 0.08 + 0.32 * w, 0.08 * w, 0.22 * w);
        setDragonLeg(fl, fll, flf, -0.26 * w, 0.24 * w, 0.04 * w, -0.05);
        setDragonLeg(fr, frl, frf, -0.26 * w, 0.24 * w, 0.04 * w, 0.05);
        setDragonLeg(bl, bll, blf, 0.24 * w, -0.20 * w, -0.04 * w, -0.05);
        setDragonLeg(br, brl, brf, 0.24 * w, -0.20 * w, -0.04 * w, 0.05);
        applyDragonTailWave(-0.18 * w, 0.14 * w, 11.0);
      } else {
        // Phase 2: Sopro Glacial frost breath blast — lunge neck forward (-X), snap jaw wide DOWNWARD (-X), aim forward
        const f = (ap - wr) / Math.max(0.01, 1 - wr);
        const surge = Math.sin(Math.min(1, f * 1.15) * Math.PI);
        const tremor = Math.sin(time * 42) * 0.024 * surge;
        const wingBeat = Math.sin(time * 15) * 0.16 * surge;
        bounceY = 0.064 * surge;
        riderPitchX = 0.08 * surge;
        frostBoost = 1.15 * surge;
        if (torso) {
          torso.position.y = getBasePosY(torso);
          torso.rotation.set(-0.11 * surge, 0, tremor);
        }
        setDragonNeck(-0.28 * surge, Math.sin(time * 16) * 0.05 * surge, -surge);
        if (head) head.rotation.set(-0.04 * surge + tremor, Math.sin(time * 20) * 0.05 * surge, 0);
        if (jaw) jaw.rotation.x = -(0.72 * surge + Math.abs(Math.sin(time * 34)) * 0.08 * surge);
        setDragonWings(-0.08 * surge, 0.24 + 0.14 * surge, 0.12 + wingBeat, 0.12 * surge, wingBeat * 0.75);
        setDragonLeg(fl, fll, flf, -0.18 * surge, 0.16 * surge, 0.04 * surge, -0.06);
        setDragonLeg(fr, frl, frf, -0.18 * surge, 0.16 * surge, 0.04 * surge, 0.06);
        setDragonLeg(bl, bll, blf, 0.22 * surge, -0.18 * surge, -0.04 * surge, -0.06);
        setDragonLeg(br, brl, brf, 0.22 * surge, -0.18 * surge, -0.04 * surge, 0.06);
        applyDragonTailWave(0.16 * surge, 0.30 * surge, 14.0);
      }
    } else if (isMoving) {
      // Majestic winged draconic stride + synchronized sweeping wingbeats + articulated neck/tail
      const strideP = time * 10.2;
      const flapP = time * 6.4;
      const strideA = Math.sin(strideP);
      const strideB = Math.sin(strideP + Math.PI);
      const liftA = Math.max(0, Math.cos(strideP));
      const liftB = Math.max(0, -Math.cos(strideP));
      const wingLift = 0.08 + Math.sin(flapP) * 0.28;
      const wingSweep = 0.20 + Math.cos(flapP) * 0.10;

      bounceY = (0.5 - 0.5 * Math.cos(flapP)) * 0.092;
      riderPitchX = -Math.cos(flapP) * 0.048;
      riderRollZ = strideA * 0.032;
      frostBoost = 0.22 + Math.sin(flapP) * 0.08;

      setDragonWings(Math.sin(flapP) * 0.08, wingSweep, wingLift, 0.04 + Math.cos(flapP) * 0.06, Math.sin(flapP - 0.55) * 0.22);
      if (torso) {
        torso.position.y = getBasePosY(torso);
        torso.rotation.set(Math.cos(flapP) * 0.065, strideA * 0.04, strideA * 0.035);
      }
      setDragonNeck(Math.cos(flapP) * 0.08, -strideA * 0.08, Math.sin(flapP));
      if (head) head.rotation.set(-Math.cos(flapP) * 0.07, Math.sin(time * 1.8) * 0.10, 0);
      if (jaw) jaw.rotation.x = -(0.025 + Math.max(0, Math.sin(flapP)) * 0.055);

      setDragonLeg(fl, fll, flf, strideA * 0.44, 0.30 * liftA - 0.05, -0.20 * liftA, -0.04);
      setDragonLeg(br, brl, brf, strideA * 0.44, -0.28 * liftA + 0.05, 0.18 * liftA, 0.04);
      setDragonLeg(fr, frl, frf, strideB * 0.44, 0.30 * liftB - 0.05, -0.20 * liftB, 0.04);
      setDragonLeg(bl, bll, blf, strideB * 0.44, -0.28 * liftB + 0.05, 0.18 * liftB, -0.04);
      applyDragonTailWave(Math.cos(flapP - 0.5) * 0.10, 0.26, 6.0);
    } else {
      // Cryo-Mecha Wyvern Idle: grounded poise, mechanical radiator wing-spreads, serpentine neck sweep
      const wingCycle = time % 5.6;
      const wingSpread =
        wingCycle > 1.4 && wingCycle < 3.6
          ? Math.sin(((wingCycle - 1.4) / 2.2) * Math.PI)
          : 0;
      const headYaw = servoStep(time, 6.2, [0, 0.20, 0.20, -0.20, 0]);
      const wingLift = 0.06 + wingSpread * 0.26;
      const wingSweep = 0.18 + wingSpread * 0.14;

      bounceY = 0;
      riderPitchX = -wingSpread * 0.022;
      frostBoost = 0.16 * (Math.sin(time * 2.6) * 0.5 + 0.5) + wingSpread * 0.18;

      setDragonWings(wingSpread * 0.08, wingSweep, wingLift, 0.04 + wingSpread * 0.08, wingSpread * 0.20);
      if (torso) {
        torso.position.y = getBasePosY(torso);
        torso.rotation.set(wingSpread * 0.025, headYaw * 0.14, 0);
      }
      setDragonNeck(wingSpread * 0.04, headYaw * 0.55, Math.sin(time * 1.4));
      if (head) head.rotation.set(-wingSpread * 0.04, headYaw * 0.75, Math.sin(time * 1.1) * 0.03);
      if (jaw) jaw.rotation.x = 0;

      setDragonLeg(fl, fll, flf, 0, 0, 0, -0.03);
      setDragonLeg(br, brl, brf, 0, 0, 0, 0.03);
      setDragonLeg(fr, frl, frf, 0, 0, 0, 0.03);
      setDragonLeg(bl, bll, blf, 0, 0, 0, -0.03);
      applyDragonTailWave(0.04, 0.22, 2.6);
    }

    if (borealisEnergyMats) {
      for (let i = 0; i < borealisEnergyMats.length; i++) {
        const entry = borealisEnergyMats[i];
        entry.mat.emissiveIntensity = Math.max(0.75, entry.baseIntensity + frostBoost);
      }
    }
  } else if (mountType === 'shadow_panther') {
    const {
      torso,
      neck,
      neckSeg1,
      frontLeftLeg: fl,
      frontRightLeg: fr,
      backLeftLeg: bl,
      backRightLeg: br,
      frontLeftLower: fll,
      frontRightLower: frl,
      backLeftLower: bll,
      backRightLower: brl,
      frontLeftFoot: flf,
      frontRightFoot: frf,
      backLeftFoot: blf,
      backRightFoot: brf,
      tail,
      tailSeg1,
      tailSeg2,
      tailSeg3,
      head,
      jaw,
      earLeft,
      earRight,
    } = parts;

    const umbraEnergyMats = mountGroup.userData.umbraEnergyMats as
      | Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }>
      | undefined;

    const setPantherLeg = (
      hipObj: THREE.Object3D | undefined,
      lowerObj: THREE.Object3D | undefined,
      footObj: THREE.Object3D | undefined,
      hipX: number,
      kneeX: number,
      footX: number,
      hipZ = 0
    ) => {
      if (hipObj) hipObj.rotation.set(hipX, 0, hipZ);
      if (lowerObj) lowerObj.rotation.set(kneeX, 0, 0);
      if (footObj) footObj.rotation.set(footX, 0, 0);
    };

    const applyPantherTailWave = (
      basePitch: number,
      midPitch: number,
      yawAmp: number,
      freq: number
    ) => {
      if (tail) {
        tail.rotation.x = basePitch;
        tail.rotation.y = Math.sin(time * freq) * yawAmp * 0.45;
        tail.rotation.z = Math.cos(time * freq * 0.75) * yawAmp * 0.14;
      }
      if (tailSeg1) {
        tailSeg1.rotation.x = midPitch;
        tailSeg1.rotation.y = Math.sin(time * freq - 0.55) * yawAmp * 0.75;
      }
      if (tailSeg2) {
        tailSeg2.rotation.x = midPitch * 0.72;
        tailSeg2.rotation.y = Math.sin(time * freq - 1.15) * yawAmp * 0.95;
      }
      if (tailSeg3) {
        tailSeg3.rotation.x = midPitch * 0.45;
        tailSeg3.rotation.y = Math.sin(time * freq - 1.75) * yawAmp * 1.15;
      }
    };

    let shadowGlowBoost = 0;

    if (options?.attackActive) {
      // Salto das Sombras: coiled shadow-pounce crouch -> fangs bared -> violet energy surge!
      const ap = THREE.MathUtils.clamp(options.attackProgress ?? 0.45, 0, 1);
      const wr = options.windupRatio ?? 0.34;
      if (ap < wr) {
        const w = Math.sin((ap / Math.max(0.01, wr)) * Math.PI * 0.5);
        bounceY = -0.044 * w;
        riderPitchX = -0.08 * w;
        shadowGlowBoost = 0.48 * w;
        if (torso) {
          torso.position.y = getBasePosY(torso) - 0.018 * w;
          torso.rotation.set(-0.14 * w, 0, 0);
        }
        if (neck) neck.rotation.set(-0.08 * w, 0, 0);
        if (neckSeg1) neckSeg1.rotation.set(-0.06 * w, 0, 0);
        if (head) head.rotation.set(0.18 * w, 0, 0);
        if (jaw) jaw.rotation.x = -0.22 * w;
        if (earLeft) earLeft.rotation.set(0.24 - 0.20 * w, -0.24, 0.42 + 0.14 * w);
        if (earRight) earRight.rotation.set(0.24 - 0.20 * w, 0.24, -0.42 - 0.14 * w);
        setPantherLeg(fl, fll, flf, -0.28 * w, 0.36 * w, -0.08 * w);
        setPantherLeg(fr, frl, frf, -0.28 * w, 0.36 * w, -0.08 * w);
        setPantherLeg(bl, bll, blf, 0.30 * w, -0.36 * w, 0.06 * w);
        setPantherLeg(br, brl, brf, 0.30 * w, -0.36 * w, 0.06 * w);
        applyPantherTailWave(0.14 * w, 0.10 * w, 0.26 * w, 14.0);
      } else {
        const f = (ap - wr) / Math.max(0.01, 1 - wr);
        const burst = Math.sin(Math.min(1, f * 1.12) * Math.PI);
        const tremor = Math.sin(time * 42) * 0.022 * burst;
        bounceY = 0.036 * burst - 0.016;
        riderPitchX = 0.08 * burst;
        shadowGlowBoost = 0.85 * burst;
        if (torso) {
          torso.position.y = getBasePosY(torso) - 0.008;
          torso.rotation.set(0.12 * burst - 0.04, 0, tremor);
        }
        if (neck) neck.rotation.set(-0.12 * burst, 0, 0);
        if (neckSeg1) neckSeg1.rotation.set(-0.08 * burst, 0, 0);
        if (head) head.rotation.set(0.14 * burst, 0, 0);
        if (jaw) jaw.rotation.x = -0.46 * burst;
        if (earLeft) earLeft.rotation.set(0.24 - 0.24 * burst, -0.24, 0.42 + 0.18 * burst);
        if (earRight) earRight.rotation.set(0.24 - 0.24 * burst, 0.24, -0.42 - 0.18 * burst);
        setPantherLeg(fl, fll, flf, -0.22 * burst, 0.28 * burst, -0.06 * burst);
        setPantherLeg(fr, frl, frf, -0.22 * burst, 0.28 * burst, -0.06 * burst);
        setPantherLeg(bl, bll, blf, 0.24 * burst, -0.30 * burst, 0.06 * burst);
        setPantherLeg(br, brl, brf, 0.24 * burst, -0.30 * burst, 0.06 * burst);
        applyPantherTailWave(0.10 * burst, -0.08 * burst, 0.42 * burst, 18.0);
      }
    } else if (isMoving) {
      // Sleek low-slung stealth panther prowl-gallop: crouched spine, sinuous flex, fluid joint articulation
      const p = time * 15.8;
      const bound = 0.5 - 0.5 * Math.cos(p);
      const fLPhase = p;
      const fRPhase = p + 0.62;
      const bLPhase = p + Math.PI + 0.28;
      const bRPhase = p + Math.PI + 0.90;

      bounceY = bound * 0.068;
      riderPitchX = 0.04 + Math.sin(p) * 0.048;
      riderRollZ = Math.cos(p) * 0.024;
      shadowGlowBoost = 0.18 + Math.sin(p) * 0.08;

      const flHip = Math.sin(fLPhase) * 0.44;
      const frHip = Math.sin(fRPhase) * 0.44;
      const blHip = Math.sin(bLPhase) * 0.48;
      const brHip = Math.sin(bRPhase) * 0.48;

      const flLift = Math.max(0, Math.cos(fLPhase));
      const frLift = Math.max(0, Math.cos(fRPhase));
      const blLift = Math.max(0, -Math.cos(bLPhase));
      const brLift = Math.max(0, -Math.cos(bRPhase));

      setPantherLeg(fl, fll, flf, flHip, 0.34 * flLift - 0.04, -0.22 * flLift - flHip * 0.16);
      setPantherLeg(fr, frl, frf, frHip, 0.34 * frLift - 0.04, -0.22 * frLift - frHip * 0.16);
      setPantherLeg(bl, bll, blf, blHip, -0.32 * blLift + 0.04, 0.20 * blLift - blHip * 0.15);
      setPantherLeg(br, brl, brf, brHip, -0.32 * brLift + 0.04, 0.20 * brLift - brHip * 0.15);

      if (torso) {
        torso.position.y = getBasePosY(torso) - 0.012;
        torso.rotation.set(-0.05 + Math.sin(p + 0.4) * 0.064, Math.cos(p) * 0.036, Math.cos(p) * 0.026);
      }
      if (neck) neck.rotation.set(-0.04 - Math.sin(p + 0.4) * 0.035, -Math.cos(p) * 0.03, 0);
      if (neckSeg1) neckSeg1.rotation.set(-0.02, 0, 0);
      if (head) head.rotation.set(0.06 - Math.sin(p + 0.4) * 0.035, -Math.cos(p) * 0.03, 0);
      if (jaw) jaw.rotation.x = -(0.02 + Math.max(0, Math.sin(p)) * 0.04);
      if (earLeft) earLeft.rotation.set(0.20 + Math.sin(p) * 0.03, -0.24, 0.42);
      if (earRight) earRight.rotation.set(0.20 + Math.sin(p) * 0.03, 0.24, -0.42);
      applyPantherTailWave(0.06 + Math.cos(p) * 0.08, Math.sin(p - 0.4) * 0.09, 0.32, 9.2);
    } else {
      // Stealth Cyber-Panther Idle: crouched hydraulic stalker poise, stepped predator locks & ear-radar flicks
      const targetLockYaw = servoStep(time, 5.4, [0, 0.22, 0.22, -0.22, -0.22, 0]);
      const stalkShift = servoStep(time, 5.4, [0, -0.025, -0.025, 0.02, 0.02, 0]);
      bounceY = 0;
      riderPitchX = stalkShift * 0.4;
      shadowGlowBoost = 0.16 * (Math.sin(time * 2.8) * 0.5 + 0.5);

      setPantherLeg(fl, fll, flf, stalkShift, -stalkShift * 1.2, 0);
      setPantherLeg(fr, frl, frf, -stalkShift * 0.6, stalkShift * 0.8, 0);
      setPantherLeg(bl, bll, blf, -stalkShift * 0.5, stalkShift * 0.7, 0);
      setPantherLeg(br, brl, brf, stalkShift * 0.5, -stalkShift * 0.7, 0);

      if (torso) {
        torso.position.y = getBasePosY(torso);
        torso.rotation.set(-0.03 + stalkShift * 0.5, targetLockYaw * 0.16, 0);
      }
      if (neck) neck.rotation.set(-0.02, targetLockYaw * 0.30, 0);
      if (neckSeg1) neckSeg1.rotation.set(0.01, targetLockYaw * 0.22, 0);
      if (head) head.rotation.set(0.02, targetLockYaw * 0.55, targetLockYaw * 0.08);
      if (jaw) jaw.rotation.x = 0;

      // Crisp mechanical ear-antenna triangulation flicks
      const earCycle = time % 4.4;
      const earFlickL = earCycle > 1.0 && earCycle < 1.35 ? Math.sin(((earCycle - 1.0) / 0.35) * Math.PI) * 0.16 : 0;
      const earFlickR = earCycle > 2.8 && earCycle < 3.15 ? Math.sin(((earCycle - 2.8) / 0.35) * Math.PI) * 0.16 : 0;
      if (earLeft) earLeft.rotation.set(0.24 - earFlickL, -0.24, 0.42 + earFlickL * 0.5);
      if (earRight) earRight.rotation.set(0.24 - earFlickR, 0.24, -0.42 - earFlickR * 0.5);

      applyPantherTailWave(0.03, 0.04, 0.30, 3.4);
    }

    if (umbraEnergyMats) {
      for (let i = 0; i < umbraEnergyMats.length; i++) {
        const entry = umbraEnergyMats[i];
        entry.mat.emissiveIntensity = Math.max(0.95, entry.baseIntensity + shadowGlowBoost);
      }
    }
  }

  return { bounceY, riderPitchX, riderRollZ };
}
