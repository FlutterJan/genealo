# HANDOFF — `genealo` (`v1.0.0`)

- **Aktualny status:** Wszystkie 8 faz (`T01`–`T42`) ukończone i zweryfikowane produkcyjnie.
- **Zweryfikowane testy:**
  - `npm run lint` — `✔ No ESLint warnings or errors`
  - `npm test` — `6 files, 18 passed` (Zod, `.genealo.json`, GEDCOM 5.5.1, graf, ELK.js, BFS/LCA pokrewieństwo)
  - `npm run test:rules` — `2 files, 8/8 passed` w lokalnym emulatorze Firestore (`demo-genealo`)
  - `npm run build` — `✓ Generating static pages (6/6)`, exit 0
  - Audyt `/browser` (Fazy 1–8, `1440×900` i `390×844`) — 0 błędów konsoli.
- **Pobranie na drugi laptop (Git):**
  - Wypchnij repozytorium na GitHub/GitLab jedną komendą: `npm run git:push -- <URL_TWOJEGO_REPO>`
  - Na drugim laptopie: `git clone <URL> ; cd genealo ; npm install ; npm run dev`
  - Przeniesienie danych: eksport `.genealo.json` / `.ged` w **Ustawieniach** albo skopiowanie `.env.local` dla chmury Firebase.
