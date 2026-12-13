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

export function createBombermanMesh(charDef: CharacterDef): THREE.Group {
  switch (charDef.id) {
    case 'vektor':
      return buildVektorModel(charDef);
    case 'bastion':
      return buildBastionModel(charDef);
    case 'sprout':
      return buildSproutModel(charDef);
    case 'prism':
      return buildPrismModel(charDef);
    case 'fuse':
      return buildFuseModel(charDef);
    case 'aegis':
      return buildAegisModel(charDef);
    case 'hopper':
      return buildHopperModel(charDef);
    case 'echo':
      return buildEchoModel(charDef);
    case 'clamp':
      return buildClampModel(charDef);
    case 'nova':
      return buildNovaModel(charDef);
    default:
      return buildVektorModel(charDef);
  }
}
