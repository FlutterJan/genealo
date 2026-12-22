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

  it('guarantees zero branch curve collisions with any of 13 cards in tree and terrace modes', () => {
    const full13Graph: FamilyGraphData = {
      persons: [
        p('p_stanislaw', 'Stanisław'),
        p('p_helena', 'Helena'),
        p('p_jozef', 'Józef'),
        p('p_maria', 'Maria'),
        p('p_marek', 'Marek'),
        p('p_anna', 'Anna'),
        p('p_ewelina', 'Ewelina'),
        p('p_piotr', 'Piotr'),
        p('p_katarzyna', 'Katarzyna'),
        p('p_jan', 'Jan'),
        p('p_zofia', 'Zofia'),
        p('p_tomek', 'Tomek'),
        p('p_oliwia', 'Oliwia'),
      ],
      unions: [
        { id: 'u1', treeId: 't1', partnerIds: ['p_stanislaw', 'p_helena'], type: 'marriage' },
        { id: 'u2', treeId: 't1', partnerIds: ['p_jozef', 'p_maria'], type: 'marriage' },
        { id: 'u3', treeId: 't1', partnerIds: ['p_marek', 'p_anna'], type: 'marriage' },
        { id: 'u4', treeId: 't1', partnerIds: ['p_marek', 'p_ewelina'], type: 'divorced' },
        { id: 'u5', treeId: 't1', partnerIds: ['p_piotr', 'p_katarzyna'], type: 'marriage' },
      ],
      unionChildren: [
        { id: 'uc1', treeId: 't1', unionId: 'u1', childId: 'p_jozef', pedigree: 'biological' },
        { id: 'uc2', treeId: 't1', unionId: 'u1', childId: 'p_katarzyna', pedigree: 'biological' },
        { id: 'uc3', treeId: 't1', unionId: 'u2', childId: 'p_marek', pedigree: 'biological' },
        { id: 'uc4', treeId: 't1', unionId: 'u3', childId: 'p_jan', pedigree: 'biological' },
        { id: 'uc5', treeId: 't1', unionId: 'u3', childId: 'p_zofia', pedigree: 'biological' },
        { id: 'uc6', treeId: 't1', unionId: 'u4', childId: 'p_oliwia', pedigree: 'biological' },
        { id: 'uc7', treeId: 't1', unionId: 'u5', childId: 'p_tomek', pedigree: 'biological' },
      ],
    };

    const evalCR = (
      pts: Array<[number, number, number]>,
      t: number
    ): [number, number, number] => {
      const s = t * (pts.length - 1);
      const seg = Math.min(pts.length - 2, Math.floor(s));
      const u = s - seg;
      const p0 = pts[Math.max(0, seg - 1)];
      const p1 = pts[seg];
      const p2 = pts[seg + 1];
      const p3 = pts[Math.min(pts.length - 1, seg + 2)];
      const u2 = u * u;
      const u3 = u2 * u;
      const i = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      return [
        i(p0[0], p1[0], p2[0], p3[0]),
        i(p0[1], p1[1], p2[1], p3[1]),
        i(p0[2], p1[2], p2[2], p3[2]),
      ];
    };

    for (const mode of ['tree', 'terrace'] as const) {
      const res = computeWorld3DLayout(full13Graph, mode);
      const cards = Array.from(res.persons.values());
      const collisions: string[] = [];

      for (const b of res.branches) {
        if (b.isTrunk || b.isCanopyBough) continue;
        for (let step = 0; step <= 40; step++) {
          const u = step / 40;
          const pt = evalCR(b.points, u);
          for (const card of cards) {
            const cos = Math.cos(-card.rotationY);
            const sin = Math.sin(-card.rotationY);
            const dx = pt[0] - card.position[0];
            const dy = pt[1] - card.position[1];
            const dz = pt[2] - card.position[2];
            const lx = dx * cos + dz * sin;
            const ly = dy;
            const lz = -dx * sin + dz * cos;

            const isOwnSocket = card.id === b.toPersonId && u >= 0.85 && ly <= -0.78 && lz <= -0.05;
            if (isOwnSocket) continue;

            if (Math.abs(lx) < 0.72 && Math.abs(ly) < 0.90 && lz > -0.12 && lz < 1.2) {
              collisions.push(
                `${mode}:${b.id}@u=${u.toFixed(2)} -> ${card.id} (lx=${lx.toFixed(2)},ly=${ly.toFixed(2)},lz=${lz.toFixed(2)})`
              );
            }
          }
        }
      }

      expect(collisions).toEqual([]);
      if (mode === 'tree') {
        expect(res.leaves.length).toBeGreaterThanOrEqual(320);
        expect(res.leaves.every((l) => Boolean(l.cloudCenter))).toBe(true);
      }
    }
  });
});
