'use client';

import React from 'react';
import { SpatialCard3D } from '@/components/spatial/SpatialCard3D';
import { SpatialButton } from '@/components/spatial/SpatialButton';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="spatial-perspective flex min-h-dvh items-center justify-center p-6">
      <SpatialCard3D elevated className="w-full max-w-md p-6 text-center sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A867B]">
          genealo
        </p>
        <h1 className="mt-2 text-xl font-semibold text-[#1F1E1B]">
          Wystąpił nieoczekiwany problem
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[#57544C]">
          {error.message || 'Odśwież widok, aby przywrócić drzewo rodzinne.'}
        </p>
        <div className="mt-5 flex justify-center">
          <SpatialButton variant="primary" onClick={reset}>
            Spróbuj ponownie
          </SpatialButton>
        </div>
      </SpatialCard3D>
    </main>
  );
}
