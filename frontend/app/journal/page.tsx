'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink,
  FileText,
  FileUp,
  Maximize2,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { apiService } from '@/services/apiService';
import { useNotificationStore } from '@/store/useNotificationStore';
import './memory-book.css';

interface JournalSuggestedReminder {
  title: string;
  due_date: string;
  reason?: string | null;
}

interface JournalEntry {
  id: string;
  title: string;
  entry_date: string;
  chapter?: string | null;
  content: string;
  original_ocr_text?: string | null;
  ai_draft_text?: string | null;
  summary?: string | null;
  tags: string[];
  suggested_reminders?: JournalSuggestedReminder[];
  source_file_url?: string | null;
  source_mime_type?: string | null;
  processing_status: string;
  processing_error?: string | null;
  ai_generated: boolean;
  created_at: string;
  updated_at: string;
}

interface OnThisDayItem {
  id: string;
  type: string;
  year: number;
  date: string;
  title: string;
  description?: string | null;
  file_url?: string | null;
  navigation_target: string;
}

type BookPage =
  | {
      kind: 'chapter_cover';
      key: string;
      chapter: string;
      romanNumeral: string;
      entryCount: number;
      dateSpan: string;
    }
  | {
      kind: 'entry_page';
      key: string;
      entry: JournalEntry;
      chunkText: string;
      isFirstPageOfEntry: boolean;
      partIndex: number;
      totalParts: number;
    };

function toRoman(num: number): string {
  const vals: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = Math.max(1, num);
  let out = '';
  for (const [v, sym] of vals) {
    while (n >= v) {
      out += sym;
      n -= v;
    }
  }
  return out;
}

function splitContentIntoPages(text: string, firstPageLimit: number, nextPageLimit: number): string[] {
  const clean = (text || '').trim();
  if (!clean) return [''];
  const chunks: string[] = [];
  let cursor = 0;
  let isFirst = true;

  while (cursor < clean.length) {
    const limit = isFirst ? firstPageLimit : nextPageLimit;
    if (clean.length - cursor <= limit) {
      chunks.push(clean.slice(cursor).trim());
      break;
    }
    let sliceEnd = cursor + limit;
    // Prefer breaking at paragraph or word boundary
    const paraBreak = clean.lastIndexOf('\n\n', sliceEnd);
    if (paraBreak > cursor + Math.floor(limit * 0.45)) {
      sliceEnd = paraBreak;
    } else {
      const lineBreak = clean.lastIndexOf('\n', sliceEnd);
      if (lineBreak > cursor + Math.floor(limit * 0.55)) {
        sliceEnd = lineBreak;
      } else {
        const spaceBreak = clean.lastIndexOf(' ', sliceEnd);
        if (spaceBreak > cursor + Math.floor(limit * 0.6)) {
          sliceEnd = spaceBreak;
        }
      }
    }
    chunks.push(clean.slice(cursor, sliceEnd).trim());
    cursor = sliceEnd;
    while (cursor < clean.length && (clean[cursor] === ' ' || clean[cursor] === '\n')) {
      cursor += 1;
    }
    isFirst = false;
  }
  return chunks;
}

function buildBookPages(entries: JournalEntry[]): BookPage[] {
  const sorted = [...entries].sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  const pages: BookPage[] = [];
  let currentChapter: string | null = null;
  let chapterIdx = 0;

  for (const entry of sorted) {
    const ch = (entry.chapter || 'Reflections').trim() || 'Reflections';
    if (ch !== currentChapter) {
      currentChapter = ch;
      chapterIdx += 1;
      const chEntries = sorted.filter((e) => ((e.chapter || 'Reflections').trim() || 'Reflections') === ch);
      const firstDate = chEntries[0]?.entry_date || entry.entry_date;
      const lastDate = chEntries[chEntries.length - 1]?.entry_date || entry.entry_date;
      pages.push({
        kind: 'chapter_cover',
        key: `ch-${chapterIdx}-${ch}`,
        chapter: ch,
        romanNumeral: toRoman(chapterIdx),
        entryCount: chEntries.length,
        dateSpan: firstDate === lastDate ? firstDate : `${firstDate} — ${lastDate}`,
      });
    }

    const hasMedia = Boolean(entry.source_file_url);
    const parts = splitContentIntoPages(entry.content, hasMedia ? 560 : 960, 1050);
    parts.forEach((part, idx) => {
      pages.push({
        kind: 'entry_page',
        key: `${entry.id}-p${idx}`,
        entry,
        chunkText: part,
        isFirstPageOfEntry: idx === 0,
        partIndex: idx,
        totalParts: parts.length,
      });
    });
  }
  return pages;
}

export default function MemoryBookPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { addNotification } = useNotificationStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [onThisDay, setOnThisDay] = useState<{ month: number; day: number; years: number[]; items: OnThisDayItem[] } | null>(null);
  const [selectedOtdYear, setSelectedOtdYear] = useState<number | 'ALL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeChapter, setActiveChapter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  // Create / Edit Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formChapter, setFormChapter] = useState('Reflections');
  const [formContent, setFormContent] = useState('');
  const [formTags, setFormTags] = useState('');
  const [saving, setSaving] = useState(false);
  const [reprocessing, setReprocessing] = useState(false);

  // Full-Screen Interactive Book & Lightbox State
  const [bookOpen, setBookOpen] = useState(false);
  const [openedFromDeepLink, setOpenedFromDeepLink] = useState(false);
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [turnDirection, setTurnDirection] = useState<1 | -1>(1);
  const [isMobile, setIsMobile] = useState(false);
  const [lightboxEntry, setLightboxEntry] = useState<JournalEntry | null>(null);
  const [showOcrInLightbox, setShowOcrInLightbox] = useState(true);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const check = () => setIsMobile(typeof window !== 'undefined' && window.innerWidth < 860);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const loadJournal = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const now = new Date();
      const tzOffsetMinutes = -now.getTimezoneOffset();
      const [listRes, otdRes] = await Promise.all([
        apiService.listJournalEntries(),
        apiService.getOnThisDay(now.getMonth() + 1, now.getDate(), tzOffsetMinutes).catch(() => null),
      ]);
      const loaded: JournalEntry[] = Array.isArray(listRes) ? listRes : [];
      setEntries(loaded);
      if (otdRes) setOnThisDay(otdRes);

      if (typeof window !== 'undefined') {
        const entryParam = new URLSearchParams(window.location.search).get('entry');
        if (entryParam) {
          const allPages = buildBookPages(loaded);
          const pIdx = allPages.findIndex((pg) => pg.kind === 'entry_page' && pg.entry.id === entryParam);
          if (pIdx >= 0) {
            setSpreadIndex(Math.floor(pIdx / (window.innerWidth < 860 ? 1 : 2)));
            setOpenedFromDeepLink(true);
            setBookOpen(true);
          }
        }
      }
    } catch (err: any) {
      setErrorMsg(
        err?.message?.includes('401')
          ? 'Please sign in to open your Memory Book.'
          : 'Unable to load Memory Book entries.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJournal();
  }, [loadJournal]);

  const chapters = useMemo(() => {
    const set = new Set<string>(['All']);
    entries.forEach((e) => {
      if (e.chapter) set.add(e.chapter);
    });
    return Array.from(set);
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      const chMatch = activeChapter === 'All' || (e.chapter || 'Reflections') === activeChapter;
      const qMatch =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        (e.summary || '').toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q));
      return chMatch && qMatch;
    });
  }, [entries, activeChapter, searchQuery]);

  const bookPages = useMemo(() => buildBookPages(filteredEntries), [filteredEntries]);
  const pagesPerSpread = isMobile ? 1 : 2;
  const totalSpreads = Math.max(1, Math.ceil(bookPages.length / pagesPerSpread));
  const safeSpread = Math.min(spreadIndex, totalSpreads - 1);
  const leftPage = bookPages[safeSpread * pagesPerSpread] || null;
  const rightPage = pagesPerSpread === 2 ? bookPages[safeSpread * pagesPerSpread + 1] || null : null;

  const goPrevSpread = useCallback(() => {
    setTurnDirection(-1);
    setSpreadIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNextSpread = useCallback(() => {
    setTurnDirection(1);
    setSpreadIndex((prev) => Math.min(totalSpreads - 1, prev + 1));
  }, [totalSpreads]);

  const handleCloseBook = useCallback(() => {
    setBookOpen(false);
    if (openedFromDeepLink && typeof window !== 'undefined' && window.history.length > 1) {
      setOpenedFromDeepLink(false);
      router.back();
    }
  }, [openedFromDeepLink, router]);

  useEffect(() => {
    if (!bookOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (lightboxEntry) {
        if (e.key === 'Escape') setLightboxEntry(null);
        return;
      }
      if (e.key === 'Escape') handleCloseBook();
      else if (e.key === 'ArrowLeft') goPrevSpread();
      else if (e.key === 'ArrowRight') goNextSpread();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bookOpen, lightboxEntry, handleCloseBook, goPrevSpread, goNextSpread]);

  const openBookAtEntry = (entryId: string) => {
    const idx = bookPages.findIndex((pg) => pg.kind === 'entry_page' && pg.entry.id === entryId);
    setSpreadIndex(idx >= 0 ? Math.floor(idx / pagesPerSpread) : 0);
    setOpenedFromDeepLink(false);
    setBookOpen(true);
  };

  const openNewModal = () => {
    setEditingEntry(null);
    setFormTitle('');
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormChapter('Reflections');
    setFormContent('');
    setFormTags('');
    setShowCreateModal(true);
  };

  const openEditModal = (entry: JournalEntry) => {
    setEditingEntry(entry);
    setFormTitle(entry.title);
    setFormDate(entry.entry_date);
    setFormChapter(entry.chapter || 'Reflections');
    setFormContent(entry.content);
    setFormTags(entry.tags.join(', '));
    setShowCreateModal(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;
    setSaving(true);
    setErrorMsg(null);
    const parsedTags = formTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    try {
      if (editingEntry) {
        await apiService.updateJournalEntry(editingEntry.id, {
          title: formTitle.trim(),
          entry_date: formDate,
          chapter: formChapter.trim() || 'Reflections',
          content: formContent.trim(),
          tags: parsedTags,
        });
        addNotification({ type: 'success', title: 'Entry Saved', message: `"${formTitle.trim()}" updated in Memory Book.`, duration: 3500 });
      } else {
        await apiService.createJournalEntry({
          title: formTitle.trim(),
          entry_date: formDate,
          chapter: formChapter.trim() || 'Reflections',
          content: formContent.trim(),
          tags: parsedTags,
        });
        addNotification({ type: 'success', title: 'Entry Added', message: `"${formTitle.trim()}" inscribed in Memory Book.`, duration: 3500 });
      }
      setShowCreateModal(false);
      await loadJournal();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save journal entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const created: JournalEntry = await apiService.uploadJournalPage(file);
      await loadJournal();
      openEditModal(created);
      addNotification({
        type: created.processing_status === 'COMPLETED' ? 'success' : 'warning',
        title: created.processing_status === 'COMPLETED' ? 'Handwritten Page Transcribed' : 'OCR Preserved (AI Unavailable)',
        message:
          created.processing_error ||
          'Original scan & verbatim OCR text preserved. Review and refine your entry before saving.',
        duration: 5000,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to upload handwritten journal page.');
    } finally {
      setUploading(false);
    }
  };

  const handleReprocess = async () => {
    if (!editingEntry) return;
    setReprocessing(true);
    try {
      const updated: JournalEntry = await apiService.reprocessJournalEntry(editingEntry.id);
      setEditingEntry(updated);
      if (updated.ai_draft_text) setFormContent(updated.ai_draft_text);
      if (updated.tags?.length) setFormTags(updated.tags.join(', '));
      await loadJournal();
    } catch (err: any) {
      setErrorMsg(err?.message || 'AI reprocessing failed.');
    } finally {
      setReprocessing(false);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    setErrorMsg(null);
    try {
      await apiService.deleteJournalEntry(id);
      await loadJournal();
      addNotification({ type: 'success', title: 'Entry Removed', message: 'Journal entry removed from Memory Book.', duration: 3000 });
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to delete journal entry.');
    }
  };

  const filteredOtdItems = useMemo(() => {
    if (!onThisDay) return [];
    if (selectedOtdYear === 'ALL') return onThisDay.items;
    return onThisDay.items.filter((i) => i.year === selectedOtdYear);
  }, [onThisDay, selectedOtdYear]);

  const renderPageContent = (pg: BookPage | null, pageNum: number) => {
    if (!pg) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100%', color: '#8A7760', fontStyle: 'italic' }} className="mb-prose">
          <div style={{ fontSize: 13 }}>Finis • End of Selected Chapter</div>
        </div>
      );
    }

    if (pg.kind === 'chapter_cover') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center', textAlign: 'center', height: '100%', padding: '24px 12px' }}>
          <div />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ fontSize: 11, letterSpacing: '0.24em', textTransform: 'uppercase', color: '#8B6D47', fontWeight: 600, marginBottom: 14 }}>
              Chapter {pg.romanNumeral}
            </div>
            <div style={{ width: 48, height: 1, background: 'rgba(139, 109, 71, 0.45)', marginBottom: 20 }} />
            <h2 className="mb-display" style={{ fontSize: 'clamp(1.85rem, 3vw, 2.6rem)', fontWeight: 700, color: '#241A12', margin: '0 0 12px', lineHeight: 1.15 }}>
              {pg.chapter}
            </h2>
            <p className="mb-prose" style={{ fontSize: 13.5, fontStyle: 'italic', color: '#6E5A47', margin: '0 0 20px' }}>
              {pg.entryCount} {pg.entryCount === 1 ? 'entry' : 'entries'} • {pg.dateSpan}
            </p>
            <div style={{ width: 48, height: 1, background: 'rgba(139, 109, 71, 0.45)' }} />
          </div>
          <div className="mb-prose" style={{ fontSize: 11, color: '#7A6248' }}>
            Page {pageNum} of {bookPages.length}
          </div>
        </div>
      );
    }

    const { entry, chunkText, isFirstPageOfEntry, partIndex, totalParts } = pg;
    const isImage = Boolean(entry.source_mime_type?.startsWith('image/'));
    const imgBroken = Boolean(brokenImages[entry.id]);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
        <div>
          {/* Folio Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid rgba(110, 82, 52, 0.18)', paddingBottom: 8, marginBottom: 16 }}>
            <span style={{ fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#7A6248', fontWeight: 600 }}>
              {entry.entry_date}
            </span>
            <span style={{ fontSize: 11, fontStyle: 'italic', color: '#8A735A' }} className="mb-prose">
              {entry.chapter || 'Reflections'}{totalParts > 1 ? ` • Part ${partIndex + 1}/${totalParts}` : ''}
            </span>
          </div>

          <h2 className="mb-display" style={{ fontSize: isFirstPageOfEntry ? 'clamp(1.45rem, 2.2vw, 1.95rem)' : '1.25rem', fontWeight: 700, color: '#20160F', margin: '0 0 14px', lineHeight: 1.2 }}>
            {entry.title}{!isFirstPageOfEntry ? ' (continued)' : ''}
          </h2>

          {/* Integrated Mounted Scan / Photo Plate on First Page */}
          {isFirstPageOfEntry && entry.source_file_url && (
            <div style={{ marginBottom: 16, padding: 8, background: '#F4ECDC', border: '1px solid rgba(110, 82, 52, 0.25)', boxShadow: '0 3px 10px rgba(32, 22, 15, 0.08)' }}>
              {isImage && !imgBroken ? (
                <div>
                  <img
                    src={entry.source_file_url}
                    alt={`Handwritten scan for ${entry.title}`}
                    onError={() => setBrokenImages((prev) => ({ ...prev, [entry.id]: true }))}
                    onClick={() => {
                      setShowOcrInLightbox(true);
                      setLightboxEntry(entry);
                    }}
                    style={{ width: '100%', maxHeight: 155, minHeight: 88, objectFit: 'cover', display: 'block', cursor: 'zoom-in', border: '1px solid rgba(90,65,38,0.16)', background: '#EAE0CC' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6 }}>
                    <span className="mb-prose" style={{ fontSize: 11, fontStyle: 'italic', color: '#6E5A47' }}>
                      Original Handwritten Plate
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOcrInLightbox(true);
                        setLightboxEntry(entry);
                      }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 9px', background: '#2C2016', color: '#FBF7ED', border: 'none', fontSize: 10.5, fontWeight: 600, cursor: 'pointer' }}
                    >
                      <Maximize2 size={11} />
                      <span>Inspect Original</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 8px', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#4B3A29' }} className="mb-prose">
                    <FileText size={15} color="#7A5C38" />
                    <span>{imgBroken ? 'Original Scan Plate (preview unavailable)' : 'Archival PDF Manuscript'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOcrInLightbox(true);
                      setLightboxEntry(entry);
                    }}
                    style={{ padding: '4px 10px', background: '#2C2016', color: '#FBF7ED', border: 'none', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
                  >
                    Inspect Scan &amp; OCR
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Editorial Serif Body Prose */}
          <div className="mb-prose" style={{ fontSize: 15, lineHeight: 1.82, color: '#2B2118', whiteSpace: 'pre-wrap', maxWidth: '62ch' }}>
            {chunkText}
          </div>

          {partIndex === totalParts - 1 && entry.tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
              {entry.tags.map((t) => (
                <span key={t} className="mb-prose" style={{ fontSize: 11.5, fontStyle: 'italic', color: '#6E5A47' }}>
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Folio */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, marginTop: 16, borderTop: '1px solid rgba(110, 82, 52, 0.16)', fontSize: 11, color: '#7A6248' }} className="mb-prose">
          <span>Page {pageNum} of {bookPages.length}</span>
          <button
            type="button"
            onClick={() => openEditModal(entry)}
            style={{ background: 'transparent', border: 'none', color: '#7A5C38', fontSize: 11, fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
          >
            Edit Entry
          </button>
        </div>
      </div>
    );
  };

  return (
    <AppShell activeTab="journal">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22, paddingBottom: 48 }}>
        {/* ── 1. ARCHIVAL WALNUT & PARCHMENT HEADER ───────────────────────── */}
        <section className="mb-walnut-shell" style={{ borderRadius: 6, padding: 'clamp(22px, 3vw, 34px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 18 }}>
            <div style={{ maxWidth: 660 }}>
              <div style={{ fontSize: 11, letterSpacing: '0.16em', textTransform: 'uppercase', color: '#7A5C38', fontWeight: 700, marginBottom: 6 }}>
                LifeSphere Personal Archive
              </div>
              <h1 className="mb-display" style={{ fontSize: 'clamp(1.95rem, 3.2vw, 2.75rem)', fontWeight: 700, color: '#20160F', margin: '0 0 8px', lineHeight: 1.12 }}>
                Memory Book
              </h1>
              <p className="mb-prose" style={{ fontSize: 14.5, color: '#4A3A2A', margin: 0, lineHeight: 1.6 }}>
                A quiet, permanent journal for handwritten pages and personal reflections. Original scans and extracted handwriting are preserved alongside your edited prose.
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => {
                  setSpreadIndex(0);
                  setOpenedFromDeepLink(false);
                  setBookOpen(true);
                }}
                disabled={bookPages.length === 0}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '10px 18px',
                  borderRadius: 4,
                  background: bookPages.length > 0 ? '#241912' : '#9C8D7B',
                  color: '#FBF7ED',
                  border: '1px solid rgba(196, 160, 104, 0.4)',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: bookPages.length > 0 ? 'pointer' : 'not-allowed',
                }}
              >
                <BookOpen size={15} />
                <span>Open Memory Book ({entries.length})</span>
              </button>

              <button
                type="button"
                onClick={openNewModal}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '10px 16px',
                  borderRadius: 4,
                  background: '#6E4E2E',
                  color: '#FBF7ED',
                  border: 'none',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Plus size={15} />
                <span>New Entry</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/png,image/jpeg,image/jpg"
                aria-label="Upload handwritten journal page"
                style={{ display: 'none' }}
                onChange={handleUploadPage}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '10px 16px',
                  borderRadius: 4,
                  background: '#FBF7ED',
                  color: '#2B2118',
                  border: '1px solid rgba(110, 82, 52, 0.35)',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: uploading ? 'wait' : 'pointer',
                }}
              >
                <FileUp size={15} />
                <span>{uploading ? 'Transcribing Page...' : 'Upload Handwritten Page'}</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div style={{ marginTop: 14, padding: '10px 14px', borderRadius: 4, background: '#F7E3DF', border: '1px solid #C07A6B', color: '#6E2318', fontSize: 13, fontWeight: 600 }}>
              {errorMsg}
            </div>
          )}
        </section>

        {/* ── 2. ON THIS DAY — ARCHIVAL KEEPSAKES ────────────────────────── */}
        <section className="mb-archival-strip" style={{ borderRadius: 6, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Calendar size={16} color="#7A5C38" />
              <h2 className="mb-display" style={{ fontSize: 20, fontWeight: 700, color: '#241A12', margin: 0 }}>
                On This Day {onThisDay ? `• ${String(onThisDay.month).padStart(2, '0')}/${String(onThisDay.day).padStart(2, '0')}` : ''}
              </h2>
            </div>

            {onThisDay && onThisDay.years.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setSelectedOtdYear('ALL')}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 3,
                    fontSize: 11.5,
                    fontWeight: 600,
                    background: selectedOtdYear === 'ALL' ? '#241912' : 'transparent',
                    color: selectedOtdYear === 'ALL' ? '#FBF7ED' : '#5E4B38',
                    border: '1px solid rgba(110, 82, 52, 0.3)',
                    cursor: 'pointer',
                  }}
                >
                  All Years
                </button>
                {onThisDay.years.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedOtdYear(yr)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 3,
                      fontSize: 11.5,
                      fontWeight: 700,
                      background: selectedOtdYear === yr ? '#241912' : 'transparent',
                      color: selectedOtdYear === yr ? '#FBF7ED' : '#5E4B38',
                      border: '1px solid rgba(110, 82, 52, 0.3)',
                      cursor: 'pointer',
                    }}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!onThisDay || filteredOtdItems.length === 0 ? (
            <div className="mb-prose" style={{ fontSize: 13.5, fontStyle: 'italic', color: '#6E5A47', padding: '6px 0' }}>
              No keepsakes recorded on this calendar date from previous years yet.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              {filteredOtdItems.map((item) => (
                <Link
                  key={`${item.type}-${item.id}`}
                  href={item.navigation_target}
                  style={{
                    display: 'block',
                    padding: 14,
                    borderRadius: 4,
                    background: '#FCF9F2',
                    border: '1px solid rgba(122, 92, 58, 0.24)',
                    textDecoration: 'none',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
                    <span className="mb-display" style={{ fontSize: 19, fontWeight: 700, color: '#7A5C38' }}>
                      {item.year}
                    </span>
                    <span style={{ fontSize: 10.5, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#7D6852', fontWeight: 600 }}>
                      {item.type.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="mb-display" style={{ fontSize: 16, fontWeight: 700, color: '#241A12', marginBottom: 4 }}>{item.title}</div>
                  {item.description && (
                    <div className="mb-prose" style={{ fontSize: 12.5, color: '#4E3E2E', lineHeight: 1.5 }}>
                      {item.description.slice(0, 120)}{item.description.length > 120 ? '…' : ''}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* ── 3. TABLE OF CONTENTS / CHAPTER & ENTRY INDEX ────────────────── */}
        <section className="mb-archival-strip" style={{ borderRadius: 6, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16, paddingBottom: 12, borderBottom: '1px solid rgba(110, 82, 52, 0.18)' }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {chapters.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setActiveChapter(ch)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: 3,
                    fontSize: 12,
                    fontWeight: 600,
                    border: activeChapter === ch ? '1px solid #241912' : '1px solid rgba(110, 82, 52, 0.25)',
                    background: activeChapter === ch ? '#241912' : 'transparent',
                    color: activeChapter === ch ? '#FBF7ED' : '#4E3E2E',
                    cursor: 'pointer',
                  }}
                >
                  {ch}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search entries by title, prose, or tag…"
              style={{
                minWidth: 240,
                padding: '7px 12px',
                borderRadius: 4,
                border: '1px solid rgba(110, 82, 52, 0.3)',
                background: '#FCF9F2',
                color: '#241A12',
                fontSize: 12.5,
              }}
            />
          </div>

          {loading ? (
            <div className="mb-prose" style={{ color: '#6E5A47', fontSize: 14, padding: '16px 0' }}>Opening journal archive…</div>
          ) : filteredEntries.length === 0 ? (
            <div className="mb-prose" style={{ color: '#6E5A47', fontSize: 14, padding: '18px 0' }}>
              No journal entries yet. Use <strong>New Entry</strong> or <strong>Upload Handwritten Page</strong> to inscribe your first page.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', divideY: '1px solid rgba(110, 82, 52, 0.14)' } as React.CSSProperties}>
              {filteredEntries.map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    padding: '14px 4px',
                    borderBottom: '1px solid rgba(110, 82, 52, 0.15)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 14,
                  }}
                >
                  <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5, color: '#7A5C38', marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, letterSpacing: '0.06em' }}>{entry.entry_date}</span>
                      <span>•</span>
                      <span style={{ fontStyle: 'italic' }} className="mb-prose">{entry.chapter || 'Reflections'}</span>
                      {entry.source_file_url && (
                        <>
                          <span>•</span>
                          <span>Handwritten Scan Attached</span>
                        </>
                      )}
                    </div>
                    <h3
                      onClick={() => openBookAtEntry(entry.id)}
                      className="mb-display"
                      style={{ fontSize: 20, fontWeight: 700, color: '#20160F', margin: '0 0 4px', cursor: 'pointer' }}
                    >
                      {entry.title}
                    </h3>
                    <p className="mb-prose" style={{ fontSize: 13.5, color: '#4A3A2A', margin: 0, lineHeight: 1.55 }}>
                      {(entry.summary || entry.content).slice(0, 180)}
                      {(entry.summary || entry.content).length > 180 ? '…' : ''}
                    </p>
                    {entry.tags.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                        {entry.tags.map((t) => (
                          <span key={t} className="mb-prose" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 11.5, color: '#6E5A47', fontStyle: 'italic' }}>
                            <Tag size={10} />
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    {entry.processing_status === 'AI_UNAVAILABLE' && (
                      <div style={{ marginTop: 6, fontSize: 11.5, color: '#8A5218', fontWeight: 600 }}>
                        AI transcription unavailable — original OCR text preserved for manual editing.
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => openBookAtEntry(entry.id)}
                      style={{
                        padding: '7px 13px',
                        borderRadius: 4,
                        background: '#241912',
                        color: '#FBF7ED',
                        border: 'none',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      Read in Book
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${entry.title}`}
                      onClick={() => openEditModal(entry)}
                      style={{ padding: '7px 9px', borderRadius: 4, background: 'transparent', border: '1px solid rgba(110, 82, 52, 0.3)', color: '#4A3A2A', cursor: 'pointer' }}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${entry.title}`}
                      onClick={() => handleDeleteEntry(entry.id)}
                      style={{ padding: '7px 9px', borderRadius: 4, background: 'transparent', border: '1px solid rgba(168, 72, 58, 0.35)', color: '#8B2E22', cursor: 'pointer' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ── 4. CREATE / EDIT & ORIGINAL OCR PRESERVATION MODAL ──────────── */}
      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 140,
            background: 'rgba(14, 10, 7, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <form
            onSubmit={handleSaveEntry}
            className="mb-archival-strip"
            style={{
              width: '100%',
              maxWidth: editingEntry?.original_ocr_text ? 920 : 620,
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: 26,
              borderRadius: 6,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(110, 82, 52, 0.2)', paddingBottom: 10 }}>
              <h2 className="mb-display" style={{ fontSize: 22, fontWeight: 700, color: '#20160F', margin: 0 }}>
                {editingEntry ? 'Edit Journal Entry' : 'New Memory Book Entry'}
              </h2>
              <button type="button" onClick={() => setShowCreateModal(false)} style={{ background: 'transparent', border: 'none', color: '#5E4B38', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            {editingEntry?.processing_error && (
              <div style={{ padding: '10px 12px', borderRadius: 4, background: '#F9EEDB', border: '1px solid #C89B54', color: '#6E4A16', fontSize: 12.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span>{editingEntry.processing_error}</span>
                <button
                  type="button"
                  disabled={reprocessing}
                  onClick={handleReprocess}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 4, background: '#6E4E2E', color: '#FBF7ED', border: 'none', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
                >
                  <RefreshCw size={12} />
                  <span>{reprocessing ? 'Retrying...' : 'Retry AI'}</span>
                </button>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Entry Title"
                style={{ padding: '9px 12px', borderRadius: 4, border: '1px solid rgba(110, 82, 52, 0.3)', background: '#FCF9F2', color: '#20160F', fontSize: 13.5 }}
              />
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 4, border: '1px solid rgba(110, 82, 52, 0.3)', background: '#FCF9F2', color: '#20160F', fontSize: 13.5 }}
              />
              <input
                type="text"
                value={formChapter}
                onChange={(e) => setFormChapter(e.target.value)}
                placeholder="Chapter (e.g. Travel)"
                style={{ padding: '9px 12px', borderRadius: 4, border: '1px solid rgba(110, 82, 52, 0.3)', background: '#FCF9F2', color: '#20160F', fontSize: 13.5 }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: editingEntry?.original_ocr_text ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: 12 }}>
              {editingEntry?.original_ocr_text && (
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#6E5A47', marginBottom: 6 }}>
                    Original Extracted Handwriting (Preserved Read-Only)
                  </div>
                  <textarea
                    readOnly
                    value={editingEntry.original_ocr_text}
                    rows={9}
                    className="mb-prose"
                    style={{ width: '100%', padding: 10, borderRadius: 4, border: '1px solid rgba(110, 82, 52, 0.2)', background: '#F2E9D8', color: '#5A4836', fontSize: 13, lineHeight: 1.55 }}
                  />
                </div>
              )}

              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#3E2D1D', marginBottom: 6 }}>
                  Journal Draft / Saved Prose (Editable)
                </div>
                <textarea
                  required
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  rows={9}
                  placeholder="Write your journal memory…"
                  className="mb-prose"
                  style={{ width: '100%', padding: 10, borderRadius: 4, border: '1px solid rgba(110, 82, 52, 0.4)', background: '#FCF9F2', color: '#20160F', fontSize: 14, lineHeight: 1.65 }}
                />
              </div>
            </div>

            <input
              type="text"
              value={formTags}
              onChange={(e) => setFormTags(e.target.value)}
              placeholder="Tags (comma-separated, e.g. travel, family, milestone)"
              style={{ padding: '9px 12px', borderRadius: 4, border: '1px solid rgba(110, 82, 52, 0.3)', background: '#FCF9F2', color: '#20160F', fontSize: 13 }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              {editingEntry?.source_file_url ? (
                <a
                  href={editingEntry.source_file_url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: '#6E4E2E', textDecoration: 'underline', fontWeight: 600 }}
                >
                  <ExternalLink size={13} />
                  <span>Open Original Scan</span>
                </a>
              ) : (
                <span />
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{ padding: '9px 14px', borderRadius: 4, background: 'transparent', color: '#4A3A2A', border: '1px solid rgba(110, 82, 52, 0.3)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ padding: '9px 18px', borderRadius: 4, background: '#241912', color: '#FBF7ED', border: 'none', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                >
                  {saving ? 'Saving...' : 'Save Journal Entry'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── 5. FULL-SCREEN PHYSICAL MEMORY BOOK READER ──────────────────── */}
      {bookOpen && (
        <div
          role="dialog"
          aria-label="Interactive Memory Book Reader"
          className="mb-desk-surface"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 130,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: 'clamp(10px, 2vw, 22px)',
            overflow: 'hidden',
          }}
        >
          {/* Quiet Top Bookmark Ribbon + Close Book */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, maxWidth: 1180, width: '100%', margin: '0 auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="mb-display" style={{ fontSize: 15, fontWeight: 700, color: '#D6B98A', letterSpacing: '0.06em', marginRight: 6 }}>
                Memory Book
              </span>
              {chapters.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    setActiveChapter(ch);
                    setSpreadIndex(0);
                  }}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 3,
                    fontSize: 11.5,
                    fontWeight: 600,
                    background: activeChapter === ch ? '#C4A068' : 'rgba(255, 245, 225, 0.08)',
                    color: activeChapter === ch ? '#18100B' : '#DFD2BC',
                    border: '1px solid rgba(196, 160, 104, 0.25)',
                    cursor: 'pointer',
                  }}
                >
                  {ch}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCloseBook}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 4,
                background: 'rgba(255, 245, 225, 0.1)',
                color: '#F5EAD6',
                border: '1px solid rgba(196, 160, 104, 0.35)',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <X size={15} />
              <span>Close Book</span>
            </button>
          </div>

          {/* Physical Walnut Binding + Two-Page Parchment Spread */}
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: '10px 0' }}>
            <div className="mb-book-cover" style={{ width: '100%', maxWidth: 1160, height: '100%', maxHeight: 700, display: 'flex' }}>
              <div className="mb-paper-stack" style={{ flex: 1, position: 'relative', overflow: 'hidden', perspective: 1800 }}>
                {pagesPerSpread === 2 && <div className="mb-spine-gutter" />}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeChapter}-${safeSpread}-${pagesPerSpread}`}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: turnDirection * 12 }}
                    animate={{ opacity: 1, rotateY: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, rotateY: turnDirection * -12 }}
                    transition={{ duration: prefersReducedMotion ? 0.01 : 0.28, ease: 'easeOut' }}
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'grid',
                      gridTemplateColumns: pagesPerSpread === 2 ? '1fr 1fr' : '1fr',
                      transformOrigin: 'center center',
                    }}
                  >
                    {[leftPage, ...(pagesPerSpread === 2 ? [rightPage] : [])].map((pg, idx) => {
                      const pageNum = safeSpread * pagesPerSpread + idx + 1;
                      const pageClass =
                        pagesPerSpread === 1
                          ? 'mb-page-single'
                          : idx === 0
                            ? 'mb-page-left'
                            : 'mb-page-right';
                      return (
                        <div
                          key={pg ? pg.key : `blank-${idx}`}
                          className={`${pageClass} mb-paper-grain`}
                          style={{
                            padding: 'clamp(20px, 3vw, 42px)',
                            overflowY: 'auto',
                            height: '100%',
                            boxSizing: 'border-box',
                          }}
                        >
                          {renderPageContent(pg, pageNum)}
                        </div>
                      );
                    })}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Quiet Bottom Margin Navigation */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 18 }}>
            <button
              type="button"
              onClick={goPrevSpread}
              disabled={safeSpread <= 0}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 4,
                background: safeSpread > 0 ? 'rgba(255, 245, 225, 0.12)' : 'rgba(255, 245, 225, 0.04)',
                color: safeSpread > 0 ? '#F5EAD6' : '#6F6152',
                border: '1px solid rgba(196, 160, 104, 0.28)',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: safeSpread > 0 ? 'pointer' : 'not-allowed',
              }}
            >
              <ChevronLeft size={16} />
              <span>Previous Page</span>
            </button>

            <span className="mb-prose" style={{ fontSize: 13, color: '#D6B98A' }}>
              Spread {safeSpread + 1} / {totalSpreads}
            </span>

            <button
              type="button"
              onClick={goNextSpread}
              disabled={safeSpread >= totalSpreads - 1}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 4,
                background: safeSpread < totalSpreads - 1 ? 'rgba(255, 245, 225, 0.12)' : 'rgba(255, 245, 225, 0.04)',
                color: safeSpread < totalSpreads - 1 ? '#F5EAD6' : '#6F6152',
                border: '1px solid rgba(196, 160, 104, 0.28)',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: safeSpread < totalSpreads - 1 ? 'pointer' : 'not-allowed',
              }}
            >
              <span>Next Page</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* ── 6. ORIGINAL SCAN & PRESERVED OCR LIGHTBOX ─────────────────────── */}
      {lightboxEntry && (
        <div
          role="dialog"
          aria-label="Original Scan Inspection"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 150,
            background: 'rgba(10, 7, 5, 0.9)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 18,
          }}
        >
          <div className="mb-archival-strip" style={{ width: '100%', maxWidth: 980, maxHeight: '90vh', overflowY: 'auto', borderRadius: 6, padding: 22 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, borderBottom: '1px solid rgba(110, 82, 52, 0.2)', paddingBottom: 10 }}>
              <div>
                <h3 className="mb-display" style={{ fontSize: 20, fontWeight: 700, color: '#20160F', margin: 0 }}>
                  Original Scan — {lightboxEntry.title}
                </h3>
                <span style={{ fontSize: 12, color: '#6E5A47' }}>{lightboxEntry.entry_date}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {lightboxEntry.original_ocr_text && (
                  <button
                    type="button"
                    onClick={() => setShowOcrInLightbox((v) => !v)}
                    style={{ padding: '5px 10px', borderRadius: 4, background: '#F4ECDC', border: '1px solid rgba(110, 82, 52, 0.3)', fontSize: 12, fontWeight: 600, color: '#3E2D1D', cursor: 'pointer' }}
                  >
                    {showOcrInLightbox ? 'Hide Original OCR' : 'Show Original OCR'}
                  </button>
                )}
                <button type="button" onClick={() => setLightboxEntry(null)} style={{ background: 'transparent', border: 'none', color: '#4A3A2A', cursor: 'pointer' }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: showOcrInLightbox && lightboxEntry.original_ocr_text ? 'repeat(auto-fit, minmax(280px, 1fr))' : '1fr', gap: 16 }}>
              <div>
                {lightboxEntry.source_mime_type?.startsWith('image/') && lightboxEntry.source_file_url && !brokenImages[lightboxEntry.id] ? (
                  <img
                    src={lightboxEntry.source_file_url}
                    alt={`Original scan for ${lightboxEntry.title}`}
                    onError={() => setBrokenImages((prev) => ({ ...prev, [lightboxEntry.id]: true }))}
                    style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain', background: '#EDE3D0', border: '1px solid rgba(110, 82, 52, 0.25)' }}
                  />
                ) : (
                  <div style={{ padding: 28, background: '#EDE3D0', border: '1px solid rgba(110, 82, 52, 0.25)', textAlign: 'center' }}>
                    <FileText size={32} color="#7A5C38" style={{ margin: '0 auto 10px' }} />
                    <p className="mb-prose" style={{ fontSize: 13.5, color: '#4A3A2A', margin: '0 0 12px' }}>
                      {brokenImages[lightboxEntry.id]
                        ? 'Image preview could not be loaded. Open the signed archival file directly below.'
                        : 'PDF Manuscript Attachment'}
                    </p>
                    {lightboxEntry.source_file_url && (
                      <a href={lightboxEntry.source_file_url} target="_blank" rel="noreferrer" style={{ padding: '7px 14px', background: '#241912', color: '#FBF7ED', textDecoration: 'none', fontSize: 12.5, fontWeight: 600 }}>
                        Open Original File ↗
                      </a>
                    )}
                  </div>
                )}
              </div>

              {showOcrInLightbox && lightboxEntry.original_ocr_text && (
                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: '#6E5A47', marginBottom: 6 }}>
                    Preserved Verbatim OCR Text (Read-Only)
                  </div>
                  <div className="mb-prose" style={{ padding: 14, background: '#F4ECDC', border: '1px solid rgba(110, 82, 52, 0.22)', color: '#2B2118', fontSize: 13.5, lineHeight: 1.65, whiteSpace: 'pre-wrap', maxHeight: '60vh', overflowY: 'auto' }}>
                    {lightboxEntry.original_ocr_text}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
