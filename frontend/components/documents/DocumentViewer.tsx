'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, FileText, Copy, Sparkles, ShieldCheck, Download, Loader2 } from 'lucide-react';
import { useDocumentStore } from '@/store/useDocumentStore';
import { useOrbitStore } from '@/store/useOrbitStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { apiService } from '@/services/apiService';

export default function DocumentViewer() {
  const { openedDoc, setOpenedDoc } = useDocumentStore();
  const { setIsOpen: setOrbitOpen, sendMessage } = useOrbitStore();
  const addNotification = useNotificationStore((s) => s.addNotification);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    setDownloadError(null);
    setIsDownloading(false);
  }, [openedDoc?.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openedDoc) {
        setOpenedDoc(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    const handleDownload = async () => {
    if (!openedDoc || isDownloading) return;
    if (openedDoc.hasOriginalFile === false) {
      setDownloadError('Original file is not available for download.');
      return;
    }
    setIsDownloading(true);
    setDownloadError(null);
    const fallbackExt = openedDoc.fileType === 'pdf' ? '.pdf' : openedDoc.fileType === 'image' ? '.png' : '';
    const fallbackName = fallbackExt && !openedDoc.title.toLowerCase().endsWith(fallbackExt)
      ? `${openedDoc.title}${fallbackExt}`
      : openedDoc.title;
    try {
      const savedAs = await apiService.downloadDocument(openedDoc.id, fallbackName);
      addNotification({
        type: 'success',
        title: 'Download Started',
        message: `Downloading "${savedAs}" securely from your vault.`,
        duration: 2800,
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to download original file.';
      setDownloadError(msg);
      addNotification({
        type: 'warning',
        title: 'Download Unavailable',
        message: msg,
        duration: 4000,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openedDoc, setOpenedDoc]);

  useEffect(() => {
    if (openedDoc) {
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      const prevOverflow = document.body.style.overflow;
      const prevPadding = document.body.style.paddingRight;

      document.body.style.overflow = 'hidden';
      if (scrollbarWidth > 0) {
        document.body.style.paddingRight = `${scrollbarWidth}px`;
      }

      const handleDownload = async () => {
    if (!openedDoc || isDownloading) return;
    if (openedDoc.hasOriginalFile === false) {
      setDownloadError('Original file is not available for download.');
      return;
    }
    setIsDownloading(true);
    setDownloadError(null);
    const fallbackExt = openedDoc.fileType === 'pdf' ? '.pdf' : openedDoc.fileType === 'image' ? '.png' : '';
    const fallbackName = fallbackExt && !openedDoc.title.toLowerCase().endsWith(fallbackExt)
      ? `${openedDoc.title}${fallbackExt}`
      : openedDoc.title;
    try {
      const savedAs = await apiService.downloadDocument(openedDoc.id, fallbackName);
      addNotification({
        type: 'success',
        title: 'Download Started',
        message: `Downloading "${savedAs}" securely from your vault.`,
        duration: 2800,
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to download original file.';
      setDownloadError(msg);
      addNotification({
        type: 'warning',
        title: 'Download Unavailable',
        message: msg,
        duration: 4000,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return () => {
        document.body.style.overflow = prevOverflow;
        document.body.style.paddingRight = prevPadding;
      };
    }
  }, [openedDoc]);

  const handleQueryInOrbit = (title: string) => {
    setOrbitOpen(true);
    sendMessage(`Analyze document metadata for: ${title}`, () => {});
  };

  const handleDownload = async () => {
    if (!openedDoc || isDownloading) return;
    if (openedDoc.hasOriginalFile === false) {
      setDownloadError('Original file is not available for download.');
      return;
    }
    setIsDownloading(true);
    setDownloadError(null);
    const fallbackExt = openedDoc.fileType === 'pdf' ? '.pdf' : openedDoc.fileType === 'image' ? '.png' : '';
    const fallbackName = fallbackExt && !openedDoc.title.toLowerCase().endsWith(fallbackExt)
      ? `${openedDoc.title}${fallbackExt}`
      : openedDoc.title;
    try {
      const savedAs = await apiService.downloadDocument(openedDoc.id, fallbackName);
      addNotification({
        type: 'success',
        title: 'Download Started',
        message: `Downloading "${savedAs}" securely from your vault.`,
        duration: 2800,
      });
    } catch (err: any) {
      const msg = err?.message || 'Unable to download original file.';
      setDownloadError(msg);
      addNotification({
        type: 'warning',
        title: 'Download Unavailable',
        message: msg,
        duration: 4000,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <AnimatePresence>
      {openedDoc && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(12, 7, 5, 0.94)',
            backdropFilter: 'blur(18px)',
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            color: '#FBF7ED',
          }}
        >
          {/* Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderBottom: '1px solid rgba(196, 160, 104, 0.22)',
              paddingBottom: 16,
              marginBottom: 12,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: '#241912',
                  border: '1px solid rgba(196, 160, 104, 0.38)',
                  color: '#C4A068',
                }}
              >
                <FileText size={18} />
              </div>
              <div>
                <div className="lg-meta-label" style={{ color: '#C4A068' }}>
                  DOCUMENT INTELLIGENCE VIEWER
                </div>
                <h2
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 20,
                    fontWeight: 600,
                    color: '#FBF7ED',
                    margin: '2px 0 0',
                  }}
                >
                  {openedDoc.title}
                </h2>
              </div>
            </div>

            <button
              onClick={() => setOpenedDoc(null)}
              style={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                border: '1px solid rgba(196, 160, 104, 0.32)',
                background: '#241912',
                color: '#FBF7ED',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Three-column Split View Canvas */}
          <div
            style={{
              flex: 1,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 20,
              overflowY: 'auto',
              margin: '12px 0',
            }}
          >
            {/* COLUMN 1: Document Preview */}
            <div
              className="lg-card"
              style={{
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div className="lg-meta-label" style={{ alignSelf: 'flex-start', color: '#C4A068' }}>
                DOCUMENT PREVIEW
              </div>

              <div
                style={{
                  width: '100%',
                  maxWidth: 310,
                  minHeight: 340,
                  border: '1px solid rgba(110, 82, 52, 0.24)',
                  background: '#FBF7ED',
                  borderRadius: 10,
                  padding: 22,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  margin: '16px 0',
                  color: '#18100B',
                }}
              >
                <div
                  style={{
                    borderBottom: '1px solid rgba(110, 82, 52, 0.16)',
                    paddingBottom: 12,
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 600, color: '#18100B', fontFamily: 'var(--font-display)' }}>
                    {(openedDoc as any).vendor ||
                      openedDoc.extractedMetadata?.vendor ||
                      'LifeSphere Archive'}
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      fontFamily: 'var(--font-mono)',
                      color: '#6F5F4A',
                      marginTop: 4,
                    }}
                  >
                    Date: {openedDoc.date}
                  </div>
                </div>

                <div style={{ flex: 1, padding: '16px 0' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#9C7A47', marginBottom: 6 }}>
                    Summary:
                  </div>
                  <div style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#4A3A2A', lineHeight: 1.6 }}>
                    {openedDoc.summary}
                  </div>
                </div>

                <div
                  style={{
                    borderTop: '1px solid rgba(110, 82, 52, 0.16)',
                    paddingTop: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#18100B',
                  }}
                >
                  <span>Total Amount:</span>
                  <span style={{ fontFamily: 'var(--font-mono)', color: '#2F5D46' }}>
                    {(openedDoc as any).amount || openedDoc.extractedMetadata?.amount || 'N/A'}
                  </span>
                </div>
              </div>

              <div
                style={{
                  fontSize: 11.5,
                  fontFamily: 'var(--font-mono)',
                  color: '#D8CBB2',
                }}
              >
                Page 1 of 1 • {openedDoc.fileType.toUpperCase()}
              </div>

              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading || openedDoc.hasOriginalFile === false}
                  aria-label={
                    openedDoc.hasOriginalFile === false
                      ? 'Original file is not available for download'
                      : 'Download original document'
                  }
                  title={
                    openedDoc.hasOriginalFile === false
                      ? 'Original file is not available for download.'
                      : 'Download original document'
                  }
                  style={{
                    width: '100%',
                    padding: '11px 16px',
                    borderRadius: 8,
                    background: '#18100B',
                    border:
                      openedDoc.hasOriginalFile === false
                        ? '1px solid rgba(196, 160, 104, 0.16)'
                        : '1px solid rgba(196, 160, 104, 0.34)',
                    color: openedDoc.hasOriginalFile === false ? '#A89882' : '#FBF7ED',
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    cursor:
                      openedDoc.hasOriginalFile === false
                        ? 'not-allowed'
                        : isDownloading
                          ? 'wait'
                          : 'pointer',
                    opacity: openedDoc.hasOriginalFile === false ? 0.65 : isDownloading ? 0.75 : 1,
                  }}
                >
                  {isDownloading ? (
                    <Loader2 size={14} className="animate-spin" style={{ color: '#C4A068' }} />
                  ) : (
                    <Download
                      size={14}
                      style={{ color: openedDoc.hasOriginalFile === false ? '#8B7963' : '#C4A068' }}
                    />
                  )}
                  <span>
                    {openedDoc.hasOriginalFile === false
                      ? 'Original File Unavailable'
                      : isDownloading
                        ? 'Downloading…'
                        : 'Download Original'}
                  </span>
                </button>
                {openedDoc.hasOriginalFile === false && (
                  <div
                    role="status"
                    style={{
                      fontSize: 12,
                      color: '#D8CBB2',
                      background: 'rgba(196, 160, 104, 0.08)',
                      border: '1px solid rgba(196, 160, 104, 0.2)',
                      borderRadius: 8,
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    Original file is not available for download.
                  </div>
                )}
                {downloadError && openedDoc.hasOriginalFile !== false && (
                  <div
                    role="alert"
                    style={{
                      fontSize: 12,
                      color: '#F2B8A2',
                      background: 'rgba(150, 59, 45, 0.24)',
                      border: '1px solid rgba(150, 59, 45, 0.45)',
                      borderRadius: 8,
                      padding: '8px 10px',
                      textAlign: 'center',
                    }}
                  >
                    {downloadError}
                  </div>
                )}
              </div>
            </div>

            {/* COLUMN 2: Raw Extracted Text */}
            <div
              className="lg-card"
              style={{
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div
                className="lg-meta-label"
                style={{
                  borderBottom: '1px solid rgba(196, 160, 104, 0.2)',
                  paddingBottom: 12,
                  color: '#E6CB97',
                }}
              >
                EXTRACTED OCR TEXT
              </div>

              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12.5,
                  color: '#D8CBB2',
                  lineHeight: 1.65,
                  margin: '16px 0',
                  padding: 16,
                  borderRadius: 10,
                  background: '#0C0705',
                  border: '1px solid rgba(196, 160, 104, 0.2)',
                }}
              >
                {openedDoc.ocrText}
              </div>

              <button
                onClick={() => navigator.clipboard.writeText(openedDoc.ocrText)}
                style={{
                  width: '100%',
                  padding: '11px 16px',
                  borderRadius: 8,
                  background: '#18100B',
                  border: '1px solid rgba(196, 160, 104, 0.34)',
                  color: '#FBF7ED',
                  fontSize: 12.5,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  cursor: 'pointer',
                }}
              >
                <Copy size={14} style={{ color: '#C4A068' }} />
                <span>Copy Extracted Text</span>
              </button>
            </div>

            {/* COLUMN 3: Document Insight & Actions */}
            <div
              className="lg-card"
              style={{
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div
                  className="lg-meta-label"
                  style={{
                    borderBottom: '1px solid rgba(196, 160, 104, 0.2)',
                    paddingBottom: 12,
                    color: '#C4A068',
                  }}
                >
                  EXTRACTED INTELLIGENCE
                </div>

                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#D8CBB2', marginBottom: 6 }}>
                    Summary
                  </div>
                  <p
                    style={{
                      fontFamily: 'var(--font-prose)',
                      fontSize: 13.5,
                      color: '#D8CBB2',
                      lineHeight: 1.6,
                      padding: 14,
                      background: '#0C0705',
                      border: '1px solid rgba(196, 160, 104, 0.2)',
                      borderRadius: 10,
                      margin: 0,
                    }}
                  >
                    {openedDoc.summary}
                  </p>
                </div>

                {((openedDoc as any).expiryDate || openedDoc.extractedMetadata?.expiryDate) && (
                  <div
                    style={{
                      padding: 14,
                      borderRadius: 10,
                      background: 'rgba(196, 160, 104, 0.14)',
                      border: '1px solid rgba(196, 160, 104, 0.38)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <ShieldCheck size={18} style={{ color: '#E6CB97', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#FBF7ED' }}>
                        Due / Expiration Alert
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: '#E6CB97',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        Expires{' '}
                        {(openedDoc as any).expiryDate || openedDoc.extractedMetadata?.expiryDate}
                      </div>
                    </div>
                  </div>
                )}

                {openedDoc.extractedMetadata?.entities && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#D8CBB2', marginBottom: 8 }}>
                      Identified Entities
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {openedDoc.extractedMetadata.entities.map((ent, idx) => (
                        <span
                          key={idx}
                          style={{
                            padding: '5px 12px',
                            borderRadius: 999,
                            background: '#0C0705',
                            border: '1px solid rgba(196, 160, 104, 0.35)',
                            fontSize: 12,
                            color: '#E6CB97',
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {ent}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={() => handleQueryInOrbit(openedDoc.title)}
                className="ls-btn-gold"
                style={{ width: '100%' }}
              >
                <Sparkles size={15} />
                <span>Ask Orbit AI About This Document</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
