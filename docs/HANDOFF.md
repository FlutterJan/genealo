# HANDOFF — `genealo`

- **Aktualny status:** Wszystkie 5 faz (`T01`–`T30`) zaimplementowane i zweryfikowane end-to-end.
- **Poprzedni commit aplikacji:** `d501970`
- **Zweryfikowane komendy:**
  - `npm run lint` — `✔ No ESLint warnings or errors`
  - `npm test` — `4 files, 13 passed` (Zod schemas, graph engine, ELK layout, Polish BFS/LCA kinship)
  - `npm run test:rules` — `5/5 passed` na lokalnym emulatorze Firestore (`demo-genealo`)
  - Audyt `/browser` (`1440×900` i `390×844`) — 0 błędów konsoli, zweryfikowana prywatność per persona, diff propozycji, ścieżka pokrewieństwa 3D i bottom sheet mobile.
- **Kolejny krok (opcjonalny dla użytkownika po uruchomieniu):**
  1. Uruchom `npm run dev` i przetestuj lokalnie w trybie Sandbox (`http://localhost:3000`).
  2. Gdy będziesz gotowy na produkcję, utwórz projekt w Firebase Console, skopiuj `.env.example` → `.env.local` i wdróż `firestore.rules` + `storage.rules`.
