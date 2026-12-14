'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, Cake, Clock, Heart } from 'lucide-react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { SpatialPill } from '@/components/spatial/SpatialPill';
import type { Person, PersonEntry, Union } from '@/types/domain';

interface FamilyTimelineModalProps {
  open: boolean;
  onClose: () => void;
  persons: Person[];
  unions: Union[];
  entries: PersonEntry[];
  onJumpToPerson: (personId: string) => void;
}

type TimelineFilter = 'all' | 'life' | 'unions' | 'memories';

interface TimelineEvent {
  id: string;
  year: number;
  kind: 'life' | 'unions' | 'memories';
  title: string;
  subtitle: string;
  personId: string;
}

export function FamilyTimelineModal({
  open,
  onClose,
  persons,
  unions,
  entries,
  onJumpToPerson,
}: FamilyTimelineModalProps) {
  const [filter, setFilter] = useState<TimelineFilter>('all');

  const events = useMemo(() => {
    const personById = new Map(persons.map((p) => [p.id, p]));
    const list: TimelineEvent[] = [];

    for (const p of persons) {
      if (p.birthYear) {
        list.push({
          id: `birth_${p.id}`,
          year: p.birthYear,
          kind: 'life',
          title: `Narodziny: ${p.firstName} ${p.lastName}`,
          subtitle: p.maidenName ? `z domu ${p.maidenName}` : 'Nowe pokolenie w rodzie',
          personId: p.id,
        });
      }
      if (!p.isLiving && p.deathYear) {
        list.push({
          id: `death_${p.id}`,
          year: p.deathYear,
          kind: 'life',
          title: `Odejście: ${p.firstName} ${p.lastName}`,
          subtitle: p.birthYear ? `Przeżył(a) ok. ${p.deathYear - p.birthYear} lat` : 'Pamięć w rodzie',
          personId: p.id,
        });
      }
    }

    for (const u of unions) {
      const names = u.partnerIds
        .map((id) => personById.get(id))
        .filter(Boolean)
        .map((p) => `${p!.firstName} ${p!.lastName}`)
        .join(' i ');
      if (u.startYear && u.partnerIds[0]) {
        list.push({
          id: `u_start_${u.id}`,
          year: u.startYear,
          kind: 'unions',
          title: u.type === 'partnership' ? `Początek związku: ${names}` : `Ślub: ${names}`,
          subtitle: 'Połączenie gałęzi rodziny',
          personId: u.partnerIds[0],
        });
      }
      if (u.type === 'divorced' && u.endYear && u.partnerIds[0]) {
        list.push({
          id: `u_end_${u.id}`,
          year: u.endYear,
          kind: 'unions',
          title: `Rozstanie / rozwód: ${names}`,
          subtitle: 'Zapis historii związku',
          personId: u.partnerIds[0],
        });
      }
    }

    for (const e of entries) {
      if (e.category === 'memory' || e.category === 'anniversary') {
        const yearMatch = (e.eventDate || e.label || e.content).match(/\b(1[4-9]\d{2}|20\d{2})\b/);
        if (yearMatch) {
          const p = personById.get(e.personId);
          list.push({
            id: `ent_${e.id}`,
            year: Number(yearMatch[1]),
            kind: 'memories',
            title: e.label,
            subtitle: `${p ? `${p.firstName} ${p.lastName} • ` : ''}Dodał(a): ${e.authorName}`,
            personId: e.personId,
          });
        }
      }
    }

    return list.sort((a, b) => a.year - b.year);
  }, [persons, unions, entries]);

  const filtered = useMemo(
    () => (filter === 'all' ? events : events.filter((ev) => ev.kind === filter)),
    [events, filter]
  );

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Kronika i oś czasu rodu"
      subtitle="Chronologiczna historia pokoleń na podstawie widocznych danych."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Wszystkie'],
              ['life', 'Urodziny i pokolenia'],
              ['unions', 'Związki'],
              ['memories', 'Wspomnienia'],
            ] as const
          ).map(([id, label]) => (
            <SpatialPill
              key={id}
              active={filter === id}
              onClick={() => setFilter(id)}
              className="!min-h-[32px] !px-2.5 !text-[11px]"
            >
              {label}
            </SpatialPill>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#1F1E1B]/15 p-6 text-center text-xs text-[#8A867B]">
            Brak wydarzeń z datą roczną w tej kategorii.
          </div>
        ) : (
          <div className="relative space-y-2.5 pl-4 before:absolute before:top-2 before:bottom-2 before:left-1.5 before:w-px before:bg-[#1F1E1B]/14">
            {filtered.map((ev) => {
              const Icon =
                ev.kind === 'unions'
                  ? Heart
                  : ev.kind === 'memories'
                    ? BookOpen
                    : Cake;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    onJumpToPerson(ev.personId);
                    onClose();
                  }}
                  className="relative flex w-full cursor-pointer items-start gap-3 rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-3 text-left transition-colors hover:bg-[#EFE9D6]/85"
                >
                  <span className="absolute top-4 -left-[15px] h-2.5 w-2.5 rounded-full border-2 border-[#F7F3E6] bg-[#1F1E1B]" />
                  <div className="flex h-9 w-14 shrink-0 items-center justify-center rounded-xl bg-[#EFE9D6] text-xs font-bold text-[#1F1E1B]">
                    {ev.year}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#57544C]" />
                      <p className="truncate text-xs font-semibold text-[#1F1E1B]">
                        {ev.title}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#57544C]">
                      {ev.subtitle}
                    </p>
                  </div>
                  <Clock className="mt-1 h-3.5 w-3.5 shrink-0 text-[#8A867B]" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </SpatialModal>
  );
}
