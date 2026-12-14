'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Vec3 } from '@/lib/graph/layout3d';

interface TaperedBranchMeshProps {
  points: Vec3[];
  startRadius: number;
  endRadius: number;
  baseColor: string;
  accentColor?: string;
  isTrunk?: boolean;
  highlighted?: boolean;
  magnetActive?: boolean;
  dimmed?: boolean;
}

function buildTaperedTubeGeometry(
  points: Vec3[],
  startRadius: number,
  endRadius: number,
  tubularSegments = 28,
  radialSegments = 10
): THREE.BufferGeometry {
  const vectors = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.45);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = startRadius + (endRadius - startRadius) * Math.pow(t, 0.85);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      normal.x = cos * N.x + sin * B.x;
      normal.y = cos * N.y + sin * B.y;
      normal.z = cos * N.z + sin * B.z;
      normal.normalize();

      vertex.x = p.x + radius * normal.x;
      vertex.y = p.y + radius * normal.y;
      vertex.z = p.z + radius * normal.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(normal.x, normal.y, normal.z);
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geom.setIndex(indices);
  return geom;
}

export function TaperedBranchMesh({
  points,
  startRadius,
  endRadius,
  baseColor,
  accentColor = '#F59E0B',
  isTrunk = false,
  highlighted = false,
  magnetActive = false,
  dimmed = false,
}: TaperedBranchMeshProps) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  const scaleMult = highlighted ? 1.42 : magnetActive ? 1.18 : 1;
  const geometry = useMemo(
    () =>
      buildTaperedTubeGeometry(
        points,
        startRadius * scaleMult,
        endRadius * scaleMult,
        isTrunk ? 38 : 26,
        isTrunk ? 14 : 10
      ),
    [points, startRadius, endRadius, isTrunk, scaleMult]
  );

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame((state) => {
    if (!matRef.current) return;
    if (highlighted || magnetActive) {
      const pulse = 0.35 + Math.sin(state.clock.elapsedTime * 3.2) * 0.18;
      matRef.current.emissiveIntensity = highlighted ? pulse + 0.25 : pulse * 0.65;
    } else {
      matRef.current.emissiveIntensity = 0;
    }
  });

  const color = highlighted || magnetActive ? accentColor : baseColor;

  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        ref={matRef}
        color={color}
        emissive={highlighted || magnetActive ? accentColor : '#000000'}
        emissiveIntensity={0}
        roughness={highlighted || magnetActive ? 0.35 : 0.78}
        metalness={highlighted || magnetActive ? 0.14 : 0.04}
        transparent={dimmed}
        opacity={dimmed ? 0.22 : 1}
      />
    </mesh>
  );
}
