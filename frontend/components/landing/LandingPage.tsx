'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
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
  Lock,
  MessageSquare,
  Network,
  Package,
  PiggyBank,
  Repeat,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';

interface SpaceLink {
  label: string;
  href: string;
  screenshot: string;
  caption: string;
}

interface SpaceCategory {
  id: string;
  number: string;
  title: string;
  tagline: string;
  description: string;
  accent: string;
  icon: React.ComponentType<{ size?: number; style?: React.CSSProperties }>;
  primaryHref: string;
  screenshot: string;
  modules: SpaceLink[];
}

const SEVEN_SPACES: SpaceCategory[] = [
  {
    id: 'home',
    number: '01',
    title: 'Home',
    tagline: 'Personal Life Command Center',
    description:
      'Start every day from one calm overview uniting your archive counts, upcoming reminders, Safe-to-Save posture, and Household Twin status.',
    accent: '#C4A068',
    icon: Home,
    primaryHref: '/dashboard',
    screenshot: '/screenshots/dashboard.png',
    modules: [
      {
        label: 'Command Center',
        href: '/dashboard',
        screenshot: '/screenshots/dashboard.png',
        caption: 'Unified daily overview across all seven LifeSphere spaces.',
      },
    ],
  },
  {
    id: 'orbit-ai',
    number: '02',
    title: 'Orbit AI',
    tagline: 'Grounded Archive Co-Pilot',
    description:
      'Ask natural-language questions across your uploaded documents, memories, Safe-to-Save ledger, and simulated Household Twin scenarios.',
    accent: '#E6CB97',
    icon: Bot,
    primaryHref: '/chat',
    screenshot: '/screenshots/chat.png',
    modules: [
      {
        label: 'Orbit AI Assistant',
        href: '/chat',
        screenshot: '/screenshots/chat.png',
        caption: 'Conversational intelligence grounded in your own saved records.',
      },
    ],
  },
  {
    id: 'my-library',
    number: '03',
    title: 'My Library',
    tagline: 'Documents, Photos & Memory Graph',
    description:
      'Keep bills, warranties, personal photographs, and semantic relationships in an encrypted private vault with OCR, streaming downloads, and graph links.',
    accent: '#C4A068',
    icon: FileText,
    primaryHref: '/documents',
    screenshot: '/screenshots/documents.png',
    modules: [
      {
        label: 'Documents Vault',
        href: '/documents',
        screenshot: '/screenshots/documents.png',
        caption: 'OCR extraction, AI summaries, and authenticated streaming downloads.',
      },
      {
        label: 'Photos Vault',
        href: '/photos',
        screenshot: '/screenshots/photos.png',
        caption: 'Private photo archive organized by timeline and context.',
      },
      {
        label: 'Memory Graph',
        href: '/graph',
        screenshot: '/screenshots/graph.png',
        caption: 'Interactive knowledge graph connecting people, documents, and events.',
      },
    ],
  },
  {
    id: 'life',
    number: '04',
    title: 'Life',
    tagline: 'Memory Book, LifeStream & Reminders',
    description:
      'Write in Roman-numeral Memory Book chapters, revisit On This Day entries, browse your LifeStream timeline, and never miss a renewal.',
    accent: '#9DBFA9',
    icon: BookOpen,
    primaryHref: '/journal',
    screenshot: '/screenshots/journal.png',
    modules: [
      {
        label: 'Memory Book',
        href: '/journal',
        screenshot: '/screenshots/journal.png',
        caption: 'Two-page editorial journal with handwritten OCR import and chapters.',
      },
      {
        label: 'LifeStream',
        href: '/timeline',
        screenshot: '/screenshots/timeline.png',
        caption: 'Chronological spine of memories, documents, and milestones.',
      },
      {
        label: 'Reminders',
        href: '/upcoming',
        screenshot: '/screenshots/upcoming.png',
        caption: 'Due dates for bills, warranties, and personal commitments.',
      },
    ],
  },
  {
    id: 'money',
    number: '05',
    title: 'Money',
    tagline: 'Safe-to-Save & Subscriptions',
    description:
      'See what is deterministically safe to set aside each month alongside recurring subscriptions and household utility obligations.',
    accent: '#E6CB97',
    icon: PiggyBank,
    primaryHref: '/safe-to-save',
    screenshot: '/screenshots/safe-to-save.png',
    modules: [
      {
        label: 'Safe-to-Save',
        href: '/safe-to-save',
        screenshot: '/screenshots/safe-to-save.png',
        caption: 'Deterministic monthly reserve calculation with transparent breakdown.',
      },
      {
        label: 'Subscriptions',
        href: '/subscriptions',
        screenshot: '/screenshots/subscriptions.png',
        caption: 'Recurring services, billing cycles, and annual cost visibility.',
      },
    ],
  },
  {
    id: 'home-energy',
    number: '06',
    title: 'Home & Energy',
    tagline: 'Simulated 3D Twin & Energy Analytics',
    description:
      'Analyze electricity bills and tariff slabs, and explore clearly labelled simulated what-if appliance schedules in your 3D Household Twin.',
    accent: '#9DBFA9',
    icon: Cpu,
    primaryHref: '/twin',
    screenshot: '/screenshots/twin.png',
    modules: [
      {
        label: 'Household Twin',
        href: '/twin',
        screenshot: '/screenshots/twin.png',
        caption: 'Clearly labelled simulated 3D home twin for what-if energy scenarios.',
      },
      {
        label: 'Energy Analytics',
        href: '/analytics',
        screenshot: '/screenshots/analytics.png',
        caption: 'Tariff slab analysis, bill history, and simulated savings comparisons.',
      },
    ],
  },
  {
    id: 'people-spaces',
    number: '07',
    title: 'People & Spaces',
    tagline: 'Circles, Connect, Space & ReHome',
    description:
      'Coordinate with family in Circles, message via @ls-id handles in Connect, map stored belongings in Space Intelligence, or pass items on in ReHome.',
    accent: '#D9A27A',
    icon: Users,
    primaryHref: '/circles',
    screenshot: '/screenshots/circles.png',
    modules: [
      {
        label: 'Circles',
        href: '/circles',
        screenshot: '/screenshots/circles.png',
        caption: 'Trusted household and family sharing circles.',
      },
      {
        label: 'Connect',
        href: '/connect',
        screenshot: '/screenshots/connect.png',
        caption: 'Direct messaging with @ls-id household handles.',
      },
      {
        label: 'Space Intelligence',
        href: '/space',
        screenshot: '/screenshots/space.png',
        caption: 'Track rooms, boxes, and where seasonal belongings are stored.',
      },
      {
        label: 'ReHome',
        href: '/rehome',
        screenshot: '/screenshots/rehome.png',
        caption: 'Give away or exchange household items within your community.',
      },
    ],
  },
];

const FEATURE_STORIES = [
  {
    id: 'story-library',
    eyebrow: 'MY LIBRARY • /DOCUMENTS • /PHOTOS • /GRAPH',
    title: 'Documents Vault, Photos Vault & Memory Graph.',
    body: 'Upload PDFs or images into Documents Vault for OCR text extraction, AI summaries, and authenticated streaming downloads. Keep personal photographs organized in Photos Vault, and see how people, documents, and milestones link together in Memory Graph.',
    bullets: [
      'Documents Vault: OCR extraction, AI summaries, and secure streaming downloads',
      'Photos Vault: Private photo archive organized by timeline and context',
      'Memory Graph: Interactive relationships across your saved archive',
    ],
    screenshot: '/screenshots/documents.png',
    secondaryScreenshots: [
      { src: '/screenshots/photos.png', label: 'Photos Vault' },
      { src: '/screenshots/graph.png', label: 'Memory Graph' },
    ],
    alt: 'LifeSphere Documents Vault interface',
    primaryHref: '/documents',
    primaryLabel: 'Explore Documents Vault',
    secondaryHref: '/graph',
    secondaryLabel: 'View Memory Graph',
    dark: false,
    reverse: false,
  },
  {
    id: 'story-journal',
    eyebrow: 'LIFE • /JOURNAL • /TIMELINE • /UPCOMING',
    title: 'Memory Book, LifeStream & Reminders.',
    body: 'Memory Book preserves your reflections in Roman-numeral chapters with two-page spreads, On This Day lookbacks, and handwritten page OCR import—while LifeStream and Reminders keep milestones and due dates on one calm spine.',
    bullets: [
      'Memory Book: Two-page editorial book layout with chapter covers',
      'LifeStream: Chronological timeline uniting memories, photos, and records',
      'Reminders: Proactive due-date tracking for bills, warranties, and renewals',
    ],
    screenshot: '/screenshots/journal.png',
    secondaryScreenshots: [
      { src: '/screenshots/timeline.png', label: 'LifeStream' },
      { src: '/screenshots/upcoming.png', label: 'Reminders' },
    ],
    alt: 'LifeSphere Memory Book interface',
    primaryHref: '/journal',
    primaryLabel: 'Open Memory Book',
    secondaryHref: '/timeline',
    secondaryLabel: 'Browse LifeStream',
    dark: true,
    reverse: true,
  },
  {
    id: 'story-money',
    eyebrow: 'MONEY • /SAFE-TO-SAVE • /SUBSCRIPTIONS',
    title: 'Safe-to-Save & Subscriptions.',
    body: 'Safe-to-Save calculates what is deterministically safe to set aside each month after essential living costs, utility obligations, and recurring Subscriptions—giving you clear cash-flow visibility with zero automatic bank transfers.',
    bullets: [
      'Safe-to-Save: Transparent monthly reserve math and emergency buffer targets',
      'Subscriptions: Recurring billing cycles and annual cost breakdown',
      'Advisory-only calculations — you stay in full control of every transfer',
    ],
    screenshot: '/screenshots/safe-to-save.png',
    secondaryScreenshots: [
      { src: '/screenshots/subscriptions.png', label: 'Subscriptions' },
    ],
    alt: 'LifeSphere Safe-to-Save financial intelligence interface',
    primaryHref: '/safe-to-save',
    primaryLabel: 'Open Safe-to-Save',
    secondaryHref: '/subscriptions',
    secondaryLabel: 'Manage Subscriptions',
    dark: false,
    reverse: false,
  },
  {
    id: 'story-energy',
    eyebrow: 'HOME & ENERGY • /TWIN • /ANALYTICS',
    title: 'Household Twin & Energy Analytics.',
    body: 'Log electricity bills in Energy Analytics to inspect tariff slabs, then explore clearly labelled simulated what-if appliance schedules inside the 3D Household Twin—without claiming live smart-home IoT hardware control.',
    bullets: [
      'Household Twin: Interactive 3D home twin for simulated what-if scenarios',
      'Energy Analytics: Bill history, tariff-slab breakdown, and savings estimates',
      'Clear provenance labels distinguishing logged bills from simulated schedules',
    ],
    screenshot: '/screenshots/twin.png',
    secondaryScreenshots: [
      { src: '/screenshots/analytics.png', label: 'Energy Analytics' },
    ],
    alt: 'LifeSphere 3D Household Twin interface',
    primaryHref: '/twin',
    primaryLabel: 'Explore Household Twin',
    secondaryHref: '/analytics',
    secondaryLabel: 'Open Energy Analytics',
    dark: true,
    reverse: true,
  },
  {
    id: 'story-people-spaces',
    eyebrow: 'PEOPLE & SPACES • /CIRCLES • /CONNECT • /SPACE • /REHOME',
    title: 'Circles, Connect, Space Intelligence & ReHome.',
    body: 'Share household context with trusted family in Circles, message via @ls-id handles in Connect, track where seasonal belongings are stored in Space Intelligence, and pass unused items on in ReHome.',
    bullets: [
      'Circles & Connect: Private family circles and @ls-id direct messaging',
      'Space Intelligence: Room-and-box inventory tracking for household items',
      'ReHome: Give away or exchange unused household items within your community',
    ],
    screenshot: '/screenshots/space.png',
    secondaryScreenshots: [
      { src: '/screenshots/circles.png', label: 'Circles' },
      { src: '/screenshots/connect.png', label: 'Connect' },
      { src: '/screenshots/rehome.png', label: 'ReHome' },
    ],
    alt: 'LifeSphere Space Intelligence interface',
    primaryHref: '/space',
    primaryLabel: 'Open Space Intelligence',
    secondaryHref: '/circles',
    secondaryLabel: 'Explore Circles',
    dark: false,
    reverse: false,
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Organize',
    description:
      'Bring documents, photos, journal chapters, subscriptions, utility bills, and storage boxes into one structured personal space.',
    route: '/documents',
    routeLabel: 'Documents Vault',
  },
  {
    step: '02',
    title: 'Connect',
    description:
      'LifeSphere extracts OCR text, builds vector embeddings, and links records across your Memory Graph, LifeStream, and Circles.',
    route: '/graph',
    routeLabel: 'Memory Graph',
  },
  {
    step: '03',
    title: 'Understand',
    description:
      'See deterministic Safe-to-Save reserves, tariff-slab energy breakdowns, and clearly labelled simulated Household Twin scenarios.',
    route: '/safe-to-save',
    routeLabel: 'Safe-to-Save',
  },
  {
    step: '04',
    title: 'Take Action',
    description:
      'Ask Orbit AI grounded questions, download original files securely, set due-date reminders, or coordinate with family in Connect.',
    route: '/chat',
    routeLabel: 'Orbit AI Assistant',
  },
];

export default function LandingPage() {
  const { user, token } = useAuthStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isAuthenticated = mounted && Boolean(user && token);
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = mounted && Boolean(prefersReducedMotion);

  const [activeSpaceId, setActiveSpaceId] = useState<string>(SEVEN_SPACES[0].id);
  const [activeModuleIndex, setActiveModuleIndex] = useState<number>(0);

  const activeSpace =
    SEVEN_SPACES.find((s) => s.id === activeSpaceId) || SEVEN_SPACES[0];
  const activeModule =
    activeSpace.modules[activeModuleIndex] || activeSpace.modules[0];

  const handleSelectSpace = (id: string) => {
    setActiveSpaceId(id);
    setActiveModuleIndex(0);
  };

  const primaryCtaHref = isAuthenticated ? '/dashboard' : '/login';
  const primaryCtaLabel = isAuthenticated ? 'Open Dashboard' : 'Get Started';

  const revealProps = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-80px' },
        transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] as const },
      };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#0C0705',
        color: '#FBF7ED',
        overflowX: 'hidden',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Top Sticky Editorial Navigation */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          backgroundColor: 'rgba(12, 7, 5, 0.88)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid rgba(196, 160, 104, 0.18)',
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <Link
            href="/"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              textDecoration: 'none',
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #241912 0%, #18100B 100%)',
                border: '1px solid rgba(196, 160, 104, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-display)',
                fontSize: 20,
                fontWeight: 700,
                color: '#E6CB97',
              }}
            >
              L
            </div>
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 21,
                  fontWeight: 700,
                  color: '#FBF7ED',
                  lineHeight: 1.05,
                }}
              >
                LifeSphere
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 9.5,
                  letterSpacing: '0.16em',
                  color: '#C4A068',
                  textTransform: 'uppercase',
                }}
              >
                Personal Life OS
              </div>
            </div>
          </Link>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex"
            style={{ alignItems: 'center', gap: 28 }}
          >
            {[
              { label: 'Ecosystem', href: '#ecosystem' },
              { label: 'Features', href: '#features' },
              { label: 'Showcase', href: '#showcase' },
              { label: 'Orbit AI', href: '#orbit-ai' },
              { label: 'Privacy', href: '#privacy' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                style={{
                  fontSize: 13.5,
                  fontWeight: 500,
                  color: '#D8CBB2',
                  textDecoration: 'none',
                }}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link
              href="/login"
              className="hidden sm:inline-flex"
              style={{
                padding: '9px 16px',
                borderRadius: 8,
                border: '1px solid rgba(196, 160, 104, 0.34)',
                color: '#FBF7ED',
                fontSize: 13,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              {isAuthenticated ? 'Switch Account' : 'Sign In'}
            </Link>
            <Link
              href={primaryCtaHref}
              style={{
                padding: '9px 18px',
                borderRadius: 8,
                backgroundColor: '#C4A068',
                color: '#18100B',
                fontSize: 13,
                fontWeight: 700,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span>{primaryCtaLabel}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* 1. CINEMATIC HERO */}
      <section
        id="hero"
        style={{
          position: 'relative',
          background:
            'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(196, 160, 104, 0.14) 0%, rgba(24, 16, 11, 0.96) 55%, #0C0705 100%)',
          padding: '68px 24px 88px',
          borderBottom: '1px solid rgba(196, 160, 104, 0.16)',
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: 48,
            alignItems: 'center',
          }}
        >
          {/* Hero Copy */}
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 14px',
                borderRadius: 999,
                backgroundColor: 'rgba(196, 160, 104, 0.12)',
                border: '1px solid rgba(196, 160, 104, 0.34)',
                fontFamily: 'var(--font-mono)',
                fontSize: 11,
                letterSpacing: '0.16em',
                color: '#E6CB97',
                textTransform: 'uppercase',
                marginBottom: 22,
              }}
            >
              <Sparkles size={13} />
              <span>Personal Life Operating System</span>
            </div>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(42px, 6vw, 72px)',
                fontWeight: 600,
                lineHeight: 1.03,
                letterSpacing: '-0.02em',
                color: '#FBF7ED',
                margin: '0 0 22px',
              }}
            >
              Your Entire Life.
              <br />
              <span style={{ color: '#C4A068', fontStyle: 'italic' }}>
                One Intelligent Space.
              </span>
            </h1>

            <p
              style={{
                fontFamily: 'var(--font-prose)',
                fontSize: 18,
                lineHeight: 1.68,
                color: '#D8CBB2',
                maxWidth: 560,
                margin: '0 0 30px',
              }}
            >
              Documents, memories, photos, finances, reminders and the people who
              matter — bring everything together in one AI-powered personal space.
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 28,
              }}
            >
              <a
                href="#ecosystem"
                style={{
                  padding: '13px 24px',
                  borderRadius: 10,
                  backgroundColor: 'rgba(36, 25, 18, 0.85)',
                  border: '1px solid rgba(196, 160, 104, 0.4)',
                  color: '#FBF7ED',
                  fontSize: 14.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span>Explore LifeSphere</span>
                <ChevronRight size={16} />
              </a>
              <Link
                href={primaryCtaHref}
                style={{
                  padding: '13px 26px',
                  borderRadius: 10,
                  backgroundColor: '#C4A068',
                  color: '#18100B',
                  fontSize: 14.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span>{primaryCtaLabel}</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {[
                { label: 'Documents Vault', href: '/documents' },
                { label: 'Memory Book', href: '/journal' },
                { label: 'Orbit AI', href: '/chat' },
                { label: 'Safe-to-Save', href: '/safe-to-save' },
                { label: 'Household Twin', href: '/twin' },
              ].map((pill) => (
                <Link
                  key={pill.href}
                  href={pill.href}
                  style={{
                    fontSize: 12,
                    fontFamily: 'var(--font-mono)',
                    color: '#D8CBB2',
                    padding: '5px 11px',
                    borderRadius: 6,
                    backgroundColor: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(196, 160, 104, 0.2)',
                    textDecoration: 'none',
                  }}
                >
                  {pill.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Hero Visual: Animated Orbital Emblem + Real Application Screenshots */}
          <div style={{ position: 'relative' }}>
            <motion.div
              aria-hidden="true"
              animate={reduceMotion ? undefined : { rotate: 360 }}
              transition={reduceMotion ? undefined : { duration: 48, repeat: Infinity, ease: 'linear' }}
              style={{
                position: 'absolute',
                inset: '-24px',
                borderRadius: '50%',
                border: '1px dashed rgba(196, 160, 104, 0.2)',
                pointerEvents: 'none',
              }}
            />
            <div
              style={{
                position: 'relative',
                borderRadius: 16,
                overflow: 'hidden',
                border: '1px solid rgba(196, 160, 104, 0.38)',
                backgroundColor: '#18100B',
                boxShadow: '0 28px 70px rgba(0, 0, 0, 0.55)',
              }}
            >
              <div
                style={{
                  padding: '10px 14px',
                  borderBottom: '1px solid rgba(196, 160, 104, 0.18)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#120B08',
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    color: '#C4A068',
                    letterSpacing: '0.1em',
                  }}
                >
                  LIFESPHERE • COMMAND CENTER (/DASHBOARD)
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    color: '#9DBFA9',
                  }}
                >
                  LIVE PRODUCT PREVIEW
                </span>
              </div>
              <img
                src="/screenshots/dashboard.png"
                alt="LifeSphere Command Center dashboard screenshot"
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>

            <div
              className="hidden sm:grid"
              style={{
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
                marginTop: 14,
              }}
            >
              <div
                style={{
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid rgba(196, 160, 104, 0.28)',
                  backgroundColor: '#18100B',
                }}
              >
                <img
                  src="/screenshots/documents.png"
                  alt="LifeSphere Documents Vault screenshot"
                  style={{ width: '100%', height: 120, objectFit: 'cover', objectPosition: 'top', display: 'block' }}
                />
                <div
                  style={{
                    padding: '6px 10px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    color: '#E6CB97',
                  }}
                >
                  Documents Vault (/documents)
                </div>
              </div>
              <div
                style={{
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid rgba(157, 191, 169, 0.28)',
                  backgroundColor: '#18100B',
                }}
              >
                <img
                  src="/screenshots/twin.png"
                  alt="LifeSphere Simulated 3D Household Twin screenshot"
                  style={{ width: '100%', height: 120, objectFit: 'cover', objectPosition: 'top', display: 'block' }}
                />
                <div
                  style={{
                    padding: '6px 10px',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    color: '#9DBFA9',
                  }}
                >
                  Simulated 3D Twin (/twin)
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROBLEM AND VISION */}
      <section
        id="vision"
        style={{
          backgroundColor: '#F5EFE2',
          color: '#18100B',
          padding: '84px 24px',
          borderBottom: '1px solid rgba(110, 82, 52, 0.16)',
        }}
      >
        <motion.div
          {...revealProps}
          style={{
            maxWidth: 1200,
            margin: '0 auto',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11.5,
              letterSpacing: '0.16em',
              color: '#9C7A47',
              textTransform: 'uppercase',
              marginBottom: 12,
            }}
          >
            WHY LIFESPHERE EXISTS
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(32px, 4.2vw, 48px)',
              fontWeight: 600,
              lineHeight: 1.12,
              margin: '0 0 36px',
              maxWidth: 780,
            }}
          >
            Modern households run across a dozen disconnected folders.
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 24,
            }}
          >
            <div
              style={{
                backgroundColor: '#EFE6D4',
                border: '1px solid rgba(110, 82, 52, 0.2)',
                borderRadius: 14,
                padding: 30,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  letterSpacing: '0.14em',
                  color: '#963B2D',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                THE FRAGMENTATION
              </div>
              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 26,
                  fontWeight: 600,
                  margin: '0 0 12px',
                }}
              >
                Important context gets lost between tools.
              </h3>
              <p
                style={{
                  fontFamily: 'var(--font-prose)',
                  fontSize: 15.5,
                  lineHeight: 1.7,
                  color: '#4A3A2A',
                  margin: 0,
                }}
              >
                Warranties sit in email attachments, handwritten memories sit in
                notebooks, utility bills never inform monthly savings, and nobody
                remembers which closet box holds seasonal belongings.
              </p>
            </div>

            <div
              style={{
                backgroundColor: '#18100B',
                color: '#FBF7ED',
                border: '1px solid rgba(196, 160, 104, 0.35)',
                borderRadius: 14,
                padding: 30,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  letterSpacing: '0.14em',
                  color: '#9DBFA9',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                THE LIFESPHERE VISION
              </div>
              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 26,
                  fontWeight: 600,
                  margin: '0 0 12px',
                  color: '#FBF7ED',
                }}
              >
                One calm, structured personal operating system.
              </h3>
              <p
                style={{
                  fontFamily: 'var(--font-prose)',
                  fontSize: 15.5,
                  lineHeight: 1.7,
                  color: '#D8CBB2',
                  margin: 0,
                }}
              >
                LifeSphere connects your archive, personal journal, cash-flow
                safety, simulated household energy twin, and shared spaces—so you
                can search, ask Orbit AI, and plan with clarity.
              </p>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 3. SEVEN CONNECTED SPACES */}
      <section
        id="ecosystem"
        style={{
          backgroundColor: '#18100B',
          color: '#FBF7ED',
          padding: '88px 24px',
          borderBottom: '1px solid rgba(196, 160, 104, 0.16)',
        }}
      >
        <motion.div
          {...revealProps}
          style={{
            maxWidth: 1280,
            margin: '0 auto',
          }}
        >
          <div style={{ maxWidth: 740, marginBottom: 42 }}>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                letterSpacing: '0.16em',
                color: '#C4A068',
                textTransform: 'uppercase',
                marginBottom: 10,
              }}
            >
              CONNECTED ECOSYSTEM
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(34px, 4.4vw, 50px)',
                fontWeight: 600,
                lineHeight: 1.1,
                margin: '0 0 14px',
              }}
            >
              Seven Connected Spaces.
            </h2>
            <p
              style={{
                fontFamily: 'var(--font-prose)',
                fontSize: 16.5,
                lineHeight: 1.7,
                color: '#D8CBB2',
                margin: 0,
              }}
            >
              Every sidebar category in LifeSphere maps to real, working modules
              that share context without clutter.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 20,
            }}
          >
            {SEVEN_SPACES.map((space) => {
              const Icon = space.icon;
              return (
                <div
                  key={space.id}
                  style={{
                    backgroundColor: '#241912',
                    border: '1px solid rgba(196, 160, 104, 0.24)',
                    borderRadius: 14,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div
                      style={{
                        height: 150,
                        overflow: 'hidden',
                        borderBottom: '1px solid rgba(196, 160, 104, 0.16)',
                        position: 'relative',
                      }}
                    >
                      <img
                        src={space.screenshot}
                        alt={`${space.title} screenshot`}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          objectPosition: 'top',
                          display: 'block',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: 10,
                          left: 10,
                          padding: '3px 9px',
                          borderRadius: 999,
                          backgroundColor: 'rgba(12, 7, 5, 0.85)',
                          border: '1px solid rgba(196, 160, 104, 0.38)',
                          fontFamily: 'var(--font-mono)',
                          fontSize: 10.5,
                          color: space.accent,
                        }}
                      >
                        {space.number} • {space.title.toUpperCase()}
                      </span>
                    </div>

                    <div style={{ padding: 20 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 8,
                        }}
                      >
                        <Icon size={16} style={{ color: space.accent }} />
                        <h3
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: 24,
                            fontWeight: 600,
                            margin: 0,
                            color: '#FBF7ED',
                          }}
                        >
                          {space.title}
                        </h3>
                      </div>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: space.accent,
                          marginBottom: 8,
                        }}
                      >
                        {space.tagline}
                      </div>
                      <p
                        style={{
                          fontSize: 13.5,
                          lineHeight: 1.6,
                          color: '#D8CBB2',
                          margin: '0 0 14px',
                        }}
                      >
                        {space.description}
                      </p>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {space.modules.map((mod) => (
                          <Link
                            key={mod.href}
                            href={mod.href}
                            style={{
                              fontSize: 11.5,
                              fontFamily: 'var(--font-mono)',
                              color: '#FBF7ED',
                              padding: '4px 9px',
                              borderRadius: 6,
                              backgroundColor: 'rgba(12, 7, 5, 0.65)',
                              border: '1px solid rgba(196, 160, 104, 0.24)',
                              textDecoration: 'none',
                            }}
                          >
                            {mod.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '12px 20px',
                      borderTop: '1px solid rgba(196, 160, 104, 0.14)',
                      backgroundColor: 'rgba(12, 7, 5, 0.35)',
                    }}
                  >
                    <Link
                      href={space.primaryHref}
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: space.accent,
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span>Explore {space.title}</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* 4. INDIVIDUAL FEATURE STORIES */}
      <section id="features">
        {FEATURE_STORIES.map((story) => (
          <div
            key={story.id}
            style={{
              backgroundColor: story.dark ? '#18100B' : '#F5EFE2',
              color: story.dark ? '#FBF7ED' : '#18100B',
              padding: '84px 24px',
              borderBottom: story.dark
                ? '1px solid rgba(196, 160, 104, 0.16)'
                : '1px solid rgba(110, 82, 52, 0.16)',
            }}
          >
            <motion.div
              {...revealProps}
              style={{
                maxWidth: 1240,
                margin: '0 auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
                gap: 44,
                alignItems: 'center',
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    letterSpacing: '0.15em',
                    color: story.dark ? '#C4A068' : '#9C7A47',
                    textTransform: 'uppercase',
                    marginBottom: 12,
                  }}
                >
                  {story.eyebrow}
                </div>
                <h2
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 'clamp(30px, 4vw, 44px)',
                    fontWeight: 600,
                    lineHeight: 1.12,
                    margin: '0 0 18px',
                  }}
                >
                  {story.title}
                </h2>
                <p
                  style={{
                    fontFamily: 'var(--font-prose)',
                    fontSize: 16,
                    lineHeight: 1.72,
                    color: story.dark ? '#D8CBB2' : '#4A3A2A',
                    margin: '0 0 22px',
                  }}
                >
                  {story.body}
                </p>

                <ul
                  style={{
                    listStyle: 'none',
                    padding: 0,
                    margin: '0 0 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  {story.bullets.map((b) => (
                    <li
                      key={b}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                        fontSize: 14,
                        color: story.dark ? '#FBF7ED' : '#20160F',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          backgroundColor: story.dark ? '#9DBFA9' : '#2F5D46',
                          marginTop: 7,
                          flexShrink: 0,
                        }}
                      />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  <Link
                    href={story.primaryHref}
                    style={{
                      padding: '11px 20px',
                      borderRadius: 8,
                      backgroundColor: story.dark ? '#C4A068' : '#18100B',
                      color: story.dark ? '#18100B' : '#FBF7ED',
                      fontSize: 13.5,
                      fontWeight: 700,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span>{story.primaryLabel}</span>
                    <ArrowRight size={14} />
                  </Link>
                  <Link
                    href={story.secondaryHref}
                    style={{
                      padding: '11px 18px',
                      borderRadius: 8,
                      border: story.dark
                        ? '1px solid rgba(196, 160, 104, 0.34)'
                        : '1px solid rgba(110, 82, 52, 0.3)',
                      color: story.dark ? '#FBF7ED' : '#18100B',
                      fontSize: 13.5,
                      fontWeight: 600,
                      textDecoration: 'none',
                    }}
                  >
                    {story.secondaryLabel}
                  </Link>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    borderRadius: 14,
                    overflow: 'hidden',
                    border: story.dark
                      ? '1px solid rgba(196, 160, 104, 0.32)'
                      : '1px solid rgba(110, 82, 52, 0.24)',
                    boxShadow: '0 22px 50px rgba(14, 9, 5, 0.22)',
                    backgroundColor: '#18100B',
                  }}
                >
                  <img
                    src={story.screenshot}
                    alt={story.alt}
                    style={{ width: '100%', height: 'auto', display: 'block' }}
                  />
                </div>
                {story.secondaryScreenshots && story.secondaryScreenshots.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${story.secondaryScreenshots.length}, minmax(0, 1fr))`,
                      gap: 10,
                    }}
                  >
                    {story.secondaryScreenshots.map((sub) => (
                      <div
                        key={sub.src}
                        style={{
                          borderRadius: 10,
                          overflow: 'hidden',
                          border: story.dark
                            ? '1px solid rgba(196, 160, 104, 0.24)'
                            : '1px solid rgba(110, 82, 52, 0.2)',
                          backgroundColor: '#18100B',
                        }}
                      >
                        <img
                          src={sub.src}
                          alt={`${sub.label} screenshot`}
                          style={{
                            width: '100%',
                            height: 100,
                            objectFit: 'cover',
                            objectPosition: 'top',
                            display: 'block',
                          }}
                        />
                        <div
                          style={{
                            padding: '5px 8px',
                            fontFamily: 'var(--font-mono)',
                            fontSize: 10.5,
                            color: '#E6CB97',
                          }}
                        >
                          {sub.label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        ))}
      </section>

      {/* 5. INTERACTIVE PRODUCT SHOWCASE */}
      <section
        id="showcase"
        style={{
          backgroundColor: '#EFE6D4',
          color: '#18100B',
          padding: '88px 24px',
          borderBottom: '1px solid rgba(110, 82, 52, 0.18)',
        }}
      >
        <div style={{ maxWidth: 1240, margin: '0 auto' }}>
          <div style={{ maxWidth: 740, marginBottom: 30 }}>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                letterSpacing: '0.16em',
                color: '#9C7A47',
                textTransform: 'uppercase',
                marginBottom: 10,
              }}
            >
              INTERACTIVE PRODUCT SHOWCASE
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(32px, 4.2vw, 48px)',
                fontWeight: 600,
                lineHeight: 1.12,
                margin: '0 0 12px',
              }}
            >
              Inspect every real screen inside LifeSphere.
            </h2>
            <p
              style={{
                fontFamily: 'var(--font-prose)',
                fontSize: 16,
                color: '#4A3A2A',
                margin: 0,
              }}
            >
              Switch between all seven navigation categories and their individual
              routes below.
            </p>
          </div>

          {/* Category Switcher Tabs */}
          <div
            role="tablist"
            aria-label="LifeSphere spaces showcase"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 22,
            }}
          >
            {SEVEN_SPACES.map((space) => {
              const selected = space.id === activeSpace.id;
              return (
                <button
                  key={space.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectSpace(space.id)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: selected
                      ? '1px solid #18100B'
                      : '1px solid rgba(110, 82, 52, 0.28)',
                    backgroundColor: selected ? '#18100B' : '#FBF7ED',
                    color: selected ? '#FBF7ED' : '#18100B',
                  }}
                >
                  {space.title}
                </button>
              );
            })}
          </div>

          {/* Showcase Frame */}
          <div
            style={{
              backgroundColor: '#18100B',
              color: '#FBF7ED',
              borderRadius: 16,
              border: '1px solid rgba(196, 160, 104, 0.34)',
              overflow: 'hidden',
              boxShadow: '0 24px 56px rgba(14, 9, 5, 0.25)',
            }}
          >
            <div
              style={{
                padding: '18px 24px',
                borderBottom: '1px solid rgba(196, 160, 104, 0.18)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    color: '#C4A068',
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                  }}
                >
                  {activeSpace.number} • {activeSpace.title} • {activeModule.href}
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-prose)',
                    fontSize: 15,
                    color: '#D8CBB2',
                    marginTop: 4,
                  }}
                >
                  {activeModule.caption}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {activeSpace.modules.map((mod, idx) => (
                  <button
                    key={mod.href}
                    type="button"
                    onClick={() => setActiveModuleIndex(idx)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      border:
                        idx === activeModuleIndex
                          ? '1px solid #C4A068'
                          : '1px solid rgba(196, 160, 104, 0.25)',
                      backgroundColor:
                        idx === activeModuleIndex ? '#C4A068' : 'rgba(255, 255, 255, 0.05)',
                      color: idx === activeModuleIndex ? '#18100B' : '#FBF7ED',
                    }}
                  >
                    {mod.label}
                  </button>
                ))}
                <Link
                  href={activeModule.href}
                  style={{
                    padding: '7px 14px',
                    borderRadius: 6,
                    backgroundColor: '#2F5D46',
                    color: '#FBF7ED',
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <span>Open {activeModule.label}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeModule.screenshot}
                initial={reduceMotion ? false : { opacity: 0.4 }}
                animate={{ opacity: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0.4 }}
                transition={{ duration: 0.25 }}
              >
                <img
                  src={activeModule.screenshot}
                  alt={`${activeModule.label} live application screenshot`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 6. HOW LIFESPHERE WORKS */}
      <section
        id="how-it-works"
        style={{
          backgroundColor: '#18100B',
          color: '#FBF7ED',
          padding: '84px 24px',
          borderBottom: '1px solid rgba(196, 160, 104, 0.16)',
        }}
      >
        <motion.div {...revealProps} style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ maxWidth: 680, marginBottom: 40 }}>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                letterSpacing: '0.16em',
                color: '#C4A068',
                textTransform: 'uppercase',
                marginBottom: 10,
              }}
            >
              HOW LIFESPHERE WORKS
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(32px, 4.2vw, 46px)',
                fontWeight: 600,
                lineHeight: 1.12,
                margin: 0,
              }}
            >
              From raw paperwork to calm, queryable clarity.
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 22,
            }}
          >
            {HOW_IT_WORKS_STEPS.map((item) => (
              <div
                key={item.step}
                style={{
                  backgroundColor: '#241912',
                  border: '1px solid rgba(196, 160, 104, 0.24)',
                  borderRadius: 14,
                  padding: 28,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 38,
                      fontWeight: 700,
                      color: '#C4A068',
                      lineHeight: 1,
                      marginBottom: 14,
                    }}
                  >
                    {item.step}
                  </div>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 24,
                      fontWeight: 600,
                      margin: '0 0 10px',
                    }}
                  >
                    {item.title}
                  </h3>
                  <p
                    style={{
                      fontSize: 14.5,
                      lineHeight: 1.68,
                      color: '#D8CBB2',
                      margin: '0 0 18px',
                    }}
                  >
                    {item.description}
                  </p>
                </div>
                <Link
                  href={item.route}
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: '#E6CB97',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span>Go to {item.routeLabel}</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* 7. MEET ORBIT AI */}
      <section
        id="orbit-ai"
        style={{
          backgroundColor: '#F5EFE2',
          color: '#18100B',
          padding: '88px 24px',
          borderBottom: '1px solid rgba(110, 82, 52, 0.16)',
        }}
      >
        <motion.div
          {...revealProps}
          style={{
            maxWidth: 1240,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: 44,
            alignItems: 'center',
          }}
        >
          <div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                letterSpacing: '0.16em',
                color: '#2F5D46',
                textTransform: 'uppercase',
                marginBottom: 12,
              }}
            >
              MEET ORBIT AI • /CHAT
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(32px, 4.2vw, 48px)',
                fontWeight: 600,
                lineHeight: 1.1,
                margin: '0 0 18px',
              }}
            >
              Ask anything across your own household archive.
            </h2>
            <p
              style={{
                fontFamily: 'var(--font-prose)',
                fontSize: 16,
                lineHeight: 1.72,
                color: '#4A3A2A',
                margin: '0 0 22px',
              }}
            >
              Orbit AI searches your embedded documents, Memory Book entries,
              Space Intelligence inventory, Safe-to-Save ledger, and simulated
              Household Twin—returning grounded answers with citations when records
              exist, and clearly noting when AI synthesis is unavailable or needs
              your verification.
            </p>
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 10,
                backgroundColor: '#EFE6D4',
                border: '1px solid rgba(110, 82, 52, 0.22)',
                fontSize: 13,
                color: '#4A3A2A',
                marginBottom: 22,
              }}
            >
              <strong style={{ color: '#18100B' }}>Example prompts:</strong>{' '}
              &ldquo;How much can I reasonably save this month?&rdquo; • &ldquo;Where are my winter jackets stored?&rdquo;
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <Link
                href="/chat"
                style={{
                  padding: '12px 22px',
                  borderRadius: 8,
                  backgroundColor: '#18100B',
                  color: '#FBF7ED',
                  fontSize: 13.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Bot size={15} />
                <span>Open Orbit AI Assistant</span>
              </Link>
              <Link
                href="/graph"
                style={{
                  padding: '12px 20px',
                  borderRadius: 8,
                  border: '1px solid rgba(110, 82, 52, 0.3)',
                  color: '#18100B',
                  fontSize: 13.5,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                Inspect Memory Graph
              </Link>
            </div>
          </div>

          <div
            style={{
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid rgba(110, 82, 52, 0.25)',
              boxShadow: '0 22px 50px rgba(14, 9, 5, 0.2)',
              backgroundColor: '#18100B',
            }}
          >
            <img
              src="/screenshots/chat.png"
              alt="Orbit AI Assistant interface screenshot"
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          </div>
        </motion.div>
      </section>

      {/* 8. PRIVACY AND TRUST */}
      <section
        id="privacy"
        style={{
          backgroundColor: '#18100B',
          color: '#FBF7ED',
          padding: '84px 24px',
          borderBottom: '1px solid rgba(196, 160, 104, 0.16)',
        }}
      >
        <motion.div {...revealProps} style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ maxWidth: 720, marginBottom: 38 }}>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 11.5,
                letterSpacing: '0.16em',
                color: '#9DBFA9',
                textTransform: 'uppercase',
                marginBottom: 10,
              }}
            >
              PRIVACY & HONESTY BY DESIGN
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(32px, 4.2vw, 46px)',
                fontWeight: 600,
                lineHeight: 1.12,
                margin: 0,
              }}
            >
              Private storage, clear ownership, and transparent simulations.
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: 20,
            }}
          >
            {[
              {
                icon: Lock,
                title: 'Per-User Private Storage',
                desc: 'Uploaded documents and photos live in private user-scoped storage paths with ownership verification on every fetch and streaming download.',
              },
              {
                icon: ShieldCheck,
                title: 'Zero Permanent Public URLs',
                desc: 'Original document downloads stream directly through authenticated endpoints with strict attachment headers and no exposed storage keys.',
              },
              {
                icon: Layers,
                title: 'Clearly Labelled Simulations',
                desc: 'Household Twin and Energy Analytics clearly distinguish logged utility bills from simulated what-if appliance schedules—never pretending to be live IoT.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  style={{
                    backgroundColor: '#241912',
                    border: '1px solid rgba(157, 191, 169, 0.24)',
                    borderRadius: 14,
                    padding: 26,
                  }}
                >
                  <Icon size={20} style={{ color: '#9DBFA9', marginBottom: 14 }} />
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 22,
                      fontWeight: 600,
                      margin: '0 0 10px',
                    }}
                  >
                    {item.title}
                  </h3>
                  <p
                    style={{
                      fontSize: 14,
                      lineHeight: 1.68,
                      color: '#D8CBB2',
                      margin: 0,
                    }}
                  >
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* 9. FINAL CINEMATIC CTA */}
      <section
        id="cta"
        style={{
          backgroundColor: '#F5EFE2',
          color: '#18100B',
          padding: '88px 24px',
        }}
      >
        <motion.div
          {...revealProps}
          style={{
            maxWidth: 980,
            margin: '0 auto',
            backgroundColor: '#18100B',
            color: '#FBF7ED',
            borderRadius: 20,
            border: '1px solid rgba(196, 160, 104, 0.4)',
            padding: '54px 32px',
            textAlign: 'center',
            boxShadow: '0 26px 64px rgba(14, 9, 5, 0.25)',
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              letterSpacing: '0.18em',
              color: '#C4A068',
              textTransform: 'uppercase',
              marginBottom: 14,
            }}
          >
            BEGIN YOUR PERSONAL ARCHIVE
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(34px, 4.8vw, 54px)',
              fontWeight: 600,
              lineHeight: 1.08,
              margin: '0 0 16px',
            }}
          >
            Your life has many moving parts.
            <br />
            <span style={{ color: '#C4A068', fontStyle: 'italic' }}>
              Give them one intelligent home.
            </span>
          </h2>
          <p
            style={{
              fontFamily: 'var(--font-prose)',
              fontSize: 16.5,
              lineHeight: 1.7,
              color: '#D8CBB2',
              maxWidth: 620,
              margin: '0 auto 30px',
            }}
          >
            Step into your Command Center, upload your first document or Memory
            Book chapter, and explore how every part of household life connects.
          </p>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            <Link
              href={primaryCtaHref}
              style={{
                padding: '13px 26px',
                borderRadius: 10,
                backgroundColor: '#C4A068',
                color: '#18100B',
                fontSize: 14.5,
                fontWeight: 700,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span>{primaryCtaLabel}</span>
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/about"
              style={{
                padding: '13px 22px',
                borderRadius: 10,
                border: '1px solid rgba(196, 160, 104, 0.36)',
                color: '#FBF7ED',
                fontSize: 14.5,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              About LifeSphere
            </Link>
          </div>
        </motion.div>
      </section>

      {/* 10. FOOTER */}
      <footer
        style={{
          backgroundColor: '#0C0705',
          color: '#D8CBB2',
          padding: '56px 24px 40px',
          borderTop: '1px solid rgba(196, 160, 104, 0.2)',
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 28,
            marginBottom: 36,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 22,
                fontWeight: 700,
                color: '#FBF7ED',
                marginBottom: 8,
              }}
            >
              LifeSphere
            </div>
            <p style={{ fontSize: 13, lineHeight: 1.6, color: '#B5A38C', margin: 0 }}>
              Your Personal Life Operating System.
            </p>
          </div>

          {[
            {
              heading: 'Home & Orbit AI',
              links: [
                { label: 'Command Center', href: '/dashboard' },
                { label: 'Orbit AI Assistant', href: '/chat' },
                { label: 'About LifeSphere', href: '/about' },
                { label: 'Sign In', href: '/login' },
              ],
            },
            {
              heading: 'My Library & Life',
              links: [
                { label: 'Documents Vault', href: '/documents' },
                { label: 'Photos Vault', href: '/photos' },
                { label: 'Memory Graph', href: '/graph' },
                { label: 'Memory Book', href: '/journal' },
                { label: 'LifeStream', href: '/timeline' },
                { label: 'Reminders', href: '/upcoming' },
              ],
            },
            {
              heading: 'Money & Energy',
              links: [
                { label: 'Safe-to-Save', href: '/safe-to-save' },
                { label: 'Subscriptions', href: '/subscriptions' },
                { label: 'Household Twin', href: '/twin' },
                { label: 'Energy Analytics', href: '/analytics' },
              ],
            },
            {
              heading: 'People & Spaces',
              links: [
                { label: 'Circles', href: '/circles' },
                { label: 'Connect', href: '/connect' },
                { label: 'Space Intelligence', href: '/space' },
                { label: 'ReHome', href: '/rehome' },
              ],
            },
          ].map((col) => (
            <div key={col.heading}>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10.5,
                  letterSpacing: '0.14em',
                  color: '#C4A068',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                {col.heading}
              </div>
              <ul
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                }}
              >
                {col.links.map((lnk) => (
                  <li key={lnk.href}>
                    <Link
                      href={lnk.href}
                      style={{
                        fontSize: 13,
                        color: '#D8CBB2',
                        textDecoration: 'none',
                      }}
                    >
                      {lnk.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            paddingTop: 20,
            borderTop: '1px solid rgba(196, 160, 104, 0.14)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 12,
            color: '#8B7963',
          }}
        >
          <span>© 2026 LifeSphere Personal Archive.</span>
          <span>Walnut • Ivory • Antique Gold • Forest Green</span>
        </div>
      </footer>
    </div>
  );
}
