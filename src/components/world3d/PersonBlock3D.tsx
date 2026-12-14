'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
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
 * Physical bevelled 3D monolith with expressive generational accent rim,
 * magnetic ground aura, spring bloom entrance, and lantern glow in Night Garden mode.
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
  const spawnScaleRef = useRef(0.05);

  const dimmed = kinshipMode && !isOnKinshipPath;
  const highlighted = kinshipMode && isOnKinshipPath;
  const accent = getAccentForPerson(layout.generation, isEgo);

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
    document.body.style.cursor = hovered || plusHovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered, plusHovered]);

  const targetVec = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const t = 1 - Math.exp(-delta * 7.5);
    const activeLift =
      isSelected || isMagnetFocused ? 0.24 : hovered ? 0.16 : 0;
    const breathe =
      Math.sin(state.clock.elapsedTime * 1.5 + layout.position[0] * 0.7) * 0.025;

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

    // Smooth bloom-in entrance & magnetic focus pop
    const goalScale = isSelected || isMagnetFocused ? 1.055 : hovered ? 1.025 : 1;
    spawnScaleRef.current = THREE.MathUtils.lerp(spawnScaleRef.current, goalScale, t);
    groupRef.current.scale.setScalar(spawnScaleRef.current);

    if (haloRef.current) {
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 3.4) * 0.06;
      haloRef.current.scale.set(pulse, pulse, 1);
    }
  });

  const blockBodyColor = isDarkMood
    ? isSelected || isMagnetFocused
      ? '#273549'
      : '#1D2837'
    : isSelected || isMagnetFocused || highlighted
      ? '#FBF7EE'
      : hovered
        ? '#F4EDE0'
        : '#EAE1CE';

  const plinthColor =
    isSelected || isMagnetFocused || highlighted
      ? accent.vivid
      : isEgo
        ? accent.primary
        : isDarkMood
          ? '#263447'
          : '#C9BCA3';

  return (
    <group
      ref={groupRef}
      position={layout.position}
      rotation={[0, layout.rotationY, 0]}
    >
      {/* Colored generational pedestal base under block */}
      <RoundedBox
        args={[2.32, 0.16, 0.54]}
        radius={0.06}
        smoothness={3}
        position={[0, -0.74, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={plinthColor}
          emissive={isMagnetFocused || isSelected || highlighted ? accent.vivid : '#000000'}
          emissiveIntensity={isMagnetFocused || isSelected ? 0.32 : 0}
          roughness={0.52}
          metalness={0.12}
          transparent={dimmed}
          opacity={dimmed ? 0.3 : 1}
        />
      </RoundedBox>

      {/* Magnetic target glow ring underneath when snapped or selected */}
      {(isMagnetFocused || isSelected || highlighted) && (
        <mesh
          ref={haloRef}
          position={[0, -0.82, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[1.18, 1.34, 48]} />
          <meshBasicMaterial color={accent.vivid} transparent opacity={0.75} />
        </mesh>
      )}

      {/* Main bevelled 3D monolith */}
      <RoundedBox
        args={[2.18, 1.38, 0.38]}
        radius={0.13}
        smoothness={4}
        castShadow
        receiveShadow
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
        <meshStandardMaterial
          color={blockBodyColor}
          roughness={0.45}
          metalness={0.05}
          transparent={dimmed}
          opacity={dimmed ? 0.32 : 1}
        />
      </RoundedBox>

      {/* High-DPI CanvasTexture Plaque on front face (self-lit obsidian lantern in Night Garden) */}
      <mesh position={[0, 0, 0.194]}>
        <planeGeometry args={[2.0, 1.24]} />
        <meshStandardMaterial
          map={plaqueTexture}
          emissiveMap={plaqueTexture}
          emissive="#FFFDF8"
          emissiveIntensity={isDarkMood ? 0.65 : 0}
          roughness={0.52}
          metalness={0.02}
          transparent
          opacity={dimmed ? 0.34 : 1}
        />
      </mesh>

      {/* Calm architectural back plate (accented only when focused) */}
      <mesh position={[0, 0, -0.193]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.7, 0.96]} />
        <meshStandardMaterial
          color={
            isSelected || isMagnetFocused
              ? accent.primary
              : isDarkMood
                ? '#233042'
                : '#D5C9B1'
          }
          roughness={0.68}
          transparent={dimmed}
          opacity={dimmed ? 0.25 : 0.88}
        />
      </mesh>

      {/* Floating 3D "+" pebble button in vibrant accent color */}
      {(hovered || isSelected || isMagnetFocused) && (
        <group
          position={[1.24, 0.56, 0.14]}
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
              emissiveIntensity={0.22}
              roughness={0.32}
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
