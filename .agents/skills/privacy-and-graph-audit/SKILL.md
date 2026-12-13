---
name: privacy-and-graph-audit
description: Audit Firestore/Storage security rules against PII leaks and verify family graph edge cases. Use when modifying rules, repositories, or graph algorithms.
---

# Privacy & Graph Audit (`privacy-and-graph-audit`)

## Checklista Prywatności (RODO / RLS)
1. Czy `Person` zawiera wyłącznie szkielet karty (zero telefonu, adresu, e-maila, dokładnej daty, treści wspomnień)?
2. Czy każde polecenie odczytu `entries` / `media` przechodzi przez `firestore.rules` sprawdzające:
   - członkostwo w `trees/{treeId}/members/{uid}`,
   - `visibility == 'tree'` LUB `authorUid == uid` LUB `guardianUid == uid` LUB (`visibility == 'close'` i `uid in allowedUids`)?
3. Czy testy negatywne w `tests/rules/firestore.rules.test.ts` przechodzą w emulatorze (niezalogowany zablokowany, dalszy kuzyn nie widzi `private` ani `close` bez bycia w `allowedUids`, nie-opiekun nie nadpisze cudzego `Person`)?
4. Czy `storage.rules` blokuje pliki > `25 MB` w planie `free` i > `150 MB` w planie `plus`?

## Checklista Grafu Rodzinnego
1. Czy obsługiwane są: rozwód, ponowne małżeństwo, przyrodnie rodzeństwo, adopcja, nieznany/samotny rodzic?
2. Czy dodanie relacji odrzuca cykle przodek ↔ potomek?
3. Czy kalkulator BFS/LCA znajduje najkrótszą ścieżkę zarówno więzów krwi, jak i powinowactwa (przez `Union`)?
