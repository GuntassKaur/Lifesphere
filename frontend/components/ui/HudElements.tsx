'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface ElementProps {
  children?: React.ReactNode;
  className?: string;
}

export function GlassSurface({ children, className = '' }: ElementProps) {
  return (
    <div className={`bg-[#FBF7ED] border border-[rgba(110,82,52,0.20)] rounded-lg shadow-xs ${className}`}>
      {children}
    </div>
  );
}

export function GradientBorder({
  children,
  className = '',
  color = 'indigo'
}: ElementProps & { color?: 'indigo' | 'amber' | 'emerald' | 'rose' }) {
  const borderColors = {
    indigo: 'border-[#9C7A47]/35',
    amber: 'border-[#9A6324]/35',
    emerald: 'border-[#2F5D46]/35',
    rose: 'border-[#963B2D]/35',
  };

  return (
    <div className={`relative rounded-lg border ${borderColors[color]} bg-[#FBF7ED] overflow-hidden w-full h-full shadow-xs ${className}`}>
      {children}
    </div>
  );
}

/** Clean loading indicator — warm editorial */
export function LoadingIndicator({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="relative w-9 h-9">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 border-2 border-[#C4A068]/25 border-t-[#9C7A47] rounded-full"
          />
        </div>
        <span className="text-xs font-medium text-[#6F5F4A]">{label}</span>
      </div>
    </div>
  );
}

/** Skeleton shimmer for content placeholders */
export function HudSkeleton({ className = 'h-16 w-full' }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-lg bg-[#EFE6D4] border border-[rgba(110,82,52,0.18)] ${className}`}>
      <motion.div
        animate={{ x: ['-100%', '100%'] }}
        transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }}
        className="absolute inset-0 bg-gradient-to-r from-transparent via-[#FFFFFF]/55 to-transparent w-full h-full"
      />
    </div>
  );
}
