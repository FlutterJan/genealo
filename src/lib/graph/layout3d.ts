import {
  buildGraphAdjacency,
  type FamilyGraphData,
} from '@/lib/graph/engine';

export type Vec3 = [number, number, number];
export type SculptureLayoutMode = 'tree' | 'terrace';

export interface PersonBlock3DLayout {
  id: string;
  position: Vec3;
  rotationY: number;
  generation: number;
}

export interface UnionBridge3DLayout {
  id: string;
  position: Vec3;
  rotationY: number;
  width: number;
  partnerPositions: Vec3[];
}

export interface BranchTube3DLayout {
  id: string;
  points: Vec3[];
  startRadius: number;
  endRadius: number;
  fromUnionId?: string;
  toPersonId?: string;
  isTrunk?: boolean;
}

export interface LeafBud3DLayout {
  position: Vec3;
  rotation: Vec3;
  scale: number;
}

export interface TerraceStep3DLayout {
  generation: number;
  y: number;
  z: number;
  width: number;
  depth: number;
}

export interface World3DLayoutResult {
  persons: Map<string, PersonBlock3DLayout>;
  unions: Map<string, UnionBridge3DLayout>;
  branches: BranchTube3DLayout[];
  leaves: LeafBud3DLayout[];
  terraces: TerraceStep3DLayout[];
  generationOrder: Map<number, string[]>;
  maxGeneration: number;
  boundsRadius: number;
}

export interface MagneticNeighbors {
  parents: string[];
  spouses: string[];
  siblings: string[];
  children: string[];
  prevInGenId: string | null;
  nextInGenId: string | null;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function computeGenerations(graph: FamilyGraphData): Map<string, number> {
  const gen = new Map<string, number>();
  for (const p of graph.persons) gen.set(p.id, 0);

  const adj = buildGraphAdjacency(graph);
  const maxIter = Math.max(4, graph.persons.length * 2);

  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;

    for (const uc of graph.unionChildren) {
      const union = adj.unionById.get(uc.unionId);
      if (!union) continue;
      let maxParent = 0;
      for (const pid of union.partnerIds) {
        maxParent = Math.max(maxParent, gen.get(pid) ?? 0);
      }
      const nextChildGen = maxParent + 1;
      if ((gen.get(uc.childId) ?? 0) < nextChildGen) {
        gen.set(uc.childId, nextChildGen);
        changed = true;
      }
    }

    for (const u of graph.unions) {
      let maxPartnerGen = 0;
      for (const pid of u.partnerIds) {
        maxPartnerGen = Math.max(maxPartnerGen, gen.get(pid) ?? 0);
      }
      for (const pid of u.partnerIds) {
        if ((gen.get(pid) ?? 0) < maxPartnerGen) {
          gen.set(pid, maxPartnerGen);
          changed = true;
        }
      }
    }

    if (!changed) break;
  }

  return gen;
}

function orderPersonsByGeneration(
  graph: FamilyGraphData,
  genMap: Map<string, number>
): { byGen: Map<number, string[]>; maxGen: number } {
  const adj = buildGraphAdjacency(graph);
  let maxGen = 0;
  const rawByGen = new Map<number, string[]>();

  for (const p of graph.persons) {
    const g = genMap.get(p.id) ?? 0;
    maxGen = Math.max(maxGen, g);
    const list = rawByGen.get(g) ?? [];
    list.push(p.id);
    rawByGen.set(g, list);
  }

  const orderedByGen = new Map<number, string[]>();
  const rankInGen = new Map<string, number>();

  for (let g = 0; g <= maxGen; g++) {
    const ids = rawByGen.get(g) ?? [];
    // Compute parent barycenter score for smooth branch ordering
    const scoreOf = (pid: string): number => {
      const pUnions = adj.parentUnionsByChildId.get(pid) ?? [];
      const parentRanks: number[] = [];
      for (const u of pUnions) {
        for (const parentId of u.partnerIds) {
          const r = rankInGen.get(parentId);
          if (r !== undefined) parentRanks.push(r);
        }
      }
      if (parentRanks.length > 0) {
        return parentRanks.reduce((a, b) => a + b, 0) / parentRanks.length;
      }
      return 9999;
    };

    const sortedSeeds = [...ids].sort((a, b) => {
      const sa = scoreOf(a);
      const sb = scoreOf(b);
      if (sa !== sb) return sa - sb;
      return a.localeCompare(b);
    });

    // Group partners side-by-side
    const placed = new Set<string>();
    const finalOrder: string[] = [];
    for (const pid of sortedSeeds) {
      if (placed.has(pid)) continue;
      placed.add(pid);
      finalOrder.push(pid);
      for (const u of adj.unionsByPartnerId.get(pid) ?? []) {
        for (const partnerId of u.partnerIds) {
          if (!placed.has(partnerId) && (genMap.get(partnerId) ?? 0) === g) {
            placed.add(partnerId);
            finalOrder.push(partnerId);
          }
        }
      }
    }

    finalOrder.forEach((pid, idx) => rankInGen.set(pid, idx));
    orderedByGen.set(g, finalOrder);
  }

  return { byGen: orderedByGen, maxGen };
}

/**
 * Computes pure 3D coordinates for either the sculptural living 3D Tree (`tree`)
 * or stepped Blender architectural terraces (`terrace`).
 * Zero Three.js, React, or Firebase imports.
 */
export function computeWorld3DLayout(
  graph: FamilyGraphData,
  mode: SculptureLayoutMode = 'tree'
): World3DLayoutResult {
  const persons = new Map<string, PersonBlock3DLayout>();
  const unions = new Map<string, UnionBridge3DLayout>();
  const branches: BranchTube3DLayout[] = [];
  const leaves: LeafBud3DLayout[] = [];
  const terraces: TerraceStep3DLayout[] = [];

  if (graph.persons.length === 0) {
    return {
      persons,
      unions,
      branches,
      leaves,
      terraces,
      generationOrder: new Map(),
      maxGeneration: 0,
      boundsRadius: 6,
    };
  }

  const genMap = computeGenerations(graph);
  const { byGen, maxGen } = orderPersonsByGeneration(graph, genMap);
  let maxDist = 6;

  if (mode === 'tree') {
    for (let g = 0; g <= maxGen; g++) {
      const ids = byGen.get(g) ?? [];
      const count = ids.length;
      if (count === 0) continue;

      const y = 1.55 + g * 3.05;
      const minChord = 2.95;
      const span =
        count === 1
          ? 0
          : Math.min(Math.PI * 1.28, Math.max(Math.PI * 0.56, (count - 1) * 0.45));
      const baseRadius = 2.55 + g * 2.35;
      const radius =
        count === 1
          ? baseRadius
          : Math.max(baseRadius, (minChord * (count - 1)) / Math.max(0.45, span));

      maxDist = Math.max(maxDist, radius + 2.5);

      ids.forEach((pid, idx) => {
        const theta = count === 1 ? 0 : -span / 2 + (idx / (count - 1)) * span;
        const x = Number((Math.sin(theta) * radius).toFixed(3));
        const z = Number((Math.cos(theta) * radius).toFixed(3));
        const rotY = Number((theta * 0.72).toFixed(3));
        persons.set(pid, {
          id: pid,
          position: [x, y, z],
          rotationY: rotY,
          generation: g,
        });
      });
    }

    // Central organic trunk rising from stone plinth
    const trunkTopY = 1.6 + maxGen * 2.85;
    branches.push({
      id: 'trunk_main',
      isTrunk: true,
      startRadius: 0.48,
      endRadius: 0.14,
      points: [
        [0, 0, 0],
        [-0.22, trunkTopY * 0.25, -0.15],
        [0.18, trunkTopY * 0.55, 0.1],
        [-0.1, trunkTopY * 0.82, -0.05],
        [0, trunkTopY, 0],
      ],
    });
  } else {
    // Stepped architectural Blender terraces
    for (let g = 0; g <= maxGen; g++) {
      const ids = byGen.get(g) ?? [];
      const count = ids.length;
      if (count === 0) continue;

      const y = (maxGen - g) * 1.9 + 1.15;
      const z = (g - maxGen / 2) * 5.0;
      const spacing = 2.85;
      const totalWidth = Math.max(4.6, (count - 1) * spacing + 3.8);

      terraces.push({
        generation: g,
        y: Number((y - 0.82).toFixed(3)),
        z: Number(z.toFixed(3)),
        width: Number(totalWidth.toFixed(3)),
        depth: 3.4,
      });

      ids.forEach((pid, idx) => {
        const x = Number(((idx - (count - 1) / 2) * spacing).toFixed(3));
        const rotY = Number((-x * 0.02).toFixed(3));
        persons.set(pid, {
          id: pid,
          position: [x, y, z],
          rotationY: rotY,
          generation: g,
        });
        maxDist = Math.max(maxDist, Math.hypot(x, z) + 2.5);
      });
    }
  }

  // Union bridges between partners
  for (const u of graph.unions) {
    const pLayouts = u.partnerIds
      .map((pid) => persons.get(pid))
      .filter((l): l is PersonBlock3DLayout => Boolean(l));
    if (pLayouts.length === 0) continue;

    const avgX =
      pLayouts.reduce((acc, l) => acc + l.position[0], 0) / pLayouts.length;
    const avgY =
      pLayouts.reduce((acc, l) => acc + l.position[1], 0) / pLayouts.length;
    const avgZ =
      pLayouts.reduce((acc, l) => acc + l.position[2], 0) / pLayouts.length;

    const chordDist =
      pLayouts.length === 2
        ? Math.hypot(
            pLayouts[1].position[0] - pLayouts[0].position[0],
            pLayouts[1].position[2] - pLayouts[0].position[2]
          )
        : 0.9;

    const isSpanningNonAdjacent = pLayouts.length === 2 && chordDist > 3.8;
    const width =
      pLayouts.length === 2 ? Math.max(0.8, chordDist - 0.35) : 0.9;

    const bridgeRotY =
      pLayouts.length === 2
        ? Math.atan2(
            -(pLayouts[1].position[2] - pLayouts[0].position[2]),
            pLayouts[1].position[0] - pLayouts[0].position[0]
          )
        : pLayouts[0].rotationY;

    const recess = isSpanningNonAdjacent ? 0.28 : 0.08;
    const normAngle =
      pLayouts.reduce((acc, l) => acc + l.rotationY, 0) / pLayouts.length;
    const bx = avgX - Math.sin(normAngle) * recess;
    const bz = avgZ - Math.cos(normAngle) * recess;
    const by = isSpanningNonAdjacent ? avgY - 0.74 : avgY - 0.14;

    unions.set(u.id, {
      id: u.id,
      position: [
        Number(bx.toFixed(3)),
        Number(by.toFixed(3)),
        Number(bz.toFixed(3)),
      ],
      rotationY: Number(bridgeRotY.toFixed(3)),
      width: Number(width.toFixed(3)),
      partnerPositions: pLayouts.map((l) => l.position),
    });

    // In tree mode, anchor generation-0 unions to the central trunk
    const minPartnerGen = Math.min(...pLayouts.map((l) => l.generation));
    if (mode === 'tree' && minPartnerGen === 0) {
      branches.push({
        id: `root_bough_${u.id}`,
        fromUnionId: u.id,
        startRadius: 0.24,
        endRadius: 0.1,
        points: [
          [0, 0.7, 0],
          [avgX * 0.35, 0.9, avgZ * 0.35],
          [avgX * 0.72, avgY * 0.78, avgZ * 0.72],
          [avgX, avgY - 0.48, avgZ],
        ],
      });
    }
  }

  // Also ensure unpartnered generation-0 roots connect to trunk in tree mode
  if (mode === 'tree') {
    const gen0Ids = byGen.get(0) ?? [];
    for (const pid of gen0Ids) {
      const hasUnion = graph.unions.some((u) => u.partnerIds.includes(pid));
      if (!hasUnion) {
        const pl = persons.get(pid);
        if (pl) {
          branches.push({
            id: `root_solo_${pid}`,
            toPersonId: pid,
            startRadius: 0.2,
            endRadius: 0.09,
            points: [
              [0, 0.7, 0],
              [pl.position[0] * 0.45, 0.95, pl.position[2] * 0.45],
              [pl.position[0], pl.position[1] - 0.55, pl.position[2]],
            ],
          });
        }
      }
    }
  }

  // Curved parent-union -> child branches / conduits
  for (const uc of graph.unionChildren) {
    const uLayout = unions.get(uc.unionId);
    const cLayout = persons.get(uc.childId);
    if (!uLayout || !cLayout) continue;

    const [ux, uy, uz] = uLayout.position;
    const [cx, cy, cz] = cLayout.position;

    if (mode === 'tree') {
      const midX = (ux + cx) * 0.5;
      const midZ = (uz + cz) * 0.5;
      branches.push({
        id: `branch_${uc.id}`,
        fromUnionId: uc.unionId,
        toPersonId: uc.childId,
        startRadius: 0.14,
        endRadius: 0.068,
        points: [
          [ux, uy - 0.34, uz],
          [ux * 0.72 + midX * 0.28, uy + (cy - uy) * 0.26, uz * 0.72 + midZ * 0.28],
          [midX * 0.9, uy + (cy - uy) * 0.58, midZ * 0.9],
          [cx, cy - 0.74, cz],
        ],
      });
    } else {
      branches.push({
        id: `conduit_${uc.id}`,
        fromUnionId: uc.unionId,
        toPersonId: uc.childId,
        startRadius: 0.088,
        endRadius: 0.056,
        points: [
          [ux, uy - 0.46, uz - 0.08],
          [ux, uy - 0.84, uz + (cz - uz) * 0.34],
          [cx, cy - 0.76, uz + (cz - uz) * 0.76],
          [cx, cy - 0.76, cz - 0.16],
        ],
      });
    }
  }

  // Minimalist sculpted canopy leaves in tree mode
  if (mode === 'tree') {
    for (const p of graph.persons) {
      const pl = persons.get(p.id);
      if (!pl) continue;
      const leafCount = pl.generation === 0 ? 4 : 9;
      for (let i = 0; i < leafCount; i++) {
        const s1 = hashSeed(`${p.id}_a_${i}`);
        const s2 = hashSeed(`${p.id}_b_${i}`);
        const s3 = hashSeed(`${p.id}_c_${i}`);
        const angle = s1 * Math.PI * 2;
        const spread = 0.85 + s2 * 1.45;
        const lx = pl.position[0] + Math.cos(angle) * spread;
        const ly = pl.position[1] + 0.75 + s3 * 1.35;
        const lz = pl.position[2] + Math.sin(angle) * spread;

        leaves.push({
          position: [Number(lx.toFixed(3)), Number(ly.toFixed(3)), Number(lz.toFixed(3))],
          rotation: [
            Number(((s1 - 0.5) * 0.9).toFixed(3)),
            Number((s2 * Math.PI * 2).toFixed(3)),
            Number(((s3 - 0.5) * 0.9).toFixed(3)),
          ],
          scale: Number((0.18 + s2 * 0.18).toFixed(3)),
        });
      }
    }
  }

  return {
    persons,
    unions,
    branches,
    leaves,
    terraces,
    generationOrder: byGen,
    maxGeneration: maxGen,
    boundsRadius: Number(maxDist.toFixed(2)),
  };
}

/**
 * Pure helper returning immediate family & same-generation rail neighbors
 * for quick magnetic jumps around an active 3D person block.
 */
export function getMagneticNeighbors(
  graph: FamilyGraphData,
  layout: World3DLayoutResult,
  personId: string
): MagneticNeighbors {
  const adj = buildGraphAdjacency(graph);
  const pLayout = layout.persons.get(personId);

  const parents = new Set<string>();
  const siblings = new Set<string>();
  for (const pu of adj.parentUnionsByChildId.get(personId) ?? []) {
    for (const parentId of pu.partnerIds) {
      if (parentId !== personId) parents.add(parentId);
    }
    for (const uc of adj.childrenByUnionId.get(pu.id) ?? []) {
      if (uc.childId !== personId) siblings.add(uc.childId);
    }
  }

  const spouses = new Set<string>();
  const children = new Set<string>();
  for (const u of adj.unionsByPartnerId.get(personId) ?? []) {
    for (const partnerId of u.partnerIds) {
      if (partnerId !== personId) spouses.add(partnerId);
    }
    for (const uc of adj.childrenByUnionId.get(u.id) ?? []) {
      if (uc.childId !== personId) children.add(uc.childId);
    }
  }

  let prevInGenId: string | null = null;
  let nextInGenId: string | null = null;
  if (pLayout) {
    const genIds = layout.generationOrder.get(pLayout.generation) ?? [];
    const idx = genIds.indexOf(personId);
    if (idx > 0) prevInGenId = genIds[idx - 1];
    if (idx >= 0 && idx < genIds.length - 1) nextInGenId = genIds[idx + 1];
  }

  return {
    parents: [...parents],
    spouses: [...spouses],
    siblings: [...siblings],
    children: [...children],
    prevInGenId,
    nextInGenId,
  };
}
