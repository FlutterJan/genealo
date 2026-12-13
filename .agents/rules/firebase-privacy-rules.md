---
description: Enforce RODO PII isolation, Firestore Security Rules delegation, 3-level visibility checks, and Free/Plus media limits.
trigger: glob
globs: "{firestore.rules,storage.rules,src/lib/firebase/**,src/services/**}"
---

# Reguły Prywatności, Firebase i Mediów (`firebase-privacy-rules`)

1. **Rozdział Szkieletu od Danych Wrażliwych:**
   - Kolekcja `persons` zawiera wyłącznie szkielet węzła (imię, nazwisko, lata, avatarThumbUrl, `guardianUid`, `claimedByUid`).
   - Telefon, adres, e-mail, dokładne daty, wspomnienia i media trafiają do `entries` lub `media` z polami `visibility`, `allowedUids`, `authorUid`, `guardianUid`.
2. **Poziomy Widoczności (`tree` | `close` | `private`):**
   - `tree`: widoczne dla uwierzytelnionych członków drzewa.
   - `close`: widoczne dla autora, opiekuna i użytkowników z `allowedUids` (domyślnie krewni 1. stopnia).
   - `private`: widoczne wyłącznie dla `authorUid` i `guardianUid`.
3. **Bezpieczeństwo Reguł i Wersjonowania:**
   - Każdą zmianę `firestore.rules` deleguj do subagenta `firestore-rules-author` i weryfikuj przez `npm run test:rules`.
   - Edycja cudzych danych `Person`/`Entry` nieposiadanego profilu tworzy `proposals` zamiast bezpośredniego nadpisania.
   - Limity `storage.rules`: `free` = `25 MB` (klipy do 45s), `plus` = `150 MB` (klipy do 180s).
