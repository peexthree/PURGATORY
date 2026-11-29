"use client";

import * as React from "react";

export interface PurgatoryFeatureIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  active?: boolean;
  armed?: boolean;
  label?: string;
}

function createPurgatoryFeatureIcon(
  id: string,
  displayName: string,
  renderContent: (uid: string) => React.ReactNode
) {
  const Icon = React.forwardRef<SVGSVGElement, PurgatoryFeatureIconProps>(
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

/** Призрачная душа соперника (замена: 👻 (Дуэль) в PurgatoryRealmBar.tsx, FinalDossierReport.tsx) */
export const GhostSoulOrbIcon = createPurgatoryFeatureIcon(
  "ghost-soul-orb",
  "GhostSoulOrbIcon",
  (uid) => (
    <>
      <defs>
    <radialGradient id={`${uid}-ghost`} cx="45%" cy="35%" r="62%">
      <stop offset="0%" stopColor="#E0F7FF" stopOpacity="0.96"/>
      <stop offset="48%" stopColor="#67E8F9" stopOpacity="0.88"/>
      <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.92"/>
    </radialGradient>
    <linearGradient id={`${uid}-trail`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#A855F7" stopOpacity="0.85"/>
      <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.25"/>
    </linearGradient>
      </defs>
  <g className="pg-ghost-aura">
    <circle cx="9.5" cy="18" r="2.2" fill="#67E8F9" stroke="#1B1028" strokeWidth="1.6" opacity="0.85"/>
    <circle cx="39" cy="15" r="2.6" fill="#C084FC" stroke="#1B1028" strokeWidth="1.6" opacity="0.85"/>
    <path d="M12 10 L13.4 7.5 L14.8 10 L17.3 11.4 L14.8 12.8 L13.4 15.3 L12 12.8 L9.5 11.4 Z" fill="#E0F7FF" stroke="#1B1028" strokeWidth="1.4" strokeLinejoin="round"/>
  </g>
  <g className="pg-ghost-body">
    <g className="pg-ghost-tail">
      <path d="M15.5 34.5 C16.5 40.5 21 43.5 26 44 C24 41.2 24.5 39 27.5 37.8 C30.5 36.6 32.5 35.5 33 33.5 Z" fill={`url(#${uid}-trail)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    </g>
    <path d="M24 8.5 C32.5 11.8 36.5 18.8 36 27.2 C35.5 33 32.2 36.2 28.5 37.4 C26.6 35.4 25 35.6 24 37.8 C23 35.6 21.4 35.4 19.5 37.4 C15.8 36.2 12.5 33 12 27.2 C11.5 18.8 15.5 11.8 24 8.5 Z" fill={`url(#${uid}-ghost)`} stroke="#1B1028" strokeWidth="2.8" strokeLinejoin="round"/>
    <ellipse cx="18.2" cy="18.2" rx="2.3" ry="4.4" transform="rotate(-18 18.2 18.2)" fill="#FFFFFF" opacity="0.78"/>
    <ellipse cx="19.4" cy="25.2" rx="2.6" ry="3.2" fill="#1B1028"/>
    <ellipse cx="28.6" cy="25.2" rx="2.6" ry="3.2" fill="#1B1028"/>
    <circle cx="18.6" cy="24" r="1.1" fill="#67E8F9"/>
    <circle cx="27.8" cy="24" r="1.1" fill="#67E8F9"/>
    <path d="M21.2 30.8 Q24 32.6 26.8 30.8" fill="none" stroke="#1B1028" strokeWidth="2.1" strokeLinecap="round"/>
  </g>
    </>
  )
);

/** Призрачные клинки дуэли (замена: ⚔️ (Вызов другу / Дуэль) в FinalDossierReport.tsx, RedactedGame.tsx) */
export const GhostDuelSwordsIcon = createPurgatoryFeatureIcon(
  "ghost-duel-swords",
  "GhostDuelSwordsIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-bl`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#E0F7FF"/>
      <stop offset="55%" stopColor="#38BDF8"/>
      <stop offset="100%" stopColor="#1D4ED8"/>
    </linearGradient>
    <linearGradient id={`${uid}-br`} x1="1" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#F5D0FE"/>
      <stop offset="55%" stopColor="#A855F7"/>
      <stop offset="100%" stopColor="#BE123C"/>
    </linearGradient>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF2A6"/>
      <stop offset="100%" stopColor="#D97706"/>
    </linearGradient>
      </defs>
  <g className="pg-sword-l">
    <path d="M39 7 L37 16 L18.5 34.5 L13.5 29.5 L32 11 Z" fill={`url(#${uid}-bl)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <line x1="34.5" y1="12.5" x2="18.5" y2="28.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.8"/>
    <path d="M10.5 26 L22 37.5 L19 40.5 L7.5 29 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="M13 35 L8.5 39.5" stroke="#1B1028" strokeWidth="6.4" strokeLinecap="round"/>
    <path d="M13 35 L8.5 39.5" stroke="#7C3AED" strokeWidth="2.6" strokeLinecap="round"/>
    <circle cx="7.5" cy="40.5" r="2.8" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.2"/>
  </g>
  <g className="pg-sword-r">
    <path d="M9 7 L16 11 L34.5 29.5 L29.5 34.5 L11 16 Z" fill={`url(#${uid}-br)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <line x1="13.5" y1="12.5" x2="29.5" y2="28.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" opacity="0.75"/>
    <path d="M37.5 26 L26 37.5 L29 40.5 L40.5 29 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="M35 35 L39.5 39.5" stroke="#1B1028" strokeWidth="6.4" strokeLinecap="round"/>
    <path d="M35 35 L39.5 39.5" stroke="#0284C7" strokeWidth="2.6" strokeLinecap="round"/>
    <circle cx="40.5" cy="40.5" r="2.8" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.2"/>
  </g>
  <g className="pg-clash-spark">
    <path d="M24 12.5 L26.2 18.6 L32.2 21 L26.2 23.4 L24 29.5 L21.8 23.4 L15.8 21 L21.8 18.6 Z" fill="#FFF3A1" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  </g>
    </>
  )
);

/** Молоток Высшего Суда (замена: ⚖️ (Оспорить приговор) в AftermathDossier.tsx) */
export const HighCourtGavelIcon = createPurgatoryFeatureIcon(
  "high-court-gavel",
  "HighCourtGavelIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFF5B8"/>
      <stop offset="52%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <linearGradient id={`${uid}-wood`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#C084FC"/>
      <stop offset="100%" stopColor="#5B21B6"/>
    </linearGradient>
    <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="100%" stopColor="#BAE6FD"/>
    </linearGradient>
      </defs>
  <g className="pg-gavel-wave">
    <ellipse cx="16" cy="39" rx="12" ry="3.6" fill="none" stroke="#FFE680" strokeWidth="2.6" strokeDasharray="5 3"/>
  </g>
  <rect x="6" y="36.5" width="21" height="6" rx="3" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6"/>
  <line x1="9.5" y1="38.8" x2="23.5" y2="38.8" stroke="#FFFCE6" strokeWidth="1.6" strokeLinecap="round" opacity="0.8"/>
  <g className="pg-gavel-arm">
    <g className="pg-gavel-wing">
      <path d="M17.5 14.5 C12.5 7.5 6 7 4.2 10.5 C5.6 13.8 7.8 14.8 6.5 17.8 C9.8 19 13 18.2 16 17 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2.3" strokeLinejoin="round"/>
    </g>
    <path d="M23.5 23.5 L39.5 39.5" stroke="#1B1028" strokeWidth="8.4" strokeLinecap="round"/>
    <path d="M23.5 23.5 L39.5 39.5" stroke={`url(#${uid}-wood)`} strokeWidth="3.6" strokeLinecap="round"/>
    <path d="M20 9.5 L33.5 23 L23.5 33 L10 19.5 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.8" strokeLinejoin="round"/>
    <path d="M18.5 8 L23 12.5 L12.5 23 L8 18.5 Z" fill="#FFF3A1" stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="M30.5 20 L35 24.5 L24.5 35 L20 30.5 Z" fill="#FFF3A1" stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <line x1="18.5" y1="15.5" x2="26.5" y2="23.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" opacity="0.8"/>
  </g>
    </>
  )
);

/** Свиток апелляции с печатью (замена: Карточка вердикта Судьи в AftermathDossier.tsx) */
export const AppealScrollSealIcon = createPurgatoryFeatureIcon(
  "appeal-scroll-seal",
  "AppealScrollSealIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-paper`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFFBF0"/>
      <stop offset="65%" stopColor="#F5DFB0"/>
      <stop offset="100%" stopColor="#D9B375"/>
    </linearGradient>
    <linearGradient id={`${uid}-roll`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <radialGradient id={`${uid}-wax`} cx="40%" cy="35%" r="60%">
      <stop offset="0%" stopColor="#FF7B89"/>
      <stop offset="55%" stopColor="#E11D48"/>
      <stop offset="100%" stopColor="#881337"/>
    </radialGradient>
      </defs>
  <rect x="7" y="5.5" width="30" height="6" rx="3" fill={`url(#${uid}-roll)`} stroke="#1B1028" strokeWidth="2.6"/>
  <rect x="7" y="34.5" width="30" height="6" rx="3" fill="#B45309" stroke="#1B1028" strokeWidth="2.6"/>
  <rect x="10" y="10.5" width="24" height="25" rx="2" fill={`url(#${uid}-paper)`} stroke="#1B1028" strokeWidth="2.6"/>
  <line x1="14.5" y1="16.5" x2="29.5" y2="16.5" stroke="#1B1028" strokeWidth="2.4" strokeLinecap="round" opacity="0.72"/>
  <line x1="14.5" y1="22" x2="26" y2="22" stroke="#1B1028" strokeWidth="2.4" strokeLinecap="round" opacity="0.6"/>
  <line x1="14.5" y1="27.5" x2="22" y2="27.5" stroke="#1B1028" strokeWidth="2.4" strokeLinecap="round" opacity="0.5"/>
  <g className="pg-wax-stamp">
    <path d="M29.5 36.5 L27 44 L31.5 41.8 L34 44 L34.5 37 Z" fill="#FB4D58" stroke="#1B1028" strokeWidth="2.1" strokeLinejoin="round"/>
    <path d="M35.5 36.5 L38 44 L34.5 41.8 L32.5 37 Z" fill="#BE123C" stroke="#1B1028" strokeWidth="2.1" strokeLinejoin="round"/>
    <circle cx="33" cy="31.5" r="8.5" fill={`url(#${uid}-wax)`} stroke="#1B1028" strokeWidth="2.6"/>
    <path d="M33 26.2 L34.6 29.8 L38.2 31.5 L34.6 33.2 L33 36.8 L31.4 33.2 L27.8 31.5 L31.4 29.8 Z" fill="#FFF3A1" stroke="#1B1028" strokeWidth="1.5" strokeLinejoin="round"/>
    <circle cx="29.5" cy="27.5" r="1.4" fill="#FFFFFF" opacity="0.75"/>
  </g>
    </>
  )
);

/** Прямой эфир (Стример) (замена: 📺 (Стример vs Чат) в RoomLobbyDialog.tsx) */
export const StreamerBroadcastIcon = createPurgatoryFeatureIcon(
  "streamer-broadcast",
  "StreamerBroadcastIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#8B5CF6"/>
      <stop offset="60%" stopColor="#5B21B6"/>
      <stop offset="100%" stopColor="#2E1065"/>
    </linearGradient>
    <linearGradient id={`${uid}-scr`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#0F172A"/>
      <stop offset="100%" stopColor="#1E1B4B"/>
    </linearGradient>
      </defs>
  <g className="pg-sig-1">
    <path d="M16 9.5 A10 10 0 0 1 32 9.5" fill="none" stroke="#67E8F9" strokeWidth="2.6" strokeLinecap="round"/>
  </g>
  <g className="pg-sig-2">
    <path d="M11.5 6 A16 16 0 0 1 36.5 6" fill="none" stroke="#FCD34D" strokeWidth="2.4" strokeLinecap="round"/>
  </g>
  <path d="M19 16 L13.5 9.5 M29 16 L34.5 9.5" stroke="#1B1028" strokeWidth="5.2" strokeLinecap="round"/>
  <path d="M19 16 L13.5 9.5 M29 16 L34.5 9.5" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
  <circle cx="13.5" cy="9.5" r="2.2" fill="#FF4757" stroke="#1B1028" strokeWidth="1.8"/>
  <circle cx="34.5" cy="9.5" r="2.2" fill="#67E8F9" stroke="#1B1028" strokeWidth="1.8"/>
  <rect x="6" y="15.5" width="36" height="25.5" rx="6" fill={`url(#${uid}-body)`} stroke="#1B1028" strokeWidth="2.8"/>
  <rect x="10" y="19.5" width="21.5" height="17.5" rx="3.5" fill={`url(#${uid}-scr)`} stroke="#1B1028" strokeWidth="2.4"/>
  <path d="M12.5 29 H16 L18 24 L21 32.5 L23.8 25.5 L26 29 H29" fill="none" stroke="#67E8F9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
  <circle className="pg-live-dot" cx="36.5" cy="23" r="3" fill="#FF3B4E" stroke="#1B1028" strokeWidth="1.8"/>
  <circle cx="36.5" cy="30.5" r="2.2" fill="#FCD34D" stroke="#1B1028" strokeWidth="1.8"/>
  <line x1="34.5" y1="35.5" x2="38.5" y2="35.5" stroke="#C4B5FD" strokeWidth="2.2" strokeLinecap="round"/>
  <path d="M13 41 L11 44 M35 41 L37 44" stroke="#1B1028" strokeWidth="3.2" strokeLinecap="round"/>
    </>
  )
);

/** Капкан / Клетка Чата (замена: Ловушки чата / Захват в RoomLobbyDialog.tsx, AftermathDossier.tsx) */
export const ChatTrapCageIcon = createPurgatoryFeatureIcon(
  "chat-trap-cage",
  "ChatTrapCageIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-fire`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF080"/>
      <stop offset="50%" stopColor="#FF6B2B"/>
      <stop offset="100%" stopColor="#E11D48"/>
    </linearGradient>
    <linearGradient id={`${uid}-iron`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#94A3B8"/>
      <stop offset="55%" stopColor="#475569"/>
      <stop offset="100%" stopColor="#1E293B"/>
    </linearGradient>
      </defs>
  <g className="pg-trap-flame">
    <path d="M24 12 C28.5 17.5 34 21 34 28 C34 34 29.5 38 24 38 C18.5 38 14 34 14 28 C14 22.5 17 19.5 19.5 17 C19.2 20 20.5 21.5 21.8 21.5 C21 17 22.2 14 24 12 Z" fill={`url(#${uid}-fire)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="M24 22 C26.5 25 28.5 27.5 28.5 31 C28.5 34 26.5 36 24 36 C21.5 36 19.5 34 19.5 31 C19.5 28 21 25.5 24 22 Z" fill="#FFF3A1"/>
  </g>
  <g className="pg-cage-top">
    <path d="M7 14 C7 9.5 14 7 24 7 C34 7 41 9.5 41 14 V18.5 L36.5 23 L32 18.5 L28 23.5 L24 18.5 L20 23.5 L16 18.5 L11.5 23 L7 18.5 Z" fill={`url(#${uid}-iron)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M12 11.5 H36" stroke="#E2E8F0" strokeWidth="2" strokeLinecap="round" opacity="0.6"/>
  </g>
  <g className="pg-cage-bot">
    <path d="M7 34 C7 38.5 14 41 24 41 C34 41 41 38.5 41 34 V29.5 L36.5 25 L32 29.5 L28 24.5 L24 29.5 L20 24.5 L16 29.5 L11.5 25 L7 29.5 Z" fill={`url(#${uid}-iron)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <path d="M12 36.5 H36" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" opacity="0.5"/>
  </g>
    </>
  )
);

/** Кристалл Пророка (замена: 🔮 (Титул «Пророк») в FinalDossierReport.tsx, Реликварий) */
export const ProphetOracleIcon = createPurgatoryFeatureIcon(
  "prophet-oracle",
  "ProphetOracleIcon",
  (uid) => (
    <>
      <defs>
    <radialGradient id={`${uid}-orb`} cx="40%" cy="32%" r="65%">
      <stop offset="0%" stopColor="#F5D0FE"/>
      <stop offset="42%" stopColor="#A855F7"/>
      <stop offset="80%" stopColor="#4C1D95"/>
      <stop offset="100%" stopColor="#1E1B4B"/>
    </radialGradient>
    <linearGradient id={`${uid}-ped`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFF2A6"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#B45309"/>
    </linearGradient>
      </defs>
  <g className="pg-oracle-orbit">
    <ellipse cx="24" cy="21" rx="20" ry="7.5" transform="rotate(-18 24 21)" fill="none" stroke="#67E8F9" strokeWidth="2" strokeDasharray="6 5" opacity="0.8"/>
    <path d="M40.5 11.5 L41.8 14.4 L44.7 15.7 L41.8 17 L40.5 19.9 L39.2 17 L36.3 15.7 L39.2 14.4 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="1.4" strokeLinejoin="round"/>
    <circle cx="7.5" cy="27" r="2.2" fill="#67E8F9" stroke="#1B1028" strokeWidth="1.5"/>
  </g>
  <circle cx="24" cy="21" r="14" fill={`url(#${uid}-orb)`} stroke="#1B1028" strokeWidth="2.8"/>
  <g className="pg-oracle-spin">
    <path d="M24 12.5 L26.2 18.8 L32.5 21 L26.2 23.2 L24 29.5 L21.8 23.2 L15.5 21 L21.8 18.8 Z" fill="#67E8F9" opacity="0.88"/>
    <circle cx="24" cy="21" r="3" fill="#FFFDF0"/>
  </g>
  <path className="pg-oracle-gleam" d="M15.5 15.5 A10 10 0 0 1 24 10.5" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round"/>
  <circle className="pg-oracle-gleam" cx="14.2" cy="19.5" r="1.4" fill="#FFFFFF"/>
  <path d="M14 34.5 H34 L36.5 41.5 H11.5 Z" fill={`url(#${uid}-ped)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M17.5 34.5 C20 36.8 28 36.8 30.5 34.5" fill="none" stroke="#FFF6C4" strokeWidth="1.8" strokeLinecap="round"/>
  <circle cx="24" cy="38.2" r="1.8" fill="#67E8F9" stroke="#1B1028" strokeWidth="1.4"/>
    </>
  )
);

/** Ключ Хранителя Тайны (замена: 🏆 (Хранитель Тайны < 0.5%) в FinalDossierReport.tsx, Реликварий) */
export const SecretKeeperKeyIcon = createPurgatoryFeatureIcon(
  "secret-keeper-key",
  "SecretKeeperKeyIcon",
  (uid) => (
    <>
      <defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFF7C2"/>
      <stop offset="50%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <radialGradient id={`${uid}-gem`} cx="40%" cy="35%" r="60%">
      <stop offset="0%" stopColor="#E0F7FF"/>
      <stop offset="55%" stopColor="#38BDF8"/>
      <stop offset="100%" stopColor="#1D4ED8"/>
    </radialGradient>
    <clipPath id={`${uid}-clip`}>
      <circle cx="17" cy="18" r="10.5"/>
      <path d="M23.5 24.5 L40.5 41.5 L43.5 38.5 L39 34 L42 31 L38.5 27.5 L35.5 30.5 L33 28 L35.5 25.5 L32.5 22.5 L29.5 25.5 L26.5 22.5 Z"/>
    </clipPath>
      </defs>
  <g className="pg-key-halo">
    <circle cx="17" cy="18" r="14.5" fill="none" stroke="#FFE680" strokeWidth="2.2" strokeDasharray="5 4" opacity="0.85"/>
    <path d="M36 7 L37.4 10 L40.4 11.4 L37.4 12.8 L36 15.8 L34.6 12.8 L31.6 11.4 L34.6 10 Z" fill="#FFF3A1" stroke="#1B1028" strokeWidth="1.5" strokeLinejoin="round"/>
  </g>
  <g className="pg-secret-key">
    <path d="M23.5 24.5 L40.5 41.5 L43.5 38.5 L39 34 L42 31 L38.5 27.5 L35.5 30.5 L33 28 L35.5 25.5 L32.5 22.5 L29.5 25.5 L26.5 22.5 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <circle cx="17" cy="18" r="10.5" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.8"/>
    <path d="M17 11.5 L22.2 18 L17 24.5 L11.8 18 Z" fill={`url(#${uid}-gem)`} stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
    <circle cx="15.8" cy="16.4" r="1.4" fill="#FFFFFF" opacity="0.9"/>
    <g clipPath={`url(#${uid}-clip)`}>
      <rect className="pg-key-gleam-bar" x="14" y="-8" width="8" height="62" transform="rotate(45 24 24)" fill="#FFFFFF" opacity="0.72"/>
    </g>
  </g>
    </>
  )
);

export const PURGATORY_FEATURE_ICONS = {
  "ghost-soul-orb": GhostSoulOrbIcon,
  "ghost-duel-swords": GhostDuelSwordsIcon,
  "high-court-gavel": HighCourtGavelIcon,
  "appeal-scroll-seal": AppealScrollSealIcon,
  "streamer-broadcast": StreamerBroadcastIcon,
  "chat-trap-cage": ChatTrapCageIcon,
  "prophet-oracle": ProphetOracleIcon,
  "secret-keeper-key": SecretKeeperKeyIcon,
} as const;
