'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getProceduralPbrMaps } from '@/lib/textures/pbr-materials';
import type { Vec3 } from '@/lib/graph/layout3d';

const _goalColor = new THREE.Color();

interface TaperedBranchMeshProps {
  treePoints: Vec3[];
  terracePoints?: Vec3[];
  startRadius: number;
  endRadius: number;
  terraceStartRadius?: number;
  terraceEndRadius?: number;
  morphRef: React.MutableRefObject<number>;
  baseColor: string;
  accentColor?: string;
  highlighted?: boolean;
  magnetActive?: boolean;
  dimmed?: boolean;
  visibleScale?: number;
  onClick?: () => void;
}

export function buildFlutedBranchGeometry(
  points: Vec3[],
  startRadius: number,
  endRadius: number,
  tubularSegments = 22,
  radialSegments = 8,
  fluteAmp = 0.045
): THREE.BufferGeometry {
  const vectors = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vectors, false, 'catmullrom', 0.42);
  const frames = curve.computeFrenetFrames(tubularSegments, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const curveTs: number[] = [];
  const indices: number[] = [];

  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const baseR = startRadius + (endRadius - startRadius) * Math.pow(t, 0.82);

    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const v = u * Math.PI * 2;
      const barkFlute = 1 + Math.sin(v * 5 + t * 7.5) * fluteAmp;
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
      uvs.push(u, t * 2.0);
      curveTs.push(t);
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
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aCurveT', new THREE.Float32BufferAttribute(curveTs, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Interactive parent→child branch / brass terrace conduit (1 single draw call per edge!).
 * Brass socket collar is folded into `heirloom-monolith.glb` to eliminate 13 draw calls.
 * Zero GC allocations inside `useFrame`.
 */
export function TaperedBranchMesh({
  treePoints,
  terracePoints,
  startRadius,
  endRadius,
  terraceStartRadius,
  terraceEndRadius,
  morphRef,
  baseColor,
  accentColor = '#E5C17B',
  highlighted = false,
  magnetActive = false,
  dimmed = false,
  visibleScale = 1,
  onClick,
}: TaperedBranchMeshProps) {
  const [hovered, setHovered] = useState(false);
  const lastBuiltMorphRef = useRef<number>(-1);
  const meshRef = useRef<THREE.Mesh>(null);

  const energyUniformsRef = useRef({
    uTime: { value: 0 },
    uFlowStrength: { value: 0 },
    uFlowColor: { value: new THREE.Color('#E5C17B') },
  });

  useEffect(() => {
    if (!hovered || typeof document === 'undefined') return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const barkMaps = useMemo(() => getProceduralPbrMaps('bark'), []);
  const active = highlighted || magnetActive || hovered;

  const treeGeom = useMemo(
    () => buildFlutedBranchGeometry(treePoints, startRadius, endRadius, 20, 8, 0.045),
    [treePoints, startRadius, endRadius]
  );
  const terraceGeom = useMemo(
    () =>
      terracePoints
        ? buildFlutedBranchGeometry(
            terracePoints,
            terraceStartRadius ?? startRadius * 0.4,
            terraceEndRadius ?? endRadius * 0.45,
            18,
            7,
            0.0
          )
        : treeGeom,
    [terracePoints, terraceStartRadius, terraceEndRadius, startRadius, endRadius, treeGeom]
  );

  useEffect(() => {
    return () => {
      treeGeom.dispose();
      if (terraceGeom !== treeGeom) terraceGeom.dispose();
    };
  }, [treeGeom, terraceGeom]);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: baseColor,
      map: barkMaps.map,
      normalMap: barkMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: barkMaps.roughnessMap,
      roughness: 0.84,
      metalness: 0.04,
      transparent: true,
      opacity: 1,
    });

    mat.customProgramCacheKey = () => 'genealo-branch-energy-v5.2';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = energyUniformsRef.current.uTime;
      shader.uniforms.uFlowStrength = energyUniformsRef.current.uFlowStrength;
      shader.uniforms.uFlowColor = energyUniformsRef.current.uFlowColor;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute float aCurveT;
           varying float vCurveT;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vCurveT = aCurveT;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uTime;
           uniform float uFlowStrength;
           uniform vec3 uFlowColor;
           varying float vCurveT;`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           if (uFlowStrength > 0.01) {
             float wave = sin((vCurveT * 2.5 - uTime * 2.0) * 3.14159265);
             float pulse = smoothstep(0.25, 1.0, wave);
             totalEmissiveRadiance += uFlowColor * (0.25 + pulse * 1.15) * uFlowStrength;
           }`
        );
    };

    return mat;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [barkMaps]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_state, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    energyUniformsRef.current.uTime.value += dt;

    const m = morphRef.current;
    const isTerrace = m > 0.5;
    if (meshRef.current && Math.abs(m - lastBuiltMorphRef.current) > 0.05) {
      lastBuiltMorphRef.current = m;
      const desiredGeom = isTerrace ? terraceGeom : treeGeom;
      if (meshRef.current.geometry !== desiredGeom) {
        meshRef.current.geometry = desiredGeom;
      }
      // Fade cleanly near midpoint of morph swap so geometry switch is silky
      const midFade = Math.abs(m - 0.5) * 2;
      meshRef.current.scale.setScalar(0.88 + midFade * 0.12);
    }

    const targetFlow = highlighted ? 1.1 : hovered ? 0.85 : magnetActive ? 0.55 : 0;
    energyUniformsRef.current.uFlowStrength.value = THREE.MathUtils.lerp(
      energyUniformsRef.current.uFlowStrength.value,
      targetFlow,
      1 - Math.exp(-dt * 7.5)
    );

    _goalColor.set(active ? accentColor : isTerrace ? '#C2A05E' : baseColor);
    material.color.lerp(_goalColor, 1 - Math.exp(-dt * 8));
    material.opacity = THREE.MathUtils.lerp(
      material.opacity,
      (dimmed ? 0.22 : 1.0) * visibleScale,
      1 - Math.exp(-dt * 9)
    );
    material.roughness = active ? 0.34 : isTerrace ? 0.28 : 0.85;
    material.metalness = active ? 0.72 : isTerrace ? 0.88 : 0.06;
    material.toneMapped = !active;
  });

  if (visibleScale <= 0.01) return null;

  return (
    <mesh
      ref={meshRef}
      geometry={treeGeom}
      material={material}
      castShadow={false}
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
    />
  );
}
