import { describe, expect, it } from 'vitest';
import { calculateKinship } from '@/lib/graph/kinship';
import type { FamilyGraphData } from '@/lib/graph/engine';

const now = '2026-12-14T00:00:00.000Z';

function p(id: string, firstName: string, gender: 'F' | 'M') {
  return {
    id,
    treeId: 't1',
    firstName,
    lastName: 'Kowalski',
    isLiving: true,
    gender,
    guardianUid: 'u1',
    createdAt: now,
    updatedAt: now,
  };
}

const graph: FamilyGraphData = {
  persons: [
    p('p_pra', 'Stanisław', 'M'),
    p('p_prab', 'Helena', 'F'),
    p('p_gp', 'Józef', 'M'),
    p('p_gm', 'Maria', 'F'),
    p('p_dad', 'Marek', 'M'),
    p('p_mom', 'Anna', 'F'),
    p('p_step', 'Ewelina', 'F'),
    p('p_aunt', 'Katarzyna', 'F'),
    p('p_uncle', 'Piotr', 'M'),
    p('p_jan', 'Jan', 'M'),
    p('p_zofia', 'Zofia', 'F'),
    p('p_oliwia', 'Oliwia', 'F'),
    p('p_tomek', 'Tomek', 'M'),
  ],
  unions: [
    { id: 'u_pra', treeId: 't1', partnerIds: ['p_pra', 'p_prab'], type: 'marriage' },
    { id: 'u_gp', treeId: 't1', partnerIds: ['p_gp', 'p_gm'], type: 'marriage' },
    { id: 'u_div', treeId: 't1', partnerIds: ['p_dad', 'p_mom'], type: 'divorced' },
    { id: 'u_rem', treeId: 't1', partnerIds: ['p_dad', 'p_step'], type: 'marriage' },
    { id: 'u_nowak', treeId: 't1', partnerIds: ['p_aunt', 'p_uncle'], type: 'marriage' },
  ],
  unionChildren: [
    { id: 'uc0', treeId: 't1', unionId: 'u_pra', childId: 'p_gp', pedigree: 'biological' },
    { id: 'uc1', treeId: 't1', unionId: 'u_gp', childId: 'p_dad', pedigree: 'biological' },
    { id: 'uc2', treeId: 't1', unionId: 'u_gp', childId: 'p_aunt', pedigree: 'biological' },
    { id: 'uc3', treeId: 't1', unionId: 'u_div', childId: 'p_jan', pedigree: 'biological' },
    { id: 'uc4', treeId: 't1', unionId: 'u_div', childId: 'p_zofia', pedigree: 'biological' },
    { id: 'uc5', treeId: 't1', unionId: 'u_rem', childId: 'p_oliwia', pedigree: 'biological' },
    { id: 'uc6', treeId: 't1', unionId: 'u_nowak', childId: 'p_tomek', pedigree: 'biological' },
  ],
};

describe('Polish BFS + LCA Kinship Engine', () => {
  it('identifies direct ancestors, full siblings, half-siblings, aunt, and 1st cousin', () => {
    expect(calculateKinship(graph, 'p_jan', 'p_mom')?.label).toBe('Mama');
    expect(calculateKinship(graph, 'p_jan', 'p_gm')?.label).toBe('Babcia');
    expect(calculateKinship(graph, 'p_jan', 'p_pra')?.label).toBe('Pradziadek');
    expect(calculateKinship(graph, 'p_jan', 'p_zofia')?.label).toBe('Siostra');
    expect(calculateKinship(graph, 'p_jan', 'p_oliwia')?.label).toBe('Siostra przyrodnia');
    expect(calculateKinship(graph, 'p_jan', 'p_aunt')?.label).toBe('Ciocia');

    const cousin = calculateKinship(graph, 'p_jan', 'p_tomek');
    expect(cousin?.label).toBe('Kuzyn 1. stopnia');
    expect(cousin?.civilDegree).toBe(4);
    expect(cousin?.pathPersonIds).toContain('p_gp');
  });

  it('identifies affine / in-law paths across unions', () => {
    expect(calculateKinship(graph, 'p_dad', 'p_mom')?.label).toBe('Była żona');
    expect(calculateKinship(graph, 'p_jan', 'p_step')?.label).toBe('Macocha / Partnerka rodzica');
    expect(calculateKinship(graph, 'p_dad', 'p_uncle')?.label).toContain('Szwagier');
  });
});
