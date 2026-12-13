import { z } from 'zod';

export const planTierSchema = z.enum(['free', 'plus']);
export const visibilitySchema = z.enum(['tree', 'close', 'private']);
export const genderSchema = z.enum(['F', 'M', 'X']);
export const unionTypeSchema = z.enum(['marriage', 'partnership', 'divorced', 'single_parent']);
export const pedigreeTypeSchema = z.enum(['biological', 'adopted', 'foster', 'step']);
export const entryCategorySchema = z.enum([
  'phone',
  'address',
  'email',
  'birth_date',
  'anniversary',
  'bio',
  'memory',
  'note',
]);
export const mediaTypeSchema = z.enum(['photo', 'video']);

export const treeSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  ownerUid: z.string().min(1),
  planTier: planTierSchema,
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const treeMemberSchema = z.object({
  uid: z.string().min(1),
  displayName: z.string().trim().min(1).max(80),
  email: z.string().email(),
  role: z.enum(['owner', 'member']),
  claimedPersonId: z.string().min(1).optional(),
  joinedAt: z.string().min(1),
});

export const claimInviteSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(4).max(64),
  treeId: z.string().min(1),
  targetPersonId: z.string().min(1),
  createdByUid: z.string().min(1),
  claimedByUid: z.string().min(1).optional(),
  expiresAt: z.string().min(1),
});

export const personSkeletonSchema = z
  .object({
    id: z.string().min(1),
    treeId: z.string().min(1),
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(80),
    maidenName: z.string().trim().max(80).optional(),
    birthYear: z.number().int().min(1400).max(2100).optional(),
    deathYear: z.number().int().min(1400).max(2100).optional(),
    isLiving: z.boolean(),
    gender: genderSchema.optional(),
    avatarThumbUrl: z.string().min(1).optional(),
    claimedByUid: z.string().min(1).optional(),
    guardianUid: z.string().min(1),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .strict();

export const unionSchema = z.object({
  id: z.string().min(1),
  treeId: z.string().min(1),
  partnerIds: z.array(z.string().min(1)).min(1).max(2),
  type: unionTypeSchema,
  startYear: z.number().int().min(1400).max(2100).optional(),
  endYear: z.number().int().min(1400).max(2100).optional(),
});

export const unionChildSchema = z.object({
  id: z.string().min(1),
  treeId: z.string().min(1),
  unionId: z.string().min(1),
  childId: z.string().min(1),
  pedigree: pedigreeTypeSchema,
});

export const personEntrySchema = z.object({
  id: z.string().min(1),
  treeId: z.string().min(1),
  personId: z.string().min(1),
  category: entryCategorySchema,
  label: z.string().trim().min(1).max(80),
  content: z.string().trim().min(1).max(4000),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format YYYY-MM-DD')
    .optional(),
  visibility: visibilitySchema,
  allowedUids: z.array(z.string().min(1)),
  authorUid: z.string().min(1),
  authorName: z.string().trim().min(1).max(80),
  guardianUid: z.string().min(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const mediaItemSchema = z.object({
  id: z.string().min(1),
  treeId: z.string().min(1),
  personId: z.string().min(1),
  type: mediaTypeSchema,
  storagePath: z.string().min(1),
  url: z.string().min(1),
  thumbUrl: z.string().min(1).optional(),
  caption: z.string().trim().max(300).optional(),
  sizeBytes: z.number().int().positive(),
  durationSec: z.number().nonnegative().max(180).optional(),
  visibility: visibilitySchema,
  allowedUids: z.array(z.string().min(1)),
  authorUid: z.string().min(1),
  authorName: z.string().trim().min(1).max(80),
  guardianUid: z.string().min(1),
  createdAt: z.string().min(1),
});

export const changeProposalSchema = z.object({
  id: z.string().min(1),
  treeId: z.string().min(1),
  personId: z.string().min(1),
  targetType: z.enum(['person', 'entry', 'relation']),
  targetId: z.string().min(1).optional(),
  action: z.enum(['create', 'update', 'delete']),
  summary: z.string().trim().min(2).max(200),
  before: z.record(z.unknown()).nullable(),
  after: z.record(z.unknown()).nullable(),
  proposerUid: z.string().min(1),
  proposerName: z.string().trim().min(1).max(80),
  guardianUid: z.string().min(1),
  status: z.enum(['pending', 'approved', 'rejected']),
  reviewedByUid: z.string().min(1).optional(),
  createdAt: z.string().min(1),
  resolvedAt: z.string().min(1).optional(),
});
