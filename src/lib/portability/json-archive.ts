import { z } from 'zod';
import {
  personEntrySchema,
  personSkeletonSchema,
  planTierSchema,
  unionChildSchema,
  unionSchema,
} from '@/lib/validation/schemas';
import type { PersonEntry, TreeSnapshot } from '@/types/domain';

export const portableTreeArchiveSchema = z.object({
  format: z.literal('genealo-archive-v1'),
  exportedAt: z.string().min(1),
  tree: z.object({
    name: z.string().trim().min(2).max(80),
    planTier: planTierSchema,
  }),
  persons: z.array(personSkeletonSchema).min(1),
  unions: z.array(unionSchema),
  unionChildren: z.array(unionChildSchema),
  entries: z.array(personEntrySchema),
});

export type PortableTreeArchive = z.infer<typeof portableTreeArchiveSchema>;

const PRIVATE_CONTACT_CATEGORIES = new Set<PersonEntry['category']>([
  'phone',
  'address',
  'email',
  'note',
]);

/**
 * Serializes a tree snapshot into a portable `.genealo.json` archive.
 * Optionally redacts private contact details of living people (RODO).
 */
export function buildPortableArchive(
  snapshot: TreeSnapshot,
  options: { redactLivingPrivateContacts?: boolean } = {}
): PortableTreeArchive {
  const livingPersonIds = new Set(
    snapshot.persons.filter((p) => p.isLiving).map((p) => p.id)
  );

  const filteredEntries = options.redactLivingPrivateContacts
    ? snapshot.entries.filter(
        (e) =>
          !(
            livingPersonIds.has(e.personId) &&
            PRIVATE_CONTACT_CATEGORIES.has(e.category)
          )
      )
    : snapshot.entries;

  return {
    format: 'genealo-archive-v1',
    exportedAt: new Date().toISOString(),
    tree: {
      name: snapshot.tree.name,
      planTier: snapshot.tree.planTier,
    },
    persons: snapshot.persons,
    unions: snapshot.unions,
    unionChildren: snapshot.unionChildren,
    entries: filteredEntries,
  };
}

/**
 * Validates and parses a `.genealo.json` backup file using strict Zod schemas.
 */
export function parsePortableArchive(jsonString: string): PortableTreeArchive {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonString);
  } catch {
    throw new Error('Nieprawidłowy plik JSON archiwum genealo.');
  }
  const parsed = portableTreeArchiveSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Plik archiwum nie spełnia formatu genealo-archive-v1 (${parsed.error.issues[0]?.message ?? 'błąd walidacji'}).`
    );
  }
  return parsed.data;
}
