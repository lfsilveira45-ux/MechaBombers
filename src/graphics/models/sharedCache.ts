import * as THREE from 'three';

export function markShared<T extends { userData: Record<string, any> }>(obj: T): T {
  obj.userData.isSharedCache = true;
  return obj;
}

// Shared primitive geometries for zero-allocation mesh assembly
export const sphereGeom = markShared(new THREE.SphereGeometry(1, 24, 24));
export const medSphereGeom = markShared(new THREE.SphereGeometry(1, 16, 12));
export const lowSphereGeom = markShared(new THREE.SphereGeometry(1, 8, 6));
export const boxGeom = markShared(new THREE.BoxGeometry(1, 1, 1));
export const cylinderGeom = markShared(new THREE.CylinderGeometry(1, 1, 1, 24));
export const medCylinderGeom = markShared(new THREE.CylinderGeometry(1, 1, 1, 14));
export const lowCylinderGeom = markShared(new THREE.CylinderGeometry(1, 1, 1, 8));
export const coneGeom = markShared(new THREE.ConeGeometry(1, 1, 24));
export const medConeGeom = markShared(new THREE.ConeGeometry(1, 1, 12));
export const lowConeGeom = markShared(new THREE.ConeGeometry(1, 1, 8));

