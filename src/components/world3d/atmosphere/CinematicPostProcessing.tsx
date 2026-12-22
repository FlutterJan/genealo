'use client';

import React from 'react';
import {
  Bloom,
  EffectComposer,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import {
  MOOD_THEMES,
  type SceneMood,
} from '@/components/world3d/scene-palette';

interface CinematicPostProcessingProps {
  mood: SceneMood;
  lowPerf?: boolean;
}

/**
 * Always stays mounted (never unmounted dynamically!) so WebGL render targets
 * never dispose mid-session or blank the canvas.
 * `multisampling={0}` delivers huge FPS gains on integrated GPUs & mobile.
 */
export function CinematicPostProcessing({
  mood,
  lowPerf = false,
}: CinematicPostProcessingProps) {
  const theme = MOOD_THEMES[mood];

  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom
        luminanceThreshold={1.04}
        luminanceSmoothing={0.22}
        intensity={lowPerf ? 0 : theme.bloomIntensity}
        mipmapBlur
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette
        eskil={false}
        offset={0.24}
        darkness={theme.vignetteDarkness}
      />
    </EffectComposer>
  );
}
