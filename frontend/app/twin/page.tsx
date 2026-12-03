'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Cpu,
  Zap,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Activity,
  Home,
  Layers,
  Box,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  Radio,
} from 'lucide-react';
import { apiService } from '@/services/apiService';
import AppShell from '@/components/layout/AppShell';

const House3DCanvas = dynamic(() => import('@/components/twin/House3DCanvas'), {
  ssr: false,
  loading: () => (
    <div
      style={{
        height: 360,
        borderRadius: 12,
        background: '#18100B',
        border: '1px solid rgba(196, 160, 104, 0.25)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#94A3B8',
        fontSize: 12.5,
      }}
    >
      Loading 3D Interactive Household Twin…
    </div>
  ),
});

interface ApplianceItem {
  id: string;
  name: string;
  room_name: string;
  category: string;
  rated_power_watts: number;
  daily_hours: number;
  min_daily_hours: number;
  max_daily_hours: number;
  days_per_week: number;
  duty_cycle: number;
  is_essential: boolean;
  is_shiftable: boolean;
  wfh_sensitive: boolean;
  preferred_window: string;
  monthly_kwh: number;
  monthly_cost_inr: number;
  uncertainty_low_kwh: number;
  uncertainty_high_kwh: number;
  data_origin: string;
  confidence: number;
}

interface RoomItem {
  id: string;
  name: string;
  room_type: string;
  floor_plan_x: number;
  floor_plan_y: number;
  floor_plan_w: number;
  floor_plan_h: number;
  monthly_kwh: number;
  share_pct: number;
  appliance_count: number;
}

interface SlabCostItem {
  slab_label: string;
  units_in_slab_kwh: number;
  rate_inr_per_kwh: number;
  cost_inr: number;
}

interface ScenarioBreakdown {
  scenario_label: string;
  data_origin: string;
  total_monthly_kwh: number;
  uncertainty_low_kwh: number;
  uncertainty_high_kwh: number;
  energy_charge_inr: number;
  fixed_charge_inr: number;
  tax_amount_inr: number;
  total_monthly_cost_inr: number;
  budget_inr: number;
  budget_utilization_pct: number;
  within_budget: boolean;
  slab_breakdown: SlabCostItem[];
  appliance_breakdown: ApplianceItem[];
  room_breakdown: RoomItem[];
}

interface SimulationData {
  simulation_id: string;
  household_name: string;
  is_demo: boolean;
  preset_key: string;
  model_version: string;
  simulated_at: string;
  billing_days: number;
  tariff: {
    code: string;
    name: string;
    provider: string;
    region: string;
    fixed_charge_inr: number;
    tax_percent: number;
  };
  baseline: ScenarioBreakdown;
  modified: ScenarioBreakdown;
  recommended: ScenarioBreakdown;
  delta_kwh: number;
  delta_cost_inr: number;
  monthly_savings_vs_modified_inr: number;
  annual_projected_savings_inr: number;
  confidence: number;
  calibration_status: string;
  input_data_sources: string[];
  assumptions: string[];
  missing_data_hints: string[];
}

interface ScheduleOption {
  option_id: string;
  title: string;
  strategy_summary: string;
  estimated_monthly_kwh: number;
  estimated_monthly_cost_inr: number;
  monthly_savings_inr: number;
  annual_savings_inr: number;
  meets_budget: boolean;
  comfort_impact: string;
  schedule_changes: string[];
  confidence: number;
}

interface CalibrationResult {
  calibration_id: string;
  calibrated_at: string;
  bill_source_origin: string;
  reference_bill_kwh: number;
  original_estimated_kwh: number;
  calibrated_estimated_kwh: number;
  unexplained_residual_kwh: number;
  residual_error_pct: number;
  confidence_before: number;
  confidence_after: number;
  summary_explanation: string;
  adjustments: Array<{
    appliance_id: string;
    appliance_name: string;
    room_name: string;
    rated_power_watts: number;
    original_daily_hours: number;
    calibrated_daily_hours: number;
    original_monthly_kwh: number;
    calibrated_monthly_kwh: number;
    new_origin: string;
    confidence_after: number;
    adjustment_reason: string;
  }>;
}

const ORIGIN_BADGE_STYLES: Record<string, { bg: string; text: string; border: string; label: string }> = {
  MEASURED: {
    bg: 'rgba(16, 185, 129, 0.14)',
    text: '#34D399',
    border: 'rgba(16, 185, 129, 0.35)',
    label: 'A • MEASURED SENSOR',
  },
  DOCUMENT_EXTRACTED: {
    bg: 'rgba(196, 160, 104, 0.14)',
    text: '#C4A068',
    border: 'rgba(196, 160, 104, 0.35)',
    label: 'B • BILL EXTRACTED',
  },
  USER_ESTIMATE: {
    bg: 'rgba(196, 160, 104, 0.14)',
    text: '#C4A068',
    border: 'rgba(196, 160, 104, 0.35)',
    label: 'C • USER ESTIMATE',
  },
  MODEL_DERIVED: {
    bg: 'rgba(168, 85, 247, 0.14)',
    text: '#C084FC',
    border: 'rgba(168, 85, 247, 0.35)',
    label: 'D • CALIBRATED TWIN',
  },
  SIMULATED: {
    bg: 'rgba(245, 158, 11, 0.14)',
    text: '#FBBF24',
    border: 'rgba(245, 158, 11, 0.35)',
    label: 'E • SIMULATED SCENARIO',
  },
};

const PRESET_CARDS = [
  {
    key: 'normal_working',
    title: 'Normal Working Household',
    subtitle: '2 Adults • 1 WFH Day/wk • 2BHK Commuter',
    badge: 'DEMO PRESET',
  },
  {
    key: 'work_from_home',
    title: 'Work-From-Home Household',
    subtitle: '3 Occupants • 5 WFH Days/wk • Dual AC + Office Rig',
    badge: 'DEMO PRESET',
  },
  {
    key: 'high_energy',
    title: 'High-Energy Household',
    subtitle: '5 Occupants • 3BHK Multi-AC • Upper Slab Load',
    badge: 'DEMO PRESET',
  },
  {
    key: 'user_household',
    title: 'My Household Digital Twin',
    subtitle: 'Personal Calibrated Twin • Linked to LifeSphere Bills',
    badge: 'LIVE TWIN',
  },
];

export default function AdaptiveHouseholdTwinPage() {
  // Simulator Controls State
  const [presetKey, setPresetKey] = useState<string>('normal_working');
  const [tariffCode, setTariffCode] = useState<string>('bescom_domestic_2026');
  const [monthlyBudget, setMonthlyBudget] = useState<number>(2800);
  const [occupantsCount, setOccupantsCount] = useState<number>(2);
  const [wfhDays, setWfhDays] = useState<number>(1);
  const [acHoursDelta, setAcHoursDelta] = useState<number>(0.0);
  const [fanHoursDelta, setFanHoursDelta] = useState<number>(0.0);
  const [lightingHoursDelta, setLightingHoursDelta] = useState<number>(0.0);
  const [shiftOffPeak, setShiftOffPeak] = useState<boolean>(false);
  const [acEcoMode, setAcEcoMode] = useState<boolean>(false);

  // Interactive 2D/3D Floor-Plan Selection State (3D default on desktop, 2D fallback on mobile)
  const [twinRenderMode, setTwinRenderMode] = useState<'2d' | '3d'>('3d');
  const [selectedRoomName, setSelectedRoomName] = useState<string | null>(null);
  const [selectedApplianceId, setSelectedApplianceId] = useState<string | null>(null);
  const [applianceOverrides, setApplianceOverrides] = useState<Record<string, number>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const qPreset = params.get('preset');
    const qEco = params.get('eco');
    const qShift = params.get('shift');
    const qApp = params.get('appliance');
    if (qPreset && ['normal_working', 'work_from_home', 'high_energy', 'user_household'].includes(qPreset)) {
      setPresetKey(qPreset);
    }
    if (qEco === '1') setAcEcoMode(true);
    if (qShift === '1') setShiftOffPeak(true);
    if (qApp) setSelectedApplianceId(qApp);
  }, []);

  // Data Results State
  const [simulation, setSimulation] = useState<SimulationData | null>(null);
  const [optimisationOptions, setOptimisationOptions] = useState<ScheduleOption[]>([]);
  const [calibrationResult, setCalibrationResult] = useState<CalibrationResult | null>(null);
  const [referenceBillInputKwh, setReferenceBillInputKwh] = useState<string>('315');
  const [esp32Telemetry, setEsp32Telemetry] = useState<{
    device_name: string;
    connectivity_status: string;
    is_simulated_stream: boolean;
    data_origin: string;
    instantaneous_power_watts: number;
    voltage_v: number;
    current_a: number;
    today_accumulated_kwh: number;
  } | null>(null);

  // Orbit AI Explanation State
  const [orbitQuestion, setOrbitQuestion] = useState<string>(
    'What happens if I use the AC two additional hours every day, and how can I stay within my budget?'
  );
  const [orbitExplanation, setOrbitExplanation] = useState<string>('');
  const [orbitEvidence, setOrbitEvidence] = useState<string[]>([]);
  const [isExplaining, setIsExplaining] = useState<boolean>(false);
  const [isLoadingSim, setIsLoadingSim] = useState<boolean>(false);
  const [isCalibrating, setIsCalibrating] = useState<boolean>(false);
  const [simError, setSimError] = useState<string | null>(null);

  // Persisted Utility Records (Electricity, Water, Gas) & Appliance CRUD State
  const [utilityRecords, setUtilityRecords] = useState<Array<{
    id: string;
    utility_type: string;
    provider?: string | null;
    amount: number;
    units: number;
    bill_date: string;
    data_origin: string;
  }>>([]);
  const [utilityTypeInput, setUtilityTypeInput] = useState<string>('electricity');
  const [utilityProviderInput, setUtilityProviderInput] = useState<string>('');
  const [utilityAmountInput, setUtilityAmountInput] = useState<string>('');
  const [utilityUnitsInput, setUtilityUnitsInput] = useState<string>('');
  const [utilityDateInput, setUtilityDateInput] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [utilityError, setUtilityError] = useState<string | null>(null);
  const [uploadingBill, setUploadingBill] = useState<boolean>(false);
  const billFileInputRef = React.useRef<HTMLInputElement>(null);
  const [newAppName, setNewAppName] = useState<string>('');
  const [newAppRoom, setNewAppRoom] = useState<string>('Living Room');
  const [newAppWatts, setNewAppWatts] = useState<string>('120');
  const [newAppHours, setNewAppHours] = useState<string>('4');

  const loadUtilities = useCallback(async () => {
    if (typeof window !== 'undefined' && !localStorage.getItem('token')) return;
    try {
      const rows = await apiService.getUtilityRecords();
      setUtilityRecords(Array.isArray(rows) ? rows : []);
    } catch {
      // Unauthenticated or empty state
    }
  }, []);

  const runSimulationAndOptimiser = useCallback(
    async (overridePreset?: string) => {
      const activePreset = overridePreset ?? presetKey;
      setIsLoadingSim(true);
      setSimError(null);
      try {
        const [simRes, optRes] = await Promise.all([
          apiService.simulateLifeGridWhatIf({
            preset_key: activePreset,
            tariff_code: tariffCode,
            monthly_budget_inr: monthlyBudget,
            occupants_count: occupantsCount,
            work_from_home_days: wfhDays,
            ac_daily_hours_delta: acHoursDelta,
            fan_daily_hours_delta: fanHoursDelta,
            lighting_daily_hours_delta: lightingHoursDelta,
            shift_flexible_loads_to_off_peak: shiftOffPeak,
            ac_thermostat_eco_mode: acEcoMode,
            appliance_hour_overrides: applianceOverrides,
          }),
          apiService.optimizeLifeGridSchedule({
            preset_key: activePreset,
            tariff_code: tariffCode,
            target_budget_inr: monthlyBudget,
            work_from_home_days: wfhDays,
            occupants_count: occupantsCount,
          }),
        ]);
        setSimulation(simRes);
        setOptimisationOptions(optRes.options || []);
      } catch (err) {
        console.error('Simulation error:', err);
        setSimError('Unable to compute household twin simulation. Please retry.');
      } finally {
        setIsLoadingSim(false);
      }
    },
    [
      presetKey,
      tariffCode,
      monthlyBudget,
      occupantsCount,
      wfhDays,
      acHoursDelta,
      fanHoursDelta,
      lightingHoursDelta,
      shiftOffPeak,
      acEcoMode,
      applianceOverrides,
    ]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      runSimulationAndOptimiser();
    }, 150);
    return () => clearTimeout(t);
  }, [runSimulationAndOptimiser]);

  useEffect(() => {
    apiService
      .fetchLifeGridOverview(presetKey)
      .then((res) => {
        if (res?.esp32_telemetry) {
          setEsp32Telemetry(res.esp32_telemetry);
        }
      })
      .catch(() => {});
    loadUtilities();
  }, [presetKey, loadUtilities]);

  const handleSelectPreset = (key: string) => {
    setPresetKey(key);
    setSelectedRoomName(null);
    setSelectedApplianceId(null);
    setApplianceOverrides({});
    setCalibrationResult(null);
    if (key === 'normal_working') {
      setOccupantsCount(2);
      setWfhDays(1);
      setMonthlyBudget(2500);
      setTariffCode('bescom_domestic_2026');
    } else if (key === 'work_from_home') {
      setOccupantsCount(3);
      setWfhDays(5);
      setMonthlyBudget(3200);
      setTariffCode('bescom_domestic_2026');
    } else if (key === 'high_energy') {
      setOccupantsCount(5);
      setWfhDays(4);
      setMonthlyBudget(4500);
      setTariffCode('mahadiscom_urban_tod_2026');
    } else {
      setOccupantsCount(3);
      setWfhDays(2);
      setMonthlyBudget(3000);
    }
    setAcHoursDelta(0);
    setFanHoursDelta(0);
    setLightingHoursDelta(0);
    setShiftOffPeak(false);
    setAcEcoMode(false);
  };

  const handleCalibrate = async () => {
    setIsCalibrating(true);
    try {
      const kwhVal = parseFloat(referenceBillInputKwh);
      const res = await apiService.calibrateLifeGridTwin({
        preset_key: presetKey,
        reference_bill_kwh: !isNaN(kwhVal) && kwhVal > 0 ? kwhVal : undefined,
        billing_days: 30,
      });
      setCalibrationResult(res);
      await runSimulationAndOptimiser();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Calibration failed.';
      setSimError(msg);
    } finally {
      setIsCalibrating(false);
    }
  };

  const handleAskOrbitExplain = async (customQuestion?: string) => {
    if (!simulation) return;
    const q = customQuestion || orbitQuestion;
    if (customQuestion) setOrbitQuestion(customQuestion);
    setIsExplaining(true);
    try {
      const res = await apiService.explainLifeGridSimulation(
        q,
        simulation as unknown as Record<string, unknown>
      );
      setOrbitExplanation(res.explanation);
      setOrbitEvidence(res.evidence_used || []);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Orbit explanation failed.';
      setSimError(msg);
    } finally {
      setIsExplaining(false);
    }
  };

  const modifiedBreakdown = simulation?.modified;
  const baselineBreakdown = simulation?.baseline;
  const recommendedBreakdown = simulation?.recommended;

  const displayedAppliances =
    modifiedBreakdown?.appliance_breakdown.filter((a) =>
      selectedRoomName ? a.room_name === selectedRoomName : true
    ) || [];

  const comparisonChartData = [
    {
      name: 'Baseline',
      kWh: baselineBreakdown?.total_monthly_kwh || 0,
      CostINR: baselineBreakdown?.total_monthly_cost_inr || 0,
    },
    {
      name: 'Modified (What-If)',
      kWh: modifiedBreakdown?.total_monthly_kwh || 0,
      CostINR: modifiedBreakdown?.total_monthly_cost_inr || 0,
    },
    {
      name: 'LifeSphere Recommended',
      kWh: recommendedBreakdown?.total_monthly_kwh || 0,
      CostINR: recommendedBreakdown?.total_monthly_cost_inr || 0,
    },
  ];

  return (
    <AppShell activeTab="twin">
    <div
      style={{
        minHeight: '100vh',
        background: 'linear-gradient(180deg, #0B0F19 0%, #111827 100%)',
        color: '#F3F4F6',
        padding: '28px 28px 64px',
        borderRadius: 18,
        fontFamily: 'Inter, sans-serif',
      }}
    >
      {/* ══ 1. TOP HERO BANNER & PROVENANCE BAR ══════════════════════════════ */}
      <div
        className="ls-film-hero"
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: '26px 28px',
          marginBottom: 24,
        }}
      >
        <img
          src="/images/twin-architectural-preview.jpg"
          alt="Household Digital Twin Architecture"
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
            alignItems: 'flex-start',
            gap: 16,
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 300px' }}>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(196, 160, 104, 0.14)',
                  border: '1px solid rgba(196, 160, 104, 0.38)',
                  color: '#E6CB97',
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                <Cpu size={13} />
                LIFESPHERE • ADAPTIVE HOUSEHOLD DIGITAL TWIN
              </span>
              {simulation?.is_demo && (
                <span
                  style={{
                    background: 'rgba(154, 99, 36, 0.20)',
                    border: '1px solid rgba(196, 160, 104, 0.45)',
                    color: '#E6CB97',
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  SIMULATED EXHIBITION PRESET
                </span>
              )}
              <span
                style={{
                  background: 'rgba(47, 93, 70, 0.25)',
                  border: '1px solid rgba(157, 191, 169, 0.38)',
                  color: '#9DBFA9',
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 600,
                }}
              >
                Engine: {simulation?.model_version || 'lifegrid-twin-v1.0'} (Deterministic Python)
              </span>
            </div>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.9rem, 2.8vw, 2.55rem)',
                fontWeight: 600,
                color: '#FBF7ED',
                margin: '0 0 8px',
                letterSpacing: '-0.02em',
              }}
            >
              Understand Your Home Today. Simulate Your Choices Tomorrow.
            </h1>
            <p style={{ fontFamily: 'var(--font-prose)', color: '#D8CBB2', fontSize: 15, lineHeight: 1.6, margin: 0, maxWidth: 780 }}>
              Calibrates room-by-room appliance physics against historical LifeSphere electricity bills, simulates What-If lifestyle &amp; tariff choices, and computes comfort-safe optimal schedules.
            </p>
          </div>

          {/* ESP32 Sensor Sync Pill */}
          {esp32Telemetry && (
            <div
              style={{
                background: 'rgba(17, 24, 39, 0.85)',
                border: '1px solid rgba(196, 160, 104, 0.3)',
                borderRadius: 12,
                padding: '12px 16px',
                minWidth: 250,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#C4A068', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Radio size={13} />
                  ESP32 ENERGY NODE
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: 6,
                    background: esp32Telemetry.is_simulated_stream ? 'rgba(245,158,11,0.18)' : 'rgba(16,185,129,0.18)',
                    color: esp32Telemetry.is_simulated_stream ? '#FBBF24' : '#34D399',
                  }}
                >
                  {esp32Telemetry.data_origin}
                </span>
              </div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#F9FAFB' }}>
                {esp32Telemetry.instantaneous_power_watts} W{' '}
                <span style={{ fontSize: 12, fontWeight: 500, color: '#9CA3AF' }}>
                  ({esp32Telemetry.voltage_v}V • {esp32Telemetry.current_a}A)
                </span>
              </div>
              <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>
                {esp32Telemetry.is_simulated_stream
                  ? 'Demo telemetry stream (Hardware optional)'
                  : 'Live CT Clamp Sensor reading'}
              </div>
            </div>
          )}
        </div>

        {/* 5-Tier Epistemic Provenance Legend */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            marginTop: 16,
            paddingTop: 14,
            borderTop: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <span style={{ fontSize: 11, fontWeight: 600, color: '#9CA3AF', marginRight: 4 }}>
            DATA PROVENANCE TAXONOMY:
          </span>
          {Object.entries(ORIGIN_BADGE_STYLES).map(([key, st]) => (
            <span
              key={key}
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                padding: '3px 9px',
                borderRadius: 6,
                background: st.bg,
                color: st.text,
                border: `1px solid ${st.border}`,
              }}
            >
              {st.label}
            </span>
          ))}
        </div>
      </div>

      {/* ══ 2. EXHIBITION SCENARIO PRESET SELECTOR ═══════════════════════════ */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
          gap: 14,
          marginBottom: 24,
        }}
      >
        {PRESET_CARDS.map((card) => {
          const active = presetKey === card.key;
          return (
            <button
              key={card.key}
              onClick={() => handleSelectPreset(card.key)}
              style={{
                textAlign: 'left',
                padding: '16px 18px',
                borderRadius: 14,
                background: active
                  ? 'linear-gradient(135deg, rgba(79,70,229,0.28) 0%, rgba(30,41,59,0.95) 100%)'
                  : 'rgba(17,24,39,0.75)',
                border: active
                  ? '1.5px solid #C4A068'
                  : '1px solid rgba(255,255,255,0.08)',
                cursor: 'pointer',
                color: '#F9FAFB',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: card.key === 'user_household' ? 'rgba(196, 160, 104,0.18)' : 'rgba(245,158,11,0.16)',
                    color: card.key === 'user_household' ? '#C4A068' : '#FBBF24',
                  }}
                >
                  {card.badge}
                </span>
                {active && <CheckCircle2 size={15} color="#C4A068" />}
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 700, marginBottom: 4 }}>{card.title}</div>
              <div style={{ fontSize: 12, color: '#9CA3AF' }}>{card.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* ══ 3. KPI SUMMARY STRIP (BASELINE vs MODIFIED vs RECOMMENDED) ═══════ */}
      {simulation && baselineBreakdown && modifiedBreakdown && recommendedBreakdown && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 16,
            marginBottom: 24,
          }}
        >
          {/* Baseline Card */}
          <div
            style={{
              background: 'rgba(17,24,39,0.85)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 16,
              padding: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#9CA3AF', letterSpacing: '0.06em' }}>
                1. BASELINE SCENARIO
              </span>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 6,
                  background: ORIGIN_BADGE_STYLES[baselineBreakdown.data_origin]?.bg || 'rgba(196, 160, 104,0.15)',
                  color: ORIGIN_BADGE_STYLES[baselineBreakdown.data_origin]?.text || '#C4A068',
                }}
              >
                {baselineBreakdown.data_origin}
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#FFFFFF' }}>
              ₹{baselineBreakdown.total_monthly_cost_inr.toLocaleString('en-IN')}
              <span style={{ fontSize: 13, fontWeight: 500, color: '#9CA3AF' }}> / month</span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#CBD5E1', marginTop: 4 }}>
              {baselineBreakdown.total_monthly_kwh} kWh{' '}
              <span style={{ fontSize: 11.5, color: '#9CA3AF', fontWeight: 400 }}>
                (Range: {baselineBreakdown.uncertainty_low_kwh}–{baselineBreakdown.uncertainty_high_kwh} kWh)
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 8 }}>
              Budget Utilization: <strong style={{ color: '#E2E8F0' }}>{baselineBreakdown.budget_utilization_pct}%</strong> of ₹{baselineBreakdown.budget_inr}
            </div>
          </div>

          {/* Modified What-If Card */}
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(30,41,59,0.95) 0%, rgba(17,24,39,0.95) 100%)',
              border: '1.5px solid rgba(196, 160, 104,0.55)',
              borderRadius: 16,
              padding: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#E6CB97', letterSpacing: '0.06em' }}>
                2. MODIFIED WHAT-IF SCENARIO
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: simulation.delta_cost_inr > 0 ? 'rgba(239,68,68,0.18)' : 'rgba(16,185,129,0.18)',
                  color: simulation.delta_cost_inr > 0 ? '#F87171' : '#34D399',
                }}
              >
                {simulation.delta_cost_inr > 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                {simulation.delta_cost_inr >= 0 ? `+₹${simulation.delta_cost_inr}` : `-₹${Math.abs(simulation.delta_cost_inr)}`}
                {' '}({simulation.delta_kwh >= 0 ? `+${simulation.delta_kwh}` : simulation.delta_kwh} kWh)
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#FFFFFF' }}>
              ₹{modifiedBreakdown.total_monthly_cost_inr.toLocaleString('en-IN')}
              <span style={{ fontSize: 13, fontWeight: 500, color: '#9CA3AF' }}> / month</span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#CBD5E1', marginTop: 4 }}>
              {modifiedBreakdown.total_monthly_kwh} kWh{' '}
              <span style={{ fontSize: 11.5, color: '#9CA3AF', fontWeight: 400 }}>
                (Range: {modifiedBreakdown.uncertainty_low_kwh}–{modifiedBreakdown.uncertainty_high_kwh} kWh)
              </span>
            </div>
            <div style={{ fontSize: 12, color: modifiedBreakdown.within_budget ? '#34D399' : '#F87171', marginTop: 8, fontWeight: 600 }}>
              {modifiedBreakdown.within_budget
                ? `Within ₹${modifiedBreakdown.budget_inr} budget (${modifiedBreakdown.budget_utilization_pct}%)`
                : `Exceeds ₹${modifiedBreakdown.budget_inr} budget (${modifiedBreakdown.budget_utilization_pct}%)`}
            </div>
          </div>

          {/* Recommended Scenario Card */}
          <div
            style={{
              background: 'linear-gradient(135deg, rgba(6,78,59,0.35) 0%, rgba(17,24,39,0.95) 100%)',
              border: '1.5px solid rgba(16,185,129,0.5)',
              borderRadius: 16,
              padding: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#34D399', letterSpacing: '0.06em' }}>
                3. LIFESPHERE RECOMMENDED
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 6,
                  background: 'rgba(16,185,129,0.2)',
                  color: '#34D399',
                }}
              >
                Save ₹{simulation.monthly_savings_vs_modified_inr}/mo
              </span>
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#FFFFFF' }}>
              ₹{recommendedBreakdown.total_monthly_cost_inr.toLocaleString('en-IN')}
              <span style={{ fontSize: 13, fontWeight: 500, color: '#9CA3AF' }}> / month</span>
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#CBD5E1', marginTop: 4 }}>
              {recommendedBreakdown.total_monthly_kwh} kWh{' '}
              <span style={{ fontSize: 11.5, color: '#34D399', fontWeight: 600 }}>
                (₹{simulation.annual_projected_savings_inr.toLocaleString('en-IN')}/yr savings)
              </span>
            </div>
            <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 8 }}>
              Confidence: <strong style={{ color: '#34D399' }}>{Math.round(simulation.confidence * 100)}%</strong> • Comfort-Safe
            </div>
          </div>
        </div>
      )}

      {/* ══ 4. MAIN WORKSPACE: 2D INTERACTIVE FLOOR-PLAN + WHAT-IF CONTROLS ══ */}
      <div
        className="lg-twin-workspace-grid"
        style={{
          marginBottom: 24,
        }}
      >
        {/* LEFT COLUMN: 2D Clickable Household Floor-Plan & Appliance Inspector */}
        <div
          style={{
            background: 'rgba(17,24,39,0.85)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 16,
            padding: 22,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Home size={16} color="#C4A068" />
                Interactive Household Digital Twin ({twinRenderMode.toUpperCase()})
              </h2>
              <p style={{ fontSize: 12, color: '#9CA3AF', margin: '3px 0 0' }}>
                Click any room or node to filter appliances and inspect operating assumptions & provenance.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  display: 'inline-flex',
                  background: '#070A10',
                  border: '1px solid rgba(255,255,255,0.12)',
                  borderRadius: 8,
                  padding: 2,
                }}
              >
                <button
                  onClick={() => setTwinRenderMode('2d')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 10px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'pointer',
                    background: twinRenderMode === '2d' ? 'rgba(196, 160, 104, 0.2)' : 'transparent',
                    color: twinRenderMode === '2d' ? '#C4A068' : '#94A3B8',
                  }}
                >
                  <Layers size={12} /> 2D Blueprint
                </button>
                <button
                  onClick={() => setTwinRenderMode('3d')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '5px 10px',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'pointer',
                    background: twinRenderMode === '3d' ? 'rgba(45, 212, 191, 0.2)' : 'transparent',
                    color: twinRenderMode === '3d' ? '#2DD4BF' : '#94A3B8',
                  }}
                >
                  <Box size={12} /> 3D Home
                </button>
              </div>
              {selectedRoomName && (
                <button
                  onClick={() => setSelectedRoomName(null)}
                  style={{
                    background: 'rgba(196, 160, 104,0.18)',
                    border: '1px solid rgba(196, 160, 104,0.4)',
                    color: '#C4A068',
                    borderRadius: 8,
                    padding: '5px 10px',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Show All Rooms
                </button>
              )}
            </div>
          </div>

          {/* 2D SVG Architectural Blueprint OR 3D Three.js Home Twin */}
          {twinRenderMode === '3d' ? (
            <div style={{ marginBottom: 16 }}>
              <House3DCanvas
                rooms={modifiedBreakdown?.room_breakdown ?? []}
                appliances={modifiedBreakdown?.appliance_breakdown ?? []}
                selectedRoomName={selectedRoomName}
                selectedApplianceId={selectedApplianceId}
                onSelectRoom={setSelectedRoomName}
                onSelectAppliance={setSelectedApplianceId}
                height={340}
              />
            </div>
          ) : (
            <div
              style={{
                background: '#18100B',
                border: '1px solid rgba(196, 160, 104,0.25)',
                borderRadius: 12,
                padding: 12,
                marginBottom: 16,
              }}
            >
              <svg viewBox="0 0 740 350" style={{ width: '100%', height: 'auto', display: 'block' }}>
                <path
                  d="M 370 175 L 190 95 M 370 175 L 550 95 M 370 175 L 190 260 M 370 175 L 550 260"
                  stroke="#2DD4BF"
                  strokeWidth="1.6"
                  strokeDasharray="6 6"
                  style={{ animation: 'energyFlow 4s linear infinite' }}
                  opacity={0.5}
                />
                {modifiedBreakdown?.room_breakdown.map((rm) => {
                  const isSelected = selectedRoomName === rm.name;
                  const intensity = Math.min(0.45, Math.max(0.1, rm.share_pct / 75));
                  return (
                    <g
                      key={rm.id}
                      onClick={() =>
                        setSelectedRoomName(isSelected ? null : rm.name)
                      }
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={rm.floor_plan_x}
                        y={rm.floor_plan_y}
                        width={rm.floor_plan_w}
                        height={rm.floor_plan_h}
                        rx={10}
                        fill={
                          isSelected
                            ? 'rgba(45, 212, 191, 0.32)'
                            : `rgba(196, 160, 104, ${intensity})`
                        }
                        stroke={isSelected ? '#2DD4BF' : '#C4A068'}
                        strokeWidth={isSelected ? 2.5 : 1.2}
                      />
                      <text
                        x={rm.floor_plan_x + 14}
                        y={rm.floor_plan_y + 28}
                        fill="#FFFFFF"
                        fontSize="13"
                        fontWeight="700"
                      >
                        {rm.name}
                      </text>
                      <text
                        x={rm.floor_plan_x + 14}
                        y={rm.floor_plan_y + 50}
                        fill={isSelected ? '#2DD4BF' : '#C4A068'}
                        fontSize="12"
                        fontWeight="600"
                      >
                        {rm.monthly_kwh} kWh/mo ({rm.share_pct}%)
                      </text>
                      <text
                        x={rm.floor_plan_x + 14}
                        y={rm.floor_plan_y + 72}
                        fill="#9CA3AF"
                        fontSize="11"
                      >
                        {rm.appliance_count} active appliance(s)
                      </text>
                    </g>
                  );
                })}
                <circle cx={370} cy={175} r={10} fill="#070A10" stroke="#2DD4BF" strokeWidth={2.2} />
              </svg>
            </div>
          )}

          {/* Selectable Appliance List with Provenance & Individual Override Slider */}
          <div style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', marginBottom: 10 }}>
            {selectedRoomName ? `APPLIANCES IN ${selectedRoomName.toUpperCase()}` : 'ALL HOUSEHOLD APPLIANCES'} ({displayedAppliances.length})
          </div>
          {presetKey === 'user_household' && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              <input
                type="text"
                value={newAppName}
                onChange={(e) => setNewAppName(e.target.value)}
                placeholder="Add appliance (e.g. Air Purifier)"
                aria-label="New appliance name"
                style={{ flex: '1 1 140px', padding: '6px 10px', borderRadius: 8, background: '#0B1220', border: '1px solid rgba(255,255,255,0.16)', color: '#F9FAFB', fontSize: 12 }}
              />
              <input
                type="text"
                value={newAppRoom}
                onChange={(e) => setNewAppRoom(e.target.value)}
                placeholder="Room"
                aria-label="New appliance room"
                style={{ width: 110, padding: '6px 10px', borderRadius: 8, background: '#0B1220', border: '1px solid rgba(255,255,255,0.16)', color: '#F9FAFB', fontSize: 12 }}
              />
              <input
                type="number"
                value={newAppWatts}
                onChange={(e) => setNewAppWatts(e.target.value)}
                placeholder="Watts"
                aria-label="New appliance watts"
                style={{ width: 70, padding: '6px 8px', borderRadius: 8, background: '#0B1220', border: '1px solid rgba(255,255,255,0.16)', color: '#F9FAFB', fontSize: 12 }}
              />
              <input
                type="number"
                value={newAppHours}
                onChange={(e) => setNewAppHours(e.target.value)}
                placeholder="Hrs/d"
                aria-label="New appliance daily hours"
                style={{ width: 64, padding: '6px 8px', borderRadius: 8, background: '#0B1220', border: '1px solid rgba(255,255,255,0.16)', color: '#F9FAFB', fontSize: 12 }}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newAppName.trim()) return;
                  try {
                    await apiService.createLifeGridAppliance({
                      name: newAppName.trim(),
                      room_name: newAppRoom.trim() || 'Living Room',
                      category: 'general',
                      rated_power_watts: Number(newAppWatts) || 100,
                      daily_hours: Number(newAppHours) || 2,
                    });
                    setNewAppName('');
                    runSimulationAndOptimiser('user_household');
                  } catch (e) {
                    console.error(e);
                  }
                }}
                style={{ padding: '6px 12px', borderRadius: 8, background: '#C4A068', color: '#18100B', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                + Add
              </button>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 370, overflowY: 'auto', paddingRight: 4 }}>
            {displayedAppliances.map((app) => {
              const badge = ORIGIN_BADGE_STYLES[app.data_origin] || ORIGIN_BADGE_STYLES.USER_ESTIMATE;
              const isSelected = selectedApplianceId === app.id;
              return (
                <div
                  key={app.id}
                  onClick={() => setSelectedApplianceId(isSelected ? null : app.id)}
                  style={{
                    background: isSelected ? 'rgba(79,70,229,0.18)' : 'rgba(30,41,59,0.65)',
                    border: isSelected ? '1px solid #C4A068' : '1px solid rgba(255,255,255,0.07)',
                    borderRadius: 10,
                    padding: '12px 14px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#F9FAFB' }}>{app.name}</div>
                      <div style={{ fontSize: 11.5, color: '#9CA3AF', marginTop: 2 }}>
                        {app.room_name} • {app.rated_power_watts}W • {app.daily_hours}h/day • Duty {Math.round(app.duty_cycle * 100)}% • Window {app.preferred_window}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#C4A068' }}>
                        {app.monthly_kwh} kWh (₹{app.monthly_cost_inr})
                      </div>
                      <span
                        style={{
                          display: 'inline-block',
                          marginTop: 3,
                          fontSize: 9.5,
                          fontWeight: 700,
                          padding: '2px 6px',
                          borderRadius: 5,
                          background: badge.bg,
                          color: badge.text,
                        }}
                      >
                        {app.data_origin} • Conf {Math.round(app.confidence * 100)}%
                      </span>
                    </div>
                  </div>

                  {/* Direct per-appliance daily hours override when clicked */}
                  {isSelected && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        marginTop: 10,
                        paddingTop: 10,
                        borderTop: '1px solid rgba(255,255,255,0.1)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
                        <span style={{ color: '#E6CB97', fontWeight: 600 }}>
                          Override Daily Operating Hours ({app.name}):
                        </span>
                        <span style={{ fontWeight: 700 }}>{app.daily_hours} hrs/day</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={0.5}
                        value={applianceOverrides[app.id] ?? app.daily_hours}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setApplianceOverrides((prev) => ({ ...prev, [app.id]: val }));
                        }}
                        style={{ width: '100%', accentColor: '#C4A068' }}
                      />
                      {presetKey === 'user_household' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiService.deleteLifeGridAppliance(app.id);
                              setSelectedApplianceId(null);
                              runSimulationAndOptimiser('user_household');
                            } catch (e) {
                              console.error(e);
                            }
                          }}
                          style={{ marginTop: 8, padding: '4px 10px', borderRadius: 6, background: 'rgba(239,68,68,0.2)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.4)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                        >
                          Delete Appliance
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive What-If Simulator Controls */}
        <div
          style={{
            background: 'rgba(17,24,39,0.85)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 16,
            padding: 22,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Sliders size={16} color="#C4A068" />
                What-If Living Simulator Controls
              </h2>
              <p style={{ fontSize: 12, color: '#9CA3AF', margin: '3px 0 0' }}>
                Adjust appliance hours, WFH routine, tariff slabs, and budget to simulate real-time impact.
              </p>
            </div>
            <button
              onClick={() => handleSelectPreset(presetKey)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.15)',
                color: '#E5E7EB',
                borderRadius: 8,
                padding: '6px 12px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={13} />
              Reset Sliders
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Tariff Selector */}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#CBD5E1', marginBottom: 6 }}>
                Configurable Multi-Slab Electricity Tariff
              </label>
              <select
                value={tariffCode}
                onChange={(e) => setTariffCode(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: '#0B0F19',
                  border: '1px solid rgba(255,255,255,0.18)',
                  color: '#F9FAFB',
                  fontSize: 13,
                }}
              >
                <option value="bescom_domestic_2026">
                  BESCOM Domestic Progressive (LT-2a • ₹4.75 → ₹8.90/kWh + ₹145 Fixed)
                </option>
                <option value="mahadiscom_urban_tod_2026">
                  MSEDCL / Adani Urban Multi-Slab + ToD (₹4.45 → ₹11.80/kWh + ₹135 Fixed)
                </option>
                <option value="tata_power_metro_2026">
                  Tata Power / BSES Metro Domestic (₹3.50 → ₹8.50/kWh + ₹125 Fixed)
                </option>
              </select>
            </div>

            {/* AC Daily Hours Delta */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span style={{ color: '#CBD5E1', fontWeight: 600 }}>AC Daily Operating Hours Change</span>
                <span style={{ fontWeight: 700, color: acHoursDelta > 0 ? '#F87171' : acHoursDelta < 0 ? '#34D399' : '#E6CB97' }}>
                  {acHoursDelta >= 0 ? `+${acHoursDelta}` : acHoursDelta} hrs/day
                </span>
              </div>
              <input
                type="range"
                min={-4}
                max={6}
                step={0.5}
                value={acHoursDelta}
                onChange={(e) => setAcHoursDelta(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: '#C4A068' }}
              />
            </div>

            {/* Fan Operating Hours Delta */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span style={{ color: '#CBD5E1', fontWeight: 600 }}>Ceiling Fan Operating Hours Change</span>
                <span style={{ fontWeight: 700, color: '#E6CB97' }}>
                  {fanHoursDelta >= 0 ? `+${fanHoursDelta}` : fanHoursDelta} hrs/day
                </span>
              </div>
              <input
                type="range"
                min={-4}
                max={6}
                step={0.5}
                value={fanHoursDelta}
                onChange={(e) => setFanHoursDelta(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: '#C4A068' }}
              />
            </div>

            {/* Lighting Hours Delta */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span style={{ color: '#CBD5E1', fontWeight: 600 }}>Lighting Operating Hours Change</span>
                <span style={{ fontWeight: 700, color: '#E6CB97' }}>
                  {lightingHoursDelta >= 0 ? `+${lightingHoursDelta}` : lightingHoursDelta} hrs/day
                </span>
              </div>
              <input
                type="range"
                min={-3}
                max={4}
                step={0.5}
                value={lightingHoursDelta}
                onChange={(e) => setLightingHoursDelta(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: '#C4A068' }}
              />
            </div>

            {/* Work-From-Home Days & Occupancy */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                  <span style={{ color: '#CBD5E1', fontWeight: 600 }}>Work-From-Home Days</span>
                  <span style={{ fontWeight: 700, color: '#C4A068' }}>{wfhDays} d/wk</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={7}
                  step={1}
                  value={wfhDays}
                  onChange={(e) => setWfhDays(parseInt(e.target.value, 10))}
                  style={{ width: '100%', accentColor: '#C4A068' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                  <span style={{ color: '#CBD5E1', fontWeight: 600 }}>Household Occupants</span>
                  <span style={{ fontWeight: 700, color: '#C4A068' }}>{occupantsCount} person(s)</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={occupantsCount}
                  onChange={(e) => setOccupantsCount(parseInt(e.target.value, 10))}
                  style={{ width: '100%', accentColor: '#C4A068' }}
                />
              </div>
            </div>

            {/* Monthly Energy Budget Slider */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                <span style={{ color: '#CBD5E1', fontWeight: 600 }}>Monthly Electricity Budget Target</span>
                <span style={{ fontWeight: 700, color: '#34D399' }}>₹{monthlyBudget.toLocaleString('en-IN')}/mo</span>
              </div>
              <input
                type="range"
                min={1500}
                max={8000}
                step={100}
                value={monthlyBudget}
                onChange={(e) => setMonthlyBudget(parseInt(e.target.value, 10))}
                style={{ width: '100%', accentColor: '#10B981' }}
              />
            </div>

            {/* Smart Schedule Toggles */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: shiftOffPeak ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.04)',
                  border: shiftOffPeak ? '1px solid #10B981' : '1px solid rgba(255,255,255,0.1)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={shiftOffPeak}
                  onChange={(e) => setShiftOffPeak(e.target.checked)}
                />
                Shift Laundry/Geyser to Off-Peak
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: acEcoMode ? 'rgba(16,185,129,0.16)' : 'rgba(255,255,255,0.04)',
                  border: acEcoMode ? '1px solid #10B981' : '1px solid rgba(255,255,255,0.1)',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={acEcoMode}
                  onChange={(e) => setAcEcoMode(e.target.checked)}
                />
                25°C Inverter Eco Mode (-12% Duty)
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* ══ 5. SCENARIO COMPARISON CHART & PROGRESSIVE SLAB BREAKDOWN ════════ */}
      {simulation && modifiedBreakdown && (
        <div
          className="lg-analytics-split-grid"
          style={{
            marginBottom: 24,
          }}
        >
          {/* Native Interactive Scenario Bar Comparison */}
          <div
            style={{
              background: 'rgba(17,24,39,0.85)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 16,
              padding: 22,
            }}
          >
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 14px' }}>
              Scenario Comparison: Consumption (kWh) & Cost (₹ INR)
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {comparisonChartData.map((row) => {
                const maxCost = Math.max(
                  ...comparisonChartData.map((d) => d.CostINR),
                  1000
                );
                const maxKwh = Math.max(
                  ...comparisonChartData.map((d) => d.kWh),
                  200
                );
                const costPct = Math.min(100, Math.round((row.CostINR / maxCost) * 100));
                const kwhPct = Math.min(100, Math.round((row.kWh / maxKwh) * 100));
                return (
                  <div
                    key={row.name}
                    style={{
                      background: 'rgba(30,41,59,0.55)',
                      border: '1px solid rgba(255,255,255,0.07)',
                      borderRadius: 10,
                      padding: '12px 14px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 12.5,
                        fontWeight: 700,
                        marginBottom: 8,
                      }}
                    >
                      <span style={{ color: '#F9FAFB' }}>{row.name}</span>
                      <span style={{ color: '#E6CB97' }}>
                        ₹{row.CostINR.toLocaleString('en-IN')} • {row.kWh} kWh
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 42, fontSize: 10.5, color: '#C4A068', fontWeight: 600 }}>
                          kWh
                        </span>
                        <div
                          style={{
                            flex: 1,
                            height: 8,
                            borderRadius: 999,
                            background: 'rgba(255,255,255,0.08)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${kwhPct}%`,
                              height: '100%',
                              background: '#C4A068',
                              borderRadius: 999,
                              transition: 'width 0.25s ease',
                            }}
                          />
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 42, fontSize: 10.5, color: '#C4A068', fontWeight: 600 }}>
                          ₹ Bill
                        </span>
                        <div
                          style={{
                            flex: 1,
                            height: 8,
                            borderRadius: 999,
                            background: 'rgba(255,255,255,0.08)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${costPct}%`,
                              height: '100%',
                              background: '#C4A068',
                              borderRadius: 999,
                              transition: 'width 0.25s ease',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Progressive Slab Cost Breakdown & Assumptions */}
          <div
            style={{
              background: 'rgba(17,24,39,0.85)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 16,
              padding: 22,
            }}
          >
            <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>
              Slab-by-Slab Tariff Breakdown ({simulation.tariff.name})
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {modifiedBreakdown.slab_breakdown.map((slab, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'rgba(30,41,59,0.65)',
                    fontSize: 12.5,
                  }}
                >
                  <span style={{ color: '#CBD5E1' }}>
                    {slab.slab_label} (@ ₹{slab.rate_inr_per_kwh}/kWh)
                  </span>
                  <span style={{ fontWeight: 700, color: '#F9FAFB' }}>
                    {slab.units_in_slab_kwh} kWh → ₹{slab.cost_inr}
                  </span>
                </div>
              ))}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '8px 12px',
                  borderRadius: 8,
                  background: 'rgba(196, 160, 104,0.14)',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                <span>Fixed Grid Charge + {simulation.tariff.tax_percent}% Electricity Duty</span>
                <span>
                  ₹{modifiedBreakdown.fixed_charge_inr} + ₹{modifiedBreakdown.tax_amount_inr}
                </span>
              </div>
            </div>

            <div style={{ fontSize: 12, fontWeight: 700, color: '#9CA3AF', marginBottom: 6 }}>
              ACTIVE SIMULATION ASSUMPTIONS & PROVENANCE:
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: '#9CA3AF', lineHeight: 1.55 }}>
              {simulation.assumptions.map((asmp, idx) => (
                <li key={idx}>{asmp}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ══ 6. DIGITAL TWIN CALIBRATION ENGINE & CONSTRAINT OPTIMISER (WARM ARCHITECTURAL SURFACE) ════════ */}
      <div
        style={{
          background: '#F3F2ED',
          color: '#121A25',
          borderRadius: 24,
          padding: '28px 28px',
          border: '1px solid rgba(18, 26, 37, 0.1)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.35)',
          marginBottom: 24,
        }}
      >
        <div style={{ marginBottom: 18 }}>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              fontWeight: 700,
              color: '#0D8A70',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              marginBottom: 4,
            }}
          >
            GROUND-TRUTH CALIBRATION & SCHEDULE OPTIMISATION
          </div>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.3rem, 2vw, 1.65rem)',
              fontWeight: 800,
              color: '#121A25',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            Calibrate Against Your Actual Bill & Optimise Comfort-Safe Schedules
          </h2>
        </div>

        <div className="lg-analytics-split-grid">
          {/* Digital Twin Calibration against Actual Bill */}
          <div className="lg-card-light" style={{ padding: 22 }}>
            <h3 style={{ fontSize: 15.5, fontWeight: 800, color: '#121A25', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} color="#5B58D6" />
              Digital Twin Calibration Engine (Bill Ground-Truth Match)
            </h3>
            <p style={{ fontSize: 12.5, color: '#354354', margin: '0 0 14px', lineHeight: 1.55 }}>
              Compares estimated appliance baseline against actual billed units (kWh) and adjusts uncertain operating durations within physical bounds without altering known rated wattages.
            </p>

            <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
              <input
                type="number"
                value={referenceBillInputKwh}
                onChange={(e) => setReferenceBillInputKwh(e.target.value)}
                placeholder="Actual Billed Units (kWh)"
                style={{
                  flex: '1 1 160px',
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: '#FFFFFF',
                  border: '1px solid rgba(18, 26, 37, 0.2)',
                  color: '#121A25',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              />
              <button
                onClick={handleCalibrate}
                disabled={isCalibrating}
                style={{
                  background: '#121A25',
                  color: '#FBF7ED',
                  border: 'none',
                  borderRadius: 10,
                  padding: '9px 16px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {isCalibrating ? 'Calibrating...' : 'Calibrate Twin (kWh)'}
              </button>
            </div>

            {calibrationResult && (
              <div
                style={{
                  background: '#E8EBEE',
                  border: '1px solid rgba(91, 88, 214, 0.28)',
                  borderRadius: 12,
                  padding: 14,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#121A25', marginBottom: 6 }}>
                  {calibrationResult.summary_explanation}
                </div>
                <div style={{ fontSize: 11.5, color: '#354354', marginBottom: 8 }}>
                  Confidence Improved: <strong>{Math.round(calibrationResult.confidence_before * 100)}% → {Math.round(calibrationResult.confidence_after * 100)}%</strong> • Residual Error: <strong>{calibrationResult.residual_error_pct}%</strong>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
                  {calibrationResult.adjustments.map((adj) => (
                    <div
                      key={adj.appliance_id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                        padding: '6px 10px',
                        background: '#FFFFFF',
                        border: '1px solid rgba(18, 26, 37, 0.08)',
                        borderRadius: 8,
                        color: '#121A25',
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>{adj.appliance_name} ({adj.rated_power_watts}W fixed)</span>
                      <span style={{ color: '#5B58D6', fontWeight: 700 }}>
                        {adj.original_daily_hours}h → {adj.calibrated_daily_hours}h/day ({adj.calibrated_monthly_kwh} kWh)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Constraint-Based Scheduling Optimiser */}
          <div className="lg-card-light" style={{ padding: 22 }}>
            <h3 style={{ fontSize: 15.5, fontWeight: 800, color: '#121A25', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Layers size={16} color="#0D8A70" />
              Constraint-Based Appliance Scheduling Optimiser
            </h3>
            <p style={{ fontSize: 12.5, color: '#354354', margin: '0 0 12px', lineHeight: 1.55 }}>
              Deterministic schedules minimising monthly bill while strictly preserving essential comfort & safety constraints.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {optimisationOptions.map((opt) => (
                <div
                  key={opt.option_id}
                  style={{
                    background: '#F3F2ED',
                    border: opt.meets_budget
                      ? '1px solid rgba(13, 138, 112, 0.45)'
                      : '1px solid rgba(18, 26, 37, 0.12)',
                    borderRadius: 12,
                    padding: 12,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: '#121A25' }}>{opt.title}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#0D8A70' }}>
                      ₹{opt.estimated_monthly_cost_inr} ({opt.estimated_monthly_kwh} kWh) • Save ₹{opt.monthly_savings_inr}/mo
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#354354', marginBottom: 6, lineHeight: 1.45 }}>{opt.strategy_summary}</div>
                  <div style={{ fontSize: 11, color: '#5B58D6', fontWeight: 700 }}>
                    Comfort: {opt.comfort_impact}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ══ UTILITY RECORDS (ELECTRICITY, WATER & GAS) ═════════════════════ */}
      <div className="lg-card-light" style={{ padding: 22, marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h3 style={{ fontSize: 15.5, fontWeight: 800, color: '#121A25', margin: '0 0 4px' }}>
              Utility Records — Electricity, Water &amp; Gas
            </h3>
            <p style={{ fontSize: 12.5, color: '#354354', margin: 0 }}>
              Persisted household utility readings &amp; Gemini-extracted bills ({utilityRecords.length} record{utilityRecords.length === 1 ? '' : 's'}).
            </p>
          </div>
          {(utilityError || simError) && (
            <span style={{ fontSize: 12, fontWeight: 700, color: '#B91C1C' }}>{utilityError || simError}</span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <select
            aria-label="Utility type"
            value={utilityTypeInput}
            onChange={(e) => setUtilityTypeInput(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12.5, fontWeight: 600 }}
          >
            <option value="electricity">Electricity</option>
            <option value="water">Water</option>
            <option value="gas">Gas</option>
          </select>
          <input
            type="text"
            aria-label="Utility provider"
            value={utilityProviderInput}
            onChange={(e) => setUtilityProviderInput(e.target.value)}
            placeholder="Provider (e.g. BESCOM, BWSSB, Indane)"
            style={{ flex: '1 1 160px', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12.5 }}
          />
          <input
            type="number"
            aria-label="Utility amount INR"
            value={utilityAmountInput}
            onChange={(e) => setUtilityAmountInput(e.target.value)}
            placeholder="Amount (₹)"
            style={{ width: 110, padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12.5 }}
          />
          <input
            type="number"
            aria-label="Utility units"
            value={utilityUnitsInput}
            onChange={(e) => setUtilityUnitsInput(e.target.value)}
            placeholder="Units"
            style={{ width: 90, padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12.5 }}
          />
          <input
            type="date"
            aria-label="Utility bill date"
            value={utilityDateInput}
            onChange={(e) => setUtilityDateInput(e.target.value)}
            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(18,26,37,0.2)', background: '#FFFFFF', color: '#121A25', fontSize: 12.5 }}
          />
          <button
            type="button"
            onClick={async () => {
              setUtilityError(null);
              const amt = Number(utilityAmountInput);
              if (!amt || amt <= 0) {
                setUtilityError('Please enter a valid bill amount (> 0) or upload a bill PDF/image.');
                return;
              }
              try {
                await apiService.createUtilityRecord({
                  utility_type: utilityTypeInput,
                  provider: utilityProviderInput.trim() || null,
                  amount: amt,
                  units: Number(utilityUnitsInput) || 0,
                  bill_date: utilityDateInput,
                });
                setUtilityProviderInput('');
                setUtilityAmountInput('');
                setUtilityUnitsInput('');
                await loadUtilities();
                await runSimulationAndOptimiser();
              } catch (e: unknown) {
                const msg = e instanceof Error ? e.message : 'Failed to save utility record.';
                setUtilityError(msg);
              }
            }}
            className="ls-btn-primary"
          >
            Add Utility Bill
          </button>
          <input
            ref={billFileInputRef}
            type="file"
            accept=".pdf,image/png,image/jpeg,image/jpg"
            aria-label="Upload utility bill file"
            style={{ display: 'none' }}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setUtilityError(null);
              setUploadingBill(true);
              try {
                await apiService.uploadUtilityBill(file, utilityTypeInput);
                await loadUtilities();
                await runSimulationAndOptimiser();
              } catch (err: unknown) {
                const msg = err instanceof Error ? err.message : 'Failed to upload utility bill.';
                setUtilityError(msg.replace(/^API_UPLOAD_UTILITY_ERROR_\d+:\s*/, ''));
              } finally {
                setUploadingBill(false);
              }
            }}
          />
          <button
            type="button"
            disabled={uploadingBill}
            onClick={() => {
              setUtilityError(null);
              billFileInputRef.current?.click();
            }}
            className="ls-btn-gold"
            style={{ cursor: uploadingBill ? 'wait' : 'pointer' }}
          >
            {uploadingBill ? 'Extracting Bill...' : 'Upload Bill (PDF/Image)'}
          </button>
        </div>

        {utilityRecords.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            {utilityRecords.slice(0, 6).map((ur) => (
              <div
                key={ur.id}
                style={{
                  background: '#F3F2ED',
                  border: '1px solid rgba(18,26,37,0.12)',
                  borderRadius: 10,
                  padding: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: '#121A25', textTransform: 'capitalize' }}>
                    {ur.utility_type} • {ur.provider || 'Manual Entry'}
                  </div>
                  <div style={{ fontSize: 12, color: '#354354', marginTop: 2 }}>
                    ₹{ur.amount} • {ur.units} units • {ur.bill_date}
                  </div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#5B58D6', marginTop: 3 }}>
                    {ur.data_origin}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setUtilityError(null);
                    try {
                      await apiService.deleteUtilityRecord(ur.id);
                      await loadUtilities();
                      await runSimulationAndOptimiser();
                    } catch (e: unknown) {
                      const msg = e instanceof Error ? e.message : 'Failed to delete utility record.';
                      setUtilityError(msg);
                    }
                  }}
                  style={{ padding: '4px 8px', borderRadius: 6, background: '#FEE2E2', color: '#991B1B', border: 'none', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ══ 7. ASK ORBIT AI TO EXPLAIN (QUANTITATIVE CO-PILOT) ═══════════════ */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(30,27,75,0.85) 0%, rgba(17,24,39,0.95) 100%)',
          border: '1px solid rgba(196, 160, 104,0.4)',
          borderRadius: 16,
          padding: 22,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Sparkles size={17} color="#E6CB97" />
          <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
            Orbit AI — Explainable Digital Twin Co-Pilot
          </h3>
        </div>
        <p style={{ fontSize: 12, color: '#9CA3AF', margin: '0 0 12px' }}>
          Orbit AI reads the exact Python simulation output and your LifeSphere electricity bills to explain cost drivers without inventing numbers.
        </p>

        {/* Quick-Ask Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          {[
            'Why did my estimated electricity cost increase?',
            'What happens if I use the AC two additional hours every day?',
            `Suggest a schedule that respects my ₹${monthlyBudget} monthly energy budget.`,
            'Which assumptions are used in my digital twin?',
          ].map((q) => (
            <button
              key={q}
              onClick={() => handleAskOrbitExplain(q)}
              style={{
                background: 'rgba(196, 160, 104,0.16)',
                border: '1px solid rgba(196, 160, 104,0.35)',
                color: '#C7D2FE',
                borderRadius: 999,
                padding: '5px 12px',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {q}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <input
            type="text"
            value={orbitQuestion}
            onChange={(e) => setOrbitQuestion(e.target.value)}
            style={{
              flex: 1,
              padding: '10px 14px',
              borderRadius: 10,
              background: '#0B0F19',
              border: '1px solid rgba(255,255,255,0.18)',
              color: '#F9FAFB',
              fontSize: 13,
            }}
          />
          <button
            onClick={() => handleAskOrbitExplain()}
            disabled={isExplaining}
            style={{
              background: '#C4A068',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 10,
              padding: '10px 18px',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {isExplaining ? 'Analyzing Twin...' : 'Ask Orbit AI'}
          </button>
        </div>

        {orbitExplanation && (
          <div
            style={{
              marginTop: 14,
              background: 'rgba(15,23,42,0.85)',
              border: '1px solid rgba(196, 160, 104,0.3)',
              borderRadius: 12,
              padding: 16,
            }}
          >
            <div style={{ whiteSpace: 'pre-line', fontSize: 13, lineHeight: 1.6, color: '#E2E8F0' }}>
              {orbitExplanation}
            </div>
            {orbitEvidence.length > 0 && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: '#9CA3AF', marginBottom: 4 }}>
                  DETERMINISTIC PYTHON EVIDENCE CITED:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {orbitEvidence.map((ev, i) => (
                    <span
                      key={i}
                      style={{
                        fontSize: 11,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: 'rgba(196, 160, 104,0.12)',
                        color: '#7DD3FC',
                      }}
                    >
                      {ev}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
    </AppShell>
  );
}
