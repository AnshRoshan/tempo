import React from 'react';

export const TempoMark: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <span
    className={`${className} rounded-xl bg-[var(--blue)] text-[var(--accent-ink)] grid place-items-center shrink-0`}
    aria-hidden="true"
  >
    <svg viewBox="0 0 28 28" className="w-[66%] h-[66%]" fill="none">
      <path d="M2 20 12 5h6L8 20z M11 20l8-12h6l-8 12z M19 20l5-7h4l-5 7z" fill="currentColor" />
    </svg>
  </span>
);

export const ExerciseGlyph: React.FC<{ path?: string }> = ({ path }) => {
  const d =
    path ||
    'M6 12h12 M4 9v6 M20 9v6 M8 8v8 M16 8v8';
  return (
    <span className="w-10 h-10 rounded-xl bg-[var(--tint)] text-[var(--blue)] grid place-items-center shrink-0">
      <svg
        viewBox="0 0 24 24"
        className="w-6 h-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={d} />
      </svg>
    </span>
  );
};

export const HeroTrackArt: React.FC = () => (
  <svg
    viewBox="0 0 330 250"
    className="absolute right-[-3%] top-0 h-full w-[52%] z-0 pointer-events-none select-none opacity-80"
    style={{ maskImage: 'linear-gradient(90deg, transparent, black 26%)' }}
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
  >
    <defs>
      <pattern id="tempoDots" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="0.8" fill="var(--blue)" opacity="0.16" />
      </pattern>
    </defs>
    <rect width="330" height="250" fill="url(#tempoDots)" />
    <g transform="rotate(-27 190 125)" fill="none" stroke="var(--blue)" strokeOpacity="0.18" strokeWidth="1.35">
      {Array.from({ length: 11 }, (_, n) => (
        <rect
          key={n}
          x={55 - n * 10}
          y={60 - n * 10}
          width={163 + n * 20}
          height={85 + n * 20}
          rx={42 + n * 10}
        />
      ))}
    </g>
    <g transform="rotate(-27 190 125)" fill="none" stroke="var(--blue)">
      <rect
        x="35"
        y="40"
        width="203"
        height="125"
        rx="62"
        strokeWidth="2.2"
        strokeDasharray="116 460"
        strokeDashoffset="27"
      />
      <circle cx="184" cy="40" r="4.5" fill="var(--blue)" />
      <circle cx="184" cy="40" r="9" opacity="0.24" fill="var(--blue)" />
    </g>
  </svg>
);
