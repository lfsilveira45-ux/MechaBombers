import * as THREE from 'three';
import { ArenaTheme, CharacterId } from '../../game/types';
import { CHARACTERS } from '../../game/constants';

const sharedDebrisGeom = new THREE.BoxGeometry(0.18, 0.18, 0.18);
const sharedPuffGeom = new THREE.DodecahedronGeometry(0.22, 0);
const sharedFlashGeom = new THREE.SphereGeometry(0.38, 12, 12);
const sharedFlashMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.95,
});
const sharedShardGeoms = [
  new THREE.BoxGeometry(0.14, 0.14, 0.14),
  new THREE.BoxGeometry(0.18, 0.10, 0.10),
  new THREE.TetrahedronGeometry(0.13),
  new THREE.CylinderGeometry(0.06, 0.08, 0.14, 6),
];

for (const item of [
  sharedDebrisGeom,
  sharedPuffGeom,
  sharedFlashGeom,
  sharedFlashMat,
  ...sharedShardGeoms,
] as Array<{ userData: Record<string, any> }>) {
  item.userData.isSharedCache = true;
}

const debrisMaterialCache = new Map<ArenaTheme, THREE.MeshBasicMaterial>();

interface DebrisItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface MountPuffItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  initialScale: number;
}

interface DeathFragmentItem {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
  initialScale: number;
  isFlash: boolean;
}

export class ParticleSystem {
  private debrisGroup: THREE.Group;

  private activeDebris: DebrisItem[] = [];
  private debrisStructPool: DebrisItem[] = [];
  private debrisMeshPool: THREE.Mesh[] = [];

  private activeMountPuffs: MountPuffItem[] = [];
  private puffStructPool: MountPuffItem[] = [];
  private puffMeshPool: THREE.Mesh[] = [];

  private activeDeathFragments: DeathFragmentItem[] = [];
  private deathStructPool: DeathFragmentItem[] = [];
  private flashMeshPool: THREE.Mesh[] = [];
  private deathShardPool: THREE.Mesh[] = [];

  constructor(debrisGroup: THREE.Group) {
    this.debrisGroup = debrisGroup;
  }

  public resetForRebuild(): void {
    for (const d of this.activeDebris) {
      if (this.debrisMeshPool.length < 40) this.debrisMeshPool.push(d.mesh);
    }
    for (const p of this.activeMountPuffs) {
      if (this.puffMeshPool.length < 40) this.puffMeshPool.push(p.mesh);
    }
    for (const f of this.activeDeathFragments) {
      if (f.isFlash) {
        if (this.flashMeshPool.length < 10) this.flashMeshPool.push(f.mesh);
      } else {
        if (this.deathShardPool.length < 80) this.deathShardPool.push(f.mesh);
      }
    }
    while (this.debrisGroup.children.length > 0) {
      this.debrisGroup.remove(this.debrisGroup.children[0]);
    }
    this.activeDebris = [];
    this.activeMountPuffs = [];
    this.activeDeathFragments = [];
  }

  public spawnBlockDebris(x: number, y: number, theme: ArenaTheme): void {
    if (this.activeDebris.length > 28) return;

    let mat = debrisMaterialCache.get(theme);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: theme === 'lava' ? 0xea580c : theme === 'factory' ? 0x0284c7 : 0xa16207,
      });
      mat.userData.isSharedCache = true;
      debrisMaterialCache.set(theme, mat);
    }

    const debrisCount = 4;
    for (let i = 0; i < debrisCount; i++) {
      let mesh = this.debrisMeshPool.pop();
      if (!mesh) {
        mesh = new THREE.Mesh(sharedDebrisGeom, mat);
      } else {
        mesh.material = mat;
      }
      mesh.position.set(x + (Math.random() - 0.5) * 0.5, 0.4, y + (Math.random() - 0.5) * 0.5);
      mesh.rotation.set(0, 0, 0);
      mesh.scale.set(1, 1, 1);
      this.debrisGroup.add(mesh);

      const dStruct = this.debrisStructPool.pop();
      if (dStruct) {
        dStruct.mesh = mesh;
        dStruct.vx = (Math.random() - 0.5) * 4.0;
        dStruct.vy = 2.2 + Math.random() * 2.5;
        dStruct.vz = (Math.random() - 0.5) * 4.0;
        dStruct.life = 0.5;
        this.activeDebris.push(dStruct);
      } else {
        this.activeDebris.push({
          mesh,
          vx: (Math.random() - 0.5) * 4.0,
          vy: 2.2 + Math.random() * 2.5,
          vz: (Math.random() - 0.5) * 4.0,
          life: 0.5,
        });
      }
    }
  }

  public spawnMountSmokePoof(x: number, y: number): void {
    const count = 18;
    for (let i = 0; i < count; i++) {
      const angle = (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.3;
      const speed = 1.4 + Math.random() * 2.2;
      let mesh = this.puffMeshPool.pop();
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.92,
        });
        mesh = new THREE.Mesh(sharedPuffGeom, mat);
      } else {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (mat) mat.opacity = 0.92;
      }
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.25,
        0.35 + Math.random() * 0.35,
        y + (Math.random() - 0.5) * 0.25
      );
      mesh.rotation.set(0, 0, 0);
      const initScale = 0.85 + Math.random() * 0.55;
      mesh.scale.set(initScale, initScale, initScale);
      this.debrisGroup.add(mesh);

      const vx = Math.cos(angle) * speed;
      const vy = 1.2 + Math.random() * 2.5;
      const vz = Math.sin(angle) * speed;
      const rx = Math.random() * 6;
      const ry = Math.random() * 6;
      const pStruct = this.puffStructPool.pop();
      if (pStruct) {
        pStruct.mesh = mesh;
        pStruct.vx = vx;
        pStruct.vy = vy;
        pStruct.vz = vz;
        pStruct.rx = rx;
        pStruct.ry = ry;
        pStruct.life = 0.42;
        pStruct.maxLife = 0.42;
        pStruct.initialScale = initScale;
        this.activeMountPuffs.push(pStruct);
      } else {
        this.activeMountPuffs.push({
          mesh,
          vx,
          vy,
          vz,
          rx,
          ry,
          life: 0.42,
          maxLife: 0.42,
          initialScale: initScale,
        });
      }
    }
  }

  public spawnDeathExplosion(posX: number, posY: number, posZ: number, charId: CharacterId): void {
    const charDef = CHARACTERS[charId] || CHARACTERS.vektor;
    const colors = [
      parseInt(charDef.bodyColor.replace('#', '0x'), 16),
      parseInt(charDef.suitColor.replace('#', '0x'), 16),
      parseInt(charDef.visorColor.replace('#', '0x'), 16),
      0xffffff,
      0xff9900,
      0x475569,
    ];

    let flashMesh = this.flashMeshPool.pop();
    if (!flashMesh) {
      const ownFlashMat = sharedFlashMat.clone();
      flashMesh = new THREE.Mesh(sharedFlashGeom, ownFlashMat);
      flashMesh.userData.ownMat = ownFlashMat;
    } else {
      const fMat = (flashMesh.userData.ownMat || flashMesh.material) as THREE.MeshBasicMaterial;
      if (fMat) fMat.opacity = 0.95;
    }
    flashMesh.position.set(posX, posY, posZ);
    flashMesh.scale.set(2.2, 2.2, 2.2);
    this.debrisGroup.add(flashMesh);

    const fStruct = this.deathStructPool.pop();
    if (fStruct) {
      fStruct.mesh = flashMesh;
      fStruct.vx = 0;
      fStruct.vy = 0.4;
      fStruct.vz = 0;
      fStruct.rx = 0;
      fStruct.ry = 0;
      fStruct.rz = 0;
      fStruct.life = 0.22;
      fStruct.maxLife = 0.22;
      fStruct.initialScale = 2.2;
      fStruct.isFlash = true;
      this.activeDeathFragments.push(fStruct);
    } else {
      this.activeDeathFragments.push({
        mesh: flashMesh,
        vx: 0,
        vy: 0.4,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0.22,
        maxLife: 0.22,
        initialScale: 2.2,
        isFlash: true,
      });
    }

    const count = 45;
    for (let i = 0; i < count; i++) {
      const color = colors[i % colors.length];
      const geom = sharedShardGeoms[i % sharedShardGeoms.length];
      let mesh = this.deathShardPool.pop();
      if (!mesh) {
        const ownMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1.0 });
        mesh = new THREE.Mesh(geom, ownMat);
        mesh.userData.ownMat = ownMat;
      } else {
        mesh.geometry = geom;
        const ownMat = (mesh.userData.ownMat || mesh.material) as THREE.MeshBasicMaterial;
        ownMat.color.setHex(color);
        ownMat.opacity = 1.0;
      }
      mesh.position.set(
        posX + (Math.random() - 0.5) * 0.25,
        posY + (Math.random() - 0.5) * 0.25,
        posZ + (Math.random() - 0.5) * 0.25
      );
      mesh.rotation.set(0, 0, 0);
      const initScale = 0.85 + Math.random() * 0.5;
      mesh.scale.set(initScale, initScale, initScale);
      this.debrisGroup.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const speed = 4.0 + Math.random() * 4.6;
      const vx = Math.cos(theta) * Math.cos(phi) * speed;
      const vy = Math.sin(phi) * speed + 3.2;
      const vz = Math.sin(theta) * Math.cos(phi) * speed;
      const rx = (Math.random() - 0.5) * 26;
      const ry = (Math.random() - 0.5) * 26;
      const rz = (Math.random() - 0.5) * 26;

      const sStruct = this.deathStructPool.pop();
      if (sStruct) {
        sStruct.mesh = mesh;
        sStruct.vx = vx;
        sStruct.vy = vy;
        sStruct.vz = vz;
        sStruct.rx = rx;
        sStruct.ry = ry;
        sStruct.rz = rz;
        sStruct.life = 0.55;
        sStruct.maxLife = 0.55;
        sStruct.initialScale = initScale;
        sStruct.isFlash = false;
        this.activeDeathFragments.push(sStruct);
      } else {
        this.activeDeathFragments.push({
          mesh,
          vx,
          vy,
          vz,
          rx,
          ry,
          rz,
          life: 0.55,
          maxLife: 0.55,
          initialScale: initScale,
          isFlash: false,
        });
      }
    }
  }

  public spawnDeathFragments(x: number, y: number, charId: CharacterId): void {
    this.spawnDeathExplosion(x, 0.45, y, charId);
  }

  public update(deltaTime: number): void {
    for (let i = this.activeDebris.length - 1; i >= 0; i--) {
      const d = this.activeDebris[i];
      d.life -= deltaTime;
      if (d.life <= 0) {
        this.debrisGroup.remove(d.mesh);
        if (this.debrisMeshPool.length < 40) {
          this.debrisMeshPool.push(d.mesh);
        }
        const last = this.activeDebris.pop()!;
        if (i < this.activeDebris.length) {
          this.activeDebris[i] = last;
        }
        if (this.debrisStructPool.length < 48) {
          this.debrisStructPool.push(d);
        }
        continue;
      }

      d.vy -= 9.8 * deltaTime;
      d.mesh.position.x += d.vx * deltaTime;
      d.mesh.position.y += d.vy * deltaTime;
      d.mesh.position.z += d.vz * deltaTime;
      d.mesh.rotation.x += 4 * deltaTime;
      d.mesh.rotation.y += 5 * deltaTime;

      if (d.mesh.position.y < 0.1) {
        d.mesh.position.y = 0.1;
        d.vy = -d.vy * 0.35;
      }
    }

    for (let i = this.activeMountPuffs.length - 1; i >= 0; i--) {
      const p = this.activeMountPuffs[i];
      p.life -= deltaTime;
      if (p.life <= 0) {
        this.debrisGroup.remove(p.mesh);
        if (this.puffMeshPool.length < 40) {
          this.puffMeshPool.push(p.mesh);
        }
        const last = this.activeMountPuffs.pop()!;
        if (i < this.activeMountPuffs.length) {
          this.activeMountPuffs[i] = last;
        }
        if (this.puffStructPool.length < 48) {
          this.puffStructPool.push(p);
        }
        continue;
      }
      p.mesh.position.x += p.vx * deltaTime;
      p.mesh.position.y += p.vy * deltaTime;
      p.mesh.position.z += p.vz * deltaTime;
      p.mesh.rotation.x += p.rx * deltaTime;
      p.mesh.rotation.y += p.ry * deltaTime;
      const progress = 1 - p.life / p.maxLife;
      const scale = p.initialScale * (1.0 + progress * 1.6);
      p.mesh.scale.set(scale, scale, scale);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = (1 - progress) * 0.90;
      }
    }

    for (let i = this.activeDeathFragments.length - 1; i >= 0; i--) {
      const f = this.activeDeathFragments[i];
      f.life -= deltaTime;
      if (f.life <= 0) {
        this.debrisGroup.remove(f.mesh);
        if (f.isFlash) {
          if (this.flashMeshPool.length < 10) this.flashMeshPool.push(f.mesh);
        } else {
          if (this.deathShardPool.length < 80) this.deathShardPool.push(f.mesh);
        }
        const last = this.activeDeathFragments.pop()!;
        if (i < this.activeDeathFragments.length) {
          this.activeDeathFragments[i] = last;
        }
        if (this.deathStructPool.length < 96) {
          this.deathStructPool.push(f);
        }
        continue;
      }
      f.vy -= 11.5 * deltaTime;
      f.vx *= 0.95;
      f.vy *= 0.95;
      f.vz *= 0.95;
      f.mesh.position.x += f.vx * deltaTime;
      f.mesh.position.y += f.vy * deltaTime;
      f.mesh.position.z += f.vz * deltaTime;
      f.mesh.rotation.x += f.rx * deltaTime;
      f.mesh.rotation.y += f.ry * deltaTime;
      f.mesh.rotation.z += f.rz * deltaTime;

      const progress = 1 - f.life / f.maxLife;
      const initScale = f.initialScale || 1.0;
      const scale = Math.max(0, (1 - Math.pow(progress, 1.4)) * initScale);
      f.mesh.scale.set(scale, scale, scale);
      const mat = f.mesh.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = Math.max(0, 1.0 - Math.pow(progress, 1.2));
      }
    }
  }
}
