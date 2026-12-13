'use client';

import React, { useState } from 'react';
import { Globe2, Lock, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TreeMember, Visibility } from '@/types/domain';

interface VisibilitySelectorProps {
  visibility: Visibility;
  allowedUids: string[];
  members: TreeMember[];
  currentUserUid: string;
  onChange: (visibility: Visibility, allowedUids: string[]) => void;
}

const OPTIONS: Array<{
  id: Visibility;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'tree', label: 'Całe drzewo', desc: 'Wszyscy w rodzinie', icon: Globe2 },
  { id: 'close', label: 'Najbliżsi', desc: 'Wybrane osoby', icon: Users },
  { id: 'private', label: 'Tylko ja', desc: 'Prywatne', icon: Lock },
];

export function VisibilitySelector({
  visibility,
  allowedUids,
  members,
  currentUserUid,
  onChange,
}: VisibilitySelectorProps) {
  const [customizeClose, setCustomizeClose] = useState(false);

  const toggleUid = (uid: string) => {
    const exists = allowedUids.includes(uid);
    const next = exists
      ? allowedUids.filter((id) => id !== uid)
      : [...allowedUids, uid];
    onChange('close', next);
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-1.5">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = visibility === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onChange(opt.id, allowedUids);
                if (opt.id === 'close') setCustomizeClose(true);
              }}
              className={cn(
                'flex cursor-pointer flex-col items-start rounded-2xl border px-2.5 py-2 text-left transition-all',
                active
                  ? 'border-[#1F1E1B] bg-[#1F1E1B] text-[#F7F3E6]'
                  : 'border-[#1F1E1B]/12 bg-[#FAF6EA] text-[#1F1E1B] hover:border-[#1F1E1B]/30'
              )}
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </div>
              <span className="mt-0.5 text-[10px] opacity-75">{opt.desc}</span>
            </button>
          );
        })}
      </div>

      {visibility === 'close' && (
        <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/65 p-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#57544C]">
            <span>
              Dostęp ma {allowedUids.length} bliskich osób (domyślnie rodzina 1. stopnia)
            </span>
            <button
              type="button"
              onClick={() => setCustomizeClose((v) => !v)}
              className="cursor-pointer font-semibold text-[#1F1E1B] underline-offset-2 hover:underline"
            >
              {customizeClose ? 'Ukryj listę' : 'Zmień listę'}
            </button>
          </div>
          {customizeClose && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {members
                .filter((m) => m.uid !== currentUserUid)
                .map((m) => {
                  const selected = allowedUids.includes(m.uid);
                  return (
                    <button
                      key={m.uid}
                      type="button"
                      onClick={() => toggleUid(m.uid)}
                      className={cn(
                        'cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                        selected
                          ? 'bg-[#1F1E1B] text-[#F7F3E6]'
                          : 'border border-[#1F1E1B]/15 bg-[#FAF6EA] text-[#57544C]'
                      )}
                    >
                      {m.displayName}
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
