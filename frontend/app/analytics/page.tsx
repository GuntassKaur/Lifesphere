'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Zap,
  Cpu,
  Sliders,
  TrendingUp,
  AlertCircle,
  Calendar,
  FileText,
  Layers,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/layout/AppShell';
import EmotionalWellbeingCard from '@/components/dashboard/EmotionalWellbeingCard';
import { AnimatedNumber, ProvenanceBadge } from '@/components/ui/LifeGridPrimitives';
import { apiService } from '@/services/apiService';

export default function EnergyIntelligencePage() {
  const router = useRouter();
  const [twinOverview, setTwinOverview] = useState<any>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [presetKey, setPresetKey] = useState<string>('normal_working');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    Promise.all([
      apiService.fetchLifeGridOverview(presetKey, 'bescom_domestic_2026'),
      apiService.fetchAnalyticsDashboard(),
    ])
      .then(([twinRes, analyticsRes]) => {
        if (!mounted) return;
        if (twinRes) setTwinOverview(twinRes);
        if (analyticsRes) setAnalyticsData(analyticsRes);
      })
      .catch(() => {
        if (mounted) setAnalyticsError('Unable to load persisted analytics metrics.');
      })
      .finally(() => {
        if (mounted) setAnalyticsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [presetKey]);

  const sim = twinOverview?.simulation;
  const baseline = sim?.baseline;
  const recommended = sim?.recommended;

  const baselineKwh = baseline?.total_monthly_kwh ?? 335.4;
  const recommendedKwh = recommended?.total_monthly_kwh ?? 298.6;
  const baselineCost = baseline?.total_monthly_cost_inr ?? 2588;
  const recommendedCost = recommended?.total_monthly_cost_inr ?? 2295;
  const budgetInr = baseline?.budget_inr ?? 3000;
  const budgetPct = Math.min(100, Math.round((baselineCost / budgetInr) * 100));
  const annualSavings = sim?.annual_projected_savings_inr ?? 3516;

  const slabs = baseline?.slab_breakdown || [
    { slab_label: '0 - 100 kWh', units_in_slab_kwh: 100, rate_inr_per_kwh: 4.75, cost_inr: 475 },
    { slab_label: '101 - 200 kWh', units_in_slab_kwh: 100, rate_inr_per_kwh: 7.0, cost_inr: 700 },
    { slab_label: '201+ kWh', units_in_slab_kwh: 135.4, rate_inr_per_kwh: 8.9, cost_inr: 1205 },
  ];

  const appliances = baseline?.appliance_breakdown || [];

  const realTrends = Array.isArray(analyticsData?.expense_trends) ? analyticsData.expense_trends : [];

  // Use real UtilityRecord trends when persisted; otherwise label Twin projection honestly as SIMULATED
  const monthlySeries: Array<{ month: string; baseline: number; optimal: number; origin: string }> =
    realTrends.length > 0
      ? realTrends.map((t: { month: string; electricity_amount?: number | string | null }) => ({
          month: String(t.month),
          baseline: Math.round(Number(t.electricity_amount || 0)),
          optimal: Math.round(recommendedKwh),
          origin: 'DOCUMENT_EXTRACTED',
        }))
      : [
          { month: 'Jun', baseline: Math.round(baselineKwh * 1.14), optimal: Math.round(recommendedKwh * 1.08), origin: 'SIMULATED' },
          { month: 'Jul', baseline: Math.round(baselineKwh * 1.06), optimal: Math.round(recommendedKwh * 1.01), origin: 'SIMULATED' },
          { month: 'Aug', baseline: Math.round(baselineKwh * 0.98), optimal: Math.round(recommendedKwh * 0.94), origin: 'SIMULATED' },
          { month: 'Sep', baseline: Math.round(baselineKwh * 0.95), optimal: Math.round(recommendedKwh * 0.91), origin: 'SIMULATED' },
          { month: 'Oct', baseline: Math.round(baselineKwh * 1.02), optimal: Math.round(recommendedKwh * 0.96), origin: 'SIMULATED' },
          { month: 'Nov (Twin)', baseline: Math.round(baselineKwh), optimal: Math.round(recommendedKwh), origin: baseline?.data_origin || 'SIMULATED' },
        ];

  const totalLifeSpent = Number(analyticsData?.total_tracked_spend_inr ?? 0);
  const activeSubsCount = Number(analyticsData?.active_subscriptions_count ?? 0);
  const normalizedMonthlySubInr = Number(analyticsData?.normalized_monthly_subscription_inr ?? 0);
  const docsCount = Number(analyticsData?.documents_count ?? 0);
  const memoriesCount = Number(analyticsData?.memories_count ?? 0);
  const pendingRemCount = Number(analyticsData?.pending_reminders_count ?? 0);

  return (
    <AppShell activeTab="analytics">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28, width: '100%' }}>
        {/* ══ 1. HERO HEADER WITH VIDEO/ARCHITECTURAL BACKDROP ══════════════ */}
        <section
          className="ls-film-hero"
          style={{
            position: 'relative',
            overflow: 'hidden',
            padding: '26px 28px',
          }}
        >
          <img
            src="/images/hero-energy-grid.jpg"
            alt="GRIDMIND Energy Intelligence"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              opacity: 0.14,
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: 16,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    color: '#C4A068',
                    fontFamily: 'var(--font-mono)',
                    textTransform: 'uppercase',
                  }}
                >
                  LIFESPHERE • MODULE 2: GRIDMIND ENERGY INTELLIGENCE
                </span>
                <ProvenanceBadge origin={baseline?.data_origin || 'SIMULATED'} />
              </div>
              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.9rem, 2.9vw, 2.55rem)',
                  fontWeight: 600,
                  color: '#FBF7ED',
                  margin: 0,
                  letterSpacing: '-0.02em',
                }}
              >
                Household Energy &amp; Life Analytics
              </h1>
              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15, color: '#D8CBB2', lineHeight: 1.6, margin: '8px 0 0', maxWidth: 660 }}>
                Compare baseline consumption against comfort-safe optimal schedules, inspect progressive tariff slabs, and review personal LifeSphere metrics.
              </p>
            </div>

            {/* Scenario Preset Switcher */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {[
                { key: 'normal_working', label: 'Normal Working' },
                { key: 'work_from_home', label: 'Work-From-Home' },
                { key: 'high_energy', label: 'High Energy' },
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPresetKey(p.key)}
                  style={{
                    padding: '7px 13px',
                    borderRadius: 9,
                    background:
                      presetKey === p.key
                        ? 'linear-gradient(135deg, #C4A068 0%, #14B8A6 100%)'
                        : 'rgba(17, 25, 39, 0.85)',
                    color: presetKey === p.key ? '#04070D' : '#CBD5E1',
                    border:
                      presetKey === p.key
                        ? 'none'
                        : '1px solid rgba(255,255,255,0.12)',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ══ 2. KPI COMPARISON ROW ═════════════════════════════════════════ */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 16,
          }}
        >
          <div className="lg-card" style={{ padding: '18px 20px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#94A3B8', fontFamily: 'var(--font-mono)' }}>
              BASELINE MONTHLY CONSUMPTION
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#F8FAFC', fontFamily: 'DM Serif Display, serif', marginTop: 6 }}>
              <AnimatedNumber value={baselineKwh} decimals={1} suffix=" kWh" />
            </div>
            <div style={{ fontSize: 12, color: '#C4A068', marginTop: 4 }}>
              Est. Bill: ₹{baselineCost.toLocaleString('en-IN')}/mo
            </div>
          </div>

          <div className="lg-card" style={{ padding: '18px 20px', borderColor: 'rgba(45, 212, 191, 0.35)' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#2DD4BF', fontFamily: 'var(--font-mono)' }}>
              RECOMMENDED SCENARIO
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#F8FAFC', fontFamily: 'DM Serif Display, serif', marginTop: 6 }}>
              <AnimatedNumber value={recommendedKwh} decimals={1} suffix=" kWh" />
            </div>
            <div style={{ fontSize: 12, color: '#2DD4BF', marginTop: 4 }}>
              Optimal Bill: ₹{recommendedCost.toLocaleString('en-IN')}/mo
            </div>
          </div>

          <div className="lg-card" style={{ padding: '18px 20px' }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, color: '#94A3B8', fontFamily: 'var(--font-mono)' }}>
              PROJECTED ANNUAL SAVINGS
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, color: '#2DD4BF', fontFamily: 'DM Serif Display, serif', marginTop: 6 }}>
              <AnimatedNumber value={annualSavings} prefix="₹" suffix="/yr" />
            </div>
            <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 4 }}>
              Comfort-safe off-peak & eco schedule
            </div>
          </div>

          {/* Energy Budget Progress Card */}
          <div className="lg-card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, fontWeight: 700, color: '#94A3B8', fontFamily: 'var(--font-mono)' }}>
              <span>ENERGY BUDGET PROGRESS</span>
              <span style={{ color: budgetPct > 100 ? '#F43F5E' : '#C4A068' }}>{budgetPct}%</span>
            </div>
            <div style={{ fontSize: 24, fontWeight: 700, color: '#F8FAFC', fontFamily: 'DM Serif Display, serif', marginTop: 6 }}>
              ₹{baselineCost.toLocaleString('en-IN')} <span style={{ fontSize: 13, color: '#64748B' }}>/ ₹{budgetInr.toLocaleString('en-IN')}</span>
            </div>
            <div
              style={{
                width: '100%',
                height: 8,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.08)',
                overflow: 'hidden',
                marginTop: 10,
              }}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${budgetPct}%` }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  height: '100%',
                  background:
                    budgetPct > 95
                      ? '#F43F5E'
                      : 'linear-gradient(90deg, #C4A068 0%, #2DD4BF 100%)',
                  borderRadius: 999,
                }}
              />
            </div>
          </div>
        </div>

        {/* ══ 3. ANIMATED CONSUMPTION GRAPH & PROGRESSIVE SLAB DISTRIBUTION ═ */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: 20,
          }}
        >
          {/* Left: Animated Monthly Consumption Curve (Baseline vs Optimal) */}
          <div className="lg-card" style={{ padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div>
                <h2 style={{ fontFamily: 'DM Serif Display, serif', fontSize: 19, color: '#F8FAFC', margin: 0 }}>
                  Monthly Consumption: Baseline vs. Recommended
                </h2>
                <p style={{ fontSize: 12, color: '#94A3B8', margin: '3px 0 0' }}>
                  Hover any month to inspect kWh trajectory and provenance.
                </p>
              </div>
            </div>

            {/* Interactive SVG Dual-Curve Chart */}
            <div
              style={{
                background: '#0C0705',
                border: '1px solid rgba(255,255,255,0.09)',
                borderRadius: 14,
                padding: '18px 16px 14px',
              }}
            >
              <svg
                viewBox="0 0 620 225"
                preserveAspectRatio="xMidYMid meet"
                style={{ width: '100%', height: 'auto', display: 'block' }}
              >
                <defs>
                  <linearGradient id="baseArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#C4A068" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#C4A068" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines & Y-Axis Labels */}
                {[45, 90, 135, 180].map((y, idx) => (
                  <g key={y}>
                    <line
                      x1={48}
                      y1={y}
                      x2={590}
                      y2={y}
                      stroke="rgba(255,255,255,0.07)"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={40}
                      y={y + 4}
                      textAnchor="end"
                      fill="#B5A38C"
                      fontSize="10"
                      fontFamily="var(--font-mono)"
                    >
                      {450 - idx * 110}
                    </text>
                  </g>
                ))}

                {(() => {
                  const maxVal = Math.max(...monthlySeries.map((m) => m.baseline), 400) * 1.15;
                  const stepX = 510 / Math.max(1, monthlySeries.length - 1);
                  const ptsBase = monthlySeries.map((m, idx) => {
                    const x = 68 + idx * stepX;
                    const y = 180 - (m.baseline / maxVal) * 130;
                    return { x, y, ...m };
                  });
                  const ptsOpt = monthlySeries.map((m, idx) => {
                    const x = 68 + idx * stepX;
                    const y = 180 - (m.optimal / maxVal) * 130;
                    return { x, y, ...m };
                  });

                  const basePath = ptsBase
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                    .join(' ');
                  const optPath = ptsOpt
                    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                    .join(' ');
                  const areaPath = `${basePath} L ${ptsBase[ptsBase.length - 1].x.toFixed(1)} 180 L ${ptsBase[0].x.toFixed(1)} 180 Z`;

                  return (
                    <>
                      <path d={areaPath} fill="url(#baseArea)" />
                      <path
                        d={basePath}
                        fill="none"
                        stroke="#C4A068"
                        strokeWidth="2.8"
                      />
                      <path
                        d={optPath}
                        fill="none"
                        stroke="#9DBFA9"
                        strokeWidth="2.4"
                        strokeDasharray="6 4"
                      />

                      {ptsBase.map((p, idx) => {
                        const optP = ptsOpt[idx];
                        const isHovered = hoveredMonthIdx === idx;
                        return (
                          <g
                            key={p.month}
                            onMouseEnter={() => setHoveredMonthIdx(idx)}
                            onMouseLeave={() => setHoveredMonthIdx(null)}
                            style={{ cursor: 'pointer' }}
                          >
                            <circle
                              cx={p.x}
                              cy={p.y}
                              r={isHovered ? 6 : 4.2}
                              fill="#0C0705"
                              stroke="#C4A068"
                              strokeWidth="2.5"
                            />
                            <circle
                              cx={optP.x}
                              cy={optP.y}
                              r={isHovered ? 5.5 : 3.8}
                              fill="#0C0705"
                              stroke="#9DBFA9"
                              strokeWidth="2.2"
                            />
                            <text
                              x={p.x}
                              y={205}
                              textAnchor="middle"
                              fill="#B5A38C"
                              fontSize="11"
                              fontFamily="var(--font-mono)"
                            >
                              {p.month}
                            </text>
                            <text
                              x={p.x}
                              y={Math.max(22, p.y - 12)}
                              textAnchor="middle"
                              fill="#FBF7ED"
                              fontSize="10.5"
                              fontWeight="700"
                              fontFamily="var(--font-mono)"
                            >
                              {p.baseline}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginTop: 12,
                  fontSize: 12,
                  color: '#D8CBB2',
                }}
              >
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 10, height: 3, background: '#C4A068', display: 'inline-block' }} />
                    Baseline Trajectory (kWh)
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 10, height: 3, background: '#9DBFA9', display: 'inline-block' }} />
                    Recommended Schedule (kWh)
                  </span>
                </div>
                {hoveredMonthIdx !== null && (
                  <span style={{ color: '#C4A068', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    {monthlySeries[hoveredMonthIdx].month}: {monthlySeries[hoveredMonthIdx].baseline} kWh → Optimal {monthlySeries[hoveredMonthIdx].optimal} kWh
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Progressive Tariff Slab & Cost Distribution */}
          <div className="lg-card" style={{ padding: 22 }}>
            <h2 style={{ fontFamily: 'DM Serif Display, serif', fontSize: 19, color: '#F8FAFC', margin: '0 0 4px' }}>
              Progressive Tariff Slab Cost Distribution
            </h2>
            <p style={{ fontSize: 12, color: '#94A3B8', margin: '0 0 16px' }}>
              {sim?.tariff?.name || 'BESCOM Domestic Progressive Tariff'} • Fixed Charge ₹{sim?.tariff?.fixed_charge_inr ?? 145} + {sim?.tariff?.tax_percent ?? 9}% Duty
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {slabs.map((slab: any, idx: number) => {
                const maxSlabCost = Math.max(...slabs.map((s: any) => s.cost_inr), 800);
                const pct = Math.min(100, Math.round((slab.cost_inr / maxSlabCost) * 100));
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: 'rgba(7, 10, 16, 0.72)',
                      border: '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12.5,
                        fontWeight: 600,
                        marginBottom: 6,
                      }}
                    >
                      <span style={{ color: '#F8FAFC' }}>
                        {slab.slab_label}{' '}
                        <span style={{ color: '#94A3B8', fontSize: 11.5 }}>
                          ({slab.units_in_slab_kwh} kWh @ ₹{slab.rate_inr_per_kwh}/kWh)
                        </span>
                      </span>
                      <span style={{ color: '#C4A068', fontFamily: 'var(--font-mono)' }}>
                        ₹{slab.cost_inr}
                      </span>
                    </div>
                    <div
                      style={{
                        width: '100%',
                        height: 6,
                        borderRadius: 999,
                        background: 'rgba(255,255,255,0.08)',
                        overflow: 'hidden',
                      }}
                    >
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.6, delay: idx * 0.08 }}
                        style={{
                          height: '100%',
                          background: idx === slabs.length - 1 ? '#F59E0B' : '#C4A068',
                          borderRadius: 999,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ══ 4. APPLIANCE USAGE BREAKDOWN ══════════════════════════════════ */}
        <section className="lg-card" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontFamily: 'DM Serif Display, serif', fontSize: 19, color: '#F8FAFC', margin: 0 }}>
                Appliance-Level Energy & Cost Breakdown
              </h2>
              <p style={{ fontSize: 12, color: '#94A3B8', margin: '3px 0 0' }}>
                Click any appliance to adjust its operating hours in the interactive Digital Twin.
              </p>
            </div>
            <button
              onClick={() => router.push('/twin')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 14px',
                borderRadius: 9,
                background: 'rgba(196, 160, 104, 0.14)',
                border: '1px solid rgba(196, 160, 104, 0.35)',
                color: '#C4A068',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Sliders size={13} />
              <span>Modify in What-If Simulator</span>
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 12,
            }}
          >
            {appliances.map((app: any) => {
              const sharePct = Math.min(100, Math.round((app.monthly_kwh / Math.max(1, baselineKwh)) * 100));
              return (
                <div
                  key={app.id}
                  onClick={() => router.push(`/twin?appliance=${encodeURIComponent(app.id)}`)}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: 'rgba(7, 10, 16, 0.72)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#F8FAFC' }}>{app.name}</div>
                      <div style={{ fontSize: 11, color: '#94A3B8' }}>
                        {app.room_name} • {app.rated_power_watts}W • {app.daily_hours}h/day
                      </div>
                    </div>
                    <ProvenanceBadge origin={app.data_origin} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 8, marginBottom: 6 }}>
                    <span style={{ color: '#C4A068', fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                      {app.monthly_kwh} kWh/mo (₹{app.monthly_cost_inr})
                    </span>
                    <span style={{ color: '#94A3B8' }}>{sharePct}% of total</span>
                  </div>

                  <div style={{ width: '100%', height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${sharePct}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #C4A068 0%, #2DD4BF 100%)',
                        borderRadius: 999,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ══ 5. CONNECTED LIFESPHERE PERSONAL INTELLIGENCE ═════════════════ */}
        <EmotionalWellbeingCard compact={false} />

        <section
          style={{
            background: '#F3F2ED',
            color: '#121A25',
            borderRadius: 24,
            padding: '26px 28px',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
          }}
        >
          <div style={{ marginBottom: 18 }}>
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: '0.12em',
                color: '#9A5B13',
                fontFamily: 'var(--font-mono)',
                textTransform: 'uppercase',
                marginBottom: 4,
              }}
            >
              LIFESPHERE PERSONAL CONTEXT SYNTHESIS
            </div>
            <h2
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: 24,
                fontWeight: 400,
                color: '#121A25',
                margin: 0,
              }}
            >
              Household Milestones, Travel &amp; Recurring Obligations
            </h2>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 16,
            }}
          >
            <div className="lg-card-light" style={{ padding: 22 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#0369A1', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                DOCUMENT &amp; UTILITY SPEND SYNTHESIS
              </div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, color: '#121A25', margin: '0 0 8px' }}>
                {analyticsLoading
                  ? 'Loading tracked spend…'
                  : analyticsError
                    ? 'Spend unavailable'
                    : `₹${totalLifeSpent.toLocaleString('en-IN')} Tracked Across Vault Records`}
              </h3>
              <p style={{ fontSize: 13.5, color: '#354354', lineHeight: 1.6, margin: '0 0 14px' }}>
                {analyticsError
                  ? analyticsError
                  : `${memoriesCount} memory chapters and ${docsCount} documents aggregated from verified metadata & utility bills.`}
              </p>
              <Link href="/timeline" style={{ color: '#0369A1', fontSize: 12.5, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span>Explore LifeSphere Timeline</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="lg-card-light" style={{ padding: 22 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: '#0F766E', fontFamily: 'var(--font-mono)', marginBottom: 6 }}>
                RECURRING SUBSCRIPTIONS &amp; BILLS
              </div>
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, color: '#121A25', margin: '0 0 8px' }}>
                {analyticsLoading
                  ? 'Loading subscriptions…'
                  : `${activeSubsCount} Active Plans • ₹${Math.round(normalizedMonthlySubInr).toLocaleString('en-IN')}/mo`}
              </h3>
              <p style={{ fontSize: 13.5, color: '#354354', lineHeight: 1.6, margin: '0 0 14px' }}>
                {docsCount} documents and {pendingRemCount} pending obligations tracked in your private vault.
              </p>
              <Link href="/subscriptions" style={{ color: '#0F766E', fontSize: 12.5, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span>Review Subscriptions</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
