import type {
  ChangeProposal,
  ClaimInvite,
  MediaItem,
  PedigreeType,
  Person,
  PersonEntry,
  PlanTier,
  Tree,
  TreeSnapshot,
  Union,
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

export interface GenealoRepository {
  readonly mode: 'firebase' | 'emulator' | 'sandbox';
  getCurrentUser(): Promise<UserIdentity | null>;
  listTrees(uid: string): Promise<Tree[]>;
  getTreeSnapshot(treeId: string, viewerUid: string): Promise<TreeSnapshot>;
  createTree(user: UserIdentity, input: CreateTreeInput): Promise<Tree>;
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
  // Helpers specific to Local Sandbox persona switching
  switchSandboxPersona?(uid: string): Promise<UserIdentity>;
  listSandboxPersonas?(): UserIdentity[];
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
