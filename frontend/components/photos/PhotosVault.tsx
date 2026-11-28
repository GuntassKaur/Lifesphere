'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, MapPin, Camera, X, Upload, Trash2, Loader2 } from 'lucide-react';
import { apiService } from '@/services/apiService';
import { usePhotoStore, PhotoData } from '@/store/usePhotoStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import PhotoViewer from '@/components/photos/PhotoViewer';

const CATS = [
  { id: 'all', label: 'All Moments' },
  { id: 'trip', label: 'Trips & Journeys' },
  { id: 'places', label: 'Landscapes & Places' },
];

function mapBackendPhoto(p: any): PhotoData {
  const dateStr = p.captured_date || p.created_at;
  return {
    id: p.id,
    title: p.caption || p.location || 'Captured Moment',
    category: p.event_id ? 'trip' : 'places',
    date: dateStr ? new Date(dateStr).toLocaleDateString() : 'Recent',
    location: p.location || 'Location not tagged',
    caption: p.caption || '',
    latitude: p.latitude !== undefined && p.latitude !== null ? Number(p.latitude) : null,
    longitude: p.longitude !== undefined && p.longitude !== null ? Number(p.longitude) : null,
    confidenceScore: 100,
    summary: p.caption || '',
    detectedObjects: [],
    imageUrl: p.file_url,
    connectedMemoryId: p.event_id || undefined,
  };
}

export default function PhotosVault() {
  const { setOpenedPhoto } = usePhotoStore();
  const { addNotification } = useNotificationStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [photos, setPhotos] = useState<PhotoData[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await apiService.fetchPhotos();
      const mapped = Array.isArray(rows) ? rows.map(mapBackendPhoto) : [];
      setPhotos(mapped);
      if (typeof window !== 'undefined') {
        const hl = new URLSearchParams(window.location.search).get('highlight');
        if (hl) {
          const target = mapped.find((p) => p.id === hl);
          if (target) setOpenedPhoto(target as any);
        }
      }
    } catch {
      setErrorMsg('Unable to load photos from the vault. Please ensure you are signed in.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPhotos();
    const onUpdate = () => loadPhotos();
    window.addEventListener('lifesphere:data-updated', onUpdate);
    return () => window.removeEventListener('lifesphere:data-updated', onUpdate);
  }, [loadPhotos]);

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setUploadStage('Uploading & extracting EXIF…');
      const uploaded = await apiService.uploadPhoto(file);
      setUploadStage('Generating AI caption…');
      try {
        await apiService.analyzePhoto(uploaded.photo_id);
      } catch {
        // Non-fatal if captioning fails; photo & EXIF are already persisted
      }
      await loadPhotos();
      addNotification({
        type: 'success',
        title: 'Photo Saved',
        message: `"${file.name}" uploaded with EXIF metadata and AI caption.`,
        duration: 4000,
      });
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Upload Failed',
        message: err?.message || 'Failed to upload photo.',
        duration: 4000,
      });
    } finally {
      setUploadStage(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiService.deletePhoto(id);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      addNotification({
        type: 'success',
        title: 'Photo Deleted',
        message: 'Photo removed from vault.',
        duration: 3000,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Delete Failed',
        message: 'Could not delete photo.',
        duration: 3500,
      });
    }
  };

  const filtered = photos.filter((photo) => {
    const matchCat = activeCategory === 'all' || photo.category === activeCategory;
    const matchSearch = searchQuery
      ? photo.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      photo.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (photo.caption || '').toLowerCase().includes(searchQuery.toLowerCase())
      : true;
    return matchCat && matchSearch;
  });

  return (
    <div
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
              VISUAL MEMORY &amp; RECEIPT ARCHIVE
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
              Moments &amp; Captures
            </h1>
            <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15.5, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
              Every photograph and receipt capture is linked to a life chapter, companion, location, and household record.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/jpg"
              onChange={handleUploadPhoto}
              style={{ display: 'none' }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={Boolean(uploadStage)}
              className="ls-btn-gold"
              style={{
                cursor: uploadStage ? 'wait' : 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {uploadStage ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              <span>{uploadStage || 'Upload Photo'}</span>
            </button>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                background: '#0C0705',
                border: '1px solid rgba(196, 160, 104, 0.34)',
                borderRadius: 8,
                padding: '10px 14px',
                minWidth: 245,
              }}
            >
              <Search size={16} style={{ color: '#C4A068', flexShrink: 0 }} />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search moments, places, captions…"
                style={{
                  flex: 1,
                  border: 'none',
                  background: 'transparent',
                  fontSize: 13.5,
                  color: '#FBF7ED',
                  outline: 'none',
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  style={{
                    background: 'rgba(251, 247, 237, 0.1)',
                    border: 'none',
                    borderRadius: '50%',
                    width: 20,
                    height: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#D8CBB2',
                    cursor: 'pointer',
                  }}
                >
                  <X size={11} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 18 }}>
          {CATS.map((cat) => {
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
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
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* ── MASONRY GRID ── */}
      {loading && (
        <div className="lg-card-light" style={{ padding: '40px 24px', textAlign: 'center', color: '#6F5F4A' }}>
          <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 10px', color: '#9C7A47' }} />
          Loading photos from encrypted vault…
        </div>
      )}

      {!loading && errorMsg && (
        <div className="lg-card-light" style={{ padding: '32px 24px', textAlign: 'center', color: '#963B2D' }}>
          {errorMsg}
        </div>
      )}

      {!loading && !errorMsg && filtered.length === 0 && (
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
          <Camera size={32} style={{ color: '#9C7A47' }} />
          <div style={{ fontSize: 19, fontWeight: 600, color: '#18100B', fontFamily: 'var(--font-display)' }}>
            No moments found
          </div>
          <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#6F5F4A', margin: 0 }}>
            No photo captures match your search.
          </p>
        </div>
      )}

      {!loading && !errorMsg && filtered.length > 0 && (
        <>
          {/* ── ORBITAL PHOTOGRAPH HIGHLIGHTS (REAL PHOTOS) ── */}
          <div
            className="lg-card-light"
            style={{
              padding: '22px 24px',
              overflow: 'hidden',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              <div>
                <div className="lg-meta-label" style={{ color: '#9C7A47' }}>
                  ORBITAL MOMENT GALLERY
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, color: '#18100B' }}>
                  Every photograph, in orbit
                </div>
              </div>
              <span style={{ fontFamily: 'var(--font-prose)', fontSize: 12.5, color: '#6F5F4A', fontStyle: 'italic' }}>
                Hover to pause • Click any frame to open
              </span>
            </div>

            <div className="ls-3d-stage" style={{ height: 220 }}>
              <div className="ls-3d-tilt">
                <div className="ls-3d-ring is-reverse">
                  {filtered.slice(0, 8).map((photo, idx, arr) => {
                    const angle = (360 / Math.max(arr.length, 1)) * idx;
                    return (
                      <button
                        key={`orbit-${photo.id}`}
                        type="button"
                        onClick={() => setOpenedPhoto(photo)}
                        className="ls-3d-item"
                        style={{
                          transform: `rotateY(${angle}deg) translateZ(175px)`,
                          background: '#FBF7ED',
                          color: '#18100B',
                          padding: 7,
                          border: '1px solid rgba(110, 82, 52, 0.25)',
                          cursor: 'pointer',
                        }}
                      >
                        <img
                          src={photo.imageUrl}
                          alt={photo.title}
                          style={{ width: '100%', flex: 1, minHeight: 0, objectFit: 'cover', borderRadius: 4, display: 'block' }}
                        />
                        <b style={{ fontFamily: 'var(--font-display)', fontSize: 12, textAlign: 'center', paddingTop: 5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', width: '100%' }}>
                          {photo.title}
                        </b>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div style={{ columns: '290px', columnGap: 16 }}>
          <AnimatePresence>
            {filtered.map((photo, idx) => (
              <motion.div
                key={photo.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ delay: idx * 0.04 }}
                onClick={() => setOpenedPhoto(photo)}
                style={{
                  breakInside: 'avoid',
                  marginBottom: 16,
                  borderRadius: 10,
                  overflow: 'hidden',
                  position: 'relative',
                  cursor: 'pointer',
                  background: '#18100B',
                  border: '1px solid rgba(110, 82, 52, 0.28)',
                  boxShadow: '0 12px 30px rgba(24, 16, 11, 0.16)',
                  transition: 'transform 0.18s ease, border-color 0.18s ease',
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.transform = 'translateY(-3px)';
                  el.style.borderColor = '#C4A068';
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.transform = 'translateY(0)';
                  el.style.borderColor = 'rgba(110, 82, 52, 0.28)';
                }}
              >
                <img
                  src={photo.imageUrl}
                  alt={photo.title}
                  style={{ width: '100%', display: 'block', objectFit: 'cover' }}
                />
                {/* Bottom Gradient Overlay */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(to top, rgba(12, 7, 5, 0.90) 0%, rgba(12, 7, 5, 0.12) 55%)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    padding: '16px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 4 }}>
                    <MapPin size={11} style={{ color: '#C4A068' }} />
                    <span
                      style={{
                        fontSize: 10.5,
                        color: '#D8CBB2',
                        fontFamily: 'var(--font-mono)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        fontWeight: 600,
                      }}
                    >
                      {photo.location}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 17,
                      fontWeight: 600,
                      color: '#FBF7ED',
                      fontFamily: 'var(--font-display)',
                      lineHeight: 1.25,
                    }}
                  >
                    {photo.title}
                  </div>
                  {photo.connectedMemoryId && (
                    <span
                      style={{
                        fontSize: 11,
                        color: '#E6CB97',
                        fontWeight: 600,
                        marginTop: 4,
                      }}
                    >
                      Linked to Timeline Chapter →
                    </span>
                  )}
                </div>

                {/* Date & Delete Badge */}
                <div
                  style={{
                    position: 'absolute',
                    top: 12,
                    right: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span
                    style={{
                      background: 'rgba(12, 7, 5, 0.85)',
                      border: '1px solid rgba(196, 160, 104, 0.3)',
                      borderRadius: 999,
                      padding: '3px 10px',
                      fontSize: 10.5,
                      fontFamily: 'var(--font-mono)',
                      color: '#FBF7ED',
                    }}
                  >
                    {photo.date}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(photo.id);
                    }}
                    style={{
                      background: 'rgba(12, 7, 5, 0.85)',
                      border: '1px solid rgba(150, 59, 45, 0.55)',
                      borderRadius: '50%',
                      width: 26,
                      height: 26,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#E3B7A0',
                      cursor: 'pointer',
                    }}
                    title="Delete photo"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        </>
      )}

      {/* Mounted PhotoViewer */}
      <PhotoViewer />
    </div>
  );
}
