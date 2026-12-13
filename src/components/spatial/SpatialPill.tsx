'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface SpatialPillProps {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Compact warm monochrome pill badge or filter tab.
 */
export function SpatialPill({ children, active = false, onClick, className }: SpatialPillProps) {
  const Comp = onClick ? 'button' : 'span';
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-[-0.01em] transition-all',
        onClick && 'min-h-[36px] cursor-pointer active:scale-95',
        active
          ? 'bg-[#1F1E1B] text-[#F7F3E6] shadow-[0_6px_14px_-4px_rgba(31,30,27,0.3)]'
          : 'border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:border-[#1F1E1B]/20 hover:text-[#1F1E1B]',
        className
      )}
    >
      {children}
    </Comp>
  );
}
