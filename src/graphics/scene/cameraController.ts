import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { GRID_COLS, GRID_ROWS } from '../../game/constants';

export type CameraMode = 'action' | 'tactical' | 'overview';

export class CameraController {
  public cameraMode: CameraMode = 'overview';
  public targetPlayerId: number | null = null;
  private cameraFocus = new THREE.Vector3(8, 0, 8);
  private targetFocus = new THREE.Vector3(8, 0, 8);
  private cachedOverviewAspect = -1;
  private cachedOverviewSizeKey = -1;
  private cachedOverviewDist = 0;
  private overviewCameraDirty = true;

  public setMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'overview') {
      this.overviewCameraDirty = true;
    }
  }

  public setTargetPlayerId(playerId: number | null): void {
    this.targetPlayerId = playerId;
  }

  public cycleMode(): CameraMode {
    if (this.cameraMode === 'overview') this.cameraMode = 'tactical';
    else if (this.cameraMode === 'tactical') this.cameraMode = 'action';
    else {
      this.cameraMode = 'overview';
      this.overviewCameraDirty = true;
    }
    return this.cameraMode;
  }

  public invalidateOverview(): void {
    this.overviewCameraDirty = true;
  }

  public update(
    state: GameState,
    camera: THREE.PerspectiveCamera,
    dirLight: THREE.DirectionalLight,
    aspect: number,
    deltaTime: number
  ): void {
    // Find focus player (explicit targetPlayerId, else P1, else first living combatant)
    let p1 = state.players[0];
    let matchedTarget: typeof p1 | undefined;
    let firstAlive: typeof p1 | undefined;
    for (let pi = 0; pi < state.players.length; pi++) {
      const pl = state.players[pi];
      if (this.targetPlayerId != null && pl.id === this.targetPlayerId && pl.isAlive) {
        matchedTarget = pl;
        break;
      }
      if (pl.isAlive) {
        if (this.targetPlayerId == null && pl.id === 1) {
          matchedTarget = pl;
          break;
        }
        if (!firstAlive) firstAlive = pl;
      }
    }
    if (matchedTarget) {
      p1 = matchedTarget;
    } else if (firstAlive) {
      p1 = firstAlive;
    }

    const cols = state.grid[0]?.length || GRID_COLS;
    const rows = state.grid.length || GRID_ROWS;
    const centerX = (cols - 1) / 2;
    const centerZ = (rows - 1) / 2;

    // Dramatic Defense Mode Tower Destruction Camera Focus
    const destroyedTeam =
      state.roundState === 'match_over' && state.deathmatch?.modeVariant === 'defense'
        ? state.deathmatch.defense?.destroyedTowerTeam
        : null;
    if (destroyedTeam && state.deathmatch?.defense) {
      const tower = state.deathmatch.defense.towers[destroyedTeam];
      if (tower) {
        const elapsed = state.deathmatch.defense.destructionElapsed || 0;
        const sideOffset = tower.team === 'blue' ? 2.6 : -2.6;
        const desiredCamX = tower.x + sideOffset;
        const desiredCamY = 4.65;
        const desiredCamZ = tower.y + 6.95;

        const dampAlpha = 1 - Math.exp(-5.4 * Math.min(0.1, Math.max(0.001, deltaTime)));
        this.targetFocus.set(tower.x, 1.05, tower.y);
        this.cameraFocus.lerp(this.targetFocus, dampAlpha);

        camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, dampAlpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, dampAlpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, dampAlpha);

        let shakeX = 0;
        let shakeY = 0;
        if (elapsed >= 0.65 && elapsed < 1.1) {
          const buildAmp = 0.05 * ((elapsed - 0.65) / 0.45);
          shakeX = Math.sin(elapsed * 78) * buildAmp;
          shakeY = Math.cos(elapsed * 66) * buildAmp;
        } else if (elapsed >= 1.1 && elapsed < 1.95) {
          const decay = Math.max(0, 1 - (elapsed - 1.1) / 0.85);
          const boomAmp = 0.34 * decay * decay;
          shakeX = Math.sin(elapsed * 85) * boomAmp;
          shakeY = Math.cos(elapsed * 72) * boomAmp;
        }

        camera.position.x += shakeX;
        camera.position.y += shakeY;
        camera.lookAt(
          this.cameraFocus.x + shakeX * 0.35,
          this.cameraFocus.y + shakeY * 0.35,
          this.cameraFocus.z
        );

        dirLight.position.set(tower.x + 6, 18, tower.y + 10);
        dirLight.target.position.set(tower.x, 0, tower.y);
        dirLight.target.updateMatrixWorld();
        this.overviewCameraDirty = true;
        return;
      }
    }

    if (this.cameraMode === 'overview') {
      this.targetFocus.set(centerX, 0.2, centerZ);
      this.cameraFocus.copy(this.targetFocus);

      const pitch = (56 * Math.PI) / 180;
      const sinPitch = Math.sin(pitch);
      const cosPitch = Math.cos(pitch);
      const isDm = Boolean(state.deathmatch);
      const sizeKey = ((isDm ? 1 : 0) << 16) | (cols << 8) | rows;

      if (this.cachedOverviewAspect !== aspect || this.cachedOverviewSizeKey !== sizeKey) {
        this.cachedOverviewAspect = aspect;
        this.cachedOverviewSizeKey = sizeKey;
        this.overviewCameraDirty = true;
        const vFovRad = (camera.fov * Math.PI) / 180;
        const tanV = Math.tan(vFovRad / 2);

        const marginV = isDm ? (aspect >= 1.0 ? 0.90 : 0.87) : aspect >= 1.0 ? 0.94 : 0.93;
        const marginH = isDm ? 0.96 : 0.95;

        const minX = isDm ? -0.8 : -1.5;
        const maxX = isDm ? cols - 0.2 : cols + 0.5;
        const minZ = isDm ? -0.8 : -1.5;
        const maxZ = isDm ? rows - 0.2 : rows + 0.5;

        const checkPoints = [
          { x: minX, y: 1.05, z: minZ },
          { x: centerX, y: 1.05, z: minZ },
          { x: maxX, y: 1.05, z: minZ },
          { x: minX, y: 1.05, z: maxZ },
          { x: centerX, y: 1.05, z: maxZ },
          { x: maxX, y: 1.05, z: maxZ },
          { x: minX, y: 1.05, z: centerZ },
          { x: maxX, y: 1.05, z: centerZ },
          { x: minX, y: 0.0, z: minZ },
          { x: maxX, y: 0.0, z: maxZ },
        ];

        let maxRequiredDistance = 0;
        for (let i = 0; i < checkPoints.length; i++) {
          const pt = checkPoints[i];
          const dx = pt.x - centerX;
          const dy = pt.y - 0.2;
          const dz = pt.z - centerZ;

          const forwardOffset = dy * sinPitch + dz * cosPitch;
          const yCam = Math.abs(dy * cosPitch - dz * sinPitch);
          const reqDistV = yCam / (marginV * tanV) + forwardOffset;

          const xCam = Math.abs(dx);
          const reqDistH = xCam / (marginH * tanV * aspect) + forwardOffset;

          const ptDist = Math.max(reqDistV, reqDistH);
          if (ptDist > maxRequiredDistance) {
            maxRequiredDistance = ptDist;
          }
        }
        this.cachedOverviewDist = maxRequiredDistance;
      }

      if (this.overviewCameraDirty) {
        const distance = this.cachedOverviewDist;
        camera.position.set(centerX, distance * sinPitch, centerZ + distance * cosPitch);
        camera.lookAt(centerX, 0.2, centerZ);
        dirLight.position.set(centerX + 8, 26, centerZ + 14);
        dirLight.target.position.set(centerX, 0, centerZ);
        dirLight.target.updateMatrixWorld();
        this.overviewCameraDirty = false;
      }
    } else if (this.cameraMode === 'tactical') {
      const rawFocusX = p1 ? p1.x : centerX;
      const rawFocusZ = p1 ? p1.y : centerZ;

      const marginX = 4.0;
      const marginZ = 3.5;
      const clampedX = Math.max(marginX, Math.min(cols - marginX - 1, rawFocusX));
      const clampedZ = Math.max(marginZ, Math.min(rows - marginZ - 1, rawFocusZ));
      this.targetFocus.set(clampedX, 0, clampedZ);

      this.cameraFocus.lerp(this.targetFocus, Math.min(1.0, deltaTime * 8.0));

      const camY = 12.5;
      const camZ = 8.2;
      camera.position.set(this.cameraFocus.x, camY, this.cameraFocus.z + camZ);
      camera.lookAt(this.cameraFocus.x, 0.35, this.cameraFocus.z);

      dirLight.position.set(this.cameraFocus.x + 8, 24, this.cameraFocus.z + 14);
      dirLight.target.position.set(this.cameraFocus.x, 0, this.cameraFocus.z);
      dirLight.target.updateMatrixWorld();
    } else {
      const rawFocusX = p1 ? p1.x : centerX;
      const rawFocusZ = p1 ? p1.y : centerZ;

      const marginX = 2.5;
      const marginZ = 2.0;
      const clampedX = Math.max(marginX, Math.min(cols - marginX - 1, rawFocusX));
      const clampedZ = Math.max(marginZ, Math.min(rows - marginZ - 1, rawFocusZ));
      this.targetFocus.set(clampedX, 0, clampedZ);

      this.cameraFocus.lerp(this.targetFocus, Math.min(1.0, deltaTime * 8.5));

      const camY = 7.5;
      const camZ = 5.0;
      camera.position.set(this.cameraFocus.x, camY, this.cameraFocus.z + camZ);
      camera.lookAt(this.cameraFocus.x, 0.35, this.cameraFocus.z);

      dirLight.position.set(this.cameraFocus.x + 6, 18, this.cameraFocus.z + 10);
      dirLight.target.position.set(this.cameraFocus.x, 0, this.cameraFocus.z);
      dirLight.target.updateMatrixWorld();
    }
  }
}
