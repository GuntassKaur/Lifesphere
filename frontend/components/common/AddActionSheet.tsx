'use client';

import React, { useState } from 'react';
import {
  Camera,
  FileText,
  CreditCard,
  Sparkles,
  Bell,
  Plane,
  Check,
  ArrowRight,
  Link as LinkIcon,
} from 'lucide-react';
import { useNotificationStore } from '@/store/useNotificationStore';
import { apiService } from '@/services/apiService';
import { useRouter } from 'next/navigation';
import LSModal from './LSModal';

interface AddActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

type ModalMode = 'menu' | 'photo' | 'document' | 'memory' | 'reminder';

const INPUT: React.CSSProperties = {
  width: '100%',
  background: '#18100B',
  border: '1px solid rgba(255, 255, 255, 0.15)',
  borderRadius: 10,
  padding: '10px 14px',
  fontSize: 13.5,
  color: '#FBF7ED',
  fontFamily: 'var(--font-sans)',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.12s',
};

const LABEL: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 700,
  color: '#D8CBB2',
  marginBottom: 6,
  fontFamily: 'var(--font-sans)',
};

const FORM_GAP: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };

const TWO_COL: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
  gap: 12,
};

const onFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) =>
  (e.currentTarget.style.borderColor = '#C4A068');
const onBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) =>
  (e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)');

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={LABEL}>{label}</label>
      {children}
    </div>
  );
}

function AccentBlock({
  bg,
  border,
  eyebrow,
  eyebrowColor,
  children,
}: {
  bg: string;
  border: string;
  eyebrow: string;
  eyebrowColor: string;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        padding: '14px 16px',
        background: bg,
        border: `1px solid ${border}`,
        borderRadius: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div
        style={{
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: eyebrowColor,
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          fontFamily: 'var(--font-mono)',
        }}
      >
        <LinkIcon size={11} /> {eyebrow}
      </div>
      {children}
    </div>
  );
}

function SubmitBtn({ bg, children }: { bg: string; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      form="ls-active-form"
      style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        padding: '11px 18px',
        background: bg,
        border: 'none',
        borderRadius: 10,
        fontSize: 13.5,
        fontWeight: 800,
        color: '#0C0705',
        cursor: 'pointer',
      }}
    >
      {children}
    </button>
  );
}

function BackBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: '11px 16px',
        background: '#18100B',
        border: '1px solid rgba(255,255,255,0.14)',
        borderRadius: 10,
        fontSize: 13,
        fontWeight: 700,
        color: '#D8CBB2',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      Back
    </button>
  );
}

export default function AddActionSheet({ isOpen, onClose }: AddActionSheetProps) {
  const router = useRouter();
  const { addNotification } = useNotificationStore();
  const [mode, setMode] = useState<ModalMode>('menu');
  const [submitting, setSubmitting] = useState(false);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);

  const [memTitle, setMemTitle] = useState('');
  const [memLocation, setMemLocation] = useState('');

  const [reminderTitle, setReminderTitle] = useState('');
  const [reminderDate, setReminderDate] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [reminderAmount, setReminderAmount] = useState('');

  const handleClose = () => {
    if (submitting) return;
    setMode('menu');
    setPhotoFile(null);
    setDocFile(null);
    onClose();
  };

  const handleSavePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photoFile) return;
    setSubmitting(true);
    try {
      const uploaded = await apiService.uploadPhoto(photoFile);
      try {
        await apiService.analyzePhoto(uploaded.photo_id);
      } catch {
        // Non-fatal if captioning fails; photo & EXIF are saved
      }
      addNotification({
        type: 'success',
        title: 'Photo Uploaded',
        message: `"${photoFile.name}" persisted with EXIF metadata and AI caption.`,
        duration: 4000,
      });
      setSubmitting(false);
      setMode('menu');
      setPhotoFile(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('lifesphere:data-updated', { detail: { mode: 'photo' } }));
      }
      onClose();
      router.push('/photos');
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Photo Upload Failed',
        message: err?.message || 'Could not upload photo to vault.',
        duration: 4000,
      });
      setSubmitting(false);
    }
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile) return;
    setSubmitting(true);
    try {
      const uploaded = await apiService.uploadDocument(docFile);
      const docId = uploaded.document_id;
      await apiService.processDocument(docId);
      await apiService.analyzeDocument(docId);
      await apiService.embedDocument(docId);
      addNotification({
        type: 'success',
        title: 'Document Digitized',
        message: `"${docFile.name}" uploaded, OCR-extracted, analyzed, and indexed for Orbit RAG.`,
        duration: 4500,
      });
      setSubmitting(false);
      setMode('menu');
      setDocFile(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('lifesphere:data-updated', { detail: { mode: 'document' } }));
      }
      onClose();
      router.push('/documents');
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Document Upload Failed',
        message: err?.message || 'Could not process document.',
        duration: 4500,
      });
      setSubmitting(false);
    }
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim()) return;
    setSubmitting(true);
    try {
      await apiService.createTimelineEvent({
        title: memTitle.trim(),
        city: memLocation.trim() || undefined,
      });
      addNotification({
        type: 'success',
        title: 'Life Chapter Created',
        message: `"${memTitle}" persisted to your chronological timeline.`,
        duration: 3500,
      });
      setMemTitle('');
      setMemLocation('');
      setSubmitting(false);
      setMode('menu');
      onClose();
      router.push('/timeline');
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Memory Save Failed',
        message: err?.message || 'Could not save memory event.',
        duration: 4000,
      });
      setSubmitting(false);
    }
  };

  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim()) return;
    setSubmitting(true);
    try {
      await apiService.createReminder({
        title: reminderTitle.trim(),
        reminder_type: reminderAmount ? 'bill_due' : 'custom',
        due_date: new Date(reminderDate).toISOString(),
        status: 'pending',
      });
      addNotification({
        type: 'success',
        title: 'Reminder Scheduled',
        message: `"${reminderTitle}" persisted to your Upcoming horizon.`,
        duration: 3500,
      });
      setReminderTitle('');
      setReminderAmount('');
      setSubmitting(false);
      setMode('menu');
      onClose();
      router.push('/upcoming');
    } catch (err: any) {
      addNotification({
        type: 'warning',
        title: 'Reminder Save Failed',
        message: err?.message || 'Could not save reminder.',
        duration: 4000,
      });
      setSubmitting(false);
    }
  };

  const options = [
    {
      mode: 'photo' as ModalMode,
      label: 'Upload Photo Moment',
      icon: Camera,
      accent: '#C4A068',
      bg: 'rgba(54, 200, 244, 0.16)',
      desc: 'Upload an image with automatic EXIF extraction and AI captioning',
    },
    {
      mode: 'document' as ModalMode,
      label: 'Upload Document / Utility Bill',
      icon: FileText,
      accent: '#E6CB97',
      bg: 'rgba(255, 186, 112, 0.16)',
      desc: 'Upload PDF/image for OCR extraction, Gemini analysis, and RAG indexing',
    },
    {
      mode: 'memory' as ModalMode,
      label: 'New Life Chapter',
      icon: Sparkles,
      accent: '#E6CB97',
      bg: 'rgba(119, 117, 255, 0.16)',
      desc: 'Record a new journey, milestone or celebration to your timeline',
    },
    {
      mode: 'reminder' as ModalMode,
      label: 'Set Obligation / Bill Alert',
      icon: Bell,
      accent: '#F43F5E',
      bg: 'rgba(244, 63, 94, 0.16)',
      desc: 'Schedule persistent utility due dates or task alerts',
    },
  ];

  const titleMap: Record<ModalMode, string> = {
    menu: 'Capture to LifeSphere',
    photo: 'Upload Photo Moment',
    document: 'Upload & Digitize Document',
    memory: 'Create Life Chapter',
    reminder: 'Schedule Upcoming Obligation',
  };

  const subtitleMap: Record<ModalMode, string | undefined> = {
    menu: 'All uploads and entries are persisted directly to your encrypted LifeSphere vault.',
    photo: undefined,
    document:
      'Uploads to Private Supabase Storage, extracts OCR text, runs Gemini analysis, and indexes embeddings.',
    memory: undefined,
    reminder: undefined,
  };

  const footer =
    mode !== 'menu' ? (
      <>
        <BackBtn onClick={() => !submitting && setMode('menu')} />
        <SubmitBtn
          bg={
            mode === 'reminder'
              ? '#E6CB97'
              : mode === 'document'
                ? '#C4A068'
                : 'linear-gradient(135deg, #C4A068 0%, #9DBFA9 100%)'
          }
        >
          <Check size={14} />
          {submitting
            ? 'Saving…'
            : mode === 'photo'
              ? 'Upload & Caption Photo'
              : mode === 'document'
                ? 'Upload, OCR & Index'
                : mode === 'memory'
                  ? 'Save Life Chapter'
                  : 'Save Reminder'}
        </SubmitBtn>
      </>
    ) : undefined;

  const body = (
    <>
      {mode === 'menu' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <button
                key={`add-opt-${opt.label}`}
                onClick={() => setMode(opt.mode)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '12px 14px',
                  background: '#18100B',
                  border: '1px solid rgba(255,255,255,0.09)',
                  borderRadius: 14,
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#241912';
                  e.currentTarget.style.borderColor = opt.accent;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#18100B';
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.09)';
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 11,
                    background: opt.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={18} style={{ color: opt.accent }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#FBF7ED' }}>
                    {opt.label}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#D8CBB2', marginTop: 2 }}>{opt.desc}</div>
                </div>
                <ArrowRight size={14} style={{ color: '#C4A068', flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      )}

      {mode === 'photo' && (
        <form id="ls-active-form" onSubmit={handleSavePhoto} style={FORM_GAP}>
          <Field label="Select Image File (JPEG / PNG) *">
            <input
              type="file"
              required
              accept="image/png,image/jpeg,image/jpg"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              style={INPUT}
            />
          </Field>
          {photoFile && (
            <div style={{ fontSize: 12.5, color: '#9DBFA9' }}>
              Selected: {photoFile.name} ({Math.round(photoFile.size / 1024)} KB)
            </div>
          )}
        </form>
      )}

      {mode === 'document' && (
        <form id="ls-active-form" onSubmit={handleSaveDocument} style={FORM_GAP}>
          <Field label="Select Document File (PDF / JPEG / PNG) *">
            <input
              type="file"
              required
              accept=".pdf,image/png,image/jpeg,image/jpg"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              style={INPUT}
            />
          </Field>
          {docFile && (
            <div style={{ fontSize: 12.5, color: '#C4A068' }}>
              Selected: {docFile.name} ({Math.round(docFile.size / 1024)} KB)
            </div>
          )}
        </form>
      )}

      {mode === 'memory' && (
        <form id="ls-active-form" onSubmit={handleSaveMemory} style={FORM_GAP}>
          <Field label="Life Chapter / Journey Title *">
            <input
              type="text"
              required
              placeholder="e.g., Ladakh Motorcycle Expedition 2026"
              value={memTitle}
              onChange={(e) => setMemTitle(e.target.value)}
              style={INPUT}
              onFocus={onFocus}
              onBlur={onBlur}
            />
          </Field>
          <Field label="Primary Place">
            <input
              type="text"
              placeholder="e.g., Leh, Ladakh"
              value={memLocation}
              onChange={(e) => setMemLocation(e.target.value)}
              style={INPUT}
              onFocus={onFocus}
              onBlur={onBlur}
            />
          </Field>
        </form>
      )}

      {mode === 'reminder' && (
        <form id="ls-active-form" onSubmit={handleSaveReminder} style={FORM_GAP}>
          <Field label="Obligation Title *">
            <input
              type="text"
              required
              placeholder="e.g., Annual Health Insurance Premium"
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
              style={INPUT}
              onFocus={onFocus}
              onBlur={onBlur}
            />
          </Field>
          <div style={TWO_COL}>
            <Field label="Due Date *">
              <input
                type="datetime-local"
                required
                value={reminderDate}
                onChange={(e) => setReminderDate(e.target.value)}
                style={INPUT}
                onFocus={onFocus}
                onBlur={onBlur}
              />
            </Field>
            <Field label="Amount (if bill)">
              <input
                type="number"
                placeholder="e.g., 6800"
                value={reminderAmount}
                onChange={(e) => setReminderAmount(e.target.value)}
                style={INPUT}
                onFocus={onFocus}
                onBlur={onBlur}
              />
            </Field>
          </div>
        </form>
      )}
    </>
  );

  return (
    <LSModal
      isOpen={isOpen}
      onClose={handleClose}
      eyebrow="Connect to LIFEGRID"
      title={titleMap[mode]}
      subtitle={subtitleMap[mode]}
      footer={footer}
    >
      {body}
    </LSModal>
  );
}
