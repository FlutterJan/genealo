'use client';

import React, { useState } from 'react';
import { Check, Copy, History, Shield, Trash2 } from 'lucide-react';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { cn } from '@/lib/utils';
import type {
  ChangeProposal,
  ClaimInvite,
  Person,
  Tree,
  UserIdentity,
} from '@/types/domain';

export function ProfileVersionsTab({
  proposals,
  isGuardianOrOwner,
  isNight,
  onResolveProposal,
}: {
  proposals: ChangeProposal[];
  isGuardianOrOwner: boolean;
  isNight: boolean;
  onResolveProposal: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
}) {
  const pending = proposals.filter((p) => p.status === 'pending');
  const history = proposals.filter((p) => p.status !== 'pending');
  const cardCls = isNight
    ? 'border-white/10 bg-white/5 text-[#F4EFE6]'
    : 'border-[#211B18]/8 bg-[#FAF6EE] text-[#211B18]';

  return (
    <div className="space-y-4">
      <h3 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">
        <History className="h-3.5 w-3.5" /> Oczekujące ({pending.length})
      </h3>
      {pending.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-current/15 p-5 text-center text-xs opacity-60">
          Brak oczekujących propozycji zmian.
        </p>
      ) : (
        pending.map((pr) => (
          <div key={pr.id} className={cn('rounded-2xl border p-4', cardCls)}>
            <p className="text-xs font-semibold">{pr.summary}</p>
            <p className="mt-0.5 text-[11px] opacity-60">Zgłosił(a): {pr.proposerName}</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl bg-current/5 p-2.5 text-[11px]">
              <div>
                <span className="block opacity-55">Przed</span>
                <code className="break-all">{JSON.stringify(pr.before)}</code>
              </div>
              <div>
                <span className="block opacity-55">Po</span>
                <code className="break-all font-semibold">{JSON.stringify(pr.after)}</code>
              </div>
            </div>
            {isGuardianOrOwner && (
              <div className="mt-3 flex justify-end gap-2">
                <SpatialButton variant="ghost" size="sm" onClick={() => onResolveProposal(pr.id, 'rejected')}>
                  Odrzuć
                </SpatialButton>
                <SpatialButton variant="primary" size="sm" onClick={() => onResolveProposal(pr.id, 'approved')}>
                  Zatwierdź
                </SpatialButton>
              </div>
            )}
          </div>
        ))
      )}

      {history.length > 0 && (
        <div className="space-y-2 pt-2">
          <h4 className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-55">
            Historia ({history.length})
          </h4>
          {history.map((pr) => (
            <div key={pr.id} className={cn('flex items-center justify-between rounded-xl border px-3 py-2 text-xs', cardCls)}>
              <span className="truncate pr-2">{pr.summary}</span>
              <span className="shrink-0 rounded-full bg-current/8 px-2 py-0.5 text-[10px] font-semibold">
                {pr.status === 'approved' ? 'Przyjęto' : 'Odrzucono'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfileInviteTab({
  person,
  tree,
  activePersonInvite,
  personsCount,
  currentUser,
  isGuardianOrOwner,
  isNight,
  onCreateInvite,
  onDeletePerson,
}: {
  person: Person;
  tree: Tree;
  activePersonInvite: ClaimInvite | null;
  personsCount: number;
  currentUser: UserIdentity;
  isGuardianOrOwner: boolean;
  isNight: boolean;
  onCreateInvite: (personId: string) => Promise<void>;
  onDeletePerson: (personId: string) => Promise<void>;
}) {
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const cardCls = isNight
    ? 'border-white/10 bg-white/5 text-[#F4EFE6]'
    : 'border-[#211B18]/8 bg-[#FAF6EE] text-[#211B18]';

  return (
    <div className="space-y-4">
      <div className={cn('rounded-2xl border p-4 text-xs leading-relaxed', cardCls)}>
        <div className="flex items-center gap-2 font-semibold">
          <Shield className="h-4 w-4 text-[#C9A462]" />
          Opieka i zaproszenie
        </div>
        <p className="mt-1.5 opacity-75">
          {person.claimedByUid
            ? 'Ta osoba ma już własne konto i samodzielnie zarządza profilem.'
            : 'Wyślij osobisty link zaproszenia, aby krewny przejął swoją kartę w drzewie.'}
        </p>
      </div>

      {!person.claimedByUid && (
        <div className="space-y-3">
          <SpatialButton variant="primary" className="w-full" onClick={() => onCreateInvite(person.id)}>
            Wygeneruj link dla {person.firstName}
          </SpatialButton>
          {activePersonInvite && (
            <div className={cn('rounded-2xl border p-3.5', cardCls)}>
              <p className="text-[11px] opacity-65">Kod: {activePersonInvite.code}</p>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={
                    typeof window !== 'undefined'
                      ? `${window.location.origin}/invite/${tree.id}/${activePersonInvite.code}`
                      : `/invite/${tree.id}/${activePersonInvite.code}`
                  }
                  className="flex-1 rounded-xl border border-current/12 bg-transparent px-2.5 py-1.5 text-[11px]"
                />
                <SpatialButton
                  size="sm"
                  onClick={() => {
                    const url = `${window.location.origin}/invite/${tree.id}/${activePersonInvite.code}`;
                    navigator.clipboard?.writeText(url);
                    setCopied(true);
                  }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </SpatialButton>
              </div>
            </div>
          )}
        </div>
      )}

      {isGuardianOrOwner &&
        personsCount > 1 &&
        (!person.claimedByUid || person.claimedByUid === currentUser.uid) && (
          <div className={cn('rounded-2xl border p-4', cardCls)}>
            <p className="text-xs font-semibold">Usuwanie karty</p>
            <p className="mt-1 text-[11px] opacity-65">
              Odłączy powiązane wpisy i zaktualizuje związki w drzewie.
            </p>
            {!confirmDelete ? (
              <SpatialButton variant="ghost" size="sm" className="mt-3" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Usuń osobę
              </SpatialButton>
            ) : (
              <div className="mt-3 flex items-center gap-2">
                <SpatialButton
                  variant="danger"
                  size="sm"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onDeletePerson(person.id);
                      setConfirmDelete(false);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Potwierdź
                </SpatialButton>
                <SpatialButton variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
                  Anuluj
                </SpatialButton>
              </div>
            )}
          </div>
        )}
    </div>
  );
}
