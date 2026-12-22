'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useHeirloomMonolithClone } from '@/components/world3d/BlenderModels';
import { createPersonPlaqueTexture } from '@/components/world3d/plaque-texture';
import type { PersonBlock3DLayout, SculptureLayoutMode } from '@/lib/graph/layout3d';
import type { Person } from '@/types/domain';

const _targetVec = new THREE.Vector3();
const _localHit = new THREE.Vector3();
const _toCard = new THREE.Vector3();
const _toSelected = new THREE.Vector3();
const _selectedPos = new THREE.Vector3();

// Shared 2-quad stepped-Z Layer 4 geometry across all 13 cards (1 draw call per card!):
// - Upper portrait quad recessed at z = -0.042 behind the real 3D bevelled passe-partout cutout!
// - Lower cartel typography quad flush on the passe-partout at z = -0.012!
let _sharedSteppedPlaqueGeo: THREE.BufferGeometry | null = null;
let _sharedGlassGeo: THREE.PlaneGeometry | null = null;

function getSharedSteppedPlaqueGeometry(): THREE.BufferGeometry {
  if (_sharedSteppedPlaqueGeo) return _sharedSteppedPlaqueGeo;
  const g = new THREE.BufferGeometry();

  // Upper portrait quad: x ∈ [-0.54, +0.54], y ∈ [-0.09, +0.79], z = -0.042, v ∈ [0.418, 1.0]
  // Lower cartel quad:   x ∈ [-0.56, +0.56], y ∈ [-0.745, -0.065], z = -0.012, v ∈ [0.0, 0.412]
  const positions = new Float32Array([
    // Upper portrait quad (2 tris)
    -0.54, -0.09, -0.042,
     0.54, -0.09, -0.042,
     0.54,  0.79, -0.042,
    -0.54, -0.09, -0.042,
     0.54,  0.79, -0.042,
    -0.54,  0.79, -0.042,
    // Lower cartel quad (2 tris) — flush inside the brass rabbet with zero edge gaps!
    -0.58, -0.80, -0.012,
     0.58, -0.80, -0.012,
     0.58, -0.06, -0.012,
    -0.58, -0.80, -0.012,
     0.58, -0.06, -0.012,
    -0.58, -0.06, -0.012,
  ]);

  const normals = new Float32Array([
    0, 0, 1,  0, 0, 1,  0, 0, 1,
    0, 0, 1,  0, 0, 1,  0, 0, 1,
    0, 0, 1,  0, 0, 1,  0, 0, 1,
    0, 0, 1,  0, 0, 1,  0, 0, 1,
  ]);

  const uvs = new Float32Array([
    // Upper portrait UV (y = 0..396 => v = 1.0..0.418)
    0, 0.418,  1, 0.418,  1, 1.0,
    0, 0.418,  1, 1.0,    0, 1.0,
    // Lower cartel UV (y = 400..680 => v = 0.412..0.0)
    0, 0.0,    1, 0.0,    1, 0.412,
    0, 0.0,    1, 0.412,  0, 0.412,
  ]);

  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  _sharedSteppedPlaqueGeo = g;
  return g;
}

function getSharedGlassGeometry(): THREE.PlaneGeometry {
  if (_sharedGlassGeo) return _sharedGlassGeo;
  _sharedGlassGeo = new THREE.PlaneGeometry(1.16, 1.60);
  return _sharedGlassGeo;
}

interface PersonBlock3DProps {
  person: Person;
  treeLayout?: PersonBlock3DLayout;
  terraceLayout?: PersonBlock3DLayout;
  morphRef: React.MutableRefObject<number>;
  mode: SculptureLayoutMode;
  timelineProgress?: number;
  storyCount: number;
  kinshipLabel?: string;
  isEgo: boolean;
  isSelected: boolean;
  isMagnetFocused: boolean;
  selectedPersonPosition?: [number, number, number] | null;
  isDarkMood: boolean;
  kinshipMode: boolean;
  isOnKinshipPath: boolean;
  onSelectPerson: (personId: string) => void;
}

/**
 * 5-Layer Physical Museum Portrait Frame (`1.32 × 1.76`, shared GLB geometry):
 * 1. Sculpted bevelled brushed-brass frame molding + inner arch fillet (`Mat_BrushedBrass`, baked AO)
 * 2. Chamfered dark walnut cabinet back & sides + rear-bottom brass cup (`Mat_DarkWalnut`, baked AO)
 * 3. Physically recessed 3D cotton-rag passe-partout with 45° bevelled arch cutout (`Mat_ArchivalPaper`, baked AO)
 * 4. Stepped-Z deep-set full-bleed portrait (`z = -0.042`, true 3D parallax!) + lower cartel (`z = -0.012`)
 * 5. Anti-reflective museum glass (`z = +0.014`, `clearcoat: 0.9`, `opacity: 0.06`, crystal-clear head-on!)
 */
export function PersonBlock3D({
  person,
  treeLayout,
  terraceLayout,
  morphRef,
  mode,
  timelineProgress = 1,
  storyCount,
  kinshipLabel,
  isEgo,
  isSelected,
  isMagnetFocused,
  selectedPersonPosition,
  isDarkMood,
  kinshipMode,
  isOnKinshipPath,
  onSelectPerson,
}: PersonBlock3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const tiltGroupRef = useRef<THREE.Group>(null);
  const plaqueMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const glassMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const [hovered, setHovered] = useState(false);
  const hoverTiltRef = useRef({ rx: 0, ry: 0 });
  const spawnScaleRef = useRef(0.18);
  const occlusionOpacityRef = useRef(1);

  const primary = treeLayout ?? terraceLayout;
  const secondary = terraceLayout ?? treeLayout;
  const generation = primary?.generation ?? 0;

  const dimmed = kinshipMode && !isOnKinshipPath;
  const highlighted = kinshipMode && isOnKinshipPath;
  const active = isSelected || isMagnetFocused || highlighted;

  const { root: monolithRoot, materialsByName } = useHeirloomMonolithClone();
  const plaqueGeo = useMemo(() => getSharedSteppedPlaqueGeometry(), []);
  const glassGeo = useMemo(() => getSharedGlassGeometry(), []);

  const plaqueTexture = useMemo(
    () =>
      createPersonPlaqueTexture({
        person,
        generation,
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
      generation,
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
    if (typeof document === 'undefined' || !hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  // Preserve GLB Cycles-baked PBR maps & aoMap; strip faulty metallic channel on dielectrics!
  useEffect(() => {
    for (const m of materialsByName.get('Mat_BrushedBrass') ?? []) {
      m.color.set(active || hovered || isEgo ? '#F1D48F' : '#CFA85C');
      m.metalnessMap = null;
      m.metalness = 0.90;
      m.roughness = 0.28;
      m.envMapIntensity = 1.15;
      m.aoMapIntensity = 0.85;
      m.emissive.set(active || hovered ? '#C99B49' : '#000000');
      m.emissiveIntensity = isSelected
        ? 0.26
        : highlighted
          ? 0.32
          : isMagnetFocused
            ? 0.18
            : hovered
              ? 0.14
              : 0;
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.26 : 1;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_DarkWalnut') ?? []) {
      m.color.set(isDarkMood ? '#88705C' : '#B89B82');
      m.metalnessMap = null;
      m.metalness = 0.0;
      m.roughness = 0.68;
      m.envMapIntensity = 0.35;
      m.aoMapIntensity = 0.90;
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.26 : 1;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_ArchivalPaper') ?? []) {
      m.color.set(isDarkMood ? '#232B37' : active ? '#FFFDF8' : '#F4EEE2');
      m.metalnessMap = null;
      m.metalness = 0.0;
      m.roughness = 0.94;
      m.envMapIntensity = 0.25;
      m.aoMapIntensity = isDarkMood ? 0.95 : 0.88;
      m.transparent = dimmed;
      m.opacity = dimmed ? 0.26 : 1;
      m.needsUpdate = true;
    }
  }, [
    materialsByName,
    isDarkMood,
    active,
    isSelected,
    isMagnetFocused,
    highlighted,
    hovered,
    isEgo,
    dimmed,
  ]);

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!groupRef.current) return;
    _localHit.copy(e.point);
    groupRef.current.worldToLocal(_localHit);
    const nx = THREE.MathUtils.clamp(_localHit.x / 0.66, -1, 1);
    const ny = THREE.MathUtils.clamp(_localHit.y / 0.88, -1, 1);
    const maxTilt = THREE.MathUtils.degToRad(2.6);
    hoverTiltRef.current.rx = -ny * maxTilt;
    hoverTiltRef.current.ry = nx * maxTilt;
  };

  useFrame((state, rawDelta) => {
    const g = groupRef.current;
    const tg = tiltGroupRef.current;
    if (!g || !tg || !primary || !secondary) return;
    const delta = Math.min(0.05, rawDelta);
    const t = 1 - Math.exp(-delta * 8.5);

    const rawMorph = morphRef.current;
    const staggerOffset = generation * 0.075;
    const morphClamped = THREE.MathUtils.clamp(
      (rawMorph - staggerOffset * (mode === 'terrace' ? 1 : -0.25)) /
        Math.max(0.48, 1 - staggerOffset * 0.35),
      0,
      1
    );

    const rotGoal = THREE.MathUtils.lerp(
      primary.rotationY,
      secondary.rotationY,
      morphClamped
    );
    const arcLift = Math.sin(morphClamped * Math.PI) * 0.30;
    const activeLift = isSelected ? 0.085 : hovered || isMagnetFocused ? 0.042 : 0;
    const forwardPush = isSelected ? 0.14 : hovered ? 0.06 : 0;
    const breathe =
      Math.sin(state.clock.elapsedTime * 1.1 + primary.position[0] * 0.6) * 0.010;

    const nx = Math.sin(rotGoal);
    const nz = Math.cos(rotGoal);

    _targetVec.set(
      THREE.MathUtils.lerp(primary.position[0], secondary.position[0], morphClamped) +
        nx * forwardPush,
      THREE.MathUtils.lerp(primary.position[1], secondary.position[1], morphClamped) +
        arcLift +
        activeLift +
        breathe,
      THREE.MathUtils.lerp(primary.position[2], secondary.position[2], morphClamped) +
        nz * forwardPush
    );
    g.position.lerp(_targetVec, t);
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, rotGoal, t);

    const goalRx = hovered ? hoverTiltRef.current.rx : 0;
    const goalRy = hovered ? hoverTiltRef.current.ry : 0;
    tg.rotation.x = THREE.MathUtils.lerp(tg.rotation.x, goalRx, t);
    tg.rotation.y = THREE.MathUtils.lerp(tg.rotation.y, goalRy, t);

    let occTarget = 1;
    let occScale = 1;
    if (mode === 'terrace' && selectedPersonPosition && !isSelected) {
      _selectedPos.set(
        selectedPersonPosition[0],
        selectedPersonPosition[1],
        selectedPersonPosition[2]
      );
      _toSelected.subVectors(_selectedPos, state.camera.position);
      _toCard.subVectors(g.position, state.camera.position);
      const selDist = _toSelected.length();
      const cardDist = _toCard.length();
      if (selDist > 0.1 && cardDist > 0.1 && cardDist < selDist - 1.65) {
        const dot = _toSelected.normalize().dot(_toCard.normalize());
        if (dot > 0.88) {
          occTarget = 0.2;
          occScale = 0.88;
        }
      }
    }

    occlusionOpacityRef.current = THREE.MathUtils.lerp(
      occlusionOpacityRef.current,
      occTarget,
      t
    );

    const isVisible = timelineProgress > 0.01;
    g.visible = isVisible;

    const tlScale = isVisible
      ? timelineProgress < 1
        ? 0.01 + Math.pow(timelineProgress, 0.72) * 0.99
        : 1
      : 0.0001;
    const hoverScale = isSelected ? 1.032 : hovered || isMagnetFocused ? 1.018 : 1;
    spawnScaleRef.current = THREE.MathUtils.lerp(
      spawnScaleRef.current,
      hoverScale * tlScale * occScale,
      t
    );
    g.scale.setScalar(spawnScaleRef.current);

    if (plaqueMatRef.current) {
      const targetOp = (dimmed ? 0.3 : 1) * occlusionOpacityRef.current;
      plaqueMatRef.current.opacity = targetOp;
      plaqueMatRef.current.transparent = targetOp < 0.99;
    }
    if (glassMatRef.current) {
      glassMatRef.current.opacity =
        (dimmed ? 0.015 : 0.06) * occlusionOpacityRef.current;
    }
  });

  if (!primary) return null;

  return (
    <group
      ref={groupRef}
      position={primary.position}
      rotation={[0, primary.rotationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerMove={handlePointerMove}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelectPerson(person.id);
      }}
    >
      <group ref={tiltGroupRef}>
        {/* Layers 1, 2, 3: Blender 5.3 sculpted brass bezel, dark walnut casing, & 3D arch passe-partout */}
        <primitive object={monolithRoot} />

        {/* Layer 4: Stepped-Z deep-set portrait (z=-0.042) + lower cartel typography (z=-0.012) */}
        <mesh geometry={plaqueGeo} renderOrder={1}>
          <meshStandardMaterial
            ref={plaqueMatRef}
            map={plaqueTexture}
            emissiveMap={plaqueTexture}
            emissive={isDarkMood ? '#FFF8EC' : '#000000'}
            emissiveIntensity={isDarkMood ? 0.58 : 0}
            roughness={isDarkMood ? 0.42 : 0.88}
            metalness={0.0}
            envMapIntensity={0.22}
            side={THREE.DoubleSide}
            transparent={false}
            opacity={1}
          />
        </mesh>

        {/* Layer 5: Anti-reflective museum glass pane (z=+0.014, crystal clear head-on!) */}
        <mesh geometry={glassGeo} position={[0, 0, 0.014]} renderOrder={3}>
          <meshPhysicalMaterial
            ref={glassMatRef}
            color="#FFFFFF"
            transparent
            opacity={0.06}
            roughness={0.06}
            metalness={0.0}
            clearcoat={0.9}
            clearcoatRoughness={0.05}
            envMapIntensity={0.62}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
