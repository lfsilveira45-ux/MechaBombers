/**
 * MechaBombers - TitleArena3D
 * Live 3D Diorama for the Title Screen featuring the ACTUAL in-game 3D character models
 * (Vektor, Bastion, Sprout, Hopper, Fuse, Clamp, Nova) inside the authentic battle arena,
 * complete with in-game 3D bombs, power-ups, and cinematic lighting.
 * 100% authentic models — zero generic/hallucinated AI characters!
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CHARACTERS } from '../game/constants';
import { CharacterId } from '../game/types';
import {
  createBombermanMesh,
  setRobotVisorExpression,
  createBombMesh,
  createPowerUpMesh,
  getSharedPillarMaterials,
  getHighDefPillarGeometry,
  getHighDefPillarOutlineGeometry,
  getOutlineMaterial,
} from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { getArenaFloorMaps } from '../graphics/textureGenerator';

interface TitleArena3DProps {
  className?: string;
}

export const TitleArena3D: React.FC<TitleArena3DProps> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const width = container.clientWidth || window.innerWidth || 1280;
    const height = container.clientHeight || window.innerHeight || 720;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x7dd3fc);
    scene.fog = new THREE.Fog(0xbae6fd, 18, 42);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    // Dynamic slightly elevated angle focused on the central hero group
    camera.position.set(0, 4.2, 9.5);
    camera.lookAt(0, 1.2, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envMapTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envMapTexture;
    pmremGenerator.dispose();

    container.appendChild(renderer.domElement);

    // 1. Bright Classic Daylight Lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x86efac, 1.0);
    scene.add(hemiLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
    dirLight.position.set(16, 28, 20);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.05);
    rimLight.position.set(-16, 18, -14);
    scene.add(rimLight);

    const warmAccentLight = new THREE.PointLight(0xfde047, 1.4, 18);
    warmAccentLight.position.set(0, 2.5, 3.5);
    scene.add(warmAccentLight);

    // 2. Authentic Meadow Battle Arena (Floor + Stadium Curb + Pillars)
    const arenaCols = 15;
    const arenaRows = 13;
    const centerX = 0;
    const centerZ = 0;

    // Floor with authentic in-game meadow checkered turf PBR maps
    const groundGeom = new THREE.PlaneGeometry(arenaCols, arenaRows);
    const floorMaps = getArenaFloorMaps('meadow');
    floorMaps.map.wrapS = THREE.RepeatWrapping;
    floorMaps.map.wrapT = THREE.RepeatWrapping;
    floorMaps.map.repeat.set(arenaCols / 2, arenaRows / 2);
    floorMaps.normalMap.wrapS = THREE.RepeatWrapping;
    floorMaps.normalMap.wrapT = THREE.RepeatWrapping;
    floorMaps.normalMap.repeat.set(arenaCols / 2, arenaRows / 2);
    floorMaps.roughnessMap.wrapS = THREE.RepeatWrapping;
    floorMaps.roughnessMap.wrapT = THREE.RepeatWrapping;
    floorMaps.roughnessMap.repeat.set(arenaCols / 2, arenaRows / 2);

    const groundMat = new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      normalMap: floorMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: floorMaps.roughnessMap,
      roughness: 0.55,
      metalness: 0.06,
    });
    const groundPlane = new THREE.Mesh(groundGeom, groundMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.set(centerX, 0, centerZ);
    scene.add(groundPlane);

    // Stadium Perimeter Curb Walls
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      metalness: 0.15,
    });
    const curbGeomH = new THREE.BoxGeometry(arenaCols + 2, 0.7, 0.6);
    const curbNorth = new THREE.Mesh(curbGeomH, curbMat);
    curbNorth.position.set(centerX, 0.35, -arenaRows / 2 - 0.5);
    scene.add(curbNorth);

    const curbSouth = new THREE.Mesh(curbGeomH, curbMat);
    curbSouth.position.set(centerX, 0.35, arenaRows / 2 + 0.5);
    scene.add(curbSouth);

    const curbGeomV = new THREE.BoxGeometry(0.6, 0.7, arenaRows + 2);
    const curbWest = new THREE.Mesh(curbGeomV, curbMat);
    curbWest.position.set(-arenaCols / 2 - 0.5, 0.35, centerZ);
    scene.add(curbWest);

    const curbEast = new THREE.Mesh(curbGeomV, curbMat);
    curbEast.position.set(arenaCols / 2 + 0.5, 0.35, centerZ);
    scene.add(curbEast);

    // Corner Light Pylons with Glowing Neon Beacons
    const pylonPoleGeom = new THREE.CylinderGeometry(0.2, 0.28, 2.4, 12);
    const pylonPoleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.2 });
    const beaconGeom = new THREE.SphereGeometry(0.24, 12, 12);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    const cornerCoords = [
      { x: -arenaCols / 2 - 0.5, z: -arenaRows / 2 - 0.5 },
      { x: arenaCols / 2 + 0.5, z: -arenaRows / 2 - 0.5 },
      { x: -arenaCols / 2 - 0.5, z: arenaRows / 2 + 0.5 },
      { x: arenaCols / 2 + 0.5, z: arenaRows / 2 + 0.5 },
    ];
    for (const c of cornerCoords) {
      const pylon = new THREE.Group();
      pylon.position.set(c.x, 0, c.z);
      const pole = new THREE.Mesh(pylonPoleGeom, pylonPoleMat);
      pole.position.y = 1.2;
      pylon.add(pole);
      const beacon = new THREE.Mesh(beaconGeom, beaconMat);
      beacon.position.y = 2.5;
      pylon.add(beacon);
      scene.add(pylon);
    }

    // Indestructible Stone Pillars in the background
    const pillarPositions = [
      { x: -4.5, z: -3.5 },
      { x: -1.5, z: -3.5 },
      { x: 1.5, z: -3.5 },
      { x: 4.5, z: -3.5 },
      { x: -4.5, z: -0.5 },
      { x: 4.5, z: -0.5 },
      { x: -4.5, z: 2.5 },
      { x: 4.5, z: 2.5 },
    ];
    const pillarMats = getSharedPillarMaterials('meadow');
    const pillarGeom = getHighDefPillarGeometry();
    const pillarOutlineGeom = getHighDefPillarOutlineGeometry();
    const outlineMat = getOutlineMaterial(0x05050b);

    const hardPillarsOutlineMesh = new THREE.InstancedMesh(pillarOutlineGeom, outlineMat, pillarPositions.length);
    const hardPillarsMesh = new THREE.InstancedMesh(pillarGeom, pillarMats.mat, pillarPositions.length);
    const pDummy = new THREE.Object3D();
    for (let i = 0; i < pillarPositions.length; i++) {
      const p = pillarPositions[i];
      pDummy.position.set(p.x, 0.47, p.z);
      pDummy.scale.set(1, 1, 1);
      pDummy.updateMatrix();
      hardPillarsMesh.setMatrixAt(i, pDummy.matrix);
      hardPillarsOutlineMesh.setMatrixAt(i, pDummy.matrix);
    }
    hardPillarsMesh.instanceMatrix.needsUpdate = true;
    hardPillarsOutlineMesh.instanceMatrix.needsUpdate = true;
    scene.add(hardPillarsOutlineMesh);
    scene.add(hardPillarsMesh);

    // 3. ACTUAL IN-GAME 3D CHARACTER MODELS IN ACTION POSES!
    const charactersGroup = new THREE.Group();
    scene.add(charactersGroup);

    interface CharacterPlacement {
      id: CharacterId;
      x: number;
      y: number;
      z: number;
      rotY: number;
      scale: number;
      expression: 'idle' | 'victory' | 'attacking' | 'special';
      armPose?: 'loweredArms' | 'holdBomb' | 'powerFlex' | 'clawForward' | 'leapSprint' | 'normal';
    }

    const placements: CharacterPlacement[] = [
      // VEKTOR - Hero Front & Center
      {
        id: 'vektor',
        x: 0,
        y: 0,
        z: 1.5,
        rotY: 0,
        scale: 1.35,
        expression: 'victory',
        armPose: 'loweredArms',
      },
      // BASTION - Powerful Demon Magma Warrior on Left
      {
        id: 'bastion',
        x: -2.7,
        y: 0,
        z: 0.6,
        rotY: 0.32,
        scale: 1.35,
        expression: 'attacking',
        armPose: 'powerFlex',
      },
      // SPROUT - Emerald Green Bio Engineer on Right
      {
        id: 'sprout',
        x: 2.7,
        y: 0,
        z: 0.6,
        rotY: -0.32,
        scale: 1.30,
        expression: 'special',
        armPose: 'normal',
      },
      // HOPPER - Leaping High in the Air on Upper Right with Spring Ears
      {
        id: 'hopper',
        x: 4.4,
        y: 1.25,
        z: -1.6,
        rotY: -0.45,
        scale: 1.25,
        expression: 'victory',
        armPose: 'leapSprint',
      },
      // FUSE - Tactical Hazard Mecha on Upper Left
      {
        id: 'fuse',
        x: -4.4,
        y: 0,
        z: -1.6,
        rotY: 0.45,
        scale: 1.25,
        expression: 'special',
        armPose: 'normal',
      },
      // CLAMP - Weathered Bronze Robot with Giant Manipulator Claw
      {
        id: 'clamp',
        x: -1.8,
        y: 0,
        z: -2.8,
        rotY: 0.18,
        scale: 1.20,
        expression: 'attacking',
        armPose: 'clawForward',
      },
      // NOVA - Solar Winged Crest Robot
      {
        id: 'nova',
        x: 1.8,
        y: 0,
        z: -2.8,
        rotY: -0.18,
        scale: 1.20,
        expression: 'victory',
        armPose: 'powerFlex',
      },
    ];

    const animatedMeshes: Array<{
      mesh: THREE.Group;
      baseY: number;
      charId: CharacterId;
      leftArm?: THREE.Object3D;
      rightArm?: THREE.Object3D;
      head?: THREE.Object3D;
      speed: number;
    }> = [];

    placements.forEach((p) => {
      const def = CHARACTERS[p.id];
      if (!def) return;
      const mesh = createBombermanMesh(def);
      mesh.position.set(p.x, p.y, p.z);
      mesh.rotation.y = p.rotY;
      mesh.scale.set(p.scale, p.scale, p.scale);
      setRobotVisorExpression(mesh, p.expression);

      const leftArm = mesh.getObjectByName('leftArm') || undefined;
      const rightArm = mesh.getObjectByName('rightArm') || undefined;
      const head = mesh.getObjectByName('head') || undefined;

      // Custom heroic combat arm poses
      if (p.armPose === 'loweredArms') {
        // Lower arms naturally at sides in a confident standing pose (no bomb)
        if (leftArm) {
          leftArm.rotation.set(0.12, 0, -0.15);
          leftArm.position.set(-0.28, 0.50, 0);
        }
        if (rightArm) {
          rightArm.rotation.set(0.12, 0, 0.15);
          rightArm.position.set(0.28, 0.50, 0);
        }
      } else if (p.armPose === 'holdBomb') {
        if (leftArm) {
          leftArm.rotation.set(-Math.PI * 0.45, 0.4, 0.2);
          leftArm.position.set(-0.24, 0.56, 0.22);
        }
        if (rightArm) {
          rightArm.rotation.set(-Math.PI * 0.45, -0.4, -0.2);
          rightArm.position.set(0.24, 0.56, 0.22);
        }
        const heldBomb = createBombMesh();
        heldBomb.scale.set(0.9, 0.9, 0.9);
        heldBomb.position.set(0, 0.58, 0.38);
        mesh.add(heldBomb);
      } else if (p.armPose === 'powerFlex') {
        if (leftArm) leftArm.rotation.set(-Math.PI * 0.65, 0, -0.35);
        if (rightArm) rightArm.rotation.set(-Math.PI * 0.65, 0, 0.35);
      } else if (p.armPose === 'clawForward') {
        if (rightArm) rightArm.rotation.set(-Math.PI * 0.5, 0.1, 0.1);
        if (leftArm) leftArm.rotation.set(-0.3, 0, -0.2);
      } else if (p.armPose === 'leapSprint') {
        if (leftArm) leftArm.rotation.set(-1.1, 0, -0.4);
        if (rightArm) rightArm.rotation.set(0.6, 0, 0.3);
      }

      charactersGroup.add(mesh);
      animatedMeshes.push({
        mesh,
        baseY: p.y,
        charId: p.id,
        leftArm,
        rightArm,
        head,
        speed: 1.5 + Math.random() * 0.5,
      });
    });

    // 4. Authentic 3D Game Bombs with Sparkling Burning Fuses on the Arena Floor
    const bombCoords = [
      { x: -1.2, z: 2.2, scale: 0.95 },
      { x: 1.4, z: 2.4, scale: 0.95 },
      { x: -3.8, z: -0.2, scale: 0.85 },
      { x: 3.8, z: -0.2, scale: 0.85 },
    ];
    const bombEntries: Array<{ mesh: THREE.Group; spark: THREE.Object3D | null }> = [];
    bombCoords.forEach((b) => {
      const bombMesh = createBombMesh();
      bombMesh.position.set(b.x, 0, b.z);
      bombMesh.scale.set(b.scale, b.scale, b.scale);
      scene.add(bombMesh);
      const spark = bombMesh.getObjectByName('spark') || null;
      bombEntries.push({ mesh: bombMesh, spark });
    });

    // 5. Floating In-Game 3D Power-Up Items
    const itemCoords: Array<{ type: 'bomb_up' | 'fire_up' | 'speed_up' | 'heart'; x: number; z: number }> = [
      { type: 'fire_up', x: -3.5, z: 1.8 },
      { type: 'bomb_up', x: 3.5, z: 1.8 },
      { type: 'speed_up', x: 0, z: -1.2 },
      { type: 'heart', x: -2.8, z: -1.8 },
    ];
    const itemMeshes: THREE.Group[] = [];
    itemCoords.forEach((item) => {
      const mesh = createPowerUpMesh(item.type);
      mesh.position.set(item.x, 0.35, item.z);
      mesh.scale.set(1.15, 1.15, 1.15);
      scene.add(mesh);
      itemMeshes.push(mesh);
    });

    // 6. 60FPS Animation Loop with Living Idle & Smooth Camera Float
    let animId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      const time = clock.getElapsedTime();

      // Subtle living idle breathing for characters
      animatedMeshes.forEach((item, idx) => {
        const breath = Math.sin(time * item.speed + idx * 0.9) * 0.025;
        if (item.charId === 'hopper') {
          // Hopper bobs mid-air
          item.mesh.position.y = item.baseY + Math.sin(time * 2.2) * 0.12;
        } else {
          item.mesh.position.y = item.baseY + breath;
        }
        if (item.head) {
          item.head.rotation.y = Math.sin(time * 0.8 + idx) * 0.06;
        }
      });

      // Floating items bob and rotate
      itemMeshes.forEach((itemMesh, idx) => {
        itemMesh.rotation.y = time * 0.9 + idx;
        itemMesh.position.y = 0.35 + Math.sin(time * 2.5 + idx * 1.2) * 0.06;
      });

      // Pulsing burning bomb fuses (using cached spark nodes)
      bombEntries.forEach((entry, idx) => {
        if (entry.spark) {
          const s = 0.8 + Math.sin(time * 25 + idx * 4) * 0.35;
          entry.spark.scale.set(s, s, s);
        }
      });

      // Gentle cinematic camera drift
      const camDriftX = Math.sin(time * 0.22) * 0.55;
      const camDriftY = Math.cos(time * 0.28) * 0.18;
      camera.position.x = camDriftX;
      camera.position.y = 4.2 + camDriftY;
      camera.lookAt(0, 1.1, 0);

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth || 1280;
      const h = container.clientHeight || window.innerHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      disposeObjectSafely(scene);
      hardPillarsMesh.dispose();
      envMapTexture.dispose();
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className={`absolute inset-0 w-full h-full ${className}`} />;
};
