'use client';

import React from 'react';
import { Check, X as XIcon } from 'lucide-react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import type { ChangeProposal, Person } from '@/types/domain';

interface ProposalsInboxModalProps {
  open: boolean;
  onClose: () => void;
  proposals: ChangeProposal[];
  persons: Person[];
  currentUserUid: string;
  treeOwnerUid: string;
  onResolve: (proposalId: string, decision: 'approved' | 'rejected') => Promise<void>;
  onJumpToPerson: (personId: string) => void;
}

export function ProposalsInboxModal({
  open,
  onClose,
  proposals,
  persons,
  currentUserUid,
  treeOwnerUid,
  onResolve,
  onJumpToPerson,
}: ProposalsInboxModalProps) {
  const personById = new Map(persons.map((p) => [p.id, p]));
  const pending = proposals.filter((p) => p.status === 'pending');

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Propozycje zmian do akceptacji"
      subtitle="Zatwierdź poprawki zgłoszone przez członków rodziny."
    >
      {pending.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#1F1E1B]/14 p-6 text-center text-xs text-[#8A867B]">
          Wszystkie propozycje zmian zostały już rozpatrzone.
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((pr) => {
            const target = personById.get(pr.personId);
            const canReview =
              pr.guardianUid === currentUserUid || treeOwnerUid === currentUserUid;

            return (
              <div
                key={pr.id}
                className="rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToPerson(pr.personId);
                        onClose();
                      }}
                      className="cursor-pointer text-xs font-semibold text-[#57544C] underline-offset-2 hover:text-[#1F1E1B] hover:underline"
                    >
                      {target ? `${target.firstName} ${target.lastName}` : 'Profil'}
                    </button>
                    <p className="mt-0.5 text-sm font-semibold text-[#1F1E1B]">{pr.summary}</p>
                    <p className="text-[11px] text-[#8A867B]">
                      Zgłosił(a): {pr.proposerName}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[#EFE9D6]/75 p-2.5 text-xs">
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-[#8A867B]">
                      Obecnie
                    </span>
                    <code className="break-all text-[11px] text-[#57544C]">
                      {JSON.stringify(pr.before)}
                    </code>
                  </div>
                  <div>
                    <span className="block text-[10px] font-semibold uppercase text-[#1F1E1B]">
                      Proponowane
                    </span>
                    <code className="break-all text-[11px] font-semibold text-[#1F1E1B]">
                      {JSON.stringify(pr.after)}
                    </code>
                  </div>
                </div>

                {canReview ? (
                  <div className="mt-3 flex justify-end gap-2">
                    <SpatialButton
                      variant="ghost"
                      size="sm"
                      onClick={() => onResolve(pr.id, 'rejected')}
                    >
                      <XIcon className="h-3.5 w-3.5" />
                      Odrzuć
                    </SpatialButton>
                    <SpatialButton
                      variant="primary"
                      size="sm"
                      onClick={() => onResolve(pr.id, 'approved')}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Zatwierdź
                    </SpatialButton>
                  </div>
                ) : (
                  <p className="mt-2.5 text-[11px] text-[#8A867B]">
                    Oczekuje na decyzję opiekuna tego profilu.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </SpatialModal>
  );
}
