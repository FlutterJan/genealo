'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SpatialModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

/**
 * Elevated 3D spatial modal floating smoothly above the Z-recessed stage.
 */
export function SpatialModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}: SpatialModalProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1F1E1B]/22 backdrop-blur-sm"
          />
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.93, y: 18, rotateX: 4 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, y: 0, rotateX: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.95, y: 12 }
            }
            transition={{ type: 'spring', stiffness: 320, damping: 28, mass: 0.9 }}
            style={{ transformPerspective: 1200 }}
            className={cn(
              'spatial-glass-elevated relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-[26px]',
              maxWidthClass
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#1F1E1B]/8 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#1F1E1B]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 text-xs text-[#57544C]">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij okno"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#57544C] transition-colors hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
