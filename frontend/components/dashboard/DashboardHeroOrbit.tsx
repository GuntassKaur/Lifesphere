'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  FileText,
  Image as ImageIcon,
  BookOpen,
  Compass,
  Bot,
  Network,
  Cpu,
  Zap,
  PiggyBank,
  Users,
  Package,
  Repeat,
  ArrowUpRight,
} from 'lucide-react';
import { OrbitalEmblem } from '@/components/motion/MotionContainer';

export interface OrbitModuleShortcut {
  id: string;
  label: string;
  href: string;
  summary: string;
  icon: React.ComponentType<{ size?: number; style?: React.CSSProperties }>;
}

export const ORBIT_MODULE_SHORTCUTS: OrbitModuleShortcut[] = [
  { id: 'documents', label: 'Documents', href: '/documents', summary: 'OCR archive, bills & warranties', icon: FileText },
  { id: 'photos', label: 'Photos', href: '/photos', summary: 'Visual memory & EXIF gallery', icon: ImageIcon },
  { id: 'journal', label: 'Memory Book', href: '/journal', summary: 'Physical-book personal journal', icon: BookOpen },
  { id: 'timeline', label: 'Timeline', href: '/timeline', summary: 'Chronological LifeStream chapters', icon: Compass },
  { id: 'chat', label: 'Orbit AI', href: '/chat', summary: 'Grounded personal co-pilot', icon: Bot },
  { id: 'graph', label: 'Memory Graph', href: '/graph', summary: 'Verified entity constellation', icon: Network },
  { id: 'twin', label: 'Household Twin', href: '/twin', summary: '3D cutaway & appliance physics', icon: Cpu },
  { id: 'analytics', label: 'Analytics', href: '/analytics', summary: 'Tariff slabs & spend trends', icon: Zap },
  { id: 'safe-to-save', label: 'Safe-to-Save', href: '/safe-to-save', summary: 'Deterministic savings & buffer', icon: PiggyBank },
  { id: 'circles', label: 'Circles', href: '/circles', summary: 'Private family & trip spaces', icon: Users },
  { id: 'space', label: 'Space Intelligence', href: '/space', summary: 'QR boxes, rooms & belongings', icon: Package },
  { id: 'rehome', label: 'ReHome', href: '/rehome', summary: 'Community swap, sell & reuse', icon: Repeat },
];

interface DashboardHeroOrbitProps {
  userName?: string | null;
  isAuthenticated: boolean;
  onQuickUploadDoc: () => void;
  onQuickAskOrbit: () => void;
}

export default function DashboardHeroOrbit({
  userName,
  isAuthenticated,
  onQuickUploadDoc,
  onQuickAskOrbit,
}: DashboardHeroOrbitProps) {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const [hoveredModule, setHoveredModule] = useState<OrbitModuleShortcut | null>(null);

  const firstName = userName?.trim().split(/\s+/)[0];
  const [todayLabel, setTodayLabel] = useState<string>('\u00A0');

  useEffect(() => {
    setTodayLabel(
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    );
  }, []);

  return (
    <section
      aria-label="LifeSphere Hero Universe"
      className="ls-film-hero"
      style={{
        padding: 'clamp(24px, 3.2vw, 38px)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div className="lg-hero-split-grid">
        {/* LEFT: Personalized Welcome & Quick Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: '#C4A068',
              }}
            >
              {todayLabel}
            </span>
            <span style={{ color: 'rgba(216, 203, 178, 0.45)', fontSize: 11 }}>•</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#D8CBB2' }}>
              {isAuthenticated ? 'Vault Connected' : 'Preview Mode'}
            </span>
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.2rem, 3.4vw, 3.2rem)',
              fontWeight: 600,
              color: '#FBF7ED',
              lineHeight: 1.06,
              letterSpacing: '-0.02em',
              margin: 0,
            }}
          >
            {firstName ? `Welcome back, ${firstName}.` : 'Your life, kept like a library.'}
          </h1>

          <p
            style={{
              fontFamily: 'var(--font-prose)',
              fontSize: 15.5,
              color: '#D8CBB2',
              lineHeight: 1.65,
              margin: 0,
              maxWidth: '48ch',
            }}
          >
            One living Personal Life Operating System uniting your documents, memories, finances, household twin, and private circles.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 6 }}>
            <button
              type="button"
              onClick={onQuickUploadDoc}
              className="ls-btn-gold"
            >
              <span>Capture to LifeSphere</span>
              <ArrowUpRight size={15} />
            </button>
            <button
              type="button"
              onClick={onQuickAskOrbit}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 18px',
                borderRadius: 6,
                background: 'rgba(251, 247, 237, 0.08)',
                color: '#FBF7ED',
                border: '1px solid rgba(196, 160, 104, 0.34)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Bot size={15} style={{ color: '#C4A068' }} />
              <span>Ask Orbit AI</span>
            </button>
          </div>

          {/* Active Hovered Module Readout */}
          <div
            aria-live="polite"
            style={{
              marginTop: 6,
              padding: '10px 14px',
              borderRadius: 8,
              background: 'rgba(12, 7, 5, 0.65)',
              border: '1px solid rgba(196, 160, 104, 0.24)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              minHeight: 42,
            }}
          >
            <span style={{ fontSize: 12.5, color: '#E6CB97', fontWeight: 700 }}>
              {hoveredModule ? hoveredModule.label : '12 Connected Worlds'}
            </span>
            <span style={{ fontSize: 12, color: '#D8CBB2', fontFamily: 'var(--font-prose)' }}>
              {hoveredModule ? hoveredModule.summary : 'Hover or click any orbiting module to enter'}
            </span>
          </div>
        </div>

        {/* RIGHT: Central Orbital LifeSphere Emblem + 12 Interactive Module Shortcuts */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            minWidth: 0,
          }}
        >
          {/* Desktop/Tablet Circular Orbital Ring */}
          <div
            className="hidden sm:flex"
            style={{
              position: 'relative',
              width: 340,
              height: 340,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Concentric Gold Orbit Rings */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                width: 280,
                height: 280,
                borderRadius: '50%',
                border: '1px dashed rgba(196, 160, 104, 0.35)',
                pointerEvents: 'none',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                width: 170,
                height: 170,
                borderRadius: '50%',
                border: '1px solid rgba(196, 160, 104, 0.20)',
                pointerEvents: 'none',
              }}
            />

            {/* Central Orbital Emblem */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 2, pointerEvents: 'none' }}>
              <OrbitalEmblem size={76} stroke="#C4A068" />
              <span style={{ marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: 9.5, letterSpacing: '0.14em', color: '#E6CB97', textTransform: 'uppercase' }}>
                LifeSphere
              </span>
            </div>

            {/* 12 Orbiting Module Shortcuts */}
            {ORBIT_MODULE_SHORTCUTS.map((mod, idx) => {
              const Icon = mod.icon;
              const angle = (Math.PI * 2 * idx) / ORBIT_MODULE_SHORTCUTS.length - Math.PI / 2;
              const radius = 140;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;
              const isHov = hoveredModule?.id === mod.id;
              return (
                <motion.button
                  key={mod.id}
                  type="button"
                  aria-label={`${mod.label}: ${mod.summary}`}
                  title={`${mod.label} — ${mod.summary}`}
                  onMouseEnter={() => setHoveredModule(mod)}
                  onMouseLeave={() => setHoveredModule(null)}
                  onFocus={() => setHoveredModule(mod)}
                  onBlur={() => setHoveredModule(null)}
                  onClick={() => router.push(mod.href)}
                  whileHover={prefersReduced ? undefined : { scale: 1.18 }}
                  style={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    width: 40,
                    height: 40,
                    marginLeft: x - 20,
                    marginTop: y - 20,
                    borderRadius: '50%',
                    background: isHov ? '#C4A068' : '#18100B',
                    color: isHov ? '#18100B' : '#E6CB97',
                    border: isHov ? '1px solid #F3DDAE' : '1px solid rgba(196, 160, 104, 0.45)',
                    boxShadow: isHov ? '0 0 20px rgba(196, 160, 104, 0.6)' : '0 6px 16px rgba(12, 7, 5, 0.6)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    zIndex: isHov ? 10 : 4,
                  }}
                >
                  <Icon size={16} />
                </motion.button>
              );
            })}
          </div>

          {/* Mobile Touch-Friendly Module Grid (< 640px) */}
          <div
            className="grid sm:hidden grid-cols-3 gap-2 w-full"
            role="navigation"
            aria-label="LifeSphere Modules"
          >
            {ORBIT_MODULE_SHORTCUTS.map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => router.push(mod.href)}
                  style={{
                    padding: '10px 8px',
                    borderRadius: 8,
                    background: 'rgba(12, 7, 5, 0.65)',
                    border: '1px solid rgba(196, 160, 104, 0.28)',
                    color: '#FBF7ED',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 5,
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={16} style={{ color: '#C4A068' }} />
                  <span style={{ fontSize: 10.5, fontWeight: 600, textAlign: 'center', lineHeight: 1.15 }}>
                    {mod.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
