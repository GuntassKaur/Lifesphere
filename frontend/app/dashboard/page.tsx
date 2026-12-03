'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  ArrowRight,
  Cpu,
  Zap,
  PiggyBank,
  FileText,
  Image as ImageIcon,
  Calendar,
  Sparkles,
  CreditCard,
  Users,
  Repeat,
  Upload,
  Plus,
  Send,
  BookOpen,
  Compass,
  Clock,
  Receipt,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import AddActionSheet from '@/components/common/AddActionSheet';
import { AnimatedNumber, ProvenanceBadge } from '@/components/ui/LifeGridPrimitives';
import { GoldOrbPulse, CinematicPage } from '@/components/motion/MotionContainer';
import OrbitalLibrary3D, { OrbitalBookItem } from '@/components/orbital/OrbitalLibrary3D';
import DashboardHeroOrbit from '@/components/dashboard/DashboardHeroOrbit';
import DashboardGraphPreview, { GraphPreviewNode, GraphPreviewEdge } from '@/components/dashboard/DashboardGraphPreview';
import { apiService } from '@/services/apiService';
import { useAuthStore } from '@/store/useAuthStore';
import { useOrbitStore } from '@/store/useOrbitStore';

const House3DCanvas = dynamic(() => import('@/components/twin/House3DCanvas'), {
  ssr: false,
  loading: () => (
    <div
      style={{
        height: 360,
        borderRadius: 12,
        background: 'radial-gradient(circle at 50% 45%, #2c1c10 0%, #18100B 65%, #0C0705 100%)',
        border: '1px solid rgba(196, 160, 104, 0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#D8CBB2',
        fontFamily: 'var(--font-mono)',
        fontSize: 12.5,
      }}
    >
      Loading Isometric 3D Household Twin…
    </div>
  ),
});

interface ActivityItem {
  id: string;
  title: string;
  kind: 'document' | 'photo' | 'journal' | 'memory' | 'reminder';
  dateLabel: string;
  timestampMs: number;
  href: string;
}

const ORBIT_SUGGESTED_PROMPTS = [
  'Find my recent documents.',
  'What reminders are coming up?',
  'Summarize my recent memories.',
  'Explain my monthly expenses.',
];

export default function DashboardPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { user, isAuthenticated } = useAuthStore();
  const { messages, isThinking, sendMessage, loadHistory } = useOrbitStore();
  const orbitInputRef = useRef<HTMLInputElement>(null);

  const [isAddSheetOpen, setIsAddSheetOpen] = useState(false);
  const [orbitPrompt, setOrbitPrompt] = useState('');

  // Live API State
  const [twinData, setTwinData] = useState<any>(null);
  const [financeData, setFinanceData] = useState<any>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [orbitalBooks, setOrbitalBooks] = useState<OrbitalBookItem[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityItem[]>([]);
  const [graphNodes, setGraphNodes] = useState<GraphPreviewNode[]>([]);
  const [graphEdges, setGraphEdges] = useState<GraphPreviewEdge[]>([]);
  const [remindersList, setRemindersList] = useState<any[]>([]);
  const [subscriptionsList, setSubscriptionsList] = useState<any[]>([]);
  const [utilityList, setUtilityList] = useState<any[]>([]);
  const [circlesList, setCirclesList] = useState<any[]>([]);
  const [rehomeList, setRehomeList] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedRoom, setSelectedRoom] = useState<string | null>('Living Room');
  const [selectedApplianceId, setSelectedApplianceId] = useState<string | null>(null);
  const [twinViewMode, setTwinViewMode] = useState<'2d' | '3d'>('3d');
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const twinRes = await apiService.fetchLifeGridOverview('normal_working', 'bescom_domestic_2026').catch(() => null);
      if (twinRes) setTwinData(twinRes);

      if (!isAuthenticated) {
        setLoading(false);
        return;
      }

      const [
        dashRes,
        analyticsRes,
        finRes,
        tlRes,
        docsRes,
        remRes,
        subsRes,
        utilRes,
        graphRes,
        circlesRes,
        rehomeRes,
      ] = await Promise.all([
        apiService.fetchDashboardSummary().catch(() => null),
        apiService.fetchAnalyticsDashboard().catch(() => null),
        apiService.getSafeToSaveIntelligence().catch(() => null),
        apiService.fetchTimeline().catch(() => null),
        apiService.fetchDocuments().catch(() => []),
        apiService.getReminders().catch(() => []),
        apiService.getSubscriptions().catch(() => []),
        apiService.getUtilityRecords().catch(() => []),
        apiService.getKnowledgeGraph(18).catch(() => null),
        apiService.getCircles().catch(() => []),
        apiService.getRehomeListings().catch(() => []),
      ]);

      if (dashRes) setDashboardData(dashRes);
      if (analyticsRes) setAnalyticsData(analyticsRes);
      if (finRes) setFinanceData(finRes);
      setRemindersList(Array.isArray(remRes) ? remRes : []);
      setSubscriptionsList(Array.isArray(subsRes) ? subsRes : []);
      setUtilityList(Array.isArray(utilRes) ? utilRes : []);
      setCirclesList(Array.isArray(circlesRes) ? circlesRes : []);
      setRehomeList(Array.isArray(rehomeRes?.listings) ? rehomeRes.listings : Array.isArray(rehomeRes) ? rehomeRes : []);

      if (graphRes) {
        setGraphNodes(Array.isArray(graphRes.nodes) ? graphRes.nodes : []);
        setGraphEdges(Array.isArray(graphRes.edges) ? graphRes.edges : []);
      }

      // Build Real Orbital Books & Recent Activity from Timeline + Documents + Reminders
      const books: OrbitalBookItem[] = [];
      const activity: ActivityItem[] = [];
      const tlItems = Array.isArray(tlRes?.items) ? tlRes.items : [];

      for (const item of tlItems) {
        const t = String(item.type || 'memory_event');
        const tsMs = item.timestamp ? new Date(item.timestamp).getTime() : 0;
        const dateLabel = item.timestamp ? new Date(item.timestamp).toLocaleDateString() : 'Recent';

        if (t === 'journal') {
          books.push({
            id: `journal-${item.id}`,
            title: item.title || 'Journal Entry',
            category: 'Journal',
            date: dateLabel,
            summary: item.description || 'Personal Memory Book entry.',
            sourceType: 'journal',
            onOpen: () => router.push('/journal'),
          });
          activity.push({
            id: `act-journal-${item.id}`,
            title: item.title || 'Journal Entry',
            kind: 'journal',
            dateLabel,
            timestampMs: tsMs,
            href: '/journal',
          });
        } else if (t === 'memory_event') {
          books.push({
            id: `mem-${item.id}`,
            title: item.title || 'Memory Chapter',
            category: item.location || 'Memory',
            date: dateLabel,
            summary: item.description || 'Chronological LifeStream chapter.',
            sourceType: 'memory',
            onOpen: () => router.push(`/timeline?highlight=${item.id}`),
          });
          activity.push({
            id: `act-mem-${item.id}`,
            title: item.title || 'Memory Chapter',
            kind: 'memory',
            dateLabel,
            timestampMs: tsMs,
            href: `/timeline?highlight=${item.id}`,
          });
        } else if (t === 'photo') {
          activity.push({
            id: `act-photo-${item.id}`,
            title: item.title || 'Photo Added',
            kind: 'photo',
            dateLabel,
            timestampMs: tsMs,
            href: `/photos?highlight=${item.id}`,
          });
        } else if (t === 'document') {
          activity.push({
            id: `act-doc-${item.id}`,
            title: item.title || 'Document Uploaded',
            kind: 'document',
            dateLabel,
            timestampMs: tsMs,
            href: `/documents?highlight=${item.id}`,
          });
        }
      }

      const docRows = Array.isArray(docsRes) ? docsRes : [];
      for (const d of docRows) {
        books.push({
          id: `doc-${d.id}`,
          title: d.title || 'Document',
          category: d.document_type || 'Document',
          date: d.upload_date ? new Date(d.upload_date).toLocaleDateString() : 'Recent',
          summary: d.summary || 'Private vault document.',
          sourceType: 'document',
          onOpen: () => router.push(`/documents?highlight=${d.id}`),
        });
      }

      const remRows = Array.isArray(remRes) ? remRes : [];
      for (const r of remRows.slice(0, 4)) {
        activity.push({
          id: `act-rem-${r.id}`,
          title: r.title || 'Reminder',
          kind: 'reminder',
          dateLabel: r.due_date ? new Date(r.due_date).toLocaleDateString() : 'Scheduled',
          timestampMs: r.due_date ? new Date(r.due_date).getTime() : 0,
          href: '/upcoming',
        });
      }

      activity.sort((a, b) => b.timestampMs - a.timestampMs);
      setOrbitalBooks(books.slice(0, 14));
      setRecentActivity(activity.slice(0, 6));
    } catch {
      setErrorMsg('Unable to load some live LifeSphere metrics.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    loadDashboardData();
    if (isAuthenticated) {
      loadHistory().catch(() => {});
    }
    const onUpdate = () => loadDashboardData();
    window.addEventListener('lifesphere:data-updated', onUpdate);
    return () => window.removeEventListener('lifesphere:data-updated', onUpdate);
  }, [loadDashboardData, isAuthenticated, loadHistory]);

  const handleOrbitSubmit = (queryText?: string) => {
    const q = (queryText ?? orbitPrompt).trim();
    if (!q || isThinking) return;
    if (!queryText) setOrbitPrompt('');
    sendMessage(q, (tab) => router.push('/' + tab));
  };

  // Derived Real Metrics
  const simulation = twinData?.simulation;
  const modified = simulation?.modified || simulation?.baseline;
  const monthlyKwh = modified?.total_monthly_kwh ?? 0;
  const monthlyCostInr = modified?.total_monthly_cost_inr ?? 0;
  const rooms = modified?.room_breakdown || [];
  const appliances = modified?.appliance_breakdown || [];
  const activeRoomObj = rooms.find((r: any) => r.name === selectedRoom) || rooms[0];
  const activeRoomApps = appliances.filter((a: any) => a.room_name === activeRoomObj?.name);

  const totalDocs = Number(dashboardData?.counts?.total_documents ?? analyticsData?.documents_count ?? 0);
  const totalPhotos = Number(dashboardData?.counts?.total_photos ?? 0);
  const totalMemories = Number(dashboardData?.counts?.total_memories ?? analyticsData?.memories_count ?? 0);
  const pendingRemindersCount = Number(
    dashboardData?.counts?.total_pending_reminders ??
      analyticsData?.pending_reminders_count ??
      remindersList.filter((r) => r.status !== 'completed').length
  );
  const activeSubs = subscriptionsList.filter((s) => s.status === 'active');
  const activeSubsCount = Number(analyticsData?.active_subscriptions_count ?? activeSubs.length);
  const monthlySubExpense = Number(
    analyticsData?.normalized_monthly_subscription_inr ??
      activeSubs.reduce((acc, s) => {
        const amt = Number(s.monthly_amount || 0);
        return acc + (s.billing_cycle === 'yearly' ? amt / 12 : amt);
      }, 0)
  );
  const utilitySpendTotal = utilityList.reduce((acc, u) => acc + Number(u.amount || 0), 0);
  const safeToSaveInr = Number(financeData?.safe_to_save_monthly_inr ?? 0);

  const metricCards = [
    { label: 'Total Documents', value: totalDocs, isCurrency: false, sub: 'OCR & pgvector vault', href: '/documents', icon: FileText, accent: '#9C7A47' },
    { label: 'Total Photos', value: totalPhotos, isCurrency: false, sub: 'EXIF visual archive', href: '/photos', icon: ImageIcon, accent: '#963B2D' },
    { label: 'Total Memories', value: totalMemories, isCurrency: false, sub: 'LifeStream & Journal', href: '/timeline', icon: Compass, accent: '#9C7A47' },
    { label: 'Pending Reminders', value: pendingRemindersCount, isCurrency: false, sub: 'Scheduled obligations', href: '/upcoming', icon: Calendar, accent: '#963B2D' },
    { label: 'Active Subscriptions', value: activeSubsCount, isCurrency: false, sub: `₹${Math.round(monthlySubExpense).toLocaleString('en-IN')}/mo recurring`, href: '/subscriptions', icon: CreditCard, accent: '#9A6324' },
    { label: 'Utility Spending', value: Math.round(utilitySpendTotal), isCurrency: true, sub: `${utilityList.length} persisted bills`, href: '/twin', icon: Receipt, accent: '#2F5D46' },
    { label: 'Safe-to-Save', value: Math.round(safeToSaveInr), isCurrency: true, sub: 'Monthly safe capacity', href: '/safe-to-save', icon: PiggyBank, accent: '#2F5D46' },
    { label: 'Household Energy', value: Math.round(monthlyKwh), isCurrency: false, suffix: ' kWh', sub: `₹${Math.round(monthlyCostInr).toLocaleString('en-IN')}/mo simulated twin`, href: '/analytics', icon: Zap, accent: '#9C7A47' },
  ];

  const activityIcon = (kind: ActivityItem['kind']) => {
    switch (kind) {
      case 'document': return <FileText size={14} style={{ color: '#9C7A47' }} />;
      case 'photo': return <ImageIcon size={14} style={{ color: '#963B2D' }} />;
      case 'journal': return <BookOpen size={14} style={{ color: '#2F5D46' }} />;
      case 'reminder': return <Clock size={14} style={{ color: '#9A6324' }} />;
      default: return <Compass size={14} style={{ color: '#9C7A47' }} />;
    }
  };

  return (
    <AppShell activeTab="dashboard">
      <CinematicPage>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 32, width: '100%', paddingBottom: 56 }}>
          {/* 1. CINEMATIC HERO — LIFE IN ONE UNIVERSE */}
          <DashboardHeroOrbit
            userName={user?.full_name}
            isAuthenticated={isAuthenticated}
            onQuickUploadDoc={() => setIsAddSheetOpen(true)}
            onQuickAskOrbit={() => {
              orbitInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              setTimeout(() => orbitInputRef.current?.focus(), 350);
            }}
          />

          {/* 2. QUICK ACTIONS BAR */}
          <section aria-label="Quick Actions" className="ls-glass-ivory" style={{ padding: '14px 18px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span className="lg-meta-label" style={{ color: '#9C7A47' }}>QUICK ACTIONS</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" onClick={() => setIsAddSheetOpen(true)} className="ls-btn-primary">
                <Upload size={14} style={{ color: '#C4A068' }} />
                <span>Upload Document</span>
              </button>
              <button type="button" onClick={() => setIsAddSheetOpen(true)} className="ls-btn-secondary">
                <ImageIcon size={14} style={{ color: '#9C7A47' }} />
                <span>Add Photo</span>
              </button>
              <button type="button" onClick={() => setIsAddSheetOpen(true)} className="ls-btn-secondary">
                <Plus size={14} style={{ color: '#9C7A47' }} />
                <span>Add Memory</span>
              </button>
              <button type="button" onClick={() => setIsAddSheetOpen(true)} className="ls-btn-secondary">
                <Calendar size={14} style={{ color: '#9C7A47' }} />
                <span>Create Reminder</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  orbitInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  setTimeout(() => orbitInputRef.current?.focus(), 350);
                }}
                className="ls-btn-secondary"
              >
                <Sparkles size={14} style={{ color: '#9C7A47' }} />
                <span>Ask Orbit AI</span>
              </button>
              <button type="button" onClick={() => router.push('/twin')} className="ls-btn-secondary">
                <Receipt size={14} style={{ color: '#2F5D46' }} />
                <span>Add Utility Bill</span>
              </button>
            </div>
          </section>

          {/* 3. SIGNATURE MEMORY BOOK — 3D SOLAR SYSTEM ORBIT */}
          <OrbitalLibrary3D
            eyebrow="SIGNATURE MEMORY BOOK • 3D SOLAR-SYSTEM ORBIT"
            title="Every memory, a book revolving in your universe."
            subtitle="Real documents, Memory Book entries, and LifeStream chapters orbit your LifeSphere core. Hover to pause; click any volume to open."
            items={orbitalBooks}
            emptyActionLabel={isAuthenticated ? 'Create your first Document, Journal Entry, or Memory' : 'Sign in to populate your 3D Orbital Library'}
            onEmptyAction={() => (isAuthenticated ? setIsAddSheetOpen(true) : router.push('/login'))}
            onAskOrbit={(item) => {
              handleOrbitSubmit(`Summarize and connect insights for: ${item.title}`);
              orbitInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
          />

          {/* 4. LIFE OVERVIEW — REAL-TIME CLICKABLE METRICS */}
          <section aria-label="Life Overview">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
              <div>
                <div className="lg-meta-label" style={{ color: '#9C7A47' }}>LIFE OVERVIEW • REAL-TIME METRICS</div>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.5rem, 2.2vw, 1.95rem)', fontWeight: 600, color: '#18100B', margin: '4px 0 0' }}>
                  Your Personal Archive at a Glance
                </h2>
              </div>
              {errorMsg && <span style={{ fontSize: 12.5, color: '#963B2D' }}>{errorMsg}</span>}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
              {metricCards.map((card) => {
                const Icon = card.icon;
                return (
                  <motion.button
                    key={card.label}
                    type="button"
                    whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                    onClick={() => router.push(card.href)}
                    className="lg-card-light"
                    style={{
                      padding: '18px 20px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                      borderTop: `3px solid ${card.accent}`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 700, color: '#6F5F4A', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                        {card.label}
                      </span>
                      <Icon size={15} style={{ color: card.accent }} />
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, color: '#18100B' }}>
                      {loading && isAuthenticated ? (
                        '…'
                      ) : (
                        <>
                          {card.isCurrency ? '₹' : ''}
                          <AnimatedNumber value={card.value} decimals={0} suffix={card.suffix || ''} />
                        </>
                      )}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', fontSize: 12, color: '#6F5F4A' }}>
                      <span>{card.sub}</span>
                      <ArrowRight size={13} style={{ color: card.accent }} />
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* 5-Pillar Command Center Hubs */}
            <div
              style={{
                marginTop: 18,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: 14,
              }}
            >
              {[
                {
                  kicker: 'MY LIBRARY',
                  title: 'Documents, Photos & Graph',
                  status:
                    totalDocs + totalPhotos > 0
                      ? `${totalDocs} docs • ${totalPhotos} photos indexed`
                      : 'Empty — upload a PDF bill or photo to activate OCR & search.',
                  links: [
                    { label: 'Documents', href: '/documents' },
                    { label: 'Photos', href: '/photos' },
                    { label: 'Graph', href: '/graph' },
                  ],
                },
                {
                  kicker: 'LIFE & MEMORY BOOK',
                  title: 'Journal, Timeline & Reminders',
                  status:
                    totalMemories + pendingRemindersCount > 0
                      ? `${totalMemories} memories • ${pendingRemindersCount} pending reminders`
                      : 'Empty — write a Memory Book chapter or set your first reminder.',
                  links: [
                    { label: 'Memory Book', href: '/journal' },
                    { label: 'LifeStream', href: '/timeline' },
                    { label: 'Reminders', href: '/upcoming' },
                  ],
                },
                {
                  kicker: 'MONEY & SAVINGS',
                  title: 'Subscriptions & Safe-to-Save',
                  status:
                    activeSubsCount > 0 || safeToSaveInr > 0
                      ? `${activeSubsCount} subs • ₹${Math.round(safeToSaveInr).toLocaleString('en-IN')}/mo safe`
                      : 'Empty — add income & subscriptions to compute your safe buffer.',
                  links: [
                    { label: 'Safe-to-Save', href: '/safe-to-save' },
                    { label: 'Subscriptions', href: '/subscriptions' },
                  ],
                },
                {
                  kicker: 'HOME & ENERGY',
                  title: 'Bills & Simulated Twin',
                  status:
                    utilityList.length > 0
                      ? `${utilityList.length} bills logged • ${Math.round(monthlyKwh)} kWh twin`
                      : `Simulated baseline (${Math.round(monthlyKwh)} kWh) — upload a bill to calibrate.`,
                  links: [
                    { label: '3D Twin', href: '/twin' },
                    { label: 'Analytics', href: '/analytics' },
                  ],
                },
                {
                  kicker: 'PEOPLE & SPACES',
                  title: 'Circles, Connect, Space & ReHome',
                  status:
                    circlesList.length + rehomeList.length > 0
                      ? `${circlesList.length} circles • ${rehomeList.length} ReHome items`
                      : 'Empty — create a family Circle or catalog belongings in Space.',
                  links: [
                    { label: 'Circles', href: '/circles' },
                    { label: 'Connect', href: '/connect' },
                    { label: 'Space', href: '/space' },
                    { label: 'ReHome', href: '/rehome' },
                  ],
                },
              ].map((hub) => (
                <div
                  key={hub.kicker}
                  className="ls-section-dark"
                  style={{
                    padding: '16px 18px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <div className="ls-editorial-kicker">{hub.kicker}</div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 600, color: '#FBF7ED', marginTop: 2 }}>
                      {hub.title}
                    </div>
                    <p style={{ fontSize: 12, color: '#D8CBB2', margin: '6px 0 0', lineHeight: 1.5 }}>
                      {hub.status}
                    </p>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {hub.links.map((lk) => (
                      <button
                        key={lk.href}
                        type="button"
                        onClick={() => router.push(lk.href)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: '1px solid rgba(196, 160, 104, 0.36)',
                          background: 'rgba(196, 160, 104, 0.14)',
                          color: '#E6CB97',
                          fontSize: 11.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {lk.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 5. RECENT LIFE ACTIVITY + LIFE CONNECTIONS (KNOWLEDGE GRAPH PREVIEW) */}
          <div className="lg-twin-workspace-grid">
            {/* Recent Life Activity */}
            <section aria-label="Recent Life Activity" className="lg-card-light" style={{ padding: '24px 26px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <div className="lg-meta-label" style={{ color: '#9C7A47' }}>RECENT LIFE ACTIVITY</div>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 600, color: '#18100B', margin: '4px 0 0' }}>
                      Latest Archive Entries
                    </h2>
                  </div>
                  <button type="button" onClick={() => router.push('/timeline')} className="ls-btn-secondary" style={{ padding: '6px 12px', fontSize: 12 }}>
                    <span>View All</span>
                    <ArrowRight size={13} />
                  </button>
                </div>

                {loading && isAuthenticated ? (
                  <div style={{ padding: '24px 0', color: '#6F5F4A', fontSize: 13 }}>Loading recent activity…</div>
                ) : recentActivity.length === 0 ? (
                  <div style={{ padding: '24px 16px', borderRadius: 8, background: '#EFE6D4', color: '#6F5F4A', fontSize: 13 }}>
                    {isAuthenticated ? 'No recent activity recorded yet. Upload a document, photo, or memory above.' : 'Sign in to view your chronological activity feed.'}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {recentActivity.map((act) => (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => router.push(act.href)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          padding: '11px 14px',
                          borderRadius: 8,
                          background: '#F5EFE2',
                          border: '1px solid rgba(110, 82, 52, 0.18)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          {activityIcon(act.kind)}
                          <span style={{ fontSize: 13.5, fontWeight: 600, color: '#18100B', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {act.title}
                          </span>
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#6F5F4A', flexShrink: 0 }}>
                          {act.dateLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Knowledge Graph Preview */}
            <DashboardGraphPreview
              nodes={graphNodes}
              edges={graphEdges}
              loading={loading && isAuthenticated}
            />
          </div>

          {/* 6. ORBIT AI — PERSONAL INTELLIGENCE WIDGET */}
          <section aria-label="Orbit AI Personal Intelligence" className="ls-film-hero" style={{ padding: '26px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <GoldOrbPulse size={46} />
                <div>
                  <div className="lg-meta-label" style={{ color: '#C4A068' }}>ORBIT AI • PERSONAL INTELLIGENCE</div>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.45rem, 2.2vw, 1.95rem)', fontWeight: 600, color: '#FBF7ED', margin: '2px 0 0' }}>
                    Ask anything across your life archive
                  </h2>
                </div>
              </div>
              <button type="button" onClick={() => router.push('/chat')} className="ls-btn-gold">
                <span>Open Orbit AI</span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            {/* Suggested Prompts */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
              {ORBIT_SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={isThinking}
                  onClick={() => handleOrbitSubmit(p)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'rgba(12, 7, 5, 0.68)',
                    border: '1px solid rgba(196, 160, 104, 0.28)',
                    color: '#D8CBB2',
                    fontSize: 12.5,
                    cursor: isThinking ? 'wait' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span>{p}</span>
                  <ArrowRight size={12} style={{ color: '#C4A068', flexShrink: 0 }} />
                </button>
              ))}
            </div>

            {/* Recent Conversation Preview */}
            {messages.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 200, overflowY: 'auto', padding: '12px 14px', borderRadius: 10, background: 'rgba(12, 7, 5, 0.72)', border: '1px solid rgba(196, 160, 104, 0.2)' }}>
                {messages.slice(-2).map((m) => (
                  <div key={m.id} style={{ fontSize: 13, color: m.sender === 'user' ? '#E6CB97' : '#FBF7ED', lineHeight: 1.5 }}>
                    <strong style={{ fontFamily: 'var(--font-mono)', fontSize: 10, textTransform: 'uppercase', marginRight: 8, color: '#C4A068' }}>
                      {m.sender === 'user' ? 'You' : 'Orbit'}
                    </strong>
                    <span>{m.text.length > 240 ? `${m.text.slice(0, 240)}…` : m.text}</span>
                    {m.sources && m.sources.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        {m.sources.map((src, idx) => (
                          <Link
                            key={`${src.document_id}-${idx}`}
                            href={src.navigation_target || `/documents?highlight=${src.document_id}`}
                            style={{ fontSize: 11, color: '#E6CB97', background: 'rgba(196, 160, 104, 0.16)', padding: '2px 8px', borderRadius: 6, textDecoration: 'none' }}
                          >
                            {src.document_title}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {isThinking && <div style={{ fontSize: 12, color: '#C4A068', fontFamily: 'var(--font-mono)' }}>Orbit AI is thinking…</div>}
              </div>
            )}

            {/* Working Question Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleOrbitSubmit();
              }}
              style={{ display: 'flex', gap: 10, alignItems: 'center', background: '#0C0705', border: '1px solid rgba(196, 160, 104, 0.35)', borderRadius: 10, padding: '8px 12px' }}
            >
              <input
                ref={orbitInputRef}
                type="text"
                value={orbitPrompt}
                disabled={isThinking}
                onChange={(e) => setOrbitPrompt(e.target.value)}
                placeholder="Ask Orbit AI about your documents, reminders, memories, or finances…"
                aria-label="Ask Orbit AI"
                style={{ flex: 1, background: 'transparent', border: 'none', color: '#FBF7ED', fontSize: 13.5, outline: 'none' }}
              />
              <button type="submit" disabled={!orbitPrompt.trim() || isThinking} className="ls-btn-gold" style={{ padding: '8px 14px' }}>
                <span>{isThinking ? 'Thinking…' : 'Ask'}</span>
                <Send size={13} />
              </button>
            </form>
          </section>

          {/* 7. HOUSEHOLD DIGITAL TWIN + SMART LIFE WIDGETS */}
          <section aria-label="Household Twin and Smart Life Widgets" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Interactive Household Twin */}
            <div className="ls-film-hero" style={{ padding: 'clamp(20px, 3vw, 28px)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14, marginBottom: 16 }}>
                <div>
                  <div className="lg-meta-label" style={{ color: '#C4A068' }}>HOUSEHOLD ENERGY &amp; DIGITAL TWIN</div>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.45rem, 2.2vw, 1.9rem)', fontWeight: 600, color: '#FBF7ED', margin: '4px 0 0' }}>
                    Interactive Cutaway Household Twin
                  </h2>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <ProvenanceBadge origin={modified?.data_origin || 'SIMULATED'} />
                  {!isMobile && (
                    <div style={{ display: 'inline-flex', background: 'rgba(251, 247, 237, 0.08)', borderRadius: 8, padding: 3 }}>
                      <button type="button" onClick={() => setTwinViewMode('3d')} style={{ padding: '5px 10px', borderRadius: 6, border: 'none', background: twinViewMode === '3d' ? '#C4A068' : 'transparent', color: twinViewMode === '3d' ? '#18100B' : '#D8CBB2', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>3D</button>
                      <button type="button" onClick={() => setTwinViewMode('2d')} style={{ padding: '5px 10px', borderRadius: 6, border: 'none', background: twinViewMode === '2d' ? '#C4A068' : 'transparent', color: twinViewMode === '2d' ? '#18100B' : '#D8CBB2', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>2D</button>
                    </div>
                  )}
                  <button type="button" onClick={() => router.push('/twin')} className="ls-btn-gold" style={{ padding: '8px 14px' }}>
                    <span>Open Twin</span>
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>

              <div className="lg-twin-workspace-grid">
                <div style={{ minWidth: 0 }}>
                  {!isMobile && twinViewMode === '3d' ? (
                    <House3DCanvas
                      rooms={rooms}
                      appliances={appliances}
                      selectedRoomName={activeRoomObj?.name || null}
                      selectedApplianceId={selectedApplianceId}
                      onSelectRoom={(rm) => { setSelectedRoom(rm); setSelectedApplianceId(null); }}
                      onSelectAppliance={(appId) => setSelectedApplianceId(appId)}
                      height={360}
                    />
                  ) : (
                    <div style={{ background: '#0C0705', border: '1px solid rgba(196, 160, 104, 0.25)', borderRadius: 12, padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
                      {rooms.length === 0 ? (
                        <div style={{ color: '#D8CBB2', fontSize: 13 }}>Open Household Twin to configure your rooms and appliances.</div>
                      ) : rooms.map((rm: any) => (
                        <button
                          key={rm.id}
                          type="button"
                          onClick={() => setSelectedRoom(rm.name)}
                          style={{ textAlign: 'left', padding: 12, borderRadius: 8, background: activeRoomObj?.name === rm.name ? 'rgba(196, 160, 104, 0.18)' : 'rgba(251, 247, 237, 0.04)', border: '1px solid rgba(196, 160, 104, 0.25)', color: '#FBF7ED', cursor: 'pointer' }}
                        >
                          <div style={{ fontSize: 13, fontWeight: 700 }}>{rm.name}</div>
                          <div style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: '#E6CB97', marginTop: 4 }}>{rm.monthly_kwh} kWh</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div style={{ background: 'rgba(12, 7, 5, 0.65)', border: '1px solid rgba(196, 160, 104, 0.22)', borderRadius: 12, padding: 18, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <div className="lg-meta-label" style={{ color: '#C4A068', marginBottom: 8 }}>ROOM INSPECTOR</div>
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, color: '#FBF7ED' }}>{activeRoomObj?.name || 'Household'}</div>
                    <div style={{ fontSize: 12.5, color: '#D8CBB2', marginTop: 2 }}>
                      {activeRoomObj ? `${activeRoomObj.monthly_kwh} kWh/mo (${activeRoomObj.share_pct}% share)` : `${monthlyKwh} kWh/mo`}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                      {activeRoomApps.slice(0, 3).map((app: any) => (
                        <div key={app.id} style={{ padding: '9px 12px', borderRadius: 8, background: '#18100B', border: '1px solid rgba(196, 160, 104, 0.18)', display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: '#FBF7ED' }}>
                          <span>{app.name}</span>
                          <span style={{ fontFamily: 'var(--font-mono)', color: '#E6CB97' }}>{app.monthly_kwh} kWh</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <button type="button" onClick={() => router.push('/analytics')} className="ls-btn-secondary" style={{ width: '100%' }}>
                    <span>Open Energy Analytics</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* 5 Compact Smart Life Widgets Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
              {/* Widget 1: Upcoming Reminders */}
              <div className="lg-card-light" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="lg-meta-label" style={{ color: '#963B2D' }}>UPCOMING REMINDERS</span>
                    <Calendar size={15} style={{ color: '#963B2D' }} />
                  </div>
                  {remindersList.filter((r) => r.status !== 'completed').slice(0, 3).map((rem) => (
                    <button key={rem.id} type="button" onClick={() => router.push('/upcoming')} style={{ width: '100%', textAlign: 'left', padding: '7px 0', background: 'none', border: 'none', borderBottom: '1px solid rgba(110, 82, 52, 0.12)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: '#18100B' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{rem.title}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#6F5F4A', flexShrink: 0 }}>{new Date(rem.due_date).toLocaleDateString()}</span>
                    </button>
                  ))}
                  {remindersList.filter((r) => r.status !== 'completed').length === 0 && (
                    <p style={{ fontSize: 13, color: '#6F5F4A', margin: 0 }}>No pending reminders.</p>
                  )}
                </div>
                <button type="button" onClick={() => router.push('/upcoming')} className="ls-btn-secondary" style={{ width: '100%' }}>
                  <span>Open Reminders</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* Widget 2: Subscription Renewals */}
              <div className="lg-card-light" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="lg-meta-label" style={{ color: '#9A6324' }}>SUBSCRIPTIONS</span>
                    <CreditCard size={15} style={{ color: '#9A6324' }} />
                  </div>
                  {activeSubs.slice(0, 3).map((sub) => (
                    <button key={sub.id} type="button" onClick={() => router.push('/subscriptions')} style={{ width: '100%', textAlign: 'left', padding: '7px 0', background: 'none', border: 'none', borderBottom: '1px solid rgba(110, 82, 52, 0.12)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: '#18100B' }}>
                      <span style={{ fontWeight: 600 }}>{sub.name}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#9A6324' }}>₹{Number(sub.monthly_amount).toLocaleString('en-IN')}</span>
                    </button>
                  ))}
                  {activeSubs.length === 0 && (
                    <p style={{ fontSize: 13, color: '#6F5F4A', margin: 0 }}>No active subscriptions tracked.</p>
                  )}
                </div>
                <button type="button" onClick={() => router.push('/subscriptions')} className="ls-btn-secondary" style={{ width: '100%' }}>
                  <span>Manage Subscriptions</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* Widget 3: Safe-to-Save */}
              <div className="lg-card-light" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="lg-meta-label" style={{ color: '#2F5D46' }}>SAFE-TO-SAVE</span>
                    <PiggyBank size={15} style={{ color: '#2F5D46' }} />
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 700, color: '#18100B' }}>
                    ₹{Math.round(safeToSaveInr).toLocaleString('en-IN')}<span style={{ fontSize: 12, color: '#6F5F4A' }}>/mo</span>
                  </div>
                  <p style={{ fontFamily: 'var(--font-prose)', fontSize: 12.5, color: '#6F5F4A', margin: '6px 0 0' }}>
                    {financeData ? `Reserve target: ₹${Math.round(financeData.emergency_reserve_target_inr ?? 0).toLocaleString('en-IN')}` : 'Configure your financial profile to compute Safe-to-Save.'}
                  </p>
                </div>
                <button type="button" onClick={() => router.push('/safe-to-save')} className="ls-btn-secondary" style={{ width: '100%' }}>
                  <span>Open Safe-to-Save</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* Widget 4: Circles Activity */}
              <div className="lg-card-light" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="lg-meta-label" style={{ color: '#9C7A47' }}>CIRCLES &amp; CONNECT</span>
                    <Users size={15} style={{ color: '#9C7A47' }} />
                  </div>
                  {circlesList.slice(0, 3).map((c) => (
                    <button key={c.id} type="button" onClick={() => router.push('/circles')} style={{ width: '100%', textAlign: 'left', padding: '7px 0', background: 'none', border: 'none', borderBottom: '1px solid rgba(110, 82, 52, 0.12)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: '#18100B' }}>
                      <span style={{ fontWeight: 600 }}>{c.name}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#6F5F4A' }}>{c.members?.length ?? 0} members</span>
                    </button>
                  ))}
                  {circlesList.length === 0 && (
                    <p style={{ fontSize: 13, color: '#6F5F4A', margin: 0 }}>No shared circles yet.</p>
                  )}
                </div>
                <button type="button" onClick={() => router.push('/circles')} className="ls-btn-secondary" style={{ width: '100%' }}>
                  <span>Open Circles</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* Widget 5: ReHome Listings */}
              <div className="lg-card-light" style={{ padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span className="lg-meta-label" style={{ color: '#963B2D' }}>REHOME MARKETPLACE</span>
                    <Repeat size={15} style={{ color: '#963B2D' }} />
                  </div>
                  {rehomeList.slice(0, 3).map((item) => (
                    <button key={item.id} type="button" onClick={() => router.push('/rehome')} style={{ width: '100%', textAlign: 'left', padding: '7px 0', background: 'none', border: 'none', borderBottom: '1px solid rgba(110, 82, 52, 0.12)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: '#18100B' }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{item.title}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#9C7A47', flexShrink: 0 }}>{item.activity_type}</span>
                    </button>
                  ))}
                  {rehomeList.length === 0 && (
                    <p style={{ fontSize: 13, color: '#6F5F4A', margin: 0 }}>No ReHome listings yet.</p>
                  )}
                </div>
                <button type="button" onClick={() => router.push('/rehome')} className="ls-btn-secondary" style={{ width: '100%' }}>
                  <span>Open ReHome</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </section>
        </div>
      </CinematicPage>

      {/* Existing AddActionSheet for Quick Actions */}
      <AddActionSheet isOpen={isAddSheetOpen} onClose={() => setIsAddSheetOpen(false)} />
    </AppShell>
  );
}
