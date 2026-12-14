'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PersonBlock3D } from '@/components/world3d/PersonBlock3D';
import { TaperedBranchMesh } from '@/components/world3d/TaperedBranchMesh';
import type {
  LeafBud3DLayout,
  SculptureLayoutMode,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';
import type { Person, Union } from '@/types/domain';

interface TreeSculpture3DProps {
  persons: Person[];
  unions: Union[];
  layout: World3DLayoutResult;
  mode: SculptureLayoutMode;
  kinshipLabelsById: Map<string, string>;
  egoPersonId: string;
  selectedPersonId: string | null;
  kinshipHighlightPersonIds: Set<string> | null;
  kinshipHighlightUnionIds: Set<string> | null;
  onSelectPerson: (personId: string) => void;
  onOpenAddRelative: (personId: string) => void;
}

function CanopyLeavesInstanced({ leaves }: { leaves: LeafBud3DLayout[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      const sway = Math.sin(t * 1.1 + i * 0.55) * 0.08;
      dummy.position.set(
        leaf.position[0] + sway * 0.45,
        leaf.position[1] + Math.cos(t * 0.9 + i) * 0.03,
        leaf.position[2]
      );
      dummy.rotation.set(
        leaf.rotation[0] + sway,
        leaf.rotation[1],
        leaf.rotation[2] - sway * 0.5
      );
      dummy.scale.set(leaf.scale * 0.85, leaf.scale * 0.16, leaf.scale * 1.75);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (leaves.length === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, leaves.length]} castShadow>
      <octahedronGeometry args={[0.72, 1]} />
      <meshStandardMaterial color="#96A087" roughness={0.72} metalness={0.02} />
    </instancedMesh>
  );
}

function SunlightDustMotes({ radius }: { radius: number }) {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i * 2.39996) % (Math.PI * 2);
      const r = ((i * 7) % 100) / 100 * (radius + 3);
      arr[i * 3] = Math.cos(angle) * r;
      arr[i * 3 + 1] = 1.2 + ((i * 17) % 110) / 10;
      arr[i * 3 + 2] = Math.sin(angle) * r;
    }
    return arr;
  }, [radius]);

  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.015;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.09}
        color="#C2B89F"
        transparent
        opacity={0.55}
        sizeAttenuation
      />
    </points>
  );
}

export function TreeSculpture3D({
  persons,
  unions,
  layout,
  mode,
  kinshipLabelsById,
  egoPersonId,
  selectedPersonId,
  kinshipHighlightPersonIds,
  kinshipHighlightUnionIds,
  onSelectPerson,
  onOpenAddRelative,
}: TreeSculpture3DProps) {
  const kinshipMode = Boolean(
    kinshipHighlightPersonIds && kinshipHighlightPersonIds.size > 0
  );

  const plinthRadius = Math.max(9.5, layout.boundsRadius + 1.5);

  return (
    <group>
      {/* Ground warm stone floor plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]} receiveShadow>
        <circleGeometry args={[72, 64]} />
        <meshStandardMaterial color="#EFE8D7" roughness={0.96} />
      </mesh>

      {/* Architectural travertine base plinth */}
      {mode === 'tree' ? (
        <group>
          <mesh position={[0, -0.08, 0]} receiveShadow>
            <cylinderGeometry args={[plinthRadius, plinthRadius + 0.6, 0.2, 64]} />
            <meshStandardMaterial color="#E6DEC8" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.03, 0]} receiveShadow>
            <cylinderGeometry args={[2.1, 2.35, 0.14, 48]} />
            <meshStandardMaterial color="#DDD3BA" roughness={0.86} />
          </mesh>
          {/* Etched concentric generation rings on travertine plinth */}
          {Array.from({ length: layout.maxGeneration + 1 }).map((_, g) => (
            <mesh
              key={`ring_${g}`}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.025, 0]}
            >
              <ringGeometry args={[2.5 + g * 2.35, 2.55 + g * 2.35, 72]} />
              <meshStandardMaterial color="#CFC6AF" roughness={0.9} />
            </mesh>
          ))}
        </group>
      ) : (
        <group>
          {layout.terraces.map((step) => (
            <RoundedBox
              key={`terrace_${step.generation}`}
              args={[step.width, 0.36, step.depth]}
              radius={0.14}
              smoothness={3}
              position={[0, step.y, step.z]}
              receiveShadow
              castShadow
            >
              <meshStandardMaterial color="#E4DCC6" roughness={0.88} />
            </RoundedBox>
          ))}
        </group>
      )}

      {/* Soft grounded ambient occlusion shadows */}
      <ContactShadows
        position={[0, 0.02, 0]}
        opacity={0.32}
        scale={48}
        blur={2.4}
        far={18}
        color="#3D372B"
      />

      {/* Sculpted 3D trunk & tapered branches / conduits */}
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

        return (
          <TaperedBranchMesh
            key={branch.id}
            points={branch.points}
            startRadius={branch.startRadius}
            endRadius={branch.endRadius}
            isTrunk={branch.isTrunk}
            highlighted={Boolean(highlighted)}
            dimmed={kinshipMode && !highlighted}
          />
        );
      })}

      {/* Sculpted Union bridges & marriage rings */}
      {unions.map((u) => {
        const uLayout = layout.unions.get(u.id);
        if (!uLayout) return null;
        const isOnPath = kinshipHighlightUnionIds?.has(u.id) ?? false;
        const dimmed = kinshipMode && !isOnPath;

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
                    isOnPath && kinshipMode ? 0.075 : 0.045,
                    isOnPath && kinshipMode ? 0.075 : 0.045,
                    uLayout.width,
                    12,
                  ]}
                />
                <meshStandardMaterial
                  color={
                    isOnPath && kinshipMode
                      ? '#1F1E1B'
                      : u.type === 'divorced'
                        ? '#A8A08E'
                        : '#6E685C'
                  }
                  roughness={0.7}
                  transparent={dimmed}
                  opacity={dimmed ? 0.25 : 1}
                />
              </mesh>
            )}

            {/* Central marriage torus knot / split divorce rings */}
            {u.type === 'divorced' ? (
              <group>
                <mesh position={[-0.14, 0, 0]} rotation={[0.4, 0.3, 0]} castShadow>
                  <torusGeometry args={[0.14, 0.035, 10, 24]} />
                  <meshStandardMaterial
                    color="#8A8374"
                    roughness={0.55}
                    transparent={dimmed}
                    opacity={dimmed ? 0.25 : 1}
                  />
                </mesh>
                <mesh position={[0.14, 0, 0]} rotation={[-0.4, -0.3, 0]} castShadow>
                  <torusGeometry args={[0.14, 0.035, 10, 24]} />
                  <meshStandardMaterial
                    color="#8A8374"
                    roughness={0.55}
                    transparent={dimmed}
                    opacity={dimmed ? 0.25 : 1}
                  />
                </mesh>
              </group>
            ) : (
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.18, 0.045, 12, 28]} />
                <meshStandardMaterial
                  color={isOnPath && kinshipMode ? '#1F1E1B' : '#4E493F'}
                  roughness={0.48}
                  metalness={0.1}
                  transparent={dimmed}
                  opacity={dimmed ? 0.25 : 1}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Physical 3D Blender Blocks */}
      {persons.map((p) => {
        const pLayout = layout.persons.get(p.id);
        if (!pLayout) return null;
        return (
          <PersonBlock3D
            key={p.id}
            person={p}
            layout={pLayout}
            kinshipLabel={kinshipLabelsById.get(p.id)}
            isEgo={p.id === egoPersonId}
            isSelected={p.id === selectedPersonId}
            kinshipMode={kinshipMode}
            isOnKinshipPath={kinshipHighlightPersonIds?.has(p.id) ?? false}
            onSelectPerson={onSelectPerson}
            onOpenAddRelative={onOpenAddRelative}
          />
        );
      })}

      {/* Minimalist swaying canopy leaves & floating dust motes */}
      {mode === 'tree' && <CanopyLeavesInstanced leaves={layout.leaves} />}
      <SunlightDustMotes radius={plinthRadius} />
    </group>
  );
}
