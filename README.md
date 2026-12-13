# genealo — Przestrzenna Kronika Rodzinna

Interaktywna aplikacja drzewa genealogicznego w estetyce **Warm Spatial 3D (Apple / visionOS)** — ciepłe kremowe tło, wysoki kontrast ciepłych szarości, płynne przejścia w osi Z, granularna prywatność egzekwowana przez reguły bazy danych oraz system propozycji zmian.

## Szybki start lokalny (Tryb Sandbox — bez konfiguracji chmury)

```powershell
npm install
npm run dev
```

Otwórz [http://localhost:3000](http://localhost:3000). Aplikacja startuje od razu z predefiniowanym 4-pokoleniowym rodem **Kowalskich i Nowaków** oraz przełącznikiem person w prawym górnym rogu (`Jan Kowalski`, `Babcia Maria`, `Kuzyn Tomek`), dzięki czemu możesz od razu przetestować:
- Ukrywanie wpisów `private` i `close` (np. numer telefonu i adres Babci Marii widoczne dla Jana, ale ukryte dla Kuzyna Tomka),
- Zatwierdzanie propozycji zmian w dzwonku powiadomień (diff `Obecnie -> Proponowane`),
- Tryb `Fokus` (z rozwijaniem `+N` gałęzi) oraz `Mapa rodu` z uproszczeniem LOD,
- Kalkulator pokrewieństwa 3D z podświetleniem ścieżki na grafie,
- Dodawanie krewnych (rodzic, partner, rozwód, ponowne małżeństwo, przyrodnie rodzeństwo, adopcja), zdjęć WebP i krótkich filmów.

## Testy i weryfikacja

```powershell
npm test         # Testy schematów Zod, silnika grafu, layoutu ELK.js i pokrewieństwa (Vitest)
npm run test:rules  # Testy bezpieczeństwa firestore.rules na lokalnym emulatorze Firestore
npm run lint     # ESLint
npm run build    # Produkcyjny build Next.js
```

## Podłączenie własnego projektu Firebase (gdy zechcesz wyjść z trybu lokalnego)

1. W [Firebase Console](https://console.firebase.google.com/) utwórz nowy projekt.
2. Włącz **Authentication** (dostawcy: **Google** oraz **Email/Password**), **Cloud Firestore** oraz **Storage**.
3. Skopiuj `.env.example` do `.env.local` i uzupełnij zmienne `NEXT_PUBLIC_FIREBASE_*`.
4. Wdróż reguły bezpieczeństwa i indeksy z repozytorium:
   ```powershell
   npx firebase-tools login
   npx firebase-tools use <TWOJ_PROJECT_ID>
   npx firebase-tools deploy --only firestore,storage
   ```
5. **(Opcjonalnie, dla płatnego planu `plus` z dłuższymi filmami do 150 MB / 3 min):** przełącz projekt na plan Firebase Blaze i podepnij funkcję transkodowania wideo do interfejsu `VideoTranscodeAdapter` w `src/lib/media/video-validator.ts`.
