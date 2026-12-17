'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { GitBranch, X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { getFirebaseBundle } from '@/lib/firebase/client';
import { tactileSfx } from '@/lib/audio/tactile-sfx';
import { getRepository } from '@/services';
import { calculateKinship, type KinshipResult } from '@/lib/graph/kinship';
import {
  computeWorld3DLayout,
  getMagneticNeighbors,
  resolveBranchTargetPersonId,
  type SculptureLayoutMode,
  type Vec3,
} from '@/lib/graph/layout3d';
import type {
  CameraControlMode,
  DroneFlightCommand,
} from '@/components/world3d/DroneCameraRig';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import {
  SpatialHud,
  type MagnetFocusHudInfo,
  type TourStopInfo,
} from '@/components/world3d/SpatialHud';
import { AuthGate } from '@/components/auth/AuthGateModal';
import { CreateTreeModal } from '@/components/auth/CreateTreeModal';
import { AddRelativeModal } from '@/components/canvas/AddRelativeModal';
import { PersonSpatialSheet } from '@/components/profile/PersonSpatialSheet';
import { ProposalsInboxModal } from '@/components/profile/ProposalsInboxModal';
import { AnniversariesModal } from '@/components/profile/AnniversariesModal';
import { TreeSettingsModal } from '@/components/profile/TreeSettingsModal';
import { PrintChronicleModal } from '@/components/profile/PrintChronicleModal';
import { KinshipExplorerModal } from '@/components/kinship/KinshipExplorerModal';
import { FamilyStatsModal } from '@/components/kinship/FamilyStatsModal';
import { FamilyTimelineModal } from '@/components/kinship/FamilyTimelineModal';
import type {
  AddRelativeInput,
  CreateTreeInput,
  ImportTreePayload,
  SaveEntryInput,
  SaveMediaInput,
  UpdatePersonInput,
  UpdateUnionInput,
} from '@/services/repository';
import type {
  PersonEntry,
  PlanTier,
  Tree,
  TreeSnapshot,
  UserIdentity,
} from '@/types/domain';

const FamilyWorld3D = dynamic(
  () =>
    import('@/components/world3d/FamilyWorld3D').then((m) => m.FamilyWorld3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#EDE5D2]">
        <p className="text-sm font-medium text-[#57544C]">
          Budowanie rzeźby drzewa 3D...
        </p>
      </div>
    ),
  }
);

export function GenealoApp() {
  const repo = useMemo(() => getRepository(), []);
  const [user, setUser] = useState<UserIdentity | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [trees, setTrees] = useState<Tree[]>([]);
  const [activeTreeId, setActiveTreeId] = useState<string>('');
  const [snapshot, setSnapshot] = useState<TreeSnapshot | null>(null);

  const [egoPersonId, setEgoPersonId] = useState<string>('');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [magnetPersonId, setMagnetPersonId] = useState<string | null>(null);
  const [sculptureMode, setSculptureMode] =
    useState<SculptureLayoutMode>('tree');
  const [controlMode, setControlMode] =
    useState<CameraControlMode>('pan');
  const [mood, setMood] = useState<SceneMood>('studio');
  const [soundMuted, setSoundMuted] = useState(false);
  const [showDragHint, setShowDragHint] = useState(true);

  // Drone camera & guided auto-tour state
  const flightCounterRef = useRef(1);
  const [flightCommand, setFlightCommand] =
    useState<DroneFlightCommand | null>(null);
  const [tourActive, setTourActive] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  // Modals
  const [createTreeOpen, setCreateTreeOpen] = useState(false);
  const [addRelativeAnchorId, setAddRelativeAnchorId] = useState<string | null>(
    null
  );
  const [kinshipModalOpen, setKinshipModalOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [proposalsModalOpen, setProposalsModalOpen] = useState(false);
  const [anniversariesModalOpen, setAnniversariesModalOpen] = useState(false);

  const [activeKinship, setActiveKinship] = useState<KinshipResult | null>(
    null
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  // Compute 3D sculpture / terrace layout purely from current graph
  const worldLayout = useMemo(() => {
    if (!snapshot) {
      return computeWorld3DLayout(
        { persons: [], unions: [], unionChildren: [] },
        sculptureMode
      );
    }
    return computeWorld3DLayout(
      {
        persons: snapshot.persons,
        unions: snapshot.unions,
        unionChildren: snapshot.unionChildren,
      },
      sculptureMode
    );
  }, [snapshot, sculptureMode]);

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
    for (const [g, ids] of worldLayout.generationOrder.entries()) {
      map.set(g, ids.length);
    }
    return map;
  }, [worldLayout]);

  const flyToPerson = useCallback(
    (personId: string) => {
      const pLayout = worldLayout.persons.get(personId);
      if (!pLayout) return;
      setShowDragHint(false);
      setFlightCommand({
        id: ++flightCounterRef.current,
        kind: 'person',
        personId,
        position: pLayout.position,
        rotationY: pLayout.rotationY,
      });
    },
    [worldLayout]
  );

  const flyToGeneration = useCallback((generation: number) => {
    setTourActive(false);
    setShowDragHint(false);
    setFlightCommand({
      id: ++flightCounterRef.current,
      kind: 'generation',
      generation,
    });
  }, []);

  const flyToOverview = useCallback(
    (modeOverride?: SculptureLayoutMode) => {
      setMagnetPersonId(null);
      setFlightCommand({
        id: ++flightCounterRef.current,
        kind: 'overview',
        boundsRadius: worldLayout.boundsRadius,
        maxGeneration: worldLayout.maxGeneration,
        mode: modeOverride ?? sculptureMode,
      });
    },
    [worldLayout.boundsRadius, worldLayout.maxGeneration, sculptureMode]
  );

  // Ordered chronological tour stops for "Lot drona"
  const tourStops = useMemo<TourStopInfo[]>(() => {
    if (!snapshot) return [];
    const graph = {
      persons: snapshot.persons,
      unions: snapshot.unions,
      unionChildren: snapshot.unionChildren,
    };
    const sorted = [...snapshot.persons].sort((a, b) => {
      const ga = worldLayout.persons.get(a.id)?.generation ?? 0;
      const gb = worldLayout.persons.get(b.id)?.generation ?? 0;
      if (ga !== gb) return ga - gb;
      return (a.birthYear ?? 9999) - (b.birthYear ?? 9999);
    });
    return sorted.map((person, idx) => ({
      person,
      generation: worldLayout.persons.get(person.id)?.generation ?? 0,
      stepIndex: idx,
      totalSteps: sorted.length,
      kinshipLabel: egoPersonId
        ? calculateKinship(graph, egoPersonId, person.id)?.label
        : undefined,
    }));
  }, [snapshot, worldLayout, egoPersonId]);

  useEffect(() => {
    if (!tourActive || tourStops.length === 0) return;
    const stop = tourStops[tourIndex % tourStops.length];
    flyToPerson(stop.person.id);

    const timer = setTimeout(() => {
      setTourIndex((prev) => (prev + 1) % tourStops.length);
    }, 3800);
    return () => clearTimeout(timer);
  }, [tourActive, tourIndex, tourStops, flyToPerson]);

  // Auth listener
  useEffect(() => {
    if (repo.mode === 'sandbox') {
      repo.getCurrentUser().then((u) => {
        setUser(u);
        setAuthReady(true);
      });
      return;
    }

    const { auth } = getFirebaseBundle();
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        setUser({
          uid: fbUser.uid,
          displayName:
            fbUser.displayName ||
            fbUser.email?.split('@')[0] ||
            'Członek rodziny',
          email: fbUser.email || '',
          avatarUrl: fbUser.photoURL || undefined,
        });
      } else {
        setUser(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [repo]);

  const loadSnapshot = useCallback(
    async (treeId: string, uid: string, preferredFocusId?: string) => {
      const snap = await repo.getTreeSnapshot(treeId, uid);
      setSnapshot(snap);

      const claimedPerson = snap.persons.find((p) => p.claimedByUid === uid);
      const fallbackId = claimedPerson?.id || snap.persons[0]?.id || '';
      setEgoPersonId((prev) =>
        snap.persons.some((p) => p.id === prev) ? prev : fallbackId
      );
      if (
        preferredFocusId &&
        snap.persons.some((p) => p.id === preferredFocusId)
      ) {
        setSelectedPersonId(preferredFocusId);
      }
    },
    [repo]
  );

  // Load trees when user changes
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function initTrees() {
      if (!user) return;
      const list = await repo.listTrees(user.uid);
      if (cancelled) return;
      setTrees(list);

      const params =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search)
          : null;
      const queryTree = params?.get('tree') || '';
      const queryFocus = params?.get('focus') || '';

      const targetTreeId = list.some((t) => t.id === queryTree)
        ? queryTree
        : list[0]?.id || '';

      setActiveTreeId(targetTreeId);
      if (targetTreeId) {
        await loadSnapshot(targetTreeId, user.uid, queryFocus || undefined);
      } else {
        setSnapshot(null);
      }
    }

    initTrees();
    return () => {
      cancelled = true;
    };
  }, [user, repo, loadSnapshot]);

  const refreshActiveTree = useCallback(async () => {
    if (!user || !activeTreeId) return;
    await loadSnapshot(activeTreeId, user.uid);
  }, [user, activeTreeId, loadSnapshot]);

  const handleSwitchSandboxPersona = async (uid: string) => {
    if (!repo.switchSandboxPersona) return;
    const nextUser = await repo.switchSandboxPersona(uid);
    setSelectedPersonId(null);
    setActiveKinship(null);
    setTourActive(false);
    setUser(nextUser);
    if (activeTreeId) {
      const snap = await repo.getTreeSnapshot(activeTreeId, nextUser.uid);
      setSnapshot(snap);
      const claimed = snap.persons.find((p) => p.claimedByUid === nextUser.uid);
      if (claimed) {
        setEgoPersonId(claimed.id);
      }
    }
    showToast(`Przełączono podgląd na: ${nextUser.displayName}`);
  };

  const handleCreateTree = async (input: CreateTreeInput) => {
    if (!user) return;
    const tree = await repo.createTree(user, input);
    const list = await repo.listTrees(user.uid);
    setTrees(list);
    setActiveTreeId(tree.id);
    await loadSnapshot(tree.id, user.uid);
    showToast(`Utworzono drzewo „${tree.name}”`);
  };

  const handleAddRelative = async (input: AddRelativeInput) => {
    if (!user || !activeTreeId) return;
    const { person } = await repo.addRelative(activeTreeId, user, input);
    await refreshActiveTree();
    setSelectedPersonId(person.id);
    setMagnetPersonId(person.id);
    tactileSfx.playMagicChord();
    showToast(`Dodano do drzewa: ${person.firstName} ${person.lastName}`);
  };

  const handleUpdatePerson = async (input: UpdatePersonInput) => {
    if (!user || !activeTreeId) return;
    const res = await repo.updatePersonOrPropose(activeTreeId, user, input);
    await refreshActiveTree();
    showToast(
      res.applied
        ? 'Zaktualizowano dane osoby.'
        : 'Wysłano propozycję zmiany do opiekuna profilu.'
    );
  };

  const handleAddEntry = async (input: SaveEntryInput) => {
    if (!user || !activeTreeId) return;
    await repo.addEntry(activeTreeId, user, input);
    await refreshActiveTree();
    showToast('Zapisano informację z wybraną prywatnością.');
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!user || !activeTreeId) return;
    await repo.deleteEntry(activeTreeId, user, entryId);
    await refreshActiveTree();
    showToast('Usunięto wpis.');
  };

  const handleUpdateEntry = async (
    entryId: string,
    patch: Partial<
      Pick<
        PersonEntry,
        'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'
      >
    >,
    summary?: string
  ) => {
    if (!user || !activeTreeId) return;
    const res = await repo.updateEntryOrPropose(
      activeTreeId,
      user,
      entryId,
      patch,
      summary
    );
    await refreshActiveTree();
    showToast(
      res.applied
        ? 'Zaktualizowano wpis.'
        : 'Wysłano propozycję korekty wpisu do opiekuna.'
    );
  };

  const handleUpdateUnion = async (input: UpdateUnionInput) => {
    if (!user || !activeTreeId) return;
    await repo.updateUnion(activeTreeId, user, input);
    await refreshActiveTree();
    showToast('Zaktualizowano dane związku.');
  };

  const handleDeletePerson = async (personId: string) => {
    if (!user || !activeTreeId) return;
    await repo.deletePerson(activeTreeId, user, personId);
    setSelectedPersonId(null);
    if (magnetPersonId === personId) setMagnetPersonId(null);
    await refreshActiveTree();
    showToast('Usunięto kartę osoby z drzewa.');
  };

  const handleUpdateTreeSettings = async (patch: {
    name?: string;
    planTier?: PlanTier;
  }) => {
    if (!user || !activeTreeId) return;
    await repo.updateTreeSettings(activeTreeId, user, patch);
    const list = await repo.listTrees(user.uid);
    setTrees(list);
    await refreshActiveTree();
  };

  const handleImportTree = async (
    payload: ImportTreePayload
  ): Promise<Tree> => {
    if (!user) throw new Error('Wymagane logowanie.');
    const imported = await repo.importTreeArchive(user, payload);
    const list = await repo.listTrees(user.uid);
    setTrees(list);
    setActiveTreeId(imported.id);
    setSelectedPersonId(null);
    setMagnetPersonId(null);
    await loadSnapshot(imported.id, user.uid);
    showToast(`Zaimportowano drzewo „${imported.name}”`);
    return imported;
  };

  const handleResetSandbox = async () => {
    if (!user || !repo.resetSandboxDemo) return;
    await repo.resetSandboxDemo();
    const list = await repo.listTrees(user.uid);
    setTrees(list);
    const nextId = list[0]?.id ?? '';
    setActiveTreeId(nextId);
    setSelectedPersonId(null);
    setMagnetPersonId(null);
    if (nextId) await loadSnapshot(nextId, user.uid);
    showToast('Przywrócono fabryczne drzewo demo.');
  };

  const handleUploadMedia = async (input: SaveMediaInput) => {
    if (!user || !activeTreeId) return;
    await repo.uploadMedia(activeTreeId, user, input);
    await refreshActiveTree();
    showToast(
      input.type === 'photo'
        ? 'Dodano zdjęcie do kroniki.'
        : 'Dodano film do kroniki.'
    );
  };

  const handleDeleteMedia = async (mediaId: string) => {
    if (!user || !activeTreeId) return;
    await repo.deleteMedia(activeTreeId, user, mediaId);
    await refreshActiveTree();
    showToast('Usunięto materiał.');
  };

  const handleResolveProposal = async (
    proposalId: string,
    decision: 'approved' | 'rejected'
  ) => {
    if (!user || !activeTreeId) return;
    await repo.resolveProposal(activeTreeId, user, proposalId, decision);
    await refreshActiveTree();
    showToast(
      decision === 'approved'
        ? 'Zatwierdzono propozycję zmiany!'
        : 'Odrzucono propozycję zmiany.'
    );
  };

  const selectedPerson = useMemo(
    () => snapshot?.persons.find((p) => p.id === selectedPersonId) ?? null,
    [snapshot, selectedPersonId]
  );

  const selectedKinshipLabel = useMemo(() => {
    if (!snapshot || !selectedPerson || !egoPersonId) return undefined;
    return calculateKinship(
      {
        persons: snapshot.persons,
        unions: snapshot.unions,
        unionChildren: snapshot.unionChildren,
      },
      egoPersonId,
      selectedPerson.id
    )?.label;
  }, [snapshot, selectedPerson, egoPersonId]);

  const activeFocusId = selectedPersonId ?? magnetPersonId;

  const activeGeneration = useMemo(() => {
    if (!activeFocusId) return null;
    return worldLayout.persons.get(activeFocusId)?.generation ?? null;
  }, [activeFocusId, worldLayout]);

  const magnetFocus = useMemo<MagnetFocusHudInfo | null>(() => {
    if (!snapshot || !activeFocusId) return null;
    const person = snapshot.persons.find((p) => p.id === activeFocusId);
    const pLayout = worldLayout.persons.get(activeFocusId);
    if (!person || !pLayout) return null;
    const graph = {
      persons: snapshot.persons,
      unions: snapshot.unions,
      unionChildren: snapshot.unionChildren,
    };
    const neighbors = getMagneticNeighbors(graph, worldLayout, activeFocusId);
    const kinshipLabel = egoPersonId
      ? calculateKinship(graph, egoPersonId, activeFocusId)?.label
      : undefined;

    return {
      person,
      generation: pLayout.generation,
      kinshipLabel,
      neighbors,
    };
  }, [snapshot, activeFocusId, worldLayout, egoPersonId]);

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
        (e) =>
          (e.category === 'birth_date' || e.category === 'anniversary') &&
          Boolean(e.eventDate)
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
      <main className="flex min-h-dvh items-center justify-center p-6">
        <p className="text-sm font-medium text-[#57544C]">
          Ładowanie genealo...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <AuthGate
        mode={repo.mode}
        onAuthenticated={(u) => setUser(u)}
        onSelectSandboxPersona={handleSwitchSandboxPersona}
      />
    );
  }

  if (!snapshot) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center p-6 text-center">
        <div className="spatial-glass-elevated max-w-md rounded-[28px] p-8">
          <h1 className="text-xl font-semibold text-[#1F1E1B]">
            Witaj w genealo, {user.displayName}
          </h1>
          <p className="mt-2 text-sm text-[#57544C]">
            Nie należysz jeszcze do żadnego drzewa. Utwórz własne drzewo
            rodzinne albo otwórz link zaproszenia od bliskich.
          </p>
          <button
            type="button"
            onClick={() => setCreateTreeOpen(true)}
            className="mt-5 cursor-pointer rounded-2xl bg-[#1F1E1B] px-5 py-3 text-sm font-medium text-[#F7F3E6]"
          >
            Utwórz pierwsze drzewo
          </button>
        </div>
        <CreateTreeModal
          open={createTreeOpen}
          onClose={() => setCreateTreeOpen(false)}
          onCreate={handleCreateTree}
          defaultName={user.displayName}
        />
      </main>
    );
  }

  const activeTourStop =
    tourActive && tourStops.length > 0
      ? tourStops[tourIndex % tourStops.length]
      : null;

  const theme = MOOD_THEMES[mood];

  return (
    <div
      className="relative h-dvh w-screen overflow-hidden transition-colors duration-700"
      style={{ backgroundColor: theme.bgHex }}
    >
      <SpatialHud
        trees={trees}
        activeTree={snapshot.tree}
        persons={snapshot.persons}
        maxGeneration={worldLayout.maxGeneration}
        activeGeneration={activeGeneration}
        generationCounts={generationCounts}
        currentUser={user}
        egoPersonId={egoPersonId}
        selectedPersonId={selectedPersonId}
        sculptureMode={sculptureMode}
        controlMode={controlMode}
        mood={mood}
        soundMuted={soundMuted}
        showDragHint={showDragHint}
        magnetFocus={magnetFocus}
        kinshipBannerActive={Boolean(activeKinship)}
        personPanelOpen={Boolean(selectedPerson)}
        tourActive={tourActive}
        activeTourStop={activeTourStop}
        pendingProposalsCount={pendingProposalsCount}
        upcomingEventsCount={upcomingEventsCount}
        sandboxPersonas={repo.listSandboxPersonas?.()}
        onSelectTree={async (id) => {
          setActiveTreeId(id);
          setSelectedPersonId(null);
          setMagnetPersonId(null);
          setActiveKinship(null);
          setTourActive(false);
          await loadSnapshot(id, user.uid);
        }}
        onOpenCreateTree={() => setCreateTreeOpen(true)}
        onChangeSculptureMode={(nextMode) => {
          setTourActive(false);
          setSculptureMode(nextMode);
          tactileSfx.playMagneticSnap(1.05);
          flyToOverview(nextMode);
        }}
        onChangeControlMode={(nextControl) => {
          setControlMode(nextControl);
          tactileSfx.playMagneticSnap(nextControl === 'pan' ? 1.08 : 0.92);
          showToast(
            nextControl === 'pan'
              ? 'Tryb: Swobodne przesuwanie po gałęziach (PPM = obrót 3D)'
              : 'Tryb: Swobodny obrót 3D wokół wyspy (PPM = przesuwanie)'
          );
        }}
        onChangeMood={(nextMood) => {
          setMood(nextMood);
          tactileSfx.playMagicChord();
        }}
        onToggleSound={() => {
          const next = !soundMuted;
          setSoundMuted(next);
          tactileSfx.setMuted(next);
          if (!next) {
            tactileSfx.playMagneticSnap(1.1);
          }
        }}
        onSelectGeneration={(gen) => {
          flyToGeneration(gen);
        }}
        onMagnetJumpPerson={(pid, openSheet = false) => {
          setTourActive(false);
          setMagnetPersonId(pid);
          if (openSheet) {
            setSelectedPersonId(pid);
            tactileSfx.playSelectChime();
          } else {
            tactileSfx.playMagneticSnap(1.08);
          }
          flyToPerson(pid);
        }}
        onDismissDragHintAndSnapStart={() => {
          setShowDragHint(false);
          const targetId = egoPersonId || snapshot.persons[0]?.id;
          if (targetId) {
            setMagnetPersonId(targetId);
            tactileSfx.playSelectChime();
            flyToPerson(targetId);
          }
        }}
        onToggleTour={() => {
          if (tourActive) {
            setTourActive(false);
          } else {
            setSelectedPersonId(null);
            setTourIndex(0);
            setTourActive(true);
            tactileSfx.playSelectChime();
          }
        }}
        onNextTourStop={() => {
          if (tourStops.length > 0) {
            setTourIndex((prev) => (prev + 1) % tourStops.length);
          }
        }}
        onResetOverview={() => {
          setTourActive(false);
          setSelectedPersonId(null);
          flyToOverview();
        }}
        onChangeEgo={(id) => {
          setEgoPersonId(id);
          setMagnetPersonId(id);
          flyToPerson(id);
        }}
        onJumpToPerson={(id) => {
          setTourActive(false);
          setSelectedPersonId(id);
          setMagnetPersonId(id);
          tactileSfx.playSelectChime();
          flyToPerson(id);
        }}
        onOpenKinship={() => setKinshipModalOpen(true)}
        onOpenStats={() => setStatsModalOpen(true)}
        onOpenTimeline={() => setTimelineModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenProposals={() => setProposalsModalOpen(true)}
        onOpenAnniversaries={() => setAnniversariesModalOpen(true)}
        onSwitchSandboxPersona={handleSwitchSandboxPersona}
      />

      {/* Full-bleed WebGL 3D Sculptural Maquette & Magnetic World */}
      <main className="h-full w-full">
        <FamilyWorld3D
          persons={snapshot.persons}
          unions={snapshot.unions}
          unionChildren={snapshot.unionChildren}
          layout={worldLayout}
          mode={sculptureMode}
          mood={mood}
          controlMode={controlMode}
          personPanelOpen={Boolean(selectedPerson)}
          storyCountsByPersonId={storyCountsByPersonId}
          egoPersonId={egoPersonId}
          selectedPersonId={selectedPersonId}
          magnetPersonId={magnetPersonId}
          kinshipHighlightPersonIds={kinshipPersonSet}
          kinshipHighlightUnionIds={kinshipUnionSet}
          flightCommand={flightCommand}
          tourActive={tourActive}
          onCancelTour={() => setTourActive(false)}
          onMagnetSnap={(pid) => {
            setMagnetPersonId(pid);
          }}
          onFirstGesture={() => {
            setShowDragHint(false);
          }}
          onSelectPerson={(id) => {
            setTourActive(false);
            setSelectedPersonId(id);
            setMagnetPersonId(id);
            tactileSfx.playSelectChime();
            flyToPerson(id);
          }}
          onSelectBranch={(branch) => {
            setTourActive(false);
            const currentFocus = selectedPersonId ?? magnetPersonId;
            const destId = resolveBranchTargetPersonId(
              branch,
              snapshot.unions,
              currentFocus
            );
            if (destId) {
              setMagnetPersonId(destId);
              if (selectedPersonId) {
                setSelectedPersonId(destId);
              }
              tactileSfx.playMagneticSnap(1.06);
              flyToPerson(destId);
            }
          }}
          onOpenAddRelative={(id) => {
            setTourActive(false);
            setAddRelativeAnchorId(id);
          }}
        />
      </main>

      {/* Active Kinship Highlight Banner */}
      {activeKinship && (
        <div className="pointer-events-auto fixed bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 spatial-glass-elevated">
          <GitBranch className="h-4 w-4 text-[#0F6E5F]" />
          <span className="text-xs font-semibold text-[#1F1E1B]">
            {activeKinship.label} ({activeKinship.civilDegree}. stopień)
          </span>
          <button
            type="button"
            onClick={() => setActiveKinship(null)}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-[#1F1E1B]/10 text-[#1F1E1B] hover:bg-[#1F1E1B]/20"
            aria-label="Wyłącz podświetlenie ścieżki"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Spatial Profile Sheet */}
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
        onClose={() => setSelectedPersonId(null)}
        onOpenAddRelative={(id) => setAddRelativeAnchorId(id)}
        onUpdatePerson={handleUpdatePerson}
        onDeletePerson={handleDeletePerson}
        onUpdateUnion={handleUpdateUnion}
        onAddEntry={handleAddEntry}
        onUpdateEntry={handleUpdateEntry}
        onDeleteEntry={handleDeleteEntry}
        onUploadMedia={handleUploadMedia}
        onDeleteMedia={handleDeleteMedia}
        onResolveProposal={handleResolveProposal}
        onCreateInvite={async (personId) => {
          const inv = await repo.createClaimInvite(
            snapshot.tree.id,
            user,
            personId
          );
          await refreshActiveTree();
          return inv;
        }}
      />

      {/* Spatial Modals */}
      <CreateTreeModal
        open={createTreeOpen}
        onClose={() => setCreateTreeOpen(false)}
        onCreate={handleCreateTree}
        defaultName={user.displayName}
      />

      <AddRelativeModal
        open={Boolean(addRelativeAnchor)}
        anchorPerson={addRelativeAnchor}
        unions={snapshot.unions}
        persons={snapshot.persons}
        onClose={() => setAddRelativeAnchorId(null)}
        onAdd={handleAddRelative}
      />

      <KinshipExplorerModal
        open={kinshipModalOpen}
        onClose={() => setKinshipModalOpen(false)}
        persons={snapshot.persons}
        unions={snapshot.unions}
        unionChildren={snapshot.unionChildren}
        defaultFromId={egoPersonId}
        onHighlightPath={(res) => {
          setTourActive(false);
          setActiveKinship(res);
          if (res) {
            tactileSfx.playMagicChord();
            setSelectedPersonId(null);
            const pts = res.pathPersonIds
              .map((pid) => worldLayout.persons.get(pid)?.position)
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
      />

      <FamilyStatsModal
        open={statsModalOpen}
        onClose={() => setStatsModalOpen(false)}
        persons={snapshot.persons}
        unions={snapshot.unions}
        unionChildren={snapshot.unionChildren}
        entries={snapshot.entries}
        media={snapshot.media}
        egoPersonId={egoPersonId}
      />

      <ProposalsInboxModal
        open={proposalsModalOpen}
        onClose={() => setProposalsModalOpen(false)}
        proposals={snapshot.proposals}
        persons={snapshot.persons}
        currentUserUid={user.uid}
        treeOwnerUid={snapshot.tree.ownerUid}
        onResolve={handleResolveProposal}
        onJumpToPerson={(pid) => {
          setSelectedPersonId(pid);
          setMagnetPersonId(pid);
          flyToPerson(pid);
        }}
      />

      <AnniversariesModal
        open={anniversariesModalOpen}
        onClose={() => setAnniversariesModalOpen(false)}
        entries={snapshot.entries}
        persons={snapshot.persons}
        onSelectPerson={(pid) => {
          setSelectedPersonId(pid);
          setMagnetPersonId(pid);
          flyToPerson(pid);
        }}
      />

      <FamilyTimelineModal
        open={timelineModalOpen}
        onClose={() => setTimelineModalOpen(false)}
        persons={snapshot.persons}
        unions={snapshot.unions}
        entries={snapshot.entries}
        onJumpToPerson={(pid) => {
          setSelectedPersonId(pid);
          setMagnetPersonId(pid);
          flyToPerson(pid);
        }}
      />

      <TreeSettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        mode={repo.mode}
        snapshot={snapshot}
        currentUser={user}
        onUpdateSettings={handleUpdateTreeSettings}
        onImportTree={handleImportTree}
        onOpenPrint={() => setPrintModalOpen(true)}
        onResetSandbox={repo.resetSandboxDemo ? handleResetSandbox : undefined}
      />

      <PrintChronicleModal
        open={printModalOpen}
        onClose={() => setPrintModalOpen(false)}
        tree={snapshot.tree}
        persons={snapshot.persons}
        unions={snapshot.unions}
        entries={snapshot.entries}
      />

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1F1E1B] px-4 py-2 text-xs font-medium text-[#F7F3E6] shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
