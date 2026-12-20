import * as THREE from 'three';

export type MaterialTypology =
  | 'chrome_gold'
  | 'crystal'
  | 'foliage'
  | 'gloss_candy'
  | 'matte'
  | 'metal'
  | 'painted_armor';

export interface FakeColoredLight {
  x: number;
  y: number;
  z: number;
  color: number;
  radius: number;
  intensity: number;
}

export type StylizedMaterialParams = THREE.MeshStandardMaterialParameters & {
  clearcoat?: number;
  clearcoatRoughness?: number;
  sheen?: number;
  sheenColor?: THREE.ColorRepresentation;
  ior?: number;
  transmission?: number;
  thickness?: number;
};

const TYPOLOGY_PBR_DEFAULTS: Record<
  MaterialTypology,
  { roughness: number; metalness: number; envMapIntensity: number; maxMetalness: number }
> = {
  painted_armor: { roughness: 0.24, metalness: 0.18, envMapIntensity: 1.05, maxMetalness: 0.55 },
  chrome_gold: { roughness: 0.18, metalness: 0.56, envMapIntensity: 1.35, maxMetalness: 0.68 },
  metal: { roughness: 0.34, metalness: 0.52, envMapIntensity: 1.15, maxMetalness: 0.66 },
  crystal: { roughness: 0.10, metalness: 0.12, envMapIntensity: 1.45, maxMetalness: 0.45 },
  gloss_candy: { roughness: 0.16, metalness: 0.12, envMapIntensity: 1.15, maxMetalness: 0.45 },
  matte: { roughness: 0.74, metalness: 0.06, envMapIntensity: 0.55, maxMetalness: 0.25 },
  foliage: { roughness: 0.68, metalness: 0.04, envMapIntensity: 0.55, maxMetalness: 0.20 },
};

/**
 * Creates a calibrated native THREE.MeshStandardMaterial per typology so
 * directional lights, RoomEnvironment IBL reflections, normal maps, roughness maps,
 * and LED emissives render with full PBR fidelity without per-frame shader overhead.
 */
export function createStylizedMaterial(
  typology: MaterialTypology,
  params: StylizedMaterialParams = {}
): THREE.MeshStandardMaterial {
  const {
    clearcoat: _clearcoat,
    clearcoatRoughness: _clearcoatRoughness,
    sheen: _sheen,
    sheenColor: _sheenColor,
    ior: _ior,
    transmission: _transmission,
    thickness: _thickness,
    roughness,
    metalness,
    envMapIntensity,
    ...stdParams
  } = params;

  const def = TYPOLOGY_PBR_DEFAULTS[typology] ?? TYPOLOGY_PBR_DEFAULTS.matte;
  const resolvedMetalness = Math.min(
    def.maxMetalness,
    metalness !== undefined ? metalness : def.metalness
  );
  const resolvedRoughness = roughness !== undefined ? roughness : def.roughness;
  const resolvedEnv = envMapIntensity !== undefined ? envMapIntensity : def.envMapIntensity;

  const mat = new THREE.MeshStandardMaterial({
    ...stdParams,
    roughness: resolvedRoughness,
    metalness: resolvedMetalness,
    envMapIntensity: resolvedEnv,
  });
  mat.userData.stylizedTypology = typology;
  return mat;
}

/**
 * Zero-cost compatibility hook for UI 3D viewers using native scene lighting.
 */
export function updateStylizedLightingContext(..._args: unknown[]): void {
  // Native MeshStandardMaterial evaluates scene lights and RoomEnvironment IBL directly.
}

const _tempColor = new THREE.Color();

/**
 * Clones a mesh's geometry (preserving shared primitive templates) and stamps
 * a uniform RGB vertex color attribute so distinct solid-colored parts can be
 * merged into a single vertex-colored draw call.
 */
export function stampMeshSolidVertexColor(
  mesh: THREE.Mesh,
  color: THREE.Color | number | string,
  sharedMat?: THREE.Material
): void {
  const srcGeom = mesh.geometry;
  if (!srcGeom || !srcGeom.attributes.position) return;

  const count = srcGeom.attributes.position.count;
  const cloned = srcGeom.clone();
  if (cloned.userData && 'isSharedCache' in cloned.userData) {
    delete cloned.userData.isSharedCache;
  }

  _tempColor.set(color);
  const r = _tempColor.r;
  const g = _tempColor.g;
  const b = _tempColor.b;

  const colorArray = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    colorArray[idx] = r;
    colorArray[idx + 1] = g;
    colorArray[idx + 2] = b;
  }

  cloned.setAttribute('color', new THREE.BufferAttribute(colorArray, 3));
  mesh.geometry = cloned;
  if (sharedMat) {
    mesh.material = sharedMat;
  }
}

function isObjectExcluded(
  obj: THREE.Object3D,
  rootGroup: THREE.Object3D,
  excludeObjects?: Set<THREE.Object3D>
): boolean {
  if (!excludeObjects || excludeObjects.size === 0) return false;
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (excludeObjects.has(cur)) return true;
    if (cur === rootGroup) break;
    cur = cur.parent;
  }
  return false;
}

const textureBatchIds = new WeakMap<THREE.Texture, number>();
let nextTextureBatchId = 1;

function getTextureBatchId(tex: THREE.Texture | null | undefined): number {
  if (!tex) return 0;
  let id = textureBatchIds.get(tex);
  if (id === undefined) {
    id = nextTextureBatchId++;
    textureBatchIds.set(tex, id);
  }
  return id;
}

/**
 * Consolidates opaque non-emissive meshes under `rootGroup` into shared
 * vertex-colored MeshStandardMaterials grouped by typology, texture maps & quantized PBR finish
 * so `mergeStaticGroupMeshes` collapses them into minimal draw calls while keeping full PBR detail.
 */
export function consolidateSolidMaterialsForBatching(
  rootGroup: THREE.Object3D,
  excludeObjects?: Set<THREE.Object3D>
): Array<{ mesh: THREE.Mesh; geom: THREE.BufferGeometry }> {
  const bucketMats = new Map<string, THREE.MeshStandardMaterial>();
  const trackedClones: Array<{ mesh: THREE.Mesh; geom: THREE.BufferGeometry }> = [];

  rootGroup.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    if (!mesh.visible || mesh.userData?.isOutline) return;
    if (isObjectExcluded(mesh, rootGroup, excludeObjects)) return;

    const mat = mesh.material as (THREE.MeshStandardMaterial & Record<string, unknown>) | undefined;
    if (!mat || Array.isArray(mat)) return;
    if (mat.userData?.noBatch) return;
    if (mat.transparent || mat.vertexColors || mat.wireframe) return;
    if (
      mat.emissiveMap ||
      mat.aoMap ||
      mat.bumpMap ||
      mat.displacementMap ||
      mat.alphaMap ||
      mat.lightMap ||
      mat.envMap
    ) {
      return;
    }
    if (mat.emissive && mat.emissive.r + mat.emissive.g + mat.emissive.b > 0.002) return;
    if (mat.side !== THREE.FrontSide) return;
    if (!(mat.color && (mat.color as THREE.Color).isColor)) return;

    const typology = (mat.userData?.stylizedTypology as MaterialTypology | undefined) || 'matte';
    const def = TYPOLOGY_PBR_DEFAULTS[typology] ?? TYPOLOGY_PBR_DEFAULTS.matte;
    const rough = typeof mat.roughness === 'number' ? mat.roughness : def.roughness;
    const metal = typeof mat.metalness === 'number' ? mat.metalness : def.metalness;
    const envInt = typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : def.envMapIntensity;
    const flatKey = mat.flatShading ? '1' : '0';
    const alphaKey = mat.alphaTest ? String(mat.alphaTest) : '0';
    const roughKey = String(Math.round(rough * 20));
    const metalKey = String(Math.round(metal * 20));
    const envKey = String(Math.round(envInt * 20));
    const mapId = getTextureBatchId(mat.map);
    const normId = getTextureBatchId(mat.normalMap);
    const roughMapId = getTextureBatchId(mat.roughnessMap);
    const metalMapId = getTextureBatchId(mat.metalnessMap);
    const normScale = mat.normalScale as THREE.Vector2 | undefined;
    const normScaleKey =
      normId !== 0 && normScale
        ? `${Math.round(normScale.x * 100)},${Math.round(normScale.y * 100)}`
        : '0';

    const bucketKey = `${typology}|${flatKey}|${alphaKey}|${roughKey}|${metalKey}|${envKey}|${mapId}|${normId}|${roughMapId}|${metalMapId}|${normScaleKey}`;

    let vertexMat = bucketMats.get(bucketKey);
    if (!vertexMat) {
      const matParams: StylizedMaterialParams = {
        color: 0xffffff,
        vertexColors: true,
        flatShading: Boolean(mat.flatShading),
        alphaTest: mat.alphaTest || 0,
        roughness: rough,
        metalness: metal,
        envMapIntensity: envInt,
      };
      if (mat.map) matParams.map = mat.map;
      if (mat.normalMap) {
        matParams.normalMap = mat.normalMap;
        if (normScale) matParams.normalScale = normScale.clone();
      }
      if (mat.roughnessMap) matParams.roughnessMap = mat.roughnessMap;
      if (mat.metalnessMap) matParams.metalnessMap = mat.metalnessMap;

      vertexMat = createStylizedMaterial(typology, matParams);
      bucketMats.set(bucketKey, vertexMat);
    }

    const prevGeom = mesh.geometry;
    stampMeshSolidVertexColor(mesh, mat.color, vertexMat);
    if (mesh.geometry !== prevGeom) {
      trackedClones.push({ mesh, geom: mesh.geometry });
    }
  });

  return trackedClones;
}

const _bakeSphere = new THREE.Sphere();

/**
 * Bakes static colored point-light contributions directly into mesh vertex colors
 * before static geometry merging, avoiding expensive real-time GPU point lights.
 */
export function bakeFakeLightsIntoGroup(
  rootGroup: THREE.Object3D,
  lights: FakeColoredLight[],
  excludeObjects?: Set<THREE.Object3D>
): void {
  if (!lights || lights.length === 0) return;

  rootGroup.updateMatrixWorld(true);

  const countLights = lights.length;
  const lx = new Float32Array(countLights);
  const ly = new Float32Array(countLights);
  const lz = new Float32Array(countLights);
  const lr = new Float32Array(countLights);
  const lg = new Float32Array(countLights);
  const lb = new Float32Array(countLights);
  const lRad = new Float32Array(countLights);
  const lRadSq = new Float32Array(countLights);
  const lInt = new Float32Array(countLights);

  for (let i = 0; i < countLights; i++) {
    const l = lights[i];
    _tempColor.setHex(l.color);
    lx[i] = l.x;
    ly[i] = l.y;
    lz[i] = l.z;
    lr[i] = _tempColor.r;
    lg[i] = _tempColor.g;
    lb[i] = _tempColor.b;
    lRad[i] = Math.max(0.001, l.radius);
    lRadSq[i] = lRad[i] * lRad[i];
    lInt[i] = l.intensity;
  }

  rootGroup.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.InstancedMesh).isInstancedMesh) return;
    if (!mesh.visible || mesh.userData?.isOutline) return;
    if (isObjectExcluded(mesh, rootGroup, excludeObjects)) return;

    const mat = mesh.material as THREE.Material | undefined;
    if (!mat || Array.isArray(mat) || !mat.vertexColors) return;

    const geom = mesh.geometry;
    if (!geom) return;
    const posAttr = geom.attributes.position as THREE.BufferAttribute | undefined;
    const colorAttr = geom.attributes.color as THREE.BufferAttribute | undefined;
    if (!posAttr || !colorAttr) return;

    if (!geom.boundingSphere) {
      geom.computeBoundingSphere();
    }
    if (geom.boundingSphere) {
      _bakeSphere.copy(geom.boundingSphere).applyMatrix4(mesh.matrixWorld);
      let anyHit = false;
      for (let li = 0; li < countLights; li++) {
        const dx = _bakeSphere.center.x - lx[li];
        const dy = _bakeSphere.center.y - ly[li];
        const dz = _bakeSphere.center.z - lz[li];
        const maxDist = _bakeSphere.radius + lRad[li];
        if (dx * dx + dy * dy + dz * dz <= maxDist * maxDist) {
          anyHit = true;
          break;
        }
      }
      if (!anyHit) return;
    }

    const e = mesh.matrixWorld.elements;
    const m0 = e[0], m1 = e[1], m2 = e[2];
    const m4 = e[4], m5 = e[5], m6 = e[6];
    const m8 = e[8], m9 = e[9], m10 = e[10];
    const m12 = e[12], m13 = e[13], m14 = e[14];

    const vCount = posAttr.count;
    let modified = false;

    for (let v = 0; v < vCount; v++) {
      const vx = posAttr.getX(v);
      const vy = posAttr.getY(v);
      const vz = posAttr.getZ(v);

      const wx = m0 * vx + m4 * vy + m8 * vz + m12;
      const wy = m1 * vx + m5 * vy + m9 * vz + m13;
      const wz = m2 * vx + m6 * vy + m10 * vz + m14;

      let addR = 0;
      let addG = 0;
      let addB = 0;

      for (let li = 0; li < countLights; li++) {
        const dx = wx - lx[li];
        const dy = wy - ly[li];
        const dz = wz - lz[li];
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < lRadSq[li]) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / lRad[li];
          const w = falloff * falloff * lInt[li];
          addR += lr[li] * w;
          addG += lg[li] * w;
          addB += lb[li] * w;
        }
      }

      if (addR > 0.0005 || addG > 0.0005 || addB > 0.0005) {
        const nr = Math.min(1.65, colorAttr.getX(v) + addR);
        const ng = Math.min(1.65, colorAttr.getY(v) + addG);
        const nb = Math.min(1.65, colorAttr.getZ(v) + addB);
        colorAttr.setXYZ(v, nr, ng, nb);
        modified = true;
      }
    }

    if (modified) {
      colorAttr.needsUpdate = true;
    }
  });
}

/**
 * Disposes temporary vertex-colored geometry clones that were removed from
 * the scene graph after `mergeStaticGroupMeshes` combined them into a batch.
 */
export function cleanupMergedVertexClones(
  trackedClones: Array<{ mesh: THREE.Mesh; geom: THREE.BufferGeometry }>,
  keepGeoms?: THREE.BufferGeometry[]
): void {
  if (!trackedClones || trackedClones.length === 0) return;
  const keepSet = keepGeoms && keepGeoms.length > 0 ? new Set(keepGeoms) : null;

  for (let i = 0; i < trackedClones.length; i++) {
    const item = trackedClones[i];
    if (!item.mesh.parent && (!keepSet || !keepSet.has(item.geom))) {
      item.geom.dispose();
    }
  }
}
