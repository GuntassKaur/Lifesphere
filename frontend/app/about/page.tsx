'use client';

import React from 'react';
import Link from 'next/link';
import {
  Compass,
  Zap,
  PiggyBank,
  Package,
  Cpu,
  ShieldCheck,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';

export default function AboutLifeSpherePage() {
  const modules = [
    {
      id: 'personal',
      number: 'MODULE 01',
      name: 'Personal Intelligence',
      accent: '#C4A068',
      href: '/timeline',
      icon: Compass,
      description:
        'Preserves and connects your Document Intelligence Vault (PDF/image OCR & extraction), Photo Archive, chronological LifeStream, Memory Graph, Reminders, Subscriptions, and Life Circles.',
      capabilities: [
        'Document OCR & pgvector RAG search',
        'Chronological LifeStream & Memory Graph',
        'Subscriptions, Expenses & Reminders',
      ],
    },
    {
      id: 'gridmind',
      number: 'MODULE 02',
      name: 'GRIDMIND — Energy Intelligence',
      accent: '#9DBFA9',
      href: '/analytics',
      icon: Zap,
      description:
        'Models room-by-room appliance consumption, progressive multi-slab electricity tariffs, historical bill calibration, anomaly detection, and comfort-safe energy schedule optimisation.',
      capabilities: [
        'Progressive slab tariff calculator (INR)',
        'Historical electricity bill calibration',
        'Optional ESP32 CT-clamp telemetry node',
      ],
    },
    {
      id: 'safe-to-save',
      number: 'MODULE 03',
      name: 'Safe-to-Save — Financial Intelligence',
      accent: '#7775EF',
      href: '/safe-to-save',
      icon: PiggyBank,
      description:
        'Connects household income, recurring obligations, and calibrated GRIDMIND electricity costs to compute your emergency buffer and deterministic monthly Safe-to-Save surplus.',
      capabilities: [
        'Emergency buffer & volatility guard rules',
        'GRIDMIND utility savings integration',
        '6-month cash-flow forecast & What-If simulator',
      ],
    },
    {
      id: 'space',
      number: 'MODULE 04',
      name: 'Space Intelligence',
      accent: '#C4A068',
      href: '/space',
      icon: Package,
      description:
        'Catalogues physical belongings via photo recognition and manual verification, maps QR-labelled storage boxes to rooms and shelves, and tracks external storage costs.',
      capabilities: [
        'AI item recognition + manual verification',
        'QR-labelled storage box & shelf registry',
        'External storage cost & retrieval reminders',
      ],
    },
    {
      id: 'connect',
      number: 'MODULES 05 & 06',
      name: 'LifeSphere Connect & FaceMatch Memories',
      accent: '#C4A068',
      href: '/connect',
      icon: Sparkles,
      description:
        'Private 1:1, Family Circle, and Trip Group messaging using verified @ls-id handles (phone numbers hidden by default), zero-copy album sharing, and opt-in FaceMatch recipient galleries.',
      capabilities: [
        'Verified @ls-id messaging & zero-copy album refs',
        'Opt-in Face Profile & 4 album sharing modes',
        'Manual review queue & guardian child-photo locks',
      ],
    },
    {
      id: 'rehome',
      number: 'MODULE 07',
      name: 'ReHome — Year-Round Reuse Marketplace',
      accent: '#C4A068',
      href: '/rehome',
      icon: ShieldCheck,
      description:
        'Year-round community marketplace for swapping, selling, giving away, and requesting unused household items across everyday decluttering, house shifting, and festive occasions.',
      capabilities: [
        'Swap, Sell, Give Away & Request workflows',
        'Safe initial categories (Books, Decor, Gifts)',
        'Direct coordination via LifeSphere Connect',
      ],
    },
  ];

  return (
    <AppShell activeTab="about">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingBottom: 48 }}>
        {/* ══ 1. HERO BANNER ══════════════════════════════════════════════════ */}
        <section
          className="ls-film-hero"
          style={{
            padding: 'clamp(28px, 3.5vw, 44px)',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              fontWeight: 700,
              color: '#C4A068',
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              marginBottom: 10,
            }}
          >
            LIFESPHERE • INTELLIGENT LIVING &amp; HOUSEHOLD MANAGEMENT PLATFORM
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2rem, 3.4vw, 3rem)',
              fontWeight: 800,
              color: '#FBF7ED',
              margin: '0 0 12px',
              letterSpacing: '-0.03em',
            }}
          >
            “Your life. Your home. Your resources. One intelligent ecosystem.”
          </h1>
          <p style={{ fontSize: 16, color: '#D8CBB2', maxWidth: 820, lineHeight: 1.65, margin: 0 }}>
            LifeSphere unifies four specialized intelligence modules—<strong>Personal Intelligence</strong>,{' '}
            <strong>GRIDMIND (Energy Intelligence)</strong>, <strong>Safe-to-Save (Financial Intelligence)</strong>, and{' '}
            <strong>Space Intelligence</strong>—around one shared central engine: the{' '}
            <strong>Adaptive Household Twin</strong>.
          </p>
        </section>

        {/* ══ 2. FOUR INTELLIGENCE MODULES GRID ═══════════════════════════════ */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 20,
          }}
        >
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.id}
                className="lg-card"
                style={{
                  padding: 24,
                  borderTop: `3px solid ${mod.accent}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 16,
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: mod.accent,
                        letterSpacing: '0.1em',
                      }}
                    >
                      {mod.number}
                    </span>
                    <Icon size={18} style={{ color: mod.accent }} />
                  </div>
                  <h2 style={{ fontSize: 18, fontWeight: 800, color: '#FBF7ED', margin: '0 0 8px' }}>
                    {mod.name}
                  </h2>
                  <p style={{ fontSize: 13, color: '#D8CBB2', lineHeight: 1.6, margin: '0 0 14px' }}>
                    {mod.description}
                  </p>
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: '#B5A38C', lineHeight: 1.65 }}>
                    {mod.capabilities.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={mod.href}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: mod.accent,
                    textDecoration: 'none',
                  }}
                >
                  <span>Explore {mod.name}</span>
                  <ArrowRight size={14} />
                </Link>
              </div>
            );
          })}
        </section>

        {/* ══ 3. SHARED CENTRAL ENGINE: ADAPTIVE HOUSEHOLD TWIN ═══════════════ */}
        <section
          style={{
            background: '#F3F2ED',
            color: '#121A25',
            borderRadius: 24,
            padding: 'clamp(24px, 3vw, 36px)',
            border: '1px solid rgba(18, 26, 37, 0.1)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 20 }}>
            <div style={{ maxWidth: 740 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: '#0D8A70', letterSpacing: '0.1em', marginBottom: 6 }}>
                SHARED CENTRAL ENGINE • ADAPTIVE HOUSEHOLD TWIN
              </div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.45rem, 2.2vw, 1.9rem)', fontWeight: 800, color: '#121A25', margin: '0 0 10px' }}>
                One Deterministic Context Engine Connecting Every Module
              </h2>
              <p style={{ fontSize: 14, color: '#354354', lineHeight: 1.65, margin: 0 }}>
                All quantitative calculations—progressive electricity slab billing, bounded calibration against historical bills,
                Safe-to-Save emergency buffer math, and room-by-room inventory mapping—execute in deterministic Python backend services
                with strict user ownership and data provenance badges (<code>MEASURED</code>, <code>CALIBRATED</code>,{' '}
                <code>DOCUMENT_EXTRACTED</code>, <code>USER_ESTIMATE</code>, <code>SIMULATED</code>).
              </p>
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link
                href="/twin"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 20px',
                  borderRadius: 999,
                  background: '#121A25',
                  color: '#FBF7ED',
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <Cpu size={15} />
                <span>Open Adaptive Household Twin</span>
              </Link>
              <Link
                href="/chat"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '12px 20px',
                  borderRadius: 999,
                  background: '#FFFFFF',
                  color: '#121A25',
                  border: '1px solid rgba(18, 26, 37, 0.2)',
                  fontSize: 13,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <Sparkles size={15} />
                <span>Ask Orbit AI</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

