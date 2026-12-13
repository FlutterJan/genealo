import { describe, expect, it } from 'vitest';
import {
  buildGraphAdjacency,
  computeFirstDegreeAllowedUids,
  extractFocusSubgraph,
  getSiblingIds,
  isDescendantOf,
  planAddRelative,
  type FamilyGraphData,
} from '@/lib/graph/engine';

const now = '2026-12-14T00:00:00.000Z';

function makePerson(id: string, firstName: string, claimedByUid?: string) {
  return {
    id,
    treeId: 't1',
    firstName,
    lastName: 'Kowalski',
    isLiving: true,
    claimedByUid,
    guardianUid: claimedByUid ?? 'u_owner',
    createdAt: now,
    updatedAt: now,
  };
}

const sampleGraph: FamilyGraphData = {
  persons: [
    makePerson('p_gp', 'Józef'),
    makePerson('p_gm', 'Maria', 'u_maria'),
    makePerson('p_dad', 'Marek'),
    makePerson('p_mom', 'Anna'),
    makePerson('p_stepmom', 'Ewelina'),
    makePerson('p_jan', 'Jan', 'u_jan'),
    makePerson('p_half', 'Oliwia'),
    makePerson('p_aunt', 'Katarzyna'),
    makePerson('p_cousin', 'Tomek', 'u_tomek'),
  ],
  unions: [
    { id: 'u_gp', treeId: 't1', partnerIds: ['p_gp', 'p_gm'], type: 'marriage' },
    { id: 'u_div', treeId: 't1', partnerIds: ['p_dad', 'p_mom'], type: 'divorced' },
    { id: 'u_remarry', treeId: 't1', partnerIds: ['p_dad', 'p_stepmom'], type: 'marriage' },
    { id: 'u_aunt', treeId: 't1', partnerIds: ['p_aunt'], type: 'single_parent' },
  ],
  unionChildren: [
    { id: 'uc_1', treeId: 't1', unionId: 'u_gp', childId: 'p_dad', pedigree: 'biological' },
    { id: 'uc_2', treeId: 't1', unionId: 'u_gp', childId: 'p_aunt', pedigree: 'biological' },
    { id: 'uc_3', treeId: 't1', unionId: 'u_div', childId: 'p_jan', pedigree: 'biological' },
    { id: 'uc_4', treeId: 't1', unionId: 'u_remarry', childId: 'p_half', pedigree: 'biological' },
    { id: 'uc_5', treeId: 't1', unionId: 'u_aunt', childId: 'p_cousin', pedigree: 'adopted' },
  ],
};

describe('Family Graph Engine', () => {
  it('detects half-siblings across divorced & remarried unions', () => {
    const adj = buildGraphAdjacency(sampleGraph);
    expect(getSiblingIds(adj, 'p_jan')).toContain('p_half');
  });

  it('prevents ancestor-descendant cycle creation', () => {
    const adj = buildGraphAdjacency(sampleGraph);
    expect(isDescendantOf(adj, 'p_jan', 'p_gp')).toBe(true);
    expect(isDescendantOf(adj, 'p_gp', 'p_jan')).toBe(false);
  });

  it('computes 1st-degree claimed allowedUids without leaking distant cousins', () => {
    const allowed = computeFirstDegreeAllowedUids(sampleGraph, 'p_gm');
    expect(allowed).toContain('u_maria');
    expect(allowed).not.toContain('u_tomek');
  });

  it('extracts Focus subgraph around anchor person and computes hidden counts', () => {
    const focus = extractFocusSubgraph(sampleGraph, 'p_jan', new Set(), 1);
    expect(focus.personIds.has('p_jan')).toBe(true);
    expect(focus.personIds.has('p_dad')).toBe(true);
    expect(focus.personIds.has('p_mom')).toBe(true);
    expect(focus.hiddenCountsByPersonId.get('p_dad') ?? 0).toBeGreaterThanOrEqual(1);
  });

  it('plans adding partner and child cleanly via Union nodes', () => {
    const partnerPlan = planAddRelative(sampleGraph, {
      treeId: 't1',
      anchorPersonId: 'p_jan',
      relation: 'partner',
      unionType: 'partnership',
      guardianUid: 'u_jan',
      personInput: { firstName: 'Karolina', lastName: 'Nowak', isLiving: true, gender: 'F' },
    });
    expect(partnerPlan.newUnion?.partnerIds).toEqual(['p_jan', partnerPlan.newPerson.id]);

    const childPlan = planAddRelative(sampleGraph, {
      treeId: 't1',
      anchorPersonId: 'p_aunt',
      relation: 'child',
      pedigree: 'biological',
      guardianUid: 'u_jan',
      personInput: { firstName: 'Ala', lastName: 'Nowak', isLiving: true, gender: 'F' },
    });
    expect(childPlan.newUnionChild?.unionId).toBe('u_aunt');
  });
});
