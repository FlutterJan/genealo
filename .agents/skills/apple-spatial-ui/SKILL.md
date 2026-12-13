---
name: apple-spatial-ui
description: Design system and Framer Motion 3D recipes for Genealo's Warm Cream & Stone Grayscale Apple Spatial UI. Use when building or styling any component, card, modal, sheet, or canvas node.
---

# Apple Spatial 3D UI (`apple-spatial-ui`)

## Tokeny Kolorów (Ciepły Krem + Ciepłe Szarości)
- Tło główne płótna: `#F7F3E6` (`--bg-canvas`), głębia winiety `#EFE9D6` (`--bg-canvas-depth`).
- Szkło przestrzenne kart: `rgba(253, 250, 241, 0.84)` + `backdrop-blur-xl` + górny blik `inset 0 1px 0 rgba(255, 253, 245, 0.9)`.
- Teksty wyłącznie w ciepłej szarości:
  - Główny: `#1F1E1B` (kontrast > 13:1 dla seniorów)
  - Drugorzędny: `#57544C` (kontrast > 6:1)
  - Metadane / subtelne ikony: `#8A867B`
- Krawędzie i cienie głębi: obrys `rgba(31, 30, 27, 0.09)`, cień wielowarstwowy `0 22px 45px -16px rgba(45, 40, 28, 0.14), 0 4px 12px -2px rgba(45, 40, 28, 0.06)`.

## Fizyka i Przejścia 3D
- **Spring Preset (Apple Tactile):** `type: "spring", stiffness: 320, damping: 28, mass: 0.9`.
- **Pochylenie 3D karty (`SpatialCard3D`):** `perspective(1200px)`, max `±4deg` na `rotateX`/`rotateY` przy ruchu kursora, powrót do `0deg` po opuszczeniu.
- **Przejście Z-Axis (`ZDepthStage`):** Gdy `isSheetOpen === true`, scena płótna cofa się płynnie (`scale: 0.962, opacity: 0.72, filter: blur(2px)`), a panel profilu wjeżdża z przodu (Side Panel `460px` na desktopie, Bottom Sheet `88vh` na telefonie).
- **Dostępność:** Min. `44x44px` cele dotykowe, czytelne etykiety po polsku, wsparcie `useReducedMotion()`.
