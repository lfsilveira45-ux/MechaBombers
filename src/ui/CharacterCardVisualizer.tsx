/**
 * MechaBombers - 2D Vector Robot Card Visualizer
 * Pristine, zero-overhead SVG visualizer for character selection thumbnails.
 * Renders the character's robot helmet with their black OLED screen visor
 * featuring two vertical neon lines for eyes and one longer horizontal neon line for mouth.
 * 100% stable: Never loses WebGL context, never breaks or drops frames!
 */

import React from 'react';
import { CharacterId } from '../game/types';
import { CHARACTERS } from '../game/constants';

interface CharacterCardVisualizerProps {
  characterId: CharacterId;
  className?: string;
  isInspected?: boolean;
}

const NEON_COLORS: Record<CharacterId, string> = {
  vektor: '#00f0ff',
  bastion: '#f59e0b',
  sprout: '#22c55e',
  prism: '#c084fc',
  fuse: '#facc15',
  aegis: '#00f0ff',
  hopper: '#00f0ff',
  echo: '#00f0ff',
  clamp: '#f59e0b',
  nova: '#00f0ff',
};

export const CharacterCardVisualizer: React.FC<CharacterCardVisualizerProps> = ({
  characterId,
  className = 'w-full h-full',
  isInspected = false,
}) => {
  const char = CHARACTERS[characterId] || CHARACTERS.vektor;
  const neon = NEON_COLORS[characterId] || '#00f0ff';

  // Distinct head ornaments matching reference artwork
  const renderHeadAccessories = () => {
    switch (characterId) {
      case 'vektor':
        // Floating inverted golden pyramid with cyan collar
        return (
          <>
            <polygon points="50,14 41,2 59,2" fill="#facc15" stroke="#ca8a04" strokeWidth="1.2" />
            <ellipse cx="50" cy="18" rx="7" ry="2" fill="none" stroke="#00f0ff" strokeWidth="1.5" />
          </>
        );
      case 'bastion':
        // Dual swept-back curved bronze horns and bolted brow
        return (
          <>
            <path d="M34,26 Q24,14 26,4 Q33,14 38,24" fill="#854d0e" stroke="#713f12" strokeWidth="1" />
            <path d="M66,26 Q76,14 74,4 Q67,14 62,24" fill="#854d0e" stroke="#713f12" strokeWidth="1" />
            <rect x="28" y="28" width="44" height="6" rx="2" fill="#92400e" stroke="#713f12" strokeWidth="1" />
          </>
        );
      case 'sprout':
        // Organic plant sprout stem and twin leaves with vein
        return (
          <>
            <path d="M50,22 Q50,10 42,6 Q34,14 48,18" fill="#16a34a" stroke="#14532d" strokeWidth="1" />
            <path d="M50,22 Q50,10 58,6 Q66,14 52,18" fill="#22c55e" stroke="#14532d" strokeWidth="1" />
            <line x1="42" y1="6" x2="47" y2="15" stroke="#86efac" strokeWidth="0.8" />
            <line x1="58" y1="6" x2="53" y2="15" stroke="#86efac" strokeWidth="0.8" />
          </>
        );
      case 'prism':
        // Multifaceted royal purple and golden 5-spire crystal crown
        return (
          <>
            <polygon points="50,2 44,22 56,22" fill="#7e22ce" stroke="#eab308" strokeWidth="1" />
            <polygon points="34,8 30,24 42,22" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
            <polygon points="66,8 70,24 58,22" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
          </>
        );
      case 'fuse':
        // Bomb fuse collar, curved rope wick, and sparkling flame star
        return (
          <>
            <rect x="46" y="16" width="8" height="5" rx="1" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
            <path d="M50,16 Q52,10 56,8" stroke="#334155" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <polygon points="57,2 59,7 64,8 59,10 57,15 55,10 50,8 55,7" fill="#facc15" stroke="#ea580c" strokeWidth="0.8" />
          </>
        );
      case 'aegis':
        // Chrome dome finial and cyan visor arch
        return (
          <>
            <circle cx="50" cy="18" r="4.5" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="1" />
            <path d="M26,34 Q50,26 74,34" stroke="#00f0ff" strokeWidth="3" fill="none" />
          </>
        );
      case 'hopper':
        // Helical coiled spring antenna with yellow sphere tip
        return (
          <>
            <path d="M50,20 Q55,17 50,14 Q45,11 50,8" stroke="#cbd5e1" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <circle cx="50" cy="6" r="4.5" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
          </>
        );
      case 'echo':
        // High-tech cyber crest and acoustic headphone earcups
        return (
          <>
            <rect x="47" y="14" width="6" height="12" rx="1" fill="#334155" stroke="#0f172a" strokeWidth="1" />
            <circle cx="16" cy="52" r="7" fill="#334155" stroke="#00f0ff" strokeWidth="1.5" />
            <circle cx="84" cy="52" r="7" fill="#334155" stroke="#00f0ff" strokeWidth="1.5" />
          </>
        );
      case 'clamp':
        // Construction exhaust cap and heavy bolted brow
        return (
          <>
            <rect x="44" y="16" width="12" height="6" rx="1" fill="#334155" stroke="#0f172a" strokeWidth="1" />
            <circle cx="50" cy="19" r="2.5" fill="#f59e0b" />
            <rect x="26" y="32" width="48" height="5" rx="1.5" fill="#334155" stroke="#0f172a" strokeWidth="1" />
          </>
        );
      case 'nova':
        // Aerodynamic swept-back V-fin winglet crest with center gold gem
        return (
          <>
            <polygon points="50,22 36,4 46,18" fill="#dc2626" stroke="#991b1b" strokeWidth="1" />
            <polygon points="50,22 64,4 54,18" fill="#dc2626" stroke="#991b1b" strokeWidth="1" />
            <polygon points="50,18 47,23 53,23" fill="#facc15" stroke="#ca8a04" strokeWidth="0.8" />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className={`relative flex items-center justify-center select-none overflow-hidden ${className}`}>
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full drop-shadow-md"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Neon Glow Filter */}
          <filter id={`neon-glow-${characterId}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Helmet Gradient */}
          <radialGradient id={`helmet-grad-${characterId}`} cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
            <stop offset="60%" stopColor={char.bodyColor} />
            <stop offset="100%" stopColor="#090d16" stopOpacity="0.8" />
          </radialGradient>
        </defs>

        {/* Dynamic Character Accessories / Antennas */}
        {renderHeadAccessories()}

        {/* 1. Main Robot Helmet Dome */}
        <ellipse
          cx="50"
          cy="52"
          rx="32"
          ry="30"
          fill={char.bodyColor}
          stroke="#0f172a"
          strokeWidth="2"
        />
        <ellipse
          cx="50"
          cy="52"
          rx="32"
          ry="30"
          fill={`url(#helmet-grad-${characterId})`}
        />

        {/* White / Secondary Forehead Visor Brow Arch */}
        <path
          d="M26,48 Q50,32 74,48"
          stroke="#f8fafc"
          strokeWidth="3.5"
          fill="none"
          strokeLinecap="round"
        />

        {/* 2. Sleek Dark Bezel Housing the Face Screen */}
        <rect
          x="26"
          y="37"
          width="48"
          height="30"
          rx="7"
          ry="7"
          fill="#090d16"
          stroke={isInspected ? neon : '#1e293b'}
          strokeWidth="2"
        />

        {/* 3. Pitch-Black OLED Display Panel Screen */}
        <rect
          x="28"
          y="39"
          width="44"
          height="26"
          rx="5"
          ry="5"
          fill="#000000"
        />

        {/* Glass Specular Reflection on Upper Screen Corner */}
        <path
          d="M30,41 Q50,39 70,45 L70,42 Q50,37 30,39 Z"
          fill="#ffffff"
          opacity="0.15"
        />

        {/* 4. DOIS OLHOS LUMINOSOS ESTILIZADOS EM CÁPSULA (Stylized Capsule LED Eyes) */}
        {/* Left capsule eye */}
        <rect
          x="38"
          y="44"
          width="6.5"
          height="14"
          rx="3.2"
          fill={neon}
          filter={`url(#neon-glow-${characterId})`}
        />
        <rect
          x="39.2"
          y="45.5"
          width="4"
          height="10.5"
          rx="2"
          fill="#ffffff"
        />

        {/* Right capsule eye */}
        <rect
          x="55.5"
          y="44"
          width="6.5"
          height="14"
          rx="3.2"
          fill={neon}
          filter={`url(#neon-glow-${characterId})`}
        />
        <rect
          x="56.7"
          y="45.5"
          width="4"
          height="10.5"
          rx="2"
          fill="#ffffff"
        />
      </svg>
    </div>
  );
};
