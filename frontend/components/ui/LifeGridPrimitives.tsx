'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Pause,
  Play,
  Cpu,
  Sliders,
  Sparkles,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import { PROVENANCE_STYLES } from '@/styles/designTokens';

/* ═══════════════════════════════════════════════════════════════════════════
   1. ANIMATED NUMBER COUNTER
   Smoothly interpolates numeric values while respecting prefers-reduced-motion
   ═══════════════════════════════════════════════════════════════════════════ */
interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  durationMs?: number;
}

export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  durationMs = 650,
}: AnimatedNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const [displayVal, setDisplayVal] = useState<number>(value);
  const prevValRef = useRef<number>(value);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayVal(value);
      prevValRef.current = value;
      return;
    }

    const startVal = prevValRef.current;
    const delta = value - startVal;
    if (Math.abs(delta) < 0.001) {
      setDisplayVal(value);
      return;
    }

    let rafId: number;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayVal(startVal + delta * eased);

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayVal(value);
        prevValRef.current = value;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs, prefersReducedMotion]);

  const formatted =
    decimals > 0
      ? displayVal.toFixed(decimals)
      : Math.round(displayVal).toLocaleString('en-IN');

  return (
    <span>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   2. PROVENANCE / STATUS BADGE (Supports Dark & Light Architectural Surfaces)
   ═══════════════════════════════════════════════════════════════════════════ */
export function ProvenanceBadge({
  origin,
  tone = 'dark',
}: {
  origin?: string;
  tone?: 'dark' | 'light';
}) {
  const key = (origin || 'SIMULATED').toUpperCase();
  const style = PROVENANCE_STYLES[key] || PROVENANCE_STYLES.SIMULATED;
  const isLight = tone === 'light';

  const color = isLight ? style.lightColor || style.color : style.color;
  const bg = isLight ? style.lightBg || style.bg : style.bg;
  const border = isLight ? style.lightBorder || style.border : style.border;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 10px',
        borderRadius: 999,
        fontSize: 10.5,
        fontWeight: 700,
        letterSpacing: '0.07em',
        textTransform: 'uppercase',
        color,
        background: bg,
        border: `1px solid ${border}`,
        fontFamily: 'var(--font-mono)',
        whiteSpace: 'nowrap',
        flexShrink: 0,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: color,
          flexShrink: 0,
        }}
      />
      {style.label}
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   3. ARCHITECTURAL TWO-COLUMN CINEMATIC HERO (THIRD PASS RECONSTRUCTION)
   - Left: Product label, "Understand your home beyond the numbers.", description,
     Primary CTA (Explore Digital Twin), Secondary CTA (Run a Simulation),
     and a dedicated supporting energy telemetry bar.
   - Right: Large realistic modern home photography/video with an elegant
     SVG energy-flow overlay and a single non-colliding bottom status bar.
   ═══════════════════════════════════════════════════════════════════════════ */
export interface HeroSlideItem {
  id: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  subcopy: string;
  ctaLabel: string;
  ctaHref: string;
  videoSrc: string;
  imageFallback: string;
  metricLabel: string;
  metricValue: string;
  accentColor: string;
  zoneHighlight: string;
  zonePowerKw: string;
  efficiencyDelta: string;
}

export const DEFAULT_HERO_SLIDES: HeroSlideItem[] = [
  {
    id: 'slide-sync',
    eyebrow: 'LIFESPHERE • INTELLIGENT LIVING & HOUSEHOLD MANAGEMENT PLATFORM',
    headline: 'Your life. Your home. Your resources. One intelligent ecosystem.',
    subheadline: 'Personal Intelligence, GRIDMIND, Safe-to-Save, and Space Intelligence united by your Adaptive Household Twin.',
    subcopy:
      'LifeSphere connects your personal documents and memories, household energy physics, monthly financial planning, and physical belongings into one intelligent living ecosystem.',
    ctaLabel: 'Explore Adaptive Twin',
    ctaHref: '/twin',
    videoSrc: '',
    imageFallback: '/images/hero-home-sync.jpg',
    metricLabel: 'Ecosystem Modules',
    metricValue: '4 Modules • Adaptive Twin Active',
    accentColor: '#C4A068',
    zoneHighlight: 'Adaptive Household Twin',
    zonePowerKw: '1.84 kW Active Flow',
    efficiencyDelta: '88% Calibrated Confidence',
  },
  {
    id: 'slide-energy',
    eyebrow: 'MODULE 2 • GRIDMIND — ENERGY INTELLIGENCE',
    headline: 'Your life. Your home. Your resources. One intelligent ecosystem.',
    subheadline: 'See where every kilowatt-hour and rupee goes.',
    subcopy:
      'GRIDMIND tracks progressive slab thresholds, HVAC thermal duty cycles, and appliance-level cost drivers with full data provenance—distinguishing measured bills from simulated scenarios.',
    ctaLabel: 'Open GRIDMIND Studio',
    ctaHref: '/analytics',
    videoSrc: '',
    imageFallback: '/images/hero-energy-grid.jpg',
    metricLabel: 'GRIDMIND Engine',
    metricValue: 'BESCOM Multi-Slab + ToD Ready',
    accentColor: '#9DBFA9',
    zoneHighlight: 'Progressive Slab Monitor',
    zonePowerKw: 'Slab 2 → Slab 3 Threshold',
    efficiencyDelta: '₹343/mo Avoidable Surge',
  },
  {
    id: 'slide-simulate',
    eyebrow: 'MODULE 3 • SAFE-TO-SAVE — FINANCIAL INTELLIGENCE',
    headline: 'Your life. Your home. Your resources. One intelligent ecosystem.',
    subheadline: 'Deterministic cash-flow forecasting and safe-to-save planning.',
    subcopy:
      'Safe-to-Save integrates your calibrated GRIDMIND electricity bill, recurring subscriptions, and emergency buffer targets to compute how much you can safely set aside each month.',
    ctaLabel: 'Open Safe-to-Save',
    ctaHref: '/safe-to-save',
    videoSrc: '',
    imageFallback: '/images/hero-simulate-tomorrow.jpg',
    metricLabel: 'Safe-to-Save Core',
    metricValue: '3-Month Emergency Buffer Ready',
    accentColor: '#7775EF',
    zoneHighlight: 'Financial Forecast Engine',
    zonePowerKw: '₹36,420/mo Safe-to-Save',
    efficiencyDelta: 'Advisory • User-Controlled',
  },
  {
    id: 'slide-connected',
    eyebrow: 'MODULES 1 & 4 • PERSONAL & SPACE INTELLIGENCE',
    headline: 'Your life. Your home. Your resources. One intelligent ecosystem.',
    subheadline: 'Every document, memory, room, and QR storage box connected.',
    subcopy:
      'Archive documents with OCR, explore your chronological LifeStream, and map every physical belonging and QR-labelled storage box to the exact room or external vault in your home.',
    ctaLabel: 'Explore Space & Personal',
    ctaHref: '/space',
    videoSrc: '',
    imageFallback: '/images/hero-life-connected.jpg',
    metricLabel: 'Connected Context',
    metricValue: 'LifeSphere + GRIDMIND + Orbit AI',
    accentColor: '#C4A068',
    zoneHighlight: 'Document → Twin Pipeline',
    zonePowerKw: 'OCR Bill Auto-Calibration',
    efficiencyDelta: 'Private RLS Vault Verified',
  },
];

interface CinematicHeroCarouselProps {
  slides?: HeroSlideItem[];
  onNavigate: (href: string) => void;
  liveKwh?: number;
  liveCostInr?: number;
}

export function CinematicHeroCarousel({
  slides = DEFAULT_HERO_SLIDES,
  onNavigate,
  liveKwh = 335.4,
  liveCostInr = 2588,
}: CinematicHeroCarouselProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;
  const activeSlide = slides[activeIndex];

  const nextSlide = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % count);
  }, [count]);

  const prevSlide = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + count) % count);
  }, [count]);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = setInterval(nextSlide, 7000);
    return () => clearInterval(timer);
  }, [isPaused, prefersReducedMotion, nextSlide]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      nextSlide();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prevSlide();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (deltaX > 45) prevSlide();
    else if (deltaX < -45) nextSlide();
    touchStartX.current = null;
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="LIFEGRID Architectural Digital Twin Showcase"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        position: 'relative',
        width: '100%',
        outline: 'none',
        padding: 'clamp(12px, 2vw, 24px) 0 clamp(24px, 3vw, 36px)',
      }}
    >
      {/* ── INTENTIONAL TWO-COLUMN ARCHITECTURAL COMPOSITION ── */}
      <div className="lg-hero-split-grid">
        {/* LEFT COLUMN: Editorial Product Narrative, Actions & Supporting Telemetry */}
        <div
          style={{
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 22,
          }}
        >
          {/* Small Product Label Pill */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 13px',
                borderRadius: 999,
                background: '#18100B',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: activeSlide.accentColor,
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'normal',
                lineHeight: 1.35,
                maxWidth: '100%',
              }}
            >
              <Sparkles size={13} style={{ color: activeSlide.accentColor, flexShrink: 0 }} />
              <span>{activeSlide.eyebrow}</span>
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 11px',
                borderRadius: 999,
                background: 'rgba(23, 185, 151, 0.12)',
                border: '1px solid rgba(23, 185, 151, 0.32)',
                fontSize: 10.5,
                fontWeight: 700,
                color: '#9DBFA9',
                fontFamily: 'var(--font-mono)',
                whiteSpace: 'nowrap',
              }}
            >
              <ShieldCheck size={12} />
              <span>85% BILL-CALIBRATED</span>
            </span>
          </div>

          {/* Main Display Heading */}
          <div>
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.15rem, 3.35vw, 3.25rem)',
                fontWeight: 800,
                color: '#FBF7ED',
                lineHeight: 1.07,
                letterSpacing: '-0.032em',
                margin: '0 0 14px',
              }}
            >
              {activeSlide.headline}
            </h1>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.id + '-copy'}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              >
                <div
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 'clamp(1.22rem, 1.7vw, 1.5rem)',
                    color: '#C4A068',
                    marginBottom: 12,
                    lineHeight: 1.25,
                  }}
                >
                  {activeSlide.subheadline}
                </div>

                <p
                  style={{
                    fontSize: 16,
                    color: '#D8CBB2',
                    lineHeight: 1.68,
                    margin: 0,
                    maxWidth: '54ch',
                    fontWeight: 400,
                  }}
                >
                  {activeSlide.subcopy}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Primary & Secondary Action CTAs */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <button
              onClick={() => onNavigate('/twin')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
                padding: '13px 24px',
                borderRadius: 12,
                background: 'linear-gradient(135deg, #C4A068 0%, #9DBFA9 100%)',
                color: '#0C0705',
                fontWeight: 800,
                fontSize: 14,
                border: 'none',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: '0 12px 28px rgba(37, 184, 223, 0.26)',
                transition: 'transform 0.18s ease',
              }}
            >
              <Cpu size={16} />
              <span>Explore Digital Twin</span>
              <ArrowUpRight size={16} />
            </button>

            <button
              onClick={() => onNavigate('/twin?mode=simulator')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '13px 22px',
                borderRadius: 12,
                background: '#18100B',
                color: '#FBF7ED',
                fontWeight: 700,
                fontSize: 14,
                border: '1px solid rgba(255, 255, 255, 0.16)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'background 0.18s ease',
              }}
            >
              <Sliders size={15} style={{ color: '#C4A068' }} />
              <span>Run a Simulation</span>
            </button>
          </div>

          {/* Dedicated Supporting Energy Metrics Section (Not crowding the photo!) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 12,
              paddingTop: 18,
              borderTop: '1px solid rgba(255, 255, 255, 0.09)',
            }}
          >
            <div
              style={{
                background: '#18100B',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 12,
                padding: '12px 14px',
                minWidth: 0,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: '#B5A38C',
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}
              >
                MONTHLY LOAD
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  color: '#FBF7ED',
                  marginTop: 4,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {liveKwh} kWh
              </div>
              <div style={{ fontSize: 11.5, color: '#C4A068', marginTop: 2 }}>
                4 Active Zones
              </div>
            </div>

            <div
              style={{
                background: '#18100B',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 12,
                padding: '12px 14px',
                minWidth: 0,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: '#B5A38C',
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}
              >
                PROJECTED BILL
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  color: '#9DBFA9',
                  marginTop: 4,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                ₹{liveCostInr.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: 11.5, color: '#D8CBB2', marginTop: 2 }}>
                BESCOM LT-2a
              </div>
            </div>

            <div
              style={{
                background: '#18100B',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: 12,
                padding: '12px 14px',
                minWidth: 0,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: '#B5A38C',
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}
              >
                OPTIMISATION
              </div>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: '#C4A068',
                  marginTop: 4,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {activeSlide.efficiencyDelta}
              </div>
              <div style={{ fontSize: 11.5, color: '#D8CBB2', marginTop: 2 }}>
                {activeSlide.zonePowerKw}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Large Architectural Home Visual + Clean Single Docked Telemetry Strip */}
        <div
          style={{
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {/* Responsive Architectural Visual Frame */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '16 / 10',
              minHeight: 340,
              borderRadius: 22,
              overflow: 'hidden',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              boxShadow: '0 28px 68px rgba(0, 0, 0, 0.56)',
              background: '#18100B',
            }}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSlide.id + '-media'}
                initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 1.03 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0.15 : 0.65, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: 'absolute',
                  inset: 0,
                }}
              >
                <motion.img
                  src={activeSlide.imageFallback}
                  alt={activeSlide.subheadline}
                  initial={{ scale: 1 }}
                  animate={{ scale: prefersReducedMotion ? 1 : 1.045 }}
                  transition={{ duration: 8, ease: 'easeOut' }}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition: 'center',
                    filter: 'brightness(0.96) contrast(1.05)',
                  }}
                />

                {!prefersReducedMotion && activeSlide.videoSrc && !videoFailed[activeSlide.id] && (
                  <video
                    key={activeSlide.videoSrc}
                    src={activeSlide.videoSrc}
                    poster={activeSlide.imageFallback}
                    muted
                    autoPlay
                    loop
                    playsInline
                    preload="metadata"
                    onError={() =>
                      setVideoFailed((prev) => ({ ...prev, [activeSlide.id]: true }))
                    }
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      opacity: 0.92,
                    }}
                  />
                )}

                {/* Subtle Bottom Vignette Only for the Docked Telemetry Bar */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(180deg, rgba(9,14,23,0.08) 0%, rgba(9,14,23,0.04) 55%, rgba(9,14,23,0.78) 100%)',
                  }}
                />

                {/* Elegant Architectural Energy-Flow SVG Overlay */}
                <svg
                  viewBox="0 0 800 500"
                  preserveAspectRatio="xMidYMid slice"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    pointerEvents: 'none',
                  }}
                >
                  <defs>
                    <linearGradient id="archEnergyStream" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#C4A068" stopOpacity="0.85" />
                      <stop offset="50%" stopColor="#9DBFA9" stopOpacity="0.95" />
                      <stop offset="100%" stopColor="#C4A068" stopOpacity="0.85" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 110 320 Q 280 190, 450 250 T 700 175"
                    fill="none"
                    stroke="url(#archEnergyStream)"
                    strokeWidth="2.2"
                    strokeDasharray="9 7"
                    style={{
                      animation: prefersReducedMotion ? 'none' : 'energyFlow 5s linear infinite',
                    }}
                  />
                  <circle cx="265" cy="235" r="5.5" fill="#C4A068" />
                  <circle cx="265" cy="235" r="13" fill="rgba(37, 184, 223, 0.24)" />
                  <circle cx="465" cy="252" r="5.5" fill="#9DBFA9" />
                  <circle cx="465" cy="252" r="13" fill="rgba(23, 185, 151, 0.24)" />
                  <circle cx="645" cy="190" r="5.5" fill="#C4A068" />
                  <circle cx="645" cy="190" r="13" fill="rgba(221, 170, 102, 0.24)" />
                </svg>
              </motion.div>
            </AnimatePresence>

            {/* Single Clean Bottom-Docked Glass Status Bar (Never collides with top/photo center) */}
            <div
              style={{
                position: 'absolute',
                left: 16,
                right: 16,
                bottom: 16,
                zIndex: 3,
                background: 'rgba(9, 14, 23, 0.86)',
                backdropFilter: 'blur(16px)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: 14,
                padding: '11px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <Activity size={16} style={{ color: '#9DBFA9', flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: '#FBF7ED',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeSlide.zoneHighlight}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#D8CBB2' }}>
                    {activeSlide.metricLabel}: <strong style={{ color: '#C4A068' }}>{activeSlide.metricValue}</strong>
                  </div>
                </div>
              </div>

              <button
                onClick={() => onNavigate(activeSlide.ctaHref)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 999,
                  background: 'rgba(37, 184, 223, 0.16)',
                  border: '1px solid rgba(37, 184, 223, 0.38)',
                  color: '#FBF7ED',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span>{activeSlide.ctaLabel}</span>
                <ArrowUpRight size={13} style={{ color: '#C4A068' }} />
              </button>
            </div>
          </div>

          {/* Below-Frame Carousel Navigation & Progress Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {slides.map((sl, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={sl.id}
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Slide ${idx + 1}: ${sl.eyebrow}`}
                    aria-current={active ? 'true' : undefined}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '6px 12px',
                      borderRadius: 999,
                      background: active ? '#241912' : '#18100B',
                      border: active
                        ? `1px solid ${sl.accentColor}`
                        : '1px solid rgba(255, 255, 255, 0.09)',
                      color: active ? '#FBF7ED' : '#B5A38C',
                      fontSize: 11.5,
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        fontWeight: 700,
                        color: active ? sl.accentColor : '#B5A38C',
                      }}
                    >
                      0{idx + 1}
                    </span>
                    <span>
                      {idx === 0
                        ? 'Digital Twin'
                        : idx === 1
                        ? 'Tariff & Load'
                        : idx === 2
                        ? 'Simulations'
                        : 'LifeSphere OS'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Resume slide rotation' : 'Pause slide rotation'}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#18100B',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#FBF7ED',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                {isPaused ? <Play size={13} /> : <Pause size={13} />}
              </button>
              <button
                onClick={prevSlide}
                aria-label="Previous slide"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#18100B',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#FBF7ED',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronLeft size={15} />
              </button>
              <button
                onClick={nextSlide}
                aria-label="Next slide"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#18100B',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#FBF7ED',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   4. REUSABLE HORIZONTAL INTERACTIVE CAROUSEL
   ═══════════════════════════════════════════════════════════════════════════ */
interface HorizontalCarouselProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  children: React.ReactNode;
  rightSlot?: React.ReactNode;
  tone?: 'dark' | 'light';
}

export function HorizontalCarousel({
  title,
  eyebrow,
  subtitle,
  children,
  rightSlot,
  tone = 'dark',
}: HorizontalCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const isLight = tone === 'light';

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 12);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 12);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [updateScrollState]);

  const scrollByAmount = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(320, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <section style={{ width: '100%' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 16,
          marginBottom: 20,
          flexWrap: 'wrap',
        }}
      >
        <div>
          {eyebrow && (
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: isLight ? '#0369A1' : '#C4A068',
                fontFamily: 'var(--font-mono)',
                marginBottom: 6,
              }}
            >
              {eyebrow}
            </div>
          )}
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.45rem, 2.2vw, 1.95rem)',
              fontWeight: 800,
              color: isLight ? '#121A25' : '#FBF7ED',
              margin: 0,
              letterSpacing: '-0.025em',
            }}
          >
            {title}
          </h2>
          {subtitle && (
            <p
              style={{
                fontSize: 15,
                color: isLight ? '#354354' : '#D8CBB2',
                margin: '6px 0 0',
                lineHeight: 1.6,
              }}
            >
              {subtitle}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {rightSlot}
          <button
            onClick={() => scrollByAmount(-1)}
            disabled={!canScrollLeft}
            aria-label={`Scroll ${title} left`}
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: isLight ? '#FFFFFF' : '#241912',
              border: isLight
                ? '1px solid rgba(18,26,37,0.14)'
                : '1px solid rgba(255,255,255,0.14)',
              color: isLight ? '#121A25' : '#FBF7ED',
              opacity: canScrollLeft ? 1 : 0.45,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canScrollLeft ? 'pointer' : 'not-allowed',
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => scrollByAmount(1)}
            disabled={!canScrollRight}
            aria-label={`Scroll ${title} right`}
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: isLight ? '#FFFFFF' : '#241912',
              border: isLight
                ? '1px solid rgba(18,26,37,0.14)'
                : '1px solid rgba(255,255,255,0.14)',
              color: isLight ? '#121A25' : '#FBF7ED',
              opacity: canScrollRight ? 1 : 0.45,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: canScrollRight ? 'pointer' : 'not-allowed',
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="lg-scroll-hide"
        style={{
          display: 'flex',
          gap: 18,
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          paddingBottom: 8,
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {children}
      </div>
    </section>
  );
}
