'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export interface PerfSnapshot {
  fps: number;
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/**
 * Lightweight WebGL telemetry probe active ONLY when `?perf=1` is present in URL.
 * Resets `gl.info` at frame start (`-100`) and reads true total frame stats (`100`).
 * Never triggers React re-renders inside `useFrame`!
 */
export function PerfDiagnosticsProbe({
  enabled,
  onSample,
}: {
  enabled: boolean;
  onSample: (snap: PerfSnapshot) => void;
}) {
  const { gl } = useThree();
  const accFramesRef = useRef(0);
  const accTimeRef = useRef(0);
  const lastSampleRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
    };
  }, [enabled, gl]);

  useFrame(() => {
    if (!enabled) return;
    gl.info.reset();
  }, -100);

  useFrame((state, delta) => {
    if (!enabled) return;
    accFramesRef.current += 1;
    accTimeRef.current += Math.min(0.25, delta);

    const now = state.clock.elapsedTime;
    if (now - lastSampleRef.current >= 0.45) {
      const fps = Math.round(
        accFramesRef.current / Math.max(0.001, accTimeRef.current)
      );
      onSample({
        fps,
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      });
      accFramesRef.current = 0;
      accTimeRef.current = 0;
      lastSampleRef.current = now;
    }
  }, 100);

  return null;
}
