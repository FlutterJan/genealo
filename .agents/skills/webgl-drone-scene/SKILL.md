---
name: webgl-drone-scene
description: Guidelines for Genealo's Three.js / React Three Fiber 3D sculptural tree maquette, procedural Blender clay lighting, high-DPI CanvasTexture plaques, and drone camera physics.
---

# WebGL 3D Sculptural Tree & Drone Rig (`webgl-drone-scene`)

## 1. Blender Clay-Render Studio & Atmosphere
- Background & exponential fog: `#F3EDE0` (`<fog attach="fog" args={['#F3EDE0', 22, 62]} />`) — warm cream sky dissolving distant edges cleanly.
- Self-contained 3-point lighting (ZERO external CDN HDRI fetches):
  - `<ambientLight intensity={0.75} color="#FFF8E8" />`
  - `<hemisphereLight args={['#FFFDF5', '#D6CCB6', 0.85]} />`
  - Key shadow `<directionalLight position={[14, 24, 16]} intensity={1.45} castShadow shadow-mapSize={[2048, 2048]} />`
  - Warm rim `<directionalLight position={[-12, 10, -14]} intensity={0.45} color="#EFE3C6" />`
  - Ground `<ContactShadows opacity={0.34} scale={46} blur={2.4} far={16} color="#3B362D" />`

## 2. Physical Blocks & High-DPI CanvasTexture Plaques
- Monolith body: bevelled `<RoundedBox args={[2.18, 1.38, 0.36]} radius={0.13} smoothness={4} castShadow receiveShadow />` + stone plinth base.
- Plaques rendered to `1024x640` `THREE.CanvasTexture` (`anisotropy: 8`, `SRGBColorSpace`) so Polish diacritics (`ą ć ę ł ń ó ś ź ż`) render razor-sharp without DOM `<Html>` jitter. Always dispose textures on unmount.

## 3. Drone Camera Physics (`DroneCameraRig`)
- Swoop flights follow a quadratic 3D Bezier arc with gentle altitude lift and lateral roll banking (`±0.035 rad`) that settles upright.
- Free glide via `WASD`/Arrows + `Q`/`E`, disabled while typing in inputs. Manual pointer drag cancels auto-flight immediately.
