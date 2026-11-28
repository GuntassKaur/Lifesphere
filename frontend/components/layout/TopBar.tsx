'use client';

import React from 'react';
import { Search, Bell, Sparkles, Menu, Cpu, Radio, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useSearchStore } from '@/store/useSearchStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useOrbitStore } from '@/store/useOrbitStore';
import { useAuthStore } from '@/store/useAuthStore';
import Link from 'next/link';

interface TopBarProps {
  hasSidebar?: boolean;
  isCollapsed?: boolean;
  onOpenMobileDrawer?: () => void;
}

export default function TopBar({
  hasSidebar = true,
  isCollapsed = false,
  onOpenMobileDrawer,
}: TopBarProps) {
  const { openSearch } = useSearchStore();
  const { addNotification } = useNotificationStore();
  const { setIsOpen: setOrbitOpen } = useOrbitStore();
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);

  return (
    <header className={`ls-topbar ${isCollapsed ? 'is-collapsed' : ''}`}>
      {/* 1. Mobile/Tablet Brand + Drawer Trigger (Hidden on Desktop when Sidebar is present) */}
      <div className={hasSidebar ? 'ls-topbar-mobile-brand' : 'flex items-center gap-2.5 shrink-0'}>
        {onOpenMobileDrawer && (
          <button
            onClick={onOpenMobileDrawer}
            aria-label="Open navigation menu"
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: '#101A27',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#F6F8FC',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Menu size={17} />
          </button>
        )}

        <Link
          href="/dashboard"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 9,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 6,
              background: '#241912',
              border: '1px solid rgba(196, 160, 104, 0.4)',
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
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              L
            </span>
          </div>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 19,
              fontWeight: 700,
              color: '#20160F',
              letterSpacing: '-0.01em',
            }}
          >
            LifeSphere
          </span>
        </Link>
      </div>

      {/* 2. Desktop System Telemetry & Truncating Tagline Region */}
      <div className="ls-topbar-desktop-status">
        <Link
          href="/twin"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '5px 12px',
            borderRadius: 4,
            background: '#241912',
            border: '1px solid rgba(196, 160, 104, 0.35)',
            color: '#DFD2BC',
            textDecoration: 'none',
            fontSize: 11,
            fontWeight: 600,
            fontFamily: 'var(--font-mono)',
            letterSpacing: '0.07em',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          <Cpu size={12} style={{ color: '#C4A068' }} />
          <span>HOUSEHOLD ARCHIVE • TWIN READY</span>
        </Link>

        <div className="ls-topbar-tagline">
          <Radio
            size={12}
            style={{
              color: '#9C7A47',
              display: 'inline-block',
              verticalAlign: '-2px',
              marginRight: 7,
            }}
          />
          <span>Your personal archive, intelligently connected.</span>
        </div>
      </div>

      {/* 3. Right Utility Controls (Strict No-Wrap & Controlled Proportions) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexShrink: 0,
          minWidth: 0,
        }}
      >
        {/* Responsive Search Trigger */}
        <button
          onClick={openSearch}
          className="ls-topbar-search-btn"
          aria-label="Search home and life records"
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            <Search size={14} style={{ color: '#9C7A47', flexShrink: 0 }} />
            <span
              className="ls-topbar-search-label"
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              Search home &amp; life…
            </span>
          </span>
          <kbd
            className="ls-topbar-search-kbd"
            style={{
              fontSize: 10,
              fontFamily: 'var(--font-mono)',
              background: '#EFE6D4',
              border: '1px solid rgba(110, 82, 52, 0.25)',
              borderRadius: 4,
              padding: '1px 6px',
              color: '#4A3A2A',
              flexShrink: 0,
            }}
          >
            ⌘K
          </kbd>
        </button>

        {/* Orbit AI Co-Pilot Button — Life Atlas Forest Ink + Electric Lime */}
        <button
          onClick={() => setOrbitOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '7px 14px',
            borderRadius: 4,
            background: '#241912',
            border: '1px solid rgba(196, 160, 104, 0.4)',
            color: '#F5EAD6',
            fontSize: 12.5,
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          <Sparkles size={13} style={{ color: '#C4A068', flexShrink: 0 }} />
          <span>Orbit AI</span>
        </button>

        {/* Compact Notifications Bell */}
        <button
          onClick={() =>
            addNotification({
              type: 'warning',
              title: 'LifeSphere Active Advisories',
              message:
                'Electricity invoice due tomorrow (₹4,230 • 482 kWh). Shift evening geyser/laundry via GRIDMIND to save ₹293/month.',
              duration: 5000,
            })
          }
          style={{
            position: 'relative',
            width: 36,
            height: 36,
            borderRadius: '50%',
            background: '#FBF7ED',
            border: '1px solid rgba(110, 82, 52, 0.25)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell size={14} style={{ color: '#20160F' }} />
          <span
            style={{
              position: 'absolute',
              top: -2,
              right: -2,
              width: 16,
              height: 16,
              background: '#963B2D',
              borderRadius: '50%',
              fontSize: 9,
              fontWeight: 700,
              color: '#FBF7ED',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #F5EFE2',
            }}
          >
            2
          </span>
        </button>

        {/* Auth Avatar / Sign In — Guaranteed Single Line */}
        {isAuthenticated ? (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <div
              title={user?.email || 'Authenticated User'}
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: '#241912',
                border: '1.5px solid #C4A068',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 700,
                color: '#F5EAD6',
                flexShrink: 0,
              }}
            >
              {(user?.full_name?.[0] || 'G').toUpperCase()}
            </div>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => {
                logout();
                router.push('/login');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 10px',
                borderRadius: 4,
                background: '#FBF7ED',
                border: '1px solid rgba(110, 82, 52, 0.28)',
                color: '#4A3A2A',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '7px 14px',
              borderRadius: 4,
              background: '#241912',
              border: '1px solid rgba(196, 160, 104, 0.35)',
              color: '#F5EAD6',
              fontSize: 12.5,
              fontWeight: 600,
              textDecoration: 'none',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
}
