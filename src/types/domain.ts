export type PlanTier = 'free' | 'plus';
export type Visibility = 'tree' | 'close' | 'private';
export type Gender = 'F' | 'M' | 'X';
export type UnionType = 'marriage' | 'partnership' | 'divorced' | 'single_parent';
export type PedigreeType = 'biological' | 'adopted' | 'foster' | 'step';
export type EntryCategory =
  | 'phone'
  | 'address'
  | 'email'
  | 'birth_date'
  | 'anniversary'
  | 'bio'
  | 'memory'
  | 'note';
export type MediaType = 'photo' | 'video';
export type ProposalTargetType = 'person' | 'entry' | 'relation';
export type ProposalAction = 'create' | 'update' | 'delete';
export type ProposalStatus = 'pending' | 'approved' | 'rejected';

export interface UserIdentity {
  uid: string;
  displayName: string;
  email: string;
  avatarUrl?: string;
}

export interface Tree {
  id: string;
  name: string;
  ownerUid: string;
  planTier: PlanTier;
  createdAt: string;
  updatedAt: string;
}

export interface TreeMember {
  uid: string;
  displayName: string;
  email: string;
  role: 'owner' | 'member';
  claimedPersonId?: string;
  joinedAt: string;
}

export interface ClaimInvite {
  id: string;
  code: string;
  treeId: string;
  targetPersonId: string;
  createdByUid: string;
  claimedByUid?: string;
  expiresAt: string;
}

/**
 * Skeleton card node for a person. Strictly NO private PII (phone, address, email, memories).
 */
export interface Person {
  id: string;
  treeId: string;
  firstName: string;
  lastName: string;
  maidenName?: string;
  birthYear?: number;
  deathYear?: number;
  isLiving: boolean;
  gender?: Gender;
  avatarThumbUrl?: string;
  claimedByUid?: string;
  guardianUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface Union {
  id: string;
  treeId: string;
  partnerIds: string[];
  type: UnionType;
  startYear?: number;
  endYear?: number;
}

export interface UnionChild {
  id: string;
  treeId: string;
  unionId: string;
  childId: string;
  pedigree: PedigreeType;
}

export interface PersonEntry {
  id: string;
  treeId: string;
  personId: string;
  category: EntryCategory;
  label: string;
  content: string;
  eventDate?: string; // ISO YYYY-MM-DD for birthdays/anniversaries
  visibility: Visibility;
  allowedUids: string[];
  authorUid: string;
  authorName: string;
  guardianUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaItem {
  id: string;
  treeId: string;
  personId: string;
  type: MediaType;
  storagePath: string;
  url: string;
  thumbUrl?: string;
  caption?: string;
  sizeBytes: number;
  durationSec?: number;
  visibility: Visibility;
  allowedUids: string[];
  authorUid: string;
  authorName: string;
  guardianUid: string;
  createdAt: string;
}

export interface ChangeProposal {
  id: string;
  treeId: string;
  personId: string;
  targetType: ProposalTargetType;
  targetId?: string;
  action: ProposalAction;
  summary: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  proposerUid: string;
  proposerName: string;
  guardianUid: string;
  status: ProposalStatus;
  reviewedByUid?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface TreeSnapshot {
  tree: Tree;
  members: TreeMember[];
  invites: ClaimInvite[];
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  entries: PersonEntry[];
  media: MediaItem[];
  proposals: ChangeProposal[];
}
