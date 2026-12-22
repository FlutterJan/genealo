'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const _goalColor = new THREE.Color();

const BOKEH_VERT = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBaseSize;
  varying float vAlpha;
  varying float vHueMix;

  void main() {
    vec3 pos = position;
    float t = uTime * 0.35 + aPhase;
    pos.x += sin(t * 0.9 + pos.y * 0.28) * 0.8 + cos(t * 0.45 + pos.z * 0.22) * 0.4;
    pos.z += cos(t * 0.8 + pos.x * 0.24) * 0.8 + sin(t * 0.42 + pos.y * 0.21) * 0.4;
    pos.y = mod(pos.y + uTime * (0.13 + aScale * 0.11) + 3.0, 18.0) - 3.0;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 1.5);
    float dofFactor = smoothstep(5.0, 32.0, dist);
    float size = uBaseSize * aScale * mix(0.8, 1.4, dofFactor);
    gl_PointSize = clamp(size * uPixelRatio * (18.0 / dist), 3.0, 42.0);

    float twinkle = 0.62 + 0.38 * sin(uTime * 1.4 + aPhase * 3.1);
    float heightFade = smoothstep(-3.0, 0.2, pos.y) * smoothstep(15.0, 11.2, pos.y);
    vAlpha = twinkle * heightFade * mix(0.95, 0.42, dofFactor);
    vHueMix = fract(aPhase * 0.618);

    gl_Position = projectionMatrix * mvPos;
  }
`;

const BOKEH_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uOpacity;
  uniform float uHdrBoost;
  varying float vAlpha;
  varying float vHueMix;

  void main() {
    vec2 centered = (gl_PointCoord - 0.5) * 2.0;
    float r = length(centered);
    if (r > 1.0) discard;
    float halo = exp(-r * r * 3.4);
    float core = exp(-r * r * 14.0);
    vec3 tint = mix(uColor, uCoreColor, core * 0.72 + vHueMix * 0.18);
    gl_FragColor = vec4(tint * (1.0 + core * uHdrBoost), halo * vAlpha * uOpacity);
  }
`;

interface BokehAtmosphereParticlesProps {
  radius: number;
  particleColor: string;
  isDark: boolean;
  count?: number;
}

/**
 * Film-grade soft radial bokeh particles with adaptive particle count & zero GC in `useFrame`.
 */
export function BokehAtmosphereParticles({
  radius,
  particleColor,
  isDark,
  count = 130,
}: BokehAtmosphereParticlesProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const s1 = ((i * 73 + 19) % 997) / 997;
      const s2 = ((i * 151 + 43) % 991) / 991;
      const s3 = ((i * 227 + 71) % 983) / 983;

      const angle = i * 2.3999632;
      const r = (0.18 + Math.sqrt(s1) * 0.92) * (radius + 4.2);
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = -3.0 + s2 * 18.0;
      positions[i * 3 + 2] = Math.sin(angle) * r;

      scales[i] = 0.55 + s3 * 1.1;
      phases[i] = s1 * Math.PI * 2;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    return geom;
  }, [radius, count]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixelRatio: {
        value: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio, 1.75) : 1,
      },
      uBaseSize: { value: isDark ? 16.5 : 11.5 },
      uColor: { value: new THREE.Color(particleColor) },
      uCoreColor: { value: new THREE.Color('#FFF4DC') },
      uOpacity: { value: isDark ? 0.85 : 0.36 },
      uHdrBoost: { value: isDark ? 1.2 : 0.1 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => {
    const mat = matRef.current;
    return () => {
      mat?.dispose();
    };
  }, []);

  useFrame((_state, delta) => {
    uniforms.uTime.value += Math.min(0.05, delta);
    _goalColor.set(particleColor);
    uniforms.uColor.value.lerp(_goalColor, 0.08);
    uniforms.uBaseSize.value = THREE.MathUtils.lerp(
      uniforms.uBaseSize.value,
      isDark ? 16.5 : 11.5,
      0.08
    );
    uniforms.uOpacity.value = THREE.MathUtils.lerp(
      uniforms.uOpacity.value,
      isDark ? 0.85 : 0.36,
      0.08
    );
    uniforms.uHdrBoost.value = THREE.MathUtils.lerp(
      uniforms.uHdrBoost.value,
      isDark ? 1.2 : 0.1,
      0.08
    );
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={matRef}
        uniforms={uniforms}
        vertexShader={BOKEH_VERT}
        fragmentShader={BOKEH_FRAG}
        transparent
        depthWrite={false}
        blending={isDark ? THREE.AdditiveBlending : THREE.NormalBlending}
      />
    </points>
  );
}
