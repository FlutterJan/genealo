'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { GitBranch, X } from 'lucide-react';
import { AuthGate } from '@/components/auth/AuthGateModal';
import { CreateTreeModal } from '@/components/auth/CreateTreeModal';
import { GenealoModals } from '@/components/GenealoModals';
import { BottomFloatingDock } from '@/components/hud/BottomFloatingDock';
import { CommandSearchModal } from '@/components/hud/CommandSearchModal';
import { GenerationScaleRail } from '@/components/hud/GenerationScaleRail';
import { TimelineScrubberBar } from '@/components/hud/TimelineScrubberBar';
import { TopEditorialBar } from '@/components/hud/TopEditorialBar';
import { PersonSpatialSheet } from '@/components/profile/PersonSpatialSheet';
import type { DroneFlightCommand } from '@/components/world3d/DroneCameraRig';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import { useGenealoTreeState } from '@/hooks/useGenealoTreeState';
import { tactileSfx } from '@/lib/audio/tactile-sfx';
import { calculateKinship, type KinshipResult } from '@/lib/graph/kinship';
import {
  resolveBranchTargetPersonId,
  type SculptureLayoutMode,
  type Vec3,
} from '@/lib/graph/layout3d';

const FamilyWorld3D = dynamic(
  () =>
    import('@/components/world3d/FamilyWorld3D').then((m) => m.FamilyWorld3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#F4EFE6]">
        <p className="font-serif text-xl text-[#595149]">
          Przygotowywanie sceny...
        </p>
      </div>
    ),
  }
);

export function GenealoApp() {
  const state = useGenealoTreeState();
  const {
    repo,
    user,
    setUser,
    authReady,
    trees,
    snapshot,
    graphData,
    treeLayout,
    terraceLayout,
    chronology,
    egoPersonId,
    setEgoPersonId,
    toast,
  } = state;

  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [magnetPersonId, setMagnetPersonId] = useState<string | null>(null);
  const [activeGenOverride, setActiveGenOverride] = useState<number | null>(null);
  const [sculptureMode, setSculptureMode] =
    useState<SculptureLayoutMode>('tree');
  const [mood, setMood] = useState<SceneMood>('studio');
  const [soundMuted, setSoundMuted] = useState(false);

  // Interactive 3D Timeline Mode ("Żywa Kronika 3D")
  const [timelineActive, setTimelineActive] = useState(false);
  const [timelineYear, setTimelineYear] = useState<number>(2026);
  const [timelinePlaying, setTimelinePlaying] = useState(false);

  // Camera flight command
  const flightCounterRef = useRef(1);
  const [flightCommand, setFlightCommand] =
    useState<DroneFlightCommand | null>(null);

  // Modals & Command palette
  const [searchOpen, setSearchOpen] = useState(false);
  const [createTreeOpen, setCreateTreeOpen] = useState(false);
  const [addRelativeAnchorId, setAddRelativeAnchorId] = useState<string | null>(null);
  const [kinshipModalOpen, setKinshipModalOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [proposalsModalOpen, setProposalsModalOpen] = useState(false);
  const [anniversariesModalOpen, setAnniversariesModalOpen] = useState(false);
  const [activeKinship, setActiveKinship] = useState<KinshipResult | null>(null);

  // Global Cmd/Ctrl+K shortcut for instant search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Advance Live 3D Timeline smoothly when playing (~5 years/sec)
  useEffect(() => {
    if (!timelineActive || !timelinePlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setTimelineYear((prev) => {
        const next = prev + dt * 5.2;
        if (next >= chronology.maxYear) {
          setTimelinePlaying(false);
          return chronology.maxYear;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [timelineActive, timelinePlaying, chronology.maxYear]);

  const activeLayout = sculptureMode === 'terrace' ? terraceLayout : treeLayout;

  const flyToPerson = useCallback(
    (personId: string) => {
      const pLayout = activeLayout.persons.get(personId);
      if (!pLayout) return;
      setFlightCommand({
        id: ++flightCounterRef.current,
        kind: 'person',
        personId,
        position: pLayout.position,
        rotationY: pLayout.rotationY,
      });
    },
    [activeLayout]
  );

  const flyToOverview = useCallback((modeOverride?: SculptureLayoutMode) => {
    setMagnetPersonId(null);
    setActiveGenOverride(null);
    setFlightCommand({
      id: ++flightCounterRef.current,
      kind: 'overview',
      mode: modeOverride,
    });
  }, []);

  const storyCountsByPersonId = useMemo(() => {
    const map = new Map<string, number>();
    if (!snapshot) return map;
    for (const e of snapshot.entries) {
      map.set(e.personId, (map.get(e.personId) ?? 0) + 1);
    }
    for (const m of snapshot.media) {
      map.set(m.personId, (map.get(m.personId) ?? 0) + 1);
    }
    return map;
  }, [snapshot]);

  const generationCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const [g, ids] of activeLayout.generationOrder.entries()) {
      map.set(g, ids.length);
    }
    return map;
  }, [activeLayout]);

  const selectedPerson = useMemo(
    () => snapshot?.persons.find((p) => p.id === selectedPersonId) ?? null,
    [snapshot, selectedPersonId]
  );
  const focusedPerson = useMemo(() => {
    const id = selectedPersonId ?? magnetPersonId;
    return id ? snapshot?.persons.find((p) => p.id === id) ?? null : null;
  }, [snapshot, selectedPersonId, magnetPersonId]);

  const selectedKinshipLabel = useMemo(() => {
    if (!snapshot || !selectedPerson || !egoPersonId) return undefined;
    return calculateKinship(graphData, egoPersonId, selectedPerson.id)?.label;
  }, [snapshot, selectedPerson, egoPersonId, graphData]);

  const activeGeneration = useMemo(() => {
    if (activeGenOverride !== null) return activeGenOverride;
    const id = selectedPersonId ?? magnetPersonId;
    return id ? activeLayout.persons.get(id)?.generation ?? null : null;
  }, [activeGenOverride, selectedPersonId, magnetPersonId, activeLayout]);

  const addRelativeAnchor = useMemo(
    () => snapshot?.persons.find((p) => p.id === addRelativeAnchorId) ?? null,
    [snapshot, addRelativeAnchorId]
  );
  const pendingProposalsCount = useMemo(
    () => snapshot?.proposals.filter((p) => p.status === 'pending').length ?? 0,
    [snapshot]
  );
  const upcomingEventsCount = useMemo(
    () =>
      snapshot?.entries.filter(
        (e) => (e.category === 'birth_date' || e.category === 'anniversary') && Boolean(e.eventDate)
      ).length ?? 0,
    [snapshot]
  );

  const kinshipPersonSet = useMemo(
    () => (activeKinship ? new Set(activeKinship.pathPersonIds) : null),
    [activeKinship]
  );
  const kinshipUnionSet = useMemo(
    () => (activeKinship ? new Set(activeKinship.pathUnionIds) : null),
    [activeKinship]
  );

  if (!authReady) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#F4EFE6] p-6">
        <p className="font-serif text-xl text-[#595149]">Ładowanie genealo...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthGate
        mode={repo.mode}
        onAuthenticated={(u) => setUser(u)}
        onSelectSandboxPersona={async (uid) => {
          setSelectedPersonId(null);
          setActiveKinship(null);
          await state.handleSwitchSandboxPersona(uid);
        }}
      />
    );
  }

  if (!snapshot) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-[#F4EFE6] p-6 text-center">
        <div className="spatial-glass-elevated max-w-md rounded-[28px] p-8">
          <h1 className="font-serif text-3xl font-semibold text-[#211B18]">
            Witaj, {user.displayName}
          </h1>
          <p className="mt-2 text-sm text-[#595149]">
            Utwórz swoje pierwsze drzewo rodzinne albo otwórz link zaproszenia.
          </p>
          <button
            type="button"
            onClick={() => setCreateTreeOpen(true)}
            className="mt-5 cursor-pointer rounded-full bg-[#2C221E] px-6 py-3 text-sm font-medium text-[#F4EFE6]"
          >
            Utwórz pierwsze drzewo
          </button>
        </div>
        <CreateTreeModal
          open={createTreeOpen}
          onClose={() => setCreateTreeOpen(false)}
          onCreate={state.handleCreateTree}
          defaultName={user.displayName}
        />
      </main>
    );
  }

  const theme = MOOD_THEMES[mood];
  const isNight = mood === 'night';

  const jumpToPerson = (id: string) => {
    setActiveGenOverride(null);
    setSelectedPersonId(id);
    setMagnetPersonId(id);
    tactileSfx.playSelectChime();
    flyToPerson(id);
  };

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden transition-colors duration-700"
      style={{ backgroundColor: theme.horizonHex }}
    >
      <TopEditorialBar
        trees={trees}
        activeTree={snapshot.tree}
        persons={snapshot.persons}
        currentUser={user}
        egoPersonId={egoPersonId}
        mood={mood}
        soundMuted={soundMuted}
        pendingProposalsCount={pendingProposalsCount}
        upcomingEventsCount={upcomingEventsCount}
        sandboxPersonas={repo.listSandboxPersonas?.()}
        onSelectTree={async (id) => {
          setSelectedPersonId(null);
          setMagnetPersonId(null);
          setActiveKinship(null);
          await state.handleSelectTree(id);
        }}
        onOpenCreateTree={() => setCreateTreeOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onChangeMood={(nextMood) => {
          setMood(nextMood);
          tactileSfx.playMagicChord();
        }}
        onToggleSound={() => {
          const next = !soundMuted;
          setSoundMuted(next);
          tactileSfx.setMuted(next);
        }}
        onChangeEgo={(id) => {
          setEgoPersonId(id);
          setMagnetPersonId(id);
          flyToPerson(id);
        }}
        onOpenProposals={() => setProposalsModalOpen(true)}
        onOpenAnniversaries={() => setAnniversariesModalOpen(true)}
        onOpenStats={() => setStatsModalOpen(true)}
        onOpenTimelineModal={() => setTimelineModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onSwitchSandboxPersona={async (uid) => {
          setSelectedPersonId(null);
          setActiveKinship(null);
          await state.handleSwitchSandboxPersona(uid);
        }}
      />

      <GenerationScaleRail
        maxGeneration={activeLayout.maxGeneration}
        activeGeneration={activeGeneration}
        generationCounts={generationCounts}
        sculptureMode={sculptureMode}
        isNight={isNight}
        onSelectGeneration={(gen) => {
          setActiveGenOverride(gen);
          tactileSfx.playMagneticSnap(1.06);
          const genIds = activeLayout.generationOrder.get(gen) ?? [];
          const bestId = genIds[0] ?? null;
          if (bestId) {
            setMagnetPersonId(bestId);
            if (selectedPersonId) {
              setSelectedPersonId(bestId);
            }
          }
          setFlightCommand({
            id: ++flightCounterRef.current,
            kind: 'generation',
            generation: gen,
          });
        }}
      />

      {/* Full-bleed WebGL 3D Luxury Heritage Experience */}
      <main className="h-full w-full">
        <FamilyWorld3D
          persons={snapshot.persons}
          unions={snapshot.unions}
          unionChildren={snapshot.unionChildren}
          treeLayout={treeLayout}
          terraceLayout={terraceLayout}
          chronology={chronology}
          mode={sculptureMode}
          mood={mood}
          personPanelOpen={Boolean(selectedPerson)}
          timelineActive={timelineActive}
          timelineYear={timelineYear}
          timelinePlaying={timelinePlaying}
          storyCountsByPersonId={storyCountsByPersonId}
          egoPersonId={egoPersonId}
          selectedPersonId={selectedPersonId}
          magnetPersonId={magnetPersonId}
          kinshipHighlightPersonIds={kinshipPersonSet}
          kinshipHighlightUnionIds={kinshipUnionSet}
          flightCommand={flightCommand}
          onMagnetSnap={(pid) => {
            setMagnetPersonId(pid);
            if (pid !== null && activeGenOverride !== null) {
              const g = activeLayout.persons.get(pid)?.generation ?? null;
              if (g === activeGenOverride) {
                setActiveGenOverride(null);
              }
            }
          }}
          onSelectPerson={jumpToPerson}
          onSelectBranch={(branch) => {
            const destId = resolveBranchTargetPersonId(
              branch,
              snapshot.unions,
              selectedPersonId ?? magnetPersonId
            );
            if (destId) {
              setActiveGenOverride(null);
              setMagnetPersonId(destId);
              if (selectedPersonId) setSelectedPersonId(destId);
              tactileSfx.playMagneticSnap(1.06);
              flyToPerson(destId);
            }
          }}
        />
      </main>

      {/* Active Kinship Highlight Banner (warm champagne gold) */}
      {activeKinship && !timelineActive && (
        <div
          className={`pointer-events-auto fixed bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 ${
            isNight
              ? 'spatial-glass-night-elevated text-[#F4EFE6]'
              : 'spatial-glass-elevated text-[#211B18]'
          }`}
        >
          <GitBranch className="h-4 w-4 text-[#C9A462]" />
          <span className="text-xs font-semibold">
            {activeKinship.label} ({activeKinship.civilDegree}. stopień)
          </span>
          <button
            type="button"
            onClick={() => setActiveKinship(null)}
            aria-label="Wyłącz podświetlenie ścieżki"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-current/10 hover:bg-current/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <TimelineScrubberBar
        open={timelineActive}
        chronology={chronology}
        year={timelineYear}
        playing={timelinePlaying}
        isNight={isNight}
        personPanelOpen={Boolean(selectedPerson)}
        onChangeYear={(y) => {
          setTimelinePlaying(false);
          setTimelineYear(y);
        }}
        onTogglePlay={() => {
          if (timelineYear >= chronology.maxYear - 0.5) {
            setTimelineYear(chronology.minYear);
          }
          setTimelinePlaying((v) => !v);
        }}
        onOpenFullList={() => setTimelineModalOpen(true)}
        onClose={() => {
          setTimelinePlaying(false);
          setTimelineActive(false);
          flyToOverview();
        }}
      />

      <BottomFloatingDock
        sculptureMode={sculptureMode}
        timelineActive={timelineActive}
        isNight={isNight}
        personPanelOpen={Boolean(selectedPerson)}
        focusedPerson={focusedPerson}
        onChangeSculptureMode={(nextMode) => {
          setSculptureMode(nextMode);
          tactileSfx.playMagneticSnap(1.05);
          flyToOverview(nextMode);
        }}
        onToggleTimeline={() => {
          if (timelineActive) {
            setTimelinePlaying(false);
            setTimelineActive(false);
            flyToOverview();
          } else {
            setSelectedPersonId(null);
            setTimelineYear(chronology.minYear + 2);
            setTimelineActive(true);
            setTimelinePlaying(true);
            tactileSfx.playMagicChord();
          }
        }}
        onOpenKinship={() => setKinshipModalOpen(true)}
        onResetOverview={() => {
          setSelectedPersonId(null);
          flyToOverview();
        }}
        onOpenAddRelative={(id) => setAddRelativeAnchorId(id)}
        onOpenProfile={jumpToPerson}
      />

      <CommandSearchModal
        open={searchOpen}
        persons={snapshot.persons}
        isNight={isNight}
        onClose={() => setSearchOpen(false)}
        onSelectPerson={jumpToPerson}
      />

      <PersonSpatialSheet
        person={selectedPerson}
        tree={snapshot.tree}
        members={snapshot.members}
        invites={snapshot.invites}
        persons={snapshot.persons}
        unions={snapshot.unions}
        unionChildren={snapshot.unionChildren}
        entries={snapshot.entries}
        media={snapshot.media}
        proposals={snapshot.proposals}
        currentUser={user}
        kinshipLabel={selectedKinshipLabel}
        isNight={isNight}
        onClose={() => setSelectedPersonId(null)}
        onOpenAddRelative={(id) => setAddRelativeAnchorId(id)}
        onUpdatePerson={state.handleUpdatePerson}
        onDeletePerson={async (id) => {
          await state.handleDeletePerson(id);
          setSelectedPersonId(null);
          if (magnetPersonId === id) setMagnetPersonId(null);
        }}
        onUpdateUnion={state.handleUpdateUnion}
        onAddEntry={state.handleAddEntry}
        onUpdateEntry={state.handleUpdateEntry}
        onDeleteEntry={state.handleDeleteEntry}
        onUploadMedia={state.handleUploadMedia}
        onDeleteMedia={state.handleDeleteMedia}
        onResolveProposal={state.handleResolveProposal}
        onCreateInvite={async (personId) => {
          const inv = await repo.createClaimInvite(snapshot.tree.id, user, personId);
          await state.refreshActiveTree();
          return inv;
        }}
      />

      <GenealoModals
        repoMode={repo.mode}
        snapshot={snapshot}
        user={user}
        egoPersonId={egoPersonId}
        createTreeOpen={createTreeOpen}
        addRelativeAnchor={addRelativeAnchor}
        kinshipModalOpen={kinshipModalOpen}
        statsModalOpen={statsModalOpen}
        timelineModalOpen={timelineModalOpen}
        settingsModalOpen={settingsModalOpen}
        printModalOpen={printModalOpen}
        proposalsModalOpen={proposalsModalOpen}
        anniversariesModalOpen={anniversariesModalOpen}
        hasResetSandbox={Boolean(repo.resetSandboxDemo)}
        onCloseCreateTree={() => setCreateTreeOpen(false)}
        onCloseAddRelative={() => setAddRelativeAnchorId(null)}
        onCloseKinship={() => setKinshipModalOpen(false)}
        onCloseStats={() => setStatsModalOpen(false)}
        onCloseTimeline={() => setTimelineModalOpen(false)}
        onCloseSettings={() => setSettingsModalOpen(false)}
        onClosePrint={() => setPrintModalOpen(false)}
        onCloseProposals={() => setProposalsModalOpen(false)}
        onCloseAnniversaries={() => setAnniversariesModalOpen(false)}
        onOpenPrint={() => setPrintModalOpen(true)}
        onCreateTree={state.handleCreateTree}
        onAddRelative={async (input) => {
          const created = await state.handleAddRelative(input);
          if (created) {
            setSelectedPersonId(created.id);
            setMagnetPersonId(created.id);
          }
        }}
        onHighlightPath={(res) => {
          setActiveKinship(res);
          if (res) {
            tactileSfx.playMagicChord();
            setSelectedPersonId(null);
            const pts = res.pathPersonIds
              .map((pid) => activeLayout.persons.get(pid)?.position)
              .filter((pt): pt is Vec3 => Boolean(pt));
            if (pts.length > 0) {
              setFlightCommand({
                id: ++flightCounterRef.current,
                kind: 'path',
                points: pts,
              });
            }
          }
        }}
        onResolveProposal={state.handleResolveProposal}
        onUpdateSettings={state.handleUpdateTreeSettings}
        onImportTree={async (payload) => {
          const imported = await state.handleImportTree(payload);
          setSelectedPersonId(null);
          setMagnetPersonId(null);
          return imported;
        }}
        onResetSandbox={async () => {
          await state.handleResetSandbox();
          setSelectedPersonId(null);
          setMagnetPersonId(null);
        }}
        onJumpToPerson={jumpToPerson}
      />

      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#2C221E] px-4 py-2 text-xs font-medium text-[#F4EFE6] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
