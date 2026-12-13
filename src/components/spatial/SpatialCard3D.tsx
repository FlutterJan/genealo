'use client';

import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';
import { cn } from '@/lib/utils';

interface SpatialCard3DProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  tiltStrength?: number;
  elevated?: boolean;
  interactive?: boolean;
  layoutId?: string;
}

const SPRING_CONFIG = { stiffness: 320, damping: 28, mass: 0.9 };

/**
 * Apple Spatial 3D card with subtle pointer-tracked tilt, specular highlight, and warm glass depth.
 */
export function SpatialCard3D({
  children,
  className,
  onClick,
  tiltStrength = 4,
  elevated = false,
  interactive = true,
  layoutId,
}: SpatialCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(20);

  const rotateX = useSpring(rawRotateX, SPRING_CONFIG);
  const rotateY = useSpring(rawRotateY, SPRING_CONFIG);

  const sheenBackground = useMotionTemplate`radial-gradient(280px circle at ${sheenX}% ${sheenY}%, rgba(255, 253, 245, 0.55), transparent 72%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    rawRotateY.set((px - 0.5) * 2 * tiltStrength);
    rawRotateX.set(-(py - 0.5) * 2 * tiltStrength);
    sheenX.set(px * 100);
    sheenY.set(py * 100);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
    sheenX.set(50);
    sheenY.set(20);
  };

  return (
    <motion.div
      ref={cardRef}
      layoutId={layoutId}
      onClick={onClick}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      whileHover={
        interactive && !prefersReducedMotion ? { y: -3, scale: 1.012 } : undefined
      }
      whileTap={
        interactive && onClick && !prefersReducedMotion
          ? { scale: 0.985, y: 0 }
          : undefined
      }
      transition={{ type: 'spring', ...SPRING_CONFIG }}
      style={{
        transformStyle: 'preserve-3d',
        rotateX: prefersReducedMotion ? 0 : rotateX,
        rotateY: prefersReducedMotion ? 0 : rotateY,
      }}
      className={cn(
        'relative overflow-hidden rounded-[22px] transition-shadow duration-200',
        elevated ? 'spatial-glass-elevated' : 'spatial-glass',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {!prefersReducedMotion && interactive && (
        <motion.div
          aria-hidden="true"
          style={{ background: sheenBackground }}
          className="pointer-events-none absolute inset-0 opacity-75"
        />
      )}
      <div className="relative z-10" style={{ transform: 'translateZ(8px)' }}>
        {children}
      </div>
    </motion.div>
  );
}
