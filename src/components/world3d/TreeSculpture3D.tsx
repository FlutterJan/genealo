'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PersonBlock3D } from '@/components/world3d/PersonBlock3D';
import { TaperedBranchMesh } from '@/components/world3d/TaperedBranchMesh';
import {
  GENERATION_ACCENTS,
  MOOD_THEMES,
  getAccentForPerson,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import type {
  LeafBud3DLayout,
  SculptureLayoutMode,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';
import type { Person, Union, UnionChild } from '@/types/domain';

interface TreeSculpture3DProps {
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  layout: World3DLayoutResult;
  mode: SculptureLayoutMode;
  mood: SceneMood;
  storyCountsByPersonId: Map<string, number>;
  kinshipLabelsById: Map<string, string>;
  egoPersonId: string;
  selectedPersonId: string | null;
  magnetPersonId: string | null;
  kinshipHighlightPersonIds: Set<string> | null;
  kinshipHighlightUnionIds: Set<string> | null;
  onSelectPerson: (personId: string) => void;
  onOpenAddRelative: (personId: string) => void;
}

function CanopyLeavesInstanced({
  leaves,
  leafColors,
  isDark,
}: {
  leaves: LeafBud3DLayout[];
  leafColors: [string, string, string];
  isDark: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorObj = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || leaves.length === 0) return;
    for (let i = 0; i < leaves.length; i++) {
      const hex = leafColors[i % 3];
      colorObj.set(hex);
      mesh.setColorAt(i, colorObj);
    }
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  }, [leaves, leafColors, colorObj]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      const sway = Math.sin(t * 1.15 + i * 0.55) * 0.085;
      dummy.position.set(
        leaf.position[0] + sway * 0.45,
        leaf.position[1] + Math.cos(t * 0.9 + i) * 0.032,
        leaf.position[2]
      );
      dummy.rotation.set(
        leaf.rotation[0] + sway,
        leaf.rotation[1],
        leaf.rotation[2] - sway * 0.5
      );
      dummy.scale.set(leaf.scale * 0.88, leaf.scale * 0.18, leaf.scale * 1.82);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (leaves.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, leaves.length]}
      castShadow
      receiveShadow
    >
      <octahedronGeometry args={[0.76, 1]} />
      <meshStandardMaterial
        color="#FDFBF5"
        emissive={isDark ? leafColors[1] : '#000000'}
        emissiveIntensity={isDark ? 0.22 : 0}
        roughness={0.56}
        metalness={0.04}
      />
    </instancedMesh>
  );
}

function SunlightDustMotes({
  radius,
  particleColor,
  isDark,
}: {
  radius: number;
  particleColor: string;
  isDark: boolean;
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const count = 110;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const r = (((i * 7) % 100) / 100) * (radius + 3.2);
      arr[i * 3] = Math.cos(angle) * r;
      arr[i * 3 + 1] = 1.0 + ((i * 17) % 115) / 10;
      arr[i * 3 + 2] = Math.sin(angle) * r;
    }
    return arr;
  }, [radius]);

  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.018;
      pointsRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.65) * 0.18;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={isDark ? 0.14 : 0.1}
        color={particleColor}
        transparent
        opacity={isDark ? 0.85 : 0.62}
        sizeAttenuation
      />
    </points>
  );
}

export function TreeSculpture3D({
  persons,
  unions,
  unionChildren,
  layout,
  mode,
  mood,
  storyCountsByPersonId,
  kinshipLabelsById,
  egoPersonId,
  selectedPersonId,
  magnetPersonId,
  kinshipHighlightPersonIds,
  kinshipHighlightUnionIds,
  onSelectPerson,
  onOpenAddRelative,
}: TreeSculpture3DProps) {
  const theme = MOOD_THEMES[mood];
  const kinshipMode = Boolean(
    kinshipHighlightPersonIds && kinshipHighlightPersonIds.size > 0
  );

  const activeFocusId = selectedPersonId ?? magnetPersonId;
  const activeFocusLayout = activeFocusId
    ? layout.persons.get(activeFocusId)
    : undefined;
  const focusAccent = activeFocusLayout
    ? getAccentForPerson(
        activeFocusLayout.generation,
        activeFocusId === egoPersonId
      )
    : GENERATION_ACCENTS[0];

  // Unions directly connected to the magnetically focused / selected person
  const magnetConnectedUnionIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusId || kinshipMode) return set;
    for (const u of unions) {
      if (u.partnerIds.includes(activeFocusId)) {
        set.add(u.id);
      }
    }
    for (const uc of unionChildren) {
      if (uc.childId === activeFocusId) {
        set.add(uc.unionId);
      }
    }
    return set;
  }, [activeFocusId, kinshipMode, unions, unionChildren]);

  const plinthRadius = Math.max(9.5, layout.boundsRadius + 1.6);

  return (
    <group>
      {/* Ground architectural stone floor plane */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.18, 0]}
        receiveShadow
      >
        <circleGeometry args={[76, 64]} />
        <meshStandardMaterial color={theme.floorHex} roughness={0.94} />
      </mesh>

      {/* Architectural travertine base plinth with inlaid generational jewel rings */}
      {mode === 'tree' ? (
        <group>
          <mesh position={[0, -0.08, 0]} receiveShadow>
            <cylinderGeometry args={[plinthRadius, plinthRadius + 0.65, 0.22, 64]} />
            <meshStandardMaterial color={theme.plinthHex} roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.03, 0]} receiveShadow>
            <cylinderGeometry args={[2.15, 2.4, 0.15, 48]} />
            <meshStandardMaterial color={theme.plinthTopHex} roughness={0.82} />
          </mesh>
          {Array.from({ length: layout.maxGeneration + 1 }).map((_, g) => {
            const genAccent = GENERATION_ACCENTS[g % GENERATION_ACCENTS.length];
            const isActiveGen = activeFocusLayout?.generation === g;
            return (
              <mesh
                key={`ring_${g}`}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, 0.032, 0]}
              >
                <ringGeometry
                  args={[
                    2.5 + g * 2.35,
                    (isActiveGen ? 2.61 : 2.56) + g * 2.35,
                    72,
                  ]}
                />
                <meshStandardMaterial
                  color={isActiveGen ? genAccent.vivid : theme.ringHex}
                  emissive={isActiveGen ? genAccent.vivid : '#000000'}
                  emissiveIntensity={isActiveGen ? 0.45 : 0}
                  roughness={0.65}
                />
              </mesh>
            );
          })}
        </group>
      ) : (
        <group>
          {layout.terraces.map((step) => {
            const genAccent =
              GENERATION_ACCENTS[step.generation % GENERATION_ACCENTS.length];
            const isActiveGen = activeFocusLayout?.generation === step.generation;
            return (
              <group key={`terrace_${step.generation}`}>
                <RoundedBox
                  args={[step.width, 0.38, step.depth]}
                  radius={0.14}
                  smoothness={3}
                  position={[0, step.y, step.z]}
                  receiveShadow
                  castShadow
                >
                  <meshStandardMaterial color={theme.plinthHex} roughness={0.84} />
                </RoundedBox>
                {/* Architectural front inlay strip on each terrace (glows on active generation) */}
                <mesh position={[0, step.y + 0.05, step.z + step.depth * 0.5 + 0.01]}>
                  <boxGeometry args={[step.width - 0.5, 0.09, 0.04]} />
                  <meshStandardMaterial
                    color={isActiveGen ? genAccent.vivid : theme.ringHex}
                    emissive={isActiveGen ? genAccent.vivid : '#000000'}
                    emissiveIntensity={isActiveGen ? 0.5 : 0}
                    roughness={0.45}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {/* Rich grounded chiaroscuro contact shadows */}
      <ContactShadows
        position={[0, 0.025, 0]}
        opacity={theme.contactShadowOpacity}
        scale={50}
        blur={1.85}
        far={20}
        color={theme.contactShadowColor}
      />

      {/* Sculpted 3D trunk & tapered branches with living magnetic sap pulse */}
      {layout.branches.map((branch) => {
        const unionOnPath = branch.fromUnionId
          ? kinshipHighlightUnionIds?.has(branch.fromUnionId) ?? false
          : false;
        const personOnPath = branch.toPersonId
          ? kinshipHighlightPersonIds?.has(branch.toPersonId) ?? false
          : false;
        const highlighted =
          kinshipMode &&
          ((branch.fromUnionId && branch.toPersonId && unionOnPath && personOnPath) ||
            (branch.fromUnionId && !branch.toPersonId && unionOnPath));

        const isMagnetBranch =
          !kinshipMode &&
          Boolean(
            activeFocusId &&
              (branch.toPersonId === activeFocusId ||
                (branch.fromUnionId &&
                  magnetConnectedUnionIds.has(branch.fromUnionId) &&
                  (!branch.toPersonId ||
                    unions
                      .find((u) => u.id === branch.fromUnionId)
                      ?.partnerIds.includes(activeFocusId))))
          );

        return (
          <TaperedBranchMesh
            key={branch.id}
            points={branch.points}
            startRadius={branch.startRadius}
            endRadius={branch.endRadius}
            baseColor={branch.isTrunk ? theme.trunkHex : theme.branchHex}
            accentColor={kinshipMode ? '#F59E0B' : focusAccent.vivid}
            isTrunk={branch.isTrunk}
            highlighted={Boolean(highlighted)}
            magnetActive={isMagnetBranch}
            dimmed={kinshipMode && !highlighted}
          />
        );
      })}

      {/* Sculpted Union bridges & golden/accent marriage rings */}
      {unions.map((u) => {
        const uLayout = layout.unions.get(u.id);
        if (!uLayout) return null;
        const isOnPath = kinshipHighlightUnionIds?.has(u.id) ?? false;
        const isMagnetUnion = magnetConnectedUnionIds.has(u.id);
        const dimmed = kinshipMode && !isOnPath;

        const bridgeColor =
          isOnPath && kinshipMode
            ? '#F59E0B'
            : isMagnetUnion
              ? focusAccent.vivid
              : u.type === 'divorced'
                ? '#948B7A'
                : '#6E5A49';

        return (
          <group
            key={u.id}
            position={uLayout.position}
            rotation={[0, uLayout.rotationY, 0]}
          >
            {uLayout.partnerPositions.length === 2 && (
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry
                  args={[
                    (isOnPath && kinshipMode) || isMagnetUnion ? 0.072 : 0.048,
                    (isOnPath && kinshipMode) || isMagnetUnion ? 0.072 : 0.048,
                    uLayout.width,
                    12,
                  ]}
                />
                <meshStandardMaterial
                  color={bridgeColor}
                  emissive={
                    (isOnPath && kinshipMode) || isMagnetUnion
                      ? bridgeColor
                      : '#000000'
                  }
                  emissiveIntensity={
                    (isOnPath && kinshipMode) || isMagnetUnion ? 0.35 : 0
                  }
                  roughness={0.55}
                  transparent={dimmed}
                  opacity={dimmed ? 0.25 : 1}
                />
              </mesh>
            )}

            {u.type === 'divorced' ? (
              <group>
                <mesh position={[-0.14, 0, 0]} rotation={[0.4, 0.3, 0]} castShadow>
                  <torusGeometry args={[0.14, 0.036, 10, 24]} />
                  <meshStandardMaterial
                    color={isMagnetUnion ? focusAccent.vivid : '#8A8374'}
                    roughness={0.45}
                    transparent={dimmed}
                    opacity={dimmed ? 0.25 : 1}
                  />
                </mesh>
                <mesh position={[0.14, 0, 0]} rotation={[-0.4, -0.3, 0]} castShadow>
                  <torusGeometry args={[0.14, 0.036, 10, 24]} />
                  <meshStandardMaterial
                    color={isMagnetUnion ? focusAccent.vivid : '#8A8374'}
                    roughness={0.45}
                    transparent={dimmed}
                    opacity={dimmed ? 0.25 : 1}
                  />
                </mesh>
              </group>
            ) : (
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.19, 0.048, 12, 28]} />
                <meshStandardMaterial
                  color={
                    (isOnPath && kinshipMode) || isMagnetUnion
                      ? '#F59E0B'
                      : '#D97706'
                  }
                  emissive={
                    (isOnPath && kinshipMode) || isMagnetUnion
                      ? '#F59E0B'
                      : '#000000'
                  }
                  emissiveIntensity={
                    (isOnPath && kinshipMode) || isMagnetUnion ? 0.45 : 0
                  }
                  roughness={0.32}
                  metalness={0.38}
                  transparent={dimmed}
                  opacity={dimmed ? 0.25 : 1}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Physical 3D Monolith Blocks with Generational Jewel Accents */}
      {persons.map((p) => {
        const pLayout = layout.persons.get(p.id);
        if (!pLayout) return null;
        return (
          <PersonBlock3D
            key={p.id}
            person={p}
            layout={pLayout}
            storyCount={storyCountsByPersonId.get(p.id) ?? 0}
            kinshipLabel={kinshipLabelsById.get(p.id)}
            isEgo={p.id === egoPersonId}
            isSelected={p.id === selectedPersonId}
            isMagnetFocused={p.id === magnetPersonId}
            isDarkMood={theme.isDark}
            kinshipMode={kinshipMode}
            isOnKinshipPath={kinshipHighlightPersonIds?.has(p.id) ?? false}
            onSelectPerson={onSelectPerson}
            onOpenAddRelative={onOpenAddRelative}
          />
        );
      })}

      {/* Multi-tonal lush canopy leaves & atmosphere particles */}
      {mode === 'tree' && (
        <CanopyLeavesInstanced
          leaves={layout.leaves}
          leafColors={theme.leafColors}
          isDark={theme.isDark}
        />
      )}
      <SunlightDustMotes
        radius={plinthRadius}
        particleColor={theme.particleColor}
        isDark={theme.isDark}
      />
    </group>
  );
}
