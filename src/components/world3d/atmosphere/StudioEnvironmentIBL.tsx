'use client';

import React, { Suspense } from 'react';
import { Environment } from '@react-three/drei';
import type { SceneMood } from '@/components/world3d/scene-palette';

interface StudioEnvironmentIBLProps {
  mood: SceneMood;
}

/**
 * Local Poly Haven CC0 HDRI environment (PMREM, zero external CDN).
 * - Poranne Studio: soft bright photographic studio (`studio_small_09_1k.hdr`)
 * - Złota Godzina: warm low golden-hour sky (`venice_sunset_1k.hdr`)
 * - Nocny Ogród: dimmed golden-hour IBL (0.30) + warm lantern & brass rim accents
 */
export function StudioEnvironmentIBL({ mood }: StudioEnvironmentIBLProps) {
  const isNight = mood === 'night';
  const isSunset = mood === 'sunset';
  const hdrFile = mood === 'studio' ? '/hdri/studio_small_09_1k.hdr' : '/hdri/venice_sunset_1k.hdr';
  const envIntensity = isNight ? 0.22 : isSunset ? 0.58 : 0.52;

  return (
    <Suspense fallback={null}>
      <Environment
        key={hdrFile}
        files={hdrFile}
        environmentIntensity={envIntensity}
      />
    </Suspense>
  );
}
