'use client';

import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { List, Pause, Play, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TimelineChronology } from '@/lib/graph/layout3d';

interface TimelineScrubberBarProps {
  open: boolean;
  chronology: TimelineChronology;
  year: number;
  playing: boolean;
  isNight: boolean;
  personPanelOpen: boolean;
  onChangeYear: (year: number) => void;
  onTogglePlay: () => void;
  onOpenFullList: () => void;
  onClose: () => void;
}

/**
 * Interactive 3D Timeline scrubber ("Żywa Kronika 3D": 1922 -> dziś).
 * Floating above the bottom dock when active.
 */
export function TimelineScrubberBar({
  open,
  chronology,
  year,
  playing,
  isNight,
  personPanelOpen,
  onChangeYear,
  onTogglePlay,
  onOpenFullList,
  onClose,
}: TimelineScrubberBarProps) {
  const latestMilestone = useMemo(() => {
    const reached = chronology.milestones.filter((m) => m.year <= Math.round(year));
    return reached[reached.length - 1] ?? chronology.milestones[0] ?? null;
  }, [chronology.milestones, year]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
          className={cn(
            'pointer-events-auto fixed bottom-[76px] left-1/2 z-20 flex w-[92vw] max-w-xl -translate-x-1/2 flex-col gap-2 rounded-[24px] px-4 py-3 transition-[left] duration-300 sm:bottom-[86px]',
            isNight
              ? 'spatial-glass-night-elevated text-[#F4EFE6]'
              : 'spatial-glass-elevated text-[#211B18]',
            personPanelOpen && 'md:left-[calc(50%-220px)] md:max-w-md'
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={playing ? 'Wstrzymaj oś czasu' : 'Odtwórz oś czasu'}
                className={cn(
                  'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform active:scale-95',
                  isNight
                    ? 'bg-[#E5C17B] text-[#171412]'
                    : 'bg-[#2C221E] text-[#F4EFE6]'
                )}
              >
                {playing ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="ml-0.5 h-3.5 w-3.5" />
                )}
              </button>
              <span className="font-serif text-2xl font-semibold tracking-tight text-[#C9A462]">
                {Math.round(year)}
              </span>
              {latestMilestone && (
                <span className="truncate text-xs opacity-75">
                  · {latestMilestone.label}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={onOpenFullList}
                title="Pełna lista wydarzeń"
                className={cn(
                  'flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors',
                  isNight ? 'hover:bg-white/10' : 'hover:bg-[#211B18]/6'
                )}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lista</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Zamknij oś czasu"
                className={cn(
                  'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors',
                  isNight ? 'hover:bg-white/10' : 'hover:bg-[#211B18]/6'
                )}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-[10px] font-medium opacity-55">
              {chronology.minYear}
            </span>
            <input
              type="range"
              aria-label="Rok w Kronice 3D"
              className="genealo-timeline-slider flex-1"
              min={chronology.minYear}
              max={chronology.maxYear}
              step={0.1}
              value={year}
              onChange={(e) => onChangeYear(Number(e.target.value))}
            />
            <span className="text-[10px] font-medium opacity-55">
              {chronology.maxYear}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
