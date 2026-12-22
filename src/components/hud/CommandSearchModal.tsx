'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Person } from '@/types/domain';

interface CommandSearchModalProps {
  open: boolean;
  persons: Person[];
  isNight: boolean;
  onClose: () => void;
  onSelectPerson: (personId: string) => void;
}

export function CommandSearchModal({
  open,
  persons,
  isNight,
  onClose,
  onSelectPerson,
}: CommandSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? persons.filter((p) =>
          `${p.firstName} ${p.lastName} ${p.maidenName ?? ''} ${p.birthYear ?? ''}`
            .toLowerCase()
            .includes(q)
        )
      : persons;
    return list.slice(0, 8);
  }, [persons, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-[#181310]/30 px-4 pt-20 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'w-full max-w-md overflow-hidden rounded-[24px] p-2',
              isNight
                ? 'spatial-glass-night-elevated text-[#F4EFE6]'
                : 'spatial-glass-elevated text-[#211B18]'
            )}
          >
            <div
              className={cn(
                'flex items-center gap-2.5 border-b px-3 py-2.5',
                isNight ? 'border-white/10' : 'border-[#211B18]/8'
              )}
            >
              <Search className="h-4 w-4 shrink-0 opacity-55" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') onClose();
                  if (e.key === 'Enter' && results[0]) {
                    onSelectPerson(results[0].id);
                    onClose();
                  }
                }}
                placeholder="Znajdź osobę po imieniu, nazwisku lub roku..."
                className="flex-1 bg-transparent text-sm focus:outline-none placeholder:opacity-50"
              />
              <button
                type="button"
                onClick={onClose}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full opacity-60 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto p-1.5">
              {results.length === 0 ? (
                <p className="py-6 text-center text-xs opacity-60">
                  Nie znaleziono pasującej osoby.
                </p>
              ) : (
                results.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectPerson(p.id);
                      onClose();
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors',
                      isNight ? 'hover:bg-white/8' : 'hover:bg-[#211B18]/6'
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#C9A462]/50 bg-[#2C221E] font-serif text-sm text-[#F4EFE6]">
                        {p.avatarThumbUrl ? (
                          <img
                            src={p.avatarThumbUrl}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-serif text-[17px] font-semibold leading-tight">
                          {p.firstName} {p.lastName}
                        </p>
                        {p.maidenName && (
                          <p className="truncate text-[11px] italic opacity-60">
                            z d. {p.maidenName}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] opacity-60">
                      {p.birthYear ? `${p.birthYear}` : ''}
                      {p.deathYear ? `–${p.deathYear}` : ''}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
