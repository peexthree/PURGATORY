'use client';

import { useEffect, useId, useRef } from 'react';
import { ActionCloseIcon } from './icons';

interface DossierDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: React.ReactNode;
}

export function DossierDialog({
  open,
  onClose,
  title,
  closeLabel,
  children,
}: DossierDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
      requestAnimationFrame(() => {
        previousFocusRef.current?.focus();
        previousFocusRef.current = null;
      });
    };
    dialog.addEventListener('close', handleClose);

    // Light-dismiss fallback for browsers without native closedby="any" (e.g. Safari)
    let cleanupOutside: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupOutside = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (cleanupOutside) cleanupOutside();
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="dossier-dialog"
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b-2 border-[#433470]/80 bg-[#1b1433]/95 px-5 py-3.5">
          <h2
            id={titleId}
            className="font-mono-tech text-sm font-extrabold tracking-[0.14em] text-[#fcd34d] uppercase"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={closeLabel}
            className="cel-press pg-trigger icon-btn-touch inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#140c24] bg-[#241b44] text-[#fdf8ef] shadow-[0_3px_0_#140c24] transition-colors hover:border-[#fcd34d] hover:bg-[#2f2356]"
          >
            <ActionCloseIcon size={28} />
          </button>
        </div>
        {open ? (
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        ) : null}
      </div>
    </dialog>
  );
}
