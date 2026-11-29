import type { ClearanceTier } from '@/db/types';

interface IconProps {
  className?: string;
}

/** Scales of Purgatory — balanced Heaven/Hell brand emblem */
export function PurgatoryScalesIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3v18M8 21h8" />
      <circle cx="12" cy="3" r="1.2" fill="currentColor" stroke="none" />
      <path d="M4 7h16" className="origin-[12px_7px] transition-transform duration-300 group-hover:rotate-[-4deg]" />
      <path d="M6 7l-2.5 6h5L6 7z" />
      <path d="M18 7l-2.5 6h5L18 7z" />
      <path d="M3.5 13a2.5 2.5 0 0 0 5 0M15.5 13a2.5 2.5 0 0 0 5 0" />
    </svg>
  );
}

/** All-Seeing Eye of the Prophet — Divine Sight / Intercept */
export function ProphetEyeIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z" />
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
      <path d="M12 2v2M12 20v2M5 5l1.5 1.5M19 5l-1.5 1.5" opacity="0.7" />
    </svg>
  );
}

/** Leap of Faith — Winged twin-blade / Double Grace risk */
export function LeapFaithIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3l3.5 6.5L12 13l-3.5-3.5L12 3z" />
      <path d="M3 8c3 0 5.5 1.5 6.5 4.5-2.5 0-4.5-.8-6-2.5" />
      <path d="M21 8c-3 0-5.5 1.5-6.5 4.5 2.5 0 4.5-.8 6-2.5" />
      <path d="M12 13v8M9 18l3 3 3-3" />
    </svg>
  );
}

/** Ascending Flame / Halo Streak */
export function SoulFlameIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2l4 7-4 3-4-3 4-7z" />
      <path d="M7 13l5 4 5-4" />
      <path d="M9 18l3 3 3-3" opacity="0.75" />
    </svg>
  );
}

/** Sin / Abyssal Trident Gauge */
export function AbyssGaugeIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3v18M6 6v4a6 6 0 0 0 12 0V6" />
      <path d="M4 8l2-2 2 2M16 8l2-2 2 2M10 5l2-2 2 2" />
    </svg>
  );
}

/** Seal / Transmit Answer Arrow */
export function SealTransmitIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 12h14" />
      <path d="M13 6l6 6-6 6" />
      <path d="M4 7v10" opacity="0.65" />
    </svg>
  );
}

/** Choir / Sound On & Off */
export function SoundIcon({
  muted,
  className = 'h-4 w-4',
}: IconProps & { muted: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 9h4l5-4v14l-5-4H4V9z" />
      {muted ? (
        <path d="M17 9l4 6M21 9l-4 6" />
      ) : (
        <>
          <path d="M16.5 8.5a5 5 0 0 1 0 7" />
          <path d="M19.5 6a8.5 8.5 0 0 1 0 12" opacity="0.7" />
        </>
      )}
    </svg>
  );
}

/** Tome of Trials / Archive */
export function TomeArchiveIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z" />
      <path d="M5 17a3 3 0 0 1 3-3h11" />
      <path d="M12 7v4M10 9h4" />
    </svg>
  );
}

/** Judgment Ledger / Stats */
export function LedgerStatsIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 20h16" />
      <path d="M7 16v-5M12 16V6M17 16v-8" strokeWidth="2" />
      <path d="M6 4h2M11 3h2M16 5h2" opacity="0.6" />
    </svg>
  );
}

/** Oracle / Rules */
export function OracleHelpIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" />
      <path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Crowd Shadows (Top Traps) */
export function CrowdShadowsIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="7" r="2.5" />
      <path d="M7 20v-2a5 5 0 0 1 10 0v2" />
      <circle cx="5.5" cy="9" r="1.8" opacity="0.7" />
      <path d="M2 20v-1.5a3.5 3.5 0 0 1 4-3.4" opacity="0.7" />
      <circle cx="18.5" cy="9" r="1.8" opacity="0.7" />
      <path d="M22 20v-1.5a3.5 3.5 0 0 0-4-3.4" opacity="0.7" />
    </svg>
  );
}

/** Celestial Gem / Rarest Signal */
export function CelestialGemIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2z" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** 5 Bespoke Judgment Tier Seals (Seraph, Angelic, Pilgrim, Tempted, Damned) */
export function TierSealIcon({
  tier,
  className = 'h-4 w-4',
}: {
  tier: ClearanceTier;
  className?: string;
}) {
  if (tier === 'GHOST') {
    // SERAPH: Halo + Radiant Wings
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className={className}
        aria-hidden="true"
      >
        <ellipse cx="12" cy="5.5" rx="5.5" ry="2" />
        <path d="M3 10c3.5 0 6.5 2 8 6.5C8 16.5 5 15 3 12.5" />
        <path d="M21 10c-3.5 0-6.5 2-8 6.5 3 0 6-1.5 8-4" />
        <path d="M12 10v11" />
      </svg>
    );
  }
  if (tier === 'SHADOW') {
    // ANGELIC: Ascending Star & Feather
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className={className}
        aria-hidden="true"
      >
        <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3z" />
        <circle cx="12" cy="11" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (tier === 'COVERT') {
    // PILGRIM: Purgatory Lantern
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className={className}
        aria-hidden="true"
      >
        <path d="M9 4h6M10 4v2h4V4" />
        <path d="M7 8h10l-1.5 10h-7L7 8z" />
        <path d="M12 11v4" strokeWidth="2" />
        <path d="M8 20h8" />
      </svg>
    );
  }
  if (tier === 'EXPOSED') {
    // TEMPTED: Abyssal Chains / Warning Triangle
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className={className}
        aria-hidden="true"
      >
        <polygon points="12 3 21 19 3 19" />
        <path d="M12 9v5" strokeWidth="1.8" />
        <circle cx="12" cy="16.5" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  // BURNED -> DAMNED: Shattered Hell Seal
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
      aria-hidden="true"
    >
      <polygon points="12 2 20 7 20 17 12 22 4 17 4 7" />
      <path d="M8 8l8 8M16 8l-8 8" />
    </svg>
  );
}
