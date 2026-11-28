'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Camera, MapPin, Sparkles, ZoomIn, ZoomOut, ArrowRight, FileText } from 'lucide-react';
import { usePhotoStore } from '@/store/usePhotoStore';
import { useOrbitStore } from '@/store/useOrbitStore';
import { useRouter } from 'next/navigation';

export default function PhotoViewer() {
  const router = useRouter();
  const { openedPhoto, setOpenedPhoto } = usePhotoStore();
  const { setIsOpen: setOrbitOpen, sendMessage } = useOrbitStore();
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!openedPhoto) return;
      if (e.key === 'Escape') {
        setOpenedPhoto(null);
        setIsZoomed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openedPhoto, setOpenedPhoto]);

  useEffect(() => {
    if (openedPhoto) {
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
  }, [openedPhoto]);

  if (!openedPhoto) return null;

  const handleQueryInOrbit = (title: string) => {
    setOrbitOpen(true);
    sendMessage(`Analyze photo details and connected memory for: ${title}`, (tab) => router.push('/' + tab));
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-[#0C0705]/95 backdrop-blur-xl p-4 sm:p-6 flex flex-col justify-between font-sans text-left"
      >
        {/* Header Bar */}
        <div className="flex justify-between items-center border-b border-[#C4A068]/25 pb-3">
          <div className="flex items-center space-x-3 text-left min-w-0 pr-4">
            <div className="p-2 rounded-lg bg-[#241912] border border-[#C4A068]/35 shrink-0">
              <Camera size={16} className="text-[#C4A068]" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-[#D8CBB2] uppercase tracking-wider font-mono">Photo Moment</span>
              <h2 className="text-base font-serif font-semibold text-[#FBF7ED] truncate">{openedPhoto.title}</h2>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button 
              onClick={() => setIsZoomed(!isZoomed)}
              className="p-2 rounded-full border border-[#C4A068]/30 bg-[#241912] text-[#D8CBB2] hover:text-[#FBF7ED] transition-colors cursor-pointer"
              title={isZoomed ? "Zoom Out" : "Zoom In"}
            >
              {isZoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
            </button>

            <button 
              onClick={() => {
                setOpenedPhoto(null);
                setIsZoomed(false);
              }}
              className="p-2 rounded-full border border-[#C4A068]/30 bg-[#241912] text-[#D8CBB2] hover:text-[#FBF7ED] transition-colors cursor-pointer"
              title="Close (ESC)"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Canvas & Inspector Grid */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-y-auto lg:overflow-hidden my-3 items-center">
          
          {/* Main Photography Canvas */}
          <div className="lg:col-span-8 h-full min-h-[260px] border border-[#C4A068]/25 rounded-xl bg-[#18100B] overflow-hidden relative flex items-center justify-center p-4">
            <motion.img 
              src={openedPhoto.imageUrl} 
              alt={openedPhoto.title} 
              animate={{ scale: isZoomed ? 1.4 : 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 26 }}
              className="max-h-full max-w-full object-contain rounded-lg shadow-xl cursor-pointer" 
              onClick={() => setIsZoomed(!isZoomed)}
            />
          </div>

          {/* Photo Metadata Inspector */}
          <div className="lg:col-span-4 h-full border border-[rgba(110,82,52,0.24)] rounded-xl bg-[#F5EFE2] p-5 flex flex-col justify-between relative overflow-y-auto space-y-5 text-left">
            <div className="space-y-5 flex-1">
              <div className="text-[10px] font-bold text-[#9C7A47] border-b border-[rgba(110,82,52,0.16)] pb-2 uppercase tracking-widest flex items-center justify-between font-mono">
                <span>Connected Intelligence</span>
                <span className="text-[#6F5F4A] font-normal">{openedPhoto.date}</span>
              </div>

              <div className="space-y-4">
                {/* AI Caption */}
                {openedPhoto.caption && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-[#6F5F4A] uppercase tracking-wider font-mono">AI Caption</div>
                    <div className="text-xs text-[#18100B] leading-relaxed bg-[#FBF7ED] border border-[rgba(110,82,52,0.2)] p-2.5 rounded-lg" style={{ fontFamily: 'var(--font-prose)' }}>
                      {openedPhoto.caption}
                    </div>
                  </div>
                )}

                {/* Location */}
                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-[#6F5F4A] uppercase tracking-wider font-mono">Place</div>
                  <div className="text-xs text-[#18100B] font-semibold bg-[#FBF7ED] border border-[rgba(110,82,52,0.2)] p-2.5 rounded-lg flex items-center gap-1.5">
                    <MapPin size={13} className="text-[#9C7A47] shrink-0" />
                    <span>{openedPhoto.location || 'Location not tagged'}</span>
                  </div>
                </div>

                {/* GPS Coordinates */}
                {(openedPhoto.latitude != null && openedPhoto.longitude != null) && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-[#6F5F4A] uppercase tracking-wider font-mono">EXIF GPS</div>
                    <div className="text-[11px] font-mono text-[#18100B] bg-[#FBF7ED] border border-[rgba(110,82,52,0.2)] p-2 rounded-lg">
                      {Number(openedPhoto.latitude).toFixed(5)}, {Number(openedPhoto.longitude).toFixed(5)}
                    </div>
                  </div>
                )}
              </div>

              {/* Technical EXIF info */}
              {openedPhoto.exif && (
                <div className="pt-3 border-t border-[rgba(110,82,52,0.16)] space-y-1.5">
                  <div className="text-[9px] font-bold text-[#6F5F4A] uppercase tracking-wider font-mono">Camera EXIF</div>
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-mono text-[#6F5F4A]">
                    <div>Camera: <span className="text-[#18100B] font-semibold">{openedPhoto.exif.camera}</span></div>
                    <div>Exposure: <span className="text-[#18100B] font-semibold">{openedPhoto.exif.exposure}</span></div>
                    <div>Aperture: <span className="text-[#18100B] font-semibold">{openedPhoto.exif.aperture}</span></div>
                    <div>ISO: <span className="text-[#18100B] font-semibold">{openedPhoto.exif.iso}</span></div>
                  </div>
                </div>
              )}
            </div>

            <button 
              onClick={() => handleQueryInOrbit(openedPhoto.title)}
              className="w-full py-2.5 bg-[#18100B] hover:bg-[#241912] text-[#FBF7ED] border border-[#C4A068]/45 font-semibold text-xs rounded-lg shadow-xs transition-all flex items-center justify-center space-x-2 cursor-pointer mt-2"
            >
              <Sparkles size={13} className="text-[#C4A068]" />
              <span>Ask Orbit about this photo</span>
            </button>
          </div>

        </div>
      </motion.div>
    </AnimatePresence>
  );
}
