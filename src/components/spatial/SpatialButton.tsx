'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface SpatialButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'glass' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Tactile warm-grayscale Apple-grade button with minimum 44px touch target support.
 */
export function SpatialButton({
  children,
  className,
  variant = 'glass',
  size = 'md',
  disabled,
  onClick,
  type = 'button',
  ...rest
}: SpatialButtonProps) {
  const prefersReducedMotion = useReducedMotion();

  const variantClasses = {
    primary:
      'bg-[#1F1E1B] text-[#F7F3E6] shadow-[0_12px_24px_-8px_rgba(31,30,27,0.38),inset_0_1px_0_rgba(255,253,245,0.18)] hover:bg-[#2F2D28]',
    glass:
      'spatial-glass text-[#1F1E1B] hover:bg-[#FAF6EA]/95',
    ghost:
      'bg-transparent text-[#57544C] hover:bg-[#1F1E1B]/6 hover:text-[#1F1E1B]',
    danger:
      'bg-[#4A443D] text-[#F7F3E6] hover:bg-[#3A352F] shadow-sm',
  }[variant];

  const sizeClasses = {
    sm: 'min-h-[38px] px-3.5 py-1.5 text-xs rounded-xl',
    md: 'min-h-[44px] px-4 py-2 text-sm rounded-2xl',
    lg: 'min-h-[48px] px-5 py-2.5 text-base rounded-2xl',
  }[size];

  return (
    <motion.button
      type={type}
      disabled={disabled}
      onClick={onClick}
      whileHover={!disabled && !prefersReducedMotion ? { y: -1, scale: 1.01 } : undefined}
      whileTap={!disabled && !prefersReducedMotion ? { scale: 0.97 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium tracking-[-0.01em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F1E1B] disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
        variantClasses,
        sizeClasses,
        className
      )}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}
