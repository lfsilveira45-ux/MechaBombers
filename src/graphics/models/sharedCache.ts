import * as THREE from 'three';

export function markShared<T extends { userData: Record<string, any> }>(obj: T): T {
  obj.userData.isSharedCache = true;
  return obj;
}

// Shared primitive geometries for zero-allocation mesh assembly
export const sphereGeom = markShared(new THREE.SphereGeometry(1, 24, 24));
export const boxGeom = markShared(new THREE.BoxGeometry(1, 1, 1));
export const cylinderGeom = markShared(new THREE.CylinderGeometry(1, 1, 1, 24));
export const coneGeom = markShared(new THREE.ConeGeometry(1, 1, 24));
