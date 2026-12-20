import * as THREE from 'three';
import { GameState } from '../../game/logic';
import { GRID_COLS, GRID_ROWS } from '../../game/constants';

export type CameraMode = 'action' | 'tactical' | 'far' | 'overview';

export class CameraController {
  public cameraMode: CameraMode = 'overview';
  public targetPlayerId: number | null = null;
  public storyAutoFitArenaCamera = true;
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

  public setStoryAutoFitArenaCamera(enabled: boolean): void {
    this.storyAutoFitArenaCamera = enabled;
  }

  public setTargetPlayerId(playerId: number | null): void {
    this.targetPlayerId = playerId;
  }

  public cycleMode(): CameraMode {
    if (this.cameraMode === 'overview') this.cameraMode = 'far';
    else if (this.cameraMode === 'far') this.cameraMode = 'tactical';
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

  private computeBoundsFitDistance(
    camera: THREE.PerspectiveCamera,
    aspect: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    pitchRad: number,
    marginV: number,
    marginH: number,
    topY = 1.4
  ): { cx: number; cz: number; dist: number } {
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const sinPitch = Math.sin(pitchRad);
    const cosPitch = Math.cos(pitchRad);
    const tanV = Math.tan(((camera.fov * Math.PI) / 180) * 0.5);
    const safeAspect = Math.max(0.55, aspect);

    const pts = [
      { x: minX, y: topY, z: minZ },
      { x: maxX, y: topY, z: minZ },
      { x: minX, y: topY, z: maxZ },
      { x: maxX, y: topY, z: maxZ },
      { x: minX, y: 0, z: minZ },
      { x: maxX, y: 0, z: maxZ },
      { x: cx, y: topY, z: minZ },
      { x: cx, y: 0, z: maxZ },
    ];
    let maxDist = 0;
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const dx = pt.x - cx;
      const dy = pt.y - 0.2;
      const dz = pt.z - cz;
      const forwardOffset = dy * sinPitch + dz * cosPitch;
      const yCam = Math.abs(dy * cosPitch - dz * sinPitch);
      const reqV = yCam / (marginV * tanV) + forwardOffset;
      const reqH = Math.abs(dx) / (marginH * tanV * safeAspect) + forwardOffset;
      const d = Math.max(reqV, reqH);
      if (d > maxDist) maxDist = d;
    }
    return { cx, cz, dist: maxDist };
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

    // Story Mode Cinematic Cameras & Canvas-Clamped Exploration
    if (state.story) {
      const st = state.story;
      if (!st.isShipInterior && this.cameraMode === 'overview') {
        this.cameraMode = 'far';
      }
      if (
        st.phase === 'landing' ||
        st.phase === 'boarding' ||
        st.phase === 'takeoff' ||
        st.phase === 'ready_for_bridge' ||
        st.phase === 'ready_for_sector'
      ) {
        const shipFocusX = st.ship.x + st.ship.forwardOffset * 0.85;
        const shipFocusY = Math.max(0.55, st.ship.altitude * 0.65);
        const shipFocusZ = st.ship.y;
        const dampAlpha = 1 - Math.exp(-6.5 * Math.min(0.1, Math.max(0.001, deltaTime)));

        this.targetFocus.set(shipFocusX, shipFocusY, shipFocusZ);
        this.cameraFocus.lerp(this.targetFocus, dampAlpha);

        const camDistY = st.phase === 'takeoff' ? 7.4 : st.phase === 'landing' ? 5.4 : 6.4;
        const camDistZ = st.phase === 'takeoff' ? 11.8 : st.phase === 'landing' ? 8.2 : 9.4;
        const desiredX = this.cameraFocus.x + (st.phase === 'takeoff' ? -3.2 : 1.4);
        const desiredY = this.cameraFocus.y + camDistY;
        const desiredZ = this.cameraFocus.z + camDistZ;

        camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, dampAlpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, dampAlpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredZ, dampAlpha);
        camera.lookAt(this.cameraFocus);

        dirLight.position.set(this.cameraFocus.x + 8, 22, this.cameraFocus.z + 12);
        dirLight.target.position.set(this.cameraFocus.x, 0, this.cameraFocus.z);
        dirLight.target.updateMatrixWorld();
        return;
      }

      if (!st.isShipInterior && st.boss.defeating && !st.boss.defeated) {
        const b = st.boss;
        const elapsed = b.defeatTimer;
        const dampAlpha = 1 - Math.exp(-5.4 * Math.min(0.1, Math.max(0.001, deltaTime)));
        this.targetFocus.set(b.x, 1.05, b.y);
        this.cameraFocus.lerp(this.targetFocus, dampAlpha);
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, b.x - 2.6, dampAlpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 4.9, dampAlpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, b.y + 7.2, dampAlpha);

        let shakeX = 0;
        let shakeY = 0;
        if (elapsed >= 0.45) {
          const decay = Math.max(0, 1 - (elapsed - 0.45) / 1.15);
          const boomAmp = 0.34 * decay * decay;
          shakeX = Math.sin(elapsed * 85) * boomAmp;
          shakeY = Math.cos(elapsed * 72) * boomAmp;
        }
        camera.position.x += shakeX;
        camera.position.y += shakeY;
        camera.lookAt(this.cameraFocus.x + shakeX * 0.35, this.cameraFocus.y + shakeY * 0.35, this.cameraFocus.z);

        dirLight.position.set(b.x + 6, 18, b.y + 10);
        dirLight.target.position.set(b.x, 0, b.y);
        dirLight.target.updateMatrixWorld();
        return;
      }

      // Giant Mothership Full-Base Overview Camera (fits 25x25 square surface deck, North Bomber-One pad & capital hull!)
      if (st.isShipInterior && this.cameraMode === 'overview') {
        const pitchRad = (53 * Math.PI) / 180;
        const sinP = Math.sin(pitchRad);
        const cosP = Math.cos(pitchRad);
        const fit = this.computeBoundsFitDistance(
          camera,
          aspect,
          -9.5,
          cols + 8.5,
          -11.5,
          rows + 6.5,
          pitchRad,
          aspect >= 1.0 ? 0.90 : 0.86,
          0.94,
          3.6
        );
        const alpha = 1 - Math.exp(-7.0 * Math.min(0.1, Math.max(0.001, deltaTime)));
        this.targetFocus.set(fit.cx, 0.3, fit.cz);
        this.cameraFocus.lerp(this.targetFocus, alpha);

        const desiredX = fit.cx;
        const desiredY = fit.dist * sinP;
        const desiredZ = fit.cz + fit.dist * cosP;
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, alpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, alpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredZ, alpha);
        camera.lookAt(this.cameraFocus);

        dirLight.position.set(fit.cx + 8, 28, fit.cz + 14);
        dirLight.target.position.set(fit.cx, 0, fit.cz);
        dirLight.target.updateMatrixWorld();
        return;
      }

      // Story Battle Arena Auto-Fit Camera (smoothly frames ALL four extremities of the arena!)
      if (!st.isShipInterior && st.playerInArena && this.storyAutoFitArenaCamera && st.arenaBounds) {
        const ab = st.arenaBounds;
        const pitchRad = (56 * Math.PI) / 180;
        const sinP = Math.sin(pitchRad);
        const cosP = Math.cos(pitchRad);
        const fit = this.computeBoundsFitDistance(
          camera,
          aspect,
          ab.minX - 1.2,
          ab.maxX + 1.2,
          ab.minY - 1.2,
          ab.maxY + 1.2,
          pitchRad,
          aspect >= 1.0 ? 0.90 : 0.86,
          0.94,
          2.0
        );
        const alpha = 1 - Math.exp(-5.8 * Math.min(0.1, Math.max(0.001, deltaTime)));
        this.targetFocus.set(fit.cx, 0.25, fit.cz);
        this.cameraFocus.lerp(this.targetFocus, alpha);

        const desiredX = fit.cx;
        const desiredY = fit.dist * sinP;
        const desiredZ = fit.cz + fit.dist * cosP;
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredX, alpha);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredY, alpha);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredZ, alpha);
        camera.lookAt(this.cameraFocus);

        dirLight.position.set(fit.cx + 10, 30, fit.cz + 16);
        dirLight.target.position.set(fit.cx, 0, fit.cz);
        dirLight.target.updateMatrixWorld();
        return;
      }

      // Adaptive local multiplayer camera: smoothly frames ALL active players up to scenario limits
      const activeHumans = state.players.filter(
        (p) => !p.isAi && p.isAlive && !st.boardedPlayerIds.includes(p.id)
      );
      const focusList =
        activeHumans.length > 0
          ? activeHumans
          : state.players.filter((p) => !p.isAi && p.isAlive);

      let minHX = Infinity;
      let maxHX = -Infinity;
      let minHZ = Infinity;
      let maxHZ = -Infinity;
      for (let i = 0; i < focusList.length; i++) {
        const hp = focusList[i];
        if (hp.x < minHX) minHX = hp.x;
        if (hp.x > maxHX) maxHX = hp.x;
        if (hp.y < minHZ) minHZ = hp.y;
        if (hp.y > maxHZ) maxHZ = hp.y;
      }

      const rawFocusX = focusList.length > 0 ? (minHX + maxHX) * 0.5 : p1 ? p1.x : centerX;
      const rawFocusZ = focusList.length > 0 ? (minHZ + maxHZ) * 0.5 : p1 ? p1.y : centerZ;
      const spanX = focusList.length > 1 ? Math.max(0, maxHX - minHX) : 0;
      const spanZ = focusList.length > 1 ? Math.max(0, maxHZ - minHZ) : 0;

      const minWorldX = st.isShipInterior ? 0.2 : -0.5;
      const maxWorldX = st.isShipInterior ? cols - 1.2 : cols - 0.5;
      const minWorldZ = st.isShipInterior ? 0.2 : -0.5;
      const maxWorldZ = st.isShipInterior ? rows - 1.2 : rows - 0.5;
      const worldW = maxWorldX - minWorldX;
      const worldD = maxWorldZ - minWorldZ;

      const isAction = this.cameraMode === 'action';
      const isFar = this.cameraMode === 'far';
      const baseCamY = st.isShipInterior
        ? isAction
          ? 7.4
          : isFar
          ? 16.0
          : 10.6
        : isAction
        ? 8.4
        : isFar
        ? 18.8
        : 12.2;
      const baseCamZ = st.isShipInterior
        ? isAction
          ? 4.9
          : isFar
          ? 10.6
          : 7.0
        : isAction
        ? 5.5
        : isFar
        ? 12.4
        : 8.2;
      const pitchRatio = baseCamZ / baseCamY;
      const vFovTan = Math.tan(((camera.fov * Math.PI) / 180) * 0.5);
      const safeAspect = Math.max(0.6, aspect);

      // Required camera height to frame all active players cleanly with breathing margin
      const padX = st.isShipInterior ? 3.2 : 6.0;
      const padZ = st.isShipInterior ? 3.0 : 5.5;
      const reqSlantW = ((spanX + padX) * 0.5) / (vFovTan * safeAspect * 0.88);
      const reqSlantD = ((spanZ + padZ) * 0.5) / (vFovTan * 0.82);
      const ratioHyp = Math.hypot(1, pitchRatio);
      const reqCamYForPlayers = Math.max(reqSlantW, reqSlantD) / ratioHyp;

      // Maximum camera height that still fits cleanly inside the scenario boundaries
      const maxSlantW = (worldW * 0.5) / (vFovTan * safeAspect * 0.96);
      const maxSlantD = (worldD * 0.5) / (vFovTan * 0.94);
      const maxCamYForWorld = Math.max(baseCamY, Math.min(maxSlantW, maxSlantD) / ratioHyp);

      const targetCamY = st.isShipInterior
        ? Math.min(20.5, Math.max(baseCamY, reqCamYForPlayers))
        : Math.min(maxCamYForWorld, Math.max(baseCamY, reqCamYForPlayers));
      const targetCamZ = targetCamY * pitchRatio;

      const slantDist = Math.hypot(targetCamY, targetCamZ);
      const halfVisW = slantDist * vFovTan * safeAspect;
      const halfVisD = slantDist * vFovTan * (targetCamY / slantDist);

      const marginX = Math.min(halfVisW * 0.90, worldW * 0.49);
      const marginZ = Math.min(halfVisD * 0.92, worldD * 0.49);

      const clampedX = Math.max(minWorldX + marginX, Math.min(maxWorldX - marginX, rawFocusX));
      const clampedZ = Math.max(minWorldZ + marginZ, Math.min(maxWorldZ - marginZ, rawFocusZ));

      this.targetFocus.set(clampedX, 0, clampedZ);
      const alpha = 1 - Math.exp(-8.5 * Math.min(0.1, Math.max(0.001, deltaTime)));
      this.cameraFocus.lerp(this.targetFocus, alpha);

      const curCamY = THREE.MathUtils.lerp(camera.position.y, targetCamY, alpha);
      const curCamZOffset = curCamY * pitchRatio;
      camera.position.set(this.cameraFocus.x, curCamY, this.cameraFocus.z + curCamZOffset);
      camera.lookAt(this.cameraFocus.x, 0.35, this.cameraFocus.z);

      dirLight.position.set(this.cameraFocus.x + 8, 24, this.cameraFocus.z + 14);
      dirLight.target.position.set(this.cameraFocus.x, 0, this.cameraFocus.z);
      dirLight.target.updateMatrixWorld();
      return;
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
    } else if (this.cameraMode === 'tactical' || this.cameraMode === 'far') {
      const rawFocusX = p1 ? p1.x : centerX;
      const rawFocusZ = p1 ? p1.y : centerZ;

      const marginX = this.cameraMode === 'far' ? 5.0 : 4.0;
      const marginZ = this.cameraMode === 'far' ? 4.2 : 3.5;
      const clampedX = Math.max(marginX, Math.min(cols - marginX - 1, rawFocusX));
      const clampedZ = Math.max(marginZ, Math.min(rows - marginZ - 1, rawFocusZ));
      this.targetFocus.set(clampedX, 0, clampedZ);

      this.cameraFocus.lerp(this.targetFocus, Math.min(1.0, deltaTime * 8.0));

      const camY = this.cameraMode === 'far' ? 17.5 : 12.5;
      const camZ = this.cameraMode === 'far' ? 11.4 : 8.2;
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
