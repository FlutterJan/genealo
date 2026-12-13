'use client';

import React, { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { Heart, HeartOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Union } from '@/types/domain';

export interface UnionNodeData extends Record<string, unknown> {
  union: Union;
  isOnKinshipPath: boolean;
  kinshipMode: boolean;
}

export type UnionFlowNode = Node<UnionNodeData, 'union'>;

export const UnionNode3D = memo(function UnionNode3D({
  data,
}: NodeProps<UnionFlowNode>) {
  const { union, isOnKinshipPath, kinshipMode } = data;
  const isDivorced = union.type === 'divorced';
  const dimmed = kinshipMode && !isOnKinshipPath;

  return (
    <div
      title={
        isDivorced
          ? `Rozwód${union.endYear ? ` (${union.endYear})` : ''}`
          : union.type === 'partnership'
            ? 'Związek partnerski'
            : `Związek${union.startYear ? ` (od ${union.startYear})` : ''}`
      }
      className={cn(
        'flex h-[28px] w-[44px] items-center justify-center rounded-full border border-[#1F1E1B]/12 bg-[#FAF6EA]/95 shadow-sm transition-opacity',
        isOnKinshipPath && kinshipMode && 'ring-2 ring-[#1F1E1B]',
        dimmed && 'opacity-30'
      )}
    >
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      {isDivorced ? (
        <HeartOff className="h-3.5 w-3.5 text-[#8A867B]" />
      ) : (
        <Heart className="h-3.5 w-3.5 text-[#57544C]" />
      )}
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
});
