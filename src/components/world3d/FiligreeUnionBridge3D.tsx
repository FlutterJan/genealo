'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { UnionBridge3DLayout } from '@/lib/graph/layout3d';
import type { Union } from '@/types/domain';

interface FiligreeUnionBridge3DProps {
  union: Union;
  treeLayout?: UnionBridge3DLayout;
  terraceLayout?: UnionBridge3DLayout;
  morphRef: React.MutableRefObject<number>;
  timelineProgress?: number;
  highlighted: boolean;
  dimmed: boolean;
  isDarkMood: boolean;
  onClick: () => void;
}

/**
 * Low-set, symmetrical brushed-brass union clasp built as 1 single merged mesh
 * per union (zero floating rods or broken torus fragments!).
 * - Marriage/partnership: slender low U-arch clasp with a solid central signet disc.
 * - Divorced: two clean symmetrical low-set half-brackets with a neat central gap.
 */
export function FiligreeUnionBridge3D({
  union,
  treeLayout,
  terraceLayout,
  morphRef,
  timelineProgress = 1,
  highlighted,
  dimmed,
  isDarkMood,
  onClick,
}: FiligreeUnionBridge3DProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const primary = treeLayout ?? terraceLayout;
  const secondary = terraceLayout ?? treeLayout;

  const span = primary?.width ?? 0.72;
  const isDivorced = union.type === 'divorced';

  const geometry = useMemo(() => {
    const half = Math.max(0.24, span * 0.5);
    const parts: THREE.BufferGeometry[] = [];

    const toSafe = (g: THREE.BufferGeometry) => {
      const ng = g.index ? g.toNonIndexed() : g.clone();
      if (!ng.attributes.normal) ng.computeVertexNormals();
      ng.deleteAttribute('uv');
      return ng;
    };

    if (isDivorced) {
      // Two neat symmetrical low-set satin-bronze brackets with a 0.14 center gap
      const gap = 0.07;
      const leftCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-half, 0.04, 0),
        new THREE.Vector3((-half - gap) * 0.5, -0.02, -0.02),
        new THREE.Vector3(-gap, 0.0, 0),
      ]);
      const rightCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(gap, 0.0, 0),
        new THREE.Vector3((half + gap) * 0.5, -0.02, -0.02),
        new THREE.Vector3(half, 0.04, 0),
      ]);
      parts.push(toSafe(new THREE.TubeGeometry(leftCurve, 10, 0.015, 6, false)));
      parts.push(toSafe(new THREE.TubeGeometry(rightCurve, 10, 0.015, 6, false)));
    } else {
      // Symmetrical low-set U-arch clasp spanning between inner lower edges of partner cards
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-half, 0.05, 0),
        new THREE.Vector3(-half * 0.5, -0.03, -0.02),
        new THREE.Vector3(0, -0.04, -0.02),
        new THREE.Vector3(half * 0.5, -0.03, -0.02),
        new THREE.Vector3(half, 0.05, 0),
      ]);
      parts.push(toSafe(new THREE.TubeGeometry(curve, 16, 0.017, 7, false)));

      // Small solid brushed-brass signet disc at center
      const disc = new THREE.CylinderGeometry(0.062, 0.062, 0.024, 16);
      disc.rotateX(Math.PI / 2);
      disc.translate(0, -0.032, -0.015);
      parts.push(toSafe(disc));
    }

    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    return merged ?? new THREE.BoxGeometry(0.1, 0.02, 0.02);
  }, [span, isDivorced]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_state, rawDelta) => {
    const m = meshRef.current;
    if (!m || !primary || !secondary) return;
    const t = Math.max(0, Math.min(1, morphRef.current));
    const lerpT = 1 - Math.exp(-Math.min(0.05, rawDelta) * 10);

    const tx = THREE.MathUtils.lerp(primary.position[0], secondary.position[0], t);
    const ty = THREE.MathUtils.lerp(primary.position[1], secondary.position[1], t);
    const tz = THREE.MathUtils.lerp(primary.position[2], secondary.position[2], t);
    const ry = THREE.MathUtils.lerp(primary.rotationY, secondary.rotationY, t);

    m.position.x = THREE.MathUtils.lerp(m.position.x, tx, lerpT);
    m.position.y = THREE.MathUtils.lerp(m.position.y, ty, lerpT);
    m.position.z = THREE.MathUtils.lerp(m.position.z, tz, lerpT);
    m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, ry, lerpT);

    m.visible = timelineProgress > 0.01;
    m.scale.setScalar(Math.max(0.0001, timelineProgress));
  });

  if (!primary) return null;

  const brassColor = highlighted
    ? '#E5C17B'
    : isDivorced
      ? '#8D7E69'
      : isDarkMood
        ? '#C9A462'
        : '#B58D46';

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={primary.position}
      rotation={[0, primary.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <meshStandardMaterial
        color={brassColor}
        emissive={highlighted ? '#D4A54C' : '#000000'}
        emissiveIntensity={highlighted ? 0.85 : 0}
        metalness={0.9}
        roughness={isDivorced ? 0.36 : 0.24}
        transparent={dimmed}
        opacity={dimmed ? 0.24 : 1}
      />
    </mesh>
  );
}
