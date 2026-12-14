'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { tactileSfx } from '@/lib/audio/tactile-sfx';
import type {
  SculptureLayoutMode,
  Vec3,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';

export type CameraControlMode = 'magnetic' | 'orbit';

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

function computeOverviewPose(
  boundsRadius: number,
  maxGeneration: number,
  mode: SculptureLayoutMode
): { cam: THREE.Vector3; target: THREE.Vector3 } {
  const r = Math.max(8, boundsRadius);
  const midY =
    mode === 'terrace'
      ? maxGeneration * 0.95 + 1.35
      : maxGeneration * 1.55 + 1.4;
  return {
    target: new THREE.Vector3(0, midY, 0),
    cam: new THREE.Vector3(r * 0.3, midY + r * 0.34 + 1.9, r * 1.56 + 5.4),
  };
}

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

  const lookTargetRef = useRef(new THREE.Vector3(0, 5.4, 0));
  const justDraggedAtRef = useRef(0);

  // Magnetic carousel & generation rail state
  const railRef = useRef<{
    overview: boolean;
    gen: number;
    normX: number;
    velGen: number;
    velX: number;
    zoom: number;
    dragging: boolean;
    pointerDown: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    movedPx: number;
    snappedPersonId: string | null;
  }>({
    overview: true,
    gen: Math.min(1, layout.maxGeneration),
    normX: 0.5,
    velGen: 0,
    velX: 0,
    zoom: 1.15,
    dragging: false,
    pointerDown: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    movedPx: 0,
    snappedPersonId: null,
  });

  // Active Bezier swoop flight state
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
    duration: 1.15,
    startCam: new THREE.Vector3(),
    midCam: new THREE.Vector3(),
    endCam: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  // Helper to get closest discrete person on the magnetic rail
  const resolveNearestRailPerson = useMemo(() => {
    return (genFloat: number, normXFloat: number) => {
      const targetGen = THREE.MathUtils.clamp(
        Math.round(genFloat),
        0,
        layout.maxGeneration
      );
      const ids = layout.generationOrder.get(targetGen) ?? [];
      if (ids.length === 0) {
        return {
          targetGen,
          targetNormX: 0.5,
          personId: null as string | null,
        };
      }
      if (ids.length === 1) {
        return {
          targetGen,
          targetNormX: 0.5,
          personId: ids[0],
        };
      }
      const clamped = THREE.MathUtils.clamp(normXFloat, 0, 1);
      const idx = THREE.MathUtils.clamp(
        Math.round(clamped * (ids.length - 1)),
        0,
        ids.length - 1
      );
      return {
        targetGen,
        targetNormX: idx / (ids.length - 1),
        personId: ids[idx],
      };
    };
  }, [layout]);

  // Sample smooth 3D coordinates along generation arc / terrace for continuous dragging
  const sampleRailSurface = useMemo(() => {
    const sampleSingleGen = (g: number, normX: number) => {
      const ids = layout.generationOrder.get(g) ?? [];
      if (ids.length === 0) {
        return { x: 0, y: 1.55 + g * 2.8, z: 3, rotY: 0 };
      }
      if (ids.length === 1) {
        const pl = layout.persons.get(ids[0]);
        if (!pl) return { x: 0, y: 1.55 + g * 2.8, z: 3, rotY: 0 };
        const overX = normX - 0.5;
        return {
          x: pl.position[0] + overX * 1.4,
          y: pl.position[1],
          z: pl.position[2],
          rotY: pl.rotationY + overX * 0.18,
        };
      }

      const clamped = THREE.MathUtils.clamp(normX, 0, 1);
      const over = normX - clamped;
      const f = clamped * (ids.length - 1);
      const i0 = Math.floor(f);
      const i1 = Math.min(ids.length - 1, i0 + 1);
      const t = f - i0;

      const p0 = layout.persons.get(ids[i0]);
      const p1 = layout.persons.get(ids[i1]);
      if (!p0 || !p1) return { x: 0, y: 2, z: 4, rotY: 0 };

      if (mode === 'tree') {
        const r0 = Math.hypot(p0.position[0], p0.position[2]);
        const r1 = Math.hypot(p1.position[0], p1.position[2]);
        const th0 = Math.atan2(p0.position[0], p0.position[2]);
        const th1 = Math.atan2(p1.position[0], p1.position[2]);
        const theta = THREE.MathUtils.lerp(th0, th1, t) + over * 0.35;
        const r = THREE.MathUtils.lerp(r0, r1, t);
        const y = THREE.MathUtils.lerp(p0.position[1], p1.position[1], t);
        const rotY =
          THREE.MathUtils.lerp(p0.rotationY, p1.rotationY, t) + over * 0.25;
        return {
          x: Math.sin(theta) * r,
          y,
          z: Math.cos(theta) * r,
          rotY,
        };
      }

      return {
        x: THREE.MathUtils.lerp(p0.position[0], p1.position[0], t) + over * 2.2,
        y: THREE.MathUtils.lerp(p0.position[1], p1.position[1], t),
        z: THREE.MathUtils.lerp(p0.position[2], p1.position[2], t),
        rotY: THREE.MathUtils.lerp(p0.rotationY, p1.rotationY, t),
      };
    };

    return (genFloat: number, normXFloat: number) => {
      const maxG = layout.maxGeneration;
      const clampedG = THREE.MathUtils.clamp(genFloat, 0, maxG);
      const overG = genFloat - clampedG;
      const g0 = Math.floor(clampedG);
      const g1 = Math.min(maxG, g0 + 1);
      const tg = clampedG - g0;

      const s0 = sampleSingleGen(g0, normXFloat);
      const s1 = sampleSingleGen(g1, normXFloat);

      return {
        x: THREE.MathUtils.lerp(s0.x, s1.x, tg),
        y:
          THREE.MathUtils.lerp(s0.y, s1.y, tg) +
          overG * (mode === 'tree' ? 1.35 : -0.95),
        z: THREE.MathUtils.lerp(s0.z, s1.z, tg),
        rotY: THREE.MathUtils.lerp(s0.rotY, s1.rotY, tg),
      };
    };
  }, [layout, mode]);

  // Sync OrbitControls target when switching modes
  useEffect(() => {
    if (controlMode === 'orbit' && controlsRef.current) {
      controlsRef.current.target.copy(lookTargetRef.current);
      controlsRef.current.update();
    } else if (controlMode === 'magnetic') {
      // Snap cleanly onto current rail focus
      const rail = railRef.current;
      if (!rail.overview) {
        const snap = resolveNearestRailPerson(rail.gen, rail.normX);
        if (snap.personId) {
          rail.snappedPersonId = snap.personId;
          onMagnetSnap(snap.personId);
        }
      }
    }
  }, [controlMode, onMagnetSnap, resolveNearestRailPerson]);

  // Pointer drag, wheel & keyboard magnetic navigation
  useEffect(() => {
    if (controlMode !== 'magnetic') return;
    const dom = gl.domElement;
    const prevTouchAction = dom.style.touchAction;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const rail = railRef.current;
      rail.pointerDown = true;
      rail.dragging = false;
      rail.pointerId = e.pointerId;
      rail.startX = e.clientX;
      rail.startY = e.clientY;
      rail.lastX = e.clientX;
      rail.lastY = e.clientY;
      rail.movedPx = 0;
      rail.velX = 0;
      rail.velGen = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rail = railRef.current;
      if (!rail.pointerDown || e.pointerId !== rail.pointerId) return;

      const dx = e.clientX - rail.lastX;
      const dy = e.clientY - rail.lastY;
      rail.lastX = e.clientX;
      rail.lastY = e.clientY;
      rail.movedPx += Math.hypot(dx, dy);

      if (!rail.dragging && rail.movedPx >= 5) {
        rail.dragging = true;
        dom.style.cursor = 'grabbing';
        flightRef.current.active = false;
        if (tourActive) onCancelTour();
        onFirstGesture?.();

        if (rail.overview) {
          rail.overview = false;
          rail.zoom = 1.16;
          const snap = resolveNearestRailPerson(rail.gen, rail.normX);
          rail.snappedPersonId = snap.personId;
          onMagnetSnap(snap.personId);
          tactileSfx.playMagneticSnap(1);
        }
      }

      if (!rail.dragging) return;

      const curGen = THREE.MathUtils.clamp(
        Math.round(rail.gen),
        0,
        layout.maxGeneration
      );
      const count = Math.max(
        1,
        (layout.generationOrder.get(curGen) ?? []).length
      );

      // ~160px horizontal drag = 1 neighbor block slot regardless of generation size
      const deltaNormX =
        count <= 1 ? -dx / 380 : -dx / (160 * (count - 1));
      const dirY = mode === 'tree' ? 1 : -1;
      // ~180px vertical drag = 1 generation tier
      const deltaGen = (dy * dirY) / 180;

      rail.normX = THREE.MathUtils.clamp(rail.normX + deltaNormX, -0.1, 1.1);
      rail.gen = THREE.MathUtils.clamp(
        rail.gen + deltaGen,
        -0.18,
        layout.maxGeneration + 0.18
      );

      // Track flick momentum
      rail.velX = THREE.MathUtils.lerp(rail.velX, deltaNormX * 42, 0.45);
      rail.velGen = THREE.MathUtils.lerp(rail.velGen, deltaGen * 38, 0.45);

      const nearest = resolveNearestRailPerson(rail.gen, rail.normX);
      if (nearest.personId && nearest.personId !== rail.snappedPersonId) {
        rail.snappedPersonId = nearest.personId;
        onMagnetSnap(nearest.personId);
        tactileSfx.playMagneticSnap(0.92 + nearest.targetGen * 0.08);
      }
    };

    const endPointer = (e: PointerEvent) => {
      const rail = railRef.current;
      if (!rail.pointerDown || e.pointerId !== rail.pointerId) return;
      if (rail.dragging) {
        justDraggedAtRef.current = performance.now();
      }
      rail.pointerDown = false;
      rail.dragging = false;
      rail.pointerId = -1;
      dom.style.cursor = 'grab';
    };

    const onCaptureClick = (e: MouseEvent) => {
      if (performance.now() - justDraggedAtRef.current < 90) {
        e.stopPropagation();
        e.preventDefault();
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rail = railRef.current;
      flightRef.current.active = false;
      if (tourActive) onCancelTour();
      onFirstGesture?.();

      if (rail.overview) {
        if (e.deltaY < -4) {
          rail.overview = false;
          rail.zoom = 1.38;
          const nearest = resolveNearestRailPerson(rail.gen, rail.normX);
          rail.snappedPersonId = nearest.personId;
          onMagnetSnap(nearest.personId);
          tactileSfx.playMagneticSnap(1.05);
        }
        return;
      }

      rail.zoom = THREE.MathUtils.clamp(
        rail.zoom + e.deltaY * 0.0011,
        0.74,
        2.22
      );
      if (rail.zoom > 2.02) {
        rail.overview = true;
        rail.snappedPersonId = null;
        onMagnetSnap(null);
        tactileSfx.playMagneticSnap(0.76);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (
        ![
          'arrowleft',
          'arrowright',
          'arrowup',
          'arrowdown',
          'a',
          'd',
          'w',
          's',
        ].includes(key)
      ) {
        return;
      }

      const rail = railRef.current;
      flightRef.current.active = false;
      if (tourActive) onCancelTour();
      onFirstGesture?.();
      rail.overview = false;
      rail.velX = 0;
      rail.velGen = 0;

      const curGen = THREE.MathUtils.clamp(
        Math.round(rail.gen),
        0,
        layout.maxGeneration
      );
      const ids = layout.generationOrder.get(curGen) ?? [];

      if (key === 'arrowright' || key === 'd') {
        if (ids.length > 1) {
          const idx = THREE.MathUtils.clamp(
            Math.round(rail.normX * (ids.length - 1)) + 1,
            0,
            ids.length - 1
          );
          rail.normX = idx / (ids.length - 1);
        }
      } else if (key === 'arrowleft' || key === 'a') {
        if (ids.length > 1) {
          const idx = THREE.MathUtils.clamp(
            Math.round(rail.normX * (ids.length - 1)) - 1,
            0,
            ids.length - 1
          );
          rail.normX = idx / (ids.length - 1);
        }
      } else if (key === 'arrowup' || key === 'w') {
        rail.gen = Math.min(layout.maxGeneration, curGen + 1);
      } else if (key === 'arrowdown' || key === 's') {
        rail.gen = Math.max(0, curGen - 1);
      }

      const snap = resolveNearestRailPerson(rail.gen, rail.normX);
      if (snap.personId && snap.personId !== rail.snappedPersonId) {
        rail.snappedPersonId = snap.personId;
        onMagnetSnap(snap.personId);
        tactileSfx.playMagneticSnap(0.92 + snap.targetGen * 0.08);
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
    dom.addEventListener('click', onCaptureClick, true);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      dom.style.touchAction = prevTouchAction;
      dom.style.cursor = 'auto';
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endPointer);
      window.removeEventListener('pointercancel', endPointer);
      dom.removeEventListener('click', onCaptureClick, true);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    controlMode,
    gl,
    layout,
    mode,
    tourActive,
    onCancelTour,
    onMagnetSnap,
    onFirstGesture,
    resolveNearestRailPerson,
  ]);

  // Trigger Bezier swoop flight & sync magnetic rail whenever flightCommand updates
  useEffect(() => {
    if (!flightCommand) return;

    const rail = railRef.current;
    const startCam = camera.position.clone();
    const startTarget =
      controlMode === 'orbit' && controlsRef.current
        ? controlsRef.current.target.clone()
        : lookTargetRef.current.clone();
    const endTarget = new THREE.Vector3();
    const endCam = new THREE.Vector3();

    if (flightCommand.kind === 'generation') {
      const g = THREE.MathUtils.clamp(
        flightCommand.generation,
        0,
        layout.maxGeneration
      );
      rail.overview = false;
      rail.gen = g;
      rail.velGen = 0;
      rail.velX = 0;
      rail.zoom = Math.min(rail.zoom, 1.18);
      const snap = resolveNearestRailPerson(g, rail.normX);
      rail.normX = snap.targetNormX;
      if (snap.personId !== rail.snappedPersonId) {
        rail.snappedPersonId = snap.personId;
        onMagnetSnap(snap.personId);
      }
      tactileSfx.playMagneticSnap(0.92 + g * 0.08);
      flightRef.current.active = false;
      return;
    }

    if (flightCommand.kind === 'person') {
      const [px, py, pz] = flightCommand.position;
      // Sync rail coordinates to this person
      if (flightCommand.personId) {
        const pLayout = layout.persons.get(flightCommand.personId);
        if (pLayout) {
          const genIds = layout.generationOrder.get(pLayout.generation) ?? [];
          const idx = genIds.indexOf(flightCommand.personId);
          rail.overview = false;
          rail.gen = pLayout.generation;
          rail.normX =
            genIds.length <= 1 ? 0.5 : Math.max(0, idx) / (genIds.length - 1);
          rail.velGen = 0;
          rail.velX = 0;
          rail.zoom = 0.98;
          rail.snappedPersonId = flightCommand.personId;
          onMagnetSnap(flightCommand.personId);
        }
      }

      const isDesktop =
        typeof window !== 'undefined' && window.innerWidth >= 768;
      const rightOffset = isDesktop && personPanelOpen ? 1.15 : 0;
      const angle = flightCommand.rotationY + 0.18;
      const rightX = Math.cos(angle);
      const rightZ = -Math.sin(angle);

      endTarget.set(
        px + rightX * rightOffset,
        py + 0.05,
        pz + rightZ * rightOffset
      );

      const dist = isDesktop ? 5.6 : 5.3;
      endCam.set(
        endTarget.x + Math.sin(angle) * dist,
        Math.max(1.75, py + 0.95),
        endTarget.z + Math.cos(angle) * dist
      );
    } else if (flightCommand.kind === 'path' && flightCommand.points.length > 0) {
      rail.overview = true;
      rail.snappedPersonId = null;
      onMagnetSnap(null);

      const box = new THREE.Box3();
      for (const pt of flightCommand.points) {
        box.expandByPoint(new THREE.Vector3(pt[0], pt[1], pt[2]));
      }
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const span = Math.max(8, size.length() * 1.15);
      endTarget.copy(center);
      endCam.set(
        center.x + span * 0.35,
        center.y + span * 0.42 + 2.0,
        center.z + span * 0.95
      );
    } else {
      rail.overview = true;
      rail.snappedPersonId = null;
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
    midCam.y += Math.min(4.0, Math.max(0.85, travelDist * 0.18));

    flightRef.current = {
      active: true,
      t: 0,
      duration: Math.min(1.5, Math.max(0.82, travelDist * 0.06)),
      startCam,
      midCam,
      endCam,
      startTarget,
      endTarget,
    };
  }, [
    flightCommand,
    camera,
    controlMode,
    layout,
    mode,
    personPanelOpen,
    onMagnetSnap,
    resolveNearestRailPerson,
  ]);

  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpGoalCam = useMemo(() => new THREE.Vector3(), []);
  const tmpGoalTarget = useMemo(() => new THREE.Vector3(), []);
  const tmpUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);

    // 1. Active curved Bezier swoop flight (works in both magnetic & orbit modes)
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
      lookTargetRef.current.lerpVectors(f.startTarget, f.endTarget, s);

      const bankEnvelope = Math.sin(Math.PI * f.t);
      const roll =
        THREE.MathUtils.clamp(-lateralDelta * 0.35, -0.042, 0.042) *
        bankEnvelope;
      camera.up.set(Math.sin(roll), Math.cos(roll), 0).normalize();

      if (controlMode === 'orbit' && controlsRef.current) {
        controlsRef.current.target.copy(lookTargetRef.current);
        controlsRef.current.update();
      } else {
        camera.lookAt(lookTargetRef.current);
      }

      if (f.t >= 1) {
        f.active = false;
        camera.up.copy(tmpUp);
      }
      return;
    }

    // 2. Free 360° Orbit mode
    if (controlMode === 'orbit') {
      const controls = controlsRef.current;
      if (!controls) return;
      if (Math.abs(camera.up.x) > 0.001) {
        camera.up.lerp(tmpUp, 1 - Math.exp(-delta * 8)).normalize();
      }
      if (tourActive) {
        const angle = delta * 0.16;
        const offset = camera.position.clone().sub(controls.target);
        offset.applyAxisAngle(tmpUp, angle);
        camera.position.copy(controls.target).add(offset);
      }
      lookTargetRef.current.copy(controls.target);
      controls.update();
      return;
    }

    // 3. Magnetic Drag-with-Detents Physics Mode
    const rail = railRef.current;

    if (tourActive) {
      const angle = delta * 0.15;
      const offset = camera.position.clone().sub(lookTargetRef.current);
      offset.applyAxisAngle(tmpUp, angle);
      camera.position.copy(lookTargetRef.current).add(offset);
      camera.lookAt(lookTargetRef.current);
      return;
    }

    if (rail.overview) {
      const pose = computeOverviewPose(
        layout.boundsRadius,
        layout.maxGeneration,
        mode
      );
      const follow = 1 - Math.exp(-delta * 6.5);
      camera.position.lerp(pose.cam, follow);
      lookTargetRef.current.lerp(pose.target, follow);
      camera.up.lerp(tmpUp, follow).normalize();
      camera.lookAt(lookTargetRef.current);
      return;
    }

    // Coast inertia & apply magnetic spring pull toward nearest person block
    if (!rail.dragging) {
      rail.normX += rail.velX * delta;
      rail.gen += rail.velGen * delta;

      const friction = Math.exp(-7.8 * delta);
      rail.velX *= friction;
      rail.velGen *= friction;

      const nearest = resolveNearestRailPerson(rail.gen, rail.normX);
      if (nearest.personId && nearest.personId !== rail.snappedPersonId) {
        rail.snappedPersonId = nearest.personId;
        onMagnetSnap(nearest.personId);
        tactileSfx.playMagneticSnap(0.92 + nearest.targetGen * 0.08);
      }

      const speed = Math.hypot(rail.velX, rail.velGen);
      const magnetStiffness = 14.5 / (1 + speed * 3.8);
      const pull = 1 - Math.exp(-magnetStiffness * delta);

      rail.gen = THREE.MathUtils.lerp(rail.gen, nearest.targetGen, pull);
      rail.normX = THREE.MathUtils.lerp(rail.normX, nearest.targetNormX, pull);
    }

    const sampled = sampleRailSurface(rail.gen, rail.normX);
    const isDesktop =
      typeof window !== 'undefined' && window.innerWidth >= 768;
    const rightOffset = isDesktop && personPanelOpen ? 1.15 : 0;
    const camAngle = sampled.rotY + 0.18;
    const rightX = Math.cos(camAngle);
    const rightZ = -Math.sin(camAngle);

    tmpGoalTarget.set(
      sampled.x + rightX * rightOffset,
      sampled.y + 0.05,
      sampled.z + rightZ * rightOffset
    );

    const dist = (isDesktop ? 5.65 : 5.35) * rail.zoom;
    tmpGoalCam.set(
      tmpGoalTarget.x + Math.sin(camAngle) * dist,
      Math.max(1.55, sampled.y + 0.92 * rail.zoom),
      tmpGoalTarget.z + Math.cos(camAngle) * dist
    );

    const prevX = camera.position.x;
    const followSpeed = rail.dragging ? 16 : 10.5;
    const alpha = 1 - Math.exp(-followSpeed * delta);

    camera.position.lerp(tmpGoalCam, alpha);
    lookTargetRef.current.lerp(tmpGoalTarget, alpha);

    // Subtle gimbal banking roll during lateral drag / magnetic snap
    const lateralVel = (camera.position.x - prevX) / Math.max(0.008, delta);
    const goalRoll = THREE.MathUtils.clamp(-lateralVel * 0.0045, -0.038, 0.038);
    tmpVec.set(Math.sin(goalRoll), Math.cos(goalRoll), 0).normalize();
    camera.up.lerp(tmpVec, 1 - Math.exp(-10 * delta)).normalize();

    camera.lookAt(lookTargetRef.current);
  });

  if (controlMode !== 'orbit') {
    return null;
  }

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 5.4, 0]}
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.72}
      zoomSpeed={0.9}
      panSpeed={0.85}
      minDistance={2.8}
      maxDistance={48}
      maxPolarAngle={Math.PI * 0.485}
      onStart={() => {
        flightRef.current.active = false;
        if (tourActive) onCancelTour();
        onFirstGesture?.();
      }}
    />
  );
}
