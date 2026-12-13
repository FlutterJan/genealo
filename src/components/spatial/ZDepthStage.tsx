'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface ZDepthStageProps {
  children: React.ReactNode;
  isRecessed: boolean;
  className?: string;
}

/**
 * Spatial 3D Z-axis stage that gently recedes the background tree canvas when a foreground sheet opens.
 */
export function ZDepthStage({ children, isRecessed, className }: ZDepthStageProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div className={cn('spatial-perspective relative h-full w-full overflow-hidden', className)}>
      <motion.div
        animate={
          prefersReducedMotion
            ? { opacity: isRecessed ? 0.72 : 1 }
            : isRecessed
              ? {
                  scale: 0.962,
                  rotateX: 1.6,
                  opacity: 0.76,
                  filter: 'blur(2px)',
                }
              : {
                  scale: 1,
                  rotateX: 0,
                  opacity: 1,
                  filter: 'blur(0px)',
                }
        }
        transition={{ type: 'spring', stiffness: 280, damping: 30, mass: 0.9 }}
        style={{ transformOrigin: '50% 45%', transformStyle: 'preserve-3d' }}
        className="h-full w-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}
