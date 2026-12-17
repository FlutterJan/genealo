# ROADMAP — `genealo` (11 Faz, 60 Tasków)

## Faza 1–10 (`T01`–`T54`) — Ukończone
- **T01–T07 (Faza 1):** Next.js 15, Firebase + Emulator Suite, typy Zod, `firestore.rules`/`storage.rules`, repozytoria (`Firebase` + `LocalSandbox`), zaproszenia `/invite/[treeId]/[code]`.
- **T08–T20 (Fazy 2–3):** Silnik grafu (`engine.ts`), szuflada profilu (`PersonSpatialSheet`), prywatność RODO (`tree`/`close`/`private`), dane praktyczne, wspomnienia z autorem, urodziny/rocznice.
- **T21–T30 (Fazy 4–5):** Kompresja WebP, wideo (`free`/`plus`), propozycje zmian z diffem, polski kalkulator pokrewieństwa BFS/LCA (`kinship.ts`), statystyki rodu i PWA.
- **T31–T42 (Fazy 6–8):** 4-torowe zapytania chmurowe Firestore + testy emulatora (`8/8`), edycja inline wpisów i związków, Kronika Czasu, kopie `.genealo.json` + GEDCOM 5.5.1, druk PDF, ekrany błędów i skrypt Git.
- **T43–T54 (Fazy 9–10):** Scena WebGL 3D, spójna paleta szmaragdowo-bursztynowa, 3 nastroje światła, mikro-dźwięki Web Audio, Winda Pokoleń i Kompas Bliskich (`v3.0.0`).

## Faza 11 — Rzeźbione Modele PBR z Blendera 5.3, Lewitująca Wyspa i Swobodne Sterowanie po Gałęziach (`T55`–`T60`) — Ukończona (`v4.0.0`)
- **T55:** Wymodelowanie w Blenderze 5.3 (`blender-mcp`) i eksport `.glb` lewitującej skalno-trawertynowej wyspy z mchem, pierścieniami i latarniami (`sanctuary-island.glb`) oraz starego pnia z korzeniami (`ancient-trunk.glb`).
- **T56:** Wymodelowanie w Blenderze fazowanych monolitów z mosiężną ramką i gniazdem gałęzi (`heirloom-monolith.glb`), rozet liści z pąkami (`canopy-cluster.glb`) oraz splecionych złotych obrączek (`union-rings.glb`).
- **T57:** Integracja `useGLTF` (`BlenderModels.tsx`, `PersonBlock3D.tsx`, `TreeSculpture3D.tsx`) z dynamicznymi slotami materiałów PBR dla nastrojów `Studio` / `Złota Godzina` / `Nocny Ogród`.
- **T58:** Interaktywne, klikalne gałęzie 3D z fakturą kory (`TaperedBranchMesh.tsx`, `resolveBranchTargetPersonId` w `layout3d.ts`).
- **T59:** Nowy nielokujący kontroler kamery 3D (`DroneCameraRig.tsx`: `Przesuwaj` po wszystkich gałęziach bez szarpania + `Obrót 3D` 360° wokół lewitującej wyspy + płynny lot Beziera po kliknięciu gałęzi lub karty).
- **T60:** Audyt `/browser` (wszystkie 5 `.glb` HTTP 200, 0 błędów konsoli), build produkcyjny i push `v4.0.0` na GitHub.
