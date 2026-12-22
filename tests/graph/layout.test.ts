import { describe, expect, it } from 'vitest';
import {
  computeTimelineChronology,
  computeWorld3DLayout,
} from '@/lib/graph/layout3d';
import type { FamilyGraphData } from '@/lib/graph/engine';

const now = '2026-12-18T00:00:00.000Z';

const sampleGraph: FamilyGraphData = {
  persons: [
    { id: 'p1', treeId: 't1', firstName: 'Stanisław', lastName: 'Kowalski', birthYear: 1922, isLiving: false, guardianUid: 'u1', createdAt: now, updatedAt: now },
    { id: 'p2', treeId: 't1', firstName: 'Helena', lastName: 'Kowalska', birthYear: 1926, isLiving: false, guardianUid: 'u1', createdAt: now, updatedAt: now },
    { id: 'p3', treeId: 't1', firstName: 'Jan', lastName: 'Kowalski', birthYear: 1998, isLiving: true, guardianUid: 'u1', createdAt: now, updatedAt: now },
  ],
  unions: [
    { id: 'u1', treeId: 't1', partnerIds: ['p1', 'p2'], type: 'marriage', startYear: 1945 },
  ],
  unionChildren: [
    { id: 'uc1', treeId: 't1', unionId: 'u1', childId: 'p3', pedigree: 'biological' },
  ],
};

describe('V5 3D Layout Morph Parity, Canopy Anchoring & Timeline Chronology', () => {
  it('uses unified parent-child branch IDs across tree and terrace modes for smooth morphing', () => {
    const tree = computeWorld3DLayout(sampleGraph, 'tree');
    const terrace = computeWorld3DLayout(sampleGraph, 'terrace');

    const treeChildBranch = tree.branches.find((b) => b.id === 'branch_uc1');
    const terraceChildBranch = terrace.branches.find((b) => b.id === 'branch_uc1');

    expect(treeChildBranch).toBeDefined();
    expect(terraceChildBranch).toBeDefined();
    expect(treeChildBranch!.points).toHaveLength(5);
    expect(terraceChildBranch!.points).toHaveLength(5);
  });

  it('builds enveloping crown boughs and keeps canopy leaf clusters anchored near branches', () => {
    const tree = computeWorld3DLayout(sampleGraph, 'tree');
    const boughs = tree.branches.filter((b) => b.isCanopyBough);
    expect(boughs.length).toBeGreaterThanOrEqual(20);
    expect(tree.leaves.length).toBeGreaterThan(100);
  });

  it('extracts sorted chronological milestones and appearance years for Live 3D Timeline', () => {
    const tree = computeWorld3DLayout(sampleGraph, 'tree');
    const chrono = computeTimelineChronology(sampleGraph, tree);

    expect(chrono.minYear).toBe(1922);
    expect(chrono.maxYear).toBeGreaterThanOrEqual(2026);
    expect(chrono.personAppearYear.get('p1')).toBe(1922);
    expect(chrono.unionAppearYear.get('u1')).toBe(1945);
    expect(chrono.milestones.map((m) => m.year)).toEqual([1922, 1926, 1945, 1998]);
  });
});
