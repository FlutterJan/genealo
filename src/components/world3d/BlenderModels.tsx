'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';
import { getProceduralPbrMaps } from '@/lib/textures/pbr-materials';
import type { LeafBud3DLayout } from '@/lib/graph/layout3d';

const ISLAND_URL = '/models/sanctuary-island.glb?v=6.0';
const TRUNK_URL = '/models/ancient-trunk.glb?v=6.0';
const MONOLITH_URL = '/models/heirloom-monolith.glb?v=6.0';

export interface ClonedBlenderAsset {
  root: THREE.Group;
  materialsByName: Map<string, THREE.MeshStandardMaterial[]>;
  disposeMaterials: () => void;
}

/**
 * Clones a loaded GLTF hierarchy while SHARING all underlying BufferGeometries
 * across instances and disposing cloned materials cleanly on unmount.
 */
export function cloneBlenderSceneWithMaterials(
  source: THREE.Object3D
): ClonedBlenderAsset {
  const root = source.clone(true) as THREE.Group;
  const materialsByName = new Map<string, THREE.MeshStandardMaterial[]>();
  const allCloned: THREE.Material[] = [];

  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      const mesh = node as THREE.Mesh;
      mesh.castShadow = false;
      mesh.receiveShadow = true;

      const registerMat = (m: THREE.Material): THREE.Material => {
        const cloned = m.clone();
        allCloned.push(cloned);
        if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = cloned as THREE.MeshStandardMaterial;
          const list = materialsByName.get(std.name) ?? [];
          list.push(std);
          materialsByName.set(std.name, list);
        }
        return cloned;
      };

      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map(registerMat);
      } else if (mesh.material) {
        mesh.material = registerMat(mesh.material);
      }
    }
  });

  return {
    root,
    materialsByName,
    disposeMaterials: () => {
      for (const mat of allCloned) mat.dispose();
    },
  };
}

/**
 * Builds a single curved bi-planar 3D botanical frond card (two crossed, gently bowed
 * 2×2 quad ribbons = 16 tris total) so foliage never appears as a flat plane from any angle.
 */
function createCurvedFoliageCardGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addCurvedRibbon = (yawRad: number, pitchRad: number, xOffset: number) => {
    const segsX = 2;
    const segsY = 2;
    const w = 1.08;
    const h = 1.12;
    const baseVertex = positions.length / 3;
    const euler = new THREE.Euler(pitchRad, yawRad, 0, 'YXZ');
    const q = new THREE.Quaternion().setFromEuler(euler);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();

    for (let iy = 0; iy <= segsY; iy++) {
      const ty = iy / segsY;
      const ly = (ty - 0.5) * h;
      for (let ix = 0; ix <= segsX; ix++) {
        const tx = ix / segsX;
        const lx = (tx - 0.5) * w;
        // Organic cupping & gentle longitudinal arch so light wraps across the twig card
        const archZ = -Math.pow(tx - 0.5, 2) * 0.28 - Math.pow(ty - 0.35, 2) * 0.22 + 0.08;
        v.set(lx, ly, archZ).applyQuaternion(q);
        v.x += xOffset;
        positions.push(v.x, v.y, v.z);
        n.set(-(tx - 0.5) * 0.45, 0.25, 1).normalize().applyQuaternion(q);
        normals.push(n.x, n.y, n.z);
        uvs.push(tx, ty);
      }
    }

    const row = segsX + 1;
    for (let iy = 0; iy < segsY; iy++) {
      for (let ix = 0; ix < segsX; ix++) {
        const a = baseVertex + iy * row + ix;
        const b = a + 1;
        const c = a + row;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
  };

  // Crossed bi-planar curved frond pair (~38° dihedral) for rich volume from every orbit angle
  addCurvedRibbon(THREE.MathUtils.degToRad(-24), THREE.MathUtils.degToRad(-12), -0.04);
  addCurvedRibbon(THREE.MathUtils.degToRad(34), THREE.MathUtils.degToRad(14), 0.04);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

export function SanctuaryIslandModel({
  radius,
  mood,
  morphRef,
}: {
  radius: number;
  mood: SceneMood;
  morphRef: React.MutableRefObject<number>;
}) {
  const { scene } = useGLTF(ISLAND_URL);
  const theme = MOOD_THEMES[mood];

  const { root, materialsByName, disposeMaterials } = useMemo(
    () => cloneBlenderSceneWithMaterials(scene),
    [scene]
  );

  useEffect(() => () => disposeMaterials(), [disposeMaterials]);

  // Preserve GLB-embedded Poly Haven PBR maps + Cycles GPU OptiX baked aoMap!
  // Strip faulty metallic channel (`B=0.99` from Blender glTF ORM packer) on dielectric stone/moss!
  useEffect(() => {
    for (const m of materialsByName.get('Mat_TravertineDeck') ?? []) {
      m.color.set(theme.isDark ? '#4F5B6B' : mood === 'sunset' ? '#E8C9A4' : '#E8DFD0');
      m.metalnessMap = null;
      m.metalness = 0.0;
      m.roughness = 0.86;
      m.envMapIntensity = 0.35;
      m.aoMapIntensity = 0.85;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_TravertineRim') ?? []) {
      m.color.set(theme.isDark ? '#424D5C' : mood === 'sunset' ? '#D9B68E' : '#DDD2C0');
      m.metalnessMap = null;
      m.metalness = 0.0;
      m.roughness = 0.88;
      m.envMapIntensity = 0.32;
      m.aoMapIntensity = 0.88;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_RockCliff') ?? []) {
      m.color.set(theme.isDark ? '#46505E' : mood === 'sunset' ? '#C2A07E' : '#D5C9B8');
      m.metalnessMap = null;
      m.metalness = 0.0;
      m.roughness = 0.92;
      m.envMapIntensity = 0.28;
      m.aoMapIntensity = 0.90;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_MossCushion') ?? []) {
      m.color.set(theme.isDark ? '#3E5449' : '#96A68B');
      m.metalnessMap = null;
      m.metalness = 0.0;
      m.roughness = 0.94;
      m.envMapIntensity = 0.22;
      m.aoMapIntensity = 0.90;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_LanternGlow') ?? []) {
      m.color.set('#FFF2D1');
      m.emissive.set('#E8B863');
      m.emissiveIntensity = theme.isDark ? 2.5 : mood === 'sunset' ? 1.55 : 0.95;
      m.toneMapped = false;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_BrassRing') ?? []) {
      m.color.set('#D6B162');
      m.metalnessMap = null;
      m.metalness = 0.90;
      m.roughness = 0.28;
      m.envMapIntensity = 1.05;
      m.aoMapIntensity = 0.85;
      m.emissive.set(theme.isDark ? '#C9A462' : '#000000');
      m.emissiveIntensity = theme.isDark ? 0.22 : 0;
      m.needsUpdate = true;
    }
    for (const m of materialsByName.get('Mat_LanternStone') ?? []) {
      m.color.set(theme.isDark ? '#2B333E' : '#4A3E35');
      m.metalnessMap = null;
      m.metalness = 0.12;
      m.roughness = 0.68;
      m.envMapIntensity = 0.35;
      m.aoMapIntensity = 0.88;
    }
  }, [materialsByName, mood, theme]);

  const baseScaleXZ = Math.max(0.88, radius / 11.2);
  const baseScaleY = Math.min(1.12, (radius / 11.2) * 0.96);

  useFrame(() => {
    const w = Math.max(0, 1 - morphRef.current);
    root.visible = w > 0.01;
    root.scale.set(baseScaleXZ * w, baseScaleY * w, baseScaleXZ * w);
  });

  return <primitive object={root} position={[0, -0.14, 0]} />;
}

export function AncientTrunkModel({
  trunkTopY,
  mood,
  morphRef,
}: {
  trunkTopY: number;
  mood: SceneMood;
  morphRef: React.MutableRefObject<number>;
}) {
  const { scene } = useGLTF(TRUNK_URL);
  const theme = MOOD_THEMES[mood];

  const { root, materialsByName, disposeMaterials } = useMemo(
    () => cloneBlenderSceneWithMaterials(scene),
    [scene]
  );

  useEffect(() => () => disposeMaterials(), [disposeMaterials]);

  // Preserve GLB-embedded warm Poly Haven oak bark PBR + Cycles baked aoMap!
  // Strip faulty metallic channel (`B=0.99` from Blender glTF ORM packer) so bark is velvety matte wood!
  useEffect(() => {
    for (const m of materialsByName.get('Mat_BarkWalnut') ?? []) {
      m.color.set(theme.isDark ? '#6B5645' : mood === 'sunset' ? '#9B7B5C' : '#967A5E');
      m.metalnessMap = null;
      m.metalness = 0.0;
      m.roughness = 0.92;
      m.envMapIntensity = 0.26;
      m.aoMapIntensity = 0.82;
      m.needsUpdate = true;
    }
  }, [materialsByName, mood, theme]);

  const baseScaleY = Math.max(0.55, trunkTopY / 11.1);

  useEffect(() => {
    root.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        (node as THREE.Mesh).castShadow = true;
        (node as THREE.Mesh).receiveShadow = true;
      }
    });
  }, [root]);

  useFrame(() => {
    const w = Math.max(0, 1 - morphRef.current);
    root.visible = w > 0.01;
    root.scale.set(w, baseScaleY * w, w);
  });

  return <primitive object={root} position={[0, 0, 0]} />;
}

const _dummy = new THREE.Object3D();
const _tmpColor = new THREE.Color();
const _sunVec = new THREE.Vector3();

/**
 * AAA Instanced Curved 3D Botanical Foliage Cards (`foliage-*.webp` rendered in Cycles OptiX):
 * - Spherical Normal Transfer (`aCloudOffset`) for plush, cohesive 3D crown lighting.
 * - Custom warm backlit Subsurface Scattering (SSS) + multi-frequency wind sway.
 * - Dedicated `customDepthMaterial` (`RGBADepthPacking` + `alphaTest: 0.45`) so the crown
 *   casts crisp, lacy dappled leaf shadows onto the honed travertine sanctuary deck!
 */
export function CanopyClusters3D({
  leaves,
  mood,
  morphRef,
  timelineProgressByIndex,
}: {
  leaves: LeafBud3DLayout[];
  mood: SceneMood;
  morphRef: React.MutableRefObject<number>;
  timelineProgressByIndex?: number[];
}) {
  const theme = MOOD_THEMES[mood];
  const foliageMaps = useMemo(() => getProceduralPbrMaps('foliage'), []);

  const groupRef = useRef<THREE.Group>(null);
  const leafMeshRef = useRef<THREE.InstancedMesh>(null);
  const windTimeRef = useRef({ value: 0 });
  const sunDirRef = useRef({ value: new THREE.Vector3(...theme.sunPosition).normalize() });
  const sssColorRef = useRef({ value: new THREE.Color('#9EC25A') });
  const sssStrengthRef = useRef({ value: 0.42 });

  const leafGeo = useMemo(() => {
    const g = createCurvedFoliageCardGeometry();
    return g;
  }, []);

  useEffect(() => {
    return () => {
      leafGeo.dispose();
    };
  }, [leafGeo]);

  // Attach per-instance Spherical Normal Transfer direction (`aCloudOffset`)
  useEffect(() => {
    if (leaves.length === 0) return;
    const offsets = new Float32Array(leaves.length * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      const cc = l.cloudCenter ?? [0, l.position[1] - 0.5, 0];
      v.set(
        l.position[0] - cc[0],
        (l.position[1] - cc[1]) + 0.85,
        l.position[2] - cc[2]
      ).normalize();
      offsets[i * 3] = v.x;
      offsets[i * 3 + 1] = v.y;
      offsets[i * 3 + 2] = v.z;
    }
    leafGeo.setAttribute('aCloudOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  }, [leafGeo, leaves]);

  const leafMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: foliageMaps.map,
      normalMap: foliageMaps.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.22,
    });
    mat.customProgramCacheKey = () => 'genealo-foliage-aaa-v6.0';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeRef.current;
      shader.uniforms.uSunDir = sunDirRef.current;
      shader.uniforms.uSssColor = sssColorRef.current;
      shader.uniforms.uSssStrength = sssStrengthRef.current;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWindTime;
           attribute vec3 aCloudOffset;
           varying vec3 vCloudNormalW;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vCloudNormalW = normalize(aCloudOffset);`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float stemTip = clamp(position.y + 0.55, 0.0, 1.0);
           #ifdef USE_INSTANCING
             float phase = instanceMatrix[3].x * 0.42 + instanceMatrix[3].z * 0.36 + instanceMatrix[3].y * 0.25;
           #else
             float phase = 0.0;
           #endif
           float breeze = sin(uWindTime * 1.15 + phase) * 0.075 + sin(uWindTime * 2.2 + phase * 1.7) * 0.024;
           transformed.x += breeze * stemTip;
           transformed.z += breeze * 0.48 * stemTip;
           transformed.y += cos(uWindTime * 1.45 + phase * 0.9) * 0.022 * stemTip;`
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
           vec3 blendedViewN = normalize(mix(vNormal, normalize((viewMatrix * vec4(vCloudNormalW, 0.0)).xyz), 0.72));
           vNormal = blendedViewN;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSunDir;
           uniform vec3 uSssColor;
           uniform float uSssStrength;`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 viewSunDir = normalize((viewMatrix * vec4(normalize(uSunDir), 0.0)).xyz);
           vec3 viewDirN = normalize(vViewPosition);
           float backlit = pow(clamp(dot(viewDirN, -viewSunDir), 0.0, 1.0), 2.6);
           outgoingLight += diffuseColor.rgb * uSssColor * backlit * uSssStrength;
           #include <opaque_fragment>`
        );
    };
    return mat;
  }, [foliageMaps]);

  // Dedicated customDepthMaterial so alphaTest foliage casts crisp lacy leaf shadows!
  const depthMaterial = useMemo(() => {
    const dm = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: foliageMaps.map,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
    });
    dm.customProgramCacheKey = () => 'genealo-foliage-depth-v6.0';
    dm.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = windTimeRef.current;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uWindTime;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float stemTip = clamp(position.y + 0.55, 0.0, 1.0);
           #ifdef USE_INSTANCING
             float phase = instanceMatrix[3].x * 0.42 + instanceMatrix[3].z * 0.36 + instanceMatrix[3].y * 0.25;
           #else
             float phase = 0.0;
           #endif
           float breeze = sin(uWindTime * 1.15 + phase) * 0.075 + sin(uWindTime * 2.2 + phase * 1.7) * 0.024;
           transformed.x += breeze * stemTip;
           transformed.z += breeze * 0.48 * stemTip;
           transformed.y += cos(uWindTime * 1.45 + phase * 0.9) * 0.022 * stemTip;`
        );
    };
    return dm;
  }, [foliageMaps]);

  useEffect(() => {
    return () => {
      leafMaterial.dispose();
      depthMaterial.dispose();
    };
  }, [leafMaterial, depthMaterial]);

  useEffect(() => {
    _sunVec.set(...theme.sunPosition).normalize();
    sunDirRef.current.value.copy(_sunVec);
    if (theme.isDark) {
      sssColorRef.current.value.set('#3A6B52');
      sssStrengthRef.current.value = 0.12;
      leafMaterial.emissive.set('#0F241D');
      leafMaterial.emissiveIntensity = 0.22;
    } else if (mood === 'sunset') {
      sssColorRef.current.value.set('#E6A94D');
      sssStrengthRef.current.value = 0.44;
      leafMaterial.emissive.set('#000000');
      leafMaterial.emissiveIntensity = 0;
    } else {
      sssColorRef.current.value.set('#96BA54');
      sssStrengthRef.current.value = 0.28;
      leafMaterial.emissive.set('#000000');
      leafMaterial.emissiveIntensity = 0;
    }
  }, [theme, mood, leafMaterial]);

  useEffect(() => {
    const lm = leafMeshRef.current;
    if (!lm || leaves.length === 0) return;

    // Lush velvety botanical greens layered cleanly over the Cycles-rendered foliage sprig
    const palette = theme.isDark
      ? ['#4A6356', '#567563', '#3E574B', '#60806C']
      : mood === 'sunset'
        ? ['#7E8558', '#968B55', '#6E7C52', '#A8925A']
        : ['#6A8463', '#7A966E', '#5D7757', '#8AA374'];

    for (let i = 0; i < leaves.length; i++) {
      _tmpColor.set(palette[i % palette.length]);
      const jitter = ((i * 37) % 100) / 100 - 0.5;
      _tmpColor.offsetHSL(jitter * 0.018, jitter * 0.05, jitter * 0.06);
      lm.setColorAt(i, _tmpColor);
    }
    if (lm.instanceColor) lm.instanceColor.needsUpdate = true;
  }, [leaves, theme, mood]);

  useEffect(() => {
    const lm = leafMeshRef.current;
    if (!lm || leaves.length === 0) return;

    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      const tl = timelineProgressByIndex ? timelineProgressByIndex[i] ?? 1 : 1;
      const s = leaf.scale * tl;
      _dummy.position.set(leaf.position[0], leaf.position[1], leaf.position[2]);
      _dummy.rotation.set(leaf.rotation[0], leaf.rotation[1], leaf.rotation[2]);
      _dummy.scale.setScalar(Math.max(0.0001, s));
      _dummy.updateMatrix();
      lm.setMatrixAt(i, _dummy.matrix);
    }
    lm.instanceMatrix.needsUpdate = true;
  }, [leaves, timelineProgressByIndex]);

  useFrame((_state, delta) => {
    windTimeRef.current.value += Math.min(0.05, delta);
    if (groupRef.current) {
      const w = Math.max(0, 1 - morphRef.current);
      groupRef.current.visible = w > 0.01;
      groupRef.current.scale.setScalar(Math.max(0.0001, w));
    }
  });

  if (leaves.length === 0) return null;

  return (
    <group ref={groupRef}>
      <instancedMesh
        ref={leafMeshRef}
        args={[leafGeo, leafMaterial, leaves.length]}
        customDepthMaterial={depthMaterial}
        castShadow
        receiveShadow
        frustumCulled={false}
      />
    </group>
  );
}

export function useHeirloomMonolithClone() {
  const { scene } = useGLTF(MONOLITH_URL);
  const asset = useMemo(() => cloneBlenderSceneWithMaterials(scene), [scene]);
  useEffect(() => () => asset.disposeMaterials(), [asset]);
  return asset;
}

useGLTF.preload(ISLAND_URL);
useGLTF.preload(TRUNK_URL);
useGLTF.preload(MONOLITH_URL);
