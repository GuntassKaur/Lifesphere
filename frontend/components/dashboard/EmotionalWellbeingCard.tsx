'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { HeartPulse, TrendingUp, Sparkles, ShieldAlert, Smile, Meh, Frown, Activity } from 'lucide-react';
import { useSentimentTrendsQuery, FALLBACK_SENTIMENT_TRENDS } from '@/hooks/useApiQueries';

interface EmotionalWellbeingCardProps {
  compact?: boolean;
}

export default function EmotionalWellbeingCard({ compact = false }: EmotionalWellbeingCardProps) {
  const { data: trendsData, isLoading } = useSentimentTrendsQuery();
  const data = trendsData || FALLBACK_SENTIMENT_TRENDS;

  const totalSignals = (data.recent_distribution.positive || 0) +
                       (data.recent_distribution.neutral || 0) +
                       (data.recent_distribution.negative || 0) || 1;

  const posPct = Math.round(((data.recent_distribution.positive || 0) / totalSignals) * 100);
  const neuPct = Math.round(((data.recent_distribution.neutral || 0) / totalSignals) * 100);
  const negPct = Math.round(((data.recent_distribution.negative || 0) / totalSignals) * 100);

  const getSentimentBadge = (sent: string) => {
    switch (sent.toLowerCase()) {
      case 'positive':
        return { label: 'Positive', color: '#2E8B72', bg: '#E8F5F1', icon: Smile };
      case 'negative':
        return { label: 'Negative', color: '#E8808F', bg: '#FCEEF0', icon: Frown };
      default:
        return { label: 'Neutral', color: '#5B5CE2', bg: '#EEF0FF', icon: Meh };
    }
  };

  const mainBadge = getSentimentBadge(data.overall_sentiment);
  const MainIcon = mainBadge.icon;

  const primaryEmotion = Object.entries(data.emotion_distribution || {})
    .sort((a, b) => b[1] - a[1])[0]?.[0] || 'calm';

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1px solid #E5E3DC',
        borderRadius: 16,
        padding: compact ? '16px 20px' : '22px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background Subtle Gradient */}
      <div
        style={{
          position: 'absolute',
          top: -40,
          right: -40,
          width: 180,
          height: 180,
          background: 'radial-gradient(circle, rgba(91,92,226,0.06) 0%, transparent 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: '#EEF0FF',
              color: '#5B5CE2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <HeartPulse size={16} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#5B5CE2', fontFamily: 'Inter, sans-serif' }}>
                AI Emotional Insights
              </span>
              <span style={{ fontSize: 9, padding: '1px 6px', background: '#F8F7F4', border: '1px solid #E5E3DC', borderRadius: 4, color: '#6B6D73', fontFamily: 'JetBrains Mono, monospace' }}>
                LifeSphere AI
              </span>
            </div>
            <h3 style={{ fontFamily: 'DM Serif Display, serif', fontSize: compact ? 16 : 18, color: '#17181C', margin: 0 }}>
              Emotional Wellbeing &amp; Mood Trends
            </h3>
          </div>
        </div>

        {/* Trend Pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '4px 10px',
            borderRadius: 999,
            background: data.trend === 'improving' ? '#E8F5F1' : '#EEF0FF',
            color: data.trend === 'improving' ? '#2E8B72' : '#5B5CE2',
            fontSize: 11,
            fontWeight: 600,
            fontFamily: 'Inter, sans-serif',
          }}
        >
          <TrendingUp size={12} />
          <span>Trend: {data.trend.charAt(0).toUpperCase() + data.trend.slice(1)}</span>
        </div>
      </div>

      {/* Key Metric Highlights Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12 }}>
        {/* Signal Status */}
        <div style={{ padding: '12px 14px', background: mainBadge.bg, borderRadius: 10, border: `1px solid ${mainBadge.color}30` }}>
          <span style={{ fontSize: 10, color: '#5C5E66', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, display: 'block', marginBottom: 4 }}>
            Today's Signal
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <MainIcon size={16} style={{ color: mainBadge.color }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: mainBadge.color, fontFamily: 'Inter, sans-serif' }}>
              {mainBadge.label}
            </span>
          </div>
        </div>

        {/* Primary Emotion */}
        <div style={{ padding: '12px 14px', background: '#F8F7F4', borderRadius: 10, border: '1px solid #E5E3DC' }}>
          <span style={{ fontSize: 10, color: '#5C5E66', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, display: 'block', marginBottom: 4 }}>
            Most Detected Emotion
          </span>
          <span style={{ fontSize: 14, fontWeight: 700, color: '#17181C', textTransform: 'capitalize', fontFamily: 'Inter, sans-serif' }}>
            {primaryEmotion}
          </span>
        </div>

        {/* Signal Stability */}
        <div style={{ padding: '12px 14px', background: '#F8F7F4', borderRadius: 10, border: '1px solid #E5E3DC' }}>
          <span style={{ fontSize: 10, color: '#5C5E66', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, display: 'block', marginBottom: 4 }}>
            Wellbeing Signal
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Activity size={14} style={{ color: '#2E8B72' }} />
            <span style={{ fontSize: 14, fontWeight: 700, color: '#17181C', textTransform: 'capitalize', fontFamily: 'Inter, sans-serif' }}>
              {data.wellbeing_signal}
            </span>
          </div>
        </div>
      </div>

      {/* Sentiment Distribution Bar */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 11, fontWeight: 600, color: '#5C5E66' }}>
          <span>Sentiment Distribution</span>
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, color: '#9A9C9F' }}>
            {data.recent_distribution.positive || 0} pos · {data.recent_distribution.neutral || 0} neu · {data.recent_distribution.negative || 0} neg
          </span>
        </div>
        {/* Visual Progress Bar */}
        <div style={{ height: 8, borderRadius: 4, background: '#E5E3DC', display: 'flex', overflow: 'hidden' }}>
          <div style={{ width: `${posPct}%`, background: '#2E8B72', transition: 'width 0.4s ease' }} title={`Positive: ${posPct}%`} />
          <div style={{ width: `${neuPct}%`, background: '#5B5CE2', transition: 'width 0.4s ease' }} title={`Neutral: ${neuPct}%`} />
          <div style={{ width: `${negPct}%`, background: '#E8808F', transition: 'width 0.4s ease' }} title={`Negative: ${negPct}%`} />
        </div>
        <div style={{ display: 'flex', gap: 14, marginTop: 6, fontSize: 10, color: '#6B6D73', fontFamily: 'Inter, sans-serif' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#2E8B72' }} /> Positive ({posPct}%)
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#5B5CE2' }} /> Neutral ({neuPct}%)
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#E8808F' }} /> Negative ({negPct}%)
          </span>
        </div>
      </div>

      {/* AI Insight Paragraph */}
      {data.recent_insight && (
        <div style={{ background: '#F8F7F4', border: '1px solid #E5E3DC', borderRadius: 10, padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <Sparkles size={15} style={{ color: '#5B5CE2', marginTop: 2, flexShrink: 0 }} />
          <p style={{ fontSize: 12, color: '#17181C', lineHeight: 1.6, margin: 0 }}>
            {data.recent_insight}
          </p>
        </div>
      )}

      {/* Recent Signals List (Full Mode) */}
      {!compact && data.recent_signals && data.recent_signals.length > 0 && (
        <div>
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#6B6D73', display: 'block', marginBottom: 8, fontFamily: 'Inter, sans-serif' }}>
            Recent Emotional Timeline Signals
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.recent_signals.slice(0, 3).map((sig, idx) => {
              const badge = getSentimentBadge(sig.sentiment);
              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    background: '#FFFFFF',
                    border: '1px solid #F2F0E9',
                    borderRadius: 8,
                    gap: 12,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p style={{ fontSize: 11, color: '#17181C', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      "{sig.text}"
                    </p>
                    <span style={{ fontSize: 9, color: '#9A9C9F', fontFamily: 'JetBrains Mono, monospace' }}>
                      {sig.date} · {sig.emotion}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 4,
                      background: badge.bg,
                      color: badge.color,
                      flexShrink: 0,
                    }}
                  >
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Phase 3G Non-Intrusive Safety Disclaimer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingTop: 4, borderTop: '1px solid #F2F0E9', color: '#9A9C9F', fontSize: 10 }}>
        <ShieldAlert size={12} style={{ color: '#9A9C9F', flexShrink: 0 }} />
        <span>These insights are AI-generated emotional signals, not medical or psychological diagnoses.</span>
      </div>
    </div>
  );
}
