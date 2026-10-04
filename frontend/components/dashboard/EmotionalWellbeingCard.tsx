'use client';

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { HeartPulse, TrendingUp, TrendingDown, Minus, Sparkles, ShieldAlert, Smile, Meh, Frown, Activity, CloudOff } from 'lucide-react';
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
    const W = 220, H = 52, pad = 4;
    const step = (W - pad * 2) / (vals.length - 1);
    const points = vals.map((v, i) => ({ x: pad + i * step, y: pad + (1 - v) * (H - pad * 2) }));
    const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaD = `${pathD} L ${points[points.length - 1].x.toFixed(1)} ${H} L ${pad} ${H} Z`;
    return { pathD, areaD, W, H, points };
  }, [signals]);

  if (!pts) return null;

  return (
    <svg width={pts.W} height={pts.H} viewBox={`0 0 ${pts.W} ${pts.H}`} style={{ width: '100%', height: 52, overflow: 'visible' }}>
      <defs>
        <linearGradient id="sg-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5B5CE2" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#5B5CE2" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={pts.areaD} fill="url(#sg-fill)" />
      <path d={pts.pathD} fill="none" stroke="#5B5CE2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="ls-chart-line" />
      {pts.points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={2.5} fill="#5B5CE2" opacity={0.7} />
      ))}
    </svg>
  );
}

export default function EmotionalWellbeingCard({ compact = false }: EmotionalWellbeingCardProps) {
  const { data, isLoading, isError } = useSentimentTrendsQuery();

  // ── Loading Skeleton ──────────────────────────────────────────
  if (isLoading) {
    return (
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E3DC', borderRadius: 16, padding: compact ? '16px 20px' : '22px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="ls-skeleton" style={{ width: 32, height: 32, borderRadius: 8 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="ls-skeleton" style={{ width: 100, height: 9 }} />
            <div className="ls-skeleton" style={{ width: 180, height: 15 }} />
          </div>
        </div>
        <div className="ls-skeleton" style={{ height: 52, borderRadius: 10 }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[...Array(3)].map((_, i) => <div key={i} className="ls-skeleton" style={{ height: 60, borderRadius: 10 }} />)}
        </div>
        <div className="ls-skeleton" style={{ height: 8, borderRadius: 4 }} />
      </div>
    );
  }

  // ── Backend Unavailable ───────────────────────────────────────
  if (isError || !data) {
    return (
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E3DC', borderRadius: 16, padding: compact ? '16px 20px' : '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: '#FCEEF0', color: '#E8808F', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <CloudOff size={16} />
          </div>
          <div>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#E8808F', fontFamily: 'Inter, sans-serif', display: 'block' }}>Service Unavailable</span>
            <h3 style={{ fontFamily: 'DM Serif Display, serif', fontSize: 16, color: '#17181C', margin: 0 }}>Emotional Insights Offline</h3>
          </div>
        </div>
        <p style={{ fontSize: 12, color: '#6B6D73', lineHeight: 1.65, margin: 0 }}>
          Unable to reach the LifeSphere backend. Check that the server is running and your credentials are configured.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 4, borderTop: '1px solid #F2F0E9', color: '#9A9C9F', fontSize: 10 }}>
          <ShieldAlert size={12} style={{ color: '#9A9C9F', flexShrink: 0 }} />
          <span>These insights are AI-generated emotional signals, not medical or psychological diagnoses.</span>
        </div>
      </div>
    );
  }

  const hasSignals = data.recent_signals && data.recent_signals.length > 0;
  const totalSignals = (data.recent_distribution?.positive || 0) + (data.recent_distribution?.neutral || 0) + (data.recent_distribution?.negative || 0);

  // ── No Memories Yet ───────────────────────────────────────────
  if (!hasSignals || totalSignals === 0) {
    return (
      <div style={{ background: '#FFFFFF', border: '1px solid #E5E3DC', borderRadius: 16, padding: compact ? '18px 20px' : '24px 26px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: '#EEEEFF', color: '#5B5CE2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Sparkles size={16} />
          </div>
          <div>
            <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#5B5CE2', fontFamily: 'Inter, sans-serif', display: 'block' }}>Personal Wellbeing</span>
            <h3 style={{ fontFamily: 'DM Serif Display, serif', fontSize: compact ? 16 : 18, color: '#17181C', margin: 0 }}>No Emotional Patterns Yet</h3>
          </div>
        </div>
        <p style={{ fontSize: 13, color: '#5C5E66', lineHeight: 1.6, margin: 0 }}>Add a few memories, photos, or journal entries to start building your personal emotional insights.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 6, borderTop: '1px solid #F2F0E9', color: '#9A9C9F', fontSize: 10 }}>
          <ShieldAlert size={12} style={{ color: '#9A9C9F', flexShrink: 0 }} />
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
      case 'positive': return { label: 'Positive', color: '#2E8B72', bg: '#E3F4EF', icon: Smile };
      case 'negative': return { label: 'Negative', color: '#E8808F', bg: '#FCEEF0', icon: Frown };
      default:         return { label: 'Neutral',  color: '#5B5CE2', bg: '#EEEEFF', icon: Meh  };
    }
  };

  const mainBadge = getSentimentBadge(data.overall_sentiment);
  const MainIcon = mainBadge.icon;
  const TrendIcon = data.trend === 'improving' ? TrendingUp : data.trend === 'declining' ? TrendingDown : Minus;
  const trendColor = data.trend === 'improving' ? '#2E8B72' : data.trend === 'declining' ? '#E8808F' : '#5B5CE2';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      style={{ background: '#FFFFFF', border: '1px solid #E5E3DC', borderRadius: 16, padding: compact ? '16px 20px' : '22px 24px', display: 'flex', flexDirection: 'column', gap: 18, position: 'relative', overflow: 'hidden' }}
    >
      {/* Ambient gradient */}
      <div style={{ position: 'absolute', top: -60, right: -60, width: 200, height: 200, background: 'radial-gradient(circle, rgba(91,92,226,0.06) 0%, transparent 70%)', pointerEvents: 'none' }} />

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: 8, background: '#EEEEFF', color: '#5B5CE2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <HeartPulse size={16} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#5B5CE2', fontFamily: 'Inter, sans-serif' }}>AI Emotional Insights</span>
              <span style={{ fontSize: 9, padding: '1px 6px', background: '#F8F7F4', border: '1px solid #E5E3DC', borderRadius: 4, color: '#6B6D73', fontFamily: 'JetBrains Mono, monospace' }}>LifeSphere AI</span>
            </div>
            <h3 style={{ fontFamily: 'DM Serif Display, serif', fontSize: compact ? 15 : 17, color: '#17181C', margin: 0, lineHeight: 1.2 }}>Emotional Wellbeing &amp; Mood Trends</h3>
          </div>
        </div>
        {/* Trend Pill */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 999, background: `${trendColor}15`, color: trendColor, fontSize: 11, fontWeight: 600, fontFamily: 'Inter, sans-serif', flexShrink: 0 }}>
          <TrendIcon size={12} />
          <span>Trend: {data.trend ? data.trend.charAt(0).toUpperCase() + data.trend.slice(1) : 'Stable'}</span>
        </div>
      </div>

      {/* Mini chart */}
      {!compact && data.recent_signals && data.recent_signals.length >= 2 && (
        <div style={{ background: '#F8F7F4', border: '1px solid #E5E3DC', borderRadius: 10, padding: '10px 14px' }}>
          <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9A9C9F', display: 'block', marginBottom: 6 }}>Emotional Signal Timeline</span>
          <SentimentMiniChart signals={data.recent_signals} />
          <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: 9, fontFamily: 'Inter, sans-serif', color: '#9A9C9F' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#2E8B72', display: 'inline-block' }} /> Positive</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#5B5CE2', display: 'inline-block' }} /> Neutral</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#E8808F', display: 'inline-block' }} /> Negative</span>
          </div>
        </div>
      )}

      {/* Key Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
        <div style={{ padding: '12px 14px', background: mainBadge.bg, borderRadius: 10, border: `1px solid ${mainBadge.color}30` }}>
          <span style={{ fontSize: 9, color: '#5C5E66', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, display: 'block', marginBottom: 5 }}>Overall Signal</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {/* Animated ping signal dot */}
            <span style={{ position: 'relative', display: 'inline-flex', width: 8, height: 8, flexShrink: 0 }}>
              <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: mainBadge.color, opacity: 0.4, animation: 'signalPing 2s cubic-bezier(0,0,0.2,1) infinite' }} />
              <span style={{ position: 'relative', width: 8, height: 8, borderRadius: '50%', background: mainBadge.color, display: 'inline-block' }} />
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: mainBadge.color, fontFamily: 'Inter, sans-serif' }}>{mainBadge.label}</span>
          </div>
        </div>

        <div style={{ padding: '12px 14px', background: '#F8F7F4', borderRadius: 10, border: '1px solid #E5E3DC' }}>
          <span style={{ fontSize: 9, color: '#5C5E66', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, display: 'block', marginBottom: 5 }}>Primary Emotion</span>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#17181C', textTransform: 'capitalize', fontFamily: 'Inter, sans-serif' }}>{data.primary_emotion || 'Calm'}</span>
        </div>

        <div style={{ padding: '12px 14px', background: '#F8F7F4', borderRadius: 10, border: '1px solid #E5E3DC' }}>
          <span style={{ fontSize: 9, color: '#5C5E66', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, display: 'block', marginBottom: 5 }}>Wellbeing Signal</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Activity size={13} style={{ color: data.wellbeing_signal === 'elevated' ? '#E8808F' : '#2E8B72' }} />
            <span style={{ fontSize: 13, fontWeight: 700, color: '#17181C', textTransform: 'capitalize', fontFamily: 'Inter, sans-serif' }}>{data.wellbeing_signal}</span>
          </div>
        </div>
      </div>

      {/* Distribution Bar */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 11, fontWeight: 600, color: '#5C5E66' }}>
          <span>Sentiment Distribution</span>
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#9A9C9F' }}>
            {data.recent_distribution?.positive || 0} · {data.recent_distribution?.neutral || 0} · {data.recent_distribution?.negative || 0}
          </span>
        </div>
        <div style={{ height: 6, borderRadius: 4, background: '#E5E3DC', display: 'flex', overflow: 'hidden' }}>
          <div style={{ width: `${posPct}%`, background: '#2E8B72', transition: 'width 0.6s cubic-bezier(0.16,1,0.3,1)' }} />
          <div style={{ width: `${neuPct}%`, background: '#5B5CE2', transition: 'width 0.6s cubic-bezier(0.16,1,0.3,1)', transitionDelay: '0.1s' }} />
          <div style={{ width: `${negPct}%`, background: '#E8808F', transition: 'width 0.6s cubic-bezier(0.16,1,0.3,1)', transitionDelay: '0.2s' }} />
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 5, fontSize: 10, color: '#6B6D73', fontFamily: 'Inter, sans-serif' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#2E8B72' }} /> Positive ({posPct}%)</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#5B5CE2' }} /> Neutral ({neuPct}%)</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: '#E8808F' }} /> Negative ({negPct}%)</span>
        </div>
      </div>

      {/* AI Insight */}
      {data.recent_insight && (
        <div style={{ background: '#F8F7F4', border: '1px solid #E5E3DC', borderRadius: 10, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <Sparkles size={14} style={{ color: '#5B5CE2', marginTop: 2, flexShrink: 0 }} />
          <p style={{ fontSize: 12, color: '#17181C', lineHeight: 1.65, margin: 0 }}>{data.recent_insight}</p>
        </div>
      )}

      {/* Recent Signal Timeline */}
      {!compact && data.recent_signals && data.recent_signals.length > 0 && (
        <div>
          <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#6B6D73', display: 'block', marginBottom: 8, fontFamily: 'Inter, sans-serif' }}>Recent Emotional Timeline</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {data.recent_signals.slice(0, 3).map((sig, idx) => {
              const badge = getSentimentBadge(sig.sentiment);
              const BadgeIcon = badge.icon;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.07, duration: 0.3 }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#FAFAF8', border: '1px solid #F0EEE8', borderRadius: 8, gap: 12 }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p style={{ fontSize: 11, color: '#17181C', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      &ldquo;{sig.snippet || sig.source_title}&rdquo;
                    </p>
                    <span style={{ fontSize: 9, color: '#9A9C9F', fontFamily: 'JetBrains Mono, monospace' }}>{sig.date} · {sig.source_title} · {sig.emotion}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0, padding: '3px 8px', borderRadius: 5, background: badge.bg }}>
                    <BadgeIcon size={10} style={{ color: badge.color }} />
                    <span style={{ fontSize: 10, fontWeight: 600, color: badge.color }}>{badge.label}</span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 4, borderTop: '1px solid #F2F0E9', color: '#9A9C9F', fontSize: 10 }}>
        <ShieldAlert size={12} style={{ color: '#9A9C9F', flexShrink: 0 }} />
        <span>These insights are AI-generated emotional signals, not medical or psychological diagnoses.</span>
      </div>
    </motion.div>
  );
}
