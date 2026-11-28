'use client';

import React, { useState } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import SearchOverlay from './SearchOverlay';
import NotificationCenter from '../ui/NotificationCenter';
import Spotlight from './Spotlight';

interface AppShellProps {
  children: React.ReactNode;
  activeTab?: string;
}

export default function AppShell({ children }: AppShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  return (
    <div className={`ls-shell-wrapper ${isCollapsed ? 'is-collapsed' : ''}`}>
      {/* 1. Desktop Collapsible Sidebar + Mobile Drawer + Mobile Bottom Dock */}
      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((c) => !c)}
        isMobileDrawerOpen={isMobileDrawerOpen}
        onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
      />

      {/* 2. Top Utility & System Status Bar */}
      <TopBar
        hasSidebar={true}
        isCollapsed={isCollapsed}
        onOpenMobileDrawer={() => setIsMobileDrawerOpen(true)}
      />

      {/* 3. Main Content Viewport */}
      <div className={`ls-main-viewport ${isCollapsed ? 'is-collapsed' : ''}`}>
        <main
          style={{
            width: '100%',
            maxWidth: 1320,
            margin: '0 auto',
            padding: '28px clamp(16px, 2.6vw, 32px)',
            boxSizing: 'border-box',
          }}
        >
          {children}
        </main>
      </div>

      {/* 4. Global Overlays (Notifications, Search, Orbit AI Spotlight) */}
      <NotificationCenter />
      <SearchOverlay onNavigate={() => {}} />
      <Spotlight />
    </div>
  );
}
