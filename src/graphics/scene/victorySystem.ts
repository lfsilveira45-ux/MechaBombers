import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { PlayerStats } from '../../game/types';
import { setRobotVisorExpression, updateFuseLightningArcs } from '../models';
import { applyHopperSpringLeg, HOPPER_SPRING_HEIGHT } from '../characters/robotShared';
import {
  type BastionEnergyMaterials,
  updateBastionLavaFlow,
} from '../characters/bastionModel';
import {
  type ClampEnergyMaterials,
  type ClampRigRefs,
  updateClampCranePistons,
} from '../characters/clampModel';
import {
  type NovaEnergyMaterials,
  type NovaRigRefs,
  applyNovaSalvoAnimation,
} from '../characters/novaModel';
import { createStylizedMaterial } from '../stylizedLighting';

const sharedVictoryLavaGeom = new THREE.SphereGeometry(0.08, 8, 8);
const sharedVictoryLavaMats = [
  new THREE.MeshBasicMaterial({ color: 0xff4500 }),
  new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
];
const fuseLightningMatCyan = new THREE.LineBasicMaterial({
  color: 0x00ffff,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
});
const fuseLightningMatYellow = new THREE.LineBasicMaterial({
  color: 0xfacc15,
  transparent: true,
  opacity: 0.9,
  blending: THREE.AdditiveBlending,
});

for (const item of [
  sharedVictoryLavaGeom,
  ...sharedVictoryLavaMats,
  fuseLightningMatCyan,
  fuseLightningMatYellow,
] as Array<{ userData: Record<string, any> }>) {
  item.userData.isSharedCache = true;
}

interface VictoryLavaJet {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export class VictorySystem {
  private victoryEffectsGroup: THREE.Group;
  private activeVictoryLava: VictoryLavaJet[] = [];
  private victoryLavaMeshPool: THREE.Mesh[] = [];
  private victoryLavaStructPool: VictoryLavaJet[] = [];

  constructor(victoryEffectsGroup: THREE.Group) {
    this.victoryEffectsGroup = victoryEffectsGroup;
  }

  public hasActiveEffects(): boolean {
    return this.victoryEffectsGroup.children.length > 0 || this.activeVictoryLava.length > 0;
  }

  public clearVictoryEffects(): void {
    while (this.victoryEffectsGroup.children.length > 0) {
      const child = this.victoryEffectsGroup.children[0];
      this.victoryEffectsGroup.remove(child);
      if (!child.userData.isSharedResource && !child.userData.isSharedCache) {
        child.traverse((obj) => {
          const anyObj = obj as THREE.Mesh;
          if (
            anyObj.geometry &&
            !obj.userData.isSharedResource &&
            !anyObj.geometry.userData?.isSharedCache
          ) {
            anyObj.geometry.dispose();
          }
          if (anyObj.material && !obj.userData.keepMaterial && !obj.userData.isSharedResource) {
            const mat = anyObj.material;
            if (Array.isArray(mat)) {
              for (let i = 0; i < mat.length; i++) {
                if (mat[i] && !mat[i].userData?.isSharedCache) mat[i].dispose();
              }
            } else if (!mat.userData?.isSharedCache) {
              mat.dispose();
            }
          }
        });
      }
    }
    this.activeVictoryLava = [];
  }

  public updateLavaJets(deltaTime: number): void {
    for (let i = this.activeVictoryLava.length - 1; i >= 0; i--) {
      const lava = this.activeVictoryLava[i];
      lava.life -= deltaTime;
      lava.vy -= 9.8 * deltaTime;
      lava.mesh.position.x += lava.vx * deltaTime;
      lava.mesh.position.y += lava.vy * deltaTime;
      lava.mesh.position.z += lava.vz * deltaTime;

      if (lava.life <= 0 || lava.mesh.position.y <= 0.18) {
        this.victoryEffectsGroup.remove(lava.mesh);
        if (this.victoryLavaMeshPool.length < 32) {
          this.victoryLavaMeshPool.push(lava.mesh);
        }
        const last = this.activeVictoryLava.pop()!;
        if (i < this.activeVictoryLava.length) {
          this.activeVictoryLava[i] = last;
        }
        if (this.victoryLavaStructPool.length < 32) {
          this.victoryLavaStructPool.push(lava);
        }
      }
    }
  }

  public updateCelebration(
    winner: PlayerStats,
    pMesh: THREE.Group,
    state: GameState,
    _deltaTime: number,
    time: number
  ): void {
    pMesh.visible = true;
    setRobotVisorExpression(pMesh, 'victory');

    const victoryElapsed = Math.max(0, 3.0 - (state.roundStateTimer || 0));
    const t = Math.min(3.0, victoryElapsed);

    let vParts = pMesh.userData.cachedVictoryParts as
      | {
          head?: THREE.Object3D;
          torso?: THREE.Object3D;
          leftArm?: THREE.Object3D;
          rightArm?: THREE.Object3D;
          leftLeg?: THREE.Object3D;
          rightLeg?: THREE.Object3D;
          leftHorn?: THREE.Object3D;
          rightHorn?: THREE.Object3D;
          sproutTop?: THREE.Object3D;
          leafStem?: THREE.Object3D;
          leftLeaf?: THREE.Object3D;
          rightLeaf?: THREE.Object3D;
          aegisKiteShield?: THREE.Object3D;
          aegisShield?: THREE.Object3D;
          dishGroup?: THREE.Object3D;
          echoSonarWaveGroup?: THREE.Object3D;
          echoSonarGroundRing?: THREE.Object3D;
          echoSonarChestWave?: THREE.Object3D;
          clampClaw?: THREE.Object3D;
          clawProngs: Array<THREE.Object3D | undefined>;
        }
      | undefined;
    if (!vParts) {
      const headObj = pMesh.getObjectByName('head');
      vParts = {
        head: headObj,
        torso: pMesh.getObjectByName('torso'),
        leftArm: pMesh.getObjectByName('leftArm'),
        rightArm: pMesh.getObjectByName('rightArm'),
        leftLeg: pMesh.getObjectByName('leftLeg'),
        rightLeg: pMesh.getObjectByName('rightLeg'),
        leftHorn: headObj?.getObjectByName('leftHorn'),
        rightHorn: headObj?.getObjectByName('rightHorn'),
        sproutTop: headObj?.getObjectByName('sproutTop'),
        leafStem: headObj?.getObjectByName('leafStem'),
        leftLeaf: headObj?.getObjectByName('leftLeaf'),
        rightLeaf: headObj?.getObjectByName('rightLeaf'),
        aegisKiteShield: pMesh.getObjectByName('aegisKiteShield'),
        aegisShield: pMesh.getObjectByName('aegisShield'),
        dishGroup: headObj?.getObjectByName('dishGroup'),
        echoSonarWaveGroup: pMesh.getObjectByName('echoSonarWaveGroup'),
        echoSonarGroundRing: pMesh.getObjectByName('echoSonarGroundRing'),
        echoSonarChestWave: pMesh.getObjectByName('echoSonarChestWave'),
        clampClaw: pMesh.getObjectByName('clamp_claw'),
        clawProngs: [
          pMesh.getObjectByName('clawProng_0'),
          pMesh.getObjectByName('clawProng_1'),
          pMesh.getObjectByName('clawProng_2'),
        ],
      };
      pMesh.userData.cachedVictoryParts = vParts;
    }
    const { head, torso, leftArm, rightArm, leftLeg, rightLeg } = vParts;

    pMesh.scale.set(1, 1, 1);
    if (torso) {
      torso.rotation.set(0, 0, 0);
      torso.scale.set(1, 1, 1);
    }
    if (head) {
      head.position.set(0, 0.84, 0);
      head.rotation.set(0, 0, 0);
    }
    if (leftArm) {
      leftArm.position.set(-0.32, 0.56, 0);
      leftArm.rotation.set(0, 0, 0);
      leftArm.scale.set(1, 1, 1);
    }
    if (rightArm) {
      rightArm.position.set(0.32, 0.56, 0);
      rightArm.rotation.set(0, 0, 0);
      rightArm.scale.set(1, 1, 1);
    }
    if (leftLeg) {
      leftLeg.position.set(-0.16, 0.34, 0);
      leftLeg.rotation.set(0, 0, 0);
      leftLeg.scale.set(1, 1, 1);
    }
    if (rightLeg) {
      rightLeg.position.set(0.16, 0.34, 0);
      rightLeg.rotation.set(0, 0, 0);
      rightLeg.scale.set(1, 1, 1);
    }
    if (vParts.leftHorn) vParts.leftHorn.rotation.set(0, 0, 0);
    if (vParts.rightHorn) vParts.rightHorn.rotation.set(0, 0, 0);
    if (vParts.sproutTop) vParts.sproutTop.rotation.set(0, 0, 0);
    if (vParts.leafStem) vParts.leafStem.rotation.set(0, 0, 0);
    if (vParts.leftLeaf) vParts.leftLeaf.rotation.set(0, 0, 0);
    if (vParts.rightLeaf) vParts.rightLeaf.rotation.set(0, 0, 0);
    if (vParts.aegisKiteShield) vParts.aegisKiteShield.rotation.set(0.04, -0.42, 0);

    switch (winner.character) {
      case 'vektor': {
        // Supersonic Spin Arrival -> Overdrive Fist-Pump & Cyber Aura
        if (t < 0.72) {
          const spinFrac = t / 0.72;
          const arc = Math.sin(spinFrac * Math.PI);
          pMesh.position.set(winner.x, arc * 0.42, winner.y);
          pMesh.rotation.set(0.10, spinFrac * Math.PI * 6, 0);
          if (leftArm) leftArm.rotation.set(-1.35, 0.25, -0.45);
          if (rightArm) rightArm.rotation.set(-1.35, -0.25, 0.45);
          if (leftLeg) leftLeg.rotation.set(0.45 * arc, 0, -0.10);
          if (rightLeg) rightLeg.rotation.set(-0.35 * arc, 0, 0.10);
        } else {
          const tremor = Math.sin(time * 55) * 0.04;
          const fist = Math.sin(time * 14);
          pMesh.position.set(winner.x + tremor, Math.abs(Math.sin(time * 12)) * 0.05, winner.y);
          pMesh.rotation.set(0.04, Math.sin(time * 4) * 0.14, Math.sin(time * 36) * 0.03);
          if (leftArm) leftArm.rotation.set(-1.85 + fist * 0.45, 0.12, -0.32);
          if (rightArm) rightArm.rotation.set(-1.85 - fist * 0.45, -0.12, 0.32);
          if (head) head.rotation.set(-0.10, Math.sin(time * 7) * 0.14, 0);
        }

        let aura = this.victoryEffectsGroup.getObjectByName('vektor_aura') as THREE.Group;
        if (!aura) {
          aura = new THREE.Group();
          aura.name = 'vektor_aura';

          const cylMat = new THREE.MeshBasicMaterial({
            color: 0x00d2ff,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
          });
          const cyl = new THREE.Mesh(
            new THREE.CylinderGeometry(0.48, 0.52, 1.35, 24, 1, true),
            cylMat
          );
          cyl.position.y = 0.65;
          aura.add(cyl);

          const ringMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
          });
          const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 24), ringMat);
          ring1.rotation.x = Math.PI / 2;
          ring1.position.y = 0.45;
          ring1.name = 'ring1';
          aura.add(ring1);

          const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.03, 8, 24), ringMat);
          ring2.rotation.x = Math.PI / 2;
          ring2.position.y = 0.85;
          ring2.name = 'ring2';
          aura.add(ring2);

          this.victoryEffectsGroup.add(aura);
        }

        aura.position.set(pMesh.position.x, 0, pMesh.position.z);
        const pulse = 1.0 + Math.sin(time * 30) * 0.12;
        aura.scale.set(pulse, 1.0, pulse);
        const r1 = aura.getObjectByName('ring1');
        if (r1) r1.position.y = 0.35 + Math.sin(time * 15) * 0.2;
        const r2 = aura.getObjectByName('ring2');
        if (r2) r2.position.y = 0.85 - Math.sin(time * 15) * 0.2;
        break;
      }

      case 'bastion': {
        // Volcanic Titan Gauntlet Slam -> Magma Roar & Flowing Lava Surge
        const bastionMats = pMesh.userData.bastionEnergyMats as BastionEnergyMaterials | undefined;
        if (bastionMats) {
          updateBastionLavaFlow(bastionMats, time, 1.35, false);
        }

        if (t < 0.45) {
          const raise = Math.sin((t / 0.45) * Math.PI * 0.5);
          pMesh.position.set(winner.x, raise * 0.12, winner.y);
          pMesh.rotation.set(0, 0, 0);
          if (torso) torso.scale.set(1 + raise * 0.05, 1 + raise * 0.06, 1 + raise * 0.05);
          if (leftArm) leftArm.rotation.set(-raise * 2.35, 0, -0.32);
          if (rightArm) rightArm.rotation.set(-raise * 2.35, 0, 0.32);
          if (head) head.rotation.set(-0.18 * raise, 0, 0);
        } else if (t < 0.70) {
          const slam = (t - 0.45) / 0.25;
          const squash = Math.sin(slam * Math.PI);
          pMesh.position.set(winner.x, -squash * 0.06, winner.y);
          pMesh.rotation.set(0.10 * squash, 0, 0);
          if (torso) torso.scale.set(1 + squash * 0.10, 1 - squash * 0.08, 1 + squash * 0.10);
          if (leftArm) leftArm.rotation.set(-2.35 + slam * 2.65, 0, -0.32);
          if (rightArm) rightArm.rotation.set(-2.35 + slam * 2.65, 0, 0.32);
          if (head) head.rotation.set(0.16 * squash, 0, 0);
        } else {
          const tremor = Math.sin(time * 28) * 0.02;
          const roarBounce = Math.abs(Math.sin(time * 7)) * 0.055;
          pMesh.position.set(winner.x + tremor * 0.4, roarBounce, winner.y);
          pMesh.rotation.set(-0.08, 0, tremor);
          if (torso) torso.scale.set(1.05, 1.04 + roarBounce * 0.4, 1.05);
          if (leftArm) leftArm.rotation.set(-Math.PI * 0.82 + Math.sin(time * 9) * 0.12, 0, -0.38);
          if (rightArm) rightArm.rotation.set(-Math.PI * 0.82 + Math.sin(time * 9) * 0.12, 0, 0.38);
          if (head) head.rotation.set(-0.36, tremor * 1.6, 0);
          if (vParts.leftHorn) vParts.leftHorn.rotation.set(tremor * 0.8, 0, -0.05);
          if (vParts.rightHorn) vParts.rightHorn.rotation.set(tremor * 0.8, 0, 0.05);
        }

        if (this.activeVictoryLava.length < 24) {
          for (let i = 0; i < 2; i++) {
            const lavaMat = sharedVictoryLavaMats[Math.random() > 0.4 ? 0 : 1];
            let mesh = this.victoryLavaMeshPool.pop();
            if (!mesh) {
              mesh = new THREE.Mesh(sharedVictoryLavaGeom, lavaMat);
              mesh.userData.isSharedResource = true;
            } else {
              mesh.material = lavaMat;
            }
            const s = 0.75 + Math.random() * 0.5;
            mesh.scale.set(s, s, s);
            const side = i === 0 ? -0.32 : 0.32;
            mesh.position.set(
              winner.x + side + (Math.random() - 0.5) * 0.12,
              1.24,
              winner.y + (Math.random() - 0.5) * 0.12
            );
            this.victoryEffectsGroup.add(mesh);

            const vx = (Math.random() - 0.5) * 1.6;
            const vy = 3.6 + Math.random() * 2.2;
            const vz = (Math.random() - 0.5) * 1.6;
            const life = 0.5 + Math.random() * 0.25;
            const lStruct = this.victoryLavaStructPool.pop();
            if (lStruct) {
              lStruct.mesh = mesh;
              lStruct.vx = vx;
              lStruct.vy = vy;
              lStruct.vz = vz;
              lStruct.life = life;
              this.activeVictoryLava.push(lStruct);
            } else {
              this.activeVictoryLava.push({ mesh, vx, vy, vz, life });
            }
          }
        }
        break;
      }

      case 'sprout': {
        let plant = this.victoryEffectsGroup.getObjectByName('sprout_plant') as THREE.Group;
        if (!plant) {
          plant = new THREE.Group();
          plant.name = 'sprout_plant';

          const stalkMat = createStylizedMaterial('foliage', { color: 0x16a34a, roughness: 0.4 });
          const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 1.4, 16), stalkMat);
          stalk.name = 'stalk';
          stalk.position.y = 0.7;
          plant.add(stalk);

          const leafMat = createStylizedMaterial('foliage', {
            color: 0x22c55e,
            roughness: 0.3,
            side: THREE.DoubleSide,
          });
          for (let l = 0; l < 4; l++) {
            const leafGeom = new THREE.SphereGeometry(0.24, 12, 8);
            leafGeom.scale(1.2, 0.12, 0.5);
            const leaf = new THREE.Mesh(leafGeom, leafMat);
            const angle = (l * Math.PI) / 2;
            leaf.position.set(Math.cos(angle) * 0.22, 0.3 + l * 0.28, Math.sin(angle) * 0.22);
            leaf.rotation.set(0.2, angle, 0.4);
            plant.add(leaf);
          }

          const flowerMat = createStylizedMaterial('painted_armor', {
            color: 0xfacc15,
            roughness: 0.2,
            metalness: 0.2,
          });
          const flowerCore = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.36, 0.14, 24),
            flowerMat
          );
          flowerCore.position.y = 1.35;
          flowerCore.name = 'flowerCore';
          plant.add(flowerCore);

          const petalMat = createStylizedMaterial('foliage', {
            color: 0x4ade80,
            roughness: 0.3,
            side: THREE.DoubleSide,
          });
          for (let p = 0; p < 6; p++) {
            const pAngle = (p * Math.PI * 2) / 6;
            const petal = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), petalMat);
            petal.scale.set(0.6, 0.1, 1.4);
            petal.position.set(Math.cos(pAngle) * 0.4, 1.35, Math.sin(pAngle) * 0.4);
            petal.rotation.set(0, -pAngle + Math.PI / 2, 0.2);
            plant.add(petal);
          }

          this.victoryEffectsGroup.add(plant);
        }

        plant.position.set(winner.x, 0, winner.y);
        const growProgress = Math.min(1.0, t / 1.1);
        const easeGrow = Math.sin(growProgress * Math.PI * 0.5);
        plant.scale.set(1.0, easeGrow, 1.0);

        const currentElev = 1.35 * easeGrow;
        pMesh.position.set(winner.x, currentElev, winner.y);
        pMesh.rotation.set(0, Math.sin(time * 2.4) * 0.14, Math.sin(time * 3.8) * 0.05);

        if (leftArm) leftArm.rotation.set(-2.2, 0, -0.4 + Math.sin(time * 9) * 0.20);
        if (rightArm) rightArm.rotation.set(-2.2, 0, 0.4 - Math.sin(time * 9) * 0.20);
        if (head) head.rotation.set(-0.12, Math.sin(time * 5.2) * 0.14, Math.sin(time * 4.2) * 0.09);
        if (vParts.sproutTop) {
          vParts.sproutTop.rotation.set(Math.sin(time * 10) * 0.14, 0, Math.cos(time * 8) * 0.16);
        }
        if (vParts.leafStem) {
          vParts.leafStem.rotation.set(Math.sin(time * 11) * 0.07, 0, 0);
        }
        if (vParts.leftLeaf) {
          vParts.leftLeaf.rotation.set(Math.sin(time * 12) * 0.15, 0, -0.18);
        }
        if (vParts.rightLeaf) {
          vParts.rightLeaf.rotation.set(Math.sin(time * 12 + 0.8) * 0.15, 0, 0.18);
        }
        const sproutMats = pMesh.userData.sproutEnergyMats as
          | {
              bioLimeGlow: THREE.MeshStandardMaterial;
              bioCoreGlow: THREE.MeshStandardMaterial;
              coreGlass: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (sproutMats) {
          const bioWave = Math.sin(time * 9.0) * 0.5 + 0.5;
          sproutMats.bioLimeGlow.emissiveIntensity = 2.35 + bioWave * 0.45;
          sproutMats.bioCoreGlow.emissiveIntensity = 2.75 + bioWave * 0.55;
          sproutMats.coreGlass.emissiveIntensity = 0.72 + bioWave * 0.24;
        }
        break;
      }

      case 'prism': {
        // Royal Crystal Levitation Spin -> Majestic Floating Bow & Crystal Surge
        if (t < 1.05) {
          const spinFrac = t / 1.05;
          const lift = Math.sin(spinFrac * Math.PI * 0.5) * 0.46;
          pMesh.position.set(winner.x, lift, winner.y);
          pMesh.rotation.set(-0.08 * (1 - spinFrac), spinFrac * Math.PI * 4, Math.sin(time * 6) * 0.05);
          if (leftArm) leftArm.rotation.set(-0.95, 0.35, -0.68);
          if (rightArm) rightArm.rotation.set(-0.95, -0.35, 0.68);
          if (leftLeg) leftLeg.rotation.set(0.24, 0, -0.06);
          if (rightLeg) rightLeg.rotation.set(-0.18, 0, 0.06);
          if (head) head.rotation.set(-0.12, 0, 0);
        } else {
          const hover = 0.44 + Math.sin(time * 3.4) * 0.075;
          const poise = Math.sin(time * 2.2);
          pMesh.position.set(winner.x, hover, winner.y);
          pMesh.rotation.set(-0.06, poise * 0.22, poise * 0.035);
          if (torso) torso.scale.set(1.02, 1.03, 1.02);
          if (leftArm) {
            leftArm.position.set(-0.24, 0.56, 0.12);
            leftArm.rotation.set(-1.35 + Math.sin(time * 4) * 0.10, 0.65, -0.52);
          }
          if (rightArm) {
            rightArm.position.set(0.24, 0.56, 0.12);
            rightArm.rotation.set(-1.35 - Math.sin(time * 4) * 0.10, -0.65, 0.52);
          }
          if (leftLeg) leftLeg.rotation.set(0.18 + Math.sin(time * 3.4) * 0.06, 0, -0.05);
          if (rightLeg) rightLeg.rotation.set(-0.12 - Math.sin(time * 3.4) * 0.06, 0, 0.05);
          if (head) head.rotation.set(-0.14, -poise * 0.16, poise * 0.04);
        }

        const prismMats = pMesh.userData.prismEnergyMats as
          | {
              cyanGlow: THREE.MeshStandardMaterial;
              cyanCrystalOuter: THREE.MeshStandardMaterial;
              cyanCrystalCore: THREE.MeshStandardMaterial;
              pinkCrystalOuter: THREE.MeshStandardMaterial;
              pinkCrystalCore: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (prismMats) {
          const waveCyan = Math.sin(time * 9.5) * 0.5 + 0.5;
          const wavePink = Math.sin(time * 9.5 + 1.0) * 0.5 + 0.5;
          prismMats.cyanGlow.emissiveIntensity = 2.55 + waveCyan * 0.55;
          prismMats.cyanCrystalCore.emissiveIntensity = 2.40 + waveCyan * 0.50;
          prismMats.cyanCrystalOuter.emissiveIntensity = 0.56 + waveCyan * 0.22;
          prismMats.pinkCrystalCore.emissiveIntensity = 2.15 + wavePink * 0.45;
          prismMats.pinkCrystalOuter.emissiveIntensity = 0.54 + wavePink * 0.20;
        }
        break;
      }

      case 'fuse': {
        // High-Voltage Dynamo Charge -> Supercharged Electric Float & Alternating Coil Pumps
        const sparkJitterX = Math.sin(time * 52) * 0.025;
        const chargeHop = t < 0.35 ? -0.05 : 0.16 + Math.sin(time * 11) * 0.065;
        pMesh.position.set(winner.x + sparkJitterX, chargeHop, winner.y);
        pMesh.rotation.set(-0.08, Math.sin(time * 5) * 0.12, Math.sin(time * 40) * 0.035);

        const pump = Math.sin(time * 16);
        if (leftArm) leftArm.rotation.set(-2.35 + pump * 0.28, 0, -0.34);
        if (rightArm) rightArm.rotation.set(-2.35 - pump * 0.28, 0, 0.34);
        if (leftLeg) leftLeg.rotation.set(0.24 + pump * 0.10, 0, -0.06);
        if (rightLeg) rightLeg.rotation.set(0.24 - pump * 0.10, 0, 0.06);
        if (head) head.rotation.set(-0.42, Math.sin(time * 10) * 0.12, 0);

        const fuseMats = pMesh.userData.fuseEnergyMats as
          | {
              luminousYellow: THREE.MeshStandardMaterial;
              luminousHot: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (fuseMats) {
          const voltWave = Math.sin(time * 16) * 0.5 + 0.5;
          fuseMats.luminousYellow.emissiveIntensity = 2.55 + voltWave * 0.65;
          fuseMats.luminousHot.emissiveIntensity = 3.15 + voltWave * 0.85;
        }
        updateFuseLightningArcs(pMesh, time, 1.35);

        const arcCount = 6;
        let lightningGroup = this.victoryEffectsGroup.getObjectByName(
          'fuse_lightning'
        ) as THREE.Group;
        if (!lightningGroup) {
          lightningGroup = new THREE.Group();
          lightningGroup.name = 'fuse_lightning';
          lightningGroup.userData.lastSnapTime = -999;

          const lines: THREE.Line[] = [];
          for (let a = 0; a < arcCount; a++) {
            const posArr = new Float32Array(5 * 3);
            const posAttr = new THREE.BufferAttribute(posArr, 3);
            posAttr.setUsage(THREE.DynamicDrawUsage);
            const geom = new THREE.BufferGeometry();
            geom.setAttribute('position', posAttr);
            const line = new THREE.Line(geom, fuseLightningMatCyan);
            line.userData.keepMaterial = true;
            lightningGroup.add(line);
            lines.push(line);
          }
          lightningGroup.userData.lines = lines;
          this.victoryEffectsGroup.add(lightningGroup);
        }

        if (time - (lightningGroup.userData.lastSnapTime as number) >= 0.045) {
          lightningGroup.userData.lastSnapTime = time;
          const lines = lightningGroup.userData.lines as THREE.Line[];
          const useCyan = Math.random() > 0.3;
          const activeMat = useCyan ? fuseLightningMatCyan : fuseLightningMatYellow;

          for (let a = 0; a < arcCount; a++) {
            const line = lines[a];
            line.material = activeMat;
            const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
            const arr = posAttr.array as Float32Array;

            const targetAngle = (a * Math.PI * 2) / arcCount + (Math.random() - 0.5) * 0.4;
            const targetDist = 0.8 + Math.random() * 1.5;
            const endX = winner.x + Math.cos(targetAngle) * targetDist;
            const endZ = winner.y + Math.sin(targetAngle) * targetDist;
            const startY = 0.65 + (Math.random() - 0.5) * 0.4;

            arr[0] = winner.x;
            arr[1] = startY;
            arr[2] = winner.y;

            const segs = 4;
            for (let s = 1; s < segs; s++) {
              const frac = s / segs;
              const idx = s * 3;
              arr[idx] = winner.x + (endX - winner.x) * frac + (Math.random() - 0.5) * 0.28;
              arr[idx + 1] = startY * (1 - frac) + 0.05 + Math.random() * 0.15;
              arr[idx + 2] = winner.y + (endZ - winner.y) * frac + (Math.random() - 0.5) * 0.28;
            }

            arr[12] = endX;
            arr[13] = 0.02;
            arr[14] = endZ;

            posAttr.needsUpdate = true;
            line.geometry.computeBoundingSphere();
          }
        }
        break;
      }

      case 'aegis': {
        // Shield Vanguard Salute: Kite-Shield Slam & Proud Sentinel Raise + Hex Barrier Spin
        const slamPhase = t < 0.42 ? Math.sin((t / 0.42) * Math.PI) : 0;
        const triumph = t >= 0.42 ? Math.min(1, (t - 0.42) / 0.35) : 0;
        const bounce = Math.abs(Math.sin(time * 5.5)) * 0.045 * triumph;
        pMesh.position.set(winner.x, bounce - slamPhase * 0.05, winner.y);
        pMesh.rotation.set(-0.04 * triumph, 0.26 * (1 - slamPhase) - 0.16 * slamPhase, 0);

        if (torso) {
          torso.scale.set(1 + slamPhase * 0.05, 1 - slamPhase * 0.04 + triumph * 0.03, 1 + slamPhase * 0.05);
        }
        if (leftArm) {
          leftArm.position.set(-0.34, 0.62, 0.04);
          leftArm.rotation.set(-1.35 * triumph - 0.55 + Math.sin(time * 6) * 0.08, 0.28, -0.22);
        }
        if (rightArm) {
          rightArm.position.set(0.36, 0.58, 0);
          rightArm.rotation.set(-2.15 * triumph - 0.35 + Math.sin(time * 6) * 0.10, 0, 0.32);
        }
        if (vParts.aegisKiteShield) {
          vParts.aegisKiteShield.rotation.set(0.06 - triumph * 0.14, -0.26, 0.12 * triumph);
        }
        if (head) {
          head.rotation.set(-0.22 * triumph, -0.14, 0);
        }
        if (vParts.aegisShield) {
          vParts.aegisShield.rotation.z = time * 3.0;
        }
        const aegisMats = pMesh.userData.aegisEnergyMats as
          | {
              cyanEmissive: THREE.MeshStandardMaterial;
              cyanHotCore: THREE.MeshStandardMaterial;
              cyanCrystalOuter: THREE.MeshStandardMaterial;
              cyanCrystalCore: THREE.MeshStandardMaterial;
              dorsalHexMat: THREE.ShaderMaterial;
            }
          | undefined;
        if (aegisMats) {
          const cyanWave = Math.sin(time * 9.0) * 0.5 + 0.5;
          aegisMats.cyanEmissive.emissiveIntensity = 2.45 + cyanWave * 0.45;
          aegisMats.cyanHotCore.emissiveIntensity = 2.95 + cyanWave * 0.55;
          aegisMats.cyanCrystalCore.emissiveIntensity = 2.45 + cyanWave * 0.45;
          aegisMats.cyanCrystalOuter.emissiveIntensity = 0.62 + cyanWave * 0.24;
          if (aegisMats.dorsalHexMat?.uniforms) {
            aegisMats.dorsalHexMat.uniforms.uTime.value = time;
            aegisMats.dorsalHexMat.uniforms.uIntensity.value = 1.48 + cyanWave * 0.22;
          }
        }
        break;
      }

      case 'hopper': {
        pMesh.rotation.set(0, 0, 0);
        const leftEar = head?.getObjectByName('leftEar');
        const rightEar = head?.getObjectByName('rightEar');

        if (t < 0.7) {
          const hopT = t / 0.7;
          if (hopT < 0.25) {
            const sq = 0.56;
            applyHopperSpringLeg(leftLeg, sq);
            applyHopperSpringLeg(rightLeg, sq);
            pMesh.position.set(winner.x, -(1 - sq) * HOPPER_SPRING_HEIGHT, winner.y);
            if (leftEar) leftEar.rotation.set(-0.24, 0.10, 0.40);
            if (rightEar) rightEar.rotation.set(-0.24, -0.10, -0.40);
          } else {
            const jumpFrac = (hopT - 0.25) / 0.75;
            const h = Math.sin(jumpFrac * Math.PI) * 0.65;
            pMesh.position.set(winner.x, h, winner.y);
            const stretch = 1.0 + Math.sin(jumpFrac * Math.PI) * 0.30;
            applyHopperSpringLeg(leftLeg, stretch);
            applyHopperSpringLeg(rightLeg, stretch);
            if (leftEar) leftEar.rotation.set(-0.38, 0.10, 0.30);
            if (rightEar) rightEar.rotation.set(-0.38, -0.10, -0.30);
          }
          if (leftArm) leftArm.rotation.set(-0.8, 0, -0.3);
          if (rightArm) rightArm.rotation.set(-0.8, 0, 0.3);
        } else if (t < 1.5) {
          const hopT = (t - 0.7) / 0.8;
          if (hopT < 0.22) {
            const sq = 0.48;
            applyHopperSpringLeg(leftLeg, sq);
            applyHopperSpringLeg(rightLeg, sq);
            pMesh.position.set(winner.x, -(1 - sq) * HOPPER_SPRING_HEIGHT, winner.y);
          } else {
            const jumpFrac = (hopT - 0.22) / 0.78;
            const h = Math.sin(jumpFrac * Math.PI) * 1.35;
            pMesh.position.set(winner.x, h, winner.y);
            const stretch = 1.0 + Math.sin(jumpFrac * Math.PI) * 0.42;
            applyHopperSpringLeg(leftLeg, stretch);
            applyHopperSpringLeg(rightLeg, stretch);
            if (leftEar) leftEar.rotation.set(-0.44, 0.10, 0.28);
            if (rightEar) rightEar.rotation.set(-0.44, -0.10, -0.28);
          }
          if (leftArm) leftArm.rotation.set(-1.2, 0, -0.4);
          if (rightArm) rightArm.rotation.set(-1.2, 0, 0.4);
        } else if (t < 2.45) {
          const hopT = (t - 1.5) / 0.95;
          if (hopT < 0.2) {
            const sq = 0.44;
            applyHopperSpringLeg(leftLeg, sq);
            applyHopperSpringLeg(rightLeg, sq);
            pMesh.position.set(winner.x, -(1 - sq) * HOPPER_SPRING_HEIGHT, winner.y);
            pMesh.rotation.x = 0;
          } else {
            const jumpFrac = (hopT - 0.2) / 0.8;
            const h = Math.sin(jumpFrac * Math.PI) * 2.2;
            pMesh.position.set(winner.x, h, winner.y);
            pMesh.rotation.x = -jumpFrac * Math.PI * 2;
            const stretch = 1.0 + Math.sin(jumpFrac * Math.PI) * 0.48;
            applyHopperSpringLeg(leftLeg, stretch);
            applyHopperSpringLeg(rightLeg, stretch);
            if (leftEar) leftEar.rotation.set(-0.52, 0.10, 0.26);
            if (rightEar) rightEar.rotation.set(-0.52, -0.10, -0.26);
          }
          if (leftArm) leftArm.rotation.set(-1.6, 0, -0.3);
          if (rightArm) rightArm.rotation.set(-1.6, 0, 0.3);
        } else {
          pMesh.rotation.set(0, 0, 0);
          pMesh.position.set(winner.x, 0, winner.y);
          applyHopperSpringLeg(leftLeg, 1);
          applyHopperSpringLeg(rightLeg, 1);
          if (leftArm) leftArm.rotation.set(-2.2, 0, -0.6);
          if (rightArm) rightArm.rotation.set(-2.2, 0, 0.6);
          if (head) head.rotation.set(-0.2, 0, 0);
          if (leftEar) leftEar.rotation.set(-0.16, 0.10, 0.44 + Math.sin(time * 10) * 0.08);
          if (rightEar) rightEar.rotation.set(-0.16, -0.10, -0.44 - Math.sin(time * 10) * 0.08);
        }
        const hopperMats = pMesh.userData.hopperEnergyMats as
          | {
              pinkEmissive: THREE.MeshStandardMaterial;
              pinkHotCore: THREE.MeshStandardMaterial;
              pinkSpringMetallic: THREE.MeshStandardMaterial;
              pinkCrystalCore: THREE.MeshStandardMaterial;
              pinkCrystalOuter: THREE.MeshStandardMaterial;
              earPanelMat: THREE.MeshStandardMaterial;
              bootPropulsionMat: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (hopperMats) {
          const pinkWave = Math.sin(time * 10.5) * 0.5 + 0.5;
          hopperMats.pinkEmissive.emissiveIntensity = 2.40 + pinkWave * 0.45;
          hopperMats.pinkHotCore.emissiveIntensity = 2.95 + pinkWave * 0.55;
          hopperMats.pinkSpringMetallic.emissiveIntensity = 1.45 + pinkWave * 0.40;
          hopperMats.pinkCrystalCore.emissiveIntensity = 2.50 + pinkWave * 0.45;
          hopperMats.pinkCrystalOuter.emissiveIntensity = 0.62 + pinkWave * 0.24;
          hopperMats.earPanelMat.emissiveIntensity = 1.95 + pinkWave * 0.35;
          hopperMats.bootPropulsionMat.emissiveIntensity = 2.65 + pinkWave * 0.55;
        }
        break;
      }

      case 'echo': {
        if (t < 2.1) {
          const spinFrac = t / 2.1;
          pMesh.rotation.set(0, spinFrac * Math.PI * 8, 0);
          pMesh.position.set(winner.x, 0.1 + Math.sin(t * 14) * 0.04, winner.y);

          if (leftArm) leftArm.rotation.set(-2.2, 0, -0.35);
          if (rightArm) rightArm.rotation.set(-2.2, 0, 0.35);

          if (rightLeg) {
            rightLeg.position.set(0.16, 0.44, 0.08);
            rightLeg.rotation.set(0.5, 0, 0.45);
          }
          if (leftLeg) {
            leftLeg.position.set(-0.16, 0.34, 0);
            leftLeg.rotation.set(0, 0, 0);
          }
        } else {
          pMesh.rotation.set(0, 0, 0);
          pMesh.position.set(winner.x, 0, winner.y);

          if (leftArm) leftArm.rotation.set(-1.2, 0.4, -0.5);
          if (rightArm) rightArm.rotation.set(-0.4, -0.4, 0.6);
          if (head) head.rotation.set(-0.15, 0.1, 0);
          if (rightLeg) {
            rightLeg.position.set(0.16, 0.34, -0.12);
            rightLeg.rotation.set(-0.35, 0, 0);
          }
          if (leftLeg) {
            leftLeg.position.set(-0.16, 0.34, 0.06);
            leftLeg.rotation.set(0.1, 0, 0);
          }
        }
        if (vParts.dishGroup) {
          vParts.dishGroup.rotation.set(0.24, 0.06 + Math.sin(time * 6.5) * 0.52, -0.28);
        }
        const echoMats = pMesh.userData.echoEnergyMats as
          | {
              cyanEmissive: THREE.MeshStandardMaterial;
              cyanHotCore: THREE.MeshStandardMaterial;
              dishRimMat: THREE.MeshStandardMaterial;
              dishBeaconMat: THREE.MeshStandardMaterial;
              waveEmblemMat: THREE.MeshStandardMaterial;
              sonarRingMat: THREE.MeshBasicMaterial;
            }
          | undefined;
        if (echoMats) {
          const wave = Math.sin(time * 9.5) * 0.5 + 0.5;
          echoMats.cyanEmissive.emissiveIntensity = 2.25 + wave * 0.55;
          echoMats.cyanHotCore.emissiveIntensity = 2.85 + wave * 0.65;
          echoMats.dishRimMat.emissiveIntensity = 2.45 + wave * 0.70;
          echoMats.dishBeaconMat.emissiveIntensity = 3.10 + wave * 0.85;
          echoMats.waveEmblemMat.emissiveIntensity = 2.35 + wave * 0.60;
          if (vParts.echoSonarWaveGroup) {
            vParts.echoSonarWaveGroup.visible = true;
            const pulsePhase = (time * 1.8) % 1.0;
            const ringScale = 0.72 + pulsePhase * 1.55;
            echoMats.sonarRingMat.opacity = Math.sin(pulsePhase * Math.PI) * 0.72;
            if (vParts.echoSonarGroundRing) {
              vParts.echoSonarGroundRing.scale.set(ringScale, ringScale, 1);
            }
            if (vParts.echoSonarChestWave) {
              const chestScale = 0.68 + pulsePhase * 1.35;
              vParts.echoSonarChestWave.scale.set(chestScale, chestScale, chestScale);
            }
          }
        }
        break;
      }

      case 'clamp': {
        pMesh.rotation.set(0, 0, 0);
        pMesh.position.set(winner.x, 0, winner.y);

        if (rightArm) {
          rightArm.position.set(0.36, 0.64, 0);
          rightArm.rotation.set(-Math.PI * 0.72, 0.2, 0.35);
        }

        const clampRig = pMesh.userData.clampRig as ClampRigRefs | undefined;
        if (clampRig) {
          const craneBob = Math.sin(time * 5.0) * 0.10;
          const segBRotX = 0.10 + Math.sin(time * 5.0) * 0.08;
          clampRig.cranePivot.rotation.set(0.24 + craneBob, -0.04, 0);
          clampRig.segB.rotation.set(segBRotX, 0, 0);
          updateClampCranePistons(clampRig, segBRotX);
          clampRig.clawHead.rotation.set(-0.18 + Math.sin(time * 6) * 0.12, -0.06, 0.04);
          const jawSnap = 0.14 + Math.sin(time * 9.5) * 0.24;
          clampRig.leftJaw.rotation.set(0, 0, -jawSnap);
          clampRig.rightJaw.rotation.set(0, 0, jawSnap);
        }

        const clampMats = pMesh.userData.clampEnergyMats as ClampEnergyMaterials | undefined;
        if (clampMats) {
          const surge = Math.sin(time * 9.0) * 0.5 + 0.5;
          clampMats.cyanEmissive.emissiveIntensity = 2.35 + surge * 0.55;
          clampMats.cyanHotCore.emissiveIntensity = 2.95 + surge * 0.65;
          clampMats.cyanGlassOuter.emissiveIntensity = 0.65 + surge * 0.25;
        }

        if (leftArm) {
          leftArm.position.set(-0.36, 0.56, 0);
          leftArm.rotation.set(0.35, 0, -0.35);
        }
        if (head) {
          head.rotation.set(-0.1, 0, Math.sin(time * 4) * 0.12);
        }
        break;
      }

      case 'nova': {
        const hoverHeight = Math.min(1.6, t * 1.4);

        if (t < 1.1) {
          pMesh.rotation.set(Math.cos(t * 10) * 0.14, 0, Math.sin(t * 12) * 0.2);
          pMesh.position.set(winner.x, hoverHeight, winner.y);

          if (leftArm) leftArm.rotation.set(-0.8 + Math.sin(time * 12) * 0.3, 0, -0.6);
          if (rightArm) rightArm.rotation.set(-0.8 - Math.sin(time * 12) * 0.3, 0, 0.6);
        } else {
          pMesh.rotation.set(0.12, 0, 0);
          pMesh.position.set(winner.x, 1.6 + Math.sin(time * 6) * 0.05, winner.y);

          if (rightArm) rightArm.rotation.set(-1.45, 0.1, 0.2);
          if (leftArm) leftArm.rotation.set(0.35, 0, -0.3);
          if (head) head.rotation.set(-0.25, 0, 0);
        }

        let thrusters = this.victoryEffectsGroup.getObjectByName('nova_thrusters') as THREE.Group;
        if (!thrusters) {
          thrusters = new THREE.Group();
          thrusters.name = 'nova_thrusters';

          for (const side of [-0.16, 0.16]) {
            const plume = new THREE.Group();
            plume.name = `plume_${side}`;

            const flameGeom = new THREE.ConeGeometry(0.12, 0.48, 12);
            const flameMat = new THREE.MeshBasicMaterial({
              color: 0xff6600,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
            });
            const flame = new THREE.Mesh(flameGeom, flameMat);
            flame.rotation.x = Math.PI;
            flame.position.y = -0.24;
            plume.add(flame);

            const coreMat = new THREE.MeshBasicMaterial({
              color: 0xffea00,
              transparent: true,
              opacity: 0.95,
              blending: THREE.AdditiveBlending,
            });
            const core = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.36, 10), coreMat);
            core.rotation.x = Math.PI;
            core.position.y = -0.18;
            plume.add(core);

            plume.position.set(side, 0, 0);
            thrusters.add(plume);
          }

          this.victoryEffectsGroup.add(thrusters);
        }

        thrusters.position.set(winner.x, pMesh.position.y + 0.02, winner.y);
        const plumeFlicker = 1.0 + Math.sin(time * 40) * 0.28;
        thrusters.scale.set(1.0, plumeFlicker, 1.0);

        const novaRig = pMesh.userData.novaRig as NovaRigRefs | undefined;
        const novaMats = pMesh.userData.novaEnergyMats as NovaEnergyMaterials | undefined;
        if (novaRig || novaMats) {
          const salvoCycle = Math.min(0.80, t / 2.2);
          applyNovaSalvoAnimation(novaRig, novaMats, salvoCycle, time, 1.15);
        }
        break;
      }
    }
  }
}
