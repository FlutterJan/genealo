'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uNadir;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunIntensity;
  uniform float uCycloramaStrength;
  varying vec3 vWorldDir;

  float interleavedGradientNoise(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    // Warm photographic studio cyclorama sweep (overhead key-pool + soft horizon cove + grounded floor)
    float upper = smoothstep(-0.04, 0.68, max(y, -0.04));
    float lower = smoothstep(0.0, 0.56, max(-y, 0.0));

    vec3 col = mix(uHorizon, uZenith, pow(upper, 0.88));
    col = mix(col, uNadir, pow(lower, 1.08));

    // Soft museum overhead skylight bloom (strongest in Poranne Studio cyclorama)
    float keyPool = pow(max(dir.y * 0.55 + 0.45, 0.0), 3.0);
    float lateralSweep = exp(-pow(abs(dir.y - 0.14) * 3.4, 2.0));
    col += uSunColor * (keyPool * 0.055 + lateralSweep * 0.045) * uCycloramaStrength;

    // Soft directional horizon sun/moon haze
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    col += uSunColor * pow(sunDot, 10.0) * 0.14 * uSunIntensity;
    col += uSunColor * pow(sunDot, 96.0) * 0.22 * uSunIntensity;

    // Subtle radial corner depth vignette baked softly in screen space
    float radialEdge = smoothstep(0.32, 0.92, length(dir.xz) * (1.0 - max(dir.y, 0.0) * 0.25));
    col *= mix(1.0, 0.92, radialEdge * (0.45 + uCycloramaStrength * 0.35));

    // Interleaved Gradient Noise dithering to eliminate 8-bit banding
    float dither = (interleavedGradientNoise(gl_FragCoord.xy) - 0.5) / 255.0 * 2.4;
    col += vec3(dither);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

interface AtmosphericSkyDomeProps {
  mood: SceneMood;
}

/**
 * Custom GLSL photographic studio cyclorama / atmospheric sky dome with IGN dithering
 * (zero banding) and smoothly synchronized exponential fog (`fogExp2`).
 */
export function AtmosphericSkyDome({ mood }: AtmosphericSkyDomeProps) {
  const { scene, gl } = useThree();
  const theme = MOOD_THEMES[mood];

  const uniforms = useMemo(
    () => ({
      uZenith: { value: new THREE.Color(theme.zenithHex) },
      uHorizon: { value: new THREE.Color(theme.horizonHex) },
      uNadir: { value: new THREE.Color(theme.nadirHex) },
      uSunColor: { value: new THREE.Color(theme.sunColor) },
      uSunDir: {
        value: new THREE.Vector3(...theme.sunPosition).normalize(),
      },
      uSunIntensity: { value: theme.isDark ? 0.38 : mood === 'sunset' ? 1.15 : 0.60 },
      uCycloramaStrength: { value: mood === 'studio' ? 1.0 : mood === 'sunset' ? 0.35 : 0.08 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const matRef = useRef<THREE.ShaderMaterial>(null);
  const goalZenith = useMemo(() => new THREE.Color(), []);
  const goalHorizon = useMemo(() => new THREE.Color(), []);
  const goalNadir = useMemo(() => new THREE.Color(), []);
  const goalSunCol = useMemo(() => new THREE.Color(), []);
  const goalSunDir = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const mat = matRef.current;
    return () => {
      mat?.dispose();
    };
  }, []);

  useFrame((_state, rawDelta) => {
    const t = 1 - Math.exp(-Math.min(0.05, rawDelta) * 4.2);

    goalZenith.set(theme.zenithHex);
    goalHorizon.set(theme.horizonHex);
    goalNadir.set(theme.nadirHex);
    goalSunCol.set(theme.sunColor);
    goalSunDir.set(...theme.sunPosition).normalize();

    uniforms.uZenith.value.lerp(goalZenith, t);
    uniforms.uHorizon.value.lerp(goalHorizon, t);
    uniforms.uNadir.value.lerp(goalNadir, t);
    uniforms.uSunColor.value.lerp(goalSunCol, t);
    uniforms.uSunDir.value.lerp(goalSunDir, t).normalize();

    const targetSunGlow = theme.isDark ? 0.36 : mood === 'sunset' ? 1.12 : 0.58;
    uniforms.uSunIntensity.value = THREE.MathUtils.lerp(
      uniforms.uSunIntensity.value,
      targetSunGlow,
      t
    );
    const targetCyclorama = mood === 'studio' ? 1.0 : mood === 'sunset' ? 0.35 : 0.08;
    uniforms.uCycloramaStrength.value = THREE.MathUtils.lerp(
      uniforms.uCycloramaStrength.value,
      targetCyclorama,
      t
    );

    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(goalHorizon, t);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(goalHorizon, t);
      scene.fog.density = THREE.MathUtils.lerp(
        scene.fog.density,
        theme.fogDensity,
        t
      );
    }
    gl.toneMappingExposure = THREE.MathUtils.lerp(
      gl.toneMappingExposure,
      theme.exposure,
      t
    );
  });

  return (
    <>
      <color attach="background" args={[MOOD_THEMES.studio.horizonHex]} />
      <fogExp2
        attach="fog"
        args={[MOOD_THEMES.studio.horizonHex, MOOD_THEMES.studio.fogDensity]}
      />
      <mesh frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[128, 48, 32]} />
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
