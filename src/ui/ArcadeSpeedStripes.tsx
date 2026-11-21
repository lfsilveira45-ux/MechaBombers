import React from 'react';

interface ArcadeSpeedStripesProps {
  className?: string;
}

export const ArcadeSpeedStripes: React.FC<ArcadeSpeedStripesProps> = ({ className = '' }) => {
  return (
    <div
      aria-hidden="true"
      className={`items-center gap-1.5 px-3 py-1 rounded-sm overflow-hidden select-none pointer-events-none ${className}`}
      style={{
        background:
          'linear-gradient(90deg, rgba(147, 197, 253, 0.55) 0%, rgba(147, 197, 253, 0.25) 55%, rgba(147, 197, 253, 0) 100%)',
      }}
    >
      {[0.95, 0.82, 0.65, 0.45, 0.25].map((opacity, i) => (
        <span
          key={i}
          className="inline-block w-2.5 h-5 -skew-x-[24deg] rounded-[1px]"
          style={{
            backgroundColor: '#5DA5FA',
            opacity,
          }}
        />
      ))}
    </div>
  );
};
