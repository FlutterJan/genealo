# ROADMAP — `genealo` (9 Faz, 48 Tasków)

## Faza 1–8 (`T01`–`T42`) — Ukończone
- **T01–T07 (Faza 1):** Next.js 15 + Warm Spatial 3D, Firebase + Emulator Suite, typy Zod, `firestore.rules`/`storage.rules`, repozytoria (`Firebase` + `LocalSandbox`), zaproszenia `/invite/[treeId]/[code]`.
- **T08–T20 (Fazy 2–3):** Silnik grafu (`engine.ts`), szuflada profilu Z-axis (`PersonSpatialSheet`), prywatność (`tree`/`close`/`private`), dane praktyczne, wspomnienia z autorem, urodziny/rocznice.
- **T21–T30 (Fazy 4–5):** Kompresja WebP, wideo (`free`/`plus`), propozycje zmian z diffem, polski kalkulator pokrewieństwa BFS/LCA (`kinship.ts`), statystyki rodu i PWA.
- **T31–T42 (Fazy 6–8):** 4-torowe zapytania chmurowe Firestore + testy emulatora (`8/8`), edycja inline wpisów i związków, Kronika Czasu, kopie `.genealo.json` + GEDCOM 5.5.1, druk PDF, ekrany błędów i skrypt Git na drugi laptop.

## Faza 9 — Scena WebGL 3D, Klocki Blendera, Kamera Drona i GitHub (`T43`–`T48`)
- **T43:** Instalacja `three`, `@react-three/fiber` v9, `@react-three/drei` v10, konfiguracja `next.config.ts` i skill `webgl-drone-scene`. *Kryterium: build zielony.*
- **T44:** Czysty silnik przestrzennego układu 3D `src/lib/graph/layout3d.ts` (tryb `Drzewo 3D` i `Makieta 3D` tarasowa) + testy `layout3d.test.ts`. *Kryterium: zero nakładania klocków.*
- **T45:** Diorama WebGL 3D (`FamilyWorld3D`, `TreeSculpture3D`, `PersonBlock3D`, `TaperedBranchMesh`, `plaque-texture.ts`, `DroneCameraRig` z lotem parabolicznym, `WASD` i auto-tourem). *Kryterium: 0 błędów WebGL.*
- **T46:** Peryferyjny `SpatialHud` i integracja sceny 3D z panelem bocznym oraz ścieżką pokrewieństwa 3D w `GenealoApp.tsx`. *Kryterium: płynne przejścia.*
- **T47:** Audyt wizualny `/browser` na żywo (`Drzewo 3D`, `Makieta 3D`, `Lot drona`, profil przy klocku 3D, `Relacje 3D`, mobile `390px`) i szlify reżyserskie. *Kryterium: 0 błędów konsoli.*
- **T48:** Aktualizacja dokumentacji, tag `v2.0.0` i wypchnięcie na `https://github.com/FlutterJan/genealo.git`. *Kryterium: `git push` exit 0.*
