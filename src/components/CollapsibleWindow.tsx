'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface CollapsibleWindowProps {
  title: string;
  badge?: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (nextOpen: boolean) => void;
  children: ReactNode;
  accentBorderClass?: string;
}

export function CollapsibleWindow({
  title,
  badge,
  icon,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  children,
  accentBorderClass = '',
}: CollapsibleWindowProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <section
      className={`cel-card overflow-hidden rounded-2xl transition-all ${accentBorderClass}`}
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#241b44]/60 sm:px-5 sm:py-3.5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {icon ? <span className="shrink-0">{icon}</span> : null}
          <span className="font-mono-tech truncate text-xs font-extrabold tracking-[0.1em] text-[#fdf8ef] uppercase sm:text-sm">
            {title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {badge ? (
            <span className="font-mono-tech hidden rounded-lg border border-[#433470] bg-[#160f30] px-2.5 py-0.5 text-[10px] font-bold text-[#c2b8de] sm:inline-block">
              {badge}
            </span>
          ) : null}
          <span
            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#433470] bg-[#1b1433] text-[#fcd34d] transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          >
            <ChevronDown className="h-4 w-4" />
          </span>
        </div>
      </button>

      {isOpen ? (
        <div className="border-t border-[#433470]/60 px-4 pt-3 pb-4 sm:px-5 sm:pb-5">
          {children}
        </div>
      ) : null}
    </section>
  );
}
