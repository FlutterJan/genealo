---
name: ui-verify-browser
description: Verify live UI responsiveness, Warm Spatial 3D transitions, contrast, and zero console errors across desktop and mobile viewports using the browser subagent.
---

# UI Verify Browser (`ui-verify-browser`)

1. Uruchom serwer deweloperski w tle (`npm run dev`).
2. Wywołaj subagenta `browser` (`Model: "flash"`), zlecając sprawdzenie `http://localhost:3000`:
   - Desktop (`1440x900`) i Mobile (`390x844`).
   - Ciepłe tło kremowe (`#F7F3E6`), wyłącznie ciepłe odcienie szarości dla tekstów i brak nakładania się etykiet.
   - Interakcja płótna 3D: kliknięcie karty osoby → płynne otwarcie panelu profilu, przełączenie trybu `Fokus` / `Mapa całego rodu`.
   - Test prywatności na żywo: zmiana persony (`Jan` → `Kuzyn Tomek`) ukrywa wpis `private` / `close`.
   - Test kalkulatora pokrewieństwa oraz akceptacji propozycji zmian.
   - Zero błędów w konsoli przeglądarki / Network 500.
3. Wszelkie usterki popraw natychmiast i powtórz zrzut weryfikacyjny.
