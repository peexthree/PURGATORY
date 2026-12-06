'use client';

import { useEffect, useState } from 'react';

function formatRemaining(targetIso: string | undefined): string {
  if (!targetIso) return '--:--:--';
  const diff = Math.max(0, new Date(targetIso).getTime() - Date.now());
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DailyResetCountdown({ targetIso }: { targetIso?: string }) {
  const [countdown, setCountdown] = useState<string>(() => formatRemaining(targetIso));

  useEffect(() => {
    const update = () => setCountdown(formatRemaining(targetIso));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  return (
    <div className="font-mono-tech text-2xl font-extrabold tracking-[0.14em] text-[#fcd34d] tabular-nums drop-shadow-[0_2px_0_#140c24] sm:text-3xl">
      {countdown}
    </div>
  );
}
