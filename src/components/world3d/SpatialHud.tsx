'use client';

import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  Cake,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  GitBranch,
  Heart,
  Layers,
  Maximize2,
  Moon,
  Move,
  Play,
  PlusCircle,
  Search,
  Settings2,
  Sparkles,
  Square,
  Sun,
  Sunset,
  Trees,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CameraControlMode } from '@/components/world3d/DroneCameraRig';
import {
  GENERATION_ACCENTS,
  MOOD_THEMES,
  getAccentForPerson,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import type {
  MagneticNeighbors,
  SculptureLayoutMode,
} from '@/lib/graph/layout3d';
import type { Person, Tree, UserIdentity } from '@/types/domain';

export interface TourStopInfo {
  person: Person;
  generation: number;
  stepIndex: number;
  totalSteps: number;
  kinshipLabel?: string;
}

export interface MagnetFocusHudInfo {
  person: Person;
  generation: number;
  kinshipLabel?: string;
  neighbors: MagneticNeighbors;
}

interface SpatialHudProps {
  trees: Tree[];
  activeTree: Tree;
  persons: Person[];
  maxGeneration: number;
  activeGeneration: number | null;
  generationCounts: Map<number, number>;
  currentUser: UserIdentity;
  egoPersonId: string;
  selectedPersonId: string | null;
  sculptureMode: SculptureLayoutMode;
  controlMode: CameraControlMode;
  mood: SceneMood;
  soundMuted: boolean;
  showDragHint: boolean;
  magnetFocus: MagnetFocusHudInfo | null;
  kinshipBannerActive: boolean;
  personPanelOpen?: boolean;
  tourActive: boolean;
  activeTourStop: TourStopInfo | null;
  pendingProposalsCount: number;
  upcomingEventsCount: number;
  sandboxPersonas?: UserIdentity[];
  onSelectTree: (treeId: string) => void;
  onOpenCreateTree: () => void;
  onChangeSculptureMode: (mode: SculptureLayoutMode) => void;
  onChangeControlMode: (mode: CameraControlMode) => void;
  onChangeMood: (mood: SceneMood) => void;
  onToggleSound: () => void;
  onSelectGeneration: (generation: number) => void;
  onMagnetJumpPerson: (personId: string, openSheet?: boolean) => void;
  onDismissDragHintAndSnapStart: () => void;
  onToggleTour: () => void;
  onNextTourStop: () => void;
  onResetOverview: () => void;
  onChangeEgo: (personId: string) => void;
  onJumpToPerson: (personId: string) => void;
  onOpenKinship: () => void;
  onOpenStats: () => void;
  onOpenTimeline: () => void;
  onOpenSettings: () => void;
  onOpenProposals: () => void;
  onOpenAnniversaries: () => void;
  onSwitchSandboxPersona?: (uid: string) => void;
}

const ROMAN_GEN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const GEN_SHORT_NAMES = ['Korzenie', 'Dziadkowie', 'Rodzice', 'Młodzi', 'Wnuki'];

export function SpatialHud({
  trees,
  activeTree,
  persons,
  maxGeneration,
  activeGeneration,
  generationCounts,
  currentUser,
  egoPersonId,
  selectedPersonId,
  sculptureMode,
  controlMode,
  mood,
  soundMuted,
  showDragHint,
  magnetFocus,
  kinshipBannerActive,
  personPanelOpen = false,
  tourActive,
  activeTourStop,
  pendingProposalsCount,
  upcomingEventsCount,
  sandboxPersonas,
  onSelectTree,
  onOpenCreateTree,
  onChangeSculptureMode,
  onChangeControlMode,
  onChangeMood,
  onToggleSound,
  onSelectGeneration,
  onMagnetJumpPerson,
  onDismissDragHintAndSnapStart,
  onToggleTour,
  onNextTourStop,
  onResetOverview,
  onChangeEgo,
  onJumpToPerson,
  onOpenKinship,
  onOpenStats,
  onOpenTimeline,
  onOpenSettings,
  onOpenProposals,
  onOpenAnniversaries,
  onSwitchSandboxPersona,
}: SpatialHudProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [personaMenuOpen, setPersonaMenuOpen] = useState(false);

  const elevatorRef = useRef<HTMLDivElement>(null);
  const scrubbingElevatorRef = useRef(false);
  const lastScrubbedGenRef = useRef<number | null>(null);

  const isNight = mood === 'night';
  const glassClass = isNight ? 'spatial-glass-night text-[#F5EFE2]' : 'spatial-glass text-[#1F1E1B]';
  const glassElevatedClass = isNight
    ? 'spatial-glass-night text-[#F5EFE2]'
    : 'spatial-glass-elevated text-[#1F1E1B]';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return persons
      .filter((p) =>
        `${p.firstName} ${p.lastName} ${p.maidenName ?? ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);
  }, [persons, searchQuery]);

  // Order generations top-to-bottom matching the 3D scene height
  const orderedGenerations = useMemo(() => {
    const arr = Array.from({ length: maxGeneration + 1 }, (_, i) => i);
    return sculptureMode === 'tree' ? arr.reverse() : arr;
  }, [maxGeneration, sculptureMode]);

  const scrubElevatorAtClientY = (clientY: number) => {
    const el = elevatorRef.current;
    if (!el || orderedGenerations.length === 0) return;
    const rect = el.getBoundingClientRect();
    const rel = Math.max(0, Math.min(0.999, (clientY - rect.top) / Math.max(1, rect.height)));
    const idx = Math.floor(rel * orderedGenerations.length);
    const gen = orderedGenerations[idx];
    if (gen !== undefined && gen !== lastScrubbedGenRef.current) {
      lastScrubbedGenRef.current = gen;
      onSelectGeneration(gen);
    }
  };

  const magnetAccent = magnetFocus
    ? getAccentForPerson(
        magnetFocus.generation,
        magnetFocus.person.id === egoPersonId
      )
    : null;

  return (
    <>
      {/* TOP PERIPHERAL FLOATING CAPSULES */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
        {/* Top-Left Brand + Tree Capsule */}
        <div
          className={cn(
            'pointer-events-auto flex items-center gap-2 rounded-[20px] px-3 py-2 transition-colors duration-500',
            glassClass
          )}
        >
          <span
            className={cn(
              'rounded-xl px-2.5 py-1 text-xs font-semibold tracking-[0.08em]',
              isNight
                ? 'bg-[#F59E0B] text-[#14181F]'
                : 'bg-[#1F1E1B] text-[#F7F3E6]'
            )}
          >
            genealo
          </span>

          <select
            aria-label="Wybierz drzewo rodzinne"
            value={activeTree.id}
            onChange={(e) => onSelectTree(e.target.value)}
            className={cn(
              'max-w-[126px] cursor-pointer truncate rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none sm:max-w-[196px]',
              isNight
                ? 'bg-[#1E293B] text-[#F5EFE2]'
                : 'bg-[#EFE9D6]/90 text-[#1F1E1B]'
            )}
          >
            {trees.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenCreateTree}
            title="Utwórz nowe drzewo"
            className={cn(
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors',
              isNight
                ? 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                : 'text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]'
            )}
          >
            <PlusCircle className="h-4 w-4" />
          </button>

          <span
            className={cn(
              'hidden rounded-full px-2.5 py-1 text-[11px] font-medium md:inline-block',
              isNight
                ? 'bg-[#1E293B] text-[#CBD5E1]'
                : 'bg-[#EFE9D6] text-[#57544C]'
            )}
          >
            {persons.length} osób • {maxGeneration + 1} pok.
          </span>
        </div>

        {/* Top-Right Search + Mood Lighting + Sound + Actions Capsule */}
        <div
          className={cn(
            'pointer-events-auto flex max-w-[calc(100vw-24px)] flex-wrap items-center justify-end gap-1 rounded-[20px] px-2 py-1.5 transition-colors duration-500 sm:gap-1.5 sm:px-2.5 sm:py-2',
            glassClass
          )}
        >
          {/* Search Input */}
          <div className="relative w-[74px] shrink-0 sm:w-44">
            <Search
              className={cn(
                'pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2',
                isNight ? 'text-[#94A3B8]' : 'text-[#8A867B]'
              )}
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Szukaj bliskich..."
              className={cn(
                'h-9 w-full rounded-xl border pr-2.5 pl-8 text-xs focus:outline-none',
                isNight
                  ? 'border-white/14 bg-[#1E293B]/90 text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#F59E0B]'
                  : 'border-[#1F1E1B]/10 bg-[#FAF6EA]/90 text-[#1F1E1B] placeholder:text-[#8A867B] focus:border-[#1F1E1B]/35'
              )}
            />
            {searchOpen && searchResults.length > 0 && (
              <div
                className={cn(
                  'absolute top-11 right-0 z-40 w-64 overflow-hidden rounded-2xl p-1.5',
                  glassElevatedClass
                )}
              >
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={() => {
                      onJumpToPerson(p.id);
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs',
                      isNight
                        ? 'text-[#F8FAFC] hover:bg-white/10'
                        : 'text-[#1F1E1B] hover:bg-[#1F1E1B]/8'
                    )}
                  >
                    <span className="font-medium">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="text-[11px] opacity-70">
                      {p.birthYear || ''}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 3-Atmosphere Mood Switcher (Studio / Sunset / Night Garden) */}
          <div
            role="group"
            aria-label="Oświetlenie i nastrój sceny 3D"
            className={cn(
              'flex items-center gap-0.5 rounded-xl p-0.5',
              isNight ? 'bg-[#1E293B]' : 'bg-[#EFE9D6]/90'
            )}
          >
            {(
              [
                { id: 'studio', icon: Sun, short: 'Studio' },
                { id: 'sunset', icon: Sunset, short: 'Złota' },
                { id: 'night', icon: Moon, short: 'Noc' },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = mood === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeMood(item.id)}
                  title={`Nastrój: ${MOOD_THEMES[item.id].label}`}
                  className={cn(
                    'flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-[11px] font-semibold transition-all',
                    active
                      ? item.id === 'sunset'
                        ? 'bg-[#B45309] text-[#FFFBEB] shadow-sm'
                        : item.id === 'night'
                          ? 'bg-[#D97706] text-[#14181F] shadow-sm'
                          : 'bg-[#0F6E5F] text-[#F0FDF9] shadow-sm'
                      : isNight
                        ? 'text-[#CBD5E1] hover:text-white'
                        : 'text-[#57544C] hover:text-[#1F1E1B]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">{item.short}</span>
                </button>
              );
            })}
          </div>

          {/* Tactile Web Audio Toggle */}
          <button
            type="button"
            onClick={onToggleSound}
            title={
              soundMuted
                ? 'Włącz mikro-dźwięki magnesów'
                : 'Wycisz mikro-dźwięki magnesów'
            }
            aria-label="Przełącz dźwięki magnetyczne"
            className={cn(
              'hidden h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors sm:flex',
              isNight
                ? 'border-white/12 bg-[#1E293B]/80 text-[#CBD5E1] hover:text-white'
                : 'border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]'
            )}
          >
            {soundMuted ? (
              <VolumeX className="h-4 w-4 opacity-65" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <select
            aria-label="Perspektywa (Ego)"
            value={egoPersonId}
            onChange={(e) => onChangeEgo(e.target.value)}
            title="Patrz z perspektywy wybranej osoby"
            className={cn(
              'hidden h-9 w-[110px] shrink-0 cursor-pointer rounded-xl border px-2 text-xs font-medium lg:block',
              isNight
                ? 'border-white/12 bg-[#1E293B]/90 text-[#F8FAFC]'
                : 'border-[#1F1E1B]/10 bg-[#FAF6EA]/90 text-[#1F1E1B]'
            )}
          >
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                Od: {p.firstName}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onOpenAnniversaries}
            title="Nadchodzące urodziny i rocznice"
            className={cn(
              'relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border sm:h-9 sm:w-9',
              isNight
                ? 'border-white/12 bg-[#1E293B]/80 text-[#CBD5E1] hover:text-white'
                : 'border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]'
            )}
          >
            <Cake className="h-4 w-4" />
            {upcomingEventsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0F766E] px-1 text-[10px] font-semibold text-[#F0FDFA]">
                {upcomingEventsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProposals}
            title="Propozycje zmian do akceptacji"
            className={cn(
              'relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border sm:h-9 sm:w-9',
              isNight
                ? 'border-white/12 bg-[#1E293B]/80 text-[#CBD5E1] hover:text-white'
                : 'border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]'
            )}
          >
            <Bell className="h-4 w-4" />
            {pendingProposalsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B45309] px-1 text-[10px] font-semibold text-[#FFFBEB]">
                {pendingProposalsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Ustawienia, kopia zapasowa i eksport"
            className={cn(
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border sm:h-9 sm:w-9',
              isNight
                ? 'border-white/12 bg-[#1E293B]/80 text-[#CBD5E1] hover:text-white'
                : 'border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]'
            )}
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setPersonaMenuOpen((v) => !v)}
              className={cn(
                'flex h-8 cursor-pointer items-center gap-1 rounded-xl px-2 text-xs font-semibold sm:h-9 sm:gap-1.5 sm:px-2.5',
                isNight
                  ? 'bg-[#F59E0B] text-[#14181F]'
                  : 'bg-[#1F1E1B] text-[#F7F3E6]'
              )}
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span className="hidden max-w-[80px] truncate sm:inline">
                {currentUser.displayName.split(' ')[0]}
              </span>
              <ChevronDown className="h-3 w-3 opacity-75" />
            </button>

            {personaMenuOpen && (
              <div
                className={cn(
                  'absolute top-11 right-0 z-40 w-64 rounded-2xl p-2',
                  glassElevatedClass
                )}
              >
                <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider opacity-65">
                  Zalogowany profil
                </p>
                <div className="px-2.5 pb-2 text-xs font-medium">
                  {currentUser.displayName}
                  <span className="block text-[11px] opacity-65">
                    {currentUser.email}
                  </span>
                </div>

                {sandboxPersonas && onSwitchSandboxPersona && (
                  <>
                    <div
                      className={cn(
                        'my-1 h-px',
                        isNight ? 'bg-white/12' : 'bg-[#1F1E1B]/10'
                      )}
                    />
                    <p className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold opacity-80">
                      <Sparkles className="h-3 w-3" />
                      Testuj prywatność jako:
                    </p>
                    {sandboxPersonas.map((sp) => (
                      <button
                        key={sp.uid}
                        type="button"
                        onClick={() => {
                          onSwitchSandboxPersona(sp.uid);
                          setPersonaMenuOpen(false);
                        }}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                          sp.uid === currentUser.uid
                            ? isNight
                              ? 'bg-[#F59E0B] font-semibold text-[#14181F]'
                              : 'bg-[#1F1E1B] text-[#F7F3E6]'
                            : isNight
                              ? 'hover:bg-white/10'
                              : 'hover:bg-[#1F1E1B]/8'
                        )}
                      >
                        <span>{sp.displayName}</span>
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* LEFT-EDGE MAGNETIC GENERATION ELEVATOR ("Winda Pokoleń") */}
      {maxGeneration >= 0 && (
        <aside
          aria-label="Winda pokoleń"
          className="pointer-events-auto fixed top-1/2 left-2.5 z-20 -translate-y-1/2 sm:left-4"
        >
          <div
            ref={elevatorRef}
            onPointerDown={(e) => {
              scrubbingElevatorRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubElevatorAtClientY(e.clientY);
            }}
            onPointerMove={(e) => {
              if (!scrubbingElevatorRef.current) return;
              scrubElevatorAtClientY(e.clientY);
            }}
            onPointerUp={() => {
              scrubbingElevatorRef.current = false;
              lastScrubbedGenRef.current = null;
            }}
            onPointerCancel={() => {
              scrubbingElevatorRef.current = false;
              lastScrubbedGenRef.current = null;
            }}
            className={cn(
              'flex touch-none flex-col items-stretch gap-1.5 rounded-[22px] p-1.5 select-none',
              glassElevatedClass
            )}
          >
            <span className="hidden px-2 pt-1 text-center text-[9px] font-bold tracking-[0.16em] uppercase opacity-60 sm:block">
              Piętra
            </span>
            {orderedGenerations.map((g) => {
              const accent = GENERATION_ACCENTS[g % GENERATION_ACCENTS.length];
              const isActive = activeGeneration === g;
              const count = generationCounts.get(g) ?? 0;
              return (
                <button
                  key={`elev_gen_${g}`}
                  type="button"
                  onClick={() => onSelectGeneration(g)}
                  title={`Pokolenie ${ROMAN_GEN[g] ?? g + 1} (${count} osób)`}
                  className={cn(
                    'group relative flex cursor-pointer items-center gap-2 rounded-2xl px-2 py-1.5 text-left transition-all sm:px-2.5',
                    isActive
                      ? isNight
                        ? 'bg-white/14 shadow-sm'
                        : 'bg-[#1F1E1B]/9 shadow-sm'
                      : isNight
                        ? 'hover:bg-white/8'
                        : 'hover:bg-[#1F1E1B]/5'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-transform',
                      isActive ? 'scale-110 shadow-sm' : 'opacity-85 group-hover:scale-105'
                    )}
                    style={{
                      backgroundColor: isActive ? accent.vivid : accent.softBg,
                      color: isActive ? accent.medallionInk : accent.primary,
                    }}
                  >
                    {ROMAN_GEN[g] ?? g + 1}
                  </span>
                  <div className="hidden min-w-0 pr-1 md:block">
                    <p className="truncate text-[11px] font-semibold leading-tight">
                      {GEN_SHORT_NAMES[g] ?? `Pok. ${g + 1}`}
                    </p>
                    <p className="text-[10px] opacity-65">{count} os.</p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* SELF-DISMISSING FIRST-DRAG INTERACTIVE COACHMARK */}
      <AnimatePresence>
        {showDragHint && !magnetFocus && !tourActive && !kinshipBannerActive && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            className={cn(
              'pointer-events-auto fixed bottom-[72px] left-1/2 z-20 flex max-w-[92vw] -translate-x-1/2 items-center gap-2.5 rounded-full px-3.5 py-2 sm:bottom-[80px] sm:px-4',
              glassElevatedClass,
              personPanelOpen && 'md:left-[calc(50%-235px)]'
            )}
          >
            <motion.span
              animate={{ x: [-3, 3, -3] }}
              transition={{ repeat: Infinity, duration: 1.9, ease: 'easeInOut' }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F6E5F] text-[#F0FDF9]"
            >
              <Move className="h-3.5 w-3.5" />
            </motion.span>
            <span className="text-xs font-medium">
              Przeciągaj swobodnie po gałęziach •{' '}
              <strong className="font-semibold">PPM: obrót 3D</strong> • kliknij gałąź lub osobę
            </span>
            <button
              type="button"
              onClick={onDismissDragHintAndSnapStart}
              className={cn(
                'shrink-0 cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-transform active:scale-95',
                isNight
                  ? 'bg-[#F59E0B] text-[#14181F]'
                  : 'bg-[#1F1E1B] text-[#F7F3E6]'
              )}
            >
              Złap start
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLOATING MAGNETIC NEIGHBOR COMPASS ("Kompas Bliskich") */}
      <AnimatePresence mode="popLayout">
        {magnetFocus && magnetAccent && !tourActive && !kinshipBannerActive && (
          <motion.div
            key={magnetFocus.person.id}
            initial={{ opacity: 0, y: 14, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 430, damping: 30 }}
            className={cn(
              'pointer-events-auto fixed bottom-[70px] left-1/2 z-20 flex w-max max-w-[94vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-[22px] px-3 py-2 transition-[left] duration-300 sm:bottom-[78px] sm:gap-2',
              glassElevatedClass,
              personPanelOpen &&
                'md:left-[calc(50%-235px)] md:max-w-[calc(100vw-500px)]'
            )}
          >
            {/* Prev in generation magnet */}
            {magnetFocus.neighbors.prevInGenId && (
              <button
                type="button"
                onClick={() =>
                  onMagnetJumpPerson(magnetFocus.neighbors.prevInGenId!)
                }
                title="Poprzednia osoba w tym pokoleniu"
                className={cn(
                  'flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors',
                  isNight ? 'hover:bg-white/12' : 'hover:bg-[#1F1E1B]/8'
                )}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}

            {/* Snapped Person Badge */}
            <div className="flex items-center gap-2 px-1">
              <span
                className="h-3 w-3 shrink-0 rounded-full shadow-sm"
                style={{ backgroundColor: magnetAccent.vivid }}
              />
              <div className="min-w-0">
                <p className="max-w-[175px] truncate text-xs font-bold leading-tight sm:max-w-[230px]">
                  {magnetFocus.person.firstName} {magnetFocus.person.lastName}
                </p>
                <p className="truncate text-[10px] font-medium opacity-75">
                  {magnetFocus.kinshipLabel ||
                    `Pokolenie ${ROMAN_GEN[magnetFocus.generation] ?? magnetFocus.generation + 1}`}
                  {magnetFocus.person.birthYear
                    ? ` • ur. ${magnetFocus.person.birthYear}`
                    : ''}
                </p>
              </div>
            </div>

            {/* Next in generation magnet */}
            {magnetFocus.neighbors.nextInGenId && (
              <button
                type="button"
                onClick={() =>
                  onMagnetJumpPerson(magnetFocus.neighbors.nextInGenId!)
                }
                title="Następna osoba w tym pokoleniu"
                className={cn(
                  'flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors',
                  isNight ? 'hover:bg-white/12' : 'hover:bg-[#1F1E1B]/8'
                )}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}

            {/* Directional Family Neighbor Magnets */}
            <div className="flex items-center gap-1">
              {magnetFocus.neighbors.parents.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onMagnetJumpPerson(magnetFocus.neighbors.parents[0])
                  }
                  className={cn(
                    'flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors',
                    isNight
                      ? 'bg-white/10 hover:bg-white/18'
                      : 'bg-[#EFE9D6] text-[#1F1E1B] hover:bg-[#E4DCC4]'
                  )}
                >
                  <ArrowUp className="h-3 w-3" />
                  <span className="hidden sm:inline">Rodzice</span>
                </button>
              )}

              {magnetFocus.neighbors.spouses.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onMagnetJumpPerson(magnetFocus.neighbors.spouses[0])
                  }
                  className={cn(
                    'flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors',
                    isNight
                      ? 'bg-white/10 hover:bg-white/18'
                      : 'bg-[#EFE9D6] text-[#1F1E1B] hover:bg-[#E4DCC4]'
                  )}
                >
                  <Heart className="h-3 w-3 text-[#B45309]" />
                  <span className="hidden sm:inline">Partner</span>
                </button>
              )}

              {magnetFocus.neighbors.children.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onMagnetJumpPerson(magnetFocus.neighbors.children[0])
                  }
                  className={cn(
                    'flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors',
                    isNight
                      ? 'bg-white/10 hover:bg-white/18'
                      : 'bg-[#EFE9D6] text-[#1F1E1B] hover:bg-[#E4DCC4]'
                  )}
                >
                  <ArrowDown className="h-3 w-3" />
                  <span className="hidden sm:inline">Dzieci</span>
                </button>
              )}

              {selectedPersonId !== magnetFocus.person.id && (
                <button
                  type="button"
                  onClick={() =>
                    onMagnetJumpPerson(magnetFocus.person.id, true)
                  }
                  style={{
                    backgroundColor: magnetAccent.primary,
                    color: magnetAccent.medallionInk,
                  }}
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-full px-3 text-[11px] font-semibold shadow-sm transition-transform active:scale-95"
                >
                  <BookOpen className="h-3 w-3" />
                  <span>Profil</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CINEMA TOUR SUBTITLE OVERLAY */}
      {tourActive && activeTourStop && (
        <div
          className={cn(
            'pointer-events-auto fixed bottom-22 left-1/2 z-20 flex w-[92vw] max-w-lg -translate-x-1/2 items-center justify-between gap-3 rounded-2xl px-4 py-3',
            glassElevatedClass
          )}
        >
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-70">
              Lot Drona • Pokolenie {activeTourStop.generation + 1} (
              {activeTourStop.stepIndex + 1}/{activeTourStop.totalSteps})
            </p>
            <p className="truncate text-sm font-semibold">
              {activeTourStop.person.firstName} {activeTourStop.person.lastName}
              {activeTourStop.kinshipLabel
                ? ` • ${activeTourStop.kinshipLabel}`
                : ''}
            </p>
            <p className="text-[11px] opacity-75">
              {activeTourStop.person.birthYear
                ? `ur. ${activeTourStop.person.birthYear}`
                : 'Kronika rodu'}
              {activeTourStop.person.deathYear
                ? ` – zm. ${activeTourStop.person.deathYear}`
                : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onNextTourStop}
              className={cn(
                'flex h-9 cursor-pointer items-center gap-1 rounded-xl px-3 text-xs font-semibold',
                isNight
                  ? 'bg-[#F59E0B] text-[#14181F]'
                  : 'bg-[#1F1E1B] text-[#F7F3E6]'
              )}
            >
              Dalej
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM-CENTER FLOATING CINEMA & MAGNETIC DOCK */}
      <nav
        className={cn(
          'pointer-events-auto fixed bottom-3 left-1/2 z-20 flex w-max max-w-[95vw] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-[22px] px-2 py-1.5 transition-all duration-300 no-scrollbar sm:bottom-4 sm:gap-1.5 sm:px-2.5',
          glassElevatedClass,
          personPanelOpen &&
            'md:left-[calc(50%-235px)] md:max-w-[calc(100vw-500px)]'
        )}
      >
        {/* Sculpture Mode Switch */}
        <div
          className={cn(
            'flex shrink-0 items-center gap-0.5 rounded-2xl p-0.5',
            isNight ? 'bg-[#1E293B]' : 'bg-[#EFE9D6]/90'
          )}
        >
          <button
            type="button"
            onClick={() => onChangeSculptureMode('tree')}
            className={cn(
              'flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-semibold transition-all',
              sculptureMode === 'tree'
                ? isNight
                  ? 'bg-[#0D9488] text-white shadow-sm'
                  : 'bg-[#0F766E] text-[#F0FDFA] shadow-sm'
                : 'opacity-75 hover:opacity-100'
            )}
          >
            <Trees className="h-3.5 w-3.5" />
            <span>Drzewo 3D</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSculptureMode('terrace')}
            className={cn(
              'flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-semibold transition-all',
              sculptureMode === 'terrace'
                ? isNight
                  ? 'bg-[#0D9488] text-white shadow-sm'
                  : 'bg-[#0F766E] text-[#F0FDFA] shadow-sm'
                : 'opacity-75 hover:opacity-100'
            )}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Makieta 3D</span>
          </button>
        </div>

        {/* Free Branch-Pan vs 360° Orbit Camera Switch */}
        <div
          className={cn(
            'flex shrink-0 items-center gap-0.5 rounded-2xl p-0.5',
            isNight ? 'bg-[#1E293B]' : 'bg-[#EFE9D6]/90'
          )}
        >
          <button
            type="button"
            onClick={() => onChangeControlMode('pan')}
            title="Przesuwaj swobodnie po gałęziach (LPM przesuwa, PPM obraca 3D)"
            className={cn(
              'flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold transition-all',
              controlMode === 'pan'
                ? isNight
                  ? 'bg-[#F59E0B] text-[#14181F] shadow-sm'
                  : 'bg-[#1F1E1B] text-[#F7F3E6] shadow-sm'
                : 'opacity-75 hover:opacity-100'
            )}
          >
            <Move className="h-3.5 w-3.5" />
            <span>Przesuwaj</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeControlMode('orbit')}
            title="Obracaj kamerę 360° wokół wyspy i drzewa (LPM obraca, PPM przesuwa)"
            className={cn(
              'flex min-h-[34px] cursor-pointer items-center gap-1 rounded-xl px-2 text-[11px] font-semibold transition-all',
              controlMode === 'orbit'
                ? isNight
                  ? 'bg-[#F59E0B] text-[#14181F] shadow-sm'
                  : 'bg-[#1F1E1B] text-[#F7F3E6] shadow-sm'
                : 'opacity-75 hover:opacity-100'
            )}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Obrót 3D</span>
          </button>
        </div>

        <div
          className={cn(
            'h-5 w-px shrink-0',
            isNight ? 'bg-white/14' : 'bg-[#1F1E1B]/12'
          )}
        />

        <button
          type="button"
          onClick={onToggleTour}
          className={cn(
            'flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors',
            tourActive
              ? 'bg-[#B45309] text-[#FFFBEB]'
              : isNight
                ? 'hover:bg-white/10'
                : 'hover:bg-[#1F1E1B]/8'
          )}
        >
          {tourActive ? (
            <Square className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          <span className="whitespace-nowrap">
            {tourActive ? 'Stop lot' : 'Lot drona'}
          </span>
        </button>

        <button
          type="button"
          onClick={onResetOverview}
          title="Wróć do pełnego kadru 3D"
          className={cn(
            'flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors',
            isNight ? 'hover:bg-white/10' : 'hover:bg-[#1F1E1B]/8'
          )}
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span className="hidden whitespace-nowrap sm:inline">
            Kadr całości
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenKinship}
          className={cn(
            'flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors',
            isNight ? 'hover:bg-white/10' : 'hover:bg-[#1F1E1B]/8'
          )}
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">Relacje 3D</span>
        </button>

        <button
          type="button"
          onClick={onOpenTimeline}
          className={cn(
            'flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors',
            isNight ? 'hover:bg-white/10' : 'hover:bg-[#1F1E1B]/8'
          )}
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">Kronika</span>
        </button>

        <button
          type="button"
          onClick={onOpenStats}
          className={cn(
            'flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors',
            isNight ? 'hover:bg-white/10' : 'hover:bg-[#1F1E1B]/8'
          )}
        >
          <Users className="h-3.5 w-3.5" />
          <span className="hidden whitespace-nowrap sm:inline">Ród</span>
        </button>
      </nav>
    </>
  );
}
