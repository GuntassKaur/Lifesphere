'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { BookOpen, FileText, Sparkles, ArrowUpRight, X, Plus } from 'lucide-react';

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
  { cover: 'linear-gradient(145deg, #2C1C12 0%, #18100B 100%)', spine: '#140C07', accent: '#C4A068' },
  { cover: 'linear-gradient(145deg, #2F5D46 0%, #1B3829 100%)', spine: '#152B20', accent: '#E6CB97' },
  { cover: 'linear-gradient(145deg, #7C3024 0%, #4A1B14 100%)', spine: '#3B150F', accent: '#E6CB97' },
  { cover: 'linear-gradient(145deg, #4A3418 0%, #281B0C 100%)', spine: '#1F1409', accent: '#C4A068' },
  { cover: 'linear-gradient(145deg, #5C4426 0%, #332412 100%)', spine: '#261A0D', accent: '#F3DDAE' },
];

export default function OrbitalLibrary3D({
  items,
  title = 'Every memory, a book in orbit.',
  subtitle = 'Your real documents, journal chapters, and memories revolve around your LifeSphere core. Hover to pause; click any volume to open.',
  eyebrow = '3D SOLAR-SYSTEM LIBRARY',
  emptyActionLabel = 'Add to Your Library',
  onEmptyAction,
  onAskOrbit,
}: OrbitalLibrary3DProps) {
  const prefersReduced = useReducedMotion();
  const [pausedOrbit, setPausedOrbit] = useState<number | null>(null);
  const [selectedBook, setSelectedBook] = useState<OrbitalBookItem | null>(null);

  // Distribute real user records across up to 3 concentric orbital rings
  const orbits = useMemo(() => {
    const capped = items.slice(0, 14);
    if (capped.length === 0) return [];

    const ringConfigs = [
      { radius: 132, duration: 26, reverse: false, tiltX: 66 },
      { radius: 205, duration: 38, reverse: true, tiltX: 66 },
      { radius: 274, duration: 52, reverse: false, tiltX: 66 },
    ];

    // Inner ring gets up to 4, middle up to 5, outer up to 5
    const buckets: OrbitalBookItem[][] = [[], [], []];
    capped.forEach((item, idx) => {
      if (idx < 4) buckets[0].push(item);
      else if (idx < 9) buckets[1].push(item);
      else buckets[2].push(item);
    });

    return ringConfigs
      .map((cfg, idx) => ({ ...cfg, orbitIndex: idx, books: buckets[idx] }))
      .filter((o) => o.books.length > 0);
  }, [items]);

  return (
    <section
      aria-label="3D Orbital Library"
      className="ls-film-hero"
      style={{
        position: 'relative',
        overflow: 'hidden',
        padding: 'clamp(22px, 3vw, 32px)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
          position: 'relative',
          zIndex: 5,
        }}
      >
        <div style={{ maxWidth: 640 }}>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 10.5,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#C4A068',
              textTransform: 'uppercase',
            }}
          >
            {eyebrow}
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

        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            color: '#E6CB97',
            background: 'rgba(12, 7, 5, 0.72)',
            border: '1px solid rgba(196, 160, 104, 0.30)',
            borderRadius: 999,
            padding: '6px 14px',
          }}
        >
          {items.length} {items.length === 1 ? 'Volume' : 'Volumes'} in Orbit
        </div>
      </div>

      {/* 3D Solar-System Orbital Stage */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: 'clamp(360px, 46vw, 480px)',
          perspective: '1100px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {/* Warm Radial Floor Glow */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            width: 'min(580px, 90%)',
            height: 200,
            borderRadius: '50%',
            background: 'radial-gradient(ellipse, rgba(196, 160, 104, 0.16) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />

        {/* Central Glowing LifeSphere Core */}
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
            animate={prefersReduced ? undefined : { scale: [1, 1.08, 1] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'radial-gradient(circle at 35% 30%, #F3DDAE, #C4A068 48%, #6B4A1E)',
              boxShadow: '0 0 42px rgba(196, 160, 104, 0.65), 0 0 80px rgba(196, 160, 104, 0.25)',
              border: '1px solid rgba(243, 221, 174, 0.6)',
            }}
          />
          <span
            style={{
              marginTop: 8,
              fontFamily: 'var(--font-mono)',
              fontSize: 9.5,
              letterSpacing: '0.14em',
              color: '#E6CB97',
              textTransform: 'uppercase',
            }}
          >
            LifeSphere Core
          </span>
        </div>

        {/* Empty State Single Book */}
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
                width: 260,
                height: 110,
                borderRadius: '50%',
                border: '1px dashed rgba(196, 160, 104, 0.35)',
                pointerEvents: 'none',
              }}
            />
            <motion.button
              type="button"
              whileHover={prefersReduced ? undefined : { y: -6, scale: 1.04 }}
              onClick={onEmptyAction}
              style={{
                marginTop: 120,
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
                  Your Orbital Library is Empty
                </div>
                <div style={{ fontSize: 12, color: '#D8CBB2' }}>
                  {emptyActionLabel}
                </div>
              </div>
              {onEmptyAction && <Plus size={16} style={{ color: '#C4A068' }} />}
            </motion.button>
          </div>
        )}

        {/* Concentric Tilted 3D Orbital Rings */}
        {orbits.map((orbit) => {
          const isPaused = pausedOrbit === orbit.orbitIndex || Boolean(selectedBook);
          const duration = prefersReduced ? 240 : orbit.duration;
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
              {/* Warm Gold Orbital Trail */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  border: '1px solid rgba(196, 160, 104, 0.28)',
                  boxShadow: '0 0 18px rgba(196, 160, 104, 0.08)',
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
                      {/* Counter-rotate wrapper so the book stays upright as the ring spins */}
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
                          onMouseEnter={() => setPausedOrbit(orbit.orbitIndex)}
                          onMouseLeave={() => setPausedOrbit(null)}
                          onFocus={() => setPausedOrbit(orbit.orbitIndex)}
                          onBlur={() => setPausedOrbit(null)}
                          onClick={() => setSelectedBook(book)}
                          aria-label={`Open ${book.title} (${book.category})`}
                          className="ls-3d-hardcover-btn"
                          style={{
                            position: 'relative',
                            width: 68,
                            height: 96,
                            marginLeft: -34,
                            marginTop: -48,
                            transformStyle: 'preserve-3d',
                            transform: 'rotateY(-18deg)',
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
                              border: `1px solid ${binding.accent}88`,
                              boxShadow: '0 10px 22px rgba(12, 7, 5, 0.65)',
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

                          {/* Left Book Spine (3D Thickness) */}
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
                              background: 'repeating-linear-gradient(90deg, #EFE6D4 0px, #EFE6D4 2px, #D8CBB2 2px, #D8CBB2 3px)',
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

        {/* Selected Book Inspection Overlay */}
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
                width: 'min(440px, 94%)',
                background: '#F5EFE2',
                color: '#18100B',
                borderRadius: 12,
                border: '1px solid rgba(196, 160, 104, 0.6)',
                boxShadow: '0 28px 64px rgba(12, 7, 5, 0.82)',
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
