'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Calendar, MapPin, ArrowRight } from 'lucide-react';
import { useGraphStore } from '@/store/useGraphStore';
import { useOrbitStore } from '@/store/useOrbitStore';
import { useRouter } from 'next/navigation';

const TYPE_ROUTES: Record<string, string> = {
  trip: '/timeline',
  photo: '/photos',
  invoice: '/documents',
  warranty: '/documents',
  subscription: '/subscriptions',
  medical: '/documents',
  person: '/timeline',
  ai_insight: '/chat',
};

export default function MemoryInsightPanel() {
  const { selectedNode, setSelectedNode } = useGraphStore();
  const { setIsOpen: setOrbitOpen, sendMessage } = useOrbitStore();
  const router = useRouter();

  const handleQueryInOrbit = (title: string) => {
    setOrbitOpen(true);
    sendMessage(`Tell me more about: ${title}`, (tab) => router.push('/' + tab));
    setSelectedNode(null);
  };

  const handleViewEntity = () => {
    if (!selectedNode) return;
    const route = TYPE_ROUTES[selectedNode.type] ?? '/timeline';
    setSelectedNode(null);
    router.push(route);
  };

  return (
    <AnimatePresence>
      {selectedNode && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ type: 'spring', damping: 28, stiffness: 240 }}
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 45,
            width: 340,
            maxWidth: 'calc(100vw - 32px)',
            background: '#18100B',
            border: '1px solid rgba(54, 200, 244, 0.38)',
            borderRadius: 20,
            padding: 22,
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
            color: '#FBF7ED',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              marginBottom: 12,
            }}
          >
            <div>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  color: '#C4A068',
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {selectedNode.category}
              </span>
              <h3
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 17,
                  fontWeight: 700,
                  color: '#FBF7ED',
                  margin: '4px 0 0',
                }}
              >
                {selectedNode.title}
              </h3>
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                background: '#18100B',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#D8CBB2',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={14} />
            </button>
          </div>

          <p style={{ fontSize: 13.5, color: '#D8CBB2', lineHeight: 1.6, margin: '0 0 14px' }}>
            {selectedNode.summary || 'A connected moment in your personal memory map.'}
          </p>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              fontSize: 11.5,
              fontFamily: 'var(--font-mono)',
              color: '#B5A38C',
              marginBottom: 16,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={12} style={{ color: '#C4A068' }} />
              {selectedNode.date}
            </span>
            {selectedNode.location && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={12} style={{ color: '#9DBFA9' }} />
                {selectedNode.location}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              onClick={handleViewEntity}
              style={{
                width: '100%',
                padding: '10px 16px',
                borderRadius: 12,
                background: 'linear-gradient(135deg, #C4A068 0%, #9DBFA9 100%)',
                color: '#0C0705',
                fontSize: 12.5,
                fontWeight: 800,
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <span>Open in LifeSphere</span>
              <ArrowRight size={14} />
            </button>
            <button
              onClick={() => handleQueryInOrbit(selectedNode.title)}
              style={{
                width: '100%',
                padding: '10px 16px',
                borderRadius: 12,
                background: '#18100B',
                border: '1px solid rgba(54, 200, 244, 0.35)',
                color: '#C4A068',
                fontSize: 12.5,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={13} />
              <span>Ask Orbit AI About This</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
