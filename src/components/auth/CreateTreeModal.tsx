'use client';

import React, { useState } from 'react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { SpatialPill } from '@/components/spatial/SpatialPill';
import type { CreateTreeInput } from '@/services/repository';
import type { PlanTier } from '@/types/domain';

interface CreateTreeModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: CreateTreeInput) => Promise<void>;
  defaultName?: string;
}

export function CreateTreeModal({
  open,
  onClose,
  onCreate,
  defaultName = '',
}: CreateTreeModalProps) {
  const [treeName, setTreeName] = useState('');
  const [firstName, setFirstName] = useState(defaultName.split(' ')[0] || '');
  const [lastName, setLastName] = useState(defaultName.split(' ')[1] || '');
  const [birthYear, setBirthYear] = useState('');
  const [gender, setGender] = useState<'F' | 'M' | 'X'>('M');
  const [planTier, setPlanTier] = useState<PlanTier>('free');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!treeName.trim() || !firstName.trim() || !lastName.trim()) {
      setError('Uzupełnij nazwę drzewa oraz swoje imię i nazwisko.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onCreate({
        name: treeName.trim(),
        planTier,
        founderFirstName: firstName.trim(),
        founderLastName: lastName.trim(),
        founderBirthYear: birthYear ? Number(birthYear) : undefined,
        founderGender: gender,
      });
      setTreeName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się utworzyć drzewa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SpatialModal
      open={open}
      onClose={onClose}
      title="Nowe drzewo rodzinne"
      subtitle="Zacznij od własnej karty i rozbuduj gałęzie w dowolną stronę."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
            Nazwa rodu / drzewa
          </label>
          <input
            type="text"
            required
            value={treeName}
            onChange={(e) => setTreeName(e.target.value)}
            placeholder="np. Rodzina Kamińskich"
            className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-4 py-2.5 text-sm text-[#1F1E1B] placeholder:text-[#8A867B] focus:border-[#1F1E1B]/40 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
              Twoje imię
            </label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Jan"
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-4 py-2.5 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
              Nazwisko
            </label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Kamiński"
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-4 py-2.5 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
              Rok urodzenia (opcjonalnie)
            </label>
            <input
              type="number"
              min={1850}
              max={2026}
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value)}
              placeholder="1994"
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-4 py-2.5 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
              Płeć (dla nazw relacji)
            </label>
            <div className="flex gap-1.5 pt-1">
              {(
                [
                  ['F', 'Kobieta'],
                  ['M', 'Mężczyzna'],
                  ['X', 'Inna'],
                ] as const
              ).map(([code, label]) => (
                <SpatialPill
                  key={code}
                  active={gender === code}
                  onClick={() => setGender(code)}
                >
                  {label}
                </SpatialPill>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
            Plan mediów wideo
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPlanTier('free')}
              className={`cursor-pointer rounded-2xl border p-3 text-left transition-all ${
                planTier === 'free'
                  ? 'border-[#1F1E1B] bg-[#1F1E1B] text-[#F7F3E6]'
                  : 'border-[#1F1E1B]/12 bg-[#FAF6EA] text-[#1F1E1B]'
              }`}
            >
              <span className="block text-xs font-semibold">Free</span>
              <span className="mt-0.5 block text-[11px] opacity-80">
                Zdjęcia WebP + wideo do 45 s (25 MB)
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPlanTier('plus')}
              className={`cursor-pointer rounded-2xl border p-3 text-left transition-all ${
                planTier === 'plus'
                  ? 'border-[#1F1E1B] bg-[#1F1E1B] text-[#F7F3E6]'
                  : 'border-[#1F1E1B]/12 bg-[#FAF6EA] text-[#1F1E1B]'
              }`}
            >
              <span className="block text-xs font-semibold">Plus (Rozszerzony)</span>
              <span className="mt-0.5 block text-[11px] opacity-80">
                Dłuższe wideo do 3 min (150 MB)
              </span>
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-[#1F1E1B]/8 px-3 py-2 text-xs text-[#1F1E1B]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <SpatialButton variant="ghost" onClick={onClose}>
            Anuluj
          </SpatialButton>
          <SpatialButton type="submit" variant="primary" disabled={saving}>
            {saving ? 'Tworzenie...' : 'Utwórz drzewo'}
          </SpatialButton>
        </div>
      </form>
    </SpatialModal>
  );
}
