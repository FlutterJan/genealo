'use client';

import React, { useMemo } from 'react';
import { Award, BookOpen, GitBranch, Users } from 'lucide-react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { calculateKinship } from '@/lib/graph/kinship';
import type { MediaItem, Person, PersonEntry, Union, UnionChild } from '@/types/domain';

interface FamilyStatsModalProps {
  open: boolean;
  onClose: () => void;
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  entries: PersonEntry[];
  media: MediaItem[];
  egoPersonId: string;
}

export function FamilyStatsModal({
  open,
  onClose,
  persons,
  unions,
  unionChildren,
  entries,
  media,
  egoPersonId,
}: FamilyStatsModalProps) {
  const stats = useMemo(() => {
    const graph = { persons, unions, unionChildren };
    const surnameCounts = new Map<string, number>();
    let livingCount = 0;

    let furthestPerson: { person: Person; degree: number; label: string } | null = null;

    for (const p of persons) {
      if (p.isLiving) livingCount++;
      surnameCounts.set(p.lastName, (surnameCounts.get(p.lastName) ?? 0) + 1);
      if (egoPersonId && p.id !== egoPersonId) {
        const res = calculateKinship(graph, egoPersonId, p.id);
        if (res && (!furthestPerson || res.civilDegree > furthestPerson.degree)) {
          furthestPerson = { person: p, degree: res.civilDegree, label: res.label };
        }
      }
    }

    const topSurname = Array.from(surnameCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    const personsWithStories = new Set([
      ...entries.map((e) => e.personId),
      ...media.map((m) => m.personId),
    ]);
    const completionPct =
      persons.length > 0 ? Math.round((personsWithStories.size / persons.length) * 100) : 0;

    return {
      totalPersons: persons.length,
      livingCount,
      unionsCount: unions.length,
      memoriesCount: entries.filter((e) => e.category === 'memory').length,
      mediaCount: media.length,
      topSurname,
      furthestPerson,
      completionPct,
    };
  }, [persons, unions, unionChildren, entries, media, egoPersonId]);

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Statystyki rodu"
      subtitle="Podsumowanie Waszej kroniki i motywacja do dalszego odkrywania historii."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#57544C]">
              <Users className="h-3.5 w-3.5" /> Osób w drzewie
            </div>
            <p className="mt-1 text-2xl font-semibold text-[#1F1E1B]">{stats.totalPersons}</p>
            <p className="text-[11px] text-[#8A867B]">w tym żyjących: {stats.livingCount}</p>
          </div>
          <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#57544C]">
              <BookOpen className="h-3.5 w-3.5" /> Wspomnienia i media
            </div>
            <p className="mt-1 text-2xl font-semibold text-[#1F1E1B]">
              {stats.memoriesCount + stats.mediaCount}
            </p>
            <p className="text-[11px] text-[#8A867B]">
              {stats.memoriesCount} wspomnień, {stats.mediaCount} zdjęć/filmów
            </p>
          </div>
        </div>

        {/* Completion meter */}
        <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/75 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[#1F1E1B]">
            <span className="flex items-center gap-1.5">
              <Award className="h-4 w-4" /> Kompletność kroniki
            </span>
            <span>{stats.completionPct}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#1F1E1B]/10">
            <div
              className="h-full rounded-full bg-[#1F1E1B] transition-all duration-500"
              style={{ width: `${stats.completionPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[#57544C]">
            Tyle osób w drzewie ma już dodane wspomnienie, zdjęcie lub dane kontaktowe.
          </p>
        </div>

        {stats.furthestPerson && (
          <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA] p-3.5 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-[#57544C]">
              <GitBranch className="h-3.5 w-3.5" /> Najdalszy odkryty krewny od Ciebie
            </span>
            <p className="mt-1 text-sm font-semibold text-[#1F1E1B]">
              {stats.furthestPerson.person.firstName} {stats.furthestPerson.person.lastName}
            </p>
            <p className="text-[11px] text-[#8A867B]">
              Relacja: {stats.furthestPerson.label} ({stats.furthestPerson.degree}. stopień)
            </p>
          </div>
        )}

        {stats.topSurname && (
          <p className="text-center text-xs text-[#57544C]">
            Najczęstsze nazwisko w drzewie:{' '}
            <strong className="font-semibold text-[#1F1E1B]">
              {stats.topSurname[0]} ({stats.topSurname[1]} osób)
            </strong>
          </p>
        )}
      </div>
    </SpatialModal>
  );
}
