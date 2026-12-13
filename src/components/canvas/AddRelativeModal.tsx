'use client';

import React, { useMemo, useState } from 'react';
import { SpatialModal } from '@/components/spatial/SpatialModal';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { SpatialPill } from '@/components/spatial/SpatialPill';
import type { AddRelativeInput } from '@/services/repository';
import type { Gender, PedigreeType, Person, Union, UnionType } from '@/types/domain';

interface AddRelativeModalProps {
  open: boolean;
  anchorPerson: Person | null;
  unions: Union[];
  persons: Person[];
  onClose: () => void;
  onAdd: (input: AddRelativeInput) => Promise<void>;
}

const RELATION_LABELS: Array<{ id: AddRelativeInput['relation']; label: string; hint: string }> = [
  { id: 'parent', label: 'Rodzic', hint: 'Mama lub tata' },
  { id: 'partner', label: 'Partner / Małżonek', hint: 'Obecny lub były związek' },
  { id: 'child', label: 'Dziecko', hint: 'Syn lub córka' },
  { id: 'sibling', label: 'Rodzeństwo', hint: 'Brat lub siostra' },
];

export function AddRelativeModal({
  open,
  anchorPerson,
  unions,
  persons,
  onClose,
  onAdd,
}: AddRelativeModalProps) {
  const [relation, setRelation] = useState<AddRelativeInput['relation']>('child');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [maidenName, setMaidenName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [isLiving, setIsLiving] = useState(true);
  const [gender, setGender] = useState<Gender>('F');
  const [unionType, setUnionType] = useState<UnionType>('marriage');
  const [pedigree, setPedigree] = useState<PedigreeType>('biological');
  const [targetUnionId, setTargetUnionId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const anchorUnions = useMemo(() => {
    if (!anchorPerson) return [];
    return unions.filter((u) => u.partnerIds.includes(anchorPerson.id));
  }, [anchorPerson, unions]);

  const personById = useMemo(
    () => new Map(persons.map((p) => [p.id, p])),
    [persons]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anchorPerson) return;
    if (!firstName.trim() || !lastName.trim()) {
      setError('Podaj imię i nazwisko.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onAdd({
        anchorPersonId: anchorPerson.id,
        relation,
        targetUnionId: targetUnionId || undefined,
        unionType,
        pedigree,
        person: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          maidenName: maidenName.trim() || undefined,
          birthYear: birthYear ? Number(birthYear) : undefined,
          deathYear: !isLiving && deathYear ? Number(deathYear) : undefined,
          isLiving,
          gender,
        },
      });
      setFirstName('');
      setMaidenName('');
      setBirthYear('');
      setDeathYear('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się dodać osoby.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SpatialModal
      open={open && Boolean(anchorPerson)}
      onClose={onClose}
      title={anchorPerson ? `Dodaj krewnego dla: ${anchorPerson.firstName} ${anchorPerson.lastName}` : 'Dodaj krewnego'}
      subtitle="Nowa karta pojawi się płynnie na płótnie drzewa."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {RELATION_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setRelation(item.id);
                if (anchorPerson && !lastName) {
                  setLastName(anchorPerson.lastName);
                }
              }}
              className={`cursor-pointer rounded-2xl border p-3 text-left transition-all ${
                relation === item.id
                  ? 'border-[#1F1E1B] bg-[#1F1E1B] text-[#F7F3E6]'
                  : 'border-[#1F1E1B]/12 bg-[#FAF6EA] text-[#1F1E1B] hover:border-[#1F1E1B]/30'
              }`}
            >
              <span className="block text-xs font-semibold">{item.label}</span>
              <span className="mt-0.5 block text-[11px] opacity-75">{item.hint}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57544C]">Imię</label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="np. Klara"
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3.5 py-2.5 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57544C]">Nazwisko</label>
            <input
              type="text"
              required
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder={anchorPerson?.lastName || 'Kowalski'}
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3.5 py-2.5 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57544C]">
              Nazwisko panieńskie (opcj.)
            </label>
            <input
              type="text"
              value={maidenName}
              onChange={(e) => setMaidenName(e.target.value)}
              placeholder="opcjonalnie"
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3.5 py-2.5 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57544C]">Płeć</label>
            <div className="flex gap-1.5 pt-1">
              {(
                [
                  ['F', 'K'],
                  ['M', 'M'],
                  ['X', 'Inna'],
                ] as const
              ).map(([code, lbl]) => (
                <SpatialPill key={code} active={gender === code} onClick={() => setGender(code)}>
                  {lbl}
                </SpatialPill>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#57544C]">Rok ur.</label>
            <input
              type="number"
              min={1400}
              max={2026}
              value={birthYear}
              onChange={(e) => setBirthYear(e.target.value)}
              placeholder="1980"
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
            />
          </div>
          <div className="flex flex-col justify-end">
            <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2.5 text-xs font-medium text-[#1F1E1B]">
              <input
                type="checkbox"
                checked={isLiving}
                onChange={(e) => setIsLiving(e.target.checked)}
                className="accent-[#1F1E1B]"
              />
              Osoba żyjąca
            </label>
          </div>
          {!isLiving && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#57544C]">Rok śm.</label>
              <input
                type="number"
                min={1400}
                max={2026}
                value={deathYear}
                onChange={(e) => setDeathYear(e.target.value)}
                placeholder="2020"
                className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-sm text-[#1F1E1B] focus:border-[#1F1E1B]/40 focus:outline-none"
              />
            </div>
          )}
        </div>

        {relation === 'partner' && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
              Typ związku
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['marriage', 'Małżeństwo'],
                  ['partnership', 'Partnerstwo'],
                  ['divorced', 'Rozwód / były związek'],
                ] as const
              ).map(([t, label]) => (
                <SpatialPill
                  key={t}
                  active={unionType === t}
                  onClick={() => setUnionType(t)}
                >
                  {label}
                </SpatialPill>
              ))}
            </div>
          </div>
        )}

        {relation === 'child' && anchorUnions.length > 1 && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
              Ze związku z:
            </label>
            <select
              value={targetUnionId || anchorUnions[0]?.id}
              onChange={(e) => setTargetUnionId(e.target.value)}
              className="w-full rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3.5 py-2.5 text-sm text-[#1F1E1B]"
            >
              {anchorUnions.map((u) => {
                const partner = u.partnerIds
                  .filter((id) => id !== anchorPerson?.id)
                  .map((id) => personById.get(id))
                  .filter(Boolean)[0];
                return (
                  <option key={u.id} value={u.id}>
                    {partner ? `${partner.firstName} ${partner.lastName}` : 'Samodzielny rodzic'} (
                    {u.type === 'divorced' ? 'rozwód' : 'związek'})
                  </option>
                );
              })}
            </select>
          </div>
        )}

        {(relation === 'child' || relation === 'sibling') && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#57544C]">
              Rodzaj pokrewieństwa
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['biological', 'Biologiczne'],
                  ['adopted', 'Adopcja'],
                  ['step', 'Przyszywane / przybrane'],
                ] as const
              ).map(([ped, label]) => (
                <SpatialPill
                  key={ped}
                  active={pedigree === ped}
                  onClick={() => setPedigree(ped)}
                >
                  {label}
                </SpatialPill>
              ))}
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl bg-[#1F1E1B]/8 px-3 py-2 text-xs font-medium text-[#1F1E1B]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <SpatialButton variant="ghost" onClick={onClose}>
            Anuluj
          </SpatialButton>
          <SpatialButton type="submit" variant="primary" disabled={saving}>
            {saving ? 'Zapisywanie...' : 'Dodaj do drzewa'}
          </SpatialButton>
        </div>
      </form>
    </SpatialModal>
  );
}
