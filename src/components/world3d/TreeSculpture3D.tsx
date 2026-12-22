'use client';

import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  AncientTrunkModel,
  CanopyClusters3D,
  SanctuaryIslandModel,
} from '@/components/world3d/BlenderModels';
import { BokehAtmosphereParticles } from '@/components/world3d/atmosphere/BokehAtmosphereParticles';
import { FiligreeUnionBridge3D } from '@/components/world3d/FiligreeUnionBridge3D';
import { PersonBlock3D } from '@/components/world3d/PersonBlock3D';
import {
  buildFlutedBranchGeometry,
  TaperedBranchMesh,
} from '@/components/world3d/TaperedBranchMesh';
import {
  ACTIVE_GOLD_ACCENT,
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import { getProceduralPbrMaps } from '@/lib/textures/pbr-materials';
import type {
  BranchTube3DLayout,
  SculptureLayoutMode,
  TimelineChronology,
  World3DLayoutResult,
} from '@/lib/graph/layout3d';
import type { Person, Union, UnionChild } from '@/types/domain';

interface TreeSculpture3DProps {
  persons: Person[];
  unions: Union[];
  unionChildren: UnionChild[];
  treeLayout: World3DLayoutResult;
  terraceLayout: World3DLayoutResult;
  chronology: TimelineChronology;
  mode: SculptureLayoutMode;
  mood: SceneMood;
  lowPerfMode: boolean;
  timelineActive: boolean;
  timelineYear: number;
  storyCountsByPersonId: Map<string, number>;
  kinshipLabelsById: Map<string, string>;
  egoPersonId: string;
  selectedPersonId: string | null;
  magnetPersonId: string | null;
  kinshipHighlightPersonIds: Set<string> | null;
  kinshipHighlightUnionIds: Set<string> | null;
  onSelectPerson: (personId: string) => void;
  onSelectBranch: (branch: BranchTube3DLayout) => void;
}

function computeBloomProgress(
  timelineActive: boolean,
  timelineYear: number,
  appearYear: number
): number {
  if (!timelineActive) return 1;
  return THREE.MathUtils.clamp((timelineYear - appearYear + 1.2) / 1.8, 0, 1);
}

/**
 * Merges all static decorative canopy boughs & root boughs into 1 single draw call
 * (cuts ~23 draw calls down to 1!).
 */
function MergedStaticBoughs({
  branches,
  color,
  morphRef,
}: {
  branches: BranchTube3DLayout[];
  color: string;
  morphRef: React.MutableRefObject<number>;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const barkMaps = useMemo(() => getProceduralPbrMaps('bark'), []);

  const geometry = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (const b of branches) {
      const g = buildFlutedBranchGeometry(
        b.points,
        b.startRadius,
        b.endRadius,
        b.isCanopyBough ? 14 : 16,
        6,
        0.04
      );
      const nonIdx = g.index ? g.toNonIndexed() : g;
      nonIdx.deleteAttribute('aCurveT');
      parts.push(nonIdx);
      if (nonIdx !== g) g.dispose();
    }
    if (parts.length === 0) return null;
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    return merged;
  }, [branches]);

  useEffect(() => {
    return () => {
      geometry?.dispose();
    };
  }, [geometry]);

  useFrame(() => {
    if (!meshRef.current) return;
    const w = Math.max(0, 1 - morphRef.current);
    meshRef.current.visible = w > 0.01;
    meshRef.current.scale.setScalar(Math.max(0.0001, w));
  });

  if (!geometry) return null;

  return (
    <mesh ref={meshRef} geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        color={color}
        map={barkMaps.map}
        normalMap={barkMaps.normalMap}
        normalScale={new THREE.Vector2(0.85, 0.85)}
        roughnessMap={barkMaps.roughnessMap}
        roughness={0.86}
        metalness={0.02}
      />
    </mesh>
  );
}

export function TreeSculpture3D({
  persons,
  unions,
  unionChildren,
  treeLayout,
  terraceLayout,
  chronology,
  mode,
  mood,
  lowPerfMode,
  timelineActive,
  timelineYear,
  storyCountsByPersonId,
  kinshipLabelsById,
  egoPersonId,
  selectedPersonId,
  magnetPersonId,
  kinshipHighlightPersonIds,
  kinshipHighlightUnionIds,
  onSelectPerson,
  onSelectBranch,
}: TreeSculpture3DProps) {
  const theme = MOOD_THEMES[mood];
  const kinshipMode = Boolean(
    kinshipHighlightPersonIds && kinshipHighlightPersonIds.size > 0
  );

  // Shared mutable morph progress ref: 0 = Tree, 1 = Terraces (ZERO setState in useFrame!)
  const morphRef = useRef(mode === 'terrace' ? 1 : 0);
  const treeGroupRef = useRef<THREE.Group>(null);
  const terraceGroupRef = useRef<THREE.Group>(null);

  useFrame((_state, rawDelta) => {
    const target = mode === 'terrace' ? 1 : 0;
    const prev = morphRef.current;
    if (Math.abs(target - prev) > 0.002) {
      const next = THREE.MathUtils.lerp(
        prev,
        target,
        1 - Math.exp(-Math.min(0.05, rawDelta) * 5.8)
      );
      morphRef.current = Math.abs(target - next) < 0.0025 ? target : next;
    }

    const wTree = Math.max(0, 1 - morphRef.current);
    const wTerrace = Math.max(0, morphRef.current);
    if (treeGroupRef.current) treeGroupRef.current.visible = wTree > 0.01;
    if (terraceGroupRef.current) {
      terraceGroupRef.current.visible = wTerrace > 0.01;
      terraceGroupRef.current.scale.set(1, Math.max(0.001, wTerrace), 1);
    }
  });

  const activeFocusId = selectedPersonId ?? magnetPersonId;
  const activeFocusGen = activeFocusId
    ? treeLayout.persons.get(activeFocusId)?.generation ?? null
    : null;

  const selectedPersonPosition = useMemo(() => {
    if (!selectedPersonId) return null;
    const layout = mode === 'terrace' ? terraceLayout : treeLayout;
    return layout.persons.get(selectedPersonId)?.position ?? null;
  }, [selectedPersonId, mode, terraceLayout, treeLayout]);

  const magnetConnectedUnionIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusId || kinshipMode) return set;
    for (const u of unions) {
      if (u.partnerIds.includes(activeFocusId)) set.add(u.id);
    }
    for (const uc of unionChildren) {
      if (uc.childId === activeFocusId) set.add(uc.unionId);
    }
    return set;
  }, [activeFocusId, kinshipMode, unions, unionChildren]);

  const travertineMaps = useMemo(() => getProceduralPbrMaps('travertine'), []);
  const brassMaps = useMemo(() => getProceduralPbrMaps('brass'), []);

  const plinthRadius = Math.max(10.8, treeLayout.boundsRadius + 0.6);
  const trunkTopY = 3.45 + treeLayout.maxGeneration * 3.15;

  const { staticBoughs, interactivePairs } = useMemo(() => {
    const terraceById = new Map(terraceLayout.branches.map((b) => [b.id, b]));
    const staticList: BranchTube3DLayout[] = [];
    const pairs: Array<{
      id: string;
      treeB: BranchTube3DLayout;
      terraceB?: BranchTube3DLayout;
    }> = [];

    for (const b of treeLayout.branches) {
      if (b.isTrunk) continue;
      if (b.isCanopyBough || b.id.startsWith('root_bough_')) {
        staticList.push(b);
      } else {
        pairs.push({ id: b.id, treeB: b, terraceB: terraceById.get(b.id) });
      }
    }
    return { staticBoughs: staticList, interactivePairs: pairs };
  }, [treeLayout.branches, terraceLayout.branches]);

  const leafTimelineProgress = useMemo(() => {
    if (!timelineActive) return undefined;
    const minGenYear = chronology.minYear;
    return treeLayout.leaves.map((leaf) =>
      computeBloomProgress(true, timelineYear, minGenYear + leaf.generation * 20)
    );
  }, [timelineActive, timelineYear, chronology.minYear, treeLayout.leaves]);

  return (
    <group>
      {/* 1. Sculpted Honed-Travertine Sanctuary Island, Trunk & Merged Boughs */}
      <group ref={treeGroupRef}>
        <Suspense fallback={null}>
          <SanctuaryIslandModel
            radius={plinthRadius}
            mood={mood}
            morphRef={morphRef}
          />
          <AncientTrunkModel
            trunkTopY={trunkTopY}
            mood={mood}
            morphRef={morphRef}
          />
        </Suspense>

        <MergedStaticBoughs
          branches={staticBoughs}
          color={theme.trunkHex}
          morphRef={morphRef}
        />

        {/* Static single-bake ContactShadows (frames=1 -> zero per-frame shadow pass!) */}
        <ContactShadows
          frames={1}
          resolution={256}
          position={[0, 0.088, 0]}
          opacity={theme.contactShadowOpacity}
          scale={plinthRadius * 2.05}
          blur={2.0}
          far={18}
          color={theme.contactShadowColor}
        />
      </group>

      {/* 2. Sleek Floating Honed-Travertine & Brass Gallery Terraces */}
      <group ref={terraceGroupRef} visible={mode === 'terrace'}>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -0.38, 0]}
          receiveShadow
        >
          <circleGeometry args={[72, 48]} />
          <meshStandardMaterial color={theme.floorHex} roughness={0.94} />
        </mesh>
        {terraceLayout.terraces.map((step) => {
          const isActiveGen = activeFocusGen === step.generation;
          return (
            <group
              key={`terrace_${step.generation}`}
              position={[0, step.y, step.z]}
            >
              <RoundedBox
                args={[step.width, 0.1, step.depth]}
                radius={0.035}
                smoothness={2}
                receiveShadow
                castShadow
              >
                <meshStandardMaterial
                  color={theme.plinthHex}
                  map={travertineMaps.map}
                  normalMap={travertineMaps.normalMap}
                  normalScale={new THREE.Vector2(0.2, 0.2)}
                  roughnessMap={travertineMaps.roughnessMap}
                  roughness={0.86}
                  metalness={0.02}
                />
              </RoundedBox>
              <mesh position={[0, 0, step.depth * 0.5 + 0.01]}>
                <boxGeometry args={[step.width + 0.01, 0.022, 0.018]} />
                <meshStandardMaterial
                  color={isActiveGen ? '#E5C17B' : '#C2A05E'}
                  map={brassMaps.map}
                  emissive={isActiveGen ? '#C99B49' : '#000000'}
                  emissiveIntensity={isActiveGen ? 0.55 : 0}
                  metalness={0.88}
                  roughness={0.28}
                />
              </mesh>
            </group>
          );
        })}
        <ContactShadows
          frames={1}
          resolution={256}
          position={[0, -0.34, 0]}
          opacity={theme.contactShadowOpacity}
          scale={44}
          blur={2.0}
          far={20}
          color={theme.contactShadowColor}
        />
      </group>

      {/* 3. Interactive Parent→Child Branches (strict rear-bottom sockets, 1 draw call each) */}
      {interactivePairs.map(({ id, treeB, terraceB }) => {
        const appearYear = treeB.toPersonId
          ? chronology.personAppearYear.get(treeB.toPersonId) ?? chronology.minYear
          : treeB.fromUnionId
            ? chronology.unionAppearYear.get(treeB.fromUnionId) ?? chronology.minYear
            : chronology.minYear;
        const tlVis = computeBloomProgress(timelineActive, timelineYear, appearYear);
        if (tlVis <= 0.01) return null;

        const unionOnPath = treeB.fromUnionId
          ? kinshipHighlightUnionIds?.has(treeB.fromUnionId) ?? false
          : false;
        const personOnPath = treeB.toPersonId
          ? kinshipHighlightPersonIds?.has(treeB.toPersonId) ?? false
          : false;
        const highlighted =
          kinshipMode &&
          ((treeB.fromUnionId && treeB.toPersonId && unionOnPath && personOnPath) ||
            (treeB.fromUnionId && !treeB.toPersonId && unionOnPath));

        const isMagnetBranch =
          !kinshipMode &&
          Boolean(
            activeFocusId &&
              (treeB.toPersonId === activeFocusId ||
                (treeB.fromUnionId &&
                  magnetConnectedUnionIds.has(treeB.fromUnionId) &&
                  (!treeB.toPersonId ||
                    unions
                      .find((u) => u.id === treeB.fromUnionId)
                      ?.partnerIds.includes(activeFocusId))))
          );

        return (
          <TaperedBranchMesh
            key={id}
            treePoints={treeB.points}
            terracePoints={terraceB?.points}
            startRadius={treeB.startRadius}
            endRadius={treeB.endRadius}
            terraceStartRadius={terraceB?.startRadius}
            terraceEndRadius={terraceB?.endRadius}
            morphRef={morphRef}
            baseColor={theme.branchHex}
            accentColor={ACTIVE_GOLD_ACCENT.vivid}
            highlighted={Boolean(highlighted)}
            magnetActive={isMagnetBranch}
            dimmed={kinshipMode && !highlighted}
            visibleScale={tlVis}
            onClick={() => onSelectBranch(treeB)}
          />
        );
      })}

      {/* 4. Low-Set Symmetrical Brushed-Brass Union Clasps (1 draw call each!) */}
      {unions.map((u) => {
        const treeU = treeLayout.unions.get(u.id);
        const terraceU = terraceLayout.unions.get(u.id);
        if (!treeU && !terraceU) return null;

        const isOnPath = kinshipHighlightUnionIds?.has(u.id) ?? false;
        const isMagnetUnion = magnetConnectedUnionIds.has(u.id);
        const dimmed = kinshipMode && !isOnPath;
        const uAppear = chronology.unionAppearYear.get(u.id) ?? chronology.minYear;
        const tlProgress = computeBloomProgress(timelineActive, timelineYear, uAppear);

        const handleUnionClick = () => {
          if (u.partnerIds.length === 0) return;
          const nextPartner =
            activeFocusId && u.partnerIds.includes(activeFocusId)
              ? u.partnerIds.find((pid) => pid !== activeFocusId) ?? u.partnerIds[0]
              : u.partnerIds[0];
          onSelectPerson(nextPartner);
        };

        return (
          <FiligreeUnionBridge3D
            key={u.id}
            union={u}
            treeLayout={treeU}
            terraceLayout={terraceU}
            morphRef={morphRef}
            timelineProgress={tlProgress}
            highlighted={Boolean((isOnPath && kinshipMode) || isMagnetUnion)}
            dimmed={dimmed}
            isDarkMood={theme.isDark}
            onClick={handleUnionClick}
          />
        );
      })}

      {/* 5. Vertical 3:4 Museum Portrait Cards */}
      <Suspense fallback={null}>
        {persons.map((p) => {
          const pTree = treeLayout.persons.get(p.id);
          const pTerrace = terraceLayout.persons.get(p.id);
          if (!pTree && !pTerrace) return null;
          const pAppear = chronology.personAppearYear.get(p.id) ?? chronology.minYear;
          const tlProgress = computeBloomProgress(timelineActive, timelineYear, pAppear);

          return (
            <PersonBlock3D
              key={p.id}
              person={p}
              treeLayout={pTree}
              terraceLayout={pTerrace}
              morphRef={morphRef}
              mode={mode}
              timelineProgress={tlProgress}
              storyCount={storyCountsByPersonId.get(p.id) ?? 0}
              kinshipLabel={kinshipLabelsById.get(p.id)}
              isEgo={p.id === egoPersonId}
              isSelected={p.id === selectedPersonId}
              isMagnetFocused={p.id === magnetPersonId}
              selectedPersonPosition={selectedPersonPosition}
              isDarkMood={theme.isDark}
              kinshipMode={kinshipMode}
              isOnKinshipPath={kinshipHighlightPersonIds?.has(p.id) ?? false}
              onSelectPerson={onSelectPerson}
            />
          );
        })}
      </Suspense>

      {/* 6. Instanced Volumetric Botanical Canopy (2 draw calls total!) */}
      <Suspense fallback={null}>
        <CanopyClusters3D
          leaves={treeLayout.leaves}
          mood={mood}
          morphRef={morphRef}
          timelineProgressByIndex={leafTimelineProgress}
        />
      </Suspense>

      {/* 7. Soft Film-Grade GLSL Bokeh Atmosphere Particles (adaptive count) */}
      <BokehAtmosphereParticles
        radius={plinthRadius}
        particleColor={theme.particleColor}
        isDark={theme.isDark}
        count={lowPerfMode ? 64 : 130}
      />
    </group>
  );
}
