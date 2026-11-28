'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Clock, CheckCircle, BellRing, Plus, Trash2, Loader2 } from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { useNotificationStore } from '@/store/useNotificationStore';
import { apiService } from '@/services/apiService';

interface BackendReminder {
  id: string;
  user_id: string;
  document_id?: string | null;
  title: string;
  reminder_type: 'warranty_expiration' | 'bill_due' | 'document_renewal' | 'custom';
  due_date: string;
  status: 'pending' | 'triggered' | 'completed' | 'snoozed';
}

const FILTERS = ['All', 'Bills', 'Documents', 'Warranties', 'Personal', 'Completed'];

function mapReminderCategory(type: BackendReminder['reminder_type']): string {
  switch (type) {
    case 'bill_due':
      return 'Bills';
    case 'document_renewal':
      return 'Documents';
    case 'warranty_expiration':
      return 'Warranties';
    default:
      return 'Personal';
  }
}

function getGroupMeta(dueIso: string, status: BackendReminder['status']) {
  if (status === 'completed') {
    return { key: 'COMPLETED', label: 'Resolved obligations', urgent: false };
  }
  const due = new Date(dueIso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startDue = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const diffDays = Math.round((startDue - startToday) / 86400000);
  const formatted = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  if (diffDays < 0) return { key: 'OVERDUE', label: `Due ${formatted}`, urgent: true };
  if (diffDays === 0) return { key: 'TODAY', label: formatted, urgent: true };
  if (diffDays === 1) return { key: 'TOMORROW', label: formatted, urgent: false };
  return { key: 'UPCOMING', label: 'Scheduled horizon', urgent: false };
}

export default function UpcomingPage() {
  const { addNotification } = useNotificationStore();
  const [reminders, setReminders] = useState<BackendReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<BackendReminder['reminder_type']>('bill_due');
  const [newDueDate, setNewDueDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [submitting, setSubmitting] = useState(false);

  const loadReminders = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiService.getReminders();
      setReminders(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setErrorMsg('Unable to load reminders from the server. Please verify you are signed in.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReminders();
  }, [loadReminders]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSubmitting(true);
    try {
      const isoDate = new Date(newDueDate).toISOString();
      const created = await apiService.createReminder({
        title: newTitle.trim(),
        reminder_type: newType,
        due_date: isoDate,
        status: 'pending',
      });
      setReminders((prev) => [...prev, created].sort((a, b) => a.due_date.localeCompare(b.due_date)));
      setNewTitle('');
      setShowCreate(false);
      addNotification({
        type: 'success',
        title: 'Reminder Saved',
        message: `"${created.title}" persisted to your schedule.`,
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Save Failed',
        message: 'Could not create reminder. Check connection or session.',
        duration: 4000,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (id: string, title: string) => {
    try {
      const updated = await apiService.updateReminder(id, { status: 'completed' });
      setReminders((prev) => prev.map((r) => (r.id === id ? updated : r)));
      addNotification({
        type: 'success',
        title: 'Obligation Resolved',
        message: `"${title}" marked completed.`,
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Update Failed',
        message: `Could not complete "${title}".`,
        duration: 3500,
      });
    }
  };

  const handleSnooze = async (item: BackendReminder) => {
    try {
      const nextDue = new Date(new Date(item.due_date).getTime() + 2 * 86400000).toISOString();
      const updated = await apiService.updateReminder(item.id, {
        status: 'snoozed',
        due_date: nextDue,
      });
      setReminders((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
      addNotification({
        type: 'warning',
        title: 'Deferred 2 Days',
        message: `Reminder snoozed 2 days for "${item.title}".`,
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Snooze Failed',
        message: `Could not snooze "${item.title}".`,
        duration: 3500,
      });
    }
  };

  const handleDelete = async (id: string, title: string) => {
    try {
      await apiService.deleteReminder(id);
      setReminders((prev) => prev.filter((r) => r.id !== id));
      addNotification({
        type: 'success',
        title: 'Reminder Deleted',
        message: `"${title}" removed.`,
        duration: 3000,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Delete Failed',
        message: `Could not delete "${title}".`,
        duration: 3500,
      });
    }
  };

  const visible = reminders.filter((i) => {
    const cat = mapReminderCategory(i.reminder_type);
    if (activeFilter === 'Completed') return i.status === 'completed';
    if (i.status === 'completed') return false;
    return activeFilter === 'All' || cat === activeFilter;
  });

  const groups: Record<string, { label: string; urgent: boolean; items: BackendReminder[] }> = {};
  for (const item of visible) {
    const meta = getGroupMeta(item.due_date, item.status);
    if (!groups[meta.key]) groups[meta.key] = { label: meta.label, urgent: meta.urgent, items: [] };
    groups[meta.key].items.push(item);
  }
  const groupKeys = Object.keys(groups);

  return (
    <AppShell activeTab="upcoming">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
          paddingBottom: 56,
          fontFamily: 'var(--font-sans)',
          color: '#18100B',
        }}
      >
        {/* ── ARCHIVAL WALNUT HEADER ── */}
        <section
          className="ls-film-hero"
          style={{
            padding: '28px 30px',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: 20,
              paddingBottom: 20,
              borderBottom: '1px solid rgba(196, 160, 104, 0.20)',
            }}
          >
            <div style={{ maxWidth: 620 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '4px 12px',
                  borderRadius: 999,
                  background: 'rgba(196, 160, 104, 0.14)',
                  border: '1px solid rgba(196, 160, 104, 0.38)',
                  color: '#C4A068',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.11em',
                  textTransform: 'uppercase',
                  fontFamily: 'var(--font-mono)',
                  marginBottom: 12,
                }}
              >
                <BellRing size={13} />
                <span>TIME HORIZON &amp; HOUSEHOLD OBLIGATIONS</span>
              </span>
              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(2.05rem, 3.3vw, 2.85rem)',
                  fontWeight: 600,
                  color: '#FBF7ED',
                  lineHeight: 1.08,
                  letterSpacing: '-0.02em',
                  margin: '0 0 10px',
                }}
              >
                Upcoming Horizon
              </h1>
              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15.5, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
                A chronological time stream of electricity invoices, document renewals, and recurring household obligations.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div
                style={{
                  background: '#0C0705',
                  border: '1px solid rgba(196, 160, 104, 0.35)',
                  borderRadius: 999,
                  padding: '8px 18px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono)',
                  color: '#E6CB97',
                }}
              >
                {visible.length} obligations
              </div>
              <button
                onClick={() => setShowCreate((v) => !v)}
                className="ls-btn-gold"
              >
                <Plus size={14} />
                <span>New Reminder</span>
              </button>
            </div>
          </div>

          {showCreate && (
            <form
              onSubmit={handleCreate}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 12,
                paddingTop: 18,
                paddingBottom: 14,
                borderBottom: '1px solid rgba(196, 160, 104, 0.18)',
              }}
            >
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Reminder title (e.g. BESCOM Bill Due)"
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#0C0705',
                  border: '1px solid rgba(196, 160, 104, 0.32)',
                  color: '#FBF7ED',
                  fontSize: 13.5,
                }}
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as BackendReminder['reminder_type'])}
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#0C0705',
                  border: '1px solid rgba(196, 160, 104, 0.32)',
                  color: '#FBF7ED',
                  fontSize: 13.5,
                }}
              >
                <option value="bill_due">Bill Due</option>
                <option value="document_renewal">Document Renewal</option>
                <option value="warranty_expiration">Warranty Expiration</option>
                <option value="custom">Personal</option>
              </select>
              <input
                type="datetime-local"
                required
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                style={{
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#0C0705',
                  border: '1px solid rgba(196, 160, 104, 0.32)',
                  color: '#FBF7ED',
                  fontSize: 13.5,
                }}
              />
              <button
                type="submit"
                disabled={submitting}
                className="ls-btn-gold"
              >
                {submitting ? 'Saving…' : 'Save Reminder'}
              </button>
            </form>
          )}

          {/* Filter Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 18 }}>
            {FILTERS.map((f) => {
              const active = activeFilter === f;
              return (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  style={{
                    padding: '8px 16px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: active ? 700 : 600,
                    background: active ? '#C4A068' : 'rgba(251, 247, 237, 0.05)',
                    color: active ? '#18100B' : '#D8CBB2',
                    border: active
                      ? '1px solid #C4A068'
                      : '1px solid rgba(196, 160, 104, 0.22)',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                  }}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </section>

        {/* ── TIMELINE HORIZON STREAM ── */}
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 32 }}>
          {visible.length > 0 && (
            <div
              style={{
                position: 'absolute',
                left: 7,
                top: 8,
                bottom: 8,
                width: 2,
                background: 'linear-gradient(to bottom, #963B2D 0%, #C4A068 55%, rgba(110, 82, 52, 0.25) 100%)',
              }}
            />
          )}

          {loading && (
            <div className="lg-card-light" style={{ padding: '40px 24px', textAlign: 'center', color: '#6F5F4A' }}>
              <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 8px', color: '#9C7A47' }} />
              Loading persisted reminders…
            </div>
          )}

          {!loading && errorMsg && (
            <div className="lg-card-light" style={{ padding: '32px 24px', textAlign: 'center', color: '#963B2D' }}>
              {errorMsg}
            </div>
          )}

          <AnimatePresence mode="popLayout">
            {!loading && !errorMsg && groupKeys.map((key) => {
              const group = groups[key];
              if (!group || group.items.length === 0) return null;
              const isToday = key === 'TODAY' || key === 'OVERDUE';
              const isUrgent = group.urgent;

              return (
                <motion.div
                  key={key}
                  layout
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{
                    position: 'relative',
                    paddingLeft: 34,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                  }}
                >
                  {/* Node */}
                  <span
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: 4,
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      background: '#F5EFE2',
                      border: `3px solid ${isUrgent ? '#963B2D' : '#C4A068'}`,
                      boxShadow: `0 0 10px ${isUrgent ? 'rgba(150, 59, 45, 0.45)' : 'rgba(196, 160, 104, 0.45)'}`,
                    }}
                  />

                  {/* Group Header */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 19,
                        fontWeight: 600,
                        color: '#18100B',
                        letterSpacing: '0.01em',
                      }}
                    >
                      {key}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        fontFamily: 'var(--font-mono)',
                        color: '#6F5F4A',
                      }}
                    >
                      {group.label}
                    </span>
                    {isToday && (
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: '#963B2D',
                          background: 'rgba(150, 59, 45, 0.10)',
                          border: '1px solid rgba(150, 59, 45, 0.34)',
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        Action Required Today
                      </span>
                    )}
                  </div>

                  {/* Cards */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {group.items.map((item) => (
                      <motion.div
                        key={item.id}
                        layout
                        className="lg-card-light"
                        style={{
                          padding: '18px 20px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 16,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: 14,
                            flex: 1,
                            minWidth: 0,
                          }}
                        >
                          <span
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              background: isUrgent ? '#963B2D' : '#C4A068',
                              marginTop: 6,
                              flexShrink: 0,
                            }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 10,
                                flexWrap: 'wrap',
                                marginBottom: 4,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  letterSpacing: '0.08em',
                                  textTransform: 'uppercase',
                                  color: '#9C7A47',
                                  background: '#EFE6D4',
                                  border: '1px solid rgba(156, 122, 71, 0.34)',
                                  padding: '3px 9px',
                                  borderRadius: 999,
                                  fontFamily: 'var(--font-mono)',
                                }}
                              >
                                {mapReminderCategory(item.reminder_type)}
                              </span>
                              <span
                                style={{
                                  fontFamily: 'var(--font-display)',
                                  fontSize: 18,
                                  fontWeight: 600,
                                  color: '#18100B',
                                }}
                              >
                                {item.title}
                              </span>
                            </div>
                            <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#6F5F4A', lineHeight: 1.55, margin: 0 }}>
                              Due {new Date(item.due_date).toLocaleString()} · Status: {item.status}
                            </p>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                          {item.status !== 'completed' && (
                            <>
                              <button
                                onClick={() => handleAction(item.id, item.title)}
                                className="ls-btn-primary"
                                style={{ padding: '8px 14px' }}
                              >
                                <Check size={13} style={{ color: '#C4A068' }} />
                                <span>Complete</span>
                              </button>
                              <button
                                onClick={() => handleSnooze(item)}
                                className="ls-btn-secondary"
                                style={{ padding: '8px 12px' }}
                                title="Snooze 2 days"
                              >
                                <Clock size={14} />
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => handleDelete(item.id, item.title)}
                            style={{
                              padding: '8px 12px',
                              background: '#FBF7ED',
                              border: '1px solid rgba(150, 59, 45, 0.34)',
                              borderRadius: 4,
                              color: '#963B2D',
                              cursor: 'pointer',
                            }}
                            title="Delete reminder"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {!loading && !errorMsg && visible.length === 0 && (
            <div
              className="lg-card-light"
              style={{
                padding: '48px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <CheckCircle size={32} style={{ color: '#2F5D46' }} />
              <div style={{ fontSize: 19, fontWeight: 600, color: '#18100B', fontFamily: 'var(--font-display)' }}>
                All clear on the horizon
              </div>
              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#6F5F4A', margin: 0 }}>
                No scheduled obligations matching your current filter.
              </p>
            </div>
          )}
        </div>
      </motion.div>
    </AppShell>
  );
}
