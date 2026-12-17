'use client';

import React, { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  AncientTrunkModel,
  CanopyClusters3D,
  SanctuaryIslandModel,
  UnionRingsModel,
} from '@/components/world3d/BlenderModels';
import { PersonBlock3D } from '@/components/world3d/PersonBlock3D';
import { TaperedBranchMesh } from '@/components/world3d/TaperedBranchMesh';
import {
  GENERATION_ACCENTS,
  MOOD_THEMES,
  getAccentForPerson,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import type {
  BranchTube3DLayout,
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
  onSelectBranch: (branch: BranchTube3DLayout) => void;
  onOpenAddRelative: (personId: string) => void;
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
    const count = 130;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const r = (((i * 7) % 100) / 100) * (radius + 4.0);
      arr[i * 3] = Math.cos(angle) * r;
      arr[i * 3 + 1] = -2.2 + ((i * 19) % 150) / 10;
      arr[i * 3 + 2] = Math.sin(angle) * r;
    }
    return arr;
  }, [radius]);

  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.018;
      pointsRef.current.position.y =
        Math.sin(state.clock.elapsedTime * 0.65) * 0.2;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={isDark ? 0.15 : 0.105}
        color={particleColor}
        transparent
        opacity={isDark ? 0.88 : 0.62}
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
  onSelectBranch,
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

  const plinthRadius = Math.max(11.8, layout.boundsRadius + 1.4);
  const trunkTopY = 1.85 + layout.maxGeneration * 2.95;

  return (
    <group>
      {/* Floating Sculpted Blender Sanctuary Island ('tree') OR Stepped Architectural Terraces ('terrace') */}
      {mode === 'tree' ? (
        <group>
          <Suspense
            fallback={
              <mesh position={[0, -0.08, 0]} receiveShadow>
                <cylinderGeometry
                  args={[plinthRadius, plinthRadius * 0.72, 1.2, 48]}
                />
                <meshStandardMaterial color={theme.plinthHex} roughness={0.86} />
              </mesh>
            }
          >
            <SanctuaryIslandModel radius={plinthRadius} mood={mood} />
            <AncientTrunkModel trunkTopY={trunkTopY} mood={mood} />
          </Suspense>

          {/* Active generation ring highlight on the sanctuary deck */}
          {activeFocusLayout && (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.095, 0]}
            >
              <ringGeometry
                args={[
                  2.6 + activeFocusLayout.generation * 2.38,
                  2.74 + activeFocusLayout.generation * 2.38,
                  80,
                ]}
              />
              <meshStandardMaterial
                color={focusAccent.vivid}
                emissive={focusAccent.vivid}
                emissiveIntensity={0.65}
                roughness={0.4}
              />
            </mesh>
          )}

          <ContactShadows
            position={[0, 0.09, 0]}
            opacity={theme.contactShadowOpacity}
            scale={plinthRadius * 2.15}
            blur={1.9}
            far={19}
            color={theme.contactShadowColor}
          />
        </group>
      ) : (
        <group>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -0.22, 0]}
            receiveShadow
          >
            <circleGeometry args={[76, 64]} />
            <meshStandardMaterial color={theme.floorHex} roughness={0.94} />
          </mesh>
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
                <mesh
                  position={[0, step.y + 0.05, step.z + step.depth * 0.5 + 0.01]}
                >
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
          <ContactShadows
            position={[0, 0.025, 0]}
            opacity={theme.contactShadowOpacity}
            scale={50}
            blur={1.85}
            far={20}
            color={theme.contactShadowColor}
          />
        </group>
      )}

      {/* Interactive 3D Fluted Branches (skip procedural central trunk in 'tree' mode since Blender AncientTrunkModel renders it!) */}
      {layout.branches.map((branch) => {
        if (mode === 'tree' && branch.isTrunk) return null;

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
            onClick={
              branch.isTrunk ? undefined : () => onSelectBranch(branch)
            }
          />
        );
      })}

      {/* Sculpted Union bridges & Blender Intertwined Gold Wedding Rings */}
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

        const handleUnionClick = () => {
          if (u.partnerIds.length === 0) return;
          const nextPartner =
            activeFocusId && u.partnerIds.includes(activeFocusId)
              ? u.partnerIds.find((pid) => pid !== activeFocusId) ??
                u.partnerIds[0]
              : u.partnerIds[0];
          onSelectPerson(nextPartner);
        };

        return (
          <group
            key={u.id}
            position={uLayout.position}
            rotation={[0, uLayout.rotationY, 0]}
          >
            {uLayout.partnerPositions.length === 2 && (
              <mesh
                rotation={[0, 0, Math.PI / 2]}
                castShadow
                onClick={(e) => {
                  e.stopPropagation();
                  handleUnionClick();
                }}
              >
                <cylinderGeometry
                  args={[
                    (isOnPath && kinshipMode) || isMagnetUnion ? 0.072 : 0.05,
                    (isOnPath && kinshipMode) || isMagnetUnion ? 0.072 : 0.05,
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
              <group
                onClick={(e) => {
                  e.stopPropagation();
                  handleUnionClick();
                }}
              >
                <mesh
                  position={[-0.14, 0, 0]}
                  rotation={[0.4, 0.3, 0]}
                  castShadow
                >
                  <torusGeometry args={[0.14, 0.036, 10, 24]} />
                  <meshStandardMaterial
                    color={isMagnetUnion ? focusAccent.vivid : '#8A8374'}
                    roughness={0.45}
                    transparent={dimmed}
                    opacity={dimmed ? 0.25 : 1}
                  />
                </mesh>
                <mesh
                  position={[0.14, 0, 0]}
                  rotation={[-0.4, -0.3, 0]}
                  castShadow
                >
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
              <Suspense fallback={null}>
                <UnionRingsModel
                  highlighted={Boolean((isOnPath && kinshipMode) || isMagnetUnion)}
                  dimmed={dimmed}
                  onClick={handleUnionClick}
                />
              </Suspense>
            )}
          </group>
        );
      })}

      {/* Physical 3D Blender Heirloom Monolith Blocks */}
      <Suspense fallback={null}>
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
      </Suspense>

      {/* Sculpted Blender Botanical Leaf Rosettes & Floating Atmosphere Particles */}
      {mode === 'tree' && (
        <Suspense fallback={null}>
          <CanopyClusters3D leaves={layout.leaves} mood={mood} />
        </Suspense>
      )}
      <SunlightDustMotes
        radius={plinthRadius}
        particleColor={theme.particleColor}
        isDark={theme.isDark}
      />
    </group>
  );
}
