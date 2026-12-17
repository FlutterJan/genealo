'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  onClick?: () => void;
}

function buildFlutedBranchGeometry(
  points: Vec3[],
  startRadius: number,
  endRadius: number,
  tubularSegments = 30,
  radialSegments = 14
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
    const baseR = startRadius + (endRadius - startRadius) * Math.pow(t, 0.84);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      // Subtle helical bark ridges matching Blender ancient-trunk.glb
      const barkFlute = 1 + Math.sin(v * 5 + t * 7.5) * 0.065;
      const radius = baseR * barkFlute;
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
  geom.computeVertexNormals();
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
  onClick,
}: TaperedBranchMeshProps) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (!hovered || typeof document === 'undefined') return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const active = highlighted || magnetActive || hovered;
  const scaleMult = highlighted ? 1.38 : hovered ? 1.24 : magnetActive ? 1.15 : 1;

  const geometry = useMemo(
    () =>
      buildFlutedBranchGeometry(
        points,
        startRadius * scaleMult,
        endRadius * scaleMult,
        isTrunk ? 36 : 28,
        isTrunk ? 16 : 14
      ),
    [points, startRadius, endRadius, isTrunk, scaleMult]
  );

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame((state) => {
    if (!matRef.current) return;
    if (active) {
      const pulse = 0.38 + Math.sin(state.clock.elapsedTime * 3.4) * 0.18;
      matRef.current.emissiveIntensity =
        highlighted || hovered ? pulse + 0.28 : pulse * 0.65;
    } else {
      matRef.current.emissiveIntensity = 0;
    }
  });

  const resolvedAccent = hovered ? '#D97706' : accentColor;
  const color = active ? resolvedAccent : baseColor;

  return (
    <mesh
      geometry={geometry}
      castShadow
      receiveShadow
      onPointerOver={
        onClick
          ? (e) => {
              e.stopPropagation();
              setHovered(true);
            }
          : undefined
      }
      onPointerOut={
        onClick
          ? (e) => {
              e.stopPropagation();
              setHovered(false);
            }
          : undefined
      }
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      <meshStandardMaterial
        ref={matRef}
        color={color}
        emissive={active ? resolvedAccent : '#000000'}
        emissiveIntensity={0}
        roughness={active ? 0.36 : 0.82}
        metalness={active ? 0.16 : 0.03}
        transparent={dimmed}
        opacity={dimmed ? 0.24 : 1}
      />
    </mesh>
  );
}
