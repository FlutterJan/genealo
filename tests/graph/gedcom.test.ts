import { describe, expect, it } from 'vitest';
import { exportToGedcom, importFromGedcom } from '@/lib/graph/gedcom';
import type { FamilyGraphData } from '@/lib/graph/engine';

const now = '2026-12-14T10:00:00.000Z';

const graph: FamilyGraphData = {
  persons: [
    {
      id: 'p1',
      treeId: 't1',
      firstName: 'Stanisław',
      lastName: 'Kowalski',
      birthYear: 1921,
      deathYear: 1998,
      isLiving: false,
      gender: 'M',
      guardianUid: 'u1',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p2',
      treeId: 't1',
      firstName: 'Helena',
      lastName: 'Kowalska',
      maidenName: 'Wiśniewska',
      birthYear: 1926,
      deathYear: 2005,
      isLiving: false,
      gender: 'F',
      guardianUid: 'u1',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'p3',
      treeId: 't1',
      firstName: 'Jan',
      lastName: 'Kowalski',
      birthYear: 1998,
      isLiving: true,
      gender: 'M',
      guardianUid: 'u1',
      createdAt: now,
      updatedAt: now,
    },
  ],
  unions: [
    {
      id: 'u1',
      treeId: 't1',
      partnerIds: ['p1', 'p2'],
      type: 'divorced',
      startYear: 1945,
      endYear: 1960,
    },
  ],
  unionChildren: [
    {
      id: 'uc1',
      treeId: 't1',
      unionId: 'u1',
      childId: 'p3',
      pedigree: 'biological',
    },
  ],
};

describe('GEDCOM 5.5.1 Export & Import', () => {
  it('exports valid UTF-8 GEDCOM 5.5.1 and round-trips persons, marriages, divorces, and children', () => {
    const ged = exportToGedcom(graph, { treeName: 'Ród Kowalskich' });
    expect(ged).toContain('0 HEAD');
    expect(ged).toContain('2 VERS 5.5.1');
    expect(ged).toContain('2 _MARNM Wiśniewska');
    expect(ged).toContain('1 DIV');
    expect(ged).toContain('0 TRLR');

    const imported = importFromGedcom(ged, 't_new', 'u_new');
    expect(imported.persons).toHaveLength(3);
    expect(imported.unions).toHaveLength(1);
    expect(imported.unions[0].type).toBe('divorced');
    expect(imported.unions[0].startYear).toBe(1945);
    expect(imported.unions[0].endYear).toBe(1960);
    expect(imported.unionChildren).toHaveLength(1);

    const helena = imported.persons.find((p) => p.firstName === 'Helena');
    expect(helena?.maidenName).toBe('Wiśniewska');
    expect(helena?.isLiving).toBe(false);
    expect(helena?.deathYear).toBe(2005);
  });

  it('supports redacting living birth years during GEDCOM export and parsing ABT dates', () => {
    const ged = exportToGedcom(graph, { redactLivingYears: true });
    const imported = importFromGedcom(ged, 't_new', 'u_new');
    const jan = imported.persons.find((p) => p.firstName === 'Jan');
    expect(jan?.birthYear).toBeUndefined();
    expect(jan?.isLiving).toBe(true);

    const externalGed = `
0 HEAD
1 CHAR UTF-8
0 @I10@ INDI
1 NAME Maria /Zielińska/
1 SEX F
1 BIRT
2 DATE ABT 19 MAY 1949
0 @F5@ FAM
1 WIFE @I10@
1 CHIL @I11@
0 @I11@ INDI
1 NAME Marek /Kowalski/
1 SEX M
0 TRLR`;
    const parsedExternal = importFromGedcom(externalGed, 't_ext', 'u_ext');
    expect(parsedExternal.persons).toHaveLength(2);
    expect(parsedExternal.persons.find((p) => p.firstName === 'Maria')?.birthYear).toBe(1949);
    expect(parsedExternal.unions[0].type).toBe('single_parent');
  });
});
