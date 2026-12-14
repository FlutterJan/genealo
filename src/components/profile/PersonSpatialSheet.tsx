'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  Check,
  Copy,
  Edit3,
  Film,
  Globe2,
  Heart,
  History,
  ImagePlus,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { SpatialButton } from '@/components/spatial/SpatialButton';
import { SpatialPill } from '@/components/spatial/SpatialPill';
import { VisibilitySelector } from '@/components/profile/VisibilitySelector';
import { computeFirstDegreeAllowedUids } from '@/lib/graph/engine';
import { compressPhotoToWebP } from '@/lib/media/image-processor';
import { PLAN_VIDEO_LIMITS, validateVideoForPlan } from '@/lib/media/video-validator';
import type {
  SaveEntryInput,
  SaveMediaInput,
  UpdatePersonInput,
  UpdateUnionInput,
} from '@/services/repository';
import type {
  ChangeProposal,
  ClaimInvite,
  EntryCategory,
  MediaItem,
  Person,
  PersonEntry,
  PlanTier,
  Tree,
  TreeMember,
  Union,
  UnionChild,
  UnionType,
  UserIdentity,
  Visibility,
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

const FACT_CATEGORY_META: Array<{
  id: EntryCategory;
  label: string;
  placeholder: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'phone', label: 'Telefon', placeholder: '+48 600 123 456', icon: Phone },
  { id: 'address', label: 'Adres zamieszkania', placeholder: 'ul. Słoneczna 12, Kraków', icon: MapPin },
  { id: 'email', label: 'E-mail', placeholder: 'imie@rodzina.pl', icon: Mail },
  { id: 'birth_date', label: 'Data urodzin', placeholder: '19 maja 1984', icon: Calendar },
  { id: 'anniversary', label: 'Rocznica', placeholder: '14 sierpnia — rocznica ślubu', icon: Calendar },
  { id: 'bio', label: 'Biografia / zawód', placeholder: 'Krótka historia życia...', icon: BookOpen },
  { id: 'note', label: 'Notatka praktyczna', placeholder: 'Ważna informacja lub wskazówka', icon: Edit3 },
];

function VisibilityBadge({ v }: { v: Visibility }) {
  if (v === 'private') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#1F1E1B]/8 px-2 py-0.5 text-[10px] font-medium text-[#57544C]">
        <Lock className="h-2.5 w-2.5" /> Prywatne
      </span>
    );
  }
  if (v === 'close') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#1F1E1B]/8 px-2 py-0.5 text-[10px] font-medium text-[#57544C]">
        <Users className="h-2.5 w-2.5" /> Najbliżsi
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#EFE9D6] px-2 py-0.5 text-[10px] font-medium text-[#57544C]">
      <Globe2 className="h-2.5 w-2.5" /> Całe drzewo
    </span>
  );
}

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

  // Edit Person Skeleton Form
  const [editingSkeleton, setEditingSkeleton] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [maidenName, setMaidenName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [isLiving, setIsLiving] = useState(true);

  // Add Fact Form
  const [showFactForm, setShowFactForm] = useState(false);
  const [factCategory, setFactCategory] = useState<EntryCategory>('phone');
  const [factLabel, setFactLabel] = useState('Telefon komórkowy');
  const [factContent, setFactContent] = useState('');
  const [factDate, setFactDate] = useState('');
  const [factVisibility, setFactVisibility] = useState<Visibility>('close');
  const [factAllowedUids, setFactAllowedUids] = useState<string[]>([]);

  // Add Memory Form
  const [memoryTitle, setMemoryTitle] = useState('');
  const [memoryContent, setMemoryContent] = useState('');
  const [memoryVisibility, setMemoryVisibility] = useState<Visibility>('tree');
  const [memoryAllowedUids, setMemoryAllowedUids] = useState<string[]>([]);

  // Media upload
  const [mediaCaption, setMediaCaption] = useState('');
  const [mediaVisibility, setMediaVisibility] = useState<Visibility>('tree');
  const [mediaAllowedUids, setMediaAllowedUids] = useState<string[]>([]);
  const [setAsAvatar, setSetAsAvatar] = useState(false);
  const [mediaStatus, setMediaStatus] = useState<string | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<MediaItem | null>(null);

  // Invite & Delete confirm
  const [createdInvite, setCreatedInvite] = useState<ClaimInvite | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [confirmDeletePerson, setConfirmDeletePerson] = useState(false);
  const [busy, setBusy] = useState(false);

  // Inline Entry Edit
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editEntryLabel, setEditEntryLabel] = useState('');
  const [editEntryContent, setEditEntryContent] = useState('');
  const [editEntryDate, setEditEntryDate] = useState('');
  const [editEntryVisibility, setEditEntryVisibility] = useState<Visibility>('tree');
  const [editEntryAllowedUids, setEditEntryAllowedUids] = useState<string[]>([]);

  // Inline Union Edit
  const [editingUnionId, setEditingUnionId] = useState<string | null>(null);
  const [editUnionType, setEditUnionType] = useState<UnionType>('marriage');
  const [editUnionStart, setEditUnionStart] = useState('');
  const [editUnionEnd, setEditUnionEnd] = useState('');

  const defaultCloseUids = useMemo(() => {
    if (!person) return [];
    return computeFirstDegreeAllowedUids({ persons, unions, unionChildren }, person.id);
  }, [person, persons, unions, unionChildren]);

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
  const pendingProposals = useMemo(
    () => personProposals.filter((p) => p.status === 'pending'),
    [personProposals]
  );
  const historyProposals = useMemo(
    () => personProposals.filter((p) => p.status !== 'pending'),
    [personProposals]
  );

  const isGuardianOrOwner = Boolean(
    person && (person.guardianUid === currentUser.uid || tree.ownerUid === currentUser.uid)
  );

  const personById = useMemo(
    () => new Map(persons.map((p) => [p.id, p])),
    [persons]
  );

  const personUnions = useMemo(
    () => (person ? unions.filter((u) => u.partnerIds.includes(person.id)) : []),
    [unions, person]
  );

  const startEditEntry = (entry: PersonEntry) => {
    setEditingEntryId(entry.id);
    setEditEntryLabel(entry.label);
    setEditEntryContent(entry.content);
    setEditEntryDate(entry.eventDate ?? '');
    setEditEntryVisibility(entry.visibility);
    setEditEntryAllowedUids(entry.allowedUids);
  };

  const handleSaveEditedEntry = async (e: React.FormEvent, entry: PersonEntry) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onUpdateEntry(
        entry.id,
        {
          label: editEntryLabel.trim() || entry.label,
          content: editEntryContent.trim() || entry.content,
          eventDate: editEntryDate || undefined,
          visibility: editEntryVisibility,
          allowedUids:
            editEntryVisibility === 'close'
              ? editEntryAllowedUids.length > 0
                ? editEntryAllowedUids
                : defaultCloseUids
              : [],
        },
        `Korekta wpisu „${editEntryLabel.trim() || entry.label}”`
      );
      setEditingEntryId(null);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditedUnion = async (e: React.FormEvent, unionId: string) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onUpdateUnion({
        unionId,
        type: editUnionType,
        startYear: editUnionStart ? Number(editUnionStart) : undefined,
        endYear: editUnionType === 'divorced' && editUnionEnd ? Number(editUnionEnd) : undefined,
      });
      setEditingUnionId(null);
    } finally {
      setBusy(false);
    }
  };

  const openSkeletonEditor = () => {
    if (!person) return;
    setFirstName(person.firstName);
    setLastName(person.lastName);
    setMaidenName(person.maidenName ?? '');
    setBirthYear(person.birthYear ? String(person.birthYear) : '');
    setDeathYear(person.deathYear ? String(person.deathYear) : '');
    setIsLiving(person.isLiving);
    setEditingSkeleton(true);
  };

  const handleSaveSkeleton = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!person) return;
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
  };

  const handleSaveFact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!person || !factContent.trim()) return;
    setBusy(true);
    try {
      await onAddEntry({
        personId: person.id,
        category: factCategory,
        label: factLabel.trim() || 'Informacja',
        content: factContent.trim(),
        eventDate: factDate || undefined,
        visibility: factVisibility,
        allowedUids:
          factVisibility === 'close'
            ? factAllowedUids.length > 0
              ? factAllowedUids
              : defaultCloseUids
            : [],
      });
      setFactContent('');
      setFactDate('');
      setShowFactForm(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!person || !memoryContent.trim()) return;
    setBusy(true);
    try {
      await onAddEntry({
        personId: person.id,
        category: 'memory',
        label: memoryTitle.trim() || 'Wspomnienie rodzinne',
        content: memoryContent.trim(),
        visibility: memoryVisibility,
        allowedUids:
          memoryVisibility === 'close'
            ? memoryAllowedUids.length > 0
              ? memoryAllowedUids
              : defaultCloseUids
            : [],
      });
      setMemoryTitle('');
      setMemoryContent('');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !person) return;
    setMediaStatus('Kompresja zdjęcia do WebP...');
    try {
      const compressed = await compressPhotoToWebP(file);
      await onUploadMedia({
        personId: person.id,
        type: 'photo',
        file: compressed.fullFile,
        thumbBlob: compressed.thumbBlob,
        caption: mediaCaption.trim() || undefined,
        visibility: mediaVisibility,
        allowedUids:
          mediaVisibility === 'close'
            ? mediaAllowedUids.length > 0
              ? mediaAllowedUids
              : defaultCloseUids
            : [],
        setAsAvatar,
      });
      setMediaCaption('');
      setSetAsAvatar(false);
      setMediaStatus('Zdjęcie dodane pomyślnie.');
    } catch (err) {
      setMediaStatus(err instanceof Error ? err.message : 'Błąd wgrywania zdjęcia.');
    } finally {
      e.target.value = '';
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !person) return;
    setMediaStatus('Sprawdzanie limitów wideo...');
    try {
      const check = await validateVideoForPlan(file, tree.planTier as PlanTier);
      if (!check.valid) {
        setMediaStatus(check.error ?? 'Plik wideo przekracza limit.');
        return;
      }
      await onUploadMedia({
        personId: person.id,
        type: 'video',
        file,
        durationSec: check.durationSec,
        caption: mediaCaption.trim() || undefined,
        visibility: mediaVisibility,
        allowedUids:
          mediaVisibility === 'close'
            ? mediaAllowedUids.length > 0
              ? mediaAllowedUids
              : defaultCloseUids
            : [],
      });
      setMediaCaption('');
      setMediaStatus('Film dodany do kroniki.');
    } catch (err) {
      setMediaStatus(err instanceof Error ? err.message : 'Błąd wgrywania wideo.');
    } finally {
      e.target.value = '';
    }
  };

  const activePersonInvite = useMemo(() => {
    if (createdInvite && person && createdInvite.targetPersonId === person.id) {
      return createdInvite;
    }
    return person ? invites.find((i) => i.targetPersonId === person.id && !i.claimedByUid) ?? null : null;
  }, [createdInvite, invites, person]);

  return (
    <AnimatePresence>
      {person && (
        <>
          {/* Mobile backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-30 bg-[#1F1E1B]/18 backdrop-blur-[2px] md:bg-transparent md:backdrop-blur-none"
          />

          {/* Spatial Drawer (Side panel on md+, Bottom sheet on mobile) */}
          <motion.aside
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: 42, y: 24, scale: 0.96 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, x: 0, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: 36, y: 24, scale: 0.96 }
            }
            transition={{ type: 'spring', stiffness: 310, damping: 30, mass: 0.9 }}
            className="spatial-glass-elevated fixed right-0 bottom-0 left-0 z-40 flex max-h-[88dvh] flex-col rounded-t-[28px] md:top-20 md:right-4 md:bottom-4 md:left-auto md:max-h-none md:w-[460px] md:rounded-[28px]"
          >
            {/* Mobile drag handle */}
            <div className="flex justify-center pt-2.5 md:hidden">
              <div className="h-1.5 w-11 rounded-full bg-[#1F1E1B]/18" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#1F1E1B]/8 px-5 pt-3.5 pb-3.5">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#1F1E1B]/12 bg-[#EFE9D6] text-base font-semibold text-[#1F1E1B]">
                  {person.avatarThumbUrl ? (
                    <img
                      src={person.avatarThumbUrl}
                      alt={person.firstName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    `${person.firstName[0] ?? ''}${person.lastName[0] ?? ''}`
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="text-lg font-semibold tracking-[-0.02em] text-[#1F1E1B]">
                      {person.firstName} {person.lastName}
                    </h2>
                    {kinshipLabel && (
                      <span className="rounded-full bg-[#1F1E1B] px-2.5 py-0.5 text-[10px] font-medium text-[#F7F3E6]">
                        {kinshipLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#57544C]">
                    {person.maidenName ? `z d. ${person.maidenName} • ` : ''}
                    {person.birthYear ? `ur. ${person.birthYear}` : 'Rok ur. nieznany'}
                    {person.deathYear ? ` – zm. ${person.deathYear}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onOpenAddRelative(person.id)}
                  title="Dodaj krewnego"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
                >
                  <UserPlus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={openSkeletonEditor}
                  title={isGuardianOrOwner ? 'Edytuj dane podstawowe' : 'Zaproponuj poprawkę'}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Zamknij profil"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-[#1F1E1B]/8 px-4 py-2">
              {(
                [
                  ['facts', 'Dane i Kontakty'],
                  ['memories', `Wspomnienia (${memoryEntries.length})`],
                  ['media', `Media (${personMedia.length})`],
                  ['versions', `Wersje (${pendingProposals.length})`],
                  ['invite', 'Zaproś'],
                ] as const
              ).map(([id, label]) => (
                <SpatialPill
                  key={id}
                  active={tab === id}
                  onClick={() => setTab(id)}
                  className="shrink-0 !min-h-[32px] !px-2.5 !text-[11px]"
                >
                  {label}
                </SpatialPill>
              ))}
            </div>

            {/* Content Scroll Area */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {editingSkeleton && (
                <form
                  onSubmit={handleSaveSkeleton}
                  className="mb-4 space-y-3 rounded-2xl border border-[#1F1E1B]/14 bg-[#EFE9D6]/75 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1F1E1B]">
                      {isGuardianOrOwner
                        ? 'Edycja karty osoby (zapis bezpośredni)'
                        : 'Zaproponuj korektę danych (trafi do akceptacji opiekuna)'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingSkeleton(false)}
                      className="text-xs text-[#57544C]"
                    >
                      Anuluj
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Imię"
                      className="rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                    />
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Nazwisko"
                      className="rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                    />
                    <input
                      type="text"
                      value={maidenName}
                      onChange={(e) => setMaidenName(e.target.value)}
                      placeholder="Nazwisko panieńskie"
                      className="rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                    />
                    <input
                      type="number"
                      value={birthYear}
                      onChange={(e) => setBirthYear(e.target.value)}
                      placeholder="Rok urodzenia"
                      className="rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-[#1F1E1B]">
                      <input
                        type="checkbox"
                        checked={isLiving}
                        onChange={(e) => setIsLiving(e.target.checked)}
                        className="accent-[#1F1E1B]"
                      />
                      Żyjąca
                    </label>
                    {!isLiving && (
                      <input
                        type="number"
                        value={deathYear}
                        onChange={(e) => setDeathYear(e.target.value)}
                        placeholder="Rok śmierci"
                        className="w-28 rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-2.5 py-1.5 text-xs text-[#1F1E1B]"
                      />
                    )}
                    <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                      {isGuardianOrOwner ? 'Zapisz' : 'Wyślij propozycję'}
                    </SpatialButton>
                  </div>
                </form>
              )}

              {/* TAB 1: PRACTICAL DATA & BIO */}
              {tab === 'facts' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[#57544C]">
                      Widoczne informacje na podstawie Twoich uprawnień prywatności.
                    </p>
                    <SpatialButton
                      variant="primary"
                      size="sm"
                      className="shrink-0 whitespace-nowrap"
                      onClick={() => {
                        setFactAllowedUids(defaultCloseUids);
                        setShowFactForm((v) => !v);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Dodaj info
                    </SpatialButton>
                  </div>

                  {showFactForm && (
                    <form
                      onSubmit={handleSaveFact}
                      className="space-y-3 rounded-2xl border border-[#1F1E1B]/12 bg-[#EFE9D6]/65 p-3.5"
                    >
                      <div className="flex flex-wrap gap-1.5">
                        {FACT_CATEGORY_META.map((cat) => (
                          <SpatialPill
                            key={cat.id}
                            active={factCategory === cat.id}
                            onClick={() => {
                              setFactCategory(cat.id);
                              setFactLabel(cat.label);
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
                        value={factLabel}
                        onChange={(e) => setFactLabel(e.target.value)}
                        placeholder="Etykieta (np. Telefon)"
                        className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                      />
                      <textarea
                        rows={2}
                        required
                        value={factContent}
                        onChange={(e) => setFactContent(e.target.value)}
                        placeholder={
                          FACT_CATEGORY_META.find((c) => c.id === factCategory)?.placeholder
                        }
                        className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                      />
                      {(factCategory === 'birth_date' || factCategory === 'anniversary') && (
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-[#57544C]">
                            Dokładna data do przypomnień rocznicowych:
                          </label>
                          <input
                            type="date"
                            value={factDate}
                            onChange={(e) => setFactDate(e.target.value)}
                            className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                          />
                        </div>
                      )}

                      <VisibilitySelector
                        visibility={factVisibility}
                        allowedUids={
                          factAllowedUids.length > 0 ? factAllowedUids : defaultCloseUids
                        }
                        members={members}
                        currentUserUid={currentUser.uid}
                        onChange={(v, uids) => {
                          setFactVisibility(v);
                          setFactAllowedUids(uids);
                        }}
                      />

                      <div className="flex justify-end gap-2">
                        <SpatialButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowFactForm(false)}
                        >
                          Anuluj
                        </SpatialButton>
                        <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                          Zapisz informację
                        </SpatialButton>
                      </div>
                    </form>
                  )}

                  {practicalEntries.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#1F1E1B]/15 p-6 text-center text-xs text-[#8A867B]">
                      Brak widocznych danych praktycznych dla tego profilu. Dodaj numer telefonu, adres lub datę urodzin.
                    </div>
                  ) : (
                    practicalEntries.map((entry) => {
                      const canDelete =
                        entry.authorUid === currentUser.uid || isGuardianOrOwner;
                      const isEditingThis = editingEntryId === entry.id;
                      return (
                        <div
                          key={entry.id}
                          className="rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/90 p-3.5 shadow-xs"
                        >
                          {isEditingThis ? (
                            <form
                              onSubmit={(e) => handleSaveEditedEntry(e, entry)}
                              className="space-y-2.5"
                            >
                              <input
                                type="text"
                                required
                                value={editEntryLabel}
                                onChange={(e) => setEditEntryLabel(e.target.value)}
                                className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#F7F3E6] px-3 py-1.5 text-xs text-[#1F1E1B]"
                              />
                              <textarea
                                rows={2}
                                required
                                value={editEntryContent}
                                onChange={(e) => setEditEntryContent(e.target.value)}
                                className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#F7F3E6] px-3 py-1.5 text-xs text-[#1F1E1B]"
                              />
                              {(entry.category === 'birth_date' || entry.category === 'anniversary') && (
                                <input
                                  type="date"
                                  value={editEntryDate}
                                  onChange={(e) => setEditEntryDate(e.target.value)}
                                  className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#F7F3E6] px-3 py-1.5 text-xs text-[#1F1E1B]"
                                />
                              )}
                              <VisibilitySelector
                                visibility={editEntryVisibility}
                                allowedUids={
                                  editEntryAllowedUids.length > 0
                                    ? editEntryAllowedUids
                                    : defaultCloseUids
                                }
                                members={members}
                                currentUserUid={currentUser.uid}
                                onChange={(v, uids) => {
                                  setEditEntryVisibility(v);
                                  setEditEntryAllowedUids(uids);
                                }}
                              />
                              <div className="flex justify-end gap-2">
                                <SpatialButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingEntryId(null)}
                                >
                                  Anuluj
                                </SpatialButton>
                                <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                                  {canDelete ? 'Zapisz' : 'Zaproponuj zmianę'}
                                </SpatialButton>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#8A867B]">
                                    {entry.label}
                                  </span>
                                  {entry.category === 'phone' ? (
                                    <a
                                      href={`tel:${entry.content}`}
                                      className="mt-0.5 block text-sm font-semibold text-[#1F1E1B] underline decoration-[#8A867B]/50 underline-offset-4"
                                    >
                                      {entry.content}
                                    </a>
                                  ) : (
                                    <p className="mt-0.5 whitespace-pre-wrap text-sm font-medium text-[#1F1E1B]">
                                      {entry.content}
                                    </p>
                                  )}
                                </div>
                                <VisibilityBadge v={entry.visibility} />
                              </div>
                              <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#8A867B]">
                                <span>Dodał(a): {entry.authorName}</span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => startEditEntry(entry)}
                                    className="cursor-pointer text-[#8A867B] hover:text-[#1F1E1B]"
                                    title={canDelete ? 'Edytuj wpis' : 'Zaproponuj poprawkę'}
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  {canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteEntry(entry.id)}
                                      className="cursor-pointer text-[#8A867B] hover:text-[#1F1E1B]"
                                      title="Usuń wpis"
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
                    })
                  )}

                  {/* Unions management */}
                  {personUnions.length > 0 && (
                    <div className="pt-2">
                      <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#57544C]">
                        <Heart className="h-3.5 w-3.5" /> Związki i relacje
                      </h3>
                      <div className="space-y-2">
                        {personUnions.map((u) => {
                          const partner = u.partnerIds
                            .filter((pid) => pid !== person.id)
                            .map((pid) => personById.get(pid))
                            .find(Boolean);
                          const isEditingUnion = editingUnionId === u.id;
                          return (
                            <div
                              key={u.id}
                              className="rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/55 p-3 text-xs"
                            >
                              {isEditingUnion ? (
                                <form
                                  onSubmit={(e) => handleSaveEditedUnion(e, u.id)}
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
                                      className="w-24 rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-2.5 py-1.5 text-xs text-[#1F1E1B]"
                                    />
                                    {editUnionType === 'divorced' && (
                                      <input
                                        type="number"
                                        placeholder="Rok do"
                                        value={editUnionEnd}
                                        onChange={(e) => setEditUnionEnd(e.target.value)}
                                        className="w-24 rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-2.5 py-1.5 text-xs text-[#1F1E1B]"
                                      />
                                    )}
                                    <div className="ml-auto flex gap-1.5">
                                      <SpatialButton
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setEditingUnionId(null)}
                                      >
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
                                    <span className="font-semibold text-[#1F1E1B]">
                                      {partner
                                        ? `${partner.firstName} ${partner.lastName}`
                                        : 'Samodzielny rodzic'}
                                    </span>
                                    <span className="ml-2 text-[11px] text-[#57544C]">
                                      {u.type === 'divorced'
                                        ? 'Rozwód'
                                        : u.type === 'partnership'
                                          ? 'Partnerstwo'
                                          : u.type === 'single_parent'
                                            ? 'Rodzicielstwo'
                                            : 'Małżeństwo'}
                                      {u.startYear ? ` (${u.startYear}${u.endYear ? `–${u.endYear}` : ''})` : ''}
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
                                    className="cursor-pointer text-[#57544C] hover:text-[#1F1E1B]"
                                    title="Edytuj związek"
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
              )}

              {/* TAB 2: MEMORIES */}
              {tab === 'memories' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleSaveMemory}
                    className="space-y-2.5 rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/60 p-3.5"
                  >
                    <input
                      type="text"
                      value={memoryTitle}
                      onChange={(e) => setMemoryTitle(e.target.value)}
                      placeholder="Tytuł wspomnienia (np. Wakacje nad Bałtykiem 1995)"
                      className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                    />
                    <textarea
                      rows={3}
                      required
                      value={memoryContent}
                      onChange={(e) => setMemoryContent(e.target.value)}
                      placeholder={`Zapisz historię lub anegdotę o: ${person.firstName}...`}
                      className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                    />
                    <VisibilitySelector
                      visibility={memoryVisibility}
                      allowedUids={
                        memoryAllowedUids.length > 0 ? memoryAllowedUids : defaultCloseUids
                      }
                      members={members}
                      currentUserUid={currentUser.uid}
                      onChange={(v, uids) => {
                        setMemoryVisibility(v);
                        setMemoryAllowedUids(uids);
                      }}
                    />
                    <div className="flex justify-end">
                      <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                        Opublikuj wspomnienie
                      </SpatialButton>
                    </div>
                  </form>

                  <div className="space-y-3">
                    {memoryEntries.map((mem) => {
                      const canModify =
                        mem.authorUid === currentUser.uid || isGuardianOrOwner;
                      const isEditingMem = editingEntryId === mem.id;
                      return (
                        <article
                          key={mem.id}
                          className="rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/95 p-4 shadow-xs"
                        >
                          {isEditingMem ? (
                            <form
                              onSubmit={(e) => handleSaveEditedEntry(e, mem)}
                              className="space-y-2.5"
                            >
                              <input
                                type="text"
                                required
                                value={editEntryLabel}
                                onChange={(e) => setEditEntryLabel(e.target.value)}
                                className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#F7F3E6] px-3 py-1.5 text-xs text-[#1F1E1B]"
                              />
                              <textarea
                                rows={3}
                                required
                                value={editEntryContent}
                                onChange={(e) => setEditEntryContent(e.target.value)}
                                className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#F7F3E6] px-3 py-1.5 text-xs text-[#1F1E1B]"
                              />
                              <VisibilitySelector
                                visibility={editEntryVisibility}
                                allowedUids={
                                  editEntryAllowedUids.length > 0
                                    ? editEntryAllowedUids
                                    : defaultCloseUids
                                }
                                members={members}
                                currentUserUid={currentUser.uid}
                                onChange={(v, uids) => {
                                  setEditEntryVisibility(v);
                                  setEditEntryAllowedUids(uids);
                                }}
                              />
                              <div className="flex justify-end gap-2">
                                <SpatialButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingEntryId(null)}
                                >
                                  Anuluj
                                </SpatialButton>
                                <SpatialButton type="submit" variant="primary" size="sm" disabled={busy}>
                                  {canModify ? 'Zapisz' : 'Zaproponuj zmianę'}
                                </SpatialButton>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="text-sm font-semibold text-[#1F1E1B]">{mem.label}</h3>
                                <VisibilityBadge v={mem.visibility} />
                              </div>
                              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[#57544C]">
                                {mem.content}
                              </p>
                              <div className="mt-3 flex items-center justify-between text-[11px] text-[#8A867B]">
                                <span>
                                  Autor: <strong className="font-medium text-[#57544C]">{mem.authorName}</strong>
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => startEditEntry(mem)}
                                    className="cursor-pointer hover:text-[#1F1E1B]"
                                    title={canModify ? 'Edytuj wspomnienie' : 'Zaproponuj poprawkę'}
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  {canModify && (
                                    <button
                                      type="button"
                                      onClick={() => onDeleteEntry(mem.id)}
                                      className="cursor-pointer hover:text-[#1F1E1B]"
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
                </div>
              )}

              {/* TAB 3: PHOTOS & VIDEOS */}
              {tab === 'media' && (
                <div className="space-y-4">
                  <div className="space-y-3 rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/60 p-3.5">
                    <input
                      type="text"
                      value={mediaCaption}
                      onChange={(e) => setMediaCaption(e.target.value)}
                      placeholder="Podpis zdjęcia lub nagrania (opcjonalnie)"
                      className="w-full rounded-xl border border-[#1F1E1B]/12 bg-[#FAF6EA] px-3 py-2 text-xs text-[#1F1E1B]"
                    />
                    <VisibilitySelector
                      visibility={mediaVisibility}
                      allowedUids={
                        mediaAllowedUids.length > 0 ? mediaAllowedUids : defaultCloseUids
                      }
                      members={members}
                      currentUserUid={currentUser.uid}
                      onChange={(v, uids) => {
                        setMediaVisibility(v);
                        setMediaAllowedUids(uids);
                      }}
                    />
                    <label className="flex items-center gap-2 text-xs text-[#57544C]">
                      <input
                        type="checkbox"
                        checked={setAsAvatar}
                        onChange={(e) => setSetAsAvatar(e.target.checked)}
                        className="accent-[#1F1E1B]"
                      />
                      Ustaw zdjęcie jako miniaturę w drzewie
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1F1E1B] px-3 text-xs font-medium text-[#F7F3E6] hover:bg-[#2F2D28]">
                        <ImagePlus className="h-4 w-4" />
                        Dodaj zdjęcie
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                      </label>
                      <label className="flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#1F1E1B]/15 bg-[#FAF6EA] px-3 text-xs font-medium text-[#1F1E1B] hover:bg-[#EFE9D6]">
                        <Video className="h-4 w-4" />
                        Dodaj film
                        <input
                          type="file"
                          accept="video/*"
                          onChange={handleVideoUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-[#8A867B]">
                      {PLAN_VIDEO_LIMITS[tree.planTier as PlanTier].label}
                    </p>
                    {mediaStatus && (
                      <p className="rounded-xl bg-[#FAF6EA] px-3 py-2 text-xs font-medium text-[#1F1E1B]">
                        {mediaStatus}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {personMedia.map((item) => (
                      <div
                        key={item.id}
                        className="group relative overflow-hidden rounded-2xl border border-[#1F1E1B]/10 bg-[#FAF6EA]"
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxMedia(item)}
                          className="block w-full cursor-pointer text-left"
                        >
                          {item.type === 'photo' ? (
                            <img
                              src={item.thumbUrl || item.url}
                              alt={item.caption || 'Zdjęcie rodzinne'}
                              className="h-32 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-32 w-full flex-col items-center justify-center gap-1 bg-[#EFE9D6] text-[#1F1E1B]">
                              <Film className="h-6 w-6" />
                              <span className="text-[11px] font-medium">
                                Film {item.durationSec ? `(${item.durationSec}s)` : ''}
                              </span>
                            </div>
                          )}
                        </button>
                        <div className="p-2">
                          <p className="truncate text-[11px] font-medium text-[#1F1E1B]">
                            {item.caption || (item.type === 'photo' ? 'Zdjęcie' : 'Nagranie')}
                          </p>
                          <div className="mt-1 flex items-center justify-between text-[10px] text-[#8A867B]">
                            <span>{item.authorName}</span>
                            {(item.authorUid === currentUser.uid || isGuardianOrOwner) && (
                              <button
                                type="button"
                                onClick={() => onDeleteMedia(item.id)}
                                className="cursor-pointer hover:text-[#1F1E1B]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: VERSIONS & PROPOSALS */}
              {tab === 'versions' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#57544C]">
                      <History className="h-3.5 w-3.5" />
                      Oczekujące propozycje zmian ({pendingProposals.length})
                    </h3>
                    {pendingProposals.length === 0 ? (
                      <p className="mt-2 rounded-2xl border border-dashed border-[#1F1E1B]/12 p-4 text-xs text-[#8A867B]">
                        Brak oczekujących propozycji dla tej osoby.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2.5">
                        {pendingProposals.map((pr) => (
                          <div
                            key={pr.id}
                            className="rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] p-3.5"
                          >
                            <p className="text-xs font-semibold text-[#1F1E1B]">{pr.summary}</p>
                            <p className="mt-0.5 text-[11px] text-[#8A867B]">
                              Zgłosił(a): {pr.proposerName}
                            </p>
                            <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-[#EFE9D6]/70 p-2 text-[11px]">
                              <div>
                                <span className="block font-semibold text-[#8A867B]">Przed:</span>
                                <code className="break-all text-[#57544C]">
                                  {JSON.stringify(pr.before)}
                                </code>
                              </div>
                              <div>
                                <span className="block font-semibold text-[#1F1E1B]">Po:</span>
                                <code className="break-all font-medium text-[#1F1E1B]">
                                  {JSON.stringify(pr.after)}
                                </code>
                              </div>
                            </div>
                            {isGuardianOrOwner && (
                              <div className="mt-2.5 flex justify-end gap-2">
                                <SpatialButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => onResolveProposal(pr.id, 'rejected')}
                                >
                                  Odrzuć
                                </SpatialButton>
                                <SpatialButton
                                  variant="primary"
                                  size="sm"
                                  onClick={() => onResolveProposal(pr.id, 'approved')}
                                >
                                  Zatwierdź wersję
                                </SpatialButton>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {historyProposals.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8A867B]">
                        Historia wersji ({historyProposals.length})
                      </h4>
                      <div className="mt-2 space-y-2">
                        {historyProposals.map((pr) => (
                          <div
                            key={pr.id}
                            className="flex items-center justify-between rounded-xl border border-[#1F1E1B]/8 bg-[#FAF6EA]/70 px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-medium text-[#1F1E1B]">{pr.summary}</p>
                              <p className="text-[10px] text-[#8A867B]">
                                Autor: {pr.proposerName}
                              </p>
                            </div>
                            <span className="rounded-full bg-[#EFE9D6] px-2 py-0.5 text-[10px] font-semibold text-[#57544C]">
                              {pr.status === 'approved' ? 'Zatwierdzona' : 'Odrzucona'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: INVITE & GUARDIAN */}
              {tab === 'invite' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/60 p-4 text-xs leading-relaxed text-[#57544C]">
                    <div className="flex items-center gap-2 font-semibold text-[#1F1E1B]">
                      <Shield className="h-4 w-4" />
                      Opieka nad profilem i zaproszenie
                    </div>
                    <p className="mt-1.5">
                      {person.claimedByUid
                        ? 'Ta osoba ma już własne konto w drzewie i sama zarządza swoimi danymi.'
                        : 'Wygeneruj osobisty link zaproszenia. Po kliknięciu i szybkim zalogowaniu krewny przejmie tę kartę w drzewie.'}
                    </p>
                  </div>

                  {!person.claimedByUid && (
                    <div className="space-y-3">
                      <SpatialButton
                        variant="primary"
                        className="w-full"
                        onClick={async () => {
                          const inv = await onCreateInvite(person.id);
                          setCreatedInvite(inv);
                          setCopiedInvite(false);
                        }}
                      >
                        Wygeneruj link zaproszenia dla {person.firstName}
                      </SpatialButton>

                      {activePersonInvite && (
                        <div className="rounded-2xl border border-[#1F1E1B]/14 bg-[#FAF6EA] p-3.5">
                          <p className="text-[11px] font-semibold text-[#57544C]">
                            Aktywny kod zaproszenia: {activePersonInvite.code}
                          </p>
                          <div className="mt-2 flex items-center gap-2">
                            <input
                              type="text"
                              readOnly
                              value={
                                typeof window !== 'undefined'
                                  ? `${window.location.origin}/invite/${tree.id}/${activePersonInvite.code}`
                                  : `/invite/${tree.id}/${activePersonInvite.code}`
                              }
                              className="flex-1 rounded-xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/60 px-2.5 py-2 text-[11px] text-[#1F1E1B]"
                            />
                            <SpatialButton
                              size="sm"
                              onClick={() => {
                                const url = `${window.location.origin}/invite/${tree.id}/${activePersonInvite.code}`;
                                navigator.clipboard?.writeText(url);
                                setCopiedInvite(true);
                              }}
                            >
                              {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            </SpatialButton>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {isGuardianOrOwner &&
                    persons.length > 1 &&
                    (!person.claimedByUid || person.claimedByUid === currentUser.uid) && (
                      <div className="rounded-2xl border border-[#1F1E1B]/12 bg-[#FAF6EA] p-4">
                        <p className="text-xs font-semibold text-[#1F1E1B]">Usuwanie karty</p>
                        <p className="mt-1 text-[11px] text-[#57544C]">
                          Usunięcie karty odłączy powiązane wpisy i skoryguje związki tej osoby w drzewie.
                        </p>
                        {!confirmDeletePerson ? (
                          <SpatialButton
                            variant="ghost"
                            size="sm"
                            className="mt-3"
                            onClick={() => setConfirmDeletePerson(true)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Usuń osobę z drzewa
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
                                  setConfirmDeletePerson(false);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              Potwierdź usunięcie
                            </SpatialButton>
                            <SpatialButton
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeletePerson(false)}
                            >
                              Anuluj
                            </SpatialButton>
                          </div>
                        )}
                      </div>
                    )}
                </div>
              )}
            </div>
          </motion.aside>

          {/* Media Lightbox */}
          {lightboxMedia && (
            <div
              onClick={() => setLightboxMedia(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1E1B]/75 p-4 backdrop-blur-md"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="spatial-glass-elevated max-h-[88dvh] w-full max-w-2xl overflow-hidden rounded-3xl p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-[#1F1E1B]">
                      {lightboxMedia.caption || 'Pamiątka rodzinna'}
                    </p>
                    <p className="text-xs text-[#57544C]">
                      Dodał(a): {lightboxMedia.authorName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLightboxMedia(null)}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#1F1E1B]/8 text-[#1F1E1B]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {lightboxMedia.type === 'photo' ? (
                  <img
                    src={lightboxMedia.url}
                    alt={lightboxMedia.caption || 'Zdjęcie'}
                    className="max-h-[68dvh] w-full rounded-2xl object-contain"
                  />
                ) : (
                  <video
                    src={lightboxMedia.url}
                    controls
                    playsInline
                    preload="metadata"
                    className="max-h-[68dvh] w-full rounded-2xl bg-[#1F1E1B]"
                  />
                )}
              </div>
            </div>
          )}
        </>
      )}
    </AnimatePresence>
  );
}
