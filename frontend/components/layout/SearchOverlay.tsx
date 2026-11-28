'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, History, ArrowRight, FileText, Image as ImageIcon, Compass, CreditCard, Sparkles, Bell, Zap, Loader2 } from 'lucide-react';
import { useSearchStore } from '@/store/useSearchStore';
import { apiService } from '@/services/apiService';
import { useRouter } from 'next/navigation';

interface SearchOverlayProps {
  onNavigate?: (tab: string) => void;
}

type NormalizedEntityType = 'document' | 'photo' | 'memory' | 'reminder' | 'subscription' | 'utility_record';

interface BackendSearchItem {
  id: string;
  type: string;
  title: string;
  snippet?: string;
  score?: number;
  file_url?: string;
  navigation_target?: string;
}

export default function SearchOverlay({ onNavigate }: SearchOverlayProps) {
  const router = useRouter();
  const { isOpen, query, recentSearches, openSearch, closeSearch, setQuery, addRecentSearch, clearRecentSearches } = useSearchStore();
  const inputRef = useRef<HTMLInputElement>(null);
  const [backendResults, setBackendResults] = useState<BackendSearchItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  // Global Cmd+K / Ctrl+K shortcut for SearchOverlay (non-shift, matching TopBar/Sidebar ⌘K badge)
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          closeSearch();
        } else {
          openSearch();
        }
      } else if (e.key === 'Escape' && isOpen) {
        closeSearch();
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [isOpen, openSearch, closeSearch]);

  useEffect(() => {
    if (isOpen) {
      setActiveIndex(-1);
      setTimeout(() => inputRef.current?.focus(), 100);
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      const prevOverflow = document.body.style.overflow;
      const prevPadding = document.body.style.paddingRight;

      document.body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }

      return () => {
        document.body.style.overflow = prevOverflow;
        document.body.style.paddingRight = prevPadding;
      };
    }
  }, [isOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!isOpen || !trimmed) {
      setBackendResults([]);
      setSearchError(null);
      setSearching(false);
      setActiveIndex(-1);
      return;
    }

    let cancelled = false;
    setSearching(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await apiService.searchVault(trimmed, 15);
        if (!cancelled) {
          const items = Array.isArray(res?.results) ? res.results : [];
          setBackendResults(items);
          setActiveIndex(items.length > 0 ? 0 : -1);
        }
      } catch (err: any) {
        if (!cancelled) {
          setBackendResults([]);
          setActiveIndex(-1);
          setSearchError(
            err?.message?.includes('401')
              ? 'Sign in to search your encrypted personal vault.'
              : 'Unable to reach search service.'
          );
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  const handleSearchSubmit = (searchTerm: string) => {
    if (!searchTerm.trim()) return;
    addRecentSearch(searchTerm);
  };

  const getIcon = (type: NormalizedEntityType) => {
    switch (type) {
      case 'document': return <FileText size={15} style={{ color: '#E6CB97' }} />;
      case 'photo': return <ImageIcon size={15} style={{ color: '#E3B7A0' }} />;
      case 'memory': return <Sparkles size={15} style={{ color: '#C4A068' }} />;
      case 'reminder': return <Bell size={15} style={{ color: '#D9A27A' }} />;
      case 'subscription': return <CreditCard size={15} style={{ color: '#9DBFA9' }} />;
      case 'utility_record': return <Zap size={15} style={{ color: '#8FB3C9' }} />;
      default: return <Compass size={15} style={{ color: '#C4A068' }} />;
    }
  };

  const mapEntityConfig = (item: BackendSearchItem): {
    type: NormalizedEntityType;
    category: string;
    route: string;
  } => {
    switch (item.type) {
      case 'photo':
        return {
          type: 'photo',
          category: 'Photos',
          route: item.navigation_target || `/photos?highlight=${item.id}`,
        };
      case 'memory_event':
        return {
          type: 'memory',
          category: 'Memories',
          route: item.navigation_target || `/timeline?highlight=${item.id}`,
        };
      case 'reminder':
        return {
          type: 'reminder',
          category: 'Reminders',
          route: item.navigation_target || `/upcoming?highlight=${item.id}`,
        };
      case 'subscription':
        return {
          type: 'subscription',
          category: 'Subscriptions',
          route: item.navigation_target || `/subscriptions?highlight=${item.id}`,
        };
      case 'utility_record':
        return {
          type: 'utility_record',
          category: 'Utilities',
          route: item.navigation_target || `/analytics?highlight=${item.id}`,
        };
      case 'document':
      default:
        return {
          type: 'document',
          category: 'Documents',
          route: item.navigation_target || `/documents?highlight=${item.id}`,
        };
    }
  };

  const q = query.trim();

  const results = backendResults.map((item) => {
    const cfg = mapEntityConfig(item);
    return {
      id: item.id,
      category: cfg.category,
      title: item.title,
      type: cfg.type,
      detail: item.snippet || `Relevance ${Math.round((item.score || 0.7) * 100)}%`,
      action: () => {
        if (onNavigate) {
          onNavigate(cfg.route.replace(/^\//, '').split('?')[0]);
        }
        router.push(cfg.route);
      },
    };
  });

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (results.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (e.key === 'ArrowUp') {
      if (results.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < results.length) {
        const chosen = results[activeIndex];
        handleSearchSubmit(query || chosen.title);
        chosen.action();
        closeSearch();
      } else {
        handleSearchSubmit(query);
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global Vault Search"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeSearch}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(12, 7, 5, 0.82)',
              backdropFilter: 'blur(12px)',
            }}
          />

          {/* Search Box Panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 700,
              background: 'radial-gradient(circle at 85% 15%, rgba(196, 160, 104, 0.12) 0%, transparent 45%), linear-gradient(160deg, #241912 0%, #18100B 65%, #0C0705 100%)',
              border: '1px solid rgba(196, 160, 104, 0.34)',
              borderRadius: 16,
              boxShadow: '0 28px 80px rgba(12, 7, 5, 0.82)',
              padding: '24px 28px',
              zIndex: 10,
              color: '#FBF7ED',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Input Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid rgba(196, 160, 104, 0.20)', paddingBottom: 16 }}>
              <Search size={18} style={{ color: '#C4A068' }} />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search memories, documents, photos, reminders, subscriptions, utilities…"
                aria-label="Search vault"
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  fontSize: 15,
                  color: '#FBF7ED',
                  outline: 'none',
                }}
              />
              <kbd style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: '#D8CBB2', border: '1px solid rgba(196, 160, 104, 0.28)', background: '#0C0705', borderRadius: 6, padding: '3px 8px' }}>
                ESC
              </kbd>
            </div>

            {/* Content Segment */}
            <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6 flex-1 overflow-y-auto min-h-0">
              {/* Left Column: Recent Queries */}
              <div className="md:col-span-4 space-y-3">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: '#D8CBB2', textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'var(--font-mono)' }}>
                  <span>Recent searches</span>
                  {recentSearches.length > 0 && (
                    <button onClick={clearRecentSearches} style={{ fontSize: 10.5, color: '#C4A068', background: 'none', border: 'none', cursor: 'pointer' }}>
                      Clear
                    </button>
                  )}
                </div>

                {recentSearches.length === 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: '#D8CBB2' }}>
                    <p style={{ margin: 0, color: '#B5A38C' }}>Try searching for:</p>
                    <button type="button" style={{ textAlign: 'left', color: '#C4A068', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }} onClick={() => setQuery('Passport')}>• Passport</button>
                    <button type="button" style={{ textAlign: 'left', color: '#C4A068', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }} onClick={() => setQuery('Electricity')}>• Electricity</button>
                    <button type="button" style={{ textAlign: 'left', color: '#C4A068', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }} onClick={() => setQuery('Warranty')}>• Warranty</button>
                    <button type="button" style={{ textAlign: 'left', color: '#C4A068', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }} onClick={() => setQuery('Netflix')}>• Netflix</button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {recentSearches.map((s) => (
                      <button
                        key={s}
                        onClick={() => setQuery(s)}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', fontSize: 13, color: '#D8CBB2', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 0' }}
                      >
                        <History size={13} style={{ color: '#C4A068' }} />
                        <span className="truncate">{s}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Search Matches */}
              <div className="md:col-span-8 space-y-3 pt-4 md:pt-0 md:pl-6 overflow-y-auto" style={{ borderLeft: '1px solid rgba(196, 160, 104, 0.18)' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#D8CBB2', textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'var(--font-mono)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>{query ? `Matches (${results.length})` : 'Vault Search'}</span>
                  {query && <span style={{ fontSize: 10, fontWeight: 500, color: '#C4A068' }}>Hybrid &amp; SQL search</span>}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} role="listbox" aria-label="Search results">
                  {results.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={`${item.type}-${item.id}`}
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => {
                          handleSearchSubmit(query || item.title);
                          item.action();
                          closeSearch();
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '12px 14px',
                          borderRadius: 10,
                          background: isActive ? '#2A1E16' : '#18100B',
                          border: isActive ? '1px solid rgba(196, 160, 104, 0.65)' : '1px solid rgba(196, 160, 104, 0.18)',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, paddingRight: 8 }}>
                          <div style={{ flexShrink: 0 }}>{getIcon(item.type)}</div>
                          <div style={{ minWidth: 0 }}>
                            <span style={{ fontSize: 9.5, fontWeight: 700, color: '#C4A068', textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'var(--font-mono)', display: 'block' }}>
                              {item.category}
                            </span>
                            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#FBF7ED', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.title}
                            </div>
                            <div style={{ fontSize: 11.5, color: '#D8CBB2', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {item.detail}
                            </div>
                          </div>
                        </div>
                        <ArrowRight size={15} style={{ color: isActive ? '#C4A068' : '#B5A38C', flexShrink: 0 }} />
                      </button>
                    );
                  })}

                  {searching && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#C4A068', padding: '12px 14px' }}>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Searching encrypted vault &amp; vector index…</span>
                    </div>
                  )}

                  {!searching && searchError && (
                    <div style={{ fontSize: 13, color: '#E6CB97', padding: '18px 16px', textAlign: 'center', background: '#18100B', borderRadius: 10, border: '1px solid rgba(196, 160, 104, 0.32)' }}>
                      {searchError}
                    </div>
                  )}

                  {!searching && !searchError && results.length === 0 && (
                    <div style={{ fontSize: 13, color: '#D8CBB2', padding: '28px 16px', textAlign: 'center', background: '#18100B', borderRadius: 10, border: '1px solid rgba(196, 160, 104, 0.16)' }}>
                      {q
                        ? 'No matching documents, photos, memories, reminders, subscriptions, or utility records found.'
                        : 'Type a query to search your documents, photos, memories, reminders, subscriptions, and utilities.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
