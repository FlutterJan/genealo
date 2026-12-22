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
import { planAddRelative } from '@/lib/graph/engine';
import { createId } from '@/lib/utils';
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

const STORAGE_KEY = 'genealo_sandbox_state_v1';

const DEMO_PORTRAIT_URLS: Record<string, string> = {
  p_stanislaw: '/portraits/p_stanislaw.webp',
  p_helena: '/portraits/p_helena.webp',
  p_jozef: '/portraits/p_jozef.webp',
  p_maria: '/portraits/p_maria.webp',
  p_marek: '/portraits/p_marek.webp',
  p_anna: '/portraits/p_anna.webp',
  p_ewelinadiv: '/portraits/p_ewelinadiv.webp',
  p_katarzyna: '/portraits/p_katarzyna.webp',
  p_piotr: '/portraits/p_piotr.webp',
  p_jan: '/portraits/p_jan.webp',
  p_zofia: '/portraits/p_zofia.webp',
  p_oliwia: '/portraits/p_oliwia.webp',
  p_tomek: '/portraits/p_tomek.webp',
};

export const SANDBOX_PERSONAS: UserIdentity[] = [
  {
    uid: 'u_jan',
    displayName: 'Jan Kowalski (Ty)',
    email: 'jan.kowalski@rodzina.pl',
    avatarUrl: '/portraits/p_jan.webp',
  },
  {
    uid: 'u_maria',
    displayName: 'Babcia Maria',
    email: 'maria.kowalska@rodzina.pl',
    avatarUrl: '/portraits/p_maria.webp',
  },
  {
    uid: 'u_tomek',
    displayName: 'Kuzyn Tomek',
    email: 'tomek.nowak@rodzina.pl',
    avatarUrl: '/portraits/p_tomek.webp',
  },
];

interface SandboxDatabase {
  activeUserUid: string;
  trees: Record<string, TreeSnapshot>;
}

function buildSeedDatabase(): SandboxDatabase {
  const treeId = 'tree_kowalscy';
  const now = '2026-12-01T10:00:00.000Z';

  const tree: Tree = {
    id: treeId,
    name: 'Ród Kowalskich i Nowaków',
    ownerUid: 'u_jan',
    planTier: 'free',
    createdAt: now,
    updatedAt: now,
  };

  const members: TreeMember[] = [
    {
      uid: 'u_jan',
      displayName: 'Jan Kowalski',
      email: 'jan.kowalski@rodzina.pl',
      role: 'owner',
      claimedPersonId: 'p_jan',
      joinedAt: now,
    },
    {
      uid: 'u_maria',
      displayName: 'Babcia Maria',
      email: 'maria.kowalska@rodzina.pl',
      role: 'member',
      claimedPersonId: 'p_maria',
      joinedAt: now,
    },
    {
      uid: 'u_tomek',
      displayName: 'Kuzyn Tomek',
      email: 'tomek.nowak@rodzina.pl',
      role: 'member',
      claimedPersonId: 'p_tomek',
      joinedAt: now,
    },
  ];

  const persons: Person[] = [
    {
      id: 'p_stanislaw',
      treeId,
      firstName: 'Stanisław',
      lastName: 'Kowalski',
      birthYear: 1922,
      deathYear: 1998,
      isLiving: false,
      gender: 'M',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_helena',
      treeId,
      firstName: 'Helena',
      lastName: 'Kowalska',
      maidenName: 'Wiśniewska',
      birthYear: 1926,
      deathYear: 2005,
      isLiving: false,
      gender: 'F',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_jozef',
      treeId,
      firstName: 'Józef',
      lastName: 'Kowalski',
      birthYear: 1947,
      deathYear: 2019,
      isLiving: false,
      gender: 'M',
      guardianUid: 'u_maria',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_maria',
      treeId,
      firstName: 'Maria',
      lastName: 'Kowalska',
      maidenName: 'Zielińska',
      birthYear: 1949,
      isLiving: true,
      gender: 'F',
      claimedByUid: 'u_maria',
      guardianUid: 'u_maria',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_marek',
      treeId,
      firstName: 'Marek',
      lastName: 'Kowalski',
      birthYear: 1971,
      isLiving: true,
      gender: 'M',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_anna',
      treeId,
      firstName: 'Anna',
      lastName: 'Kowalska',
      maidenName: 'Maj',
      birthYear: 1973,
      isLiving: true,
      gender: 'F',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_ewelinadiv',
      treeId,
      firstName: 'Ewelina',
      lastName: 'Brzozowska',
      birthYear: 1974,
      isLiving: true,
      gender: 'F',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_katarzyna',
      treeId,
      firstName: 'Katarzyna',
      lastName: 'Nowak',
      maidenName: 'Kowalska',
      birthYear: 1975,
      isLiving: true,
      gender: 'F',
      guardianUid: 'u_tomek',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_piotr',
      treeId,
      firstName: 'Piotr',
      lastName: 'Nowak',
      birthYear: 1974,
      isLiving: true,
      gender: 'M',
      guardianUid: 'u_tomek',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_jan',
      treeId,
      firstName: 'Jan',
      lastName: 'Kowalski',
      birthYear: 1998,
      isLiving: true,
      gender: 'M',
      claimedByUid: 'u_jan',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_zofia',
      treeId,
      firstName: 'Zofia',
      lastName: 'Kowalska',
      birthYear: 2001,
      isLiving: true,
      gender: 'F',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_oliwia',
      treeId,
      firstName: 'Oliwia',
      lastName: 'Kowalska',
      birthYear: 2008,
      isLiving: true,
      gender: 'F',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p_tomek',
      treeId,
      firstName: 'Tomek',
      lastName: 'Nowak',
      birthYear: 1999,
      isLiving: true,
      gender: 'M',
      claimedByUid: 'u_tomek',
      guardianUid: 'u_tomek',
      createdAt: now,
      updatedAt: now,
    },
  ];
  const personsWithPortraits: Person[] = persons.map((p) => ({
    ...p,
    avatarThumbUrl: DEMO_PORTRAIT_URLS[p.id],
  }));

  const unions: Union[] = [
    { id: 'u_pradziadkowie', treeId, partnerIds: ['p_stanislaw', 'p_helena'], type: 'marriage', startYear: 1945 },
    { id: 'u_dziadkowie', treeId, partnerIds: ['p_jozef', 'p_maria'], type: 'marriage', startYear: 1969 },
    { id: 'u_rodzice_jana', treeId, partnerIds: ['p_marek', 'p_anna'], type: 'divorced', startYear: 1996, endYear: 2004 },
    { id: 'u_marek_ewelina', treeId, partnerIds: ['p_marek', 'p_ewelinadiv'], type: 'marriage', startYear: 2007 },
    { id: 'u_nowakowie', treeId, partnerIds: ['p_katarzyna', 'p_piotr'], type: 'marriage', startYear: 1997 },
  ];

  const unionChildren: UnionChild[] = [
    { id: 'uc_1', treeId, unionId: 'u_pradziadkowie', childId: 'p_jozef', pedigree: 'biological' },
    { id: 'uc_2', treeId, unionId: 'u_dziadkowie', childId: 'p_marek', pedigree: 'biological' },
    { id: 'uc_3', treeId, unionId: 'u_dziadkowie', childId: 'p_katarzyna', pedigree: 'biological' },
    { id: 'uc_4', treeId, unionId: 'u_rodzice_jana', childId: 'p_jan', pedigree: 'biological' },
    { id: 'uc_5', treeId, unionId: 'u_rodzice_jana', childId: 'p_zofia', pedigree: 'biological' },
    { id: 'uc_6', treeId, unionId: 'u_marek_ewelina', childId: 'p_oliwia', pedigree: 'biological' },
    { id: 'uc_7', treeId, unionId: 'u_nowakowie', childId: 'p_tomek', pedigree: 'biological' },
  ];

  const entries: PersonEntry[] = [
    {
      id: 'e_maria_bio',
      treeId,
      personId: 'p_maria',
      category: 'bio',
      label: 'Historia rodzinna',
      content: 'Przez 35 lat uczyła matematyki w krakowskim liceum i prowadziła zeszyt z przepisami na sernik wiedeński.',
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_maria',
      authorName: 'Babcia Maria',
      guardianUid: 'u_maria',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'e_maria_phone',
      treeId,
      personId: 'p_maria',
      category: 'phone',
      label: 'Telefon komórkowy',
      content: '+48 602 441 908',
      visibility: 'close',
      allowedUids: ['u_jan'],
      authorUid: 'u_maria',
      authorName: 'Babcia Maria',
      guardianUid: 'u_maria',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'e_maria_address',
      treeId,
      personId: 'p_maria',
      category: 'address',
      label: 'Adres zamieszkania',
      content: 'ul. Słoneczna 14/3, 30-012 Kraków',
      visibility: 'close',
      allowedUids: ['u_jan'],
      authorUid: 'u_maria',
      authorName: 'Babcia Maria',
      guardianUid: 'u_maria',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'e_maria_bday',
      treeId,
      personId: 'p_maria',
      category: 'birth_date',
      label: 'Urodziny',
      content: '19 grudnia 1949',
      eventDate: '1949-12-19',
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_maria',
      authorName: 'Babcia Maria',
      guardianUid: 'u_maria',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'e_maria_private',
      treeId,
      personId: 'p_maria',
      category: 'note',
      label: 'Prywatna notatka (kod domofonu)',
      content: 'Kod do domofonu: #4812, zapasowy klucz u sąsiadki spod 5.',
      visibility: 'private',
      allowedUids: [],
      authorUid: 'u_maria',
      authorName: 'Babcia Maria',
      guardianUid: 'u_maria',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'e_maria_memory',
      treeId,
      personId: 'p_maria',
      category: 'memory',
      label: 'Wspomnienie z wakacji 2006',
      content: 'Pamiętam jak Babcia Maria uczyła nas lepić pierogi w drewnianej chacie w Zakopanem, gdy na zewnątrz padał letni deszcz.',
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_jan',
      authorName: 'Jan Kowalski',
      guardianUid: 'u_maria',
      createdAt: '2026-12-03T18:20:00.000Z',
      updatedAt: '2026-12-03T18:20:00.000Z',
    },
    {
      id: 'e_stanislaw_memory',
      treeId,
      personId: 'p_stanislaw',
      category: 'memory',
      label: 'Warsztat stolarski dziadka',
      content: 'Stanisław własnoręcznie wykonał dębowy stół, przy którym do dziś spotyka się cała rodzina w święta.',
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_maria',
      authorName: 'Babcia Maria',
      guardianUid: 'u_jan',
      createdAt: '2026-12-04T11:00:00.000Z',
      updatedAt: '2026-12-04T11:00:00.000Z',
    },
    {
      id: 'e_jan_phone',
      treeId,
      personId: 'p_jan',
      category: 'phone',
      label: 'Telefon',
      content: '+48 512 890 321',
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_jan',
      authorName: 'Jan Kowalski',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'e_jan_bday',
      treeId,
      personId: 'p_jan',
      category: 'birth_date',
      label: 'Urodziny',
      content: '28 grudnia 1998',
      eventDate: '1998-12-28',
      visibility: 'tree',
      allowedUids: [],
      authorUid: 'u_jan',
      authorName: 'Jan Kowalski',
      guardianUid: 'u_jan',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const invites: ClaimInvite[] = [
    {
      id: 'inv_zofia',
      code: 'ZOFIA2026',
      treeId,
      targetPersonId: 'p_zofia',
      createdByUid: 'u_jan',
      expiresAt: '2027-12-31T23:59:59.000Z',
    },
  ];

  const proposals: ChangeProposal[] = [
    {
      id: 'pr_stanislaw_birth',
      treeId,
      personId: 'p_stanislaw',
      targetType: 'person',
      targetId: 'p_stanislaw',
      action: 'update',
      summary: 'Korekta roku urodzenia Stanisława (1922 → 1921 wg aktu chrztu)',
      before: { birthYear: 1922 },
      after: { birthYear: 1921 },
      proposerUid: 'u_tomek',
      proposerName: 'Kuzyn Tomek',
      guardianUid: 'u_jan',
      status: 'pending',
      createdAt: '2026-12-10T14:30:00.000Z',
    },
  ];

  return {
    activeUserUid: 'u_jan',
    trees: {
      [treeId]: {
        tree,
        members,
        invites,
        persons: personsWithPortraits,
        unions,
        unionChildren,
        entries,
        media: [],
        proposals,
      },
    },
  };
}

function readDb(): SandboxDatabase {
  if (typeof window === 'undefined') return buildSeedDatabase();
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const seed = buildSeedDatabase();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
  try {
    const parsed = JSON.parse(raw) as SandboxDatabase;
    // Backfill V5 editorial demo portraits into any previously saved sandbox cache
    let mutated = false;
    for (const snap of Object.values(parsed.trees ?? {})) {
      for (const p of snap.persons ?? []) {
        if (!p.avatarThumbUrl && DEMO_PORTRAIT_URLS[p.id]) {
          p.avatarThumbUrl = DEMO_PORTRAIT_URLS[p.id];
          mutated = true;
        }
      }
    }
    if (mutated) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    const seed = buildSeedDatabase();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

function writeDb(db: SandboxDatabase): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }
}

function fileToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Nie udało się odczytać pliku.'));
    reader.readAsDataURL(blob);
  });
}

export class LocalSandboxRepository implements GenealoRepository {
  readonly mode = 'sandbox' as const;

  async getCurrentUser(): Promise<UserIdentity | null> {
    const db = readDb();
    return SANDBOX_PERSONAS.find((p) => p.uid === db.activeUserUid) ?? SANDBOX_PERSONAS[0];
  }

  listSandboxPersonas(): UserIdentity[] {
    return SANDBOX_PERSONAS;
  }

  async switchSandboxPersona(uid: string): Promise<UserIdentity> {
    const db = readDb();
    const persona = SANDBOX_PERSONAS.find((p) => p.uid === uid) ?? SANDBOX_PERSONAS[0];
    db.activeUserUid = persona.uid;
    writeDb(db);
    return persona;
  }

  async listTrees(uid: string): Promise<Tree[]> {
    const db = readDb();
    return Object.values(db.trees)
      .filter((snap) => snap.members.some((m) => m.uid === uid) || snap.tree.ownerUid === uid)
      .map((snap) => snap.tree);
  }

  async getTreeSnapshot(treeId: string, viewerUid: string): Promise<TreeSnapshot> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Nie znaleziono drzewa.');
    const isMember = snap.members.some((m) => m.uid === viewerUid);
    if (!isMember && snap.tree.ownerUid !== viewerUid) {
      throw new Error('Brak dostępu do tego drzewa.');
    }

    return {
      ...snap,
      entries: snap.entries.filter((e) => canViewerReadScopedItem(viewerUid, e)),
      media: snap.media.filter((m) => canViewerReadScopedItem(viewerUid, m)),
    };
  }

  async createTree(user: UserIdentity, input: CreateTreeInput): Promise<Tree> {
    const db = readDb();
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

    const founder: Person = {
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
    };

    const member: TreeMember = {
      uid: user.uid,
      displayName: user.displayName,
      email: user.email,
      role: 'owner',
      claimedPersonId: personId,
      joinedAt: now,
    };

    db.trees[treeId] = {
      tree,
      members: [member],
      invites: [],
      persons: [founder],
      unions: [],
      unionChildren: [],
      entries: [],
      media: [],
      proposals: [],
    };
    writeDb(db);
    return tree;
  }

  async addRelative(
    treeId: string,
    actor: UserIdentity,
    input: AddRelativeInput
  ): Promise<{ person: Person; union: Union }> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');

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

    snap.persons.push(plan.newPerson);
    let resultUnion = plan.newUnion ?? plan.updatedUnion;
    if (plan.newUnion) snap.unions.push(plan.newUnion);
    if (plan.updatedUnion) {
      const idx = snap.unions.findIndex((u) => u.id === plan.updatedUnion!.id);
      if (idx >= 0) snap.unions[idx] = plan.updatedUnion;
    }
    if (plan.newUnionChild) {
      snap.unionChildren.push(plan.newUnionChild);
      if (!resultUnion) {
        resultUnion = snap.unions.find((u) => u.id === plan.newUnionChild!.unionId);
      }
    }
    snap.tree.updatedAt = new Date().toISOString();
    writeDb(db);
    return { person: plan.newPerson, union: resultUnion! };
  }

  async updatePersonOrPropose(
    treeId: string,
    actor: UserIdentity,
    input: UpdatePersonInput
  ): Promise<{ applied: boolean; proposal?: ChangeProposal }> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');

    const idx = snap.persons.findIndex((p) => p.id === input.personId);
    if (idx < 0) throw new Error('Nie znaleziono osoby.');
    const existing = snap.persons[idx];
    const now = new Date().toISOString();

    const canDirectEdit =
      existing.guardianUid === actor.uid || snap.tree.ownerUid === actor.uid;

    if (canDirectEdit) {
      snap.persons[idx] = {
        ...existing,
        ...input.patch,
        updatedAt: now,
      };
      writeDb(db);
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
      summary: input.summary || `Propozycja aktualizacji profilu: ${existing.firstName} ${existing.lastName}`,
      before,
      after,
      proposerUid: actor.uid,
      proposerName: actor.displayName,
      guardianUid: existing.guardianUid,
      status: 'pending',
      createdAt: now,
    };

    snap.proposals.unshift(proposal);
    writeDb(db);
    return { applied: false, proposal };
  }

  async addEntry(
    treeId: string,
    actor: UserIdentity,
    input: SaveEntryInput
  ): Promise<PersonEntry> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
    const person = snap.persons.find((p) => p.id === input.personId);
    if (!person) throw new Error('Osoba nie istnieje.');

    const now = new Date().toISOString();
    const entry: PersonEntry = {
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
    };
    snap.entries.unshift(entry);
    writeDb(db);
    return entry;
  }

  async updateEntryOrPropose(
    treeId: string,
    actor: UserIdentity,
    entryId: string,
    patch: Partial<Pick<PersonEntry, 'label' | 'content' | 'eventDate' | 'visibility' | 'allowedUids'>>,
    summary?: string
  ): Promise<{ applied: boolean; proposal?: ChangeProposal }> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
    const idx = snap.entries.findIndex((e) => e.id === entryId);
    if (idx < 0) throw new Error('Wpis nie istnieje.');
    const existing = snap.entries[idx];
    const now = new Date().toISOString();

    const canDirect =
      existing.authorUid === actor.uid ||
      existing.guardianUid === actor.uid ||
      snap.tree.ownerUid === actor.uid;

    if (canDirect) {
      snap.entries[idx] = { ...existing, ...patch, updatedAt: now };
      writeDb(db);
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
    snap.proposals.unshift(proposal);
    writeDb(db);
    return { applied: false, proposal };
  }

  async deleteEntry(treeId: string, actor: UserIdentity, entryId: string): Promise<void> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) return;
    const entry = snap.entries.find((e) => e.id === entryId);
    if (!entry) return;
    if (
      entry.authorUid !== actor.uid &&
      entry.guardianUid !== actor.uid &&
      snap.tree.ownerUid !== actor.uid
    ) {
      throw new Error('Brak uprawnień do usunięcia wpisu.');
    }
    snap.entries = snap.entries.filter((e) => e.id !== entryId);
    writeDb(db);
  }

  async uploadMedia(
    treeId: string,
    actor: UserIdentity,
    input: SaveMediaInput
  ): Promise<MediaItem> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
    const personIdx = snap.persons.findIndex((p) => p.id === input.personId);
    if (personIdx < 0) throw new Error('Osoba nie istnieje.');
    const person = snap.persons[personIdx];

    const url = await fileToDataUrl(input.file);
    const thumbUrl = input.thumbBlob ? await fileToDataUrl(input.thumbBlob) : url;
    const now = new Date().toISOString();

    const item: MediaItem = {
      id: createId('m'),
      treeId,
      personId: input.personId,
      type: input.type,
      storagePath: `sandbox/${treeId}/${input.personId}/${input.file.name}`,
      url,
      thumbUrl: input.type === 'photo' ? thumbUrl : undefined,
      caption: input.caption?.trim() || undefined,
      sizeBytes: input.file.size,
      durationSec: input.durationSec,
      visibility: input.visibility,
      allowedUids: input.allowedUids,
      authorUid: actor.uid,
      authorName: actor.displayName,
      guardianUid: person.guardianUid,
      createdAt: now,
    };
    snap.media.unshift(item);

    if (input.setAsAvatar && input.type === 'photo') {
      snap.persons[personIdx] = {
        ...person,
        avatarThumbUrl: thumbUrl,
        updatedAt: now,
      };
    }

    writeDb(db);
    return item;
  }

  async deleteMedia(treeId: string, actor: UserIdentity, mediaId: string): Promise<void> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) return;
    const media = snap.media.find((m) => m.id === mediaId);
    if (!media) return;
    if (
      media.authorUid !== actor.uid &&
      media.guardianUid !== actor.uid &&
      snap.tree.ownerUid !== actor.uid
    ) {
      throw new Error('Brak uprawnień do usunięcia materiału.');
    }
    snap.media = snap.media.filter((m) => m.id !== mediaId);
    writeDb(db);
  }

  async resolveProposal(
    treeId: string,
    reviewer: UserIdentity,
    proposalId: string,
    decision: 'approved' | 'rejected'
  ): Promise<void> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
    const idx = snap.proposals.findIndex((p) => p.id === proposalId);
    if (idx < 0) throw new Error('Propozycja nie istnieje.');
    const proposal = snap.proposals[idx];
    if (proposal.guardianUid !== reviewer.uid && snap.tree.ownerUid !== reviewer.uid) {
      throw new Error('Tylko opiekun profilu lub właściciel drzewa może rozpatrzyć propozycję.');
    }

    const now = new Date().toISOString();
    if (decision === 'approved' && proposal.after) {
      if (proposal.targetType === 'person') {
        const pIdx = snap.persons.findIndex((p) => p.id === proposal.personId);
        if (pIdx >= 0) {
          const cleanPatch: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(proposal.after)) {
            if (v !== null) cleanPatch[k] = v;
          }
          snap.persons[pIdx] = {
            ...snap.persons[pIdx],
            ...(cleanPatch as Partial<Person>),
            updatedAt: now,
          };
        }
      } else if (proposal.targetType === 'entry' && proposal.targetId) {
        const eIdx = snap.entries.findIndex((e) => e.id === proposal.targetId);
        if (eIdx >= 0) {
          snap.entries[eIdx] = {
            ...snap.entries[eIdx],
            ...(proposal.after as Partial<PersonEntry>),
            updatedAt: now,
          };
        }
      }
    }

    snap.proposals[idx] = {
      ...proposal,
      status: decision,
      reviewedByUid: reviewer.uid,
      resolvedAt: now,
    };
    writeDb(db);
  }

  async resetSandboxDemo(): Promise<void> {
    const seed = buildSeedDatabase();
    writeDb(seed);
  }

  async updateTreeSettings(
    treeId: string,
    actor: UserIdentity,
    patch: { name?: string; planTier?: 'free' | 'plus' }
  ): Promise<Tree> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
    if (snap.tree.ownerUid !== actor.uid) {
      throw new Error('Tylko właściciel drzewa może zmienić ustawienia.');
    }
    snap.tree = {
      ...snap.tree,
      name: patch.name?.trim() || snap.tree.name,
      planTier: patch.planTier ?? snap.tree.planTier,
      updatedAt: new Date().toISOString(),
    };
    writeDb(db);
    return snap.tree;
  }

  async importTreeArchive(actor: UserIdentity, payload: ImportTreePayload): Promise<Tree> {
    const db = readDb();
    const snap = buildImportedTreeSnapshot(actor, payload);
    db.trees[snap.tree.id] = snap;
    writeDb(db);
    return snap.tree;
  }

  async deletePerson(treeId: string, actor: UserIdentity, personId: string): Promise<void> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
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

    snap.persons = snap.persons.filter((p) => p.id !== personId);
    snap.unionChildren = snap.unionChildren.filter((uc) => uc.childId !== personId);

    const nextUnions: Union[] = [];
    for (const u of snap.unions) {
      if (!u.partnerIds.includes(personId)) {
        nextUnions.push(u);
        continue;
      }
      const remaining = u.partnerIds.filter((pid) => pid !== personId);
      const hasChildren = snap.unionChildren.some((uc) => uc.unionId === u.id);
      if (remaining.length > 0 && (remaining.length === 2 || hasChildren)) {
        nextUnions.push({
          ...u,
          partnerIds: remaining,
          type: remaining.length === 1 ? 'single_parent' : u.type,
        });
      } else {
        snap.unionChildren = snap.unionChildren.filter((uc) => uc.unionId !== u.id);
      }
    }
    snap.unions = nextUnions;
    snap.entries = snap.entries.filter((e) => e.personId !== personId);
    snap.media = snap.media.filter((m) => m.personId !== personId);
    snap.proposals = snap.proposals.filter((pr) => pr.personId !== personId);
    snap.tree.updatedAt = new Date().toISOString();
    writeDb(db);
  }

  async updateUnion(treeId: string, actor: UserIdentity, input: UpdateUnionInput): Promise<void> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
    if (!snap.members.some((m) => m.uid === actor.uid)) {
      throw new Error('Brak dostępu do drzewa.');
    }
    const idx = snap.unions.findIndex((u) => u.id === input.unionId);
    if (idx < 0) throw new Error('Związek nie istnieje.');
    snap.unions[idx] = {
      ...snap.unions[idx],
      type: input.type,
      startYear: input.startYear,
      endYear: input.endYear,
    };
    snap.tree.updatedAt = new Date().toISOString();
    writeDb(db);
  }

  async createClaimInvite(
    treeId: string,
    actor: UserIdentity,
    targetPersonId: string
  ): Promise<ClaimInvite> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Drzewo nie istnieje.');
    const code = createId('').toUpperCase().slice(0, 8);
    const invite: ClaimInvite = {
      id: createId('inv'),
      code,
      treeId,
      targetPersonId,
      createdByUid: actor.uid,
      expiresAt: new Date(Date.now() + 30 * 86400_000).toISOString(),
    };
    snap.invites.push(invite);
    writeDb(db);
    return invite;
  }

  async claimInvite(
    treeId: string,
    code: string,
    actor: UserIdentity
  ): Promise<{ personId: string }> {
    const db = readDb();
    const snap = db.trees[treeId];
    if (!snap) throw new Error('Nie znaleziono drzewa dla tego zaproszenia.');
    const invIdx = snap.invites.findIndex(
      (i) => i.code.toUpperCase() === code.trim().toUpperCase()
    );
    if (invIdx < 0) throw new Error('Kod zaproszenia jest nieprawidłowy.');
    const invite = snap.invites[invIdx];
    if (invite.claimedByUid && invite.claimedByUid !== actor.uid) {
      throw new Error('To zaproszenie zostało już wykorzystane.');
    }

    const pIdx = snap.persons.findIndex((p) => p.id === invite.targetPersonId);
    if (pIdx < 0) throw new Error('Powiązana osoba nie istnieje.');
    const targetPerson = snap.persons[pIdx];
    if (targetPerson.claimedByUid && targetPerson.claimedByUid !== actor.uid) {
      throw new Error('Ten profil należy już do innego członka rodziny.');
    }

    const now = new Date().toISOString();
    snap.persons[pIdx] = {
      ...targetPerson,
      claimedByUid: actor.uid,
      guardianUid: actor.uid,
      updatedAt: now,
    };
    snap.invites[invIdx] = { ...invite, claimedByUid: actor.uid };

    if (!snap.members.some((m) => m.uid === actor.uid)) {
      snap.members.push({
        uid: actor.uid,
        displayName: actor.displayName,
        email: actor.email,
        role: 'member',
        claimedPersonId: targetPerson.id,
        joinedAt: now,
      });
    }
    writeDb(db);
    return { personId: targetPerson.id };
  }
}
