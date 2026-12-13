import type {
  PedigreeType,
  Person,
  Union,
  UnionChild,
  UnionType,
} from '@/types/domain';
import { createId } from '@/lib/utils';

export interface FamilyGraphData {
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
}

export interface GraphAdjacency {
  personById: Map<string, Person>;
  unionById: Map<string, Union>;
  unionsByPartnerId: Map<string, Union[]>;
  parentUnionsByChildId: Map<string, Union[]>;
  childrenByUnionId: Map<string, UnionChild[]>;
  childLinkByUnionAndChild: Map<string, UnionChild>;
}

/**
 * Builds fast lookup indices for the Person + Union + UnionChild family graph.
 */
export function buildGraphAdjacency(graph: FamilyGraphData): GraphAdjacency {
  const personById = new Map<string, Person>();
  const unionById = new Map<string, Union>();
  const unionsByPartnerId = new Map<string, Union[]>();
  const parentUnionsByChildId = new Map<string, Union[]>();
  const childrenByUnionId = new Map<string, UnionChild[]>();
  const childLinkByUnionAndChild = new Map<string, UnionChild>();

  for (const p of graph.persons) {
    personById.set(p.id, p);
  }
  for (const u of graph.unions) {
    unionById.set(u.id, u);
    for (const pid of u.partnerIds) {
      const list = unionsByPartnerId.get(pid) ?? [];
      list.push(u);
      unionsByPartnerId.set(pid, list);
    }
  }
  for (const uc of graph.unionChildren) {
    const list = childrenByUnionId.get(uc.unionId) ?? [];
    list.push(uc);
    childrenByUnionId.set(uc.unionId, list);
    childLinkByUnionAndChild.set(`${uc.unionId}::${uc.childId}`, uc);

    const parentUnion = unionById.get(uc.unionId);
    if (parentUnion) {
      const pUnions = parentUnionsByChildId.get(uc.childId) ?? [];
      pUnions.push(parentUnion);
      parentUnionsByChildId.set(uc.childId, pUnions);
    }
  }

  return {
    personById,
    unionById,
    unionsByPartnerId,
    parentUnionsByChildId,
    childrenByUnionId,
    childLinkByUnionAndChild,
  };
}

/**
 * Returns direct parents of a person.
 */
export function getParentIds(adj: GraphAdjacency, personId: string): string[] {
  const result = new Set<string>();
  const parentUnions = adj.parentUnionsByChildId.get(personId) ?? [];
  for (const u of parentUnions) {
    for (const pid of u.partnerIds) result.add(pid);
  }
  return Array.from(result);
}

/**
 * Returns direct children of a person across all their unions.
 */
export function getChildIds(adj: GraphAdjacency, personId: string): string[] {
  const result = new Set<string>();
  const unions = adj.unionsByPartnerId.get(personId) ?? [];
  for (const u of unions) {
    for (const uc of adj.childrenByUnionId.get(u.id) ?? []) {
      result.add(uc.childId);
    }
  }
  return Array.from(result);
}

/**
 * Returns current & former partners of a person.
 */
export function getPartnerIds(adj: GraphAdjacency, personId: string): string[] {
  const result = new Set<string>();
  const unions = adj.unionsByPartnerId.get(personId) ?? [];
  for (const u of unions) {
    for (const pid of u.partnerIds) {
      if (pid !== personId) result.add(pid);
    }
  }
  return Array.from(result);
}

/**
 * Returns full and half siblings of a person.
 */
export function getSiblingIds(adj: GraphAdjacency, personId: string): string[] {
  const parents = getParentIds(adj, personId);
  const result = new Set<string>();
  for (const parentId of parents) {
    for (const childId of getChildIds(adj, parentId)) {
      if (childId !== personId) result.add(childId);
    }
  }
  return Array.from(result);
}

/**
 * Checks whether `candidateAncestorId` is already a descendant of `personId`,
 * which would create an ancestor-descendant cycle if added as parent.
 */
export function isDescendantOf(
  adj: GraphAdjacency,
  potentialDescendantId: string,
  ancestorId: string
): boolean {
  if (potentialDescendantId === ancestorId) return true;
  const visited = new Set<string>([ancestorId]);
  const queue = [ancestorId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const childId of getChildIds(adj, curr)) {
      if (childId === potentialDescendantId) return true;
      if (!visited.has(childId)) {
        visited.add(childId);
        queue.push(childId);
      }
    }
  }
  return false;
}

/**
 * Computes claimed UIDs of 1st-degree relatives (parents, partners, children, siblings)
 * for the default `close` privacy visibility group.
 */
export function computeFirstDegreeAllowedUids(
  graph: FamilyGraphData,
  personId: string
): string[] {
  const adj = buildGraphAdjacency(graph);
  const relatedPersonIds = new Set<string>([
    ...getParentIds(adj, personId),
    ...getPartnerIds(adj, personId),
    ...getChildIds(adj, personId),
    ...getSiblingIds(adj, personId),
  ]);

  const uids = new Set<string>();
  const anchor = adj.personById.get(personId);
  if (anchor?.claimedByUid) uids.add(anchor.claimedByUid);

  for (const pid of relatedPersonIds) {
    const p = adj.personById.get(pid);
    if (p?.claimedByUid) uids.add(p.claimedByUid);
  }
  return Array.from(uids);
}

export interface FocusSubgraph {
  personIds: Set<string>;
  unionIds: Set<string>;
  hiddenCountsByPersonId: Map<string, number>;
}

/**
 * Extracts a focused 2-3 generation neighborhood around `focusPersonId`, plus any explicitly
 * expanded branches, and calculates `+N` hidden relative counts on boundary nodes.
 */
export function extractFocusSubgraph(
  graph: FamilyGraphData,
  focusPersonId: string,
  expandedPersonIds: Set<string> = new Set(),
  maxDistance = 2
): FocusSubgraph {
  const adj = buildGraphAdjacency(graph);
  if (!adj.personById.has(focusPersonId)) {
    return {
      personIds: new Set(graph.persons.map((p) => p.id)),
      unionIds: new Set(graph.unions.map((u) => u.id)),
      hiddenCountsByPersonId: new Map(),
    };
  }

  const visiblePersons = new Set<string>([focusPersonId]);
  const queue: Array<{ id: string; dist: number }> = [{ id: focusPersonId, dist: 0 }];
  const visited = new Set<string>([focusPersonId]);

  const getImmediateNeighbors = (pid: string): string[] => [
    ...getParentIds(adj, pid),
    ...getPartnerIds(adj, pid),
    ...getChildIds(adj, pid),
    ...getSiblingIds(adj, pid),
  ];

  while (queue.length > 0) {
    const { id, dist } = queue.shift()!;
    const canExpandBeyond = dist < maxDistance || expandedPersonIds.has(id);
    if (!canExpandBeyond) continue;

    for (const nId of getImmediateNeighbors(id)) {
      visiblePersons.add(nId);
      if (!visited.has(nId)) {
        visited.add(nId);
        const nextDist = expandedPersonIds.has(id) ? Math.min(dist, maxDistance - 1) + 1 : dist + 1;
        queue.push({ id: nId, dist: nextDist });
      }
    }
  }

  // Also ensure any partner sharing a visible union is included so couples never split awkwardly
  const visibleUnions = new Set<string>();
  for (const u of graph.unions) {
    const hasVisiblePartner = u.partnerIds.some((pid) => visiblePersons.has(pid));
    const children = adj.childrenByUnionId.get(u.id) ?? [];
    const hasVisibleChild = children.some((uc) => visiblePersons.has(uc.childId));

    if (hasVisiblePartner && (u.partnerIds.every((pid) => visiblePersons.has(pid)) || hasVisibleChild)) {
      visibleUnions.add(u.id);
      for (const pid of u.partnerIds) visiblePersons.add(pid);
    }
  }

  // Count hidden immediate neighbors for each visible person
  const hiddenCountsByPersonId = new Map<string, number>();
  for (const pid of visiblePersons) {
    const hiddenCount = getImmediateNeighbors(pid).filter((n) => !visiblePersons.has(n)).length;
    if (hiddenCount > 0) {
      hiddenCountsByPersonId.set(pid, hiddenCount);
    }
  }

  return { personIds: visiblePersons, unionIds: visibleUnions, hiddenCountsByPersonId };
}

export interface RelativePlanResult {
  newPerson: Person;
  newUnion?: Union;
  updatedUnion?: Union;
  newUnionChild?: UnionChild;
}

/**
 * Computes pure graph entities needed to attach a new relative (`parent`, `partner`, `child`, or `sibling`).
 */
export function planAddRelative(
  graph: FamilyGraphData,
  params: {
    treeId: string;
    anchorPersonId: string;
    relation: 'parent' | 'partner' | 'child' | 'sibling';
    targetUnionId?: string;
    unionType?: UnionType;
    pedigree?: PedigreeType;
    guardianUid: string;
    personInput: {
      firstName: string;
      lastName: string;
      maidenName?: string;
      birthYear?: number;
      deathYear?: number;
      isLiving: boolean;
      gender?: 'F' | 'M' | 'X';
    };
  }
): RelativePlanResult {
  const adj = buildGraphAdjacency(graph);
  const anchor = adj.personById.get(params.anchorPersonId);
  if (!anchor) {
    throw new Error('Osoba bazowa nie istnieje w drzewie.');
  }

  const now = new Date().toISOString();
  const newPerson: Person = {
    id: createId('p'),
    treeId: params.treeId,
    firstName: params.personInput.firstName.trim(),
    lastName: params.personInput.lastName.trim(),
    maidenName: params.personInput.maidenName?.trim() || undefined,
    birthYear: params.personInput.birthYear,
    deathYear: params.personInput.deathYear,
    isLiving: params.personInput.isLiving,
    gender: params.personInput.gender,
    guardianUid: params.guardianUid,
    createdAt: now,
    updatedAt: now,
  };

  if (params.relation === 'partner') {
    const newUnion: Union = {
      id: createId('u'),
      treeId: params.treeId,
      partnerIds: [anchor.id, newPerson.id],
      type: params.unionType ?? 'marriage',
    };
    return { newPerson, newUnion };
  }

  if (params.relation === 'child') {
    const existingUnion =
      (params.targetUnionId && adj.unionById.get(params.targetUnionId)) ||
      (adj.unionsByPartnerId.get(anchor.id) ?? [])[0];

    if (existingUnion) {
      return {
        newPerson,
        newUnionChild: {
          id: createId('uc'),
          treeId: params.treeId,
          unionId: existingUnion.id,
          childId: newPerson.id,
          pedigree: params.pedigree ?? 'biological',
        },
      };
    }

    const newUnion: Union = {
      id: createId('u'),
      treeId: params.treeId,
      partnerIds: [anchor.id],
      type: 'single_parent',
    };
    return {
      newPerson,
      newUnion,
      newUnionChild: {
        id: createId('uc'),
        treeId: params.treeId,
        unionId: newUnion.id,
        childId: newPerson.id,
        pedigree: params.pedigree ?? 'biological',
      },
    };
  }

  if (params.relation === 'parent') {
    const existingParentUnion = (adj.parentUnionsByChildId.get(anchor.id) ?? [])[0];
    if (existingParentUnion && existingParentUnion.partnerIds.length < 2) {
      const updatedUnion: Union = {
        ...existingParentUnion,
        partnerIds: [...existingParentUnion.partnerIds, newPerson.id],
        type:
          existingParentUnion.type === 'single_parent'
            ? (params.unionType ?? 'marriage')
            : existingParentUnion.type,
      };
      return { newPerson, updatedUnion };
    }

    const newUnion: Union = {
      id: createId('u'),
      treeId: params.treeId,
      partnerIds: [newPerson.id],
      type: 'single_parent',
    };
    return {
      newPerson,
      newUnion,
      newUnionChild: {
        id: createId('uc'),
        treeId: params.treeId,
        unionId: newUnion.id,
        childId: anchor.id,
        pedigree: params.pedigree ?? 'biological',
      },
    };
  }

  // Sibling: attach to specified parent union, first parent union, or create an unknown single-parent union linking both
  const targetParentUnion =
    (params.targetUnionId && adj.unionById.get(params.targetUnionId)) ||
    (adj.parentUnionsByChildId.get(anchor.id) ?? [])[0];

  if (targetParentUnion) {
    return {
      newPerson,
      newUnionChild: {
        id: createId('uc'),
        treeId: params.treeId,
        unionId: targetParentUnion.id,
        childId: newPerson.id,
        pedigree: params.pedigree ?? 'biological',
      },
    };
  }

  // Create placeholder parent union? Better: anchor has no known parent yet, create a placeholder parent so siblings share a real parent node.
  throw new Error('Aby dodać rodzeństwo, dodaj najpierw przynajmniej jednego rodzica.');
}
