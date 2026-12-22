'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  GitBranch,
  Layers,
  Maximize2,
  Trees,
  UserPlus,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SculptureLayoutMode } from '@/lib/graph/layout3d';
import type { Person } from '@/types/domain';

interface BottomFloatingDockProps {
  sculptureMode: SculptureLayoutMode;
  timelineActive: boolean;
  isNight: boolean;
  personPanelOpen: boolean;
  focusedPerson: Person | null;
  onChangeSculptureMode: (mode: SculptureLayoutMode) => void;
  onToggleTimeline: () => void;
  onOpenKinship: () => void;
  onResetOverview: () => void;
  onOpenAddRelative: (personId: string) => void;
  onOpenProfile: (personId: string) => void;
}

/**
 * Single ultra-clean floating bottom dock (max 5 primary items, zero wrapping on 390px mobile).
 * Shifts left symmetrically on desktop when the non-blocking profile sheet is open.
 */
export function BottomFloatingDock({
  sculptureMode,
  timelineActive,
  isNight,
  personPanelOpen,
  focusedPerson,
  onChangeSculptureMode,
  onToggleTimeline,
  onOpenKinship,
  onResetOverview,
  onOpenAddRelative,
  onOpenProfile,
}: BottomFloatingDockProps) {
  const glassClass = isNight
    ? 'spatial-glass-night-elevated text-[#F4EFE6]'
    : 'spatial-glass-elevated text-[#211B18]';

  return (
    <div
      className={cn(
        'pointer-events-none fixed bottom-3 left-1/2 z-20 flex w-max max-w-[calc(100vw-20px)] -translate-x-1/2 flex-col items-center gap-2 transition-[left] duration-300 sm:bottom-5',
        personPanelOpen && 'md:left-[calc(50%-220px)]'
      )}
    >
      {/* Contextual micro-capsule for active person (replaces the old green 3D '+' ball!) */}
      <AnimatePresence>
        {focusedPerson && !timelineActive && (
          <motion.div
            key={focusedPerson.id}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className={cn(
              'pointer-events-auto flex items-center gap-2 rounded-full px-2.5 py-1.5',
              glassClass
            )}
          >
            <span className="max-w-[140px] truncate pl-1.5 font-serif text-[15px] font-semibold">
              {focusedPerson.firstName} {focusedPerson.lastName}
            </span>
            <button
              type="button"
              onClick={() => onOpenAddRelative(focusedPerson.id)}
              className={cn(
                'flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-transform active:scale-95',
                isNight
                  ? 'bg-[#E5C17B] text-[#171412]'
                  : 'bg-[#2C221E] text-[#F4EFE6]'
              )}
            >
              <UserPlus className="h-3 w-3" />
              <span className="hidden sm:inline">Dodaj bliskiego</span>
              <span className="sm:hidden">Bliski</span>
            </button>
            {!personPanelOpen && (
              <button
                type="button"
                onClick={() => onOpenProfile(focusedPerson.id)}
                className={cn(
                  'flex h-7 cursor-pointer items-center rounded-full border px-2.5 text-[11px] font-medium transition-colors',
                  isNight
                    ? 'border-[#E5C17B]/35 text-[#E5C17B] hover:bg-white/8'
                    : 'border-[#211B18]/15 text-[#211B18] hover:bg-[#211B18]/6'
                )}
              >
                Profil
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Dock — strictly compact & single-row even at 390px */}
      <nav
        aria-label="Nawigacja sceny 3D"
        className={cn(
          'pointer-events-auto flex flex-nowrap items-center gap-1 rounded-full px-1.5 py-1.5 sm:gap-1.5 sm:px-2',
          glassClass
        )}
      >
        {/* 1. Segmented [ Drzewo | Tarasy ] */}
        <div
          className={cn(
            'flex shrink-0 items-center rounded-full p-0.5',
            isNight ? 'bg-white/8' : 'bg-[#211B18]/6'
          )}
        >
          <button
            type="button"
            onClick={() => onChangeSculptureMode('tree')}
            className={cn(
              'flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition-all whitespace-nowrap sm:px-3',
              sculptureMode === 'tree'
                ? isNight
                  ? 'bg-[#E5C17B] text-[#14171D] shadow-sm'
                  : 'bg-[#2C221E] text-[#F4EFE6] shadow-sm'
                : 'opacity-65 hover:opacity-100'
            )}
          >
            <Trees className="h-3.5 w-3.5" />
            <span>Drzewo</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSculptureMode('terrace')}
            className={cn(
              'flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold transition-all whitespace-nowrap sm:px-3',
              sculptureMode === 'terrace'
                ? isNight
                  ? 'bg-[#E5C17B] text-[#14171D] shadow-sm'
                  : 'bg-[#2C221E] text-[#F4EFE6] shadow-sm'
                : 'opacity-65 hover:opacity-100'
            )}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Tarasy</span>
          </button>
        </div>

        <span
          className={cn(
            'h-4 w-px shrink-0',
            isNight ? 'bg-white/12' : 'bg-[#211B18]/12'
          )}
        />

        {/* 2. Kronika (Interactive 3D Timeline Mode) */}
        <button
          type="button"
          onClick={onToggleTimeline}
          title="Żywa Kronika 3D (oś czasu)"
          className={cn(
            'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-all whitespace-nowrap sm:px-3',
            timelineActive
              ? 'bg-[#C9A462] font-semibold text-[#1B1612]'
              : isNight
                ? 'hover:bg-white/10'
                : 'hover:bg-[#211B18]/6'
          )}
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Kronika</span>
        </button>

        {/* 3. Pokrewieństwo */}
        <button
          type="button"
          onClick={onOpenKinship}
          title="Kalkulator pokrewieństwa 3D"
          className={cn(
            'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap sm:px-3',
            isNight ? 'hover:bg-white/10' : 'hover:bg-[#211B18]/6'
          )}
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Pokrewieństwo</span>
        </button>

        {/* 4. Kadr całości (Box3 overview reset) */}
        <button
          type="button"
          onClick={onResetOverview}
          title="Kadr całości"
          aria-label="Kadr całości"
          className={cn(
            'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap sm:px-3',
            isNight ? 'hover:bg-white/10' : 'hover:bg-[#211B18]/6'
          )}
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Kadr całości</span>
        </button>
      </nav>
    </div>
  );
}
