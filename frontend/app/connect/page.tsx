'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  MessageSquare,
  Users,
  ShieldCheck,
  Sparkles,
  Send,
  Image as ImageIcon,
  FileText,
  Mic,
  CheckCheck,
  Lock,
  UserPlus,
  EyeOff,
  Trash2,
  CheckCircle2,
  XCircle,
  Sliders,
  FolderHeart,
  Share2,
  Calendar,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { apiService } from '@/services/apiService';
import { useNotificationStore } from '@/store/useNotificationStore';

interface ThreadMessage {
  id: string;
  circle_id?: string;
  sender: string;
  sender_id: string;
  timestamp: string;
  type: 'TEXT' | 'SHARED_MEMORY_REF' | 'REMINDER_REF';
  text: string;
  shared_memory_id?: string | null;
  status: string;
}

interface ConnectThread {
  id: string;
  type: string;
  title: string;
  is_owner?: boolean;
  participants: Array<{ name: string; ls_id: string; role: string }>;
  unread_count: number;
  messages: ThreadMessage[];
}

export default function LifeSphereConnectPage() {
  const router = useRouter();
  const { addNotification } = useNotificationStore();

  const [threads, setThreads] = useState<ConnectThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [messageInput, setMessageInput] = useState<string>('');
  const [inviteLsId, setInviteLsId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadConnect = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiService.getConnectState();
      const loaded = Array.isArray(res.threads) ? res.threads : [];
      setThreads(loaded);
      setActiveThreadId((prev) =>
        prev && loaded.some((t: ConnectThread) => t.id === prev)
          ? prev
          : loaded[0]?.id || null
      );
    } catch (err: any) {
      setErrorMsg(
        err?.message?.includes('401')
          ? 'Please sign in to access LifeSphere Connect.'
          : 'Unable to load Connect circles.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConnect();
  }, [loadConnect]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !activeThread) return;
    try {
      const newMsg = await apiService.sendConnectMessage(activeThread.id, {
        content: messageInput.trim(),
        message_type: 'TEXT',
      });
      setThreads((prev) =>
        prev.map((t) => (t.id === activeThread.id ? { ...t, messages: [...t.messages, newMsg] } : t))
      );
      setMessageInput('');
    } catch {
      setErrorMsg('Failed to send message.');
    }
  };

  const handleSaveMessageToTimeline = async (messageId: string) => {
    try {
      await apiService.saveConnectMessageToTimeline(messageId);
      addNotification({
        type: 'success',
        title: 'Saved to Timeline',
        message: 'Message saved as a persisted Memory Event in your LifeSphere Timeline.',
        duration: 3500,
      });
    } catch {
      setErrorMsg('Failed to save message to Timeline.');
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteLsId.trim();
    if (!email || !activeThread) return;
    try {
      await apiService.inviteCircleMember(activeThread.id, {
        invite_email: email,
        display_name: email.split('@')[0] || 'Circle Member',
      });
      setInviteLsId('');
      await loadConnect();
      addNotification({
        type: 'success',
        title: 'Circle Invitation Created',
        message: `Pending invitation sent to ${email}. They must sign in and accept it in Circles.`,
        duration: 4000,
      });
    } catch {
      setErrorMsg('Failed to send Circle invitation (only Circle owners can invite by email).');
    }
  };

  return (
    <AppShell activeTab="connect">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingBottom: 48 }}>
        {errorMsg && (
          <div style={{ padding: '12px 16px', borderRadius: 8, background: '#FDF2F0', border: '1px solid rgba(150, 59, 45, 0.35)', color: '#963B2D', fontSize: 13, fontWeight: 600 }}>
            {errorMsg}
          </div>
        )}
        {isLoading && threads.length === 0 && (
          <div style={{ padding: '12px 16px', borderRadius: 8, background: '#EFE6D4', border: '1px solid rgba(156, 122, 71, 0.32)', color: '#9C7A47', fontSize: 13 }}>
            Loading Connect circles…
          </div>
        )}
        {/* ══ 1. ARCHIVAL EDITORIAL HEADER ═══════════════════════════════════ */}
        <section
          className="ls-film-hero"
          style={{
            padding: 'clamp(24px, 3vw, 36px)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 22 }}>
            <div style={{ maxWidth: 740 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: 'rgba(196, 160, 104, 0.14)',
                    border: '1px solid rgba(196, 160, 104, 0.38)',
                    color: '#C4A068',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.07em',
                  }}
                >
                  <MessageSquare size={13} />
                  MODULES 5 &amp; 6 • LIFESPHERE CONNECT &amp; CIRCLES
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: 'rgba(47, 93, 70, 0.25)',
                    border: '1px solid rgba(157, 191, 169, 0.38)',
                    color: '#9DBFA9',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10.5,
                    fontWeight: 700,
                  }}
                >
                  <Lock size={11} />
                  PHONE NUMBERS HIDDEN • ZERO-COPY ASSET REFS
                </span>
              </div>

              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(2.05rem, 3.1vw, 2.85rem)',
                  fontWeight: 600,
                  color: '#FBF7ED',
                  margin: '0 0 12px',
                  lineHeight: 1.1,
                  letterSpacing: '-0.02em',
                }}
              >
                Private Family Circles &amp; Shared Memories
              </h1>
              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15.5, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
                Communicate across 1:1 chats, family household circles, and trip groups using verified private LifeSphere IDs
                (<code>@ls-id</code>) with explicit invitations and membership validation.
              </p>
            </div>

            {/* Private Invite Box */}
            <form
              onSubmit={handleSendInvite}
              style={{
                background: '#0C0705',
                border: '1px solid rgba(196, 160, 104, 0.30)',
                borderRadius: 10,
                padding: 18,
                minWidth: 280,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: '#C4A068', fontWeight: 700 }}>
                INVITE BY VERIFIED @LS-ID (NO PHONE EXPOSED)
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={inviteLsId}
                  onChange={(e) => setInviteLsId(e.target.value)}
                  placeholder="e.g. @cousin.arjun.ls"
                  style={{
                    flex: 1,
                    padding: '9px 12px',
                    borderRadius: 6,
                    background: '#18100B',
                    border: '1px solid rgba(196, 160, 104, 0.28)',
                    color: '#FBF7ED',
                    fontSize: 13,
                  }}
                />
                <button
                  type="submit"
                  className="ls-btn-gold"
                  style={{ padding: '8px 14px' }}
                >
                  <UserPlus size={13} />
                  <span>Invite</span>
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* ══ 2. INTERACTIVE MESSAGING & ZERO-COPY MEMORY SHARING WORKSPACE ═══ */}
        <section className="lg-twin-workspace-grid">
          {/* Left: Conversations & Circles List */}
          <div className="lg-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: '#C4A068', fontWeight: 700, letterSpacing: '0.1em' }}>
              ACTIVE CIRCLES, TRIP GROUPS &amp; DIRECT CHATS
            </div>

            {threads.map((t) => {
              const active = t.id === activeThread?.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveThreadId(t.id)}
                  style={{
                    textAlign: 'left',
                    padding: '14px 16px',
                    borderRadius: 10,
                    background: active ? 'rgba(196, 160, 104, 0.16)' : '#0C0705',
                    border: active ? '1px solid rgba(196, 160, 104, 0.55)' : '1px solid rgba(196, 160, 104, 0.16)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        fontWeight: 700,
                        color: t.type === 'FAMILY_CIRCLE' ? '#9DBFA9' : t.type === 'TRIP_GROUP' ? '#E6CB97' : '#D9A27A',
                      }}
                    >
                      {t.type.replace('_', ' ')}
                    </span>
                    {t.unread_count > 0 && (
                      <span
                        style={{
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: '#C4A068',
                          color: '#18100B',
                          fontSize: 10,
                          fontWeight: 800,
                        }}
                      >
                        {t.unread_count} new
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 15.5, fontWeight: 600, color: '#FBF7ED', fontFamily: 'var(--font-display)' }}>{t.title}</div>
                  <div style={{ fontSize: 11.5, color: '#D8CBB2' }}>
                    {t.participants.map((p) => `${p.name} (${p.ls_id})`).join(' • ')}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Active Conversation & Shared Memory Actions */}
          <div className="lg-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
            {activeThread && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottom: '1px solid rgba(196, 160, 104, 0.18)', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h2 style={{ fontSize: 20, fontWeight: 600, color: '#FBF7ED', margin: 0, fontFamily: 'var(--font-display)' }}>{activeThread.title}</h2>
                    <div style={{ fontSize: 11.5, color: '#D8CBB2', marginTop: 2 }}>
                      Verified Private Circle • Persistent Household Context
                    </div>
                  </div>
                </div>

                {/* Messages Stream */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 380, overflowY: 'auto', paddingRight: 4 }}>
                  {activeThread.messages.length === 0 ? (
                    <div style={{ padding: 16, borderRadius: 8, background: '#0C0705', color: '#D8CBB2', fontSize: 13 }}>
                      No messages in this Circle yet. Send the first message below.
                    </div>
                  ) : (
                    activeThread.messages.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          padding: '14px 16px',
                          borderRadius: 10,
                          background: '#0C0705',
                          border: '1px solid rgba(196, 160, 104, 0.18)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#E6CB97' }}>
                            {m.sender} <span style={{ color: '#D8CBB2', fontWeight: 500 }}>({m.sender_id})</span>
                          </span>
                          <span style={{ fontSize: 11, color: '#D8CBB2', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            {m.timestamp} • <CheckCheck size={12} style={{ color: '#9DBFA9' }} /> {m.status}
                          </span>
                        </div>

                        <div style={{ fontSize: 13.5, color: '#FBF7ED', lineHeight: 1.55 }}>{m.text}</div>
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            onClick={() => handleSaveMessageToTimeline(m.id)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              padding: '4px 10px',
                              borderRadius: 6,
                              background: 'rgba(196, 160, 104, 0.14)',
                              border: '1px solid rgba(196, 160, 104, 0.35)',
                              color: '#E6CB97',
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <FolderHeart size={12} style={{ color: '#C4A068' }} />
                            <span>Save to My Memories</span>
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Message Composer */}
                <form onSubmit={handleSendMessage} style={{ display: 'flex', gap: 10 }}>
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Send message, share document ref, or attach album…"
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: 10,
                      background: '#0C0705',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#FBF7ED',
                      fontSize: 13,
                    }}
                  />
                  <button
                    type="submit"
                    className="ls-btn-gold"
                  >
                    <span>Send</span>
                    <Send size={13} />
                  </button>
                </form>
              </>
            )}
          </div>
        </section>

        {/* ══ 3. MODULE 6: SMART MEMORY SHARING / FACEMATCH MEMORIES ══ */}
        <section
          id="facematch"
          style={{
            background: '#EFE6D4',
            color: '#18100B',
            borderRadius: 12,
            padding: 'clamp(22px, 3vw, 32px)',
            border: '1px solid rgba(110, 82, 52, 0.22)',
          }}
        >
          <div style={{ maxWidth: 740 }}>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700, color: '#9C7A47', letterSpacing: '0.1em', marginBottom: 4 }}>
              MODULE 6 • SMART MEMORY SHARING / FACEMATCH MEMORIES
            </div>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.45rem, 2.2vw, 1.95rem)', fontWeight: 600, color: '#18100B', margin: '0 0 8px' }}>
              Biometric FaceMatch Engine Not Enabled Yet
            </h2>
            <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#4A3A2A', margin: 0, lineHeight: 1.65 }}>
              LifeSphere Connect messaging, Circle invitations, and Timeline memory saving are live and backed by PostgreSQL.
              Opt-in FaceMatch facial recognition and recipient gallery clustering require a dedicated biometric embedding service and are intentionally disabled here rather than simulated.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
