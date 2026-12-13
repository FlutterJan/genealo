---
description: Enforce pure TypeScript graph domain logic for Person/Union/UnionChild, cycle prevention, ELK.js layout, and Polish BFS/LCA kinship calculations.
trigger: glob
globs: "src/lib/graph/**"
---

# Reguły Domeny Grafu Rodzinnego (`graph-domain`)

1. **Czysty TypeScript:** Zakaz importowania `react`, `next/*` lub `firebase/*` wewnątrz `src/lib/graph/**`. Funkcje muszą być deterministyczne i testowalne w Vitest.
2. **Model Grafu:** Relacje opierają się na `Person` + `Union` (`marriage` | `partnership` | `divorced` | `single_parent`) + `UnionChild` (`biological` | `adopted` | `foster` | `step`). Nigdy nie redukuj modelu do pojedynczego `parent_id`.
3. **Walidacja i Layout:**
   - Zapobiegaj cyklom przodek-potomek przy każdym dodaniu relacji.
   - Używaj `elkjs/lib/elk.bundled.js` dla spójnego działania zarówno w Node (Vitest), jak i w przeglądarce.
   - Algorytm pokrewieństwa (BFS + LCA) zwraca polskie nazwy relacji z poprawnym rodzajem gramatycznym oraz pełną ścieżkę węzłów i związków.
