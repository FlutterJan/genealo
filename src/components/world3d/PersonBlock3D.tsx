'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { createPersonPlaqueTexture } from '@/components/world3d/plaque-texture';
import type { PersonBlock3DLayout } from '@/lib/graph/layout3d';
import type { Person } from '@/types/domain';

interface PersonBlock3DProps {
  person: Person;
  layout: PersonBlock3DLayout;
  kinshipLabel?: string;
  isEgo: boolean;
  isSelected: boolean;
  kinshipMode: boolean;
  isOnKinshipPath: boolean;
  onSelectPerson: (personId: string) => void;
  onOpenAddRelative: (personId: string) => void;
}

/**
 * Physical bevelled 3D Blender clay/ceramic monolith representing a family member in 3D space.
 * Smoothly interpolates position & rotation when switching between Tree 3D and Terrace 3D modes.
 */
export function PersonBlock3D({
  person,
  layout,
  kinshipLabel,
  isEgo,
  isSelected,
  kinshipMode,
  isOnKinshipPath,
  onSelectPerson,
  onOpenAddRelative,
}: PersonBlock3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [plusHovered, setPlusHovered] = useState(false);

  const dimmed = kinshipMode && !isOnKinshipPath;
  const highlighted = kinshipMode && isOnKinshipPath;

  const plaqueTexture = useMemo(
    () =>
      createPersonPlaqueTexture({
        person,
        kinshipLabel,
        isEgo,
        isSelected,
        isHighlighted: highlighted,
      }),
    [person, kinshipLabel, isEgo, isSelected, highlighted]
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
    const t = 1 - Math.exp(-delta * 6.5);
    const hoverLift = hovered || isSelected ? 0.18 : 0;
    const breathe =
      Math.sin(state.clock.elapsedTime * 1.4 + layout.position[0] * 0.7) * 0.025;

    targetVec.set(
      layout.position[0],
      layout.position[1] + hoverLift + breathe,
      layout.position[2]
    );
    groupRef.current.position.lerp(targetVec, t);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      layout.rotationY,
      t
    );
  });

  const blockColor = isSelected || highlighted
    ? '#F3ECE0'
    : hovered
      ? '#EDE5D3'
      : '#E6DEC9';

  const plinthColor = isEgo || isSelected || highlighted ? '#2D2A24' : '#CFC6B2';

  return (
    <group
      ref={groupRef}
      position={layout.position}
      rotation={[0, layout.rotationY, 0]}
    >
      {/* Travertine pedestal base under block */}
      <RoundedBox
        args={[2.3, 0.14, 0.5]}
        radius={0.05}
        smoothness={3}
        position={[0, -0.73, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={plinthColor}
          roughness={0.85}
          transparent={dimmed}
          opacity={dimmed ? 0.32 : 1}
        />
      </RoundedBox>

      {/* Main bevelled 3D ceramic/clay monolith */}
      <RoundedBox
        args={[2.18, 1.38, 0.36]}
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
          color={blockColor}
          roughness={0.55}
          metalness={0.03}
          transparent={dimmed}
          opacity={dimmed ? 0.34 : 1}
        />
      </RoundedBox>

      {/* High-DPI CanvasTexture Plaque on front face */}
      <mesh position={[0, 0, 0.184]}>
        <planeGeometry args={[2.0, 1.24]} />
        <meshStandardMaterial
          map={plaqueTexture}
          roughness={0.62}
          metalness={0.01}
          transparent
          opacity={dimmed ? 0.36 : 1}
        />
      </mesh>

      {/* Back stone detail */}
      <mesh position={[0, 0, -0.183]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.65, 0.92]} />
        <meshStandardMaterial
          color="#D8CFBA"
          roughness={0.8}
          transparent={dimmed}
          opacity={dimmed ? 0.3 : 1}
        />
      </mesh>

      {/* Floating 3D "+" pebble button when hovered or selected */}
      {(hovered || isSelected) && (
        <group
          position={[1.22, 0.56, 0.12]}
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
          <mesh castShadow scale={plusHovered ? 1.15 : 1}>
            <sphereGeometry args={[0.21, 20, 20]} />
            <meshStandardMaterial color="#1F1E1B" roughness={0.4} />
          </mesh>
          {/* Sculpted 3D '+' cross */}
          <mesh position={[0, 0, 0.19]}>
            <boxGeometry args={[0.17, 0.04, 0.04]} />
            <meshStandardMaterial color="#F7F3E6" />
          </mesh>
          <mesh position={[0, 0, 0.19]}>
            <boxGeometry args={[0.04, 0.17, 0.04]} />
            <meshStandardMaterial color="#F7F3E6" />
          </mesh>
        </group>
      )}
    </group>
  );
}
