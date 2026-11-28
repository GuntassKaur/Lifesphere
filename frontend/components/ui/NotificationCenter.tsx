'use client';

import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, AlertCircle, RefreshCw, Bell, X } from 'lucide-react';
import { useNotificationStore } from '@/store/useNotificationStore';

export default function NotificationCenter() {
  const { notifications, removeNotification } = useNotificationStore();

  const icons = {
    success: <CheckCircle2 size={16} style={{ color: '#9DBFA9' }} />,
    warning: <AlertTriangle size={16} style={{ color: '#E6CB97' }} />,
    error: <AlertCircle size={16} style={{ color: '#E3B7A0' }} />,
    reminder: <Bell size={16} style={{ color: '#C4A068' }} />,
    thinking: <RefreshCw size={16} style={{ color: '#C4A068' }} className="animate-spin" />,
    progress: <RefreshCw size={16} style={{ color: '#C4A068' }} className="animate-spin" />,
  };

  return (
    <div className="fixed top-20 right-6 z-50 w-full max-w-sm flex flex-col space-y-3 pointer-events-none font-sans">
      <AnimatePresence>
        {notifications.map((n) => (
          <motion.div
            key={n.id}
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            style={{
              background: 'linear-gradient(160deg, #241912 0%, #18100B 100%)',
              border: '1px solid rgba(196, 160, 104, 0.34)',
              borderRadius: 12,
              padding: '14px 16px',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 12,
              pointerEvents: 'auto',
              boxShadow: '0 20px 50px rgba(12, 7, 5, 0.65)',
              position: 'relative',
              overflow: 'hidden',
              color: '#FBF7ED',
            }}
          >
            <div style={{ marginTop: 2 }}>{icons[n.type]}</div>
            
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#FBF7ED' }}>{n.title}</div>
              <div style={{ fontSize: 12, color: '#D8CBB2', marginTop: 3, lineHeight: 1.55 }}>{n.message}</div>
              
              {n.type === 'progress' && n.progress !== undefined && (
                <div style={{ marginTop: 10, width: '100%', background: '#0C0705', height: 5, borderRadius: 999, overflow: 'hidden', position: 'relative' }}>
                  <motion.div
                    style={{ position: 'absolute', top: 0, left: 0, background: 'linear-gradient(90deg, #9C7A47, #C4A068)', height: '100%' }}
                    initial={{ width: 0 }}
                    animate={{ width: `${n.progress}%` }}
                  />
                </div>
              )}
            </div>

            <button
              onClick={() => removeNotification(n.id)}
              style={{ color: '#D8CBB2', background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
