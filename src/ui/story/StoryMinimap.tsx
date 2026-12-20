/**
 * MechaBombers - Story Mode Tactical World Minimap (185 x 105 Open-World Sectors)
 * Zero backdrop-filter/blur over WebGL — pure crisp SVG radar panel.
 */

import React from 'react';
import type { GameState } from '../../game/logic';

interface StoryMinimapProps {
  state: GameState;
}

export const StoryMinimap: React.FC<StoryMinimapProps> = React.memo(({ state }) => {
  const story = state.story;
  if (!story || story.isShipInterior) return null;

  const cols = state.grid[0]?.length || 185;
  const rows = state.grid.length || 105;
  const arena = story.arenaBounds;
  const puzzle = story.puzzle;
  const isPt = state.settings.language === 'pt';

  const gateColor = story.sectorCleared
    ? '#10b981'
    : story.arenaGateLocked
    ? '#ef4444'
    : puzzle && !puzzle.solved
    ? '#f59e0b'
    : '#38bdf8';

  const aliveHumans = state.players.filter((p) => !p.isAi && p.isAlive);
  const aliveEnemies = state.players.filter((p) => p.isAi && p.isAlive);

  return (
    <div
      className="hidden sm:flex flex-col gap-1 p-2 rounded-xl bg-[#050D21]/92 border-2 border-[#1E3A8A]/90 shadow-2xl pointer-events-none"
      style={{ width: 204 }}
    >
      <div className="flex items-center justify-between text-[9px] font-ui font-black uppercase tracking-wider text-slate-300 px-0.5">
        <span>{isPt ? 'RADAR DO SETOR' : 'SECTOR RADAR'}</span>
        <span className="text-[#38BDF8]">
          {cols}×{rows}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${cols} ${rows}`}
        className="w-full h-auto rounded-lg bg-[#0A1833] border border-white/10"
        shapeRendering="geometricPrecision"
      >
        {/* Subtle exploration road guide */}
        <line x1={16} y1={52} x2={132} y2={52} stroke="#334155" strokeWidth={2.2} />
        <line x1={84} y1={18} x2={84} y2={86} stroke="#334155" strokeWidth={1.8} />

        {/* Bomber-One Cruiser hull marker */}
        <rect
          x={story.ship.x - 4}
          y={story.ship.y - 3.2}
          width={8}
          height={6.4}
          rx={1.5}
          fill="#facc15"
          stroke="#0f172a"
          strokeWidth={0.8}
        />

        {/* Enclosed Battle Arena zone */}
        {arena && (
          <g>
            <rect
              x={arena.minX}
              y={arena.minY}
              width={arena.maxX - arena.minX}
              height={arena.maxY - arena.minY}
              fill="rgba(30, 58, 138, 0.32)"
              stroke="#64748b"
              strokeWidth={1.4}
            />
            <line
              x1={arena.gateX}
              y1={arena.gateMinY}
              x2={arena.gateX}
              y2={arena.gateMaxY}
              stroke={gateColor}
              strokeWidth={3.4}
            />
          </g>
        )}

        {/* Puzzle sub-gates & energy conduits */}
        {puzzle &&
          puzzle.nodes.map((n) => {
            if (n.kind === 'gate_switch' && n.unlocksGateId) {
              const g = puzzle.subGates.find((sg) => sg.id === n.unlocksGateId);
              if (g) {
                return (
                  <line
                    key={`c_${n.id}`}
                    x1={n.x}
                    y1={n.y}
                    x2={g.x}
                    y2={g.y}
                    stroke={g.isOpen ? '#10b981' : n.color}
                    strokeWidth={0.9}
                    strokeDasharray="2 2"
                    opacity={0.7}
                  />
                );
              }
            }
            return null;
          })}

        {puzzle &&
          puzzle.subGates.map((g) => (
            <line
              key={g.id}
              x1={g.x}
              y1={g.y - 2}
              x2={g.x}
              y2={g.y + 2}
              stroke={g.isOpen ? '#10b981' : g.color}
              strokeWidth={2.6}
            />
          ))}

        {/* Interactive Puzzle Nodes */}
        {puzzle &&
          puzzle.nodes.map((n) => (
            <circle
              key={n.id}
              cx={n.x}
              cy={n.y}
              r={n.kind === 'generator_core' ? 2.8 : 2.3}
              fill={n.active || puzzle.solved ? '#10b981' : n.color}
              stroke="#0f172a"
              strokeWidth={0.8}
            />
          ))}

        {/* Hidden Secret Vault shimmer indicator */}
        {story.secrets.map((sec) => (
          <g key={sec.id}>
            <polygon
              points={`${sec.centerX},${sec.centerY - 3.2} ${sec.centerX + 3.2},${sec.centerY} ${sec.centerX},${sec.centerY + 3.2} ${sec.centerX - 3.2},${sec.centerY}`}
              fill={sec.discovered ? '#10b981' : sec.hintColor}
              fillOpacity={sec.discovered ? 0.55 : 0.9}
              stroke="#0f172a"
              strokeWidth={0.7}
            />
          </g>
        ))}

        {/* Live Mecha Bots & Boss */}
        {aliveEnemies.map((e) => {
          const isBoss = e.id === story.boss.playerId;
          return (
            <circle
              key={e.id}
              cx={e.x}
              cy={e.y}
              r={isBoss ? 3.5 : 1.7}
              fill={isBoss ? '#f43f5e' : '#fb7185'}
            />
          );
        })}

        {/* Dropped Prism Fragment */}
        {story.fragment.dropped && !story.fragment.collected && (
          <circle
            cx={story.fragment.x}
            cy={story.fragment.y}
            r={3.2}
            fill="#38bdf8"
            stroke="#facc15"
            strokeWidth={1.1}
          />
        )}

        {/* Active Human Players (P1..P6) */}
        {aliveHumans.map((h) => (
          <circle
            key={h.id}
            cx={h.x}
            cy={h.y}
            r={2.8}
            fill={h.id === 1 ? '#38bdf8' : '#22d3ee'}
            stroke="#ffffff"
            strokeWidth={1.0}
          />
        ))}
      </svg>

      <div className="flex items-center justify-between text-[8px] font-ui font-bold uppercase text-slate-400 px-0.5">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-sm bg-[#FACC15] inline-block" />
          {isPt ? 'NAVE' : 'SHIP'}
        </span>
        <span className="flex items-center gap-1">
          <span
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: gateColor }}
          />
          {isPt ? 'ARENA' : 'ARENA'}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rotate-45 bg-[#86efac] inline-block" />
          {isPt ? 'SEGREDO' : 'SECRET'}
        </span>
      </div>
    </div>
  );
});
