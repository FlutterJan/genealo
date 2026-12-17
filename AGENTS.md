# AGENTS.md — Kontrakt Architektoniczny `genealo`

## Stack Technologiczny
- **Framework:** Next.js 15 (App Router), React 19, TypeScript (`strict: true`).
- **Scena 3D, Modele Blender PBR & Sterowanie Przestrzenne:** Three.js (`three`), `@react-three/fiber` v9, `@react-three/drei` v10 (`useGLTF`), modele `.glb` z Blendera (`public/models/*.glb`) + Tailwind CSS v4 + Framer Motion + Web Audio (`tactile-sfx.ts`).
- **Walidacja:** Zod v3.
- **Backend i testy:** Firebase v11 (Auth, Cloud Firestore, Storage, Security Rules) + Emulator Suite (`demo-genealo`) + Vitest + `@firebase/rules-unit-testing`. Tryb **Local Sandbox** działa bez konfiguracji chmury.

## Mapa Katalogów
- `src/app/` — Next.js App Router (`layout.tsx`, `page.tsx`, `/invite/[treeId]/[code]`, `manifest.ts`, `icon.tsx`, `error.tsx`, `not-found.tsx`).
- `public/models/` — Rzeźbione w Blenderze 5.3 wielomateriałowe modele PBR `.glb` (`sanctuary-island.glb`, `ancient-trunk.glb`, `heirloom-monolith.glb`, `canopy-cluster.glb`, `union-rings.glb`).
- `src/components/world3d/` — Scena WebGL 3D, loader modeli z Blendera (`BlenderModels.tsx`), swobodne przesuwanie po gałęziach i obrót 360° (`DroneCameraRig`), klikalne gałęzie 3D (`TaperedBranchMesh`), oświetlenie nastrojowe (`Studio` / `Złota Godzina` / `Nocny Ogród`) i HUD (`SpatialHud`).
- `src/components/spatial/` — Prymitywy szkła 3D i animacji sprężystych.
- `src/components/canvas/` — Kreator dodawania krewnych (`AddRelativeModal`).
- `src/components/profile/` — Magnetyczna szuflada osoby, dane praktyczne, widoczność, wspomnienia, galeria, propozycje zmian, ustawienia, druk.
- `src/components/kinship/` — Kalkulator pokrewieństwa 3D, statystyki rodu, kronika czasu.
- `src/lib/audio/` — Proceduralny silnik mikro-dźwięków magnetycznych Web Audio (`tactile-sfx.ts`).
- `src/lib/graph/` — Czysty silnik grafu (`engine.ts`, `layout3d.ts`, `kinship.ts`, `gedcom.ts`) — zero importów React/Three/Firebase.
- `src/lib/portability/`, `src/lib/firebase/`, `src/lib/media/`, `src/lib/validation/`, `src/services/`, `src/types/`, `tests/`.

## Komendy
- `npm run dev` / `npm run build` / `npm run lint`
- `npm test` — Testy jednostkowe Vitest (`tests/domain`, `tests/graph`).
- `npm run test:rules` — Testy `firestore.rules` na lokalnym emulatorze (`demo-genealo`).
- `npm run git:push -- <URL>` — Wypchnięcie repozytorium na GitHub/GitLab.

## Twarde Zasady Architektoniczne
1. **Izolacja PII (RODO):** ZAKAZ zapisywania telefonu, adresu, e-maila, dokładnych dat i wspomnień na dokumencie `Person`.
2. **Egzekwowanie w bazie:** Edycje `firestore.rules` wyłącznie przez subagenta `firestore-rules-author`.
3. **Estetyka Minimalistyczna ze Spójną Paletą Szmaragdowo-Bursztynową i Głębokim Cieniem:** Czyste architektoniczne tła (Poranne Studio, Złota Godzina, Nocny Ogród) połączone ze spójną gradacją botaniczną pokoleń (Cyprys `#164E46` → Szmaragd `#115E53` → Jadeit `#0F6E5F` → Nefryt `#137D6B`), ciepłym szczotkowanym bursztynem (`#D97706` / `#B45309`) zarezerwowanym dla Ego i aktywnego fokusu oraz wyraźnym światłocieniem 3D. Zero zewnętrznych plików HDRI/audio z CDN.
4. **Czystość warstwy grafu:** Pliki w `src/lib/graph/**` nie mogą importować Reacta, Next.js, Three.js ani Firebase.
