import React, { useState } from 'react';
import titleIllustration from '../assets/images/title_splash_bg_1797575723618.jpg';
import squadIllustration from '../assets/images/config_squad_bg_1797485910165.jpg';
import versusIllustration from '../assets/images/config_versus_bg_1797485913324.jpg';
import rulesIllustration from '../assets/images/config_rules_bg_1797485912218.jpg';

export type LobbyIllustrationVariant = 'title' | 'squad' | 'versus' | 'rules';

interface LobbyIllustrationBackdropProps {
  variant: LobbyIllustrationVariant;
}

const VARIANT_META: Record<
  LobbyIllustrationVariant,
  { src: string; alt: string; accentGlow: string; showcaseCenter: boolean }
> = {
  title: {
    src: titleIllustration,
    alt: 'Ilustração principal com os MechaBombers Vektor, Nova, Aegis, Bastion, Hopper e Sprout na arena orbital',
    accentGlow:
      'radial-gradient(ellipse 74% 58% at 50% 42%, rgba(56, 189, 248, 0.08) 0%, transparent 74%)',
    showcaseCenter: true,
  },
  squad: {
    src: squadIllustration,
    alt: 'Ilustração dos MechaBombers Vektor, Hopper, Nova e Aegis no hangar orbital',
    accentGlow:
      'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(255, 255, 255, 0.24) 0%, transparent 74%)',
    showcaseCenter: false,
  },
  versus: {
    src: versusIllustration,
    alt: 'Ilustração de confronto entre esquadrões MechaBombers Vektor e Echo contra Bastion e Prism',
    accentGlow:
      'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(56, 189, 248, 0.14) 0%, transparent 74%)',
    showcaseCenter: false,
  },
  rules: {
    src: rulesIllustration,
    alt: 'Ilustração tática dos MechaBombers Fuse, Sprout e Clamp na oficina de regras e itens',
    accentGlow:
      'radial-gradient(ellipse 68% 58% at 50% 48%, rgba(14, 165, 233, 0.14) 0%, transparent 74%)',
    showcaseCenter: false,
  },
};

export const LobbyIllustrationBackdrop: React.FC<LobbyIllustrationBackdropProps> = ({
  variant,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = VARIANT_META[variant];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
    >
      {!imgFailed && (
        <img
          src={meta.src}
          alt={meta.alt}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover scale-[1.01] ${
            meta.showcaseCenter
              ? 'object-[center_36%] opacity-100 dark:opacity-95'
              : 'object-center opacity-90 dark:opacity-80'
          }`}
        />
      )}

      {meta.showcaseCenter ? (
        <>
          {/* Title showcase scrim: keeps central MechaBombers crystal-clear while framing top bar & bottom dock */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#eaf2ff]/42 via-transparent to-[#dce9ff]/68 dark:from-[#060d1c]/58 dark:via-[#060d1c]/12 dark:to-[#040812]/78" />
        </>
      ) : (
        <>
          {/* Dual-theme config readability scrim: preserves edge artwork while keeping center panels crisp */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#eaf2ff]/55 via-[#eef5ff]/42 to-[#dbe9ff]/62 dark:from-[#060d1c]/62 dark:via-[#070f21]/46 dark:to-[#040812]/68" />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 62% 60% at 50% 50%, rgba(244, 248, 255, 0.56) 0%, rgba(244, 248, 255, 0.18) 64%, rgba(15, 43, 91, 0.08) 100%)',
            }}
          />
          <div
            className="absolute inset-0 hidden dark:block"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 64% 62% at 50% 50%, rgba(6, 12, 26, 0.64) 0%, rgba(6, 12, 26, 0.24) 68%, rgba(2, 6, 16, 0.42) 100%)',
            }}
          />
        </>
      )}

      <div
        className="absolute inset-0"
        style={{ backgroundImage: meta.accentGlow }}
      />
    </div>
  );
};
