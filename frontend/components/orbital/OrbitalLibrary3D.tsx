'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  BookOpen,
  FileText,
  Sparkles,
  ArrowUpRight,
  X,
  Plus,
  Pause,
  Play,
  Orbit,
  Compass,
} from 'lucide-react';

export interface OrbitalBookItem {
  id: string;
  title: string;
  category: string;
  date: string;
  summary?: string;
  sourceType: 'document' | 'journal' | 'memory';
  onOpen?: () => void;
}

interface OrbitalLibrary3DProps {
  items: OrbitalBookItem[];
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onAskOrbit?: (item: OrbitalBookItem) => void;
}

const BOOK_BINDINGS = [
  { cover: 'linear-gradient(145deg, #2C1C12 0%, #140C07 100%)', spine: '#100905', accent: '#C4A068', glow: 'rgba(196, 160, 104, 0.45)' },
  { cover: 'linear-gradient(145deg, #2B5943 0%, #142E22 100%)', spine: '#0F241A', accent: '#E6CB97', glow: 'rgba(110, 184, 146, 0.38)' },
  { cover: 'linear-gradient(145deg, #7C3024 0%, #3F150F 100%)', spine: '#2D0E0A', accent: '#F3DDAE', glow: 'rgba(217, 118, 92, 0.38)' },
  { cover: 'linear-gradient(145deg, #4B3518 0%, #241709 100%)', spine: '#1A1006', accent: '#C4A068', glow: 'rgba(196, 160, 104, 0.42)' },
  { cover: 'linear-gradient(145deg, #3A2F4F 0%, #1C1629 100%)', spine: '#130F1D', accent: '#E6CB97', glow: 'rgba(173, 152, 219, 0.35)' },
];

const STARFIELD = [
  { x: 6, y: 12, s: 1.5, o: 0.7 },
  { x: 14, y: 28, s: 1, o: 0.45 },
  { x: 22, y: 8, s: 2, o: 0.8 },
  { x: 31, y: 22, s: 1.2, o: 0.5 },
  { x: 42, y: 14, s: 1.5, o: 0.65 },
  { x: 58, y: 9, s: 1.8, o: 0.75 },
  { x: 67, y: 24, s: 1, o: 0.4 },
  { x: 78, y: 11, s: 2, o: 0.85 },
  { x: 88, y: 20, s: 1.2, o: 0.55 },
  { x: 94, y: 34, s: 1.6, o: 0.7 },
  { x: 9, y: 68, s: 1.4, o: 0.6 },
  { x: 18, y: 84, s: 2, o: 0.75 },
  { x: 29, y: 74, s: 1, o: 0.45 },
  { x: 44, y: 89, s: 1.5, o: 0.6 },
  { x: 63, y: 82, s: 1.8, o: 0.7 },
  { x: 76, y: 76, s: 1.2, o: 0.5 },
  { x: 86, y: 88, s: 2, o: 0.8 },
  { x: 93, y: 64, s: 1.4, o: 0.55 },
];

export default function OrbitalLibrary3D({
  items,
  title = 'Every memory, a book in orbit.',
  subtitle = 'Your real documents, journal chapters, and memories revolve around your LifeSphere core. Hover to pause; click any volume to inspect.',
  eyebrow = '3D SOLAR-SYSTEM LIBRARY',
  emptyActionLabel = 'Add to Your Library',
  onEmptyAction,
  onAskOrbit,
}: OrbitalLibrary3DProps) {
  const prefersReduced = useReducedMotion();
  const [pausedOrbit, setPausedOrbit] = useState<number | null>(null);
  const [isManuallyPaused, setIsManuallyPaused] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<0.6 | 1 | 1.8>(1);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'document' | 'journal' | 'memory'>('all');
  const [hoveredBook, setHoveredBook] = useState<OrbitalBookItem | null>(null);
  const [selectedBook, setSelectedBook] = useState<OrbitalBookItem | null>(null);

  const filteredItems = useMemo(() => {
    if (sourceFilter === 'all') return items;
    return items.filter((item) => item.sourceType === sourceFilter);
  }, [items, sourceFilter]);

  const orbits = useMemo(() => {
    const capped = filteredItems.slice(0, 14);
    if (capped.length === 0) return [];

    const ringConfigs = [
      { radius: 130, duration: 24, reverse: false, tiltX: 66, ringName: 'Inner Orbit • Core' },
      { radius: 204, duration: 36, reverse: true, tiltX: 66, ringName: 'Mid Orbit • Archive' },
      { radius: 274, duration: 50, reverse: false, tiltX: 66, ringName: 'Outer Orbit • Horizon' },
    ];

    const buckets: OrbitalBookItem[][] = [[], [], []];
    capped.forEach((item, idx) => {
      if (idx < 4) buckets[0].push(item);
      else if (idx < 9) buckets[1].push(item);
      else buckets[2].push(item);
    });

    return ringConfigs
      .map((cfg, idx) => ({ ...cfg, orbitIndex: idx, books: buckets[idx] }))
      .filter((o) => o.books.length > 0);
  }, [filteredItems]);

  const counts = useMemo(
    () => ({
      all: items.length,
      document: items.filter((i) => i.sourceType === 'document').length,
      journal: items.filter((i) => i.sourceType === 'journal').length,
      memory: items.filter((i) => i.sourceType === 'memory').length,
    }),
    [items]
  );

  return (
    <section
      aria-label="3D Orbital Library"
      className="ls-film-hero"
      style={{
        position: 'relative',
        overflow: 'hidden',
        padding: 'clamp(22px, 3vw, 32px)',
        background:
          'radial-gradient(circle at 50% 58%, rgba(49, 32, 18, 0.92) 0%, #160E09 48%, #090604 100%)',
      }}
    >
      {/* Deep-Space Starfield */}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1 }}>
        {STARFIELD.map((star, idx) => (
          <span
            key={idx}
            style={{
              position: 'absolute',
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: star.s,
              height: star.s,
              borderRadius: '50%',
              background: idx % 3 === 0 ? '#F3DDAE' : '#FAF7F0',
              opacity: star.o,
              boxShadow: star.s >= 1.8 ? '0 0 8px rgba(243, 221, 174, 0.7)' : 'none',
            }}
          />
        ))}
      </div>

      {/* Header + Astronomy Controls */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 14,
          marginBottom: 14,
          position: 'relative',
          zIndex: 6,
        }}
      >
        <div style={{ maxWidth: 620 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#C4A068',
              textTransform: 'uppercase',
            }}
          >
            <Orbit size={13} />
            <span>{eyebrow}</span>
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.6rem, 2.5vw, 2.25rem)',
              fontWeight: 600,
              color: '#FBF7ED',
              margin: '4px 0 6px',
              lineHeight: 1.1,
            }}
          >
            {title}
          </h2>
          <p
            style={{
              fontFamily: 'var(--font-prose)',
              fontSize: 13.5,
              color: '#D8CBB2',
              margin: 0,
              lineHeight: 1.55,
            }}
          >
            {subtitle}
          </p>
        </div>

        {/* Interactive Orbital Telemetry & Controls */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => setIsManuallyPaused((p) => !p)}
            aria-label={isManuallyPaused ? 'Resume orbital motion' : 'Pause orbital motion'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: isManuallyPaused ? '#18100B' : '#E6CB97',
              background: isManuallyPaused ? '#C4A068' : 'rgba(12, 7, 5, 0.76)',
              border: '1px solid rgba(196, 160, 104, 0.38)',
              borderRadius: 999,
              padding: '6px 12px',
              cursor: 'pointer',
            }}
          >
            {isManuallyPaused ? <Play size={12} /> : <Pause size={12} />}
            <span>{isManuallyPaused ? 'Resume' : 'Pause'}</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 2,
              background: 'rgba(12, 7, 5, 0.76)',
              border: '1px solid rgba(196, 160, 104, 0.30)',
              borderRadius: 999,
              padding: 3,
            }}
          >
            {([0.6, 1, 1.8] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setSpeedMultiplier(spd)}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10.5,
                  padding: '3px 8px',
                  borderRadius: 999,
                  border: 'none',
                  cursor: 'pointer',
                  background: speedMultiplier === spd ? '#C4A068' : 'transparent',
                  color: speedMultiplier === spd ? '#18100B' : '#D8CBB2',
                  fontWeight: speedMultiplier === spd ? 700 : 500,
                }}
              >
                {spd}x
              </button>
            ))}
          </div>

          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: '#E6CB97',
              background: 'rgba(12, 7, 5, 0.76)',
              border: '1px solid rgba(196, 160, 104, 0.30)',
              borderRadius: 999,
              padding: '6px 12px',
            }}
          >
            {filteredItems.length} {filteredItems.length === 1 ? 'Volume' : 'Volumes'} in Orbit
          </div>
        </div>
      </div>

      {/* Source Filter Chips + Live Telemetry Readout */}
      {items.length > 0 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            marginBottom: 8,
            position: 'relative',
            zIndex: 6,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'document', label: `Documents (${counts.document})` },
                { id: 'journal', label: `Journal (${counts.journal})` },
                { id: 'memory', label: `Memories (${counts.memory})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10.5,
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: sourceFilter === tab.id ? '1px solid #C4A068' : '1px solid rgba(196, 160, 104, 0.22)',
                  background: sourceFilter === tab.id ? 'rgba(196, 160, 104, 0.2)' : 'rgba(12, 7, 5, 0.55)',
                  color: sourceFilter === tab.id ? '#FBF7ED' : '#C8B79F',
                  cursor: 'pointer',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: hoveredBook ? '#F3DDAE' : '#9C8A74',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Compass size={12} style={{ color: '#C4A068' }} />
            <span>
              {hoveredBook
                ? `${hoveredBook.title} • ${hoveredBook.category} (${hoveredBook.date})`
                : 'Hover any orbiting volume to lock telemetry'}
            </span>
          </div>
        </div>
      )}

      {/* 3D Solar-System Orbital Stage */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 'clamp(360px, 46vw, 490px)',
          perspective: '1150px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          zIndex: 3,
        }}
      >
        {/* Cosmic Nebula & Warm Radial Core Glow */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            width: 'min(640px, 94%)',
            height: 230,
            borderRadius: '50%',
            background:
              'radial-gradient(ellipse, rgba(196, 160, 104, 0.22) 0%, rgba(124, 48, 36, 0.12) 45%, transparent 72%)',
            pointerEvents: 'none',
          }}
        />

        {/* Central Glowing LifeSphere Solar Core */}
        <div
          style={{
            position: 'relative',
            zIndex: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <motion.div
            animate={prefersReduced ? undefined : { scale: [1, 1.09, 1] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              width: 62,
              height: 62,
              borderRadius: '50%',
              background: 'radial-gradient(circle at 35% 30%, #FFF3D1, #E6CB97 30%, #C4A068 62%, #6B4A1E 100%)',
              boxShadow:
                '0 0 36px rgba(243, 221, 174, 0.75), 0 0 84px rgba(196, 160, 104, 0.35), inset 0 0 14px rgba(255, 255, 255, 0.45)',
              border: '1px solid rgba(255, 243, 209, 0.72)',
            }}
          />
          <span
            style={{
              marginTop: 8,
              fontFamily: 'var(--font-mono)',
              fontSize: 9.5,
              letterSpacing: '0.16em',
              color: '#F3DDAE',
              textTransform: 'uppercase',
            }}
          >
            LifeSphere Core
          </span>
        </div>

        {/* Empty State */}
        {orbits.length === 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 6,
            }}
          >
            <div
              style={{
                position: 'absolute',
                width: 280,
                height: 116,
                borderRadius: '50%',
                border: '1px dashed rgba(196, 160, 104, 0.38)',
                pointerEvents: 'none',
              }}
            />
            <motion.button
              type="button"
              whileHover={prefersReduced ? undefined : { y: -6, scale: 1.04 }}
              onClick={onEmptyAction}
              style={{
                marginTop: 128,
                padding: '14px 22px',
                borderRadius: 10,
                background: 'linear-gradient(145deg, #2C1C12 0%, #18100B 100%)',
                border: '1px solid rgba(196, 160, 104, 0.5)',
                boxShadow: '0 16px 36px rgba(12, 7, 5, 0.7)',
                color: '#FBF7ED',
                cursor: onEmptyAction ? 'pointer' : 'default',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                textAlign: 'left',
              }}
            >
              <BookOpen size={20} style={{ color: '#C4A068', flexShrink: 0 }} />
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 600 }}>
                  {items.length === 0 ? 'Your Orbital Library is Empty' : `No ${sourceFilter} volumes in orbit`}
                </div>
                <div style={{ fontSize: 12, color: '#D8CBB2' }}>
                  {items.length === 0 ? emptyActionLabel : 'Switch filter above to explore other records'}
                </div>
              </div>
              {items.length === 0 && onEmptyAction && <Plus size={16} style={{ color: '#C4A068' }} />}
            </motion.button>
          </div>
        )}

        {/* Concentric Tilted 3D Orbital Rings */}
        {orbits.map((orbit) => {
          const isPaused =
            isManuallyPaused || pausedOrbit === orbit.orbitIndex || Boolean(selectedBook);
          const duration = prefersReduced ? 240 : Math.max(8, orbit.duration / speedMultiplier);
          return (
            <div
              key={orbit.orbitIndex}
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: orbit.radius * 2,
                height: orbit.radius * 2,
                marginLeft: -orbit.radius,
                marginTop: -orbit.radius,
                transformStyle: 'preserve-3d',
                transform: `rotateX(${orbit.tiltX}deg)`,
                pointerEvents: 'none',
              }}
            >
              {/* Luminous Gold Orbital Track */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  border:
                    pausedOrbit === orbit.orbitIndex
                      ? '1.5px solid rgba(243, 221, 174, 0.62)'
                      : '1px solid rgba(196, 160, 104, 0.30)',
                  boxShadow:
                    pausedOrbit === orbit.orbitIndex
                      ? '0 0 28px rgba(196, 160, 104, 0.24)'
                      : '0 0 18px rgba(196, 160, 104, 0.08)',
                  transition: 'all 0.25s ease',
                }}
              />

              {/* Rotating Ring Carrying 3D Books */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  transformStyle: 'preserve-3d',
                  animation: `ls-solar-orbit ${duration}s linear infinite`,
                  animationDirection: orbit.reverse ? 'reverse' : 'normal',
                  animationPlayState: isPaused ? 'paused' : 'running',
                }}
              >
                {orbit.books.map((book, bIdx) => {
                  const angle = (360 / orbit.books.length) * bIdx;
                  const binding = BOOK_BINDINGS[(orbit.orbitIndex * 3 + bIdx) % BOOK_BINDINGS.length];
                  const isHovered = hoveredBook?.id === book.id;
                  return (
                    <div
                      key={book.id}
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        transformStyle: 'preserve-3d',
                        transform: `rotateZ(${angle}deg) translateX(${orbit.radius}px) rotateZ(${-angle}deg) rotateX(-${orbit.tiltX}deg)`,
                        pointerEvents: 'auto',
                      }}
                    >
                      <div
                        style={{
                          transformStyle: 'preserve-3d',
                          animation: `ls-solar-orbit ${duration}s linear infinite`,
                          animationDirection: orbit.reverse ? 'normal' : 'reverse',
                          animationPlayState: isPaused ? 'paused' : 'running',
                        }}
                      >
                        <button
                          type="button"
                          onMouseEnter={() => {
                            setPausedOrbit(orbit.orbitIndex);
                            setHoveredBook(book);
                          }}
                          onMouseLeave={() => {
                            setPausedOrbit(null);
                            setHoveredBook(null);
                          }}
                          onFocus={() => {
                            setPausedOrbit(orbit.orbitIndex);
                            setHoveredBook(book);
                          }}
                          onBlur={() => {
                            setPausedOrbit(null);
                            setHoveredBook(null);
                          }}
                          onClick={() => setSelectedBook(book)}
                          aria-label={`Open ${book.title} (${book.category})`}
                          className="ls-3d-hardcover-btn"
                          style={{
                            position: 'relative',
                            width: 70,
                            height: 98,
                            marginLeft: -35,
                            marginTop: -49,
                            transformStyle: 'preserve-3d',
                            transform: isHovered ? 'rotateY(-6deg) scale(1.12) translateY(-6px)' : 'rotateY(-18deg)',
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            transition: 'transform 0.25s ease',
                          }}
                        >
                          {/* Front Cover */}
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              borderRadius: '3px 7px 7px 3px',
                              background: binding.cover,
                              border: `1px solid ${isHovered ? '#F3DDAE' : `${binding.accent}88`}`,
                              boxShadow: isHovered
                                ? `0 14px 32px ${binding.glow}, 0 0 22px rgba(243, 221, 174, 0.35)`
                                : '0 10px 22px rgba(12, 7, 5, 0.65)',
                              padding: '8px 7px',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              textAlign: 'left',
                              transform: 'translateZ(7px)',
                            }}
                          >
                            <span
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 7.5,
                                color: binding.accent,
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {book.category}
                            </span>
                            <span
                              style={{
                                fontFamily: 'var(--font-display)',
                                fontSize: 12,
                                fontWeight: 600,
                                color: '#FBF7ED',
                                lineHeight: 1.12,
                                display: '-webkit-box',
                                WebkitLineClamp: 3,
                                WebkitBoxOrient: 'vertical' as any,
                                overflow: 'hidden',
                              }}
                            >
                              {book.title}
                            </span>
                            <span
                              style={{
                                fontFamily: 'var(--font-mono)',
                                fontSize: 7,
                                color: '#D8CBB2',
                                opacity: 0.85,
                              }}
                            >
                              {book.date}
                            </span>
                          </div>

                          {/* Left Book Spine */}
                          <div
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              top: 0,
                              bottom: 0,
                              left: 0,
                              width: 14,
                              background: binding.spine,
                              borderLeft: `1px solid ${binding.accent}66`,
                              transform: 'rotateY(-90deg) translateZ(7px)',
                            }}
                          />

                          {/* Right Page-Edge Block */}
                          <div
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              top: 2,
                              bottom: 2,
                              right: 0,
                              width: 12,
                              background:
                                'repeating-linear-gradient(90deg, #EFE6D4 0px, #EFE6D4 2px, #D8CBB2 2px, #D8CBB2 3px)',
                              transform: 'rotateY(90deg) translateZ(6px)',
                            }}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Selected Volume / Planet Inspection Panel */}
        <AnimatePresence>
          {selectedBook && (
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{
                position: 'relative',
                zIndex: 20,
                width: 'min(450px, 94%)',
                background: 'linear-gradient(155deg, #FBF7ED 0%, #EFE6D4 100%)',
                color: '#18100B',
                borderRadius: 14,
                border: '1px solid rgba(196, 160, 104, 0.65)',
                boxShadow: '0 28px 64px rgba(12, 7, 5, 0.85)',
                padding: '22px 24px',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10,
                      fontWeight: 700,
                      color: '#9C7A47',
                      textTransform: 'uppercase',
                      letterSpacing: '0.1em',
                    }}
                  >
                    {selectedBook.sourceType} • {selectedBook.category} • {selectedBook.date}
                  </span>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 24,
                      fontWeight: 600,
                      color: '#18100B',
                      margin: '4px 0 0',
                      lineHeight: 1.12,
                    }}
                  >
                    {selectedBook.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  aria-label="Close book preview"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    border: '1px solid rgba(110, 82, 52, 0.25)',
                    background: '#FBF7ED',
                    color: '#18100B',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <X size={14} />
                </button>
              </div>

              <p
                style={{
                  fontFamily: 'var(--font-prose)',
                  fontSize: 13.5,
                  color: '#4A3A2A',
                  lineHeight: 1.6,
                  margin: 0,
                  display: '-webkit-box',
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: 'vertical' as any,
                  overflow: 'hidden',
                }}
              >
                {selectedBook.summary || 'Persisted record in your LifeSphere archive.'}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
                {selectedBook.onOpen && (
                  <button
                    type="button"
                    onClick={() => {
                      const fn = selectedBook.onOpen;
                      setSelectedBook(null);
                      fn?.();
                    }}
                    className="ls-btn-primary"
                  >
                    <FileText size={14} style={{ color: '#C4A068' }} />
                    <span>Open Full Record</span>
                    <ArrowUpRight size={14} />
                  </button>
                )}
                {onAskOrbit && (
                  <button
                    type="button"
                    onClick={() => {
                      const b = selectedBook;
                      setSelectedBook(null);
                      onAskOrbit(b);
                    }}
                    className="ls-btn-secondary"
                  >
                    <Sparkles size={14} style={{ color: '#9C7A47' }} />
                    <span>Ask Orbit AI</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedBook(null)}
                  className="ls-btn-secondary"
                >
                  Back to Orbit
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
