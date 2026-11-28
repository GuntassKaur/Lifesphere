'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, ArrowRight, Send, Cpu, FileText, Sliders, Plus } from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { useOrbitStore } from '@/store/useOrbitStore';
import { ProvenanceBadge } from '@/components/ui/LifeGridPrimitives';
import { GoldOrbPulse } from '@/components/motion/MotionContainer';

export default function OrbitPage() {
  const { messages, isThinking, sendMessage, loadHistory, startNewConversation } = useOrbitStore();
  const [input, setInput] = useState('');
  const router = useRouter();
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const suggestedPrompts = [
    'What happens if I run my AC two additional hours?',
    'How much can I reasonably save this month?',
    'Where are my winter jackets stored?',
    'Share only matched photographs with my family member',
    'Find available books on ReHome',
    'Why is my projected electricity bill higher across tariff slabs?',
  ];

  const handleSend = (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim()) return;
    sendMessage(query, (tab) => router.push('/' + tab));
    setInput('');
  };

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, isThinking]);

  return (
    <AppShell activeTab="chat">
      <div
        style={{
          maxWidth: 920,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 'calc(100vh - 140px)',
          justifyContent: 'space-between',
          gap: 20,
        }}
      >
        {/* Top OS Assistant Header */}
        <div
          className="ls-film-hero"
          style={{
            padding: '22px 26px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <GoldOrbPulse size={44} />
            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  color: '#C4A068',
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                }}
              >
                LIFESPHERE • ORBIT AI ECOSYSTEM CO-PILOT
              </div>
              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.55rem, 2.5vw, 2.15rem)',
                  fontWeight: 600,
                  color: '#FBF7ED',
                  margin: '2px 0 0',
                  letterSpacing: '-0.015em',
                }}
              >
                Personal, GRIDMIND, Safe-to-Save & Space Intelligence
              </h1>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={startNewConversation}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 14px',
                borderRadius: 8,
                background: 'rgba(251, 247, 237, 0.08)',
                border: '1px solid rgba(196, 160, 104, 0.28)',
                color: '#FBF7ED',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Plus size={14} style={{ color: '#C4A068' }} />
              <span>New Chat</span>
            </button>
            <button
              onClick={() => router.push('/twin')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '9px 15px',
                borderRadius: 8,
                background: 'rgba(196, 160, 104, 0.16)',
                border: '1px solid rgba(196, 160, 104, 0.42)',
                color: '#E6CB97',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Sliders size={14} />
              <span>Open What-If Simulator</span>
            </button>
          </div>
        </div>

        {/* Suggested Prompts Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 10,
          }}
        >
          {suggestedPrompts.map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleSend(prompt)}
              className="lg-card-light"
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                color: '#18100B',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span>{prompt}</span>
              <ArrowRight size={13} style={{ color: '#9C7A47', flexShrink: 0 }} />
            </button>
          ))}
        </div>

        {/* Conversation Thread */}
        <div
          ref={threadRef}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            overflowY: 'auto',
            paddingRight: 4,
          }}
        >
          <AnimatePresence initial={false}>
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                style={{
                  display: 'flex',
                  justifyContent: m.sender === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                <div
                  style={{
                    maxWidth: '86%',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: m.sender === 'user' ? '#6F5F4A' : '#9C7A47',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {m.sender === 'user' ? 'You' : 'Orbit AI • Grounded Response'} • {m.timestamp}
                  </div>

                  <div
                    style={{
                      padding: '16px 18px',
                      borderRadius: 10,
                      background:
                        m.sender === 'user'
                          ? 'linear-gradient(135deg, #241912 0%, #18100B 100%)'
                          : '#FBF7ED',
                      border:
                        m.sender === 'user'
                          ? '1px solid rgba(196, 160, 104, 0.45)'
                          : '1px solid rgba(110, 82, 52, 0.22)',
                      color: m.sender === 'user' ? '#FBF7ED' : '#18100B',
                      fontSize: 14,
                      lineHeight: 1.68,
                      whiteSpace: 'pre-line',
                      boxShadow: '0 6px 18px rgba(24, 16, 11, 0.06)',
                    }}
                  >
                    {m.text}

                    {/* Embedded Deterministic Simulation Result */}
                    {m.simulationCard && (
                      <div
                        style={{
                          marginTop: 14,
                          padding: 16,
                          borderRadius: 10,
                          background: '#18100B',
                          border: '1px solid rgba(196, 160, 104, 0.38)',
                          color: '#FBF7ED',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 12,
                            flexWrap: 'wrap',
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 700,
                              color: '#E6CB97',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Cpu size={14} />
                            {m.simulationCard.scenarioTitle} ({m.simulationCard.tariffName})
                          </span>
                          <ProvenanceBadge origin={m.simulationCard.dataOrigin} />
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                            gap: 10,
                          }}
                        >
                          <div
                            style={{
                              padding: 12,
                              borderRadius: 8,
                              background: '#241912',
                              border: '1px solid rgba(196, 160, 104, 0.18)',
                            }}
                          >
                            <div style={{ fontSize: 10.5, color: '#D8CBB2' }}>Baseline Scenario</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: '#FBF7ED', marginTop: 2 }}>
                              ₹{m.simulationCard.baselineCostInr.toLocaleString('en-IN')}/mo
                            </div>
                            <div style={{ fontSize: 11.5, color: '#C4A068' }}>
                              {m.simulationCard.baselineKwh} kWh
                            </div>
                          </div>

                          <div
                            style={{
                              padding: 12,
                              borderRadius: 8,
                              background: '#241912',
                              border: '1px solid rgba(196, 160, 104, 0.42)',
                            }}
                          >
                            <div style={{ fontSize: 10.5, color: '#E6CB97' }}>Modified What-If</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: '#FBF7ED', marginTop: 2 }}>
                              ₹{m.simulationCard.modifiedCostInr.toLocaleString('en-IN')}/mo
                            </div>
                            <div style={{ fontSize: 11.5, color: '#D8CBB2' }}>
                              {m.simulationCard.modifiedKwh} kWh ({m.simulationCard.deltaCostInr >= 0 ? `+₹${m.simulationCard.deltaCostInr}` : `-₹${Math.abs(m.simulationCard.deltaCostInr)}`})
                            </div>
                          </div>

                          <div
                            style={{
                              padding: 12,
                              borderRadius: 8,
                              background: 'rgba(47, 93, 70, 0.25)',
                              border: '1px solid rgba(157, 191, 169, 0.45)',
                            }}
                          >
                            <div style={{ fontSize: 10.5, color: '#9DBFA9' }}>Recommended Plan</div>
                            <div style={{ fontSize: 18, fontWeight: 700, color: '#FBF7ED', marginTop: 2 }}>
                              ₹{m.simulationCard.recommendedCostInr.toLocaleString('en-IN')}/mo
                            </div>
                            <div style={{ fontSize: 11.5, color: '#9DBFA9' }}>
                              Save ₹{m.simulationCard.monthlySavingsInr}/mo
                            </div>
                          </div>
                        </div>

                        {m.simulationCard.evidence.length > 0 && (
                          <div
                            style={{
                              marginTop: 10,
                              paddingTop: 10,
                              borderTop: '1px solid rgba(196, 160, 104, 0.16)',
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: 6,
                            }}
                          >
                            {m.simulationCard.evidence.map((ev, idx) => (
                              <span
                                key={idx}
                                style={{
                                  fontSize: 10.5,
                                  fontFamily: 'var(--font-mono)',
                                  padding: '3px 8px',
                                  borderRadius: 6,
                                  background: 'rgba(196, 160, 104, 0.14)',
                                  color: '#E6CB97',
                                }}
                              >
                                {ev}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Source Citations (Clickable Deep Links) */}
                    {m.sources && m.sources.length > 0 && (
                      <div
                        style={{
                          marginTop: 10,
                          paddingTop: 10,
                          borderTop: m.sender === 'user' ? '1px solid rgba(196, 160, 104, 0.2)' : '1px solid rgba(110, 82, 52, 0.14)',
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        {m.sources.map((src, idx) => (
                          <Link
                            key={`${src.document_id}-${idx}`}
                            href={src.navigation_target || `/documents?highlight=${src.document_id}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              fontSize: 11,
                              color: m.sender === 'user' ? '#E6CB97' : '#9C7A47',
                              background: m.sender === 'user' ? 'rgba(196, 160, 104, 0.16)' : '#EFE6D4',
                              border: '1px solid rgba(156, 122, 71, 0.30)',
                              padding: '3px 9px',
                              borderRadius: 6,
                              textDecoration: 'none',
                              fontWeight: 600,
                            }}
                          >
                            <FileText size={11} />
                            <span>{src.document_title}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                    {m.sender === 'orbit' && m.groundingStatus && (
                      <div style={{ marginTop: 8, fontSize: 10, fontFamily: 'var(--font-mono)', color: '#6F5F4A' }}>
                        {m.groundingStatus === 'GROUNDED_IN_VAULT'
                          ? 'RETRIEVED VAULT FACTS + AI EXPLANATION'
                          : m.groundingStatus === 'NO_MATCHING_VAULT_DATA'
                            ? 'NO MATCHING VAULT RECORDS'
                            : m.groundingStatus === 'AI_QUOTA_EXHAUSTED'
                              ? 'GEMINI API QUOTA EXHAUSTED — SHOWING RETRIEVED VAULT FACTS'
                              : m.groundingStatus === 'CONVERSATIONAL'
                                ? 'ORBIT CONVERSATIONAL ASSISTANT'
                                : m.groundingStatus}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isThinking && (
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 8,
                background: '#EFE6D4',
                border: '1px solid rgba(156, 122, 71, 0.35)',
                color: '#9C7A47',
                fontSize: 12,
                fontFamily: 'var(--font-mono)',
              }}
            >
              Executing deterministic Python simulation & retrieving LifeSphere context…
            </div>
          )}
        </div>

        {/* Input Composer */}
        <div
          className="lg-card"
          style={{
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <input
            type="text"
            value={input}
            disabled={isThinking}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isThinking) handleSend();
            }}
            placeholder="Ask Orbit AI: 'What happens if I run my AC for two extra hours every day?'"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              color: '#FBF7ED',
              fontSize: 14,
              outline: 'none',
            }}
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || isThinking}
            className="ls-btn-gold"
          >
            <span>Send</span>
            <Send size={13} />
          </button>
        </div>
      </div>
    </AppShell>
  );
}
