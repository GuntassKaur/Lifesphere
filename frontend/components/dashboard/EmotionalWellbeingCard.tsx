'use client';

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { HeartPulse, TrendingUp, TrendingDown, Minus, Sparkles, ShieldAlert, Smile, Meh, Frown, Activity } from 'lucide-react';
import { useSentimentTrendsQuery } from '@/hooks/useApiQueries';

interface EmotionalWellbeingCardProps {
  compact?: boolean;
}

// Mini SVG area chart from sentiment signals
function SentimentMiniChart({ signals }: { signals: { sentiment: string }[] }) {
  const pts = useMemo(() => {
    const vals = signals.slice().reverse().map(s =>
      s.sentiment === 'positive' ? 1 : s.sentiment === 'negative' ? 0 : 0.5
    );
    if (vals.length < 2) return null;
    const W = 220, H = 56, pad = 5;
    const step = (W - pad * 2) / (vals.length - 1);
    const points = vals.map((v, i) => ({ x: pad + i * step, y: pad + (1 - v) * (H - pad * 2) }));
    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${H} L ${pad} ${H} Z`;
    return { pathD, areaD, W, H, points };
  }, [signals]);

  if (!pts) return null;

  return (
    <svg width={pts.W} height={pts.H} viewBox={`0 0 ${pts.W} ${pts.H}`} style={{ width: '100%', height: 56, overflow: 'visible' }}>
      <defs>
        <linearGradient id="sg-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C4A068" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#C4A068" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={pts.areaD} fill="url(#sg-fill)" />
      <path d={pts.pathD} fill="none" stroke="#C4A068" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {pts.points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3} fill="#9DBFA9" stroke="#0C0705" strokeWidth={1.5} />
      ))}
    </svg>
  );
}

export default function EmotionalWellbeingCard({ compact = false }: EmotionalWellbeingCardProps) {
  const { data, isLoading, isError } = useSentimentTrendsQuery();

  // ── Loading Skeleton ──────────────────────────────────────────
  if (isLoading) {
    return (
      <div
        className="lg-card"
        style={{
          background: 'linear-gradient(160deg, rgba(26, 38, 55, 0.94) 0%, rgba(13, 20, 33, 0.96) 100%)',
          border: '1px solid rgba(148, 163, 184, 0.16)',
          borderRadius: 18,
          padding: compact ? '18px 20px' : '24px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="ls-skeleton" style={{ width: 34, height: 34, borderRadius: 10 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="ls-skeleton" style={{ width: 100, height: 9 }} />
            <div className="ls-skeleton" style={{ width: 180, height: 15 }} />
          </div>
        </div>
        <div className="ls-skeleton" style={{ height: 52, borderRadius: 10 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[...Array(3)].map((_, i) => <div key={i} className="ls-skeleton" style={{ height: 60, borderRadius: 10 }} />)}
        </div>
      </div>
    );
  }

  // ── Unauthenticated / Offline State ───────────────────────────
  if (isError || !data) {
    return (
      <div
        className="lg-card"
        style={{
          background: 'linear-gradient(160deg, rgba(26, 38, 55, 0.94) 0%, rgba(13, 20, 33, 0.96) 100%)',
          border: '1px solid rgba(148, 163, 184, 0.16)',
          borderRadius: 18,
          padding: compact ? '18px 20px' : '24px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(54, 200, 244, 0.14)', border: '1px solid rgba(54, 200, 244, 0.3)', color: '#C4A068', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <HeartPulse size={17} />
          </div>
          <div>
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#C4A068', fontFamily: 'var(--font-mono)', display: 'block' }}>
              LIFESPHERE • WELLBEING SYNTHESIS
            </span>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: '#FBF7ED', margin: 0 }}>
              Personal Emotional &amp; Routine Signals
            </h3>
          </div>
        </div>
        <p style={{ fontSize: 14, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
          Sign in to sync live sentiment trends from your encrypted memory journal, or explore your connected LifeSphere chapters in the timeline.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 8, borderTop: '1px solid rgba(148, 163, 184, 0.12)', color: '#B5A38C', fontSize: 11 }}>
          <ShieldAlert size={13} style={{ color: '#B5A38C', flexShrink: 0 }} />
          <span>Insights are AI-derived reflection signals, not medical or psychological diagnoses.</span>
        </div>
      </div>
    );
  }

  const hasSignals = data.recent_signals && data.recent_signals.length > 0;
  const totalSignals = (data.recent_distribution?.positive || 0) + (data.recent_distribution?.neutral || 0) + (data.recent_distribution?.negative || 0);

  // ── No Memories Yet ───────────────────────────────────────────
  if (!hasSignals || totalSignals === 0) {
    return (
      <div
        className="lg-card"
        style={{
          background: 'linear-gradient(160deg, rgba(26, 38, 55, 0.94) 0%, rgba(13, 20, 33, 0.96) 100%)',
          border: '1px solid rgba(148, 163, 184, 0.16)',
          borderRadius: 18,
          padding: compact ? '18px 20px' : '24px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(119, 117, 255, 0.15)', border: '1px solid rgba(119, 117, 255, 0.32)', color: '#E6CB97', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Sparkles size={17} />
          </div>
          <div>
            <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#E6CB97', fontFamily: 'var(--font-mono)', display: 'block' }}>
              PERSONAL WELLBEING
            </span>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: compact ? 17 : 19, fontWeight: 700, color: '#FBF7ED', margin: 0 }}>
              No Emotional Patterns Yet
            </h3>
          </div>
        </div>
        <p style={{ fontSize: 14, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
          Add a few memories, photos, or journal entries to start building your personal emotional insights.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 8, borderTop: '1px solid rgba(148, 163, 184, 0.12)', color: '#B5A38C', fontSize: 11 }}>
          <ShieldAlert size={13} style={{ color: '#B5A38C', flexShrink: 0 }} />
          <span>These insights are AI-generated emotional signals, not medical or psychological diagnoses.</span>
        </div>
      </div>
    );
  }

  // ── Real Data ─────────────────────────────────────────────────
  const posPct = Math.round(((data.recent_distribution.positive || 0) / totalSignals) * 100);
  const neuPct = Math.round(((data.recent_distribution.neutral || 0) / totalSignals) * 100);
  const negPct = Math.round(((data.recent_distribution.negative || 0) / totalSignals) * 100);

  const getSentimentBadge = (sent: string) => {
    switch (sent.toLowerCase()) {
      case 'positive': return { label: 'Positive', color: '#9DBFA9', bg: 'rgba(33, 214, 176, 0.14)', border: 'rgba(33, 214, 176, 0.34)', icon: Smile };
      case 'negative': return { label: 'Negative', color: '#E3B7A0', bg: 'rgba(251, 113, 133, 0.14)', border: 'rgba(251, 113, 133, 0.34)', icon: Frown };
      default:         return { label: 'Neutral',  color: '#C4A068', bg: 'rgba(54, 200, 244, 0.14)', border: 'rgba(54, 200, 244, 0.34)', icon: Meh  };
    }
  };

  const mainBadge = getSentimentBadge(data.overall_sentiment);
  const TrendIcon = data.trend === 'improving' ? TrendingUp : data.trend === 'declining' ? TrendingDown : Minus;
  const trendColor = data.trend === 'improving' ? '#9DBFA9' : data.trend === 'declining' ? '#E3B7A0' : '#C4A068';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="lg-card"
      style={{
        background: 'linear-gradient(160deg, rgba(26, 38, 55, 0.94) 0%, rgba(13, 20, 33, 0.96) 100%)',
        border: '1px solid rgba(148, 163, 184, 0.18)',
        borderRadius: 18,
        padding: compact ? '18px 20px' : '24px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 38, height: 38, borderRadius: 11, background: 'rgba(54, 200, 244, 0.14)', border: '1px solid rgba(54, 200, 244, 0.32)', color: '#C4A068', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <HeartPulse size={18} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#C4A068', fontFamily: 'var(--font-mono)' }}>
                AI EMOTIONAL INSIGHTS
              </span>
              <span style={{ fontSize: 10, padding: '2px 7px', background: '#0C0705', border: '1px solid rgba(148, 163, 184, 0.2)', borderRadius: 6, color: '#D8CBB2', fontFamily: 'var(--font-mono)' }}>
                LifeSphere AI
              </span>
            </div>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: compact ? 16 : 19, fontWeight: 700, color: '#FBF7ED', margin: '2px 0 0 0', lineHeight: 1.25 }}>
              Emotional Wellbeing &amp; Mood Trends
            </h3>
          </div>
        </div>
        {/* Trend Pill */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 999, background: 'rgba(54, 200, 244, 0.12)', border: `1px solid ${trendColor}50`, color: trendColor, fontSize: 11.5, fontWeight: 700, fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
          <TrendIcon size={13} />
          <span>Trend: {data.trend ? data.trend.charAt(0).toUpperCase() + data.trend.slice(1) : 'Stable'}</span>
        </div>
      </div>

      {/* Mini chart */}
      {!compact && data.recent_signals && data.recent_signals.length >= 2 && (
        <div style={{ background: '#0C0705', border: '1px solid rgba(148, 163, 184, 0.16)', borderRadius: 12, padding: '12px 16px' }}>
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#B5A38C', fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 8 }}>
            EMOTIONAL SIGNAL TIMELINE
          </span>
          <SentimentMiniChart signals={data.recent_signals} />
          <div style={{ display: 'flex', gap: 14, marginTop: 6, fontSize: 10.5, fontFamily: 'Inter, sans-serif', color: '#D8CBB2' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#9DBFA9', display: 'inline-block' }} /> Positive</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#C4A068', display: 'inline-block' }} /> Neutral</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#E3B7A0', display: 'inline-block' }} /> Negative</span>
          </div>
        </div>
      )}

      {/* Key Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
        <div style={{ padding: '12px 14px', background: mainBadge.bg, borderRadius: 12, border: `1px solid ${mainBadge.border}` }}>
          <span style={{ fontSize: 10, color: '#B5A38C', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 5 }}>
            Overall Signal
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: mainBadge.color, display: 'inline-block', boxShadow: `0 0 10px ${mainBadge.color}` }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: mainBadge.color }}>{mainBadge.label}</span>
          </div>
        </div>

        <div style={{ padding: '12px 14px', background: '#0C0705', borderRadius: 12, border: '1px solid rgba(148, 163, 184, 0.16)' }}>
          <span style={{ fontSize: 10, color: '#B5A38C', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 5 }}>
            Primary Emotion
          </span>
          <span style={{ fontSize: 14, fontWeight: 700, color: '#FBF7ED', textTransform: 'capitalize' }}>
            {data.primary_emotion || 'Calm'}
          </span>
        </div>

        <div style={{ padding: '12px 14px', background: '#0C0705', borderRadius: 12, border: '1px solid rgba(148, 163, 184, 0.16)' }}>
          <span style={{ fontSize: 10, color: '#B5A38C', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 5 }}>
            Wellbeing Signal
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Activity size={14} style={{ color: data.wellbeing_signal === 'elevated' ? '#E3B7A0' : '#9DBFA9' }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: '#FBF7ED', textTransform: 'capitalize' }}>
              {data.wellbeing_signal}
            </span>
          </div>
        </div>
      </div>

      {/* Distribution Bar */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 12, fontWeight: 600, color: '#D8CBB2' }}>
          <span>Sentiment Distribution</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#B5A38C' }}>
            {data.recent_distribution?.positive || 0} · {data.recent_distribution?.neutral || 0} · {data.recent_distribution?.negative || 0}
          </span>
        </div>
        <div style={{ height: 8, borderRadius: 999, background: '#0C0705', display: 'flex', overflow: 'hidden', border: '1px solid rgba(148, 163, 184, 0.16)' }}>
          <div style={{ width: `${posPct}%`, background: '#9DBFA9', transition: 'width 0.6s cubic-bezier(0.16,1,0.3,1)' }} />
          <div style={{ width: `${neuPct}%`, background: '#C4A068', transition: 'width 0.6s cubic-bezier(0.16,1,0.3,1)', transitionDelay: '0.1s' }} />
          <div style={{ width: `${negPct}%`, background: '#E3B7A0', transition: 'width 0.6s cubic-bezier(0.16,1,0.3,1)', transitionDelay: '0.2s' }} />
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 6, fontSize: 11, color: '#D8CBB2' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#9DBFA9' }} /> Positive ({posPct}%)</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#C4A068' }} /> Neutral ({neuPct}%)</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#E3B7A0' }} /> Negative ({negPct}%)</span>
        </div>
      </div>

      {/* AI Insight */}
      {data.recent_insight && (
        <div style={{ background: '#0C0705', border: '1px solid rgba(54, 200, 244, 0.25)', borderRadius: 12, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <Sparkles size={15} style={{ color: '#C4A068', marginTop: 2, flexShrink: 0 }} />
          <p style={{ fontSize: 13.5, color: '#FBF7ED', lineHeight: 1.65, margin: 0 }}>{data.recent_insight}</p>
        </div>
      )}

      {/* Recent Signal Timeline */}
      {!compact && data.recent_signals && data.recent_signals.length > 0 && (
        <div>
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#B5A38C', display: 'block', marginBottom: 8, fontFamily: 'var(--font-mono)' }}>
            RECENT EMOTIONAL TIMELINE
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.recent_signals.slice(0, 3).map((sig, idx) => {
              const badge = getSentimentBadge(sig.sentiment);
              const BadgeIcon = badge.icon;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.07, duration: 0.3 }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: '#0C0705', border: '1px solid rgba(148, 163, 184, 0.14)', borderRadius: 10, gap: 12 }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p style={{ fontSize: 13, color: '#FBF7ED', fontWeight: 600, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      &ldquo;{sig.snippet || sig.source_title}&rdquo;
                    </p>
                    <span style={{ fontSize: 10.5, color: '#B5A38C', fontFamily: 'var(--font-mono)' }}>
                      {sig.date} · {sig.source_title} · {sig.emotion}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0, padding: '4px 10px', borderRadius: 6, background: badge.bg, border: `1px solid ${badge.border}` }}>
                    <BadgeIcon size={11} style={{ color: badge.color }} />
                    <span style={{ fontSize: 11, fontWeight: 700, color: badge.color }}>{badge.label}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 6, borderTop: '1px solid rgba(148, 163, 184, 0.12)', color: '#B5A38C', fontSize: 11 }}>
        <ShieldAlert size={13} style={{ color: '#B5A38C', flexShrink: 0 }} />
        <span>These insights are AI-generated emotional signals, not medical or psychological diagnoses.</span>
      </div>
    </motion.div>
  );
}
