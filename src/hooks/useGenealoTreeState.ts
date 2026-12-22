'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { getFirebaseBundle } from '@/lib/firebase/client';
import { tactileSfx } from '@/lib/audio/tactile-sfx';
import {
  computeTimelineChronology,
  computeWorld3DLayout,
} from '@/lib/graph/layout3d';
import { getRepository } from '@/services';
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

export function useGenealoTreeState() {
  const repo = useMemo(() => getRepository(), []);
  const [user, setUser] = useState<UserIdentity | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [trees, setTrees] = useState<Tree[]>([]);
  const [activeTreeId, setActiveTreeId] = useState<string>('');
  const [snapshot, setSnapshot] = useState<TreeSnapshot | null>(null);
  const [egoPersonId, setEgoPersonId] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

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
    async (treeId: string, uid: string) => {
      const snap = await repo.getTreeSnapshot(treeId, uid);
      setSnapshot(snap);
      const claimed = snap.persons.find((p) => p.claimedByUid === uid);
      const fallbackId = claimed?.id || snap.persons[0]?.id || '';
      setEgoPersonId((prev) =>
        snap.persons.some((p) => p.id === prev) ? prev : fallbackId
      );
      return snap;
    },
    [repo]
  );

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function init() {
      if (!user) return;
      const list = await repo.listTrees(user.uid);
      if (cancelled) return;
      setTrees(list);
      const params =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search)
          : null;
      const qTree = params?.get('tree') || '';
      const targetId = list.some((t) => t.id === qTree)
        ? qTree
        : list[0]?.id || '';
      setActiveTreeId(targetId);
      if (targetId) {
        await loadSnapshot(targetId, user.uid);
      } else {
        setSnapshot(null);
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, [user, repo, loadSnapshot]);

  const refreshActiveTree = useCallback(async () => {
    if (!user || !activeTreeId) return;
    await loadSnapshot(activeTreeId, user.uid);
  }, [user, activeTreeId, loadSnapshot]);

  const graphData = useMemo(
    () =>
      snapshot
        ? {
            persons: snapshot.persons,
            unions: snapshot.unions,
            unionChildren: snapshot.unionChildren,
          }
        : { persons: [], unions: [], unionChildren: [] },
    [snapshot]
  );

  const treeLayout = useMemo(
    () => computeWorld3DLayout(graphData, 'tree'),
    [graphData]
  );
  const terraceLayout = useMemo(
    () => computeWorld3DLayout(graphData, 'terrace'),
    [graphData]
  );
  const chronology = useMemo(
    () => computeTimelineChronology(graphData, treeLayout),
    [graphData, treeLayout]
  );

  const handleSelectTree = async (id: string) => {
    if (!user) return;
    setActiveTreeId(id);
    await loadSnapshot(id, user.uid);
  };

  const handleSwitchSandboxPersona = async (uid: string) => {
    if (!repo.switchSandboxPersona) return;
    const nextUser = await repo.switchSandboxPersona(uid);
    setUser(nextUser);
    if (activeTreeId) {
      const snap = await repo.getTreeSnapshot(activeTreeId, nextUser.uid);
      setSnapshot(snap);
      const claimed = snap.persons.find((p) => p.claimedByUid === nextUser.uid);
      if (claimed) setEgoPersonId(claimed.id);
    }
    showToast(`Podgląd jako: ${nextUser.displayName}`);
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
    if (!user || !activeTreeId) return null;
    const { person } = await repo.addRelative(activeTreeId, user, input);
    await refreshActiveTree();
    tactileSfx.playMagicChord();
    showToast(`Dodano: ${person.firstName} ${person.lastName}`);
    return person;
  };

  const handleUpdatePerson = async (input: UpdatePersonInput) => {
    if (!user || !activeTreeId) return;
    const res = await repo.updatePersonOrPropose(activeTreeId, user, input);
    await refreshActiveTree();
    showToast(
      res.applied
        ? 'Zaktualizowano dane.'
        : 'Wysłano propozycję zmiany do opiekuna.'
    );
  };

  const handleDeletePerson = async (personId: string) => {
    if (!user || !activeTreeId) return;
    await repo.deletePerson(activeTreeId, user, personId);
    await refreshActiveTree();
    showToast('Usunięto kartę z drzewa.');
  };

  const handleUpdateUnion = async (input: UpdateUnionInput) => {
    if (!user || !activeTreeId) return;
    await repo.updateUnion(activeTreeId, user, input);
    await refreshActiveTree();
    showToast('Zaktualizowano związek.');
  };

  const handleAddEntry = async (input: SaveEntryInput) => {
    if (!user || !activeTreeId) return;
    await repo.addEntry(activeTreeId, user, input);
    await refreshActiveTree();
    showToast('Zapisano informację.');
  };

  const handleUpdateEntry = async (
    entryId: string,
    patch: Partial<Pick<PersonEntry, 'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'>>,
    summary?: string
  ) => {
    if (!user || !activeTreeId) return;
    const res = await repo.updateEntryOrPropose(activeTreeId, user, entryId, patch, summary);
    await refreshActiveTree();
    showToast(res.applied ? 'Zaktualizowano wpis.' : 'Wysłano propozycję korekty.');
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (!user || !activeTreeId) return;
    await repo.deleteEntry(activeTreeId, user, entryId);
    await refreshActiveTree();
    showToast('Usunięto wpis.');
  };

  const handleUploadMedia = async (input: SaveMediaInput) => {
    if (!user || !activeTreeId) return;
    await repo.uploadMedia(activeTreeId, user, input);
    await refreshActiveTree();
    showToast(input.type === 'photo' ? 'Dodano zdjęcie.' : 'Dodano film.');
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
    showToast(decision === 'approved' ? 'Zatwierdzono propozycję.' : 'Odrzucono propozycję.');
  };

  const handleUpdateTreeSettings = async (patch: { name?: string; planTier?: PlanTier }) => {
    if (!user || !activeTreeId) return;
    await repo.updateTreeSettings(activeTreeId, user, patch);
    setTrees(await repo.listTrees(user.uid));
    await refreshActiveTree();
  };

  const handleImportTree = async (payload: ImportTreePayload): Promise<Tree> => {
    if (!user) throw new Error('Wymagane logowanie.');
    const imported = await repo.importTreeArchive(user, payload);
    setTrees(await repo.listTrees(user.uid));
    setActiveTreeId(imported.id);
    await loadSnapshot(imported.id, user.uid);
    showToast(`Zaimportowano „${imported.name}”`);
    return imported;
  };

  const handleResetSandbox = async () => {
    if (!user || !repo.resetSandboxDemo) return;
    await repo.resetSandboxDemo();
    const list = await repo.listTrees(user.uid);
    setTrees(list);
    const nextId = list[0]?.id ?? '';
    setActiveTreeId(nextId);
    if (nextId) await loadSnapshot(nextId, user.uid);
    showToast('Przywrócono demo.');
  };

  return {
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
    showToast,
    refreshActiveTree,
    handleSelectTree,
    handleSwitchSandboxPersona,
    handleCreateTree,
    handleAddRelative,
    handleUpdatePerson,
    handleDeletePerson,
    handleUpdateUnion,
    handleAddEntry,
    handleUpdateEntry,
    handleDeleteEntry,
    handleUploadMedia,
    handleDeleteMedia,
    handleResolveProposal,
    handleUpdateTreeSettings,
    handleImportTree,
    handleResetSandbox,
  };
}
