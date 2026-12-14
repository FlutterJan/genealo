# AGENTS.md — Kontrakt Architektoniczny `genealo`

## Stack Technologiczny
- **Framework:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`).
- **Scena 3D & Kamera Drona:** Three.js (`three`), `@react-three/fiber` v9, `@react-three/drei` v10 + Tailwind CSS v4 + Framer Motion.
- **Walidacja:** Zod v3.
- **Backend i testy:** Firebase v11 (Auth, Cloud Firestore, Storage, Security Rules) + Emulator Suite (`demo-genealo`) + Vitest + `@firebase/rules-unit-testing`. Tryb **Local Sandbox** działa bez konfiguracji chmury.

## Mapa Katalogów
- `src/app/` — Next.js App Router (`layout.tsx`, `page.tsx`, `/invite/[treeId]/[code]`, `manifest.ts`, `icon.tsx`, `error.tsx`, `not-found.tsx`).
- `src/components/world3d/` — Scena WebGL 3D (`FamilyWorld3D`, `TreeSculpture3D`, `PersonBlock3D`, `TaperedBranchMesh`, `DroneCameraRig`, `SpatialHud`, `plaque-texture.ts`).
- `src/components/spatial/` — Prymitywy szkła 3D (`SpatialCard3D`, `ZDepthStage`, `SpatialButton`, `SpatialPill`, `SpatialModal`).
- `src/components/canvas/` — Kreator dodawania krewnych (`AddRelativeModal`).
- `src/components/profile/` — Szuflada osoby, dane praktyczne, widoczność, wspomnienia, galeria, propozycje zmian, ustawienia, eksport/druk.
- `src/components/kinship/` — Kalkulator pokrewieństwa 3D, statystyki rodu, kronika czasu.
- `src/lib/graph/` — Czysty silnik grafu (`engine.ts`, `layout3d.ts`, `kinship.ts`, `gedcom.ts`) — zero importów React/Three/Firebase.
- `src/lib/portability/` — Archiwa `.genealo.json`.
- `src/lib/firebase/`, `src/lib/media/`, `src/lib/validation/`, `src/services/`, `src/types/`, `tests/`.

## Komendy
- `npm run dev` / `npm run build` / `npm run lint`
- `npm test` — Testy jednostkowe Vitest (`tests/domain`, `tests/graph`).
- `npm run test:rules` — Testy `firestore.rules` na lokalnym emulatorze (`demo-genealo`).
- `npm run git:push -- <URL>` — Podpięcie i wypchnięcie repozytorium na GitHub/GitLab.

## Twarde Zakazy Architektoniczne
1. **Izolacja PII (RODO):** ZAKAZ zapisywania telefonu, adresu, e-maila, dokładnych dat i wspomnień na dokumencie `Person`.
2. **Egzekwowanie w bazie:** ZAKAZ filtrowania prywatności wyłącznie na froncie. Edycje `firestore.rules` wyłącznie przez subagenta `firestore-rules-author`.
3. **Paleta i Estetyka Warm Spatial 3D:** ZAKAZ czystej bieli `#FFFFFF` i czystej czerni `#000000`. Tło wyłącznie ciepły kremowo-żółtawy (`#F7F3E6` / `#F3EDE0` / `#EFE9D6`), teksty wyłącznie w ciepłych szarościach (`#1F1E1B`, `#57544C`, `#8A867B`). Zero zewnętrznych plików HDRI/czcionek z CDN w scenie 3D.
4. **Czystość warstwy grafu:** Pliki w `src/lib/graph/**` nie mogą importować Reacta, Next.js, Three.js ani Firebase.
