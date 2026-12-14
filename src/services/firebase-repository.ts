import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFirebaseBundle } from '@/lib/firebase/client';
import { planAddRelative } from '@/lib/graph/engine';
import { createId } from '@/lib/utils';
import {
  buildImportedTreeSnapshot,
  canViewerReadScopedItem,
  type AddRelativeInput,
  type CreateTreeInput,
  type GenealoRepository,
  type ImportTreePayload,
  type SaveEntryInput,
  type SaveMediaInput,
  type UpdatePersonInput,
  type UpdateUnionInput,
} from '@/services/repository';
import type {
  ChangeProposal,
  ClaimInvite,
  MediaItem,
  Person,
  PersonEntry,
  Tree,
  TreeMember,
  TreeSnapshot,
  Union,
  UnionChild,
  UserIdentity,
} from '@/types/domain';

function requireFirebase() {
  const bundle = getFirebaseBundle();
  if (!bundle.db || !bundle.auth || !bundle.storage) {
    throw new Error('Firebase nie jest skonfigurowane.');
  }
  return {
    mode: bundle.mode === 'emulator' ? ('emulator' as const) : ('firebase' as const),
    db: bundle.db,
    auth: bundle.auth,
    storage: bundle.storage,
  };
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as T;
}

/**
 * Executes 4 rules-compliant scoped queries in parallel for privacy-gated collections (`entries`, `media`)
 * so Cloud Firestore never throws PERMISSION_DENIED on unreadable documents owned by other members.
 */
async function fetchReadableScopedDocs<
  T extends {
    id: string;
    visibility: 'tree' | 'close' | 'private';
    allowedUids: string[];
    authorUid: string;
    guardianUid: string;
  },
>(db: Firestore, path: string, viewerUid: string): Promise<T[]> {
  const colRef = collection(db, path);
  const [treeS, authorS, guardianS, closeS] = await Promise.all([
    getDocs(query(colRef, where('visibility', '==', 'tree'))),
    getDocs(query(colRef, where('authorUid', '==', viewerUid))),
    getDocs(query(colRef, where('guardianUid', '==', viewerUid))),
    getDocs(
      query(
        colRef,
        where('visibility', '==', 'close'),
        where('allowedUids', 'array-contains', viewerUid)
      )
    ),
  ]);

  const merged = new Map<string, T>();
  for (const snap of [treeS, authorS, guardianS, closeS]) {
    for (const d of snap.docs) {
      if (!merged.has(d.id)) {
        const item = { id: d.id, ...(d.data() as Omit<T, 'id'>) } as T;
        if (canViewerReadScopedItem(viewerUid, item)) {
          merged.set(d.id, item);
        }
      }
    }
  }
  return Array.from(merged.values());
}

export class FirebaseGenealoRepository implements GenealoRepository {
  get mode(): 'firebase' | 'emulator' {
    return getFirebaseBundle().mode === 'emulator' ? 'emulator' : 'firebase';
  }

  async getCurrentUser(): Promise<UserIdentity | null> {
    const { auth } = requireFirebase();
    const user = auth.currentUser;
    if (!user) return null;
    return {
      uid: user.uid,
      displayName: user.displayName || user.email?.split('@')[0] || 'Członek rodziny',
      email: user.email || '',
      avatarUrl: user.photoURL || undefined,
    };
  }

  async listTrees(uid: string): Promise<Tree[]> {
    const { db } = requireFirebase();
    const memberSnap = await getDocs(
      query(collectionGroup(db, 'members'), where('uid', '==', uid))
    );
    const treeIds = new Set<string>();
    memberSnap.docs.forEach((d) => {
      const parentTree = d.ref.parent.parent;
      if (parentTree) treeIds.add(parentTree.id);
    });

    const trees: Tree[] = [];
    for (const id of treeIds) {
      const tSnap = await getDoc(doc(db, 'trees', id));
      if (tSnap.exists()) {
        trees.push({ id: tSnap.id, ...(tSnap.data() as Omit<Tree, 'id'>) });
      }
    }
    return trees;
  }

  async getTreeSnapshot(treeId: string, viewerUid: string): Promise<TreeSnapshot> {
    const { db } = requireFirebase();
    const treeSnap = await getDoc(doc(db, 'trees', treeId));
    if (!treeSnap.exists()) throw new Error('Nie znaleziono drzewa.');
    const tree = { id: treeSnap.id, ...(treeSnap.data() as Omit<Tree, 'id'>) };

    const [membersS, invitesS, personsS, unionsS, childrenS, entries, media, proposalsS] =
      await Promise.all([
        getDocs(collection(db, `trees/${treeId}/members`)),
        getDocs(collection(db, `trees/${treeId}/invites`)),
        getDocs(collection(db, `trees/${treeId}/persons`)),
        getDocs(collection(db, `trees/${treeId}/unions`)),
        getDocs(collection(db, `trees/${treeId}/unionChildren`)),
        fetchReadableScopedDocs<PersonEntry>(db, `trees/${treeId}/entries`, viewerUid),
        fetchReadableScopedDocs<MediaItem>(db, `trees/${treeId}/media`, viewerUid),
        getDocs(collection(db, `trees/${treeId}/proposals`)),
      ]);

    return {
      tree,
      members: membersS.docs.map((d) => d.data() as TreeMember),
      invites: invitesS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ClaimInvite, 'id'>) })),
      persons: personsS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Person, 'id'>) })),
      unions: unionsS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Union, 'id'>) })),
      unionChildren: childrenS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UnionChild, 'id'>) })),
      entries,
      media,
      proposals: proposalsS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChangeProposal, 'id'>) })),
    };
  }

  async createTree(user: UserIdentity, input: CreateTreeInput): Promise<Tree> {
    const { db } = requireFirebase();
    const now = new Date().toISOString();
    const treeId = createId('tree');
    const personId = createId('p');

    const tree: Tree = {
      id: treeId,
      name: input.name.trim(),
      ownerUid: user.uid,
      planTier: input.planTier,
      createdAt: now,
      updatedAt: now,
    };

    const member: TreeMember = {
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      role: 'owner',
      claimedPersonId: personId,
      joinedAt: now,
    };

    const founder: Person = stripUndefined({
      id: personId,
      treeId,
      firstName: input.founderFirstName.trim(),
      lastName: input.founderLastName.trim(),
      birthYear: input.founderBirthYear,
      isLiving: true,
      gender: input.founderGender,
      claimedByUid: user.uid,
      guardianUid: user.uid,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, 'trees', treeId), stripUndefined({ ...tree }));
    await setDoc(doc(db, `trees/${treeId}/members/${user.uid}`), stripUndefined({ ...member }));
    await setDoc(doc(db, `trees/${treeId}/persons/${personId}`), founder);
    return tree;
  }

  async addRelative(
    treeId: string,
    actor: UserIdentity,
    input: AddRelativeInput
  ): Promise<{ person: Person; union: Union }> {
    const { db } = requireFirebase();
    const snap = await this.getTreeSnapshot(treeId, actor.uid);

    const plan = planAddRelative(
      {
        persons: snap.persons,
        unions: snap.unions,
        unionChildren: snap.unionChildren,
      },
      {
        treeId,
        anchorPersonId: input.anchorPersonId,
        relation: input.relation,
        targetUnionId: input.targetUnionId,
        unionType: input.unionType,
        pedigree: input.pedigree,
        guardianUid: actor.uid,
        personInput: input.person,
      }
    );

    await setDoc(doc(db, `trees/${treeId}/persons/${plan.newPerson.id}`), stripUndefined({ ...plan.newPerson }));
    if (plan.newUnion) {
      await setDoc(doc(db, `trees/${treeId}/unions/${plan.newUnion.id}`), stripUndefined({ ...plan.newUnion }));
    }
    if (plan.updatedUnion) {
      await setDoc(doc(db, `trees/${treeId}/unions/${plan.updatedUnion.id}`), stripUndefined({ ...plan.updatedUnion }));
    }
    if (plan.newUnionChild) {
      await setDoc(
        doc(db, `trees/${treeId}/unionChildren/${plan.newUnionChild.id}`),
        stripUndefined({ ...plan.newUnionChild })
      );
    }

    const resultUnion =
      plan.newUnion ??
      plan.updatedUnion ??
      snap.unions.find((u) => u.id === plan.newUnionChild?.unionId)!;
    return { person: plan.newPerson, union: resultUnion };
  }

  async updatePersonOrPropose(
    treeId: string,
    actor: UserIdentity,
    input: UpdatePersonInput
  ): Promise<{ applied: boolean; proposal?: ChangeProposal }> {
    const { db } = requireFirebase();
    const treeSnap = await getDoc(doc(db, 'trees', treeId));
    const personSnap = await getDoc(doc(db, `trees/${treeId}/persons/${input.personId}`));
    if (!treeSnap.exists() || !personSnap.exists()) throw new Error('Nie znaleziono osoby.');

    const existing = { id: personSnap.id, ...(personSnap.data() as Omit<Person, 'id'>) };
    const treeData = treeSnap.data() as Omit<Tree, 'id'>;
    const now = new Date().toISOString();

    if (existing.guardianUid === actor.uid || treeData.ownerUid === actor.uid) {
      await updateDoc(
        doc(db, `trees/${treeId}/persons/${input.personId}`),
        stripUndefined({ ...input.patch, updatedAt: now })
      );
      return { applied: true };
    }

    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input.patch)) {
      before[k] = (existing as unknown as Record<string, unknown>)[k] ?? null;
      after[k] = v ?? null;
    }

    const proposal: ChangeProposal = {
      id: createId('pr'),
      treeId,
      personId: existing.id,
      targetType: 'person',
      targetId: existing.id,
      action: 'update',
      summary: input.summary || `Aktualizacja: ${existing.firstName} ${existing.lastName}`,
      before,
      after,
      proposerUid: actor.uid,
      proposerName: actor.displayName,
      guardianUid: existing.guardianUid,
      status: 'pending',
      createdAt: now,
    };

    await setDoc(doc(db, `trees/${treeId}/proposals/${proposal.id}`), stripUndefined({ ...proposal }));
    return { applied: false, proposal };
  }

  async addEntry(
    treeId: string,
    actor: UserIdentity,
    input: SaveEntryInput
  ): Promise<PersonEntry> {
    const { db } = requireFirebase();
    const personSnap = await getDoc(doc(db, `trees/${treeId}/persons/${input.personId}`));
    if (!personSnap.exists()) throw new Error('Osoba nie istnieje.');
    const person = personSnap.data() as Person;

    const now = new Date().toISOString();
    const entry: PersonEntry = stripUndefined({
      id: createId('e'),
      treeId,
      personId: input.personId,
      category: input.category,
      label: input.label.trim(),
      content: input.content.trim(),
      eventDate: input.eventDate,
      visibility: input.visibility,
      allowedUids: input.allowedUids,
      authorUid: actor.uid,
      authorName: actor.displayName,
      guardianUid: person.guardianUid,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${treeId}/entries/${entry.id}`), entry);
    return entry;
  }

  async updateEntryOrPropose(
    treeId: string,
    actor: UserIdentity,
    entryId: string,
    patch: Partial<Pick<PersonEntry, 'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'>>,
    summary?: string
  ): Promise<{ applied: boolean; proposal?: ChangeProposal }> {
    const { db } = requireFirebase();
    const treeSnap = await getDoc(doc(db, 'trees', treeId));
    const entrySnap = await getDoc(doc(db, `trees/${treeId}/entries/${entryId}`));
    if (!treeSnap.exists() || !entrySnap.exists()) throw new Error('Wpis nie istnieje.');

    const existing = { id: entrySnap.id, ...(entrySnap.data() as Omit<PersonEntry, 'id'>) };
    const treeData = treeSnap.data() as Tree;
    const now = new Date().toISOString();

    if (
      existing.authorUid === actor.uid ||
      existing.guardianUid === actor.uid ||
      treeData.ownerUid === actor.uid
    ) {
      await updateDoc(
        doc(db, `trees/${treeId}/entries/${entryId}`),
        stripUndefined({ ...patch, updatedAt: now })
      );
      return { applied: true };
    }

    const proposal: ChangeProposal = {
      id: createId('pr'),
      treeId,
      personId: existing.personId,
      targetType: 'entry',
      targetId: existing.id,
      action: 'update',
      summary: summary || `Korekta wpisu „${existing.label}”`,
      before: { label: existing.label, content: existing.content },
      after: { label: patch.label ?? existing.label, content: patch.content ?? existing.content },
      proposerUid: actor.uid,
      proposerName: actor.displayName,
      guardianUid: existing.guardianUid,
      status: 'pending',
      createdAt: now,
    };

    await setDoc(doc(db, `trees/${treeId}/proposals/${proposal.id}`), stripUndefined({ ...proposal }));
    return { applied: false, proposal };
  }

  async deleteEntry(treeId: string, _actor: UserIdentity, entryId: string): Promise<void> {
    const { db } = requireFirebase();
    await deleteDoc(doc(db, `trees/${treeId}/entries/${entryId}`));
  }

  async uploadMedia(
    treeId: string,
    actor: UserIdentity,
    input: SaveMediaInput
  ): Promise<MediaItem> {
    const { db, storage } = requireFirebase();
    const personSnap = await getDoc(doc(db, `trees/${treeId}/persons/${input.personId}`));
    if (!personSnap.exists()) throw new Error('Osoba nie istnieje.');
    const person = personSnap.data() as Person;

    const mediaId = createId('m');
    const storagePath = `trees/${treeId}/media/${input.personId}/${mediaId}_${input.file.name}`;
    const mainRef = ref(storage, storagePath);
    await uploadBytes(mainRef, input.file, { contentType: input.file.type });
    const url = await getDownloadURL(mainRef);

    let thumbUrl: string | undefined;
    if (input.thumbBlob) {
      const thumbPath = `trees/${treeId}/media/${input.personId}/${mediaId}_thumb.webp`;
      const thumbRef = ref(storage, thumbPath);
      await uploadBytes(thumbRef, input.thumbBlob, { contentType: 'image/webp' });
      thumbUrl = await getDownloadURL(thumbRef);
    }

    const now = new Date().toISOString();
    const item: MediaItem = stripUndefined({
      id: mediaId,
      treeId,
      personId: input.personId,
      type: input.type,
      storagePath,
      url,
      thumbUrl: thumbUrl ?? (input.type === 'photo' ? url : undefined),
      caption: input.caption?.trim() || undefined,
      sizeBytes: input.file.size,
      durationSec: input.durationSec,
      visibility: input.visibility,
      allowedUids: input.allowedUids,
      authorUid: actor.uid,
      authorName: actor.displayName,
      guardianUid: person.guardianUid,
      createdAt: now,
    });

    await setDoc(doc(db, `trees/${treeId}/media/${mediaId}`), item);
    if (input.setAsAvatar && input.type === 'photo') {
      await updateDoc(doc(db, `trees/${treeId}/persons/${input.personId}`), {
        avatarThumbUrl: item.thumbUrl ?? item.url,
        updatedAt: now,
      });
    }
    return item;
  }

  async deleteMedia(treeId: string, _actor: UserIdentity, mediaId: string): Promise<void> {
    const { db } = requireFirebase();
    await deleteDoc(doc(db, `trees/${treeId}/media/${mediaId}`));
  }

  async resolveProposal(
    treeId: string,
    reviewer: UserIdentity,
    proposalId: string,
    decision: 'approved' | 'rejected'
  ): Promise<void> {
    const { db } = requireFirebase();
    await runTransaction(db, async (tx) => {
      const propRef = doc(db, `trees/${treeId}/proposals/${proposalId}`);
      const propSnap = await tx.get(propRef);
      if (!propSnap.exists()) throw new Error('Propozycja nie istnieje.');
      const proposal = propSnap.data() as ChangeProposal;
      const now = new Date().toISOString();

      if (decision === 'approved' && proposal.after) {
        if (proposal.targetType === 'person') {
          const pRef = doc(db, `trees/${treeId}/persons/${proposal.personId}`);
          const cleanPatch: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(proposal.after)) {
            if (v !== null) cleanPatch[k] = v;
          }
          tx.update(pRef, { ...cleanPatch, updatedAt: now });
        } else if (proposal.targetType === 'entry' && proposal.targetId) {
          const eRef = doc(db, `trees/${treeId}/entries/${proposal.targetId}`);
          tx.update(eRef, { ...proposal.after, updatedAt: now });
        }
      }

      tx.update(propRef, {
        status: decision,
        reviewedByUid: reviewer.uid,
        resolvedAt: now,
      });
    });
  }

  async updateTreeSettings(
    treeId: string,
    _actor: UserIdentity,
    patch: { name?: string; planTier?: 'free' | 'plus' }
  ): Promise<Tree> {
    const { db } = requireFirebase();
    const now = new Date().toISOString();
    const treeRef = doc(db, 'trees', treeId);
    await updateDoc(treeRef, stripUndefined({ ...patch, updatedAt: now }));
    const updated = await getDoc(treeRef);
    return { id: updated.id, ...(updated.data() as Omit<Tree, 'id'>) };
  }

  async importTreeArchive(actor: UserIdentity, payload: ImportTreePayload): Promise<Tree> {
    const { db } = requireFirebase();
    const snap = buildImportedTreeSnapshot(actor, payload);
    const treeId = snap.tree.id;

    await setDoc(doc(db, 'trees', treeId), stripUndefined({ ...snap.tree }));
    await setDoc(doc(db, `trees/${treeId}/members/${actor.uid}`), stripUndefined({ ...snap.members[0] }));

    const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [
      ...snap.persons.map((p) => ({
        ref: doc(db, `trees/${treeId}/persons/${p.id}`),
        data: stripUndefined({ ...p }),
      })),
      ...snap.unions.map((u) => ({
        ref: doc(db, `trees/${treeId}/unions/${u.id}`),
        data: stripUndefined({ ...u }),
      })),
      ...snap.unionChildren.map((uc) => ({
        ref: doc(db, `trees/${treeId}/unionChildren/${uc.id}`),
        data: stripUndefined({ ...uc }),
      })),
      ...snap.entries.map((e) => ({
        ref: doc(db, `trees/${treeId}/entries/${e.id}`),
        data: stripUndefined({ ...e }),
      })),
    ];

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 400)) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
    return snap.tree;
  }

  async deletePerson(treeId: string, actor: UserIdentity, personId: string): Promise<void> {
    const { db } = requireFirebase();
    const snap = await this.getTreeSnapshot(treeId, actor.uid);
    const person = snap.persons.find((p) => p.id === personId);
    if (!person) throw new Error('Nie znaleziono osoby.');
    if (person.guardianUid !== actor.uid && snap.tree.ownerUid !== actor.uid) {
      throw new Error('Brak uprawnień do usunięcia tej karty.');
    }
    if (person.claimedByUid && person.claimedByUid !== actor.uid) {
      throw new Error('Nie można usunąć profilu przejętego przez innego członka rodziny.');
    }
    if (snap.persons.length <= 1) {
      throw new Error('Nie można usunąć ostatniej osoby w drzewie.');
    }

    const batch = writeBatch(db);
    batch.delete(doc(db, `trees/${treeId}/persons/${personId}`));

    const deletedUnionIds = new Set<string>();
    for (const u of snap.unions) {
      if (!u.partnerIds.includes(personId)) continue;
      const remaining = u.partnerIds.filter((pid) => pid !== personId);
      const hasChildren = snap.unionChildren.some(
        (uc) => uc.unionId === u.id && uc.childId !== personId
      );
      if (remaining.length > 0 && (remaining.length === 2 || hasChildren)) {
        batch.update(doc(db, `trees/${treeId}/unions/${u.id}`), {
          partnerIds: remaining,
          type: remaining.length === 1 ? 'single_parent' : u.type,
        });
      } else {
        deletedUnionIds.add(u.id);
        batch.delete(doc(db, `trees/${treeId}/unions/${u.id}`));
      }
    }

    for (const uc of snap.unionChildren) {
      if (uc.childId === personId || deletedUnionIds.has(uc.unionId)) {
        batch.delete(doc(db, `trees/${treeId}/unionChildren/${uc.id}`));
      }
    }

    for (const e of snap.entries.filter((item) => item.personId === personId)) {
      batch.delete(doc(db, `trees/${treeId}/entries/${e.id}`));
    }
    for (const m of snap.media.filter((item) => item.personId === personId)) {
      batch.delete(doc(db, `trees/${treeId}/media/${m.id}`));
    }
    await batch.commit();
  }

  async updateUnion(treeId: string, _actor: UserIdentity, input: UpdateUnionInput): Promise<void> {
    const { db } = requireFirebase();
    await updateDoc(
      doc(db, `trees/${treeId}/unions/${input.unionId}`),
      stripUndefined({
        type: input.type,
        startYear: input.startYear ?? null,
        endYear: input.endYear ?? null,
      })
    );
  }

  async createClaimInvite(
    treeId: string,
    actor: UserIdentity,
    targetPersonId: string
  ): Promise<ClaimInvite> {
    const { db } = requireFirebase();
    const code = createId('').toUpperCase().slice(0, 8);
    const invite: ClaimInvite = {
      id: code,
      code,
      treeId,
      targetPersonId,
      createdByUid: actor.uid,
      expiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
    };
    await setDoc(doc(db, `trees/${treeId}/invites/${code}`), invite);
    return invite;
  }

  async claimInvite(
    treeId: string,
    code: string,
    actor: UserIdentity
  ): Promise<{ personId: string }> {
    const { db } = requireFirebase();
    const normalizedCode = code.trim().toUpperCase();
    const inviteRef = doc(db, `trees/${treeId}/invites/${normalizedCode}`);
    const inviteSnap = await getDoc(inviteRef);
    if (!inviteSnap.exists()) throw new Error('Kod zaproszenia jest nieprawidłowy.');

    const invite = inviteSnap.data() as ClaimInvite;
    if (invite.claimedByUid && invite.claimedByUid !== actor.uid) {
      throw new Error('To zaproszenie zostało już wykorzystane.');
    }
    if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
      throw new Error('To zaproszenie wygasło.');
    }

    const now = new Date().toISOString();
    await setDoc(doc(db, `trees/${treeId}/members/${actor.uid}`), {
      uid: actor.uid,
      displayName: actor.displayName,
      email: actor.email,
      role: 'member',
      claimedPersonId: invite.targetPersonId,
      joinedAt: now,
    });
    await updateDoc(doc(db, `trees/${treeId}/persons/${invite.targetPersonId}`), {
      claimedByUid: actor.uid,
      guardianUid: actor.uid,
      updatedAt: now,
    });
    await updateDoc(inviteRef, { claimedByUid: actor.uid });
    return { personId: invite.targetPersonId };
  }
}
