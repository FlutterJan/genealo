import { beforeAll, afterAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';

let testEnv: RulesTestEnvironment;

const TREE_ID = 'tree_queries';
const OWNER_UID = 'u_jan';
const CLOSE_UID = 'u_maria';
const COUSIN_UID = 'u_tomek';
const NEW_USER_UID = 'u_zofia_new';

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
    const now = '2026-12-14T10:00:00.000Z';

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

    await setDoc(doc(db, `trees/${TREE_ID}/members/${COUSIN_UID}`), {
      uid: COUSIN_UID,
      displayName: 'Kuzyn Tomek',
      email: 'tomek@example.com',
      role: 'member',
      claimedPersonId: 'p_tomek',
      joinedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/persons/p_zofia`), {
      firstName: 'Zofia',
      lastName: 'Kowalska',
      isLiving: true,
      guardianUid: OWNER_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/invites/ZOFIA2026`), {
      id: 'ZOFIA2026',
      code: 'ZOFIA2026',
      treeId: TREE_ID,
      targetPersonId: 'p_zofia',
      createdByUid: OWNER_UID,
      expiresAt: '2028-01-01T00:00:00.000Z',
    });

    // Mix of tree, close, and private entries inside the same subcollection
    await setDoc(doc(db, `trees/${TREE_ID}/entries/e_tree`), {
      personId: 'p_zofia',
      category: 'bio',
      label: 'Życiorys',
      content: 'Architektka z Gdańska.',
      visibility: 'tree',
      allowedUids: [],
      authorUid: OWNER_UID,
      authorName: 'Jan Kowalski',
      guardianUid: OWNER_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/entries/e_close`), {
      personId: 'p_zofia',
      category: 'phone',
      label: 'Telefon',
      content: '+48 600 999 888',
      visibility: 'close',
      allowedUids: [CLOSE_UID],
      authorUid: OWNER_UID,
      authorName: 'Jan Kowalski',
      guardianUid: OWNER_UID,
      createdAt: now,
      updatedAt: now,
    });

    await setDoc(doc(db, `trees/${TREE_ID}/entries/e_private`), {
      personId: 'p_zofia',
      category: 'note',
      label: 'Prywatne',
      content: 'Tajna notatka',
      visibility: 'private',
      allowedUids: [],
      authorUid: OWNER_UID,
      authorName: 'Jan Kowalski',
      guardianUid: OWNER_UID,
      createdAt: now,
      updatedAt: now,
    });
  });
});

describe('Cloud Firestore Queries vs Rules Integration', () => {
  it('allows collectionGroup(members) ONLY for own uid', async () => {
    const ownerDb = testEnv.authenticatedContext(OWNER_UID).firestore();
    await assertSucceeds(
      getDocs(query(collectionGroup(ownerDb, 'members'), where('uid', '==', OWNER_UID)))
    );
    await assertFails(
      getDocs(query(collectionGroup(ownerDb, 'members'), where('uid', '==', COUSIN_UID)))
    );
  });

  it('allows scoped 4-way entry queries for cousin even when private/close docs exist', async () => {
    const cousinDb = testEnv.authenticatedContext(COUSIN_UID).firestore();
    const col = collection(cousinDb, `trees/${TREE_ID}/entries`);

    await assertSucceeds(getDocs(query(col, where('visibility', '==', 'tree'))));
    await assertSucceeds(getDocs(query(col, where('authorUid', '==', COUSIN_UID))));
    await assertSucceeds(getDocs(query(col, where('guardianUid', '==', COUSIN_UID))));
    await assertSucceeds(
      getDocs(
        query(
          col,
          where('visibility', '==', 'close'),
          where('allowedUids', 'array-contains', COUSIN_UID)
        )
      )
    );
  });

  it('allows full Claim Invite flow for a brand-new authenticated user', async () => {
    const newDb = testEnv.authenticatedContext(NEW_USER_UID).firestore();
    const now = '2026-12-14T10:15:00.000Z';

    // 1. Read single invite doc by code ID (before becoming a tree member)
    await assertSucceeds(getDoc(doc(newDb, `trees/${TREE_ID}/invites/ZOFIA2026`)));

    // 2. Join tree as member
    await assertSucceeds(
      setDoc(doc(newDb, `trees/${TREE_ID}/members/${NEW_USER_UID}`), {
        uid: NEW_USER_UID,
        displayName: 'Zofia Kowalska',
        email: 'zofia@example.com',
        role: 'member',
        claimedPersonId: 'p_zofia',
        joinedAt: now,
      })
    );

    // 3. Claim unclaimed person node
    await assertSucceeds(
      updateDoc(doc(newDb, `trees/${TREE_ID}/persons/p_zofia`), {
        claimedByUid: NEW_USER_UID,
        guardianUid: NEW_USER_UID,
        updatedAt: now,
      })
    );

    // 4. Mark invite as claimed
    await assertSucceeds(
      updateDoc(doc(newDb, `trees/${TREE_ID}/invites/ZOFIA2026`), {
        claimedByUid: NEW_USER_UID,
      })
    );
  });
});
