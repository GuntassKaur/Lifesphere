'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Shield, Receipt, Sparkles, Bell, X, FileText, Cpu, Upload, Trash2, Loader2, Download } from 'lucide-react';
import { apiService } from '@/services/apiService';
import { useDocumentStore, DocumentData, SmartCollectionType } from '@/store/useDocumentStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useRouter } from 'next/navigation';
import DocumentViewer from '@/components/documents/DocumentViewer';
import OrbitalLibrary3D from '@/components/orbital/OrbitalLibrary3D';
import { useOrbitStore } from '@/store/useOrbitStore';

const CATEGORIES = [
  { id: 'all', label: 'All Artifacts' },
  { id: 'government', label: 'Government & ID' },
  { id: 'financial', label: 'Financial & Utility Bills' },
  { id: 'travel', label: 'Travel Vouchers' },
  { id: 'warranty', label: 'Appliance Warranties' },
  { id: 'medical', label: 'Medical Records' },
];

const CAT_COLORS: Record<string, { color: string; bg: string; border: string }> = {
  government: {
    color: '#9A6324',
    bg: 'rgba(154, 99, 36, 0.12)',
    border: 'rgba(154, 99, 36, 0.34)',
  },
  financial: {
    color: '#2F5D46',
    bg: 'rgba(47, 93, 70, 0.12)',
    border: 'rgba(47, 93, 70, 0.34)',
  },
  travel: {
    color: '#6E4E2E',
    bg: 'rgba(110, 78, 46, 0.12)',
    border: 'rgba(110, 78, 46, 0.34)',
  },
  warranty: {
    color: '#9C7A47',
    bg: 'rgba(196, 160, 104, 0.18)',
    border: 'rgba(156, 122, 71, 0.42)',
  },
  medical: {
    color: '#963B2D',
    bg: 'rgba(150, 59, 45, 0.12)',
    border: 'rgba(150, 59, 45, 0.34)',
  },
};

interface MappedDocument extends DocumentData {
  processingStatus?: string;
  fileUrl?: string;
  rawType?: string;
}

function mapDocCategory(docType?: string): SmartCollectionType {
  const t = (docType || '').toLowerCase();
  if (t === 'warranty') return 'warranty';
  if (t === 'invoice' || t === 'receipt' || t === 'utility_bill') return 'financial';
  if (t === 'travel') return 'travel';
  if (t === 'medical') return 'medical';
  return 'government';
}

function mapBackendDoc(d: any): MappedDocument {
  const meta = d.metadata_json || {};
  const amountVal = meta.total_amount ?? meta.amount;
  const currency = meta.currency || 'INR';
  const formattedAmount =
    amountVal !== undefined && amountVal !== null
      ? `${currency === 'INR' ? '₹' : `${currency} `}${Number(amountVal).toLocaleString()}`
      : undefined;
  const isPdf = (d.mime_type || '').includes('pdf') || (d.title || '').toLowerCase().endsWith('.pdf');
  return {
    id: d.id,
    title: d.title || 'Untitled Document',
    fileType: isPdf ? 'pdf' : 'image',
    category: mapDocCategory(d.document_type),
    rawType: d.document_type,
    date: d.upload_date ? new Date(d.upload_date).toLocaleDateString() : 'Recent',
    summary: d.summary || 'Pending AI summary — click to inspect OCR or run analysis.',
    ocrText: d.extracted_text || '',
    amount: formattedAmount,
    vendor: meta.vendor || undefined,
    expiryDate: meta.expiry_date || undefined,
    documentNo: meta.invoice_number || meta.bill_number || undefined,
    extractedMetadata: {
      vendor: meta.vendor,
      amount: formattedAmount,
      expiryDate: meta.expiry_date,
      documentNo: meta.invoice_number || meta.bill_number,
    },
    tags: [d.document_type || 'document', d.processing_status || 'pending'].filter(Boolean),
    processingStatus: d.processing_status || 'pending',
    fileUrl: d.file_url,
    hasOriginalFile: Boolean(d.storage_path),
  };
}

export default function DocumentsVault() {
  const router = useRouter();
  const { setOpenedDoc, setSelectedDoc } = useDocumentStore();
  const { addNotification } = useNotificationStore();
  const { setIsOpen: setOrbitOpen, sendMessage } = useOrbitStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [documents, setDocuments] = useState<MappedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadStage, setUploadStage] = useState<string | null>(null);
  const [activeCollection, setActiveCollection] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await apiService.fetchDocuments();
      const mapped = Array.isArray(rows) ? rows.map(mapBackendDoc) : [];
      setDocuments(mapped);
      if (typeof window !== 'undefined') {
        const hl = new URLSearchParams(window.location.search).get('highlight');
        if (hl) {
          const target = mapped.find((d) => d.id === hl);
          if (target) setOpenedDoc(target as any);
        }
      }
    } catch {
      setErrorMsg('Unable to load documents from the vault. Please ensure you are signed in.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
    const onUpdate = () => loadDocuments();
    window.addEventListener('lifesphere:data-updated', onUpdate);
    return () => window.removeEventListener('lifesphere:data-updated', onUpdate);
  }, [loadDocuments]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      setUploadStage('Uploading to Private Vault…');
      const uploaded = await apiService.uploadDocument(file);
      const docId = uploaded.document_id;
      await loadDocuments();

      setUploadStage('Extracting OCR text…');
      await apiService.processDocument(docId);

      setUploadStage('Analyzing with Gemini…');
      await apiService.analyzeDocument(docId);

      setUploadStage('Indexing vector embeddings…');
      await apiService.embedDocument(docId);

      await loadDocuments();
      addNotification({
        type: 'success',
        title: 'Document Processed',
        message: `"${file.name}" uploaded, OCR-extracted, analyzed, and indexed for Orbit RAG.`,
        duration: 4500,
      });
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Document Pipeline Error',
        message: err?.message || 'Failed to upload or process document.',
        duration: 4500,
      });
    } finally {
      setUploadStage(null);
    }
  };

  const handleDownload = async (doc: MappedDocument) => {
    if (downloadingId) return;
    if (doc.hasOriginalFile === false) {
      addNotification({
        type: 'warning',
        title: 'Download Unavailable',
        message: 'Original file is not available for download.',
        duration: 3500,
      });
      return;
    }
    setDownloadingId(doc.id);
    const fallbackExt = doc.fileType === 'pdf' ? '.pdf' : doc.fileType === 'image' ? '.png' : '';
    const fallbackName = fallbackExt && !doc.title.toLowerCase().endsWith(fallbackExt)
      ? `${doc.title}${fallbackExt}`
      : doc.title;
    try {
      const savedAs = await apiService.downloadDocument(doc.id, fallbackName);
      addNotification({
        type: 'success',
        title: 'Download Started',
        message: `Downloading "${savedAs}" securely from your vault.`,
        duration: 2800,
      });
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Download Unavailable',
        message: err?.message || `Could not download "${doc.title}".`,
        duration: 4000,
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = (id: string, title: string) => {
    setDeleteTarget({ id, title });
  };

  const confirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    const { id, title } = deleteTarget;
    try {
      await apiService.deleteDocument(id);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      setDeleteTarget(null);
      addNotification({
        type: 'success',
        title: 'Document Deleted',
        message: `"${title}" permanently removed from vault & storage.`,
        duration: 3000,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Delete Failed',
        message: `Could not delete "${title}". Please try again.`,
        duration: 3500,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const filtered = documents.filter((doc) => {
    const matchCat = activeCollection === 'all' || doc.category === activeCollection;
    const matchSearch = searchQuery
      ? doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.ocrText?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.summary?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.tags?.some((t: string) => t.toLowerCase().includes(searchQuery.toLowerCase()))
      : true;
    return matchCat && matchSearch;
  });

  const passportDoc = documents.find(
    (d) => d.category === 'government' || d.title.toLowerCase().includes('passport')
  );
  const elecDoc = documents.find(
    (d) => d.category === 'financial' || d.rawType === 'utility_bill'
  );

  const handleReminder = async (doc: MappedDocument) => {
    try {
      const dueIso = doc.expiryDate
        ? new Date(doc.expiryDate).toISOString()
        : new Date(Date.now() + 7 * 86400000).toISOString();
      await apiService.createReminder({
        title: `${doc.title} deadline`,
        reminder_type: doc.category === 'warranty' ? 'warranty_expiration' : doc.category === 'financial' ? 'bill_due' : 'document_renewal',
        due_date: dueIso,
        status: 'pending',
        document_id: doc.id,
      });
      addNotification({
        type: 'success',
        title: 'Reminder Saved',
        message: `Alert scheduled in PostgreSQL for "${doc.title}".`,
        duration: 3500,
      });
    } catch {
      addNotification({
        type: 'warning',
        title: 'Reminder Failed',
        message: `Could not create reminder for "${doc.title}".`,
        duration: 3500,
      });
    }
  };

  const handleView = (doc: MappedDocument) => {
    setSelectedDoc(doc);
    setOpenedDoc(doc);
  };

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
          <div style={{ maxWidth: 640 }}>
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
              PRIVATE RLS DOCUMENT &amp; ARTIFACT VAULT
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
              Documents Vault
            </h1>
            <p
              style={{
                fontFamily: 'var(--font-prose)',
                fontSize: 15.5,
                color: '#D8CBB2',
                lineHeight: 1.65,
                margin: 0,
              }}
            >
              Electricity bills, appliance warranties, passports, and vouchers stored in your encrypted Supabase vault with automated OCR and Digital Twin calibration.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,image/png,image/jpeg,image/jpg"
              onChange={handleFileSelected}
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
              <span>{uploadStage || 'Upload Document'}</span>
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
                placeholder="Search OCR text, invoices, tags…"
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
          {CATEGORIES.map((cat) => {
            const active = activeCollection === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCollection(cat.id)}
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

      {/* ── PROACTIVE DOCUMENT INTELLIGENCE CARDS ── */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Sparkles size={14} style={{ color: '#9C7A47' }} />
          <span className="lg-meta-label" style={{ color: '#9C7A47' }}>
            PROACTIVE DOCUMENT &amp; TWIN INTELLIGENCE
          </span>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 16,
          }}
        >
          {/* Passport Renewal Card */}
          {passportDoc && (
            <div
              className="lg-card-light"
              style={{
                padding: '22px 24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: 195,
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: '#9A6324',
                      background: 'rgba(154, 99, 36, 0.12)',
                      border: '1px solid rgba(154, 99, 36, 0.34)',
                      padding: '3px 10px',
                      borderRadius: 999,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    Government ID
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 11.5,
                      color: '#6F5F4A',
                    }}
                  >
                    Expires {(passportDoc as any).expiryDate}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
                  <Shield size={17} style={{ color: '#9A6324', flexShrink: 0 }} />
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 19,
                      fontWeight: 600,
                      color: '#18100B',
                      margin: 0,
                    }}
                  >
                    Passport Renewal Approaching
                  </h3>
                </div>
                <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#6F5F4A', lineHeight: 1.6, margin: 0 }}>
                  Submit renewal online before September 1st to prevent international travel delays.
                </p>
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  paddingTop: 14,
                  borderTop: '1px solid rgba(110, 82, 52, 0.14)',
                  marginTop: 16,
                }}
              >
                <button
                  onClick={() => handleView(passportDoc)}
                  className="ls-btn-secondary"
                  style={{ flex: 1 }}
                >
                  Inspect Record
                </button>
                <button
                  onClick={() => handleReminder(passportDoc)}
                  className="ls-btn-primary"
                >
                  Set Reminder
                </button>
              </div>
            </div>
          )}

          {/* Electricity Bill → Digital Twin Calibration Card */}
          {elecDoc && (
            <div
              className="lg-card-light"
              style={{
                padding: '22px 24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: 195,
                borderColor: 'rgba(156, 122, 71, 0.38)',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: '#2F5D46',
                      background: 'rgba(47, 93, 70, 0.12)',
                      border: '1px solid rgba(47, 93, 70, 0.34)',
                      padding: '3px 10px',
                      borderRadius: 999,
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    Utility Invoice • Twin Linked
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 15,
                      fontWeight: 700,
                      color: '#2F5D46',
                    }}
                  >
                    {(elecDoc as any).amount}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
                  <Receipt size={17} style={{ color: '#9C7A47', flexShrink: 0 }} />
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 19,
                      fontWeight: 600,
                      color: '#18100B',
                      margin: 0,
                    }}
                  >
                    Power Bill Due Tomorrow (482 kWh)
                  </h3>
                </div>
                <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#6F5F4A', lineHeight: 1.6, margin: 0 }}>
                  Due on {(elecDoc as any).expiryDate}. OCR-verified units ready to calibrate your 3D Household Digital Twin.
                </p>
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  paddingTop: 14,
                  borderTop: '1px solid rgba(110, 82, 52, 0.14)',
                  marginTop: 16,
                }}
              >
                <button
                  onClick={() => handleView(elecDoc)}
                  className="ls-btn-secondary"
                  style={{ flex: 1 }}
                >
                  Inspect Invoice
                </button>
                <button
                  onClick={() => router.push('/twin?focus=calibration')}
                  className="ls-btn-gold"
                >
                  <Cpu size={14} />
                  <span>Calibrate Twin</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── TRUE 3D SOLAR-SYSTEM ORBITAL ARCHIVAL LIBRARY (REAL DOCUMENTS) ── */}
      {!loading && !errorMsg && (
        <OrbitalLibrary3D
          eyebrow="3D SOLAR-SYSTEM DOCUMENT LIBRARY"
          title="Every document, bound and in orbit."
          subtitle="Your persisted documents revolve around your LifeSphere core across concentric orbital paths. Hover to pause; click any hardcover volume to inspect."
          items={documents.map((doc) => ({
            id: doc.id,
            title: doc.title,
            category: doc.category,
            date: doc.date,
            summary: doc.summary,
            sourceType: 'document',
            onOpen: () => handleView(doc),
          }))}
          emptyActionLabel="Upload your first PDF or image to place it in orbit"
          onEmptyAction={() => fileInputRef.current?.click()}
          onAskOrbit={(item) => {
            setOrbitOpen(true);
            sendMessage(`Analyze document metadata for: ${item.title}`, () => {});
          }}
        />
      )}

      {/* ── ARTIFACTS GRID ── */}
      <div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 16,
          }}
        >
          <AnimatePresence>
            {filtered.map((doc, idx) => {
              const cc = CAT_COLORS[doc.category] || {
                color: '#9C7A47',
                bg: 'rgba(196, 160, 104, 0.16)',
                border: 'rgba(156, 122, 71, 0.35)',
              };
              return (
                <motion.div
                  key={doc.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: idx * 0.03 }}
                  onClick={() => handleView(doc)}
                  className="lg-card-light"
                  style={{
                    padding: '18px 20px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    {/* Top Row */}
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: 12,
                      }}
                    >
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 8,
                          background: cc.bg,
                          border: `1px solid ${cc.border}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <FileText size={18} style={{ color: cc.color }} />
                      </div>
                      {(doc as any).amount && (
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: '#2F5D46',
                          }}
                        >
                          {(doc as any).amount}
                        </span>
                      )}
                    </div>

                    {/* Title & Category */}
                    <div style={{ marginBottom: 8 }}>
                      <h3
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: 18,
                          fontWeight: 600,
                          color: '#18100B',
                          margin: '0 0 6px',
                          lineHeight: 1.25,
                        }}
                      >
                        {doc.title}
                      </h3>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color: cc.color,
                          background: cc.bg,
                          border: `1px solid ${cc.border}`,
                          padding: '3px 9px',
                          borderRadius: 999,
                          fontFamily: 'var(--font-mono)',
                          marginRight: 6,
                        }}
                      >
                        {doc.category}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 700,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                          color: doc.processingStatus === 'completed' ? '#2F5D46' : '#9A6324',
                          background: '#EFE6D4',
                          border: '1px solid rgba(110, 82, 52, 0.22)',
                          padding: '3px 8px',
                          borderRadius: 999,
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        OCR: {doc.processingStatus || 'pending'}
                      </span>
                    </div>

                    {doc.summary && (
                      <p
                        style={{
                          fontFamily: 'var(--font-prose)',
                          fontSize: 13,
                          color: '#6F5F4A',
                          lineHeight: 1.55,
                          margin: '8px 0 0',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical' as any,
                          overflow: 'hidden',
                        }}
                      >
                        {doc.summary}
                      </p>
                    )}
                  </div>

                  <div>
                    {(doc as any).expiryDate && (
                      <div
                        style={{
                          fontSize: 11.5,
                          color: '#9A6324',
                          fontFamily: 'var(--font-mono)',
                          marginBottom: 8,
                        }}
                      >
                        Expires {(doc as any).expiryDate}
                      </div>
                    )}

                    {/* Footer */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        paddingTop: 10,
                        borderTop: '1px solid rgba(110, 82, 52, 0.14)',
                      }}
                    >
                      <span
                        style={{
                          fontSize: 11,
                          color: '#6F5F4A',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {doc.date}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleReminder(doc);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#9C7A47',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          <Bell size={12} />
                          <span>Remind</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownload(doc);
                          }}
                          disabled={downloadingId === doc.id || doc.hasOriginalFile === false}
                          aria-label={
                            doc.hasOriginalFile === false
                              ? `Original file unavailable for ${doc.title}`
                              : `Download ${doc.title}`
                          }
                          title={
                            doc.hasOriginalFile === false
                              ? 'Original file is not available for download.'
                              : 'Download original file'
                          }
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 12,
                            fontWeight: 700,
                            color: doc.hasOriginalFile === false ? '#8B7963' : '#2F5D46',
                            background:
                              doc.hasOriginalFile === false
                                ? 'rgba(139, 121, 99, 0.08)'
                                : 'rgba(47, 93, 70, 0.09)',
                            border:
                              doc.hasOriginalFile === false
                                ? '1px solid rgba(139, 121, 99, 0.22)'
                                : '1px solid rgba(47, 93, 70, 0.25)',
                            borderRadius: 6,
                            padding: '3px 8px',
                            cursor:
                              doc.hasOriginalFile === false
                                ? 'not-allowed'
                                : downloadingId === doc.id
                                  ? 'wait'
                                  : 'pointer',
                            opacity: doc.hasOriginalFile === false ? 0.7 : downloadingId === doc.id ? 0.7 : 1,
                          }}
                        >
                          {downloadingId === doc.id ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                          <span>
                            {doc.hasOriginalFile === false
                              ? 'Unavailable'
                              : downloadingId === doc.id
                                ? 'Saving…'
                                : 'Download'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(doc.id, doc.title);
                          }}
                          aria-label={`Delete ${doc.title}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 12,
                            fontWeight: 700,
                            color: '#963B2D',
                            background: 'rgba(150, 59, 45, 0.08)',
                            border: '1px solid rgba(150, 59, 45, 0.22)',
                            borderRadius: 6,
                            padding: '3px 8px',
                            cursor: 'pointer',
                          }}
                          title="Delete document"
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {loading && (
            <div className="lg-card-light" style={{ gridColumn: '1 / -1', padding: '40px 24px', textAlign: 'center', color: '#6F5F4A' }}>
              <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 10px', color: '#9C7A47' }} />
              Loading documents from encrypted vault…
            </div>
          )}

          {!loading && errorMsg && (
            <div className="lg-card-light" style={{ gridColumn: '1 / -1', padding: '32px 24px', textAlign: 'center', color: '#963B2D' }}>
              {errorMsg}
            </div>
          )}

          {!loading && !errorMsg && filtered.length === 0 && (
            <div
              className="lg-card-light"
              style={{
                gridColumn: '1 / -1',
                padding: '48px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <FileText size={32} style={{ color: '#9C7A47' }} />
              <div style={{ fontSize: 19, fontWeight: 600, color: '#18100B', fontFamily: 'var(--font-display)' }}>
                No documents found
              </div>
              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 13.5, color: '#6F5F4A', margin: 0 }}>
                No records match &ldquo;{searchQuery || activeCollection}&rdquo;.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Document Intelligence Modal Viewer */}
      <DocumentViewer />

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-doc-title"
          onClick={() => !isDeleting && setDeleteTarget(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(12, 7, 5, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 420,
              background: '#FAF7F0',
              border: '1px solid rgba(196, 160, 104, 0.45)',
              borderRadius: 14,
              padding: 24,
              boxShadow: '0 24px 60px rgba(12, 7, 5, 0.5)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: 8, background: 'rgba(150, 59, 45, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#963B2D' }}>
                <Trash2 size={16} />
              </div>
              <h3 id="delete-doc-title" style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 600, color: '#18100B' }}>
                Delete Document?
              </h3>
            </div>
            <p style={{ margin: '0 0 18px', fontSize: 13.5, lineHeight: 1.55, color: '#6F5F4A', fontFamily: 'var(--font-prose)' }}>
              Are you sure you want to delete <strong style={{ color: '#18100B' }}>&ldquo;{deleteTarget.title}&rdquo;</strong>? This will remove the file from your vault and cloud storage.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteTarget(null)}
                className="ls-btn-secondary"
                style={{ padding: '8px 14px' }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                style={{
                  padding: '8px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: '#963B2D',
                  color: '#FBF7ED',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: isDeleting ? 'not-allowed' : 'pointer',
                  opacity: isDeleting ? 0.65 : 1,
                }}
              >
                {isDeleting ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
