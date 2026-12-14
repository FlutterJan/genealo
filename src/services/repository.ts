import { createId } from '@/lib/utils';
import type {
  ChangeProposal,
  ClaimInvite,
  MediaItem,
  PedigreeType,
  Person,
  PersonEntry,
  PlanTier,
  Tree,
  TreeMember,
  TreeSnapshot,
  Union,
  UnionChild,
  UnionType,
  UserIdentity,
  Visibility,
} from '@/types/domain';

export interface CreateTreeInput {
  name: string;
  planTier: PlanTier;
  founderFirstName: string;
  founderLastName: string;
  founderBirthYear?: number;
  founderGender?: 'F' | 'M' | 'X';
}

export interface AddRelativeInput {
  anchorPersonId: string;
  relation: 'parent' | 'partner' | 'child' | 'sibling';
  targetUnionId?: string;
  unionType?: UnionType;
  pedigree?: PedigreeType;
  person: {
    firstName: string;
    lastName: string;
    maidenName?: string;
    birthYear?: number;
    deathYear?: number;
    isLiving: boolean;
    gender?: 'F' | 'M' | 'X';
  };
}

export interface SaveEntryInput {
  personId: string;
  category: PersonEntry['category'];
  label: string;
  content: string;
  eventDate?: string;
  visibility: Visibility;
  allowedUids: string[];
}

export interface SaveMediaInput {
  personId: string;
  type: MediaItem['type'];
  file: File;
  thumbBlob?: Blob;
  caption?: string;
  durationSec?: number;
  visibility: Visibility;
  allowedUids: string[];
  setAsAvatar?: boolean;
}

export interface UpdatePersonInput {
  personId: string;
  patch: Partial<
    Pick<
      Person,
      'firstName' | 'lastName' | 'maidenName' | 'birthYear' | 'deathYear' | 'isLiving' | 'gender' | 'avatarThumbUrl' | 'guardianUid'
    >
  >;
  summary?: string;
}

export interface UpdateUnionInput {
  unionId: string;
  type: UnionType;
  startYear?: number;
  endYear?: number;
}

export interface ImportTreePayload {
  name: string;
  planTier: PlanTier;
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  entries?: PersonEntry[];
}

export interface GenealoRepository {
  readonly mode: 'firebase' | 'emulator' | 'sandbox';
  getCurrentUser(): Promise<UserIdentity | null>;
  listTrees(uid: string): Promise<Tree[]>;
  getTreeSnapshot(treeId: string, viewerUid: string): Promise<TreeSnapshot>;
  createTree(user: UserIdentity, input: CreateTreeInput): Promise<Tree>;
  updateTreeSettings(
    treeId: string,
    actor: UserIdentity,
    patch: { name?: string; planTier?: PlanTier }
  ): Promise<Tree>;
  importTreeArchive(actor: UserIdentity, payload: ImportTreePayload): Promise<Tree>;
  addRelative(
    treeId: string,
    actor: UserIdentity,
    input: AddRelativeInput
  ): Promise<{ person: Person; union: Union }>;
  updatePersonOrPropose(
    treeId: string,
    actor: UserIdentity,
    input: UpdatePersonInput
  ): Promise<{ applied: boolean; proposal?: ChangeProposal }>;
  deletePerson(treeId: string, actor: UserIdentity, personId: string): Promise<void>;
  updateUnion(treeId: string, actor: UserIdentity, input: UpdateUnionInput): Promise<void>;
  addEntry(
    treeId: string,
    actor: UserIdentity,
    input: SaveEntryInput
  ): Promise<PersonEntry>;
  updateEntryOrPropose(
    treeId: string,
    actor: UserIdentity,
    entryId: string,
    patch: Partial<Pick<PersonEntry, 'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'>>,
    summary?: string
  ): Promise<{ applied: boolean; proposal?: ChangeProposal }>;
  deleteEntry(treeId: string, actor: UserIdentity, entryId: string): Promise<void>;
  uploadMedia(
    treeId: string,
    actor: UserIdentity,
    input: SaveMediaInput
  ): Promise<MediaItem>;
  deleteMedia(treeId: string, actor: UserIdentity, mediaId: string): Promise<void>;
  resolveProposal(
    treeId: string,
    reviewer: UserIdentity,
    proposalId: string,
    decision: 'approved' | 'rejected'
  ): Promise<void>;
  createClaimInvite(
    treeId: string,
    actor: UserIdentity,
    targetPersonId: string
  ): Promise<ClaimInvite>;
  claimInvite(
    treeId: string,
    code: string,
    actor: UserIdentity
  ): Promise<{ personId: string }>;
  // Helpers specific to Local Sandbox persona switching & reset
  switchSandboxPersona?(uid: string): Promise<UserIdentity>;
  listSandboxPersonas?(): UserIdentity[];
  resetSandboxDemo?(): Promise<void>;
}

export function canViewerReadScopedItem(
  viewerUid: string,
  item: {
    visibility: Visibility;
    allowedUids: string[];
    authorUid: string;
    guardianUid: string;
  }
): boolean {
  if (item.visibility === 'tree') return true;
  if (item.authorUid === viewerUid || item.guardianUid === viewerUid) return true;
  if (item.visibility === 'close') {
    return item.allowedUids.includes(viewerUid);
  }
  return false;
}

/**
 * Remaps all IDs from an imported portable archive or GEDCOM graph into a fresh TreeSnapshot
 * owned by `actor`.
 */
export function buildImportedTreeSnapshot(
  actor: UserIdentity,
  payload: ImportTreePayload
): TreeSnapshot {
  const now = new Date().toISOString();
  const treeId = createId('tree');
  const personIdMap = new Map<string, string>();
  const unionIdMap = new Map<string, string>();

  const persons: Person[] = payload.persons.map((p, idx) => {
    const newId = createId('p');
    personIdMap.set(p.id, newId);
    return {
      ...p,
      id: newId,
      treeId,
      claimedByUid: idx === 0 ? actor.uid : undefined,
      guardianUid: actor.uid,
      createdAt: p.createdAt || now,
      updatedAt: now,
    };
  });

  const unions: Union[] = payload.unions
    .map<Union | null>((u) => {
      const newUId = createId('u');
      unionIdMap.set(u.id, newUId);
      const mappedPartners = u.partnerIds
        .map((pid) => personIdMap.get(pid))
        .filter((id): id is string => Boolean(id));
      if (mappedPartners.length === 0) return null;
      return {
        ...u,
        id: newUId,
        treeId,
        partnerIds: mappedPartners,
      };
    })
    .filter((u): u is Union => Boolean(u));

  const unionChildren: UnionChild[] = payload.unionChildren
    .map<UnionChild | null>((uc) => {
      const mappedUnion = unionIdMap.get(uc.unionId);
      const mappedChild = personIdMap.get(uc.childId);
      if (!mappedUnion || !mappedChild) return null;
      return {
        ...uc,
        id: createId('uc'),
        treeId,
        unionId: mappedUnion,
        childId: mappedChild,
      };
    })
    .filter((uc): uc is UnionChild => Boolean(uc));

  const entries: PersonEntry[] = (payload.entries ?? [])
    .map<PersonEntry | null>((e) => {
      const mappedPerson = personIdMap.get(e.personId);
      if (!mappedPerson) return null;
      return {
        ...e,
        id: createId('e'),
        treeId,
        personId: mappedPerson,
        allowedUids: [],
        authorUid: actor.uid,
        authorName: actor.displayName,
        guardianUid: actor.uid,
        createdAt: e.createdAt || now,
        updatedAt: now,
      };
    })
    .filter((e): e is PersonEntry => Boolean(e));

  const tree: Tree = {
    id: treeId,
    name: payload.name.trim() || 'Zaimportowane drzewo',
    ownerUid: actor.uid,
    planTier: payload.planTier,
    createdAt: now,
    updatedAt: now,
  };

  const member: TreeMember = {
    uid: actor.uid,
    displayName: actor.displayName,
    email: actor.email,
    role: 'owner',
    claimedPersonId: persons[0]?.id,
    joinedAt: now,
  };

  return {
    tree,
    members: [member],
    invites: [],
    persons,
    unions,
    unionChildren,
    entries,
    media: [],
    proposals: [],
  };
}
