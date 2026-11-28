'use client';

import React, { useState, useEffect } from 'react';
import {
  Package,
  QrCode,
  MapPin,
  Warehouse,
  CheckCircle2,
  Sparkles,
  Plus,
  Bell,
  Search,
  ShieldCheck,
} from 'lucide-react';
import AppShell from '@/components/layout/AppShell';
import { apiService } from '@/services/apiService';
import { useNotificationStore } from '@/store/useNotificationStore';

interface BelongingItem {
  id: string;
  name: string;
  category: string;
  room: string;
  location_path: string;
  qr_box_code: string;
  verification_status: 'VERIFIED' | 'NEEDS_VERIFICATION';
  estimated_value_inr: number;
  notes?: string | null;
}

interface QrBoxItem {
  code: string;
  label: string;
  room: string;
  shelf: string;
  item_count: number;
  status: string;
}

interface ExternalStorageUnit {
  id: string;
  provider: string;
  unit_code: string;
  monthly_cost_inr: number;
  billing_cycle: string;
  next_renewal_date: string;
  retrieval_sla: string;
  stored_boxes: string[];
}

export default function SpaceIntelligencePage() {
  const { addNotification } = useNotificationStore();

  const [selectedRoom, setSelectedRoom] = useState<string>('All Rooms');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [belongings, setBelongings] = useState<BelongingItem[]>([]);
  const [qrBoxes, setQrBoxes] = useState<QrBoxItem[]>([]);
  const [externalUnits] = useState<ExternalStorageUnit[]>([]);
  const [dbRooms, setDbRooms] = useState<string[]>([]);
  const [twinAppliancesCount, setTwinAppliancesCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newItemName, setNewItemName] = useState<string>('');
  const [newItemRoom, setNewItemRoom] = useState<string>('Living Room');
  const [newItemBox, setNewItemBox] = useState<string>('LS-QR-104');

  const loadSpace = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiService.getSpaceInventory();
      setBelongings(Array.isArray(res.belongings) ? res.belongings : []);
      setQrBoxes(Array.isArray(res.qr_boxes) ? res.qr_boxes : []);
      const roomNames = Array.isArray(res.rooms) ? res.rooms.map((r: any) => r.name) : [];
      setDbRooms(roomNames);
      setNewItemRoom((prev) =>
        roomNames.length > 0 && !roomNames.includes(prev) ? roomNames[0] : prev
      );
      setTwinAppliancesCount(Number(res.summary?.mapped_twin_appliances ?? 0));
    } catch (err: any) {
      setErrorMsg(
        err?.message?.includes('401')
          ? 'Please sign in to access your Space Intelligence inventory.'
          : 'Unable to load Space Intelligence inventory.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSpace();
  }, [loadSpace]);

  const rooms = ['All Rooms', ...Array.from(new Set([...dbRooms, ...belongings.map((b) => b.room)]))];

  const handleVerifyItem = async (id: string) => {
    try {
      const updated = await apiService.updateSpaceItem(id, { verification_status: 'VERIFIED' });
      setBelongings((prev) => prev.map((item) => (item.id === id ? updated : item)));
      addNotification({
        type: 'success',
        title: 'Belonging Verified',
        message: 'Item verification persisted to your Space Intelligence registry.',
        duration: 3500,
      });
    } catch {
      setErrorMsg('Failed to verify item.');
    }
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await apiService.deleteSpaceItem(id);
      await loadSpace();
    } catch {
      setErrorMsg('Failed to delete space item.');
    }
  };

  const handleAddBelonging = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    try {
      await apiService.createSpaceItem({
        name: newItemName.trim(),
        room_name: newItemRoom,
        category: 'Household Inventory',
        qr_box_code: newItemBox.trim() || null,
        verification_status: 'VERIFIED',
      });
      setNewItemName('');
      await loadSpace();
      addNotification({
        type: 'success',
        title: 'Belonging Indexed to Space Intelligence',
        message: `Mapped to ${newItemRoom} (${newItemBox}).`,
        duration: 3500,
      });
    } catch {
      setErrorMsg('Failed to add belonging to Space Intelligence.');
    }
  };

  const handleScheduleRetrieval = async (label: string, code: string) => {
    try {
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      await apiService.createReminder({
        title: `Retrieve ${label}${code ? ` (${code})` : ''}`,
        reminder_type: 'custom',
        due_date: tomorrow,
      });
      addNotification({
        type: 'success',
        title: 'Retrieval Reminder Scheduled',
        message: `Saved retrieval reminder for ${label} to Reminders.`,
        duration: 4000,
      });
    } catch {
      setErrorMsg('Failed to schedule retrieval reminder.');
    }
  };

  const filteredBelongings = belongings.filter((b) => {
    const matchesRoom = selectedRoom === 'All Rooms' || b.room === selectedRoom;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.location_path.toLowerCase().includes(q) ||
      b.qr_box_code.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q);
    return matchesRoom && matchesSearch;
  });

  return (
    <AppShell activeTab="space">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28, paddingBottom: 48 }}>
        {/* ══ 1. ARCHIVAL WALNUT HEADER (SPACE INTELLIGENCE) ═════════════════ */}
        <section
          className="ls-film-hero"
          style={{
            padding: 'clamp(24px, 3vw, 36px)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 20 }}>
            <div style={{ maxWidth: 720 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 12px',
                  borderRadius: 999,
                  background: 'rgba(196, 160, 104, 0.14)',
                  border: '1px solid rgba(196, 160, 104, 0.38)',
                  color: '#E6CB97',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  marginBottom: 10,
                }}
              >
                <Package size={13} />
                MODULE 4 • SPACE INTELLIGENCE
              </span>

              <h1
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.95rem, 2.9vw, 2.65rem)',
                  fontWeight: 600,
                  color: '#FBF7ED',
                  margin: '0 0 10px',
                  letterSpacing: '-0.02em',
                }}
              >
                Every Belonging, Room, Shelf &amp; QR Box Mapped to Your Twin.
              </h1>
              <p style={{ fontFamily: 'var(--font-prose)', fontSize: 15, color: '#D8CBB2', lineHeight: 1.65, margin: 0 }}>
                Photo-based belongings inventory with AI item recognition, manual verification, QR-labelled storage boxes,
                room/wardrobe/shelf mapping, and external storage cost tracking synced with <strong>Safe-to-Save</strong>.
              </p>
            </div>

            <div
              style={{
                background: '#0C0705',
                border: '1px solid rgba(196, 160, 104, 0.34)',
                borderRadius: 12,
                padding: '18px 22px',
                minWidth: 250,
              }}
            >
              <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: '#C4A068', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                CATALOGUED HOUSEHOLD INVENTORY
              </div>
              <div style={{ fontSize: 28, fontWeight: 600, color: '#FBF7ED', margin: '4px 0', fontFamily: 'var(--font-display)' }}>
                {isLoading ? 'Loading…' : `${belongings.length} Items • ${qrBoxes.length} QR Boxes`}
              </div>
              <div style={{ fontSize: 12, color: '#9DBFA9', fontWeight: 600 }}>
                Linked to {dbRooms.length} Twin Rooms • {twinAppliancesCount} Appliances
              </div>
              {errorMsg && (
                <div style={{ fontSize: 11.5, color: '#E3B7A0', marginTop: 6 }}>{errorMsg}</div>
              )}
            </div>
          </div>
        </section>

        {/* ══ 2. ROOM MAPPING FILTER + QUICK INDEX FORM (#rooms & #belongings) ══ */}
        <section id="rooms" className="lg-card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {rooms.map((room) => {
                const active = selectedRoom === room;
                return (
                  <button
                    key={room}
                    onClick={() => setSelectedRoom(room)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: 999,
                      background: active ? '#C4A068' : 'rgba(251, 247, 237, 0.05)',
                      color: active ? '#18100B' : '#D8CBB2',
                      border: active ? '1px solid #C4A068' : '1px solid rgba(196, 160, 104, 0.22)',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {room}
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 14px',
                borderRadius: 999,
                background: '#0C0705',
                border: '1px solid rgba(255,255,255,0.14)',
                minWidth: 260,
              }}
            >
              <Search size={14} style={{ color: '#C4A068' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find item, shelf, or QR code (e.g. LS-QR-104)…"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#FBF7ED',
                  fontSize: 12.5,
                  outline: 'none',
                  width: '100%',
                }}
              />
            </div>
          </div>

          {/* Quick Add Belonging Bar */}
          <form
            onSubmit={handleAddBelonging}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 10,
              padding: 14,
              borderRadius: 14,
              background: 'rgba(9, 14, 23, 0.72)',
              border: '1px solid rgba(221, 170, 102, 0.24)',
              marginBottom: 20,
            }}
          >
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Add belonging via AI Photo / Manual Entry (e.g. Dyson V12 Vacuum Attachments)…"
              style={{
                flex: '1 1 260px',
                padding: '9px 12px',
                borderRadius: 10,
                background: '#18100B',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#FBF7ED',
                fontSize: 12.5,
              }}
            />
            <select
              value={newItemRoom}
              onChange={(e) => setNewItemRoom(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#18100B',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#FBF7ED',
                fontSize: 12.5,
              }}
            >
              {rooms.filter((r) => r !== 'All Rooms').map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <select
              value={newItemBox}
              onChange={(e) => setNewItemBox(e.target.value)}
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#18100B',
                border: '1px solid rgba(255,255,255,0.14)',
                color: '#FBF7ED',
                fontSize: 12.5,
              }}
            >
              {qrBoxes.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} ({b.label})
                </option>
              ))}
            </select>
            <button
              type="submit"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 16px',
                borderRadius: 10,
                background: '#C4A068',
                color: '#0C0705',
                border: 'none',
                fontSize: 12.5,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <Plus size={14} />
              <span>Catalogue Item</span>
            </button>
          </form>

          {/* Belongings Grid (#belongings) */}
          <div
            id="belongings"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
              gap: 16,
            }}
          >
            {filteredBelongings.map((item) => (
              <div
                key={item.id}
                style={{
                  padding: 18,
                  borderRadius: 16,
                  background: '#0C0705',
                  border:
                    item.verification_status === 'VERIFIED'
                      ? '1px solid rgba(255,255,255,0.1)'
                      : '1px solid rgba(221, 170, 102, 0.5)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 6,
                        background: 'rgba(221, 170, 102, 0.16)',
                        color: '#C4A068',
                      }}
                    >
                      {item.qr_box_code}
                    </span>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: item.verification_status === 'VERIFIED' ? '#9DBFA9' : '#FBBF24',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      {item.verification_status === 'VERIFIED' ? (
                        <>
                          <CheckCircle2 size={12} /> Verified
                        </>
                      ) : (
                        <>
                          <Sparkles size={12} /> Needs Verification
                        </>
                      )}
                    </span>
                  </div>

                  <h3 style={{ fontSize: 15.5, fontWeight: 800, color: '#FBF7ED', margin: '0 0 6px' }}>
                    {item.name}
                  </h3>
                  <div style={{ fontSize: 12, color: '#C4A068', fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={12} />
                    <span>{item.location_path}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#B5A38C' }}>
                    Category: <strong style={{ color: '#D8CBB2' }}>{item.category}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTop: '1px solid rgba(255,255,255,0.08)', gap: 8 }}>
                  {item.verification_status === 'NEEDS_VERIFICATION' ? (
                    <button
                      onClick={() => handleVerifyItem(item.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 8,
                        background: '#9DBFA9',
                        color: '#0C0705',
                        border: 'none',
                        fontSize: 11.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      Confirm Manual Verification
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(item.id)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 8,
                        background: 'rgba(239,68,68,0.16)',
                        color: '#FCA5A5',
                        border: 'none',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Remove
                    </button>
                  )}

                  <button
                    onClick={() => handleScheduleRetrieval(item.name, item.qr_box_code)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '6px 11px',
                      borderRadius: 8,
                      background: 'rgba(221, 170, 102, 0.14)',
                      border: '1px solid rgba(221, 170, 102, 0.35)',
                      color: '#FCD34D',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Bell size={12} />
                    <span>Retrieval Reminder</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ══ 3. QR STORAGE BOXES & EXTERNAL STORAGE (WARM ARCHITECTURAL LIGHT SURFACE) ══ */}
        <section
          id="boxes"
          style={{
            background: '#F3F2ED',
            color: '#121A25',
            borderRadius: 24,
            padding: 'clamp(24px, 3vw, 34px)',
            border: '1px solid rgba(18, 26, 37, 0.1)',
          }}
        >
          <div className="lg-analytics-split-grid">
            {/* QR-Labelled Storage Boxes */}
            <div className="lg-card-light" style={{ padding: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <QrCode size={17} color="#B45309" />
                <h3 style={{ fontSize: 16.5, fontWeight: 800, color: '#121A25', margin: 0 }}>
                  QR-Labelled Storage Boxes Registry
                </h3>
              </div>
              <p style={{ fontSize: 12.5, color: '#354354', margin: '0 0 14px' }}>
                Scan or select any QR box to inspect its exact room, wardrobe/shelf coordinates, and contents.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {qrBoxes.map((box) => (
                  <div
                    key={box.code}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 14px',
                      borderRadius: 12,
                      background: '#F3F2ED',
                      border: '1px solid rgba(18, 26, 37, 0.1)',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#121A25' }}>
                        {box.code} • {box.label}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#354354' }}>
                        {box.room} → {box.shelf} ({box.item_count} items)
                      </div>
                    </div>
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: box.status === 'OFFSITE' ? 'rgba(91, 88, 214, 0.12)' : 'rgba(13, 138, 112, 0.12)',
                        color: box.status === 'OFFSITE' ? '#5B58D6' : '#0D8A70',
                      }}
                    >
                      {box.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* External Storage Records & Cost Tracking (#external) */}
            <div id="external" className="lg-card-light" style={{ padding: 22 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Warehouse size={17} color="#0D8A70" />
                <h3 style={{ fontSize: 16.5, fontWeight: 800, color: '#121A25', margin: 0 }}>
                  External Storage &amp; Recurring Cost Tracking
                </h3>
              </div>
              <p style={{ fontSize: 12.5, color: '#354354', margin: '0 0 14px' }}>
                Tracks offsite storage vaults, recurring monthly fees (synced with Safe-to-Save), and retrieval requests.
              </p>

              {externalUnits.map((unit) => (
                <div
                  key={unit.id}
                  style={{
                    padding: 18,
                    borderRadius: 14,
                    background: '#F3F2ED',
                    border: '1px solid rgba(18, 26, 37, 0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: '#121A25' }}>{unit.provider}</div>
                      <div style={{ fontSize: 12.5, color: '#354354', fontWeight: 600 }}>{unit.unit_code}</div>
                    </div>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 800,
                        color: '#B45309',
                        background: 'rgba(180, 83, 9, 0.1)',
                        padding: '4px 10px',
                        borderRadius: 8,
                      }}
                    >
                      ₹{unit.monthly_cost_inr.toLocaleString('en-IN')}/mo
                    </span>
                  </div>

                  <div style={{ fontSize: 12, color: '#354354', lineHeight: 1.55 }}>
                    <div>• <strong>Billing Sync:</strong> {unit.billing_cycle}</div>
                    <div>• <strong>Next Renewal:</strong> {unit.next_renewal_date}</div>
                    <div>• <strong>Retrieval SLA:</strong> {unit.retrieval_sla}</div>
                    <div>• <strong>Stored QR Crates:</strong> {unit.stored_boxes.join(', ')}</div>
                  </div>

                  <button
                    onClick={() => handleScheduleRetrieval(unit.unit_code, unit.stored_boxes[0] || 'LS-QR-201')}
                    style={{
                      marginTop: 6,
                      padding: '10px 16px',
                      borderRadius: 10,
                      background: '#121A25',
                      color: '#FBF7ED',
                      border: 'none',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Schedule Offsite Crate Retrieval Reminder
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Unused Item Identification → ReHome Marketplace Integration */}
          <div
            style={{
              marginTop: 22,
              padding: 22,
              borderRadius: 18,
              background: '#111927',
              color: '#FBF7ED',
              border: '1px solid rgba(221, 170, 102, 0.35)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 16,
            }}
          >
            <div style={{ maxWidth: 680 }}>
              <div style={{ fontSize: 10.5, fontFamily: 'var(--font-mono)', color: '#C4A068', fontWeight: 700, letterSpacing: '0.1em' }}>
                UNUSED ITEM IDENTIFICATION • CONNECTED TO REHOME MARKETPLACE
              </div>
              <h4 style={{ fontSize: 17, fontWeight: 800, color: '#FBF7ED', margin: '4px 0 6px' }}>
                3 Catalogued Items Unaccessed for 6+ Months (Est. Value ₹5,950)
              </h4>
              <p style={{ fontSize: 12.5, color: '#D8CBB2', margin: 0 }}>
                Includes Unopened Brass Artisanal Tea Set (<code>LS-QR-105</code>), Architectural Monograph Books, and Minimalist Ceramic Lamp.
                Swap, sell, or give them away on <strong>ReHome</strong> to free up shelf and wardrobe capacity.
              </p>
            </div>
            <a
              href="/rehome"
              style={{
                padding: '11px 18px',
                borderRadius: 999,
                background: '#C4A068',
                color: '#0C0705',
                fontSize: 12.5,
                fontWeight: 800,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
              }}
            >
              List Unused Items on ReHome →
            </a>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

