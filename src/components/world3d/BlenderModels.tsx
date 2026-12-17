'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import type { LeafBud3DLayout } from '@/lib/graph/layout3d';

const ISLAND_URL = '/models/sanctuary-island.glb';
const TRUNK_URL = '/models/ancient-trunk.glb';
const MONOLITH_URL = '/models/heirloom-monolith.glb';
const CANOPY_URL = '/models/canopy-cluster.glb';
const RINGS_URL = '/models/union-rings.glb';

/**
 * Deep-clones a loaded GLTF scene with independent materials and shadow flags
 * so each 3D instance can tint PBR slots independently without mutating the shared cache.
 */
export function cloneBlenderSceneWithMaterials(source: THREE.Object3D): {
  root: THREE.Group;
  materialsByName: Map<string, THREE.MeshStandardMaterial[]>;
} {
  const root = source.clone(true) as THREE.Group;
  const materialsByName = new Map<string, THREE.MeshStandardMaterial[]>();

  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const registerMat = (m: THREE.Material): THREE.Material => {
        const cloned = m.clone();
        if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = cloned as THREE.MeshStandardMaterial;
          const list = materialsByName.get(std.name) ?? [];
          list.push(std);
          materialsByName.set(std.name, list);
        }
        return cloned;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(registerMat);
      } else if (mesh.material) {
        mesh.material = registerMat(mesh.material);
      }
    }
  });

  return { root, materialsByName };
}

export function SanctuaryIslandModel({
  radius,
  mood,
}: {
  radius: number;
  mood: SceneMood;
}) {
  const { scene } = useGLTF(ISLAND_URL);
  const theme = MOOD_THEMES[mood];

  const { root, materialsByName } = useMemo(
    () => cloneBlenderSceneWithMaterials(scene),
    [scene]
  );

  useEffect(() => {
    for (const m of materialsByName.get('Mat_TravertineDeck') ?? []) {
      m.color.set(theme.plinthHex);
    }
    for (const m of materialsByName.get('Mat_TravertineRim') ?? []) {
      m.color.set(theme.plinthTopHex);
    }
    for (const m of materialsByName.get('Mat_RockCliff') ?? []) {
      m.color.set(theme.isDark ? '#141E2B' : mood === 'sunset' ? '#6B523E' : '#6A5F50');
    }
    for (const m of materialsByName.get('Mat_MossCushion') ?? []) {
      m.color.set(theme.leafColors[0]);
      m.emissive.set(theme.isDark ? theme.leafColors[1] : '#000000');
      m.emissiveIntensity = theme.isDark ? 0.25 : 0;
    }
    for (const m of materialsByName.get('Mat_LanternGlow') ?? []) {
      m.emissive.set('#F59E0B');
      m.emissiveIntensity = theme.isDark ? 3.2 : mood === 'sunset' ? 1.8 : 0.75;
    }
    for (const m of materialsByName.get('Mat_BrassRing') ?? []) {
      m.emissive.set(theme.isDark ? '#D97706' : '#000000');
      m.emissiveIntensity = theme.isDark ? 0.32 : 0;
    }
  }, [materialsByName, mood, theme]);

  // Base Blender island radius is 12.0
  const scaleXZ = Math.max(0.88, radius / 12.0);

  return (
    <primitive
      object={root}
      position={[0, -0.04, 0]}
      scale={[scaleXZ, Math.min(1.18, scaleXZ * 0.95), scaleXZ]}
    />
  );
}

export function AncientTrunkModel({
  trunkTopY,
  mood,
}: {
  trunkTopY: number;
  mood: SceneMood;
}) {
  const { scene } = useGLTF(TRUNK_URL);
  const theme = MOOD_THEMES[mood];

  const { root, materialsByName } = useMemo(
    () => cloneBlenderSceneWithMaterials(scene),
    [scene]
  );

  useEffect(() => {
    for (const m of materialsByName.get('Mat_BarkWalnut') ?? []) {
      m.color.set(theme.trunkHex);
    }
    for (const m of materialsByName.get('Mat_TrunkMoss') ?? []) {
      m.color.set(theme.leafColors[0]);
      m.emissive.set(theme.isDark ? theme.leafColors[1] : '#000000');
      m.emissiveIntensity = theme.isDark ? 0.22 : 0;
    }
  }, [materialsByName, theme]);

  // Base Blender trunk spans Y = 0..10.05
  const scaleY = Math.max(0.55, trunkTopY / 10.0);
  const scaleXZ = 1.05;

  return (
    <primitive
      object={root}
      position={[0, 0, 0]}
      scale={[scaleXZ, scaleY, scaleXZ]}
    />
  );
}

function CanopyClusterItem({
  leaf,
  index,
  prototype,
}: {
  leaf: LeafBud3DLayout;
  index: number;
  prototype: THREE.Group;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const cloned = useMemo(() => prototype.clone(true), [prototype]);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const sway = Math.sin(t * 1.15 + index * 0.7) * 0.055;
    g.position.set(
      leaf.position[0] + sway * 0.5,
      leaf.position[1] + Math.cos(t * 0.9 + index) * 0.035,
      leaf.position[2]
    );
    g.rotation.set(
      leaf.rotation[0] + sway * 0.7,
      leaf.rotation[1],
      leaf.rotation[2] - sway * 0.5
    );
  });

  const s = leaf.scale * 1.45;
  return (
    <group
      ref={groupRef}
      position={leaf.position}
      rotation={leaf.rotation}
      scale={[s, s, s]}
    >
      <primitive object={cloned} />
    </group>
  );
}

export function CanopyClusters3D({
  leaves,
  mood,
}: {
  leaves: LeafBud3DLayout[];
  mood: SceneMood;
}) {
  const { scene } = useGLTF(CANOPY_URL);
  const theme = MOOD_THEMES[mood];

  const { root, materialsByName } = useMemo(
    () => cloneBlenderSceneWithMaterials(scene),
    [scene]
  );

  useEffect(() => {
    for (const m of materialsByName.get('Mat_LeafDeep') ?? []) {
      m.color.set(theme.leafColors[0]);
      m.emissive.set(theme.isDark ? theme.leafColors[0] : '#000000');
      m.emissiveIntensity = theme.isDark ? 0.2 : 0;
    }
    for (const m of materialsByName.get('Mat_LeafMid') ?? []) {
      m.color.set(theme.leafColors[1]);
      m.emissive.set(theme.isDark ? theme.leafColors[1] : '#000000');
      m.emissiveIntensity = theme.isDark ? 0.26 : 0;
    }
    for (const m of materialsByName.get('Mat_BudGold') ?? []) {
      m.color.set(theme.leafColors[2]);
      m.emissive.set('#F59E0B');
      m.emissiveIntensity = theme.isDark ? 0.85 : 0.18;
    }
  }, [materialsByName, theme]);

  if (leaves.length === 0) return null;

  return (
    <group>
      {leaves.map((leaf, idx) => (
        <CanopyClusterItem
          key={`canopy_glb_${idx}`}
          leaf={leaf}
          index={idx}
          prototype={root}
        />
      ))}
    </group>
  );
}

export function UnionRingsModel({
  highlighted,
  dimmed,
  onClick,
}: {
  highlighted: boolean;
  dimmed: boolean;
  onClick?: () => void;
}) {
  const { scene } = useGLTF(RINGS_URL);
  const { root, materialsByName } = useMemo(
    () => cloneBlenderSceneWithMaterials(scene),
    [scene]
  );

  useEffect(() => {
    for (const m of materialsByName.get('Mat_GoldRing') ?? []) {
      m.color.set(highlighted ? '#FBBF24' : '#D97706');
      m.emissive.set(highlighted ? '#F59E0B' : '#000000');
      m.emissiveIntensity = highlighted ? 0.65 : 0;
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.28 : 1;
    }
    for (const m of materialsByName.get('Mat_ClaspWood') ?? []) {
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.28 : 1;
    }
  }, [materialsByName, highlighted, dimmed]);

  return (
    <group
      scale={highlighted ? 1.18 : 1.04}
      onClick={
        onClick
          ? (e) => {
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      <primitive object={root} />
    </group>
  );
}

export function useHeirloomMonolithClone() {
  const { scene } = useGLTF(MONOLITH_URL);
  return useMemo(() => cloneBlenderSceneWithMaterials(scene), [scene]);
}

useGLTF.preload(ISLAND_URL);
useGLTF.preload(TRUNK_URL);
useGLTF.preload(MONOLITH_URL);
useGLTF.preload(CANOPY_URL);
useGLTF.preload(RINGS_URL);
