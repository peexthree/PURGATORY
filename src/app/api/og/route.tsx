import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

const OG_IMAGE_HEADERS = {
  'Cache-Control': 'public, immutable, s-maxage=86400, max-age=86400',
};

const TIER_META: Record<
  string,
  { color: string; bg: string; labelEn: string; labelRu: string }
> = {
  G: { color: '#F5C451', bg: '#2B220B', labelEn: 'SERAPH', labelRu: 'СЕРАФИМ' },
  S: { color: '#67E8F9', bg: '#0E2433', labelEn: 'ANGELIC', labelRu: 'АНГЕЛ' },
  C: { color: '#A7F3D0', bg: '#0D261E', labelEn: 'PILGRIM', labelRu: 'ПИЛИГРИМ' },
  E: { color: '#FB923C', bg: '#2E170A', labelEn: 'TEMPTED', labelRu: 'СОБЛАЗН' },
  B: { color: '#E13B45', bg: '#330D12', labelEn: 'DAMNED', labelRu: 'НИЗВЕРЖЕН' },
};

const RANK_LABELS: Record<string, { en: string; ru: string }> = {
  PHANTOM: { en: 'ARCHANGEL', ru: 'АРХАНГЕЛ' },
  OPERATIVE: { en: 'ASCENDED', ru: 'ВОЗНЕСЁННЫЙ' },
  SLEEPER: { en: 'WANDERER', ru: 'СКИТАЛЕЦ' },
  COMPROMISED: { en: 'SINNER', ru: 'ГРЕШНИК' },
  BURN_NOTICE: { en: 'ABYSSAL', ru: 'БЕЗДНА' },
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const isRu = searchParams.get('lang') === 'ru';
  const caseNum = (searchParams.get('case') ?? '001').slice(0, 6);
  const isDuel = searchParams.get('mode') === 'duel' || searchParams.has('duel');
  const isRoom = searchParams.get('mode') === 'room' || searchParams.has('room');

  if (isRoom) {
    const roomCode = (searchParams.get('room') ?? 'ROOM').trim().toUpperCase().slice(0, 12);
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: 'linear-gradient(180deg, #251C48 0%, #1B1433 52%, #132538 100%)',
            color: '#FDF8EF',
            padding: '52px',
            fontFamily: isRu ? 'sans-serif' : 'monospace',
            border: '8px solid #140C24',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '3px solid #433470',
              paddingBottom: '24px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 18, color: '#67E8F9', letterSpacing: '0.18em', fontWeight: 700 }}>
                {isRu ? 'СИНХРОННОЕ ЛОББИ // 7 ИСПЫТАНИЙ' : 'LIVE ROOM LOBBY // 7 DAILY TRIALS'}
              </div>
              <div style={{ display: 'flex', fontSize: 48, fontWeight: 800, marginTop: '8px', letterSpacing: '0.05em' }}>
                {isRu ? `ЧИСТИЛИЩЕ // СУД #${caseNum}` : `PURGATORY // TRIAL #${caseNum}`}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                padding: '12px 24px',
                borderRadius: '14px',
                border: '3px solid #A7F3D0',
                color: '#A7F3D0',
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: '0.12em',
                backgroundColor: '#0D261E',
              }}
            >
              {isRu ? 'КОМНАТА' : 'ROOM'}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#241B44',
              border: '3px solid #67E8F9',
              borderRadius: '24px',
              padding: '44px',
            }}
          >
            <div style={{ display: 'flex', fontSize: 20, color: '#67E8F9', letterSpacing: '0.16em', fontWeight: 700 }}>
              {isRu ? 'КОД ПРИГЛАШЕНИЯ' : 'INVITE ROOM CODE'}
            </div>
            <div style={{ display: 'flex', fontSize: 78, fontWeight: 800, color: '#FCD34D', marginTop: '10px', letterSpacing: '0.18em' }}>
              {roomCode}
            </div>
            <div style={{ display: 'flex', fontSize: 22, color: '#C2B8DE', marginTop: '12px' }}>
              {isRu
                ? 'Заходи в комнату — стартуем вместе и сравним очки в реальном времени!'
                : 'Join the room — start together and compare live scores!'}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 20,
              color: '#C2B8DE',
              borderTop: '3px solid #433470',
              paddingTop: '20px',
            }}
          >
            <div style={{ display: 'flex' }}>
              {isRu ? 'ОТКРОЙ ССЫЛКУ И НАЖМИ «ГОТОВ»' : 'OPEN LINK & MARK READY'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'flex', width: '48px', height: '16px', borderRadius: '6px', backgroundColor: '#A7F3D0' }} />
              <div style={{ display: 'flex', width: '96px', height: '16px', borderRadius: '6px', backgroundColor: '#67E8F9' }} />
            </div>
          </div>
        </div>
      ),
      { width: 1200, height: 630, headers: OG_IMAGE_HEADERS },
    );
  }

  if (isDuel) {
    const duelScoreRaw = Number(searchParams.get('duel') ?? '0');
    const duelScore = Number.isFinite(duelScoreRaw) && duelScoreRaw >= 0
      ? Math.round(duelScoreRaw)
      : 0;
    const duelFormatted = duelScore.toLocaleString(isRu ? 'ru-RU' : 'en-US');
    const challenger = (searchParams.get('challenger') ?? '').trim().slice(0, 40);
    const challengerDisplay =
      challenger || (isRu ? 'НЕИЗВЕСТНЫЙ СОПЕРНИК' : 'A CHALLENGER');
    const challengerFontSize = challengerDisplay.length > 20 ? 34 : 44;

    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: 'linear-gradient(180deg, #251C48 0%, #1B1433 52%, #2B122A 100%)',
            color: '#FDF8EF',
            padding: '52px',
            fontFamily: isRu ? 'sans-serif' : 'monospace',
            border: '8px solid #140C24',
          }}
        >
          {/* Top Duel Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '3px solid #433470',
              paddingBottom: '24px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 18, color: '#67E8F9', letterSpacing: '0.18em', fontWeight: 700 }}>
                {isRu ? 'ДУЭЛЬ В ЧИСТИЛИЩЕ // 7 ИСПЫТАНИЙ' : 'PURGATORY DUEL // 7 DAILY TRIALS'}
              </div>
              <div style={{ display: 'flex', fontSize: 48, fontWeight: 800, marginTop: '8px', letterSpacing: '0.05em' }}>
                {isRu ? `ВЫЗОВ НА ДУЭЛЬ // СУД #${caseNum}` : `DUEL CHALLENGE // TRIAL #${caseNum}`}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                padding: '12px 24px',
                borderRadius: '14px',
                border: '3px solid #67E8F9',
                color: '#67E8F9',
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: '0.12em',
                backgroundColor: '#0E2433',
              }}
            >
              {isRu ? 'ВЫЗОВ' : 'DUEL'}
            </div>
          </div>

          {/* Center Challenger + Target Score */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '28px',
              marginTop: '12px',
            }}
          >
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                flex: 1.15,
                backgroundColor: '#241B44',
                border: '3px solid #67E8F9',
                borderRadius: '20px',
                padding: '36px',
              }}
            >
              <div style={{ display: 'flex', fontSize: 18, color: '#67E8F9', letterSpacing: '0.14em', fontWeight: 700 }}>
                {isRu ? 'ТЕБЕ БРОСИЛ ВЫЗОВ' : 'CHALLENGED BY'}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: challengerFontSize,
                  fontWeight: 800,
                  color: '#FDF8EF',
                  marginTop: '14px',
                }}
              >
                {challengerDisplay}
              </div>
              <div style={{ display: 'flex', fontSize: 20, color: '#C2B8DE', marginTop: '14px' }}>
                {isRu ? 'Сможешь ответить реже толпы?' : 'Can you outthink the mortal crowd?'}
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                flex: 0.85,
                backgroundColor: '#261E0A',
                border: '3px solid #F5C451',
                borderRadius: '20px',
                padding: '36px',
              }}
            >
              <div style={{ display: 'flex', fontSize: 18, color: '#F5C451', letterSpacing: '0.14em', fontWeight: 700 }}>
                {isRu ? 'ЦЕЛЬ ДЛЯ ПОБЕДЫ' : 'SCORE TO BEAT'}
              </div>
              <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, color: '#FCD34D', marginTop: '10px' }}>
                {duelFormatted}
              </div>
              <div style={{ display: 'flex', fontSize: 20, color: '#F5C451', marginTop: '6px', letterSpacing: '0.12em' }}>
                {isRu ? 'БЛАГОДАТИ' : 'CELESTIAL GRACE'}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 20,
              color: '#C2B8DE',
              borderTop: '3px solid #433470',
              paddingTop: '20px',
            }}
          >
            <div style={{ display: 'flex' }}>
              {isRu
                ? 'ОТКРОЙ ССЫЛКУ И ПРИМИ ВЫЗОВ // РАЙ ИЛИ АД'
                : 'OPEN LINK TO ACCEPT DUEL // HEAVEN OR HELL'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ display: 'flex', width: '48px', height: '16px', borderRadius: '6px', backgroundColor: '#67E8F9' }} />
              <div style={{ display: 'flex', width: '96px', height: '16px', borderRadius: '6px', backgroundColor: '#FCD34D' }} />
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: OG_IMAGE_HEADERS,
      },
    );
  }

  const score = (searchParams.get('score') ?? '8420').slice(0, 10);
  const threat = (searchParams.get('threat') ?? '18').slice(0, 4);
  const top = (searchParams.get('top') ?? '4').slice(0, 4);
  const rankKey = (searchParams.get('rank') ?? 'PHANTOM').slice(0, 18).toUpperCase();
  const rankPair = RANK_LABELS[rankKey];
  const rankDisplay = rankPair ? (isRu ? rankPair.ru : rankPair.en) : rankKey;
  const patternRaw = (searchParams.get('pattern') ?? 'G,S,C,G,S,E,G').split(',').slice(0, 7);
  const rarestPct = (searchParams.get('rarest') ?? '').slice(0, 10);
  const dramaLine = (searchParams.get('drama') ?? '').slice(0, 80);
  const playerName = (searchParams.get('name') ?? '').slice(0, 24);
  const heavenLvl = (searchParams.get('heaven') ?? '').slice(0, 2);

  const isInfernal = rankKey === 'BURN_NOTICE' || rankKey === 'COMPROMISED';
  const verdictColor = isInfernal ? '#E13B45' : '#F5C451';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          background: isInfernal
            ? 'radial-gradient(circle at 85% 15%, rgba(225, 59, 69, 0.28) 0%, transparent 48%), radial-gradient(circle at 12% 88%, rgba(251, 146, 60, 0.18) 0%, transparent 46%), linear-gradient(155deg, #160A16 0%, #0D0919 52%, #1C0B12 100%)'
            : 'radial-gradient(circle at 85% 15%, rgba(103, 232, 249, 0.22) 0%, transparent 46%), radial-gradient(circle at 15% 88%, rgba(252, 211, 77, 0.18) 0%, transparent 48%), linear-gradient(155deg, #14102E 0%, #0B0818 55%, #19112A 100%)',
          color: '#FDF8EF',
          padding: '44px 52px',
          fontFamily: isRu ? 'sans-serif' : 'monospace',
        }}
      >
        {/* Top Accent Strip */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '6px',
            display: 'flex',
            background: isInfernal
              ? 'linear-gradient(90deg, #FB4D58 0%, #FB923C 50%, #FCD34D 100%)'
              : 'linear-gradient(90deg, #67E8F9 0%, #A78BFA 50%, #FCD34D 100%)',
          }}
        />

        {/* Top Judgment Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1.5px solid rgba(255, 255, 255, 0.12)',
            paddingBottom: '20px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  fontSize: 15,
                  fontWeight: 800,
                  color: isInfernal ? '#FB923C' : '#67E8F9',
                  letterSpacing: '0.2em',
                }}
              >
                {isRu ? 'РАЙ ИЛИ АД · СУДНЫЙ ДЕНЬ ДУШИ' : 'HEAVEN OR HELL · DAILY SOUL TRIAL'}
              </div>
              <div
                style={{
                  display: 'flex',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  color: '#E2D9F3',
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                }}
              >
                purga.pro
              </div>
            </div>
            <div style={{ display: 'flex', fontSize: 44, fontWeight: 800, marginTop: '6px', letterSpacing: '0.04em' }}>
              {isRu ? `ЧИСТИЛИЩЕ // СУД #${caseNum}` : `PURGATORY // TRIAL #${caseNum}`}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              padding: '12px 26px',
              borderRadius: '999px',
              border: `2px solid ${verdictColor}`,
              color: verdictColor,
              fontSize: 26,
              fontWeight: 800,
              letterSpacing: '0.12em',
              backgroundColor: isInfernal ? 'rgba(225, 59, 69, 0.16)' : 'rgba(245, 196, 81, 0.14)',
              boxShadow: isInfernal
                ? '0 0 28px rgba(225, 59, 69, 0.28)'
                : '0 0 28px rgba(245, 196, 81, 0.22)',
            }}
          >
            {rankDisplay}
          </div>
        </div>

        {/* Center Metrics Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '20px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              backgroundColor: 'rgba(255, 255, 255, 0.045)',
              border: '1.5px solid rgba(252, 211, 77, 0.28)',
              borderRadius: '18px',
              padding: '22px 26px',
            }}
          >
            <div style={{ display: 'flex', fontSize: 15, fontWeight: 700, color: '#C2B8DE', letterSpacing: '0.14em' }}>
              {isRu ? 'БЛАГОДАТЬ' : 'CELESTIAL GRACE'}
            </div>
            <div style={{ display: 'flex', fontSize: 56, fontWeight: 800, color: '#FCD34D', marginTop: '6px', lineHeight: 1.05 }}>
              {score}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              backgroundColor: 'rgba(255, 255, 255, 0.045)',
              border: '1.5px solid rgba(103, 232, 249, 0.28)',
              borderRadius: '18px',
              padding: '22px 26px',
            }}
          >
            <div style={{ display: 'flex', fontSize: 15, fontWeight: 700, color: '#C2B8DE', letterSpacing: '0.14em' }}>
              {isRu ? 'МЕСТО В МИРЕ' : 'MORTAL STANDING'}
            </div>
            <div style={{ display: 'flex', fontSize: 56, fontWeight: 800, color: '#67E8F9', marginTop: '6px', lineHeight: 1.05 }}>
              {isRu ? `ТОП ${top}%` : `TOP ${top}%`}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              backgroundColor: 'rgba(255, 255, 255, 0.045)',
              border: '1.5px solid rgba(251, 77, 88, 0.30)',
              borderRadius: '18px',
              padding: '22px 26px',
            }}
          >
            <div style={{ display: 'flex', fontSize: 15, fontWeight: 700, color: '#C2B8DE', letterSpacing: '0.14em' }}>
              {isRu ? 'ВЕС ГРЕХА' : 'SIN WEIGHT'}
            </div>
            <div style={{ display: 'flex', fontSize: 56, fontWeight: 800, color: '#FB4D58', marginTop: '6px', lineHeight: 1.05 }}>
              {threat}%
            </div>
          </div>
        </div>

        {/* 7 Trials Seals Strip */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', fontSize: 14, fontWeight: 700, color: '#C2B8DE', letterSpacing: '0.16em' }}>
              {isRu ? 'ТРАЕКТОРИЯ ДУШИ · БЕЗ СПОЙЛЕРОВ' : '7-TRIAL SOUL TRAJECTORY · SPOILER-FREE'}
            </div>
            {rarestPct ? (
              <div
                style={{
                  display: 'flex',
                  padding: '4px 12px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(252, 211, 77, 0.14)',
                  border: '1px solid rgba(252, 211, 77, 0.35)',
                  fontSize: 14,
                  color: '#FCD34D',
                  fontWeight: 700,
                }}
              >
                {isRu ? `Редчайший ответ: ${rarestPct}` : `Rarest pick: ${rarestPct}`}
              </div>
            ) : null}
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            {patternRaw.map((code, idx) => {
              const clean = code.replace('*', '');
              const meta = TIER_META[clean] ?? TIER_META.C;
              const isOverdrive = code.includes('*');
              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flex: 1,
                    height: '92px',
                    backgroundColor: 'rgba(255, 255, 255, 0.04)',
                    border: `1.5px solid ${meta.color}`,
                    borderTop: `5px solid ${meta.color}`,
                    borderRadius: '14px',
                    padding: '10px 6px',
                    color: meta.color,
                  }}
                >
                  <div style={{ display: 'flex', fontSize: 12, fontWeight: 700, opacity: 0.8 }}>
                    0{idx + 1} {isOverdrive ? '· ×2' : ''}
                  </div>
                  <div style={{ display: 'flex', fontSize: 28, fontWeight: 800, lineHeight: 1 }}>
                    {clean}
                  </div>
                  <div style={{ display: 'flex', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em' }}>
                    {isRu ? meta.labelRu : meta.labelEn}
                  </div>
                </div>
              );
            })}
          </div>

          {dramaLine ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '10px 16px',
                fontSize: 16,
                color: '#FDE68A',
              }}
            >
              <div style={{ display: 'flex', fontWeight: 600 }}>{dramaLine}</div>
              {playerName && heavenLvl ? (
                <div style={{ display: 'flex', color: '#67E8F9', fontSize: 14, fontWeight: 700 }}>
                  {isRu
                    ? `@${playerName} · ${heavenLvl}-е Небо`
                    : `@${playerName} · ${heavenLvl}th Heaven`}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 16,
            color: '#C2B8DE',
            borderTop: '1.5px solid rgba(255, 255, 255, 0.12)',
            paddingTop: '14px',
          }}
        >
          <div style={{ display: 'flex', fontWeight: 700, letterSpacing: '0.08em' }}>
            {isRu ? 'ПЕРЕХИТРИ ТОЛПУ НА PURGA.PRO' : 'OUTTHINK THE CROWD AT PURGA.PRO'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ display: 'flex', width: '36px', height: '10px', borderRadius: '999px', backgroundColor: '#67E8F9' }} />
            <div style={{ display: 'flex', width: '72px', height: '10px', borderRadius: '999px', backgroundColor: '#FCD34D' }} />
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: OG_IMAGE_HEADERS,
    },
  );
}
