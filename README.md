# genealo — Przestrzenna Kronika Rodzinna

Interaktywna aplikacja drzewa genealogicznego w estetyce **Warm Spatial 3D (Apple / visionOS)** — ciepłe kremowe tło (`#F7F3E6`), wysoki kontrast ciepłych szarości, płynne przejścia w osi Z, granularna prywatność egzekwowana w `firestore.rules` i `storage.rules`, system propozycji zmian, kronika czasu oraz eksport/import GEDCOM 5.5.1 i `.genealo.json`.

---

## Szybki start lokalny (Tryb Sandbox — bez konfiguracji chmury)

```powershell
npm install
npm run dev
```

Otwórz [http://localhost:3000](http://localhost:3000). Aplikacja startuje od razu z predefiniowanym 4-pokoleniowym rodem **Kowalskich i Nowaków** oraz przełącznikiem person w prawym górnym rogu (`Jan Kowalski`, `Babcia Maria`, `Kuzyn Tomek`).

---

## Pobranie projektu na drugi laptop (GitHub / GitLab)

Na tym komputerze repozytorium Git jest już zainicjalizowane na gałęzi `main`. Aby wypchnąć je do własnego konta GitHub/GitLab i pobrać na drugi laptop:

1. Utwórz **nowe, puste repozytorium** na GitHubie (np. `https://github.com/TWOJ_LOGIN/genealo.git`) — bez dodawania `README` ani `.gitignore`.
2. W katalogu projektu na **pierwszym laptopie** uruchom:
   ```powershell
   npm run git:push -- https://github.com/TWOJ_LOGIN/genealo.git
   ```
3. Na **drugim laptopie** pobierz projekt i uruchom go:
   ```powershell
   git clone https://github.com/TWOJ_LOGIN/genealo.git
   cd genealo
   npm install
   npm run dev
   ```

> **Przenoszenie danych między laptopami:**
> - **W trybie Sandbox (bez chmury):** kliknij ikonę koła zębatego (**Ustawienia**) w górnym pasku → **Pobierz `.genealo.json`** (lub **GEDCOM `.ged`**) i wczytaj plik na drugim laptopie.
> - **W trybie chmury (synchronizacja na żywo dla całej rodziny):** skopiuj swój plik `.env.local` z kluczami Firebase na drugi laptop (plik `.env.local` jest ignorowany przez Git dla bezpieczeństwa).

---

## Testy i weryfikacja

```powershell
npm test            # Testy Zod, kopii .genealo.json, GEDCOM 5.5.1, grafu, layoutu ELK.js i pokrewieństwa
npm run test:rules  # Testy firestore.rules i zapytań chmurowych na lokalnym emulatorze Firestore
npm run lint        # ESLint
npm run build       # Produkcyjny build Next.js
```

---

## Podłączenie produkcyjnego Firebase (dla wielu osób z rodziny)

1. W [Firebase Console](https://console.firebase.google.com/) utwórz nowy projekt.
2. Włącz **Authentication** (**Google** oraz **Email/Password**), **Cloud Firestore** oraz **Storage**.
3. Skopiuj `.env.example` do `.env.local` i uzupełnij zmienne `NEXT_PUBLIC_FIREBASE_*`.
4. Wdróż reguły i indeksy z repozytorium:
   ```powershell
   npx firebase-tools login
   npx firebase-tools use <TWOJ_PROJECT_ID>
   npx firebase-tools deploy --only firestore,storage
   ```
5. **(Opcjonalnie, dla płatnego planu `plus` z wideo do 150 MB / 3 min):** przełącz projekt na plan Firebase Blaze i podepnij funkcję transkodowania wideo do interfejsu `VideoTranscodeAdapter` w `src/lib/media/video-validator.ts`.
