'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useHeirloomMonolithClone } from '@/components/world3d/BlenderModels';
import { createPersonPlaqueTexture } from '@/components/world3d/plaque-texture';
import { getAccentForPerson } from '@/components/world3d/scene-palette';
import type { PersonBlock3DLayout } from '@/lib/graph/layout3d';
import type { Person } from '@/types/domain';

interface PersonBlock3DProps {
  person: Person;
  layout: PersonBlock3DLayout;
  storyCount: number;
  kinshipLabel?: string;
  isEgo: boolean;
  isSelected: boolean;
  isMagnetFocused: boolean;
  isDarkMood: boolean;
  kinshipMode: boolean;
  isOnKinshipPath: boolean;
  onSelectPerson: (personId: string) => void;
  onOpenAddRelative: (personId: string) => void;
}

/**
 * Physical Blender-sculpted Heirloom Monolith (`heirloom-monolith.glb`) with brushed-brass
 * portrait bezel, dynamic stone/emerald/amber pedestal, branch socket, and 1024x640 portrait plaque.
 */
export function PersonBlock3D({
  person,
  layout,
  storyCount,
  kinshipLabel,
  isEgo,
  isSelected,
  isMagnetFocused,
  isDarkMood,
  kinshipMode,
  isOnKinshipPath,
  onSelectPerson,
  onOpenAddRelative,
}: PersonBlock3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const haloRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [plusHovered, setPlusHovered] = useState(false);
  const spawnScaleRef = useRef(0.08);

  const dimmed = kinshipMode && !isOnKinshipPath;
  const highlighted = kinshipMode && isOnKinshipPath;
  const accent = getAccentForPerson(layout.generation, isEgo);

  const { root: monolithRoot, materialsByName } = useHeirloomMonolithClone();

  const plaqueTexture = useMemo(
    () =>
      createPersonPlaqueTexture({
        person,
        generation: layout.generation,
        storyCount,
        kinshipLabel,
        isEgo,
        isSelected,
        isMagnetFocused,
        isHighlighted: highlighted,
        isDarkMood,
      }),
    [
      person,
      layout.generation,
      storyCount,
      kinshipLabel,
      isEgo,
      isSelected,
      isMagnetFocused,
      highlighted,
      isDarkMood,
    ]
  );

  useEffect(() => {
    return () => plaqueTexture.dispose();
  }, [plaqueTexture]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (hovered || plusHovered) {
      document.body.style.cursor = 'pointer';
      return () => {
        document.body.style.cursor = 'auto';
      };
    }
  }, [hovered, plusHovered]);

  const blockBodyColor = isDarkMood
    ? isSelected || isMagnetFocused
      ? '#27364B'
      : hovered
        ? '#212E40'
        : '#1B2534'
    : isSelected || isMagnetFocused || highlighted
      ? '#FBF7EE'
      : hovered
        ? '#F4EDE0'
        : '#EAE1CE';

  const plinthColor =
    isSelected || isMagnetFocused || highlighted || hovered
      ? accent.vivid
      : isEgo
        ? accent.primary
        : isDarkMood
          ? '#263447'
          : '#C9BCA3';

  // Dynamically update PBR slots on the cloned Blender monolith
  useEffect(() => {
    for (const m of materialsByName.get('Mat_MonolithBody') ?? []) {
      m.color.set(blockBodyColor);
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.32 : 1;
    }
    for (const m of materialsByName.get('Mat_Accent') ?? []) {
      m.color.set(plinthColor);
      m.emissive.set(
        isSelected || isMagnetFocused || highlighted ? accent.vivid : '#000000'
      );
      m.emissiveIntensity = isSelected || isMagnetFocused ? 0.36 : 0;
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.32 : 1;
    }
    for (const m of materialsByName.get('Mat_BrassTrim') ?? []) {
      m.color.set(isSelected || isEgo ? '#F59E0B' : '#C9963B');
      m.emissive.set(isSelected || isMagnetFocused ? '#D97706' : '#000000');
      m.emissiveIntensity = isSelected || isMagnetFocused ? 0.28 : 0;
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.32 : 1;
    }
    for (const m of materialsByName.get('Mat_SocketBronze') ?? []) {
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.32 : 1;
    }
  }, [
    materialsByName,
    blockBodyColor,
    plinthColor,
    accent.vivid,
    isSelected,
    isMagnetFocused,
    highlighted,
    isEgo,
    dimmed,
  ]);

  const targetVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = 1 - Math.exp(-delta * 7.5);
    const activeLift = isSelected ? 0.22 : hovered || isMagnetFocused ? 0.14 : 0;
    const breathe =
      Math.sin(state.clock.elapsedTime * 1.45 + layout.position[0] * 0.7) * 0.022;

    targetVec.set(
      layout.position[0],
      layout.position[1] + activeLift + breathe,
      layout.position[2]
    );
    groupRef.current.position.lerp(targetVec, t);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      layout.rotationY,
      t
    );

    const goalScale = isSelected ? 1.055 : hovered || isMagnetFocused ? 1.028 : 1;
    spawnScaleRef.current = THREE.MathUtils.lerp(spawnScaleRef.current, goalScale, t);
    groupRef.current.scale.setScalar(spawnScaleRef.current);

    if (haloRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 3.2) * 0.055;
      haloRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group
      ref={groupRef}
      position={layout.position}
      rotation={[0, layout.rotationY, 0]}
    >
      {/* Sculpted Blender Heirloom Monolith Frame, Brass Bezel, Pedestal & Branch Socket */}
      <group
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectPerson(person.id);
        }}
      >
        <primitive object={monolithRoot} />

        {/* High-DPI 1024x640 Portrait Plaque mounted flush inside the sculpted brass bezel */}
        <mesh position={[0, 0, 0.175]}>
          <planeGeometry args={[1.99, 1.23]} />
          <meshStandardMaterial
            map={plaqueTexture}
            emissiveMap={plaqueTexture}
            emissive="#FFFDF8"
            emissiveIntensity={isDarkMood ? 0.66 : 0}
            roughness={0.5}
            metalness={0.02}
            transparent
            opacity={dimmed ? 0.34 : 1}
          />
        </mesh>

        {/* Back architectural emblem plate so 360° orbit looks finished */}
        <mesh position={[0, 0, -0.174]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.82, 1.04]} />
          <meshStandardMaterial
            color={
              isSelected || isMagnetFocused
                ? accent.primary
                : isDarkMood
                  ? '#233042'
                  : '#D5C9B1'
            }
            roughness={0.66}
            transparent={dimmed}
            opacity={dimmed ? 0.25 : 0.92}
          />
        </mesh>
      </group>

      {/* Active focus aura ring beneath pedestal */}
      {(isMagnetFocused || isSelected || highlighted || hovered) && (
        <mesh
          ref={haloRef}
          position={[0, -0.84, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[1.18, 1.34, 48]} />
          <meshBasicMaterial
            color={accent.vivid}
            transparent
            opacity={isSelected ? 0.8 : 0.55}
          />
        </mesh>
      )}

      {/* Floating 3D "+" pebble button to add relative */}
      {(hovered || isSelected || isMagnetFocused) && (
        <group
          position={[1.25, 0.58, 0.16]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setPlusHovered(true);
          }}
          onPointerOut={(e) => {
            e.stopPropagation();
            setPlusHovered(false);
          }}
          onClick={(e) => {
            e.stopPropagation();
            onOpenAddRelative(person.id);
          }}
        >
          <mesh castShadow scale={plusHovered ? 1.18 : 1}>
            <sphereGeometry args={[0.22, 22, 22]} />
            <meshStandardMaterial
              color={accent.vivid}
              emissive={accent.vivid}
              emissiveIntensity={0.26}
              roughness={0.3}
              metalness={0.12}
            />
          </mesh>
          <mesh position={[0, 0, 0.2]}>
            <boxGeometry args={[0.18, 0.042, 0.042]} />
            <meshStandardMaterial color="#FFFDF8" />
          </mesh>
          <mesh position={[0, 0, 0.2]}>
            <boxGeometry args={[0.042, 0.18, 0.042]} />
            <meshStandardMaterial color="#FFFDF8" />
          </mesh>
        </group>
      )}
    </group>
  );
}
