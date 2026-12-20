import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { CHARACTERS } from '../../game/constants';
import { ArenaTheme, CharacterId, MountType, PlayerStats } from '../../game/types';
import {
  createBombermanMesh,
  setRobotVisorExpression,
  updateFuseLightningArcs,
  animateCharacterWalk,
  animateCharacterIdleQuirks,
  resetCharacterWalkPosture,
  createMountMesh,
  animateMountMesh,
  getMountSeatConfig,
  createIceEncaseMesh,
} from '../models';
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
import { VisorExpression } from '../textureGenerator';
import { isDynamicEntityShadowTheme, setEntityShadows } from './lightingManager';
import { ParticleSystem } from './particleSystem';
import { VictorySystem } from './victorySystem';
import { disposeObjectSafely } from '../outlineUtils';
import { syncStoryEnemyOverlay } from '../story/storyEnemyVisuals';
import {
  animateStoryThemeBot,
  createStoryThemeBotMesh,
} from '../story/storyThemeBotModels';
import { createStoryBossMesh } from '../story/storyBossMesh';
import {
  computeStoryPlayerShipPose,
  type StoryPlayerShipPose,
} from '../story/storyShipChoreography';

const _shipPose: StoryPlayerShipPose = {
  active: false,
  visible: true,
  x: 0,
  y: 0,
  z: 0,
  rotY: 0,
  scale: 1,
  isWalking: false,
};

const ALL_MOUNT_TYPES: readonly MountType[] = [
  'blue_raptor',
  'green_turtle',
  'pink_digger',
  'red_flyer',
  'golden_lion',
  'frost_dragon',
  'shadow_panther',
];

const HUMAN_SLOT_HEX_STR = [
  '#38bdf8',
  '#f87171',
  '#4ade80',
  '#facc15',
  '#c084fc',
  '#fb923c',
] as const;

const HUMAN_SLOT_HEX_NUM = HUMAN_SLOT_HEX_STR.map((hex) => parseInt(hex.slice(1), 16));
const BLUE_TEAM_HEX_STR = '#3b82f6';
const RED_TEAM_HEX_STR = '#ef4444';
const BLUE_TEAM_HEX_NUM = 0x3b82f6;
const RED_TEAM_HEX_NUM = 0xef4444;

const CHARACTER_BODY_COLOR_HEX: Partial<Record<CharacterId, number>> = Object.fromEntries(
  (Object.keys(CHARACTERS) as CharacterId[]).map((id) => [
    id,
    parseInt((CHARACTERS[id]?.bodyColor || '#38bdf8').slice(1), 16),
  ])
);

const compareNumericIds = (a: number, b: number): number => a - b;

let sharedAobaDomeGeo: THREE.IcosahedronGeometry | null = null;
let sharedAobaWireGeo: THREE.IcosahedronGeometry | null = null;
let sharedAobaRingGeo: THREE.RingGeometry | null = null;
let sharedAimBaseRingGeo: THREE.RingGeometry | null = null;
let sharedAimInnerRingGeo: THREE.RingGeometry | null = null;
let sharedAimArcGeo: THREE.RingGeometry | null = null;
let sharedAimHeadGeo: THREE.ExtrudeGeometry | null = null;
let sharedAimChevGeo: THREE.ExtrudeGeometry | null = null;
let sharedTeamRingGeo: THREE.RingGeometry | null = null;

function getSharedAobaDomeGeo(): THREE.IcosahedronGeometry {
  if (!sharedAobaDomeGeo) {
    sharedAobaDomeGeo = new THREE.IcosahedronGeometry(0.84, 1);
    sharedAobaDomeGeo.userData.isSharedCache = true;
  }
  return sharedAobaDomeGeo;
}

function getSharedAobaWireGeo(): THREE.IcosahedronGeometry {
  if (!sharedAobaWireGeo) {
    sharedAobaWireGeo = new THREE.IcosahedronGeometry(0.87, 1);
    sharedAobaWireGeo.userData.isSharedCache = true;
  }
  return sharedAobaWireGeo;
}

function getSharedAobaRingGeo(): THREE.RingGeometry {
  if (!sharedAobaRingGeo) {
    sharedAobaRingGeo = new THREE.RingGeometry(0.68, 0.96, 28);
    sharedAobaRingGeo.userData.isSharedCache = true;
  }
  return sharedAobaRingGeo;
}

function getSharedAimBaseRingGeo(): THREE.RingGeometry {
  if (!sharedAimBaseRingGeo) {
    sharedAimBaseRingGeo = new THREE.RingGeometry(0.64, 0.73, 44);
    sharedAimBaseRingGeo.userData.isSharedCache = true;
  }
  return sharedAimBaseRingGeo;
}

function getSharedAimInnerRingGeo(): THREE.RingGeometry {
  if (!sharedAimInnerRingGeo) {
    sharedAimInnerRingGeo = new THREE.RingGeometry(0.52, 0.56, 36);
    sharedAimInnerRingGeo.userData.isSharedCache = true;
  }
  return sharedAimInnerRingGeo;
}

function getSharedAimArcGeo(): THREE.RingGeometry {
  if (!sharedAimArcGeo) {
    sharedAimArcGeo = new THREE.RingGeometry(0.61, 0.83, 28, 1, -Math.PI / 2 - 0.9, 1.8);
    sharedAimArcGeo.userData.isSharedCache = true;
  }
  return sharedAimArcGeo;
}

function getSharedAimHeadGeo(): THREE.ExtrudeGeometry {
  if (!sharedAimHeadGeo) {
    const headShape = new THREE.Shape();
    headShape.moveTo(0, -1.26);
    headShape.lineTo(0.32, -0.78);
    headShape.lineTo(0.11, -0.84);
    headShape.lineTo(0, -0.92);
    headShape.lineTo(-0.11, -0.84);
    headShape.lineTo(-0.32, -0.78);
    headShape.closePath();

    sharedAimHeadGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    sharedAimHeadGeo.userData.isSharedCache = true;
  }
  return sharedAimHeadGeo;
}

function getSharedAimChevGeo(): THREE.ExtrudeGeometry {
  if (!sharedAimChevGeo) {
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, -1.52);
    chevShape.lineTo(0.22, -1.22);
    chevShape.lineTo(0.08, -1.26);
    chevShape.lineTo(0, -1.33);
    chevShape.lineTo(-0.08, -1.26);
    chevShape.lineTo(-0.22, -1.22);
    chevShape.closePath();

    sharedAimChevGeo = new THREE.ExtrudeGeometry(chevShape, {
      depth: 0.025,
      bevelEnabled: false,
    });
    sharedAimChevGeo.userData.isSharedCache = true;
  }
  return sharedAimChevGeo;
}

function getSharedTeamRingGeo(): THREE.RingGeometry {
  if (!sharedTeamRingGeo) {
    sharedTeamRingGeo = new THREE.RingGeometry(0.36, 0.50, 24);
    sharedTeamRingGeo.userData.isSharedCache = true;
  }
  return sharedTeamRingGeo;
}

interface DissolveMaterialEntry {
  mesh: THREE.Mesh;
  opaqueMat: THREE.Material;
  transMat: THREE.Material;
  origOpacity: number;
  isVisor: boolean;
}

export interface ExpressionThreatCache {
  nextCheckTime: number;
  bombCount: number;
  flameCount: number;
  inDanger: boolean;
}

export function determinePlayerExpression(
  player: PlayerStats,
  state: GameState,
  time: number,
  threatCache?: ExpressionThreatCache
): VisorExpression {
  if (!player.isAlive) {
    return 'defeated';
  }

  if (state.roundState === 'round_over' || state.roundState === 'match_over') {
    if (state.deathmatch) {
      if (state.deathmatch.timeOutActive && state.deathmatch.modeVariant !== 'defense') {
        return 'idle';
      }
      if (state.deathmatch.winnerTeam === 'draw') return 'idle';
      return player.team === state.deathmatch.winnerTeam ? 'victory' : 'crying';
    }
    return player.id === state.winnerPlayerId ? 'victory' : 'crying';
  }

  if (player.stunTimer > 0) {
    return 'stunned';
  }

  if (player.curseEffect && player.curseEffect !== 'none' && player.curseEffect !== 'super_buff') {
    return 'cursed';
  }

  if (
    player.isShieldedByAegis ||
    player.hasTurboSpeed ||
    player.novaBuffActive ||
    player.specialActiveTimer > 0 ||
    (player.vektorPrepTimer && player.vektorPrepTimer > 0) ||
    player.specialPrepared ||
    player.isInvulnerable ||
    player.curseEffect === 'super_buff'
  ) {
    return 'special';
  }

  let inDanger = false;
  if (
    threatCache &&
    time < threatCache.nextCheckTime &&
    threatCache.bombCount === state.bombs.length &&
    threatCache.flameCount === state.flames.length
  ) {
    inDanger = threatCache.inDanger;
  } else {
    let isThreatenedByBomb = false;
    for (let bi = 0; bi < state.bombs.length; bi++) {
      const b = state.bombs[bi];
      const dx = Math.abs(b.x - player.x);
      const dy = Math.abs(b.y - player.y);
      if (dx <= 1.35 && dy <= 1.35 && b.timer <= 2.2) {
        isThreatenedByBomb = true;
        break;
      }
      if (dx < 0.65 && dy <= b.fireRadius && b.timer <= 1.8) {
        isThreatenedByBomb = true;
        break;
      }
      if (dy < 0.65 && dx <= b.fireRadius && b.timer <= 1.8) {
        isThreatenedByBomb = true;
        break;
      }
    }

    let isNearFlames = false;
    if (!isThreatenedByBomb) {
      for (let fi = 0; fi < state.flames.length; fi++) {
        const f = state.flames[fi];
        const fdx = f.x - player.x;
        const fdy = f.y - player.y;
        if (fdx * fdx + fdy * fdy <= 1.5625) {
          isNearFlames = true;
          break;
        }
      }
    }

    inDanger = isThreatenedByBomb || isNearFlames;
    if (threatCache) {
      threatCache.nextCheckTime = time + 0.05;
      threatCache.bombCount = state.bombs.length;
      threatCache.flameCount = state.flames.length;
      threatCache.inDanger = inDanger;
    }
  }

  if (inDanger) {
    return 'danger';
  }

  const justPlantedBomb = time - player.lastBombPlacedTime < 0.85;
  if (player.heldBomb || justPlantedBomb) {
    return 'attacking';
  }

  if (player.mount) {
    return 'riding';
  }

  if (player.isMoving) {
    return 'moving';
  }

  const blinkCycle = (time + player.id * 1.37) % 3.8;
  if (blinkCycle < 0.16) {
    return 'blink';
  }

  return 'idle';
}

export class CharacterAnimator {
  private playersGroup: THREE.Group;
  private playerMeshes = new Map<number, THREE.Group>();
  private playerPools = new Map<CharacterId, THREE.Group[]>();
  private mountMeshes = new Map<number, THREE.Group>();
  private mountPools = new Map<MountType, THREE.Group[]>();
  private iceMeshes = new Map<number, THREE.Group>();
  private iceMeshPool: THREE.Group[] = [];
  private blockElevMap = new Map<number, number>();
  private mountedSmokeTriggered = new Set<number>();
  private deathFragmentsTriggered = new Set<number>();
  private respawnBurstTriggered = new Set<number>();
  private teamRingMeshes = new Map<number, THREE.Mesh>();
  private spawnShieldMeshes = new Map<number, THREE.Mesh>();
  private aobaBioShields = new Map<
    number,
    {
      group: THREE.Group;
      domeMat: THREE.MeshBasicMaterial;
      wireMat: THREE.MeshBasicMaterial;
      ringMat: THREE.MeshBasicMaterial;
      dome: THREE.Mesh;
      wire: THREE.Mesh;
      ring: THREE.Mesh;
      startTime: number;
      until: number;
    }
  >();
  private specialAimArrows = new Map<number, THREE.Group>();
  private humanIndicators = new Map<number, THREE.Group>();
  private sharedIndicatorConeGeo: THREE.ConeGeometry | null = null;
  private sharedIndicatorConeMats = new Map<number, THREE.MeshStandardMaterial>();
  private sharedIndicatorBadgeMats = new Map<string, THREE.SpriteMaterial>();
  private vektorAfterimages = new Map<
    number,
    Array<{
      group: THREE.Group;
      mat: THREE.MeshBasicMaterial;
      head?: THREE.Object3D;
      torso?: THREE.Object3D;
      leftArm?: THREE.Object3D;
      rightArm?: THREE.Object3D;
      leftLeg?: THREE.Object3D;
      rightLeg?: THREE.Object3D;
    }>
  >();

  private humanSlotNumbers = new Map<number, number>();
  private humanIdsScratch: number[] = [];
  private humanSlotCacheKey = '';
  private readonly echoBombOwners = new Set<number>();
  private readonly novaStrikeOwners = new Set<number>();

  constructor(playersGroup: THREE.Group) {
    this.playersGroup = playersGroup;
  }

  private getOrCreateAobaBioShield(playerId: number) {
    let entry = this.aobaBioShields.get(playerId);
    if (entry) return entry;

    const group = new THREE.Group();
    group.visible = false;

    const domeMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const dome = new THREE.Mesh(getSharedAobaDomeGeo(), domeMat);
    dome.scale.set(1, 1.06, 1);
    group.add(dome);

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x7df9ff,
      transparent: true,
      opacity: 0.68,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wire = new THREE.Mesh(getSharedAobaWireGeo(), wireMat);
    wire.scale.set(1, 1.06, 1);
    group.add(wire);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(getSharedAobaRingGeo(), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.48;
    group.add(ring);

    this.playersGroup.add(group);
    entry = {
      group,
      domeMat,
      wireMat,
      ringMat,
      dome,
      wire,
      ring,
      startTime: -1,
      until: -1,
    };
    this.aobaBioShields.set(playerId, entry);
    return entry;
  }

  private getOrCreateVektorAfterimages(playerId: number) {
    let list = this.vektorAfterimages.get(playerId);
    if (list) return list;
    list = [];
    for (let i = 0; i < 4; i++) {
      const group = createBombermanMesh(CHARACTERS.vektor);
      group.visible = false;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x22d3ee : 0x38bdf8,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const hideNames = [
        'heartOutline',
        'floating2DHeart',
        'stunStars',
        'aegisShield',
        'turboAura',
        'novaRing',
      ];
      for (let h = 0; h < hideNames.length; h++) {
        const obj = group.getObjectByName(hideNames[h]);
        if (obj) obj.visible = false;
      }

      group.traverse((child) => {
        if (!(child as THREE.Mesh).isMesh) return;
        const mesh = child as THREE.Mesh;
        if (mesh.userData?.isOutline || mesh.name.startsWith('aegisShield')) {
          mesh.visible = false;
          return;
        }
        const prevMat = mesh.material as (THREE.Material & { userData?: Record<string, any> }) | undefined;
        if (prevMat && !prevMat.userData?.isSharedCache) {
          prevMat.dispose();
        }
        mesh.material = mat;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      });

      this.playersGroup.add(group);
      list.push({
        group,
        mat,
        head: group.getObjectByName('head'),
        torso: group.getObjectByName('torso'),
        leftArm: group.getObjectByName('leftArm'),
        rightArm: group.getObjectByName('rightArm'),
        leftLeg: group.getObjectByName('leftLeg'),
        rightLeg: group.getObjectByName('rightLeg'),
      });
    }
    this.vektorAfterimages.set(playerId, list);
    return list;
  }

  private hideVektorAfterimages(playerId: number): void {
    const list = this.vektorAfterimages.get(playerId);
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      list[i].group.visible = false;
    }
  }

  private getSharedIndicatorConeGeo(): THREE.ConeGeometry {
    if (!this.sharedIndicatorConeGeo) {
      this.sharedIndicatorConeGeo = new THREE.ConeGeometry(0.145, 0.25, 14);
      this.sharedIndicatorConeGeo.userData.isSharedCache = true;
    }
    return this.sharedIndicatorConeGeo;
  }

  private getSharedIndicatorConeMat(colorHex: number): THREE.MeshStandardMaterial {
    let mat = this.sharedIndicatorConeMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.42,
        roughness: 0.28,
        metalness: 0.2,
      });
      mat.userData = { isSharedCache: true };
      this.sharedIndicatorConeMats.set(colorHex, mat);
    }
    return mat;
  }

  private getSharedIndicatorBadgeMat(label: string, accentHex: string): THREE.SpriteMaterial {
    const key = `${label}_${accentHex}`;
    let mat = this.sharedIndicatorBadgeMats.get(key);
    if (!mat) {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 84;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const x = 14;
        const y = 10;
        const w = 132;
        const h = 64;
        const r = 18;

        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();

        ctx.fillStyle = 'rgba(7, 16, 36, 0.92)';
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = accentHex;
        ctx.stroke();

        ctx.font = '900 40px "Arial Black", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#040914';
        ctx.strokeText(label, canvas.width / 2, canvas.height / 2 + 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
      }

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.userData.isSharedCache = true;

      mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        depthTest: true,
      });
      mat.userData = { isSharedCache: true };
      this.sharedIndicatorBadgeMats.set(key, mat);
    }
    return mat;
  }

  private getOrCreateHumanIndicator(playerId: number, label: string, colorHexNum: number, accentHexStr: string): THREE.Group {
    let group = this.humanIndicators.get(playerId);
    if (!group) {
      group = new THREE.Group();
      const cone = new THREE.Mesh(
        this.getSharedIndicatorConeGeo(),
        this.getSharedIndicatorConeMat(colorHexNum)
      );
      cone.rotation.x = Math.PI; // point apex downward at player's head
      cone.position.y = 0;
      cone.castShadow = false;
      cone.receiveShadow = false;
      group.add(cone);

      const sprite = new THREE.Sprite(this.getSharedIndicatorBadgeMat(label, accentHexStr));
      sprite.position.set(0, 0.34, 0);
      sprite.scale.set(0.64, 0.34, 1);
      group.add(sprite);

      group.userData = { cone, sprite, lastKey: `${label}_${accentHexStr}` };
      group.visible = false;
      this.playersGroup.add(group);
      this.humanIndicators.set(playerId, group);
      return group;
    }

    const nextKey = `${label}_${accentHexStr}`;
    if (group.userData.lastKey !== nextKey) {
      group.userData.lastKey = nextKey;
      const cone = group.userData.cone as THREE.Mesh;
      const sprite = group.userData.sprite as THREE.Sprite;
      cone.material = this.getSharedIndicatorConeMat(colorHexNum);
      sprite.material = this.getSharedIndicatorBadgeMat(label, accentHexStr);
    }
    return group;
  }

  private createSpecialAimArrowMesh(): THREE.Group {
    const group = new THREE.Group();

    const baseRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const baseRing = new THREE.Mesh(getSharedAimBaseRingGeo(), baseRingMat);
    baseRing.rotation.x = -Math.PI / 2;
    group.add(baseRing);

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const innerRing = new THREE.Mesh(getSharedAimInnerRingGeo(), innerRingMat);
    innerRing.rotation.x = -Math.PI / 2;
    group.add(innerRing);

    const arcMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    // Centered at theta = -PI/2 so rotated(-PI/2) aligns arc apex along +Z
    const frontArc = new THREE.Mesh(getSharedAimArcGeo(), arcMat);
    frontArc.rotation.x = -Math.PI / 2;
    frontArc.position.y = 0.004;
    group.add(frontArc);

    const headMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const headMesh = new THREE.Mesh(getSharedAimHeadGeo(), headMat);
    headMesh.rotation.x = -Math.PI / 2;
    headMesh.position.y = 0.008;
    group.add(headMesh);

    const chevMat = new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const chevMesh = new THREE.Mesh(getSharedAimChevGeo(), chevMat);
    chevMesh.rotation.x = -Math.PI / 2;
    chevMesh.position.y = 0.012;
    group.add(chevMesh);

    group.userData = {
      baseRingMat,
      innerRingMat,
      arcMat,
      headMat,
      chevMat,
      chevMesh,
      lastTheme: '',
    };
    group.visible = false;
    return group;
  }

  private getPooledPlayer(charId: CharacterId): THREE.Group {
    let pool = this.playerPools.get(charId);
    if (!pool) {
      pool = [];
      this.playerPools.set(charId, pool);
    }
    if (pool.length > 0) {
      const mesh = pool.pop()!;
      mesh.visible = true;
      return mesh;
    }
    const created = createBombermanMesh(CHARACTERS[charId]);
    created.userData.charId = charId;
    return created;
  }

  private getStoryCustomMeshInfo(
    playerId: number,
    state: GameState
  ): { key: string; isBoss: boolean } | null {
    const story = state.story;
    if (!story || story.isShipInterior) return null;
    if (story.boss.playerId === playerId) {
      return {
        key: `boss:${story.boss.archetype}:${story.boss.primaryColor}`,
        isBoss: true,
      };
    }
    const meta = story.enemies[playerId];
    if (meta) {
      return {
        key: `minion:${story.sectorId}:${meta.archetype}:${meta.primaryColor}:${meta.secondaryColor}:${playerId}`,
        isBoss: false,
      };
    }
    return null;
  }

  private spawnStoryCustomMesh(playerId: number, state: GameState, customKey: string): THREE.Group {
    const story = state.story!;
    let created: THREE.Group;
    if (story.boss.playerId === playerId) {
      const b = story.boss;
      created = createStoryBossMesh(b.archetype, b.primaryColor, b.secondaryColor, b.glowColor);
    } else {
      const m = story.enemies[playerId]!;
      created = createStoryThemeBotMesh(
        story.sectorId,
        m.archetype,
        m.primaryColor,
        m.secondaryColor,
        m.visorColor,
        playerId
      );
    }
    created.userData.storyCustomKey = customKey;
    return created;
  }

  private resetPlayerMeshForPool(pMesh: THREE.Group): void {
    pMesh.visible = false;
    pMesh.scale.set(1, 1, 1);
    pMesh.rotation.set(0, 0, 0);
    pMesh.position.set(0, 0, 0);

    const parts = pMesh.userData.cachedParts;
    if (parts) {
      if (parts.torso) {
        parts.torso.rotation.set(0, 0, 0);
        parts.torso.scale.set(1, 1, 1);
      }
      if (parts.head) {
        parts.head.position.y = 0.84;
        parts.head.rotation.set(0, 0, 0);
      }
      if (parts.leftArm) {
        parts.leftArm.position.set(-0.32, 0.56, 0);
        parts.leftArm.rotation.set(0, 0, 0);
      }
      if (parts.rightArm) {
        parts.rightArm.position.set(0.32, 0.56, 0);
        parts.rightArm.rotation.set(0, 0, 0);
      }
      if (parts.leftLeg) {
        parts.leftLeg.position.set(-0.16, 0.34, 0);
        parts.leftLeg.rotation.set(0, 0, 0);
        parts.leftLeg.scale.set(1, 1, 1);
      }
      if (parts.rightLeg) {
        parts.rightLeg.position.set(0.16, 0.34, 0);
        parts.rightLeg.rotation.set(0, 0, 0);
        parts.rightLeg.scale.set(1, 1, 1);
      }
      if (parts.heartOutline) parts.heartOutline.visible = false;
      if (parts.floating2DHeart) parts.floating2DHeart.visible = false;
      if (parts.stunStars) parts.stunStars.visible = false;
      if (parts.aegisShield) {
        parts.aegisShield.visible = false;
        parts.aegisShield.scale.setScalar(1);
      }
      if (parts.turboAura) parts.turboAura.visible = false;
      if (parts.novaRing) parts.novaRing.visible = false;
      if (parts.echoSonarWaveGroup) parts.echoSonarWaveGroup.visible = false;
      if (parts.dishGroup) parts.dishGroup.rotation.set(0.32, 0.06, -0.34);
      const clampRig = pMesh.userData.clampRig as ClampRigRefs | undefined;
      if (clampRig) {
        clampRig.cranePivot.rotation.set(0, 0, 0);
        clampRig.segB.rotation.set(0, 0, 0);
        updateClampCranePistons(clampRig, 0);
        clampRig.clawHead.rotation.set(0.04, -0.14, 0.04);
        clampRig.leftJaw.rotation.set(0, 0, 0);
        clampRig.rightJaw.rotation.set(0, 0, 0);
      }
      const novaRig = pMesh.userData.novaRig as NovaRigRefs | undefined;
      const novaMats = pMesh.userData.novaEnergyMats as NovaEnergyMaterials | undefined;
      if (novaRig) {
        applyNovaSalvoAnimation(novaRig, novaMats, 0, 0, 0);
      }
    }

    if (pMesh.userData.wasDissolving) {
      pMesh.userData.wasDissolving = false;
      const outlineMeshes: THREE.Mesh[] | undefined = pMesh.userData.outlineOrSharedMeshes;
      if (outlineMeshes) {
        for (let oi = 0; oi < outlineMeshes.length; oi++) {
          outlineMeshes[oi].visible = true;
        }
      }
      const entries: DissolveMaterialEntry[] | undefined = pMesh.userData.dissolveEntries;
      if (entries) {
        for (let ei = 0; ei < entries.length; ei++) {
          entries[ei].mesh.material = entries[ei].opaqueMat;
        }
      }
    }

    if (pMesh.userData.hasCurseGlow) {
      pMesh.userData.hasCurseGlow = false;
      const meshList: THREE.Mesh[] | undefined = pMesh.userData.cachedMeshList;
      if (meshList) {
        for (let mi = 0; mi < meshList.length; mi++) {
          const mesh = meshList[mi];
          const mat = mesh.material as any;
          if (!mat || mesh.userData?.isOutline || mat.userData?.isSharedCache) continue;
          if (mat.userData?.curseApplied && mat.userData.origEmissive !== undefined) {
            mat.emissive.setHex(mat.userData.origEmissive);
            mat.emissiveIntensity = 1.0;
            mat.userData.curseApplied = false;
          }
        }
      }
    }

    pMesh.userData.needsLivingPoseReset = false;
    pMesh.userData.armsOffset = false;
    pMesh.userData.hasSyncedOnce = false;
  }

  private releasePlayerToPool(charId: CharacterId, mesh: THREE.Group): void {
    this.resetPlayerMeshForPool(mesh);
    this.playersGroup.remove(mesh);
    let pool = this.playerPools.get(charId);
    if (!pool) {
      pool = [];
      this.playerPools.set(charId, pool);
    }
    if (pool.length < 6) {
      pool.push(mesh);
    } else {
      disposeObjectSafely(mesh);
    }
  }

  private getPooledMount(mountType: MountType): THREE.Group {
    let pool = this.mountPools.get(mountType);
    if (!pool) {
      pool = [];
      this.mountPools.set(mountType, pool);
    }
    if (pool.length > 0) {
      const mesh = pool.pop()!;
      mesh.visible = true;
      return mesh;
    }
    const created = createMountMesh(mountType);
    created.userData.mountType = mountType;
    return created;
  }

  private releaseMountToPool(mountType: MountType, mesh: THREE.Group): void {
    mesh.visible = false;
    this.playersGroup.remove(mesh);
    let pool = this.mountPools.get(mountType);
    if (!pool) {
      pool = [];
      this.mountPools.set(mountType, pool);
    }
    if (pool.length < 4) {
      pool.push(mesh);
    } else {
      disposeObjectSafely(mesh);
    }
  }

  private ensurePlayerCachedParts(pMesh: THREE.Group): void {
    if (pMesh.userData.cachedParts) return;

    pMesh.userData.cachedParts = {
      head: pMesh.getObjectByName('head'),
      torso: pMesh.getObjectByName('torso'),
      leftArm: pMesh.getObjectByName('leftArm'),
      rightArm: pMesh.getObjectByName('rightArm'),
      leftLeg: pMesh.getObjectByName('leftLeg'),
      rightLeg: pMesh.getObjectByName('rightLeg'),
      leftEar: pMesh.getObjectByName('leftEar'),
      rightEar: pMesh.getObjectByName('rightEar'),
      dishGroup: pMesh.getObjectByName('dishGroup'),
      sproutTop: pMesh.getObjectByName('sproutTop'),
      aegisKiteShield: pMesh.getObjectByName('aegisKiteShield'),
      heartOutline: pMesh.getObjectByName('heartOutline'),
      floating2DHeart: pMesh.getObjectByName('floating2DHeart'),
      stunStars: pMesh.getObjectByName('stunStars'),
      aegisShield: pMesh.getObjectByName('aegisShield'),
      aegisShieldDome: pMesh.getObjectByName('aegisShieldDome'),
      aegisShieldLattice: pMesh.getObjectByName('aegisShieldLattice'),
      aegisShieldRing1: pMesh.getObjectByName('aegisShieldRing1'),
      aegisShieldRing2: pMesh.getObjectByName('aegisShieldRing2'),
      aegisShieldRunes: pMesh.getObjectByName('aegisShieldRunes'),
      aegisShieldGroundRing: pMesh.getObjectByName('aegisShieldGroundRing'),
      turboAura: pMesh.getObjectByName('turboAura'),
      novaRing: pMesh.getObjectByName('novaRing'),
      echoSonarWaveGroup: pMesh.getObjectByName('echoSonarWaveGroup'),
      echoSonarGroundRing: pMesh.getObjectByName('echoSonarGroundRing'),
      echoSonarChestWave: pMesh.getObjectByName('echoSonarChestWave'),
      clampCrane: pMesh.getObjectByName('clamp_scorpion_crane'),
      clampClaw: pMesh.getObjectByName('clamp_claw'),
      clampRig: pMesh.userData.clampRig as ClampRigRefs | undefined,
      novaRig: pMesh.userData.novaRig as NovaRigRefs | undefined,
    };

    const meshList: THREE.Mesh[] = [];
    const outlineOrSharedMeshes: THREE.Mesh[] = [];
    const dissolveEntries: DissolveMaterialEntry[] = [];
    const matTwinMap = new Map<THREE.Material, THREE.Material>();

    pMesh.traverse((child) => {
      if (!(child as THREE.Mesh).isMesh) return;
      const mesh = child as THREE.Mesh;
      if (mesh.name.startsWith('aegisShield')) return;
      meshList.push(mesh);

      const mat = mesh.material as (THREE.Material & { userData?: Record<string, any> }) | undefined;
      if (!mat) return;
      if (mesh.userData?.isOutline || mat.userData?.isSharedCache) {
        outlineOrSharedMeshes.push(mesh);
        return;
      }

      const isVisor = mesh.name === 'head_screen_mesh';
      let opaqueMat: THREE.Material = mat;
      if (isVisor && !mesh.userData.isInstanceUnique) {
        opaqueMat = mat.clone();
        mesh.material = opaqueMat;
        mesh.userData.isInstanceUnique = true;
      }

      let transMat = matTwinMap.get(opaqueMat);
      if (!transMat) {
        transMat = opaqueMat.clone();
        transMat.transparent = true;
        matTwinMap.set(opaqueMat, transMat);
      }

      dissolveEntries.push({
        mesh,
        opaqueMat,
        transMat,
        origOpacity: opaqueMat.opacity ?? 1.0,
        isVisor,
      });
    });

    pMesh.userData.cachedMeshList = meshList;
    pMesh.userData.outlineOrSharedMeshes = outlineOrSharedMeshes;
    pMesh.userData.dissolveEntries = dissolveEntries;
  }

  public preWarm(
    state: GameState,
    theme: ArenaTheme,
    arenaMidX: number,
    arenaMidZ: number,
    shadowsEnabled = true
  ): {
    warmMounts: Array<{ type: MountType; mesh: THREE.Group }>;
    warmIce: THREE.Group | null;
    transWarmedPlayers: THREE.Group[];
  } {
    const castShadows = shadowsEnabled && isDynamicEntityShadowTheme(theme);
    const transWarmedPlayers: THREE.Group[] = [];
    const warmedCharTypes = new Set<string>();

    for (let i = 0; i < state.players.length; i++) {
      const player = state.players[i];
      const storyCustom = this.getStoryCustomMeshInfo(player.id, state);
      let pMesh = this.playerMeshes.get(player.id);
      if (pMesh) {
        const mismatch = storyCustom
          ? pMesh.userData.storyCustomKey !== storyCustom.key
          : Boolean(pMesh.userData.isStoryCustomMesh) || pMesh.userData.charId !== player.character;
        if (mismatch) {
          if (pMesh.userData.isStoryCustomMesh) {
            this.playersGroup.remove(pMesh);
            disposeObjectSafely(pMesh);
          } else {
            this.releasePlayerToPool((pMesh.userData.charId as CharacterId) || 'vektor', pMesh);
          }
          this.playerMeshes.delete(player.id);
          pMesh = undefined;
        }
      }
      if (!pMesh) {
        pMesh = storyCustom
          ? this.spawnStoryCustomMesh(player.id, state, storyCustom.key)
          : this.getPooledPlayer(player.character);
        this.playersGroup.add(pMesh);
        this.playerMeshes.set(player.id, pMesh);
      }
      if (pMesh.userData.lastCastShadows !== castShadows) {
        setEntityShadows(pMesh, castShadows);
        pMesh.userData.lastCastShadows = castShadows;
      }
      this.ensurePlayerCachedParts(pMesh);
      pMesh.position.set(player.x, 0, player.y);
      pMesh.visible = true;

      // Temporarily bind transparent dissolve material twins on first instance of each character
      // so WebGL compiles dissolve shaders during arena load rather than mid-match on death.
      if (!pMesh.userData.isStoryCustomMesh && !warmedCharTypes.has(player.character)) {
        warmedCharTypes.add(player.character);
        const entries = pMesh.userData.dissolveEntries as DissolveMaterialEntry[] | undefined;
        if (entries) {
          for (let ei = 0; ei < entries.length; ei++) {
            entries[ei].mesh.material = entries[ei].transMat;
          }
          transWarmedPlayers.push(pMesh);
        }
      }
    }

    const warmMounts: Array<{ type: MountType; mesh: THREE.Group }> = [];
    for (let mi = 0; mi < ALL_MOUNT_TYPES.length; mi++) {
      const mType = ALL_MOUNT_TYPES[mi];
      if ((this.mountPools.get(mType)?.length || 0) === 0) {
        const m = this.getPooledMount(mType);
        m.position.set(arenaMidX, -50, arenaMidZ);
        setEntityShadows(m, castShadows);
        this.playersGroup.add(m);
        warmMounts.push({ type: mType, mesh: m });
      }
    }

    let warmIce: THREE.Group | null = null;
    if (this.iceMeshPool.length === 0) {
      warmIce = createIceEncaseMesh();
      warmIce.position.set(arenaMidX, -50, arenaMidZ);
      this.playersGroup.add(warmIce);
    }

    return { warmMounts, warmIce, transWarmedPlayers };
  }

  public finishPreWarm(warmup: {
    warmMounts: Array<{ type: MountType; mesh: THREE.Group }>;
    warmIce: THREE.Group | null;
    transWarmedPlayers: THREE.Group[];
  }): void {
    for (let i = 0; i < warmup.transWarmedPlayers.length; i++) {
      const pMesh = warmup.transWarmedPlayers[i];
      const entries = pMesh.userData.dissolveEntries as DissolveMaterialEntry[] | undefined;
      if (entries) {
        for (let ei = 0; ei < entries.length; ei++) {
          entries[ei].mesh.material = entries[ei].opaqueMat;
        }
      }
    }

    for (let i = 0; i < warmup.warmMounts.length; i++) {
      const wm = warmup.warmMounts[i];
      this.releaseMountToPool(wm.type, wm.mesh);
    }

    if (warmup.warmIce) {
      warmup.warmIce.visible = false;
      this.playersGroup.remove(warmup.warmIce);
      this.iceMeshPool.push(warmup.warmIce);
    }
  }

  public trimIdlePools(retainRatio = 0.25): void {
    const ratio = Math.max(0, Math.min(1, retainRatio));
    for (const pool of this.playerPools.values()) {
      const keep = Math.max(0, Math.ceil(pool.length * ratio));
      while (pool.length > keep) {
        const mesh = pool.pop();
        if (mesh) disposeObjectSafely(mesh);
      }
    }
    for (const pool of this.mountPools.values()) {
      const keep = Math.max(1, Math.ceil(pool.length * ratio));
      while (pool.length > keep) {
        const mesh = pool.pop();
        if (mesh) disposeObjectSafely(mesh);
      }
    }
    const keepIce = Math.max(1, Math.ceil(this.iceMeshPool.length * ratio));
    while (this.iceMeshPool.length > keepIce) {
      const mesh = this.iceMeshPool.pop();
      if (mesh) disposeObjectSafely(mesh);
    }
  }

  public getDiagnostics(): { activeEntities: number; pooledEntities: number } {
    const activeEntities = this.playerMeshes.size + this.mountMeshes.size + this.iceMeshes.size;
    let pooledEntities = this.iceMeshPool.length;
    for (const pool of this.playerPools.values()) pooledEntities += pool.length;
    for (const pool of this.mountPools.values()) pooledEntities += pool.length;
    return { activeEntities, pooledEntities };
  }

  public dispose(): void {
    for (const mesh of this.playerMeshes.values()) {
      this.playersGroup.remove(mesh);
      disposeObjectSafely(mesh);
    }
    this.playerMeshes.clear();

    for (const pool of this.playerPools.values()) {
      for (let i = 0; i < pool.length; i++) {
        pool[i].parent?.remove(pool[i]);
        disposeObjectSafely(pool[i]);
      }
      pool.length = 0;
    }
    this.playerPools.clear();

    for (const mesh of this.mountMeshes.values()) {
      this.playersGroup.remove(mesh);
      disposeObjectSafely(mesh);
    }
    this.mountMeshes.clear();

    for (const pool of this.mountPools.values()) {
      for (let i = 0; i < pool.length; i++) {
        pool[i].parent?.remove(pool[i]);
        disposeObjectSafely(pool[i]);
      }
      pool.length = 0;
    }
    this.mountPools.clear();

    for (const mesh of this.iceMeshes.values()) {
      this.playersGroup.remove(mesh);
      disposeObjectSafely(mesh);
    }
    this.iceMeshes.clear();

    for (let i = 0; i < this.iceMeshPool.length; i++) {
      this.iceMeshPool[i].parent?.remove(this.iceMeshPool[i]);
      disposeObjectSafely(this.iceMeshPool[i]);
    }
    this.iceMeshPool.length = 0;
    this.blockElevMap.clear();
    this.mountedSmokeTriggered.clear();
    this.deathFragmentsTriggered.clear();
    this.respawnBurstTriggered.clear();

    for (const mesh of this.teamRingMeshes.values()) {
      this.playersGroup.remove(mesh);
      disposeObjectSafely(mesh);
    }
    this.teamRingMeshes.clear();

    for (const mesh of this.spawnShieldMeshes.values()) {
      this.playersGroup.remove(mesh);
      disposeObjectSafely(mesh);
    }
    this.spawnShieldMeshes.clear();

    for (const bio of this.aobaBioShields.values()) {
      this.playersGroup.remove(bio.group);
      disposeObjectSafely(bio.group);
    }
    this.aobaBioShields.clear();

    for (const arrow of this.specialAimArrows.values()) {
      this.playersGroup.remove(arrow);
      disposeObjectSafely(arrow);
    }
    this.specialAimArrows.clear();

    for (const indicator of this.humanIndicators.values()) {
      this.playersGroup.remove(indicator);
      disposeObjectSafely(indicator);
    }
    this.humanIndicators.clear();

    if (this.sharedIndicatorConeGeo) {
      this.sharedIndicatorConeGeo.dispose();
      this.sharedIndicatorConeGeo = null;
    }
    for (const mat of this.sharedIndicatorConeMats.values()) {
      mat.dispose();
    }
    this.sharedIndicatorConeMats.clear();
    for (const mat of this.sharedIndicatorBadgeMats.values()) {
      mat.map?.dispose();
      mat.dispose();
    }
    this.sharedIndicatorBadgeMats.clear();

    for (const list of this.vektorAfterimages.values()) {
      for (let i = 0; i < list.length; i++) {
        this.playersGroup.remove(list[i].group);
        disposeObjectSafely(list[i].group);
        list[i].mat.dispose();
      }
    }
    this.vektorAfterimages.clear();
    this.humanSlotNumbers.clear();
    this.humanIdsScratch.length = 0;
  }

  public resetForRebuild(): void {
    if (this.playerMeshes.size > 0) {
      for (const mesh of this.playerMeshes.values()) {
        if (mesh.userData.isStoryCustomMesh) {
          this.playersGroup.remove(mesh);
          disposeObjectSafely(mesh);
        } else {
          const cId = (mesh.userData.charId as CharacterId) || 'vektor';
          this.releasePlayerToPool(cId, mesh);
        }
      }
      this.playerMeshes.clear();
    }

    if (this.mountMeshes.size > 0) {
      for (const mesh of this.mountMeshes.values()) {
        const mType = (mesh.userData.mountType as MountType) || 'blue_raptor';
        this.releaseMountToPool(mType, mesh);
      }
      this.mountMeshes.clear();
    }

    if (this.iceMeshes.size > 0) {
      for (const mesh of this.iceMeshes.values()) {
        mesh.visible = false;
        this.playersGroup.remove(mesh);
        if (this.iceMeshPool.length < 8) {
          this.iceMeshPool.push(mesh);
        } else {
          disposeObjectSafely(mesh);
        }
      }
      this.iceMeshes.clear();
    }
    if (this.blockElevMap.size > 0) this.blockElevMap.clear();
    if (this.mountedSmokeTriggered.size > 0) this.mountedSmokeTriggered.clear();
    if (this.deathFragmentsTriggered.size > 0) this.deathFragmentsTriggered.clear();
    if (this.respawnBurstTriggered.size > 0) this.respawnBurstTriggered.clear();

    for (const mesh of this.teamRingMeshes.values()) {
      mesh.visible = false;
    }
    for (const mesh of this.spawnShieldMeshes.values()) {
      mesh.visible = false;
    }
    for (const bio of this.aobaBioShields.values()) {
      bio.group.visible = false;
      bio.until = -1;
    }
    for (const arrow of this.specialAimArrows.values()) {
      arrow.visible = false;
    }
    for (const indicator of this.humanIndicators.values()) {
      indicator.visible = false;
    }
    for (const list of this.vektorAfterimages.values()) {
      for (let i = 0; i < list.length; i++) {
        list[i].group.visible = false;
      }
    }
  }

  public sync(
    state: GameState,
    theme: ArenaTheme,
    isRoundFinished: boolean,
    deltaTime: number,
    time: number,
    particles: ParticleSystem,
    victory: VictorySystem,
    shadowsEnabled = true,
    cameraPosition?: THREE.Vector3
  ): void {
    const castShadows = shadowsEnabled && isDynamicEntityShadowTheme(theme);
    const isDeathmatchTimeout = Boolean(
      state.deathmatch?.timeOutActive && state.deathmatch.modeVariant !== 'defense'
    );

    this.humanIdsScratch.length = 0;
    let humanKey = '';
    for (let i = 0; i < state.players.length; i++) {
      const p = state.players[i];
      if (!p.isAi) {
        this.humanIdsScratch.push(p.id);
        humanKey += (humanKey ? ',' : '') + p.id;
      }
    }
    if (humanKey !== this.humanSlotCacheKey) {
      this.humanSlotCacheKey = humanKey;
      this.humanSlotNumbers.clear();
      if (this.humanIdsScratch.length > 1) {
        this.humanIdsScratch.sort(compareNumericIds);
      }
      for (let hi = 0; hi < this.humanIdsScratch.length; hi++) {
        this.humanSlotNumbers.set(this.humanIdsScratch[hi], hi + 1);
      }
    }
    const humanSlotNumbers = this.humanSlotNumbers;

    this.echoBombOwners.clear();
    this.novaStrikeOwners.clear();
    for (let bi = 0; bi < state.bombs.length; bi++) {
      const b = state.bombs[bi];
      if (b.isEchoBomb) this.echoBombOwners.add(b.ownerId);
      if (b.isNovaSolarBomb) this.novaStrikeOwners.add(b.ownerId);
    }
    if (state.meteorStrikes) {
      for (let mi = 0; mi < state.meteorStrikes.length; mi++) {
        this.novaStrikeOwners.add(state.meteorStrikes[mi].ownerId);
      }
    }

    for (const player of state.players) {
      const storyCustom = this.getStoryCustomMeshInfo(player.id, state);
      let pMesh = this.playerMeshes.get(player.id);
      if (pMesh) {
        const mismatch = storyCustom
          ? pMesh.userData.storyCustomKey !== storyCustom.key
          : Boolean(pMesh.userData.isStoryCustomMesh) || pMesh.userData.charId !== player.character;
        if (mismatch) {
          if (pMesh.userData.isStoryCustomMesh) {
            this.playersGroup.remove(pMesh);
            disposeObjectSafely(pMesh);
          } else {
            this.releasePlayerToPool((pMesh.userData.charId as CharacterId) || 'vektor', pMesh);
          }
          this.playerMeshes.delete(player.id);
          pMesh = undefined;
        }
      }
      if (!pMesh) {
        pMesh = storyCustom
          ? this.spawnStoryCustomMesh(player.id, state, storyCustom.key)
          : this.getPooledPlayer(player.character);
        this.playersGroup.add(pMesh);
        this.playerMeshes.set(player.id, pMesh);
      }

      const camDx = cameraPosition ? player.x - cameraPosition.x : 0;
      const camDz = cameraPosition ? player.y - cameraPosition.z : 0;
      const isVeryDistant = cameraPosition ? (camDx * camDx + camDz * camDz) > 324.0 : false;
      const effectiveCastShadows = castShadows && !isVeryDistant;

      if (pMesh.userData.lastCastShadows !== effectiveCastShadows) {
        setEntityShadows(pMesh, effectiveCastShadows);
        pMesh.userData.lastCastShadows = effectiveCastShadows;
      }
      this.ensurePlayerCachedParts(pMesh);

      const parts = pMesh.userData.cachedParts;
      const head = parts.head;
      const leftArm = parts.leftArm;
      const rightArm = parts.rightArm;
      const leftLeg = parts.leftLeg;
      const rightLeg = parts.rightLeg;
      const heartOutline = parts.heartOutline;
      const floating2DHeart = parts.floating2DHeart;
      const stunStars = parts.stunStars;
      const aegisShield = parts.aegisShield;
      const turboAura = parts.turboAura;
      const novaRing = parts.novaRing;
      const clampCrane = parts.clampCrane;
      const clampClaw = parts.clampClaw;

      if (isVeryDistant) {
        if (floating2DHeart) floating2DHeart.visible = false;
        if (stunStars) stunStars.visible = false;
        if (turboAura) turboAura.visible = false;
        if (novaRing) novaRing.visible = false;
        if (parts.echoSonarWaveGroup) parts.echoSonarWaveGroup.visible = false;
      }

      let mMesh = this.mountMeshes.get(player.id);
      if (mMesh && player.mount && mMesh.userData.mountType !== player.mount) {
        this.releaseMountToPool((mMesh.userData.mountType as MountType) || 'blue_raptor', mMesh);
        this.mountMeshes.delete(player.id);
        mMesh = undefined;
      }
      if (player.mount && !mMesh) {
        mMesh = this.getPooledMount(player.mount);
        this.playersGroup.add(mMesh);
        this.mountMeshes.set(player.id, mMesh);
      } else if (!player.mount && mMesh) {
        const prevMountType = (mMesh.userData.mountType as MountType) || 'blue_raptor';
        this.releaseMountToPool(prevMountType, mMesh);
        this.mountMeshes.delete(player.id);
        mMesh = undefined;
        if ((prevMountType === 'blue_raptor' || prevMountType === 'green_turtle' || prevMountType === 'pink_digger' || prevMountType === 'red_flyer' || prevMountType === 'golden_lion' || prevMountType === 'frost_dragon' || prevMountType === 'shadow_panther') && player.isAlive && player.isInvulnerable) {
          const bio = this.getOrCreateAobaBioShield(player.id);
          if (prevMountType === 'green_turtle') {
            bio.domeMat.color.setHex(0x65f522);
            bio.wireMat.color.setHex(0xa3ff4d);
            bio.ringMat.color.setHex(0x4ade80);
          } else if (prevMountType === 'pink_digger') {
            bio.domeMat.color.setHex(0xff8c00);
            bio.wireMat.color.setHex(0xffb703);
            bio.ringMat.color.setHex(0xf97316);
          } else if (prevMountType === 'red_flyer') {
            bio.domeMat.color.setHex(0xd946ef);
            bio.wireMat.color.setHex(0xf0abfc);
            bio.ringMat.color.setHex(0xc026d3);
          } else if (prevMountType === 'golden_lion') {
            bio.domeMat.color.setHex(0xfacc15);
            bio.wireMat.color.setHex(0xfef08a);
            bio.ringMat.color.setHex(0xf59e0b);
          } else if (prevMountType === 'frost_dragon') {
            bio.domeMat.color.setHex(0x00dfff);
            bio.wireMat.color.setHex(0x79e9ff);
            bio.ringMat.color.setHex(0x12bfff);
          } else if (prevMountType === 'shadow_panther') {
            bio.domeMat.color.setHex(0xc026d3);
            bio.wireMat.color.setHex(0xe879f9);
            bio.ringMat.color.setHex(0x9333ea);
          } else {
            bio.domeMat.color.setHex(0x00e5ff);
            bio.wireMat.color.setHex(0x7df9ff);
            bio.ringMat.color.setHex(0x22d3ee);
          }
          bio.startTime = time;
          bio.until = time + 1.05;
          particles.spawnAobaBioShieldBurst(player.x, player.y, prevMountType);
        }
      }
      if (mMesh && mMesh.userData.lastCastShadows !== castShadows) {
        setEntityShadows(mMesh, castShadows);
        mMesh.userData.lastCastShadows = castShadows;
      }

      if (!player.isAlive) {
        if (!pMesh.userData.isStoryCustomMesh) {
          setRobotVisorExpression(pMesh, 'defeated');
        }
        const bossMetaDead =
          state.story?.boss.playerId === player.id ? state.story.boss : undefined;
        syncStoryEnemyOverlay(pMesh, state.story?.enemies[player.id], bossMetaDead, false, time, false, deltaTime);
        if (pMesh.userData.isStoryBossMesh && bossMetaDead?.defeating) {
          pMesh.visible = true;
          pMesh.position.set(player.x, 0, player.y);
          pMesh.scale.set(1, 1, 1);
          continue;
        }
        if (mMesh) mMesh.visible = false;
        const deadIce = this.iceMeshes.get(player.id);
        if (deadIce) deadIce.visible = false;
        const deadRing = this.teamRingMeshes.get(player.id);
        if (deadRing) deadRing.visible = false;
        const deadShield = this.spawnShieldMeshes.get(player.id);
        if (deadShield) deadShield.visible = false;
        const deadBioShield = this.aobaBioShields.get(player.id);
        if (deadBioShield) deadBioShield.group.visible = false;
        const deadArrow = this.specialAimArrows.get(player.id);
        if (deadArrow) deadArrow.visible = false;
        const deadHumanIndicator = this.humanIndicators.get(player.id);
        if (deadHumanIndicator) deadHumanIndicator.visible = false;
        if (parts.echoSonarWaveGroup) parts.echoSonarWaveGroup.visible = false;
        this.hideVektorAfterimages(player.id);
        this.respawnBurstTriggered.delete(player.id);
        particles.clearRespawnAura(player.id);
        this.blockElevMap.delete(player.id);

        if (player.deathTimer > 0) {
          pMesh.visible = true;

          if (!this.deathFragmentsTriggered.has(player.id)) {
            this.deathFragmentsTriggered.add(player.id);
            particles.spawnDeathFragments(player.x, player.y, player.character);
          }

          const deathProgress = Math.min(1.0, Math.max(0, (1.6 - player.deathTimer) / 1.6));
          pMesh.rotation.set(0, 0, 0);

          const elevation = 0.5 * Math.sin(Math.min(1.0, deathProgress * 1.5) * Math.PI * 0.5);
          pMesh.position.set(player.x, elevation, player.y);

          if (head) {
            head.position.y = 0.84 + deathProgress * 0.55;
            head.rotation.x = -deathProgress * 0.85;
          }
          if (leftArm) {
            leftArm.position.x = -0.32 - deathProgress * 0.48;
            leftArm.position.y = 0.56 + deathProgress * 0.28;
            leftArm.rotation.z = deathProgress * 1.25;
          }
          if (rightArm) {
            rightArm.position.x = 0.32 + deathProgress * 0.48;
            rightArm.position.y = 0.56 + deathProgress * 0.28;
            rightArm.rotation.z = -deathProgress * 1.25;
          }
          if (leftLeg) {
            leftLeg.position.x = -0.16 - deathProgress * 0.32;
            leftLeg.position.y = 0.34 - deathProgress * 0.28;
            leftLeg.rotation.z = deathProgress * 0.8;
          }
          if (rightLeg) {
            rightLeg.position.x = 0.16 + deathProgress * 0.32;
            rightLeg.position.y = 0.34 - deathProgress * 0.28;
            rightLeg.rotation.z = -deathProgress * 0.8;
          }

          pMesh.userData.needsLivingPoseReset = true;
          const fade = Math.max(0, 1.0 - deathProgress * 1.25);
          const dp175 = deathProgress * Math.sqrt(deathProgress * Math.sqrt(deathProgress));
          const dissolveScale = Math.max(0.01, 1.0 - dp175 * 0.9);
          pMesh.scale.set(dissolveScale, dissolveScale, dissolveScale);

          const enteringDissolve = !pMesh.userData.wasDissolving;
          pMesh.userData.wasDissolving = true;
          pMesh.userData.wasGhostPulsing = false;

          if (enteringDissolve) {
            const outlineMeshes: THREE.Mesh[] | undefined = pMesh.userData.outlineOrSharedMeshes;
            if (outlineMeshes) {
              for (let oi = 0; oi < outlineMeshes.length; oi++) {
                outlineMeshes[oi].visible = false;
              }
            }
          }

          const entries: DissolveMaterialEntry[] | undefined = pMesh.userData.dissolveEntries;
          if (entries) {
            for (let ei = 0; ei < entries.length; ei++) {
              const entry = entries[ei];
              if (entry.mesh.material !== entry.transMat) {
                if (entry.isVisor) {
                  const oVis = entry.opaqueMat as THREE.MeshStandardMaterial;
                  const tVis = entry.transMat as THREE.MeshStandardMaterial;
                  tVis.map = oVis.map;
                  tVis.emissiveMap = oVis.emissiveMap;
                }
                entry.mesh.material = entry.transMat;
              }
              entry.transMat.opacity = fade * entry.origOpacity;
            }
          }
        } else {
          pMesh.visible = false;
        }
        continue;
      } else {
        this.deathFragmentsTriggered.delete(player.id);
        if (pMesh.userData.needsLivingPoseReset) {
          pMesh.userData.needsLivingPoseReset = false;
          pMesh.scale.set(1, 1, 1);
          if (head) {
            head.position.y = 0.84;
            head.rotation.x = 0;
          }
          if (leftArm) {
            leftArm.position.set(-0.32, 0.56, 0);
          }
          if (rightArm) {
            rightArm.position.set(0.32, 0.56, 0);
          }
          if (leftLeg) {
            leftLeg.position.set(-0.16, 0.34, 0);
          }
          if (rightLeg) {
            rightLeg.position.set(0.16, 0.34, 0);
          }
          pMesh.userData.armsOffset = false;
        } else if (player.umbraWarp) {
          pMesh.scale.set(1, 1, 1);
        }
        if (pMesh.userData.wasDissolving) {
          pMesh.userData.wasDissolving = false;
          const outlineMeshes: THREE.Mesh[] | undefined = pMesh.userData.outlineOrSharedMeshes;
          if (outlineMeshes) {
            for (let oi = 0; oi < outlineMeshes.length; oi++) {
              outlineMeshes[oi].visible = true;
            }
          }
          const entries: DissolveMaterialEntry[] | undefined = pMesh.userData.dissolveEntries;
          if (entries) {
            for (let ei = 0; ei < entries.length; ei++) {
              const entry = entries[ei];
              entry.mesh.material = entry.opaqueMat;
            }
          }
        }
      }

      if (isDeathmatchTimeout && pMesh.userData.hasSyncedOnce) {
        // Freeze living character & mount instantaneously mid-frame on Deathmatch Time Out
        continue;
      }

      if (!isDeathmatchTimeout && isRoundFinished && state.winnerPlayerId === player.id) {
        if (mMesh) mMesh.visible = false;
        this.hideVektorAfterimages(player.id);
        particles.clearRespawnAura(player.id);
        victory.updateCelebration(player, pMesh, state, deltaTime, time);
        continue;
      }

      const respAnimTimer = player.respawnAnimTimer ?? 0;
      const respAnimDur = player.respawnAnimDuration ?? 0.65;
      const respElapsed = respAnimTimer > 0 ? Math.max(0, respAnimDur - respAnimTimer) : 999;
      const isRespawnLeadIn = respAnimTimer > 0 && respElapsed < 0.25;
      const isRespawnStretch = respAnimTimer > 0 && respElapsed >= 0.25;
      const isSpawnImmortalVisible = !isRespawnLeadIn && (player.spawnProtectionTimer ?? 0) > 0;

      // Ground team/spawn circle (appears 0.25s before character materializes during respawn)
      let teamRing = this.teamRingMeshes.get(player.id);
      if ((state.deathmatch && player.team) || respAnimTimer > 0) {
        const ringColorHex = player.team
          ? player.team === 'blue'
            ? 0x2563eb
            : 0xdc2626
          : CHARACTER_BODY_COLOR_HEX[player.character] ?? 0x38bdf8;
        if (!teamRing) {
          const ringMat = new THREE.MeshBasicMaterial({
            color: ringColorHex,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          });
          teamRing = new THREE.Mesh(getSharedTeamRingGeo(), ringMat);
          teamRing.rotation.x = -Math.PI / 2;
          this.playersGroup.add(teamRing);
          this.teamRingMeshes.set(player.id, teamRing);
        } else {
          const rMat = teamRing.material as THREE.MeshBasicMaterial;
          rMat.color.setHex(ringColorHex);
          rMat.opacity = isRespawnLeadIn ? 0.92 : 0.72;
        }
        teamRing.visible = true;
        teamRing.position.set(player.x, 0.028, player.y);
        if (isRespawnLeadIn) {
          const leadP = Math.min(1, respElapsed / 0.25);
          const ringScale = 0.25 + Math.sin(leadP * Math.PI * 0.5) * 0.95;
          teamRing.scale.set(ringScale, ringScale, 1);
        } else {
          teamRing.scale.set(1, 1, 1);
        }
      } else if (teamRing) {
        teamRing.visible = false;
      }

      let isShipCrewActive = false;
      if (state.story && !player.isAi) {
        const totalHumans = Math.max(1, humanSlotNumbers.size);
        const humanIdx = Math.max(0, (humanSlotNumbers.get(player.id) ?? 1) - 1);
        const isBoarded = state.story.boardedPlayerIds.includes(player.id);
        computeStoryPlayerShipPose(
          state.story,
          humanIdx,
          totalHumans,
          player.spawnX ?? player.x,
          player.spawnY ?? player.y,
          isBoarded,
          _shipPose
        );
        isShipCrewActive = _shipPose.active;
      }

      if (isRespawnLeadIn || (isShipCrewActive && !_shipPose.visible)) {
        pMesh.visible = false;
        if (mMesh) mMesh.visible = false;
        if (teamRing) teamRing.visible = false;
        const hiddenShield = this.spawnShieldMeshes.get(player.id);
        if (hiddenShield) hiddenShield.visible = false;
        const hiddenArrow = this.specialAimArrows.get(player.id);
        if (hiddenArrow) hiddenArrow.visible = false;
        const hiddenIndicator = this.humanIndicators.get(player.id);
        if (hiddenIndicator) hiddenIndicator.visible = false;
        if (parts.echoSonarWaveGroup) parts.echoSonarWaveGroup.visible = false;
        this.hideVektorAfterimages(player.id);
        this.respawnBurstTriggered.delete(player.id);
        particles.clearRespawnAura(player.id);
        const bossMetaHidden =
          state.story?.boss.playerId === player.id ? state.story.boss : undefined;
        syncStoryEnemyOverlay(pMesh, state.story?.enemies[player.id], bossMetaHidden, false, time, false, deltaTime);
        continue;
      }

      if (isShipCrewActive && _shipPose.visible) {
        pMesh.visible = true;
        if (mMesh) mMesh.visible = false;
        if (teamRing) teamRing.visible = false;
        const hiddenShield = this.spawnShieldMeshes.get(player.id);
        if (hiddenShield) hiddenShield.visible = false;
        const hiddenArrow = this.specialAimArrows.get(player.id);
        if (hiddenArrow) hiddenArrow.visible = false;
        const hiddenIndicator = this.humanIndicators.get(player.id);
        if (hiddenIndicator) hiddenIndicator.visible = false;
        if (parts.echoSonarWaveGroup) parts.echoSonarWaveGroup.visible = false;
        this.hideVektorAfterimages(player.id);
        this.respawnBurstTriggered.delete(player.id);
        particles.clearRespawnAura(player.id);

        pMesh.position.set(_shipPose.x, _shipPose.y, _shipPose.z);
        pMesh.rotation.set(0, _shipPose.rotY, 0);
        pMesh.scale.setScalar(_shipPose.scale);

        if (!pMesh.userData.isStoryCustomMesh) {
          setRobotVisorExpression(pMesh, _shipPose.isWalking ? 'moving' : 'riding');
          if (_shipPose.isWalking) {
            const walkMotion = animateCharacterWalk(player.character, time * 1.45, parts);
            pMesh.position.y = _shipPose.y + walkMotion.bounceY * _shipPose.scale;
            pMesh.rotation.x = walkMotion.bodyPitchX;
            pMesh.rotation.z = walkMotion.bodyRollZ;
          } else {
            resetCharacterWalkPosture(parts);
          }
        }
        continue;
      }

      pMesh.visible = true;
      const bossMetaAlive =
        state.story?.boss.playerId === player.id ? state.story.boss : undefined;
      syncStoryEnemyOverlay(
        pMesh,
        state.story?.enemies[player.id],
        bossMetaAlive,
        player.isAlive,
        time,
        player.isMoving,
        deltaTime
      );

      if (isRespawnStretch) {
        const stretchP = Math.min(1, (respElapsed - 0.25) / Math.max(0.05, respAnimDur - 0.25));
        const decay = Math.pow(1 - stretchP, 2.5);
        const scaleY = 1.0 + 1.95 * decay;
        const scaleXZ = 1.0 / Math.sqrt(scaleY);
        pMesh.scale.set(scaleXZ, scaleY, scaleXZ);
      } else if (!player.umbraWarp && !pMesh.userData.isStoryThemeBot && !pMesh.userData.isStoryBossMesh) {
        pMesh.scale.set(1, 1, 1);
      }

      if (isSpawnImmortalVisible) {
        const triggerBurst = !this.respawnBurstTriggered.has(player.id);
        if (triggerBurst) {
          this.respawnBurstTriggered.add(player.id);
        }
        particles.emitRespawnAura(player.id, player.x, player.y, player.character, deltaTime, triggerBurst);
      } else {
        this.respawnBurstTriggered.delete(player.id);
        particles.clearRespawnAura(player.id);
      }

      if (!pMesh.userData.isStoryCustomMesh) {
        let threatCache = pMesh.userData.exprThreatCache as ExpressionThreatCache | undefined;
        if (!threatCache) {
          threatCache = { nextCheckTime: -1, bombCount: -1, flameCount: -1, inDanger: false };
          pMesh.userData.exprThreatCache = threatCache;
        }
        const currentExpr = determinePlayerExpression(player, state, time, threatCache);
        setRobotVisorExpression(pMesh, currentExpr);
      }

      if (player.curseEffect && player.curseEffect !== 'none') {
        pMesh.userData.hasCurseGlow = true;
        const purpleIntensity = (Math.sin(time * 4) * 0.5 + 0.5) * 0.75;
        const meshList: THREE.Mesh[] = pMesh.userData.cachedMeshList;
        if (meshList) {
          for (let mi = 0; mi < meshList.length; mi++) {
            const mesh = meshList[mi];
            const mat = mesh.material as any;
            if (!mat || mesh.userData?.isOutline || mat.userData?.isSharedCache) continue;
            if (mat.emissive) {
              if (mat.userData.origEmissive === undefined) {
                mat.userData.origEmissive = mat.emissive.getHex();
              }
              mat.userData.curseApplied = true;
              mat.emissive.setHex(0xa855f7);
              mat.emissiveIntensity = purpleIntensity;
            }
          }
        }
      } else if (pMesh.userData.hasCurseGlow) {
        pMesh.userData.hasCurseGlow = false;
        const meshList: THREE.Mesh[] = pMesh.userData.cachedMeshList;
        if (meshList) {
          for (let mi = 0; mi < meshList.length; mi++) {
            const mesh = meshList[mi];
            const mat = mesh.material as any;
            if (!mat || mesh.userData?.isOutline || mat.userData?.isSharedCache) continue;
            if (mat.userData?.curseApplied && mat.userData.origEmissive !== undefined) {
              mat.emissive.setHex(mat.userData.origEmissive);
              mat.emissiveIntensity = 1.0;
              mat.userData.curseApplied = false;
            }
          }
        }
      }

      const wantGhostPulse = Boolean(
        player.isInvulnerable || isSpawnImmortalVisible || player.curseEffect === 'blinking_invisible'
      );
      if (wantGhostPulse) {
        const enteringGhost = !pMesh.userData.wasGhostPulsing;
        pMesh.userData.wasGhostPulsing = true;
        if (enteringGhost) {
          const outlineMeshes: THREE.Mesh[] | undefined = pMesh.userData.outlineOrSharedMeshes;
          if (outlineMeshes) {
            for (let oi = 0; oi < outlineMeshes.length; oi++) {
              outlineMeshes[oi].visible = false;
            }
          }
        }
        const ghostAlpha = isSpawnImmortalVisible
          ? 0.25 + 0.65 * (Math.sin(time * 24) * 0.5 + 0.5)
          : player.isInvulnerable
          ? 0.46 + 0.40 * Math.sin(time * 16)
          : 0.14 + 0.70 * (Math.sin(time * 8) * 0.5 + 0.5);
        const entries: DissolveMaterialEntry[] | undefined = pMesh.userData.dissolveEntries;
        if (entries) {
          for (let ei = 0; ei < entries.length; ei++) {
            const entry = entries[ei];
            if (entry.mesh.material !== entry.transMat) {
              if (entry.isVisor) {
                const oVis = entry.opaqueMat as THREE.MeshStandardMaterial;
                const tVis = entry.transMat as THREE.MeshStandardMaterial;
                tVis.map = oVis.map;
                tVis.emissiveMap = oVis.emissiveMap;
              }
              entry.mesh.material = entry.transMat;
            }
            entry.transMat.opacity = ghostAlpha * entry.origOpacity;
          }
        }
      } else if (pMesh.userData.wasGhostPulsing) {
        pMesh.userData.wasGhostPulsing = false;
        const outlineMeshes: THREE.Mesh[] | undefined = pMesh.userData.outlineOrSharedMeshes;
        if (outlineMeshes) {
          for (let oi = 0; oi < outlineMeshes.length; oi++) {
            outlineMeshes[oi].visible = true;
          }
        }
        const entries: DissolveMaterialEntry[] | undefined = pMesh.userData.dissolveEntries;
        if (entries) {
          for (let ei = 0; ei < entries.length; ei++) {
            const entry = entries[ei];
            entry.mesh.material = entry.opaqueMat;
          }
        }
      }

      const isMounting = !!(player.mountingTimer && player.mountingTimer > 0);
      if (isMounting) {
        if (!this.mountedSmokeTriggered.has(player.id)) {
          this.mountedSmokeTriggered.add(player.id);
          particles.spawnMountSmokePoof(player.x, player.y);
        }
      } else {
        this.mountedSmokeTriggered.delete(player.id);
      }

      const targetBlockElev = player.mount === 'blue_raptor' && player.isElevatedOnBlock ? 0.92 : 0;
      const prevBlockElev = this.blockElevMap.get(player.id) ?? targetBlockElev;
      const curBlockElev = prevBlockElev + (targetBlockElev - prevBlockElev) * Math.min(1.0, deltaTime * 16);
      this.blockElevMap.set(player.id, curBlockElev);

      const jumpProgress =
        player.mount === 'blue_raptor' && player.mountJumpTimer && player.mountJumpTimer > 0
          ? Math.min(1.0, Math.max(0, 1.0 - player.mountJumpTimer / (player.mountJumpDuration || 0.46)))
          : undefined;
      const aobaAirT =
        jumpProgress === undefined || jumpProgress <= 0.24 || jumpProgress >= 0.90
          ? 0
          : Math.sin(((jumpProgress - 0.24) / 0.66) * Math.PI);
      const aobaJumpArc = aobaAirT * 1.15;
      const extraY = curBlockElev + aobaJumpArc;
      const heldLift = player.isHeldByClamp != null || player.isHeldByGlove != null ? 0.94 : 0;

      const seatCfg = player.mount ? getMountSeatConfig(player.mount) : null;
      const baseMountElev = seatCfg ? Math.max(0.18, seatCfg.pelvisWorldY - 0.29) : 0;
      let mountElev = baseMountElev + extraY + heldLift;

      const isVektorPrep = Boolean(
        player.character === 'vektor' && player.vektorPrepTimer && player.vektorPrepTimer > 0
      );
      const isHopperGroundPrep = Boolean(
        player.character === 'hopper' &&
          player.isHopping &&
          player.hopperJumpTimer !== undefined &&
          (player.hopperDuration || 2.0) - player.hopperJumpTimer <= 0.7
      );
      const isSpecialAimPrep = isVektorPrep || isHopperGroundPrep;

      let vektorPrepEnter = 0;
      let vektorPrepCharge = 0;
      if (isVektorPrep) {
        const prepDur = player.vektorPrepDuration || 2.0;
        const prepElapsed = Math.max(0, prepDur - player.vektorPrepTimer!);
        const rawT = Math.min(1.0, prepElapsed / 0.22);
        vektorPrepEnter = rawT * rawT * (3 - 2 * rawT);
        vektorPrepCharge = Math.min(1.0, prepElapsed / prepDur);
      }

      const isVektorDash = Boolean(
        player.character === 'vektor' && player.vektorDashTimer && player.vektorDashTimer > 0
      );

      if (isMounting) {
        const mountProgress = Math.min(1.0, (0.55 - player.mountingTimer!) / 0.55);
        const jumpArc = Math.sin(mountProgress * Math.PI) * 1.25;
        mountElev = baseMountElev * mountProgress + jumpArc + extraY + heldLift;
        pMesh.rotation.x = -Math.sin(mountProgress * Math.PI) * 0.45;
      } else if (player.isHopping && player.hopperJumpTimer !== undefined) {
        const hopperDur = player.hopperDuration || 2.0;
        const elapsed = hopperDur - player.hopperJumpTimer;
        if (elapsed <= 0.7) {
          const bob = Math.sin(elapsed * 24);
          const squish = Math.max(0.48, 1.0 - Math.abs(bob) * 0.50);
          mountElev -= (1 - squish) * HOPPER_SPRING_HEIGHT;
          pMesh.rotation.x = 0.08 * (1 - squish);
        } else {
          const flightDur = Math.max(0.1, hopperDur - 0.7);
          const t = Math.min(1.0, (elapsed - 0.7) / flightDur);
          const leapArc = Math.sin(t * Math.PI) * 2.8;
          mountElev += leapArc;
          pMesh.rotation.x = -Math.sin(t * Math.PI) * 0.4;
        }
      } else if (player.clampThrownFlight) {
        const t = Math.min(
          1.0,
          player.clampThrownFlight.timer / player.clampThrownFlight.duration
        );
        const arc = Math.sin(t * Math.PI) * 2.4;
        mountElev += arc;
        pMesh.rotation.x = -t * Math.PI * 2;
      } else if (player.punchedFlight) {
        const t = Math.min(1.0, player.punchedFlight.timer / player.punchedFlight.duration);
        const arc = Math.sin(t * Math.PI) * 2.8;
        mountElev += arc;
        pMesh.rotation.x = -t * Math.PI * 2.4;
        pMesh.rotation.z = Math.sin(t * Math.PI * 2) * 0.45;
      } else if (isVektorPrep && !seatCfg) {
        mountElev -= 0.16 * vektorPrepEnter;
        const chargeVib = (0.03 + vektorPrepCharge * 0.065) * vektorPrepEnter;
        pMesh.rotation.x = 0.34 * vektorPrepEnter;
        pMesh.rotation.z = Math.sin(time * 74) * chargeVib;
      } else {
        pMesh.rotation.x = 0;
        pMesh.rotation.z = 0;
      }

      let targetRot = 0;
      if (player.direction === 'down') targetRot = 0;
      else if (player.direction === 'up') targetRot = Math.PI;
      else if (player.direction === 'left') targetRot = -Math.PI / 2;
      else if (player.direction === 'right') targetRot = Math.PI / 2;
      else if (player.direction === 'down_right') targetRot = Math.PI / 4;
      else if (player.direction === 'down_left') targetRot = -Math.PI / 4;
      else if (player.direction === 'up_right') targetRot = (Math.PI * 3) / 4;
      else if (player.direction === 'up_left') targetRot = (-Math.PI * 3) / 4;

      if (isSpecialAimPrep && player.specialAimAngle !== undefined) {
        const desiredAngle = player.specialAimAngle;
        const prevAngle =
          typeof pMesh.userData.prepAimRot === 'number'
            ? (pMesh.userData.prepAimRot as number)
            : desiredAngle;
        const diff = Math.atan2(Math.sin(desiredAngle - prevAngle), Math.cos(desiredAngle - prevAngle));
        const smoothed = prevAngle + diff * (1 - Math.exp(-22 * Math.max(0.001, deltaTime)));
        pMesh.userData.prepAimRot = smoothed;
        targetRot = smoothed;
      } else {
        pMesh.userData.prepAimRot = undefined;
      }

      const needsInstantAim = Boolean(
        isSpecialAimPrep ||
          isVektorDash ||
          player.clampThrownFlight ||
          player.punchedFlight ||
          (player.punchAnimationTimer && player.punchAnimationTimer > 0) ||
          (player.clampThrowTimer && player.clampThrowTimer > 0) ||
          (player.mountAbilityAnimationTimer && player.mountAbilityAnimationTimer > 0)
      );

      let visualRot = targetRot;
      if (needsInstantAim || typeof pMesh.userData.visualRotY !== 'number') {
        visualRot = targetRot;
      } else {
        const prevVisualRot = pMesh.userData.visualRotY as number;
        const rotDiff = Math.atan2(
          Math.sin(targetRot - prevVisualRot),
          Math.cos(targetRot - prevVisualRot)
        );
        const turnLambda = player.isAi ? 15.0 : 24.0;
        visualRot =
          prevVisualRot + rotDiff * (1 - Math.exp(-turnLambda * Math.max(0.001, deltaTime)));
      }
      pMesh.userData.visualRotY = visualRot;

      const riderHoriz = seatCfg
        ? isMounting
          ? seatCfg.seatWorldZ * Math.min(1.0, (0.55 - player.mountingTimer!) / 0.55)
          : seatCfg.seatWorldZ
        : 0;

      // Vektor Super-Speed horizontal tremor vibration during charge & dash arrival
      let speedTremorX = 0;
      let speedTremorZ = 0;
      if (isVektorPrep) {
        const amp = (0.042 + vektorPrepCharge * 0.088) * (0.35 + 0.65 * vektorPrepEnter);
        const jitter = Math.sin(time * 92) * amp + Math.cos(time * 143) * amp * 0.45;
        speedTremorX = Math.cos(visualRot) * jitter;
        speedTremorZ = -Math.sin(visualRot) * jitter;
      } else if (isVektorDash) {
        const dashDecay = Math.min(1, (player.vektorDashTimer || 0) / 0.35);
        const amp = 0.11 * dashDecay;
        const jitter = Math.sin(time * 102) * amp;
        speedTremorX = Math.cos(visualRot) * jitter;
        speedTremorZ = -Math.sin(visualRot) * jitter;
      }

      pMesh.position.set(
        player.x + Math.sin(visualRot) * riderHoriz + speedTremorX,
        mountElev,
        player.y + Math.cos(visualRot) * riderHoriz + speedTremorZ
      );
      if (pMesh.userData.isStoryBossMesh && bossMetaAlive) {
        const adx = bossMetaAlive.attackDirX;
        const ady = bossMetaAlive.attackDirY;
        const desiredBossYaw = Math.atan2(adx, ady);
        if (typeof pMesh.userData.bossYaw !== 'number' || bossMetaAlive.attackKind === 'spectral_blink_reap') {
          pMesh.userData.bossYaw = desiredBossYaw;
        } else {
          const prevYaw = pMesh.userData.bossYaw as number;
          const diff = Math.atan2(Math.sin(desiredBossYaw - prevYaw), Math.cos(desiredBossYaw - prevYaw));
          const turnRate = bossMetaAlive.attackState === 'windup' ? 18 : 11;
          pMesh.userData.bossYaw = prevYaw + diff * (1 - Math.exp(-turnRate * Math.max(0.001, deltaTime)));
        }
        pMesh.rotation.y = pMesh.userData.bossYaw as number;
      } else {
        pMesh.rotation.y = visualRot;
      }

      if (player.heartEffectTimer > 0) {
        if (heartOutline) {
          heartOutline.visible = Math.floor(time * 14) % 2 === 0;
        }
        if (floating2DHeart) {
          floating2DHeart.visible = true;
          const rise = (3.0 - player.heartEffectTimer) * 0.45;
          floating2DHeart.position.set(0, 1.32 + rise, 0);
          const pulse = 0.9 + Math.sin(time * 12) * 0.15;
          floating2DHeart.scale.set(pulse, pulse, 1);
        }
      } else {
        if (heartOutline) heartOutline.visible = false;
        if (floating2DHeart) floating2DHeart.visible = false;
      }

      if (player.stunTimer > 0) {
        if (stunStars) {
          stunStars.visible = true;
          stunStars.rotation.y = time * 8;
        }
      } else if (stunStars) {
        stunStars.visible = false;
      }

      if (aegisShield) {
        aegisShield.visible = !!player.isShieldedByAegis;
        if (player.isShieldedByAegis) {
          const mountMul = player.mount ? 1.22 : 1.0;
          const isBurstTelegraph = player.specialActiveTimer > 0 && player.specialActiveTimer < 0.65;
          const telegraphT = isBurstTelegraph ? 1.0 - player.specialActiveTimer / 0.65 : 0;
          const sPulse = isBurstTelegraph
            ? mountMul * (1.03 + telegraphT * 0.14 + Math.sin(time * 28) * 0.06)
            : mountMul * (1.0 + Math.sin(time * 5.2) * 0.035);
          aegisShield.scale.set(sPulse, sPulse, sPulse);

          const dome = parts.aegisShieldDome as THREE.Mesh | undefined;
          const aura = parts.aegisShieldAura as THREE.Mesh | undefined;

          if (dome && (dome.material as THREE.ShaderMaterial).uniforms) {
            const u = (dome.material as THREE.ShaderMaterial).uniforms;
            u.uTime.value = time;
            u.uBurst.value = telegraphT;
            u.uAlpha.value = isBurstTelegraph
              ? 0.85 + telegraphT * 0.22 + Math.sin(time * 28) * 0.08
              : 0.74 + Math.sin(time * 4.5) * 0.06;
          }
          if (aura && (aura.material as THREE.ShaderMaterial).uniforms) {
            const u = (aura.material as THREE.ShaderMaterial).uniforms;
            u.uTime.value = time;
            u.uBurst.value = telegraphT;
            u.uAlpha.value = isBurstTelegraph
              ? 0.68 + telegraphT * 0.25
              : 0.52 + Math.sin(time * 4.5) * 0.06;
          }
        }
      }

      if (turboAura) {
        turboAura.visible = !!player.hasTurboSpeed;
        if (player.hasTurboSpeed) {
          turboAura.rotation.z = time * 8;
          const tScale = 0.9 + Math.sin(time * 24) * 0.16;
          turboAura.scale.set(tScale, tScale, tScale);
        }
      }

      if (novaRing) {
        novaRing.visible = !!player.novaBuffActive;
        if (player.novaBuffActive) {
          novaRing.rotation.z = time * 5;
          const nScale = 1.0 + Math.sin(time * 15) * 0.22;
          novaRing.scale.set(nScale, nScale, nScale);
        }
      }

      if (pMesh.userData.armsOffset) {
        pMesh.userData.armsOffset = false;
        if (leftArm) leftArm.position.set(-0.32, 0.56, 0);
        if (rightArm) rightArm.position.set(0.32, 0.56, 0);
      }

      const hasLegOverride = Boolean(
        player.punchedFlight ||
          (player.isHopping && player.hopperJumpTimer !== undefined) ||
          isMounting ||
          (isVektorPrep && !seatCfg) ||
          seatCfg
      );
      const hasClampArmOverride = Boolean(
        player.character === 'clamp' &&
          ((player.clampThrowTimer && player.clampThrowTimer > 0) ||
            (player.clampGrabTimer && player.clampGrabTimer > 0) ||
            player.clampHeldTarget)
      );
      const hasArmOverride = Boolean(
        player.punchedFlight ||
          (player.punchAnimationTimer && player.punchAnimationTimer > 0) ||
          player.heldBomb ||
          player.heldPlayerId != null ||
          (player.isHopping && player.hopperJumpTimer !== undefined) ||
          isMounting ||
          isVektorPrep ||
          hasClampArmOverride ||
          seatCfg
      );

      const animTime = time + player.id * 0.37;

      // BASTION VOLCANIC MAGMA CORE PULSING, LANDING COMPRESSION & SPECIAL FLARE
      if (player.character === 'bastion') {
        const isAirborne = Boolean(
          player.punchedFlight ||
            (player.isHopping && player.hopperJumpTimer !== undefined) ||
            isMounting ||
            player.clampThrownFlight ||
            (player.mount === 'blue_raptor' && player.mountJumpTimer && player.mountJumpTimer > 0)
        );
        if (pMesh.userData.wasAirborneForLand && !isAirborne) {
          pMesh.userData.bastionLandUntil = time + 0.28;
        }
        pMesh.userData.wasAirborneForLand = isAirborne;

        const prevSpecCd =
          typeof pMesh.userData.prevSpecialCooldown === 'number'
            ? (pMesh.userData.prevSpecialCooldown as number)
            : player.specialCooldown;
        if (player.specialCooldown > prevSpecCd + 0.5) {
          pMesh.userData.bastionSpecialSurgeUntil = time + 1.35;
        }
        pMesh.userData.prevSpecialCooldown = player.specialCooldown;

        const landRem = Math.max(0, (pMesh.userData.bastionLandUntil || 0) - time);
        const landPulse = landRem > 0 ? Math.sin((landRem / 0.28) * Math.PI) : 0;

        const specialRem = Math.max(0, (pMesh.userData.bastionSpecialSurgeUntil || 0) - time);
        const isBastionSurge =
          specialRem > 0 || player.specialPrepared || player.specialActiveTimer > 0;
        const surgeStrength = isBastionSurge
          ? Math.max(specialRem > 0 ? specialRem / 1.35 : 0.72, player.specialPrepared ? 0.65 : 0.55)
          : 0;

        const bastionMats = pMesh.userData.bastionEnergyMats as BastionEnergyMaterials | undefined;
        if (bastionMats) {
          const isCursed = Boolean(player.curseEffect && player.curseEffect !== 'none');
          const boost = surgeStrength * 1.15 + landPulse * 0.85;
          updateBastionLavaFlow(bastionMats, animTime, boost, isCursed);
        }

        if (landPulse > 0 && !isRespawnStretch && !player.umbraWarp) {
          const squashY = 1.0 - landPulse * 0.13;
          const widenXZ = 1.0 / Math.sqrt(squashY);
          pMesh.scale.set(widenXZ, squashY, widenXZ);
        }
      } else if (player.character === 'sprout') {
        const isAirborne = Boolean(
          player.punchedFlight ||
            (player.isHopping && player.hopperJumpTimer !== undefined) ||
            isMounting ||
            player.clampThrownFlight ||
            (player.mount === 'blue_raptor' && player.mountJumpTimer && player.mountJumpTimer > 0)
        );
        if (pMesh.userData.wasAirborneForLand && !isAirborne) {
          pMesh.userData.sproutLandUntil = time + 0.34;
        }
        pMesh.userData.wasAirborneForLand = isAirborne;

        const prevSpecCd =
          typeof pMesh.userData.prevSpecialCooldown === 'number'
            ? (pMesh.userData.prevSpecialCooldown as number)
            : player.specialCooldown;
        if (player.specialCooldown > prevSpecCd + 0.5) {
          pMesh.userData.sproutSpecialSurgeUntil = time + 1.1;
        }
        pMesh.userData.prevSpecialCooldown = player.specialCooldown;

        const landRem = Math.max(0, (pMesh.userData.sproutLandUntil || 0) - time);
        const landBounce = landRem > 0 ? Math.sin((landRem / 0.34) * Math.PI * 2) * (landRem / 0.34) : 0;
        const specRem = Math.max(0, (pMesh.userData.sproutSpecialSurgeUntil || 0) - time);
        const specBoost = specRem > 0 ? specRem / 1.1 : 0;

        const sproutMats = pMesh.userData.sproutEnergyMats as
          | {
              bioLimeGlow: THREE.MeshStandardMaterial;
              bioCoreGlow: THREE.MeshStandardMaterial;
              coreGlass: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (sproutMats && (!player.curseEffect || player.curseEffect === 'none')) {
          const bioWave = Math.sin(animTime * (specBoost > 0 ? 8.5 : 2.3)) * 0.5 + 0.5;
          sproutMats.bioLimeGlow.emissiveIntensity = 1.65 + bioWave * 0.28 + specBoost * 0.85;
          sproutMats.bioCoreGlow.emissiveIntensity = 1.95 + bioWave * 0.32 + specBoost * 0.95;
          sproutMats.coreGlass.emissiveIntensity = 0.35 + bioWave * 0.14 + specBoost * 0.45;
        }
        if (landBounce !== 0 && parts.sproutTop) {
          parts.sproutTop.rotation.x += landBounce * 0.18;
        }
      } else if (player.character === 'prism') {
        const prevSpecCd =
          typeof pMesh.userData.prevSpecialCooldown === 'number'
            ? (pMesh.userData.prevSpecialCooldown as number)
            : player.specialCooldown;
        if (player.specialCooldown > prevSpecCd + 0.5) {
          pMesh.userData.prismSpecialSurgeUntil = time + 1.25;
        }
        pMesh.userData.prevSpecialCooldown = player.specialCooldown;

        const specRem = Math.max(0, (pMesh.userData.prismSpecialSurgeUntil || 0) - time);
        const isPrismSurge = specRem > 0 || player.specialPrepared || player.specialActiveTimer > 0;
        const specBoost = isPrismSurge
          ? Math.max(specRem > 0 ? specRem / 1.25 : 0.75, player.specialPrepared ? 0.65 : 0.55)
          : 0;

        const prismMats = pMesh.userData.prismEnergyMats as
          | {
              cyanGlow: THREE.MeshStandardMaterial;
              cyanCrystalOuter: THREE.MeshStandardMaterial;
              cyanCrystalCore: THREE.MeshStandardMaterial;
              pinkCrystalOuter: THREE.MeshStandardMaterial;
              pinkCrystalCore: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (prismMats && (!player.curseEffect || player.curseEffect === 'none')) {
          const waveCyan = Math.sin(animTime * (isPrismSurge ? 9.5 : 2.7)) * 0.5 + 0.5;
          const wavePink = Math.sin(animTime * (isPrismSurge ? 9.5 : 2.2) + 0.9) * 0.5 + 0.5;
          prismMats.cyanGlow.emissiveIntensity = 1.75 + waveCyan * 0.30 + specBoost * 0.95;
          prismMats.cyanCrystalCore.emissiveIntensity = 1.54 + waveCyan * 0.30 + specBoost * 0.95;
          prismMats.cyanCrystalOuter.emissiveIntensity = 0.22 + waveCyan * 0.10 + specBoost * 0.42;
          prismMats.pinkCrystalCore.emissiveIntensity = 1.32 + wavePink * 0.24 + specBoost * 0.85;
          prismMats.pinkCrystalOuter.emissiveIntensity = 0.22 + wavePink * 0.10 + specBoost * 0.38;
        }
      } else if (player.character === 'fuse') {
        const prevSpecCd =
          typeof pMesh.userData.prevSpecialCooldown === 'number'
            ? (pMesh.userData.prevSpecialCooldown as number)
            : player.specialCooldown;
        if (player.specialCooldown > prevSpecCd + 0.5) {
          pMesh.userData.fuseSpecialSurgeUntil = time + 1.30;
        }
        pMesh.userData.prevSpecialCooldown = player.specialCooldown;

        const specRem = Math.max(0, (pMesh.userData.fuseSpecialSurgeUntil || 0) - time);
        const isFuseSurge = specRem > 0 || player.specialPrepared || player.specialActiveTimer > 0;
        const specBoost = isFuseSurge
          ? Math.max(specRem > 0 ? specRem / 1.30 : 0.78, player.specialPrepared ? 0.68 : 0.58)
          : 0;

        const fuseMats = pMesh.userData.fuseEnergyMats as
          | {
              luminousYellow: THREE.MeshStandardMaterial;
              luminousHot: THREE.MeshStandardMaterial;
              electricYellow: THREE.MeshStandardMaterial;
            }
          | undefined;
        if (fuseMats && (!player.curseEffect || player.curseEffect === 'none')) {
          const voltWave = Math.sin(animTime * (isFuseSurge ? 12.0 : 3.2)) * 0.5 + 0.5;
          fuseMats.luminousYellow.emissiveIntensity = 1.72 + voltWave * 0.32 + specBoost * 0.95;
          fuseMats.luminousHot.emissiveIntensity = 2.15 + voltWave * 0.42 + specBoost * 1.15;
        }
        updateFuseLightningArcs(pMesh, animTime, isFuseSurge ? 1.15 : player.isMoving ? 0.72 : 0.56);
      } else if (player.character === 'aegis') {
        const isAegisShielded = !!player.isShieldedByAegis;
        const isBurstTelegraph =
          isAegisShielded && player.specialActiveTimer > 0 && player.specialActiveTimer < 0.65;
        const telegraphBoost = isBurstTelegraph ? 1.0 - player.specialActiveTimer / 0.65 : 0;
        const aegisSurge = isAegisShielded ? 0.65 + telegraphBoost * 0.75 : 0;

        const aegisMats = pMesh.userData.aegisEnergyMats as
          | {
              cyanEmissive: THREE.MeshStandardMaterial;
              cyanHotCore: THREE.MeshStandardMaterial;
              cyanCrystalOuter: THREE.MeshStandardMaterial;
              cyanCrystalCore: THREE.MeshStandardMaterial;
              dorsalHexMat: THREE.ShaderMaterial;
            }
          | undefined;
        if (aegisMats && (!player.curseEffect || player.curseEffect === 'none')) {
          const cyanWave = Math.sin(animTime * (isAegisShielded ? 8.5 : 2.5)) * 0.5 + 0.5;
          aegisMats.cyanEmissive.emissiveIntensity = 1.68 + cyanWave * 0.28 + aegisSurge * 0.75;
          aegisMats.cyanHotCore.emissiveIntensity = 2.15 + cyanWave * 0.34 + aegisSurge * 0.90;
          aegisMats.cyanCrystalCore.emissiveIntensity = 1.72 + cyanWave * 0.30 + aegisSurge * 0.85;
          aegisMats.cyanCrystalOuter.emissiveIntensity = 0.32 + cyanWave * 0.12 + aegisSurge * 0.38;
          if (aegisMats.dorsalHexMat?.uniforms) {
            aegisMats.dorsalHexMat.uniforms.uTime.value = animTime;
            aegisMats.dorsalHexMat.uniforms.uIntensity.value =
              (isAegisShielded ? 1.35 + telegraphBoost * 0.45 : 0.96) + cyanWave * 0.12;
          }
        }
      } else if (player.character === 'hopper') {
        const isHoppingNow = Boolean(player.isHopping && player.hopperJumpTimer !== undefined);
        const hopperSurge = isHoppingNow ? 0.75 : 0;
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
        if (hopperMats && (!player.curseEffect || player.curseEffect === 'none')) {
          const pinkWave = Math.sin(animTime * (isHoppingNow ? 10.5 : 2.6)) * 0.5 + 0.5;
          hopperMats.pinkEmissive.emissiveIntensity = 1.66 + pinkWave * 0.28 + hopperSurge * 0.65;
          hopperMats.pinkHotCore.emissiveIntensity = 2.15 + pinkWave * 0.34 + hopperSurge * 0.85;
          hopperMats.pinkSpringMetallic.emissiveIntensity = 0.78 + pinkWave * 0.24 + hopperSurge * 0.95;
          hopperMats.pinkCrystalCore.emissiveIntensity = 1.82 + pinkWave * 0.30 + hopperSurge * 0.85;
          hopperMats.pinkCrystalOuter.emissiveIntensity = 0.32 + pinkWave * 0.12 + hopperSurge * 0.36;
          hopperMats.earPanelMat.emissiveIntensity = 1.44 + pinkWave * 0.22 + hopperSurge * 0.55;
          hopperMats.bootPropulsionMat.emissiveIntensity = 1.82 + pinkWave * 0.28 + hopperSurge * 1.15;
        }
      } else if (player.character === 'echo') {
        const prevSpecCd =
          typeof pMesh.userData.prevSpecialCooldown === 'number'
            ? (pMesh.userData.prevSpecialCooldown as number)
            : player.specialCooldown;
        if (player.specialCooldown > prevSpecCd + 0.5) {
          pMesh.userData.echoSpecialSurgeUntil = time + 1.45;
        }
        pMesh.userData.prevSpecialCooldown = player.specialCooldown;

        const hasActiveEchoBomb = this.echoBombOwners.has(player.id);
        const specRem = Math.max(0, (pMesh.userData.echoSpecialSurgeUntil || 0) - time);
        const isEchoBroadcast = Boolean(
          specRem > 0 || hasActiveEchoBomb || player.specialPrepared || player.echoCadenceActive
        );
        const echoSurge = isEchoBroadcast
          ? Math.max(specRem > 0 ? specRem / 1.45 : 0.72, player.specialPrepared ? 0.65 : 0.55)
          : 0;

        const echoMats = pMesh.userData.echoEnergyMats as
          | {
              cyanEmissive: THREE.MeshStandardMaterial;
              cyanHotCore: THREE.MeshStandardMaterial;
              cyanCrystalCore: THREE.MeshStandardMaterial;
              cyanCrystalOuter: THREE.MeshStandardMaterial;
              dishRimMat: THREE.MeshStandardMaterial;
              dishBeaconMat: THREE.MeshStandardMaterial;
              cableMat: THREE.MeshStandardMaterial;
              waveEmblemMat: THREE.MeshStandardMaterial;
              sonarRingMat: THREE.MeshBasicMaterial;
            }
          | undefined;
        if (echoMats && (!player.curseEffect || player.curseEffect === 'none')) {
          const cyanWave = Math.sin(animTime * (isEchoBroadcast ? 10.5 : 2.8)) * 0.5 + 0.5;
          echoMats.cyanEmissive.emissiveIntensity = 1.72 + cyanWave * 0.28 + echoSurge * 0.85;
          echoMats.cyanHotCore.emissiveIntensity = 2.24 + cyanWave * 0.36 + echoSurge * 1.05;
          echoMats.cyanCrystalCore.emissiveIntensity = 1.56 + cyanWave * 0.28 + echoSurge * 0.90;
          echoMats.cyanCrystalOuter.emissiveIntensity = 0.30 + cyanWave * 0.12 + echoSurge * 0.38;
          echoMats.dishRimMat.emissiveIntensity = 1.84 + cyanWave * 0.32 + echoSurge * 1.10;
          echoMats.dishBeaconMat.emissiveIntensity = 2.30 + cyanWave * 0.42 + echoSurge * 1.30;
          echoMats.cableMat.emissiveIntensity = 1.62 + cyanWave * 0.28 + echoSurge * 0.85;
          echoMats.waveEmblemMat.emissiveIntensity = 1.86 + cyanWave * 0.34 + echoSurge * 0.95;

          const sonarGroup = parts.echoSonarWaveGroup as THREE.Object3D | undefined;
          if (sonarGroup) {
            sonarGroup.visible = isEchoBroadcast;
            if (isEchoBroadcast) {
              const pulsePhase = (animTime * 1.9) % 1.0;
              const ringScale = 0.72 + pulsePhase * 1.55;
              const fade = Math.sin(pulsePhase * Math.PI);
              echoMats.sonarRingMat.opacity = fade * 0.68;
              if (parts.echoSonarGroundRing) {
                parts.echoSonarGroundRing.scale.set(ringScale, ringScale, 1);
              }
              if (parts.echoSonarChestWave) {
                const chestScale = 0.65 + pulsePhase * 1.35;
                parts.echoSonarChestWave.scale.set(chestScale, chestScale, chestScale);
              }
            } else {
              echoMats.sonarRingMat.opacity = 0;
            }
          }
        }
      } else if (player.character === 'nova') {
        const prevSpecCd =
          typeof pMesh.userData.prevSpecialCooldown === 'number'
            ? (pMesh.userData.prevSpecialCooldown as number)
            : player.specialCooldown;
        if (player.specialCooldown > prevSpecCd + 0.5) {
          pMesh.userData.novaSalvoStart = time;
          pMesh.userData.novaSalvoUntil = time + 1.95;
        }
        pMesh.userData.prevSpecialCooldown = player.specialCooldown;

        const novaRig = pMesh.userData.novaRig as NovaRigRefs | undefined;
        const novaMats = pMesh.userData.novaEnergyMats as NovaEnergyMaterials | undefined;
        const salvoUntil = (pMesh.userData.novaSalvoUntil as number | undefined) ?? -1;
        const salvoStart = (pMesh.userData.novaSalvoStart as number | undefined) ?? time;

        const hasActiveSolarStrike = this.novaStrikeOwners.has(player.id);

        if (salvoUntil > time && novaRig) {
          const salvoProgress = Math.min(1, Math.max(0, (time - salvoStart) / 1.95));
          pMesh.userData.novaSalvoActiveNow = true;
          applyNovaSalvoAnimation(
            novaRig,
            !player.curseEffect || player.curseEffect === 'none' ? novaMats : undefined,
            salvoProgress,
            animTime,
            1.0
          );
        } else {
          if (pMesh.userData.novaSalvoActiveNow && novaRig) {
            pMesh.userData.novaSalvoActiveNow = false;
            applyNovaSalvoAnimation(novaRig, undefined, 0, animTime, 0);
          }
          if (novaMats && (!player.curseEffect || player.curseEffect === 'none')) {
            const isSolarSurge = Boolean(
              hasActiveSolarStrike || player.novaBuffActive || player.specialPrepared
            );
            const solarWave = Math.sin(animTime * (isSolarSurge ? 10.5 : 2.8)) * 0.5 + 0.5;
            const boost = isSolarSurge ? 0.85 : player.isMoving ? 0.24 : 0;
            novaMats.solarEmissive.emissiveIntensity = 2.05 + solarWave * 0.30 + boost;
            novaMats.solarHotCore.emissiveIntensity = 2.55 + solarWave * 0.38 + boost * 1.05;
            novaMats.solarGlassOuter.emissiveIntensity = 0.45 + solarWave * 0.14 + boost * 0.38;
            novaMats.launcherIndicatorMat.emissiveIntensity =
              1.85 + solarWave * 0.30 + boost * 0.95;
          }
        }
      }

      // 1. DEDICATED CHARACTER / STORY BOT WALK & IDLE GAIT (unmounted)
      const animCharId: CharacterId = pMesh.userData.isStoryCustomMesh ? 'vektor' : player.character;
      if (pMesh.userData.isStoryBossMesh) {
        pMesh.position.y = mountElev;
        pMesh.rotation.x = 0;
        pMesh.rotation.z = 0;
      } else if (pMesh.userData.isStoryThemeBot && !player.mount && !player.punchedFlight) {
        const enemyMeta = state.story?.enemies[player.id];
        animateStoryThemeBot(
          pMesh,
          animTime,
          player.isMoving,
          Boolean(enemyMeta && enemyMeta.hitFlashTimer > 0)
        );
        pMesh.position.y = mountElev;
        pMesh.rotation.x = 0;
        pMesh.rotation.z = 0;
      } else if (
        !player.mount &&
        !player.punchedFlight &&
        !(player.isHopping && player.hopperJumpTimer !== undefined) &&
        !isMounting &&
        !isVektorPrep
      ) {
        if (player.isMoving) {
          const walkMotion = animateCharacterWalk(animCharId, animTime, parts, {
            overrideArms: hasArmOverride,
            overrideLegs: hasLegOverride,
            overrideClamp: Boolean(hasClampArmOverride),
          });
          pMesh.position.y = mountElev + walkMotion.bounceY;
          pMesh.rotation.x = walkMotion.bodyPitchX;
          pMesh.rotation.z = walkMotion.bodyRollZ;
        } else {
          if (leftLeg) {
            applyHopperSpringLeg(leftLeg, 1);
            leftLeg.rotation.set(0, 0, 0);
          }
          if (rightLeg) {
            applyHopperSpringLeg(rightLeg, 1);
            rightLeg.rotation.set(0, 0, 0);
          }
          const idleMotion = animateCharacterIdleQuirks(animCharId, animTime, parts, {
            overrideArms: hasArmOverride,
            overrideLegs: hasLegOverride,
          });
          pMesh.position.y = mountElev + idleMotion.offsetY;
          pMesh.rotation.x = idleMotion.bodyPitchX;
          pMesh.rotation.z = idleMotion.bodyRollZ;
        }
      } else {
        // Ensure torso/head/accessories reset cleanly when mounted or in special flight/hop/prep overrides
        resetCharacterWalkPosture(parts, {
          keepHead: false,
          keepArms: hasArmOverride,
          keepLegs: hasLegOverride,
          keepClamp: player.character === 'clamp',
        });

        // 1B. LEG & POSTURE OVERRIDES (punched flight, hopper special, mounting, vektor prep, mounted seat)
        if (player.punchedFlight) {
          if (leftLeg) {
            leftLeg.scale.set(1, 1, 1);
            leftLeg.rotation.set(0.65, 0, -0.35);
          }
          if (rightLeg) {
            rightLeg.scale.set(1, 1, 1);
            rightLeg.rotation.set(0.65, 0, 0.35);
          }
        } else if (player.isHopping && player.hopperJumpTimer !== undefined) {
          const hopperDur = player.hopperDuration || 2.0;
          const elapsed = hopperDur - player.hopperJumpTimer;
          if (elapsed <= 0.7) {
            const bob = Math.sin(elapsed * 24);
            const squish = Math.max(0.48, 1.0 - Math.abs(bob) * 0.50);
            if (leftLeg) {
              applyHopperSpringLeg(leftLeg, squish);
              leftLeg.rotation.set(0, 0, 0);
            }
            if (rightLeg) {
              applyHopperSpringLeg(rightLeg, squish);
              rightLeg.rotation.set(0, 0, 0);
            }
            if (parts.leftEar) parts.leftEar.rotation.set(-0.26, 0.10, 0.42);
            if (parts.rightEar) parts.rightEar.rotation.set(-0.26, -0.10, -0.42);
          } else {
            const flightDur = Math.max(0.1, hopperDur - 0.7);
            const t = Math.min(1.0, (elapsed - 0.7) / flightDur);
            const stretch = 1.0 + Math.sin(t * Math.PI) * 0.44;
            if (leftLeg) {
              applyHopperSpringLeg(leftLeg, stretch);
              leftLeg.rotation.set(0.32, 0, -0.10);
            }
            if (rightLeg) {
              applyHopperSpringLeg(rightLeg, stretch);
              rightLeg.rotation.set(0.32, 0, 0.10);
            }
            if (parts.leftEar) parts.leftEar.rotation.set(-0.48, 0.10, 0.28);
            if (parts.rightEar) parts.rightEar.rotation.set(-0.48, -0.10, -0.28);
          }
        } else if (isMounting) {
          if (leftLeg) {
            leftLeg.scale.set(1, 1, 1);
            leftLeg.rotation.set(0.45, 0, -0.15);
          }
          if (rightLeg) {
            rightLeg.scale.set(1, 1, 1);
            rightLeg.rotation.set(0.45, 0, 0.15);
          }
        } else if (isVektorPrep && !seatCfg) {
          const coilExtra = vektorPrepCharge > 0.75 ? ((vektorPrepCharge - 0.75) / 0.25) * 0.12 : 0;
          if (parts.torso) {
            parts.torso.rotation.x = (0.28 + coilExtra) * vektorPrepEnter;
          }
          if (head) {
            head.rotation.x = -(0.46 + coilExtra * 0.5) * vektorPrepEnter;
          }
          if (leftLeg) {
            leftLeg.scale.set(1, 1, 1);
            leftLeg.rotation.set(-0.78 * vektorPrepEnter, 0, -0.06 * vektorPrepEnter);
          }
          if (rightLeg) {
            rightLeg.scale.set(1, 1, 1);
            rightLeg.rotation.set(0.88 * vektorPrepEnter, 0, 0.06 * vektorPrepEnter);
          }
        } else if (seatCfg) {
          if (leftLeg) {
            leftLeg.scale.set(1, 1, 1);
            leftLeg.rotation.set(-seatCfg.legPitch, 0, -seatCfg.legSplay);
          }
          if (rightLeg) {
            rightLeg.scale.set(1, 1, 1);
            rightLeg.rotation.set(-seatCfg.legPitch, 0, seatCfg.legSplay);
          }
          if (isVektorPrep) {
            if (parts.torso) parts.torso.rotation.x = 0.26 * vektorPrepEnter;
            if (head) head.rotation.x = -0.22 * vektorPrepEnter;
          }
        }
      }

      // 2. ARM OVERRIDES (dedicated walk/idle already handles unobstructed arms)
      if (player.punchedFlight) {
        if (leftArm) leftArm.rotation.set(-1.85, 0, -0.4);
        if (rightArm) rightArm.rotation.set(-1.85, 0, 0.4);
      } else if (player.punchAnimationTimer && player.punchAnimationTimer > 0) {
        const pProgress = 1.0 - player.punchAnimationTimer / 0.35;
        const punchThrust = Math.sin(pProgress * Math.PI);
        if (rightArm) {
          pMesh.userData.armsOffset = true;
          rightArm.position.set(0.24, 0.56, punchThrust * 0.48);
          rightArm.rotation.set(-Math.PI * 0.5 - punchThrust * 0.15, 0, 0.1);
        }
        if (leftArm) {
          leftArm.rotation.set(0.35, 0, -0.3);
        }
        pMesh.rotation.y = targetRot + punchThrust * 0.28;
      } else if (player.heldBomb || player.heldPlayerId != null) {
        pMesh.userData.armsOffset = true;
        if (leftArm) {
          leftArm.position.set(-0.24, 0.66, 0.04);
          leftArm.rotation.set(-Math.PI * 0.9, 0.16, -0.24);
        }
        if (rightArm) {
          rightArm.position.set(0.24, 0.66, 0.04);
          rightArm.rotation.set(-Math.PI * 0.9, -0.16, 0.24);
        }
      } else if (player.isHopping && player.hopperJumpTimer !== undefined) {
        const elapsed = (player.hopperDuration || 2.0) - player.hopperJumpTimer;
        if (elapsed <= 0.7) {
          if (leftArm) leftArm.rotation.set(0.35, 0, -0.2);
          if (rightArm) rightArm.rotation.set(0.35, 0, 0.2);
        } else {
          if (leftArm) leftArm.rotation.set(-1.2, 0, -0.2);
          if (rightArm) rightArm.rotation.set(-1.2, 0, 0.2);
        }
      } else if (isMounting) {
        if (leftArm) leftArm.rotation.set(-0.75, 0, -0.2);
        if (rightArm) rightArm.rotation.set(-0.75, 0, 0.2);
      } else if (isVektorPrep) {
        if (seatCfg) {
          if (leftArm) leftArm.rotation.set(0.65 * vektorPrepEnter, 0, -0.18);
          if (rightArm) rightArm.rotation.set(0.65 * vektorPrepEnter, 0, 0.18);
        } else {
          if (leftArm) leftArm.rotation.set(0.95 * vektorPrepEnter, 0, -0.22 * vektorPrepEnter);
          if (rightArm) rightArm.rotation.set(-0.75 * vektorPrepEnter, 0, 0.18 * vektorPrepEnter);
        }
      } else if (hasClampArmOverride) {
        if (player.clampThrowTimer && player.clampThrowTimer > 0) {
          const tProg = 1.0 - Math.min(1.0, player.clampThrowTimer / 0.42);
          const lunge = Math.sin(tProg * Math.PI);
          if (rightArm) rightArm.rotation.set(-0.95 - lunge * 0.55, 0, 0.28);
          if (leftArm) leftArm.rotation.set(0.35 * lunge, 0, -0.22);
        } else {
          if (rightArm) rightArm.rotation.set(-0.75, 0, 0.22);
          if (leftArm) leftArm.rotation.set(-0.42, 0, -0.18);
        }
      } else if (seatCfg) {
        if (leftArm) leftArm.rotation.set(-0.6, 0, 0.16);
        if (rightArm) rightArm.rotation.set(-0.6, 0, -0.16);
      }

      // 3. CLAMP OVERHEAD HYDRAULIC CRANE & 2-JAW PINCER CLAW
      if (player.character === 'clamp') {
        const rig = pMesh.userData.clampRig as ClampRigRefs | undefined;
        let craneRotX = 0;
        let craneRotY = 0;
        let segBRotX = 0;
        let clawRotX = 0.04;
        let jawOpenAngle = 0.06 + (Math.sin(time * 2.8) * 0.5 + 0.5) * 0.08;
        let powerBoost = 0;

        if (player.clampThrowTimer && player.clampThrowTimer > 0) {
          const tProg = 1.0 - Math.min(1.0, player.clampThrowTimer / 0.42);
          powerBoost = 1.05;
          if (tProg < 0.28) {
            const wind = tProg / 0.28;
            craneRotX = 0.54 - wind * 0.78; // wind back to -0.24
            craneRotY = -0.04 * (1 - wind);
            segBRotX = -0.24 * wind;
            clawRotX = -0.32;
            jawOpenAngle = -0.14; // keep jaws tightly clamped during wind-up
          } else if (tProg < 0.62) {
            const whip = (tProg - 0.28) / 0.34;
            craneRotX = -0.24 + whip * 1.06; // whip-slam forward to +0.82 clear of head
            craneRotY = -0.05 * whip;
            segBRotX = -0.24 + whip * 0.40;
            clawRotX = -0.32 - whip * 0.36;
            jawOpenAngle = -0.14 + whip * 0.58; // snap wide open to hurl
          } else {
            const rec = (tProg - 0.62) / 0.38;
            craneRotX = 0.82 * (1 - rec); // smooth return to rest
            craneRotY = -0.05 * (1 - rec);
            segBRotX = 0.16 * (1 - rec);
            clawRotX = -0.68 * (1 - rec) + 0.04;
            jawOpenAngle = 0.44 - rec * 0.36;
          }
        } else if (player.clampGrabTimer && player.clampGrabTimer > 0) {
          const gProg = 1.0 - Math.min(1.0, player.clampGrabTimer / 0.32);
          powerBoost = 0.92;
          const strike = Math.sin(Math.min(1, gProg * 1.45) * Math.PI * 0.5);
          const overshoot = Math.sin(gProg * Math.PI) * 0.12;
          craneRotX = strike * 0.54 + overshoot;
          craneRotY = -0.04 * strike;
          segBRotX = strike * 0.16;
          clawRotX = 0.04 - strike * 0.52;
          jawOpenAngle = gProg < 0.48 ? 0.40 : 0.40 - ((gProg - 0.48) / 0.52) * 0.54;
        } else if (player.clampHeldTarget) {
          powerBoost = 0.75;
          craneRotX = 0.54 + Math.sin(time * 6.0) * 0.022;
          craneRotY = -0.04;
          segBRotX = 0.16;
          clawRotX = -0.48;
          jawOpenAngle = -0.14;
        } else {
          craneRotX = Math.sin(time * (player.isMoving ? 10 : 2.6)) * 0.045;
          craneRotY = Math.sin(time * 2.1) * 0.025;
          segBRotX = Math.sin(time * 2.2) * 0.035;
          clawRotX = 0.04 - segBRotX * 0.7;
        }

        if (rig) {
          rig.cranePivot.rotation.set(craneRotX, craneRotY, 0);
          rig.segB.rotation.set(segBRotX, 0, 0);
          updateClampCranePistons(rig, segBRotX);
          rig.clawHead.rotation.set(clawRotX, -0.06, 0.04);
          rig.leftJaw.rotation.set(0, 0, -jawOpenAngle);
          rig.rightJaw.rotation.set(0, 0, jawOpenAngle);
        } else {
          if (clampCrane) clampCrane.rotation.set(craneRotX, craneRotY, 0);
          if (clampClaw) clampClaw.rotation.set(clawRotX, -0.06, 0.04);
        }

        const clampMats = pMesh.userData.clampEnergyMats as ClampEnergyMaterials | undefined;
        if (clampMats) {
          const wave = Math.sin(time * (powerBoost > 0 ? 11.0 : 2.8)) * 0.5 + 0.5;
          clampMats.cyanEmissive.emissiveIntensity = 1.78 + wave * 0.26 + powerBoost;
          clampMats.cyanHotCore.emissiveIntensity = 2.30 + wave * 0.34 + powerBoost * 1.1;
          clampMats.cyanGlassOuter.emissiveIntensity = 0.32 + wave * 0.12 + powerBoost * 0.35;
        }
      }

      // 4. MOUNT MESH POSITION & DEDICATED ABILITY ANIMATION
      if (mMesh) {
        mMesh.visible = player.isAlive;
        mMesh.position.set(player.x, extraY + heldLift, player.y);
        mMesh.rotation.y = visualRot;

        if (isMounting) {
          const mountProgress = Math.min(1.0, (0.55 - player.mountingTimer!) / 0.55);
          const popScale = Math.min(1.0, 0.2 + mountProgress * 1.8);
          mMesh.scale.setScalar(1.06 * popScale);
        } else {
          mMesh.scale.setScalar(1.06);
        }

        if (player.mount) {
          const animTimer = player.mountAbilityAnimationTimer ?? 0;
          const attackActive = animTimer > 0;
          const animDur =
            player.mountAbilityAnimDuration ||
            (player.mount === 'green_turtle'
              ? 0.85
              : player.mount === 'red_flyer'
              ? 0.95
              : player.mount === 'golden_lion'
              ? 0.85
              : player.mount === 'frost_dragon'
              ? 0.90
              : player.mount === 'pink_digger'
              ? 0.68
              : player.mount === 'shadow_panther'
              ? 1.5
              : 0.75);
          const attackProgress = attackActive
            ? Math.min(1, Math.max(0, 1 - animTimer / Math.max(0.01, animDur)))
            : undefined;
          const attackWindup = Boolean(player.pendingMountAttack);
          const windupRatio = player.pendingMountAttack
            ? Math.min(0.85, Math.max(0.15, player.pendingMountAttack.duration / Math.max(0.01, animDur)))
            : player.mount === 'green_turtle'
            ? 0.42 / 0.85
            : player.mount === 'red_flyer'
            ? 0.42 / 0.95
            : player.mount === 'golden_lion'
            ? 0.30 / 0.85
            : player.mount === 'frost_dragon'
            ? 0.35 / 0.90
            : player.mount === 'pink_digger'
            ? 0.28 / 0.68
            : 0.4;
          const mountMotion = animateMountMesh(
            mMesh,
            player.mount,
            player.isMoving,
            time + player.id * 0.31,
            {
              inGame: true,
              attackActive,
              attackProgress,
              attackWindup,
              windupRatio,
              jumpProgress,
            }
          );
          if (!isMounting && !player.punchedFlight && !player.clampThrownFlight) {
            mMesh.position.y = extraY + heldLift + mountMotion.bounceY;
            pMesh.position.y = mountElev + mountMotion.bounceY;
            pMesh.rotation.x = mountMotion.riderPitchX;
            pMesh.rotation.z = mountMotion.riderRollZ;
          }
        }
      }

      // 5. UMBRA BLACK HOLE SUCK -> EMERGE -> FADE PORTAL ANIMATION
      if (player.umbraWarp) {
        const warp = player.umbraWarp;
        if (warp.phase === 'suck') {
          const suckP = Math.min(1.0, warp.timer / Math.max(0.01, warp.duration));
          const warpScale = Math.max(0.02, 1.0 - suckP * Math.sqrt(suckP) * 0.98);
          const spin = suckP * Math.PI * 5.5;
          const lift = Math.sin(suckP * Math.PI * 0.5) * 0.42;
          pMesh.userData.needsLivingPoseReset = true;
          pMesh.scale.setScalar(warpScale);
          pMesh.rotation.y = targetRot + spin;
          pMesh.position.y += lift;
          if (mMesh) {
            mMesh.scale.setScalar(1.06 * warpScale);
            mMesh.rotation.y = targetRot + spin;
            mMesh.position.y += lift;
          }
        } else if (warp.phase === 'emerge') {
          pMesh.visible = false;
          if (mMesh) mMesh.visible = false;
        } else if (warp.phase === 'fade') {
          const fadeP = Math.min(1.0, warp.timer / Math.max(0.01, warp.duration));
          const emergeScale = 0.35 + Math.sin(fadeP * Math.PI * 0.5) * 0.65;
          pMesh.scale.setScalar(emergeScale);
          if (mMesh) mMesh.scale.setScalar(1.06 * emergeScale);
        }
      }

      // 6. BOREALIS ICE CRYSTAL ENCASEMENT (WITH MELT ON EXPIRY)
      let iceMesh = this.iceMeshes.get(player.id);
      if (player.frozenTimer && player.frozenTimer > 0) {
        if (!iceMesh) {
          iceMesh = this.iceMeshPool.pop() || createIceEncaseMesh();
          this.playersGroup.add(iceMesh);
          this.iceMeshes.set(player.id, iceMesh);
        }
        iceMesh.visible = true;
        iceMesh.position.set(player.x, extraY + heldLift, player.y);
        const baseIceScale = player.mount ? 1.28 : 1.0;
        const meltRatio = player.frozenTimer < 0.85 ? Math.max(0.05, player.frozenTimer / 0.85) : 1.0;
        iceMesh.scale.set(
          baseIceScale * (0.65 + 0.35 * meltRatio),
          baseIceScale * meltRatio,
          baseIceScale * (0.65 + 0.35 * meltRatio)
        );
        const iceMat = iceMesh.userData.iceMat as
          | THREE.MeshStandardMaterial
          | THREE.MeshPhysicalMaterial
          | undefined;
        if (iceMat) {
          iceMat.opacity = 0.62 * meltRatio;
        }
      } else if (iceMesh) {
        iceMesh.visible = false;
        this.playersGroup.remove(iceMesh);
        this.iceMeshes.delete(player.id);
        if (this.iceMeshPool.length < 8) {
          this.iceMeshPool.push(iceMesh);
        } else {
          disposeObjectSafely(iceMesh);
        }
      }

      // 7. AOBA BIOLOGICAL SHIELD EFFECT & VEKTOR SUPER-SPEED AFTERIMAGE SHADOWS
      const hiddenShield = this.spawnShieldMeshes.get(player.id);
      if (hiddenShield) hiddenShield.visible = false;

      const bioEntry = this.aobaBioShields.get(player.id);
      if (bioEntry) {
        if (time < bioEntry.until) {
          const duration = Math.max(0.01, bioEntry.until - bioEntry.startTime);
          const prog = THREE.MathUtils.clamp((time - bioEntry.startTime) / duration, 0, 1);
          const popScale = Math.min(1.0, prog / 0.14);
          const fade = prog < 0.65 ? 1.0 : Math.max(0, 1.0 - (prog - 0.65) / 0.35);
          const pulse = 1.0 + Math.sin(time * 22) * 0.04;
          bioEntry.group.visible = true;
          bioEntry.group.position.set(player.x, 0.54 + extraY + heldLift, player.y);
          bioEntry.group.scale.setScalar((0.72 + 0.34 * popScale) * pulse);
          bioEntry.wire.rotation.y = time * 2.4;
          bioEntry.wire.rotation.x = Math.sin(time * 1.6) * 0.25;
          bioEntry.ring.scale.setScalar(0.85 + prog * 0.55);
          bioEntry.domeMat.opacity = 0.34 * fade;
          bioEntry.wireMat.opacity = 0.72 * fade;
          bioEntry.ringMat.opacity = 0.76 * fade * (1 - prog * 0.35);
        } else {
          bioEntry.group.visible = false;
        }
      }

      if (isVektorPrep || isVektorDash) {
        const shadows = this.getOrCreateVektorAfterimages(player.id);
        const perpX = Math.cos(targetRot);
        const perpZ = -Math.sin(targetRot);
        const fwdX = Math.sin(targetRot);
        const fwdZ = Math.cos(targetRot);

        if (isVektorPrep) {
          for (let si = 0; si < shadows.length; si++) {
            const ghost = shadows[si];
            const phase = time * 68 + si * 1.65;
            const sideSign = si % 2 === 0 ? 1 : -1;
            const spread = (0.11 + vektorPrepCharge * 0.17) * (1 + si * 0.35);
            const vibOffset = Math.sin(phase) * spread * sideSign;
            const backOffset = (0.08 + si * 0.12) * (0.4 + 0.6 * vektorPrepCharge);

            ghost.group.visible = true;
            ghost.group.position.set(
              player.x + perpX * vibOffset - fwdX * backOffset,
              mountElev,
              player.y + perpZ * vibOffset - fwdZ * backOffset
            );
            ghost.group.rotation.set(0.34 * vektorPrepEnter, targetRot, Math.sin(phase) * 0.08);
            ghost.mat.opacity = (0.42 - si * 0.075) * (0.45 + 0.55 * vektorPrepEnter);

            if (ghost.torso) ghost.torso.rotation.x = 0.28 * vektorPrepEnter;
            if (ghost.head) ghost.head.rotation.x = -0.46 * vektorPrepEnter;
            if (ghost.leftArm) ghost.leftArm.rotation.set(0.95 * vektorPrepEnter, 0, -0.22 * vektorPrepEnter);
            if (ghost.rightArm) ghost.rightArm.rotation.set(-0.75 * vektorPrepEnter, 0, 0.18 * vektorPrepEnter);
            if (ghost.leftLeg) ghost.leftLeg.rotation.set(-0.78 * vektorPrepEnter, 0, 0);
            if (ghost.rightLeg) ghost.rightLeg.rotation.set(0.88 * vektorPrepEnter, 0, 0);
          }
        } else {
          const dashDecay = Math.min(1, (player.vektorDashTimer || 0) / 0.35);
          const startX = player.vektorDashStartX ?? player.x - fwdX * 4.0;
          const startY = player.vektorDashStartY ?? player.y - fwdZ * 4.0;
          for (let si = 0; si < shadows.length; si++) {
            const ghost = shadows[si];
            const t = (si + 0.6) / (shadows.length + 0.6); // 0.13 .. 0.85 from start -> end
            const sideVib = Math.sin(time * 95 + si * 1.9) * 0.08 * dashDecay;
            const gx = startX + (player.x - startX) * t + perpX * sideVib;
            const gz = startY + (player.y - startY) * t + perpZ * sideVib;

            ghost.group.visible = true;
            ghost.group.position.set(gx, mountElev, gz);
            ghost.group.rotation.set(0.28, targetRot, 0);
            ghost.mat.opacity = (0.18 + t * 0.36) * dashDecay;

            if (ghost.torso) ghost.torso.rotation.x = 0.24;
            if (ghost.head) ghost.head.rotation.x = -0.3;
            if (ghost.leftArm) ghost.leftArm.rotation.set(0.85, 0, -0.15);
            if (ghost.rightArm) ghost.rightArm.rotation.set(-0.65, 0, 0.15);
            if (ghost.leftLeg) ghost.leftLeg.rotation.set(-0.65, 0, 0);
            if (ghost.rightLeg) ghost.rightLeg.rotation.set(0.75, 0, 0);
          }
        }
      } else {
        this.hideVektorAfterimages(player.id);
      }

      // 8. CIRCULAR DIRECTIONAL AIM ARROW (VEKTOR & HOPPER SPECIAL PREP)
      let aimArrow = this.specialAimArrows.get(player.id);
      if (isSpecialAimPrep) {
        if (!aimArrow) {
          aimArrow = this.createSpecialAimArrowMesh();
          this.playersGroup.add(aimArrow);
          this.specialAimArrows.set(player.id, aimArrow);
        }
        const ud = aimArrow.userData as {
          baseRingMat: THREE.MeshBasicMaterial;
          innerRingMat: THREE.MeshBasicMaterial;
          arcMat: THREE.MeshBasicMaterial;
          headMat: THREE.MeshBasicMaterial;
          chevMat: THREE.MeshBasicMaterial;
          chevMesh: THREE.Mesh;
          lastTheme: string;
        };
        const themeKey = isVektorPrep ? 'vektor' : 'hopper';
        if (ud.lastTheme !== themeKey) {
          ud.lastTheme = themeKey;
          const primaryHex = isVektorPrep ? 0x22d3ee : 0x4ade80;
          const accentHex = isVektorPrep ? 0xa5f3fc : 0xbbf7d0;
          ud.baseRingMat.color.setHex(primaryHex);
          ud.arcMat.color.setHex(primaryHex);
          ud.headMat.color.setHex(primaryHex);
          ud.innerRingMat.color.setHex(accentHex);
          ud.chevMat.color.setHex(accentHex);
        }
        const arrowYaw = player.specialAimAngle !== undefined ? player.specialAimAngle : targetRot;
        const pulseScale = 1.0 + Math.sin(time * 12) * 0.04;
        aimArrow.visible = true;
        aimArrow.position.set(player.x, 0.042 + extraY, player.y);
        aimArrow.rotation.y = arrowYaw;
        aimArrow.scale.set(pulseScale, 1, pulseScale);
        ud.chevMesh.position.z = ((time * 1.4) % 1) * 0.18;
        ud.chevMat.opacity = 0.95 - ((time * 1.4) % 1) * 0.5;
      } else if (aimArrow) {
        aimArrow.visible = false;
      }

      // 9. HUMAN PLAYER OVERHEAD CONE ARROW & SLOT LABEL (P1-P6)
      const humanSlot = humanSlotNumbers.get(player.id);
      if (
        humanSlot !== undefined &&
        !isRoundFinished &&
        player.umbraWarp?.phase !== 'suck' &&
        player.umbraWarp?.phase !== 'emerge'
      ) {
        const slotIdx = Math.max(0, Math.min(5, (humanSlot - 1) % 6));
        const teamHexStr =
          player.team === 'blue'
            ? BLUE_TEAM_HEX_STR
            : player.team === 'red'
            ? RED_TEAM_HEX_STR
            : HUMAN_SLOT_HEX_STR[slotIdx];
        const coneColorNum =
          player.team === 'blue'
            ? BLUE_TEAM_HEX_NUM
            : player.team === 'red'
            ? RED_TEAM_HEX_NUM
            : HUMAN_SLOT_HEX_NUM[slotIdx];
        const label = `P${Math.min(6, humanSlot)}`;

        const indicator = this.getOrCreateHumanIndicator(
          player.id,
          label,
          coneColorNum,
          teamHexStr
        );
        const bob = Math.sin(time * 4.8 + player.id * 1.15) * 0.055;
        indicator.visible = true;
        indicator.position.set(
          pMesh.position.x,
          pMesh.position.y + 1.5 + bob,
          pMesh.position.z
        );
        const cone = indicator.userData.cone as THREE.Mesh;
        cone.rotation.y = time * 2.2;
      } else {
        const existingIndicator = this.humanIndicators.get(player.id);
        if (existingIndicator) existingIndicator.visible = false;
      }
      pMesh.userData.hasSyncedOnce = true;
    }
  }
}
