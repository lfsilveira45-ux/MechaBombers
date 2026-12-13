import * as THREE from 'three';
import { CharacterDef } from '../game/constants';
import { buildVektorModel } from './characters/vektorModel';
import { buildBastionModel } from './characters/bastionModel';
import { buildSproutModel } from './characters/sproutModel';
import { buildPrismModel } from './characters/prismModel';
import { buildFuseModel } from './characters/fuseModel';
import { buildAegisModel } from './characters/aegisModel';
import { buildHopperModel } from './characters/hopperModel';
import { buildEchoModel } from './characters/echoModel';
import { buildClampModel } from './characters/clampModel';
import { buildNovaModel } from './characters/novaModel';
export { setRobotVisorExpression } from './characters/robotShared';
export { updateFuseLightningArcs } from './characters/fuseModel';

export function stripCharacterGloss(group: THREE.Object3D): void {
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat) continue;
        if ('roughness' in mat) (mat as any).roughness = 1.0;
        if ('metalness' in mat) (mat as any).metalness = 0.0;
        if ('clearcoat' in mat) (mat as any).clearcoat = 0.0;
        if ('clearcoatRoughness' in mat) (mat as any).clearcoatRoughness = 1.0;
        if ('envMapIntensity' in mat) (mat as any).envMapIntensity = 0.0;
        if ('specularIntensity' in mat) (mat as any).specularIntensity = 0.0;
        if ('reflectivity' in mat) (mat as any).reflectivity = 0.0;
      }
    }
  });
}

export function createBombermanMesh(charDef: CharacterDef): THREE.Group {
  let mesh: THREE.Group;
  switch (charDef.id) {
    case 'vektor':
      mesh = buildVektorModel(charDef);
      break;
    case 'bastion':
      mesh = buildBastionModel(charDef);
      break;
    case 'sprout':
      mesh = buildSproutModel(charDef);
      break;
    case 'prism':
      mesh = buildPrismModel(charDef);
      break;
    case 'fuse':
      mesh = buildFuseModel(charDef);
      break;
    case 'aegis':
      mesh = buildAegisModel(charDef);
      break;
    case 'hopper':
      mesh = buildHopperModel(charDef);
      break;
    case 'echo':
      mesh = buildEchoModel(charDef);
      break;
    case 'clamp':
      mesh = buildClampModel(charDef);
      break;
    case 'nova':
      mesh = buildNovaModel(charDef);
      break;
    default:
      mesh = buildVektorModel(charDef);
      break;
  }
  stripCharacterGloss(mesh);
  return mesh;
}
