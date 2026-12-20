/**
 * MechaBombers - Giant Capital Mothership Base ("NAVE-MÃE ÓRBITA ALPHA")
 *
 * Colossal capital starship cradling a 25x25 square upper surface base deck:
 * - Monumental outer mothership hull: split dreadnought bow prow pointing North (-Z),
 *   swept armored port & starboard wing sponsons with turrets & radiator louvers,
 *   deep armored belly keel, and 4 giant aft ion engine nacelles (-Y/+Z).
 * - North Flight Deck ("PAD-01 · BOMBER-ONE"): unobstructed flight corridor where Bomber-One
 *   lands on the North deck with hydraulic clamps, blast deflectors, Cryo-H2 fuel skids,
 *   and starboard boarding plaza feeding southward into the main deck.
 * - Sunken Mass-Effect-style Central CIC Holo-Command Table (x=12, z=13) with 4 consoles,
 *   spinning orbital star map, and 4 chamfered architectural support columns.
 * - West Tactical Armory & Ordnance Workshop (x=1.4..3.5, z=12..16) with sculpted
 *   3D rifle, beveled Aegis shield, pilot helmet, spare bombs & hovering Holo-Core.
 * - East Quantum Comms & Cryo Med-Bay (x=20.5..23.3, z=12..16) with blinking blade
 *   servers, curved radar console & glass Cryo-Heal stasis capsule.
 * - South Star-Wars-style low-profile observation parapet & hydraulic exit airlock (z=23.6),
 *   keeping camera sightlines 100% open across every bay.
 */

import * as THREE from 'three';
import type { StoryCrewMember, StoryInteriorStation, StoryShipStationId } from '../../game/story/storyTypes';
import {
  STORY_INTERIOR_COLS,
  STORY_INTERIOR_ROWS,
  STORY_STATION_SHIP_POS,
} from '../../game/story/storyWorldGenerator';
import {
  makeBeveledArmorPlateGeo,
  makeBeveledBoxGeo,
  makeCrystalShardGeo,
  makeLatheHullGeo,
  makeSculptMat,
  makeSpokedGearGeo,
  makeTaperedTubeGeo,
} from './storySculptKit';
import { createStoryBotMesh } from './storyBotMesh';

export interface ShipInteriorRefs {
  holoGlobe: THREE.Group;
  holoRingOuter: THREE.Mesh;
  holoConeMat: THREE.MeshBasicMaterial;
  viewportStars: THREE.Group;
  hangarRingMat: THREE.MeshBasicMaterial;
  stationRings: Map<StoryShipStationId, { ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }>;
  crewMeshes: Array<{ group: THREE.Group; basePosY: number; phase: number }>;
  beacons: THREE.Mesh[];
  serverLedMeshes: THREE.Mesh[];
  armoryHolo: THREE.Mesh;
  medCoreMesh: THREE.Mesh;
  conduitMats: THREE.MeshBasicMaterial[];
  engineGlowMeshes: THREE.Mesh[];
  radarDishes: THREE.Group[];
}

interface PairedTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

function finalizeCanvasTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeMothershipHullTextures(repeatX = 4, repeatY = 4): PairedTextureSet {
  const size = 512;
  const dCanvas = document.createElement('canvas');
  dCanvas.width = size;
  dCanvas.height = size;
  const dCtx = dCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const eCanvas = document.createElement('canvas');
  eCanvas.width = size;
  eCanvas.height = size;
  const eCtx = eCanvas.getContext('2d')!;

  const bgGrad = dCtx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, '#1e2c45');
  bgGrad.addColorStop(0.5, '#162238');
  bgGrad.addColorStop(1, '#263754');
  dCtx.fillStyle = bgGrad;
  dCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Subtle brushed aerospace grain
  for (let y = 0; y < size; y += 3) {
    dCtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(2,6,23,0.05)';
    dCtx.fillRect(0, y, size, 1.5);
  }

  // Modular armored plating grid (4x4 asymmetric hull blocks)
  const blocks: Array<[number, number, number, number, string, string]> = [
    [0, 0, 256, 176, '#233452', '#525252'],
    [256, 0, 256, 176, '#1a2740', '#707070'],
    [0, 176, 170, 170, '#18243a', '#7c7c7c'],
    [170, 176, 342, 170, '#273a5a', '#4e4e4e'],
    [0, 346, 300, 166, '#21314c', '#5e5e5e'],
    [300, 346, 212, 166, '#19263e', '#6c6c6c'],
  ];

  for (const [bx, by, bw, bh, fill, rough] of blocks) {
    dCtx.fillStyle = fill;
    dCtx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);
    rCtx.fillStyle = rough;
    rCtx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);

    // Recessed panel groove in diffuse + bump
    dCtx.strokeStyle = '#090f1d';
    dCtx.lineWidth = 5;
    dCtx.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);
    bCtx.strokeStyle = '#202020';
    bCtx.lineWidth = 6;
    bCtx.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);

    // Machined edge chamfer highlight
    dCtx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    dCtx.lineWidth = 2;
    dCtx.strokeRect(bx + 8, by + 8, bw - 16, bh - 16);
    bCtx.strokeStyle = '#c8c8c8';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(bx + 8, by + 8, bw - 16, bh - 16);

    // Corner rivets
    for (const [rx, ry] of [
      [bx + 18, by + 18],
      [bx + bw - 18, by + 18],
      [bx + 18, by + bh - 18],
      [bx + bw - 18, by + bh - 18],
    ]) {
      bCtx.fillStyle = '#e8e8e8';
      bCtx.beginPath();
      bCtx.arc(rx, ry, 3.8, 0, Math.PI * 2);
      bCtx.fill();
      dCtx.fillStyle = '#64748b';
      dCtx.beginPath();
      dCtx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      dCtx.fill();
    }
  }

  // Subtle gold/cyan fleet trim accents & running slit windows
  dCtx.fillStyle = '#f59e0b';
  dCtx.fillRect(14, 152, 110, 6);
  dCtx.fillStyle = '#38bdf8';
  dCtx.fillRect(280, 324, 180, 5);
  eCtx.fillStyle = '#0ea5e9';
  eCtx.fillRect(280, 324, 180, 5);

  return {
    map: finalizeCanvasTex(dCanvas, true, repeatX, repeatY),
    bumpMap: finalizeCanvasTex(bCanvas, false, repeatX, repeatY),
    roughnessMap: finalizeCanvasTex(rCanvas, false, repeatX, repeatY),
    emissiveMap: finalizeCanvasTex(eCanvas, true, repeatX, repeatY),
  };
}

function makeDeckPlateTextures(repeat = 6): PairedTextureSet {
  const size = 512;
  const dCanvas = document.createElement('canvas');
  dCanvas.width = size;
  dCanvas.height = size;
  const ctx = dCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#2c3d59');
  grad.addColorStop(0.5, '#202e46');
  grad.addColorStop(1, '#314463');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#626262';
  rCtx.fillRect(0, 0, size, size);

  // Grating louvers on alternating quadrants
  for (let gx = 42; gx < size / 2 - 40; gx += 18) {
    ctx.fillStyle = 'rgba(8, 15, 29, 0.42)';
    ctx.fillRect(gx, 44, 8, size / 2 - 88);
    ctx.fillRect(gx + size / 2, size / 2 + 44, 8, size / 2 - 88);

    bCtx.fillStyle = '#363636';
    bCtx.fillRect(gx, 44, 8, size / 2 - 88);
    bCtx.fillRect(gx + size / 2, size / 2 + 44, 8, size / 2 - 88);

    rCtx.fillStyle = '#a8a8a8';
    rCtx.fillRect(gx, 44, 8, size / 2 - 88);
    rCtx.fillRect(gx + size / 2, size / 2 + 44, 8, size / 2 - 88);
  }

  // Brushed floor alloy micro-lines
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, y, size, 1.5);
  }

  // 2x2 chamfered deck tiles
  ctx.strokeStyle = '#09111f';
  ctx.lineWidth = 7;
  ctx.strokeRect(3, 3, size - 6, size - 6);
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  bCtx.strokeStyle = '#1e1e1e';
  bCtx.lineWidth = 8;
  bCtx.strokeRect(3, 3, size - 6, size - 6);
  bCtx.beginPath();
  bCtx.moveTo(size / 2, 0);
  bCtx.lineTo(size / 2, size);
  bCtx.moveTo(0, size / 2);
  bCtx.lineTo(size, size / 2);
  bCtx.stroke();

  // Inner bright metallic trim bevels
  ctx.strokeStyle = 'rgba(148, 210, 252, 0.18)';
  ctx.lineWidth = 2;
  for (const [qx, qy] of [
    [11, 11],
    [size / 2 + 11, 11],
    [11, size / 2 + 11],
    [size / 2 + 11, size / 2 + 11],
  ]) {
    ctx.strokeRect(qx, qy, size / 2 - 22, size / 2 - 22);
    bCtx.strokeStyle = '#cfcfcf';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(qx, qy, size / 2 - 22, size / 2 - 22);
  }

  // Anchor bolts
  const offsets = [22, size / 2 - 22, size / 2 + 22, size - 22];
  for (const rx of offsets) {
    for (const ry of offsets) {
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
      ctx.fill();
      bCtx.fillStyle = '#f2f2f2';
      bCtx.beginPath();
      bCtx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      bCtx.fill();
    }
  }

  return {
    map: finalizeCanvasTex(dCanvas, true, repeat, repeat),
    bumpMap: finalizeCanvasTex(bCanvas, false, repeat, repeat),
    roughnessMap: finalizeCanvasTex(rCanvas, false, repeat, repeat),
  };
}

function makeBulkheadWallTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = w;
  diffCanvas.height = h;
  const ctx = diffCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, w, h);

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const eCtx = emCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#364968');
  grad.addColorStop(0.55, '#27364f');
  grad.addColorStop(0.84, '#1b263b');
  grad.addColorStop(1, '#0f172a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const colW = w / 4;
  for (let i = 0; i < 4; i++) {
    const x = i * colW;
    ctx.strokeStyle = '#0a111f';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 2, 8, colW - 4, h - 42);
    bCtx.strokeStyle = '#262626';
    bCtx.lineWidth = 5;
    bCtx.strokeRect(x + 2, 8, colW - 4, h - 42);

    // Upper recessed light slit
    ctx.fillStyle = '#141e30';
    ctx.fillRect(x + 18, 26, colW - 36, 14);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(x + 22, 30, colW - 44, 6);
    eCtx.fillStyle = '#38bdf8';
    eCtx.fillRect(x + 22, 30, colW - 44, 6);

    // Mid angular intake louvers
    for (let vy = 72; vy < 142; vy += 14) {
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(x + 22, vy, colW - 44, 8);
      bCtx.fillStyle = '#2e2e2e';
      bCtx.fillRect(x + 22, vy, colW - 44, 8);
    }

    // Accent strip
    ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f59e0b';
    ctx.fillRect(x + 16, h - 54, colW - 32, 6);
    eCtx.fillStyle = i % 2 === 0 ? '#0284c7' : '#d97706';
    eCtx.fillRect(x + 16, h - 54, colW - 32, 5);
  }

  // Lower hazard kickplate
  ctx.fillStyle = '#facc15';
  for (let sx = -h; sx < w + h; sx += 36) {
    ctx.beginPath();
    ctx.moveTo(sx, h - 22);
    ctx.lineTo(sx + 16, h - 22);
    ctx.lineTo(sx + 34, h);
    ctx.lineTo(sx + 18, h);
    ctx.closePath();
    ctx.fill();
  }

  return {
    map: finalizeCanvasTex(diffCanvas, true, 5, 1),
    bumpMap: finalizeCanvasTex(bumpCanvas, false, 5, 1),
    emissiveMap: finalizeCanvasTex(emCanvas, true, 5, 1),
  };
}

function makeCargoCrateTexture(accentHex = '#f59e0b', label = 'CRATE-04'): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#475569';
  ctx.fillRect(22, 22, size - 44, size - 44);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, size - 40, size - 40);

  ctx.fillStyle = accentHex;
  ctx.fillRect(22, 48, size - 44, 24);
  ctx.fillRect(22, size - 68, size - 44, 16);

  ctx.fillStyle = '#94a3b8';
  for (const [cx, cy] of [
    [14, 14],
    [size - 32, 14],
    [14, size - 32],
    [size - 32, size - 32],
  ]) {
    ctx.fillRect(cx, cy, 18, 18);
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, size / 2, 61);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px monospace';
  ctx.fillText('ORBITA ALPHA', size / 2, size / 2 + 8);

  return finalizeCanvasTex(canvas, true, 1, 1);
}

function makeFuelTankTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createLinearGradient(0, 0, size, 0);
  g.addColorStop(0, '#1e3a8a');
  g.addColorStop(0.5, '#2563eb');
  g.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 36, size, 18);
  ctx.fillRect(0, size - 54, size, 18);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CRYO-H2', size / 2, size / 2);

  return finalizeCanvasTex(canvas, true, 1, 1);
}

function makeConsoleUiTexture(kind: 'armory' | 'comms' | 'holo' | 'tactical'): THREE.CanvasTexture {
  const w = 256;
  const h = 160;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#061224';
  ctx.fillRect(0, 0, w, h);

  const accent =
    kind === 'armory'
      ? '#38bdf8'
      : kind === 'comms'
      ? '#34d399'
      : kind === 'tactical'
      ? '#fb923c'
      : '#facc15';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.fillStyle = accent;
  ctx.fillRect(14, 14, w - 28, 16);

  if (kind === 'armory') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i === 1 ? '#facc15' : '#38bdf8';
      ctx.fillRect(20, 46 + i * 24, 65 + ((i * 47) % 120), 12);
    }
    ctx.strokeStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(204, 96, 30, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'comms') {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 18; x < w - 18; x += 10) {
      const y = 92 + Math.sin(x * 0.14) * 28;
      if (x === 18) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (kind === 'tactical') {
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(20, 46, 108, 92);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(185, 92, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(34, 64, 80, 12);
    ctx.fillRect(34, 88, 56, 12);
    ctx.fillRect(34, 112, 70, 12);
  } else {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, 92, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, 92, 22, 0, Math.PI * 2);
    ctx.stroke();
  }

  return finalizeCanvasTex(canvas, true, 1, 1);
}

function makeHazardTexture(repeatX = 4, repeatY = 1): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#facc15';
  for (let i = -size; i < size * 2; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i + 24 + size, size);
    ctx.lineTo(i + size, size);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeCanvasTex(canvas, true, repeatX, repeatY);
}

function makePadStencilTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, 490);
  g.addColorStop(0, '#324463');
  g.addColorStop(0.75, '#243248');
  g.addColorStop(1, '#131c2e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 490, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 18;
  ctx.setLineDash([42, 26]);
  ctx.beginPath();
  ctx.arc(cx, cy, 412, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx - 320, cy);
  ctx.lineTo(cx + 320, cy);
  ctx.moveTo(cx, cy - 320);
  ctx.lineTo(cx, cy + 320);
  ctx.stroke();

  ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
  ctx.font = '900 42px "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAD-01  ·  BOMBER-ONE', cx, cy + 286);

  ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText('NORTH FLIGHT DECK', cx, cy - 286);

  return finalizeCanvasTex(canvas, true, 1, 1);
}

function makeFloorDecalTexture(title: string, subtitle: string, accent: string): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(9, 17, 32, 0.72)';
  ctx.fillRect(8, 8, w - 16, h - 16);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = accent;
  ctx.font = '900 32px "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, h * 0.42);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(subtitle, w / 2, h * 0.74);

  return finalizeCanvasTex(canvas, true, 1, 1);
}

function makeDeepSpaceViewportTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.45, '#0b1838');
  bg.addColorStop(1, '#120d2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const neb1 = ctx.createRadialGradient(w * 0.28, h * 0.45, 20, w * 0.28, h * 0.45, 260);
  neb1.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  neb1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, w, h);

  const neb2 = ctx.createRadialGradient(w * 0.74, h * 0.62, 18, w * 0.74, h * 0.62, 240);
  neb2.addColorStop(0, 'rgba(168, 85, 247, 0.36)');
  neb2.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 160; i++) {
    const sx = (i * 197 + 43) % w;
    const sy = (i * 113 + 29) % h;
    const sr = i % 11 === 0 ? 2.4 : i % 4 === 0 ? 1.5 : 0.9;
    ctx.fillStyle = i % 7 === 0 ? '#7dd3fc' : i % 9 === 0 ? '#fde68a' : '#f8fafc';
    ctx.globalAlpha = 0.45 + ((i * 31) % 55) / 100;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const px = w * 0.68;
  const py = h * 0.46;
  const pg = ctx.createRadialGradient(px - 28, py - 24, 10, px, py, 82);
  pg.addColorStop(0, '#bae6fd');
  pg.addColorStop(0.55, '#0284c7');
  pg.addColorStop(1, '#082f49');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(px, py, 78, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.24);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.68)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(0, 0, 142, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 162, 32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return finalizeCanvasTex(canvas, true, 1, 1);
}

function makeServerRackTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  for (let row = 0; row < 10; row++) {
    const ry = 12 + row * 23;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(10, ry, w - 20, 18);
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(16, ry + 5, 58, 8);
    const colors = ['#22d3ee', '#34d399', '#facc15', '#38bdf8'];
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = colors[(row + k) % colors.length];
      ctx.fillRect(84 + k * 10, ry + 6, 5, 5);
    }
  }

  return finalizeCanvasTex(canvas, true, 1, 1);
}

function makeShipInsigniaBannerTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f1c33';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(12, 12, w - 24, 8);
  ctx.fillRect(12, h - 20, w - 24, 8);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(16, 28, 18, h - 56);
  ctx.fillRect(w - 34, 28, 18, h - 56);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 44px "Arial Black", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ORBITA ALPHA', w / 2, h / 2 - 4);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '700 18px monospace';
  ctx.fillText('CAPITAL MOTHERSHIP · CVN-01', w / 2, h * 0.76);

  return finalizeCanvasTex(canvas, true, 1, 1);
}

/**
 * Builds a swept trapezoidal capital wing sponson extending along +X (side=1) or -X (side=-1).
 */
function makeMothershipWingGeo(
  side: -1 | 1,
  span: number,
  rootLengthZ: number,
  tipLengthZ: number,
  sweepZ: number,
  height: number
): THREE.BufferGeometry {
  const rFront = -rootLengthZ * 0.5;
  const rBack = rootLengthZ * 0.5;
  const tFront = -tipLengthZ * 0.5 + sweepZ;
  const tBack = tipLengthZ * 0.5 + sweepZ;
  const xTip = side * span;
  const halfH = height * 0.5;
  const tipH = halfH * 0.52;

  const verts = [
    new THREE.Vector3(0, halfH, rFront),
    new THREE.Vector3(0, halfH, rBack),
    new THREE.Vector3(0, -halfH, rBack),
    new THREE.Vector3(0, -halfH, rFront),
    new THREE.Vector3(xTip, tipH - 0.35, tFront),
    new THREE.Vector3(xTip, tipH - 0.35, tBack),
    new THREE.Vector3(xTip, -tipH - 0.35, tBack),
    new THREE.Vector3(xTip, -tipH - 0.35, tFront),
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(a.z * 0.08 + 0.5, Math.abs(a.x) / span, b.z * 0.08 + 0.5, Math.abs(b.x) / span, c.z * 0.08 + 0.5, Math.abs(c.x) / span);
  };
  const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    if (side > 0) {
      pushTri(a, b, c);
      pushTri(a, c, d);
    } else {
      pushTri(a, c, b);
      pushTri(a, d, c);
    }
  };
  pushQuad(verts[0], verts[4], verts[5], verts[1]);
  pushQuad(verts[1], verts[5], verts[6], verts[2]);
  pushQuad(verts[2], verts[6], verts[7], verts[3]);
  pushQuad(verts[3], verts[7], verts[4], verts[0]);
  pushQuad(verts[0], verts[1], verts[2], verts[3]);
  pushQuad(verts[7], verts[6], verts[5], verts[4]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tapered armored bow prow wedge extending northward (-Z).
 */
function makeBowProwGeo(
  widthBase: number,
  widthTip: number,
  lengthZ: number,
  heightBase: number,
  heightTip: number
): THREE.BufferGeometry {
  const hbW = widthBase * 0.5;
  const htW = widthTip * 0.5;
  const hbH = heightBase * 0.5;
  const htH = heightTip * 0.5;
  const verts = [
    // Aft base (z = 0)
    new THREE.Vector3(-hbW, hbH, 0),
    new THREE.Vector3(hbW, hbH, 0),
    new THREE.Vector3(hbW, -hbH, 0),
    new THREE.Vector3(-hbW, -hbH, 0),
    // Forward tip (z = -lengthZ)
    new THREE.Vector3(-htW, htH - 0.3, -lengthZ),
    new THREE.Vector3(htW, htH - 0.3, -lengthZ),
    new THREE.Vector3(htW, -htH - 0.3, -lengthZ),
    new THREE.Vector3(-htW, -htH - 0.3, -lengthZ),
  ];

  const positions: number[] = [];
  const uvs: number[] = [];
  const pushTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(a.x * 0.08 + 0.5, -a.z / lengthZ, b.x * 0.08 + 0.5, -b.z / lengthZ, c.x * 0.08 + 0.5, -c.z / lengthZ);
  };
  const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  pushQuad(verts[0], verts[4], verts[5], verts[1]);
  pushQuad(verts[1], verts[5], verts[6], verts[2]);
  pushQuad(verts[2], verts[6], verts[7], verts[3]);
  pushQuad(verts[3], verts[7], verts[4], verts[0]);
  pushQuad(verts[0], verts[1], verts[2], verts[3]);
  pushQuad(verts[7], verts[6], verts[5], verts[4]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export function createShipInteriorGroup(
  stations: readonly StoryInteriorStation[],
  crew: readonly StoryCrewMember[]
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'story_mothership_base';

  const cols = STORY_INTERIOR_COLS; // 25
  const rows = STORY_INTERIOR_ROWS; // 25
  const centerX = (cols - 1) / 2; // 12
  const centerZ = (rows - 1) / 2; // 12

  // --- Paired Procedural PBR Textures & Materials ---
  const hullTex = makeMothershipHullTextures(5, 5);
  const hullArmorMat = new THREE.MeshStandardMaterial({
    map: hullTex.map,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.045,
    roughnessMap: hullTex.roughnessMap,
    roughness: 0.44,
    metalness: 0.62,
    emissive: 0x0ea5e9,
    emissiveMap: hullTex.emissiveMap,
    emissiveIntensity: 0.9,
  });

  const deckTex = makeDeckPlateTextures(6);
  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex.map,
    bumpMap: deckTex.bumpMap,
    bumpScale: 0.025,
    roughnessMap: deckTex.roughnessMap,
    roughness: 0.42,
    metalness: 0.36,
  });

  const bulkheadMaps = makeBulkheadWallTextures();
  const wallMat = new THREE.MeshStandardMaterial({
    map: bulkheadMaps.map,
    bumpMap: bulkheadMaps.bumpMap,
    bumpScale: 0.032,
    emissive: 0x38bdf8,
    emissiveMap: bulkheadMaps.emissiveMap,
    emissiveIntensity: 0.78,
    roughness: 0.40,
    metalness: 0.42,
  });

  const hazardMat = new THREE.MeshStandardMaterial({
    map: makeHazardTexture(6, 1),
    roughness: 0.56,
    metalness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const padStencilMat = new THREE.MeshStandardMaterial({
    map: makePadStencilTexture(),
    roughness: 0.42,
    metalness: 0.38,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const serverFaceMat = new THREE.MeshStandardMaterial({
    map: makeServerRackTexture(),
    emissive: 0x0f766e,
    emissiveIntensity: 0.55,
    roughness: 0.36,
    metalness: 0.44,
  });

  const crateAmberMat = new THREE.MeshStandardMaterial({
    map: makeCargoCrateTexture('#f59e0b', 'CRATE-04'),
    roughness: 0.48,
    metalness: 0.28,
  });
  const crateCyanMat = new THREE.MeshStandardMaterial({
    map: makeCargoCrateTexture('#38bdf8', 'CRYO-09'),
    roughness: 0.46,
    metalness: 0.30,
  });
  const fuelTankMat = new THREE.MeshStandardMaterial({
    map: makeFuelTankTexture(),
    roughness: 0.32,
    metalness: 0.46,
  });

  const armoryScreenMat = new THREE.MeshBasicMaterial({ map: makeConsoleUiTexture('armory') });
  const commsScreenMat = new THREE.MeshBasicMaterial({ map: makeConsoleUiTexture('comms') });
  const holoScreenMat = new THREE.MeshBasicMaterial({ map: makeConsoleUiTexture('holo') });
  const tacticalScreenMat = new THREE.MeshBasicMaterial({ map: makeConsoleUiTexture('tactical') });
  const viewportMat = new THREE.MeshBasicMaterial({ map: makeDeepSpaceViewportTexture() });
  const bannerMat = new THREE.MeshBasicMaterial({ map: makeShipInsigniaBannerTexture() });

  const ribMat = makeSculptMat(0x475a78, 'riveted_iron', 0.36, 0.54, 0.024);
  const steelDarkMat = makeSculptMat(0x162033, 'riveted_iron', 0.34, 0.60, 0.022);
  const hullNavyMat = makeSculptMat(0x1b2b47, 'imperial_alloy', 0.32, 0.66, 0.022);
  const goldMat = makeSculptMat(0xfacc15, 'gold_carved', 0.22, 0.80, 0.018);

  const trimCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.5,
    roughness: 0.20,
  });
  const trimEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 1.35,
    roughness: 0.20,
  });
  const trimAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.25,
    roughness: 0.22,
  });
  const hangarRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const exhaustCoreMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.90,
  });
  const exhaustPlumeMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // --- Strategic Colored Architectural Lighting ---
  const hangarLight = new THREE.PointLight(0x93c5fd, 5.8, 20, 1.7);
  hangarLight.position.set(STORY_STATION_SHIP_POS.x, 5.5, STORY_STATION_SHIP_POS.y + 0.5);
  root.add(hangarLight);

  const cicLight = new THREE.PointLight(0x38bdf8, 5.6, 18, 1.7);
  cicLight.position.set(12, 3.6, 13);
  root.add(cicLight);

  const armoryLight = new THREE.PointLight(0xfbbf24, 3.6, 12, 1.7);
  armoryLight.position.set(3.2, 2.8, 14);
  root.add(armoryLight);

  const commsLight = new THREE.PointLight(0x34d399, 3.6, 12, 1.7);
  commsLight.position.set(20.8, 2.8, 14);
  root.add(commsLight);

  const sternLight = new THREE.PointLight(0x38bdf8, 4.5, 22, 1.6);
  sternLight.position.set(12, -1.2, rows + 5.5);
  root.add(sternLight);

  // ===========================================================================
  // 1. GIANT CAPITAL MOTHERSHIP EXTERIOR HULL ("NAVE-MÃE ÓRBITA ALPHA")
  // Cradles the entire 25x25 square base deck aboard a monumental capital ship!
  // ===========================================================================
  const mothershipHull = new THREE.Group();
  mothershipHull.name = 'mothership_outer_hull';

  // Upper Carrier Hull Rim & Deep Underbelly Keel beneath the square deck
  const upperHullSkirt = new THREE.Mesh(makeBeveledBoxGeo(cols + 3.2, 0.85, rows + 3.2, 0.16), hullArmorMat);
  upperHullSkirt.position.set(centerX, -0.52, centerZ);
  mothershipHull.add(upperHullSkirt);

  const midBellyHull = new THREE.Mesh(makeBeveledBoxGeo(cols + 6.4, 1.65, rows + 6.0, 0.28), hullNavyMat);
  midBellyHull.position.set(centerX, -1.65, centerZ + 0.6);
  mothershipHull.add(midBellyHull);

  const deepKeel = new THREE.Mesh(makeBeveledBoxGeo(cols - 2.0, 1.75, rows + 9.0, 0.32), steelDarkMat);
  deepKeel.position.set(centerX, -3.15, centerZ + 1.0);
  mothershipHull.add(deepKeel);

  // Running light trim bands hugging the outer armor shoulder
  for (const side of [-1, 1] as const) {
    const rimStrip = new THREE.Mesh(makeBeveledBoxGeo(0.22, 0.18, rows + 2.4, 0.03), trimCyanMat);
    rimStrip.position.set(centerX + side * (cols * 0.5 + 1.65), -0.25, centerZ);
    mothershipHull.add(rimStrip);
  }

  // Twin Split-Mandible Dreadnought Forward Bow Prows (-Z North, z = -1.2 .. -15.5)
  const prowGeo = makeBowProwGeo(8.2, 1.85, 14.5, 2.2, 0.65);
  for (const side of [-1, 1] as const) {
    const prow = new THREE.Mesh(prowGeo, hullArmorMat);
    prow.position.set(centerX + side * 6.8, -0.85, -1.2);
    prow.rotation.y = side * 0.16;
    mothershipHull.add(prow);

    // Bow dorsal spine rib & gold fleet stripe
    const spine = new THREE.Mesh(makeBeveledBoxGeo(1.15, 0.42, 11.8, 0.08), ribMat);
    spine.position.set(centerX + side * 6.1, 0.12, -7.2);
    spine.rotation.y = side * 0.16;
    mothershipHull.add(spine);

    const stripe = new THREE.Mesh(makeBeveledBoxGeo(0.32, 0.14, 10.6, 0.03), goldMat);
    stripe.position.set(centerX + side * 5.3, 0.30, -7.2);
    stripe.rotation.y = side * 0.16;
    mothershipHull.add(stripe);

    // Forward Twin-Barrel Automated Defense Turrets on Bow Shoulders
    const turretGroup = new THREE.Group();
    turretGroup.position.set(centerX + side * 8.0, 0.45, -4.6);
    const tBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.32, 0.48, 10), steelDarkMat);
    turretGroup.add(tBase);
    const tBody = new THREE.Mesh(makeBeveledBoxGeo(1.45, 0.62, 1.65, 0.12), hullNavyMat);
    tBody.position.y = 0.48;
    turretGroup.add(tBody);
    for (const bx of [-0.34, 0.34]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 2.25, 8), ribMat);
      barrel.rotation.x = Math.PI * 0.46;
      barrel.position.set(bx, 0.56, -1.35);
      turretGroup.add(barrel);
    }
    mothershipHull.add(turretGroup);

    // Glowing Forward Bow Sensor Prongs
    const prongPts = [
      new THREE.Vector3(centerX + side * 5.2, -0.45, -14.2),
      new THREE.Vector3(centerX + side * 4.5, -0.35, -16.6),
      new THREE.Vector3(centerX + side * 4.2, -0.25, -18.2),
    ];
    mothershipHull.add(new THREE.Mesh(makeTaperedTubeGeo(prongPts, 0.24, 0.07, 10, 8), trimCyanMat));
  }

  // Forward Center Illuminated Hangar Approach Runway Trench (-Z, x=7..17, z=-1.5..-10.5)
  const approachDeck = new THREE.Mesh(makeBeveledBoxGeo(9.6, 0.68, 9.2, 0.10), hullNavyMat);
  approachDeck.position.set(centerX, -0.78, -5.8);
  mothershipHull.add(approachDeck);

  for (let i = 0; i < 4; i++) {
    const chZ = -2.8 - i * 2.1;
    const ch = new THREE.Mesh(makeBeveledBoxGeo(3.6 - i * 0.35, 0.06, 0.34, 0.02), trimCyanMat);
    ch.position.set(centerX, -0.40, chZ);
    mothershipHull.add(ch);
  }

  // Swept Port & Starboard Outrigger Wing Sponsons (low in North z=1..8 for clear Bomber-One takeoff/landing!)
  const radarDishes: THREE.Group[] = [];
  for (const side of [-1, 1] as const) {
    const wingGeo = makeMothershipWingGeo(side, 11.4, 21.5, 11.5, 4.8, 1.55);
    const wing = new THREE.Mesh(wingGeo, hullArmorMat);
    wing.position.set(centerX + side * (cols * 0.5 + 1.1), -0.88, centerZ + 1.2);
    mothershipHull.add(wing);

    // Wingtip Armored Bumper & Navigation Strobe
    const tipBumper = new THREE.Mesh(makeBeveledBoxGeo(1.25, 1.05, 12.0, 0.14), steelDarkMat);
    tipBumper.position.set(centerX + side * (cols * 0.5 + 12.5), -1.18, centerZ + 6.0);
    mothershipHull.add(tipBumper);

    const navColor = side < 0 ? 0xef4444 : 0x22c55e;
    const navBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 10, 8),
      new THREE.MeshBasicMaterial({ color: navColor })
    );
    navBulb.position.set(centerX + side * (cols * 0.5 + 13.0), -0.58, centerZ + 1.2);
    mothershipHull.add(navBulb);

    // Wing Radiator Heat-Vent Louvers & Mid-Wing Turret
    for (let vi = 0; vi < 4; vi++) {
      const vent = new THREE.Mesh(makeBeveledBoxGeo(2.8, 0.24, 0.85, 0.04), trimAmberMat);
      vent.position.set(centerX + side * (cols * 0.5 + 5.8), -0.18, 9.8 + vi * 2.2);
      mothershipHull.add(vent);
    }

    // Aft Wing Bridge Sensor Tower & Rotating Comm Dish (strictly aft z=16.5 so North takeoff/landing never clips!)
    const towerX = centerX + side * (cols * 0.5 + 3.8);
    const towerZ = 17.5;
    const towerBase = new THREE.Mesh(makeBeveledBoxGeo(2.6, 2.2, 4.4, 0.15), hullNavyMat);
    towerBase.position.set(towerX, 0.45, towerZ);
    mothershipHull.add(towerBase);

    const bridgeCrown = new THREE.Mesh(makeBeveledBoxGeo(2.1, 0.68, 3.2, 0.10), ribMat);
    bridgeCrown.position.set(towerX, 1.80, towerZ);
    mothershipHull.add(bridgeCrown);

    const bridgeSlit = new THREE.Mesh(makeBeveledBoxGeo(2.22, 0.20, 2.2, 0.02), trimCyanMat);
    bridgeSlit.position.set(towerX, 1.82, towerZ);
    mothershipHull.add(bridgeSlit);

    const dishGrp = new THREE.Group();
    dishGrp.position.set(towerX, 2.35, towerZ);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.85, 8), steelDarkMat);
    mast.position.y = 0.42;
    dishGrp.add(mast);
    const dish = new THREE.Mesh(
      makeLatheHullGeo([[0.08, 0], [0.55, 0.14], [0.92, 0.36]], 14),
      goldMat
    );
    dish.position.y = 0.92;
    dish.rotation.x = 0.65;
    dishGrp.add(dish);
    mothershipHull.add(dishGrp);
    radarDishes.push(dishGrp);

    // Hull Nameplate Banner ("ORBITA ALPHA") flanking mid-ship hull
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.6), bannerMat);
    plaque.position.set(centerX + side * (cols * 0.5 + 1.66), -0.32, 16.5);
    plaque.rotation.y = side * Math.PI * 0.5;
    mothershipHull.add(plaque);
  }

  // Colossal Aft Ion Engine Nacelle Bank (+Z South, z = 25 .. 33.5, low y = -1.6 so South camera never obscured!)
  const engineGlowMeshes: THREE.Mesh[] = [];
  const sternBridge = new THREE.Mesh(makeBeveledBoxGeo(cols + 1.8, 1.45, 5.2, 0.22), hullArmorMat);
  sternBridge.position.set(centerX, -1.25, rows + 1.6);
  mothershipHull.add(sternBridge);

  const nacelleCowlGeo = makeLatheHullGeo(
    [[0.75, 0], [1.48, 0.6], [1.56, 2.8], [1.28, 4.6], [1.05, 5.2]],
    18
  );
  nacelleCowlGeo.rotateX(Math.PI / 2);

  for (const exOffset of [-8.2, -3.4, 3.4, 8.2]) {
    const ex = centerX + exOffset;
    const ez = rows + 2.2;
    const cowl = new THREE.Mesh(nacelleCowlGeo, hullNavyMat);
    cowl.position.set(ex, -1.35, ez);
    mothershipHull.add(cowl);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.16, 10, 22), trimCyanMat);
    ring.position.set(ex, -1.35, ez + 5.15);
    mothershipHull.add(ring);

    const core = new THREE.Mesh(new THREE.CircleGeometry(1.04, 20), exhaustCoreMat);
    core.position.set(ex, -1.35, ez + 5.12);
    mothershipHull.add(core);
    engineGlowMeshes.push(core);

    const plumeGeo = new THREE.ConeGeometry(1.18, 5.8, 16, 1, true);
    plumeGeo.rotateX(Math.PI / 2);
    plumeGeo.translate(0, 0, 2.9);
    const plume = new THREE.Mesh(plumeGeo, exhaustPlumeMat);
    plume.position.set(ex, -1.35, ez + 5.2);
    mothershipHull.add(plume);
    engineGlowMeshes.push(plume);
  }

  root.add(mothershipHull);

  // ===========================================================================
  // 2. SQUARE 25x25 SURFACE BASE DECK & SUB-FLOOR COOLANT CONDUITS
  // ===========================================================================
  const deckW = cols - 0.8;
  const deckD = rows - 0.8;
  const mainDeck = new THREE.Mesh(makeBeveledBoxGeo(deckW, 0.44, deckD, 0.08), deckMat);
  mainDeck.position.set(centerX, -0.22, centerZ);
  mainDeck.receiveShadow = true;
  root.add(mainDeck);

  // Outer perimeter beveled gold/cyan safety apron trim around square deck
  for (const side of [-1, 1] as const) {
    const trimV = new THREE.Mesh(makeBeveledBoxGeo(0.24, 0.06, deckD - 0.4, 0.02), ribMat);
    trimV.position.set(centerX + side * (deckW * 0.5 - 0.15), 0.02, centerZ);
    root.add(trimV);
  }

  const conduitMats: THREE.MeshBasicMaterial[] = [];
  const addFloorConduit = (
    x: number,
    z: number,
    len: number,
    width: number,
    horizontal: boolean,
    color: number
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    conduitMats.push(mat);
    const bar = new THREE.Mesh(
      makeBeveledBoxGeo(horizontal ? len : width, 0.028, horizontal ? width : len, 0.008),
      mat
    );
    bar.position.set(x, 0.025, z);
    root.add(bar);
  };

  // Sub-floor glowing energy lines linking North Flight Deck, Central CIC, Armory, Med-Bay, and South Airlock
  addFloorConduit(12, 10.0, 4.4, 0.16, false, 0x38bdf8); // Flight deck -> CIC
  addFloorConduit(12, 18.2, 6.4, 0.16, false, 0xef4444); // CIC -> Airlock
  addFloorConduit(7.2, 13.5, 6.8, 0.15, true, 0xfbbf24);  // CIC -> West Armory
  addFloorConduit(16.8, 13.5, 6.8, 0.15, true, 0x34d399); // CIC -> East Med-Bay

  // Floor zone stencil decals
  const cicDecal = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.95),
    new THREE.MeshBasicMaterial({
      map: makeFloorDecalTexture('CIC COMMAND', 'CENTRAL HOLO-BRIDGE', '#38bdf8'),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    })
  );
  cicDecal.rotation.x = -Math.PI / 2;
  cicDecal.position.set(12, 0.056, 15.8);
  root.add(cicDecal);

  // ===========================================================================
  // 3. NORTH FLIGHT DECK (PAD-01 · BOMBER-ONE) & SUPPLY BAYS (x=12, z=4.5)
  // ===========================================================================
  const shipX = STORY_STATION_SHIP_POS.x;
  const shipZ = STORY_STATION_SHIP_POS.y;

  const padBase = new THREE.Mesh(new THREE.CylinderGeometry(4.25, 4.65, 0.09, 16), steelDarkMat);
  padBase.position.set(shipX, 0.045, shipZ);
  padBase.receiveShadow = true;
  root.add(padBase);

  const padTopDisc = new THREE.Mesh(new THREE.CircleGeometry(4.08, 48), padStencilMat);
  padTopDisc.rotation.x = -Math.PI / 2;
  padTopDisc.position.set(shipX, 0.092, shipZ);
  padTopDisc.receiveShadow = true;
  root.add(padTopDisc);

  const padOuterRing = new THREE.Mesh(new THREE.RingGeometry(3.72, 4.04, 48), hangarRingMat);
  padOuterRing.rotation.x = -Math.PI / 2;
  padOuterRing.position.set(shipX, 0.100, shipZ);
  root.add(padOuterRing);

  // Starboard (+Z) Boarding Plaza & Approach Bridge feeding directly South to Central CIC
  const boardingApron = new THREE.Mesh(makeBeveledBoxGeo(2.6, 0.05, 2.8, 0.015), ribMat);
  boardingApron.position.set(STORY_STATION_SHIP_POS.rampX, 0.025, 8.2);
  boardingApron.receiveShadow = true;
  root.add(boardingApron);

  for (const sx of [-1.18, 1.18]) {
    const strip = new THREE.Mesh(makeBeveledBoxGeo(0.09, 0.055, 2.65, 0.01), trimCyanMat);
    strip.position.set(STORY_STATION_SHIP_POS.rampX + sx, 0.036, 8.2);
    root.add(strip);
  }

  // Hydraulic Docking Clamps & North Blast Deflector Shield (aligned clear of boarding ramp)
  for (const side of [-1, 1] as const) {
    const clampBase = new THREE.Mesh(makeBeveledBoxGeo(0.84, 0.42, 0.64, 0.06), ribMat);
    clampBase.position.set(shipX + side * 3.85, 0.21, shipZ - 2.35);
    root.add(clampBase);

    const clampArm = new THREE.Mesh(makeBeveledArmorPlateGeo(0.38, 0.85, 0.16, 0.72), goldMat);
    clampArm.position.set(shipX + side * 3.55, 0.68, shipZ - 2.18);
    clampArm.rotation.z = side * 0.34;
    clampArm.rotation.y = side * -0.45;
    root.add(clampArm);
  }

  // Angled Jet Blast Deflectors behind pad along North bulkhead
  for (const dx of [-2.2, 0, 2.2]) {
    const blastFrame = new THREE.Mesh(makeBeveledBoxGeo(1.75, 0.78, 0.45, 0.06), steelDarkMat);
    blastFrame.position.set(shipX + dx, 0.39, 1.15);
    blastFrame.rotation.x = 0.28;
    root.add(blastFrame);
    const hazardCap = new THREE.Mesh(makeBeveledBoxGeo(1.65, 0.14, 0.48, 0.03), hazardMat);
    hazardCap.position.set(shipX + dx, 0.76, 1.24);
    hazardCap.rotation.x = 0.28;
    root.add(hazardCap);
  }

  // Perimeter Flight Deck Beacons (skipping South starboard boarding opening)
  const beacons: THREE.Mesh[] = [];
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI * 0.125;
    if (Math.sin(ang) > 0.65 && Math.cos(ang) > -0.15) continue;
    const bx = shipX + Math.cos(ang) * 4.25;
    const bz = shipZ + Math.sin(ang) * 4.25;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.15, 0.36, 8), steelDarkMat);
    post.position.set(bx, 0.18, bz);
    root.add(post);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), beaconMat);
    bulb.position.set(bx, 0.41, bz);
    root.add(bulb);
    beacons.push(bulb);
  }

  // North-West (x=2..4, z=2..3) & North-East (x=20..22, z=2..3) Cryo-H2 Tank Skids + Stenciled Crates
  // Matches `isNorthSupplyBay` collision in `storyWorldGenerator.ts` 1:1!
  const fuelTankGeo = makeLatheHullGeo(
    [[0.04, -0.78], [0.36, -0.66], [0.42, -0.48], [0.42, 0.48], [0.36, 0.66], [0.04, 0.78]],
    16
  );
  fuelTankGeo.rotateZ(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    const tankX = side < 0 ? 2.85 : 21.15;
    const tankZ = 2.45;

    const skid = new THREE.Mesh(makeBeveledBoxGeo(1.75, 0.22, 1.15, 0.05), steelDarkMat);
    skid.position.set(tankX, 0.11, tankZ);
    root.add(skid);

    const tank = new THREE.Mesh(fuelTankGeo, fuelTankMat);
    tank.position.set(tankX, 0.56, tankZ);
    tank.castShadow = true;
    root.add(tank);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.04, 8, 18), goldMat);
    collar.rotation.y = Math.PI / 2;
    collar.position.set(tankX, 0.56, tankZ);
    root.add(collar);

    const hosePts = [
      new THREE.Vector3(tankX, 0.46, tankZ + 0.55),
      new THREE.Vector3(tankX + side * -0.55, 0.10, tankZ + 1.05),
      new THREE.Vector3(tankX + side * -1.45, 0.08, tankZ + 1.45),
    ];
    root.add(new THREE.Mesh(makeTaperedTubeGeo(hosePts, 0.07, 0.07, 12, 8), steelDarkMat));

    const crateBaseX = side < 0 ? 3.45 : 20.55;
    const crateZ = 3.18;
    const pallet = new THREE.Mesh(makeBeveledBoxGeo(1.85, 0.10, 0.96, 0.025), steelDarkMat);
    pallet.position.set(crateBaseX, 0.05, crateZ);
    root.add(pallet);

    const c1 = new THREE.Mesh(makeBeveledBoxGeo(0.92, 0.84, 0.84, 0.06), crateAmberMat);
    c1.position.set(crateBaseX - side * 0.35, 0.50, crateZ);
    c1.castShadow = true;
    root.add(c1);

    const c2 = new THREE.Mesh(makeBeveledBoxGeo(0.72, 0.60, 0.72, 0.05), crateCyanMat);
    c2.position.set(crateBaseX - side * 0.30, 1.20, crateZ);
    c2.rotation.y = 0.24;
    c2.castShadow = true;
    root.add(c2);

    const c3 = new THREE.Mesh(makeBeveledBoxGeo(0.78, 0.68, 0.78, 0.05), crateCyanMat);
    c3.position.set(crateBaseX + side * 0.52, 0.42, crateZ);
    c3.castShadow = true;
    root.add(c3);
  }

  // ===========================================================================
  // 4. PERIMETER ARCHITECTURAL BULKHEADS & VIEWPORTS (Low-profile on South!)
  // ===========================================================================
  const northWallH = 2.95;
  const northWall = new THREE.Mesh(makeBeveledBoxGeo(cols - 0.8, northWallH, 0.72, 0.08), wallMat);
  northWall.position.set(centerX, northWallH * 0.5, 0.15);
  northWall.receiveShadow = true;
  root.add(northWall);

  // Twin Panoramic Deep-Space Observation Viewports along North Bulkhead (NW & NE)
  for (const vx of [5.5, 18.5]) {
    const winFrame = new THREE.Mesh(makeBeveledBoxGeo(5.8, 1.85, 0.24, 0.06), steelDarkMat);
    winFrame.position.set(vx, 1.72, 0.52);
    root.add(winFrame);

    const winPane = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 1.48), viewportMat);
    winPane.position.set(vx, 1.72, 0.66);
    root.add(winPane);

    for (const mx of [vx - 1.6, vx + 1.6]) {
      const mullion = new THREE.Mesh(makeBeveledBoxGeo(0.16, 1.64, 0.26, 0.03), ribMat);
      mullion.position.set(mx, 1.72, 0.58);
      root.add(mullion);
    }
  }

  // Illuminated North Flight Control Arch Backdrop behind Bomber-One (x=12, z=0.52)
  const archFrame = new THREE.Mesh(makeBeveledBoxGeo(6.4, 2.55, 0.28, 0.08), ribMat);
  archFrame.position.set(centerX, 1.45, 0.50);
  root.add(archFrame);
  const archSign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.15), bannerMat);
  archSign.position.set(centerX, 1.88, 0.66);
  root.add(archSign);

  // West & East Side Walls: Low armored flight curbs along North half (z=0.5..8.8) -> zero Bomber-One interference!
  // Full textured armored alcove walls along Mid/South bays (z=9..23.6) framing Armory & Med-Bay!
  for (const side of [-1, 1] as const) {
    const wx = side < 0 ? 0.15 : cols - 1.15;
    const lowCurb = new THREE.Mesh(makeBeveledBoxGeo(0.70, 0.72, 8.6, 0.08), ribMat);
    lowCurb.position.set(wx, 0.36, 4.4);
    root.add(lowCurb);

    const curbLed = new THREE.Mesh(makeBeveledBoxGeo(0.12, 0.12, 8.2, 0.02), trimCyanMat);
    curbLed.position.set(wx - side * 0.34, 0.54, 4.4);
    root.add(curbLed);

    const bayWall = new THREE.Mesh(makeBeveledBoxGeo(0.72, 2.65, 14.8, 0.08), wallMat);
    bayWall.position.set(wx, 1.325, 16.4);
    bayWall.receiveShadow = true;
    root.add(bayWall);

    // Wall buttress ribs along mid/south wing
    for (const bz of [9.6, 14.0, 18.4, 22.8]) {
      const rib = new THREE.Mesh(makeBeveledBoxGeo(0.36, 2.75, 0.48, 0.06), ribMat);
      rib.position.set(wx - side * 0.32, 1.375, bz);
      root.add(rib);

      const vLight = new THREE.Mesh(makeBeveledBoxGeo(0.08, 1.65, 0.10, 0.02), trimCyanMat);
      vLight.position.set(wx - side * 0.52, 1.48, bz);
      root.add(vLight);
    }
  }

  // Deep-space viewport window behind East Comms/Med-Bay alcove
  const viewportFrame = new THREE.Mesh(makeBeveledBoxGeo(0.24, 1.65, 5.2, 0.05), steelDarkMat);
  viewportFrame.position.set(cols - 1.54, 1.75, 14.0);
  root.add(viewportFrame);
  const viewportPane = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.32), viewportMat);
  viewportPane.rotation.y = -Math.PI / 2;
  viewportPane.position.set(cols - 1.68, 1.75, 14.0);
  root.add(viewportPane);

  const viewportStars = new THREE.Group();
  viewportStars.position.set(cols - 1.71, 1.75, 14.0);
  for (let i = 0; i < 10; i++) {
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 6, 6),
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0x38bdf8 : 0xfef08a })
    );
    dot.position.set(0, -0.38 + ((i * 7) % 10) * 0.08, -1.9 + (i / 9) * 3.8);
    viewportStars.add(dot);
  }
  root.add(viewportStars);

  // Low-Profile South Observation Parapet (h=0.78m so South camera NEVER gets blocked!)
  for (const segX of [5.4, 18.6]) {
    const parapet = new THREE.Mesh(makeBeveledBoxGeo(10.6, 0.78, 0.64, 0.08), ribMat);
    parapet.position.set(segX, 0.39, rows - 1.15);
    root.add(parapet);

    const rail = new THREE.Mesh(makeBeveledBoxGeo(10.4, 0.10, 0.22, 0.02), trimCyanMat);
    rail.position.set(segX, 0.82, rows - 1.15);
    root.add(rail);
  }

  // Twin Angled Officer Bridge Consoles flanking the South Observation Rail (Star Wars bridge pit vibe!)
  for (const [cx, rotY] of [[7.6, 0.22], [16.4, -0.22]] as const) {
    const desk = new THREE.Mesh(makeBeveledBoxGeo(2.4, 0.72, 0.64, 0.06), steelDarkMat);
    desk.position.set(cx, 0.36, rows - 1.85);
    desk.rotation.y = rotY;
    root.add(desk);

    const mon = new THREE.Mesh(makeBeveledBoxGeo(1.05, 0.52, 0.08, 0.02), steelDarkMat);
    mon.position.set(cx, 0.94, rows - 1.90);
    mon.rotation.y = rotY;
    mon.rotation.x = 0.42;
    root.add(mon);

    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.40), tacticalScreenMat);
    scr.position.set(cx, 0.96, rows - 1.94);
    scr.rotation.y = rotY + Math.PI;
    scr.rotation.x = -0.42;
    root.add(scr);
  }

  // ===========================================================================
  // 5. MASS-EFFECT-STYLE CENTRAL HOLO-COMMAND CIC & 4 CONCOURSE COLUMNS
  // ===========================================================================
  const cicPlazaOuter = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 5.05, 0.06, 8), steelDarkMat);
  cicPlazaOuter.position.set(12, 0.03, 13);
  cicPlazaOuter.receiveShadow = true;
  root.add(cicPlazaOuter);

  const cicPlazaInner = new THREE.Mesh(new THREE.CylinderGeometry(4.18, 4.35, 0.08, 8), ribMat);
  cicPlazaInner.position.set(12, 0.05, 13);
  cicPlazaInner.receiveShadow = true;
  root.add(cicPlazaInner);

  const cicTrimRing = new THREE.Mesh(new THREE.RingGeometry(3.86, 4.08, 8), hangarRingMat);
  cicTrimRing.rotation.x = -Math.PI / 2;
  cicTrimRing.position.set(12, 0.095, 13);
  root.add(cicTrimRing);

  // 4 Sculpted Chamfered Structural Pillars matching `isConcoursePillar` ((7,10), (17,10), (7,18), (17,18))
  const pillarGeo = makeBeveledBoxGeo(0.76, 2.75, 0.76, 0.08);
  const plinthGeo = makeBeveledBoxGeo(0.98, 0.24, 0.98, 0.06);
  const collarGeo = makeBeveledBoxGeo(0.88, 0.14, 0.88, 0.04);
  for (const [cx, cz] of [
    [7, 10],
    [17, 10],
    [7, 18],
    [17, 18],
  ]) {
    const pillar = new THREE.Mesh(pillarGeo, ribMat);
    pillar.position.set(cx, 1.375, cz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);

    const plinth = new THREE.Mesh(plinthGeo, steelDarkMat);
    plinth.position.set(cx, 0.12, cz);
    root.add(plinth);

    const collar = new THREE.Mesh(collarGeo, trimCyanMat);
    collar.position.set(cx, 1.62, cz);
    root.add(collar);

    const cap = new THREE.Mesh(plinthGeo, goldMat);
    cap.position.set(cx, 2.68, cz);
    root.add(cap);
  }

  // Central Holo-Table Pedestal (12, 13) matching `isHoloTable`
  const holoBase = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.34, 0.22, 8), steelDarkMat);
  holoBase.position.set(12, 0.15, 13);
  holoBase.castShadow = true;
  root.add(holoBase);

  const holoPedestal = new THREE.Mesh(
    makeLatheHullGeo([[1.02, 0], [0.84, 0.35], [0.92, 0.68], [1.08, 0.74]], 16),
    ribMat
  );
  holoPedestal.position.set(12, 0.26, 13);
  holoPedestal.castShadow = true;
  root.add(holoPedestal);

  const holoRim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.068, 10, 32), trimCyanMat);
  holoRim.rotation.x = Math.PI / 2;
  holoRim.position.set(12, 1.02, 13);
  root.add(holoRim);

  // 4 Angled CIC Tactical Consoles around the Holo-Table
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    const screenHolder = new THREE.Group();
    screenHolder.position.set(12 + Math.cos(a) * 1.28, 1.02, 13 + Math.sin(a) * 1.28);
    screenHolder.rotation.y = -a + Math.PI * 0.5;
    const bezel = new THREE.Mesh(makeBeveledBoxGeo(0.72, 0.44, 0.08, 0.02), steelDarkMat);
    bezel.rotation.x = -0.58;
    screenHolder.add(bezel);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.34), holoScreenMat);
    panel.position.set(0, 0.02, 0.044);
    panel.rotation.x = -0.58;
    screenHolder.add(panel);
    root.add(screenHolder);
  }

  const holoConeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const holoCone = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.46, 1.48, 24, 1, true), holoConeMat);
  holoCone.position.set(12, 1.72, 13);
  root.add(holoCone);

  const holoGlobe = new THREE.Group();
  holoGlobe.position.set(12, 1.88, 13);
  holoGlobe.add(
    new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.46, 1),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, wireframe: true })
    )
  );
  holoGlobe.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.19, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    )
  );
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.028, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  orbitRing.rotation.x = Math.PI * 0.42;
  holoGlobe.add(orbitRing);

  const holoRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.020, 8, 40),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.65 })
  );
  holoRingOuter.rotation.x = -Math.PI * 0.36;
  holoGlobe.add(holoRingOuter);

  const planetColors = [0x22c55e, 0xf59e0b, 0xec4899, 0x64748b, 0x84cc16, 0x38bdf8, 0xef4444, 0xa855f7, 0x06b6d4, 0xfacc15];
  for (let i = 0; i < planetColors.length; i++) {
    const a = (i / planetColors.length) * Math.PI * 2;
    const pDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.088, 10, 8),
      new THREE.MeshBasicMaterial({ color: planetColors[i] })
    );
    pDot.position.set(Math.cos(a) * 0.92, Math.sin(a * 2) * 0.18, Math.sin(a) * 0.92);
    holoGlobe.add(pDot);
  }
  root.add(holoGlobe);

  // ===========================================================================
  // 6. WEST WING: ARMORY BENCH & WEAPONS RACK (x=1.0..2.2, z=12..16)
  // Matches `isWestArmoryBench` collision!
  // ===========================================================================
  const armoryDesk = new THREE.Mesh(makeBeveledBoxGeo(0.92, 0.94, 4.2, 0.06), ribMat);
  armoryDesk.position.set(1.22, 0.47, 14.0);
  armoryDesk.castShadow = true;
  root.add(armoryDesk);

  const armoryTop = new THREE.Mesh(makeBeveledBoxGeo(1.02, 0.09, 4.32, 0.03), steelDarkMat);
  armoryTop.position.set(1.22, 0.96, 14.0);
  root.add(armoryTop);

  for (const [dz, rotY] of [
    [-1.28, Math.PI * 0.5 - 0.25],
    [0, Math.PI * 0.5],
    [1.28, Math.PI * 0.5 + 0.25],
  ]) {
    const mon = new THREE.Group();
    mon.position.set(1.02, 1.32, 14.0 + dz);
    mon.rotation.y = rotY;
    mon.add(new THREE.Mesh(makeBeveledBoxGeo(0.95, 0.56, 0.07, 0.02), steelDarkMat));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.46), armoryScreenMat);
    scr.position.z = 0.04;
    mon.add(scr);
    root.add(mon);
  }

  const armoryHolo = new THREE.Mesh(makeCrystalShardGeo(0.22, 0.54, 6), trimCyanMat);
  armoryHolo.position.set(1.38, 1.50, 14.0);
  root.add(armoryHolo);

  // Wall 3D Weapon, Aegis Shield, Pilot Helmet & Spare Bomb Core Rack
  const rackBack = new THREE.Mesh(makeBeveledBoxGeo(0.16, 1.35, 4.4, 0.04), steelDarkMat);
  rackBack.position.set(0.62, 2.08, 14.0);
  root.add(rackBack);

  const rifleBody = new THREE.Mesh(makeBeveledBoxGeo(0.12, 0.16, 0.88, 0.03), ribMat);
  rifleBody.position.set(0.76, 2.08, 12.7);
  rifleBody.rotation.x = -0.14;
  root.add(rifleBody);
  const rifleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.68, 8), trimCyanMat);
  rifleBarrel.rotation.x = Math.PI / 2;
  rifleBarrel.position.set(0.76, 2.16, 12.95);
  root.add(rifleBarrel);

  const shieldMesh = new THREE.Mesh(makeBeveledArmorPlateGeo(0.58, 0.78, 0.06, 0.65), goldMat);
  shieldMesh.rotation.y = Math.PI * 0.5;
  shieldMesh.position.set(0.75, 2.08, 14.0);
  root.add(shieldMesh);

  const helmetDome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), goldMat);
  helmetDome.position.set(0.77, 2.10, 15.2);
  root.add(helmetDome);
  const helmetVisor = new THREE.Mesh(makeBeveledBoxGeo(0.18, 0.10, 0.32, 0.02), trimCyanMat);
  helmetVisor.position.set(0.89, 2.06, 15.2);
  root.add(helmetVisor);

  // ===========================================================================
  // 7. EAST WING: CRYO MED-BAY, QUANTUM SERVERS & COMMS (x=21.8..23.3, z=12..16)
  // Matches `isEastMedBayBench` collision!
  // ===========================================================================
  const commsDesk = new THREE.Mesh(makeBeveledBoxGeo(0.90, 0.92, 2.8, 0.06), ribMat);
  commsDesk.position.set(22.78, 0.46, 12.9);
  commsDesk.castShadow = true;
  root.add(commsDesk);

  for (const [dz, rotY] of [
    [-0.95, -Math.PI * 0.5 + 0.24],
    [0, -Math.PI * 0.5],
    [0.95, -Math.PI * 0.5 - 0.24],
  ]) {
    const mon = new THREE.Group();
    mon.position.set(22.98, 1.28, 12.9 + dz);
    mon.rotation.y = rotY;
    mon.add(new THREE.Mesh(makeBeveledBoxGeo(0.86, 0.52, 0.07, 0.02), steelDarkMat));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.42), commsScreenMat);
    scr.position.z = 0.04;
    mon.add(scr);
    root.add(mon);
  }

  // Cryo-Heal Stasis Pod next to Bomba-Med
  const medBase = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.24, 14), steelDarkMat);
  medBase.position.set(22.8, 0.12, 15.6);
  root.add(medBase);
  const medGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.52, 1.72, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  medGlass.position.set(22.8, 1.10, 15.6);
  root.add(medGlass);
  const medCap = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.60, 0.26, 14), ribMat);
  medCap.position.set(22.8, 2.08, 15.6);
  root.add(medCap);
  const medCoreMesh = new THREE.Mesh(makeCrystalShardGeo(0.24, 0.58, 6), trimEmeraldMat);
  medCoreMesh.position.set(22.8, 1.12, 15.6);
  root.add(medCoreMesh);

  // Twin Quantum Server Blade Racks framing the East bay
  const serverLedMeshes: THREE.Mesh[] = [];
  for (const sz of [10.4, 17.6]) {
    const rack = new THREE.Mesh(makeBeveledBoxGeo(0.78, 2.25, 0.96, 0.06), steelDarkMat);
    rack.position.set(22.9, 1.125, sz);
    rack.castShadow = true;
    root.add(rack);

    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.92), serverFaceMat);
    face.rotation.y = -Math.PI / 2;
    face.position.set(22.49, 1.125, sz);
    root.add(face);

    const topLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.55),
      new THREE.MeshBasicMaterial({ color: sz > 14 ? 0x34d399 : 0x38bdf8 })
    );
    topLed.position.set(22.48, 2.14, sz);
    root.add(topLed);
    serverLedMeshes.push(topLed);
  }

  // ===========================================================================
  // 8. SOUTH HYDRAULIC EXIT AIRLOCK WITH SPOKED LOCKWHEEL (x=12, z=23.6)
  // ===========================================================================
  const airlockApron = new THREE.Mesh(makeBeveledBoxGeo(3.2, 0.04, 1.25, 0.015), hazardMat);
  airlockApron.position.set(12.0, 0.028, rows - 1.95);
  root.add(airlockApron);

  const airlockFrame = new THREE.Mesh(makeBeveledBoxGeo(2.85, 2.15, 0.42, 0.06), goldMat);
  airlockFrame.position.set(12.0, 1.075, rows - 1.15);
  root.add(airlockFrame);

  const airlockDoor = new THREE.Mesh(
    makeBeveledBoxGeo(2.18, 1.84, 0.24, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xef4444,
      emissiveIntensity: 0.42,
      roughness: 0.36,
      metalness: 0.52,
    })
  );
  airlockDoor.position.set(12.0, 0.94, rows - 1.25);
  root.add(airlockDoor);

  const lockWheel = new THREE.Mesh(makeSpokedGearGeo(0.46, 0.14, 10, 0.06), goldMat);
  lockWheel.rotation.y = Math.PI;
  lockWheel.position.set(12.0, 1.02, rows - 1.40);
  root.add(lockWheel);

  const airlockBeacon = new THREE.Mesh(
    makeBeveledBoxGeo(1.3, 0.14, 0.24, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  airlockBeacon.position.set(12.0, 2.24, rows - 1.20);
  root.add(airlockBeacon);
  beacons.push(airlockBeacon);

  // ===========================================================================
  // 9. INTERACTIVE STATION FLOOR RINGS & CREW NPCs
  // ===========================================================================
  const stationRings = new Map<StoryShipStationId, { ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const mat = new THREE.MeshBasicMaterial({
      color: st.accentColor,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const r = st.id === 'star_map' ? 1.56 : st.id === 'ship_launch' ? 1.18 : 0.96;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.26, 36), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(st.x, 0.075, st.y);
    root.add(ring);
    stationRings.set(st.id, { ring, mat });
  }

  const crewMeshes: Array<{ group: THREE.Group; basePosY: number; phase: number }> = [];
  for (let i = 0; i < crew.length; i++) {
    const c = crew[i];
    const bot = createStoryBotMesh(c.archetype, c.primaryColor, c.secondaryColor, c.visorColor);
    bot.position.set(c.x, 0.02, c.y);
    if (c.facingDir === 'up') bot.rotation.y = Math.PI;
    else if (c.facingDir === 'left') bot.rotation.y = -Math.PI * 0.5;
    else if (c.facingDir === 'right') bot.rotation.y = Math.PI * 0.5;
    else bot.rotation.y = 0;
    root.add(bot);
    crewMeshes.push({ group: bot, basePosY: 0.02, phase: i * 1.4 });
  }

  const refs: ShipInteriorRefs = {
    holoGlobe,
    holoRingOuter,
    holoConeMat,
    viewportStars,
    hangarRingMat,
    stationRings,
    crewMeshes,
    beacons,
    serverLedMeshes,
    armoryHolo,
    medCoreMesh,
    conduitMats,
    engineGlowMeshes,
    radarDishes,
  };
  root.userData.interiorRefs = refs;
  return root;
}

export function updateShipInteriorVisuals(
  root: THREE.Group,
  nearbyStationId: StoryShipStationId | null,
  timeSec: number
): void {
  const refs = root.userData.interiorRefs as ShipInteriorRefs | undefined;
  if (!refs) return;

  refs.holoGlobe.rotation.y = timeSec * 0.85;
  refs.holoGlobe.position.y = 1.88 + Math.sin(timeSec * 2.2) * 0.07;
  refs.holoRingOuter.rotation.z = -timeSec * 0.65;
  refs.holoConeMat.opacity = 0.12 + Math.sin(timeSec * 3.0) * 0.04;

  refs.armoryHolo.rotation.y = timeSec * 1.4;
  refs.armoryHolo.position.y = 1.50 + Math.sin(timeSec * 2.6) * 0.06;

  refs.medCoreMesh.rotation.y = -timeSec * 1.8;
  refs.medCoreMesh.position.y = 1.12 + Math.sin(timeSec * 3.2) * 0.08;

  for (let i = 0; i < refs.radarDishes.length; i++) {
    refs.radarDishes[i].rotation.y = timeSec * 0.6 + i * 1.2;
  }

  for (let i = 0; i < refs.engineGlowMeshes.length; i++) {
    const m = refs.engineGlowMeshes[i];
    const pulse = 0.94 + Math.sin(timeSec * 20 + i) * 0.08;
    m.scale.set(1, 1, pulse);
  }

  const shipActive = nearbyStationId === 'ship_launch';
  refs.hangarRingMat.color.setHex(shipActive ? 0xfacc15 : 0x38bdf8);
  refs.hangarRingMat.opacity = shipActive ? 0.90 : 0.56 + Math.sin(timeSec * 3.0) * 0.14;

  for (let i = 0; i < refs.conduitMats.length; i++) {
    refs.conduitMats[i].opacity = 0.42 + Math.sin(timeSec * 3.2 + i * 0.9) * 0.24;
  }

  for (let i = 0; i < refs.serverLedMeshes.length; i++) {
    refs.serverLedMeshes[i].visible = Math.sin(timeSec * 5.0 + i * 2.1) > -0.3;
  }

  for (const [id, entry] of refs.stationRings.entries()) {
    const active = id === nearbyStationId;
    entry.mat.opacity = active ? 0.94 : 0.48 + Math.sin(timeSec * 2.8) * 0.1;
    const s = active ? 1.14 + Math.sin(timeSec * 8) * 0.07 : 1.0;
    entry.ring.scale.setScalar(s);
  }

  for (let i = 0; i < refs.beacons.length; i++) {
    const pulse = 0.85 + Math.sin(timeSec * 5.2 + i * 0.9) * 0.22;
    refs.beacons[i].scale.setScalar(pulse);
  }

  for (let i = 0; i < refs.crewMeshes.length; i++) {
    const cm = refs.crewMeshes[i];
    cm.group.position.y = cm.basePosY + Math.sin(timeSec * 2.5 + cm.phase) * 0.024;
  }
}
