'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Repeat,
  Gift,
  ShoppingBag,
  HandHeart,
  Sparkles,
  MapPin,
  MessageSquare,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Flag,
  CheckCircle2,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { apiService } from '@/services/apiService';
import { useNotificationStore } from '@/store/useNotificationStore';

interface RehomeListing {
  id: string;
  title: string;
  activity_type: 'SWAP' | 'SELL' | 'GIVE_AWAY' | 'REQUEST';
  category: string;
  occasion: string;
  condition: string;
  suggested_price_inr: number;
  neighbourhood: string;
  seller_name: string;
  status: 'AVAILABLE' | 'RESERVED' | 'COMPLETED' | 'CANCELLED';
  is_owner?: boolean;
}

export default function ReHomeMarketplacePage() {
  const router = useRouter();
  const { addNotification } = useNotificationStore();

  const [listings, setListings] = useState<RehomeListing[]>([]);
  const [occasions, setOccasions] = useState<string[]>([
    'All Occasions',
    'Everyday Reuse',
    'Seasonal Decluttering',
    'House Shifting',
    'Diwali',
    'Eid',
    'Christmas',
    'Raksha Bandhan',
    'Birthdays',
    'Weddings',
    'Corporate Gifting',
    'Housewarming',
  ]);
  const [selectedOccasion, setSelectedOccasion] = useState<string>('All Occasions');
  const [selectedActivity, setSelectedActivity] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Safe Categories');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Listing Form
  const [newTitle, setNewTitle] = useState<string>('');
  const [newActivity, setNewActivity] = useState<'SWAP' | 'SELL' | 'GIVE_AWAY' | 'REQUEST'>('SWAP');
  const [newCategory, setNewCategory] = useState<string>('Unopened Non-Food Gifts');
  const [newOccasion, setNewOccasion] = useState<string>('Everyday Reuse');
  const [newPrice, setNewPrice] = useState<string>('1500');

  const loadListings = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiService.getRehomeListings();
      setListings(Array.isArray(res.listings) ? res.listings : []);
      if (Array.isArray(res.occasions)) setOccasions(res.occasions);
    } catch (err: any) {
      setErrorMsg(
        err?.message?.includes('401')
          ? 'Please sign in to view and publish ReHome listings.'
          : 'Unable to load ReHome listings.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      await apiService.createRehomeListing({
        title: newTitle.trim(),
        activity_type: newActivity,
        category: newCategory,
        occasion: newOccasion,
        suggested_price_inr: newActivity === 'GIVE_AWAY' || newActivity === 'REQUEST' ? 0 : Number(newPrice) || 0,
      });
      setNewTitle('');
      await loadListings();
      addNotification({
        type: 'success',
        title: 'ReHome Listing Published',
        message: `Published under ${newCategory} (${newActivity}).`,
        duration: 3500,
      });
    } catch {
      setErrorMsg('Failed to publish ReHome listing.');
    }
  };

  const handleStatusChange = async (id: string, nextStatus: RehomeListing['status']) => {
    try {
      await apiService.updateRehomeListingStatus(id, nextStatus);
      await loadListings();
      addNotification({
        type: 'success',
        title: `Listing Marked ${nextStatus}`,
        message: `Exchange status updated to ${nextStatus}.`,
        duration: 3000,
      });
    } catch {
      setErrorMsg('Failed to update listing status.');
    }
  };

  const handleDeleteListing = async (id: string) => {
    try {
      await apiService.deleteRehomeListing(id);
      await loadListings();
    } catch {
      setErrorMsg('Failed to delete listing.');
    }
  };

  const filtered = listings.filter((item) => {
    const matchOcc = selectedOccasion === 'All Occasions' || item.occasion === selectedOccasion;
    const matchAct = selectedActivity === 'ALL' || item.activity_type === selectedActivity;
    const matchCat = selectedCategory === 'All Safe Categories' || item.category === selectedCategory;
    return matchOcc && matchAct && matchCat;
  });

  return (
    <AppShell activeTab="rehome">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingBottom: 48 }}>
        {/* ══ 1. EDITORIAL HEADER (DARK WALNUT & ANTIQUE GOLD REHOME) ═══════ */}
        <section
          className="ls-film-hero"
          style={{
            padding: 'clamp(24px, 3vw, 36px)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 22 }}>
            <div style={{ maxWidth: 740 }}>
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
                  marginBottom: 12,
                }}
              >
                <Repeat size={13} />
                MODULE 7 • REHOME — YEAR-ROUND COMMUNITY REUSE MARKETPLACE
              </span>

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
                Swap, Sell, Give Away &amp; Request Unused Belongings All Year Round.
              </h1>
              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15.5, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
                Connected directly to <strong>Space Intelligence</strong> and <strong>LifeSphere Connect</strong>. Give unused gifts,
                books, home decor, and household items a second home across everyday decluttering, house shifting, weddings,
                birthdays, Diwali, Eid, Christmas, and Raksha Bandhan.
              </p>
            </div>

            <div
              style={{
                background: '#0C0705',
                border: '1px solid rgba(196, 160, 104, 0.32)',
                borderRadius: 12,
                padding: '18px 22px',
                minWidth: 250,
              }}
            >
              <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: '#C4A068', fontWeight: 700 }}>
                4 COMMUNITY ACTIVITIES
              </div>
              <div style={{ fontSize: 19, fontWeight: 600, color: '#FBF7ED', marginTop: 4, fontFamily: 'var(--font-display)' }}>
                Swap • Sell • Give Away • Request
              </div>
              <div style={{ fontSize: 12, color: '#9DBFA9', fontWeight: 600, marginTop: 4 }}>
                Safe Categories • Chat via LifeSphere Connect
              </div>
            </div>
          </div>

          {/* Safety & Marketplace Governance Notice */}
          <div
            style={{
              marginTop: 18,
              padding: '11px 15px',
              borderRadius: 8,
              background: 'rgba(196, 160, 104, 0.12)',
              border: '1px solid rgba(196, 160, 104, 0.30)',
              fontSize: 12.5,
              color: '#D8CBB2',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <AlertTriangle size={15} style={{ color: '#E6CB97', flexShrink: 0 }} />
            <span>
              <strong style={{ color: '#FBF7ED' }}>Safe Category &amp; Settlement Governance:</strong> Supports Books, Home Decor, Eligible Accessories,
              Unopened Non-Food Gifts, and Eligible Household Products. Medicines, food, and regulated goods are excluded.
              Exchanges are coordinated peer-to-peer via LifeSphere Connect (no automated courier or payment escrow is claimed).
            </span>
          </div>
        </section>

        {/* ══ 2. CREATE LISTING STUDIO (AI CATEGORISATION & PRICE SUGGESTION) ══ */}
        <section className="lg-card" style={{ padding: 22 }}>
          <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: '#C4A068', fontWeight: 700, marginBottom: 8 }}>
            PUBLISH UNUSED ITEM FROM SPACE INTELLIGENCE OR PHOTO UPLOAD
          </div>
          <form onSubmit={handleCreateListing} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Item title (e.g. Unopened Ceramic Dinnerware Set or Hardcover Design Books)…"
              style={{
                flex: '1 1 260px',
                padding: '9px 12px',
                borderRadius: 10,
                background: '#0C0705',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#FBF7ED',
                fontSize: 12.5,
              }}
            />
            <select
              value={newActivity}
              onChange={(e) => setNewActivity(e.target.value as any)}
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#0C0705',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#FBF7ED',
                fontSize: 12.5,
              }}
            >
              <option value="SWAP">1. Swap</option>
              <option value="SELL">2. Sell</option>
              <option value="GIVE_AWAY">3. Give Away (Free)</option>
              <option value="REQUEST">4. Request Item</option>
            </select>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#0C0705',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#FBF7ED',
                fontSize: 12.5,
              }}
            >
              <option value="Unopened Non-Food Gifts">Unopened Non-Food Gifts</option>
              <option value="Books">Books</option>
              <option value="Home Decor">Home Decor</option>
              <option value="Eligible Accessories">Eligible Accessories</option>
              <option value="Eligible Household Products">Eligible Household Products</option>
            </select>
            <select
              value={newOccasion}
              onChange={(e) => setNewOccasion(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#0C0705',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#FBF7ED',
                fontSize: 12.5,
              }}
            >
              {occasions.filter((o) => o !== 'All Occasions').map((occ) => (
                <option key={occ} value={occ}>
                  {occ}
                </option>
              ))}
            </select>
            {(newActivity === 'SELL' || newActivity === 'SWAP') && (
              <input
                type="number"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                placeholder="AI Suggested ₹"
                style={{
                  width: 120,
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: '#0C0705',
                  border: '1px solid rgba(255,255,255,0.14)',
                  color: '#FBF7ED',
                  fontSize: 12.5,
                }}
              />
            )}
            <button
              type="submit"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 16px',
                borderRadius: 10,
                background: '#C4A068',
                color: '#0C0705',
                border: 'none',
                fontSize: 12.5,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <Plus size={14} />
              <span>Publish to ReHome</span>
            </button>
          </form>
        </section>

        {/* ══ 3. WARM ARCHITECTURAL MARKETPLACE GRID (#F3F2ED) ════════════════ */}
        <section
          style={{
            background: '#F3F2ED',
            color: '#121A25',
            borderRadius: 24,
            padding: 'clamp(24px, 3vw, 36px)',
            border: '1px solid rgba(18, 26, 37, 0.1)',
          }}
        >
          {/* Activity & Occasion Filters */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[
                { key: 'ALL', label: 'All Activities' },
                { key: 'SWAP', label: 'Swap' },
                { key: 'SELL', label: 'Sell' },
                { key: 'GIVE_AWAY', label: 'Give Away' },
                { key: 'REQUEST', label: 'Request' },
              ].map((act) => (
                <button
                  key={act.key}
                  onClick={() => setSelectedActivity(act.key)}
                  style={{
                    padding: '7px 14px',
                    borderRadius: 999,
                    background: selectedActivity === act.key ? '#121A25' : '#FFFFFF',
                    color: selectedActivity === act.key ? '#FBF7ED' : '#121A25',
                    border: '1px solid rgba(18, 26, 37, 0.15)',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {act.label}
                </button>
              ))}
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              style={{
                padding: '8px 14px',
                borderRadius: 999,
                background: '#FFFFFF',
                border: '1px solid rgba(18, 26, 37, 0.18)',
                color: '#121A25',
                fontSize: 12.5,
                fontWeight: 700,
              }}
            >
              <option value="All Safe Categories">All Safe Categories</option>
              <option value="Books">Books</option>
              <option value="Home Decor">Home Decor</option>
              <option value="Eligible Accessories">Eligible Accessories</option>
              <option value="Unopened Non-Food Gifts">Unopened Non-Food Gifts</option>
              <option value="Eligible Household Products">Eligible Household Products</option>
            </select>
          </div>

          {/* Year-Round Occasions Strip */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 22 }}>
            {occasions.map((occ) => (
              <button
                key={occ}
                onClick={() => setSelectedOccasion(occ)}
                style={{
                  padding: '5px 11px',
                  borderRadius: 999,
                  background: selectedOccasion === occ ? '#B45309' : 'rgba(18, 26, 37, 0.06)',
                  color: selectedOccasion === occ ? '#FFFFFF' : '#354354',
                  border: 'none',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {occ}
              </button>
            ))}
          </div>

          {/* Listings Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 18 }}>
            {filtered.map((item) => (
              <div
                key={item.id}
                className="lg-card-light"
                style={{
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 14,
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        fontWeight: 800,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background:
                          item.activity_type === 'SWAP'
                            ? 'rgba(91, 88, 214, 0.14)'
                            : item.activity_type === 'GIVE_AWAY'
                            ? 'rgba(13, 138, 112, 0.14)'
                            : 'rgba(180, 83, 9, 0.14)',
                        color:
                          item.activity_type === 'SWAP'
                            ? '#5B58D6'
                            : item.activity_type === 'GIVE_AWAY'
                            ? '#0D8A70'
                            : '#B45309',
                      }}
                    >
                      {item.activity_type.replace('_', ' ')} • {item.occasion.toUpperCase()}
                    </span>

                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '3px 8px',
                        borderRadius: 6,
                        background:
                          item.status === 'AVAILABLE'
                            ? 'rgba(13, 138, 112, 0.14)'
                            : item.status === 'RESERVED'
                            ? 'rgba(180, 83, 9, 0.16)'
                            : 'rgba(18, 26, 37, 0.12)',
                        color:
                          item.status === 'AVAILABLE'
                            ? '#0D8A70'
                            : item.status === 'RESERVED'
                            ? '#B45309'
                            : '#354354',
                      }}
                    >
                      {item.status}
                    </span>
                  </div>

                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#121A25', margin: '0 0 6px' }}>{item.title}</h3>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#0D8A70', marginBottom: 6 }}>
                    {item.suggested_price_inr > 0
                      ? `Price / Value: ₹${item.suggested_price_inr.toLocaleString('en-IN')} (${item.condition})`
                      : `Free Community ${item.activity_type === 'REQUEST' ? 'Request' : 'Giveaway'} (${item.condition})`}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#667386', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MapPin size={12} />
                    <span>
                      {item.neighbourhood} • {item.seller_name}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 12, borderTop: '1px solid rgba(18, 26, 37, 0.08)' }}>
                  <button
                    onClick={() => router.push('/connect')}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      padding: '8px 12px',
                      borderRadius: 9,
                      background: '#121A25',
                      color: '#FBF7ED',
                      border: 'none',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <MessageSquare size={13} />
                    <span>Chat in Connect</span>
                  </button>

                  {item.is_owner && item.status === 'AVAILABLE' && (
                    <button
                      onClick={() => handleStatusChange(item.id, 'RESERVED')}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 9,
                        background: '#F3F2ED',
                        border: '1px solid rgba(18, 26, 37, 0.16)',
                        color: '#121A25',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Reserve
                    </button>
                  )}

                  {item.is_owner && item.status === 'RESERVED' && (
                    <button
                      onClick={() => handleStatusChange(item.id, 'COMPLETED')}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 9,
                        background: '#0D8A70',
                        border: 'none',
                        color: '#FFFFFF',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Confirm Exchange
                    </button>
                  )}
                  {item.is_owner && (
                    <button
                      type="button"
                      onClick={() => handleDeleteListing(item.id)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 9,
                        background: '#FEE2E2',
                        border: 'none',
                        color: '#991B1B',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div style={{ padding: 18, color: '#354354', fontSize: 13 }}>Loading ReHome listings…</div>
            )}
            {!isLoading && errorMsg && (
              <div style={{ padding: 18, color: '#991B1B', fontSize: 13 }}>{errorMsg}</div>
            )}
            {!isLoading && !errorMsg && filtered.length === 0 && (
              <div style={{ padding: 18, color: '#354354', fontSize: 13 }}>
                No ReHome listings match the current filters. Publish a safe-category item above!
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
