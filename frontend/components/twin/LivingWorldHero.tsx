'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Cpu, Sparkles, Zap, ShieldCheck, Layers } from 'lucide-react';
import type { TwinRoom3DData, TwinAppliance3DData } from './House3DCanvas';

const House3DCanvas = dynamic(() => import('./House3DCanvas'), {
  ssr: false,
  loading: () => (
    <div
      style={{
        width: '100%',
        height: 410,
        borderRadius: 20,
        background: 'radial-gradient(circle at 50% 35%, #2A1E16 0%, #18100B 88%)',
        border: '1px solid rgba(214, 243, 106, 0.22)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#D8CBB2',
        fontFamily: 'var(--font-mono)',
        fontSize: 12,
      }}
    >
      Initializing 3D Adaptive Household Twin…
    </div>
  ),
});

interface LivingWorldHeroProps {
  rooms: TwinRoom3DData[];
  appliances: TwinAppliance3DData[];
  liveKwh: number;
  liveCostInr: number;
  tariffName: string;
  onExploreLifeSphere: () => void;
  onEnterTwin: () => void;
}

export default function LivingWorldHero({
  rooms,
  appliances,
  liveKwh,
  liveCostInr,
  tariffName,
  onExploreLifeSphere,
  onEnterTwin,
}: LivingWorldHeroProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedRoomName, setSelectedRoomName] = useState<string | null>(
    rooms[0]?.name || 'Living Room'
  );
  const [selectedApplianceId, setSelectedApplianceId] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const activeRoom =
    rooms.find((r) => r.name === selectedRoomName) || rooms[0] || null;
  const activeRoomAppliances = appliances.filter(
    (a) => !activeRoom || a.room_name === activeRoom.name
  );

  return (
    <section
      style={{
        background:
          'radial-gradient(circle at 82% 18%, rgba(86, 183, 160, 0.20) 0%, transparent 45%), radial-gradient(circle at 12% 85%, rgba(214, 243, 106, 0.10) 0%, transparent 40%), linear-gradient(155deg, #18100B 0%, #241912 62%, #18100B 100%)',
        border: '1px solid rgba(214, 243, 106, 0.20)',
        borderRadius: 28,
        padding: 'clamp(22px, 3vw, 40px)',
        boxShadow: '0 28px 68px rgba(10, 22, 17, 0.34)',
        color: '#F5EFE2',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      <div className="lg-hero-split-grid">
        {/* LEFT COLUMN: Living World Narrative & Actions */}
        <div
          style={{
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '5px 12px',
                borderRadius: 999,
                background: 'rgba(214, 243, 106, 0.14)',
                border: '1px solid rgba(214, 243, 106, 0.36)',
                color: '#C4A068',
                fontFamily: 'var(--font-mono)',
                fontSize: 10.5,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              <Sparkles size={12} />
              <span>LIFESPHERE • LIFE ATLAS OS</span>
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 11px',
                borderRadius: 999,
                background: 'rgba(86, 183, 160, 0.14)',
                border: '1px solid rgba(86, 183, 160, 0.34)',
                color: '#2F5D46',
                fontFamily: 'var(--font-mono)',
                fontSize: 10.5,
                fontWeight: 700,
              }}
            >
              <ShieldCheck size={12} />
              <span>SIMULATED + CALIBRATED TWIN</span>
            </span>
          </div>

          <div>
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.1rem, 3.6vw, 3.35rem)',
                fontWeight: 800,
                color: '#F5EFE2',
                lineHeight: 1.06,
                letterSpacing: '-0.032em',
                margin: '0 0 14px',
              }}
            >
              Your world, intelligently connected.
            </h1>

            <p
              style={{
                fontSize: 'clamp(1rem, 1.25vw, 1.125rem)',
                color: '#D8CBB2',
                lineHeight: 1.65,
                margin: 0,
                maxWidth: '50ch',
              }}
            >
              One ecosystem for your memories, home, energy, finances and everything that makes life yours.
            </p>
          </div>

          {/* Primary & Secondary Actions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
            <button
              onClick={onExploreLifeSphere}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '13px 22px',
                borderRadius: 12,
                background: '#C4A068',
                color: '#18100B',
                border: 'none',
                fontSize: 14,
                fontWeight: 800,
                cursor: 'pointer',
                boxShadow: '0 10px 26px rgba(214, 243, 106, 0.24)',
              }}
            >
              <span>Explore LifeSphere</span>
              <ArrowUpRight size={16} />
            </button>

            <button
              onClick={onEnterTwin}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '13px 20px',
                borderRadius: 12,
                background: 'rgba(243, 241, 232, 0.08)',
                color: '#F5EFE2',
                border: '1px solid rgba(243, 241, 232, 0.22)',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Cpu size={15} style={{ color: '#2F5D46' }} />
              <span>Enter Household Twin</span>
            </button>
          </div>

          {/* Live Twin Telemetry Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 12,
              paddingTop: 18,
              borderTop: '1px solid rgba(243, 241, 232, 0.10)',
            }}
          >
            <div
              style={{
                background: 'rgba(21, 39, 32, 0.65)',
                border: '1px solid rgba(243, 241, 232, 0.10)',
                borderRadius: 14,
                padding: '12px 14px',
              }}
            >
              <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: '#D8CBB2' }}>
                MONTHLY LOAD
              </div>
              <div style={{ fontSize: 17, fontWeight: 800, color: '#C4A068', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
                {liveKwh} kWh
              </div>
              <div style={{ fontSize: 11.5, color: '#2F5D46', marginTop: 2 }}>
                {rooms.length} Connected Zones
              </div>
            </div>

            <div
              style={{
                background: 'rgba(21, 39, 32, 0.65)',
                border: '1px solid rgba(243, 241, 232, 0.10)',
                borderRadius: 14,
                padding: '12px 14px',
              }}
            >
              <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: '#D8CBB2' }}>
                PROJECTED TARIFF
              </div>
              <div style={{ fontSize: 17, fontWeight: 800, color: '#F5EFE2', fontFamily: 'var(--font-mono)', marginTop: 3 }}>
                ₹{liveCostInr.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: 11.5, color: '#D8CBB2', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {tariffName}
              </div>
            </div>

            <div
              style={{
                background: 'rgba(21, 39, 32, 0.65)',
                border: '1px solid rgba(243, 241, 232, 0.10)',
                borderRadius: 14,
                padding: '12px 14px',
              }}
            >
              <div style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: '#D8CBB2' }}>
                ACTIVE ZONE
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#C4A068', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeRoom?.name || 'Living Room'}
              </div>
              <div style={{ fontSize: 11.5, color: '#D8CBB2', marginTop: 2 }}>
                {activeRoom ? `${activeRoom.monthly_kwh} kWh (${activeRoom.share_pct}%)` : 'Click a room'}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive 3D Smart Home (with Mobile 2D Spatial Fallback) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          {!isMobile && rooms.length > 0 ? (
            <House3DCanvas
              rooms={rooms}
              appliances={appliances}
              selectedRoomName={selectedRoomName}
              selectedApplianceId={selectedApplianceId}
              onSelectRoom={(rm) => {
                setSelectedRoomName(rm);
                setSelectedApplianceId(null);
              }}
              onSelectAppliance={(appId) => setSelectedApplianceId(appId)}
              height={400}
            />
          ) : (
            <div
              style={{
                background: '#18100B',
                border: '1px solid rgba(214, 243, 106, 0.22)',
                borderRadius: 20,
                padding: 18,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: '#C4A068', fontWeight: 700 }}>
                  2D SPATIAL HOUSEHOLD MAP
                </span>
                <Layers size={14} style={{ color: '#2F5D46' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8 }}>
                {rooms.map((rm) => {
                  const active = selectedRoomName === rm.name;
                  return (
                    <button
                      key={rm.id}
                      onClick={() => setSelectedRoomName(rm.name)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: active ? 'rgba(214, 243, 106, 0.14)' : 'rgba(243, 241, 232, 0.05)',
                        border: active ? '1px solid #C4A068' : '1px solid rgba(243, 241, 232, 0.12)',
                        color: '#F5EFE2',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>{rm.name}</div>
                      <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: '#2F5D46', marginTop: 2 }}>
                        {rm.monthly_kwh} kWh • {rm.share_pct}%
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Room Hotspot Quick-Select Bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            {rooms.slice(0, 5).map((rm) => {
              const isSelected = selectedRoomName === rm.name;
              return (
                <button
                  key={rm.id}
                  onClick={() => setSelectedRoomName(rm.name)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 11px',
                    borderRadius: 999,
                    background: isSelected ? '#C4A068' : 'rgba(243, 241, 232, 0.07)',
                    color: isSelected ? '#18100B' : '#D8CBB2',
                    border: isSelected
                      ? '1px solid #C4A068'
                      : '1px solid rgba(243, 241, 232, 0.14)',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Zap size={11} />
                  <span>{rm.name}</span>
                </button>
              );
            })}
            {activeRoomAppliances.length > 0 && (
              <span style={{ fontSize: 11.5, color: '#D8CBB2', fontFamily: 'var(--font-mono)', marginLeft: 'auto' }}>
                {activeRoomAppliances.length} active loads
              </span>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
