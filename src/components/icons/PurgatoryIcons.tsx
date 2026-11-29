"use client";

import * as React from "react";

export interface PurgatoryIconProps extends React.SVGProps<SVGSVGElement> {
  /** Pixel size (default: 32) */
  size?: number | string;
  /** Activates stateful GPU micro-animations */
  active?: boolean;
  /** Activates armed state for Wings of Faith x2 */
  armed?: boolean;
  /** Accessible label. If omitted, icon is marked aria-hidden="true" */
  label?: string;
}

function createPurgatoryIcon(
  id: string,
  displayName: string,
  renderBody: (uid: string) => React.ReactNode
) {
  const Icon = React.forwardRef<SVGSVGElement, PurgatoryIconProps>(
    ({ size = 32, active = false, armed = false, label, className, ...rest }, ref) => {
      const rawId = React.useId();
      const uid = `pg-${id}-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
      const classes = ["pg-icon", `pg-icon--${id}`, className].filter(Boolean).join(" ");

      return (
        <svg
          ref={ref}
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          width={size}
          height={size}
          className={classes}
          data-active={active ? "true" : undefined}
          data-armed={armed ? "true" : undefined}
          role={label ? "img" : undefined}
          aria-label={label}
          aria-hidden={label ? undefined : true}
          focusable="false"
          {...rest}
        >
          {renderBody(uid)}
        </svg>
      );
    }
  );
  Icon.displayName = displayName;
  return Icon;
}

/** Весы Чистилища (replaces lucide-react: Lock) */
export const BrandScalesIcon = createPurgatoryIcon(
  "brand-scales",
  "BrandScalesIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="52%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="55%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#3B82F6"/>
    </linearGradient>
    <linearGradient id={`${uid}-fire`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="45%" stopColor="#FF9E44"/>
      <stop offset="100%" stopColor="#FF3B4E"/>
    </linearGradient>
  </defs>
  <rect x="21" y="13" width="6" height="24" rx="2.5" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M13 42 C13 37.5 17 35 24 35 C31 35 35 37.5 35 42 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M18 39 H30" stroke="#FFE680" strokeWidth="2" strokeLinecap="round" opacity="0.8"/>
  <g className="pg-scales-beam">
    <path d="M9 14 Q24 10 39 14" fill="none" stroke="#1B1028" strokeWidth="5.6" strokeLinecap="round"/>
    <path d="M9 14 Q24 10 39 14" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="2.8" strokeLinecap="round"/>
    <g className="pg-scales-pan-l">
      <path d="M11 14.5 L6.5 26 M11 14.5 L15.5 26" stroke="#1B1028" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M8.5 23.5 C8.5 18 11.5 16.5 14 17.5 C13.5 21 11.5 23.5 8.5 23.5 Z" fill={`url(#${uid}-sky)`} stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M4.5 26 H17.5 C17 30.5 14.5 32.5 11 32.5 C7.5 32.5 5 30.5 4.5 26 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
      <ellipse cx="9.2" cy="28.3" rx="2.2" ry="0.9" fill="#FFFFFF" opacity="0.75"/>
    </g>
    <g className="pg-scales-pan-r">
      <path d="M37 14.5 L32.5 26 M37 14.5 L41.5 26" stroke="#1B1028" strokeWidth="2.2" strokeLinecap="round"/>
      <path d="M37 16.5 C39.8 19.5 40.2 22.8 37 24.8 C33.8 22.8 34.2 19.5 37 16.5 Z" fill={`url(#${uid}-fire)`} stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
      <path d="M30.5 26 H43.5 C43 30.5 40.5 32.5 37 32.5 C33.5 32.5 31 30.5 30.5 26 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
      <ellipse cx="35.2" cy="28.3" rx="2.2" ry="0.9" fill="#FFFFFF" opacity="0.75"/>
    </g>
  </g>
  <circle cx="24" cy="12" r="4.8" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5"/>
  <circle cx="22.6" cy="10.6" r="1.4" fill="#FFFFFF" opacity="0.85"/>
    </>
  )
);

/** Маркер Души (replaces lucide-react: CircleDot) */
export const SoulOrbIcon = createPurgatoryIcon(
  "soul-orb",
  "SoulOrbIcon",
  (uid) => (
    <>
<defs>
    <radialGradient id={`${uid}-aura`} cx="50%" cy="55%" r="50%">
      <stop offset="0%" stopColor="#7DE8FF" stopOpacity="0.7"/>
      <stop offset="100%" stopColor="#3B82F6" stopOpacity="0"/>
    </radialGradient>
    <radialGradient id={`${uid}-orb`} cx="38%" cy="32%" r="65%">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="45%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#3B82F6"/>
    </radialGradient>
    <linearGradient id={`${uid}-halo`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="60%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
  </defs>
  <circle cx="24" cy="29" r="17" fill={`url(#${uid}-aura)`}/>
  <g className="pg-soul-halo">
    <ellipse cx="24" cy="9.5" rx="10.5" ry="3.6" fill="none" stroke="#1B1028" strokeWidth="5.6"/>
    <ellipse cx="24" cy="9.5" rx="10.5" ry="3.6" fill="none" stroke={`url(#${uid}-halo)`} strokeWidth="2.6"/>
    <path d="M18.5 8.5 Q24 7 29.5 8.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.85"/>
  </g>
  <g className="pg-soul-body">
    <path d="M24 14.5 C31.5 18 36 24.5 36 31.2 C36 38.2 30.8 43 24 43 C17.2 43 12 38.2 12 31.2 C12 24.5 16.5 18 24 14.5 Z" fill={`url(#${uid}-orb)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M15.5 36.5 C18 40 28.5 41 33 35.5 C31.5 40.2 27.5 42.2 24 42.2 C19.8 42.2 16.5 40 15.5 36.5 Z" fill="#2563EB" opacity="0.35"/>
    <ellipse cx="18.2" cy="23" rx="3.2" ry="1.8" transform="rotate(-32 18.2 23)" fill="#FFFFFF" opacity="0.85"/>
    <circle cx="19.5" cy="30.5" r="2.5" fill="#1B1028"/>
    <circle cx="28.5" cy="30.5" r="2.5" fill="#1B1028"/>
    <circle cx="18.7" cy="29.6" r="0.95" fill="#FFFFFF"/>
    <circle cx="27.7" cy="29.6" r="0.95" fill="#FFFFFF"/>
    <ellipse cx="15.8" cy="33.2" rx="2.1" ry="1.2" fill="#FF6B8B" opacity="0.72"/>
    <ellipse cx="32.2" cy="33.2" rx="2.1" ry="1.2" fill="#FF6B8B" opacity="0.72"/>
    <path d="M21.8 33.4 Q24 35.4 26.2 33.4" fill="none" stroke="#1B1028" strokeWidth="2" strokeLinecap="round"/>
  </g>
    </>
  )
);

/** Огонь Стрика (replaces lucide-react: Flame) */
export const StreakFlameIcon = createPurgatoryIcon(
  "streak-flame",
  "StreakFlameIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-outer`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF9E44"/>
      <stop offset="50%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#9E132C"/>
    </linearGradient>
    <linearGradient id={`${uid}-inner`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="45%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#FF9E44"/>
    </linearGradient>
  </defs>
  <g className="pg-flame-spark">
    <path d="M35.5 6.5 L37.2 10 L40.5 11.5 L37.2 13 L35.5 16.5 L33.8 13 L30.5 11.5 L33.8 10 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="2.1" strokeLinejoin="round"/>
  </g>
  <g className="pg-flame-body">
    <path d="M24 5.5 C29 12.5 37 18.5 37 28.5 C37 36.8 31.2 42.5 24 42.5 C16.8 42.5 11 36.8 11 28.5 C11 22.8 13.8 18.5 16.8 15.8 C16.8 19.2 18.5 21 20 21 C19.4 15.5 21 10 24 5.5 Z" fill={`url(#${uid}-outer)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M24 18.5 C27.8 23 30.8 26.8 30.8 32 C30.8 36.6 27.8 39.8 24 39.8 C20.2 39.8 17.2 36.6 17.2 32 C17.2 27.2 20.4 23 24 18.5 Z" fill={`url(#${uid}-inner)`} stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
    <ellipse cx="21.8" cy="30.5" rx="2.1" ry="3.6" transform="rotate(-12 21.8 30.5)" fill="#FFFFFF" opacity="0.82"/>
  </g>
    </>
  )
);

/** Золотой колокол (replaces lucide-react: Volume2) */
export const SoundOnIcon = createPurgatoryIcon(
  "sound-on",
  "SoundOnIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="100%" stopColor="#7DE8FF"/>
    </linearGradient>
  </defs>
  <g className="pg-bell-body">
    <circle cx="21" cy="37.5" r="4.2" fill="#C87A14" stroke="#1B1028" strokeWidth="2.5"/>
    <path d="M21 9.5 C14.5 9.5 11.2 14.2 11.2 21.5 L8.2 31.8 C7.6 33.8 9 35.5 11 35.5 H31 C33 35.5 34.4 33.8 33.8 31.8 L30.8 21.5 C30.8 14.2 27.5 9.5 21 9.5 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <circle cx="21" cy="8.2" r="3" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.4"/>
    <path d="M14.5 17.5 C14.5 14.2 16.5 12.6 19 12.4" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.85"/>
    <path d="M12.5 32 H29.5" stroke="#C87A14" strokeWidth="2.2" strokeLinecap="round" opacity="0.55"/>
  </g>
  <g className="pg-bell-wave-1">
    <path d="M36.5 17.5 C39.5 20.5 39.5 27.5 36.5 30.5" fill="none" stroke="#1B1028" strokeWidth="5.2" strokeLinecap="round"/>
    <path d="M36.5 17.5 C39.5 20.5 39.5 27.5 36.5 30.5" fill="none" stroke={`url(#${uid}-sky)`} strokeWidth="2.4" strokeLinecap="round"/>
  </g>
  <g className="pg-bell-wave-2">
    <path d="M41.2 13.5 C45.5 18.5 45.5 29.5 41.2 34.5" fill="none" stroke="#1B1028" strokeWidth="5.2" strokeLinecap="round"/>
    <path d="M41.2 13.5 C45.5 18.5 45.5 29.5 41.2 34.5" fill="none" stroke={`url(#${uid}-sky)`} strokeWidth="2.4" strokeLinecap="round"/>
  </g>
    </>
  )
);

/** Каменный колокол (Mute) (replaces lucide-react: VolumeX) */
export const SoundOffIcon = createPurgatoryIcon(
  "sound-off",
  "SoundOffIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-stone`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#D8D2E8"/>
      <stop offset="55%" stopColor="#8B7FA6"/>
      <stop offset="100%" stopColor="#52466B"/>
    </linearGradient>
    <linearGradient id={`${uid}-red`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FF9E44"/>
      <stop offset="50%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#9E132C"/>
    </linearGradient>
  </defs>
  <circle cx="24" cy="37.5" r="4.2" fill="#52466B" stroke="#1B1028" strokeWidth="2.5"/>
  <path d="M24 9.5 C17.5 9.5 14.2 14.2 14.2 21.5 L11.2 31.8 C10.6 33.8 12 35.5 14 35.5 H34 C36 35.5 37.4 33.8 36.8 31.8 L33.8 21.5 C33.8 14.2 30.5 9.5 24 9.5 Z" fill={`url(#${uid}-stone)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <circle cx="24" cy="8.2" r="3" fill={`url(#${uid}-stone)`} stroke="#1B1028" strokeWidth="2.4"/>
  <path d="M17.5 17 C17.5 14.5 19.2 13 21.2 12.6" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.6"/>
  <line x1="8.5" y1="8.5" x2="39.5" y2="39.5" stroke="#1B1028" strokeWidth="7.4" strokeLinecap="round"/>
  <line x1="8.5" y1="8.5" x2="39.5" y2="39.5" stroke={`url(#${uid}-red)`} strokeWidth="3.6" strokeLinecap="round"/>
  <line x1="11.5" y1="10.2" x2="22" y2="20.7" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.65"/>
    </>
  )
);

/** Книга Судеб (replaces lucide-react: Archive) */
export const BookOfFatesIcon = createPurgatoryIcon(
  "book-of-fates",
  "BookOfFatesIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-vio`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#C4B5FD"/>
      <stop offset="45%" stopColor="#8B5CF6"/>
      <stop offset="100%" stopColor="#4C1D95"/>
    </linearGradient>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#D98A16"/>
    </linearGradient>
    <linearGradient id={`${uid}-gem`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="50%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#3B82F6"/>
    </linearGradient>
  </defs>
  <g className="pg-book-whole">
    <path d="M29 36 V44.5 L32.5 42 L36 44.5 V36 Z" fill="#FF3B4E" stroke="#1B1028" strokeWidth="2.3" strokeLinejoin="round"/>
    <rect x="9" y="6.5" width="30" height="33.5" rx="4.5" fill={`url(#${uid}-vio)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M9 11 C9 8.5 11 6.5 13.5 6.5 H16.5 V40 H13.5 C11 40 9 38 9 35.5 Z" fill="#4C1D95" stroke="#1B1028" strokeWidth="2.5"/>
    <path d="M12.5 34.5 H38.5 V39.5 H13.5 C11.5 39.5 10.5 37 12.5 34.5 Z" fill="#FFF4D6" stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="M31.5 6.5 H36 C37.8 6.5 39 7.8 39 9.5 V14" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="3.2" strokeLinecap="round"/>
    <path d="M27.5 14 L33 21.5 L27.5 29 L22 21.5 Z" fill={`url(#${uid}-gem)`} stroke="#1B1028" strokeWidth="2.3" strokeLinejoin="round"/>
    <ellipse cx="26" cy="19.5" rx="1.6" ry="2.4" transform="rotate(-20 26 19.5)" fill="#FFFFFF" opacity="0.85"/>
    <path d="M19.5 11 H26" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.5"/>
  </g>
    </>
  )
);

/** Скрижаль Статистики (replaces lucide-react: BarChart3) */
export const OracleStatsIcon = createPurgatoryIcon(
  "oracle-stats",
  "OracleStatsIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-hell`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF9E44"/>
      <stop offset="100%" stopColor="#FF3B4E"/>
    </linearGradient>
    <linearGradient id={`${uid}-purg`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#C4B5FD"/>
      <stop offset="100%" stopColor="#6D28D9"/>
    </linearGradient>
    <linearGradient id={`${uid}-heav`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
  </defs>
  <rect x="6" y="38.5" width="36" height="5" rx="2.5" fill="#52466B" stroke="#1B1028" strokeWidth="2.5"/>
  <rect x="8.5" y="23.5" width="8.5" height="15" rx="2.5" fill={`url(#${uid}-hell)`} stroke="#1B1028" strokeWidth="2.5"/>
  <rect x="19.8" y="16.5" width="8.5" height="22" rx="2.5" fill={`url(#${uid}-purg)`} stroke="#1B1028" strokeWidth="2.5"/>
  <rect x="31" y="10.5" width="8.5" height="28" rx="2.5" fill={`url(#${uid}-heav)`} stroke="#1B1028" strokeWidth="2.5"/>
  <line x1="11.2" y1="26.5" x2="11.2" y2="33" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.72"/>
  <line x1="22.5" y1="19.5" x2="22.5" y2="28" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.72"/>
  <line x1="33.8" y1="13.5" x2="33.8" y2="24" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.82"/>
  <path d="M13 6 L14.5 9.8 L18.5 11.2 L14.5 12.6 L13 16.4 L11.5 12.6 L7.5 11.2 L11.5 9.8 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="2.1" strokeLinejoin="round"/>
    </>
  )
);

/** Свиток Оракула (replaces lucide-react: HelpCircle) */
export const ScrollGuideIcon = createPurgatoryIcon(
  "scroll-guide",
  "ScrollGuideIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-parch`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFDF5"/>
      <stop offset="65%" stopColor="#F6E2B3"/>
      <stop offset="100%" stopColor="#D9B472"/>
    </linearGradient>
    <radialGradient id={`${uid}-wax`} cx="35%" cy="35%" r="65%">
      <stop offset="0%" stopColor="#FF7885"/>
      <stop offset="55%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#9E132C"/>
    </radialGradient>
  </defs>
  <rect x="9.5" y="10.5" width="29" height="27" rx="3" fill={`url(#${uid}-parch)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <rect x="6" y="6.5" width="36" height="7" rx="3.5" fill="#E9C786" stroke="#1B1028" strokeWidth="2.5"/>
  <rect x="6" y="34.5" width="36" height="7" rx="3.5" fill="#E9C786" stroke="#1B1028" strokeWidth="2.5"/>
  <line x1="10" y1="9" x2="26" y2="9" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  <path d="M19.5 19.2 C19.5 16.8 21.5 15.5 24 15.5 C26.6 15.5 28.4 17 28.4 19.2 C28.4 21.5 25.2 22.2 24.4 24.4 V25.4" fill="none" stroke="#1B1028" strokeWidth="3" strokeLinecap="round"/>
  <circle cx="24.2" cy="29.8" r="1.9" fill="#1B1028"/>
  <circle cx="35.5" cy="34.5" r="5.5" fill={`url(#${uid}-wax)`} stroke="#1B1028" strokeWidth="2.4"/>
  <circle cx="33.8" cy="32.8" r="1.4" fill="#FFFFFF" opacity="0.75"/>
    </>
  )
);

/** Око Пророка (replaces lucide-react: Radio) */
export const TacticProphetEyeIcon = createPurgatoryIcon(
  "tactic-prophet-eye",
  "TacticProphetEyeIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <radialGradient id={`${uid}-iris`} cx="40%" cy="35%" r="65%">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="45%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#2563EB"/>
    </radialGradient>
  </defs>
  <g className="pg-eye-rays-a">
    <line x1="24" y1="4.5" x2="24" y2="10.5" stroke="#1B1028" strokeWidth="5.2" strokeLinecap="round"/>
    <line x1="24" y1="4.5" x2="24" y2="10.5" stroke="#FFE680" strokeWidth="2.4" strokeLinecap="round"/>
    <line x1="12" y1="8.5" x2="15.5" y2="13" stroke="#1B1028" strokeWidth="4.8" strokeLinecap="round"/>
    <line x1="12" y1="8.5" x2="15.5" y2="13" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
    <line x1="36" y1="8.5" x2="32.5" y2="13" stroke="#1B1028" strokeWidth="4.8" strokeLinecap="round"/>
    <line x1="36" y1="8.5" x2="32.5" y2="13" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
  </g>
  <g className="pg-eye-rays-b">
    <line x1="24" y1="39.5" x2="24" y2="43.5" stroke="#1B1028" strokeWidth="4.8" strokeLinecap="round"/>
    <line x1="24" y1="39.5" x2="24" y2="43.5" stroke="#7DE8FF" strokeWidth="2.2" strokeLinecap="round"/>
  </g>
  <path d="M4.5 25 C9.5 16 16.5 13.5 24 13.5 C31.5 13.5 38.5 16 43.5 25 C38.5 34 31.5 36.5 24 36.5 C16.5 36.5 9.5 34 4.5 25 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M8.8 25 C12.8 18.8 18.2 17 24 17 C29.8 17 35.2 18.8 39.2 25 C35.2 31.2 29.8 33 24 33 C18.2 33 12.8 31.2 8.8 25 Z" fill="#FFFFFF" stroke="#1B1028" strokeWidth="2.2"/>
  <g className="pg-eye-pupil">
    <circle cx="24" cy="25" r="7.2" fill={`url(#${uid}-iris)`} stroke="#1B1028" strokeWidth="2.2"/>
    <circle cx="24" cy="25" r="3.4" fill="#1B1028"/>
    <circle cx="21.5" cy="22.4" r="2.1" fill="#FFFFFF" opacity="0.92"/>
    <circle cx="26.4" cy="27.2" r="1" fill="#FFFFFF" opacity="0.75"/>
  </g>
    </>
  )
);

/** Крылья Веры x2 (replaces lucide-react: Zap) */
export const TacticWingsX2Icon = createPurgatoryIcon(
  "tactic-wings-x2",
  "TacticWingsX2Icon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF2B2"/>
      <stop offset="50%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <linearGradient id={`${uid}-ruby`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF8A65"/>
      <stop offset="48%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#9E132C"/>
    </linearGradient>
  </defs>
  <g className="pg-wing-l">
    <path d="M21 20 C14 13 6 11 4.5 15.5 C3.5 18.5 7 20.5 9.5 21 C5.5 22 4.8 26 8.5 27.5 C7.5 30 10.5 32.5 15 31.5 L21 29 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <path d="M8.5 16.5 L15 19" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  </g>
  <g className="pg-wing-r">
    <path d="M27 20 C34 13 42 11 43.5 15.5 C44.5 18.5 41 20.5 38.5 21 C42.5 22 43.2 26 39.5 27.5 C40.5 30 37.5 32.5 33 31.5 L27 29 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <path d="M39.5 16.5 L33 19" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
  </g>
  <g className="pg-wings-shield">
    <path d="M24 9 L34 13.2 V25 C34 32.5 29.5 37.5 24 41 C18.5 37.5 14 32.5 14 25 V13.2 Z" fill={`url(#${uid}-ruby)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M25.8 14.5 L19.2 25.2 H24 L22.2 34.5 L29.2 23.2 H24.2 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M17.2 15.5 L21.2 13.8" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.75"/>
  </g>
    </>
  )
);

/** Трезубец Пекла (replaces lucide-react: ShieldAlert) */
export const SinTridentIcon = createPurgatoryIcon(
  "sin-trident",
  "SinTridentIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-lava`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="35%" stopColor="#FF9E44"/>
      <stop offset="72%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#9E132C"/>
    </linearGradient>
  </defs>
  <g className="pg-trident-body">
    <rect x="21.5" y="13" width="5" height="29.5" rx="2.5" fill={`url(#${uid}-lava)`} stroke="#1B1028" strokeWidth="2.5"/>
    <path d="M11 11.5 L15.2 16 L12.8 16.8 C13.2 23.5 17.5 26 24 26 C30.5 26 34.8 23.5 35.2 16.8 L32.8 16 L37 11.5 L39.2 17.5 L37.8 23 C36.5 28.5 31.2 31.2 24 31.2 C16.8 31.2 11.5 28.5 10.2 23 L8.8 17.5 Z" fill={`url(#${uid}-lava)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <path d="M24 4.5 L29.2 14.2 L24 12.2 L18.8 14.2 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <rect x="18.5" y="34" width="11" height="4.5" rx="2.2" fill="#FF9E44" stroke="#1B1028" strokeWidth="2.3"/>
    <line x1="23.2" y1="15.5" x2="23.2" y2="23.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.75"/>
  </g>
    </>
  )
);

/** Шепот Оракула (replaces lucide-react: ShieldQuestion) */
export const TypoWhisperIcon = createPurgatoryIcon(
  "typo-whisper",
  "TypoWhisperIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-cloud`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#DDD6FE"/>
      <stop offset="50%" stopColor="#A78BFA"/>
      <stop offset="100%" stopColor="#5B21B6"/>
    </linearGradient>
  </defs>
  <path d="M13 34.5 H16.5 L12.5 42 L22.5 34.5 H34.5 C39.5 34.5 43 31 43 26.2 C43 21.8 39.8 18.6 35.8 18.2 C35 12 29.8 8 23.5 8 C17.6 8 12.8 11.8 11.8 17.2 C7.8 17.8 5 21 5 25.5 C5 30.5 8.5 34.5 13 34.5 Z" fill={`url(#${uid}-cloud)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M16.5 13.5 C19 11.5 22.5 11 25.5 11.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.75"/>
  <path d="M20.5 19.2 C20.5 17 22.2 15.8 24.4 15.8 C26.6 15.8 28.2 17.2 28.2 19.2 C28.2 21.2 25.2 21.8 24.4 23.8 V24.8" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round"/>
  <circle cx="24.4" cy="29" r="1.9" fill="#FFFFFF"/>
  <path d="M39.5 6 L41 9.5 L44.5 11 L41 12.5 L39.5 16 L38 12.5 L34.5 11 L38 9.5 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
    </>
  )
);

/** Стрела Вердикта (replaces lucide-react: Send) */
export const SubmitSealIcon = createPurgatoryIcon(
  "submit-seal",
  "SubmitSealIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <linearGradient id={`${uid}-red`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FF9E44"/>
      <stop offset="100%" stopColor="#FF3B4E"/>
    </linearGradient>
  </defs>
  <g className="pg-submit-arrow">
    <path d="M5 14.5 L14.5 20.5 V27.5 L5 33.5 L9.5 24 Z" fill={`url(#${uid}-red)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <rect x="11" y="20.5" width="15" height="7" rx="2" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5"/>
    <path d="M22.5 11.5 L43 24 L22.5 36.5 L26.5 24 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M26.5 17 L35.5 22.4" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.85"/>
  </g>
    </>
  )
);

/** СЕРАФИМ (< 1.5%) (replaces lucide-react: Ghost) */
export const TierSeraphIcon = createPurgatoryIcon(
  "tier-seraph",
  "TierSeraphIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="65%" stopColor="#D7F7FF"/>
      <stop offset="100%" stopColor="#7DE8FF"/>
    </linearGradient>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
  </defs>
  <g className="pg-seraph-halo">
    <ellipse cx="24" cy="9.5" rx="9.5" ry="3.2" fill="none" stroke="#1B1028" strokeWidth="5.2"/>
    <ellipse cx="24" cy="9.5" rx="9.5" ry="3.2" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="2.5"/>
  </g>
  <g className="pg-seraph-wl">
    <path d="M19 22 C13 15 4.5 14 4 19.2 C3.6 22.8 7.5 24.5 9.5 25 C5.8 26.5 5.5 31 9.5 32.2 C9 35.5 13 37.5 18 35.2 L20.5 31 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
  </g>
  <g className="pg-seraph-wr">
    <path d="M29 22 C35 15 43.5 14 44 19.2 C44.4 22.8 40.5 24.5 38.5 25 C42.2 26.5 42.5 31 38.5 32.2 C39 35.5 35 37.5 30 35.2 L27.5 31 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
  </g>
  <circle cx="24" cy="27.5" r="10.2" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6"/>
  <path d="M24 20.5 L26 25.2 L30.8 27.5 L26 29.8 L24 34.5 L22 29.8 L17.2 27.5 L22 25.2 Z" fill="#FFFFFF" stroke="#1B1028" strokeWidth="1.9" strokeLinejoin="round"/>
  <ellipse cx="20.2" cy="21.5" rx="2.4" ry="1.2" transform="rotate(-32 20.2 21.5)" fill="#FFFFFF" opacity="0.8"/>
    </>
  )
);

/** АНГЕЛ (1.5% - 6%) (replaces lucide-react: EyeOff) */
export const TierAngelicIcon = createPurgatoryIcon(
  "tier-angelic",
  "TierAngelicIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFF5C2"/>
      <stop offset="50%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <radialGradient id={`${uid}-sky`} cx="35%" cy="35%" r="65%">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="50%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#3B82F6"/>
    </radialGradient>
  </defs>
  <g className="pg-angel-sparks">
    <circle cx="10" cy="10.5" r="3" fill="#7DE8FF" stroke="#1B1028" strokeWidth="2.1"/>
    <circle cx="38.5" cy="37.5" r="2.6" fill="#FFE680" stroke="#1B1028" strokeWidth="2.1"/>
    <path d="M38 8 L39.2 10.8 L42 12 L39.2 13.2 L38 16 L36.8 13.2 L34 12 L36.8 10.8 Z" fill="#FFFFFF" stroke="#1B1028" strokeWidth="1.8" strokeLinejoin="round"/>
  </g>
  <g className="pg-angel-star">
    <path d="M24 5.5 L29.5 18.5 L42.5 24 L29.5 29.5 L24 42.5 L18.5 29.5 L5.5 24 L18.5 18.5 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M24 24 L29.5 29.5 L24 42.5 Z M24 24 L42.5 24 L29.5 29.5 Z" fill="#C87A14" opacity="0.45"/>
    <circle cx="24" cy="24" r="6.2" fill={`url(#${uid}-sky)`} stroke="#1B1028" strokeWidth="2.4"/>
    <circle cx="22" cy="22" r="2" fill="#FFFFFF" opacity="0.9"/>
  </g>
    </>
  )
);

/** ПИЛИГРИМ (6% - 18%) (replaces lucide-react: ShieldCheck) */
export const TierPilgrimIcon = createPurgatoryIcon(
  "tier-pilgrim",
  "TierPilgrimIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-metal`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#C4B5FD"/>
      <stop offset="50%" stopColor="#7C3AED"/>
      <stop offset="100%" stopColor="#3B1D73"/>
    </linearGradient>
    <radialGradient id={`${uid}-lamp`} cx="50%" cy="50%" r="55%">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="50%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#F59E0B"/>
    </radialGradient>
  </defs>
  <g className="pg-pilgrim-lantern">
    <circle cx="24" cy="7.5" r="3.2" fill="none" stroke="#1B1028" strokeWidth="2.6"/>
    <path d="M14 16 C15 11.5 19 10 24 10 C29 10 33 11.5 34 16 Z" fill={`url(#${uid}-metal)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <rect x="13.5" y="16" width="21" height="20" rx="4" fill={`url(#${uid}-lamp)`} stroke="#1B1028" strokeWidth="2.6"/>
    <g className="pg-pilgrim-glow">
      <path d="M24 20.5 C26.8 23.8 28 26.5 28 29 C28 31.5 26.2 33 24 33 C21.8 33 20 31.5 20 29 C20 26.5 21.2 23.8 24 20.5 Z" fill="#FF9E44" stroke="#1B1028" strokeWidth="1.9" strokeLinejoin="round"/>
      <ellipse cx="23.2" cy="28.8" rx="1.5" ry="2.2" fill="#FFFFFF" opacity="0.88"/>
    </g>
    <line x1="17.5" y1="16.5" x2="17.5" y2="35.5" stroke="#1B1028" strokeWidth="2.2"/>
    <line x1="30.5" y1="16.5" x2="30.5" y2="35.5" stroke="#1B1028" strokeWidth="2.2"/>
    <rect x="11.5" y="36" width="25" height="6" rx="3" fill={`url(#${uid}-metal)`} stroke="#1B1028" strokeWidth="2.5"/>
    <line x1="15.5" y1="38.5" x2="25" y2="38.5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.55"/>
  </g>
    </>
  )
);

/** СОБЛАЗН (>= 18%) (replaces lucide-react: AlertTriangle) */
export const TierTemptedIcon = createPurgatoryIcon(
  "tier-tempted",
  "TierTemptedIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-crimson`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF9E44"/>
      <stop offset="45%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#9E132C"/>
    </linearGradient>
    <radialGradient id={`${uid}-cat`} cx="45%" cy="40%" r="60%">
      <stop offset="0%" stopColor="#FFF9C4"/>
      <stop offset="55%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#F59E0B"/>
    </radialGradient>
  </defs>
  <path d="M13 14 C8.5 11.5 7 7.5 9.5 5.5 C12 7.8 14.5 9.5 18 10.8 Z" fill="#FF9E44" stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
  <path d="M35 14 C39.5 11.5 41 7.5 38.5 5.5 C36 7.8 33.5 9.5 30 10.8 Z" fill="#FF9E44" stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
  <path d="M8.5 14.5 C8.5 11.8 11 10.5 14 10.5 H34 C37 10.5 39.5 11.8 39.5 14.5 L36.5 29 C35.2 35.5 30 39.5 24 42.5 C18 39.5 12.8 35.5 11.5 29 Z" fill={`url(#${uid}-crimson)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M14 25.5 C17.2 20.5 20.8 19 24 19 C27.2 19 30.8 20.5 34 25.5 C30.8 30.5 27.2 32 24 32 C20.8 32 17.2 30.5 14 25.5 Z" fill={`url(#${uid}-cat)`} stroke="#1B1028" strokeWidth="2.3" strokeLinejoin="round"/>
  <g className="pg-tempted-slit">
    <ellipse cx="24" cy="25.5" rx="2.6" ry="5.6" fill="#1B1028"/>
  </g>
  <circle cx="20.5" cy="23.2" r="1.6" fill="#FFFFFF" opacity="0.9"/>
  <path d="M14 14 H22" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.55"/>
    </>
  )
);

/** НИЗВЕРЖЕН (0 pts) (replaces lucide-react: Skull) */
export const TierDamnedIcon = createPurgatoryIcon(
  "tier-damned",
  "TierDamnedIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-obs`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#5B4B73"/>
      <stop offset="55%" stopColor="#2E2042"/>
      <stop offset="100%" stopColor="#1B1028"/>
    </linearGradient>
    <linearGradient id={`${uid}-lava`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="48%" stopColor="#FF9E44"/>
      <stop offset="100%" stopColor="#FF3B4E"/>
    </linearGradient>
  </defs>
  <g className="pg-damned-spark">
    <path d="M37.5 6 L39 9.5 L42.5 11 L39 12.5 L37.5 16 L36 12.5 L32.5 11 L36 9.5 Z" fill="#FF9E44" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  </g>
  <path d="M11 10.5 H31 L27 18 L32.5 23 L26.5 31 L30 39.5 H11 C8.5 39.5 7 37.5 7 35 V15 C7 12.5 8.5 10.5 11 10.5 Z" fill={`url(#${uid}-obs)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M35.5 11.5 L31.5 19 L37 24 L31.5 32 L35 39.5 H37.5 C39.8 39.5 41 37.5 41 35 V16 C41 13.5 39 11.5 35.5 11.5 Z" fill={`url(#${uid}-obs)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <g className="pg-damned-lava">
    <path d="M32.8 11 L28.8 18.5 L34.5 23.5 L28.5 31.5 L32 39.5" fill="none" stroke={`url(#${uid}-lava)`} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
  <path d="M13 21 L18 26 M18 21 L13 26" stroke="#FF3B4E" strokeWidth="2.8" strokeLinecap="round"/>
  <path d="M21.5 21 L26.5 26 M26.5 21 L21.5 26" stroke="#FF3B4E" strokeWidth="2.8" strokeLinecap="round"/>
  <path d="M14.5 32.5 Q20 29.5 25.5 32.5" fill="none" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
    </>
  )
);

/** Толпа грешников (replaces lucide-react: Users) */
export const CrowdSinnersIcon = createPurgatoryIcon(
  "crowd-sinners",
  "CrowdSinnersIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-imp`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF6B7B"/>
      <stop offset="55%" stopColor="#E11D48"/>
      <stop offset="100%" stopColor="#881337"/>
    </linearGradient>
    <linearGradient id={`${uid}-side`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#A78BFA"/>
      <stop offset="100%" stopColor="#4C1D95"/>
    </linearGradient>
  </defs>
  {/* Left imp */}
  <path d="M8 16 L6 12 L11 14 Z M16 16 L18 12 L13 14 Z" fill="#7C3AED" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <circle cx="12" cy="19.5" r="5.5" fill={`url(#${uid}-side)`} stroke="#1B1028" strokeWidth="2.3"/>
  <path d="M5 38 C5 31 8 27.5 12 27.5 C16 27.5 19 31 19 38 Z" fill={`url(#${uid}-side)`} stroke="#1B1028" strokeWidth="2.3" strokeLinejoin="round"/>
  {/* Right imp */}
  <path d="M32 16 L30 12 L35 14 Z M40 16 L42 12 L37 14 Z" fill="#7C3AED" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <circle cx="36" cy="19.5" r="5.5" fill={`url(#${uid}-side)`} stroke="#1B1028" strokeWidth="2.3"/>
  <path d="M29 38 C29 31 32 27.5 36 27.5 C40 27.5 43 31 43 38 Z" fill={`url(#${uid}-side)`} stroke="#1B1028" strokeWidth="2.3" strokeLinejoin="round"/>
  {/* Center leader imp */}
  <path d="M18.5 13 L15.5 7 L22 10.5 Z M29.5 13 L32.5 7 L26 10.5 Z" fill="#FF9E44" stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
  <circle cx="24" cy="17.5" r="7.2" fill={`url(#${uid}-imp)`} stroke="#1B1028" strokeWidth="2.5"/>
  <path d="M14.5 41.5 C14.5 32.5 18.2 27.5 24 27.5 C29.8 27.5 33.5 32.5 33.5 41.5 Z" fill={`url(#${uid}-imp)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
  <circle cx="21.4" cy="17.5" r="1.6" fill="#FFE680"/>
  <circle cx="26.6" cy="17.5" r="1.6" fill="#FFE680"/>
  <circle cx="10.8" cy="19.5" r="1.1" fill="#FFE680"/>
  <circle cx="37.2" cy="19.5" r="1.1" fill="#FFE680"/>
    </>
  )
);

/** Жемчужина дня (replaces lucide-react: Sparkles) */
export const RarePearlIcon = createPurgatoryIcon(
  "rare-pearl",
  "RarePearlIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gem`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="45%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#2563EB"/>
    </linearGradient>
  </defs>
  <path d="M14 10 H34 L42 20.5 L24 42 L6 20.5 Z" fill={`url(#${uid}-gem)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M6 20.5 H42 M14 10 L17.5 20.5 L24 42 M34 10 L30.5 20.5 L24 42" fill="none" stroke="#1B1028" strokeWidth="2.1" strokeLinejoin="round"/>
  <path d="M14 10 H34 L30.5 20.5 H17.5 Z" fill="#FFFFFF" opacity="0.45"/>
  <path d="M30.5 20.5 H42 L24 42 Z" fill="#1D4ED8" opacity="0.28"/>
  <path d="M37.5 4.5 L39.2 8.5 L43 10.2 L39.2 11.8 L37.5 15.8 L35.8 11.8 L32 10.2 L35.8 8.5 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
    </>
  )
);

/** Корона Приговора (replaces lucide-react: Shield) */
export const VerdictCrownIcon = createPurgatoryIcon(
  "verdict-crown",
  "VerdictCrownIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF2B2"/>
      <stop offset="52%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
  </defs>
  <g className="pg-crown-body">
    <path d="M7.5 35 L5.5 16.5 L15.5 23 L24 10.5 L32.5 23 L42.5 16.5 L40.5 35 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <rect x="7.5" y="34" width="33" height="6.5" rx="3" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5"/>
    <circle cx="24" cy="9.5" r="3" fill="#FFE680" stroke="#1B1028" strokeWidth="2.2"/>
    <circle cx="5.5" cy="15.5" r="2.6" fill="#FFE680" stroke="#1B1028" strokeWidth="2.1"/>
    <circle cx="42.5" cy="15.5" r="2.6" fill="#FFE680" stroke="#1B1028" strokeWidth="2.1"/>
    <path d="M24 21 L28 26 L24 31 L20 26 Z" fill="#FF3B4E" stroke="#1B1028" strokeWidth="2.1" strokeLinejoin="round"/>
    <circle cx="14" cy="28.5" r="2.6" fill="#7DE8FF" stroke="#1B1028" strokeWidth="2"/>
    <circle cx="34" cy="28.5" r="2.6" fill="#7DE8FF" stroke="#1B1028" strokeWidth="2"/>
    <line x1="11.5" y1="36.8" x2="22" y2="36.8" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.75"/>
  </g>
    </>
  )
);

/** Песочные часы (replaces lucide-react: Clock) */
export const HourglassTrialIcon = createPurgatoryIcon(
  "hourglass-trial",
  "HourglassTrialIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <linearGradient id={`${uid}-glass`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#E0F9FF"/>
      <stop offset="55%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#3B82F6"/>
    </linearGradient>
  </defs>
  <g className="pg-hourglass-whole">
    <path d="M13 11 H35 V15 C35 20 28.5 23 26.5 24 C28.5 25 35 28 35 33 V37 H13 V33 C13 28 19.5 25 21.5 24 C19.5 23 13 20 13 15 Z" fill={`url(#${uid}-glass)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M16.5 16.5 H31.5 C30 19.8 26.5 21.8 24 22.5 C21.5 21.8 18 19.8 16.5 16.5 Z" fill="#F5B82E"/>
    <path d="M16 35.5 L24 29.5 L32 35.5 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="1.6" strokeLinejoin="round"/>
    <g className="pg-hourglass-drop">
      <circle cx="24" cy="26.5" r="1.6" fill="#FFE680"/>
    </g>
    <rect x="9.5" y="6" width="29" height="5.5" rx="2.8" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5"/>
    <rect x="9.5" y="36.5" width="29" height="5.5" rx="2.8" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5"/>
    <line x1="14" y1="8.4" x2="25" y2="8.4" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.82"/>
  </g>
    </>
  )
);

/** Копировать свиток (replaces lucide-react: Copy) */
export const ActionCopyIcon = createPurgatoryIcon(
  "action-copy",
  "ActionCopyIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-back`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#F5DFB0"/>
      <stop offset="100%" stopColor="#D1A662"/>
    </linearGradient>
    <linearGradient id={`${uid}-front`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFDF5"/>
      <stop offset="100%" stopColor="#F4D89C"/>
    </linearGradient>
  </defs>
  <rect x="8.5" y="6.5" width="23" height="28" rx="5" fill={`url(#${uid}-back)`} stroke="#1B1028" strokeWidth="2.5"/>
  <rect x="16.5" y="13.5" width="23" height="28" rx="5" fill={`url(#${uid}-front)`} stroke="#1B1028" strokeWidth="2.6"/>
  <line x1="22" y1="22" x2="34" y2="22" stroke="#1B1028" strokeWidth="2.5" strokeLinecap="round"/>
  <line x1="22" y1="28" x2="34" y2="28" stroke="#1B1028" strokeWidth="2.5" strokeLinecap="round"/>
  <line x1="22" y1="34" x2="29.5" y2="34" stroke="#C87A14" strokeWidth="2.5" strokeLinecap="round"/>
  <line x1="20.5" y1="17" x2="28" y2="17" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.85"/>
    </>
  )
);

/** Медаль-галочка (replaces lucide-react: Check) */
export const ActionCheckIcon = createPurgatoryIcon(
  "action-check",
  "ActionCheckIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-em`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#6EE7B7"/>
      <stop offset="50%" stopColor="#10B981"/>
      <stop offset="100%" stopColor="#047857"/>
    </linearGradient>
  </defs>
  <g className="pg-check-medal">
    <circle cx="24" cy="24" r="17.5" fill={`url(#${uid}-em)`} stroke="#1B1028" strokeWidth="2.6"/>
    <ellipse cx="18" cy="14.2" rx="5.5" ry="2.6" transform="rotate(-24 18 14.2)" fill="#FFFFFF" opacity="0.72"/>
    <path d="M15.5 24.5 L21.5 30.5 L33.5 18" fill="none" stroke="#1B1028" strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M15.5 24.5 L21.5 30.5 L33.5 18" fill="none" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
    </>
  )
);

/** Портал Карточки (replaces lucide-react: ExternalLink) */
export const ActionCardIcon = createPurgatoryIcon(
  "action-card",
  "ActionCardIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="45%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#3B82F6"/>
    </linearGradient>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#F5B82E"/>
    </linearGradient>
  </defs>
  <rect x="7.5" y="12.5" width="28" height="28" rx="6.5" fill={`url(#${uid}-sky)`} stroke="#1B1028" strokeWidth="2.6"/>
  <rect x="12" y="17" width="19" height="19" rx="3.5" fill="#1E3A8A" opacity="0.22"/>
  <ellipse cx="14.5" cy="17.5" rx="3.5" ry="1.6" transform="rotate(-25 14.5 17.5)" fill="#FFFFFF" opacity="0.8"/>
  <g className="pg-card-arrow">
    <path d="M21 27 L38 10 M27 10 H38 V21" fill="none" stroke="#1B1028" strokeWidth="7.2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M21 27 L38 10 M27 10 H38 V21" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
    </>
  )
);

/** Двойной шеврон Далее (replaces lucide-react: ArrowRight) */
export const ActionNextIcon = createPurgatoryIcon(
  "action-next",
  "ActionNextIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
  </defs>
  <g className="pg-next-chevrons">
    <path d="M10.5 12 L22.5 24 L10.5 36" fill="none" stroke="#1B1028" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M10.5 12 L22.5 24 L10.5 36" fill="none" stroke="#F5B82E" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M24 12 L36 24 L24 36" fill="none" stroke="#1B1028" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M24 12 L36 24 L24 36" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M25.5 14 L32 20.5" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  </g>
    </>
  )
);

/** Возврат Чистилища (replaces lucide-react: RotateCcw) */
export const ActionReturnIcon = createPurgatoryIcon(
  "action-return",
  "ActionReturnIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-vio`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#DDD6FE"/>
      <stop offset="50%" stopColor="#A78BFA"/>
      <stop offset="100%" stopColor="#5B21B6"/>
    </linearGradient>
  </defs>
  <g className="pg-return-arrow">
    <path d="M13 18.5 A13.5 13.5 0 1 1 11.8 30.5" fill="none" stroke="#1B1028" strokeWidth="8.6" strokeLinecap="round"/>
    <path d="M13 18.5 A13.5 13.5 0 1 1 11.8 30.5" fill="none" stroke={`url(#${uid}-vio)`} strokeWidth="4.2" strokeLinecap="round"/>
    <path d="M8.5 10.5 V20.5 H18.5 Z" fill={`url(#${uid}-vio)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <path d="M21 11.8 A12 12 0 0 1 32.5 16" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" opacity="0.75"/>
  </g>
    </>
  )
);

/** Рубиновый крестик (replaces lucide-react: X) */
export const ActionCloseIcon = createPurgatoryIcon(
  "action-close",
  "ActionCloseIcon",
  (uid) => (
    <>
<defs>
    <linearGradient id={`${uid}-ruby`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF9E44"/>
      <stop offset="45%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#9E132C"/>
    </linearGradient>
  </defs>
  <g className="pg-close-cross">
    <path d="M13 13 L35 35 M35 13 L13 35" stroke="#1B1028" strokeWidth="11.5" strokeLinecap="round"/>
    <path d="M13 13 L35 35 M35 13 L13 35" stroke={`url(#${uid}-ruby)`} strokeWidth="6.6" strokeLinecap="round"/>
    <line x1="13.5" y1="12.2" x2="18.5" y2="17.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.8"/>
    <line x1="34.5" y1="12.2" x2="29.5" y2="17.2" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.8"/>
  </g>
    </>
  )
);

export const PURGATORY_ICONS = {
  "brand-scales": BrandScalesIcon,
  "soul-orb": SoulOrbIcon,
  "streak-flame": StreakFlameIcon,
  "sound-on": SoundOnIcon,
  "sound-off": SoundOffIcon,
  "book-of-fates": BookOfFatesIcon,
  "oracle-stats": OracleStatsIcon,
  "scroll-guide": ScrollGuideIcon,
  "tactic-prophet-eye": TacticProphetEyeIcon,
  "tactic-wings-x2": TacticWingsX2Icon,
  "sin-trident": SinTridentIcon,
  "typo-whisper": TypoWhisperIcon,
  "submit-seal": SubmitSealIcon,
  "tier-seraph": TierSeraphIcon,
  "tier-angelic": TierAngelicIcon,
  "tier-pilgrim": TierPilgrimIcon,
  "tier-tempted": TierTemptedIcon,
  "tier-damned": TierDamnedIcon,
  "crowd-sinners": CrowdSinnersIcon,
  "rare-pearl": RarePearlIcon,
  "verdict-crown": VerdictCrownIcon,
  "hourglass-trial": HourglassTrialIcon,
  "action-copy": ActionCopyIcon,
  "action-check": ActionCheckIcon,
  "action-card": ActionCardIcon,
  "action-next": ActionNextIcon,
  "action-return": ActionReturnIcon,
  "action-close": ActionCloseIcon,
} as const;

export type PurgatoryIconName = keyof typeof PURGATORY_ICONS;

/** Tier badges supporting both Purgatory keys and legacy GHOST..BURNED keys */
export const PURGATORY_TIER_ICONS = {
  SERAPH: TierSeraphIcon,
  ANGELIC: TierAngelicIcon,
  PILGRIM: TierPilgrimIcon,
  TEMPTED: TierTemptedIcon,
  DAMNED: TierDamnedIcon,
  // Legacy drop-in aliases:
  GHOST: TierSeraphIcon,
  SHADOW: TierAngelicIcon,
  COVERT: TierPilgrimIcon,
  EXPOSED: TierTemptedIcon,
  BURNED: TierDamnedIcon,
} as const;
