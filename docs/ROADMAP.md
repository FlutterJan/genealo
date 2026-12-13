# ROADMAP — `genealo` (5 Faz, 30 Tasków)

## Faza 1 — Fundament, Design System 3D, Prywatność DB i Zaproszenia
- **T01:** Scaffold Next.js 15 + Tailwind v4 + tokeny Warm Cream/Grayscale 3D i prymitywy `SpatialCard3D` / `ZDepthStage`. *Kryterium: build & lint zielone, prymitywy 3D renderują się.*
- **T02:** Konfiguracja Firebase v11 + `firebase.json` (Emulator Suite `demo-genealo`) i tryb fallback Sandbox. *Kryterium: poprawne wykrywanie trybu `firebase`/`emulator`/`sandbox`.*
- **T03:** Kontrakt typów domenowych (`src/types/domain.ts`) i schematy Zod + testy Vitest. *Kryterium: `npm test` zielone dla wszystkich encji.*
- **T04:** Reguły `firestore.rules` (przez `firestore-rules-author`) i `storage.rules` (`free` 25 MB / `plus` 150 MB). *Kryterium: reguły przechodzą walidację składni.*
- **T05:** Testy jednostkowe `firestore.rules` w emulatorze (`@firebase/rules-unit-testing`). *Kryterium: pozytywne i negatywne testy RODO/private/close zielone.*
- **T06:** Warstwa repozytoriów (`FirebaseGenealoRepository` + `LocalSandboxRepository` z 4-pokoleniową rodziną demo) i brama Auth. *Kryterium: logowanie/przełączanie person działa.*
- **T07:** Tworzenie drzewa z węzłem założyciela oraz linki zaproszeń `Claim Profile` (`/invite/[treeId]/[code]`). *Kryterium: przejęcie profilu przypisuje `claimedByUid`.*

## Faza 2 — Silnik Grafu, Auto-Layout `ELK.js` i Płótno 3D
- **T08:** Czysty silnik grafu (`src/lib/graph/engine.ts`): walidacja cykli, podgraf Fokus, dodawanie krewnych, wyliczanie `allowedUids`. *Kryterium: testy Vitest zielone.*
- **T09:** Deterministyczny układ `ELK.js` dla trybu Fokus i Mapy całego rodu. *Kryterium: testy layoutu zwracają bezkolizyjne pozycje.*
- **T10:** Płótno `@xyflow/react` v12 + wirtualizacja + tło głębi 3D i kontrolki kamery. *Kryterium: płynny pan/zoom 60 FPS.*
- **T11:** Karty 3D `PersonNode3D`, kapsuły `UnionNode3D`, krawędzie `SpatialEdge` i tryb LOD przy oddaleniu. *Kryterium: rozwody i drugie małżeństwa czytelne.*
- **T12:** Progresywne rozwijanie gałęzi (`+N krewnych`) z animacją sprężystą. *Kryterium: kliknięcie rozwija ukrytą gałąź.*
- **T13:** Modal dodawania krewnego (`AddRelativeModal`): rodzic, partner/rozwód, dziecko, rodzeństwo. *Kryterium: nowe węzły od razu trafiają na płótno.*
- **T14:** Pływający górny pasek sterujący: wybór drzewa, tryb `Fokus`/`Mapa rodu`, zmiana perspektywy Ego i wyszukiwarka. *Kryterium: skok kamery do wyszukanej osoby.*

## Faza 3 — Przestrzenny Profil Z-Axis, Dane Praktyczne, Prywatność i Wspomnienia
- **T15:** Szuflada profilu `PersonSpatialSheet` z efektem cofania tła Z-axis (`ZDepthStage`). *Kryterium: Side Panel na desktopie, Bottom Sheet na mobile.*
- **T16:** Selektor prywatności (`Całe drzewo` / `Najbliżsi` z auto-`allowedUids` / `Tylko ja`) + odznaka autorstwa. *Kryterium: zmiana persony ukrywa wpisy `private`/`close`.*
- **T17:** Sekcja Danych Praktycznych (telefon `tel:`, adres, e-mail, dokładne daty urodzin/rocznic, notatki). *Kryterium: każdy fakt ma własną widoczność.*
- **T18:** Oś czasu Wspomnień i Biografii z natychmiastową publikacją i podpisem autora. *Kryterium: dodane wspomnienie pojawia się na żywo.*
- **T19:** Zakładka Zaproszeń i Opiekuna (`Claim Link` generator + przekazanie opieki). *Kryterium: generuje i kopiuje link zaproszenia.*
- **T20:** Popover nadchodzących urodzin i rocznic z widocznych wpisów. *Kryterium: poprawne sortowanie po dniach do wydarzenia.*

## Faza 4 — Zdjęcia WebP, Krótkie Wideo (`Free`/`Plus`) i Propozycje Zmian
- **T21:** Kompresja zdjęć WebP w przeglądarce (`1920px` + miniatura `256px`) i galeria z ustawieniem avatara. *Kryterium: upload i zmiana avatara działają.*
- **T22:** Walidator i leniwy odtwarzacz wideo (`free`: 45s/25MB, `plus`: 180s/150MB) + lightbox 3D. *Kryterium: przekroczenie limitu blokuje plik z czytelnym komunikatem.*
- **T23:** Automat tworzenia `ChangeProposal` przy edycji cudzych faktów/danych osoby. *Kryterium: nie-opiekun wysyła propozycję zamiast nadpisania.*
- **T24:** Skrzynka Propozycji Zmian (`ProposalsInboxModal`) z diffem `Przed -> Po` i akceptacją/odrzuceniem. *Kryterium: akceptacja atomowo aktualizuje osobę/wpis.*
- **T25:** Historia zaakceptowanych wersji w zakładce osoby. *Kryterium: widoczny audyt kto i kiedy zatwierdził zmianę.*

## Faza 5 — Kalkulator Pokrewieństwa 3D, Statystyki Rodu, PWA i Weryfikacja E2E
- **T26:** Silnik BFS + LCA z polskim nazewnictwem relacji i stopniem pokrewieństwa (`kinship.ts`). *Kryterium: testy Vitest obejmują 15+ relacji i powinowactwo.*
- **T27:** Eksplorator Pokrewieństwa z podświetleniem ścieżki 3D na płótnie + Statystyki Rodu. *Kryterium: ścieżka pulsuje 3D, statystyki pokazują kompletność profilu.*
- **T28:** Manifest PWA (`manifest.ts`, `icon.tsx`) i mobilny dock dolny pod obsługę jedną ręką. *Kryterium: poprawny manifest i ergonomia < 768px.*
- **T29:** Audyt wizualny i interakcyjny na żywo w `/browser` (desktop + mobile) i poprawki szlifu 3D. *Kryterium: brak błędów konsoli, kontrast AAA, płynne przejścia.*
- **T30:** Końcowa bateria testów (`lint`, `test`, `test:rules`, `build`), `README.md` i zamknięcie `docs/HANDOFF.md`. *Kryterium: wszystkie komendy exit 0.*
