'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { AtmosphericSkyDome } from '@/components/world3d/atmosphere/AtmosphericSkyDome';
import { CinematicPostProcessing } from '@/components/world3d/atmosphere/CinematicPostProcessing';
import { StudioEnvironmentIBL } from '@/components/world3d/atmosphere/StudioEnvironmentIBL';
import {
  DroneCameraRig,
  type DroneFlightCommand,
} from '@/components/world3d/DroneCameraRig';
import {
  PerfDiagnosticsProbe,
  type PerfSnapshot,
} from '@/components/world3d/PerfDiagnosticsProbe';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import { TreeSculpture3D } from '@/components/world3d/TreeSculpture3D';
import { calculateKinship } from '@/lib/graph/kinship';
import { disposeProceduralPbrMaps } from '@/lib/textures/pbr-materials';
import type {
  BranchTube3DLayout,
  SculptureLayoutMode,
  TimelineChronology,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';
import type { Person, Union, UnionChild } from '@/types/domain';

const _goalSunColor = new THREE.Color();
const _goalSunPos = new THREE.Vector3();
const _goalAmbient = new THREE.Color();
const _goalHemiSky = new THREE.Color();
const _goalHemiGround = new THREE.Color();
const _goalRim = new THREE.Color();
const _goalBounce = new THREE.Color();

interface FamilyWorld3DProps {
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  treeLayout: World3DLayoutResult;
  terraceLayout: World3DLayoutResult;
  chronology: TimelineChronology;
  mode: SculptureLayoutMode;
  mood: SceneMood;
  personPanelOpen: boolean;
  timelineActive: boolean;
  timelineYear: number;
  timelinePlaying: boolean;
  storyCountsByPersonId: Map<string, number>;
  egoPersonId: string;
  selectedPersonId: string | null;
  magnetPersonId: string | null;
  kinshipHighlightPersonIds: Set<string> | null;
  kinshipHighlightUnionIds: Set<string> | null;
  flightCommand: DroneFlightCommand | null;
  onMagnetSnap: (personId: string | null) => void;
  onFirstGesture?: () => void;
  onSelectPerson: (personId: string) => void;
  onSelectBranch: (branch: BranchTube3DLayout) => void;
}

function LightingRig({ mood, lowPerf }: { mood: SceneMood; lowPerf: boolean }) {
  const theme = MOOD_THEMES[mood];
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const rimRef = useRef<THREE.DirectionalLight>(null);
  const bounceRef = useRef<THREE.DirectionalLight>(null);

  useFrame((_state, rawDelta) => {
    const t = 1 - Math.exp(-Math.min(0.05, rawDelta) * 4.5);

    if (ambientRef.current) {
      _goalAmbient.set(theme.ambientColor);
      ambientRef.current.color.lerp(_goalAmbient, t);
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        theme.ambientIntensity,
        t
      );
    }
    if (hemiRef.current) {
      _goalHemiSky.set(theme.hemiSky);
      _goalHemiGround.set(theme.hemiGround);
      hemiRef.current.color.lerp(_goalHemiSky, t);
      hemiRef.current.groundColor.lerp(_goalHemiGround, t);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        theme.hemiIntensity,
        t
      );
    }
    if (sunRef.current) {
      _goalSunColor.set(theme.sunColor);
      _goalSunPos.set(...theme.sunPosition);
      sunRef.current.color.lerp(_goalSunColor, t);
      sunRef.current.position.lerp(_goalSunPos, t);
      sunRef.current.intensity = THREE.MathUtils.lerp(
        sunRef.current.intensity,
        theme.sunIntensity,
        t
      );
    }
    if (rimRef.current) {
      _goalRim.set(theme.rimColor);
      rimRef.current.color.lerp(_goalRim, t);
      rimRef.current.intensity = THREE.MathUtils.lerp(
        rimRef.current.intensity,
        theme.rimIntensity,
        t
      );
    }
    if (bounceRef.current) {
      _goalBounce.set(theme.bounceColor);
      bounceRef.current.color.lerp(_goalBounce, t);
      bounceRef.current.intensity = THREE.MathUtils.lerp(
        bounceRef.current.intensity,
        theme.bounceIntensity,
        t
      );
    }
  });

  const shadowSize = lowPerf ? 1024 : 2048;

  return (
    <>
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
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-near={3}
        shadow-camera-far={48}
        shadow-camera-left={-13.5}
        shadow-camera-right={13.5}
        shadow-camera-top={18.5}
        shadow-camera-bottom={-4.5}
        shadow-bias={-0.00025}
        shadow-normalBias={0.022}
      />
      <directionalLight
        ref={rimRef}
        position={[-14, 12, -16]}
        intensity={theme.rimIntensity}
        color={theme.rimColor}
      />
      <directionalLight
        ref={bounceRef}
        position={[4, -14, 12]}
        intensity={theme.bounceIntensity}
        color={theme.bounceColor}
      />
    </>
  );
}

export function FamilyWorld3D({
  persons,
  unions,
  unionChildren,
  treeLayout,
  terraceLayout,
  chronology,
  mode,
  mood,
  personPanelOpen,
  timelineActive,
  timelineYear,
  timelinePlaying,
  storyCountsByPersonId,
  egoPersonId,
  selectedPersonId,
  magnetPersonId,
  kinshipHighlightPersonIds,
  kinshipHighlightUnionIds,
  flightCommand,
  onMagnetSnap,
  onFirstGesture,
  onSelectPerson,
  onSelectBranch,
}: FamilyWorld3DProps) {
  const [dpr, setDpr] = useState(1.35);
  const [lowPerf, setLowPerf] = useState(false);
  const [perfEnabled, setPerfEnabled] = useState(false);
  const perfPillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('perf') === '1') setPerfEnabled(true);
      if (window.innerWidth < 640) {
        setDpr(1.1);
      }
    }
    return () => {
      disposeProceduralPbrMaps();
    };
  }, []);

  const handlePerfSample = useCallback((snap: PerfSnapshot) => {
    if (!perfPillRef.current) return;
    perfPillRef.current.textContent = `FPS ${snap.fps}  ·  Draw ${snap.calls}  ·  Tris ${(snap.triangles / 1000).toFixed(1)}k  ·  Geom ${snap.geometries}  ·  Tex ${snap.textures}`;
  }, []);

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
  const activeLayout = mode === 'terrace' ? terraceLayout : treeLayout;

  return (
    <div
      className="relative h-full w-full select-none transition-colors duration-700"
      style={{ backgroundColor: theme.horizonHex }}
    >
      <Canvas
        shadows
        dpr={dpr}
        camera={{ position: [4.2, 11.4, 27.5], fov: 38, near: 0.25, far: 210 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: theme.exposure,
        }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = true;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
        }}
      >
        <PerformanceMonitor
          onIncline={() => {
            setDpr((prev) => Math.min(1.6, Number((prev + 0.15).toFixed(2))));
            setLowPerf(false);
          }}
          onDecline={() => {
            setDpr(1.0);
            setLowPerf(true);
          }}
        />

        <AtmosphericSkyDome mood={mood} />
        <StudioEnvironmentIBL mood={mood} />
        <LightingRig mood={mood} lowPerf={lowPerf} />

        <TreeSculpture3D
          persons={persons}
          unions={unions}
          unionChildren={unionChildren}
          treeLayout={treeLayout}
          terraceLayout={terraceLayout}
          chronology={chronology}
          mode={mode}
          mood={mood}
          lowPerfMode={lowPerf}
          timelineActive={timelineActive}
          timelineYear={timelineYear}
          storyCountsByPersonId={storyCountsByPersonId}
          kinshipLabelsById={kinshipLabelsById}
          egoPersonId={egoPersonId}
          selectedPersonId={selectedPersonId}
          magnetPersonId={magnetPersonId}
          kinshipHighlightPersonIds={kinshipHighlightPersonIds}
          kinshipHighlightUnionIds={kinshipHighlightUnionIds}
          onSelectPerson={onSelectPerson}
          onSelectBranch={onSelectBranch}
        />

        <DroneCameraRig
          layout={activeLayout}
          mode={mode}
          personPanelOpen={personPanelOpen}
          flightCommand={flightCommand}
          timelineActive={timelineActive}
          timelineYear={timelineYear}
          timelinePlaying={timelinePlaying}
          timelineAppearYears={chronology.personAppearYear}
          onMagnetSnap={onMagnetSnap}
          onFirstGesture={onFirstGesture}
        />

        <CinematicPostProcessing mood={mood} lowPerf={lowPerf} />
        <PerfDiagnosticsProbe enabled={perfEnabled} onSample={handlePerfSample} />
      </Canvas>

      {/* Hidden `?perf=1` live WebGL diagnostics pill */}
      {perfEnabled && (
        <div
          ref={perfPillRef}
          data-testid="perf-diagnostics-hud"
          className="pointer-events-none fixed top-20 left-4 z-50 rounded-full border border-[#C9A462]/40 bg-[#171310]/88 px-3 py-1 font-mono text-[10px] font-medium tracking-wide text-[#E5C17B] backdrop-blur-md"
        >
          FPS —  ·  Draw —  ·  Tris —
        </div>
      )}
    </div>
  );
}
