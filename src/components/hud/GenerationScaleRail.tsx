'use client';

import React, { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import type { SculptureLayoutMode } from '@/lib/graph/layout3d';

interface GenerationScaleRailProps {
  maxGeneration: number;
  activeGeneration: number | null;
  generationCounts: Map<number, number>;
  sculptureMode: SculptureLayoutMode;
  isNight: boolean;
  onSelectGeneration: (generation: number) => void;
}

const ROMAN_GEN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const GEN_LABELS = ['Korzenie', 'Dziadkowie', 'Rodzice', 'Młode pokolenie', 'Wnuki'];

/**
 * Architectural generation scale along the left edge (`rounded-2xl` card).
 * Consistent padding keeps the vertical hairline axis dead-center through every
 * Roman numeral badge in both collapsed and expanded states.
 */
export function GenerationScaleRail({
  maxGeneration,
  activeGeneration,
  generationCounts,
  sculptureMode,
  isNight,
  onSelectGeneration,
}: GenerationScaleRailProps) {
  const [expanded, setExpanded] = useState(false);

  const ordered = useMemo(() => {
    const arr = Array.from({ length: maxGeneration + 1 }, (_, i) => i);
    return sculptureMode === 'tree' ? arr.reverse() : arr;
  }, [maxGeneration, sculptureMode]);

  if (maxGeneration < 0) return null;

  return (
    <aside
      aria-label="Skala pokoleń"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      className="pointer-events-auto fixed top-1/2 left-2.5 z-20 hidden -translate-y-1/2 sm:block sm:left-4"
    >
      <div
        className={cn(
          'relative flex flex-col items-stretch gap-1 rounded-2xl p-1.5 transition-all duration-200 select-none',
          expanded
            ? isNight
              ? 'spatial-glass-night shadow-lg'
              : 'spatial-glass shadow-lg'
            : isNight
              ? 'bg-[#0F141B]/45 backdrop-blur-md ring-1 ring-[#E5C17B]/15'
              : 'bg-[#F4EFE6]/65 backdrop-blur-md ring-1 ring-[#211B18]/10'
        )}
      >
        {/* Hairline vertical axis dead-center through w-6 badges: p-1.5 (6px) + px-1.5 (6px) + 12px = 24px */}
        <span
          className={cn(
            'pointer-events-none absolute top-4 bottom-4 left-[23.5px] w-px',
            isNight ? 'bg-[#E5C17B]/25' : 'bg-[#211B18]/16'
          )}
        />

        {ordered.map((g) => {
          const isActive = activeGeneration === g;
          const count = generationCounts.get(g) ?? 0;
          return (
            <button
              key={`rail_g_${g}`}
              type="button"
              onClick={() => onSelectGeneration(g)}
              onPointerEnter={(e) => {
                if (e.buttons === 1) onSelectGeneration(g);
              }}
              aria-pressed={isActive}
              title={`Pokolenie ${ROMAN_GEN[g] ?? g + 1}`}
              className={cn(
                'relative z-10 flex cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-colors',
                isActive
                  ? isNight
                    ? 'bg-[#E5C17B]/16 text-[#F7F2E8]'
                    : 'bg-[#C9A462]/18 text-[#1D1815]'
                  : isNight
                    ? 'text-[#C8BFAE] hover:bg-white/8 hover:text-[#F7F2E8]'
                    : 'text-[#595149] hover:bg-[#211B18]/6 hover:text-[#1D1815]'
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-serif text-[11px] font-semibold transition-all',
                  isActive
                    ? 'bg-[#C9A462] text-[#1A1512] shadow-sm ring-2 ring-[#C9A462]/35'
                    : isNight
                      ? 'bg-[#171C24] text-[#E8DEC8] ring-1 ring-[#E5C17B]/35'
                      : 'bg-[#F6F1E7] text-[#211B18] ring-1 ring-[#211B18]/22'
                )}
              >
                {ROMAN_GEN[g] ?? g + 1}
              </span>

              {expanded && (
                <span
                  className={cn(
                    'hidden whitespace-nowrap pr-2 text-[11.5px] sm:inline',
                    isActive ? 'font-semibold' : 'font-medium'
                  )}
                >
                  {GEN_LABELS[g] ?? `Pok. ${g + 1}`}{' '}
                  <span className="opacity-55">· {count}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
}
