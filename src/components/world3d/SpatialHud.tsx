'use client';

import React, { useMemo, useState } from 'react';
import {
  Bell,
  Cake,
  ChevronDown,
  ChevronRight,
  Clock,
  GitBranch,
  Layers,
  Maximize2,
  Play,
  PlusCircle,
  Search,
  Settings2,
  Sparkles,
  Square,
  Trees,
  UserCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SpatialPill } from '@/components/spatial/SpatialPill';
import type { SculptureLayoutMode } from '@/lib/graph/layout3d';
import type { Person, Tree, UserIdentity } from '@/types/domain';

export interface TourStopInfo {
  person: Person;
  generation: number;
  stepIndex: number;
  totalSteps: number;
  kinshipLabel?: string;
}

interface SpatialHudProps {
  trees: Tree[];
  activeTree: Tree;
  persons: Person[];
  maxGeneration: number;
  currentUser: UserIdentity;
  egoPersonId: string;
  sculptureMode: SculptureLayoutMode;
  personPanelOpen?: boolean;
  tourActive: boolean;
  activeTourStop: TourStopInfo | null;
  pendingProposalsCount: number;
  upcomingEventsCount: number;
  sandboxPersonas?: UserIdentity[];
  onSelectTree: (treeId: string) => void;
  onOpenCreateTree: () => void;
  onChangeSculptureMode: (mode: SculptureLayoutMode) => void;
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

export function SpatialHud({
  trees,
  activeTree,
  persons,
  maxGeneration,
  currentUser,
  egoPersonId,
  sculptureMode,
  personPanelOpen = false,
  tourActive,
  activeTourStop,
  pendingProposalsCount,
  upcomingEventsCount,
  sandboxPersonas,
  onSelectTree,
  onOpenCreateTree,
  onChangeSculptureMode,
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

  return (
    <>
      {/* TOP PERIPHERAL FLOATING CAPSULES */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
        {/* Top-Left Brand + Tree Capsule */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-[20px] px-3 py-2 spatial-glass">
          <span className="rounded-xl bg-[#1F1E1B] px-2.5 py-1 text-xs font-semibold tracking-[0.08em] text-[#F7F3E6]">
            genealo
          </span>

          <select
            aria-label="Wybierz drzewo rodzinne"
            value={activeTree.id}
            onChange={(e) => onSelectTree(e.target.value)}
            className="max-w-[132px] cursor-pointer truncate rounded-xl bg-[#EFE9D6]/85 px-2.5 py-1.5 text-xs font-semibold text-[#1F1E1B] focus:outline-none sm:max-w-[200px]"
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
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
          >
            <PlusCircle className="h-4 w-4" />
          </button>

          <span className="hidden rounded-full bg-[#EFE9D6] px-2.5 py-1 text-[11px] font-medium text-[#57544C] md:inline-block">
            {persons.length} osób • {maxGeneration + 1} pok.
          </span>
        </div>

        {/* Top-Right Search + Controls + Profile Capsule */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-[20px] px-2.5 py-2 spatial-glass">
          <div className="relative w-32 sm:w-48">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8A867B]" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Leć do osoby..."
              className="h-9 w-full rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/90 pr-2.5 pl-8 text-xs text-[#1F1E1B] placeholder:text-[#8A867B] focus:border-[#1F1E1B]/35 focus:outline-none"
            />
            {searchOpen && searchResults.length > 0 && (
              <div className="spatial-glass-elevated absolute top-11 right-0 z-40 w-64 overflow-hidden rounded-2xl p-1.5">
                {searchResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={() => {
                      onJumpToPerson(p.id);
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-[#1F1E1B] hover:bg-[#1F1E1B]/8"
                  >
                    <span className="font-medium">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="text-[11px] text-[#8A867B]">
                      {p.birthYear || ''}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <select
            aria-label="Perspektywa (Ego)"
            value={egoPersonId}
            onChange={(e) => onChangeEgo(e.target.value)}
            title="Patrz z perspektywy wybranej osoby"
            className="hidden h-9 w-[114px] shrink-0 cursor-pointer rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/90 px-2.5 text-xs font-medium text-[#1F1E1B] lg:block"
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
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]"
          >
            <Cake className="h-4 w-4" />
            {upcomingEventsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#57544C] px-1 text-[10px] font-semibold text-[#F7F3E6]">
                {upcomingEventsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProposals}
            title="Propozycje zmian do akceptacji"
            className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]"
          >
            <Bell className="h-4 w-4" />
            {pendingProposalsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1F1E1B] px-1 text-[10px] font-semibold text-[#F7F3E6]">
                {pendingProposalsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Ustawienia, kopia zapasowa i eksport"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]"
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setPersonaMenuOpen((v) => !v)}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#1F1E1B] px-2.5 text-xs font-medium text-[#F7F3E6]"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span className="hidden max-w-[84px] truncate sm:inline">
                {currentUser.displayName.split(' ')[0]}
              </span>
              <ChevronDown className="h-3 w-3 opacity-75" />
            </button>

            {personaMenuOpen && (
              <div className="spatial-glass-elevated absolute right-0 top-11 z-40 w-64 rounded-2xl p-2">
                <p className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#8A867B]">
                  Zalogowany profil
                </p>
                <div className="px-2.5 pb-2 text-xs font-medium text-[#1F1E1B]">
                  {currentUser.displayName}
                  <span className="block text-[11px] text-[#8A867B]">
                    {currentUser.email}
                  </span>
                </div>

                {sandboxPersonas && onSwitchSandboxPersona && (
                  <>
                    <div className="my-1 h-px bg-[#1F1E1B]/10" />
                    <p className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#57544C]">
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
                            ? 'bg-[#1F1E1B] text-[#F7F3E6]'
                            : 'text-[#1F1E1B] hover:bg-[#1F1E1B]/8'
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

      {/* CINEMA TOUR SUBTITLE OVERLAY */}
      {tourActive && activeTourStop && (
        <div className="pointer-events-auto fixed bottom-22 left-1/2 z-20 flex w-[92vw] max-w-lg -translate-x-1/2 items-center justify-between gap-3 rounded-2xl px-4 py-3 spatial-glass-elevated">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A867B]">
              Lot Drona • Pokolenie {activeTourStop.generation + 1} ({activeTourStop.stepIndex + 1}/{activeTourStop.totalSteps})
            </p>
            <p className="truncate text-sm font-semibold text-[#1F1E1B]">
              {activeTourStop.person.firstName} {activeTourStop.person.lastName}
              {activeTourStop.kinshipLabel ? ` • ${activeTourStop.kinshipLabel}` : ''}
            </p>
            <p className="text-[11px] text-[#57544C]">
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
              className="flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#1F1E1B] px-3 text-xs font-medium text-[#F7F3E6]"
            >
              Dalej
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* TOP-LEFT MICRO FLIGHT HINT (Desktop, never overlaps bottom dock) */}
      <div className="pointer-events-none fixed top-[74px] left-4 z-10 hidden rounded-full px-3 py-1 text-[11px] font-medium text-[#57544C] spatial-glass lg:block">
        LPM: obrót • PPM / WASD: lot drona • Kliknij klocek 3D: zbliżenie
      </div>

      {/* BOTTOM-CENTER FLOATING CINEMA DRONE DOCK */}
      <nav
        className={cn(
          'pointer-events-auto fixed bottom-3 left-1/2 z-20 flex w-max max-w-[95vw] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-[22px] px-2 py-1.5 transition-all duration-300 no-scrollbar spatial-glass-elevated sm:bottom-4 sm:gap-1.5 sm:px-2.5',
          personPanelOpen && 'md:left-[calc(50%-235px)]'
        )}
      >
        {/* Sculpture Mode Switch */}
        <div className="flex shrink-0 items-center gap-1 rounded-2xl bg-[#EFE9D6]/85 p-0.5">
          <SpatialPill
            active={sculptureMode === 'tree'}
            onClick={() => onChangeSculptureMode('tree')}
            className="!min-h-[34px] !px-2.5 !text-[11px]"
          >
            <Trees className="h-3.5 w-3.5" />
            Drzewo 3D
          </SpatialPill>
          <SpatialPill
            active={sculptureMode === 'terrace'}
            onClick={() => onChangeSculptureMode('terrace')}
            className="!min-h-[34px] !px-2.5 !text-[11px]"
          >
            <Layers className="h-3.5 w-3.5" />
            Makieta 3D
          </SpatialPill>
        </div>

        <div className="h-5 w-px shrink-0 bg-[#1F1E1B]/12" />

        <button
          type="button"
          onClick={onToggleTour}
          className={cn(
            'flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors',
            tourActive
              ? 'bg-[#1F1E1B] text-[#F7F3E6]'
              : 'text-[#1F1E1B] hover:bg-[#1F1E1B]/8'
          )}
        >
          {tourActive ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span className="whitespace-nowrap">{tourActive ? 'Stop lot' : 'Lot drona'}</span>
        </button>

        <button
          type="button"
          onClick={onResetOverview}
          title="Wróć do pełnego kadru 3D"
          className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span className="hidden whitespace-nowrap sm:inline">Kadr całości</span>
        </button>

        <button
          type="button"
          onClick={onOpenKinship}
          className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
        >
          <GitBranch className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">Relacje 3D</span>
        </button>

        <button
          type="button"
          onClick={onOpenTimeline}
          className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">Kronika</span>
        </button>

        <button
          type="button"
          onClick={onOpenStats}
          className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-[#57544C] hover:bg-[#1F1E1B]/8 hover:text-[#1F1E1B]"
        >
          <Users className="h-3.5 w-3.5" />
          <span className="hidden whitespace-nowrap sm:inline">Ród</span>
        </button>
      </nav>
    </>
  );
}
