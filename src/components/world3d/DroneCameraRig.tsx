'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { Vec3 } from '@/lib/graph/layout3d';

export type DroneFlightCommand =
  | {
      id: number;
      kind: 'person';
      position: Vec3;
      rotationY: number;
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
  flightCommand: DroneFlightCommand | null;
  tourActive: boolean;
  onCancelTour: () => void;
}

export function DroneCameraRig({
  flightCommand,
  tourActive,
  onCancelTour,
}: DroneCameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  const keysRef = useRef<Set<string>>(new Set());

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
    duration: 1.25,
    startCam: new THREE.Vector3(),
    midCam: new THREE.Vector3(),
    endCam: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
  });

  // Track WASD / Arrow / QE free-flight keys safely
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      keysRef.current.add(e.key.toLowerCase());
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
  }, []);

  // Trigger Bezier swoop flight whenever flightCommand updates
  useEffect(() => {
    if (!flightCommand || !controlsRef.current) return;

    const startCam = camera.position.clone();
    const startTarget = controlsRef.current.target.clone();
    const endTarget = new THREE.Vector3();
    const endCam = new THREE.Vector3();

    if (flightCommand.kind === 'person') {
      const [px, py, pz] = flightCommand.position;
      // Offset target slightly along block's right vector on desktop so the 3D block
      // frames cleanly beside the right-hand PersonSpatialSheet without being occluded.
      const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
      const rightOffset = isDesktop ? 1.15 : 0;
      const angle = flightCommand.rotationY + 0.22;
      const rightX = Math.cos(angle);
      const rightZ = -Math.sin(angle);

      endTarget.set(px + rightX * rightOffset, py + 0.05, pz + rightZ * rightOffset);

      const dist = isDesktop ? 5.8 : 5.4;
      endCam.set(
        endTarget.x + Math.sin(angle) * dist,
        Math.max(1.8, py + 1.05),
        endTarget.z + Math.cos(angle) * dist
      );
    } else if (flightCommand.kind === 'path' && flightCommand.points.length > 0) {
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
      endCam.set(center.x + span * 0.35, center.y + span * 0.42 + 2.0, center.z + span * 0.95);
    } else {
      const r =
        flightCommand.kind === 'overview' ? flightCommand.boundsRadius : 11;
      const maxGen =
        flightCommand.kind === 'overview' ? flightCommand.maxGeneration : 3;
      const midY =
        flightCommand.kind === 'overview' && flightCommand.mode === 'terrace'
          ? maxGen * 0.95 + 1.35
          : maxGen * 1.55 + 1.4;
      endTarget.set(0, midY, 0);
      endCam.set(r * 0.34, midY + r * 0.36 + 2.0, r * 1.62 + 5.8);
    }

    const midCam = startCam.clone().lerp(endCam, 0.5);
    const travelDist = startCam.distanceTo(endCam);
    midCam.y += Math.min(4.2, Math.max(0.9, travelDist * 0.18));

    flightRef.current = {
      active: true,
      t: 0,
      duration: Math.min(1.65, Math.max(0.9, travelDist * 0.065)),
      startCam,
      midCam,
      endCam,
      startTarget,
      endTarget,
    };
  }, [flightCommand, camera]);

  const tmpVec = useMemo(() => new THREE.Vector3(), []);
  const tmpForward = useMemo(() => new THREE.Vector3(), []);
  const tmpRight = useMemo(() => new THREE.Vector3(), []);
  const tmpUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  useFrame((_state, rawDelta) => {
    const delta = Math.min(0.05, rawDelta);
    const controls = controlsRef.current;
    if (!controls) return;

    // 1. Active curved drone flight
    if (flightRef.current.active) {
      const f = flightRef.current;
      f.t = Math.min(1, f.t + delta / f.duration);
      // Smooth cubic ease-in-out
      const s = f.t < 0.5 ? 4 * f.t * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 3) / 2;
      const inv = 1 - s;

      // Quadratic Bezier curve for camera position
      tmpVec
        .set(0, 0, 0)
        .addScaledVector(f.startCam, inv * inv)
        .addScaledVector(f.midCam, 2 * inv * s)
        .addScaledVector(f.endCam, s * s);

      const lateralDelta = tmpVec.x - camera.position.x;
      camera.position.copy(tmpVec);
      controls.target.lerpVectors(f.startTarget, f.endTarget, s);

      // Gentle drone banking roll during lateral glide, settling cleanly to upright
      const bankEnvelope = Math.sin(Math.PI * f.t);
      const roll = THREE.MathUtils.clamp(-lateralDelta * 0.35, -0.04, 0.04) * bankEnvelope;
      camera.up.set(Math.sin(roll), Math.cos(roll), 0).normalize();

      if (f.t >= 1) {
        f.active = false;
        camera.up.copy(tmpUp);
      }
      controls.update();
      return;
    }

    // Ensure upright camera when idle
    if (Math.abs(camera.up.x) > 0.001) {
      camera.up.lerp(tmpUp, 1 - Math.exp(-delta * 8)).normalize();
    }

    // 2. Guided cinema gentle orbit when tour is hovering at a stop
    if (tourActive) {
      const angle = delta * 0.16;
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(tmpUp, angle);
      camera.position.copy(controls.target).add(offset);
      controls.update();
      return;
    }

    // 3. Free keyboard drone flight (WASD / Arrows / Q & E)
    const keys = keysRef.current;
    if (keys.size > 0) {
      camera.getWorldDirection(tmpForward);
      tmpForward.y = 0;
      if (tmpForward.lengthSq() > 0.0001) tmpForward.normalize();
      tmpRight.crossVectors(tmpForward, tmpUp).normalize();

      const speed = 11 * delta;
      const move = new THREE.Vector3();
      if (keys.has('w') || keys.has('arrowup')) move.addScaledVector(tmpForward, speed);
      if (keys.has('s') || keys.has('arrowdown')) move.addScaledVector(tmpForward, -speed);
      if (keys.has('d') || keys.has('arrowright')) move.addScaledVector(tmpRight, speed);
      if (keys.has('a') || keys.has('arrowleft')) move.addScaledVector(tmpRight, -speed);
      if (keys.has('e')) move.y += speed * 0.7;
      if (keys.has('q')) move.y -= speed * 0.7;

      if (move.lengthSq() > 0) {
        camera.position.add(move);
        controls.target.add(move);
        if (controls.target.y < 0.6) controls.target.y = 0.6;
        if (camera.position.y < 1.2) camera.position.y = 1.2;
      }
    }

    controls.update();
  });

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
      }}
    />
  );
}
