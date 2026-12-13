---
description: Enforce Warm Cream & Stone Grayscale palette, Apple Spatial 3D depth/tilt transitions, 60 FPS GPU animations, and senior-friendly accessibility across UI files.
trigger: glob
globs: "src/**/*.{tsx,css}"
---

# Reguły UI & Apple Spatial 3D (`ui-spatial-motion`)

1. **Paleta Warm Cream & Grayscale:**
   - Tło sceny: `#F7F3E6` (`--bg-canvas`) i `#EFE9D6` (`--bg-canvas-depth`). ZAKAZ `#FFFFFF` i zimnych błękitów/szarości.
   - Powierzchnie szklane 3D: `rgba(253, 250, 241, 0.84)` z `backdrop-filter: blur(20px)`.
   - Teksty wyłącznie w ciepłych szarościach: główny `#1F1E1B` (AAA), wtórny `#57544C`, pomocniczy `#8A867B`.
2. **Przestrzenność 3D i Przejścia Z-Axis:**
   - Scena główna posiada `perspective: 1400px` (`ZDepthStage`). Przy otwieraniu profilu/modala tło cofa się (`scale(0.962)`, `rotateX(1.8deg)`, delikatny blur).
   - Karty (`SpatialCard3D`) reagują fizycznym sprężystym pochyleniem `±4°` (`rotateX`, `rotateY`), górnym blikiem (`inset 0 1px 0 rgba(255,253,245,0.85)`) i wielowarstwowym cieniem.
3. **Wydajność 60 FPS & Ergonomia:**
   - Animuj wyłącznie `transform` i `opacity` (nie animuj `width`, `height`, `top`, `left`).
   - Respektuj `useReducedMotion()` / `prefers-reduced-motion`.
   - Wszystkie elementy klikalne na mobile/desktop mają minimum `44x44px` pola dotykowego.
