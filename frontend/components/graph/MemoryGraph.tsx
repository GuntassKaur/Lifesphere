'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  useNodesState,
  useEdgesState,
  Edge,
  Node,
  ReactFlowProvider,
  useReactFlow,
  MarkerType,
  Background,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import MemoryNode from './MemoryNode';
import MemoryEdge from './MemoryEdge';
import MemoryInsightPanel from './MemoryInsightPanel';
import { useGraphStore, GraphViewMode, GraphNodeData } from '@/store/useGraphStore';
import { apiService } from '@/services/apiService';
import { Search, Maximize2, ZoomIn, ZoomOut, RefreshCw, Loader2, Network } from 'lucide-react';

const nodeTypes = {
  memoryNode: MemoryNode,
};

const edgeTypes = {
  memoryEdge: MemoryEdge,
};

const EDGE_COLORS: Record<string, string> = {
  LINKED_DOCUMENT: '#9DBFA9',
  LINKED_PHOTO: '#8FB3C9',
  DOCUMENT_REMINDER: '#E6CB97',
  SHARED_LOCATION: '#D9A27A',
};

const getLayoutedNodes = (nodes: GraphNodeData[], mode: GraphViewMode): Node[] => {
  if (mode === 'timeline') {
    const sorted = [...nodes].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return sorted.map((node, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      return {
        id: node.id,
        type: 'memoryNode',
        data: node as unknown as Record<string, unknown>,
        position: {
          x: 80 + col * 330,
          y: 140 + row * 180 + (col % 2 === 0 ? -20 : 20),
        },
      };
    });
  }

  if (mode === 'category') {
    const groups: Record<string, GraphNodeData[]> = {};
    for (const n of nodes) {
      const key = n.category || 'Other';
      if (!groups[key]) groups[key] = [];
      groups[key].push(n);
    }
    const keys = Object.keys(groups);
    const positioned: Node[] = [];
    keys.forEach((catKey, colIdx) => {
      groups[catKey].forEach((node, rowIdx) => {
        positioned.push({
          id: node.id,
          type: 'memoryNode',
          data: node as unknown as Record<string, unknown>,
          position: {
            x: 80 + colIdx * 360,
            y: 120 + rowIdx * 145,
          },
        });
      });
    });
    return positioned;
  }

  const hubs = nodes.filter((n) => n.type === 'trip' || n.type === 'location');
  const leaves = nodes.filter((n) => n.type !== 'trip' && n.type !== 'location');
  const positioned: Node[] = [];

  hubs.forEach((node, i) => {
    positioned.push({
      id: node.id,
      type: 'memoryNode',
      data: node as unknown as Record<string, unknown>,
      position: {
        x: 100 + (i % 2) * 320,
        y: 120 + Math.floor(i / 2) * 165,
      },
    });
  });

  leaves.forEach((node, i) => {
    const baseCol = hubs.length > 0 ? 760 : 100;
    positioned.push({
      id: node.id,
      type: 'memoryNode',
      data: node as unknown as Record<string, unknown>,
      position: {
        x: baseCol + (i % 2) * 340,
        y: 100 + Math.floor(i / 2) * 140,
      },
    });
  });

  return positioned;
};

function FlowCanvas() {
  const { viewMode, setViewMode, setSelectedNode, searchQuery, setSearchQuery } = useGraphStore();
  const { fitView, zoomIn, zoomOut } = useReactFlow();

  const [rawNodes, setRawNodes] = useState<GraphNodeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiService.getKnowledgeGraph(60);
      const mappedNodes: GraphNodeData[] = (res?.nodes || []).map((n: any) => ({
        id: n.id,
        type: (n.type || 'document') as GraphNodeData['type'],
        title: n.title || 'Untitled',
        category: n.category || 'Vault',
        date: n.date || '',
        location: n.location || undefined,
        summary: n.summary || undefined,
        imageUrl: n.image_url || undefined,
        metadata: n.metadata || {},
      }));
      const mappedEdges: Edge[] = (res?.edges || []).map((e: any) => {
        const color = EDGE_COLORS[e.relation] || '#C4A068';
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          type: 'memoryEdge',
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        };
      });
      setRawNodes(mappedNodes);
      setEdges(mappedEdges);
    } catch {
      setErrorMsg('Unable to load Knowledge Graph from the server. Please verify you are signed in.');
      setRawNodes([]);
      setEdges([]);
    } finally {
      setLoading(false);
    }
  }, [setEdges]);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  useEffect(() => {
    const layouted = getLayoutedNodes(rawNodes, viewMode);
    setNodes(layouted);
    if (layouted.length > 0) {
      const timer = setTimeout(() => fitView({ duration: 500, padding: 0.24 }), 90);
      return () => clearTimeout(timer);
    }
  }, [rawNodes, viewMode, setNodes, fitView]);

  const onNodeClick = useCallback(
    (_: unknown, node: Node) => {
      setSelectedNode(node.data as unknown as GraphNodeData);
    },
    [setSelectedNode]
  );

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, [setSelectedNode]);

  return (
    <div
      style={{
        width: '100%',
        height: 'clamp(520px, calc(100vh - 10.5rem), 760px)',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 16,
        background:
          'radial-gradient(circle at 50% 45%, #2c1c10 0%, #18100B 60%, #0C0705 100%)',
        border: '1px solid rgba(196, 160, 104, 0.30)',
        boxShadow: '0 24px 60px rgba(12, 7, 5, 0.55)',
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        fitView
        fitViewOptions={{ padding: 0.24 }}
        minZoom={0.35}
        maxZoom={1.75}
        proOptions={{ hideAttribution: true }}
        className="w-full h-full"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.2}
          color="rgba(196, 160, 104, 0.16)"
        />
      </ReactFlow>

      {loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            background: 'rgba(12, 7, 5, 0.78)',
            color: '#D8CBB2',
            fontSize: 13.5,
          }}
        >
          <Loader2 size={24} className="animate-spin" style={{ color: '#C4A068' }} />
          <span>Building Knowledge Graph from PostgreSQL…</span>
        </div>
      )}

      {!loading && errorMsg && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: 24,
            textAlign: 'center',
            color: '#FFBA70',
            fontSize: 14,
          }}
        >
          <span>{errorMsg}</span>
        </div>
      )}

      {!loading && !errorMsg && rawNodes.length === 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            padding: 24,
            textAlign: 'center',
            color: '#D8CBB2',
            pointerEvents: 'none',
          }}
        >
          <Network size={32} style={{ color: '#C4A068' }} />
          <div style={{ fontSize: 18, fontWeight: 600, color: '#FBF7ED', fontFamily: 'var(--font-display)' }}>
            Your Knowledge Graph is empty
          </div>
          <p style={{ fontSize: 13, color: '#D8CBB2', maxWidth: 380, margin: 0, fontFamily: 'var(--font-prose)' }}>
            Upload documents, photos, or create memory chapters to see real entities and relationships appear here.
          </p>
        </div>
      )}

      {/* Top Controls Overlay */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          right: 16,
          zIndex: 10,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
          pointerEvents: 'none',
        }}
      >
        {/* View Mode Toggles */}
        <div
          style={{
            background: 'rgba(24, 16, 11, 0.92)',
            backdropFilter: 'blur(14px)',
            border: '1px solid rgba(196, 160, 104, 0.28)',
            borderRadius: 999,
            padding: 4,
            display: 'flex',
            gap: 4,
            pointerEvents: 'auto',
          }}
        >
          {[
            { id: 'relations', label: 'Constellation' },
            { id: 'timeline', label: 'Timeline' },
            { id: 'category', label: 'Categories' },
          ].map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                onClick={() => setViewMode(mode.id as GraphViewMode)}
                style={{
                  padding: '7px 16px',
                  borderRadius: 999,
                  fontSize: 12.5,
                  fontWeight: active ? 700 : 600,
                  border: 'none',
                  cursor: 'pointer',
                  background: active ? '#C4A068' : 'transparent',
                  color: active ? '#18100B' : '#D8CBB2',
                  transition: 'all 0.18s ease',
                  whiteSpace: 'nowrap',
                }}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div
          style={{
            background: 'rgba(24, 16, 11, 0.92)',
            backdropFilter: 'blur(14px)',
            border: '1px solid rgba(196, 160, 104, 0.35)',
            borderRadius: 999,
            padding: '8px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            width: 'clamp(210px, 24vw, 290px)',
            pointerEvents: 'auto',
          }}
        >
          <Search size={15} style={{ color: '#C4A068', flexShrink: 0 }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search life & entity map…"
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              fontSize: 13,
              color: '#FBF7ED',
              outline: 'none',
            }}
          />
          <button
            onClick={loadGraph}
            aria-label="Refresh graph"
            title="Refresh graph"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#C4A068',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              padding: 2,
              flexShrink: 0,
            }}
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Bottom Right Zoom & Fit Controls */}
      <div
        style={{
          position: 'absolute',
          bottom: 16,
          right: 16,
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          background: 'rgba(24, 16, 11, 0.92)',
          backdropFilter: 'blur(14px)',
          border: '1px solid rgba(196, 160, 104, 0.28)',
          borderRadius: 10,
          padding: 5,
        }}
      >
        <button
          onClick={() => zoomIn({ duration: 250 })}
          aria-label="Zoom in"
          style={{
            width: 32,
            height: 32,
            borderRadius: 6,
            background: '#241912',
            border: '1px solid rgba(196, 160, 104, 0.2)',
            color: '#FBF7ED',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <ZoomIn size={15} />
        </button>
        <button
          onClick={() => zoomOut({ duration: 250 })}
          aria-label="Zoom out"
          style={{
            width: 32,
            height: 32,
            borderRadius: 6,
            background: '#241912',
            border: '1px solid rgba(196, 160, 104, 0.2)',
            color: '#FBF7ED',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <ZoomOut size={15} />
        </button>
        <button
          onClick={() => fitView({ duration: 400, padding: 0.24 })}
          aria-label="Fit graph to view"
          style={{
            padding: '0 10px',
            height: 32,
            borderRadius: 6,
            background: '#241912',
            border: '1px solid rgba(196, 160, 104, 0.35)',
            color: '#E6CB97',
            fontSize: 11.5,
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            cursor: 'pointer',
          }}
        >
          <Maximize2 size={13} />
          <span>Fit View</span>
        </button>
      </div>

      {/* Insight Drawer */}
      <MemoryInsightPanel />
    </div>
  );
}

export default function MemoryGraph() {
  return (
    <ReactFlowProvider>
      <FlowCanvas />
    </ReactFlowProvider>
  );
}
