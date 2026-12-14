# ROADMAP — `genealo` (10 Faz, 54 Taski)

## Faza 1–9 (`T01`–`T48`) — Ukończone
- **T01–T07 (Faza 1):** Next.js 15, Firebase + Emulator Suite, typy Zod, `firestore.rules`/`storage.rules`, repozytoria (`Firebase` + `LocalSandbox`), zaproszenia `/invite/[treeId]/[code]`.
- **T08–T20 (Fazy 2–3):** Silnik grafu (`engine.ts`), szuflada profilu (`PersonSpatialSheet`), prywatność RODO (`tree`/`close`/`private`), dane praktyczne, wspomnienia z autorem, urodziny/rocznice.
- **T21–T30 (Fazy 4–5):** Kompresja WebP, wideo (`free`/`plus`), propozycje zmian z diffem, polski kalkulator pokrewieństwa BFS/LCA (`kinship.ts`), statystyki rodu i PWA.
- **T31–T42 (Fazy 6–8):** 4-torowe zapytania chmurowe Firestore + testy emulatora (`8/8`), edycja inline wpisów i związków, Kronika Czasu, kopie `.genealo.json` + GEDCOM 5.5.1, druk PDF, ekrany błędów i skrypt Git.
- **T43–T48 (Faza 9):** Scena WebGL 3D (`Drzewo 3D` i `Makieta 3D`), klocki 3D i kamera drona (`v2.0.0`).

## Faza 10 — Magnetyczne Przeciąganie 3D, Wyraziste Kolory Pokoleń i Nastroje Światła (`T49`–`T54`) — Ukończona (`v3.0.0`)
- **T49:** Paleta szlachetnych akcentów pokoleń (`Terakota`, `Szmaragd`, `Indygo`, `Koral`, `Złoty Bursztyn`) i głębokiego światłocienia 3D (`scene-palette.ts`).
- **T50:** Proceduralny silnik mikro-dźwięków Web Audio (`tactile-sfx.ts`) bez zewnętrznych plików audio.
- **T51:** Tabliczki 3D `1024x640` z kolorowymi medalionami, licznikiem wpisów i trybem ciemnych latarni OLED w `Nocnym Ogrodzie` (`plaque-texture.ts`, `PersonBlock3D.tsx`, `TaperedBranchMesh.tsx`).
- **T52:** Fizyka przeciągania 1 palcem / myszą z bezwładnością i magnesami (`DroneCameraRig.tsx`, `getMagneticNeighbors` w `layout3d.ts`).
- **T53:** Winda Pokoleń (pionowy scrubber), Kompas Bliskich, przełącznik 3 nastrojów światła (`Poranne Studio` / `Złota Godzina` / `Nocny Ogród`) oraz interaktywny coachmark pierwszego ruchu (`SpatialHud.tsx`, `GenealoApp.tsx`).
- **T54:** Audyt `/browser` (Desktop + Mobile, 0 błędów konsoli), testy `21/21` + `8/8` rules i push `v3.0.0` na GitHub.
