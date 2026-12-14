---
description: Enforce Warm Cream & Stone Grayscale palette, WebGL 3D Blender clay maquette lighting, drone camera comfort, and accessibility across UI & 3D files.
trigger: glob
globs: "src/**/*.{tsx,ts,css}"
---

# Reguły UI & Sceny WebGL 3D (`ui-spatial-motion`)

1. **Paleta Warm Cream & Grayscale:**
   - Tło sceny WebGL i UI: `#F3EDE0` / `#F7F3E6` (`--bg-canvas`) i `#EFE9D6` (`--bg-canvas-depth`). ZAKAZ `#FFFFFF` i `#000000`.
   - Powierzchnie szklane HUD: `rgba(253, 250, 241, 0.84)` z `backdrop-filter: blur(20px)`.
   - Teksty wyłącznie w ciepłych szarościach: główny `#1F1E1B` (AAA), wtórny `#57544C`, pomocniczy `#8A867B`.
2. **Scena 3D i Kamera Drona:**
   - Oświetlenie wyłącznie proceduralne (3-point studio + `<ContactShadows />` + wykładnicza mgła `#F3EDE0`). Nigdy nie pobieraj zewnętrznych plików `.hdr` z CDN.
   - Klocki 3D (`PersonBlock3D`) mają fizyczną grubość, fazowane krawędzie (`RoundedBox`) i wysokiej rozdzielczości `CanvasTexture`.
   - Wszelkie loty drona (`DroneCameraRig`) natychmiast oddają kontrolę przy ręcznym ruchu myszą lub dotykiem.
3. **Ergonomia:**
   - W trybie desktop panel osoby otwiera się obok ostrej sceny 3D (bez rozmywania płótna 3D).
   - Respektuj `useReducedMotion()` oraz min. `44x44px` pola dotykowe.
