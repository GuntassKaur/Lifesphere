'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ArrowRight, X, Cpu, Zap, FileText } from 'lucide-react';
import { useOrbitStore } from '@/store/useOrbitStore';
import { ProvenanceBadge } from '@/components/ui/LifeGridPrimitives';

export default function Spotlight() {
  const { isOpen, setIsOpen, isThinking, messages, sendMessage } = useOrbitStore();
  const [input, setInput] = useState('');
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const suggestedPrompts = [
    'What happens if I run my AC for two extra hours every day?',
    'Suggest a schedule that respects my ₹3,000 monthly energy budget',
    'Where did I spend the most in Goa?',
    'What documents or bills are due soon?',
  ];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsOpen(!isOpen);
      }
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setIsOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSend = (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim()) return;
    sendMessage(query, (tab) => router.push('/' + tab));
    setInput('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 75,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={() => setIsOpen(false)}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(4, 7, 13, 0.76)',
              backdropFilter: 'blur(10px)',
            }}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -12 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            style={{
              width: '100%',
              maxWidth: 720,
              background: 'linear-gradient(180deg, #10192B 0%, #090E19 100%)',
              border: '1px solid rgba(196, 160, 104, 0.35)',
              borderRadius: 22,
              boxShadow: '0 28px 80px rgba(0, 0, 0, 0.72)',
              position: 'relative',
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              color: '#F8FAFC',
            }}
          >
            {/* OS Assistant Input Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '18px 22px',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #C4A068 0%, #14B8A6 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#04070D',
                  flexShrink: 0,
                }}
              >
                <Sparkles size={17} />
              </div>

              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask Orbit AI to simulate AC hours, explain bills, or search LifeSphere…"
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  fontSize: 14.5,
                  color: '#F8FAFC',
                  outline: 'none',
                }}
              />

              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close Orbit AI panel"
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  width: 30,
                  height: 30,
                  color: '#94A3B8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* Suggested Prompts Strip */}
            <div
              style={{
                padding: '12px 22px',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
                background: 'rgba(7, 10, 16, 0.55)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              {suggestedPrompts.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => handleSend(prompt)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 999,
                    background: 'rgba(196, 160, 104, 0.1)',
                    border: '1px solid rgba(196, 160, 104, 0.28)',
                    color: '#CBD5E1',
                    fontSize: 11.5,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Conversation & Embedded Simulation Stream */}
            <div
              style={{
                maxHeight: 410,
                overflowY: 'auto',
                padding: '18px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              {messages.slice(-4).map((m) => (
                <div key={m.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: m.sender === 'user' ? '#94A3B8' : '#C4A068',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {m.sender === 'user' ? 'You' : 'Orbit AI • Grounded Intelligence'}
                  </div>

                  <div
                    style={{
                      fontSize: 13,
                      lineHeight: 1.65,
                      color: '#F8FAFC',
                      padding: '14px 16px',
                      borderRadius: 14,
                      background:
                        m.sender === 'user'
                          ? 'rgba(196, 160, 104, 0.14)'
                          : 'rgba(17, 25, 39, 0.9)',
                      border:
                        m.sender === 'user'
                          ? '1px solid rgba(196, 160, 104, 0.35)'
                          : '1px solid rgba(255,255,255,0.09)',
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {m.text}

                    {/* Embedded Deterministic Python Simulation Card */}
                    {m.simulationCard && (
                      <div
                        style={{
                          marginTop: 12,
                          padding: 14,
                          borderRadius: 12,
                          background: '#070A10',
                          border: '1px solid rgba(45, 212, 191, 0.35)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 10,
                            flexWrap: 'wrap',
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: '#2DD4BF',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Cpu size={13} />
                            {m.simulationCard.scenarioTitle}
                          </span>
                          <ProvenanceBadge origin={m.simulationCard.dataOrigin} />
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: 10,
                          }}
                        >
                          <div
                            style={{
                              padding: 10,
                              borderRadius: 8,
                              background: 'rgba(17, 25, 39, 0.8)',
                              border: '1px solid rgba(255,255,255,0.07)',
                            }}
                          >
                            <div style={{ fontSize: 10, color: '#94A3B8' }}>Baseline</div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: '#F8FAFC' }}>
                              ₹{m.simulationCard.baselineCostInr.toLocaleString('en-IN')}
                            </div>
                            <div style={{ fontSize: 11, color: '#C4A068' }}>
                              {m.simulationCard.baselineKwh} kWh
                            </div>
                          </div>

                          <div
                            style={{
                              padding: 10,
                              borderRadius: 8,
                              background: 'rgba(17, 25, 39, 0.8)',
                              border: '1px solid rgba(196, 160, 104, 0.35)',
                            }}
                          >
                            <div style={{ fontSize: 10, color: '#C4A068' }}>Modified What-If</div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: '#F8FAFC' }}>
                              ₹{m.simulationCard.modifiedCostInr.toLocaleString('en-IN')}
                            </div>
                            <div style={{ fontSize: 11, color: '#94A3B8' }}>
                              {m.simulationCard.modifiedKwh} kWh
                            </div>
                          </div>

                          <div
                            style={{
                              padding: 10,
                              borderRadius: 8,
                              background: 'rgba(20, 184, 166, 0.14)',
                              border: '1px solid rgba(45, 212, 191, 0.4)',
                            }}
                          >
                            <div style={{ fontSize: 10, color: '#2DD4BF' }}>Recommended</div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: '#F8FAFC' }}>
                              ₹{m.simulationCard.recommendedCostInr.toLocaleString('en-IN')}
                            </div>
                            <div style={{ fontSize: 11, color: '#2DD4BF' }}>
                              Save ₹{m.simulationCard.monthlySavingsInr}/mo
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Grounded Source Links */}
                    {m.sources && m.sources.length > 0 && (
                      <div
                        style={{
                          marginTop: 10,
                          paddingTop: 10,
                          borderTop: '1px solid rgba(255,255,255,0.08)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        {m.sources.map((src, idx) => (
                          <button
                            key={`${src.document_id}-${idx}`}
                            type="button"
                            onClick={() => {
                              setIsOpen(false);
                              router.push(src.navigation_target || `/documents?highlight=${src.document_id}`);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: 11,
                              color: '#C4A068',
                              background: 'rgba(196, 160, 104, 0.1)',
                              border: 'none',
                              padding: '3px 9px',
                              borderRadius: 6,
                              cursor: 'pointer',
                            }}
                          >
                            <FileText size={11} />
                            {src.document_title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {m.actionCard && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 12,
                        background: 'rgba(14, 165, 233, 0.1)',
                        border: '1px solid rgba(196, 160, 104, 0.3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: '#F8FAFC' }}>
                          {m.actionCard.title}
                        </div>
                        <div style={{ fontSize: 11, color: '#94A3B8' }}>
                          {m.actionCard.description}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setIsOpen(false);
                          router.push('/' + (m.actionCard?.payload?.tab || 'twin'));
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '7px 14px',
                          borderRadius: 999,
                          background: 'linear-gradient(135deg, #C4A068 0%, #14B8A6 100%)',
                          color: '#04070D',
                          border: 'none',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <span>Open</span>
                        <ArrowRight size={12} />
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {isThinking && (
                <div style={{ fontSize: 12, color: '#C4A068', fontFamily: 'var(--font-mono)' }}>
                  Running deterministic Python simulation & retrieving LifeSphere context…
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                borderTop: '1px solid rgba(255,255,255,0.08)',
                padding: '12px 22px',
                background: 'rgba(7, 10, 16, 0.75)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11.5,
                color: '#94A3B8',
              }}
            >
              <span>
                Press <kbd style={{ fontFamily: 'var(--font-mono)', color: '#F8FAFC' }}>ESC</kbd> to close •{' '}
                <button
                  onClick={() => {
                    setIsOpen(false);
                    router.push('/chat');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#C4A068',
                    cursor: 'pointer',
                    fontSize: 11.5,
                    fontWeight: 600,
                  }}
                >
                  Open Full Orbit Workspace →
                </button>
              </span>
              <button
                onClick={() => handleSend()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 14px',
                  borderRadius: 8,
                  background: '#C4A068',
                  color: '#04070D',
                  border: 'none',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <span>Ask Orbit</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
