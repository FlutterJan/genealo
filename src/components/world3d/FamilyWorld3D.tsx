'use client';

import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  DroneCameraRig,
  type CameraControlMode,
  type DroneFlightCommand,
} from '@/components/world3d/DroneCameraRig';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import { TreeSculpture3D } from '@/components/world3d/TreeSculpture3D';
import { calculateKinship } from '@/lib/graph/kinship';
import {
  type BranchTube3DLayout,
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
  mood: SceneMood;
  controlMode: CameraControlMode;
  personPanelOpen: boolean;
  storyCountsByPersonId: Map<string, number>;
  egoPersonId: string;
  selectedPersonId: string | null;
  magnetPersonId: string | null;
  kinshipHighlightPersonIds: Set<string> | null;
  kinshipHighlightUnionIds: Set<string> | null;
  flightCommand: DroneFlightCommand | null;
  tourActive: boolean;
  onCancelTour: () => void;
  onMagnetSnap: (personId: string | null) => void;
  onFirstGesture?: () => void;
  onSelectPerson: (personId: string) => void;
  onSelectBranch: (branch: BranchTube3DLayout) => void;
  onOpenAddRelative: (personId: string) => void;
}

/**
 * Smoothly interpolates background sky, fog, sun angle, shadow intensity, and rim glow
 * whenever the user switches between Poranne Studio, Złota Godzina, and Nocny Ogród.
 */
function SceneAtmosphereRig({ mood }: { mood: SceneMood }) {
  const { scene } = useThree();
  const theme = MOOD_THEMES[mood];

  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);

  const goalBg = useMemo(() => new THREE.Color(), []);
  const goalSunColor = useMemo(() => new THREE.Color(), []);
  const goalSunPos = useMemo(() => new THREE.Vector3(), []);
  const goalAmbient = useMemo(() => new THREE.Color(), []);
  const goalHemiSky = useMemo(() => new THREE.Color(), []);
  const goalHemiGround = useMemo(() => new THREE.Color(), []);
  const goalRim = useMemo(() => new THREE.Color(), []);

  useFrame((_state, rawDelta) => {
    const t = 1 - Math.exp(-Math.min(0.05, rawDelta) * 4.8);
    goalBg.set(theme.bgHex);

    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(goalBg, t);
    } else {
      scene.background = goalBg.clone();
    }

    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.lerp(goalBg, t);
      scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, theme.fogNear, t);
      scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, theme.fogFar, t);
    }

    if (ambientRef.current) {
      goalAmbient.set(theme.ambientColor);
      ambientRef.current.color.lerp(goalAmbient, t);
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        theme.ambientIntensity,
        t
      );
    }

    if (hemiRef.current) {
      goalHemiSky.set(theme.hemiSky);
      goalHemiGround.set(theme.hemiGround);
      hemiRef.current.color.lerp(goalHemiSky, t);
      hemiRef.current.groundColor.lerp(goalHemiGround, t);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        theme.hemiIntensity,
        t
      );
    }

    if (sunRef.current) {
      goalSunColor.set(theme.sunColor);
      goalSunPos.set(
        theme.sunPosition[0],
        theme.sunPosition[1],
        theme.sunPosition[2]
      );
      sunRef.current.color.lerp(goalSunColor, t);
      sunRef.current.position.lerp(goalSunPos, t);
      sunRef.current.intensity = THREE.MathUtils.lerp(
        sunRef.current.intensity,
        theme.sunIntensity,
        t
      );
    }

    if (rimRef.current) {
      goalRim.set(theme.rimColor);
      rimRef.current.color.lerp(goalRim, t);
      rimRef.current.intensity = THREE.MathUtils.lerp(
        rimRef.current.intensity,
        theme.rimIntensity,
        t
      );
    }
  });

  return (
    <>
      <color attach="background" args={[MOOD_THEMES.studio.bgHex]} />
      <fog
        attach="fog"
        args={[
          MOOD_THEMES.studio.bgHex,
          MOOD_THEMES.studio.fogNear,
          MOOD_THEMES.studio.fogFar,
        ]}
      />

      <ambientLight
        ref={ambientRef}
        intensity={theme.ambientIntensity}
        color={theme.ambientColor}
      />
      <hemisphereLight
        ref={hemiRef}
        args={[theme.hemiSky, theme.hemiGround, theme.hemiIntensity]}
      />
      <directionalLight
        ref={sunRef}
        position={theme.sunPosition}
        intensity={theme.sunIntensity}
        color={theme.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={2}
        shadow-camera-far={76}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-14}
        shadow-bias={-0.00035}
      />
      <directionalLight
        ref={rimRef}
        position={[-14, 11, -15]}
        intensity={theme.rimIntensity}
        color={theme.rimColor}
      />
      {/* Subtle upward bounce light to sculpt the floating rock crag facets & hanging roots underneath */}
      <directionalLight
        position={[4, -14, 12]}
        intensity={theme.isDark ? 0.55 : 0.72}
        color={theme.isDark ? '#38BDF8' : '#FDE68A'}
      />
    </>
  );
}

export function FamilyWorld3D({
  persons,
  unions,
  unionChildren,
  layout,
  mode,
  mood,
  controlMode,
  personPanelOpen,
  storyCountsByPersonId,
  egoPersonId,
  selectedPersonId,
  magnetPersonId,
  kinshipHighlightPersonIds,
  kinshipHighlightUnionIds,
  flightCommand,
  tourActive,
  onCancelTour,
  onMagnetSnap,
  onFirstGesture,
  onSelectPerson,
  onSelectBranch,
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

  const theme = MOOD_THEMES[mood];

  return (
    <div
      className="h-full w-full select-none transition-colors duration-700"
      style={{ backgroundColor: theme.bgHex }}
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [4.5, 10.0, 25.5], fov: 39, near: 0.2, far: 150 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <SceneAtmosphereRig mood={mood} />

        <TreeSculpture3D
          persons={persons}
          unions={unions}
          unionChildren={unionChildren}
          layout={layout}
          mode={mode}
          mood={mood}
          storyCountsByPersonId={storyCountsByPersonId}
          kinshipLabelsById={kinshipLabelsById}
          egoPersonId={egoPersonId}
          selectedPersonId={selectedPersonId}
          magnetPersonId={magnetPersonId}
          kinshipHighlightPersonIds={kinshipHighlightPersonIds}
          kinshipHighlightUnionIds={kinshipHighlightUnionIds}
          onSelectPerson={onSelectPerson}
          onSelectBranch={onSelectBranch}
          onOpenAddRelative={onOpenAddRelative}
        />

        <DroneCameraRig
          layout={layout}
          mode={mode}
          controlMode={controlMode}
          personPanelOpen={personPanelOpen}
          flightCommand={flightCommand}
          tourActive={tourActive}
          onCancelTour={onCancelTour}
          onMagnetSnap={onMagnetSnap}
          onFirstGesture={onFirstGesture}
        />
      </Canvas>
    </div>
  );
}
