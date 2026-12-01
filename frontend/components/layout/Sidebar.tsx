'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Cpu,
  Zap,
  Compass,
  FileText,
  Sparkles,
  Image as ImageIcon,
  Calendar,
  CreditCard,
  Users,
  Network,
  Bot,
  Settings,
  Search,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  CheckCircle2,
  BookOpen,
  PiggyBank,
  TrendingUp,
  Target,
  Package,
  QrCode,
  MapPin,
  Warehouse,
  Sliders,
  Info,
  Receipt,
  MessageSquare,
  Repeat,
} from 'lucide-react';
import { useSearchStore } from '@/store/useSearchStore';
import { useOrbitStore } from '@/store/useOrbitStore';
import AddActionSheet from '../common/AddActionSheet';

interface SidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileDrawerOpen?: boolean;
  onCloseMobileDrawer?: () => void;
}

type NavGroupKey =
  | 'ECOSYSTEM'
  | 'PERSONAL'
  | 'GRIDMIND'
  | 'SAFE_TO_SAVE'
  | 'SPACE'
  | 'CONNECT';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; style?: React.CSSProperties }>;
  group: NavGroupKey;
  accent: string;
}

const NAV_GROUPS: Array<{
  key: NavGroupKey;
  title: string;
  accent: string;
  dotColor: string;
}> = [
  {
    key: 'ECOSYSTEM',
    title: 'Life Atlas Core',
    accent: '#C4A068',
    dotColor: '#C4A068',
  },
  {
    key: 'PERSONAL',
    title: 'Personal Intelligence',
    accent: '#E6CB97',
    dotColor: '#C4A068',
  },
  {
    key: 'GRIDMIND',
    title: 'GRIDMIND • Energy',
    accent: '#9DBFA9',
    dotColor: '#9DBFA9',
  },
  {
    key: 'SAFE_TO_SAVE',
    title: 'Safe-to-Save • Finance',
    accent: '#C4A068',
    dotColor: '#C4A068',
  },
  {
    key: 'SPACE',
    title: 'Space & ReHome',
    accent: '#D9A27A',
    dotColor: '#D9A27A',
  },
  {
    key: 'CONNECT',
    title: 'LifeSphere Connect',
    accent: '#9DBFA9',
    dotColor: '#C4A068',
  },
];

const PRIMARY_NAV: NavItem[] = [
  // Ecosystem Core
  { label: 'Overview',                href: '/dashboard',              icon: Home,          group: 'ECOSYSTEM',    accent: '#C4A068' },
  { label: 'Adaptive Household Twin', href: '/twin',                   icon: Cpu,           group: 'ECOSYSTEM',    accent: '#C4A068' },
  { label: 'Orbit AI',                href: '/chat',                   icon: Bot,           group: 'ECOSYSTEM',    accent: '#C4A068' },

  // Module 1: Personal Intelligence
  { label: 'Documents',               href: '/documents',              icon: FileText,      group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Memory Book',             href: '/journal',                icon: BookOpen,      group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Memories',                href: '/timeline#memories',      icon: Sparkles,      group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'LifeStream',              href: '/timeline',               icon: Compass,       group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Photos',                  href: '/photos',                 icon: ImageIcon,     group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Expenses',                href: '/timeline#expenses',      icon: Receipt,       group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Subscriptions',           href: '/subscriptions',          icon: CreditCard,    group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Reminders',               href: '/upcoming',               icon: Calendar,      group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Circles',                 href: '/circles',                icon: Users,         group: 'PERSONAL',     accent: '#C4A068' },
  { label: 'Memory Graph',            href: '/graph',                  icon: Network,       group: 'PERSONAL',     accent: '#C4A068' },

  // Module 2: GRIDMIND — Energy Intelligence
  { label: 'Energy Dashboard',        href: '/analytics',              icon: Zap,           group: 'GRIDMIND',     accent: '#9DBFA9' },
  { label: 'Appliances',              href: '/twin#appliances',        icon: Sliders,       group: 'GRIDMIND',     accent: '#9DBFA9' },
  { label: 'Energy Predictions',      href: '/analytics#predictions',  icon: TrendingUp,    group: 'GRIDMIND',     accent: '#9DBFA9' },

  // Module 3: Safe-to-Save — Financial Intelligence
  { label: 'Household Budget',        href: '/safe-to-save',           icon: PiggyBank,     group: 'SAFE_TO_SAVE', accent: '#E6CB97' },
  { label: 'Savings Goals',           href: '/safe-to-save#goals',     icon: Target,        group: 'SAFE_TO_SAVE', accent: '#E6CB97' },
  { label: 'Financial Forecast',      href: '/safe-to-save#forecast',  icon: TrendingUp,    group: 'SAFE_TO_SAVE', accent: '#E6CB97' },

  // Module 4 & Module 7: Space Intelligence + ReHome Marketplace
  { label: 'My Belongings',           href: '/space',                  icon: Package,       group: 'SPACE',        accent: '#D9A27A' },
  { label: 'Storage Boxes',           href: '/space#boxes',            icon: QrCode,        group: 'SPACE',        accent: '#D9A27A' },
  { label: 'Room Mapping',            href: '/space#rooms',            icon: MapPin,        group: 'SPACE',        accent: '#D9A27A' },
  { label: 'External Storage',        href: '/space#external',         icon: Warehouse,     group: 'SPACE',        accent: '#D9A27A' },
  { label: 'ReHome Marketplace',      href: '/rehome',                 icon: Repeat,        group: 'SPACE',        accent: '#D9A27A' },

  // Module 5 & Module 6: LifeSphere Connect + FaceMatch Memories
  { label: 'Connect & Circles Chat',  href: '/connect',                icon: MessageSquare, group: 'CONNECT',      accent: '#9DBFA9' },
  { label: 'FaceMatch Memories',      href: '/connect#facematch',      icon: Sparkles,      group: 'CONNECT',      accent: '#9DBFA9' },
];

export default function Sidebar({
  isCollapsed = false,
  onToggleCollapse,
  isMobileDrawerOpen = false,
  onCloseMobileDrawer,
}: SidebarProps) {
  const pathname = usePathname();
  const { openSearch } = useSearchStore();
  const { setIsOpen: setOrbitOpen } = useOrbitStore();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [defaultTariff, setDefaultTariff] = useState('bescom_domestic_2026');
  const [climateZone, setClimateZone] = useState('Bengaluru • Moderate Savanna');
  const [activeHash, setActiveHash] = useState('');

  useEffect(() => {
    const syncHash = () => {
      if (typeof window !== 'undefined') {
        setActiveHash(window.location.hash || '');
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, [pathname]);

  const hashTargetsByPath = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const item of PRIMARY_NAV) {
      const hashIdx = item.href.indexOf('#');
      if (hashIdx !== -1) {
        const base = item.href.slice(0, hashIdx);
        const hash = item.href.slice(hashIdx);
        if (!map[base]) map[base] = [];
        map[base].push(hash);
      }
    }
    return map;
  }, []);

  const isActive = (href: string) => {
    const hashIdx = href.indexOf('#');
    if (hashIdx !== -1) {
      const base = href.slice(0, hashIdx);
      const hash = href.slice(hashIdx);
      return pathname === base && activeHash === hash;
    }
    const matchesPath = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
    if (!matchesPath) return false;
    const siblingHashes = hashTargetsByPath[href];
    if (siblingHashes && siblingHashes.includes(activeHash)) {
      return false;
    }
    return true;
  };

  const renderNavItem = (item: NavItem, mobile = false) => {
    const Icon = item.icon;
    const active = isActive(item.href);
    const collapsed = !mobile && isCollapsed;

    return (
      <Link
        key={`${item.group}-${item.label}`}
        href={item.href}
        onClick={() => {
          const hashIdx = item.href.indexOf('#');
          setActiveHash(hashIdx !== -1 ? item.href.slice(hashIdx) : '');
          if (mobile && onCloseMobileDrawer) onCloseMobileDrawer();
        }}
        title={collapsed ? item.label : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'flex-start',
          gap: 10,
          padding: collapsed ? '9px 0' : '7.5px 11px',
          borderRadius: 4,
          background: active ? 'rgba(196, 160, 104, 0.16)' : 'transparent',
          color: active ? '#F5EAD6' : '#C8B79F',
          fontFamily: 'var(--font-sans)',
          fontSize: 13,
          fontWeight: active ? 700 : 500,
          textDecoration: 'none',
          transition: 'all 0.16s ease',
          borderLeft: active ? '3px solid #C4A068' : '3px solid transparent',
        }}
      >
        <Icon
          size={15}
          style={{
            color: active ? '#C4A068' : '#9C8A74',
            flexShrink: 0,
          }}
        />
        {!collapsed && (
          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {item.label}
          </span>
        )}
      </Link>
    );
  };

  return (
    <>
      {/* ══ 1. DESKTOP COLLAPSIBLE SIDEBAR ══════════════════════════════════ */}
      <aside className={`ls-sidebar ${isCollapsed ? 'is-collapsed' : ''}`}>
        <div style={{ padding: isCollapsed ? '18px 10px 12px' : '18px 16px 12px' }}>
          {/* Brand Header + Collapse Button */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              marginBottom: 14,
            }}
          >
            <Link
              href="/dashboard"
              style={{
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 6,
                  background: '#2C1F16',
                  border: '1px solid rgba(196, 160, 104, 0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    color: '#C4A068',
                    fontFamily: 'var(--font-display)',
                    fontSize: 18,
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                >
                  L
                </span>
              </div>
              {!isCollapsed && (
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 19,
                      fontWeight: 700,
                      color: '#F5EAD6',
                      letterSpacing: '-0.01em',
                      lineHeight: 1.05,
                    }}
                  >
                    LifeSphere
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 8.5,
                      fontWeight: 600,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: '#9C8A74',
                      marginTop: 2,
                    }}
                  >
                    PERSONAL ARCHIVE
                  </div>
                </div>
              )}
            </Link>

            {!isCollapsed && onToggleCollapse && (
              <button
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 4,
                  background: 'rgba(255, 245, 225, 0.08)',
                  border: '1px solid rgba(196, 160, 104, 0.25)',
                  color: '#DFD2BC',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <PanelLeftClose size={14} />
              </button>
            )}
          </div>

          {isCollapsed && onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              style={{
                width: '100%',
                height: 32,
                borderRadius: 8,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#A7B4C5',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                marginBottom: 12,
              }}
            >
              <PanelLeftOpen size={14} />
            </button>
          )}

          {/* Quick Add Action */}
          <button
            onClick={() => setIsAddOpen(true)}
            title="Add Record, Bill, Belonging, or Memory"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: isCollapsed ? '9px 0' : '9px 12px',
              background: '#C4A068',
              color: '#18100B',
              border: '1px solid rgba(255, 245, 225, 0.2)',
              borderRadius: 5,
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
              marginBottom: 14,
              fontFamily: 'var(--font-sans)',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
              whiteSpace: 'nowrap',
            }}
          >
            <Plus size={15} />
            {!isCollapsed && <span>Capture to LifeSphere</span>}
          </button>

          {/* 4-Module + Adaptive Twin Navigation Architecture */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {NAV_GROUPS.map((group) => {
              const items = PRIMARY_NAV.filter((n) => n.group === group.key);
              return (
                <div key={group.key} style={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {!isCollapsed && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 9.5,
                        fontWeight: 700,
                        letterSpacing: '0.11em',
                        textTransform: 'uppercase',
                        color: '#9C8A74',
                        padding: '4px 10px 2px',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      <span
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: '50%',
                          background: '#C4A068',
                          flexShrink: 0,
                        }}
                      />
                      <span>{group.title}</span>
                    </div>
                  )}
                  {items.map((item) => renderNavItem(item))}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Actions: Search, Orbit AI Co-Pilot, About, Settings */}
        <div
          style={{
            padding: isCollapsed ? '12px 10px' : '12px 16px',
            borderTop: '1px solid rgba(196, 160, 104, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
          }}
        >
          <button
            onClick={openSearch}
            title="Global Search (⌘K)"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              padding: '7px 10px',
              background: '#F3F1E8',
              border: '1px solid rgba(21, 39, 32, 0.12)',
              borderRadius: 9,
              fontSize: 12,
              fontWeight: 600,
              color: '#26372E',
              cursor: 'pointer',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Search size={13} style={{ color: '#26372E' }} />
              {!isCollapsed && <span>Global Search</span>}
            </div>
            {!isCollapsed && (
              <kbd
                style={{
                  fontSize: 9.5,
                  fontFamily: 'var(--font-mono)',
                  background: '#FFFFFF',
                  border: '1px solid rgba(21, 39, 32, 0.14)',
                  borderRadius: 4,
                  padding: '1px 5px',
                  color: '#6F5F4A',
                }}
              >
                ⌘K
              </kbd>
            )}
          </button>

          <button
            onClick={() => setOrbitOpen(true)}
            title="Open Orbit AI Co-Pilot"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: 8,
              padding: '7px 10px',
              background: '#18100B',
              border: '1px solid #18100B',
              borderRadius: 9,
              fontSize: 12,
              fontWeight: 700,
              color: '#C4A068',
              cursor: 'pointer',
              width: '100%',
            }}
          >
            <Sparkles size={13} />
            {!isCollapsed && <span>Orbit AI Co-Pilot</span>}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Link
              href="/about"
              title="About LifeSphere Platform"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                gap: 7,
                padding: '6px 10px',
                borderRadius: 8,
                fontSize: 11.5,
                fontWeight: 600,
                color: pathname === '/about' ? '#18100B' : '#6F5F4A',
                textDecoration: 'none',
                flex: 1,
              }}
            >
              <Info size={13} />
              {!isCollapsed && <span>About</span>}
            </Link>

            <button
              onClick={() => setIsSettingsOpen(true)}
              title="System & Tariff Settings"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: isCollapsed ? 'center' : 'flex-start',
                gap: 7,
                padding: '6px 10px',
                background: 'transparent',
                border: 'none',
                borderRadius: 8,
                fontSize: 11.5,
                fontWeight: 600,
                color: '#6F5F4A',
                cursor: 'pointer',
                flex: 1,
              }}
            >
              <Settings size={13} />
              {!isCollapsed && <span>Settings</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* ══ 2. MOBILE SLIDE-OUT NAVIGATION DRAWER ═══════════════════════════ */}
      {isMobileDrawerOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 70,
            display: 'flex',
          }}
        >
          <div
            onClick={onCloseMobileDrawer}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(4, 7, 13, 0.72)',
              backdropFilter: 'blur(6px)',
            }}
          />
          <div
            style={{
              position: 'relative',
              width: 280,
              maxWidth: '84vw',
              height: '100%',
              background: '#FFFFFF',
              color: '#26372E',
              borderRight: '1px solid rgba(21, 39, 32, 0.12)',
              padding: '20px 16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              overflowY: 'auto',
              zIndex: 1,
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 19,
                      fontWeight: 700,
                      color: '#18100B',
                    }}
                  >
                    LifeSphere
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 9,
                      color: '#6F5F4A',
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                    }}
                  >
                    LIFE ATLAS OS
                  </div>
                </div>
                <button
                  onClick={onCloseMobileDrawer}
                  aria-label="Close navigation menu"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#26372E',
                    cursor: 'pointer',
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {NAV_GROUPS.map((group) => (
                  <div key={`mob-${group.key}`} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div
                      style={{
                        fontSize: 9.5,
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: '#6F5F4A',
                        padding: '4px 10px 2px',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {group.title}
                    </div>
                    {PRIMARY_NAV.filter((n) => n.group === group.key).map((item) =>
                      renderNavItem(item, true)
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div style={{ paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.1)', display: 'flex', justifyContent: 'space-between' }}>
              <Link
                href="/about"
                onClick={() => onCloseMobileDrawer && onCloseMobileDrawer()}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  color: '#A7B4C5',
                  fontSize: 12.5,
                  textDecoration: 'none',
                }}
              >
                <Info size={14} />
                <span>About</span>
              </Link>
              <button
                onClick={() => {
                  if (onCloseMobileDrawer) onCloseMobileDrawer();
                  setIsSettingsOpen(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 10px',
                  background: 'transparent',
                  border: 'none',
                  color: '#A7B4C5',
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                <Settings size={14} />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ 3. MOBILE BOTTOM DOCK ═══════════════════════════════════════════ */}
      <nav className="ls-mobile-dock" aria-label="Mobile quick navigation">
        {[
          { href: '/dashboard', icon: Home, label: 'Overview' },
          { href: '/analytics', icon: Zap, label: 'GRIDMIND' },
          null,
          { href: '/safe-to-save', icon: PiggyBank, label: 'Finance' },
          { href: '/twin', icon: Cpu, label: 'Twin' },
        ].map((item) => {
          if (!item) {
            return (
              <button
                key="mobile-add-btn"
                onClick={() => setIsAddOpen(true)}
                aria-label="Capture to LifeSphere"
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: '50%',
                  background: '#C4A068',
                  color: '#18100B',
                  border: '3px solid #18100B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  marginTop: -20,
                  boxShadow: '0 6px 18px rgba(0, 0, 0, 0.4)',
                  flexShrink: 0,
                }}
              >
                <Plus size={20} />
              </button>
            );
          }

          const Icon = item.icon;
          const active = isActive(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
                padding: '4px 10px',
                borderRadius: 8,
                textDecoration: 'none',
                color: active ? '#C4A068' : '#B5A38C',
                minWidth: 48,
                minHeight: 44,
                justifyContent: 'center',
              }}
            >
              <Icon size={18} />
              <span style={{ fontSize: 10, fontWeight: 600 }}>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* ══ 4. SETTINGS & TARIFF PREFERENCES MODAL ══════════════════════════ */}
      {isSettingsOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            background: 'rgba(4, 7, 13, 0.76)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 480,
              background: '#101A27',
              border: '1px solid rgba(37, 184, 223, 0.3)',
              borderRadius: 18,
              padding: 24,
              color: '#F6F8FC',
              boxShadow: '0 24px 64px rgba(0,0,0,0.65)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 10,
                    fontFamily: 'var(--font-mono)',
                    color: '#C4A068',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                  }}
                >
                  LIFESPHERE ECOSYSTEM CONFIGURATION
                </div>
                <h3
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 20,
                    margin: '2px 0 0',
                  }}
                >
                  Adaptive Household Twin & Tariff Preferences
                </h3>
              </div>
              <button
                onClick={() => setIsSettingsOpen(false)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#A7B4C5',
                  cursor: 'pointer',
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: '#D0D8E3',
                    marginBottom: 6,
                  }}
                >
                  Default Progressive Electricity Tariff (GRIDMIND)
                </label>
                <select
                  value={defaultTariff}
                  onChange={(e) => setDefaultTariff(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#0C0705',
                    border: '1px solid rgba(255,255,255,0.16)',
                    color: '#F6F8FC',
                    fontSize: 12.5,
                  }}
                >
                  <option value="bescom_domestic_2026">
                    BESCOM Domestic Progressive (LT-2a • ₹4.75 → ₹8.90/kWh)
                  </option>
                  <option value="mahadiscom_urban_tod_2026">
                    MSEDCL / Adani Urban Multi-Slab + ToD
                  </option>
                  <option value="tata_power_metro_2026">
                    Tata Power / BSES Metro Domestic
                  </option>
                </select>
              </div>

              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: '#D0D8E3',
                    marginBottom: 6,
                  }}
                >
                  Household Climate & Region Profile
                </label>
                <input
                  type="text"
                  value={climateZone}
                  onChange={(e) => setClimateZone(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#0C0705',
                    border: '1px solid rgba(255,255,255,0.16)',
                    color: '#F6F8FC',
                    fontSize: 12.5,
                  }}
                />
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'rgba(23, 185, 151, 0.1)',
                  border: '1px solid rgba(23, 185, 151, 0.3)',
                  fontSize: 11.5,
                  color: '#9DBFA9',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <CheckCircle2 size={15} />
                <span>
                  Personal Intelligence • GRIDMIND • Safe-to-Save • Space Intelligence Connected
                </span>
              </div>

              <button
                onClick={() => setIsSettingsOpen(false)}
                style={{
                  marginTop: 4,
                  padding: '10px 16px',
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #C4A068 0%, #9DBFA9 100%)',
                  color: '#0C0705',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                }}
              >
                Save Ecosystem Preferences
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Add Action Sheet */}
      <AddActionSheet isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
    </>
  );
}
