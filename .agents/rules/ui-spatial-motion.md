---
description: Enforce expressive modern minimalist color accents, deep 3D chiaroscuro shadows, magnetic drag-and-snap UX, and silky transitions across UI & 3D files.
trigger: glob
globs: "src/**/*.{tsx,ts,css}"
---

# Reguły UI, Koloru, Cienia i Magnetycznego Sterowania 3D (`ui-spatial-motion`)

1. **Nowoczesny Minimalizm + Wyraziste Akcenty i Cienie:**
   - Czysty, spokojny szkielet UI (ciepła porcelana `#FAF7F0` i głęboki grafit `#181715`, lub głęboki nocny łupek `#0F1419` w trybie Nocny Ogród) ożywiony nasyconymi akcentami pokoleń: Szmaragd (`#0D9488`), Terakota (`#EA580C`), Królewskie Indygo (`#4F46E5`), Złoty Bursztyn (`#D97706` dla Ego) i Koral (`#E11D48`).
   - Mocny, rzeźbiarski światłocień 3D: wyraźny kontrast światła kluczowego do cienia, wielowarstwowe cienie rzucane na podłoże i świetliste obrysy aktywnych gałęzi.
2. **Sterowanie Przeciąganiem z Magnesami (`MagneticCameraRig`):**
   - Główna interakcja to naturalne przeciąganie (1 palcem lub myszą): ruch poziomy obraca karuzelę drzewa z bezwładnością i **magnetycznie dociąga (snap)** najbliższy klocek na środek kadru; ruch pionowy lub suwak pokoleń płynnie przesuwa piętra z magnetycznym zatrzaskiem.
3. **Przejścia i Zmysłowość:**
   - Każde przyciągnięcie magnesu i zmiana widoku ma sprężystą fizykę (spring) oraz opcjonalny subtelny mikro-dźwięk Web Audio.
