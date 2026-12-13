# AGENTS.md — Kontrakt Architektoniczny `genealo`

## Stack Technologiczny
- **Framework:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`).
- **Styling & 3D Motion:** Tailwind CSS v4, Framer Motion, CSS 3D (`perspective: 1400px`, `preserve-3d`).
- **Płótno drzewa:** `@xyflow/react` v12 (`onlyRenderVisibleElements`) + `elkjs/lib/elk.bundled.js`.
- **Walidacja:** Zod v3.
- **Backend i testy:** Firebase v11 (Auth, Cloud Firestore, Storage, Security Rules) + Emulator Suite (`demo-genealo`) + Vitest + `@firebase/rules-unit-testing`. Tryb **Local Sandbox** działa bez konfiguracji chmury.

## Mapa Katalogów
- `src/app/` — Next.js App Router (`layout.tsx`, `page.tsx`, `/invite/[treeId]/[code]`, `manifest.ts`, `icon.tsx`).
- `src/components/spatial/` — Prymitywy 3D Apple Spatial (`SpatialCard3D`, `ZDepthStage`, `SpatialButton`, `SpatialPill`, `SpatialModal`).
- `src/components/canvas/` — Płótno drzewa (`FamilyTreeCanvas`, `PersonNode3D`, `UnionNode3D`, `SpatialEdge`, `AddRelativeModal`, `TopSpatialBar`).
- `src/components/profile/` — Szuflada Z-axis osoby, dane praktyczne, widoczność, wspomnienia, galeria, propozycje zmian.
- `src/components/kinship/` — Kalkulator pokrewieństwa 3D i statystyki rodu.
- `src/lib/graph/` — Czysty silnik grafu (`engine.ts`, `layout.ts`, `kinship.ts`) — zero importów React/Firebase.
- `src/lib/firebase/` — Inicjalizacja Firebase SDK i trybu emulator/sandbox.
- `src/lib/media/` — Kompresja WebP w przeglądarce i walidacja wideo (`free` vs `plus`).
- `src/lib/validation/` — Schematy Zod.
- `src/services/` — Interfejs `GenealoRepository`, `FirebaseGenealoRepository`, `LocalSandboxRepository`.
- `src/types/` — Typy domenowe (`domain.ts`).
- `tests/` — Testy Vitest (graf, pokrewieństwo, schematy, reguły Firestore).

## Komendy
- `npm run dev` — Serwer deweloperski Next.js.
- `npm run build` — Budowa produkcyjna (`next build`).
- `npm run lint` — ESLint.
- `npm test` — Testy jednostkowe Vitest (`tests/domain`, `tests/graph`).
- `npm run test:rules` — Testy `firestore.rules` na lokalnym emulatorze (`demo-genealo`).
- `npm run emulators` — Uruchomienie Firebase Emulator Suite (Auth, Firestore, Storage).

## Twarde Zakazy Architektoniczne
1. **Izolacja PII (RODO):** ZAKAZ zapisywania telefonu, adresu, e-maila, dokładnych dat i wspomnień na dokumencie `Person`. Szkielet `Person` przechowuje tylko dane drzewa; dane wrażliwe trafiają wyłącznie do `entries` / `media` z `visibility` (`tree` | `close` | `private`) i `allowedUids`.
2. **Egzekwowanie w bazie:** ZAKAZ filtrowania prywatności wyłącznie na froncie. Reguły w `firestore.rules` muszą być edytowane przez subagenta `firestore-rules-author` i weryfikowane negatywnymi testami emulatora.
3. **Paleta i Estetyka Warm Spatial 3D:** ZAKAZ czystej bieli `#FFFFFF` i czystej czerni `#000000`. Tło wyłącznie ciepły kremowo-żółtawy (`#F7F3E6` / `#EFE9D6`), teksty wyłącznie w ciepłych odcieniach szarości (`#1F1E1B`, `#57544C`, `#8A867B`). Animacje 3D wyłącznie na `transform` i `opacity` + obsługa `prefers-reduced-motion`.
4. **Czystość warstwy grafu:** Pliki w `src/lib/graph/**` nie mogą importować Reacta, Next.js ani Firebase.
5. **Dyscyplina sesyjna:** W trybie pojedynczych tasków wykonuj dokładnie 1 plik `docs/tasks/Txx.md` na sesję i aktualizuj `docs/HANDOFF.md`.
