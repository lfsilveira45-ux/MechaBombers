import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Shared outline material cache to avoid creating redundant materials
const outlineMaterialCache = new Map<number, THREE.MeshBasicMaterial>();

/**
 * Returns a cached, high-performance cartoon silhouette outline material.
 * Uses BackSide culling so only the outward silhouette shell is rendered.
 */
export function getOutlineMaterial(colorHex = 0x05050b): THREE.MeshBasicMaterial {
  let mat = outlineMaterialCache.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.BackSide,
      depthTest: true,
      depthWrite: false, // Prevents z-fighting and jagged stair-stepping edge artifacts
      polygonOffset: true,
      polygonOffsetFactor: 1.0,
      polygonOffsetUnits: 1.0,
      toneMapped: false,
    });
    mat.userData.isSharedCache = true;
    outlineMaterialCache.set(colorHex, mat);
  }
  return mat;
}

/**
 * Universal Inverted-Hull Toon Outline Generator
 * Attaches a crisp 3D silhouette outline to all solid volumetric mesh components of an object.
 * Intelligently ignores 2D planar floor lights, aura rings, wires, particle billboards, and screen visors.
 */
export function attachInvertedHullOutline(
  object: THREE.Object3D,
  scaleFactor = 1.038,
  colorHex = 0x05050b
): void {
  const mat = getOutlineMaterial(colorHex);
  const targets: THREE.Mesh[] = [];

  object.traverse((child) => {
    if (child instanceof THREE.Mesh && !child.userData.isOutline) {
      if (child.userData?.noOutline) {
        return;
      }
      const name = (child.name || '').toLowerCase();
      // Skip screen textures, visor OLEDs, glowing auras, energy rays, and billboards
      if (
        name.includes('nooutline') ||
        name.includes('screen') ||
        name.includes('visor') ||
        name.includes('aura') ||
        name.includes('glow') ||
        name.includes('spark') ||
        name.includes('laser') ||
        name.includes('flame') ||
        name.includes('shadow') ||
        name.includes('light')
      ) {
        return;
      }

      // Skip 2D planar geometry decals
      if (
        child.geometry instanceof THREE.RingGeometry ||
        child.geometry instanceof THREE.CircleGeometry ||
        child.geometry instanceof THREE.PlaneGeometry
      ) {
        return;
      }

      // Skip transparent glass, forcefields, or wireframes
      const childMat = child.material;
      if (childMat && !Array.isArray(childMat)) {
        if ((childMat as any).wireframe) return;
        if (childMat.transparent && childMat.opacity < 0.6) return;
      }

      targets.push(child);
    }
  });

  for (const child of targets) {
    if (child instanceof THREE.InstancedMesh) {
      const instOutline = new THREE.InstancedMesh(child.geometry, mat, child.count);
      instOutline.name = `${child.name || 'instanced'}_outline`;
      instOutline.userData.isOutline = true;

      const matrix = new THREE.Matrix4();
      const pos = new THREE.Vector3();
      const rot = new THREE.Quaternion();
      const scl = new THREE.Vector3();

      for (let i = 0; i < child.count; i++) {
        child.getMatrixAt(i, matrix);
        matrix.decompose(pos, rot, scl);
        scl.multiplyScalar(scaleFactor);
        matrix.compose(pos, rot, scl);
        instOutline.setMatrixAt(i, matrix);
      }
      instOutline.instanceMatrix.needsUpdate = true;
      instOutline.castShadow = false;
      instOutline.receiveShadow = false;

      if (child.parent) {
        child.parent.add(instOutline);
      } else {
        child.add(instOutline);
      }
    } else {
      const outlineMesh = new THREE.Mesh(child.geometry, mat);
      outlineMesh.name = `${child.name || 'mesh'}_outline`;
      outlineMesh.userData.isOutline = true;
      outlineMesh.scale.setScalar(scaleFactor);
      outlineMesh.castShadow = false;
      outlineMesh.receiveShadow = false;
      child.add(outlineMesh);
    }
  }
}

function swapTriangleVertex(attr: THREE.BufferAttribute, a: number, b: number) {
  const itemSize = attr.itemSize;
  const arr = attr.array as Float32Array;
  const ia = a * itemSize;
  const ib = b * itemSize;
  for (let k = 0; k < itemSize; k++) {
    const tmp = arr[ia + k];
    arr[ia + k] = arr[ib + k];
    arr[ib + k] = tmp;
  }
}

/**
 * Collapses static meshes inside `rootGroup` by shared `THREE.Material` into single
 * merged draw calls with 100% identical visuals, outlines, and winding order.
 * Skips InstancedMesh, Points, Line, Sprite, and anything inside `excludeObjects`.
 */
export function mergeStaticGroupMeshes(
  rootGroup: THREE.Group,
  excludeObjects?: Set<THREE.Object3D>,
  createdGeometries?: THREE.BufferGeometry[]
): void {
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();

  const isExcluded = (obj: THREE.Object3D): boolean => {
    if (!excludeObjects || excludeObjects.size === 0) return false;
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (excludeObjects.has(cur)) return true;
      if (cur === rootGroup) break;
      cur = cur.parent;
    }
    return false;
  };

  const DYNAMIC_EMISSIVE_BATCH_NAMES = new Set([
    'solleonSolarEnergy',
    'borealisEnergy',
    'umbraEnergy',
    'drillEnergy',
    'bazookaCannonEnergy',
  ]);

  interface BatchItem {
    mesh: THREE.Mesh;
    relMatrix: THREE.Matrix4;
    isOutline: boolean;
    wx: number;
    wz: number;
  }

  interface MaterialBucket {
    mat: THREE.Material;
    dynamicTag: string;
    items: BatchItem[];
  }

  const buckets = new Map<THREE.Material, Map<string, MaterialBucket>>();

  rootGroup.traverse((child) => {
    if (child === rootGroup) return;
    if ((child as THREE.InstancedMesh).isInstancedMesh) return;
    if ((child as THREE.Points).isPoints) return;
    if ((child as THREE.Line).isLine) return;
    if ((child as THREE.Sprite).isSprite) return;
    if (!(child instanceof THREE.Mesh)) return;
    if (!child.visible) return;
    if (isExcluded(child)) return;
    if (Array.isArray(child.material) || !child.material || !child.geometry) return;

    const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, child.matrixWorld);
    const te = relMatrix.elements;
    const dynamicTag = DYNAMIC_EMISSIVE_BATCH_NAMES.has(child.name) ? child.name : '';
    let tagMap = buckets.get(child.material);
    if (!tagMap) {
      tagMap = new Map<string, MaterialBucket>();
      buckets.set(child.material, tagMap);
    }
    let bucket = tagMap.get(dynamicTag);
    if (!bucket) {
      bucket = { mat: child.material, dynamicTag, items: [] };
      tagMap.set(dynamicTag, bucket);
    }
    bucket.items.push({
      mesh: child,
      relMatrix,
      isOutline: !!child.userData.isOutline,
      wx: te[12],
      wz: te[14],
    });
  });

  const mergedMeshes: THREE.Mesh[] = [];

  const mergeBucketChunk = (mat: THREE.Material, items: BatchItem[], dynamicTag: string) => {
    if (items.length === 0) return;
    if (items.length === 1) {
      // Leave single item intact in its parent with bounds ready for culling
      items[0].mesh.geometry.computeBoundingBox();
      items[0].mesh.geometry.computeBoundingSphere();
      return;
    }

    // Check if any geometry in this chunk uses UV or vertex Color attributes, or is indexed
    let needUv = false;
    let needColor = false;
    let anyIndexed = false;
    for (let i = 0; i < items.length; i++) {
      const sg = items[i].mesh.geometry;
      if (!sg.attributes.position) continue;
      if (sg.attributes.uv) needUv = true;
      if (sg.attributes.color) needColor = true;
      if (sg.index) anyIndexed = true;
    }

    const prepped: THREE.BufferGeometry[] = [];
    for (let i = 0; i < items.length; i++) {
      const { mesh, relMatrix } = items[i];
      const src = mesh.geometry;
      if (!src.attributes.position) continue;

      const g = src.clone();
      g.clearGroups();

      // Strip extraneous attributes so BufferGeometryUtils.mergeGeometries never mismatches
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv' && attrName !== 'color') {
          g.deleteAttribute(attrName);
        }
      }

      if (!g.attributes.normal) {
        g.computeVertexNormals();
      }
      if (needUv && !g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      if (needColor && !g.attributes.color) {
        const count = g.attributes.position.count;
        const colArr = new Float32Array(count * 3);
        colArr.fill(1);
        g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      }

      // If this chunk uses indexed geometry, assign sequential indices to any non-indexed piece
      // instead of calling toNonIndexed() on indexed pieces (preserves 3x-5x vertex/index savings).
      if (anyIndexed && !g.index) {
        const count = g.attributes.position.count;
        const seq = count <= 65535 ? new Uint16Array(count) : new Uint32Array(count);
        for (let v = 0; v < count; v++) {
          seq[v] = v;
        }
        g.setIndex(new THREE.BufferAttribute(seq, 1));
      }

      g.applyMatrix4(relMatrix);

      // Preserve triangle winding if transform had negative determinant (mirrored scale)
      if (relMatrix.determinant() < 0) {
        const idxAttr = g.index;
        if (idxAttr) {
          for (let v = 0; v + 2 < idxAttr.count; v += 3) {
            const b = idxAttr.getX(v + 1);
            const c = idxAttr.getX(v + 2);
            idxAttr.setX(v + 1, c);
            idxAttr.setX(v + 2, b);
          }
          idxAttr.needsUpdate = true;
        } else {
          const posAttr = g.attributes.position as THREE.BufferAttribute;
          const normAttr = g.attributes.normal as THREE.BufferAttribute | undefined;
          const uvAttr = g.attributes.uv as THREE.BufferAttribute | undefined;
          const colorAttr = g.attributes.color as THREE.BufferAttribute | undefined;
          for (let v = 0; v + 2 < posAttr.count; v += 3) {
            swapTriangleVertex(posAttr, v + 1, v + 2);
            if (normAttr) swapTriangleVertex(normAttr, v + 1, v + 2);
            if (uvAttr) swapTriangleVertex(uvAttr, v + 1, v + 2);
            if (colorAttr) swapTriangleVertex(colorAttr, v + 1, v + 2);
          }
        }
      }

      prepped.push(g);
    }

    if (prepped.length === 0) return;

    const merged = BufferGeometryUtils.mergeGeometries(prepped, false);
    for (let i = 0; i < prepped.length; i++) {
      prepped[i].dispose();
    }
    if (!merged) return;

    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const batchedMesh = new THREE.Mesh(merged, mat);
    const isOutlineBatch = items[0].isOutline;
    batchedMesh.castShadow = !isOutlineBatch && items.some((it) => it.mesh.castShadow);
    batchedMesh.receiveShadow = !isOutlineBatch && items.some((it) => it.mesh.receiveShadow);
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.updateMatrix();
    if (isOutlineBatch) {
      batchedMesh.userData.isOutline = true;
      batchedMesh.name = 'batched_outline_mesh';
    } else if (dynamicTag) {
      batchedMesh.name = dynamicTag;
    } else {
      batchedMesh.name = 'batched_static_mesh';
    }
    mergedMeshes.push(batchedMesh);
    if (createdGeometries) {
      createdGeometries.push(merged);
    }

    // Remove the individual static child meshes from their parents
    for (let i = 0; i < items.length; i++) {
      const m = items[i].mesh;
      m.parent?.remove(m);
    }
  };

  for (const tagMap of buckets.values()) {
    for (const { mat, dynamicTag, items } of tagMap.values()) {
      if (items.length <= 1) continue;

      if (items.length > 8) {
        let minX = Infinity;
        let maxX = -Infinity;
        let minZ = Infinity;
        let maxZ = -Infinity;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          if (it.wx < minX) minX = it.wx;
          if (it.wx > maxX) maxX = it.wx;
          if (it.wz < minZ) minZ = it.wz;
          if (it.wz > maxZ) maxZ = it.wz;
        }

        if (maxX - minX > 18 || maxZ - minZ > 18) {
          const midX = (minX + maxX) * 0.5;
          const midZ = (minZ + maxZ) * 0.5;
          const quads: [BatchItem[], BatchItem[], BatchItem[], BatchItem[]] = [[], [], [], []];
          for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const qIdx = (it.wx > midX ? 1 : 0) + (it.wz > midZ ? 2 : 0);
            quads[qIdx].push(it);
          }
          for (let q = 0; q < 4; q++) {
            mergeBucketChunk(mat, quads[q], dynamicTag);
          }
          continue;
        }
      }

      mergeBucketChunk(mat, items, dynamicTag);
    }
  }

  for (let i = 0; i < mergedMeshes.length; i++) {
    rootGroup.add(mergedMeshes[i]);
  }

  // Freeze static matrices on remaining static objects
  rootGroup.traverse((obj) => {
    if (obj !== rootGroup && !isExcluded(obj)) {
      obj.matrixAutoUpdate = false;
    }
  });
}

/**
 * Safely disposes Three.js geometries and materials inside an Object3D subtree
 * while preserving any resources flagged with `userData.isSharedCache = true`.
 */
export function disposeObjectSafely(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const anyObj = obj as THREE.Mesh;
    if (anyObj.geometry && !anyObj.geometry.userData?.isSharedCache) {
      anyObj.geometry.dispose();
    }
    const mat = anyObj.material;
    if (Array.isArray(mat)) {
      for (let i = 0; i < mat.length; i++) {
        const m = mat[i];
        if (m && !m.userData?.isSharedCache) {
          m.dispose();
        }
      }
    } else if (mat && !mat.userData?.isSharedCache) {
      mat.dispose();
    }
  });
}


