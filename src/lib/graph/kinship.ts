import {
  buildGraphAdjacency,
  getParentIds,
  getSiblingIds,
  type FamilyGraphData,
} from '@/lib/graph/engine';
import type { Gender, Person } from '@/types/domain';

export interface KinshipResult {
  fromId: string;
  toId: string;
  label: string;
  civilDegree: number;
  generationDelta: number;
  isBloodRelation: boolean;
  commonAncestorIds: string[];
  pathPersonIds: string[];
  pathUnionIds: string[];
  explanation: string;
}

function gPick(gender: Gender | undefined, f: string, m: string, neutral?: string): string {
  if (gender === 'F') return f;
  if (gender === 'M') return m;
  return neutral ?? `${m}/${f}`;
}

interface AncestorTrace {
  depth: number;
  path: string[];
}

function collectAncestorsWithPaths(
  graph: FamilyGraphData,
  startId: string
): Map<string, AncestorTrace> {
  const adj = buildGraphAdjacency(graph);
  const best = new Map<string, AncestorTrace>([[startId, { depth: 0, path: [startId] }]]);
  const queue: Array<{ id: string; depth: number; path: string[] }> = [
    { id: startId, depth: 0, path: [startId] },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const parentId of getParentIds(adj, curr.id)) {
      const nextDepth = curr.depth + 1;
      const existing = best.get(parentId);
      if (!existing || nextDepth < existing.depth) {
        const nextPath = [...curr.path, parentId];
        best.set(parentId, { depth: nextDepth, path: nextPath });
        queue.push({ id: parentId, depth: nextDepth, path: nextPath });
      }
    }
  }
  return best;
}

function findUnionsAlongPersonSequence(
  graph: FamilyGraphData,
  personSeq: string[]
): string[] {
  const adj = buildGraphAdjacency(graph);
  const unionIds = new Set<string>();

  for (let i = 0; i < personSeq.length - 1; i++) {
    const a = personSeq[i];
    const b = personSeq[i + 1];
    // Check partner union
    for (const u of adj.unionsByPartnerId.get(a) ?? []) {
      if (u.partnerIds.includes(b)) {
        unionIds.add(u.id);
      }
      // Check parent -> child
      for (const uc of adj.childrenByUnionId.get(u.id) ?? []) {
        if (uc.childId === b) unionIds.add(u.id);
      }
    }
    // Check child -> parent
    for (const u of adj.parentUnionsByChildId.get(a) ?? []) {
      if (u.partnerIds.includes(b)) unionIds.add(u.id);
    }
    // Check shared parent union for siblings
    for (const uA of adj.parentUnionsByChildId.get(a) ?? []) {
      for (const uB of adj.parentUnionsByChildId.get(b) ?? []) {
        if (uA.id === uB.id) unionIds.add(uA.id);
      }
    }
  }
  return Array.from(unionIds);
}

function formatBloodLabel(
  up: number,
  down: number,
  target: Person,
  commonAncestorCount: number
): string {
  const g = target.gender;
  if (up === 0 && down === 0) return 'Ta sama osoba';

  // Direct ancestors (down === 0)
  if (down === 0) {
    if (up === 1) return gPick(g, 'Mama', 'Tata', 'Rodzic');
    if (up === 2) return gPick(g, 'Babcia', 'Dziadek', 'Dziadek/Babcia');
    if (up === 3) return gPick(g, 'Prababcia', 'Pradziadek', 'Pradziadek');
    return `${'Pra'.repeat(up - 2)}${gPick(g, 'babcia', 'dziadek', 'przodek')}`;
  }

  // Direct descendants (up === 0)
  if (up === 0) {
    if (down === 1) return gPick(g, 'Córka', 'Syn', 'Dziecko');
    if (down === 2) return gPick(g, 'Wnuczka', 'Wnuk', 'Wnuk/Wnuczka');
    if (down === 3) return gPick(g, 'Prawnuczka', 'Prawnuk', 'Prawnuk');
    return `${'Pra'.repeat(down - 2)}${gPick(g, 'wnuczka', 'wnuk', 'potomek')}`;
  }

  // Siblings (up === 1, down === 1)
  if (up === 1 && down === 1) {
    if (commonAncestorCount === 1) {
      return gPick(g, 'Siostra przyrodnia', 'Brat przyrodni', 'Rodzeństwo przyrodnie');
    }
    return gPick(g, 'Siostra', 'Brat', 'Rodzeństwo');
  }

  // Aunt / Uncle (up === 2, down === 1)
  if (up === 2 && down === 1) {
    return gPick(g, 'Ciocia', 'Wujek', 'Wujek/Ciocia');
  }

  // Niece / Nephew (up === 1, down === 2)
  if (up === 1 && down === 2) {
    return gPick(g, 'Siostrzenica / Bratanica', 'Siostrzeniec / Bratanek', 'Siostrzeniec/Bratanek');
  }

  // Great-aunt / Great-uncle
  if (up === 3 && down === 1) {
    return gPick(g, 'Ciocia babcia', 'Wujek dziadek', 'Starszy krewny boczny');
  }

  // Cousins of equal generation
  if (up === down && up >= 2) {
    const degree = up - 1;
    return `${gPick(g, 'Kuzynka', 'Kuzyn', 'Kuzyn(ka)')} ${degree}. stopnia`;
  }

  // Offset cousins
  const minBranch = Math.min(up, down) - 1;
  const diff = Math.abs(up - down);
  return `${gPick(g, 'Kuzynka', 'Kuzyn', 'Kuzyn(ka)')} ${minBranch}. st. (przesunięcie o ${diff} pok.)`;
}

/**
 * Computes Polish kinship degree, human-friendly relation name, and shortest path
 * between any two people using LCA (for blood relations) with fallback to undirected BFS (for in-laws/affinity).
 */
export function calculateKinship(
  graph: FamilyGraphData,
  fromId: string,
  toId: string
): KinshipResult | null {
  const adj = buildGraphAdjacency(graph);
  const fromPerson = adj.personById.get(fromId);
  const toPerson = adj.personById.get(toId);
  if (!fromPerson || !toPerson) return null;

  if (fromId === toId) {
    return {
      fromId,
      toId,
      label: 'Ty (ta sama osoba)',
      civilDegree: 0,
      generationDelta: 0,
      isBloodRelation: true,
      commonAncestorIds: [fromId],
      pathPersonIds: [fromId],
      pathUnionIds: [],
      explanation: 'Wybrano tę samą kartę w drzewie.',
    };
  }

  // 1. Check direct spouse/partner first
  for (const u of adj.unionsByPartnerId.get(fromId) ?? []) {
    if (u.partnerIds.includes(toId)) {
      const label =
        u.type === 'divorced'
          ? gPick(toPerson.gender, 'Była żona', 'Były mąż', 'Były partner')
          : u.type === 'partnership'
            ? gPick(toPerson.gender, 'Partnerka', 'Partner', 'Partner(ka)')
            : gPick(toPerson.gender, 'Żona', 'Małżonek', 'Małżonek/a');
      return {
        fromId,
        toId,
        label,
        civilDegree: 1,
        generationDelta: 0,
        isBloodRelation: false,
        commonAncestorIds: [],
        pathPersonIds: [fromId, toId],
        pathUnionIds: [u.id],
        explanation: `${fromPerson.firstName} i ${toPerson.firstName} tworzą lub tworzyli wspólny związek.`,
      };
    }
  }

  // 2. Lowest Common Ancestor (LCA) for blood / adoptive lineage
  const ancFrom = collectAncestorsWithPaths(graph, fromId);
  const ancTo = collectAncestorsWithPaths(graph, toId);

  let bestScore = Infinity;
  let bestUp = 0;
  let bestDown = 0;
  let bestAncestors: string[] = [];
  let bestPath: string[] = [];

  for (const [ancId, traceA] of ancFrom.entries()) {
    const traceB = ancTo.get(ancId);
    if (!traceB) continue;
    const score = traceA.depth + traceB.depth;
    if (score < bestScore) {
      bestScore = score;
      bestUp = traceA.depth;
      bestDown = traceB.depth;
      bestAncestors = [ancId];
      bestPath = [...traceA.path, ...traceB.path.slice(0, -1).reverse()];
    } else if (score === bestScore && traceA.depth === bestUp && traceB.depth === bestDown) {
      bestAncestors.push(ancId);
    }
  }

  if (bestScore < Infinity) {
    const label = formatBloodLabel(bestUp, bestDown, toPerson, bestAncestors.length);
    const civilDegree = bestUp + bestDown;
    const pathUnionIds = findUnionsAlongPersonSequence(graph, bestPath);

    return {
      fromId,
      toId,
      label,
      civilDegree,
      generationDelta: bestUp - bestDown,
      isBloodRelation: true,
      commonAncestorIds: bestAncestors,
      pathPersonIds: bestPath,
      pathUnionIds,
      explanation:
        bestUp === 0 || bestDown === 0
          ? `Linia prosta (${civilDegree}. stopień wg prawa cywilnego).`
          : bestAncestors.length === 1
            ? `Linia boczna przez 1 wspólnego przodka (${civilDegree}. stopień pokrewieństwa).`
            : `Linia boczna przez ${bestAncestors.length} wspólnych przodków (${civilDegree}. stopień pokrewieństwa).`,
    };
  }

  // 3. Fallback: undirected BFS through parents, children, and partners (affinity / in-laws)
  const visited = new Set<string>([fromId]);
  const parentMap = new Map<string, string>();
  const queue: string[] = [fromId];
  let found = false;

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === toId) {
      found = true;
      break;
    }
    const neighbors = new Set<string>([
      ...getParentIds(adj, curr),
      ...getSiblingIds(adj, curr),
    ]);
    for (const u of adj.unionsByPartnerId.get(curr) ?? []) {
      for (const pid of u.partnerIds) neighbors.add(pid);
      for (const uc of adj.childrenByUnionId.get(u.id) ?? []) neighbors.add(uc.childId);
    }
    for (const n of neighbors) {
      if (!visited.has(n)) {
        visited.add(n);
        parentMap.set(n, curr);
        queue.push(n);
      }
    }
  }

  if (!found) return null;

  const path: string[] = [];
  let cursor: string | undefined = toId;
  while (cursor) {
    path.unshift(cursor);
    cursor = parentMap.get(cursor);
  }

  // Friendly labels for 2-step in-laws
  let label = `Powinowactwo (${path.length - 1} kroki)`;
  if (path.length === 3) {
    const mid = path[1];
    const fromPartners = (adj.unionsByPartnerId.get(fromId) ?? []).flatMap((u) => u.partnerIds);
    const toParents = getParentIds(adj, toId);
    const fromParents = getParentIds(adj, fromId);
    if (fromPartners.includes(mid) && getParentIds(adj, mid).includes(toId)) {
      label = gPick(toPerson.gender, 'Teściowa', 'Teść', 'Teść/Teściowa');
    } else if (toParents.some((p) => fromPartners.includes(p))) {
      label = gPick(toPerson.gender, 'Synowa / Pasierbica', 'Zięć / Pasierb');
    } else if (fromParents.includes(mid) && (adj.unionsByPartnerId.get(mid) ?? []).some((u) => u.partnerIds.includes(toId))) {
      label = gPick(toPerson.gender, 'Macocha / Partnerka rodzica', 'Ojczym / Partner rodzica');
    } else {
      label = gPick(toPerson.gender, 'Szwagierka / Bratowa', 'Szwagier / Szwagier');
    }
  }

  return {
    fromId,
    toId,
    label,
    civilDegree: path.length - 1,
    generationDelta: 0,
    isBloodRelation: false,
    commonAncestorIds: [],
    pathPersonIds: path,
    pathUnionIds: findUnionsAlongPersonSequence(graph, path),
    explanation: `Najkrótsza ścieżka rodzinna przez związki (${path.length - 1} kroki).`,
  };
}
