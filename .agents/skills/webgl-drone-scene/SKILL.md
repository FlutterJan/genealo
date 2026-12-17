---
name: webgl-drone-scene
description: Guidelines for Genealo's Blender-sculpted PBR GLB sanctuary models, interactive 3D family branches, free branch-pan & 360° orbit camera physics, and 3 lighting moods.
---

# WebGL 3D Blender Sanctuary & Spatial Camera (`webgl-drone-scene`)

## 1. Blender 5.3 PBR `.glb` Assets (`public/models/` & `BlenderModels.tsx`)
- `sanctuary-island.glb` — Floating sculpted rock crag & travertine sanctuary deck with concentric inlaid brass rings, moss cushions, hanging root tendrils, and glowing stone cairn lanterns.
- `ancient-trunk.glb` — Helical-fluted ancient walnut trunk with flaring buttress roots and mossy collar.
- `heirloom-monolith.glb` — Bevelled stone/porcelain portrait monolith (`Mat_MonolithBody`) with brushed-brass front bezel (`Mat_BrassTrim`), dynamic accent pedestal/crest (`Mat_Accent`), and carved lower branch socket (`Mat_SocketBronze`), framing a high-DPI `1024x640` `THREE.CanvasTexture` portrait (`z = +0.175`).
- `canopy-cluster.glb` & `union-rings.glb` — Layered botanical leaf rosettes with golden buds and interlocked gold wedding rings.

## 2. Non-Locking Free Branch-Pan & 360° Orbit Camera (`DroneCameraRig.tsx`)
- Built on damped `<OrbitControls screenSpacePanning>` with zero elastic snap-back so dragging never fights the user:
  - `'pan'` (`Przesuwaj`, default): Left-drag / 1-finger pans freely across X/Y/Z through all branches; Right-drag / 2-finger orbits 360° around the floating island.
  - `'orbit'` (`Obrót 3D`): Left-drag orbits 360° around the focal branch; Right-drag pans.
- Every 3D branch (`TaperedBranchMesh`) and marriage ring (`UnionRingsModel`) is hoverable and clickable (`resolveBranchTargetPersonId`), triggering a smooth quadratic Bezier flight along that family branch.
