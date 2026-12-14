---
name: webgl-drone-scene
description: Guidelines for Genealo's Three.js / React Three Fiber 3D sculptural tree maquette, magnetic drag-and-snap camera physics, generational jewel accents, and 3 lighting moods.
---

# WebGL 3D Sculptural Tree & Magnetic Rig (`webgl-drone-scene`)

## 1. 3 Lighting Moods & High-Contrast Chiaroscuro Shadows
- Defined in `src/components/world3d/scene-palette.ts` (`MOOD_THEMES`: `studio`, `sunset`, `night`) and smoothly interpolated in `SceneAtmosphereRig` (`FamilyWorld3D.tsx`).
- Strong directional sun (`intensity: 1.45..2.75`, `2048x2048` shadow map) paired with low ambient fill (`0.34..0.42`) and grounded `<ContactShadows opacity={0.56..0.75} />` for sculpted architectural shadows. Zero external CDN HDRI or audio files.

## 2. Physical Monoliths, Jewel Accents & High-DPI Plaques
- Unified Botanical Emerald-Jade tonal progression (`#164E46`, `#115E53`, `#0F6E5F`, `#137D6B`) with Warm Brushed Amber (`#D97706` / `#B45309`) reserved for Ego & active highlights; resting pedestals stay neutral stone/slate and light up only when focused.
- Plaques render to `1024x640` `THREE.CanvasTexture` (`SRGBColorSpace`, `anisotropy: 8`), switching automatically to dark obsidian OLED lantern surfaces (`#152030`) with `emissiveMap` glow in `night` mood.

## 3. Magnetic Drag-and-Snap Rig (`DroneCameraRig.tsx`)
- Default `'magnetic'` mode maps 1-finger / left-mouse drag (`dx`, `dy`) across continuous generation & sibling rails with inertia, magnetic spring detents, gimbal banking (`±0.038 rad`), and procedural Web Audio clicks (`tactile-sfx.ts`).
- Optional `'orbit'` (`360°`) mode enables full `<OrbitControls>` inspection around the sculpture.
