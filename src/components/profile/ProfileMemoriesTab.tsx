'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { VisibilitySelector } from '@/components/profile/VisibilitySelector';
import { VisibilityBadge } from '@/components/profile/ProfileShared';
import { cn } from '@/lib/utils';
import type { SaveEntryInput } from '@/services/repository';
import type {
  Person,
  PersonEntry,
  TreeMember,
  UserIdentity,
  Visibility,
} from '@/types/domain';

interface ProfileMemoriesTabProps {
  person: Person;
  entries: PersonEntry[];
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
}

export function ProfileMemoriesTab({
  person,
  entries,
  members,
  currentUser,
  defaultCloseUids,
  isGuardianOrOwner,
  isNight,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
}: ProfileMemoriesTabProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('tree');
  const [allowedUids, setAllowedUids] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editVis, setEditVis] = useState<Visibility>('tree');
  const [editAllowed, setEditAllowed] = useState<string[]>([]);

  const cardCls = isNight
    ? 'border-white/10 bg-white/5 text-[#F4EFE6]'
    : 'border-[#211B18]/8 bg-[#FAF6EE] text-[#211B18]';
  const inputCls = isNight
    ? 'border-white/12 bg-[#141820] text-[#F4EFE6]'
    : 'border-[#211B18]/12 bg-[#F4EFE6] text-[#211B18]';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] opacity-65">Anegdoty, listy i historie rodu.</p>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className={cn(
            'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-transform active:scale-95',
            isNight
              ? 'bg-[#E5C17B] text-[#171412]'
              : 'bg-[#2C221E] text-[#F4EFE6]'
          )}
        >
          <Plus className="h-3.5 w-3.5" />
          Dodaj wspomnienie
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!content.trim()) return;
              setBusy(true);
              try {
                await onAddEntry({
                  personId: person.id,
                  category: 'memory',
                  label: title.trim() || 'Wspomnienie rodzinne',
                  content: content.trim(),
                  visibility,
                  allowedUids:
                    visibility === 'close'
                      ? allowedUids.length > 0
                        ? allowedUids
                        : defaultCloseUids
                      : [],
                });
                setTitle('');
                setContent('');
                setShowForm(false);
              } finally {
                setBusy(false);
              }
            }}
            className={cn('space-y-3 overflow-hidden rounded-2xl border p-4', cardCls)}
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tytuł wspomnienia"
              className={cn('w-full rounded-xl border px-3 py-2 text-xs focus:outline-none', inputCls)}
            />
            <textarea
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`Zapisz historię o: ${person.firstName}...`}
              className={cn('w-full rounded-xl border px-3 py-2 text-xs focus:outline-none', inputCls)}
            />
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
              <SpatialButton variant="ghost" size="sm" onClick={() => setShowForm(false)}>
                Anuluj
              </SpatialButton>
              <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                Opublikuj
              </SpatialButton>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-current/15 p-6 text-center text-xs opacity-60">
          Jeszcze nikt nie zapisał wspomnienia.
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((mem) => {
            const canModify = mem.authorUid === currentUser.uid || isGuardianOrOwner;
            const isEditing = editingId === mem.id;
            return (
              <article key={mem.id} className={cn('rounded-2xl border p-4', cardCls)}>
                {isEditing ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await onUpdateEntry(mem.id, {
                          label: editTitle.trim() || mem.label,
                          content: editContent.trim() || mem.content,
                          visibility: editVis,
                          allowedUids:
                            editVis === 'close'
                              ? editAllowed.length > 0
                                ? editAllowed
                                : defaultCloseUids
                              : [],
                        });
                        setEditingId(null);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="space-y-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className={cn('w-full rounded-xl border px-3 py-1.5 text-xs', inputCls)}
                    />
                    <textarea
                      rows={3}
                      required
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className={cn('w-full rounded-xl border px-3 py-1.5 text-xs', inputCls)}
                    />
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
                      <SpatialButton variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                        Anuluj
                      </SpatialButton>
                      <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                        Zapisz
                      </SpatialButton>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-[19px] font-semibold leading-snug">
                        {mem.label}
                      </h3>
                      <VisibilityBadge v={mem.visibility} isNight={isNight} />
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed opacity-80">
                      {mem.content}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-[11px] opacity-55">
                      <span>{mem.authorName}</span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(mem.id);
                            setEditTitle(mem.label);
                            setEditContent(mem.content);
                            setEditVis(mem.visibility);
                            setEditAllowed(mem.allowedUids);
                          }}
                          className="cursor-pointer hover:opacity-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {canModify && (
                          <button
                            type="button"
                            onClick={() => onDeleteEntry(mem.id)}
                            className="cursor-pointer hover:opacity-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
