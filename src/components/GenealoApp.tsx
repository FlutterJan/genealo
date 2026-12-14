'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Compass, GitBranch, Layers, Users, X } from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { getFirebaseBundle } from '@/lib/firebase/client';
import { getRepository } from '@/services';
import { calculateKinship, type KinshipResult } from '@/lib/graph/kinship';
import { ZDepthStage } from '@/components/spatial/ZDepthStage';
import { AuthGate } from '@/components/auth/AuthGateModal';
import { CreateTreeModal } from '@/components/auth/CreateTreeModal';
import {
  FamilyTreeCanvas,
  type CanvasViewMode,
} from '@/components/canvas/FamilyTreeCanvas';
import { TopSpatialBar } from '@/components/canvas/TopSpatialBar';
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
import type { PersonEntry, PlanTier, Tree, TreeSnapshot, UserIdentity } from '@/types/domain';

export function GenealoApp() {
  const repo = useMemo(() => getRepository(), []);
  const [user, setUser] = useState<UserIdentity | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [trees, setTrees] = useState<Tree[]>([]);
  const [activeTreeId, setActiveTreeId] = useState<string>('');
  const [snapshot, setSnapshot] = useState<TreeSnapshot | null>(null);

  const [egoPersonId, setEgoPersonId] = useState<string>('');
  const [focusPersonId, setFocusPersonId] = useState<string>('');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [cameraJumpId, setCameraJumpId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<CanvasViewMode>('focus');

  // Modals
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
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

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
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Członek rodziny',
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
      setFocusPersonId((prev) =>
        preferredFocusId && snap.persons.some((p) => p.id === preferredFocusId)
          ? preferredFocusId
          : snap.persons.some((p) => p.id === prev)
            ? prev
            : fallbackId
      );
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
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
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
    setUser(nextUser);
    if (activeTreeId) {
      const snap = await repo.getTreeSnapshot(activeTreeId, nextUser.uid);
      setSnapshot(snap);
      const claimed = snap.persons.find((p) => p.claimedByUid === nextUser.uid);
      if (claimed) {
        setEgoPersonId(claimed.id);
        setFocusPersonId(claimed.id);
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
    setCameraJumpId(person.id);
    setSelectedPersonId(person.id);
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
    patch: Partial<Pick<PersonEntry, 'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'>>,
    summary?: string
  ) => {
    if (!user || !activeTreeId) return;
    const res = await repo.updateEntryOrPropose(activeTreeId, user, entryId, patch, summary);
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
    await refreshActiveTree();
    showToast('Usunięto kartę osoby z drzewa.');
  };

  const handleUpdateTreeSettings = async (patch: { name?: string; planTier?: PlanTier }) => {
    if (!user || !activeTreeId) return;
    await repo.updateTreeSettings(activeTreeId, user, patch);
    const list = await repo.listTrees(user.uid);
    setTrees(list);
    await refreshActiveTree();
  };

  const handleImportTree = async (payload: ImportTreePayload): Promise<Tree> => {
    if (!user) throw new Error('Wymagane logowanie.');
    const imported = await repo.importTreeArchive(user, payload);
    const list = await repo.listTrees(user.uid);
    setTrees(list);
    setActiveTreeId(imported.id);
    setSelectedPersonId(null);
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
    if (nextId) await loadSnapshot(nextId, user.uid);
    showToast('Przywrócono fabryczne drzewo demo.');
  };

  const handleUploadMedia = async (input: SaveMediaInput) => {
    if (!user || !activeTreeId) return;
    await repo.uploadMedia(activeTreeId, user, input);
    await refreshActiveTree();
    showToast(input.type === 'photo' ? 'Dodano zdjęcie do kroniki.' : 'Dodano film do kroniki.');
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

  const isStageRecessed = Boolean(
    selectedPerson ||
      createTreeOpen ||
      addRelativeAnchorId ||
      kinshipModalOpen ||
      statsModalOpen ||
      timelineModalOpen ||
      settingsModalOpen ||
      printModalOpen ||
      proposalsModalOpen ||
      anniversariesModalOpen
  );

  if (!authReady) {
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <p className="text-sm font-medium text-[#57544C]">Ładowanie genealo...</p>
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
            Nie należysz jeszcze do żadnego drzewa. Utwórz własne drzewo rodzinne albo otwórz link zaproszenia od bliskich.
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

  return (
    <div className="relative h-dvh w-screen overflow-hidden">
      <TopSpatialBar
        trees={trees}
        activeTree={snapshot.tree}
        persons={snapshot.persons}
        currentUser={user}
        egoPersonId={egoPersonId}
        viewMode={viewMode}
        pendingProposalsCount={pendingProposalsCount}
        upcomingEventsCount={upcomingEventsCount}
        sandboxPersonas={repo.listSandboxPersonas?.()}
        onSelectTree={async (id) => {
          setActiveTreeId(id);
          setSelectedPersonId(null);
          setActiveKinship(null);
          await loadSnapshot(id, user.uid);
        }}
        onOpenCreateTree={() => setCreateTreeOpen(true)}
        onChangeViewMode={(m) => {
          setViewMode(m);
          setCameraJumpId(null);
        }}
        onChangeEgo={(id) => {
          setEgoPersonId(id);
          setFocusPersonId(id);
          setCameraJumpId(id);
        }}
        onJumpToPerson={(id) => {
          setFocusPersonId(id);
          setCameraJumpId(id);
          setSelectedPersonId(id);
        }}
        onOpenKinship={() => setKinshipModalOpen(true)}
        onOpenStats={() => setStatsModalOpen(true)}
        onOpenTimeline={() => setTimelineModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenProposals={() => setProposalsModalOpen(true)}
        onOpenAnniversaries={() => setAnniversariesModalOpen(true)}
        onSwitchSandboxPersona={handleSwitchSandboxPersona}
      />

      {/* 3D Z-Axis Canvas Stage */}
      <ZDepthStage isRecessed={isStageRecessed}>
        <FamilyTreeCanvas
          persons={snapshot.persons}
          unions={snapshot.unions}
          unionChildren={snapshot.unionChildren}
          egoPersonId={egoPersonId}
          selectedPersonId={selectedPersonId}
          focusPersonId={focusPersonId}
          viewMode={viewMode}
          kinshipHighlightPersonIds={kinshipPersonSet}
          kinshipHighlightUnionIds={kinshipUnionSet}
          cameraFocusTargetId={cameraJumpId}
          onSelectPerson={(id) => {
            setSelectedPersonId(id);
            setFocusPersonId(id);
          }}
          onOpenAddRelative={(id) => setAddRelativeAnchorId(id)}
        />
      </ZDepthStage>

      {/* Active Kinship Highlight Banner */}
      {activeKinship && (
        <div className="pointer-events-auto fixed bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 spatial-glass-elevated md:bottom-6">
          <GitBranch className="h-4 w-4 text-[#1F1E1B]" />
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

      {/* Mobile Bottom Dock (< md) */}
      <nav className="fixed inset-x-3 bottom-3 z-20 flex items-center justify-around rounded-2xl px-2 py-1.5 spatial-glass md:hidden">
        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'focus' ? 'full' : 'focus')}
          className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center px-3 text-[10px] font-medium text-[#1F1E1B]"
        >
          {viewMode === 'focus' ? (
            <Layers className="mb-0.5 h-4 w-4" />
          ) : (
            <Compass className="mb-0.5 h-4 w-4" />
          )}
          {viewMode === 'focus' ? 'Mapa rodu' : 'Fokus'}
        </button>
        <button
          type="button"
          onClick={() => setKinshipModalOpen(true)}
          className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center px-3 text-[10px] font-medium text-[#1F1E1B]"
        >
          <GitBranch className="mb-0.5 h-4 w-4" />
          Relacje
        </button>
        <button
          type="button"
          onClick={() => setStatsModalOpen(true)}
          className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center px-3 text-[10px] font-medium text-[#1F1E1B]"
        >
          <Users className="mb-0.5 h-4 w-4" />
          Statystyki
        </button>
        <button
          type="button"
          onClick={() => setTimelineModalOpen(true)}
          className="flex min-h-[42px] cursor-pointer flex-col items-center justify-center px-3 text-[10px] font-medium text-[#1F1E1B]"
        >
          <Clock className="mb-0.5 h-4 w-4" />
          Kronika
        </button>
      </nav>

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
          const inv = await repo.createClaimInvite(snapshot.tree.id, user, personId);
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
          setActiveKinship(res);
          if (res) {
            setViewMode('full');
            setSelectedPersonId(null);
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
          setFocusPersonId(pid);
          setCameraJumpId(pid);
          setSelectedPersonId(pid);
        }}
      />

      <AnniversariesModal
        open={anniversariesModalOpen}
        onClose={() => setAnniversariesModalOpen(false)}
        entries={snapshot.entries}
        persons={snapshot.persons}
        onSelectPerson={(pid) => {
          setFocusPersonId(pid);
          setCameraJumpId(pid);
          setSelectedPersonId(pid);
        }}
      />

      <FamilyTimelineModal
        open={timelineModalOpen}
        onClose={() => setTimelineModalOpen(false)}
        persons={snapshot.persons}
        unions={snapshot.unions}
        entries={snapshot.entries}
        onJumpToPerson={(pid) => {
          setFocusPersonId(pid);
          setCameraJumpId(pid);
          setSelectedPersonId(pid);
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
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#1F1E1B] px-4 py-2 text-xs font-medium text-[#F7F3E6] shadow-lg md:bottom-6">
          {toast}
        </div>
      )}
    </div>
  );
}
