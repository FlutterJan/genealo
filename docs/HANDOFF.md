# HANDOFF — `genealo` (`v3.0.0`)

- **Aktualny status:** Faza 10 (`T49`–`T54`) ukończona — wydanie **`v3.0.0`**:
  - **Sterowanie przeciąganiem z fizycznymi magnesami (`Magnesy` + `360°`):** naturalne przeciąganie sceny 3D w poziomie (po osobach w pokoleniu) i w pionie (między pokoleniami) z bezwładnością oraz sprężystym domykaniem kadru przez magnesy.
  - **Spójna paleta botaniczna i głęboki światłocień:** harmonijna gradacja szmaragdowo-jadeitowa pokoleń (`Cyprys #164E46`, `Szmaragd #115E53`, `Jadeit #0F6E5F`, `Nefryt #137D6B`), ciepły bursztyn (`#D97706`) dla punktu Ego, spokojne kamienne/łupkowe cokoły podświetlane wyłącznie przy fokusie magnesu, 3-tonowe liście korony oraz rzeźbiarskie cienie.
  - **3 nastroje atmosfery i światła (`SceneMood`):** `Poranne Studio`, `Złota Godzina` oraz `Nocny Ogród` (obsydianowe tabliczki OLED świecące w ciemności i świetliki).
  - **Dodatki UX:** pionowa **Winda Pokoleń** po lewej (kliknięcie i przeciąganie po piętrach `I–IV`), pływający **Kompas Bliskich** (`Rodzice` / `Partner` / `Dzieci` / `Profil`), mikro-dźwięki magnetyczne Web Audio (`tactile-sfx.ts`) i samoczynnie znikający coachmark pierwszego gestu.
- **Zdalne repozytorium GitHub:** `https://github.com/FlutterJan/genealo.git` (`main`, tag `v3.0.0`).
- **Zweryfikowane komendy:** `npm run lint` (0 błędów), `npm test` (`7 files, 21 passed`), `npm run test:rules` (`2 files, 8/8 passed`), `npm run build` (exit 0) oraz audyt `/browser` (`1440x900` + `390x844`, 0 błędów konsoli/WebGL).
- **Następny krok (opcjonalny po podłączeniu chmury):** wpisanie kluczy projektu Firebase do `.env.local` i wdrożenie reguł (`firebase deploy --only firestore:rules,storage`).
