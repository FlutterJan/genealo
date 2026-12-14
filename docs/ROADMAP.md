# ROADMAP — `genealo` (8 Faz, 42 Taski)

## Faza 1–5 (`T01`–`T30`) — Ukończone
- **T01–T07 (Faza 1):** Next.js 15 + Warm Spatial 3D, Firebase + Emulator Suite, typy Zod, `firestore.rules`/`storage.rules` + testy emulatora, repozytoria (`Firebase` + `LocalSandbox`), tworzenie drzewa i zaproszenia `/invite/[treeId]/[code]`.
- **T08–T14 (Faza 2):** Silnik grafu (`engine.ts`), `ELK.js`, płótno `@xyflow/react` 3D, karty `PersonNode3D` z LOD, rozwijanie `+N`, modal dodawania krewnych, górny pasek z wyszukiwarką.
- **T15–T20 (Faza 3):** Szuflada Z-axis `PersonSpatialSheet`, selektor prywatności (`tree`/`close`/`private`), dane praktyczne, wspomnienia z autorem, generator linków zaproszeń, urodziny/rocznice.
- **T21–T25 (Faza 4):** Kompresja WebP w przeglądarce, walidator/odtwarzacz wideo (`free`/`plus`), automat propozycji zmian z diffem i historią wersji.
- **T26–T30 (Faza 5):** Polski kalkulator pokrewieństwa BFS/LCA (`kinship.ts`), podświetlenie ścieżki 3D + statystyki rodu, manifest PWA, audyt `/browser` i bateria testów.

## Faza 6 — Produkcyjny Firestore, Pełna Edycja i Kronika Czasu
- **T31:** Naprawa zapytań chmurowych Firestore (`collectionGroup` `members`, 4-torowe zapytania `entries`/`media`, `invites/{code}`) + testy emulatora `firebase-queries.rules.test.ts`. *Kryterium: 8/8 testów reguł zielone.*
- **T32:** Metody `updateUnion`, bezpieczne `deletePerson`, `updateTreeSettings`, `importTreeArchive` i `resetSandboxDemo` w obu repozytoriach. *Kryterium: pełna spójność grafu przy usuwaniu.*
- **T33:** Edycja wpisów inline (lub propozycja zmiany), edycja związków (`Union`) i 2-stopniowe usuwanie karty w `PersonSpatialSheet`. *Kryterium: zero ślepych uliczek edycji.*
- **T34:** Chronologiczna `FamilyTimelineModal` z filtrami (`Życie`, `Związki`, `Wspomnienia`) i skokiem kamery 3D. *Kryterium: poprawne sortowanie rocznikowe.*

## Faza 7 — Przenośność Między Laptopami, GEDCOM 5.5.1 i Druk PDF
- **T35:** Eksport/import kopii `.genealo.json` (`json-archive.ts`) z opcją RODO ukrywania kontaktów osób żyjących. *Kryterium: testy Zod round-trip zielone.*
- **T36:** Czysty parser i eksporter GEDCOM 5.5.1 (`src/lib/graph/gedcom.ts`) obsługujący rozwody i wielu partnerów. *Kryterium: testy `gedcom.test.ts` zielone.*
- **T37:** `PrintChronicleModal` + `@media print` CSS pod wydruk lub PDF na zjazd rodzinny. *Kryterium: czysty podgląd wydruku bez szumu UI.*
- **T38:** Hub ustawień `TreeSettingsModal` (status chmury, plan `Free`/`Plus`, kopie JSON, GEDCOM, reset demo). *Kryterium: pełne zarządzanie drzewem w jednym miejscu.*

## Faza 8 — Odporność, Audyt Przeglądarki i Konfiguracja Git na Drugi Laptop
- **T39:** Spójne ekrany błędów `error.tsx` i `not-found.tsx` w estetyce Warm Spatial 3D. *Kryterium: build Next.js przechodzi.*
- **T40:** Aktualizacja dokumentacji i pełna weryfikacja (`lint`, `test`, `test:rules`, `build`). *Kryterium: 0 błędów, 0 ostrzeżeń.*
- **T41:** Audyt `/browser` Faz 6–8 (Kronika, Ustawienia/Eksport, Edycja inline, 390px Mobile). *Kryterium: 0 błędów konsoli.*
- **T42:** Skrypt `scripts/connect-git.ps1`, `README.md` pod drugi laptop, tag `v1.0.0` i `docs/HANDOFF.md`. *Kryterium: gotowość 1-komendowego push/clone.*
