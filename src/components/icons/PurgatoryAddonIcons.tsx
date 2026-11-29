"use client";

import * as React from "react";

export interface PurgatoryIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  active?: boolean;
  armed?: boolean;
  label?: string;
}

function createPurgatoryAddonIcon(
  id: string,
  displayName: string,
  renderContent: (uid: string) => React.ReactNode
) {
  const Icon = React.forwardRef<SVGSVGElement, PurgatoryIconProps>(
    ({ size = 24, active = false, armed = false, label, className, ...rest }, ref) => {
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
          fill="none"
          className={classes}
          data-active={active ? "true" : undefined}
          data-armed={armed ? "true" : undefined}
          role={label ? "img" : undefined}
          aria-label={label}
          aria-hidden={label ? undefined : true}
          focusable="false"
          {...rest}
        >
          {renderContent(uid)}
        </svg>
      );
    }
  );
  Icon.displayName = displayName;
  return Icon;
}

/** Комната / Души вместе (замена: Users / 🚪 в RedactedGame.tsx, RoomLobbyDialog.tsx) */
export const RoomSoulsIcon = createPurgatoryAddonIcon(
  "room-souls",
  "RoomSoulsIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-arch`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#D97706"/>
    </linearGradient>
    <radialGradient id={`${uid}-cyan`} cx="50%" cy="40%" r="55%">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="60%" stopColor="#7DE8FF"/>
      <stop offset="100%" stopColor="#2563EB"/>
    </radialGradient>
    <radialGradient id={`${uid}-gold`} cx="50%" cy="40%" r="55%">
      <stop offset="0%" stopColor="#FFFDF0"/>
      <stop offset="55%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#EA580C"/>
    </radialGradient>
    <radialGradient id={`${uid}-pink`} cx="50%" cy="40%" r="55%">
      <stop offset="0%" stopColor="#FFE4EC"/>
      <stop offset="55%" stopColor="#FF6B8B"/>
      <stop offset="100%" stopColor="#BE123C"/>
    </radialGradient>
      </defs>
  <path d="M9 40 V19 C9 10.5 15.5 6 24 6 C32.5 6 39 10.5 39 19 V40" fill="none" stroke="#1B1028" strokeWidth="6.4" strokeLinecap="round"/>
  <path d="M9 40 V19 C9 10.5 15.5 6 24 6 C32.5 6 39 10.5 39 19 V40" fill="none" stroke={`url(#${uid}-arch)`} strokeWidth="2.6" strokeLinecap="round"/>
  <g className="pg-room-sl">
    <path d="M13 18 C17.8 21.2 19.4 25.5 19 30.8 C18.6 34.8 16.2 37.5 13 37.5 C9.8 37.5 7.4 34.8 7 30.8 C6.6 25.5 8.2 21.2 13 18 Z" fill={`url(#${uid}-cyan)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <circle cx="11.2" cy="29.5" r="1.4" fill="#1B1028"/>
    <circle cx="14.8" cy="29.5" r="1.4" fill="#1B1028"/>
  </g>
  <g className="pg-room-sr">
    <path d="M35 18 C39.8 21.2 41.4 25.5 41 30.8 C40.6 34.8 38.2 37.5 35 37.5 C31.8 37.5 29.4 34.8 29 30.8 C28.6 25.5 30.2 21.2 35 18 Z" fill={`url(#${uid}-pink)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <circle cx="33.2" cy="29.5" r="1.4" fill="#1B1028"/>
    <circle cx="36.8" cy="29.5" r="1.4" fill="#1B1028"/>
  </g>
  <g className="pg-room-sc">
    <ellipse cx="24" cy="14" rx="5.5" ry="2" fill="none" stroke="#1B1028" strokeWidth="3.8"/>
    <ellipse cx="24" cy="14" rx="5.5" ry="2" fill="none" stroke="#FFE680" strokeWidth="1.8"/>
    <path d="M24 18 C30 22 32 27.5 31.5 33.5 C31 38.5 28 41.8 24 41.8 C20 41.8 17 38.5 16.5 33.5 C16 27.5 18 22 24 18 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <ellipse cx="20.4" cy="26" rx="1.6" ry="3" transform="rotate(-16 20.4 26)" fill="#FFFFFF" opacity="0.8"/>
    <circle cx="21.4" cy="32.2" r="1.8" fill="#1B1028"/>
    <circle cx="26.6" cy="32.2" r="1.8" fill="#1B1028"/>
    <circle cx="20.8" cy="31.5" r="0.7" fill="#FFFFFF"/>
    <circle cx="26" cy="31.5" r="0.7" fill="#FFFFFF"/>
  </g>
    </>
  )
);

/** Старт суда (замена: Play в RoomLobbyDialog.tsx) */
export const RoomStartIcon = createPurgatoryAddonIcon(
  "room-start",
  "RoomStartIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-play`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#86EFAC"/>
      <stop offset="50%" stopColor="#10B981"/>
      <stop offset="100%" stopColor="#047857"/>
    </linearGradient>
    <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFCE6"/>
      <stop offset="100%" stopColor="#F5B82E"/>
    </linearGradient>
      </defs>
  <g className="pg-play-wl">
    <path d="M16 18 C11 12 5 11.5 3.5 15 C5 18.2 7 19.5 5.5 22.8 C8.5 24 11 23.5 14 22 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
  </g>
  <g className="pg-play-wr">
    <path d="M16 30 C11 36 5 36.5 3.5 33 C5 29.8 7 28.5 5.5 25.2 C8.5 24 11 24.5 14 26 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
  </g>
  <g className="pg-play-core">
    <path d="M16 10.5 C16 8.6 18.2 7.5 19.8 8.6 L40.5 21.8 C42 22.8 42 25.2 40.5 26.2 L19.8 39.4 C18.2 40.5 16 39.4 16 37.5 Z" fill={`url(#${uid}-play)`} stroke="#1B1028" strokeWidth="2.8" strokeLinejoin="round"/>
    <path d="M20 14.5 L33.5 22.8" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.8"/>
    <path d="M19 35.5 L35 25.4" stroke="#064E3B" strokeWidth="2.2" strokeLinecap="round" opacity="0.35"/>
  </g>
    </>
  )
);

/** Выход из комнаты (замена: LogOut в RoomLobbyDialog.tsx) */
export const RoomLeaveIcon = createPurgatoryAddonIcon(
  "room-leave",
  "RoomLeaveIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-gate`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#8B7BB8"/>
      <stop offset="100%" stopColor="#3E2D63"/>
    </linearGradient>
    <linearGradient id={`${uid}-exit`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#FF9E66"/>
      <stop offset="50%" stopColor="#FF3B4E"/>
      <stop offset="100%" stopColor="#B91C3C"/>
    </linearGradient>
      </defs>
  <path d="M26 11 V9 C26 7.4 24.6 6 23 6 H11 C8.8 6 7 7.8 7 10 V38 C7 40.2 8.8 42 11 42 H23 C24.6 42 26 40.6 26 39 V37" fill="none" stroke="#1B1028" strokeWidth="7.4" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M26 11 V9 C26 7.4 24.6 6 23 6 H11 C8.8 6 7 7.8 7 10 V38 C7 40.2 8.8 42 11 42 H23 C24.6 42 26 40.6 26 39 V37" fill="none" stroke={`url(#${uid}-gate)`} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
  <rect x="11.5" y="10.5" width="11" height="27" rx="3" fill="#150E26" opacity="0.65"/>
  <g className="pg-leave-arrow">
    <path d="M18 20 H30 V14.5 L42 24 L30 33.5 V28 H18 C16.5 28 15.5 26.8 15.5 25.5 V22.5 C15.5 21.2 16.5 20 18 20 Z" fill={`url(#${uid}-exit)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <line x1="19" y1="22.8" x2="31" y2="22.8" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.7"/>
  </g>
    </>
  )
);

/** Кубок Лидерборда (замена: Trophy в LeaderboardPanel.tsx) */
export const LeaderboardTrophyIcon = createPurgatoryAddonIcon(
  "leaderboard-trophy",
  "LeaderboardTrophyIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFF5B8"/>
      <stop offset="50%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <linearGradient id={`${uid}-base`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#6D5499"/>
      <stop offset="100%" stopColor="#2E1E4A"/>
    </linearGradient>
      </defs>
  <path className="pg-trophy-star" d="M24 2.5 L25.8 6.2 L29.8 8 L25.8 9.8 L24 13.5 L22.2 9.8 L18.2 8 L22.2 6.2 Z" fill="#FFF3A1" stroke="#1B1028" strokeWidth="1.8" strokeLinejoin="round"/>
  <g className="pg-trophy-cup">
    <path d="M13 17 H7.5 C6 17 5.5 19.5 6.8 22 C8 24.5 10.5 26 14 26.5" fill="none" stroke="#1B1028" strokeWidth="5.4" strokeLinecap="round"/>
    <path d="M13 17 H7.5 C6 17 5.5 19.5 6.8 22 C8 24.5 10.5 26 14 26.5" fill="none" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
    <path d="M35 17 H40.5 C42 17 42.5 19.5 41.2 22 C40 24.5 37.5 26 34 26.5" fill="none" stroke="#1B1028" strokeWidth="5.4" strokeLinecap="round"/>
    <path d="M35 17 H40.5 C42 17 42.5 19.5 41.2 22 C40 24.5 37.5 26 34 26.5" fill="none" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
    <path d="M12.5 14 H35.5 L33.5 25 C32.6 29.8 28.8 33 24 33 C19.2 33 15.4 29.8 14.5 25 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M16.5 17.5 L17.6 25" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.8"/>
    <path d="M24 18.5 L27 22.5 L24 26.5 L21 22.5 Z" fill="#FF3B4E" stroke="#1B1028" strokeWidth="1.8" strokeLinejoin="round"/>
    <rect x="21" y="32.5" width="6" height="5.5" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.4"/>
    <path d="M14 38 H34 L36 43 H12 Z" fill={`url(#${uid}-base)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <rect x="19" y="39.6" width="10" height="2" rx="1" fill="#F5C451"/>
  </g>
    </>
  )
);

/** Мини-Ангелочек (замена: 😇 в AftermathDossier.tsx) */
export const MascotAngelMiniIcon = createPurgatoryAddonIcon(
  "mascot-angel-mini",
  "MascotAngelMiniIcon",
  (uid) => (
    <>
      <defs>
    <radialGradient id={`${uid}-face`} cx="45%" cy="40%" r="55%">
      <stop offset="0%" stopColor="#FFFDF5"/>
      <stop offset="65%" stopColor="#FFEAD0"/>
      <stop offset="100%" stopColor="#F7C79C"/>
    </radialGradient>
    <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="100%" stopColor="#BAE6FD"/>
    </linearGradient>
      </defs>
  <g className="pg-mini-halo">
    <ellipse cx="24" cy="9" rx="9.5" ry="3.1" fill="none" stroke="#1B1028" strokeWidth="5.2"/>
    <ellipse cx="24" cy="9" rx="9.5" ry="3.1" fill="none" stroke="#FFE680" strokeWidth="2.5"/>
  </g>
  <g className="pg-mini-wl">
    <path d="M13 24 C8.5 19.5 4.2 20 3.5 23.5 C4.5 26.5 6.5 27.5 5.5 30.2 C8.5 31.5 11.5 30 13.5 28.5 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
  </g>
  <g className="pg-mini-wr">
    <path d="M35 24 C39.5 19.5 43.8 20 44.5 23.5 C43.5 26.5 41.5 27.5 42.5 30.2 C39.5 31.5 36.5 30 34.5 28.5 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
  </g>
  <circle cx="24" cy="27.5" r="12.5" fill={`url(#${uid}-face)`} stroke="#1B1028" strokeWidth="2.8"/>
  <path d="M13 24 C14.5 16.5 20.5 14 24 14 C27.5 14 33.5 16.5 35 24 C32 20.5 28 19.5 24 21 C20 19.5 16 20.5 13 24 Z" fill="#FCD34D" stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
  <path d="M17.5 27.2 Q19.5 25 21.5 27.2" fill="none" stroke="#1B1028" strokeWidth="2.4" strokeLinecap="round"/>
  <path d="M26.5 27.2 Q28.5 25 30.5 27.2" fill="none" stroke="#1B1028" strokeWidth="2.4" strokeLinecap="round"/>
  <path d="M21 32 Q24 34.5 27 32" fill="none" stroke="#1B1028" strokeWidth="2.2" strokeLinecap="round"/>
  <ellipse cx="16.4" cy="30.5" rx="2.1" ry="1.3" fill="#FF7EB6" opacity="0.72"/>
  <ellipse cx="31.6" cy="30.5" rx="2.1" ry="1.3" fill="#FF7EB6" opacity="0.72"/>
    </>
  )
);

/** Мини-Чёртик (Сделка с Бесом) (замена: 😈 в AftermathDossier.tsx) */
export const MascotDevilMiniIcon = createPurgatoryAddonIcon(
  "mascot-devil-mini",
  "MascotDevilMiniIcon",
  (uid) => (
    <>
      <defs>
    <radialGradient id={`${uid}-imp`} cx="45%" cy="38%" r="58%">
      <stop offset="0%" stopColor="#FF7B89"/>
      <stop offset="55%" stopColor="#EF233C"/>
      <stop offset="100%" stopColor="#99112A"/>
    </radialGradient>
    <linearGradient id={`${uid}-horn`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF0A8"/>
      <stop offset="100%" stopColor="#F59E0B"/>
    </linearGradient>
      </defs>
  <g className="pg-imp-tail">
    <path d="M34 36 C39 36.5 42 33 41.5 28" fill="none" stroke="#1B1028" strokeWidth="5.2" strokeLinecap="round"/>
    <path d="M34 36 C39 36.5 42 33 41.5 28" fill="none" stroke="#EF233C" strokeWidth="2.4" strokeLinecap="round"/>
    <path d="M41.5 23 L45 28.5 L38.5 28.5 Z" fill="#EF233C" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  </g>
  <g className="pg-imp-head">
    <path d="M15 17 C10 14 8.5 8 11.5 6 C12.5 10.5 15.5 12 19 13.5 Z" fill={`url(#${uid}-horn)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="M33 17 C38 14 39.5 8 36.5 6 C35.5 10.5 32.5 12 29 13.5 Z" fill={`url(#${uid}-horn)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <circle cx="24" cy="27" r="12.5" fill={`url(#${uid}-imp)`} stroke="#1B1028" strokeWidth="2.8"/>
    <ellipse cx="18.2" cy="21" rx="2" ry="3.2" transform="rotate(-24 18.2 21)" fill="#FFFFFF" opacity="0.45"/>
    <path d="M16.5 23.5 L21.8 25.5" stroke="#1B1028" strokeWidth="2.4" strokeLinecap="round"/>
    <path d="M31.5 23.5 L26.2 25.5" stroke="#1B1028" strokeWidth="2.4" strokeLinecap="round"/>
    <circle cx="19.2" cy="27.2" r="2.2" fill="#FFE66D" stroke="#1B1028" strokeWidth="1.5"/>
    <circle cx="28.8" cy="27.2" r="2.2" fill="#FFE66D" stroke="#1B1028" strokeWidth="1.5"/>
    <path d="M18.5 32.5 Q24 36.5 29.5 32.5" fill="none" stroke="#1B1028" strokeWidth="2.3" strokeLinecap="round"/>
    <path d="M25.2 34 L27.6 33.4 L26.6 36.4 Z" fill="#FFFFFF" stroke="#1B1028" strokeWidth="1.2" strokeLinejoin="round"/>
  </g>
    </>
  )
);

/** Бесконечность в огне (замена: 🔥 (Endless / -12%) в AftermathDossier.tsx, RedactedGame.tsx) */
export const EndlessFlameIcon = createPurgatoryAddonIcon(
  "endless-flame",
  "EndlessFlameIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-fire`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE66D"/>
      <stop offset="45%" stopColor="#FF6B2B"/>
      <stop offset="100%" stopColor="#D9163C"/>
    </linearGradient>
    <linearGradient id={`${uid}-inf`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#FFF5B8"/>
      <stop offset="50%" stopColor="#FCD34D"/>
      <stop offset="100%" stopColor="#FF9F43"/>
    </linearGradient>
      </defs>
  <g className="pg-endless-fire">
    <path d="M24 6 C29 12 36 16.5 37.5 24.5 C39 33 33 40 24 40 C15 40 9 33 10.5 24.5 C12 17 16 14 19 11.5 C18.5 14.5 19.5 16.5 21 16.5 C20.5 12 22 8.5 24 6 Z" fill={`url(#${uid}-fire)`} stroke="#1B1028" strokeWidth="2.8" strokeLinejoin="round"/>
  </g>
  <path d="M14.2 28.5 C11.4 28.5 9.6 26.5 9.6 24.2 C9.6 21.8 11.4 20 14.2 20 C18.2 20 21.2 24.2 24 24.2 C26.8 24.2 29.8 20 33.8 20 C36.6 20 38.4 21.8 38.4 24.2 C38.4 26.5 36.6 28.5 33.8 28.5 C29.8 28.5 26.8 24.2 24 24.2 C21.2 24.2 18.2 28.5 14.2 28.5 Z" fill="none" stroke="#1B1028" strokeWidth="7.6" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M14.2 28.5 C11.4 28.5 9.6 26.5 9.6 24.2 C9.6 21.8 11.4 20 14.2 20 C18.2 20 21.2 24.2 24 24.2 C26.8 24.2 29.8 20 33.8 20 C36.6 20 38.4 21.8 38.4 24.2 C38.4 26.5 36.6 28.5 33.8 28.5 C29.8 28.5 26.8 24.2 24 24.2 C21.2 24.2 18.2 28.5 14.2 28.5 Z" fill="none" stroke={`url(#${uid}-inf)`} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"/>
  <circle className="pg-endless-spark" cx="35" cy="11" r="2.5" fill="#FFF3A1" stroke="#1B1028" strokeWidth="1.6"/>
    </>
  )
);

/** Реликварий / Сундук редких ответов (замена: 💎 (Реликварий) в RedactedGame.tsx) */
export const ReliquaryChestIcon = createPurgatoryAddonIcon(
  "reliquary-chest",
  "ReliquaryChestIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#8B5CF6"/>
      <stop offset="100%" stopColor="#3B1A78"/>
    </linearGradient>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF2A6"/>
      <stop offset="100%" stopColor="#D97706"/>
    </linearGradient>
    <linearGradient id={`${uid}-gem`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#E0F7FF"/>
      <stop offset="50%" stopColor="#38BDF8"/>
      <stop offset="100%" stopColor="#2563EB"/>
    </linearGradient>
      </defs>
  <g className="pg-chest-lid">
    <path d="M8 20 C8 13.5 14.5 10 24 10 C33.5 10 40 13.5 40 20 Z" fill={`url(#${uid}-wood)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M15 11.5 V20 M33 11.5 V20" stroke="#F5C451" strokeWidth="3"/>
    <path d="M15 11.5 V20 M33 11.5 V20" stroke="#1B1028" strokeWidth="1.2" opacity="0.4"/>
  </g>
  <g className="pg-chest-gem">
    <path d="M19.5 14 H28.5 L31.5 19.5 L24 26 L16.5 19.5 Z" fill={`url(#${uid}-gem)`} stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
    <path d="M20.5 15.5 H24.5 L22.2 19 H18.5 Z" fill="#FFFFFF" opacity="0.8"/>
  </g>
  <rect x="7.5" y="23" width="33" height="17" rx="3.5" fill={`url(#${uid}-wood)`} stroke="#1B1028" strokeWidth="2.8"/>
  <rect x="7.5" y="23" width="33" height="4.5" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.2"/>
  <rect x="13.5" y="23" width="4" height="17" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2"/>
  <rect x="30.5" y="23" width="4" height="17" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2"/>
  <rect x="20.5" y="24.5" width="7" height="7" rx="2" fill="#FFE680" stroke="#1B1028" strokeWidth="2.2"/>
  <circle cx="24" cy="28" r="1.4" fill="#1B1028"/>
    </>
  )
);

/** Искра озарения (Подсказка) (замена: 💡 в InterrogationConsole.tsx) */
export const HintSparkIcon = createPurgatoryAddonIcon(
  "hint-spark",
  "HintSparkIcon",
  (uid) => (
    <>
      <defs>
    <radialGradient id={`${uid}-bulb`} cx="45%" cy="38%" r="58%">
      <stop offset="0%" stopColor="#FFFDF0"/>
      <stop offset="55%" stopColor="#FFE169"/>
      <stop offset="100%" stopColor="#F59E0B"/>
    </radialGradient>
    <linearGradient id={`${uid}-cap`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#C4B5FD"/>
      <stop offset="100%" stopColor="#6D28D9"/>
    </linearGradient>
      </defs>
  <g className="pg-bulb-rays">
    <line x1="24" y1="3" x2="24" y2="7" stroke="#FFE680" strokeWidth="3" strokeLinecap="round"/>
    <line x1="9.5" y1="8.5" x2="12.8" y2="11.5" stroke="#FFE680" strokeWidth="2.8" strokeLinecap="round"/>
    <line x1="38.5" y1="8.5" x2="35.2" y2="11.5" stroke="#FFE680" strokeWidth="2.8" strokeLinecap="round"/>
    <line x1="5" y1="21" x2="9" y2="21" stroke="#67E8F9" strokeWidth="2.8" strokeLinecap="round"/>
    <line x1="43" y1="21" x2="39" y2="21" stroke="#67E8F9" strokeWidth="2.8" strokeLinecap="round"/>
  </g>
  <path d="M24 10 C17 10 12.5 14.8 12.5 21 C12.5 25.5 15.2 28.4 17.5 31.5 V34 H30.5 V31.5 C32.8 28.4 35.5 25.5 35.5 21 C35.5 14.8 31 10 24 10 Z" fill={`url(#${uid}-bulb)`} stroke="#1B1028" strokeWidth="2.8" strokeLinejoin="round"/>
  <ellipse cx="18.2" cy="17.5" rx="2.1" ry="4" transform="rotate(-22 18.2 17.5)" fill="#FFFFFF" opacity="0.82"/>
  <path d="M24 16.5 L25.6 20 L29 21.5 L25.6 23 L24 26.5 L22.4 23 L19 21.5 L22.4 20 Z" fill="#FFFFFF" stroke="#1B1028" strokeWidth="1.5" strokeLinejoin="round"/>
  <rect x="17.5" y="34" width="13" height="5" rx="2.2" fill={`url(#${uid}-cap)`} stroke="#1B1028" strokeWidth="2.5"/>
  <path d="M20 39 H28 L26.5 43 H21.5 Z" fill="#F5B82E" stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    </>
  )
);

/** Профиль Души (замена: Hardcoded User SVG в RedactedGame.tsx) */
export const SoulProfileIcon = createPurgatoryAddonIcon(
  "soul-profile",
  "SoulProfileIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#6D4AFF"/>
      <stop offset="100%" stopColor="#27174F"/>
    </linearGradient>
    <radialGradient id={`${uid}-sil`} cx="50%" cy="35%" r="60%">
      <stop offset="0%" stopColor="#FFFDF5"/>
      <stop offset="65%" stopColor="#A5F3FC"/>
      <stop offset="100%" stopColor="#38BDF8"/>
    </radialGradient>
      </defs>
  <circle cx="24" cy="24" r="19" fill={`url(#${uid}-bg)`} stroke="#1B1028" strokeWidth="2.8"/>
  <circle cx="24" cy="24" r="15.8" fill="none" stroke="#FCD34D" strokeWidth="1.6" strokeDasharray="4 4" opacity="0.65"/>
  <g className="pg-prof-halo">
    <ellipse cx="24" cy="11.2" rx="6.5" ry="2.2" fill="none" stroke="#1B1028" strokeWidth="4"/>
    <ellipse cx="24" cy="11.2" rx="6.5" ry="2.2" fill="none" stroke="#FFE680" strokeWidth="2"/>
  </g>
  <g className="pg-prof-body">
    <circle cx="24" cy="21" r="6" fill={`url(#${uid}-sil)`} stroke="#1B1028" strokeWidth="2.4"/>
    <path d="M13.5 37.5 C14.5 31.2 18.5 28.5 24 28.5 C29.5 28.5 33.5 31.2 34.5 37.5 C31.5 40 28 41.2 24 41.2 C20 41.2 16.5 40 13.5 37.5 Z" fill={`url(#${uid}-sil)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <circle cx="22.2" cy="19.4" r="1.4" fill="#FFFFFF" opacity="0.85"/>
  </g>
    </>
  )
);

/** Ключ души G (Вход через Google) (замена: Google Sign-In в RedactedGame.tsx) */
export const SoulKeyGoogleIcon = createPurgatoryAddonIcon(
  "soul-key-google",
  "SoulKeyGoogleIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF2A6"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
      </defs>
  <g className="pg-key-turn">
    <path d="M27 21.5 H42.5 L44.5 24 L42.5 26.5 H39.5 V31 H35.5 V26.5 H33 V29.5 H29.5 V26.5 H27 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    <line x1="29.5" y1="23.6" x2="41" y2="23.6" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
    <circle cx="17.5" cy="24" r="12.5" fill="#FFFDF7" stroke="#1B1028" strokeWidth="2.8"/>
    <path d="M24.2 18.8 A8.4 8.4 0 0 0 11.5 18.5" fill="none" stroke="#EF4444" strokeWidth="3.6" strokeLinecap="round"/>
    <path d="M11.5 18.5 A8.4 8.4 0 0 0 11.5 29.5" fill="none" stroke="#F5B82E" strokeWidth="3.6" strokeLinecap="round"/>
    <path d="M11.5 29.5 A8.4 8.4 0 0 0 24.4 29.2" fill="none" stroke="#10B981" strokeWidth="3.6" strokeLinecap="round"/>
    <path d="M24.4 29.2 A8.4 8.4 0 0 0 25.8 24 H18.5" fill="none" stroke="#3B82F6" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
    </>
  )
);

export const PURGATORY_ADDON_ICONS = {
  "room-souls": RoomSoulsIcon,
  "room-start": RoomStartIcon,
  "room-leave": RoomLeaveIcon,
  "leaderboard-trophy": LeaderboardTrophyIcon,
  "mascot-angel-mini": MascotAngelMiniIcon,
  "mascot-devil-mini": MascotDevilMiniIcon,
  "endless-flame": EndlessFlameIcon,
  "reliquary-chest": ReliquaryChestIcon,
  "hint-spark": HintSparkIcon,
  "soul-profile": SoulProfileIcon,
  "soul-key-google": SoulKeyGoogleIcon,
} as const;
