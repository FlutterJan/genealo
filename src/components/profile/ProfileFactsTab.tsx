'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  Edit3,
  Heart,
  Mail,
  MapPin,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { SpatialPill } from '@/components/spatial/SpatialPill';
import { VisibilitySelector } from '@/components/profile/VisibilitySelector';
import { VisibilityBadge } from '@/components/profile/ProfileShared';
import { cn } from '@/lib/utils';
import type { SaveEntryInput, UpdateUnionInput } from '@/services/repository';
import type {
  EntryCategory,
  Person,
  PersonEntry,
  TreeMember,
  Union,
  UnionType,
  UserIdentity,
  Visibility,
} from '@/types/domain';

const FACT_CATEGORY_META: Array<{
  id: EntryCategory;
  label: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'phone', label: 'Telefon', placeholder: '+48 600 123 456', icon: Phone },
  { id: 'address', label: 'Adres', placeholder: 'ul. Słoneczna 12, Kraków', icon: MapPin },
  { id: 'email', label: 'E-mail', placeholder: 'imie@rodzina.pl', icon: Mail },
  { id: 'birth_date', label: 'Data urodzin', placeholder: '19 maja 1984', icon: Calendar },
  { id: 'anniversary', label: 'Rocznica', placeholder: '14 sierpnia — rocznica ślubu', icon: Calendar },
  { id: 'bio', label: 'Biografia', placeholder: 'Krótka historia życia...', icon: BookOpen },
  { id: 'note', label: 'Notatka', placeholder: 'Ważna informacja lub wskazówka', icon: Edit3 },
];

interface ProfileFactsTabProps {
  person: Person;
  entries: PersonEntry[];
  unions: Union[];
  personById: Map<string, Person>;
  members: TreeMember[];
  currentUser: UserIdentity;
  defaultCloseUids: string[];
  isGuardianOrOwner: boolean;
  isNight: boolean;
  onAddEntry: (input: SaveEntryInput) => Promise<void>;
  onUpdateEntry: (
    entryId: string,
    patch: Partial<Pick<PersonEntry, 'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'>>,
    summary?: string
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onUpdateUnion: (input: UpdateUnionInput) => Promise<void>;
}

export function ProfileFactsTab({
  person,
  entries,
  unions,
  personById,
  members,
  currentUser,
  defaultCloseUids,
  isGuardianOrOwner,
  isNight,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onUpdateUnion,
}: ProfileFactsTabProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [category, setCategory] = useState<EntryCategory>('phone');
  const [label, setLabel] = useState('Telefon');
  const [content, setContent] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('close');
  const [allowedUids, setAllowedUids] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editVis, setEditVis] = useState<Visibility>('tree');
  const [editAllowed, setEditAllowed] = useState<string[]>([]);

  const [editingUnionId, setEditingUnionId] = useState<string | null>(null);
  const [editUnionType, setEditUnionType] = useState<UnionType>('marriage');
  const [editUnionStart, setEditUnionStart] = useState('');
  const [editUnionEnd, setEditUnionEnd] = useState('');

  const cardCls = isNight
    ? 'border-white/10 bg-white/5 text-[#F4EFE6]'
    : 'border-[#211B18]/8 bg-[#FAF6EE] text-[#211B18]';
  const inputCls = isNight
    ? 'border-white/12 bg-[#141820] text-[#F4EFE6] placeholder:text-[#9A9184]'
    : 'border-[#211B18]/12 bg-[#F4EFE6] text-[#211B18] placeholder:text-[#8A8075]';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setBusy(true);
    try {
      await onAddEntry({
        personId: person.id,
        category,
        label: label.trim() || 'Informacja',
        content: content.trim(),
        eventDate: eventDate || undefined,
        visibility,
        allowedUids:
          visibility === 'close'
            ? allowedUids.length > 0
              ? allowedUids
              : defaultCloseUids
            : [],
      });
      setContent('');
      setEventDate('');
      setShowAddForm(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] opacity-65">
          Widoczność dopasowana do Twojej roli.
        </p>
        <button
          type="button"
          onClick={() => {
            setAllowedUids(defaultCloseUids);
            setShowAddForm((v) => !v);
          }}
          className={cn(
            'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-transform active:scale-95',
            isNight
              ? 'bg-[#E5C17B] text-[#171412]'
              : 'bg-[#2C221E] text-[#F4EFE6]'
          )}
        >
          <Plus className="h-3.5 w-3.5" />
          Dodaj informację
        </button>
      </div>

      <AnimatePresence>
        {showAddForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSave}
            className={cn('space-y-3 overflow-hidden rounded-2xl border p-4', cardCls)}
          >
            <div className="flex flex-wrap gap-1.5">
              {FACT_CATEGORY_META.map((cat) => (
                <SpatialPill
                  key={cat.id}
                  active={category === cat.id}
                  onClick={() => {
                    setCategory(cat.id);
                    setLabel(cat.label);
                  }}
                  className="!min-h-[28px] !px-2.5 !text-[11px]"
                >
                  {cat.label}
                </SpatialPill>
              ))}
            </div>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Etykieta"
              className={cn('w-full rounded-xl border px-3 py-2 text-xs focus:outline-none', inputCls)}
            />
            <textarea
              rows={2}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                FACT_CATEGORY_META.find((c) => c.id === category)?.placeholder
              }
              className={cn('w-full rounded-xl border px-3 py-2 text-xs focus:outline-none', inputCls)}
            />
            {(category === 'birth_date' || category === 'anniversary') && (
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={cn('w-full rounded-xl border px-3 py-2 text-xs focus:outline-none', inputCls)}
              />
            )}
            <VisibilitySelector
              visibility={visibility}
              allowedUids={allowedUids.length > 0 ? allowedUids : defaultCloseUids}
              members={members}
              currentUserUid={currentUser.uid}
              onChange={(v, uids) => {
                setVisibility(v);
                setAllowedUids(uids);
              }}
            />
            <div className="flex justify-end gap-2">
              <SpatialButton variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
                Anuluj
              </SpatialButton>
              <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                Zapisz
              </SpatialButton>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-current/15 p-6 text-center text-xs opacity-60">
          Brak widocznych danych dla tego profilu.
        </div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry) => {
            const canDelete = entry.authorUid === currentUser.uid || isGuardianOrOwner;
            const isEditing = editingEntryId === entry.id;
            return (
              <div key={entry.id} className={cn('rounded-2xl border p-4', cardCls)}>
                {isEditing ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await onUpdateEntry(
                          entry.id,
                          {
                            label: editLabel.trim() || entry.label,
                            content: editContent.trim() || entry.content,
                            eventDate: editDate || undefined,
                            visibility: editVis,
                            allowedUids:
                              editVis === 'close'
                                ? editAllowed.length > 0
                                  ? editAllowed
                                  : defaultCloseUids
                                : [],
                          },
                          `Korekta wpisu „${editLabel.trim() || entry.label}”`
                        );
                        setEditingEntryId(null);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="space-y-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      className={cn('w-full rounded-xl border px-3 py-1.5 text-xs', inputCls)}
                    />
                    <textarea
                      rows={2}
                      required
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className={cn('w-full rounded-xl border px-3 py-1.5 text-xs', inputCls)}
                    />
                    {(entry.category === 'birth_date' || entry.category === 'anniversary') && (
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className={cn('w-full rounded-xl border px-3 py-1.5 text-xs', inputCls)}
                      />
                    )}
                    <VisibilitySelector
                      visibility={editVis}
                      allowedUids={editAllowed.length > 0 ? editAllowed : defaultCloseUids}
                      members={members}
                      currentUserUid={currentUser.uid}
                      onChange={(v, uids) => {
                        setEditVis(v);
                        setEditAllowed(uids);
                      }}
                    />
                    <div className="flex justify-end gap-2">
                      <SpatialButton variant="ghost" size="sm" onClick={() => setEditingEntryId(null)}>
                        Anuluj
                      </SpatialButton>
                      <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                        {canDelete ? 'Zapisz' : 'Zaproponuj'}
                      </SpatialButton>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-55">
                          {entry.label}
                        </span>
                        {entry.category === 'phone' ? (
                          <a
                            href={`tel:${entry.content}`}
                            className="mt-0.5 block text-[15px] font-semibold underline decoration-[#C9A462]/60 underline-offset-4"
                          >
                            {entry.content}
                          </a>
                        ) : (
                          <p className="mt-0.5 whitespace-pre-wrap text-[14px] leading-relaxed font-medium">
                            {entry.content}
                          </p>
                        )}
                      </div>
                      <VisibilityBadge v={entry.visibility} isNight={isNight} />
                    </div>
                    <div className="mt-3 flex items-center justify-between text-[11px] opacity-55">
                      <span>{entry.authorName}</span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEntryId(entry.id);
                            setEditLabel(entry.label);
                            setEditContent(entry.content);
                            setEditDate(entry.eventDate ?? '');
                            setEditVis(entry.visibility);
                            setEditAllowed(entry.allowedUids);
                          }}
                          className="cursor-pointer hover:opacity-100"
                          title="Edytuj"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(entry.id)}
                            className="cursor-pointer hover:opacity-100"
                            title="Usuń"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {unions.length > 0 && (
        <div className="pt-2">
          <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] opacity-55">
            <Heart className="h-3 w-3 text-[#C9A462]" /> Związki
          </h3>
          <div className="space-y-2">
            {unions.map((u) => {
              const partner = u.partnerIds
                .filter((pid) => pid !== person.id)
                .map((pid) => personById.get(pid))
                .find(Boolean);
              const isEditing = editingUnionId === u.id;
              return (
                <div key={u.id} className={cn('rounded-2xl border p-3.5 text-xs', cardCls)}>
                  {isEditing ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setBusy(true);
                        try {
                          await onUpdateUnion({
                            unionId: u.id,
                            type: editUnionType,
                            startYear: editUnionStart ? Number(editUnionStart) : undefined,
                            endYear:
                              editUnionType === 'divorced' && editUnionEnd
                                ? Number(editUnionEnd)
                                : undefined,
                          });
                          setEditingUnionId(null);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="space-y-2"
                    >
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            ['marriage', 'Małżeństwo'],
                            ['partnership', 'Partnerstwo'],
                            ['divorced', 'Rozwód'],
                            ['single_parent', 'Samodzielny rodzic'],
                          ] as const
                        ).map(([ut, lbl]) => (
                          <SpatialPill
                            key={ut}
                            active={editUnionType === ut}
                            onClick={() => setEditUnionType(ut)}
                            className="!min-h-[26px] !px-2 !text-[10px]"
                          >
                            {lbl}
                          </SpatialPill>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          placeholder="Rok od"
                          value={editUnionStart}
                          onChange={(e) => setEditUnionStart(e.target.value)}
                          className={cn('w-20 rounded-xl border px-2 py-1 text-xs', inputCls)}
                        />
                        {editUnionType === 'divorced' && (
                          <input
                            type="number"
                            placeholder="Rok do"
                            value={editUnionEnd}
                            onChange={(e) => setEditUnionEnd(e.target.value)}
                            className={cn('w-20 rounded-xl border px-2 py-1 text-xs', inputCls)}
                          />
                        )}
                        <div className="ml-auto flex gap-1">
                          <SpatialButton variant="ghost" size="sm" onClick={() => setEditingUnionId(null)}>
                            Anuluj
                          </SpatialButton>
                          <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                            Zapisz
                          </SpatialButton>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-serif text-[16px] font-semibold">
                          {partner ? `${partner.firstName} ${partner.lastName}` : 'Samodzielny rodzic'}
                        </span>
                        <span className="ml-2 text-[11px] opacity-60">
                          {u.type === 'divorced'
                            ? 'Rozwód'
                            : u.type === 'partnership'
                              ? 'Partnerstwo'
                              : u.type === 'single_parent'
                                ? 'Rodzicielstwo'
                                : 'Małżeństwo'}
                          {u.startYear ? ` · ${u.startYear}${u.endYear ? `–${u.endYear}` : ''}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingUnionId(u.id);
                          setEditUnionType(u.type);
                          setEditUnionStart(u.startYear ? String(u.startYear) : '');
                          setEditUnionEnd(u.endYear ? String(u.endYear) : '');
                        }}
                        className="cursor-pointer opacity-60 hover:opacity-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
