'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Cake,
  ChevronDown,
  Clock,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Sun,
  Sunset,
  Moon,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import type { Person, Tree, UserIdentity } from '@/types/domain';

interface TopEditorialBarProps {
  trees: Tree[];
  activeTree: Tree;
  persons: Person[];
  currentUser: UserIdentity;
  egoPersonId: string;
  mood: SceneMood;
  soundMuted: boolean;
  pendingProposalsCount: number;
  upcomingEventsCount: number;
  sandboxPersonas?: UserIdentity[];
  onSelectTree: (treeId: string) => void;
  onOpenCreateTree: () => void;
  onOpenSearch: () => void;
  onChangeMood: (mood: SceneMood) => void;
  onToggleSound: () => void;
  onChangeEgo: (personId: string) => void;
  onOpenProposals: () => void;
  onOpenAnniversaries: () => void;
  onOpenStats: () => void;
  onOpenTimelineModal: () => void;
  onOpenSettings: () => void;
  onSwitchSandboxPersona?: (uid: string) => void;
}

export function TopEditorialBar({
  trees,
  activeTree,
  persons,
  currentUser,
  egoPersonId,
  mood,
  soundMuted,
  pendingProposalsCount,
  upcomingEventsCount,
  sandboxPersonas,
  onSelectTree,
  onOpenCreateTree,
  onOpenSearch,
  onChangeMood,
  onToggleSound,
  onChangeEgo,
  onOpenProposals,
  onOpenAnniversaries,
  onOpenStats,
  onOpenTimelineModal,
  onOpenSettings,
  onSwitchSandboxPersona,
}: TopEditorialBarProps) {
  const [treeMenuOpen, setTreeMenuOpen] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [personaOpen, setPersonaOpen] = useState(false);

  const barRef = useRef<HTMLElement>(null);
  const isNight = mood === 'night';
  const glassClass = isNight
    ? 'spatial-glass-night text-[#F4EFE6]'
    : 'spatial-glass text-[#211B18]';
  const dropdownClass = isNight
    ? 'spatial-glass-night-elevated text-[#F4EFE6]'
    : 'spatial-glass-elevated text-[#211B18]';

  // Close menus on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) {
        setTreeMenuOpen(false);
        setOverflowOpen(false);
        setPersonaOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const initials = currentUser.displayName
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      ref={barRef}
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between gap-1.5 px-2.5 py-2.5 sm:gap-2 sm:px-5 sm:py-4"
    >
      {/* Left: Subtle Editorial Brand + Clickable Tree Selector with Count */}
      <div className="pointer-events-auto relative flex min-w-0 items-center">
        <button
          type="button"
          onClick={() => {
            setTreeMenuOpen((v) => !v);
            setOverflowOpen(false);
            setPersonaOpen(false);
          }}
          className={cn(
            'flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 transition-all sm:h-11 sm:gap-3 sm:px-4',
            glassClass
          )}
        >
          <span className="font-serif text-[19px] font-semibold tracking-[-0.02em] leading-none sm:text-[20px]">
            genealo
          </span>
          <span
            className={cn(
              'hidden h-3.5 w-px sm:inline-block',
              isNight ? 'bg-[#E5C17B]/25' : 'bg-[#211B18]/14'
            )}
          />
          <span className="hidden max-w-[160px] truncate text-xs font-medium opacity-85 sm:inline sm:max-w-[200px]">
            {activeTree.name}
          </span>
          <span
            className={cn(
              'hidden rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-block',
              isNight
                ? 'bg-[#E5C17B]/16 text-[#E5C17B]'
                : 'bg-[#211B18]/7 text-[#595149]'
            )}
          >
            {persons.length}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-55" />
        </button>

        <AnimatePresence>
          {treeMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className={cn(
                'absolute top-13 left-0 z-40 w-64 rounded-2xl p-1.5',
                dropdownClass
              )}
            >
              <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] opacity-55">
                Twoje drzewa
              </p>
              {trees.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTree(t.id);
                    setTreeMenuOpen(false);
                  }}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors',
                    t.id === activeTree.id
                      ? isNight
                        ? 'bg-[#E5C17B]/18 font-semibold text-[#E5C17B]'
                        : 'bg-[#211B18] font-medium text-[#F4EFE6]'
                      : isNight
                        ? 'hover:bg-white/8'
                        : 'hover:bg-[#211B18]/6'
                  )}
                >
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
              <div
                className={cn(
                  'my-1 h-px',
                  isNight ? 'bg-white/10' : 'bg-[#211B18]/8'
                )}
              />
              <button
                type="button"
                onClick={() => {
                  setTreeMenuOpen(false);
                  onOpenCreateTree();
                }}
                className={cn(
                  'flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors',
                  isNight
                    ? 'text-[#E5C17B] hover:bg-white/8'
                    : 'text-[#8C6A2E] hover:bg-[#211B18]/6'
                )}
              >
                <Plus className="h-3.5 w-3.5" />
                Utwórz nowe drzewo
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right: Ultra-clean 4-item capsule (fits comfortably on 390px mobile!) */}
      <div
        className={cn(
          'pointer-events-auto flex h-10 shrink-0 items-center gap-0.5 rounded-full px-1 sm:h-11 sm:gap-1.5 sm:px-2',
          glassClass
        )}
      >
        {/* 1. Compact Search / ⌘K trigger */}
        <button
          type="button"
          onClick={onOpenSearch}
          title="Szukaj osoby (⌘K)"
          className={cn(
            'flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs transition-colors',
            isNight
              ? 'text-[#E8DEC8] hover:bg-white/10'
              : 'text-[#595149] hover:bg-[#211B18]/6 hover:text-[#211B18]'
          )}
        >
          <Search className="h-3.5 w-3.5" />
          <kbd className="hidden rounded border border-current/20 px-1.5 py-0.5 font-sans text-[10px] opacity-65 sm:inline">
            ⌘K
          </kbd>
        </button>

        {/* 2. 3-icon Mood Switcher (Sun / Sunset / Moon) */}
        <div
          role="group"
          aria-label="Nastrój oświetlenia"
          className={cn(
            'flex items-center rounded-full p-0.5',
            isNight ? 'bg-white/8' : 'bg-[#211B18]/6'
          )}
        >
          {(
            [
              { id: 'studio', icon: Sun },
              { id: 'sunset', icon: Sunset },
              { id: 'night', icon: Moon },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mood === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeMood(item.id)}
                title={MOOD_THEMES[item.id].label}
                aria-label={MOOD_THEMES[item.id].label}
                className={cn(
                  'flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-all',
                  active
                    ? item.id === 'night'
                      ? 'bg-[#E5C17B] text-[#14171D] shadow-sm'
                      : 'bg-[#2C221E] text-[#F4EFE6] shadow-sm'
                    : 'opacity-60 hover:opacity-100'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            );
          })}
        </div>

        {/* 3. ••• Overflow Menu (with subtle gold notification dot) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setOverflowOpen((v) => !v);
              setTreeMenuOpen(false);
              setPersonaOpen(false);
            }}
            aria-label="Więcej opcji"
            title="Więcej opcji i ustawienia"
            className={cn(
              'relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors',
              isNight
                ? 'text-[#E8DEC8] hover:bg-white/10'
                : 'text-[#595149] hover:bg-[#211B18]/6 hover:text-[#211B18]'
            )}
          >
            <MoreHorizontal className="h-4 w-4" />
            {pendingProposalsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#C9A462] ring-2 ring-[#F4EFE6] dark:ring-[#13171F]" />
            )}
          </button>

          <AnimatePresence>
            {overflowOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className={cn(
                  'absolute top-11 right-0 z-40 w-64 rounded-2xl p-2',
                  dropdownClass
                )}
              >
                <label className="block px-2.5 pt-1 pb-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.12em] opacity-55">
                    Perspektywa pokrewieństwa (Od:)
                  </span>
                  <select
                    value={egoPersonId}
                    onChange={(e) => {
                      onChangeEgo(e.target.value);
                      setOverflowOpen(false);
                    }}
                    className={cn(
                      'mt-1 w-full cursor-pointer rounded-xl border px-2.5 py-1.5 text-xs font-medium focus:outline-none',
                      isNight
                        ? 'border-white/12 bg-[#1A2029] text-[#F4EFE6]'
                        : 'border-[#211B18]/12 bg-[#FAF6EE] text-[#211B18]'
                    )}
                  >
                    {persons.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.firstName} {p.lastName}
                      </option>
                    ))}
                  </select>
                </label>

                <div
                  className={cn(
                    'my-1 h-px',
                    isNight ? 'bg-white/10' : 'bg-[#211B18]/8'
                  )}
                />

                {[
                  {
                    icon: Bell,
                    label: 'Propozycje zmian',
                    badge: pendingProposalsCount,
                    onClick: onOpenProposals,
                  },
                  {
                    icon: Cake,
                    label: 'Urodziny i rocznice',
                    badge: upcomingEventsCount,
                    onClick: onOpenAnniversaries,
                  },
                  {
                    icon: Users,
                    label: 'Statystyki rodu',
                    onClick: onOpenStats,
                  },
                  {
                    icon: Clock,
                    label: 'Lista wydarzeń kroniki',
                    onClick: onOpenTimelineModal,
                  },
                  {
                    icon: soundMuted ? VolumeX : Volume2,
                    label: soundMuted ? 'Włącz dźwięk' : 'Wycisz dźwięk',
                    onClick: onToggleSound,
                  },
                  {
                    icon: Settings2,
                    label: 'Ustawienia, GEDCOM i PDF',
                    onClick: onOpenSettings,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        item.onClick();
                        setOverflowOpen(false);
                      }}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors',
                        isNight
                          ? 'hover:bg-white/8'
                          : 'hover:bg-[#211B18]/6'
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-3.5 w-3.5 opacity-70" />
                        {item.label}
                      </span>
                      {item.badge ? (
                        <span className="rounded-full bg-[#C9A462] px-1.5 py-0.5 text-[10px] font-bold text-[#1B1612]">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 4. Active Persona Avatar Switcher */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setPersonaOpen((v) => !v);
              setTreeMenuOpen(false);
              setOverflowOpen(false);
            }}
            title={`Aktywna persona: ${currentUser.displayName}`}
            className="flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#C9A462]/70 bg-[#2C221E] text-[10px] font-semibold text-[#F4EFE6] transition-transform active:scale-95"
          >
            {currentUser.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              initials
            )}
          </button>

          <AnimatePresence>
            {personaOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className={cn(
                  'absolute top-11 right-0 z-40 w-64 rounded-2xl p-2',
                  dropdownClass
                )}
              >
                <p className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] opacity-55">
                  Aktywny profil
                </p>
                <div className="px-2.5 pt-1 pb-2">
                  <p className="text-xs font-semibold">{currentUser.displayName}</p>
                  <p className="text-[11px] opacity-60">{currentUser.email}</p>
                </div>

                {sandboxPersonas && onSwitchSandboxPersona && (
                  <>
                    <div
                      className={cn(
                        'my-1 h-px',
                        isNight ? 'bg-white/10' : 'bg-[#211B18]/8'
                      )}
                    />
                    <p className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] opacity-65">
                      <Sparkles className="h-3 w-3 text-[#C9A462]" />
                      Testuj prywatność jako:
                    </p>
                    {sandboxPersonas.map((sp) => (
                      <button
                        key={sp.uid}
                        type="button"
                        onClick={() => {
                          onSwitchSandboxPersona(sp.uid);
                          setPersonaOpen(false);
                        }}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                          sp.uid === currentUser.uid
                            ? isNight
                              ? 'bg-[#E5C17B] font-semibold text-[#15181E]'
                              : 'bg-[#2C221E] font-medium text-[#F4EFE6]'
                            : isNight
                              ? 'hover:bg-white/8'
                              : 'hover:bg-[#211B18]/6'
                        )}
                      >
                        <span className="h-6 w-6 shrink-0 overflow-hidden rounded-full border border-[#C9A462]/50">
                          {sp.avatarUrl ? (
                            <img
                              src={sp.avatarUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </span>
                        <span className="truncate">{sp.displayName}</span>
                      </button>
                    ))}
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
