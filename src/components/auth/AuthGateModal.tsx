'use client';

import React, { useState } from 'react';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { getFirebaseBundle } from '@/lib/firebase/client';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { SpatialCard3D } from '@/components/spatial/SpatialCard3D';
import { SANDBOX_PERSONAS } from '@/services/local-sandbox-repository';
import type { UserIdentity } from '@/types/domain';

interface AuthGateProps {
  mode: 'firebase' | 'emulator' | 'sandbox';
  onAuthenticated: (user: UserIdentity) => void;
  onSelectSandboxPersona?: (uid: string) => void;
}

export function AuthGate({
  mode,
  onAuthenticated,
  onSelectSandboxPersona,
}: AuthGateProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const { auth } = getFirebaseBundle();
      if (!auth) throw new Error('Firebase Auth nie jest aktywne.');
      const res = await signInWithPopup(auth, new GoogleAuthProvider());
      onAuthenticated({
        uid: res.user.uid,
        displayName: res.user.displayName || res.user.email || 'Członek rodziny',
        email: res.user.email || '',
        avatarUrl: res.user.photoURL || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd logowania Google.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { auth } = getFirebaseBundle();
      if (!auth) throw new Error('Firebase Auth nie jest aktywne.');
      if (isRegister) {
        const res = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName.trim()) {
          await updateProfile(res.user, { displayName: displayName.trim() });
        }
        onAuthenticated({
          uid: res.user.uid,
          displayName: displayName.trim() || email.split('@')[0],
          email,
        });
      } else {
        const res = await signInWithEmailAndPassword(auth, email, password);
        onAuthenticated({
          uid: res.user.uid,
          displayName: res.user.displayName || email.split('@')[0],
          email: res.user.email || email,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się zalogować.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="spatial-perspective flex min-h-dvh items-center justify-center p-4 sm:p-8">
      <SpatialCard3D elevated className="w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A867B]">
            genealo
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#1F1E1B]/10 bg-[#EFE9D6]/80 px-2.5 py-1 text-[11px] font-medium text-[#57544C]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {mode === 'sandbox' ? 'Tryb Sandbox' : mode === 'emulator' ? 'Emulator' : 'Firebase'}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-semibold tracking-[-0.025em] text-[#1F1E1B]">
          Przestrzenna historia Twojej rodziny
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#57544C]">
          Bezpieczny dostęp wyłącznie dla zaproszonych członków rodziny. Zaloguj się, aby odkrywać i uzupełniać drzewo.
        </p>

        {mode === 'sandbox' ? (
          <div className="mt-6 space-y-3">
            <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/60 p-3.5 text-xs leading-relaxed text-[#57544C]">
              <strong className="font-semibold text-[#1F1E1B]">Tryb lokalny aktywny:</strong> wybierz osobę z rodu Kowalskich, aby przetestować drzewo 3D, poziomy prywatności i akceptację zmian bez konfiguracji chmury.
            </div>
            {SANDBOX_PERSONAS.map((persona) => (
              <SpatialButton
                key={persona.uid}
                variant="glass"
                className="w-full justify-between px-4 py-3 text-left"
                onClick={() => onSelectSandboxPersona?.(persona.uid)}
              >
                <span className="flex items-center gap-2.5">
                  <UserCheck className="h-4 w-4 text-[#57544C]" />
                  <span>
                    <span className="block text-sm font-semibold text-[#1F1E1B]">
                      {persona.displayName}
                    </span>
                    <span className="block text-[11px] text-[#8A867B]">{persona.email}</span>
                  </span>
                </span>
                <Sparkles className="h-4 w-4 text-[#8A867B]" />
              </SpatialButton>
            ))}
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <SpatialButton
              variant="primary"
              size="lg"
              className="w-full"
              disabled={loading}
              onClick={handleGoogle}
            >
              Kontynuuj przez Google (1 kliknięcie)
            </SpatialButton>

            <div className="flex items-center gap-3 text-xs text-[#8A867B]">
              <div className="h-px flex-1 bg-[#1F1E1B]/10" />
              lub e-mail
              <div className="h-px flex-1 bg-[#1F1E1B]/10" />
            </div>

            <form onSubmit={handleEmailSubmit} className="space-y-3">
              {isRegister && (
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Imię i nazwisko"
                  className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-4 py-3 text-sm text-[#1F1E1B] placeholder:text-[#8A867B] focus:border-[#1F1E1B]/40 focus:outline-none"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Adres e-mail"
                className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-4 py-3 text-sm text-[#1F1E1B] placeholder:text-[#8A867B] focus:border-[#1F1E1B]/40 focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Hasło (min. 6 znaków)"
                className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-4 py-3 text-sm text-[#1F1E1B] placeholder:text-[#8A867B] focus:border-[#1F1E1B]/40 focus:outline-none"
              />
              {error && (
                <p className="rounded-xl bg-[#1F1E1B]/6 px-3 py-2 text-xs font-medium text-[#1F1E1B]">
                  {error}
                </p>
              )}
              <SpatialButton type="submit" variant="glass" className="w-full" disabled={loading}>
                {isRegister ? 'Załóż konto rodzinne' : 'Zaloguj się'}
              </SpatialButton>
            </form>

            <button
              type="button"
              onClick={() => setIsRegister((v) => !v)}
              className="w-full cursor-pointer text-center text-xs font-medium text-[#57544C] underline-offset-4 hover:text-[#1F1E1B] hover:underline"
            >
              {isRegister ? 'Masz już konto? Zaloguj się' : 'Pierwszy raz tutaj? Załóż konto'}
            </button>
          </div>
        )}
      </SpatialCard3D>
    </div>
  );
}
