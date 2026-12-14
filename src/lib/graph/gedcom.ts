import type { FamilyGraphData } from '@/lib/graph/engine';
import { createId } from '@/lib/utils';
import type { Gender, Person, Union, UnionChild } from '@/types/domain';

function extractYear(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const match = raw.match(/\b(1[4-9]\d{2}|20\d{2}|2100)\b/);
  return match ? Number(match[1]) : undefined;
}

function toGedcomSex(gender: Gender | undefined): 'M' | 'F' | 'U' {
  if (gender === 'M') return 'M';
  if (gender === 'F') return 'F';
  return 'U';
}

function fromGedcomSex(sex: string | undefined): Gender | undefined {
  const s = (sex || '').trim().toUpperCase();
  if (s === 'M') return 'M';
  if (s === 'F') return 'F';
  if (s === 'X' || s === 'U') return 'X';
  return undefined;
}

/**
 * Exports a FamilyGraphData structure to UTF-8 GEDCOM 5.5.1 format.
 * Pure TypeScript (no React/Firebase dependencies).
 */
export function exportToGedcom(
  graph: FamilyGraphData,
  options: { treeName?: string; redactLivingYears?: boolean } = {}
): string {
  const lines: string[] = [
    '0 HEAD',
    '1 SOUR GENEALO',
    '2 NAME genealo',
    '1 GEDC',
    '2 VERS 5.5.1',
    '2 FORM LINEAGE-LINKED',
    '1 CHAR UTF-8',
  ];

  if (options.treeName) {
    lines.push(`1 NOTE ${options.treeName.replace(/\r?\n/g, ' ')}`);
  }

  const personRefMap = new Map<string, string>();
  graph.persons.forEach((p, idx) => {
    personRefMap.set(p.id, `@I${idx + 1}@`);
  });

  const unionRefMap = new Map<string, string>();
  graph.unions.forEach((u, idx) => {
    unionRefMap.set(u.id, `@F${idx + 1}@`);
  });

  const personById = new Map(graph.persons.map((p) => [p.id, p]));
  const famsByPerson = new Map<string, string[]>();
  const famcByPerson = new Map<string, string[]>();

  for (const u of graph.unions) {
    const fRef = unionRefMap.get(u.id)!;
    for (const pid of u.partnerIds) {
      const list = famsByPerson.get(pid) ?? [];
      list.push(fRef);
      famsByPerson.set(pid, list);
    }
  }

  for (const uc of graph.unionChildren) {
    const fRef = unionRefMap.get(uc.unionId);
    if (!fRef) continue;
    const list = famcByPerson.get(uc.childId) ?? [];
    list.push(fRef);
    famcByPerson.set(uc.childId, list);
  }

  for (const p of graph.persons) {
    const pRef = personRefMap.get(p.id)!;
    lines.push(`0 ${pRef} INDI`);
    lines.push(`1 NAME ${p.firstName} /${p.lastName}/`);
    lines.push(`2 GIVN ${p.firstName}`);
    lines.push(`2 SURN ${p.lastName}`);
    if (p.maidenName) {
      lines.push(`2 _MARNM ${p.maidenName}`);
    }
    lines.push(`1 SEX ${toGedcomSex(p.gender)}`);

    const hideBirth = options.redactLivingYears && p.isLiving;
    if (p.birthYear && !hideBirth) {
      lines.push('1 BIRT');
      lines.push(`2 DATE ${p.birthYear}`);
    }
    if (!p.isLiving) {
      lines.push('1 DEAT Y');
      if (p.deathYear) {
        lines.push(`2 DATE ${p.deathYear}`);
      }
    }
    for (const fRef of famsByPerson.get(p.id) ?? []) {
      lines.push(`1 FAMS ${fRef}`);
    }
    for (const fRef of famcByPerson.get(p.id) ?? []) {
      lines.push(`1 FAMC ${fRef}`);
    }
  }

  const childrenByUnion = new Map<string, UnionChild[]>();
  for (const uc of graph.unionChildren) {
    const list = childrenByUnion.get(uc.unionId) ?? [];
    list.push(uc);
    childrenByUnion.set(uc.unionId, list);
  }

  for (const u of graph.unions) {
    const fRef = unionRefMap.get(u.id)!;
    lines.push(`0 ${fRef} FAM`);

    const partners = u.partnerIds
      .map((pid) => personById.get(pid))
      .filter((p): p is Person => Boolean(p));

    // Assign HUSB / WIFE respectfully by gender when available, else positional
    const husbAssigned = new Set<string>();
    const male = partners.find((p) => p.gender === 'M');
    const female = partners.find((p) => p.gender === 'F');
    if (male) {
      lines.push(`1 HUSB ${personRefMap.get(male.id)}`);
      husbAssigned.add(male.id);
    }
    if (female) {
      lines.push(`1 WIFE ${personRefMap.get(female.id)}`);
      husbAssigned.add(female.id);
    }
    for (const p of partners) {
      if (husbAssigned.has(p.id)) continue;
      if (!male) {
        lines.push(`1 HUSB ${personRefMap.get(p.id)}`);
        husbAssigned.add(p.id);
      } else {
        lines.push(`1 WIFE ${personRefMap.get(p.id)}`);
        husbAssigned.add(p.id);
      }
    }

    for (const uc of childrenByUnion.get(u.id) ?? []) {
      const cRef = personRefMap.get(uc.childId);
      if (cRef) lines.push(`1 CHIL ${cRef}`);
    }

    if (u.type === 'marriage' || u.type === 'divorced' || u.startYear) {
      lines.push('1 MARR');
      if (u.startYear) lines.push(`2 DATE ${u.startYear}`);
    }
    if (u.type === 'divorced') {
      lines.push('1 DIV');
      if (u.endYear) lines.push(`2 DATE ${u.endYear}`);
    }
  }

  lines.push('0 TRLR');
  return lines.join('\n');
}

interface RawIndi {
  xref: string;
  firstName: string;
  lastName: string;
  maidenName?: string;
  gender?: Gender;
  birthYear?: number;
  deathYear?: number;
  hasDeath: boolean;
}

interface RawFam {
  xref: string;
  partnerXrefs: string[];
  childXrefs: string[];
  isDivorced: boolean;
  isMarriage: boolean;
  startYear?: number;
  endYear?: number;
}

function parseGedcomName(rawName: string): { firstName: string; lastName: string } {
  const slashMatch = rawName.match(/^([^/]*)\/([^/]*)\//);
  if (slashMatch) {
    return {
      firstName: slashMatch[1].trim() || 'Nieznane',
      lastName: slashMatch[2].trim() || 'Nieznane',
    };
  }
  const parts = rawName.trim().split(/\s+/);
  if (parts.length >= 2) {
    return {
      firstName: parts.slice(0, -1).join(' '),
      lastName: parts[parts.length - 1],
    };
  }
  return { firstName: rawName.trim() || 'Nieznane', lastName: 'Nieznane' };
}

/**
 * Parses a GEDCOM 5.5.1 text file into a clean FamilyGraphData graph.
 */
export function importFromGedcom(
  gedcomText: string,
  treeId: string,
  guardianUid: string
): FamilyGraphData {
  const lines = gedcomText.split(/\r?\n/);
  const indis = new Map<string, RawIndi>();
  const fams = new Map<string, RawFam>();

  let currentType: 'INDI' | 'FAM' | null = null;
  let currentId = '';
  let currentEvent: 'BIRT' | 'DEAT' | 'MARR' | 'DIV' | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const match = trimmed.match(/^(\d+)\s+(?:(@[^@]+@)\s+)?([A-Z0-9_]+)(?:\s+(.*))?$/i);
    if (!match) continue;

    const level = Number(match[1]);
    const xref = match[2];
    const tag = match[3].toUpperCase();
    const value = (match[4] ?? '').trim();

    if (level === 0) {
      currentEvent = null;
      if (xref && tag === 'INDI') {
        currentType = 'INDI';
        currentId = xref;
        indis.set(xref, {
          xref,
          firstName: 'Nieznane',
          lastName: 'Nieznane',
          hasDeath: false,
        });
      } else if (xref && tag === 'FAM') {
        currentType = 'FAM';
        currentId = xref;
        fams.set(xref, {
          xref,
          partnerXrefs: [],
          childXrefs: [],
          isDivorced: false,
          isMarriage: false,
        });
      } else {
        currentType = null;
        currentId = '';
      }
      continue;
    }

    if (currentType === 'INDI') {
      const indi = indis.get(currentId);
      if (!indi) continue;
      if (level === 1) {
        currentEvent = null;
        if (tag === 'NAME') {
          const parsed = parseGedcomName(value);
          indi.firstName = parsed.firstName;
          indi.lastName = parsed.lastName;
        } else if (tag === 'SEX') {
          indi.gender = fromGedcomSex(value);
        } else if (tag === 'BIRT') {
          currentEvent = 'BIRT';
        } else if (tag === 'DEAT') {
          currentEvent = 'DEAT';
          indi.hasDeath = true;
        }
      } else if (level === 2) {
        if (tag === 'GIVN' && value) indi.firstName = value;
        else if (tag === 'SURN' && value) indi.lastName = value;
        else if ((tag === '_MARNM' || tag === 'SPFX') && value) indi.maidenName = value;
        else if (tag === 'DATE') {
          const y = extractYear(value);
          if (currentEvent === 'BIRT' && y) indi.birthYear = y;
          if (currentEvent === 'DEAT' && y) indi.deathYear = y;
        }
      }
    } else if (currentType === 'FAM') {
      const fam = fams.get(currentId);
      if (!fam) continue;
      if (level === 1) {
        currentEvent = null;
        if ((tag === 'HUSB' || tag === 'WIFE') && value && !fam.partnerXrefs.includes(value)) {
          fam.partnerXrefs.push(value);
        } else if (tag === 'CHIL' && value && !fam.childXrefs.includes(value)) {
          fam.childXrefs.push(value);
        } else if (tag === 'MARR') {
          fam.isMarriage = true;
          currentEvent = 'MARR';
        } else if (tag === 'DIV') {
          fam.isDivorced = true;
          currentEvent = 'DIV';
        }
      } else if (level === 2 && tag === 'DATE') {
        const y = extractYear(value);
        if (currentEvent === 'MARR' && y) fam.startYear = y;
        if (currentEvent === 'DIV' && y) fam.endYear = y;
      }
    }
  }

  if (indis.size === 0) {
    throw new Error('Plik GEDCOM nie zawiera żadnych rekordów osób (INDI).');
  }

  const now = new Date().toISOString();
  const xrefToPersonId = new Map<string, string>();
  const persons: Person[] = [];

  for (const indi of indis.values()) {
    const pid = createId('p');
    xrefToPersonId.set(indi.xref, pid);
    persons.push({
      id: pid,
      treeId,
      firstName: indi.firstName.slice(0, 60),
      lastName: indi.lastName.slice(0, 80),
      maidenName: indi.maidenName?.slice(0, 80),
      birthYear: indi.birthYear,
      deathYear: indi.deathYear,
      isLiving: !indi.hasDeath && !indi.deathYear,
      gender: indi.gender,
      guardianUid,
      createdAt: now,
      updatedAt: now,
    });
  }

  const unions: Union[] = [];
  const unionChildren: UnionChild[] = [];

  for (const fam of fams.values()) {
    const partnerIds = fam.partnerXrefs
      .map((x) => xrefToPersonId.get(x))
      .filter((id): id is string => Boolean(id))
      .slice(0, 2);

    if (partnerIds.length === 0) continue;

    const uid = createId('u');
    const type: Union['type'] = fam.isDivorced
      ? 'divorced'
      : partnerIds.length === 1
        ? 'single_parent'
        : fam.isMarriage
          ? 'marriage'
          : 'partnership';

    unions.push({
      id: uid,
      treeId,
      partnerIds,
      type,
      startYear: fam.startYear,
      endYear: fam.endYear,
    });

    for (const cXref of fam.childXrefs) {
      const childId = xrefToPersonId.get(cXref);
      if (childId) {
        unionChildren.push({
          id: createId('uc'),
          treeId,
          unionId: uid,
          childId,
          pedigree: 'biological',
        });
      }
    }
  }

  return { persons, unions, unionChildren };
}
