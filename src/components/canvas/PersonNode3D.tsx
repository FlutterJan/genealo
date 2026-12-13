'use client';

import React, { memo, useRef } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { Plus, Sparkles, UserPlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Person } from '@/types/domain';

export interface PersonNodeData extends Record<string, unknown> {
  person: Person;
  kinshipLabel?: string;
  isEgo: boolean;
  isSelected: boolean;
  compact: boolean;
  hiddenBranchCount: number;
  kinshipMode: boolean;
  isOnKinshipPath: boolean;
  onSelectPerson: (personId: string) => void;
  onExpandBranch: (personId: string) => void;
  onOpenAddRelative: (personId: string) => void;
}

export type PersonFlowNode = Node<PersonNodeData, 'person'>;

const TILT_SPRING = { stiffness: 320, damping: 28, mass: 0.85 };

function formatLifespan(p: Person): string {
  if (p.birthYear && p.deathYear) return `${p.birthYear} – ${p.deathYear}`;
  if (p.birthYear && !p.isLiving) return `${p.birthYear} – †`;
  if (p.birthYear) return `ur. ${p.birthYear}`;
  return p.isLiving ? 'Żyjąca' : '†';
}

function getInitials(p: Person): string {
  return `${p.firstName[0] ?? ''}${p.lastName[0] ?? ''}`.toUpperCase();
}

export const PersonNode3D = memo(function PersonNode3D({
  data,
}: NodeProps<PersonFlowNode>) {
  const {
    person,
    kinshipLabel,
    isEgo,
    isSelected,
    compact,
    hiddenBranchCount,
    kinshipMode,
    isOnKinshipPath,
    onSelectPerson,
    onExpandBranch,
    onOpenAddRelative,
  } = data;

  const cardRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(20);

  const rotateX = useSpring(rawRotateX, TILT_SPRING);
  const rotateY = useSpring(rawRotateY, TILT_SPRING);
  const sheenBg = useMotionTemplate`radial-gradient(200px circle at ${sheenX}% ${sheenY}%, rgba(255, 253, 245, 0.6), transparent 72%)`;

  const dimmed = kinshipMode && !isOnKinshipPath;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (compact || prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawRotateY.set((px - 0.5) * 9);
    rawRotateX.set(-(py - 0.5) * 9);
    sheenX.set(px * 100);
    sheenY.set(py * 100);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    sheenX.set(50);
    sheenY.set(20);
  };

  if (compact) {
    return (
      <div
        onClick={() => onSelectPerson(person.id)}
        style={{ perspective: '1000px' }}
        className={cn(
          'spatial-glass flex h-[56px] w-[156px] cursor-pointer items-center gap-2 rounded-2xl px-2.5 transition-all duration-200 hover:-translate-y-0.5',
          isSelected && 'ring-2 ring-[#1F1E1B]',
          isOnKinshipPath && kinshipMode && 'ring-2 ring-[#1F1E1B] scale-[1.04]',
          dimmed && 'opacity-35'
        )}
      >
        <Handle type="target" position={Position.Top} className="!opacity-0" />
        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#1F1E1B]/12 bg-[#EFE9D6] text-xs font-semibold text-[#1F1E1B]">
          {person.avatarThumbUrl ? (
            <img
              src={person.avatarThumbUrl}
              alt={`${person.firstName} ${person.lastName}`}
              className="h-full w-full object-cover"
            />
          ) : (
            getInitials(person)
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-[#1F1E1B]">
            {person.firstName} {person.lastName}
          </p>
          <p className="truncate text-[10px] text-[#57544C]">
            {kinshipLabel || formatLifespan(person)}
          </p>
        </div>
        <Handle type="source" position={Position.Bottom} className="!opacity-0" />
      </div>
    );
  }

  return (
    <motion.div
      ref={cardRef}
      onClick={() => onSelectPerson(person.id)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileHover={prefersReducedMotion ? undefined : { y: -3, scale: 1.015 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
      transition={{ type: 'spring', ...TILT_SPRING }}
      style={{
        transformPerspective: 1100,
        transformStyle: 'preserve-3d',
        rotateX: prefersReducedMotion ? 0 : rotateX,
        rotateY: prefersReducedMotion ? 0 : rotateY,
      }}
      className={cn(
        'group relative w-[228px] cursor-pointer overflow-hidden rounded-[22px] p-3.5 transition-shadow duration-200',
        isSelected || (kinshipMode && isOnKinshipPath)
          ? 'spatial-glass-elevated ring-2 ring-[#1F1E1B]'
          : 'spatial-glass hover:shadow-[0_24px_48px_-14px_rgba(45,40,28,0.2)]',
        dimmed && 'opacity-35 grayscale-[25%]'
      )}
    >
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ background: sheenBg }}
          className="pointer-events-none absolute inset-0 opacity-75"
        />
      )}
      <Handle type="target" position={Position.Top} className="!h-2 !w-2 !border-0 !bg-[#8A867B]/40 !opacity-0" />

      <div className="relative z-10" style={{ transform: 'translateZ(6px)' }}>
        {/* Top row: Avatar + Name + Lifespan */}
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#1F1E1B]/12 bg-[#EFE9D6] text-sm font-semibold text-[#1F1E1B] shadow-inner',
              !person.isLiving && 'opacity-90'
            )}
          >
            {person.avatarThumbUrl ? (
              <img
                src={person.avatarThumbUrl}
                alt={`${person.firstName} ${person.lastName}`}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(person)
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <p className="truncate text-[14px] font-semibold leading-tight tracking-[-0.015em] text-[#1F1E1B]">
                {person.firstName} {person.lastName}
              </p>
            </div>
            {person.maidenName && (
              <p className="truncate text-[11px] text-[#8A867B]">
                z d. {person.maidenName}
              </p>
            )}
            <p className="mt-0.5 text-[11px] font-medium text-[#57544C]">
              {formatLifespan(person)}
            </p>
          </div>
        </div>

        {/* Bottom row: Kinship Badge + Action Buttons */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#1F1E1B]/7 pt-2.5">
          <span
            className={cn(
              'inline-flex max-w-[126px] items-center gap-1 truncate rounded-full px-2.5 py-0.5 text-[11px] font-medium',
              isEgo
                ? 'bg-[#1F1E1B] text-[#F7F3E6]'
                : 'bg-[#EFE9D6]/90 text-[#57544C]'
            )}
            title={kinshipLabel}
          >
            {isEgo && <Sparkles className="h-3 w-3 shrink-0" />}
            <span className="truncate">{isEgo ? 'Ty (Ego)' : kinshipLabel || 'Rodzina'}</span>
          </span>

          <div className="flex items-center gap-1">
            {hiddenBranchCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onExpandBranch(person.id);
                }}
                title="Rozwiń ukrytą gałąź"
                className="inline-flex h-7 cursor-pointer items-center gap-0.5 rounded-full border border-[#1F1E1B]/14 bg-[#FAF6EA] px-2 text-[11px] font-semibold text-[#1F1E1B] transition-transform hover:scale-105 active:scale-95"
              >
                <Plus className="h-3 w-3" />
                {hiddenBranchCount}
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAddRelative(person.id);
              }}
              title="Dodaj krewnego"
              aria-label={`Dodaj krewnego dla ${person.firstName}`}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#1F1E1B]/12 bg-[#FAF6EA] text-[#57544C] transition-all hover:bg-[#1F1E1B] hover:text-[#F7F3E6] active:scale-95"
            >
              <UserPlus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <Handle type="source" position={Position.Bottom} className="!h-2 !w-2 !border-0 !bg-[#8A867B]/40 !opacity-0" />
    </motion.div>
  );
});
