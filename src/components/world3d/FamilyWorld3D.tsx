'use client';

import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  DroneCameraRig,
  type DroneFlightCommand,
} from '@/components/world3d/DroneCameraRig';
import { TreeSculpture3D } from '@/components/world3d/TreeSculpture3D';
import { calculateKinship } from '@/lib/graph/kinship';
import {
  type SculptureLayoutMode,
  type World3DLayoutResult,
} from '@/lib/graph/layout3d';
import type { Person, Union, UnionChild } from '@/types/domain';

interface FamilyWorld3DProps {
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  layout: World3DLayoutResult;
  mode: SculptureLayoutMode;
  egoPersonId: string;
  selectedPersonId: string | null;
  kinshipHighlightPersonIds: Set<string> | null;
  kinshipHighlightUnionIds: Set<string> | null;
  flightCommand: DroneFlightCommand | null;
  tourActive: boolean;
  onCancelTour: () => void;
  onSelectPerson: (personId: string) => void;
  onOpenAddRelative: (personId: string) => void;
}

export function FamilyWorld3D({
  persons,
  unions,
  unionChildren,
  layout,
  mode,
  egoPersonId,
  selectedPersonId,
  kinshipHighlightPersonIds,
  kinshipHighlightUnionIds,
  flightCommand,
  tourActive,
  onCancelTour,
  onSelectPerson,
  onOpenAddRelative,
}: FamilyWorld3DProps) {
  const kinshipLabelsById = useMemo(() => {
    const map = new Map<string, string>();
    if (!egoPersonId) return map;
    const graph = { persons, unions, unionChildren };
    for (const p of persons) {
      const res = calculateKinship(graph, egoPersonId, p.id);
      if (res) map.set(p.id, res.label);
    }
    return map;
  }, [persons, unions, unionChildren, egoPersonId]);

  return (
    <div className="h-full w-full select-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [4.8, 10.2, 26.5], fov: 40, near: 0.2, far: 140 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#F3EDE0']} />
        <fog attach="fog" args={['#F3EDE0', 26, 68]} />

        {/* Self-contained 3-point Blender clay studio lighting */}
        <ambientLight intensity={0.78} color="#FFF8E8" />
        <hemisphereLight args={['#FFFDF5', '#D7CCB5', 0.85]} />
        <directionalLight
          position={[14, 24, 16]}
          intensity={1.45}
          color="#FFF7E6"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={2}
          shadow-camera-far={72}
          shadow-camera-left={-22}
          shadow-camera-right={22}
          shadow-camera-top={22}
          shadow-camera-bottom={-14}
          shadow-bias={-0.0004}
        />
        <directionalLight
          position={[-12, 10, -14]}
          intensity={0.48}
          color="#EFE3C6"
        />

        <TreeSculpture3D
          persons={persons}
          unions={unions}
          layout={layout}
          mode={mode}
          kinshipLabelsById={kinshipLabelsById}
          egoPersonId={egoPersonId}
          selectedPersonId={selectedPersonId}
          kinshipHighlightPersonIds={kinshipHighlightPersonIds}
          kinshipHighlightUnionIds={kinshipHighlightUnionIds}
          onSelectPerson={onSelectPerson}
          onOpenAddRelative={onOpenAddRelative}
        />

        <DroneCameraRig
          flightCommand={flightCommand}
          tourActive={tourActive}
          onCancelTour={onCancelTour}
        />
      </Canvas>
    </div>
  );
}
