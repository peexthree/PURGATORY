'use client';

import type { ClearanceTier } from '@/db/types';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak: number = 0.06,
  delaySec: number = 0,
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export const soundFx = {
  click(muted: boolean) {
    if (muted) return;
    playTone(680, 0.045, 'triangle', 0.035);
  },
  intercept(muted: boolean) {
    if (muted) return;
    playTone(880, 0.14, 'sine', 0.05, 0);
    playTone(1320, 0.22, 'sine', 0.045, 0.09);
  },
  armOverdrive(muted: boolean, armed: boolean) {
    if (muted) return;
    if (armed) {
      playTone(320, 0.08, 'sawtooth', 0.035, 0);
      playTone(480, 0.12, 'sawtooth', 0.04, 0.06);
    } else {
      playTone(360, 0.07, 'triangle', 0.03, 0);
    }
  },
  weighTick(muted: boolean, progress: number) {
    if (muted) return;
    const freq = 300 + Math.max(0, Math.min(1, progress)) * 560;
    playTone(freq, 0.045, 'triangle', 0.022, 0);
  },
  bargain(muted: boolean) {
    if (muted) return;
    playTone(165, 0.18, 'sawtooth', 0.045, 0);
    playTone(207.65, 0.24, 'sawtooth', 0.04, 0.09);
  },
  stamp(muted: boolean, tier: ClearanceTier) {
    if (muted) return;
    if (tier === 'GHOST') {
      playTone(523.25, 0.14, 'triangle', 0.05, 0);
      playTone(783.99, 0.18, 'triangle', 0.05, 0.08);
      playTone(1046.5, 0.28, 'sine', 0.055, 0.16);
    } else if (tier === 'SHADOW' || tier === 'COVERT') {
      playTone(440, 0.12, 'triangle', 0.045, 0);
      playTone(659.25, 0.16, 'sine', 0.04, 0.07);
    } else if (tier === 'EXPOSED') {
      playTone(260, 0.14, 'sawtooth', 0.035, 0);
      playTone(210, 0.2, 'sawtooth', 0.035, 0.1);
    } else {
      playTone(140, 0.16, 'sawtooth', 0.055, 0);
      playTone(105, 0.28, 'square', 0.04, 0.08);
    }
  },
};
