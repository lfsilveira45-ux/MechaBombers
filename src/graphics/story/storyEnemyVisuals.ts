/**
 * MechaBombers - Story Mode Thematic Minion & Boss Overhead HP Pip / Flash Overlays
 */

import * as THREE from 'three';
import type { StoryBossRuntime, StoryEnemyMeta } from '../../game/story/storyTypes';
import { updateStoryBossVisuals } from './storyBossMesh';

let sharedPipGeo: THREE.BoxGeometry | null = null;
let sharedCrestGeo: THREE.OctahedronGeometry | null = null;

function getSharedPipGeo(): THREE.BoxGeometry {
  if (!sharedPipGeo) {
    sharedPipGeo = new THREE.BoxGeometry(0.14, 0.09, 0.06);
    sharedPipGeo.userData.isSharedCache = true;
  }
  return sharedPipGeo;
}

function getSharedCrestGeo(): THREE.OctahedronGeometry {
  if (!sharedCrestGeo) {
    sharedCrestGeo = new THREE.OctahedronGeometry(0.11, 0);
    sharedCrestGeo.userData.isSharedCache = true;
  }
  return sharedCrestGeo;
}

export interface StoryEnemyOverlayRefs {
  group: THREE.Group;
  crest: THREE.Mesh;
  pips: THREE.Mesh[];
  lastAppliedKey: string;
}

/**
 * Ensures lightweight Story enemy crest/HP pips exist on a minion mesh and handles hit flash.
 */
export function syncStoryEnemyOverlay(
  pMesh: THREE.Group,
  meta: StoryEnemyMeta | undefined,
  bossMeta: StoryBossRuntime | undefined,
  isAlive: boolean,
  timeSec: number,
  isMoving = false,
  deltaTime = 1 / 60
): void {
  if (bossMeta && pMesh.userData.isStoryBossMesh) {
    updateStoryBossVisuals(pMesh, bossMeta, timeSec, isMoving, deltaTime);
    return;
  }

  let refs = pMesh.userData.storyEnemyOverlay as StoryEnemyOverlayRefs | undefined;

  if (!meta || !isAlive) {
    if (refs) refs.group.visible = false;
    return;
  }

  if (!refs) {
    const group = new THREE.Group();
    group.name = 'story_enemy_overlay';
    const crestMat = new THREE.MeshStandardMaterial({
      color: meta.secondaryColor,
      emissive: meta.primaryColor,
      emissiveIntensity: 0.45,
      metalness: 0.55,
      roughness: 0.25,
    });
    const crest = new THREE.Mesh(getSharedCrestGeo(), crestMat);
    crest.position.set(0, 1.54, 0);
    group.add(crest);

    const pips: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const pipMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const pip = new THREE.Mesh(getSharedPipGeo(), pipMat);
      pip.position.set(0, 1.82, 0);
      pip.visible = false;
      group.add(pip);
      pips.push(pip);
    }

    pMesh.add(group);
    refs = { group, crest, pips, lastAppliedKey: '' };
    pMesh.userData.storyEnemyOverlay = refs;
  }

  refs.group.visible = true;

  const stateKey = `${meta.hp}_${meta.maxHp}_${meta.secondaryColor}_${meta.primaryColor}_${meta.hitFlashTimer > 0 ? 1 : 0}`;
  if (refs.lastAppliedKey !== stateKey) {
    refs.lastAppliedKey = stateKey;
    const cMat = refs.crest.material as THREE.MeshStandardMaterial;
    cMat.color.set(meta.hitFlashTimer > 0 ? '#ffffff' : meta.secondaryColor);
    cMat.emissive.set(meta.hitFlashTimer > 0 ? '#ffffff' : meta.primaryColor);

    const showPips = meta.maxHp > 1;
    const spacing = 0.18;
    const startX = -((meta.maxHp - 1) * spacing) * 0.5;
    for (let i = 0; i < refs.pips.length; i++) {
      const pip = refs.pips[i];
      if (!showPips || i >= meta.maxHp) {
        pip.visible = false;
        continue;
      }
      pip.visible = true;
      pip.position.x = startX + i * spacing;
      const pMat = pip.material as THREE.MeshBasicMaterial;
      pMat.color.setHex(i < meta.hp ? 0xef4444 : 0x334155);
    }
  }

  refs.crest.rotation.y = timeSec * 2.2;
}
