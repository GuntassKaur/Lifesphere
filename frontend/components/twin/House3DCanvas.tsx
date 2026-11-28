
'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

export interface TwinRoom3DData {
  id: string;
  name: string;
  room_type: string;
  floor_plan_x: number;
  floor_plan_y: number;
  floor_plan_w: number;
  floor_plan_h: number;
  monthly_kwh: number;
  share_pct: number;
  appliance_count: number;
}

export interface TwinAppliance3DData {
  id: string;
  name: string;
  room_name: string;
  category: string;
  rated_power_watts: number;
  daily_hours: number;
  monthly_kwh: number;
  monthly_cost_inr: number;
  data_origin: string;
  confidence: number;
}

interface House3DCanvasProps {
  rooms: TwinRoom3DData[];
  appliances: TwinAppliance3DData[];
  selectedRoomName: string | null;
  selectedApplianceId: string | null;
  onSelectRoom: (roomName: string | null) => void;
  onSelectAppliance: (applianceId: string | null) => void;
  height?: number;
}

function EnergyFlowLine({
  start,
  end,
  active,
  sharePct,
  reducedMotion,
}: {
  start: [number, number, number];
  end: [number, number, number];
  active: boolean;
  sharePct: number;
  reducedMotion: boolean;
}) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(Math.random());
  const normalizedShare = Math.max(0.05, Math.min(1, sharePct / 100));
  const speed = (active ? 0.55 : 0.22) + normalizedShare * 0.65;
  const particleRadius = 0.06 + normalizedShare * 0.055;

  useFrame((_, delta) => {
    if (reducedMotion) return;
    progressRef.current = (progressRef.current + delta * speed) % 1;
    if (pulseRef.current) {
      const t = progressRef.current;
      pulseRef.current.position.set(
        start[0] + (end[0] - start[0]) * t,
        start[1] + (end[1] - start[1]) * t + 0.08,
        start[2] + (end[2] - start[2]) * t
      );
    }
  });

  const mid: [number, number, number] = [
    (start[0] + end[0]) / 2,
    0.34,
    (start[2] + end[2]) / 2,
  ];

  return (
    <group>
      <Line
        points={[start, mid, end]}
        color={active ? '#D6F36A' : '#56B7A0'}
        lineWidth={active ? 2.6 : 1.0 + normalizedShare * 1.4}
        transparent
        opacity={active ? 0.94 : 0.45 + normalizedShare * 0.3}
      />
      {!reducedMotion && (
        <mesh ref={pulseRef}>
          <sphereGeometry args={[particleRadius, 10, 10]} />
          <meshBasicMaterial color={active ? '#D6F36A' : '#56B7A0'} />
        </mesh>
      )}
    </group>
  );
}

function RoomFurniture({
  roomType,
  width,
  depth,
  isSelected,
}: {
  roomType: string;
  width: number;
  depth: number;
  isSelected: boolean;
}) {
  const wallH = 0.68;
  const wallColor = '#DDD8CB';
  const accentGlow = isSelected ? '#D6F36A' : '#56B7A0';

  if (roomType === 'living') {
    return (
      <group>
        <mesh position={[0, wallH / 2 + 0.08, -depth / 2 + 0.05]} castShadow receiveShadow>
          <boxGeometry args={[width - 0.08, wallH, 0.07]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <mesh position={[-width / 2 + 0.05, wallH / 2 + 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.07, wallH, depth - 0.08]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <RoundedBox args={[width * 0.48, 0.24, 0.55]} radius={0.04} position={[-0.2, 0.2, -0.32]} castShadow>
          <meshStandardMaterial color="#E9E4D8" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.45, 0.24, 0.52]} radius={0.04} position={[-width * 0.22, 0.2, 0.16]} castShadow>
          <meshStandardMaterial color="#E9E4D8" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.62, 0.14, 0.38]} radius={0.02} position={[0.1, 0.15, 0.24]} castShadow>
          <meshStandardMaterial color="#6F4E37" roughness={0.5} />
        </RoundedBox>
        {/* Woven Area Rug */}
        <mesh position={[0, 0.105, 0.05]} receiveShadow>
          <boxGeometry args={[width * 0.58, 0.015, depth * 0.56]} />
          <meshStandardMaterial color="#D9D2C5" roughness={0.95} />
        </mesh>
        {/* Biophilic Indoor Plant */}
        <mesh position={[-width * 0.38, 0.18, -depth * 0.36]} castShadow>
          <cylinderGeometry args={[0.11, 0.08, 0.16, 12]} />
          <meshStandardMaterial color="#B5654D" roughness={0.8} />
        </mesh>
        <mesh position={[-width * 0.38, 0.36, -depth * 0.36]} castShadow>
          <sphereGeometry args={[0.16, 12, 12]} />
          <meshStandardMaterial color="#3B6B56" roughness={0.85} />
        </mesh>
        <mesh position={[width * 0.28, 0.22, -depth * 0.28]} castShadow>
          <boxGeometry args={[0.65, 0.22, 0.2]} />
          <meshStandardMaterial color="#3A2D23" roughness={0.6} />
        </mesh>
        <mesh position={[width * 0.28, 0.46, -depth * 0.34]}>
          <boxGeometry args={[0.58, 0.32, 0.04]} />
          <meshStandardMaterial color="#152720" emissive={accentGlow} emissiveIntensity={0.22} />
        </mesh>
      </group>
    );
  }

  if (roomType === 'bedroom') {
    return (
      <group>
        <mesh position={[0, wallH / 2 + 0.08, -depth / 2 + 0.05]} castShadow receiveShadow>
          <boxGeometry args={[width - 0.08, wallH, 0.07]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <RoundedBox args={[1.08, 0.22, 1.18]} radius={0.04} position={[0, 0.19, 0.05]} castShadow>
          <meshStandardMaterial color="#EAE6DC" roughness={0.8} />
        </RoundedBox>
        <RoundedBox args={[1.14, 0.36, 0.1]} radius={0.02} position={[0, 0.3, -0.52]} castShadow>
          <meshStandardMaterial color="#5C4433" roughness={0.65} />
        </RoundedBox>
        <RoundedBox args={[0.42, 0.1, 0.24]} radius={0.03} position={[-0.26, 0.33, -0.34]}>
          <meshStandardMaterial color="#FFFFFF" roughness={0.9} />
        </RoundedBox>
        <RoundedBox args={[0.42, 0.1, 0.24]} radius={0.03} position={[0.26, 0.33, -0.34]}>
          <meshStandardMaterial color="#FFFFFF" roughness={0.9} />
        </RoundedBox>
        <RoundedBox args={[0.72, 0.16, 0.14]} radius={0.03} position={[0, 0.62, -depth / 2 + 0.15]}>
          <meshStandardMaterial color="#F8FAFC" emissive={accentGlow} emissiveIntensity={isSelected ? 0.45 : 0.18} />
        </RoundedBox>
      </group>
    );
  }

  if (roomType === 'office') {
    return (
      <group>
        <mesh position={[0, wallH / 2 + 0.08, -depth / 2 + 0.05]} castShadow receiveShadow>
          <boxGeometry args={[width - 0.08, wallH, 0.07]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <mesh position={[width / 2 - 0.05, wallH / 2 + 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.07, wallH, depth - 0.08]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <RoundedBox args={[1.15, 0.06, 0.48]} radius={0.02} position={[0, 0.34, -0.25]} castShadow>
          <meshStandardMaterial color="#7C5A40" roughness={0.5} />
        </RoundedBox>
        <mesh position={[-0.22, 0.49, -0.38]}>
          <boxGeometry args={[0.38, 0.22, 0.03]} />
          <meshStandardMaterial color="#152720" emissive="#6C8FF2" emissiveIntensity={0.45} />
        </mesh>
        <mesh position={[0.22, 0.49, -0.38]}>
          <boxGeometry args={[0.38, 0.22, 0.03]} />
          <meshStandardMaterial color="#152720" emissive="#56B7A0" emissiveIntensity={0.45} />
        </mesh>
        <RoundedBox args={[0.36, 0.22, 0.36]} radius={0.05} position={[0, 0.2, 0.24]} castShadow>
          <meshStandardMaterial color="#2C4238" roughness={0.7} />
        </RoundedBox>
      </group>
    );
  }

  if (roomType === 'kitchen') {
    return (
      <group>
        <mesh position={[-width / 2 + 0.05, wallH / 2 + 0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.07, wallH, depth - 0.08]} />
          <meshStandardMaterial color={wallColor} roughness={0.85} />
        </mesh>
        <RoundedBox args={[width * 0.56, 0.36, 0.44]} radius={0.02} position={[-width * 0.14, 0.26, -depth * 0.22]} castShadow>
          <meshStandardMaterial color="#E6E1D6" roughness={0.5} />
        </RoundedBox>
        <RoundedBox args={[0.42, 0.72, 0.42]} radius={0.03} position={[-width * 0.36, 0.44, -depth * 0.2]} castShadow>
          <meshStandardMaterial color="#CBD5E1" metalness={0.45} roughness={0.35} />
        </RoundedBox>
        <RoundedBox args={[0.92, 0.06, 0.58]} radius={0.02} position={[width * 0.22, 0.32, 0.18]} castShadow>
          <meshStandardMaterial color="#7C5A40" roughness={0.55} />
        </RoundedBox>
      </group>
    );
  }

  return (
    <group>
      <mesh position={[width / 2 - 0.05, wallH / 2 + 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.07, wallH, depth - 0.08]} />
        <meshStandardMaterial color={wallColor} roughness={0.85} />
      </mesh>
      <RoundedBox args={[0.46, 0.48, 0.44]} radius={0.03} position={[-0.45, 0.32, -0.25]} castShadow>
        <meshStandardMaterial color="#F1F5F9" roughness={0.4} />
      </RoundedBox>
      <mesh position={[-0.45, 0.32, -0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 0.04, 18]} />
        <meshStandardMaterial color="#152720" emissive={accentGlow} emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0.45, 0.56, -0.28]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 0.48, 18]} />
        <meshStandardMaterial color="#FFFFFF" emissive="#E68B72" emissiveIntensity={isSelected ? 0.38 : 0.12} />
      </mesh>
    </group>
  );
}

const FLOOR_COLORS: Record<string, string> = {
  living: '#9B7550',
  bedroom: '#B8A68E',
  office: '#647068',
  kitchen: '#D6D0C2',
  utility: '#BDC6C0',
};

function RoomVolume({
  room,
  roomAppliances,
  isSelected,
  selectedApplianceId,
  onSelectRoom,
  onSelectAppliance,
}: {
  room: TwinRoom3DData;
  roomAppliances: TwinAppliance3DData[];
  isSelected: boolean;
  selectedApplianceId: string | null;
  onSelectRoom: (roomName: string | null) => void;
  onSelectAppliance: (applianceId: string | null) => void;
}) {
  const scale = 0.0125;
  const width = room.floor_plan_w * scale;
  const depth = room.floor_plan_h * scale;
  const centerX = (room.floor_plan_x + room.floor_plan_w / 2 - 370) * scale;
  const centerZ = (room.floor_plan_y + room.floor_plan_h / 2 - 175) * scale;
  const floorColor = FLOOR_COLORS[room.room_type] || '#9B7550';

  return (
    <group position={[centerX, 0, centerZ]}>
      <RoundedBox
        args={[width - 0.06, 0.1, depth - 0.06]}
        radius={0.025}
        smoothness={3}
        position={[0, 0.05, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelectRoom(isSelected ? null : room.name);
        }}
      >
        <meshStandardMaterial
          color={floorColor}
          roughness={0.68}
          metalness={0.08}
          emissive={isSelected ? '#D6F36A' : '#000000'}
          emissiveIntensity={isSelected ? 0.14 : 0}
        />
      </RoundedBox>

      {isSelected && (
        <Line
          points={[
            [-(width - 0.04) / 2, 0.12, -(depth - 0.04) / 2],
            [(width - 0.04) / 2, 0.12, -(depth - 0.04) / 2],
            [(width - 0.04) / 2, 0.12, (depth - 0.04) / 2],
            [-(width - 0.04) / 2, 0.12, (depth - 0.04) / 2],
            [-(width - 0.04) / 2, 0.12, -(depth - 0.04) / 2],
          ]}
          color="#D6F36A"
          lineWidth={2.5}
        />
      )}

      <RoomFurniture
        roomType={room.room_type}
        width={width}
        depth={depth}
        isSelected={isSelected}
      />

      {roomAppliances.slice(0, 3).map((app, idx) => {
        const offsetX = (idx - (Math.min(3, roomAppliances.length) - 1) / 2) * 0.45;
        const appSelected = selectedApplianceId === app.id;

        return (
          <group
            key={app.id}
            position={[offsetX, 0.16, depth * 0.34]}
            onClick={(e) => {
              e.stopPropagation();
              onSelectRoom(room.name);
              onSelectAppliance(appSelected ? null : app.id);
            }}
          >
            <mesh>
              <cylinderGeometry args={[0.09, 0.1, 0.12, 16]} />
              <meshStandardMaterial
                color={appSelected ? '#D6F36A' : '#56B7A0'}
                emissive={appSelected ? '#D6F36A' : '#56B7A0'}
                emissiveIntensity={appSelected ? 0.9 : 0.4}
              />
            </mesh>
          </group>
        );
      })}

      {isSelected && (
        <Html position={[0, 1.05, 0]} center style={{ pointerEvents: 'none' }}>
          <div
            style={{
              background: 'rgba(21, 39, 32, 0.94)',
              color: '#F3F1E8',
              border: '1px solid #D6F36A',
              borderRadius: 10,
              padding: '5px 11px',
              fontSize: 11,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
              fontFamily: 'var(--font-sans)',
            }}
          >
            <span>{room.name}</span>
            <span style={{ marginLeft: 8, fontFamily: 'var(--font-mono)', color: '#D6F36A' }}>
              {room.monthly_kwh} kWh
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}

export default function House3DCanvas({
  rooms,
  appliances,
  selectedRoomName,
  selectedApplianceId,
  onSelectRoom,
  onSelectAppliance,
  height = 380,
}: House3DCanvasProps) {
  const [reducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const roomCenters = useMemo(() => {
    const scale = 0.0125;
    return rooms.map((rm) => ({
      name: rm.name,
      sharePct: rm.share_pct,
      pos: [
        (rm.floor_plan_x + rm.floor_plan_w / 2 - 370) * scale,
        0.16,
        (rm.floor_plan_y + rm.floor_plan_h / 2 - 175) * scale,
      ] as [number, number, number],
    }));
  }, [rooms]);

  const hubPos: [number, number, number] = [0, 0.18, 0];
  const activeRoom = rooms.find((r) => r.name === selectedRoomName) || null;
  const activeApp = appliances.find((a) => a.id === selectedApplianceId) || null;

  return (
    <div
      style={{
        width: '100%',
        height,
        borderRadius: 20,
        overflow: 'hidden',
        background: 'radial-gradient(circle at 50% 35%, #233B31 0%, #152720 88%)',
        border: '1px solid rgba(214, 243, 106, 0.22)',
        position: 'relative',
      }}
    >
      <Canvas
        shadows
        camera={{ position: [6.8, 6.4, 7.6], fov: 35 }}
        dpr={[1, 1.75]}
        gl={{ preserveDrawingBuffer: true, antialias: true }}
      >
        <ambientLight intensity={0.82} color="#F3F1E8" />
        <directionalLight position={[7, 11, 6]} intensity={1.2} color="#FFF8E7" castShadow />
        <pointLight position={[0, 3.2, 0]} intensity={0.75} color="#56B7A0" />

        <RoundedBox args={[10.4, 0.14, 5.6]} radius={0.08} position={[0, -0.07, 0]} receiveShadow>
          <meshStandardMaterial color="#1C3028" roughness={0.85} />
        </RoundedBox>

        <gridHelper args={[14, 20, '#315244', '#1A2D25']} position={[0, -0.14, 0]} />

        <mesh position={hubPos}>
          <sphereGeometry args={[0.16, 18, 18]} />
          <meshStandardMaterial color="#D6F36A" emissive="#56B7A0" emissiveIntensity={0.85} />
        </mesh>

        {roomCenters.map((rc) => (
          <EnergyFlowLine
            key={rc.name}
            start={hubPos}
            end={rc.pos}
            active={selectedRoomName === rc.name}
            sharePct={rc.sharePct}
            reducedMotion={reducedMotion}
          />
        ))}

        {rooms.map((rm) => {
          const rmApps = appliances.filter((a) => a.room_name === rm.name);
          return (
            <RoomVolume
              key={rm.id}
              room={rm}
              roomAppliances={rmApps}
              isSelected={selectedRoomName === rm.name}
              selectedApplianceId={selectedApplianceId}
              onSelectRoom={onSelectRoom}
              onSelectAppliance={onSelectAppliance}
            />
          );
        })}

        <OrbitControls
          target={[0, 0.2, 0]}
          enablePan={false}
          minPolarAngle={Math.PI / 6}
          maxPolarAngle={Math.PI / 2.35}
          minDistance={7.2}
          maxDistance={14.5}
        />
      </Canvas>

      <div
        style={{
          position: 'absolute',
          bottom: 12,
          left: 12,
          right: 12,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
          pointerEvents: 'none',
          fontSize: 11,
        }}
      >
        <span
          style={{
            background: 'rgba(21, 39, 32, 0.86)',
            border: '1px solid rgba(243, 241, 232, 0.14)',
            color: '#C5D0C8',
            padding: '5px 11px',
            borderRadius: 999,
            backdropFilter: 'blur(8px)',
          }}
        >
          {activeApp
            ? `${activeApp.name} • ${activeApp.monthly_kwh} kWh/mo (₹${activeApp.monthly_cost_inr})`
            : activeRoom
              ? `${activeRoom.name} • ${activeRoom.monthly_kwh} kWh (${activeRoom.share_pct}%)`
              : 'Drag to orbit • Click any room or appliance puck'}
        </span>
      </div>
    </div>
  );
}
