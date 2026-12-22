'use client';

import React from 'react';
import { Globe2, Lock, Users } from 'lucide-react';
import type { Visibility } from '@/types/domain';

export function VisibilityBadge({
  v,
  isNight,
}: {
  v: Visibility;
  isNight?: boolean;
}) {
  const cls = isNight
    ? 'bg-white/10 text-[#E8DEC8]'
    : 'bg-[#211B18]/7 text-[#595149]';
  if (v === 'private') {
    return (
      <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${cls}`}>
        <Lock className="h-2.5 w-2.5" /> Prywatne
      </span>
    );
  }
  if (v === 'close') {
    return (
      <span className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${cls}`}>
        <Users className="h-2.5 w-2.5" /> Najbliżsi
      </span>
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${
        isNight ? 'bg-[#C9A462]/18 text-[#E5C17B]' : 'bg-[#EFE7D7] text-[#595149]'
      }`}
    >
      <Globe2 className="h-2.5 w-2.5" /> Całe drzewo
    </span>
  );
}
