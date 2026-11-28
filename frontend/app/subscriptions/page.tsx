'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingDown, X, AlertTriangle, CreditCard, Plus, Trash2, Loader2 } from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { useNotificationStore } from '@/store/useNotificationStore';
import { apiService } from '@/services/apiService';

interface BackendSubscription {
  id: string;
  name: string;
  category: string;
  monthly_amount: number | string;
  billing_cycle: 'monthly' | 'yearly';
  renewal_date?: string | null;
  last_used_days_ago: number;
  status: 'active' | 'cancelled' | 'paused';
}

function getNormalizedMonthly(sub: BackendSubscription): number {
  const amt = Number(sub.monthly_amount) || 0;
  return sub.billing_cycle === 'yearly' ? amt / 12 : amt;
}

export default function SubscriptionsPage() {
  const { addNotification } = useNotificationStore();
  const [subscriptions, setSubscriptions] = useState<BackendSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dismissedSaving, setDismissedSaving] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Entertainment');
  const [newAmount, setNewAmount] = useState('');
  const [newCycle, setNewCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [newUnusedDays, setNewUnusedDays] = useState('0');
  const [saving, setSaving] = useState(false);

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await apiService.getSubscriptions();
      setSubscriptions(Array.isArray(rows) ? rows : []);
    } catch {
      setErrorMsg('Unable to load subscriptions from the server. Please verify you are signed in.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubscriptions();
  }, [loadSubscriptions]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newAmount);
    if (!newName.trim() || isNaN(amt) || amt < 0) return;
    setSaving(true);
    try {
      const created = await apiService.createSubscription({
        name: newName.trim(),
        category: newCategory,
        monthly_amount: amt,
        billing_cycle: newCycle,
        last_used_days_ago: parseInt(newUnusedDays, 10) || 0,
      });
      setSubscriptions((prev) => [created, ...prev]);
      setNewName('');
      setNewAmount('');
      setNewUnusedDays('0');
      setShowCreate(false);
      addNotification({
        type: 'success',
        title: 'Subscription Added',
        message: `"${created.name}" persisted to PostgreSQL.`,
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Save Failed',
        message: 'Could not save subscription.',
        duration: 3500,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id: string, name: string, annualSaving: number) => {
    try {
      const updated = await apiService.updateSubscription(id, { status: 'cancelled' });
      setSubscriptions((prev) => prev.map((s) => (s.id === id ? updated : s)));
      addNotification({
        type: 'success',
        title: 'Subscription Cancelled',
        message: `${name} marked cancelled. Estimated savings: ₹${Math.round(annualSaving).toLocaleString()}/year.`,
        duration: 4500,
      });
      setDismissedSaving(true);
    } catch {
      addNotification({
        type: 'warning',
        title: 'Update Failed',
        message: `Could not cancel ${name}.`,
        duration: 3500,
      });
    }
  };

  const handleDelete = async (id: string, name: string) => {
    try {
      await apiService.deleteSubscription(id);
      setSubscriptions((prev) => prev.filter((s) => s.id !== id));
      addNotification({
        type: 'success',
        title: 'Subscription Deleted',
        message: `${name} removed.`,
        duration: 3000,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Delete Failed',
        message: `Could not delete ${name}.`,
        duration: 3500,
      });
    }
  };

  const activeSubs = subscriptions.filter((s) => s.status === 'active');
  const totalMonthly = activeSubs.reduce((acc, s) => acc + getNormalizedMonthly(s), 0);
  const unusedSub = activeSubs.find((s) => s.last_used_days_ago > 30);

  return (
    <AppShell activeTab="subscriptions">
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
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 20,
          }}
        >
          <div style={{ maxWidth: 600 }}>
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
              <CreditCard size={13} />
              <span>HOUSEHOLD FINANCIAL INTELLIGENCE</span>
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
              Subscriptions &amp; Recurring
            </h1>
            <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15.5, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
              Automatic recurring fee detection, usage tracking, and proactive cancellation advisor across your household services.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              background: '#0C0705',
              border: '1px solid rgba(196, 160, 104, 0.30)',
              borderRadius: 12,
              padding: '14px 22px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div className="lg-meta-label" style={{ color: '#D8CBB2', marginBottom: 4 }}>
                MONTHLY BURN
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 24,
                  fontWeight: 600,
                  color: '#E6CB97',
                }}
              >
                ₹{Math.round(totalMonthly).toLocaleString()}
              </div>
            </div>
            <div style={{ width: 1, height: 34, background: 'rgba(196, 160, 104, 0.22)' }} />
            <div>
              <div className="lg-meta-label" style={{ color: '#D8CBB2', marginBottom: 4 }}>
                ANNUALIZED
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 24,
                  fontWeight: 600,
                  color: '#FBF7ED',
                }}
              >
                ₹{Math.round(totalMonthly * 12).toLocaleString()}
              </div>
            </div>
            <button
              onClick={() => setShowCreate((v) => !v)}
              className="ls-btn-gold"
            >
              <Plus size={14} />
              <span>Add Plan</span>
            </button>
          </div>
        </section>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="lg-card-light"
            style={{
              padding: '20px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: 12,
            }}
          >
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Plan name (e.g. Netflix)"
              className="ls-input"
            />
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Category"
              className="ls-input"
            />
            <input
              type="number"
              required
              min="0"
              step="0.01"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="Billed amount (₹)"
              className="ls-input"
            />
            <select
              value={newCycle}
              onChange={(e) => setNewCycle(e.target.value as 'monthly' | 'yearly')}
              className="ls-input"
            >
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
            <input
              type="number"
              min="0"
              value={newUnusedDays}
              onChange={(e) => setNewUnusedDays(e.target.value)}
              placeholder="Days since last used"
              className="ls-input"
            />
            <button
              type="submit"
              disabled={saving}
              className="ls-btn-primary"
            >
              {saving ? 'Saving…' : 'Save Plan'}
            </button>
          </form>
        )}

        {/* ── UNUSED PLAN ALERT ── */}
        <AnimatePresence>
          {unusedSub && !dismissedSaving && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
            >
              <div
                className="lg-card"
                style={{
                  padding: '22px 26px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 16,
                  position: 'relative',
                  borderColor: 'rgba(196, 160, 104, 0.45)',
                }}
              >
                <button
                  onClick={() => setDismissedSaving(true)}
                  style={{
                    position: 'absolute',
                    top: 14,
                    right: 14,
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: '#E6CB97',
                  }}
                >
                  <X size={16} />
                </button>
                <div style={{ maxWidth: 520 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <AlertTriangle size={15} style={{ color: '#E6CB97' }} />
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        letterSpacing: '0.1em',
                        textTransform: 'uppercase',
                        color: '#E6CB97',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      UNUSED PLAN DETECTED
                    </span>
                  </div>
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 21,
                      fontWeight: 600,
                      color: '#FBF7ED',
                      margin: '0 0 6px',
                    }}
                  >
                    {unusedSub.name}
                  </h3>
                  <p style={{ fontFamily: 'var(--font-prose)', fontSize: 14, color: '#D8CBB2', lineHeight: 1.6, margin: 0 }}>
                    No activity logged in the last{' '}
                    <strong style={{ color: '#FBF7ED' }}>{unusedSub.last_used_days_ago} days</strong>. Cancel now to save{' '}
                    <strong style={{ color: '#E6CB97' }}>
                      ₹{Math.round(getNormalizedMonthly(unusedSub) * 12).toLocaleString()}/year
                    </strong>
                    .
                  </p>
                </div>
                <div>
                  <button
                    onClick={() =>
                      handleCancel(
                        unusedSub.id,
                        unusedSub.name,
                        getNormalizedMonthly(unusedSub) * 12
                      )
                    }
                    className="ls-btn-gold"
                  >
                    Cancel Plan (Save ₹{Math.round(getNormalizedMonthly(unusedSub) * 12).toLocaleString()})
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── ACTIVE PLANS LIST ── */}
        <div>
          <div className="lg-meta-label" style={{ color: '#9C7A47', marginBottom: 14 }}>
            TRACKED RECURRING PLANS ({subscriptions.length})
          </div>

          {loading ? (
            <div className="lg-card-light" style={{ padding: '40px 24px', textAlign: 'center', color: '#6F5F4A' }}>
              <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 8px', color: '#9C7A47' }} />
              Loading subscriptions…
            </div>
          ) : errorMsg ? (
            <div className="lg-card-light" style={{ padding: '32px 24px', textAlign: 'center', color: '#963B2D' }}>
              {errorMsg}
            </div>
          ) : (
          <div className="lg-card-light" style={{ overflow: 'hidden' }}>
            <AnimatePresence mode="popLayout">
              {subscriptions.map((sub, i) => {
                const monthlyNorm = getNormalizedMonthly(sub);
                return (
                <motion.div
                  key={sub.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '18px 22px',
                    borderTop: i > 0 ? '1px solid rgba(110, 82, 52, 0.14)' : 'none',
                    gap: 16,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        background: '#18100B',
                        border: '1px solid rgba(196, 160, 104, 0.42)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-display)',
                        fontSize: 19,
                        fontWeight: 600,
                        color: '#C4A068',
                      }}
                    >
                      {sub.name.charAt(0)}
                    </div>
                    <div>
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 18,
                          fontWeight: 600,
                          color: '#18100B',
                          marginBottom: 4,
                        }}
                      >
                        {sub.name}{' '}
                        <span style={{ fontSize: 11, color: sub.status === 'active' ? '#2F5D46' : '#9A6324', fontFamily: 'var(--font-mono)', marginLeft: 6 }}>
                          [{sub.status.toUpperCase()}]
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12,
                          color: '#6F5F4A',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        <span>{sub.category} · {sub.billing_cycle}</span>
                        <span>•</span>
                        <span
                          style={{
                            color: sub.last_used_days_ago > 30 ? '#963B2D' : '#2F5D46',
                            fontWeight: 700,
                          }}
                        >
                          Used {sub.last_used_days_ago}d ago
                        </span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{ textAlign: 'right' }}>
                      <div
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 17,
                          fontWeight: 700,
                          color: '#18100B',
                        }}
                      >
                        ₹{Number(sub.monthly_amount).toLocaleString()}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: '#6F5F4A',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {sub.billing_cycle === 'yearly' ? `/year (₹${Math.round(monthlyNorm)}/mo)` : '/month'}
                      </div>
                    </div>
                    {sub.status === 'active' && (
                      <button
                        onClick={() =>
                          handleCancel(sub.id, sub.name, monthlyNorm * 12)
                        }
                        className="ls-btn-secondary"
                        style={{ padding: '7px 14px', fontSize: 12 }}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(sub.id, sub.name)}
                      title="Delete subscription"
                      style={{
                        padding: '8px 10px',
                        background: '#FBF7ED',
                        border: '1px solid rgba(150, 59, 45, 0.34)',
                        borderRadius: 4,
                        color: '#963B2D',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </motion.div>
              );
              })}
            </AnimatePresence>

            {subscriptions.length === 0 && (
              <div
                style={{
                  padding: '48px 20px',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <TrendingDown size={32} style={{ color: '#9C7A47' }} />
                <div style={{ fontSize: 19, fontWeight: 600, color: '#18100B', fontFamily: 'var(--font-display)' }}>
                  No tracked subscriptions
                </div>
                <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#6F5F4A', margin: 0 }}>
                  Click &ldquo;Add Plan&rdquo; above to track recurring bills and subscriptions.
                </p>
              </div>
            )}
          </div>
          )}
        </div>
      </motion.div>
    </AppShell>
  );
}
