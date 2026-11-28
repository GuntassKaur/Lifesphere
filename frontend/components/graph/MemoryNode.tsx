'use client';

import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Sparkles, FileText, Shield, Heart, User, Camera } from 'lucide-react';
import { useGraphStore, GraphNodeData } from '@/store/useGraphStore';

interface MemoryNodeProps {
  data: GraphNodeData;
  selected?: boolean;
}

export default function MemoryNode({ data, selected }: MemoryNodeProps) {
  const { searchQuery } = useGraphStore();

  const isMatched = searchQuery
    ? data.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    data.category.toLowerCase().includes(searchQuery.toLowerCase())
    : true;

  const renderNodeShape = () => {
    switch (data.type) {
      case 'trip':
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 16px',
              borderRadius: 999,
              background: '#241912',
              border: '2px solid #C4A068',
              boxShadow: '0 8px 24px rgba(54, 200, 244, 0.25)',
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: '#C4A068',
                boxShadow: '0 0 8px #C4A068',
              }}
            />
            <span style={{ fontSize: 13, fontWeight: 700, color: '#FBF7ED' }}>{data.title}</span>
          </div>
        );

      case 'photo':
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '6px 14px 6px 6px',
              borderRadius: 16,
              background: '#18100B',
              border: '1px solid rgba(33, 214, 176, 0.4)',
              boxShadow: '0 8px 20px rgba(0,0,0,0.4)',
            }}
          >
            {data.imageUrl ? (
              <img
                src={data.imageUrl}
                alt={data.title}
                style={{ width: 28, height: 28, borderRadius: 10, objectFit: 'cover' }}
              />
            ) : (
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 10,
                  background: 'rgba(33, 214, 176, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#9DBFA9',
                }}
              >
                <Camera size={14} />
              </div>
            )}
            <span style={{ fontSize: 12.5, fontWeight: 600, color: '#FBF7ED' }}>{data.title}</span>
          </div>
        );

      case 'invoice':
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 14px',
              borderRadius: 12,
              background: '#18100B',
              border: '1px solid rgba(255, 186, 112, 0.42)',
              color: '#FBF7ED',
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <FileText size={14} style={{ color: '#E6CB97' }} />
            <span>{data.title}</span>
          </div>
        );

      case 'medical':
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 14px',
              borderRadius: 999,
              background: 'rgba(244, 63, 94, 0.16)',
              border: '1px solid rgba(244, 63, 94, 0.45)',
              fontSize: 12.5,
              fontWeight: 700,
              color: '#FBF7ED',
            }}
          >
            <Heart size={14} style={{ color: '#F43F5E' }} />
            <span>{data.title}</span>
          </div>
        );

      case 'warranty':
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 14px',
              borderRadius: 12,
              background: 'rgba(33, 214, 176, 0.16)',
              border: '1px solid rgba(33, 214, 176, 0.42)',
              fontSize: 12.5,
              fontWeight: 700,
              color: '#FBF7ED',
            }}
          >
            <Shield size={14} style={{ color: '#9DBFA9' }} />
            <span>{data.title}</span>
          </div>
        );

      case 'subscription':
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 14px',
              borderRadius: 999,
              background: '#18100B',
              border: '1px solid rgba(119, 117, 255, 0.42)',
              fontSize: 12.5,
              fontWeight: 600,
              color: '#FBF7ED',
            }}
          >
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#E6CB97' }} />
            <span>{data.title}</span>
          </div>
        );

      case 'person':
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 14px',
              borderRadius: 999,
              background: '#18100B',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: 12.5,
              fontWeight: 600,
              color: '#FBF7ED',
            }}
          >
            <User size={14} style={{ color: '#C4A068' }} />
            <span>{data.title}</span>
          </div>
        );

      case 'ai_insight':
      default:
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '7px 14px',
              borderRadius: 999,
              background: 'rgba(119, 117, 255, 0.2)',
              border: '1px solid rgba(119, 117, 255, 0.48)',
              fontSize: 12.5,
              fontWeight: 700,
              color: '#FBF7ED',
            }}
          >
            <Sparkles size={14} style={{ color: '#E6CB97' }} />
            <span>{data.title}</span>
          </div>
        );
    }
  };

  return (
    <div
      style={{
        cursor: 'pointer',
        opacity: isMatched ? 1 : 0.25,
        transform: selected ? 'scale(1.06)' : 'scale(1)',
        transition: 'all 0.25s ease',
      }}
    >
      <Handle type="target" position={Position.Left} className="opacity-0 w-0 h-0" />
      {renderNodeShape()}
      <Handle type="source" position={Position.Right} className="opacity-0 w-0 h-0" />
    </div>
  );
}
