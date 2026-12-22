import * as THREE from 'three';
import type {
  SculptureLayoutMode,
  Vec3,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';

/**
 * Computes an exact world-space Box3 enclosing all visible person cards,
 * terrace slabs / sanctuary plinth, and optional upper canopy.
 */
export function computeSceneBoundingBox(
  layout: World3DLayoutResult,
  mode: SculptureLayoutMode
): THREE.Box3 {
  const box = new THREE.Box3();
  const cardHalfW = 0.72;
  const cardHalfH = 0.96;
  const cardHalfD = 0.35;

  for (const p of layout.persons.values()) {
    const [x, y, z] = p.position;
    box.expandByPoint(
      new THREE.Vector3(x - cardHalfW, y - cardHalfH, z - cardHalfD)
    );
    box.expandByPoint(
      new THREE.Vector3(x + cardHalfW, y + cardHalfH, z + cardHalfD)
    );
  }

  if (mode === 'tree') {
    for (const l of layout.leaves) {
      box.expandByPoint(
        new THREE.Vector3(l.position[0], l.position[1] + 0.3, l.position[2])
      );
    }
    // Include upper edge of travertine sanctuary base
    box.expandByPoint(new THREE.Vector3(-4.5, -0.5, -4.5));
    box.expandByPoint(new THREE.Vector3(4.5, -0.5, 4.5));
  } else {
    for (const t of layout.terraces) {
      box.expandByPoint(
        new THREE.Vector3(-t.width * 0.5, t.y - 0.15, t.z - t.depth * 0.5)
      );
      box.expandByPoint(
        new THREE.Vector3(t.width * 0.5, t.y + 0.2, t.z + t.depth * 0.5)
      );
    }
  }

  if (box.isEmpty()) {
    box.set(new THREE.Vector3(-6, 0, -6), new THREE.Vector3(6, 8, 6));
  }
  return box;
}

/**
 * Mathematically frames a THREE.Box3 so the entire tree or terrace ensemble
 * fits cleanly inside the free viewport with a ~17% breathing margin on every screen size.
 */
export function computeBox3OverviewPose(
  box: THREE.Box3,
  fovDeg: number,
  viewportWidth: number,
  viewportHeight: number,
  rightPanelWidthPx = 0,
  mode: SculptureLayoutMode = 'tree'
): { cam: THREE.Vector3; target: THREE.Vector3 } {
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);

  const effectiveW = Math.max(280, viewportWidth - rightPanelWidthPx);
  const aspect = effectiveW / Math.max(320, viewportHeight);
  const vFov = THREE.MathUtils.degToRad(fovDeg);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);

  // Subtle editorial azimuth & elevation
  const azimuth = mode === 'terrace' ? 0.24 : 0.18;
  const elevation = mode === 'terrace' ? 0.42 : 0.26;

  // Effective projected span accounting for viewing elevation
  const projHeight =
    size.y * Math.cos(elevation) + size.z * Math.sin(elevation) * 0.48;
  const projWidth =
    size.x * Math.cos(azimuth) + size.z * Math.sin(azimuth) * 0.36;

  const distV = projHeight / (2 * Math.tan(vFov / 2));
  const distH = projWidth / (2 * Math.tan(hFov / 2));
  const rawDist = Math.max(distV, distH, 8.5);
  // Generous 18% breathing margin so no edge card ever touches HUD or edges
  const dist = rawDist * 1.18 + size.z * 0.28;

  const horizDist = Math.cos(elevation) * dist;
  const cam = new THREE.Vector3(
    center.x + Math.sin(azimuth) * horizDist,
    center.y + Math.sin(elevation) * dist + (mode === 'tree' ? 0.6 : 1.0),
    center.z + Math.cos(azimuth) * horizDist
  );

  return { cam, target: center };
}

/**
 * Computes an intimate editorial framing pose for a single selected 3D heirloom card.
 * Asymmetric horizontal centering is handled smoothly by `camera.setViewOffset`,
 * so this target always stays anchored at the true card center.
 */
export function computePersonFocusPose(
  position: Vec3,
  rotationY: number,
  isDesktop: boolean,
  mode: SculptureLayoutMode = 'tree'
): { cam: THREE.Vector3; target: THREE.Vector3 } {
  const target = new THREE.Vector3(position[0], position[1] + 0.04, position[2]);
  const camAngle = rotationY + 0.1;
  const dist = mode === 'terrace' ? (isDesktop ? 6.6 : 7.4) : isDesktop ? 6.2 : 7.2;
  const elevOffset = mode === 'terrace' ? 1.55 : 0.42;
  const cam = new THREE.Vector3(
    target.x + Math.sin(camAngle) * dist,
    Math.max(1.6, target.y + elevOffset),
    target.z + Math.cos(camAngle) * dist
  );
  return { cam, target };
}
