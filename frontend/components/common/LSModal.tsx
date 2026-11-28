'use client';

import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

interface LSModalProps {
  isOpen: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: number;
}

export default function LSModal({
  isOpen,
  onClose,
  eyebrow,
  title,
  subtitle,
  footer,
  children,
  maxWidth = 560,
}: LSModalProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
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
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (typeof window === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {/* Backdrop */}
          <motion.div
            key="ls-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(12, 7, 5, 0.82)',
              backdropFilter: 'blur(8px)',
            }}
            onClick={onClose}
            aria-hidden
          />

          {/* Panel */}
          <motion.div
            key="ls-modal-panel"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 260, mass: 0.85 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            style={{
              position: 'relative',
              zIndex: 1,
              width: '100%',
              maxWidth,
              display: 'flex',
              flexDirection: 'column',
              maxHeight: '90dvh',
              background: '#18100B',
              borderRadius: 14,
              border: '1px solid rgba(196, 160, 104, 0.38)',
              boxShadow: '0 28px 68px rgba(12, 7, 5, 0.78)',
              overflow: 'hidden',
              color: '#FBF7ED',
            }}
          >
            {/* Header */}
            <div
              style={{
                flexShrink: 0,
                padding: '20px 24px 16px',
                borderBottom: '1px solid rgba(196, 160, 104, 0.20)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                {eyebrow && (
                  <span
                    style={{
                      display: 'block',
                      fontSize: 10.5,
                      fontWeight: 700,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: '#C4A068',
                      marginBottom: 4,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {eyebrow}
                  </span>
                )}
                <h3
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 21,
                    fontWeight: 600,
                    color: '#FBF7ED',
                    lineHeight: 1.25,
                    margin: subtitle ? '0 0 6px' : 0,
                  }}
                >
                  {title}
                </h3>
                {subtitle && (
                  <p
                    style={{
                      fontFamily: 'var(--font-prose)',
                      fontSize: 13.5,
                      color: '#D8CBB2',
                      lineHeight: 1.55,
                      margin: 0,
                    }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                onClick={onClose}
                aria-label="Close modal"
                style={{
                  flexShrink: 0,
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  background: '#241912',
                  border: '1px solid rgba(196, 160, 104, 0.30)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#D8CBB2',
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* Body */}
            <div
              ref={bodyRef}
              style={{
                flex: 1,
                overflowY: 'auto',
                overflowX: 'hidden',
                padding: '20px 24px',
              }}
            >
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div
                style={{
                  flexShrink: 0,
                  padding: '16px 24px',
                  borderTop: '1px solid rgba(196, 160, 104, 0.20)',
                  background: '#0C0705',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
