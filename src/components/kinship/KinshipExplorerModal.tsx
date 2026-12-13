'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, GitBranch, Sparkles } from 'lucide-react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { calculateKinship, type KinshipResult } from '@/lib/graph/kinship';
import type { Person, Union, UnionChild } from '@/types/domain';

interface KinshipExplorerModalProps {
  open: boolean;
  onClose: () => void;
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  defaultFromId: string;
  onHighlightPath: (result: KinshipResult | null) => void;
}

export function KinshipExplorerModal({
  open,
  onClose,
  persons,
  unions,
  unionChildren,
  defaultFromId,
  onHighlightPath,
}: KinshipExplorerModalProps) {
  const [fromId, setFromId] = useState(defaultFromId);
  const [toId, setToId] = useState(
    persons.find((p) => p.id !== defaultFromId)?.id ?? defaultFromId
  );

  const personById = useMemo(
    () => new Map(persons.map((p) => [p.id, p])),
    [persons]
  );

  const result = useMemo(
    () =>
      calculateKinship({ persons, unions, unionChildren }, fromId, toId),
    [persons, unions, unionChildren, fromId, toId]
  );

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Kalkulator pokrewieństwa 3D"
      subtitle="Sprawdź stopień pokrewieństwa i podświetl dokładną ścieżkę między dwiema osobami."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57544C]">Osoba A</label>
            <select
              value={fromId}
              onChange={(e) => setFromId(e.target.value)}
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2.5 text-sm text-[#1F1E1B]"
            >
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName} {p.lastName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57544C]">Osoba B</label>
            <select
              value={toId}
              onChange={(e) => setToId(e.target.value)}
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2.5 text-sm text-[#1F1E1B]"
            >
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName} {p.lastName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {result ? (
          <div className="rounded-2xl border border-[#1F1E1B]/12 bg-[#EFE9D6]/75 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#57544C]">
                <GitBranch className="h-3.5 w-3.5" />
                Wynik relacji
              </span>
              <span className="rounded-full bg-[#1F1E1B] px-2.5 py-0.5 text-[11px] font-medium text-[#F7F3E6]">
                {result.civilDegree}. stopień
              </span>
            </div>
            <p className="mt-2 text-xl font-semibold tracking-[-0.02em] text-[#1F1E1B]">
              {result.label}
            </p>
            <p className="mt-1 text-xs text-[#57544C]">{result.explanation}</p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {result.pathPersonIds.map((pid, idx) => {
                const p = personById.get(pid);
                return (
                  <React.Fragment key={pid}>
                    <span className="rounded-full border border-[#1F1E1B]/12 bg-[#FAF6EA] px-2.5 py-1 text-[11px] font-medium text-[#1F1E1B]">
                      {p ? `${p.firstName} ${p.lastName}` : pid}
                    </span>
                    {idx < result.pathPersonIds.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-[#8A867B]" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-[#1F1E1B]/15 p-4 text-xs text-[#8A867B]">
            Te dwie osoby nie są jeszcze połączone na grafie drzewa.
          </p>
        )}

        <div className="flex justify-between gap-2 pt-1">
          <SpatialButton
            variant="ghost"
            onClick={() => {
              onHighlightPath(null);
              onClose();
            }}
          >
            Wyczyść ścieżkę
          </SpatialButton>
          <SpatialButton
            variant="primary"
            disabled={!result}
            onClick={() => {
              onHighlightPath(result);
              onClose();
            }}
          >
            <Sparkles className="h-4 w-4" />
            Podświetl na drzewie 3D
          </SpatialButton>
        </div>
      </div>
    </SpatialModal>
  );
}
