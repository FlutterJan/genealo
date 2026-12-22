'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  computeBox3OverviewPose,
  computePersonFocusPose,
  computeSceneBoundingBox,
} from '@/components/world3d/camera/camera-framing';
import type {
  SculptureLayoutMode,
  Vec3,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';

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
      mode?: SculptureLayoutMode;
    }
  | {
      id: number;
      kind: 'path';
      points: Vec3[];
    };

interface DroneCameraRigProps {
  layout: World3DLayoutResult;
  mode: SculptureLayoutMode;
  personPanelOpen: boolean;
  flightCommand: DroneFlightCommand | null;
  timelineActive: boolean;
  timelineYear: number;
  timelinePlaying: boolean;
  timelineAppearYears: Map<string, number>;
  onMagnetSnap: (personId: string | null) => void;
  onFirstGesture?: () => void;
}

/**
 * Unified, Apple-grade damped spatial camera (zero CAD mode toggle buttons!):
 * - Left-drag / 1-finger: natural damped 3D orbit with floor-safe polar clamps.
 * - Right-drag / 2-finger: screen-space pan around the diorama.
 * - Scroll / pinch: smooth zoom toward cursor (`zoomToCursor`).
 * - Idle subtle mouse parallax for instant tactile 3D depth.
 * - Asymmetric framing via `camera.setViewOffset` so an open side panel NEVER covers the active card.
 */
export function DroneCameraRig({
  layout,
  mode,
  personPanelOpen,
  flightCommand,
  timelineActive,
  timelineYear,
  timelinePlaying,
  timelineAppearYears,
  onMagnetSnap,
  onFirstGesture,
}: DroneCameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, gl, size } = useThree();

  const keysRef = useRef<Set<string>>(new Set());
  const passiveFocusRef = useRef<string | null>(null);
  const initialFramedRef = useRef(false);
  const userDraggingRef = useRef(false);
  const pointerNormRef = useRef({ x: 0, y: 0 });
  const offsetRef = useRef({ x: 0, y: 0 });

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
    duration: 0.95,
    startCam: new THREE.Vector3(),
    midCam: new THREE.Vector3(),
    endCam: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  // Track subtle resting pointer parallax & cursor feedback
  useEffect(() => {
    const dom = gl.domElement;
    dom.style.cursor = 'grab';
    const onDown = () => {
      userDraggingRef.current = true;
      dom.style.cursor = 'grabbing';
    };
    const onUp = () => {
      userDraggingRef.current = false;
      dom.style.cursor = 'grab';
    };
    const onMove = (e: PointerEvent) => {
      pointerNormRef.current.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerNormRef.current.y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      dom.style.cursor = 'auto';
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('pointermove', onMove);
    };
  }, [gl]);

  // Frame the entire sculpture mathematically from Box3 on initial load
  useEffect(() => {
    if (initialFramedRef.current || !controlsRef.current || layout.persons.size === 0) {
      return;
    }
    initialFramedRef.current = true;
    const persp = camera as THREE.PerspectiveCamera;
    const box = computeSceneBoundingBox(layout, mode);
    const pose = computeBox3OverviewPose(
      box,
      persp.fov || 38,
      size.width,
      size.height,
      0,
      mode
    );
    camera.position.copy(pose.cam);
    controlsRef.current.target.copy(pose.target);
    controlsRef.current.update();
  }, [layout, mode, camera, size.width, size.height]);

  // Reset viewOffset on unmount
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    return () => {
      cam.clearViewOffset?.();
    };
  }, [camera]);

  // Keyboard panning (WASD / Arrows) and Q/E zoom
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (
        ['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(
          k
        )
      ) {
        keysRef.current.add(k);
        flightRef.current.active = false;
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
  }, [onFirstGesture]);

  // Trigger smooth cinematic Bezier arc flights
  useEffect(() => {
    if (!flightCommand || !controlsRef.current) return;

    const startCam = camera.position.clone();
    const startTarget = controlsRef.current.target.clone();
    const endTarget = new THREE.Vector3();
    const endCam = new THREE.Vector3();
    const isDesktop = size.width >= 768;
    const persp = camera as THREE.PerspectiveCamera;

    if (flightCommand.kind === 'person') {
      const pose = computePersonFocusPose(
        flightCommand.position,
        flightCommand.rotationY,
        isDesktop,
        mode
      );
      endTarget.copy(pose.target);
      endCam.copy(pose.cam);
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
        const pose = computePersonFocusPose(
          chosen.position,
          chosen.rotationY,
          isDesktop,
          mode
        );
        endTarget.copy(pose.target);
        endCam.copy(pose.cam);
        passiveFocusRef.current = bestId;
        onMagnetSnap(bestId);
      } else {
        const box = computeSceneBoundingBox(layout, mode);
        const pose = computeBox3OverviewPose(
          box,
          persp.fov || 38,
          size.width,
          size.height,
          isDesktop && personPanelOpen ? 440 : 0,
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
      box.expandByScalar(1.6);
      const pose = computeBox3OverviewPose(
        box,
        persp.fov || 38,
        size.width,
        size.height,
        isDesktop && personPanelOpen ? 440 : 0,
        mode
      );
      endTarget.copy(pose.target);
      endCam.copy(pose.cam);
    } else {
      passiveFocusRef.current = null;
      onMagnetSnap(null);
      const targetMode =
        flightCommand.kind === 'overview' && flightCommand.mode
          ? flightCommand.mode
          : mode;
      const box = computeSceneBoundingBox(layout, targetMode);
      const pose = computeBox3OverviewPose(
        box,
        persp.fov || 38,
        size.width,
        size.height,
        isDesktop && personPanelOpen ? 440 : 0,
        targetMode
      );
      endTarget.copy(pose.target);
      endCam.copy(pose.cam);
    }

    const midCam = startCam.clone().lerp(endCam, 0.5);
    const travelDist = startCam.distanceTo(endCam);
    midCam.y += Math.min(2.8, Math.max(0.45, travelDist * 0.12));

    flightRef.current = {
      active: true,
      t: 0,
      duration: Math.min(1.15, Math.max(0.62, travelDist * 0.048)),
      startCam,
      midCam,
      endCam,
      startTarget,
      endTarget,
    };
  }, [flightCommand, camera, layout, mode, personPanelOpen, size.width, size.height, onMagnetSnap]);

  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpRight = useMemo(() => new THREE.Vector3(), []);
  const tmpForward = useMemo(() => new THREE.Vector3(), []);
  const tmpUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const tlBox = useMemo(() => new THREE.Box3(), []);
  const tlGoalCam = useMemo(() => new THREE.Vector3(), []);
  const tlGoalTarget = useMemo(() => new THREE.Vector3(), []);

  useFrame((_state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const controls = controlsRef.current;
    if (!controls) return;
    const persp = camera as THREE.PerspectiveCamera;

    // 1. Asymmetric view offset for open right profile panel + gentle resting mouse parallax
    const isDesktop = size.width >= 768;
    const panelTargetX = isDesktop && personPanelOpen ? 220 : 0;
    const parallaxActive = !userDraggingRef.current && !flightRef.current.active;
    const parallaxX = parallaxActive ? pointerNormRef.current.x * 13 : 0;
    const parallaxY = parallaxActive ? pointerNormRef.current.y * 8 : 0;

    const offLerp = 1 - Math.exp(-delta * 6.5);
    offsetRef.current.x = THREE.MathUtils.lerp(
      offsetRef.current.x,
      panelTargetX + parallaxX,
      offLerp
    );
    offsetRef.current.y = THREE.MathUtils.lerp(
      offsetRef.current.y,
      parallaxY,
      offLerp
    );

    if (
      Math.abs(offsetRef.current.x) > 0.25 ||
      Math.abs(offsetRef.current.y) > 0.25
    ) {
      persp.setViewOffset(
        size.width,
        size.height,
        offsetRef.current.x,
        offsetRef.current.y,
        size.width,
        size.height
      );
    } else if (persp.view?.enabled) {
      persp.clearViewOffset();
    }

    // 2. Smooth cinematic Bezier arc flight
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

      camera.position.copy(tmpVec);
      controls.target.lerpVectors(f.startTarget, f.endTarget, s);

      if (f.t >= 1) {
        f.active = false;
      }
      controls.update();
      return;
    }

    // 3. Gentle camera tracking during Live 3D Timeline Play
    if (timelineActive && timelinePlaying && !userDraggingRef.current) {
      tlBox.makeEmpty();
      let count = 0;
      for (const [pid, pl] of layout.persons.entries()) {
        const appear = timelineAppearYears.get(pid) ?? 0;
        if (timelineYear >= appear - 1.2) {
          tlBox.expandByPoint(
            new THREE.Vector3(pl.position[0] - 1.4, pl.position[1] - 1.0, pl.position[2] - 0.6)
          );
          tlBox.expandByPoint(
            new THREE.Vector3(pl.position[0] + 1.4, pl.position[1] + 1.0, pl.position[2] + 0.6)
          );
          count++;
        }
      }
      if (count > 0) {
        const pose = computeBox3OverviewPose(
          tlBox,
          persp.fov || 38,
          size.width,
          size.height,
          isDesktop && personPanelOpen ? 440 : 0,
          mode
        );
        tlGoalCam.copy(pose.cam);
        tlGoalTarget.copy(pose.target);
        const tlLerp = 1 - Math.exp(-delta * 1.4);
        camera.position.lerp(tlGoalCam, tlLerp);
        controls.target.lerp(tlGoalTarget, tlLerp);
      }
    }

    // 4. Keyboard gliding (WASD / Arrows / Q & E)
    const keys = keysRef.current;
    if (keys.size > 0) {
      camera.getWorldDirection(tmpForward);
      tmpRight.crossVectors(tmpForward, tmpUp).normalize();
      const camDist = camera.position.distanceTo(controls.target);
      const panSpeed = Math.max(5.0, camDist * 0.65) * delta;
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
          offset.length() * (1 + zoomDir * delta * 1.35),
          4.0,
          54
        );
        offset.setLength(nextLen);
        camera.position.copy(controls.target).add(offset);
      }
    }

    controls.update();

    // 5. Soft cylindrical sanctuary bounds (keeps user oriented, never lost)
    const maxR = layout.boundsRadius + 8;
    const oldTx = controls.target.x;
    const oldTy = controls.target.y;
    const oldTz = controls.target.z;

    const horizR = Math.hypot(oldTx, oldTz);
    if (horizR > maxR) {
      const sc = maxR / horizR;
      controls.target.x *= sc;
      controls.target.z *= sc;
    }
    controls.target.y = THREE.MathUtils.clamp(
      oldTy,
      -1.8,
      layout.maxGeneration * 3.3 + 5.2
    );

    const dx = controls.target.x - oldTx;
    const dy = controls.target.y - oldTy;
    const dz = controls.target.z - oldTz;
    if (dx !== 0 || dy !== 0 || dz !== 0) {
      camera.position.x += dx;
      camera.position.y += dy;
      camera.position.z += dz;
    }

    // 6. Lightweight passive proximity detection (updates rail state when panning/zooming freely)
    const camDist = camera.position.distanceTo(controls.target);
    if (camDist < 16.5) {
      let closestId: string | null = null;
      let closestDist = 4.8;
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
    } else if (camDist > 19.0 && passiveFocusRef.current !== null) {
      passiveFocusRef.current = null;
      onMagnetSnap(null);
    }
  });

  const mouseButtons = useMemo(
    () => ({
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    }),
    []
  );

  const touches = useMemo(
    () => ({
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    }),
    []
  );

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 5.2, 0]}
      screenSpacePanning
      zoomToCursor
      enableDamping
      dampingFactor={0.065}
      panSpeed={1.0}
      rotateSpeed={0.72}
      zoomSpeed={0.88}
      minDistance={3.8}
      maxDistance={56}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI * 0.485}
      mouseButtons={mouseButtons}
      touches={touches}
      onStart={() => {
        flightRef.current.active = false;
        onFirstGesture?.();
      }}
    />
  );
}
