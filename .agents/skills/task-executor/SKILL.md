---
name: task-executor
description: Execute a single vertical task file docs/tasks/Txx.md token-efficiently. Use when advancing the roadmap step by step.
---

# Task Executor (`task-executor`)

1. Przeczytaj `docs/HANDOFF.md`, aby potwierdzić bieżący task `Txx`.
2. Przeczytaj wyłącznie `docs/tasks/Txx.md` oraz pliki jawnie w nim wskazane (nie skanuj całego repozytorium).
3. Zaimplementuj dokładnie zakres opisany w `Txx.md`, przestrzegając zakazów negatywnych i pasujących reguł `.agents/rules/`.
4. Uruchom komendę weryfikacji podaną w `Txx.md` (`npm test`, `npm run lint`, `npm run test:rules` lub `npm run build`).
5. Zaktualizuj `docs/HANDOFF.md` przez procedurę `session-handoff` i utwórz atomowy commit `feat(Txx): ...`.
6. W sesjach pojedynczych: **ZATRZYMAJ SIĘ** po zakończeniu `Txx` i przedstaw zwięzły raport.
