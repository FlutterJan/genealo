import { describe, expect, it } from 'vitest';
import {
  computeWorld3DLayout,
  getMagneticNeighbors,
  resolveBranchTargetPersonId,
} from '@/lib/graph/layout3d';
import type { FamilyGraphData } from '@/lib/graph/engine';

const now = '2026-12-14T11:00:00.000Z';

function p(id: string, firstName: string) {
  return {
    id,
    treeId: 't1',
    firstName,
    lastName: 'Kowalski',
    isLiving: true,
    guardianUid: 'u1',
    createdAt: now,
    updatedAt: now,
  };
}

const graph: FamilyGraphData = {
  persons: [
    p('p_root1', 'Stanisław'),
    p('p_root2', 'Helena'),
    p('p_mid1', 'Józef'),
    p('p_mid2', 'Maria'),
    p('p_dad', 'Marek'),
    p('p_mom', 'Anna'),
    p('p_jan', 'Jan'),
    p('p_zofia', 'Zofia'),
  ],
  unions: [
    { id: 'u_root', treeId: 't1', partnerIds: ['p_root1', 'p_root2'], type: 'marriage' },
    { id: 'u_mid', treeId: 't1', partnerIds: ['p_mid1', 'p_mid2'], type: 'marriage' },
    { id: 'u_par', treeId: 't1', partnerIds: ['p_dad', 'p_mom'], type: 'divorced' },
  ],
  unionChildren: [
    { id: 'uc1', treeId: 't1', unionId: 'u_root', childId: 'p_mid1', pedigree: 'biological' },
    { id: 'uc2', treeId: 't1', unionId: 'u_mid', childId: 'p_dad', pedigree: 'biological' },
    { id: 'uc3', treeId: 't1', unionId: 'u_par', childId: 'p_jan', pedigree: 'biological' },
    { id: 'uc4', treeId: 't1', unionId: 'u_par', childId: 'p_zofia', pedigree: 'biological' },
  ],
};

describe('3D Sculptural Tree & Terrace Layout Engine', () => {
  it('places root ancestors lower and canopy descendants higher in tree mode without overlap', () => {
    const res = computeWorld3DLayout(graph, 'tree');
    expect(res.maxGeneration).toBe(3);

    const root = res.persons.get('p_root1')!;
    const mid = res.persons.get('p_mid1')!;
    const jan = res.persons.get('p_jan')!;

    expect(root.generation).toBe(0);
    expect(mid.generation).toBe(1);
    expect(jan.generation).toBe(3);
    expect(jan.position[1]).toBeGreaterThan(mid.position[1]);
    expect(mid.position[1]).toBeGreaterThan(root.position[1]);

    const all = Array.from(res.persons.values());
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const dx = all[i].position[0] - all[j].position[0];
        const dy = all[i].position[1] - all[j].position[1];
        const dz = all[i].position[2] - all[j].position[2];
        expect(Math.hypot(dx, dy, dz)).toBeGreaterThanOrEqual(2.2);
      }
    }

    expect(res.branches.some((b) => b.isTrunk)).toBe(true);
    expect(res.leaves.length).toBeGreaterThan(30);
  });

  it('builds deterministic stepped architectural terraces in terrace mode', () => {
    const a = computeWorld3DLayout(graph, 'terrace');
    const b = computeWorld3DLayout(graph, 'terrace');

    expect(a.terraces).toHaveLength(4);
    expect(a.persons.get('p_root1')?.position).toEqual(b.persons.get('p_root1')?.position);

    const rootPos = a.persons.get('p_root1')!.position;
    const janPos = a.persons.get('p_jan')!.position;
    // Root stands higher on top terrace; younger generation cascades forward in +Z
    expect(rootPos[1]).toBeGreaterThan(janPos[1]);
    expect(janPos[2]).toBeGreaterThan(rootPos[2]);
  });

  it('exposes ordered generation rails and magnetic family neighbors', () => {
    const layout = computeWorld3DLayout(graph, 'tree');
    expect(layout.generationOrder.get(3)).toEqual(['p_jan', 'p_zofia']);

    const dadNeighbors = getMagneticNeighbors(graph, layout, 'p_dad');
    expect(dadNeighbors.parents).toEqual(expect.arrayContaining(['p_mid1', 'p_mid2']));
    expect(dadNeighbors.spouses).toEqual(['p_mom']);
    expect(dadNeighbors.children).toEqual(expect.arrayContaining(['p_jan', 'p_zofia']));

    const janNeighbors = getMagneticNeighbors(graph, layout, 'p_jan');
    expect(janNeighbors.nextInGenId).toBe('p_zofia');
    expect(janNeighbors.prevInGenId).toBeNull();

    const janBranch = layout.branches.find((b) => b.toPersonId === 'p_jan')!;
    expect(resolveBranchTargetPersonId(janBranch, graph.unions, null)).toBe('p_jan');
    expect(resolveBranchTargetPersonId(janBranch, graph.unions, 'p_jan')).toBe('p_dad');
  });
});
