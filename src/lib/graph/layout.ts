import ELK from 'elkjs/lib/elk.bundled.js';
import type { Person, Union, UnionChild } from '@/types/domain';
import type { FamilyGraphData } from '@/lib/graph/engine';

export interface LayoutNodePosition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FamilyLayoutResult {
  positions: Map<string, LayoutNodePosition>;
  width: number;
  height: number;
}

export const PERSON_NODE_WIDTH = 228;
export const PERSON_NODE_HEIGHT = 114;
export const PERSON_NODE_COMPACT_WIDTH = 156;
export const PERSON_NODE_COMPACT_HEIGHT = 56;
export const UNION_NODE_WIDTH = 44;
export const UNION_NODE_HEIGHT = 28;

const elk = new ELK();

/**
 * Computes deterministic hierarchical 2D coordinates for Person and Union nodes using ELK.js.
 * Works both in browser and Node (Vitest).
 */
export async function computeFamilyLayout(
  graph: FamilyGraphData,
  options: { compact?: boolean } = {}
): Promise<FamilyLayoutResult> {
  const personW = options.compact ? PERSON_NODE_COMPACT_WIDTH : PERSON_NODE_WIDTH;
  const personH = options.compact ? PERSON_NODE_COMPACT_HEIGHT : PERSON_NODE_HEIGHT;

  if (graph.persons.length === 0) {
    return { positions: new Map(), width: 0, height: 0 };
  }

  const personSet = new Set(graph.persons.map((p: Person) => p.id));
  const validUnions = graph.unions.filter((u: Union) =>
    u.partnerIds.some((pid) => personSet.has(pid))
  );
  const unionSet = new Set(validUnions.map((u) => u.id));

  const children = [
    ...graph.persons.map((p) => ({
      id: p.id,
      width: personW,
      height: personH,
    })),
    ...validUnions.map((u) => ({
      id: u.id,
      width: UNION_NODE_WIDTH,
      height: UNION_NODE_HEIGHT,
    })),
  ];

  const edges: Array<{ id: string; sources: string[]; targets: string[] }> = [];

  for (const u of validUnions) {
    for (const pid of u.partnerIds) {
      if (personSet.has(pid)) {
        edges.push({
          id: `e_${pid}_${u.id}`,
          sources: [pid],
          targets: [u.id],
        });
      }
    }
  }

  for (const uc of graph.unionChildren as UnionChild[]) {
    if (unionSet.has(uc.unionId) && personSet.has(uc.childId)) {
      edges.push({
        id: `e_${uc.unionId}_${uc.childId}`,
        sources: [uc.unionId],
        targets: [uc.childId],
      });
    }
  }

  const elkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'DOWN',
      'elk.spacing.nodeNode': options.compact ? '36' : '56',
      'elk.layered.spacing.nodeNodeBetweenLayers': options.compact ? '52' : '74',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.edgeRouting': 'ORTHOGONAL',
    },
    children,
    edges,
  };

  const laidOut = await elk.layout(elkGraph);
  const positions = new Map<string, LayoutNodePosition>();

  for (const child of laidOut.children ?? []) {
    positions.set(child.id, {
      id: child.id,
      x: child.x ?? 0,
      y: child.y ?? 0,
      width: child.width ?? personW,
      height: child.height ?? personH,
    });
  }

  return {
    positions,
    width: laidOut.width ?? 800,
    height: laidOut.height ?? 600,
  };
}
