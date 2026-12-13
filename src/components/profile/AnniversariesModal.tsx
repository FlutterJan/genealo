'use client';

import React, { useMemo } from 'react';
import { Cake } from 'lucide-react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import type { Person, PersonEntry } from '@/types/domain';

interface AnniversariesModalProps {
  open: boolean;
  onClose: () => void;
  entries: PersonEntry[];
  persons: Person[];
  onSelectPerson: (personId: string) => void;
}

function daysUntilNextOccurrence(isoDate: string): number {
  const [, mStr, dStr] = isoDate.split('-');
  const month = Number(mStr) - 1;
  const day = Number(dStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), month, day);
  if (next < today) {
    next = new Date(now.getFullYear() + 1, month, day);
  }
  return Math.round((next.getTime() - today.getTime()) / 86400_000);
}

export function AnniversariesModal({
  open,
  onClose,
  entries,
  persons,
  onSelectPerson,
}: AnniversariesModalProps) {
  const personById = useMemo(
    () => new Map(persons.map((p) => [p.id, p])),
    [persons]
  );

  const upcoming = useMemo(() => {
    return entries
      .filter(
        (e) =>
          (e.category === 'birth_date' || e.category === 'anniversary') &&
          Boolean(e.eventDate)
      )
      .map((e) => ({
        entry: e,
        person: personById.get(e.personId),
        daysLeft: daysUntilNextOccurrence(e.eventDate!),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [entries, personById]);

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Nadchodzące urodziny i rocznice"
      subtitle="Wyliczane wyłącznie na podstawie widocznych dla Ciebie wpisów."
    >
      {upcoming.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#1F1E1B]/14 p-6 text-center text-xs text-[#8A867B]">
          Dodaj datę urodzin lub rocznicy w profilu osoby, aby pojawiły się przypomnienia.
        </div>
      ) : (
        <div className="space-y-2.5">
          {upcoming.map(({ entry, person, daysLeft }) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                if (person) onSelectPerson(person.id);
                onClose();
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-3.5 text-left transition-colors hover:bg-[#EFE9D6]/80"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFE9D6] text-[#1F1E1B]">
                  <Cake className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1F1E1B]">
                    {person ? `${person.firstName} ${person.lastName}` : entry.label}
                  </p>
                  <p className="text-xs text-[#57544C]">
                    {entry.label}: {entry.content}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#1F1E1B] px-2.5 py-1 text-[11px] font-medium text-[#F7F3E6]">
                {daysLeft === 0 ? 'Dzisiaj!' : `za ${daysLeft} dni`}
              </span>
            </button>
          ))}
        </div>
      )}
    </SpatialModal>
  );
}
