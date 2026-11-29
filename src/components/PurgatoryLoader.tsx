'use client';

import { motion } from 'motion/react';
import { BrandScalesIcon } from './icons';

interface PurgatorySpinnerProps {
  size?: number;
  className?: string;
}

export function PurgatorySpinner({
  size = 18,
  className = '',
}: PurgatorySpinnerProps) {
  return (
    <motion.span
      aria-hidden="true"
      animate={{ rotate: 360 }}
      transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 rounded-full border-2 border-[#fcd34d]/30 border-t-[#fcd34d] border-r-[#67e8f9] ${className}`}
    />
  );
}

interface PurgatoryLoaderProps {
  label: string;
  sublabel?: string;
  compact?: boolean;
}

export function PurgatoryLoader({
  label,
  sublabel,
  compact = false,
}: PurgatoryLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`cel-card flex flex-col items-center justify-center rounded-2xl text-center ${
        compact ? 'px-4 py-6' : 'px-6 py-10 sm:py-12'
      }`}
    >
      {/* Animated Scales + Halo Ring */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 rounded-full border-2 border-dashed border-[#fcd34d]/45"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-1.5 rounded-full border-2 border-dotted border-[#67e8f9]/40"
        />
        <motion.div
          animate={{ scale: [1, 1.07, 1], y: [0, -2, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="relative z-10 flex h-13 w-13 items-center justify-center rounded-2xl border-2 border-[#140c24] bg-[#241b44] shadow-[0_4px_0_#140c24,0_0_24px_rgba(252,211,77,0.22)]"
        >
          <BrandScalesIcon size={34} />
        </motion.div>
      </div>

      {/* Label + Animated Dots */}
      <div className="mt-4 flex items-center justify-center gap-1.5">
        <span className="font-mono-tech text-xs font-extrabold tracking-[0.16em] text-[#fcd34d] uppercase sm:text-sm">
          {label}
        </span>
        <span className="inline-flex items-center gap-1" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
              transition={{
                duration: 1.0,
                repeat: Infinity,
                delay: i * 0.16,
                ease: 'easeInOut',
              }}
              className="h-1.5 w-1.5 rounded-full bg-[#67e8f9]"
            />
          ))}
        </span>
      </div>

      {sublabel ? (
        <p className="mt-1.5 text-xs text-[#c2b8de]">{sublabel}</p>
      ) : null}

      {/* Subtle Dossier Skeleton Bars */}
      {!compact ? (
        <div className="mt-5 w-full max-w-sm space-y-2" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <motion.div
              key={row}
              animate={{ opacity: [0.35, 0.75, 0.35] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                delay: row * 0.2,
                ease: 'easeInOut',
              }}
              className={`h-2.5 rounded-full bg-[#433470]/60 ${
                row === 0 ? 'w-full' : row === 1 ? 'mx-auto w-4/5' : 'mx-auto w-3/5'
              }`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
