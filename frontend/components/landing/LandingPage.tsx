'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Calendar,
  Compass,
  Cpu,
  FileText,
  Home,
  Image as ImageIcon,
  Network,
  Package,
  PiggyBank,
  Repeat,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
  ChevronDown,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

interface EcosystemNode {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  x: number;
  y: number;
  color: string;
  example: string;
}

const ECOSYSTEM_NODES: EcosystemNode[] = [
  {
    id: 'library',
    label: 'My Library',
    subtitle: 'Documents, Photos & Graph',
    href: '/documents',
    x: 18,
    y: 26,
    color: '#E6CB97',
    example:
      'Upload a refrigerator warranty PDF or receipt. LifeSphere extracts OCR text, indexes it for Orbit AI, and links it in your Memory Graph.',
  },
  {
    id: 'journal',
    label: 'Memory Book',
    subtitle: 'Editorial Journal Chapters',
    href: '/journal',
    x: 82,
    y: 24,
    color: '#C4A068',
    example:
      'Write reflections or scan handwritten notes into Roman-numeral chapters with On This Day lookbacks and suggested reminders.',
  },
  {
    id: 'lifestream',
    label: 'LifeStream',
    subtitle: 'Timeline & Reminders',
    href: '/timeline',
    x: 14,
    y: 72,
    color: '#9DBFA9',
    example:
      'Review travel memories, uploaded documents, photos, and upcoming bill or warranty due dates on one chronological spine.',
  },
  {
    id: 'money',
    label: 'Money & Savings',
    subtitle: 'Subscriptions & Safe-to-Save',
    href: '/safe-to-save',
    x: 84,
    y: 74,
    color: '#9DBFA9',
    example:
      'Track monthly recurring subscriptions alongside your deterministic Safe-to-Save reserve and savings goals without guesswork.',
  },
  {
    id: 'energy',
    label: 'Home & Energy',
    subtitle: 'Bills & Simulated 3D Twin',
    href: '/twin',
    x: 34,
    y: 86,
    color: '#E6CB97',
    example:
      'Log electricity bills, inspect tariff slabs, and test simulated what-if AC or work-from-home hours in the 3D Household Twin.',
  },
  {
    id: 'people',
    label: 'People & Spaces',
    subtitle: 'Circles, Connect, Space & ReHome',
    href: '/circles',
    x: 68,
    y: 86,
    color: '#D9A27A',
    example:
      'Share household spaces in Circles, message via @ls-id handles in Connect, map storage boxes in Space, or swap items in ReHome.',
  },
];

const CAPABILITY_SECTIONS = [
  {
    id: 'library',
    eyebrow: '01 • MY LIBRARY',
    title: 'Documents Vault, Photos & Memory Graph',
    what: 'Store PDFs, bills, warranties, and personal photographs in your private archive with automatic OCR text extraction and EXIF timeline organization.',
    why: 'Important paperwork and memories stay searchable and connected instead of buried across phone folders and email attachments.',
    example: 'Example: Upload a home insurance PDF once — search any policy number later or inspect how it links to your reminders in Memory Graph.',
    primaryHref: '/documents',
    primaryLabel: 'Explore Documents',
    secondaryHref: '/photos',
    secondaryLabel: 'Open Photos',
    tertiaryHref: '/graph',
    tertiaryLabel: 'Memory Graph',
    accent: '#C4A068',
    icon: FileText,
    dark: false,
  },
  {
    id: 'memory-book',
    eyebrow: '02 • MEMORY BOOK',
    title: 'Your personal story, bound like a book.',
    what: 'An editorial two-page journal organized into chapters with Roman numerals, On This Day lookbacks, PDF/image OCR import, and optional AI text cleanup.',
    why: 'Journaling feels calm and timeless rather than like a sterile note-taking spreadsheet.',
    example: 'Example: Import a scanned handwritten diary page, keep your original text preserved, and turn a mentioned date into a reminder.',
    primaryHref: '/journal',
    primaryLabel: 'Open Memory Book',
    accent: '#2F5D46',
    icon: BookOpen,
    dark: true,
  },
  {
    id: 'lifestream',
    eyebrow: '03 • LIFESTREAM & PLANNING',
    title: 'Timeline chapters and timely reminders.',
    what: 'LifeStream weaves your memory events, journal entries, documents, and photos into a single chronological story paired with due-date reminders.',
    why: 'See what happened across any month or year alongside upcoming obligations.',
    example: 'Example: Filter 2026 chapters by travel memories or review upcoming insurance and utility due dates before they slip.',
    primaryHref: '/timeline',
    primaryLabel: 'Explore LifeStream',
    secondaryHref: '/upcoming',
    secondaryLabel: 'View Reminders',
    accent: '#9C7A47',
    icon: Compass,
    dark: false,
  },
  {
    id: 'money',
    eyebrow: '04 • MONEY & SAVINGS',
    title: 'Subscriptions and deterministic Safe-to-Save.',
    what: 'Monitor recurring monthly or yearly subscriptions and calculate your safe monthly savings capacity from your income, bills, and goals.',
    why: 'Understand what you can reliably set aside each month using transparent math rather than opaque estimates.',
    example: 'Example: Add your streaming and cloud plans, set an emergency fund goal, and see your monthly safe-to-save buffer update.',
    primaryHref: '/safe-to-save',
    primaryLabel: 'Explore Safe-to-Save',
    secondaryHref: '/subscriptions',
    secondaryLabel: 'Subscriptions',
    accent: '#2F5D46',
    icon: PiggyBank,
    dark: true,
  },
  {
    id: 'home-energy',
    eyebrow: '05 • HOME & ENERGY',
    title: 'Utility bills, tariff analytics, and Simulated 3D Twin.',
    what: 'Record electricity and household utility bills, inspect progressive tariff slabs, and explore a 3D cutaway Household Twin.',
    why: 'Test how changing AC hours or shifting laundry off-peak affects your projected bill before the month ends.',
    example: 'Example: Upload a monthly electricity bill and adjust room appliance sliders in the Simulated 3D Twin to estimate potential savings.',
    badge: 'Twin uses clearly labeled physics simulations',
    primaryHref: '/twin',
    primaryLabel: 'Open Household Twin',
    secondaryHref: '/analytics',
    secondaryLabel: 'Energy Analytics',
    accent: '#C4A068',
    icon: Cpu,
    dark: false,
  },
  {
    id: 'people-spaces',
    eyebrow: '06 • PEOPLE & SPACES',
    title: 'Circles, Connect, Space Intelligence & ReHome.',
    what: 'Collaborate in private Circles, message via verified @ls-id handles in Connect, catalog physical boxes in Space, and swap or donate items in ReHome.',
    why: 'Household life involves shared spaces, family coordination, and physical belongings — not just digital files.',
    example: 'Example: Catalog winter storage boxes by room in Space Intelligence or list an unused study lamp for swap in ReHome.',
    primaryHref: '/circles',
    primaryLabel: 'Explore Circles',
    secondaryHref: '/connect',
    secondaryLabel: 'Connect',
    tertiaryHref: '/space',
    tertiaryLabel: 'Space & ReHome',
    accent: '#D9A27A',
    icon: Users,
    dark: true,
  },
];

const FAQS = [
  {
    q: 'What makes LifeSphere different from separate notes, finance, and drive apps?',
    a: 'Instead of scattering PDFs, bills, journal entries, and reminders across five disconnected tools, LifeSphere indexes your personal records in one private archive so Orbit AI, LifeStream, and Memory Graph connect them together.',
  },
  {
    q: 'Is the Household Twin reading live smart-meter hardware?',
    a: 'No. Household Twin appliance breakdowns and what-if scenarios are clearly labeled physics simulations calibrated from your entered appliances and uploaded utility bills — no external IoT hardware is required.',
  },
  {
    q: 'Does Safe-to-Save require connecting my bank account?',
    a: 'No. Safe-to-Save and Subscriptions use your own entered financial profile, savings goals, and utility/subscription records with deterministic calculations — no external banking credentials are requested.',
  },
  {
    q: 'Where should I start after signing in?',
    a: 'Start on the Overview Dashboard: upload one document (such as a bill or warranty), write a short entry in Memory Book, or ask Orbit AI a question about what you just saved.',
  },
];

export default function LandingPage() {
  const prefersReduced = useReducedMotion();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [selectedNodeId, setSelectedNodeId] = useState<string>('library');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const activeNode =
    ECOSYSTEM_NODES.find((n) => n.id === selectedNodeId) || ECOSYSTEM_NODES[0];

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0C0705',
        color: '#FBF7ED',
        fontFamily: 'var(--font-sans)',
        overflowX: 'hidden',
      }}
    >
      {/* ══ 1. STICKY CINEMATIC NAVIGATION ════════════════════════════════════ */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: 'rgba(12, 7, 5, 0.86)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid rgba(196, 160, 104, 0.22)',
        }}
      >
        <div
          style={{
            maxWidth: 1240,
            margin: '0 auto',
            padding: '12px clamp(16px, 3vw, 28px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              textDecoration: 'none',
              color: '#FBF7ED',
            }}
          >
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: '#241912',
                border: '1px solid rgba(196, 160, 104, 0.45)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-display)',
                fontSize: 20,
                fontWeight: 700,
                color: '#C4A068',
              }}
            >
              L
            </span>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, lineHeight: 1 }}>
                LifeSphere
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.12em', color: '#C4A068', textTransform: 'uppercase' }}>
                Personal Life OS
              </div>
            </div>
          </Link>

          <nav
            aria-label="Landing Navigation"
            className="hidden md:flex"
            style={{ alignItems: 'center', gap: 24, fontSize: 13.5, color: '#D8CBB2' }}
          >
            <a href="#ecosystem" style={{ color: 'inherit', textDecoration: 'none' }}>Ecosystem</a>
            <a href="#orbit-ai" style={{ color: 'inherit', textDecoration: 'none' }}>Orbit AI</a>
            <a href="#capabilities" style={{ color: 'inherit', textDecoration: 'none' }}>Capabilities</a>
            <a href="#faq" style={{ color: 'inherit', textDecoration: 'none' }}>FAQ</a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            {isAuthenticated ? (
              <Link href="/dashboard" className="ls-btn-gold" style={{ padding: '8px 14px', whiteSpace: 'nowrap' }}>
                <span>Dashboard</span>
                <ArrowRight size={14} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  style={{
                    color: '#E6CB97',
                    fontSize: 12.5,
                    fontWeight: 600,
                    textDecoration: 'none',
                    padding: '7px 10px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Sign In
                </Link>
                <Link href="/login" className="ls-btn-gold" style={{ padding: '8px 14px', whiteSpace: 'nowrap', fontSize: 12.5 }}>
                  <span>Get Started</span>
                  <ArrowRight size={13} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ══ 2. CINEMATIC HERO (SCENE 1, 5 & 6 FILM MOTIF) ═════════════════════ */}
      <section
        style={{
          position: 'relative',
          padding: 'clamp(40px, 6.5vw, 88px) clamp(16px, 3vw, 28px) clamp(52px, 6.5vw, 84px)',
          background: 'radial-gradient(circle at 50% 30%, #342113 0%, #18100B 48%, #0C0705 100%)',
          borderBottom: '1px solid rgba(196, 160, 104, 0.22)',
          overflow: 'hidden',
        }}
      >
        {/* Ambient Rotating Orbit Rings & Starlight Glow */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        >
          <motion.div
            animate={prefersReduced ? undefined : { rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
            style={{
              width: 'min(620px, 130vw)',
              height: 'min(620px, 130vw)',
              borderRadius: '50%',
              border: '1px dashed rgba(196, 160, 104, 0.16)',
              position: 'absolute',
            }}
          />
          <motion.div
            animate={prefersReduced ? undefined : { rotate: -360 }}
            transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
            style={{
              width: 'min(390px, 86vw)',
              height: 'min(390px, 86vw)',
              borderRadius: '50%',
              border: '1px solid rgba(230, 203, 151, 0.12)',
              boxShadow: '0 0 90px rgba(196, 160, 104, 0.14)',
              position: 'absolute',
            }}
          />
        </div>

        <div
          style={{
            maxWidth: 1120,
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 18,
            position: 'relative',
            zIndex: 2,
          }}
        >
          {/* Film-inspired Animated Orbital Emblem */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.86 }}
            animate={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: [0, -5, 0] }}
            transition={{
              opacity: { duration: 0.7 },
              scale: { duration: 0.7 },
              y: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
            }}
            style={{
              width: 92,
              height: 92,
              padding: 10,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(196, 160, 104, 0.18) 0%, transparent 70%)',
              boxShadow: '0 0 36px rgba(196, 160, 104, 0.25)',
            }}
          >
            <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%' }} aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" stroke="#C4A068" strokeWidth="1.4" opacity="0.9" />
              <motion.g
                animate={prefersReduced ? undefined : { rotate: 360 }}
                transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
                style={{ transformOrigin: '50px 50px' }}
              >
                <ellipse cx="50" cy="50" rx="17" ry="44" fill="none" stroke="#C4A068" strokeWidth="1.3" />
                <ellipse cx="50" cy="50" rx="34" ry="44" fill="none" stroke="#E6CB97" strokeWidth="1.2" opacity="0.75" />
                <path d="M6 50H94" stroke="#C4A068" strokeWidth="1.3" opacity="0.85" />
              </motion.g>
              <circle cx="50" cy="50" r="5" fill="#F3DDAE" />
            </svg>
          </motion.div>

          <span className="ls-badge-gold">
            <Sparkles size={12} />
            <span>Personal Life Operating System</span>
          </span>

          <motion.h1
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08 }}
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.45rem, 6vw, 4.65rem)',
              fontWeight: 600,
              lineHeight: 1.04,
              letterSpacing: '-0.01em',
              margin: 0,
              maxWidth: 880,
              color: '#FBF7ED',
            }}
          >
            Your entire life.
            <br />
            <span style={{ color: '#E6CB97', fontStyle: 'italic' }}>One intelligent space.</span>
          </motion.h1>

          <p
            style={{
              fontFamily: 'var(--font-prose)',
              fontSize: 'clamp(0.98rem, 1.7vw, 1.24rem)',
              lineHeight: 1.65,
              color: '#D8CBB2',
              maxWidth: 680,
              margin: 0,
            }}
          >
            LifeSphere brings together your documents, photographs, journal chapters, utility bills,
            subscriptions, savings goals, and trusted circles — unified by Orbit AI so nothing important gets lost.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, paddingTop: 6 }}>
            <Link href={isAuthenticated ? '/dashboard' : '/login'} className="ls-btn-gold" style={{ padding: '12px 22px', fontSize: 14 }}>
              <span>{isAuthenticated ? 'Open Command Center' : 'Get Started'}</span>
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/dashboard"
              className="ls-btn-secondary"
              style={{
                padding: '12px 22px',
                fontSize: 14,
                background: 'rgba(251, 247, 237, 0.08)',
                backdropFilter: 'blur(12px)',
                color: '#FBF7ED',
                border: '1px solid rgba(196, 160, 104, 0.42)',
              }}
            >
              <span>Preview Live Workspace</span>
            </Link>
          </div>

          {/* Floating Glassmorphic Scene-5 Preview Cards (Visible & Animated on Mobile + Desktop) */}
          <div
            style={{
              marginTop: 18,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 12,
              width: '100%',
            }}
          >
            {[
              {
                kicker: 'ORBIT AI',
                title: 'Ask across your archive',
                detail: 'Grounded answers citing your uploaded PDFs & memories.',
                href: '/chat',
                delay: 0.1,
              },
              {
                kicker: 'MEMORY BOOK',
                title: 'Chapters bound like a book',
                detail: 'Roman-numeral spreads, On This Day & OCR import.',
                href: '/journal',
                delay: 0.2,
              },
              {
                kicker: 'SIMULATED TWIN',
                title: '3D Home & Energy Planner',
                detail: 'Bill-calibrated what-if appliance & tariff simulations.',
                href: '/twin',
                delay: 0.3,
              },
            ].map((card) => (
              <motion.div
                key={card.kicker}
                initial={prefersReduced ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: card.delay }}
                whileHover={prefersReduced ? undefined : { y: -4 }}
              >
                <Link
                  href={card.href}
                  className="ls-glass-walnut"
                  style={{
                    padding: '14px 16px',
                    textDecoration: 'none',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    height: '100%',
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', color: '#C4A068' }}>
                    {card.kicker}
                  </span>
                  <span style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, color: '#FBF7ED' }}>
                    {card.title}
                  </span>
                  <span style={{ fontSize: 12.5, color: '#D8CBB2', lineHeight: 1.5 }}>
                    {card.detail}
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>

          {/* 6-Pillar Quick Strip */}
          <div
            style={{
              marginTop: 6,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 10,
              width: '100%',
            }}
          >
            {[
              { label: 'My Library', desc: 'Docs, OCR & Photos', href: '/documents' },
              { label: 'Memory Book', desc: 'Editorial Journal', href: '/journal' },
              { label: 'LifeStream', desc: 'Timeline & Reminders', href: '/timeline' },
              { label: 'Money & Savings', desc: 'Subs & Safe-to-Save', href: '/safe-to-save' },
              { label: 'Home & Energy', desc: 'Bills & Simulated Twin', href: '/twin' },
              { label: 'People & Spaces', desc: 'Circles, Space & ReHome', href: '/circles' },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="ls-glass-walnut"
                style={{
                  padding: '11px 13px',
                  textDecoration: 'none',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#E6CB97' }}>{item.label}</span>
                <span style={{ fontSize: 11, color: '#D8CBB2' }}>{item.desc}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ══ 3. CONNECTED ECOSYSTEM CONSTELLATION (SCENE 4 FILM MOTIF) ════════ */}
      <section
        id="ecosystem"
        style={{
          padding: 'clamp(52px, 6vw, 84px) clamp(16px, 3vw, 28px)',
          background: '#18100B',
          borderBottom: '1px solid rgba(196, 160, 104, 0.2)',
        }}
      >
        <div style={{ maxWidth: 1180, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: 700, margin: '0 auto 36px' }}>
            <div className="ls-editorial-kicker">CONNECTED ECOSYSTEM</div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2rem, 3.8vw, 3rem)',
                fontWeight: 600,
                color: '#FBF7ED',
                margin: '6px 0 10px',
                lineHeight: 1.1,
              }}
            >
              See how your life connects.
            </h2>
            <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15, color: '#D8CBB2', margin: 0, lineHeight: 1.6 }}>
              Click any pillar around Orbit AI to see how everyday documents, bills, memories, and plans work together.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: 24,
              alignItems: 'center',
            }}
          >
            {/* Interactive Constellation SVG */}
            <div
              className="ls-section-dark"
              style={{ position: 'relative', height: 340, overflow: 'hidden', padding: 16 }}
            >
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
                {ECOSYSTEM_NODES.map((n) => (
                  <line
                    key={n.id}
                    x1="50"
                    y1="50"
                    x2={n.x}
                    y2={n.y}
                    stroke={selectedNodeId === n.id ? '#E6CB97' : 'rgba(196, 160, 104, 0.35)'}
                    strokeWidth={selectedNodeId === n.id ? '0.65' : '0.35'}
                    strokeDasharray={selectedNodeId === n.id ? undefined : '1.4 1.4'}
                  />
                ))}
              </svg>

              {/* Central Orbit AI Sun */}
              <Link
                href="/chat"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: 82,
                  height: 82,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle at 35% 30%, #F3DDAE, #C4A068 50%, #6B4A1E)',
                  boxShadow: '0 0 36px rgba(196, 160, 104, 0.55)',
                  color: '#18100B',
                  textDecoration: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 3,
                  fontWeight: 800,
                  fontSize: 11.5,
                }}
              >
                <Bot size={18} />
                <span>Orbit AI</span>
              </Link>

              {ECOSYSTEM_NODES.map((node) => {
                const isSel = node.id === selectedNodeId;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{
                      position: 'absolute',
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                      transform: 'translate(-50%, -50%)',
                      padding: '6px 11px',
                      borderRadius: 999,
                      border: isSel ? '1px solid #F3DDAE' : '1px solid rgba(196, 160, 104, 0.38)',
                      background: isSel ? '#C4A068' : '#241912',
                      color: isSel ? '#18100B' : '#FBF7ED',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      zIndex: isSel ? 4 : 2,
                      boxShadow: isSel ? '0 0 18px rgba(196, 160, 104, 0.45)' : '0 6px 14px rgba(12, 7, 5, 0.5)',
                    }}
                  >
                    {node.label}
                  </button>
                );
              })}
            </div>

            {/* Selected Pillar Detail Card */}
            <div className="ls-section-ivory" style={{ padding: '26px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <span className="ls-badge-forest" style={{ alignSelf: 'flex-start' }}>
                {activeNode.subtitle}
              </span>
              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 30,
                  fontWeight: 600,
                  margin: 0,
                  color: '#18100B',
                }}
              >
                {activeNode.label}
              </h3>
              <p className="ls-editorial-lead" style={{ margin: 0 }}>
                {activeNode.example}
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingTop: 4 }}>
                <Link href={activeNode.href} className="ls-btn-primary">
                  <span>Explore {activeNode.label}</span>
                  <ArrowRight size={14} />
                </Link>
                <Link href="/login" className="ls-btn-secondary">
                  <span>Sign In to Use</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══ 4. DEDICATED ORBIT AI SHOWCASE ════════════════════════════════════ */}
      <section
        id="orbit-ai"
        style={{
          padding: 'clamp(48px, 6vw, 76px) clamp(16px, 3vw, 28px)',
          background: '#F5EFE2',
          color: '#18100B',
          borderBottom: '1px solid rgba(110, 82, 52, 0.18)',
        }}
      >
        <div
          style={{
            maxWidth: 1180,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 28,
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="ls-editorial-kicker" style={{ color: '#9C7A47' }}>ORBIT AI • PERSONAL INTELLIGENCE</div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 3.4vw, 2.8rem)',
                fontWeight: 600,
                margin: 0,
                lineHeight: 1.1,
              }}
            >
              Ask questions across everything you&apos;ve saved.
            </h2>
            <p className="ls-editorial-lead" style={{ margin: 0 }}>
              Orbit AI searches your uploaded documents, Memory Book entries, timeline events, reminders, and
              Household Twin context using vector &amp; keyword retrieval — and cites the exact source record.
            </p>
            <div style={{ paddingTop: 6 }}>
              <Link href="/chat" className="ls-btn-primary">
                <Bot size={15} style={{ color: '#C4A068' }} />
                <span>Open Orbit AI</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {/* Grounded Q&A Visual Preview */}
          <div className="ls-section-dark" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle at 35% 30%, #F3DDAE, #C4A068 55%, #6B4A1E)',
                  flexShrink: 0,
                }}
              />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#E6CB97', letterSpacing: '0.08em' }}>
                GROUNDED ARCHIVE ASSISTANT
              </span>
            </div>
            <div style={{ background: 'rgba(251, 247, 237, 0.06)', border: '1px solid rgba(196, 160, 104, 0.25)', borderRadius: 10, padding: '12px 14px', fontSize: 13.5, color: '#FBF7ED' }}>
              &ldquo;When does my refrigerator warranty expire, and what was my March electricity bill?&rdquo;
            </div>
            <div style={{ background: 'rgba(47, 93, 70, 0.24)', border: '1px solid rgba(157, 191, 169, 0.35)', borderRadius: 10, padding: '12px 14px', fontSize: 13, color: '#E2EFE7', lineHeight: 1.55 }}>
              Your answers are retrieved directly from your indexed PDFs and records, with clickable source citations back to Documents Vault and Timeline.
            </div>
          </div>
        </div>
      </section>

      {/* ══ 5. ALL CAPABILITIES SHOWCASE (ALTERNATING WALNUT & IVORY) ════════ */}
      <section id="capabilities">
        {CAPABILITY_SECTIONS.map((cap) => {
          const Icon = cap.icon;
          const isDark = cap.dark;
          return (
            <div
              key={cap.id}
              style={{
                padding: 'clamp(44px, 5.5vw, 72px) clamp(16px, 3vw, 28px)',
                background: isDark ? '#18100B' : '#F5EFE2',
                color: isDark ? '#FBF7ED' : '#18100B',
                borderBottom: isDark
                  ? '1px solid rgba(196, 160, 104, 0.18)'
                  : '1px solid rgba(110, 82, 52, 0.18)',
              }}
            >
              <div
                style={{
                  maxWidth: 1180,
                  margin: '0 auto',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                  gap: 26,
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="ls-editorial-kicker" style={{ color: isDark ? '#C4A068' : '#9C7A47' }}>
                    {cap.eyebrow}
                  </div>
                  <h2
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 'clamp(1.8rem, 3.2vw, 2.55rem)',
                      fontWeight: 600,
                      margin: 0,
                      lineHeight: 1.12,
                    }}
                  >
                    {cap.title}
                  </h2>
                  <p
                    style={{
                      fontFamily: 'var(--font-prose)',
                      fontSize: 15,
                      lineHeight: 1.65,
                      margin: 0,
                      color: isDark ? '#D8CBB2' : '#4A3A2A',
                    }}
                  >
                    {cap.what}
                  </p>
                  <p
                    style={{
                      fontSize: 13.5,
                      lineHeight: 1.6,
                      margin: 0,
                      color: isDark ? '#B5A38C' : '#6F5F4A',
                    }}
                  >
                    <strong style={{ color: isDark ? '#E6CB97' : '#18100B' }}>Why it helps:</strong> {cap.why}
                  </p>

                  {cap.badge && (
                    <span className={isDark ? 'ls-badge-gold' : 'ls-badge-forest'} style={{ alignSelf: 'flex-start' }}>
                      <ShieldCheck size={12} />
                      <span>{cap.badge}</span>
                    </span>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 6 }}>
                    <Link
                      href={cap.primaryHref}
                      className={isDark ? 'ls-btn-gold' : 'ls-btn-primary'}
                    >
                      <span>{cap.primaryLabel}</span>
                      <ArrowRight size={14} />
                    </Link>
                    {cap.secondaryHref && cap.secondaryLabel && (
                      <Link
                        href={cap.secondaryHref}
                        className="ls-btn-secondary"
                        style={
                          isDark
                            ? {
                                background: 'rgba(251, 247, 237, 0.08)',
                                color: '#FBF7ED',
                                border: '1px solid rgba(196, 160, 104, 0.35)',
                              }
                            : undefined
                        }
                      >
                        <span>{cap.secondaryLabel}</span>
                      </Link>
                    )}
                    {cap.tertiaryHref && cap.tertiaryLabel && (
                      <Link
                        href={cap.tertiaryHref}
                        className="ls-btn-secondary"
                        style={
                          isDark
                            ? {
                                background: 'rgba(251, 247, 237, 0.08)',
                                color: '#FBF7ED',
                                border: '1px solid rgba(196, 160, 104, 0.35)',
                              }
                            : undefined
                        }
                      >
                        <span>{cap.tertiaryLabel}</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Everyday Use-Case Card */}
                <div
                  className={isDark ? 'ls-section-ivory' : 'ls-section-dark'}
                  style={{
                    padding: '24px 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: isDark ? '#18100B' : 'rgba(196, 160, 104, 0.16)',
                        border: '1px solid rgba(196, 160, 104, 0.4)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#C4A068',
                      }}
                    >
                      <Icon size={18} />
                    </span>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        color: isDark ? '#9C7A47' : '#E6CB97',
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                      }}
                    >
                      Everyday Workflow
                    </span>
                  </div>
                  <p
                    style={{
                      fontFamily: 'var(--font-prose)',
                      fontSize: 15,
                      lineHeight: 1.65,
                      margin: 0,
                      color: isDark ? '#18100B' : '#FBF7ED',
                    }}
                  >
                    {cap.example}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* ══ 6. FAQ + FINAL CTA + FOOTER ═══════════════════════════════════════ */}
      <section
        id="faq"
        style={{
          padding: 'clamp(48px, 6vw, 76px) clamp(16px, 3vw, 28px)',
          background: '#0C0705',
          color: '#FBF7ED',
        }}
      >
        <div style={{ maxWidth: 880, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div className="ls-editorial-kicker">QUESTIONS &amp; CLARITY</div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 3.4vw, 2.7rem)',
                fontWeight: 600,
                margin: '6px 0 0',
              }}
            >
              Frequently Asked Questions
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="ls-glass-walnut"
                  style={{ overflow: 'hidden' }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    aria-expanded={open}
                    style={{
                      width: '100%',
                      padding: '16px 20px',
                      background: 'transparent',
                      border: 'none',
                      color: '#FBF7ED',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      textAlign: 'left',
                      fontSize: 14.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      style={{
                        color: '#C4A068',
                        flexShrink: 0,
                        transform: open ? 'rotate(180deg)' : 'none',
                        transition: 'transform 0.2s ease',
                      }}
                    />
                  </button>
                  {open && (
                    <div style={{ padding: '0 20px 16px', fontSize: 13.5, lineHeight: 1.65, color: '#D8CBB2' }}>
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <hr className="ls-gold-rule" style={{ margin: '44px 0 32px' }} />

          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 32, fontWeight: 600, margin: 0 }}>
              Ready to organize your life archive?
            </h3>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Link href={isAuthenticated ? '/dashboard' : '/login'} className="ls-btn-gold" style={{ padding: '11px 22px' }}>
                <span>{isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                href="/about"
                className="ls-btn-secondary"
                style={{
                  background: 'rgba(251, 247, 237, 0.08)',
                  color: '#FBF7ED',
                  border: '1px solid rgba(196, 160, 104, 0.35)',
                }}
              >
                <span>System Architecture</span>
              </Link>
            </div>
            <p style={{ fontSize: 12, color: '#9C8A74', margin: '10px 0 0' }}>
              LifeSphere • Personal Life Operating System
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
