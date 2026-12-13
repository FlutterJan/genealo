'use client';

import React from 'react';
import { BaseEdge, getSmoothStepPath, type Edge, type EdgeProps } from '@xyflow/react';

export interface SpatialEdgeData extends Record<string, unknown> {
  dashed?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
}

export type SpatialFlowEdge = Edge<SpatialEdgeData, 'spatial'>;

export function SpatialEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<SpatialFlowEdge>) {
  const [edgePath] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 18,
  });

  const stroke = data?.highlighted
    ? '#1F1E1B'
    : data?.dimmed
      ? 'rgba(87, 84, 76, 0.14)'
      : 'rgba(87, 84, 76, 0.34)';

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      style={{
        stroke,
        strokeWidth: data?.highlighted ? 3 : 1.75,
        strokeDasharray: data?.dashed ? '6 5' : undefined,
        transition: 'stroke 200ms ease, stroke-width 200ms ease',
      }}
    />
  );
}
