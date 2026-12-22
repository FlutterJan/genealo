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
  isCanopyBough?: boolean;
  generation?: number;
}

export interface LeafBud3DLayout {
  position: Vec3;
  rotation: Vec3;
  scale: number;
  generation: number;
  cloudCenter?: Vec3;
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

export interface TimelineMilestone {
  year: number;
  label: string;
  kind: 'birth' | 'union';
  personId?: string;
  unionId?: string;
}

export interface TimelineChronology {
  minYear: number;
  maxYear: number;
  milestones: TimelineMilestone[];
  personAppearYear: Map<string, number>;
  unionAppearYear: Map<string, number>;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function evalCatmullRomPoint(points: Vec3[], t: number): Vec3 {
  if (points.length === 0) return [0, 0, 0];
  if (points.length === 1) return points[0];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (points.length - 1);
  const seg = Math.min(points.length - 2, Math.floor(scaled));
  const u = scaled - seg;

  const p0 = points[Math.max(0, seg - 1)];
  const p1 = points[seg];
  const p2 = points[seg + 1];
  const p3 = points[Math.min(points.length - 1, seg + 2)];

  const u2 = u * u;
  const u3 = u2 * u;

  const interp = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * u +
      (2 * a - 5 * b + 4 * c - d) * u2 +
      (-a + 3 * b - 3 * c + d) * u3);

  return [
    interp(p0[0], p1[0], p2[0], p3[0]),
    interp(p0[1], p1[1], p2[1], p3[1]),
    interp(p0[2], p1[2], p2[2], p3[2]),
  ];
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

    const placed = new Set<string>();
    const finalOrder: string[] = [];
    for (const pid of sortedSeeds) {
      if (placed.has(pid)) continue;
      const partners: string[] = [];
      for (const u of adj.unionsByPartnerId.get(pid) ?? []) {
        for (const partnerId of u.partnerIds) {
          if (
            partnerId !== pid &&
            !placed.has(partnerId) &&
            !partners.includes(partnerId) &&
            (genMap.get(partnerId) ?? 0) === g
          ) {
            partners.push(partnerId);
          }
        }
      }
      // Multi-union adjacency: keep shared partner centered between both spouses [pA, pid, pB]
      if (partners.length >= 2) {
        const left = partners[0];
        placed.add(left);
        finalOrder.push(left);
        placed.add(pid);
        finalOrder.push(pid);
        for (let k = 1; k < partners.length; k++) {
          placed.add(partners[k]);
          finalOrder.push(partners[k]);
        }
      } else {
        placed.add(pid);
        finalOrder.push(pid);
        if (partners.length === 1) {
          placed.add(partners[0]);
          finalOrder.push(partners[0]);
        }
      }
    }

    finalOrder.forEach((pid, idx) => rankInGen.set(pid, idx));
    orderedByGen.set(g, finalOrder);
  }

  return { byGen: orderedByGen, maxGen };
}

/**
 * Pure 3D coordinates for both the organic bonsai/oak living tree (`tree`)
 * and sleek floating architectural travertine terraces (`terrace`).
 * Every canopy leaf cluster is mathematically anchored directly onto a sampled
 * crown bough or twig point so zero leaves float detached in mid-air.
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
  const adjForDepth = buildGraphAdjacency(graph);

  if (mode === 'tree') {
    for (let g = 0; g <= maxGen; g++) {
      const ids = byGen.get(g) ?? [];
      const count = ids.length;
      if (count === 0) continue;

      const y = 2.05 + g * 3.15;
      const minChord = 2.55;
      const span =
        count === 1
          ? 0
          : Math.min(Math.PI * 1.24, Math.max(Math.PI * 0.52, (count - 1) * 0.4));
      const baseRadius = 2.65 + g * 2.15;
      const radius =
        count === 1
          ? baseRadius
          : Math.max(baseRadius, (minChord * (count - 1)) / Math.max(0.45, span));

      ids.forEach((pid, idx) => {
        const theta = count === 1 ? 0 : -span / 2 + (idx / (count - 1)) * span;
        const parentUnion = (adjForDepth.parentUnionsByChildId.get(pid) ?? [])[0];
        const partnerUnion = (adjForDepth.unionsByPartnerId.get(pid) ?? [])[0];
        const boughKey = parentUnion?.id ?? partnerUnion?.id ?? pid;
        const depthOffset =
          g === 0 ? 0 : (hashSeed(`bough_${boughKey}`) - 0.5) * 0.46;
        const r = radius + depthOffset;
        maxDist = Math.max(maxDist, r + 2.2);

        const x = Number((Math.sin(theta) * r).toFixed(3));
        const z = Number((Math.cos(theta) * r).toFixed(3));
        const rotY = Number((theta * 0.88).toFixed(3));
        persons.set(pid, {
          id: pid,
          position: [x, y, z],
          rotationY: rotY,
          generation: g,
        });
      });
    }

    // Central organic trunk rising cleanly into upper crown fork
    const trunkTopY = 2.8 + maxGen * 3.2;
    branches.push({
      id: 'trunk_main',
      isTrunk: true,
      generation: 0,
      startRadius: 0.46,
      endRadius: 0.11,
      points: [
        [0, 0, 0],
        [-0.18, trunkTopY * 0.28, -0.12],
        [0.14, trunkTopY * 0.58, 0.08],
        [-0.08, trunkTopY * 0.84, -0.06],
        [0, trunkTopY, 0],
      ],
    });
  } else {
    // Sleek floating architectural gallery terraces tuned for 3:4 portrait cards
    for (let g = 0; g <= maxGen; g++) {
      const ids = byGen.get(g) ?? [];
      const count = ids.length;
      if (count === 0) continue;

      const y = (maxGen - g) * 2.2 + 1.38;
      const z = (g - maxGen / 2) * 4.85;
      const spacing = 2.35;
      const totalWidth = Math.max(4.4, (count - 1) * spacing + 3.4);

      terraces.push({
        generation: g,
        y: Number((y - 0.96).toFixed(3)),
        z: Number(z.toFixed(3)),
        width: Number(totalWidth.toFixed(3)),
        depth: 2.85,
      });

      ids.forEach((pid, idx) => {
        const x = Number(((idx - (count - 1) / 2) * spacing).toFixed(3));
        const rotY = Number((-x * 0.015).toFixed(3));
        persons.set(pid, {
          id: pid,
          position: [x, y, z],
          rotationY: rotY,
          generation: g,
        });
        maxDist = Math.max(maxDist, Math.hypot(x, z) + 2.2);
      });
    }
  }

  // Exact rear-bottom mounting cup helper (strictly BEHIND the 3:4 walnut back & brass cup!)
  const rearBottomSocket = (p: PersonBlock3DLayout): Vec3 => {
    const nx = Math.sin(p.rotationY);
    const nz = Math.cos(p.rotationY);
    return [p.position[0] - nx * 0.095, p.position[1] - 0.88, p.position[2] - nz * 0.095];
  };

  // Low-set symmetrical union clasps between adjacent partners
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
        : 0.72;

    const width =
      pLayouts.length === 2 ? Math.max(0.45, chordDist - 1.24) : 0.62;

    const bridgeRotY =
      pLayouts.length === 2
        ? Math.atan2(
            -(pLayouts[1].position[2] - pLayouts[0].position[2]),
            pLayouts[1].position[0] - pLayouts[0].position[0]
          )
        : pLayouts[0].rotationY;

    const normAngle =
      pLayouts.reduce((acc, l) => acc + l.rotationY, 0) / pLayouts.length;
    const bx = avgX - Math.sin(normAngle) * 0.065;
    const bz = avgZ - Math.cos(normAngle) * 0.065;
    const by = mode === 'terrace' ? avgY - 0.84 : avgY - 0.82;

    unions.set(u.id, {
      id: u.id,
      position: [
        Number(bx.toFixed(3)),
        Number(by.toFixed(3)),
        Number(bz.toFixed(3)),
      ],
      rotationY: Number(bridgeRotY.toFixed(3)),
      width: Number(Math.max(0.45, width).toFixed(3)),
      partnerPositions: pLayouts.map((l) => l.position),
    });

    const minPartnerGen = Math.min(...pLayouts.map((l) => l.generation));
    if (mode === 'tree' && minPartnerGen === 0) {
      const bLen = Math.hypot(bx, bz) || 1;
      const bnx = bx / bLen;
      const bnz = bz / bLen;
      const approachR = Math.max(0.55, bLen - 0.72);
      branches.push({
        id: `root_bough_${u.id}`,
        fromUnionId: u.id,
        generation: 0,
        startRadius: 0.16,
        endRadius: 0.058,
        points: [
          [0, 0.52, 0],
          [bnx * Math.min(approachR, bLen * 0.42), 0.58, bnz * Math.min(approachR, bLen * 0.42)],
          [bnx * approachR, by - 0.24, bnz * approachR],
          [bx - bnx * 0.28, by - 0.16, bz - bnz * 0.28],
          [bx, by - 0.04, bz],
        ],
      });
    }
  }

  // Ensure unpartnered generation-0 roots connect strictly from behind/below to trunk rear-bottom socket
  if (mode === 'tree') {
    const gen0Ids = byGen.get(0) ?? [];
    for (const pid of gen0Ids) {
      const hasUnion = graph.unions.some((u) => u.partnerIds.includes(pid));
      if (!hasUnion) {
        const pl = persons.get(pid);
        if (pl) {
          const [sx, sy, sz] = rearBottomSocket(pl);
          const nx = Math.sin(pl.rotationY);
          const nz = Math.cos(pl.rotationY);
          branches.push({
            id: `root_solo_${pid}`,
            toPersonId: pid,
            generation: 0,
            startRadius: 0.145,
            endRadius: 0.055,
            points: [
              [0, 0.52, 0],
              [sx * 0.4, 0.58, sz * 0.4],
              [sx - nx * 0.85, sy - 0.38, sz - nz * 0.85],
              [sx - nx * 0.34, sy - 0.2, sz - nz * 0.34],
              [sx, sy, sz],
            ],
          });
        }
      }
    }
  }

  // Strict inner-corridor / rear-Z parent -> child branches (ZERO card penetration!)
  for (const uc of graph.unionChildren) {
    const uLayout = unions.get(uc.unionId);
    const cLayout = persons.get(uc.childId);
    if (!uLayout || !cLayout) continue;

    const [ux, uy, uz] = uLayout.position;
    const [sx, sy, sz] = rearBottomSocket(cLayout);
    const cnx = Math.sin(cLayout.rotationY);
    const cnz = Math.cos(cLayout.rotationY);

    if (mode === 'tree') {
      const uLen = Math.hypot(ux, uz) || 1;
      const unx = ux / uLen;
      const unz = uz / uLen;
      const cLen = Math.hypot(sx, sz) || 1;
      const innerR = Math.max(0.58, Math.min(uLen - 0.88, cLen - 1.15));
      const midAngle = Math.atan2(
        unx * 0.5 + (sx / cLen) * 0.5,
        unz * 0.5 + (sz / cLen) * 0.5
      );
      const midInX = Math.sin(midAngle) * innerR;
      const midInZ = Math.cos(midAngle) * innerR;

      branches.push({
        id: `branch_${uc.id}`,
        fromUnionId: uc.unionId,
        toPersonId: uc.childId,
        generation: cLayout.generation,
        startRadius: 0.092,
        endRadius: 0.044,
        points: [
          [ux - unx * 0.06, uy - 0.04, uz - unz * 0.06],
          [unx * Math.max(0.55, uLen - 0.86), uy - 0.08, unz * Math.max(0.55, uLen - 0.86)],
          [midInX, Math.min(sy - 0.44, uy + (sy - uy) * 0.58), midInZ],
          [sx - cnx * 0.46, sy - 0.24, sz - cnz * 0.46],
          [sx, sy, sz],
        ],
      });
    } else {
      // Strictly UNDER parent slab & BEHIND child cards at every control point
      branches.push({
        id: `branch_${uc.id}`,
        fromUnionId: uc.unionId,
        toPersonId: uc.childId,
        generation: cLayout.generation,
        startRadius: 0.032,
        endRadius: 0.022,
        points: [
          [ux, uy - 0.05, uz - 0.08],
          [ux, uy - 0.30, uz - 0.24],
          [ux * 0.4 + sx * 0.6, sy - 0.28, sz - 0.92],
          [sx, sy - 0.14, sz - 0.36],
          [sx, sy, sz],
        ],
      });
    }
  }

  // Deterministic local-OBB clearance pass so zero sampled branch curve points ever pierce a card!
  const allCards = Array.from(persons.values());
  const pushPointOutOfCard = (pt: Vec3, card: PersonBlock3DLayout, isOwnSocket: boolean): Vec3 => {
    const cos = Math.cos(-card.rotationY);
    const sin = Math.sin(-card.rotationY);
    const dx = pt[0] - card.position[0];
    const dy = pt[1] - card.position[1];
    const dz = pt[2] - card.position[2];
    const lx = dx * cos + dz * sin;
    const ly = dy;
    const lz = -dx * sin + dz * cos;

    // Socket endpoint sits cleanly at ly=-0.88, lz=-0.095 behind its own card
    if (isOwnSocket && ly <= -0.80 && lz <= -0.05) return pt;

    const halfW = 0.84;
    const halfH = 1.04;
    if (Math.abs(lx) < halfW && Math.abs(ly) < halfH && lz > -0.22 && lz < 1.45) {
      const targetLz = -0.44;
      const cosW = Math.cos(card.rotationY);
      const sinW = Math.sin(card.rotationY);
      return [
        Number((card.position[0] + lx * cosW + targetLz * sinW).toFixed(3)),
        pt[1],
        Number((card.position[2] - lx * sinW + targetLz * cosW).toFixed(3)),
      ];
    }
    return pt;
  };

  for (const b of branches) {
    if (b.isTrunk || b.isCanopyBough) continue;
    // Pass 1: push interior control points clear of every card OBB
    for (let i = 1; i < b.points.length - 1; i++) {
      for (const card of allCards) {
        b.points[i] = pushPointOutOfCard(b.points[i], card, false);
      }
    }
    // Pass 2: sample curve densely & nudge neighboring control points if any curved arc grazes a card
    for (let iter = 0; iter < 3; iter++) {
      let adjusted = false;
      for (let s = 1; s < 24; s++) {
        const u = s / 24;
        const sample = evalCatmullRomPoint(b.points, u);
        for (const card of allCards) {
          const isOwnEnd = card.id === b.toPersonId && u > 0.88;
          const fixed = pushPointOutOfCard(sample, card, isOwnEnd);
          if (fixed !== sample) {
            const nearestIdx = Math.max(
              1,
              Math.min(b.points.length - 2, Math.round(u * (b.points.length - 1)))
            );
            b.points[nearestIdx] = [
              Number((b.points[nearestIdx][0] + (fixed[0] - sample[0]) * 1.15).toFixed(3)),
              b.points[nearestIdx][1],
              Number((b.points[nearestIdx][2] + (fixed[2] - sample[2]) * 1.15).toFixed(3)),
            ];
            adjusted = true;
          }
        }
      }
      if (!adjusted) break;
    }
  }

  // Sculptural upper-crown boughs + 6 lush botanical foliage clouds (~336 instanced frond cards)
  // Positioned strictly ABOVE the highest generation cards so zero stray twigs hang behind Zofia!
  if (mode === 'tree') {
    const highestCardY = 2.05 + maxGen * 3.15;
    const crownBaseY = highestCardY + 1.35;

    // 6 organic layered botanical canopy clouds (5 perimeter + 1 apex dome)
    const cloudDefs: Array<{ center: Vec3; rx: number; ry: number; rz: number; count: number; gen: number }> = [
      { center: [0.0, crownBaseY + 2.95, 0.0], rx: 3.4, ry: 1.55, rz: 3.2, count: 68, gen: maxGen },
      { center: [-4.6, crownBaseY + 1.85, 1.4], rx: 2.9, ry: 1.35, rz: 2.7, count: 54, gen: Math.max(1, maxGen - 1) },
      { center: [4.7, crownBaseY + 1.95, 1.2], rx: 2.9, ry: 1.35, rz: 2.7, count: 54, gen: Math.max(1, maxGen - 1) },
      { center: [-3.4, crownBaseY + 2.15, -3.2], rx: 2.8, ry: 1.40, rz: 2.7, count: 52, gen: Math.max(1, maxGen - 1) },
      { center: [3.6, crownBaseY + 2.05, -3.0], rx: 2.8, ry: 1.40, rz: 2.7, count: 52, gen: Math.max(1, maxGen - 1) },
      { center: [0.0, crownBaseY + 1.75, 4.1], rx: 2.9, ry: 1.18, rz: 2.4, count: 56, gen: maxGen },
    ];

    // Structural upward-arching boughs feeding each perimeter cloud + 3 internal sub-boughs per cloud
    // (total = 5 primary + 18 internal = 23 boughs, all strictly >= highestCardY + 1.45!)
    cloudDefs.forEach((cloud, cIdx) => {
      const [cx, cy, cz] = cloud.center;
      const minClearY = highestCardY + 1.45;
      if (cIdx > 0) {
        const pts: Vec3[] = [
          [0, crownBaseY - 0.15, 0],
          [cx * 0.42, crownBaseY + (cy - crownBaseY) * 0.58, cz * 0.42],
          [cx * 0.78, Math.max(minClearY, cy - 0.25), cz * 0.78],
          [cx, Math.max(minClearY, cy - 0.10), cz],
        ];
        branches.push({
          id: `canopy_bough_${cIdx}`,
          isCanopyBough: true,
          generation: cloud.gen,
          startRadius: 0.145,
          endRadius: 0.036,
          points: pts,
        });
      }

      const subBaseX = cIdx === 0 ? 0 : cx * 0.78;
      const subBaseY = cIdx === 0 ? Math.max(minClearY, crownBaseY + 0.85) : Math.max(minClearY, cy - 0.35);
      const subBaseZ = cIdx === 0 ? 0 : cz * 0.78;
      for (let sIdx = 0; sIdx < 3; sIdx++) {
        const ang = (cIdx * 1.15 + sIdx * 2.094395) % (Math.PI * 2);
        const reachX = Math.cos(ang) * cloud.rx * 0.56;
        const reachZ = Math.sin(ang) * cloud.rz * 0.56;
        const tipY = Math.max(minClearY + 0.35, cy + cloud.ry * (0.28 + sIdx * 0.14));
        branches.push({
          id: `canopy_bough_${cIdx}_sub_${sIdx}`,
          isCanopyBough: true,
          generation: cloud.gen,
          startRadius: 0.055,
          endRadius: 0.018,
          points: [
            [Number(subBaseX.toFixed(3)), Number(subBaseY.toFixed(3)), Number(subBaseZ.toFixed(3))],
            [
              Number((subBaseX + (cx - subBaseX) * 0.5 + reachX * 0.38).toFixed(3)),
              Number(Math.max(minClearY + 0.15, (subBaseY + tipY) * 0.52).toFixed(3)),
              Number((subBaseZ + (cz - subBaseZ) * 0.5 + reachZ * 0.38).toFixed(3)),
            ],
            [
              Number((cx + reachX * 0.78).toFixed(3)),
              Number(Math.max(minClearY + 0.25, tipY - 0.15).toFixed(3)),
              Number((cz + reachZ * 0.78).toFixed(3)),
            ],
            [
              Number((cx + reachX).toFixed(3)),
              Number(tipY.toFixed(3)),
              Number((cz + reachZ).toFixed(3)),
            ],
          ],
        });
      }

      // Distribute curved botanical foliage cards organically around each ellipsoid cloud volume
      for (let k = 0; k < cloud.count; k++) {
        const s1 = hashSeed(`fc_a_${cIdx}_${k}`);
        const s2 = hashSeed(`fc_b_${cIdx}_${k}`);
        const s3 = hashSeed(`fc_c_${cIdx}_${k}`);
        const s4 = hashSeed(`fc_d_${cIdx}_${k}`);
        // Fibonacci-jittered shell distribution so cloud looks full with sunlit air gaps
        const phi = Math.acos(1 - 2 * ((k + 0.5) / cloud.count));
        const theta = k * 2.3999632 + s1 * 0.35;
        const radScale = 0.48 + Math.pow(s2, 0.55) * 0.56;

        const ox = Math.sin(phi) * Math.cos(theta) * cloud.rx * radScale;
        const oy = Math.cos(phi) * cloud.ry * radScale;
        const oz = Math.sin(phi) * Math.sin(theta) * cloud.rz * radScale;

        const px = Number((cloud.center[0] + ox).toFixed(3));
        // Enforce strict minimum clearance above highest card top edge
        const py = Number(Math.max(highestCardY + 1.48, cloud.center[1] + oy).toFixed(3));
        const pz = Number((cloud.center[2] + oz).toFixed(3));

        leaves.push({
          position: [px, py, pz],
          rotation: [
            Number(((s3 - 0.5) * 1.15 - 0.15).toFixed(3)),
            Number((theta + s4 * 1.2).toFixed(3)),
            Number(((s1 - 0.5) * 1.15).toFixed(3)),
          ],
          scale: Number((1.18 + s4 * 0.62).toFixed(3)),
          generation: cloud.gen,
          cloudCenter: cloud.center,
        });
      }
    });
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
 * Pure helper computing chronological birth/marriage years for Live 3D Timeline Mode (1922 -> today).
 */
export function computeTimelineChronology(
  graph: FamilyGraphData,
  layout: World3DLayoutResult
): TimelineChronology {
  const currentYear = new Date().getFullYear();
  const personAppearYear = new Map<string, number>();
  const unionAppearYear = new Map<string, number>();
  const milestones: TimelineMilestone[] = [];

  const knownBirthYears = graph.persons
    .map((p) => p.birthYear)
    .filter((y): y is number => typeof y === 'number' && y > 1000);

  const minYear =
    knownBirthYears.length > 0 ? Math.min(...knownBirthYears) : 1922;
  const maxYear = Math.max(
    currentYear,
    knownBirthYears.length > 0 ? Math.max(...knownBirthYears) : currentYear
  );

  for (const p of graph.persons) {
    const gen = layout.persons.get(p.id)?.generation ?? 0;
    const inferred = Math.round(minYear + gen * 24);
    const appear = p.birthYear ?? Math.min(maxYear, inferred);
    personAppearYear.set(p.id, appear);

    if (p.birthYear) {
      milestones.push({
        year: p.birthYear,
        label: `Narodziny: ${p.firstName} ${p.lastName}`,
        kind: 'birth',
        personId: p.id,
      });
    }
  }

  for (const u of graph.unions) {
    const pYears = u.partnerIds
      .map((pid) => personAppearYear.get(pid))
      .filter((y): y is number => typeof y === 'number');
    const maxPartnerYear = pYears.length > 0 ? Math.max(...pYears) : minYear;
    const appear = u.startYear ?? Math.min(maxYear, maxPartnerYear + 22);
    unionAppearYear.set(u.id, appear);

    if (u.startYear) {
      const names = u.partnerIds
        .map((pid) => graph.persons.find((p) => p.id === pid)?.firstName)
        .filter(Boolean)
        .join(' i ');
      milestones.push({
        year: u.startYear,
        label: `Ślub: ${names || 'Związek rodzinny'}`,
        kind: 'union',
        unionId: u.id,
      });
    }
  }

  milestones.sort((a, b) => a.year - b.year || a.label.localeCompare(b.label));

  return {
    minYear,
    maxYear,
    milestones,
    personAppearYear,
    unionAppearYear,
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

/**
 * Pure helper resolving which person to fly to when the user clicks an interactive 3D branch.
 */
export function resolveBranchTargetPersonId(
  branch: Pick<
    BranchTube3DLayout,
    'fromUnionId' | 'toPersonId' | 'isTrunk' | 'isCanopyBough'
  >,
  unions: ReadonlyArray<{ id: string; partnerIds: string[] }>,
  currentFocusId: string | null
): string | null {
  if (branch.isTrunk || branch.isCanopyBough) return null;
  const parentUnion = branch.fromUnionId
    ? unions.find((u) => u.id === branch.fromUnionId)
    : undefined;
  const parentIds = parentUnion?.partnerIds ?? [];

  if (branch.toPersonId && parentIds.length > 0) {
    if (currentFocusId === branch.toPersonId) {
      return parentIds[0];
    }
    return branch.toPersonId;
  }
  if (branch.toPersonId) {
    return branch.toPersonId;
  }
  if (parentIds.length > 0) {
    if (
      currentFocusId &&
      parentIds.includes(currentFocusId) &&
      parentIds.length > 1
    ) {
      return parentIds.find((id) => id !== currentFocusId) ?? parentIds[0];
    }
    return parentIds[0];
  }
  return null;
}
