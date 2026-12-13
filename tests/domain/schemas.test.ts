import { describe, expect, it } from 'vitest';
import {
  changeProposalSchema,
  mediaItemSchema,
  personEntrySchema,
  personSkeletonSchema,
  treeSchema,
  unionSchema,
} from '@/lib/validation/schemas';

describe('Genealo Domain Schemas', () => {
  const now = '2026-12-14T00:00:00.000Z';

  it('accepts valid tree with free or plus planTier', () => {
    expect(
      treeSchema.parse({
        id: 'tree_1',
        name: 'Ród Kowalskich',
        ownerUid: 'u_jan',
        planTier: 'free',
        createdAt: now,
        updatedAt: now,
      }).planTier
    ).toBe('free');
  });

  it('rejects private PII on Person skeleton via strict schema', () => {
    const result = personSkeletonSchema.safeParse({
      id: 'p_1',
      treeId: 'tree_1',
      firstName: 'Jan',
      lastName: 'Kowalski',
      isLiving: true,
      guardianUid: 'u_jan',
      phone: '+48 600 100 200',
      createdAt: now,
      updatedAt: now,
    });
    expect(result.success).toBe(false);
  });

  it('validates PersonEntry with visibility and allowedUids', () => {
    const entry = personEntrySchema.parse({
      id: 'e_1',
      treeId: 'tree_1',
      personId: 'p_1',
      category: 'phone',
      label: 'Telefon komórkowy',
      content: '+48 601 222 333',
      visibility: 'close',
      allowedUids: ['u_maria'],
      authorUid: 'u_jan',
      authorName: 'Jan Kowalski',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    });
    expect(entry.visibility).toBe('close');
  });

  it('rejects invalid visibility or negative media size', () => {
    const badEntry = personEntrySchema.safeParse({
      id: 'e_2',
      treeId: 'tree_1',
      personId: 'p_1',
      category: 'address',
      label: 'Adres',
      content: 'ul. Lipowa 4',
      visibility: 'public_internet',
      allowedUids: [],
      authorUid: 'u_jan',
      authorName: 'Jan',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    });
    expect(badEntry.success).toBe(false);

    const badMedia = mediaItemSchema.safeParse({
      id: 'm_1',
      treeId: 'tree_1',
      personId: 'p_1',
      type: 'video',
      storagePath: 'trees/t1/media/clip.mp4',
      url: 'https://example.com/clip.mp4',
      sizeBytes: -100,
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_jan',
      authorName: 'Jan',
      guardianUid: 'u_jan',
      createdAt: now,
    });
    expect(badMedia.success).toBe(false);
  });

  it('accepts divorce union and change proposal', () => {
    const union = unionSchema.parse({
      id: 'u_1',
      treeId: 'tree_1',
      partnerIds: ['p_1', 'p_2'],
      type: 'divorced',
      startYear: 1998,
      endYear: 2012,
    });
    expect(union.type).toBe('divorced');

    const proposal = changeProposalSchema.parse({
      id: 'pr_1',
      treeId: 'tree_1',
      personId: 'p_2',
      targetType: 'person',
      targetId: 'p_2',
      action: 'update',
      summary: 'Korekta roku urodzenia',
      before: { birthYear: 1972 },
      after: { birthYear: 1971 },
      proposerUid: 'u_tomek',
      proposerName: 'Kuzyn Tomek',
      guardianUid: 'u_jan',
      status: 'pending',
      createdAt: now,
    });
    expect(proposal.status).toBe('pending');
  });
});
