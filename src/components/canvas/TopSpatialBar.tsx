'use client';

import React, { useMemo, useState } from 'react';
import {
  Bell,
  Cake,
  ChevronDown,
  Clock,
  Compass,
  GitBranch,
  Layers,
  PlusCircle,
  Search,
  Settings2,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SpatialPill } from '@/components/spatial/SpatialPill';
import type { CanvasViewMode } from '@/components/canvas/FamilyTreeCanvas';
import type { Person, Tree, UserIdentity } from '@/types/domain';

interface TopSpatialBarProps {
  trees: Tree[];
  activeTree: Tree;
  persons: Person[];
  currentUser: UserIdentity;
  egoPersonId: string;
  viewMode: CanvasViewMode;
  pendingProposalsCount: number;
  upcomingEventsCount: number;
  sandboxPersonas?: UserIdentity[];
  onSelectTree: (treeId: string) => void;
  onOpenCreateTree: () => void;
  onChangeViewMode: (mode: CanvasViewMode) => void;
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

export function TopSpatialBar({
  trees,
  activeTree,
  persons,
  currentUser,
  egoPersonId,
  viewMode,
  pendingProposalsCount,
  upcomingEventsCount,
  sandboxPersonas,
  onSelectTree,
  onOpenCreateTree,
  onChangeViewMode,
  onChangeEgo,
  onJumpToPerson,
  onOpenKinship,
  onOpenStats,
  onOpenTimeline,
  onOpenSettings,
  onOpenProposals,
  onOpenAnniversaries,
  onSwitchSandboxPersona,
}: TopSpatialBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [personaMenuOpen, setPersonaMenuOpen] = useState(false);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return persons
      .filter((p) =>
        `${p.firstName} ${p.lastName} ${p.maidenName ?? ''}`.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [persons, searchQuery]);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 p-3 sm:p-4">
      <div className="pointer-events-auto mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 rounded-[22px] px-3 py-2 spatial-glass">
        {/* Left: Brand + Tree Selector */}
        <div className="flex items-center gap-2">
          <span className="hidden rounded-xl bg-[#1F1E1B] px-2.5 py-1 text-xs font-semibold tracking-[0.08em] text-[#F7F3E6] sm:inline-block">
            genealo
          </span>

          <div className="relative flex items-center gap-1">
            <select
              aria-label="Wybierz drzewo rodzinne"
              value={activeTree.id}
              onChange={(e) => onSelectTree(e.target.value)}
              className="max-w-[132px] cursor-pointer truncate rounded-xl bg-[#EFE9D6]/75 px-2.5 py-1.5 text-xs font-semibold text-[#1F1E1B] focus:outline-none sm:max-w-[220px]"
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
          </div>
        </div>

        {/* Center: Search + Mode Toggle */}
        <div className="flex flex-1 items-center justify-center gap-2">
          <div className="relative w-full max-w-[230px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8A867B]" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Szukaj osoby..."
              className="h-9 w-full rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/90 pr-3 pl-8 text-xs text-[#1F1E1B] placeholder:text-[#8A867B] focus:border-[#1F1E1B]/35 focus:outline-none"
            />
            {searchOpen && searchResults.length > 0 && (
              <div className="spatial-glass-elevated absolute top-11 left-0 z-40 w-64 overflow-hidden rounded-2xl p-1.5">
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

          <div className="hidden items-center gap-1 rounded-xl border border-[#1F1E1B]/10 bg-[#EFE9D6]/65 p-0.5 md:flex">
            <SpatialPill
              active={viewMode === 'focus'}
              onClick={() => onChangeViewMode('focus')}
              className="!min-h-[30px] !px-2.5 !py-0.5"
            >
              <Compass className="h-3.5 w-3.5" />
              Fokus
            </SpatialPill>
            <SpatialPill
              active={viewMode === 'full'}
              onClick={() => onChangeViewMode('full')}
              className="!min-h-[30px] !px-2.5 !py-0.5"
            >
              <Layers className="h-3.5 w-3.5" />
              Mapa rodu
            </SpatialPill>
          </div>
        </div>

        {/* Right: Desktop quick tools + Ego + Persona/Profile */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenKinship}
            title="Kalkulator pokrewieństwa 3D"
            className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 px-2.5 text-xs font-medium text-[#1F1E1B] hover:bg-[#1F1E1B]/8 lg:inline-flex"
          >
            <GitBranch className="h-3.5 w-3.5 text-[#57544C]" />
            Relacje
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            title="Statystyki rodu"
            className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 px-2.5 text-xs font-medium text-[#1F1E1B] hover:bg-[#1F1E1B]/8 lg:inline-flex"
          >
            <Users className="h-3.5 w-3.5 text-[#57544C]" />
            Ród
          </button>

          <button
            type="button"
            onClick={onOpenTimeline}
            title="Kronika i oś czasu"
            className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 px-2.5 text-xs font-medium text-[#1F1E1B] hover:bg-[#1F1E1B]/8 lg:inline-flex"
          >
            <Clock className="h-3.5 w-3.5 text-[#57544C]" />
            Kronika
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Ustawienia, kopia zapasowa i eksport"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/80 text-[#57544C] hover:text-[#1F1E1B]"
          >
            <Settings2 className="h-4 w-4" />
          </button>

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

          {/* Ego switcher */}
          <select
            aria-label="Perspektywa (Ego)"
            value={egoPersonId}
            onChange={(e) => onChangeEgo(e.target.value)}
            title="Patrz z perspektywy wybranej osoby"
            className="hidden h-9 min-w-[110px] max-w-[150px] shrink-0 cursor-pointer truncate rounded-xl border border-[#1F1E1B]/10 bg-[#FAF6EA]/90 px-2.5 text-xs font-medium text-[#1F1E1B] xl:block"
          >
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                Od: {p.firstName}
              </option>
            ))}
          </select>

          {/* User / Sandbox Persona Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setPersonaMenuOpen((v) => !v)}
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#1F1E1B] px-2.5 text-xs font-medium text-[#F7F3E6]"
            >
              <UserCheck className="h-3.5 w-3.5" />
              <span className="hidden max-w-[96px] truncate sm:inline">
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
                  <span className="block text-[11px] text-[#8A867B]">{currentUser.email}</span>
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
      </div>
    </header>
  );
}
