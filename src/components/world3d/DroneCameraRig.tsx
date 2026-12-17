'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type {
  SculptureLayoutMode,
  Vec3,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';

export type CameraControlMode = 'pan' | 'orbit';

export type DroneFlightCommand =
  | {
      id: number;
      kind: 'person';
      personId?: string;
      position: Vec3;
      rotationY: number;
    }
  | {
      id: number;
      kind: 'generation';
      generation: number;
    }
  | {
      id: number;
      kind: 'overview';
      boundsRadius: number;
      maxGeneration: number;
      mode: 'tree' | 'terrace';
    }
  | {
      id: number;
      kind: 'path';
      points: Vec3[];
    };

interface DroneCameraRigProps {
  layout: World3DLayoutResult;
  mode: SculptureLayoutMode;
  controlMode: CameraControlMode;
  personPanelOpen: boolean;
  flightCommand: DroneFlightCommand | null;
  tourActive: boolean;
  onCancelTour: () => void;
  onMagnetSnap: (personId: string | null) => void;
  onFirstGesture?: () => void;
}

function computeFocusedPose(
  x: number,
  y: number,
  z: number,
  rotY: number,
  personPanelOpen: boolean,
  outTarget: THREE.Vector3,
  outCam: THREE.Vector3
) {
  const isDesktop =
    typeof window !== 'undefined' && window.innerWidth >= 768;
  const rightOffset = isDesktop && personPanelOpen ? 1.85 : 0;
  const camAngle = rotY + 0.16;
  const rightX = Math.cos(camAngle);
  const rightZ = -Math.sin(camAngle);

  outTarget.set(
    x + rightX * rightOffset,
    y + 0.05,
    z + rightZ * rightOffset
  );

  const dist = isDesktop ? 9.4 : 9.0;
  outCam.set(
    outTarget.x + Math.sin(camAngle) * dist,
    Math.max(1.75, y + 1.25),
    outTarget.z + Math.cos(camAngle) * dist
  );
}

function computeOverviewPose(
  boundsRadius: number,
  maxGeneration: number,
  mode: SculptureLayoutMode
): { cam: THREE.Vector3; target: THREE.Vector3 } {
  const r = Math.max(9.5, boundsRadius);
  const midY =
    mode === 'terrace'
      ? maxGeneration * 0.95 + 1.35
      : maxGeneration * 1.48 + 1.1;
  return {
    target: new THREE.Vector3(0, midY, 0),
    cam: new THREE.Vector3(r * 0.28, midY + r * 0.34 + 2.1, r * 1.78 + 6.4),
  };
}

/**
 * Silky, non-locking 3D spatial camera controller:
 * - 'pan' mode (default): Left-drag / 1-finger glides freely across all 3D branches in any direction
 *   with zero snap-back; Right-drag / 2-finger orbits 360° around the floating Blender sanctuary island.
 * - 'orbit' mode: Left-drag / 1-finger orbits 360° around the focal branch; Right-drag pans.
 * - Clicking any 3D branch, monolith, or compass button performs a smooth Bezier swoop flight.
 */
export function DroneCameraRig({
  layout,
  mode,
  controlMode,
  personPanelOpen,
  flightCommand,
  tourActive,
  onCancelTour,
  onMagnetSnap,
  onFirstGesture,
}: DroneCameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, gl } = useThree();

  const keysRef = useRef<Set<string>>(new Set());
  const passiveFocusRef = useRef<string | null>(null);

  const flightRef = useRef<{
    active: boolean;
    t: number;
    duration: number;
    startCam: THREE.Vector3;
    midCam: THREE.Vector3;
    endCam: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
  }>({
    active: false,
    t: 0,
    duration: 1.1,
    startCam: new THREE.Vector3(),
    midCam: new THREE.Vector3(),
    endCam: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  // Crisp grab/grabbing cursor feedback on the WebGL canvas
  useEffect(() => {
    const dom = gl.domElement;
    dom.style.cursor = 'grab';
    const onDown = () => {
      dom.style.cursor = 'grabbing';
    };
    const onUp = () => {
      dom.style.cursor = 'grab';
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      dom.style.cursor = 'auto';
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [gl]);

  // Track WASD / Arrow / Q & E keys for smooth continuous branch gliding
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (
        [
          'w',
          'a',
          's',
          'd',
          'q',
          'e',
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
        ].includes(k)
      ) {
        keysRef.current.add(k);
        flightRef.current.active = false;
        if (tourActive) onCancelTour();
        onFirstGesture?.();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [tourActive, onCancelTour, onFirstGesture]);

  // Trigger smooth Bezier swoop flight on explicit click / jump commands
  useEffect(() => {
    if (!flightCommand || !controlsRef.current) return;

    const startCam = camera.position.clone();
    const startTarget = controlsRef.current.target.clone();
    const endTarget = new THREE.Vector3();
    const endCam = new THREE.Vector3();

    if (flightCommand.kind === 'person') {
      const [px, py, pz] = flightCommand.position;
      computeFocusedPose(
        px,
        py,
        pz,
        flightCommand.rotationY,
        personPanelOpen,
        endTarget,
        endCam
      );
      if (flightCommand.personId) {
        passiveFocusRef.current = flightCommand.personId;
        onMagnetSnap(flightCommand.personId);
      }
    } else if (flightCommand.kind === 'generation') {
      const g = THREE.MathUtils.clamp(
        flightCommand.generation,
        0,
        layout.maxGeneration
      );
      const genIds = layout.generationOrder.get(g) ?? [];
      // Pick the person in generation g closest horizontally to current look target
      let bestId: string | null = genIds[0] ?? null;
      let bestDist = Infinity;
      for (const pid of genIds) {
        const pl = layout.persons.get(pid);
        if (!pl) continue;
        const d = Math.hypot(
          pl.position[0] - startTarget.x,
          pl.position[2] - startTarget.z
        );
        if (d < bestDist) {
          bestDist = d;
          bestId = pid;
        }
      }
      const chosen = bestId ? layout.persons.get(bestId) : undefined;
      if (chosen && bestId) {
        computeFocusedPose(
          chosen.position[0],
          chosen.position[1],
          chosen.position[2],
          chosen.rotationY,
          personPanelOpen,
          endTarget,
          endCam
        );
        passiveFocusRef.current = bestId;
        onMagnetSnap(bestId);
      } else {
        const pose = computeOverviewPose(
          layout.boundsRadius,
          layout.maxGeneration,
          mode
        );
        endTarget.copy(pose.target);
        endCam.copy(pose.cam);
      }
    } else if (flightCommand.kind === 'path' && flightCommand.points.length > 0) {
      passiveFocusRef.current = null;
      onMagnetSnap(null);

      const box = new THREE.Box3();
      for (const pt of flightCommand.points) {
        box.expandByPoint(new THREE.Vector3(pt[0], pt[1], pt[2]));
      }
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const span = Math.max(8.5, size.length() * 1.18);
      endTarget.copy(center);
      endCam.set(
        center.x + span * 0.34,
        center.y + span * 0.4 + 1.9,
        center.z + span * 0.96
      );
    } else {
      passiveFocusRef.current = null;
      onMagnetSnap(null);
      const r =
        flightCommand.kind === 'overview'
          ? flightCommand.boundsRadius
          : layout.boundsRadius;
      const maxGen =
        flightCommand.kind === 'overview'
          ? flightCommand.maxGeneration
          : layout.maxGeneration;
      const m =
        flightCommand.kind === 'overview' ? flightCommand.mode : mode;
      const pose = computeOverviewPose(r, maxGen, m);
      endTarget.copy(pose.target);
      endCam.copy(pose.cam);
    }

    const midCam = startCam.clone().lerp(endCam, 0.5);
    const travelDist = startCam.distanceTo(endCam);
    midCam.y += Math.min(3.4, Math.max(0.55, travelDist * 0.14));

    flightRef.current = {
      active: true,
      t: 0,
      duration: Math.min(1.25, Math.max(0.68, travelDist * 0.052)),
      startCam,
      midCam,
      endCam,
      startTarget,
      endTarget,
    };
  }, [
    flightCommand,
    camera,
    layout,
    mode,
    personPanelOpen,
    onMagnetSnap,
  ]);

  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpRight = useMemo(() => new THREE.Vector3(), []);
  const tmpForward = useMemo(() => new THREE.Vector3(), []);
  const tmpUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const controls = controlsRef.current;
    if (!controls) return;

    // 1. Active Bezier flight to clicked branch / person / generation / overview
    if (flightRef.current.active) {
      const f = flightRef.current;
      f.t = Math.min(1, f.t + delta / f.duration);
      const s =
        f.t < 0.5
          ? 4 * f.t * f.t * f.t
          : 1 - Math.pow(-2 * f.t + 2, 3) / 2;
      const inv = 1 - s;

      tmpVec
        .set(0, 0, 0)
        .addScaledVector(f.startCam, inv * inv)
        .addScaledVector(f.midCam, 2 * inv * s)
        .addScaledVector(f.endCam, s * s);

      const lateralDelta = tmpVec.x - camera.position.x;
      camera.position.copy(tmpVec);
      controls.target.lerpVectors(f.startTarget, f.endTarget, s);

      const bankEnvelope = Math.sin(Math.PI * f.t);
      const roll =
        THREE.MathUtils.clamp(-lateralDelta * 0.28, -0.034, 0.034) *
        bankEnvelope;
      camera.up.set(Math.sin(roll), Math.cos(roll), 0).normalize();

      if (f.t >= 1) {
        f.active = false;
        camera.up.copy(tmpUp);
      }
      controls.update();
      return;
    }

    if (Math.abs(camera.up.x) > 0.001) {
      camera.up.lerp(tmpUp, 1 - Math.exp(-delta * 9)).normalize();
    }

    // 2. Cinema drone auto-tour gentle orbit
    if (tourActive) {
      const angle = delta * 0.16;
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(tmpUp, angle);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      return;
    }

    // 3. Continuous keyboard branch gliding (WASD / Arrows = pan across branches, Q/E = zoom)
    const keys = keysRef.current;
    if (keys.size > 0) {
      camera.getWorldDirection(tmpForward);
      tmpRight.crossVectors(tmpForward, tmpUp).normalize();

      const camDist = camera.position.distanceTo(controls.target);
      const panSpeed = Math.max(5.5, camDist * 0.72) * delta;
      const move = tmpVec.set(0, 0, 0);

      if (keys.has('w') || keys.has('arrowup')) move.y += panSpeed;
      if (keys.has('s') || keys.has('arrowdown')) move.y -= panSpeed;
      if (keys.has('d') || keys.has('arrowright'))
        move.addScaledVector(tmpRight, panSpeed);
      if (keys.has('a') || keys.has('arrowleft'))
        move.addScaledVector(tmpRight, -panSpeed);

      if (move.lengthSq() > 0) {
        camera.position.add(move);
        controls.target.add(move);
      }

      if (keys.has('e') || keys.has('q')) {
        const zoomDir = keys.has('e') ? -1 : 1;
        const offset = camera.position.clone().sub(controls.target);
        const nextLen = THREE.MathUtils.clamp(
          offset.length() * (1 + zoomDir * delta * 1.4),
          3.2,
          44
        );
        offset.setLength(nextLen);
        camera.position.copy(controls.target).add(offset);
      }
    }

    controls.update();

    // 4. Soft sanctuary bounds clamp (keeps tree within view, zero jump)
    const maxR = layout.boundsRadius + 7.5;
    const minY = -2.4;
    const maxY = layout.maxGeneration * 3.25 + 4.8;
    const oldTx = controls.target.x;
    const oldTy = controls.target.y;
    const oldTz = controls.target.z;

    const horizR = Math.hypot(oldTx, oldTz);
    if (horizR > maxR) {
      const scale = maxR / horizR;
      controls.target.x *= scale;
      controls.target.z *= scale;
    }
    controls.target.y = THREE.MathUtils.clamp(oldTy, minY, maxY);

    const dx = controls.target.x - oldTx;
    const dy = controls.target.y - oldTy;
    const dz = controls.target.z - oldTz;
    if (dx !== 0 || dy !== 0 || dz !== 0) {
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
    }

    // 5. Passive proximity detection (updates HUD compass WITHOUT pulling camera!)
    const camDist = camera.position.distanceTo(controls.target);
    if (camDist < 18.5) {
      let closestId: string | null = null;
      let closestDist = 5.4;
      for (const [pid, pl] of layout.persons.entries()) {
        const d = Math.hypot(
          pl.position[0] - controls.target.x,
          pl.position[1] - controls.target.y,
          pl.position[2] - controls.target.z
        );
        if (d < closestDist) {
          closestDist = d;
          closestId = pid;
        }
      }
      if (closestId !== passiveFocusRef.current) {
        passiveFocusRef.current = closestId;
        onMagnetSnap(closestId);
      }
    } else if (camDist > 20.5 && passiveFocusRef.current !== null) {
      passiveFocusRef.current = null;
      onMagnetSnap(null);
    }
  });

  const mouseButtons = useMemo(
    () =>
      controlMode === 'pan'
        ? {
            LEFT: THREE.MOUSE.PAN,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.ROTATE,
          }
        : {
            LEFT: THREE.MOUSE.ROTATE,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.PAN,
          },
    [controlMode]
  );

  const touches = useMemo(
    () =>
      controlMode === 'pan'
        ? {
            ONE: THREE.TOUCH.PAN,
            TWO: THREE.TOUCH.DOLLY_ROTATE,
          }
        : {
            ONE: THREE.TOUCH.ROTATE,
            TWO: THREE.TOUCH.DOLLY_PAN,
          },
    [controlMode]
  );

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 5.2, 0]}
      screenSpacePanning
      enableDamping
      dampingFactor={0.075}
      panSpeed={1.08}
      rotateSpeed={0.78}
      zoomSpeed={0.95}
      minDistance={3.2}
      maxDistance={46}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI * 0.62}
      mouseButtons={mouseButtons}
      touches={touches}
      onStart={() => {
        flightRef.current.active = false;
        if (tourActive) onCancelTour();
        onFirstGesture?.();
      }}
    />
  );
}
