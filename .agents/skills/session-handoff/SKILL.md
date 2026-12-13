---
name: session-handoff
description: Update docs/HANDOFF.md and create an atomic git commit at the end of a task or work session.
---

# Session Handoff (`session-handoff`)

1. Sprawdź `git status` oraz wynik ostatnich testów/lintu/buildu.
2. Zaktualizuj `docs/HANDOFF.md` (utrzymuj poniżej 50 linii):
   - Ostatnio ukończony task (`Txx`) i krótki opis wyniku.
   - Ostatnie zweryfikowane komendy i ich status.
   - Lista kluczowych zmienionych plików.
   - Dokładnie **1 następny krok** (np. `T08` lub `T30`).
3. Wykonaj atomowy commit:
   `git add -A; git commit -m "feat(Txx): <krótki opis>"`
4. Zapisz nowy hash commita (`git rev-parse --short HEAD`) w raporcie końcowym.
