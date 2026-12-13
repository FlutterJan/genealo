'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { getRepository } from '@/services';
import { SpatialCard3D } from '@/components/spatial/SpatialCard3D';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { AuthGate } from '@/components/auth/AuthGateModal';
import type { UserIdentity } from '@/types/domain';

export default function ClaimInvitePage() {
  const params = useParams<{ treeId: string; code: string }>();
  const router = useRouter();
  const [user, setUser] = useState<UserIdentity | null>(null);
  const [checking, setChecking] = useState(true);
  const [status, setStatus] = useState<'idle' | 'claiming' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);

  const repo = getRepository();

  useEffect(() => {
    repo
      .getCurrentUser()
      .then((u) => setUser(u))
      .finally(() => setChecking(false));
  }, [repo]);

  const handleClaim = async () => {
    if (!user) return;
    setStatus('claiming');
    setMessage(null);
    try {
      const res = await repo.claimInvite(params.treeId, params.code, user);
      setStatus('success');
      setMessage(`Przejęto profil w drzewie! Za chwilę przejdziesz do widoku rodziny.`);
      setTimeout(() => {
        router.push(`/?tree=${params.treeId}&focus=${res.personId}`);
      }, 1100);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Nie udało się użyć zaproszenia.');
    }
  };

  if (checking) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <p className="text-sm text-[#57544C]">Sprawdzanie zaproszenia...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthGate
        mode={repo.mode}
        onAuthenticated={(u) => setUser(u)}
        onSelectSandboxPersona={async (uid) => {
          if (repo.switchSandboxPersona) {
            const p = await repo.switchSandboxPersona(uid);
            setUser(p);
          }
        }}
      />
    );
  }

  return (
    <main className="spatial-perspective flex min-h-dvh items-center justify-center p-4 sm:p-8">
      <SpatialCard3D elevated className="w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A867B]">
          <Sparkles className="h-4 w-4" />
          Zaproszenie do drzewa
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-[#1F1E1B]">
          Przejmij swoje miejsce w rodzinie
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#57544C]">
          Kod zaproszenia: <strong className="font-semibold text-[#1F1E1B]">{params.code}</strong>
          <br />
          Zalogowano jako: <span className="text-[#1F1E1B]">{user.displayName}</span>
        </p>

        {message && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/80 p-3.5 text-xs text-[#1F1E1B]">
            {status === 'success' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>{message}</span>
          </div>
        )}

        <div className="mt-6 flex gap-2.5">
          <SpatialButton
            variant="primary"
            className="flex-1"
            disabled={status === 'claiming' || status === 'success'}
            onClick={handleClaim}
          >
            {status === 'claiming' ? 'Łączenie z profilem...' : 'Dołącz i przejmij profil'}
          </SpatialButton>
          <SpatialButton variant="ghost" onClick={() => router.push('/')}>
            Wróć
          </SpatialButton>
        </div>
      </SpatialCard3D>
    </main>
  );
}
