'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Users,
  Lock,
  Plus,
  Shield,
  UserPlus,
  Trash2,
  Check,
  X,
  Loader2,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useAuthStore } from '@/store/useAuthStore';
import { apiService } from '@/services/apiService';

interface CircleMemberItem {
  id: string;
  circle_id: string;
  user_id?: string | null;
  invite_email: string;
  display_name: string;
  role: string;
  invite_status: string;
}

interface BackendCircle {
  id: string;
  owner_id: string;
  name: string;
  description?: string | null;
  category: string;
  privacy: string;
  created_at: string;
  members: CircleMemberItem[];
}

interface PendingInvite {
  id: string;
  circle_id: string;
  circle_name: string;
  circle_category: string;
  invite_email: string;
  display_name: string;
  invite_status: string;
}

export default function CirclesView() {
  const { addNotification } = useNotificationStore();
  const currentUser = useAuthStore((s) => s.user);
  const [circles, setCircles] = useState<BackendCircle[]>([]);
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedCircle, setSelectedCircle] = useState<BackendCircle | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [newCircleName, setNewCircleName] = useState('');
  const [newCircleCategory, setNewCircleCategory] = useState<'Family' | 'Travel' | 'College'>('Family');
  const [newCircleDesc, setNewCircleDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviting, setInviting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [circleRows, inviteRows] = await Promise.all([
        apiService.getCircles(),
        apiService.getPendingCircleInvitations(),
      ]);
      const list = Array.isArray(circleRows) ? circleRows : [];
      setCircles(list);
      setPendingInvites(Array.isArray(inviteRows) ? inviteRows : []);
      setSelectedCircle((prev) => {
        if (prev) {
          const match = list.find((c: BackendCircle) => c.id === prev.id);
          if (match) return match;
        }
        return list[0] || null;
      });
    } catch {
      setErrorMsg('Unable to load Life Circles from the server. Please verify you are signed in.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCircle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCircleName.trim()) return;
    setCreating(true);
    try {
      const created = await apiService.createCircle({
        name: newCircleName.trim(),
        description: newCircleDesc.trim() || 'Collaborative life circle space.',
        category: newCircleCategory,
        privacy: 'Circle Members',
      });
      setCircles((prev) => [created, ...prev]);
      setSelectedCircle(created);
      setIsCreating(false);
      setNewCircleName('');
      setNewCircleDesc('');
      addNotification({
        type: 'success',
        title: 'Life Circle Created',
        message: `"${created.name}" persisted to PostgreSQL.`,
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Create Failed',
        message: 'Could not create circle.',
        duration: 3500,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCircle || !inviteEmail.trim()) return;
    setInviting(true);
    try {
      const member = await apiService.inviteCircleMember(selectedCircle.id, {
        invite_email: inviteEmail.trim(),
        display_name: inviteName.trim() || undefined,
      });
      setCircles((prev) =>
        prev.map((c) =>
          c.id === selectedCircle.id
            ? {
                ...c,
                members: [
                  ...c.members.filter((m) => m.id !== member.id),
                  member,
                ],
              }
            : c
        )
      );
      setSelectedCircle((prev) =>
        prev && prev.id === selectedCircle.id
          ? { ...prev, members: [...prev.members.filter((m) => m.id !== member.id), member] }
          : prev
      );
      setInviteEmail('');
      setInviteName('');
      setShowInviteForm(false);
      addNotification({
        type: 'success',
        title: 'In-App Invitation Created',
        message: `Pending invitation stored for ${member.invite_email} (in-app workflow, no email sent).`,
        duration: 4500,
      });
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Invitation Error',
        message: err?.message || 'Could not create invitation.',
        duration: 4000,
      });
    } finally {
      setInviting(false);
    }
  };

  const handleAcceptInvite = async (inviteId: string) => {
    try {
      await apiService.acceptCircleInvitation(inviteId);
      await loadData();
      addNotification({
        type: 'success',
        title: 'Invitation Accepted',
        message: 'You are now an accepted member of this circle.',
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Accept Failed',
        message: 'Could not accept invitation.',
        duration: 3500,
      });
    }
  };

  const handleDeclineInvite = async (inviteId: string) => {
    try {
      await apiService.declineCircleInvitation(inviteId);
      setPendingInvites((prev) => prev.filter((i) => i.id !== inviteId));
      addNotification({
        type: 'success',
        title: 'Invitation Declined',
        message: 'Invitation declined.',
        duration: 3000,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Decline Failed',
        message: 'Could not decline invitation.',
        duration: 3500,
      });
    }
  };

  const handleDeleteCircle = async (circleId: string, name: string) => {
    try {
      await apiService.deleteCircle(circleId);
      setCircles((prev) => {
        const next = prev.filter((c) => c.id !== circleId);
        setSelectedCircle(next[0] || null);
        return next;
      });
      addNotification({
        type: 'success',
        title: 'Circle Deleted',
        message: `"${name}" deleted.`,
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Delete Failed',
        message: 'Only the circle owner can delete this circle.',
        duration: 3500,
      });
    }
  };

  return (
    <AppShell activeTab="circles">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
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
        {/* ── 1. ARCHIVAL WALNUT HEADER ── */}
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
          <div style={{ maxWidth: 620 }}>
            <div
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
              <Users size={13} />
              <span>SHARED HOUSEHOLD &amp; SOCIAL SPACES</span>
            </div>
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
              Life Circles
            </h1>
            <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15.5, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
              Selective collaboration for family and travel. Memories, split expenses, and photo pools stay shared—while private IDs and utility vaults remain isolated.
            </p>
          </div>

          <button
            onClick={() => setIsCreating(true)}
            className="ls-btn-gold"
          >
            <Plus size={16} />
            <span>Create New Circle</span>
          </button>
        </section>

        {/* ── CREATE CIRCLE MODAL ── */}
        <AnimatePresence>
          {isCreating && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg-card"
              style={{
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderBottom: '1px solid rgba(255,255,255,0.1)',
                  paddingBottom: 12,
                }}
              >
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 18,
                    fontWeight: 700,
                    color: '#FBF7ED',
                    margin: 0,
                  }}
                >
                  New Shared Life Circle
                </h3>
                <button
                  onClick={() => setIsCreating(false)}
                  style={{
                    fontSize: 12.5,
                    color: '#D8CBB2',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>

              <form
                onSubmit={handleCreateCircle}
                style={{ display: 'flex', flexDirection: 'column', gap: 14, fontSize: 13 }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 14,
                  }}
                >
                  <div>
                    <label
                      style={{
                        fontWeight: 700,
                        color: '#D8CBB2',
                        display: 'block',
                        marginBottom: 6,
                      }}
                    >
                      Circle Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Manali Roadtrip 2026"
                      value={newCircleName}
                      onChange={(e) => setNewCircleName(e.target.value)}
                      style={{
                        width: '100%',
                        background: '#18100B',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: '#FBF7ED',
                        borderRadius: 10,
                        padding: '10px 14px',
                        fontSize: 13.5,
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        fontWeight: 700,
                        color: '#D8CBB2',
                        display: 'block',
                        marginBottom: 6,
                      }}
                    >
                      Category
                    </label>
                    <select
                      value={newCircleCategory}
                      onChange={(e) => setNewCircleCategory(e.target.value as any)}
                      style={{
                        width: '100%',
                        background: '#18100B',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: '#FBF7ED',
                        borderRadius: 10,
                        padding: '10px 14px',
                        fontSize: 13.5,
                        outline: 'none',
                      }}
                    >
                      <option value="Travel">Travel &amp; Trips</option>
                      <option value="Family">Family &amp; Home</option>
                      <option value="College">College &amp; Friends</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    style={{
                      fontWeight: 700,
                      color: '#D8CBB2',
                      display: 'block',
                      marginBottom: 6,
                    }}
                  >
                    Description
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Shared photos, hotel bookings and itinerary splits."
                    value={newCircleDesc}
                    onChange={(e) => setNewCircleDesc(e.target.value)}
                    style={{
                      width: '100%',
                      background: '#18100B',
                      border: '1px solid rgba(255,255,255,0.15)',
                      color: '#FBF7ED',
                      borderRadius: 10,
                      padding: '10px 14px',
                      fontSize: 13.5,
                      outline: 'none',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 6 }}>
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    style={{
                      padding: '9px 16px',
                      background: '#18100B',
                      border: '1px solid rgba(255,255,255,0.14)',
                      color: '#D8CBB2',
                      borderRadius: 10,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Dismiss
                  </button>
                  <button
                    type="submit"
                    style={{
                      padding: '9px 18px',
                      background: '#C4A068',
                      color: '#0C0705',
                      border: 'none',
                      borderRadius: 10,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    Create Circle
                  </button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── 2. CIRCLE SELECTOR RAIL ── */}
        <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 4 }}>
          {circles.map((c) => {
            const active = selectedCircle?.id === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setSelectedCircle(c)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 18px',
                  borderRadius: 14,
                  background: active ? '#241912' : '#18100B',
                  border: active
                    ? '1px solid #C4A068'
                    : '1px solid rgba(255, 255, 255, 0.12)',
                  boxShadow: active ? '0 8px 24px rgba(54, 200, 244, 0.22)' : 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.18s ease',
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: active ? 'rgba(54, 200, 244, 0.2)' : '#18100B',
                    color: active ? '#C4A068' : '#D8CBB2',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 14,
                    fontWeight: 800,
                  }}
                >
                  {c.name.charAt(0)}
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#FBF7ED' }}>{c.name}</div>
                  <div
                    style={{
                      fontSize: 11,
                      color: '#B5A38C',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {c.members.length} members • {c.category}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* ── PENDING IN-APP INVITATIONS FOR CURRENT USER ── */}
        {pendingInvites.length > 0 && (
          <div className="lg-card" style={{ padding: '20px 24px', borderColor: 'rgba(255, 186, 112, 0.42)' }}>
            <div className="lg-meta-label" style={{ color: '#E6CB97', marginBottom: 12 }}>
              PENDING IN-APP CIRCLE INVITATIONS ({pendingInvites.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: '12px 14px',
                    background: '#18100B',
                    borderRadius: 12,
                    border: '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: '#FBF7ED' }}>
                      {inv.circle_name}
                    </div>
                    <div style={{ fontSize: 12, color: '#B5A38C' }}>
                      Category: {inv.circle_category} · Invited as {inv.display_name} ({inv.invite_email})
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => handleAcceptInvite(inv.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '8px 14px',
                        borderRadius: 10,
                        background: '#9DBFA9',
                        color: '#0C0705',
                        border: 'none',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      <Check size={13} />
                      <span>Accept</span>
                    </button>
                    <button
                      onClick={() => handleDeclineInvite(inv.id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '8px 14px',
                        borderRadius: 10,
                        background: '#18100B',
                        color: '#E3B7A0',
                        border: '1px solid rgba(244,63,94,0.35)',
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <X size={13} />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="lg-card" style={{ padding: '40px 24px', textAlign: 'center', color: '#D8CBB2' }}>
            <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 8px', color: '#C4A068' }} />
            Loading Life Circles…
          </div>
        )}

        {!loading && errorMsg && (
          <div className="lg-card" style={{ padding: '32px 24px', textAlign: 'center', color: '#E6CB97' }}>
            {errorMsg}
          </div>
        )}

        {!loading && !errorMsg && circles.length === 0 && (
          <div className="lg-card" style={{ padding: '44px 24px', textAlign: 'center', color: '#D8CBB2' }}>
            <Users size={30} style={{ color: '#C4A068', margin: '0 auto 10px' }} />
            <div style={{ fontSize: 17, fontWeight: 700, color: '#FBF7ED', marginBottom: 6 }}>
              No Life Circles yet
            </div>
            <p style={{ fontSize: 13.5, color: '#B5A38C', margin: 0 }}>
              Create a circle above or accept a pending in-app invitation to collaborate.
            </p>
          </div>
        )}

        {/* ── 3. ACTIVE SHARED LIFE SPACE ── */}
        {!loading && !errorMsg && selectedCircle && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* A. Space Cover & Members Bar */}
            <div className="lg-card" style={{ overflow: 'hidden' }}>
              <div style={{ height: 220, position: 'relative', overflow: 'hidden' }}>
                <img
                  src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80"
                  alt={selectedCircle.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(to top, rgba(8, 13, 22, 0.92) 0%, rgba(8, 13, 22, 0.2) 60%)',
                  }}
                />

                <div
                  style={{
                    position: 'absolute',
                    top: 14,
                    left: 14,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    background: 'rgba(8, 13, 22, 0.86)',
                    border: '1px solid rgba(33, 214, 176, 0.42)',
                    borderRadius: 999,
                    padding: '5px 12px',
                  }}
                >
                  <Shield size={12} style={{ color: '#9DBFA9' }} />
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: '#9DBFA9',
                      textTransform: 'uppercase',
                      letterSpacing: '0.08em',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    Protected Circle Space
                  </span>
                </div>

                <div
                  style={{
                    position: 'absolute',
                    bottom: 18,
                    left: 22,
                    right: 22,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-end',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontSize: 11,
                        fontFamily: 'var(--font-mono)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.1em',
                        color: '#C4A068',
                        fontWeight: 700,
                      }}
                    >
                      {selectedCircle.category} Collective
                    </span>
                    <h2
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 'clamp(1.65rem, 3vw, 2.25rem)',
                        fontWeight: 800,
                        color: '#FBF7ED',
                        lineHeight: 1.1,
                        margin: '4px 0 0',
                      }}
                    >
                      {selectedCircle.name}
                    </h2>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {currentUser?.id === selectedCircle.owner_id && (
                      <>
                        <button
                          onClick={() => setShowInviteForm((v) => !v)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 7,
                            padding: '10px 16px',
                            background: 'linear-gradient(135deg, #C4A068 0%, #9DBFA9 100%)',
                            color: '#0C0705',
                            border: 'none',
                            borderRadius: 10,
                            fontSize: 12.5,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          <UserPlus size={14} />
                          <span>Invite Member</span>
                        </button>
                        <button
                          onClick={() => handleDeleteCircle(selectedCircle.id, selectedCircle.name)}
                          title="Delete circle"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '10px 12px',
                            background: '#18100B',
                            color: '#E3B7A0',
                            border: '1px solid rgba(244, 63, 94, 0.35)',
                            borderRadius: 10,
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {showInviteForm && currentUser?.id === selectedCircle.owner_id && (
                <form
                  onSubmit={handleInviteSubmit}
                  style={{
                    padding: '16px 22px',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    background: '#18100B',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="Invitee email (in-app invite, no email sent)"
                    style={{ padding: '10px 12px', borderRadius: 10, background: '#18100B', border: '1px solid rgba(255,255,255,0.14)', color: '#FBF7ED', fontSize: 13 }}
                  />
                  <input
                    type="text"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Display name (optional)"
                    style={{ padding: '10px 12px', borderRadius: 10, background: '#18100B', border: '1px solid rgba(255,255,255,0.14)', color: '#FBF7ED', fontSize: 13 }}
                  />
                  <button
                    type="submit"
                    disabled={inviting}
                    style={{ padding: '10px 16px', borderRadius: 10, background: '#C4A068', color: '#0C0705', border: 'none', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
                  >
                    {inviting ? 'Sending…' : 'Send In-App Invite'}
                  </button>
                </form>
              )}

              {/* Members & Privacy Row */}
              <div
                style={{
                  padding: '16px 22px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="lg-meta-label">MEMBERS:</span>
                  {selectedCircle.members.map((m) => (
                    <div
                      key={`member-${m.id}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 7,
                        background: '#18100B',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: 999,
                        padding: '4px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#FBF7ED',
                      }}
                    >
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          background: m.invite_status === 'accepted' ? '#C4A068' : '#E6CB97',
                          color: '#0C0705',
                          fontSize: 9,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                        }}
                      >
                        {m.display_name.slice(0, 2).toUpperCase()}
                      </span>
                      <span>{m.display_name}</span>
                      <span
                        style={{
                          fontSize: 10,
                          color: m.invite_status === 'accepted' ? '#9DBFA9' : '#E6CB97',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        ({m.role === 'Admin' ? 'Admin' : m.invite_status})
                      </span>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: '#D8CBB2' }}>
                  <Lock size={13} style={{ color: '#E6CB97' }} />
                  <span>Personal IDs &amp; utility documents remain in your private RLS vault</span>
                </div>
              </div>
            </div>

            {/* B. Circle Details & Privacy Summary */}
            <div className="lg-card" style={{ padding: '22px' }}>
              <div style={{ fontSize: 14.5, color: '#D8CBB2', lineHeight: 1.65 }}>
                {selectedCircle.description || 'Collaborative Life Circle space.'}
              </div>
              <div style={{ marginTop: 12, fontSize: 12, color: '#B5A38C', fontFamily: 'var(--font-mono)' }}>
                Privacy: {selectedCircle.privacy} · In-app membership &amp; explicit invite acceptance enforced.
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </AppShell>
  );
}
