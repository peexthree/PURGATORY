"use client";

import * as React from "react";

export interface PurgatoryDecorProps extends React.SVGProps<SVGSVGElement> {
  /** Activates heightened animation states (e.g. Judge verdict deliberation) */
  active?: boolean;
  /** Optional accessible label */
  label?: string;
}

/** 01 // Верховный Судья (AftermathDossier.tsx) */
export const HighJudgeMascotSvg = React.forwardRef<SVGSVGElement, PurgatoryDecorProps>(
  ({ active = false, label, className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-high-judge-mascot-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--high-judge-mascot", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none" className={classes} data-active={active ? "true" : undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
        <defs>
    <radialGradient id={`${uid}-aura`} cx="50%" cy="46%" r="50%">
      <stop offset="0%" stopColor="#FCD34D" stopOpacity="0.48"/>
      <stop offset="60%" stopColor="#8B5CF6" stopOpacity="0.18"/>
      <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0"/>
    </radialGradient>
    <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="60%" stopColor="#E0F2FE"/>
      <stop offset="100%" stopColor="#93C5FD"/>
    </linearGradient>
    <linearGradient id={`${uid}-robe`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#6D28D9"/>
      <stop offset="55%" stopColor="#4C1D95"/>
      <stop offset="100%" stopColor="#2E1065"/>
    </linearGradient>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFF7C2"/>
      <stop offset="52%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
    <radialGradient id={`${uid}-skin`} cx="45%" cy="38%" r="58%">
      <stop offset="0%" stopColor="#FFFDF5"/>
      <stop offset="70%" stopColor="#FDE6C4"/>
      <stop offset="100%" stopColor="#E5B98A"/>
    </radialGradient>
        </defs>
  
  <circle className="pg-judge-aura" cx="60" cy="56" r="52" fill={`url(#${uid}-aura)`}/>
  
  <g className="pg-judge-wing-l">
    <path d="M44 54 C26 30 10 26 6 38 C10 47 16 50 11 60 C18 65 23 64 18 74 C28 77 37 72 45 66 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="3.2" strokeLinejoin="round"/>
    <path d="M36 52 C24 41 16 40 12 43 M36 60 C26 56 20 57 16 61" fill="none" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round"/>
  </g>
  <g className="pg-judge-wing-r">
    <path d="M76 54 C94 30 110 26 114 38 C110 47 104 50 109 60 C102 65 97 64 102 74 C92 77 83 72 75 66 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="3.2" strokeLinejoin="round"/>
    <path d="M84 52 C96 41 104 40 108 43 M84 60 C94 56 100 57 104 61" fill="none" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round"/>
  </g>
  
  <g className="pg-judge-halo">
    <ellipse cx="60" cy="14" rx="20" ry="5.5" fill="none" stroke="#1B1028" strokeWidth="6.4"/>
    <ellipse cx="60" cy="14" rx="20" ry="5.5" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="3"/>
    <path d="M60 4 V8 M44 6 L47 9 M76 6 L73 9" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
  </g>
  
  <path d="M35 108 L42 66 C45 58 52 55 60 55 C68 55 75 58 78 66 L85 108 Z" fill={`url(#${uid}-robe)`} stroke="#1B1028" strokeWidth="3.4" strokeLinejoin="round"/>
  
  <path d="M47 57 L60 76 L73 57 L78 64 L60 88 L42 64 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M54 84 V108 M66 84 V108" stroke={`url(#${uid}-gold)`} strokeWidth="4"/>
  <path d="M54 84 V108 M66 84 V108" stroke="#1B1028" strokeWidth="1.4" opacity="0.45"/>
  
  <path d="M41 43 C41 27 49 21 60 21 C71 21 79 27 79 43 L77 56 H43 Z" fill={`url(#${uid}-robe)`} stroke="#1B1028" strokeWidth="3.2" strokeLinejoin="round"/>
  <circle cx="60" cy="42" r="15.5" fill={`url(#${uid}-skin)`} stroke="#1B1028" strokeWidth="3"/>
  
  <path d="M45 36 C47 27 54 25 60 26 C66 25 73 27 75 36 C71 32 65 31 60 32 C55 31 49 32 45 36 Z" fill="#F8FAFC" stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
  
  <g className="pg-judge-ribbon">
    <path d="M75 38 C83 35 89 39 92 46 C86 46 82 44 75 43 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.4" strokeLinejoin="round"/>
    <path d="M75 41 C81 45 86 50 84 56 C80 53 77 49 74 44 Z" fill="#D97706" stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
  </g>
  <rect x="43.5" y="36" width="33" height="8.5" rx="3.5" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.8"/>
  <path d="M60 35.5 L63 40.2 L60 45 L57 40.2 Z" fill="#67E8F9" stroke="#1B1028" strokeWidth="1.8" strokeLinejoin="round"/>
  
  <path d="M55.5 50.5 H64.5" stroke="#1B1028" strokeWidth="2.5" strokeLinecap="round"/>
  
  <g className="pg-judge-scales">
    <line x1="60" y1="68" x2="60" y2="82" stroke="#1B1028" strokeWidth="5.2" strokeLinecap="round"/>
    <line x1="60" y1="68" x2="60" y2="82" stroke="#FFE680" strokeWidth="2.2" strokeLinecap="round"/>
    <path d="M30 76 H90" stroke="#1B1028" strokeWidth="6" strokeLinecap="round"/>
    <path d="M30 76 H90" stroke={`url(#${uid}-gold)`} strokeWidth="2.6" strokeLinecap="round"/>
    <circle cx="60" cy="76" r="4.2" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.2"/>
    
    <path d="M32 76 L24 92 M32 76 L40 92" stroke="#1B1028" strokeWidth="2"/>
    <circle cx="32" cy="88" r="4.8" fill="#67E8F9" stroke="#1B1028" strokeWidth="2"/>
    <path d="M22 92 H42 C41 97.5 37 100 32 100 C27 100 23 97.5 22 92 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
    
    <path d="M88 76 L80 92 M88 76 L96 92" stroke="#1B1028" strokeWidth="2"/>
    <circle cx="88" cy="88" r="4.8" fill="#FB4D58" stroke="#1B1028" strokeWidth="2"/>
    <path d="M78 92 H98 C97 97.5 93 100 88 100 C83 100 79 97.5 78 92 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.5" strokeLinejoin="round"/>
  </g>
      </svg>
    );
  }
);
HighJudgeMascotSvg.displayName = "HighJudgeMascotSvg";

/** 02 // Рамка Карточки Приговора (FinalDossierReport.tsx) */
export const VerdictDividerHeavenSvg = React.forwardRef<SVGSVGElement, PurgatoryDecorProps>(
  ({ active = false, label, className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-verdict-divider-heaven-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--verdict-divider-heaven", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 24" fill="none" className={classes} data-active={active ? "true" : undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
        <defs>
    <linearGradient id={`${uid}-line`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#67E8F9" stopOpacity="0"/>
      <stop offset="22%" stopColor="#67E8F9"/>
      <stop offset="50%" stopColor="#FFE680"/>
      <stop offset="78%" stopColor="#67E8F9"/>
      <stop offset="100%" stopColor="#67E8F9" stopOpacity="0"/>
    </linearGradient>
    <linearGradient id={`${uid}-wing`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FFFFFF"/>
      <stop offset="100%" stopColor="#F5C451"/>
    </linearGradient>
        </defs>
  <line x1="12" y1="12" x2="388" y2="12" stroke={`url(#${uid}-line)`} strokeWidth="2.4" strokeLinecap="round"/>
  <path d="M186 12 C172 3 152 2 134 6 C143 10 148 11 144 15 C158 17 172 16 186 12 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <path d="M214 12 C228 3 248 2 266 6 C257 10 252 11 256 15 C242 17 228 16 214 12 Z" fill={`url(#${uid}-wing)`} stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <circle cx="96" cy="12" r="2.6" fill="#FFE680" stroke="#1B1028" strokeWidth="1.4"/>
  <circle cx="304" cy="12" r="2.6" fill="#FFE680" stroke="#1B1028" strokeWidth="1.4"/>
  <g className="pg-div-gem">
    <path d="M200 2.5 L210 12 L200 21.5 L190 12 Z" fill="#67E8F9" stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
    <path d="M200 6.5 L205 12 L200 17.5 L195 12 Z" fill="#FFFDF5"/>
  </g>
      </svg>
    );
  }
);
VerdictDividerHeavenSvg.displayName = "VerdictDividerHeavenSvg";

/** 02 // Рамка Карточки Приговора (FinalDossierReport.tsx) */
export const VerdictDividerHellSvg = React.forwardRef<SVGSVGElement, PurgatoryDecorProps>(
  ({ active = false, label, className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-verdict-divider-hell-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--verdict-divider-hell", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 24" fill="none" className={classes} data-active={active ? "true" : undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
        <defs>
    <linearGradient id={`${uid}-line`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#FB4D58" stopOpacity="0"/>
      <stop offset="22%" stopColor="#E11D48"/>
      <stop offset="50%" stopColor="#FF7A38"/>
      <stop offset="78%" stopColor="#E11D48"/>
      <stop offset="100%" stopColor="#FB4D58" stopOpacity="0"/>
    </linearGradient>
    <linearGradient id={`${uid}-thorn`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF6B78"/>
      <stop offset="100%" stopColor="#9F1239"/>
    </linearGradient>
        </defs>
  <line x1="12" y1="12" x2="388" y2="12" stroke={`url(#${uid}-line)`} strokeWidth="2.4" strokeLinecap="round"/>
  <path d="M186 12 L166 5 L171 12 L148 7 L154 12 L134 12 L152 17 L168 15 L186 12 Z" fill={`url(#${uid}-thorn)`} stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <path d="M214 12 L234 5 L229 12 L252 7 L246 12 L266 12 L248 17 L232 15 L214 12 Z" fill={`url(#${uid}-thorn)`} stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <path d="M96 8 L100 12 L96 16 L92 12 Z" fill="#FB4D58" stroke="#1B1028" strokeWidth="1.4"/>
  <path d="M304 8 L308 12 L304 16 L300 12 Z" fill="#FB4D58" stroke="#1B1028" strokeWidth="1.4"/>
  <g className="pg-div-gem">
    <path d="M200 2.5 L210 12 L200 21.5 L190 12 Z" fill="#FB4D58" stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
    <path d="M200 6.8 L204.5 12 L200 17.2 L195.5 12 Z" fill="#FFE680"/>
  </g>
      </svg>
    );
  }
);
VerdictDividerHellSvg.displayName = "VerdictDividerHellSvg";

/** 02 // Рамка Карточки Приговора (FinalDossierReport.tsx) */
export const VerdictCornerHeavenSvg = React.forwardRef<SVGSVGElement, PurgatoryDecorProps>(
  ({ active = false, label, className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-verdict-corner-heaven-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--verdict-corner-heaven", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" className={classes} data-active={active ? "true" : undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
        <defs>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FFF5B8"/>
      <stop offset="55%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#C87A14"/>
    </linearGradient>
        </defs>
  <path d="M7 42 V13 C7 9.5 9.5 7 13 7 H42" fill="none" stroke="#1B1028" strokeWidth="7.2" strokeLinecap="round"/>
  <path d="M7 42 V13 C7 9.5 9.5 7 13 7 H42" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="3" strokeLinecap="round"/>
  <path d="M13 24 C14 16 18 13 28 13 C22 17 18 20 13 24 Z" fill="#E0F2FE" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <g className="pg-div-gem">
    <path d="M11 4 L13.4 8.6 L18 11 L13.4 13.4 L11 18 L8.6 13.4 L4 11 L8.6 8.6 Z" fill="#67E8F9" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  </g>
      </svg>
    );
  }
);
VerdictCornerHeavenSvg.displayName = "VerdictCornerHeavenSvg";

/** 02 // Рамка Карточки Приговора (FinalDossierReport.tsx) */
export const VerdictCornerHellSvg = React.forwardRef<SVGSVGElement, PurgatoryDecorProps>(
  ({ active = false, label, className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-verdict-corner-hell-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--verdict-corner-hell", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" className={classes} data-active={active ? "true" : undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
        <defs>
    <linearGradient id={`${uid}-crimson`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stopColor="#FF7B89"/>
      <stop offset="55%" stopColor="#E11D48"/>
      <stop offset="100%" stopColor="#881337"/>
    </linearGradient>
        </defs>
  <path d="M7 42 V11 L11 7 H42" fill="none" stroke="#1B1028" strokeWidth="7.2" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M7 42 V11 L11 7 H42" fill="none" stroke={`url(#${uid}-crimson)`} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M12 12 L28 14 L18 18 L14 28 Z" fill="#FB4D58" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  <g className="pg-div-gem">
    <path d="M11 5 L17 11 L11 17 L5 11 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="2" strokeLinejoin="round"/>
  </g>
      </svg>
    );
  }
);
VerdictCornerHellSvg.displayName = "VerdictCornerHellSvg";

/** 03 // Призрачная дуэль (FinalDossierReport.tsx, RedactedGame.tsx) */
export const GhostDuelCrestSvg = React.forwardRef<SVGSVGElement, PurgatoryDecorProps>(
  ({ active = false, label, className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-ghost-duel-crest-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--ghost-duel-crest", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 64" fill="none" className={classes} data-active={active ? "true" : undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
        <defs>
    <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#452710"/>
      <stop offset="48%" stopColor="#271947"/>
      <stop offset="100%" stopColor="#1E1B4B"/>
    </linearGradient>
    <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#FFE680"/>
      <stop offset="50%" stopColor="#F5B82E"/>
      <stop offset="100%" stopColor="#A855F7"/>
    </linearGradient>
    <radialGradient id={`${uid}-gold-soul`} cx="45%" cy="35%" r="60%">
      <stop offset="0%" stopColor="#FFFDF0"/>
      <stop offset="55%" stopColor="#FCD34D"/>
      <stop offset="100%" stopColor="#D97706"/>
    </radialGradient>
    <radialGradient id={`${uid}-ghost-soul`} cx="55%" cy="35%" r="60%">
      <stop offset="0%" stopColor="#E0F7FF"/>
      <stop offset="50%" stopColor="#67E8F9"/>
      <stop offset="100%" stopColor="#7C3AED"/>
    </radialGradient>
        </defs>
  
  <path d="M14 10 H146 L154 22 L146 54 H14 L6 22 Z" fill={`url(#${uid}-bg)`} stroke="#1B1028" strokeWidth="3.2" strokeLinejoin="round"/>
  <path d="M18 14 H142 L148 23 L142 50 H18 L12 23 Z" fill="none" stroke={`url(#${uid}-rim)`} strokeWidth="2" strokeLinejoin="round" opacity="0.88"/>
  
  <ellipse cx="38" cy="34" rx="22" ry="15" fill="#FCD34D" opacity="0.16"/>
  <ellipse cx="122" cy="34" rx="22" ry="15" fill="#A855F7" opacity="0.22"/>
  
  <g className="pg-duel-gold-soul">
    <ellipse cx="38" cy="14.5" rx="7" ry="2.2" fill="none" stroke="#FFE680" strokeWidth="2"/>
    <path d="M38 18 C46.5 21 50 27.5 49.5 36 C49 42 44.5 46.5 38 46.5 C31.5 46.5 27 42 26.5 36 C26 27.5 29.5 21 38 18 Z" fill={`url(#${uid}-gold-soul)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <circle cx="42" cy="33" r="2.1" fill="#1B1028"/>
    <circle cx="46.5" cy="33" r="1.8" fill="#1B1028"/>
    <circle cx="41.4" cy="32.2" r="0.8" fill="#FFFFFF"/>
  </g>
  
  <g className="pg-duel-ghost-soul">
    <path d="M122 18 C130.5 21 134 27.5 133.5 36 C133 42 130 45.5 126.5 46.5 C124.5 44.5 123 44.8 122 47 C121 44.8 119.5 44.5 117.5 46.5 C114 45.5 111 42 110.5 36 C110 27.5 113.5 21 122 18 Z" fill={`url(#${uid}-ghost-soul)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
    <circle cx="118" cy="33" r="2.1" fill="#1B1028"/>
    <circle cx="113.5" cy="33" r="1.8" fill="#1B1028"/>
    <circle cx="117.4" cy="32.2" r="0.8" fill="#67E8F9"/>
  </g>
  
  <path d="M65 15 L95 49 M95 15 L65 49" stroke="#1B1028" strokeWidth="6.4" strokeLinecap="round"/>
  <path d="M65 15 L95 49" stroke="#FFE680" strokeWidth="2.6" strokeLinecap="round"/>
  <path d="M95 15 L65 49" stroke="#67E8F9" strokeWidth="2.6" strokeLinecap="round"/>
  <g className="pg-duel-spark">
    <path d="M80 14 L85 26 L98 32 L85 38 L80 50 L75 38 L62 32 L75 26 Z" fill="#FFF3A1" stroke="#1B1028" strokeWidth="2.2" strokeLinejoin="round"/>
    <text x="80" y="35.5" textAnchor="middle" fill="#1B1028" fontFamily="Nunito, Inter, sans-serif" fontWeight="900" fontSize="11.5">VS</text>
  </g>
      </svg>
    );
  }
);
GhostDuelCrestSvg.displayName = "GhostDuelCrestSvg";

export interface StreamerOverlayBannerProps extends PurgatoryDecorProps {
  badgeText?: string;
  subtitle?: string;
  title?: string;
}

/** 04 // Стример против Чата (OBS) (RoomLobbyDialog.tsx) */
export const StreamerOverlayBannerSvg = React.forwardRef<SVGSVGElement, StreamerOverlayBannerProps>(
  ({ active = false, label, badgeText = "LIVE", subtitle = "PURGATORY // BROADCAST MODE", title = "STREAMER VS CHAT", className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-streamer-overlay-banner-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--streamer-overlay-banner", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 76" fill="none" className={classes} data-active={active ? "true" : undefined} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} {...rest}>
        <defs>
    <linearGradient id={`${uid}-hud`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#191032"/>
      <stop offset="50%" stopColor="#281648"/>
      <stop offset="100%" stopColor="#300F22"/>
    </linearGradient>
    <linearGradient id={`${uid}-neon`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#38BDF8"/>
      <stop offset="50%" stopColor="#C084FC"/>
      <stop offset="100%" stopColor="#FB4D58"/>
    </linearGradient>
    <linearGradient id={`${uid}-live`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#FF6B78"/>
      <stop offset="100%" stopColor="#DC2626"/>
    </linearGradient>
        </defs>
  
  <path d="M22 10 H418 L430 22 V54 L418 66 H22 L10 54 V22 Z" fill={`url(#${uid}-hud)`} stroke="#1B1028" strokeWidth="3.2" strokeLinejoin="round"/>
  <path d="M25 14 H415 L425 24 V52 L415 62 H25 L15 52 V24 Z" fill="none" stroke={`url(#${uid}-neon)`} strokeWidth="2" opacity="0.8"/>
  
  <g className="pg-obs-corner-glow">
    <path d="M4 26 V12 L16 4 H36" fill="none" stroke="#67E8F9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M4 50 V64 L16 72 H36" fill="none" stroke="#67E8F9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M436 26 V12 L424 4 H404" fill="none" stroke="#FB4D58" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M436 50 V64 L424 72 H404" fill="none" stroke="#FB4D58" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
  </g>
  
  <rect x="24" y="23" width="76" height="30" rx="10" fill={`url(#${uid}-live)`} stroke="#1B1028" strokeWidth="2.6"/>
  <circle className="pg-obs-live-dot" cx="40" cy="38" r="5" fill="#FFFDF5" stroke="#1B1028" strokeWidth="1.6"/>
  <text x="51" y="43" fill="#FFFDF5" fontFamily="JetBrains Mono, monospace" fontWeight="800" fontSize="14" letterSpacing="1.2">{badgeText}</text>
  
  <text x="234" y="34" textAnchor="middle" fill="#FFE680" fontFamily="JetBrains Mono, monospace" fontWeight="700" fontSize="9.5" letterSpacing="2.2">{subtitle}</text>
  <text x="234" y="53" textAnchor="middle" fill="#FFFFFF" fontFamily="Nunito, Inter, sans-serif" fontWeight="900" fontSize="18.5" letterSpacing="1.4">{title}</text>
  
  <rect x="372" y="23" width="44" height="30" rx="9" fill="#150C26" stroke="#4A3878" strokeWidth="2"/>
  <rect className="pg-obs-wave-1" x="382" y="31" width="5" height="14" rx="2.5" fill="#67E8F9"/>
  <rect className="pg-obs-wave-2" x="391.5" y="27" width="5" height="22" rx="2.5" fill="#C084FC"/>
  <rect className="pg-obs-wave-3" x="401" y="33" width="5" height="10" rx="2.5" fill="#FB4D58"/>
      </svg>
    );
  }
);
StreamerOverlayBannerSvg.displayName = "StreamerOverlayBannerSvg";

export interface TitleRibbonProphetSvgProps extends Omit<PurgatoryDecorProps, "label"> {
  label?: string;
}

/** 05 // Ленты титулов (FinalDossierReport.tsx, Реликварий) */
export const TitleRibbonProphetSvg = React.forwardRef<SVGSVGElement, TitleRibbonProphetSvgProps>(
  ({ active = false, label = "ПРОРОК", className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-title-ribbon-prophet-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--title-ribbon-prophet", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48" fill="none" className={classes} data-active={active ? "true" : undefined} role="img" aria-label={label} {...rest}>
        <defs>
    <linearGradient id={`${uid}-tail`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#5B21B6"/>
      <stop offset="100%" stopColor="#2E1065"/>
    </linearGradient>
    <linearGradient id={`${uid}-main`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#38BDF8"/>
      <stop offset="50%" stopColor="#7C3AED"/>
      <stop offset="100%" stopColor="#38BDF8"/>
    </linearGradient>
    <clipPath id={`${uid}-clip`}>
      <path d="M36 9 H204 L212 24 L204 39 H36 L28 24 Z"/>
    </clipPath>
        </defs>
  
  <path d="M6 15 H42 V41 H6 L16 28 Z" fill={`url(#${uid}-tail)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M234 15 H198 V41 H234 L224 28 Z" fill={`url(#${uid}-tail)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  
  <path d="M36 39 L44 43 V35 Z M204 39 L196 43 V35 Z" fill="#1B1028"/>
  
  <path d="M36 9 H204 L212 24 L204 39 H36 L28 24 Z" fill={`url(#${uid}-main)`} stroke="#1B1028" strokeWidth="2.8" strokeLinejoin="round"/>
  <path d="M40 13 H200 L206 24 L200 35 H40 L34 24 Z" fill="none" stroke="#BAE6FD" strokeWidth="1.4" opacity="0.8"/>
  
  <g clipPath={`url(#${uid}-clip)`}>
    <rect className="pg-ribbon-gleam" x="60" y="-10" width="26" height="72" transform="rotate(22 120 24)" fill="#FFFFFF" opacity="0.5"/>
  </g>
  
  <path className="pg-ribbon-star" d="M52 17.5 L53.8 22.2 L58.5 24 L53.8 25.8 L52 30.5 L50.2 25.8 L45.5 24 L50.2 22.2 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="1.4" strokeLinejoin="round"/>
  <path className="pg-ribbon-star" d="M188 17.5 L189.8 22.2 L194.5 24 L189.8 25.8 L188 30.5 L186.2 25.8 L181.5 24 L186.2 22.2 Z" fill="#FFE680" stroke="#1B1028" strokeWidth="1.4" strokeLinejoin="round"/>
  
  <text x="120" y="29" textAnchor="middle" fill="#FFFFFF" stroke="#1B1028" strokeWidth="2.6" paintOrder="stroke" fontFamily="Nunito, Inter, sans-serif" fontWeight="900" fontSize="14.5" letterSpacing="2">{label}</text>
      </svg>
    );
  }
);
TitleRibbonProphetSvg.displayName = "TitleRibbonProphetSvg";

export interface TitleRibbonSecretKeeperSvgProps extends Omit<PurgatoryDecorProps, "label"> {
  label?: string;
}

/** 05 // Ленты титулов (FinalDossierReport.tsx, Реликварий) */
export const TitleRibbonSecretKeeperSvg = React.forwardRef<SVGSVGElement, TitleRibbonSecretKeeperSvgProps>(
  ({ active = false, label = "ХРАНИТЕЛЬ ТАЙНЫ", className, ...rest }, ref) => {
    const rawId = React.useId();
    const uid = `pg-title-ribbon-secret-keeper-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const classes = ["pg-decor", "pg-decor--title-ribbon-secret-keeper", className].filter(Boolean).join(" ");
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48" fill="none" className={classes} data-active={active ? "true" : undefined} role="img" aria-label={label} {...rest}>
        <defs>
    <linearGradient id={`${uid}-tail`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#D97706"/>
      <stop offset="100%" stopColor="#78350F"/>
    </linearGradient>
    <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stopColor="#F59E0B"/>
      <stop offset="50%" stopColor="#FFF2A6"/>
      <stop offset="100%" stopColor="#F59E0B"/>
    </linearGradient>
    <clipPath id={`${uid}-clip`}>
      <path d="M32 9 H208 L216 24 L208 39 H32 L24 24 Z"/>
    </clipPath>
        </defs>
  
  <path d="M5 15 H38 V41 H5 L15 28 Z" fill={`url(#${uid}-tail)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  <path d="M235 15 H202 V41 H235 L225 28 Z" fill={`url(#${uid}-tail)`} stroke="#1B1028" strokeWidth="2.6" strokeLinejoin="round"/>
  
  <path d="M32 39 L40 43 V35 Z M208 39 L200 43 V35 Z" fill="#1B1028"/>
  
  <path d="M32 9 H208 L216 24 L208 39 H32 L24 24 Z" fill={`url(#${uid}-gold)`} stroke="#1B1028" strokeWidth="2.8" strokeLinejoin="round"/>
  <path d="M36 13 H204 L210 24 L204 35 H36 L30 24 Z" fill="none" stroke="#FFFDF5" strokeWidth="1.5" opacity="0.85"/>
  
  <g clipPath={`url(#${uid}-clip)`}>
    <rect className="pg-ribbon-gleam" x="60" y="-10" width="28" height="72" transform="rotate(22 120 24)" fill="#FFFFFF" opacity="0.72"/>
  </g>
  
  <path className="pg-ribbon-star" d="M44 19 L49 24 L44 29 L39 24 Z" fill="#38BDF8" stroke="#1B1028" strokeWidth="1.6" strokeLinejoin="round"/>
  <path className="pg-ribbon-star" d="M196 19 L201 24 L196 29 L191 24 Z" fill="#38BDF8" stroke="#1B1028" strokeWidth="1.6" strokeLinejoin="round"/>
  
  <text x="120" y="28.5" textAnchor="middle" fill="#1B1028" fontFamily="Nunito, Inter, sans-serif" fontWeight="900" fontSize="12" letterSpacing="0.9">{label}</text>
      </svg>
    );
  }
);
TitleRibbonSecretKeeperSvg.displayName = "TitleRibbonSecretKeeperSvg";
