'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  MapPin,
  X,
  Sparkles,
  ArrowRight,
  FileText,
  Image as ImageIcon,
  CreditCard,
  ChevronRight,
  Compass,
  Calendar,
  Layers,
  Plus,
  Trash2,
  Loader2,
} from 'lucide-react';
import { apiService } from '@/services/apiService';
import { useNotificationStore } from '@/store/useNotificationStore';
import { usePhotoStore } from '@/store/usePhotoStore';
import { useOrbitStore } from '@/store/useOrbitStore';
import { useRouter } from 'next/navigation';
import { ConnectedMemory } from '@/lib/data';

interface TimelineEntry extends ConnectedMemory {
  itemType: 'memory_event' | 'document' | 'photo' | 'journal';
}

function mapTimelineItem(item: any): TimelineEntry {
  const dt = item.date ? new Date(item.date) : new Date();
  const formattedDate = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const typeLabel: TimelineEntry['itemType'] =
    item.type === 'document'
      ? 'document'
      : item.type === 'photo'
        ? 'photo'
        : item.type === 'journal'
          ? 'journal'
          : 'memory_event';
  const cat: ConnectedMemory['category'] =
    typeLabel === 'photo'
      ? 'photos'
      : typeLabel === 'document'
        ? 'personal'
        : 'travel';

  const entryType: ConnectedMemory['type'] =
    typeLabel === 'photo' ? 'photos' : typeLabel === 'document' ? 'payment' : 'trip';

  return {
    id: item.id,
    title: item.title || 'Untitled Chapter',
    type: entryType,
    date: formattedDate,
    category: cat,
    itemType: typeLabel,
    location: item.location || 'Personal Vault',
    summary: item.description || `${item.category || typeLabel} recorded in your timeline.`,
    image: typeLabel === 'photo' ? item.file_url : undefined,
    people: [],
    places: item.location ? [item.location] : [],
    expenses: [],
    relatedDocIds: [],
    photoIds: [],
    confidenceScore: 100,
    totalExpense: '',
    journeySteps: [],
  };
}

export default function LifeStream() {
  const router = useRouter();
  const { addNotification } = useNotificationStore();
  const { setSearchQuery: setPhotoSearch } = usePhotoStore();
  const { setIsOpen: setOrbitOpen, sendMessage } = useOrbitStore();

  const [memories, setMemories] = useState<TimelineEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedMemory, setSelectedMemory] = useState<ConnectedMemory | null>(null);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');

  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const loadTimeline = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiService.fetchTimeline();
      const items = Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : [];
      const mapped = items.map(mapTimelineItem);
      setMemories(mapped);
      if (typeof window !== 'undefined') {
        const hl = new URLSearchParams(window.location.search).get('highlight');
        if (hl) {
          const found = mapped.find((m: TimelineEntry) => m.id === hl);
          if (found) setSelectedMemory(found);
        }
      }
    } catch {
      setErrorMsg('Unable to load timeline from the server. Please verify you are signed in.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTimeline();
  }, [loadTimeline]);

  const handleCreateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await apiService.createTimelineEvent({
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
        city: newCity.trim() || undefined,
      });
      setNewTitle('');
      setNewCity('');
      setNewDesc('');
      setShowCreate(false);
      await loadTimeline();
      addNotification({
        type: 'success',
        title: 'Memory Saved',
        message: 'Timeline chapter persisted to PostgreSQL.',
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Save Failed',
        message: 'Could not create timeline chapter.',
        duration: 3500,
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteMemory = async (id: string, title: string) => {
    try {
      await apiService.deleteTimelineEvent(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
      if (selectedMemory?.id === id) setSelectedMemory(null);
      addNotification({
        type: 'success',
        title: 'Memory Deleted',
        message: `"${title}" removed from timeline.`,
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

  const documents = memories.filter((m) => m.itemType === 'document');
  const photos = memories.filter((m) => m.itemType === 'photo');
  const getPhotosForMemory = (_id: string): any[] => [];
  const getDocsForMemory = (_id: string): any[] => [];

  const filtered = memories.filter((m) => {
    const matchFilter =
      activeFilter === 'all' ||
      (activeFilter === 'journal' ? m.itemType === 'journal' : m.category === activeFilter && m.itemType !== 'journal');
    const matchSearch = search
      ? m.title.toLowerCase().includes(search.toLowerCase()) ||
        m.location.toLowerCase().includes(search.toLowerCase()) ||
        m.summary.toLowerCase().includes(search.toLowerCase())
      : true;
    return matchFilter && matchSearch;
  });

  const handleOpenDoc = (docId: string) => {
    router.push(docId ? `/documents?highlight=${docId}` : '/documents');
  };

  const filterOptions = [
    { id: 'all', label: 'All Chapters', count: memories.length },
    {
      id: 'travel',
      label: 'Memory Events',
      count: memories.filter((m) => m.itemType === 'memory_event').length,
    },
    {
      id: 'journal',
      label: 'Journal',
      count: memories.filter((m) => m.itemType === 'journal').length,
    },
    {
      id: 'personal',
      label: 'Documents',
      count: memories.filter((m) => m.itemType === 'document').length,
    },
    {
      id: 'photos',
      label: 'Photos',
      count: memories.filter((m) => m.itemType === 'photo').length,
    },
  ];

  return (
    <div
      style={{
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 32,
        paddingBottom: 56,
        fontFamily: 'var(--font-sans)',
        color: '#FBF7ED',
      }}
    >
      {/* ── WARM IVORY EDITORIAL ARCHIVE HEADER ────────────────────────────── */}
      <section
        id="memories"
        className="lg-section-light"
        style={{
          background: 'linear-gradient(135deg, #F6F4EF 0%, #FFFFFF 58%, #ECE8DF 100%)',
          border: '1px solid rgba(18, 26, 37, 0.10)',
          borderRadius: 24,
          padding: 'clamp(24px, 3vw, 34px)',
          boxShadow: '0 18px 42px rgba(18, 26, 37, 0.08)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 20,
            paddingBottom: 22,
            borderBottom: '1px solid rgba(18, 26, 37, 0.09)',
          }}
        >
          <div style={{ maxWidth: 640 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '4px 12px',
                borderRadius: 999,
                background: 'rgba(156, 122, 71, 0.14)',
                border: '1px solid rgba(156, 122, 71, 0.34)',
                color: '#9C7A47',
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                fontFamily: 'var(--font-mono)',
                marginBottom: 12,
              }}
            >
              <Compass size={13} />
              <span>LIFESPHERE PERSONAL &amp; HOUSEHOLD ARCHIVE</span>
            </div>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.15rem, 3.4vw, 3rem)',
                fontWeight: 600,
                color: '#18100B',
                lineHeight: 1.08,
                letterSpacing: '-0.02em',
                margin: '0 0 10px',
              }}
            >
              Memories &amp; Timeline
            </h1>

            <p
              style={{
                fontFamily: 'var(--font-prose)',
                fontSize: 15.5,
                color: '#6F5F4A',
                lineHeight: 1.65,
                margin: 0,
              }}
            >
              Your household&apos;s living story—journeys, milestones, utility records, and moments linked across time, places, expenses, and documents.
            </p>
          </div>

          {/* Integrated Editorial Search Input */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: '#FBF7ED',
              border: '1px solid rgba(110, 82, 52, 0.24)',
              borderRadius: 8,
              padding: '10px 14px',
              minWidth: 270,
              boxShadow: '0 4px 14px rgba(24, 16, 11, 0.05)',
            }}
          >
            <Search size={16} style={{ color: '#9C7A47', flexShrink: 0 }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chapters, cities, milestones…"
              aria-label="Search memories and timeline chapters"
              style={{
                flex: 1,
                border: 'none',
                background: 'transparent',
                fontSize: 13.5,
                color: '#18100B',
                outline: 'none',
                fontFamily: 'var(--font-sans)',
              }}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                aria-label="Clear search"
                style={{
                  background: '#EFE6D4',
                  border: 'none',
                  borderRadius: '50%',
                  width: 20,
                  height: 20,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#4A3A2A',
                  cursor: 'pointer',
                }}
              >
                <X size={11} />
              </button>
            )}
          </div>

          <button
            onClick={() => setShowCreate((v) => !v)}
            className="ls-btn-primary"
            style={{ whiteSpace: 'nowrap' }}
          >
            <Plus size={14} style={{ color: '#C4A068' }} />
            <span>New Memory</span>
          </button>
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreateMemory}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 10,
              paddingTop: 16,
              paddingBottom: 12,
              borderBottom: '1px solid rgba(110, 82, 52, 0.16)',
            }}
          >
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Memory title (e.g. Goa Coastal Trip)"
              className="ls-input"
            />
            <input
              type="text"
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="City / Place (optional)"
              className="ls-input"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="ls-input"
            />
            <button
              type="submit"
              disabled={creating}
              className="ls-btn-gold"
            >
              {creating ? 'Saving…' : 'Save Memory'}
            </button>
          </form>
        )}

        {/* Filter Pills + Archive Summary Counters */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            paddingTop: 18,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {filterOptions.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setActiveFilter(f.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 16px',
                    borderRadius: 999,
                    fontSize: 13,
                    fontWeight: active ? 700 : 600,
                    background: active ? '#18100B' : '#FBF7ED',
                    color: active ? '#FBF7ED' : '#4A3A2A',
                    border: active
                      ? '1px solid #C4A068'
                      : '1px solid rgba(110, 82, 52, 0.22)',
                    boxShadow: active ? '0 6px 18px rgba(24, 16, 11, 0.14)' : 'none',
                    cursor: 'pointer',
                    transition: 'all 0.18s ease',
                  }}
                >
                  <span>{f.label}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      padding: '1px 7px',
                      borderRadius: 999,
                      background: active ? 'rgba(196, 160, 104, 0.25)' : '#EFE6D4',
                      color: active ? '#E6CB97' : '#4A3A2A',
                    }}
                  >
                    {f.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Archive Telemetry Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              fontSize: 12.5,
              color: '#6F5F4A',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span>
              <strong style={{ color: '#9C7A47' }}>{memories.length}</strong> Chapters
            </span>
            <span style={{ opacity: 0.35 }}>•</span>
            <span>
              <strong style={{ color: '#2F5D46' }}>{photos.length}</strong> Moments
            </span>
            <span style={{ opacity: 0.35 }}>•</span>
            <span>
              <strong style={{ color: '#963B2D' }}>{documents.length}</strong> Linked Docs
            </span>
          </div>
        </div>
      </section>

      {/* ── CHRONOLOGICAL TIMELINE STREAM (COLLISION-FREE CENTRAL AXIS) ──── */}
      <div className="lg-timeline-container" style={{ paddingTop: 6 }}>
        {/* Year Grouping Badge */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 36, position: 'relative', zIndex: 5 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: '#18100B',
              color: '#FBF7ED',
              border: '1px solid rgba(196, 160, 104, 0.45)',
              boxShadow: '0 8px 24px rgba(24, 16, 11, 0.22)',
              padding: '8px 20px',
              borderRadius: 999,
              fontSize: 11.5,
              fontWeight: 700,
              letterSpacing: '0.12em',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <Calendar size={13} style={{ color: '#C4A068' }} />
            <span>2026 HOUSEHOLD &amp; LIFE ARCHIVE</span>
          </div>
        </div>

        {/* Antique Gold Center Chronological Spine */}
        <div className="lg-timeline-spine" />

        {loading ? (
          <div className="lg-card-light" style={{ padding: '40px 24px', textAlign: 'center', color: '#6F5F4A', position: 'relative', zIndex: 5 }}>
            <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 10px', color: '#9C7A47' }} />
            Loading chronological timeline…
          </div>
        ) : errorMsg ? (
          <div className="lg-card-light" style={{ padding: '32px 24px', textAlign: 'center', color: '#963B2D', position: 'relative', zIndex: 5 }}>
            {errorMsg}
          </div>
        ) : filtered.length === 0 ? (
          <div
            className="lg-card-light"
            style={{
              padding: '48px 24px',
              textAlign: 'center',
              color: '#4A3A2A',
              position: 'relative',
              zIndex: 5,
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 600, color: '#18100B', marginBottom: 6, fontFamily: 'var(--font-display)' }}>
              {memories.length === 0
                ? 'Your timeline is empty'
                : `No timeline chapters match "${search || activeFilter}"`}
            </div>
            <p style={{ fontFamily: 'var(--font-prose)', fontSize: 14, color: '#6F5F4A', margin: '0 0 16px' }}>
              {memories.length === 0
                ? 'Create a memory above or upload documents, photos, and journal entries to build your chronicle.'
                : 'Try clearing your search query or switching category filters.'}
            </p>
            {memories.length > 0 && (
              <button
                onClick={() => {
                  setSearch('');
                  setActiveFilter('all');
                }}
                className="ls-btn-gold"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
            {filtered.map((mem, idx) => {
              const isEven = idx % 2 === 0;
              const memPhotos = getPhotosForMemory(mem.id);
              const memDocs = getDocsForMemory(mem.id);

              const cardElement = (
                <div
                  onClick={() => setSelectedMemory(mem)}
                  className="lg-card-light"
                  style={{
                    width: '100%',
                    minWidth: 0,
                    overflow: 'hidden',
                    cursor: 'pointer',
                    transition: 'border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.borderColor = '#C4A068';
                    el.style.transform = 'translateY(-3px)';
                  }}
                  onMouseLeave={(e) => {
                    const el = e.currentTarget as HTMLElement;
                    el.style.borderColor = 'rgba(110, 82, 52, 0.20)';
                    el.style.transform = 'translateY(0)';
                  }}
                >
                  {mem.image && (
                    <div style={{ height: 220, position: 'relative', overflow: 'hidden' }}>
                      <img
                        src={mem.image}
                        alt={mem.title}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          filter: 'brightness(0.95) contrast(1.04)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          background:
                            'linear-gradient(to top, rgba(12, 7, 5, 0.90) 0%, rgba(12, 7, 5, 0.16) 60%, rgba(12, 7, 5, 0.30) 100%)',
                        }}
                      />

                      {/* Top Badges: Location & Category */}
                      <div
                        style={{
                          position: 'absolute',
                          top: 14,
                          left: 14,
                          right: 14,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            background: 'rgba(12, 7, 5, 0.84)',
                            backdropFilter: 'blur(12px)',
                            border: '1px solid rgba(196, 160, 104, 0.4)',
                            borderRadius: 999,
                            padding: '4px 11px',
                          }}
                        >
                          <MapPin size={11} style={{ color: '#C4A068' }} />
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#FBF7ED' }}>
                            {mem.location}
                          </span>
                        </div>

                        <span
                          style={{
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: 'rgba(12, 7, 5, 0.84)',
                            border: '1px solid rgba(196, 160, 104, 0.28)',
                            color: '#E6CB97',
                            fontSize: 10,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.09em',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {mem.category}
                        </span>
                      </div>

                      {/* Bottom Photo Overlay Title & Date */}
                      <div style={{ position: 'absolute', bottom: 14, left: 18, right: 18 }}>
                        <span
                          style={{
                            fontSize: 11,
                            color: '#E6CB97',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 700,
                            display: 'block',
                            marginBottom: 4,
                            textTransform: 'uppercase',
                            letterSpacing: '0.09em',
                          }}
                        >
                          {mem.date}
                        </span>
                        <h3
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: 21,
                            fontWeight: 600,
                            color: '#FBF7ED',
                            lineHeight: 1.2,
                            margin: 0,
                          }}
                        >
                          {mem.title}
                        </h3>
                      </div>
                    </div>
                  )}

                  {!mem.image && (
                    <div
                      style={{
                        padding: '18px 20px 0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 12,
                      }}
                    >
                      <div>
                        <span
                          style={{
                            fontSize: 11,
                            color: '#9C7A47',
                            fontFamily: 'var(--font-mono)',
                            fontWeight: 700,
                            display: 'block',
                            marginBottom: 4,
                            textTransform: 'uppercase',
                            letterSpacing: '0.09em',
                          }}
                        >
                          {mem.date} · {mem.location}
                        </span>
                        <h3
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: 21,
                            fontWeight: 600,
                            color: '#18100B',
                            lineHeight: 1.2,
                            margin: 0,
                          }}
                        >
                          {mem.title}
                        </h3>
                      </div>
                      {mem.itemType === 'memory_event' && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteMemory(mem.id, mem.title);
                          }}
                          style={{
                            background: '#EFE6D4',
                            border: '1px solid rgba(150, 59, 45, 0.35)',
                            borderRadius: '50%',
                            width: 28,
                            height: 28,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#963B2D',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                          title="Delete memory"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Card Body Copy & Journey Tags */}
                  <div style={{ padding: '16px 20px 20px' }}>
                    <p
                      style={{
                        fontFamily: 'var(--font-prose)',
                        fontSize: 14.5,
                        color: '#4A3A2A',
                        lineHeight: 1.65,
                        margin: '0 0 14px',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical' as any,
                        overflow: 'hidden',
                      }}
                    >
                      {mem.summary}
                    </p>

                    {mem.journeySteps && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: 6,
                          marginBottom: 16,
                        }}
                      >
                        {mem.journeySteps.slice(0, 3).map((st, i) => (
                          <span
                            key={i}
                            style={{
                              fontSize: 11.5,
                              fontWeight: 600,
                              background: '#EFE6D4',
                              border: '1px solid rgba(110, 82, 52, 0.20)',
                              borderRadius: 6,
                              padding: '4px 10px',
                              color: '#4A3A2A',
                            }}
                          >
                            {st.title}
                          </span>
                        ))}
                        {mem.journeySteps.length > 3 && (
                          <span
                            style={{
                              fontSize: 11,
                              color: '#6F5F4A',
                              fontFamily: 'var(--font-mono)',
                              alignSelf: 'center',
                              paddingLeft: 4,
                            }}
                          >
                            +{mem.journeySteps.length - 3} more
                          </span>
                        )}
                      </div>
                    )}

                    {/* Card Footer Metadata */}
                    <div
                      style={{
                        borderTop: '1px solid rgba(110, 82, 52, 0.14)',
                        paddingTop: 12,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          gap: 14,
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11.5,
                          color: '#6F5F4A',
                        }}
                      >
                        {memPhotos.length > 0 && (
                          <span>
                            <strong style={{ color: '#18100B' }}>{memPhotos.length}</strong> photos
                          </span>
                        )}
                        {mem.totalExpense && (
                          <span style={{ color: '#2F5D46', fontWeight: 700 }}>
                            {mem.totalExpense}
                          </span>
                        )}
                        {memDocs.length > 0 && (
                          <span>
                            <strong style={{ color: '#9C7A47' }}>{memDocs.length}</strong> docs
                          </span>
                        )}
                      </div>

                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: '#9C7A47',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <span>Inspect Chapter</span>
                        <ChevronRight size={14} />
                      </span>
                    </div>
                  </div>
                </div>
              );

              const oppositeMetaElement = (
                <div
                  className="lg-timeline-opposite-meta"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isEven ? 'flex-start' : 'flex-end',
                    padding: isEven ? '0 0 0 12px' : '0 12px 0 0',
                  }}
                >
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: '#9C7A47',
                      fontFamily: 'var(--font-mono)',
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                    }}
                  >
                    {mem.date}
                  </span>
                  <span
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: '#6F5F4A',
                      marginTop: 3,
                    }}
                  >
                    {mem.location} {mem.totalExpense ? `• ${mem.totalExpense}` : ''}
                  </span>
                </div>
              );

              const centerNodeElement = (
                <div className="lg-timeline-node-col">
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      background: '#F5EFE2',
                      border: '3px solid #C4A068',
                      boxShadow: '0 0 14px rgba(196, 160, 104, 0.55)',
                    }}
                  />
                </div>
              );

              return (
                <motion.div
                  key={mem.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.06 }}
                  className="lg-timeline-row"
                >
                  {isEven ? (
                    <>
                      <div style={{ minWidth: 0 }}>{cardElement}</div>
                      {centerNodeElement}
                      {oppositeMetaElement}
                    </>
                  ) : (
                    <>
                      {oppositeMetaElement}
                      {centerNodeElement}
                      <div style={{ minWidth: 0 }}>{cardElement}</div>
                    </>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* ══ DARK-THEMED MEMORY STORY DOSSIER MODAL ═══════════════════════════ */}
      <AnimatePresence>
        {selectedMemory && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 60,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'center',
            }}
            className="sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedMemory(null)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(12, 7, 5, 0.82)',
                backdropFilter: 'blur(10px)',
              }}
            />

            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 220 }}
              style={{
                position: 'relative',
                zIndex: 10,
                width: '100%',
                maxWidth: 740,
                maxHeight: '92vh',
                background: '#18100B',
                border: '1px solid rgba(196, 160, 104, 0.42)',
                boxShadow: '0 32px 80px rgba(12, 7, 5, 0.82)',
                borderTopLeftRadius: 16,
                borderTopRightRadius: 16,
                overflowY: 'auto',
                color: '#FBF7ED',
              }}
              className="sm:rounded-2xl"
            >
              {/* Sticky Top Bar */}
              <div
                style={{
                  position: 'sticky',
                  top: 0,
                  background: 'rgba(24, 16, 11, 0.96)',
                  backdropFilter: 'blur(14px)',
                  borderBottom: '1px solid rgba(196, 160, 104, 0.22)',
                  padding: '16px 24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  zIndex: 20,
                }}
              >
                <button
                  onClick={() => setSelectedMemory(null)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#C4A068',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <ArrowRight size={15} style={{ transform: 'rotate(180deg)' }} />
                  <span>Back to Timeline</span>
                </button>

                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <button
                    onClick={() => {
                      setOrbitOpen(true);
                      sendMessage(`Analyze memory chapter: ${selectedMemory.title}`, () => {});
                      setSelectedMemory(null);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '7px 14px',
                      background: 'rgba(196, 160, 104, 0.16)',
                      border: '1px solid rgba(196, 160, 104, 0.45)',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: 700,
                      color: '#E6CB97',
                      cursor: 'pointer',
                    }}
                  >
                    <Sparkles size={13} />
                    <span>Ask Orbit AI</span>
                  </button>
                  <button
                    onClick={() => setSelectedMemory(null)}
                    aria-label="Close modal"
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      background: '#241912',
                      border: '1px solid rgba(196, 160, 104, 0.30)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      color: '#FBF7ED',
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div
                style={{
                  padding: '26px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 26,
                }}
              >
                {/* Heading */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      flexWrap: 'wrap',
                      marginBottom: 10,
                    }}
                  >
                    <span
                      style={{
                        padding: '4px 11px',
                        borderRadius: 999,
                        fontSize: 10.5,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.09em',
                        background: 'rgba(54, 200, 244, 0.16)',
                        border: '1px solid rgba(54, 200, 244, 0.4)',
                        color: '#C4A068',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {selectedMemory.category}
                    </span>
                    <span style={{ fontSize: 12, color: '#B5A38C', fontFamily: 'var(--font-mono)' }}>
                      {selectedMemory.date}
                    </span>
                    <span style={{ color: 'rgba(255,255,255,0.25)' }}>•</span>
                    <span style={{ fontSize: 12, color: '#9DBFA9', fontFamily: 'var(--font-mono)' }}>
                      {selectedMemory.location}
                    </span>
                  </div>

                  <h2
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 'clamp(1.65rem, 3.2vw, 2.3rem)',
                      fontWeight: 800,
                      color: '#FBF7ED',
                      lineHeight: 1.12,
                      letterSpacing: '-0.02em',
                      margin: '0 0 12px',
                    }}
                  >
                    {selectedMemory.title}
                  </h2>

                  <p style={{ fontSize: 15, color: '#D8CBB2', lineHeight: 1.7, margin: 0 }}>
                    {selectedMemory.summary}
                  </p>
                </div>

                {/* Hero Photo */}
                {selectedMemory.image && (
                  <div
                    style={{
                      borderRadius: 18,
                      overflow: 'hidden',
                      height: 260,
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                    }}
                  >
                    <img
                      src={selectedMemory.image}
                      alt={selectedMemory.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                )}

                {/* Journey Roadmap */}
                {selectedMemory.journeySteps && selectedMemory.journeySteps.length > 0 && (
                  <div
                    style={{
                      background: '#18100B',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 16,
                      padding: '18px 20px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: '0.11em',
                        textTransform: 'uppercase',
                        color: '#C4A068',
                        fontFamily: 'var(--font-mono)',
                        marginBottom: 14,
                      }}
                    >
                      CHAPTER MILESTONES
                    </div>
                    <div
                      style={{
                        paddingLeft: 18,
                        borderLeft: '2px solid rgba(54, 200, 244, 0.4)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 14,
                      }}
                    >
                      {selectedMemory.journeySteps.map((step, i) => (
                        <div key={i} style={{ position: 'relative' }}>
                          <span
                            style={{
                              position: 'absolute',
                              left: -24,
                              top: 4,
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              background: '#C4A068',
                              boxShadow: '0 0 8px #C4A068',
                            }}
                          />
                          <div style={{ fontSize: 14.5, fontWeight: 700, color: '#FBF7ED', marginBottom: 3 }}>
                            {step.title}
                          </div>
                          <div style={{ fontSize: 13.5, color: '#D8CBB2', lineHeight: 1.6 }}>
                            {step.desc}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Connected Photos */}
                {(() => {
                  const ph = getPhotosForMemory(selectedMemory.id);
                  if (!ph.length) return null;
                  return (
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 12,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 11,
                            fontWeight: 700,
                            letterSpacing: '0.1em',
                            textTransform: 'uppercase',
                            color: '#B5A38C',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          <ImageIcon size={13} style={{ color: '#C4A068' }} />
                          <span>CONNECTED MOMENTS ({ph.length})</span>
                        </div>
                        <button
                          onClick={() => {
                            setPhotoSearch(selectedMemory.title.split(' ')[0]);
                            router.push('/photos');
                          }}
                          style={{
                            fontSize: 12.5,
                            fontWeight: 700,
                            color: '#C4A068',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          View in Photos Vault →
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                        {ph.map((p) => (
                          <div
                            key={p.id}
                            style={{
                              height: 110,
                              borderRadius: 12,
                              overflow: 'hidden',
                              position: 'relative',
                              cursor: 'pointer',
                              border: '1px solid rgba(255,255,255,0.12)',
                            }}
                            onClick={() => router.push('/photos')}
                          >
                            <img
                              src={p.imageUrl}
                              alt={p.title}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Connected Expenditure */}
                {selectedMemory.expenses && selectedMemory.expenses.length > 0 && (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        marginBottom: 12,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: '0.1em',
                          textTransform: 'uppercase',
                          color: '#B5A38C',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        <CreditCard size={13} style={{ color: '#9DBFA9' }} />
                        <span>CONNECTED EXPENDITURE</span>
                      </div>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 15,
                          fontWeight: 700,
                          color: '#9DBFA9',
                        }}
                      >
                        Total: {selectedMemory.totalExpense}
                      </span>
                    </div>
                    <div
                      style={{
                        background: '#18100B',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: 14,
                        overflow: 'hidden',
                      }}
                    >
                      {selectedMemory.expenses.map((exp, i) => (
                        <div
                          key={exp.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '13px 16px',
                            borderTop: i > 0 ? '1px solid rgba(255, 255, 255, 0.08)' : 'none',
                          }}
                        >
                          <div>
                            <span
                              style={{
                                fontSize: 13.5,
                                fontWeight: 700,
                                color: '#FBF7ED',
                                display: 'block',
                              }}
                            >
                              {exp.title}
                            </span>
                            <span
                              style={{
                                fontSize: 11.5,
                                color: '#B5A38C',
                                fontFamily: 'var(--font-mono)',
                              }}
                            >
                              {exp.category} • {exp.date}
                            </span>
                          </div>
                          <span
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: 13.5,
                              fontWeight: 700,
                              color: '#9DBFA9',
                            }}
                          >
                            {exp.formattedAmount}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Linked Documents */}
                {(() => {
                  const memDocs = getDocsForMemory(selectedMemory.id);
                  if (!memDocs.length) return null;
                  return (
                    <div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 11,
                          fontWeight: 700,
                          letterSpacing: '0.1em',
                          textTransform: 'uppercase',
                          color: '#B5A38C',
                          fontFamily: 'var(--font-mono)',
                          marginBottom: 12,
                        }}
                      >
                        <FileText size={13} style={{ color: '#E6CB97' }} />
                        <span>LINKED RECORDS & DOCUMENTS ({memDocs.length})</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                        {memDocs.map((doc) => (
                          <div
                            key={doc.id}
                            onClick={() => handleOpenDoc(doc.id)}
                            style={{
                              padding: '14px 16px',
                              background: '#18100B',
                              border: '1px solid rgba(255, 255, 255, 0.12)',
                              borderRadius: 12,
                              cursor: 'pointer',
                            }}
                          >
                            <span
                              style={{
                                fontSize: 13.5,
                                fontWeight: 700,
                                color: '#FBF7ED',
                                display: 'block',
                                marginBottom: 4,
                              }}
                            >
                              {doc.title}
                            </span>
                            <span
                              style={{
                                fontSize: 11.5,
                                color: '#C4A068',
                                fontFamily: 'var(--font-mono)',
                              }}
                            >
                              {doc.category} • {doc.amount || doc.date}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* People + Places */}
                {(selectedMemory.people || selectedMemory.places) && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    {selectedMemory.people && (
                      <div>
                        <div className="lg-meta-label" style={{ marginBottom: 8 }}>
                          PEOPLE ALONG
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {selectedMemory.people.map((p) => (
                            <span
                              key={p}
                              style={{
                                padding: '5px 12px',
                                background: 'rgba(119, 117, 255, 0.18)',
                                border: '1px solid rgba(119, 117, 255, 0.38)',
                                color: '#FBF7ED',
                                borderRadius: 999,
                                fontSize: 12,
                                fontWeight: 600,
                              }}
                            >
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {selectedMemory.places && (
                      <div>
                        <div className="lg-meta-label" style={{ marginBottom: 8 }}>
                          LOCATIONS
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {selectedMemory.places.map((pl) => (
                            <span
                              key={pl}
                              style={{
                                padding: '5px 12px',
                                background: 'rgba(33, 214, 176, 0.16)',
                                border: '1px solid rgba(33, 214, 176, 0.38)',
                                color: '#9DBFA9',
                                borderRadius: 999,
                                fontSize: 12,
                                fontWeight: 600,
                              }}
                            >
                              {pl}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
