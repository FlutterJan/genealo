'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Edit3, UserPlus, X } from 'lucide-react';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { ProfileFactsTab } from '@/components/profile/ProfileFactsTab';
import { ProfileMemoriesTab } from '@/components/profile/ProfileMemoriesTab';
import { ProfileMediaTab } from '@/components/profile/ProfileMediaTab';
import {
  ProfileInviteTab,
  ProfileVersionsTab,
} from '@/components/profile/ProfileGovernanceTabs';
import { computeFirstDegreeAllowedUids } from '@/lib/graph/engine';
import { cn } from '@/lib/utils';
import type {
  SaveEntryInput,
  SaveMediaInput,
  UpdatePersonInput,
  UpdateUnionInput,
} from '@/services/repository';
import type {
  ChangeProposal,
  ClaimInvite,
  MediaItem,
  Person,
  PersonEntry,
  Tree,
  TreeMember,
  Union,
  UnionChild,
  UserIdentity,
} from '@/types/domain';

type ProfileTab = 'facts' | 'memories' | 'media' | 'versions' | 'invite';

interface PersonSpatialSheetProps {
  person: Person | null;
  tree: Tree;
  members: TreeMember[];
  invites: ClaimInvite[];
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  entries: PersonEntry[];
  media: MediaItem[];
  proposals: ChangeProposal[];
  currentUser: UserIdentity;
  kinshipLabel?: string;
  isNight?: boolean;
  onClose: () => void;
  onOpenAddRelative: (personId: string) => void;
  onUpdatePerson: (input: UpdatePersonInput) => Promise<void>;
  onDeletePerson: (personId: string) => Promise<void>;
  onUpdateUnion: (input: UpdateUnionInput) => Promise<void>;
  onAddEntry: (input: SaveEntryInput) => Promise<void>;
  onUpdateEntry: (
    entryId: string,
    patch: Partial<Pick<PersonEntry, 'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'>>,
    summary?: string
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onUploadMedia: (input: SaveMediaInput) => Promise<void>;
  onDeleteMedia: (mediaId: string) => Promise<void>;
  onResolveProposal: (proposalId: string, decision: 'approved' | 'rejected') => Promise<void>;
  onCreateInvite: (personId: string) => Promise<ClaimInvite>;
}

/**
 * Editorial, non-blocking profile side sheet (`440px` desktop, `78dvh` mobile).
 * ZERO blocking backdrop on the 3D scene so clicking another 3D card smoothly
 * flies the camera from person A to B and updates this panel in place!
 */
export function PersonSpatialSheet({
  person,
  tree,
  members,
  invites,
  persons,
  unions,
  unionChildren,
  entries,
  media,
  proposals,
  currentUser,
  kinshipLabel,
  isNight = false,
  onClose,
  onOpenAddRelative,
  onUpdatePerson,
  onDeletePerson,
  onUpdateUnion,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onUploadMedia,
  onDeleteMedia,
  onResolveProposal,
  onCreateInvite,
}: PersonSpatialSheetProps) {
  const prefersReducedMotion = useReducedMotion();
  const [tab, setTab] = useState<ProfileTab>('facts');
  const [editingSkeleton, setEditingSkeleton] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [maidenName, setMaidenName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [isLiving, setIsLiving] = useState(true);
  const [busy, setBusy] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<ClaimInvite | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<MediaItem | null>(null);

  const defaultCloseUids = useMemo(
    () =>
      person
        ? computeFirstDegreeAllowedUids({ persons, unions, unionChildren }, person.id)
        : [],
    [person, persons, unions, unionChildren]
  );

  const personEntries = useMemo(
    () => (person ? entries.filter((e) => e.personId === person.id) : []),
    [entries, person]
  );
  const practicalEntries = useMemo(
    () => personEntries.filter((e) => e.category !== 'memory'),
    [personEntries]
  );
  const memoryEntries = useMemo(
    () => personEntries.filter((e) => e.category === 'memory'),
    [personEntries]
  );
  const personMedia = useMemo(
    () => (person ? media.filter((m) => m.personId === person.id) : []),
    [media, person]
  );
  const personProposals = useMemo(
    () => (person ? proposals.filter((pr) => pr.personId === person.id) : []),
    [proposals, person]
  );
  const pendingCount = useMemo(
    () => personProposals.filter((p) => p.status === 'pending').length,
    [personProposals]
  );
  const personUnions = useMemo(
    () => (person ? unions.filter((u) => u.partnerIds.includes(person.id)) : []),
    [unions, person]
  );
  const personById = useMemo(
    () => new Map(persons.map((p) => [p.id, p])),
    [persons]
  );

  const isGuardianOrOwner = Boolean(
    person && (person.guardianUid === currentUser.uid || tree.ownerUid === currentUser.uid)
  );

  const activePersonInvite = useMemo(() => {
    if (createdInvite && person && createdInvite.targetPersonId === person.id) {
      return createdInvite;
    }
    return person
      ? invites.find((i) => i.targetPersonId === person.id && !i.claimedByUid) ?? null
      : null;
  }, [createdInvite, invites, person]);

  const inputCls = isNight
    ? 'border-white/12 bg-[#141820] text-[#F4EFE6]'
    : 'border-[#211B18]/12 bg-[#F4EFE6] text-[#211B18]';

  return (
    <AnimatePresence>
      {person && (
        <>
          <motion.aside
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: 40, scale: 0.98 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, x: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: 36, scale: 0.98 }
            }
            transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
            className={cn(
              'pointer-events-auto fixed right-0 bottom-0 left-0 z-30 flex max-h-[76dvh] flex-col rounded-t-[28px] md:top-[76px] md:right-4 md:bottom-4 md:left-auto md:max-h-none md:w-[424px] md:rounded-[28px]',
              isNight
                ? 'spatial-glass-night-elevated text-[#F4EFE6]'
                : 'spatial-glass-elevated text-[#211B18]'
            )}
          >
            {/* Mobile drag handle */}
            <div className="flex justify-center pt-2.5 md:hidden">
              <div className="h-1 w-10 rounded-full bg-current/20" />
            </div>

            {/* Editorial Portrait Header (full un-truncated name width!) */}
            <div
              className={cn(
                'flex flex-col gap-3 border-b px-6 pt-5 pb-4',
                isNight ? 'border-white/10' : 'border-[#211B18]/8'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8E6A2C]">
                  {kinshipLabel || 'CZŁONEK RODU'}
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenAddRelative(person.id)}
                    title="Dodaj bliskiego"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-70 hover:bg-current/8 hover:opacity-100"
                  >
                    <UserPlus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFirstName(person.firstName);
                      setLastName(person.lastName);
                      setMaidenName(person.maidenName ?? '');
                      setBirthYear(person.birthYear ? String(person.birthYear) : '');
                      setDeathYear(person.deathYear ? String(person.deathYear) : '');
                      setIsLiving(person.isLiving);
                      setEditingSkeleton((v) => !v);
                    }}
                    title="Edytuj dane"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-70 hover:bg-current/8 hover:opacity-100"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Zamknij profil"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full opacity-70 hover:bg-current/8 hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#C9A462]/75 bg-[#2C221E] font-serif text-2xl font-semibold text-[#F4EFE6] shadow-md">
                  {person.avatarThumbUrl ? (
                    <img
                      src={person.avatarThumbUrl}
                      alt={`${person.firstName} ${person.lastName}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    `${person.firstName[0] ?? ''}${person.lastName[0] ?? ''}`
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-serif text-[26px] font-semibold leading-[1.1] tracking-[-0.01em] break-words">
                    {person.firstName} {person.lastName}
                  </h2>
                  <p className="mt-1 text-xs opacity-70">
                    {person.maidenName ? (
                      <span className="font-serif text-[13px] italic">
                        z d. {person.maidenName} ·{' '}
                      </span>
                    ) : null}
                    {person.birthYear ? `ur. ${person.birthYear}` : 'Rok nieznany'}
                    {person.deathYear ? ` – ${person.deathYear}` : ''}
                  </p>
                </div>
              </div>
            </div>

            {/* Minimal underline tabs — all 5 fit cleanly without clipping */}
            <div
              className={cn(
                'no-scrollbar flex items-center justify-between gap-1 overflow-x-auto border-b px-4 py-2',
                isNight ? 'border-white/8' : 'border-[#211B18]/7'
              )}
            >
              {(
                [
                  ['facts', 'Dane'],
                  ['memories', `Historie (${memoryEntries.length})`],
                  ['media', `Media (${personMedia.length})`],
                  ['versions', `Wersje (${pendingCount})`],
                  ['invite', 'Zaproś'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cn(
                    'shrink-0 cursor-pointer rounded-full px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-all',
                    tab === id
                      ? isNight
                        ? 'bg-[#E5C17B] font-semibold text-[#171412]'
                        : 'bg-[#2C221E] text-[#F4EFE6]'
                      : 'opacity-60 hover:opacity-100'
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Scrollable Editorial Content */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <AnimatePresence>
                {editingSkeleton && (
                  <motion.form
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        await onUpdatePerson({
                          personId: person.id,
                          patch: {
                            firstName: firstName.trim(),
                            lastName: lastName.trim(),
                            maidenName: maidenName.trim() || undefined,
                            birthYear: birthYear ? Number(birthYear) : undefined,
                            deathYear: !isLiving && deathYear ? Number(deathYear) : undefined,
                            isLiving,
                          },
                          summary: `Edycja karty: ${firstName.trim()} ${lastName.trim()}`,
                        });
                        setEditingSkeleton(false);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className={cn(
                      'mb-4 space-y-2.5 overflow-hidden rounded-2xl border p-4',
                      isNight ? 'border-white/10 bg-white/5' : 'border-[#211B18]/10 bg-[#FAF6EE]'
                    )}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <input type="text" required value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Imię" className={cn('rounded-xl border px-3 py-2 text-xs', inputCls)} />
                      <input type="text" required value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Nazwisko" className={cn('rounded-xl border px-3 py-2 text-xs', inputCls)} />
                      <input type="text" value={maidenName} onChange={(e) => setMaidenName(e.target.value)} placeholder="Nazwisko panieńskie" className={cn('rounded-xl border px-3 py-2 text-xs', inputCls)} />
                      <input type="number" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder="Rok urodzenia" className={cn('rounded-xl border px-3 py-2 text-xs', inputCls)} />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 text-xs">
                        <input type="checkbox" checked={isLiving} onChange={(e) => setIsLiving(e.target.checked)} className="accent-[#C9A462]" />
                        Żyjąca
                      </label>
                      {!isLiving && (
                        <input type="number" value={deathYear} onChange={(e) => setDeathYear(e.target.value)} placeholder="Rok śmierci" className={cn('w-24 rounded-xl border px-2 py-1 text-xs', inputCls)} />
                      )}
                      <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                        {isGuardianOrOwner ? 'Zapisz' : 'Zaproponuj'}
                      </SpatialButton>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${person.id}_${tab}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16 }}
                >
                  {tab === 'facts' && (
                    <ProfileFactsTab
                      person={person}
                      entries={practicalEntries}
                      unions={personUnions}
                      personById={personById}
                      members={members}
                      currentUser={currentUser}
                      defaultCloseUids={defaultCloseUids}
                      isGuardianOrOwner={isGuardianOrOwner}
                      isNight={isNight}
                      onAddEntry={onAddEntry}
                      onUpdateEntry={onUpdateEntry}
                      onDeleteEntry={onDeleteEntry}
                      onUpdateUnion={onUpdateUnion}
                    />
                  )}
                  {tab === 'memories' && (
                    <ProfileMemoriesTab
                      person={person}
                      entries={memoryEntries}
                      members={members}
                      currentUser={currentUser}
                      defaultCloseUids={defaultCloseUids}
                      isGuardianOrOwner={isGuardianOrOwner}
                      isNight={isNight}
                      onAddEntry={onAddEntry}
                      onUpdateEntry={onUpdateEntry}
                      onDeleteEntry={onDeleteEntry}
                    />
                  )}
                  {tab === 'media' && (
                    <ProfileMediaTab
                      person={person}
                      tree={tree}
                      media={personMedia}
                      members={members}
                      currentUser={currentUser}
                      defaultCloseUids={defaultCloseUids}
                      isGuardianOrOwner={isGuardianOrOwner}
                      isNight={isNight}
                      onUploadMedia={onUploadMedia}
                      onDeleteMedia={onDeleteMedia}
                      onOpenLightbox={setLightboxMedia}
                    />
                  )}
                  {tab === 'versions' && (
                    <ProfileVersionsTab
                      proposals={personProposals}
                      isGuardianOrOwner={isGuardianOrOwner}
                      isNight={isNight}
                      onResolveProposal={onResolveProposal}
                    />
                  )}
                  {tab === 'invite' && (
                    <ProfileInviteTab
                      person={person}
                      tree={tree}
                      activePersonInvite={activePersonInvite}
                      personsCount={persons.length}
                      currentUser={currentUser}
                      isGuardianOrOwner={isGuardianOrOwner}
                      isNight={isNight}
                      onCreateInvite={async (pid) => {
                        const inv = await onCreateInvite(pid);
                        setCreatedInvite(inv);
                      }}
                      onDeletePerson={onDeletePerson}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.aside>

          {/* Media Lightbox */}
          {lightboxMedia && (
            <div
              onClick={() => setLightboxMedia(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#14110F]/75 p-4 backdrop-blur-md"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="spatial-glass-elevated max-h-[88dvh] w-full max-w-2xl overflow-hidden rounded-3xl p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="font-serif text-lg font-semibold text-[#211B18]">
                      {lightboxMedia.caption || 'Pamiątka rodzinna'}
                    </p>
                    <p className="text-xs text-[#595149]">Dodał(a): {lightboxMedia.authorName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLightboxMedia(null)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#211B18]/8 text-[#211B18]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {lightboxMedia.type === 'photo' ? (
                  <img src={lightboxMedia.url} alt="" className="max-h-[68dvh] w-full rounded-2xl object-contain" />
                ) : (
                  <video src={lightboxMedia.url} controls playsInline preload="metadata" className="max-h-[68dvh] w-full rounded-2xl bg-[#14110F]" />
                )}
              </div>
            </div>
          )}
        </>
      )}
    </AnimatePresence>
  );
}
