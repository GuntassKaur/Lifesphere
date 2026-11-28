'use client';

import React, { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { Network, ArrowUpRight } from 'lucide-react';

export interface GraphPreviewNode {
  id: string;
  type: string;
  title: string;
  category?: string;
}

export interface GraphPreviewEdge {
  id: string;
  source: string;
  target: string;
  relation?: string;
}

interface DashboardGraphPreviewProps {
  nodes: GraphPreviewNode[];
  edges: GraphPreviewEdge[];
  loading?: boolean;
  error?: string | null;
}

const NODE_COLORS: Record<string, string> = {
  trip: '#E6CB97',
  memory: '#E6CB97',
  photo: '#E3B7A0',
  invoice: '#8FB3C9',
  document: '#8FB3C9',
  warranty: '#9DBFA9',
  reminder: '#B9C48A',
  subscription: '#D9A27A',
};

const NODE_ROUTES: Record<string, string> = {
  trip: '/timeline',
  memory: '/timeline',
  photo: '/photos',
  invoice: '/documents',
  document: '/documents',
  warranty: '/documents',
  medical: '/documents',
  reminder: '/upcoming',
  subscription: '/subscriptions',
};

export default function DashboardGraphPreview({
  nodes,
  edges,
  loading = false,
  error = null,
}: DashboardGraphPreviewProps) {
  const router = useRouter();
  const prefersReduced = useReducedMotion();

  const layout = useMemo(() => {
    const capped = nodes.slice(0, 10);
    const positioned = capped.map((n, idx) => {
      const angle = (Math.PI * 2 * idx) / Math.max(capped.length, 1) - Math.PI / 2;
      const rx = idx % 2 === 0 ? 155 : 112;
      const ry = idx % 2 === 0 ? 86 : 62;
      return {
        ...n,
        x: 240 + Math.cos(angle) * rx,
        y: 130 + Math.sin(angle) * ry,
        color: NODE_COLORS[n.type] || '#C4A068',
        route: NODE_ROUTES[n.type] || '/graph',
      };
    });
    const byId = new Map(positioned.map((n) => [n.id, n]));
    const validEdges = edges
      .map((e) => {
        const s = byId.get(e.source);
        const t = byId.get(e.target);
        return s && t ? { ...e, s, t } : null;
      })
      .filter(Boolean) as Array<GraphPreviewEdge & { s: (typeof positioned)[0]; t: (typeof positioned)[0] }>;

    return { positioned, validEdges };
  }, [nodes, edges]);

  return (
    <section
      aria-label="Life Connections Knowledge Graph Preview"
      className="ls-film-hero"
      style={{
        padding: '24px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.11em', color: '#C4A068' }}>
            LIFE CONNECTIONS • KNOWLEDGE GRAPH
          </div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.4rem, 2vw, 1.85rem)', fontWeight: 600, color: '#FBF7ED', margin: '4px 0 0' }}>
            See how your life connects.
          </h2>
        </div>

        <button
          type="button"
          onClick={() => router.push('/graph')}
          className="ls-btn-gold"
        >
          <span>View Full Graph</span>
          <ArrowUpRight size={14} />
        </button>
      </div>

      {loading ? (
        <div style={{ padding: '48px 16px', textAlign: 'center', color: '#D8CBB2', fontSize: 13 }}>
          Mapping verified LifeSphere relationships…
        </div>
      ) : error ? (
        <div style={{ padding: '32px 16px', textAlign: 'center', color: '#E3B7A0', fontSize: 13 }}>
          {error}
        </div>
      ) : layout.positioned.length === 0 ? (
        <div
          style={{
            padding: '40px 20px',
            borderRadius: 10,
            background: '#0C0705',
            border: '1px solid rgba(196, 160, 104, 0.22)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Network size={28} style={{ color: '#C4A068' }} />
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: '#FBF7ED' }}>
            No verified connections yet
          </div>
          <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13, color: '#D8CBB2', margin: 0, maxWidth: 420 }}>
            Upload documents, photos, or link reminders to see real entity relationships appear in your constellation.
          </p>
        </div>
      ) : (
        <div
          style={{
            position: 'relative',
            borderRadius: 12,
            background: 'radial-gradient(circle at 50% 50%, #241912 0%, #0C0705 100%)',
            border: '1px solid rgba(196, 160, 104, 0.24)',
            overflow: 'hidden',
          }}
        >
          <svg
            viewBox="0 0 480 260"
            role="img"
            aria-label="Interactive knowledge graph preview"
            style={{ width: '100%', height: 240, display: 'block' }}
          >
            {/* Verified Edges */}
            {layout.validEdges.map((edge, idx) => (
              <motion.line
                key={edge.id}
                x1={edge.s.x}
                y1={edge.s.y}
                x2={edge.t.x}
                y2={edge.t.y}
                stroke="rgba(196, 160, 104, 0.45)"
                strokeWidth="1.2"
                initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.9, delay: idx * 0.06 }}
              />
            ))}

            {/* Real Nodes */}
            {layout.positioned.map((node, idx) => (
              <g
                key={node.id}
                role="button"
                tabIndex={0}
                aria-label={`Open ${node.title}`}
                onClick={() => router.push(node.route)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    router.push(node.route);
                  }
                }}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                <motion.circle
                  cx={node.x}
                  cy={node.y}
                  r={15}
                  fill={node.color}
                  fillOpacity={0.14}
                  animate={prefersReduced ? undefined : { r: [13, 17, 13] }}
                  transition={{ duration: 3.4, delay: idx * 0.25, repeat: Infinity, ease: 'easeInOut' }}
                />
                <circle cx={node.x} cy={node.y} r={5.5} fill={node.color} />
                <text
                  x={node.x}
                  y={node.y + 20}
                  textAnchor="middle"
                  fill="#EFE6D4"
                  fontSize="9.5"
                  fontFamily="var(--font-sans)"
                >
                  {node.title.length > 18 ? `${node.title.slice(0, 17)}…` : node.title}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </section>
  );
}
