import { describe, expect, it } from 'vitest';
import { computeFamilyLayout } from '@/lib/graph/layout';
import type { FamilyGraphData } from '@/lib/graph/engine';

const now = '2026-12-14T00:00:00.000Z';

describe('ELK.js Family Layout', () => {
  it('places parents above union and union above children without overlapping nodes', async () => {
    const graph: FamilyGraphData = {
      persons: [
        { id: 'p1', treeId: 't1', firstName: 'Marek', lastName: 'Kowalski', isLiving: true, guardianUid: 'u1', createdAt: now, updatedAt: now },
        { id: 'p2', treeId: 't1', firstName: 'Anna', lastName: 'Kowalska', isLiving: true, guardianUid: 'u1', createdAt: now, updatedAt: now },
        { id: 'p3', treeId: 't1', firstName: 'Jan', lastName: 'Kowalski', isLiving: true, guardianUid: 'u1', createdAt: now, updatedAt: now },
      ],
      unions: [
        { id: 'u1', treeId: 't1', partnerIds: ['p1', 'p2'], type: 'marriage' },
      ],
      unionChildren: [
        { id: 'uc1', treeId: 't1', unionId: 'u1', childId: 'p3', pedigree: 'biological' },
      ],
    };

    const result = await computeFamilyLayout(graph);
    const posP1 = result.positions.get('p1')!;
    const posP2 = result.positions.get('p2')!;
    const posU1 = result.positions.get('u1')!;
    const posP3 = result.positions.get('p3')!;

    expect(posP1).toBeDefined();
    expect(posP2).toBeDefined();
    expect(posU1.y).toBeGreaterThan(posP1.y);
    expect(posP3.y).toBeGreaterThan(posU1.y);
    expect(Math.abs(posP1.x - posP2.x)).toBeGreaterThanOrEqual(posP1.width);
  });
});
