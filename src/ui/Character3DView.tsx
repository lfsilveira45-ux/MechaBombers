/**
 * MechaBombers - 3D Character Model Interactive Viewport
 * Displays the real procedural 3D model for each character with lighting, turntable rotation, and idle animation.
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CharacterId } from '../game/types';
import { CHARACTERS } from '../game/constants';
import { createBombermanMesh, setRobotVisorExpression } from '../graphics/models';
import { disposeObjectSafely } from '../graphics/outlineUtils';
import { VisorExpression } from '../graphics/textureGenerator';
import { createStylizedMaterial, updateStylizedLightingContext } from '../graphics/stylizedLighting';
import {
  getUiViewerDpr,
  isRendererContextLost,
  readViewerGraphicsPrefs,
  resolveUiViewerTargetFps,
  shouldUseUiViewerAntialias,
  startViewerRenderLoop,
} from '../graphics/uiViewerUtils';

interface Character3DViewProps {
  characterId: CharacterId;
  className?: string;
  autoRotate?: boolean;
  scale?: number;
  interactive?: boolean;
  expression?: VisorExpression;
}

export const Character3DView: React.FC<Character3DViewProps> = ({
  characterId,
  className = 'w-full h-full min-h-[220px]',
  autoRotate = false,
  scale = 1.0,
  interactive = false,
  expression,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const expressionRef = useRef<VisorExpression | undefined>(expression);
  expressionRef.current = expression;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 240;
    const height = container.clientHeight || 240;
    const prefs = readViewerGraphicsPrefs();

    // 1. Scene
    const scene = new THREE.Scene();

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(38, width / Math.max(1, height), 0.1, 50);
    camera.position.set(0, 1.1, 3.4);
    camera.lookAt(0, 0.65, 0);

    // 3. High-Definition Renderer with ACESFilmic Tone Mapping and SRGB Color Space
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      stencil: false,
      antialias: shouldUseUiViewerAntialias(prefs),
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;

    scene.environment = null;

    container.appendChild(renderer.domElement);

    // 4. High-Fidelity Studio Lighting Rig for High-Poly Topology
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.15);
    scene.add(ambientLight);

    // Key Light with high-res soft shadow mapping and normalBias to prevent shadow acne on curved high-poly surfaces
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(3.2, 4.8, 3.6);
    keyLight.castShadow = false;
    scene.add(keyLight);

    // Cool Cybernetic Rim Light for Edge Highlighting
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.8);
    rimLight.position.set(-3.2, 3.0, -3.2);
    scene.add(rimLight);

    // Soft Warm Front Fill Light for Mechanical Crevices
    const fillLight = new THREE.DirectionalLight(0xfef3c7, 0.95);
    fillLight.position.set(0, 1.4, 4.2);
    scene.add(fillLight);

    // Ground disc pedestal
    const pedestalMat = createStylizedMaterial('metal', {
      color: 0x0f172a,
    });
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.98, 0.08, 36),
      pedestalMat
    );
    pedestal.position.y = -0.04;
    pedestal.receiveShadow = false;
    scene.add(pedestal);

    // Pedestal outer amber neon ring
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.89, 0.02, 16, 48),
      ringMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    // Pedestal inner cyan core ring
    const innerRingMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.015, 16, 48),
      innerRingMat
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.012;
    scene.add(innerRing);

    // 5. Build 3D Character Model
    const charDef = CHARACTERS[characterId];
    const characterMesh = createBombermanMesh(charDef);
    characterMesh.scale.multiplyScalar(scale);
    scene.add(characterMesh);

    // 6. Interactive Drag Controls (Mouse / Touch)
    let isDragging = false;
    let prevMouseX = 0;
    let targetRotationY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      isDragging = true;
      prevMouseX = e.clientX;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!interactive || !isDragging) return;
      const deltaX = e.clientX - prevMouseX;
      prevMouseX = e.clientX;
      targetRotationY += deltaX * 0.012;
    };

    const handlePointerUp = () => {
      isDragging = false;
    };

    if (interactive) {
      container.addEventListener('pointerdown', handlePointerDown);
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    }

    const cachedTorso = characterMesh.getObjectByName('torso');
    const cachedHead = characterMesh.getObjectByName('head');
    const cachedLeftArm = characterMesh.getObjectByName('leftArm');
    const cachedRightArm = characterMesh.getObjectByName('rightArm');
    const cachedLeftLeg = characterMesh.getObjectByName('leftLeg');
    const cachedRightLeg = characterMesh.getObjectByName('rightLeg');

    const viewTarget = new THREE.Vector3(0, 0.65, 0);
    // 7. Render Loop
    const renderFrame = (_dt: number, elapsed: number) => {
      // Characters must NOT rotate, they must strictly face front towards the player
      characterMesh.rotation.y = 0;

      // 1. Natural cartoon breathing & posture idle bob
      const breath = Math.sin(elapsed * 3.0);
      const bob = breath * 0.035;
      characterMesh.position.y = bob;

      // 2. Torso subtle breathing expansion
      if (cachedTorso) {
        cachedTorso.scale.y = 1 + breath * 0.025;
        cachedTorso.scale.x = 1 + Math.cos(elapsed * 3.0) * 0.015;
      }

      // 3. Head gentle inquisitive nods and subtle looking
      if (cachedHead) {
        cachedHead.rotation.y = Math.sin(elapsed * 1.5) * 0.06;
        cachedHead.rotation.x = Math.sin(elapsed * 2.2) * 0.04;
      }

      // 4. Arms ready stance / living idle sway
      if (cachedLeftArm && cachedRightArm) {
        cachedLeftArm.rotation.z = -0.16 + Math.sin(elapsed * 2.2) * 0.05;
        cachedLeftArm.rotation.x = Math.sin(elapsed * 2.8) * 0.06;
        cachedRightArm.rotation.z = 0.16 - Math.sin(elapsed * 2.2) * 0.05;
        cachedRightArm.rotation.x = -Math.sin(elapsed * 2.8) * 0.06;
      }

      // 5. Solid grounded heroic stance on legs
      if (cachedLeftLeg) cachedLeftLeg.rotation.x = 0;
      if (cachedRightLeg) cachedRightLeg.rotation.x = 0;

      // 6. Dynamic facial expression with natural periodic blinking in idle
      const curExpr = expressionRef.current;
      const targetExpr: VisorExpression = curExpr
        ? curExpr
        : (elapsed % 3.8 < 0.16)
        ? 'blink'
        : 'idle';
      setRobotVisorExpression(characterMesh, targetExpr);

      if (!isRendererContextLost(renderer)) {
        try {
          updateStylizedLightingContext('studio', camera, keyLight.position, viewTarget);
          renderer.render(scene, camera);
        } catch {}
      }
    };

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth || 240, 60);
      const h = Math.max(container.clientHeight || 240, 60);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(getUiViewerDpr(prefs, 1.25));
      renderer.setSize(w, h);
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      handleResize();
    };

    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored, false);

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const renderLoop = startViewerRenderLoop({
      element: container,
      targetFps: resolveUiViewerTargetFps(interactive ? 45 : 30, prefs),
      pauseOnModal: true,
      onFrame: renderFrame,
    });

    // Cleanup
    return () => {
      renderLoop.stop();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (interactive) {
        container.removeEventListener('pointerdown', handlePointerDown);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
      }
      disposeObjectSafely(scene);
      renderer.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [characterId, autoRotate, scale, interactive]);

  return <div ref={containerRef} className={className} />;
};
