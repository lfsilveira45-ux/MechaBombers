/**
 * MechaBombers - PlayerStatusPanel HUD Component
 * Top-left vertical player roster with glowing portrait, name, 3 life circles,
 * and fixed-slot eliminated skull state.
 */

import React from 'react';
import { Skull } from 'lucide-react';
import { CHARACTERS } from '../../game/constants';
import { getCharacterNeonColor } from '../../graphics/textureGenerator';
import { PlayerStats } from '../../game/types';

export interface HudPlayerEntry {
  id: number;
  character: string;
  name: string;
  accentColor: string;
  isAlive: boolean;
  livesRemaining: number; // 0..3
  maxLives: number;
}

export const EDITOR_PREVIEW_PLAYERS: HudPlayerEntry[] = [
  { id: 1, character: 'vektor', name: 'VEKTOR', accentColor: '#3b82f6', isAlive: true, livesRemaining: 2, maxLives: 3 },
  { id: 2, character: 'prism', name: 'PRISM', accentColor: '#d946ef', isAlive: true, livesRemaining: 2, maxLives: 3 },
  { id: 3, character: 'clamp', name: 'CLAMP', accentColor: '#94a3b8', isAlive: false, livesRemaining: 0, maxLives: 3 },
  { id: 4, character: 'aegis', name: 'AEGIS', accentColor: '#06b6d4', isAlive: true, livesRemaining: 3, maxLives: 3 },
  { id: 5, character: 'echo', name: 'ECHO', accentColor: '#64748b', isAlive: false, livesRemaining: 0, maxLives: 3 },
  { id: 6, character: 'nova', name: 'NOVA', accentColor: '#22c55e', isAlive: true, livesRemaining: 3, maxLives: 3 },
];

export function mapMatchPlayersToHud(players: PlayerStats[]): HudPlayerEntry[] {
  return players.map((p) => {
    const charMeta = CHARACTERS[p.character] || CHARACTERS.vektor;
    const accentColor = getCharacterNeonColor(p.character) || charMeta.bodyColor || '#38bdf8';
    const livesRemaining = !p.isAlive
      ? 0
      : 1 + (p.mount ? 1 : 0) + (p.hasHeart ? 1 : 0);

    return {
      id: p.id,
      character: p.character,
      name: (charMeta.name.split(' ')[0] || `P${p.id}`).toUpperCase(),
      accentColor,
      isAlive: p.isAlive,
      livesRemaining: Math.max(0, Math.min(3, livesRemaining)),
      maxLives: 3,
    };
  });
}

const faceCache = new Map<string, string>();

function renderHudPortraitUrl(charId: string, accentColor: string, alive: boolean): string {
  const key = `${charId}_${accentColor}_${alive ? 1 : 0}`;
  const cached = faceCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy * 0.8, 3, cx, cy, size * 0.56);
  if (alive) {
    grad.addColorStop(0, accentColor);
    grad.addColorStop(0.65, '#0b1936');
    grad.addColorStop(1, '#040b1a');
  } else {
    grad.addColorStop(0, '#334155');
    grad.addColorStop(1, '#0f172a');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Visor dome
  ctx.fillStyle = alive ? accentColor : '#475569';
  ctx.beginPath();
  ctx.arc(cx, cy + 1, size * 0.31, 0, Math.PI * 2);
  ctx.fill();

  // Dark face screen
  ctx.fillStyle = alive ? '#07132c' : '#1e293b';
  ctx.beginPath();
  ctx.roundRect(cx - 10, cy - 6, 20, 13, 5);
  ctx.fill();

  // Eyes + grin
  ctx.fillStyle = alive ? '#e0f2fe' : '#64748b';
  ctx.shadowColor = alive ? accentColor : 'transparent';
  ctx.shadowBlur = alive ? 6 : 0;
  ctx.beginPath();
  ctx.arc(cx - 4.2, cy - 0.5, 2.2, 0, Math.PI * 2);
  ctx.arc(cx + 4.2, cy - 0.5, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = alive ? '#bae6fd' : '#64748b';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy + 3.8);
  ctx.quadraticCurveTo(cx, cy + 6.0, cx + 4, cy + 3.8);
  ctx.stroke();

  const url = canvas.toDataURL();
  faceCache.set(key, url);
  return url;
}

interface PlayerStatusPanelProps {
  players: HudPlayerEntry[];
  scale?: number;
}

export const PlayerStatusPanel: React.FC<PlayerStatusPanelProps> = React.memo(({
  players,
  scale = 1,
}) => {
  const isDense = players.length > 6;
  return (
    <div
      style={{
        width: 224,
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
      }}
      className={`rounded-2xl px-2 ${
        isDense ? 'py-1.5 gap-1' : 'py-2 gap-1.5'
      } bg-[#07132c]/78 backdrop-blur-md border border-[#38bdf8]/75 shadow-[0_0_20px_rgba(34,211,238,0.22),inset_0_1px_0_rgba(186,230,253,0.18)] flex flex-col pointer-events-none select-none`}
    >
      {players.map((p) => {
        const portraitUrl = renderHudPortraitUrl(p.character, p.accentColor, p.isAlive);
        return (
          <div
            key={p.id}
            style={{
              borderColor: p.isAlive ? 'rgba(56, 189, 248, 0.28)' : 'rgba(100, 116, 139, 0.16)',
            }}
            className={`${isDense ? 'h-[23px]' : 'h-[29px]'} px-1.5 rounded-full border flex items-center justify-between gap-2 transition-colors ${
              p.isAlive
                ? 'bg-[#0b1d42]/70'
                : 'bg-[#091224]/45 opacity-55'
            }`}
          >
            {/* Portrait + Name */}
            <div className="flex items-center gap-2 min-w-0">
              <div
                style={{
                  borderColor: p.isAlive ? p.accentColor : 'rgba(148, 163, 184, 0.35)',
                  boxShadow: p.isAlive ? `0 0 8px ${p.accentColor}99` : 'none',
                }}
                className={`w-[22px] h-[22px] rounded-full border-[1.5px] overflow-hidden shrink-0 flex items-center justify-center bg-[#061024] ${
                  p.isAlive ? '' : 'grayscale opacity-70'
                }`}
              >
                {portraitUrl ? (
                  <img
                    src={portraitUrl}
                    alt={p.name}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.accentColor }} />
                )}
              </div>

              <span
                className={`font-ui font-extrabold text-[11px] tracking-[0.06em] uppercase truncate leading-none ${
                  p.isAlive ? 'text-[#f0f9ff]' : 'text-[#94a3b8]'
                }`}
              >
                {p.name}
              </span>
            </div>

            {/* Right Status: 3 Life Circles or Eliminated Skull */}
            {p.isAlive ? (
              <div className="flex items-center gap-1 pr-0.5 shrink-0">
                {Array.from({ length: p.maxLives }).map((_, idx) => {
                  const active = idx < p.livesRemaining;
                  return (
                    <span
                      key={idx}
                      className={`w-[11px] h-[11px] rounded-full transition-all ${
                        active
                          ? 'bg-gradient-to-b from-[#a5f3fc] via-[#22d3ee] to-[#0284c7] border border-[#cffafe] shadow-[0_0_8px_rgba(34,211,238,0.85)]'
                          : 'bg-[#040b18]/80 border border-[#64748b]/45'
                      }`}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="pr-1 shrink-0 flex items-center justify-center text-[#94a3b8]/75">
                <Skull className="w-3.5 h-3.5" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
});
