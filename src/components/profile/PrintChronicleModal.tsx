'use client';

import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import type { Person, PersonEntry, Tree, Union } from '@/types/domain';

interface PrintChronicleModalProps {
  open: boolean;
  onClose: () => void;
  tree: Tree;
  persons: Person[];
  unions: Union[];
  entries: PersonEntry[];
}

export function PrintChronicleModal({
  open,
  onClose,
  tree,
  persons,
  unions,
  entries,
}: PrintChronicleModalProps) {
  const [includeContacts, setIncludeContacts] = useState(false);

  const sortedPersons = useMemo(
    () =>
      [...persons].sort(
        (a, b) => (a.birthYear ?? 9999) - (b.birthYear ?? 9999)
      ),
    [persons]
  );

  const personById = useMemo(
    () => new Map(persons.map((p) => [p.id, p])),
    [persons]
  );

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Kronika do druku / PDF"
      subtitle="Wydrukuj uporządkowany spis pokoleń lub zapisz jako PDF na zjazd rodzinny."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/70 p-3.5">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1F1E1B]">
            <input
              type="checkbox"
              checked={includeContacts}
              onChange={(e) => setIncludeContacts(e.target.checked)}
              className="accent-[#1F1E1B]"
            />
            Dołącz widoczne telefony i adresy (książka kontaktowa)
          </label>
          <SpatialButton variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Drukuj / Zapisz PDF
          </SpatialButton>
        </div>

        {/* Printable area */}
        <div className="print-chronicle-sheet space-y-5 rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-5 text-[#1F1E1B]">
          <div className="border-b border-[#1F1E1B]/15 pb-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8A867B]">
              genealo • Kronika Rodzinna
            </p>
            <h3 className="mt-1 text-xl font-bold">{tree.name}</h3>
            <p className="text-xs text-[#57544C]">
              Liczba osób: {persons.length} • Związki: {unions.length}
            </p>
          </div>

          <div className="space-y-3">
            {sortedPersons.map((p) => {
              const pEntries = entries.filter(
                (e) =>
                  e.personId === p.id &&
                  (includeContacts ||
                    (e.category !== 'phone' &&
                      e.category !== 'address' &&
                      e.category !== 'email' &&
                      e.category !== 'note'))
              );
              const partnerNames = unions
                .filter((u) => u.partnerIds.includes(p.id))
                .flatMap((u) =>
                  u.partnerIds
                    .filter((pid) => pid !== p.id)
                    .map((pid) => personById.get(pid))
                    .filter(Boolean)
                    .map(
                      (partner) =>
                        `${partner!.firstName} ${partner!.lastName}${u.type === 'divorced' ? ' (rozwód)' : ''}`
                    )
                );

              return (
                <div
                  key={p.id}
                  className="break-inside-avoid rounded-xl border border-[#1F1E1B]/10 bg-[#F7F3E6]/65 p-3"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="text-sm font-semibold">
                      {p.firstName} {p.lastName}
                      {p.maidenName ? ` (z d. ${p.maidenName})` : ''}
                    </h4>
                    <span className="text-xs text-[#57544C]">
                      {p.birthYear ? `ur. ${p.birthYear}` : ''}
                      {p.deathYear ? ` – zm. ${p.deathYear}` : p.isLiving ? '' : ' – †'}
                    </span>
                  </div>
                  {partnerNames.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-[#57544C]">
                      Związki: {partnerNames.join(', ')}
                    </p>
                  )}
                  {pEntries.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[#1F1E1B]/8 pt-1.5 text-xs text-[#57544C]">
                      {pEntries.map((e) => (
                        <li key={e.id}>
                          <strong className="text-[#1F1E1B]">{e.label}:</strong> {e.content}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </SpatialModal>
  );
}
