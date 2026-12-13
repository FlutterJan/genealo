import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';

let testEnv: RulesTestEnvironment;

const TREE_ID = 'tree_kowalscy';
const OWNER_UID = 'u_jan';
const CLOSE_UID = 'u_maria';
const COUSIN_UID = 'u_tomek';
const OUTSIDER_UID = 'u_stranger';

beforeAll(async () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-genealo',
    firestore: {
      rules,
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

afterAll(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = '2026-12-14T00:00:00.000Z';

    await setDoc(doc(db, `trees/${TREE_ID}`), {
      name: 'Ród Kowalskich',
      ownerUid: OWNER_UID,
      planTier: 'free',
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/members/${OWNER_UID}`), {
      uid: OWNER_UID,
      displayName: 'Jan Kowalski',
      email: 'jan@example.com',
      role: 'owner',
      claimedPersonId: 'p_jan',
      joinedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/members/${CLOSE_UID}`), {
      uid: CLOSE_UID,
      displayName: 'Babcia Maria',
      email: 'maria@example.com',
      role: 'member',
      claimedPersonId: 'p_maria',
      joinedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/members/${COUSIN_UID}`), {
      uid: COUSIN_UID,
      displayName: 'Kuzyn Tomek',
      email: 'tomek@example.com',
      role: 'member',
      claimedPersonId: 'p_tomek',
      joinedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/persons/p_maria`), {
      firstName: 'Maria',
      lastName: 'Kowalska',
      isLiving: true,
      claimedByUid: CLOSE_UID,
      guardianUid: CLOSE_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/entries/e_tree`), {
      personId: 'p_maria',
      category: 'bio',
      label: 'Życiorys',
      content: 'Urodzona w Krakowie.',
      visibility: 'tree',
      allowedUids: [],
      authorUid: CLOSE_UID,
      authorName: 'Babcia Maria',
      guardianUid: CLOSE_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/entries/e_close_phone`), {
      personId: 'p_maria',
      category: 'phone',
      label: 'Telefon',
      content: '+48 600 111 222',
      visibility: 'close',
      allowedUids: [OWNER_UID],
      authorUid: CLOSE_UID,
      authorName: 'Babcia Maria',
      guardianUid: CLOSE_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/entries/e_private_note`), {
      personId: 'p_maria',
      category: 'note',
      label: 'Osobista notatka',
      content: 'Kod do bramy 4421',
      visibility: 'private',
      allowedUids: [],
      authorUid: CLOSE_UID,
      authorName: 'Babcia Maria',
      guardianUid: CLOSE_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/proposals/pr_1`), {
      personId: 'p_maria',
      targetType: 'person',
      targetId: 'p_maria',
      action: 'update',
      summary: 'Dodanie nazwiska panieńskiego',
      before: { maidenName: null },
      after: { maidenName: 'Zielińska' },
      proposerUid: COUSIN_UID,
      proposerName: 'Kuzyn Tomek',
      guardianUid: CLOSE_UID,
      status: 'pending',
      createdAt: now,
    });
  });
});

describe('Firestore Security Rules — Privacy & Proposals', () => {
  it('blocks unauthenticated reads on tree and persons (RODO)', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, `trees/${TREE_ID}`)));
    await assertFails(getDoc(doc(anonDb, `trees/${TREE_ID}/persons/p_maria`)));
  });

  it('blocks authenticated non-members from reading any tree data', async () => {
    const outsiderDb = testEnv.authenticatedContext(OUTSIDER_UID).firestore();
    await assertFails(getDoc(doc(outsiderDb, `trees/${TREE_ID}/persons/p_maria`)));
    await assertFails(getDoc(doc(outsiderDb, `trees/${TREE_ID}/entries/e_tree`)));
  });

  it('enforces tree / close / private visibility strictly at DB level', async () => {
    const closeDb = testEnv.authenticatedContext(OWNER_UID).firestore();
    const cousinDb = testEnv.authenticatedContext(COUSIN_UID).firestore();
    const authorDb = testEnv.authenticatedContext(CLOSE_UID).firestore();

    // Everyone in tree reads visibility: 'tree'
    await assertSucceeds(getDoc(doc(cousinDb, `trees/${TREE_ID}/entries/e_tree`)));

    // Close relative in allowedUids reads 'close' phone, distant cousin cannot
    await assertSucceeds(getDoc(doc(closeDb, `trees/${TREE_ID}/entries/e_close_phone`)));
    await assertFails(getDoc(doc(cousinDb, `trees/${TREE_ID}/entries/e_close_phone`)));

    // Private note readable ONLY by author/guardian (even close relative or distant cousin blocked)
    await assertSucceeds(getDoc(doc(authorDb, `trees/${TREE_ID}/entries/e_private_note`)));
    await assertFails(getDoc(doc(closeDb, `trees/${TREE_ID}/entries/e_private_note`)));
    await assertFails(getDoc(doc(cousinDb, `trees/${TREE_ID}/entries/e_private_note`)));
  });

  it('blocks non-guardian from overwriting Person or adding PII directly', async () => {
    const cousinDb = testEnv.authenticatedContext(COUSIN_UID).firestore();
    const guardianDb = testEnv.authenticatedContext(CLOSE_UID).firestore();

    await assertFails(
      updateDoc(doc(cousinDb, `trees/${TREE_ID}/persons/p_maria`), {
        firstName: 'Maria Anna',
      })
    );

    // Even guardian cannot attach private PII keys like 'phone' onto Person skeleton
    await assertFails(
      updateDoc(doc(guardianDb, `trees/${TREE_ID}/persons/p_maria`), {
        phone: '+48 600 000 000',
      })
    );
  });

  it('allows member to submit proposal and ONLY guardian/owner to approve it', async () => {
    const cousinDb = testEnv.authenticatedContext(COUSIN_UID).firestore();
    const guardianDb = testEnv.authenticatedContext(CLOSE_UID).firestore();

    await assertSucceeds(
      setDoc(doc(cousinDb, `trees/${TREE_ID}/proposals/pr_new`), {
        personId: 'p_maria',
        targetType: 'person',
        targetId: 'p_maria',
        action: 'update',
        summary: 'Rok urodzenia 1948',
        before: { birthYear: null },
        after: { birthYear: 1948 },
        proposerUid: COUSIN_UID,
        proposerName: 'Kuzyn Tomek',
        guardianUid: CLOSE_UID,
        status: 'pending',
        createdAt: '2026-12-14T01:00:00.000Z',
      })
    );

    // Proposer cannot self-approve
    await assertFails(
      updateDoc(doc(cousinDb, `trees/${TREE_ID}/proposals/pr_1`), {
        status: 'approved',
        reviewedByUid: COUSIN_UID,
      })
    );

    // Guardian can approve
    await assertSucceeds(
      updateDoc(doc(guardianDb, `trees/${TREE_ID}/proposals/pr_1`), {
        status: 'approved',
        reviewedByUid: CLOSE_UID,
        resolvedAt: '2026-12-14T01:05:00.000Z',
      })
    );
  });
});
