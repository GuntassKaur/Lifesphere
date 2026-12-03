'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  PiggyBank,
  Zap,
  TrendingUp,
  Target,
  AlertCircle,
  Sliders,
  ArrowUpRight,
  CheckCircle2,
  Receipt,
  Save,
  Trash2,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { apiService } from '@/services/apiService';
import { ProvenanceBadge } from '@/components/ui/LifeGridPrimitives';

interface FixedEssentialItem {
  id: string;
  title: string;
  category: string;
  amount_inr: number;
  origin: string;
}

interface SavingsGoalItem {
  id: string;
  title: string;
  target_inr: number;
  saved_inr: number;
  monthly_allocation_inr: number;
  priority: string;
  origin?: string;
}

interface ForecastMonth {
  month: string;
  income_inr: number;
  outflow_inr: number;
  electricity_inr: number;
  safe_to_save_inr: number;
  projected_reserve_inr: number;
  origin?: string;
}

interface SafeToSaveData {
  module: string;
  has_profile?: boolean;
  data_origin: string;
  regulatory_notice: string;
  monthly_income_inr: number;
  housing_rent_inr?: number;
  groceries_estimate_inr?: number;
  base_variable_living_inr?: number;
  total_fixed_expenses_inr: number;
  variable_living_expenses_inr: number;
  total_monthly_outflow_inr: number;
  gridmind_baseline_electricity_inr: number;
  gridmind_optimised_electricity_inr: number;
  gridmind_monthly_savings_inr: number;
  emergency_buffer_months: number;
  target_emergency_buffer_inr: number;
  current_emergency_fund_inr: number;
  monthly_buffer_topup_inr: number;
  volatility_guard_inr: number;
  safe_to_save_monthly_inr: number;
  annual_projected_safe_savings_inr: number;
  fixed_essentials: FixedEssentialItem[];
  savings_goals: SavingsGoalItem[];
  cash_flow_forecast_6m: ForecastMonth[];
}

export default function SafeToSavePage() {
  const [monthlyIncome, setMonthlyIncome] = useState<number>(0);
  const [housingRent, setHousingRent] = useState<number>(0);
  const [groceriesEstimate, setGroceriesEstimate] = useState<number>(0);
  const [variableLiving, setVariableLiving] = useState<number>(0);
  const [bufferMonths, setBufferMonths] = useState<number>(3);
  const [currentEmergencyFund, setCurrentEmergencyFund] = useState<number>(0);
  const [discretionaryDelta, setDiscretionaryDelta] = useState<number>(0);
  const [applyGridmindOpt, setApplyGridmindOpt] = useState<boolean>(true);

  const [data, setData] = useState<SafeToSaveData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSavingProfile, setIsSavingProfile] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [goalTitle, setGoalTitle] = useState<string>('');
  const [goalTarget, setGoalTarget] = useState<string>('');
  const [goalSaved, setGoalSaved] = useState<string>('0');
  const [goalPriority, setGoalPriority] = useState<'HIGH' | 'MEDIUM' | 'STANDARD'>('MEDIUM');

  const hydratedRef = useRef(false);

  const fetchInitial = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res: SafeToSaveData = await apiService.getSafeToSaveIntelligence();
      setData(res);
      setMonthlyIncome(Number(res.monthly_income_inr ?? 0));
      setHousingRent(Number(res.housing_rent_inr ?? 0));
      setGroceriesEstimate(Number(res.groceries_estimate_inr ?? 0));
      setVariableLiving(Number(res.base_variable_living_inr ?? 0));
      setBufferMonths(Number(res.emergency_buffer_months ?? 3));
      setCurrentEmergencyFund(Number(res.current_emergency_fund_inr ?? 0));
      hydratedRef.current = true;
    } catch (err: any) {
      setData(null);
      setErrorMsg(
        err?.message?.includes('401')
          ? 'Please sign in to view and manage your Safe-to-Save financial profile.'
          : 'Unable to load Safe-to-Save intelligence from backend.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  // Debounced What-If simulation fetch after initial hydration
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(async () => {
      try {
        const res = await apiService.getSafeToSaveIntelligence({
          monthly_income_inr: monthlyIncome,
          emergency_buffer_months: bufferMonths,
          current_emergency_fund_inr: currentEmergencyFund,
          extra_discretionary_delta_inr: discretionaryDelta,
          apply_gridmind_optimisation: applyGridmindOpt,
        });
        setData(res);
        setErrorMsg(null);
      } catch (err: any) {
        setErrorMsg(
          err?.message?.includes('401')
            ? 'Session expired. Please sign in again.'
            : 'Unable to recalculate Safe-to-Save scenario.'
        );
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [monthlyIncome, bufferMonths, currentEmergencyFund, discretionaryDelta, applyGridmindOpt]);

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    setSaveMessage(null);
    setErrorMsg(null);
    try {
      await apiService.updateFinancialProfile({
        monthly_income_inr: monthlyIncome,
        housing_rent_inr: housingRent,
        groceries_estimate_inr: groceriesEstimate,
        variable_living_inr: variableLiving,
        emergency_buffer_months: bufferMonths,
        current_emergency_fund_inr: currentEmergencyFund,
        apply_gridmind_optimisation: applyGridmindOpt,
      });
      setDiscretionaryDelta(0);
      const fresh = await apiService.getSafeToSaveIntelligence();
      setData(fresh);
      setSaveMessage('Financial profile saved to PostgreSQL.');
    } catch {
      setErrorMsg('Failed to save financial profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCreateGoal = async () => {
    const target = Number(goalTarget);
    if (!goalTitle.trim() || !target || target <= 0) return;
    setErrorMsg(null);
    try {
      await apiService.createSavingsGoal({
        title: goalTitle.trim(),
        target_inr: target,
        saved_inr: Math.max(0, Number(goalSaved) || 0),
        priority: goalPriority,
      });
      setGoalTitle('');
      setGoalTarget('');
      setGoalSaved('0');
      const fresh = await apiService.getSafeToSaveIntelligence();
      setData(fresh);
    } catch {
      setErrorMsg('Failed to create savings goal.');
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    setErrorMsg(null);
    try {
      await apiService.deleteSavingsGoal(goalId);
      const fresh = await apiService.getSafeToSaveIntelligence();
      setData(fresh);
    } catch {
      setErrorMsg('Failed to delete savings goal.');
    }
  };

  const d = data;

  return (
    <AppShell activeTab="safe-to-save">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingBottom: 48 }}>
        {/* ══ 1. HERO HEADER (DARK WALNUT & ANTIQUE GOLD) ════════════════ */}
        <section
          className="ls-film-hero"
          style={{
            padding: 'clamp(24px, 3vw, 36px)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
            <div style={{ maxWidth: 720 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: 'rgba(196, 160, 104, 0.14)',
                    border: '1px solid rgba(196, 160, 104, 0.38)',
                    color: '#E6CB97',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                  }}
                >
                  <PiggyBank size={13} />
                  MODULE 3 • SAFE-TO-SAVE — FINANCIAL INTELLIGENCE
                </span>
                <ProvenanceBadge origin={d?.data_origin || 'CALCULATED'} />
              </div>

              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(2.05rem, 3vw, 2.75rem)',
                  fontWeight: 600,
                  color: '#FBF7ED',
                  margin: '0 0 10px',
                  lineHeight: 1.12,
                  letterSpacing: '-0.02em',
                }}
              >
                Know exactly what is safe to save every month.
              </h1>

              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 14.5, color: '#D8CBB2', margin: 0, lineHeight: 1.65 }}>
                Deterministic household cash-flow engine connected to your persisted Subscriptions, Utility Records, Documents, and GRIDMIND Twin.
              </p>
            </div>

            {/* Live Safe-to-Save Capacity Card */}
            <div
              style={{
                background: '#0C0705',
                border: '1px solid rgba(196, 160, 104, 0.36)',
                borderRadius: 12,
                padding: '18px 22px',
                minWidth: 260,
              }}
            >
              <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: '#C4A068', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                SAFE-TO-SAVE THIS MONTH
              </div>
              <div style={{ fontSize: 32, fontWeight: 700, color: '#FBF7ED', margin: '4px 0', fontFamily: 'var(--font-mono)' }}>
                {isLoading && !d ? 'Loading…' : `₹${(d?.safe_to_save_monthly_inr ?? 0).toLocaleString('en-IN')}`}
                <span style={{ fontSize: 13, fontWeight: 500, color: '#D8CBB2' }}> / mo</span>
              </div>
              <div style={{ fontSize: 12, color: '#9DBFA9', fontWeight: 600 }}>
                ₹{(d?.annual_projected_safe_savings_inr ?? 0).toLocaleString('en-IN')}/yr projected reserve growth
              </div>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              style={{
                marginTop: 16,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(244, 63, 94, 0.12)',
                border: '1px solid rgba(244, 63, 94, 0.36)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 12.5,
                color: '#FECDD3',
              }}
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={fetchInitial}
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  background: 'rgba(244, 63, 94, 0.25)',
                  border: '1px solid rgba(244, 63, 94, 0.45)',
                  color: '#FFFFFF',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            </div>
          )}

          {d && d.has_profile === false && !errorMsg && (
            <div
              style={{
                marginTop: 16,
                padding: '10px 14px',
                borderRadius: 12,
                background: 'rgba(37, 184, 223, 0.1)',
                border: '1px solid rgba(37, 184, 223, 0.32)',
                fontSize: 12.5,
                color: '#E6CB97',
              }}
            >
              No saved financial profile yet. Enter your monthly income and essential estimates on the right and click <strong>Save Financial Profile</strong>.
            </div>
          )}

          {/* Explicit Regulatory Disclaimer Banner */}
          <div
            style={{
              marginTop: 16,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(196, 160, 104, 0.1)',
              border: '1px solid rgba(196, 160, 104, 0.28)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontSize: 12,
              color: '#D8CBB2',
            }}
          >
            <AlertCircle size={15} style={{ color: '#E6CB97', flexShrink: 0 }} />
            <span>
              <strong>Advisory Governance:</strong>{' '}
              {d?.regulatory_notice ||
                'Advisory calculation only. LifeSphere does not initiate automatic bank transfers unless connected to an authorised regulated banking integration.'}
            </span>
          </div>
        </section>

        {/* ══ 2. HOUSEHOLD BUDGET & WHAT-IF FINANCIAL SIMULATOR (#budget) ═════ */}
        <section id="budget" className="lg-twin-workspace-grid">
          {/* Left: Monthly Cash-Flow & Expense Breakdown (#expenses) */}
          <div id="expenses" className="lg-card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: '#C4A068', fontWeight: 700, letterSpacing: '0.1em' }}>
                  HOUSEHOLD CASH-FLOW LEDGER
                </div>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: '#FBF7ED', margin: '2px 0 0' }}>
                  Recurring Essentials &amp; GRIDMIND Utility Sync
                </h2>
              </div>
              <Link
                href="/subscriptions"
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: '#E6CB97',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <span>Manage Subscriptions</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            {/* Summary KPI Strip */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 18 }}>
              <div style={{ padding: 14, borderRadius: 12, background: '#0C0705', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11, color: '#B5A38C' }}>Monthly Household Income</div>
                <div style={{ fontSize: 19, fontWeight: 800, color: '#FBF7ED', marginTop: 4 }}>
                  ₹{(d?.monthly_income_inr ?? monthlyIncome).toLocaleString('en-IN')}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: '#0C0705', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11, color: '#B5A38C' }}>Fixed + Variable Outflow</div>
                <div style={{ fontSize: 19, fontWeight: 800, color: '#FBF7ED', marginTop: 4 }}>
                  ₹{(d?.total_monthly_outflow_inr ?? 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div style={{ padding: 14, borderRadius: 12, background: 'rgba(23, 185, 151, 0.1)', border: '1px solid rgba(23, 185, 151, 0.3)' }}>
                <div style={{ fontSize: 11, color: '#9DBFA9' }}>GRIDMIND Bill Savings</div>
                <div style={{ fontSize: 19, fontWeight: 800, color: '#9DBFA9', marginTop: 4 }}>
                  +₹{(d?.gridmind_monthly_savings_inr ?? 0).toLocaleString('en-IN')}/mo
                </div>
              </div>
            </div>

            {/* Expense Items List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(d?.fixed_essentials || []).map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: '#0C0705',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Receipt size={15} style={{ color: '#E6CB97', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#FBF7ED' }}>{item.title}</div>
                      <div style={{ fontSize: 11, color: '#B5A38C' }}>{item.category}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <ProvenanceBadge origin={item.origin} />
                    <span style={{ fontSize: 14.5, fontWeight: 800, color: '#FBF7ED', minWidth: 74, textAlign: 'right' }}>
                      ₹{item.amount_inr.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Financial Profile & Safe-to-Save What-If Controls */}
          <div className="lg-card" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sliders size={16} style={{ color: '#E6CB97' }} />
                <h2 style={{ fontSize: 17, fontWeight: 800, color: '#FBF7ED', margin: 0 }}>
                  Financial Profile &amp; Safe-to-Save Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={isSavingProfile}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 8,
                  background: '#C4A068',
                  border: 'none',
                  color: '#18100B',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Save size={13} />
                <span>{isSavingProfile ? 'Saving…' : 'Save Financial Profile'}</span>
              </button>
            </div>
            {saveMessage && (
              <div style={{ fontSize: 12, color: '#9DBFA9', fontWeight: 600, marginBottom: 10 }}>
                {saveMessage}
              </div>
            )}
            <p style={{ fontSize: 12.5, color: '#B5A38C', margin: '0 0 16px' }}>
              Enter your persisted monthly income, housing, groceries, and emergency buffer, or test What-If changes.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                <label style={{ fontSize: 11.5, color: '#D8CBB2' }}>
                  Monthly Income (₹)
                  <input
                    type="number"
                    min={0}
                    aria-label="Monthly Income INR"
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(Math.max(0, Number(e.target.value) || 0))}
                    style={{ width: '100%', marginTop: 4, padding: '7px 10px', borderRadius: 8, background: '#0C0705', border: '1px solid rgba(255,255,255,0.16)', color: '#FBF7ED', fontSize: 13 }}
                  />
                </label>
                <label style={{ fontSize: 11.5, color: '#D8CBB2' }}>
                  Housing &amp; Rent (₹)
                  <input
                    type="number"
                    min={0}
                    aria-label="Housing Rent INR"
                    value={housingRent}
                    onChange={(e) => setHousingRent(Math.max(0, Number(e.target.value) || 0))}
                    style={{ width: '100%', marginTop: 4, padding: '7px 10px', borderRadius: 8, background: '#0C0705', border: '1px solid rgba(255,255,255,0.16)', color: '#FBF7ED', fontSize: 13 }}
                  />
                </label>
                <label style={{ fontSize: 11.5, color: '#D8CBB2' }}>
                  Groceries Estimate (₹)
                  <input
                    type="number"
                    min={0}
                    aria-label="Groceries Estimate INR"
                    value={groceriesEstimate}
                    onChange={(e) => setGroceriesEstimate(Math.max(0, Number(e.target.value) || 0))}
                    style={{ width: '100%', marginTop: 4, padding: '7px 10px', borderRadius: 8, background: '#0C0705', border: '1px solid rgba(255,255,255,0.16)', color: '#FBF7ED', fontSize: 13 }}
                  />
                </label>
                <label style={{ fontSize: 11.5, color: '#D8CBB2' }}>
                  Variable Living (₹)
                  <input
                    type="number"
                    min={0}
                    aria-label="Variable Living INR"
                    value={variableLiving}
                    onChange={(e) => setVariableLiving(Math.max(0, Number(e.target.value) || 0))}
                    style={{ width: '100%', marginTop: 4, padding: '7px 10px', borderRadius: 8, background: '#0C0705', border: '1px solid rgba(255,255,255,0.16)', color: '#FBF7ED', fontSize: 13 }}
                  />
                </label>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                  <span style={{ color: '#D8CBB2', fontWeight: 600 }}>Emergency Buffer Target (Months of Outflow)</span>
                  <span style={{ color: '#C4A068', fontWeight: 800 }}>
                    {bufferMonths} Months (₹{(d?.target_emergency_buffer_inr ?? 0).toLocaleString('en-IN')})
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={0.5}
                  value={bufferMonths}
                  onChange={(e) => setBufferMonths(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#C4A068' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                  <span style={{ color: '#D8CBB2', fontWeight: 600 }}>Current Emergency Reserve Balance</span>
                  <span style={{ color: '#9DBFA9', fontWeight: 800 }}>₹{currentEmergencyFund.toLocaleString('en-IN')}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={500000}
                  step={5000}
                  value={currentEmergencyFund}
                  onChange={(e) => setCurrentEmergencyFund(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#9DBFA9' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                  <span style={{ color: '#D8CBB2', fontWeight: 600 }}>What-If Discretionary Spending Delta</span>
                  <span style={{ color: discretionaryDelta > 0 ? '#F43F5E' : '#9DBFA9', fontWeight: 800 }}>
                    {discretionaryDelta >= 0 ? `+₹${discretionaryDelta.toLocaleString('en-IN')}` : `-₹${Math.abs(discretionaryDelta).toLocaleString('en-IN')}`} / mo
                  </span>
                </div>
                <input
                  type="range"
                  min={-10000}
                  max={25000}
                  step={1000}
                  value={discretionaryDelta}
                  onChange={(e) => setDiscretionaryDelta(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#C4A068' }}
                />
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: 12,
                  background: applyGridmindOpt ? 'rgba(23, 185, 151, 0.14)' : 'rgba(255,255,255,0.04)',
                  border: applyGridmindOpt ? '1px solid rgba(23, 185, 151, 0.4)' : '1px solid rgba(255,255,255,0.1)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Zap size={16} style={{ color: '#9DBFA9' }} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#FBF7ED' }}>
                      Sync GRIDMIND Optimised Electricity Schedule
                    </div>
                    <div style={{ fontSize: 11.5, color: '#B5A38C' }}>
                      Routes monthly electricity savings directly into your Safe-to-Save pool
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={applyGridmindOpt}
                  onChange={(e) => setApplyGridmindOpt(e.target.checked)}
                  style={{ accentColor: '#9DBFA9', width: 16, height: 16 }}
                />
              </label>

              {/* Deterministic Breakdown Box */}
              <div
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: '#0C0705',
                  border: '1px solid rgba(196, 160, 104, 0.3)',
                  fontSize: 12,
                  color: '#D8CBB2',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Emergency Buffer Monthly Top-Up:</span>
                  <strong>₹{(d?.monthly_buffer_topup_inr ?? 0).toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>6% Bill &amp; Expense Volatility Guard:</span>
                  <strong>₹{(d?.volatility_guard_inr ?? 0).toLocaleString('en-IN')}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', color: '#E6CB97', fontWeight: 800, paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <span>Net Safe-to-Save Allocation Capacity:</span>
                  <span>₹{(d?.safe_to_save_monthly_inr ?? 0).toLocaleString('en-IN')} / month</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ══ 3. SAVINGS GOALS & 6-MONTH FORECAST (WARM ARCHITECTURAL SURFACE) ══ */}
        <section
          id="goals"
          style={{
            background: '#F3F2ED',
            borderRadius: 24,
            padding: 'clamp(22px, 3vw, 32px)',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.32)',
          }}
        >
          <div className="lg-analytics-split-grid">
            {/* Savings Goals Management */}
            <div className="lg-card-light" style={{ padding: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Target size={17} color="#5B58D6" />
                <h3 style={{ fontSize: 16.5, fontWeight: 800, color: '#121A25', margin: 0 }}>
                  Household Savings Goals &amp; Allocations
                </h3>
              </div>
              <p style={{ fontSize: 12.5, color: '#354354', margin: '0 0 12px' }}>
                Safe-to-Save distributes your verified monthly surplus across your persisted household goals.
              </p>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
                <input
                  type="text"
                  aria-label="New goal title"
                  placeholder="Goal title (e.g. Solar Fund)"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  style={{ flex: '1 1 130px', padding: '7px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12 }}
                />
                <input
                  type="number"
                  aria-label="Goal target INR"
                  placeholder="Target ₹"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  style={{ width: 95, padding: '7px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12 }}
                />
                <input
                  type="number"
                  aria-label="Goal saved INR"
                  placeholder="Saved ₹"
                  value={goalSaved}
                  onChange={(e) => setGoalSaved(e.target.value)}
                  style={{ width: 85, padding: '7px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12 }}
                />
                <select
                  aria-label="Goal priority"
                  value={goalPriority}
                  onChange={(e) => setGoalPriority(e.target.value as 'HIGH' | 'MEDIUM' | 'STANDARD')}
                  style={{ padding: '7px 8px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12 }}
                >
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="STANDARD">STANDARD</option>
                </select>
                <button
                  type="button"
                  onClick={handleCreateGoal}
                  style={{ padding: '7px 12px', borderRadius: 8, background: '#121A25', color: '#FFFFFF', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  + Add Goal
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {(d?.savings_goals || []).length === 0 ? (
                  <div style={{ padding: 16, borderRadius: 12, background: '#F3F2ED', border: '1px solid rgba(18,26,37,0.1)', fontSize: 12.5, color: '#354354' }}>
                    No savings goals added yet. Create a goal above to see monthly surplus allocations.
                  </div>
                ) : (
                  (d?.savings_goals || []).map((goal) => {
                    const pct = Math.min(100, Math.round((goal.saved_inr / Math.max(1, goal.target_inr)) * 100));
                    return (
                      <div
                        key={goal.id}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          background: '#F3F2ED',
                          border: '1px solid rgba(18, 26, 37, 0.1)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                          <span style={{ fontSize: 13.5, fontWeight: 800, color: '#121A25' }}>{goal.title}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span
                              style={{
                                fontSize: 10.5,
                                fontFamily: 'var(--font-mono)',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: 'rgba(91, 88, 214, 0.12)',
                                color: '#5B58D6',
                              }}
                            >
                              +₹{goal.monthly_allocation_inr.toLocaleString('en-IN')}/mo
                            </span>
                            <button
                              type="button"
                              aria-label={`Delete goal ${goal.title}`}
                              onClick={() => handleDeleteGoal(goal.id)}
                              style={{ background: 'none', border: 'none', color: '#991B1B', cursor: 'pointer', padding: 2 }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#354354', marginBottom: 6 }}>
                          <span>Saved: ₹{goal.saved_inr.toLocaleString('en-IN')}</span>
                          <span>Target: ₹{goal.target_inr.toLocaleString('en-IN')} ({pct}%)</span>
                        </div>
                        <div style={{ height: 8, borderRadius: 999, background: 'rgba(18, 26, 37, 0.1)', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${pct}%`,
                              height: '100%',
                              borderRadius: 999,
                              background: 'linear-gradient(90deg, #5B58D6 0%, #9DBFA9 100%)',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 6-Month Cash-Flow & Reserve Forecast (#forecast) */}
            <div id="forecast" className="lg-card-light" style={{ padding: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <TrendingUp size={17} color="#0D8A70" />
                  <h3 style={{ fontSize: 16.5, fontWeight: 800, color: '#121A25', margin: 0 }}>
                    6-Month Cash-Flow &amp; Reserve Forecast
                  </h3>
                </div>
                <ProvenanceBadge origin="SIMULATED" tone="light" />
              </div>
              <p style={{ fontSize: 12.5, color: '#354354', margin: '0 0 16px' }}>
                Simulated 6-month projection consistent with your current monthly Safe-to-Save capacity.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {(d?.cash_flow_forecast_6m || []).map((row) => {
                  const safePct = row.income_inr > 0 ? Math.min(100, Math.round((row.safe_to_save_inr / row.income_inr) * 100)) : 0;
                  return (
                    <div
                      key={row.month}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: '#F3F2ED',
                        border: '1px solid rgba(18, 26, 37, 0.08)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, color: '#121A25', marginBottom: 5 }}>
                        <span>{row.month} 2026</span>
                        <span style={{ color: '#0D8A70' }}>Safe: ₹{row.safe_to_save_inr.toLocaleString('en-IN')}</span>
                        <span style={{ color: '#354354' }}>Reserve: ₹{row.projected_reserve_inr.toLocaleString('en-IN')}</span>
                      </div>
                      <div style={{ height: 6, borderRadius: 999, background: 'rgba(18, 26, 37, 0.1)', overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%',
                            width: `${safePct}%`,
                            background: '#5B58D6',
                            borderRadius: 999,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Advisory Note */}
              <div
                style={{
                  marginTop: 16,
                  padding: 14,
                  borderRadius: 12,
                  background: 'rgba(91, 88, 214, 0.08)',
                  border: '1px solid rgba(91, 88, 214, 0.24)',
                }}
              >
                <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 700, color: '#5B58D6', marginBottom: 4 }}>
                  ADVISORY RESERVE GOVERNANCE
                </div>
                <div style={{ fontSize: 12, color: '#354354', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={14} color="#0D8A70" />
                  <span>No automatic bank debit is initiated without regulated authorisation.</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
