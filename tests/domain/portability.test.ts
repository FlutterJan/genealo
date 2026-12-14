import { describe, expect, it } from 'vitest';
import {
  buildPortableArchive,
  parsePortableArchive,
} from '@/lib/portability/json-archive';
import type { TreeSnapshot } from '@/types/domain';

const now = '2026-12-14T10:00:00.000Z';

const sampleSnapshot: TreeSnapshot = {
  tree: {
    id: 't1',
    name: 'Ród Kowalskich',
    ownerUid: 'u_jan',
    planTier: 'free',
    createdAt: now,
    updatedAt: now,
  },
  members: [],
  invites: [],
  persons: [
    {
      id: 'p_living',
      treeId: 't1',
      firstName: 'Jan',
      lastName: 'Kowalski',
      isLiving: true,
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_deceased',
      treeId: 't1',
      firstName: 'Stanisław',
      lastName: 'Kowalski',
      birthYear: 1921,
      deathYear: 1998,
      isLiving: false,
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
  ],
  unions: [],
  unionChildren: [],
  entries: [
    {
      id: 'e1',
      treeId: 't1',
      personId: 'p_living',
      category: 'phone',
      label: 'Telefon',
      content: '+48 600 123 456',
      visibility: 'close',
      allowedUids: ['u_maria'],
      authorUid: 'u_jan',
      authorName: 'Jan',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'e2',
      treeId: 't1',
      personId: 'p_living',
      category: 'memory',
      label: 'Wspomnienie',
      content: 'Wspólne święta w górach.',
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_jan',
      authorName: 'Jan',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
  ],
  media: [],
  proposals: [],
};

describe('Portable .genealo.json Archive', () => {
  it('round-trips archive and preserves entries by default', () => {
    const archive = buildPortableArchive(sampleSnapshot);
    const parsed = parsePortableArchive(JSON.stringify(archive));
    expect(parsed.format).toBe('genealo-archive-v1');
    expect(parsed.entries).toHaveLength(2);
    expect(parsed.persons).toHaveLength(2);
  });

  it('redacts private contact details of living persons when RODO option is enabled', () => {
    const archive = buildPortableArchive(sampleSnapshot, {
      redactLivingPrivateContacts: true,
    });
    expect(archive.entries).toHaveLength(1);
    expect(archive.entries[0].category).toBe('memory');
  });

  it('rejects malformed or invalid archive payloads', () => {
    expect(() => parsePortableArchive('{invalid')).toThrow();
    expect(() =>
      parsePortableArchive(JSON.stringify({ format: 'wrong', persons: [] }))
    ).toThrow();
  });
});
