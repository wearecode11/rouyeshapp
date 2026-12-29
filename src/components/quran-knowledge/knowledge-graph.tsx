"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type GraphNode = {
  id: string;
  type: "surah" | "ayah" | "word" | "root" | "concept" | "topic";
  label: string;
  labelFa?: string;
  data?: any;
};

export type GraphEdge = {
  id: string;
  source: string;
  target: string;
  type: string;
  evidence?: string;
  confidence?: number;
};

export type KnowledgeGraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

const NODE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  surah: { bg: "#fef3c7", text: "#78350f", border: "#f59e0b" },
  ayah: { bg: "#dbeafe", text: "#1e3a8a", border: "#3b82f6" },
  word: { bg: "#e0e7ff", text: "#3730a3", border: "#6366f1" },
  root: { bg: "#d1fae5", text: "#064e3b", border: "#10b981" },
  concept: { bg: "#fce7f3", text: "#831843", border: "#ec4899" },
  topic: { bg: "#f3e8ff", text: "#581c87", border: "#a855f7" },
};

const NODE_RADIUS: Record<string, number> = {
  surah: 28,
  ayah: 24,
  word: 20,
  root: 22,
  concept: 26,
  topic: 24,
};

export function KnowledgeGraph({
  data,
  selectedNodeIds,
  onSelectNode,
  onExpandNode,
  className,
}: {
  data: KnowledgeGraphData;
  selectedNodeIds?: Set<string>;
  onSelectNode?: (node: GraphNode) => void;
  onExpandNode?: (node: GraphNode) => void;
  className?: string;
}) {
  const svgRef = React.useRef<SVGSVGElement>(null);
  const [transform, setTransform] = React.useState({ x: 0, y: 0, scale: 1 });
  const [isPanning, setIsPanning] = React.useState(false);
  const panStart = React.useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const [hoveredNode, setHoveredNode] = React.useState<string | null>(null);
  const [positions, setPositions] = React.useState<Map<string, { x: number; y: number }>>(new Map());

  // Compute initial node positions using a radial layout
  React.useEffect(() => {
    if (data.nodes.length === 0) return;
    const pos = new Map<string, { x: number; y: number }>();
    const centerX = 400;
    const centerY = 300;

    // Center node (first node or the one with most connections)
    const centerId = data.nodes[0]?.id;
    if (centerId) {
      pos.set(centerId, { x: centerX, y: centerY });
    }

    // Group remaining nodes by type for radial positioning
    const nonCenter = data.nodes.filter((n) => n.id !== centerId);
    const byType: Record<string, GraphNode[]> = {};
    for (const n of nonCenter) {
      if (!byType[n.type]) byType[n.type] = [];
      byType[n.type].push(n);
    }

    const typeOrder = ["word", "root", "concept", "topic", "ayah", "surah"];
    const radiusStep = 80;
    let angleStart = 0;

    for (const type of typeOrder) {
      const group = byType[type] ?? [];
      if (group.length === 0) continue;
      const radius = radiusStep + typeOrder.indexOf(type) * 50;
      const angleStep = (Math.PI * 2) / Math.max(group.length, 1);
      for (let i = 0; i < group.length; i++) {
        const angle = angleStart + i * angleStep;
        pos.set(group[i].id, {
          x: centerX + radius * Math.cos(angle),
          y: centerY + radius * Math.sin(angle),
        });
      }
      angleStart += 0.3;
    }

    setPositions(pos);
  }, [data]);

  // Pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    panStart.current = { x: e.clientX, y: e.clientY, tx: transform.x, ty: transform.y };
  };
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setTransform((t) => ({
      ...t,
      x: panStart.current.tx + (e.clientX - panStart.current.x),
      y: panStart.current.ty + (e.clientY - panStart.current.y),
    }));
  };
  const handleMouseUp = () => setIsPanning(false);

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = -e.deltaY * 0.001;
    setTransform((t) => ({
      ...t,
      scale: Math.max(0.3, Math.min(3, t.scale + delta)),
    }));
  };

  const zoomIn = () => setTransform((t) => ({ ...t, scale: Math.min(3, t.scale + 0.2) }));
  const zoomOut = () => setTransform((t) => ({ ...t, scale: Math.max(0.3, t.scale - 0.2) }));
  const reset = () => setTransform({ x: 0, y: 0, scale: 1 });

  if (data.nodes.length === 0) {
    return (
      <div className={cn("flex items-center justify-center bg-secondary/30 rounded-lg border", className)}>
        <div className="text-center">
          <p className="text-sm text-muted-foreground">گراف خالی است</p>
          <p className="text-xs text-muted-foreground mt-1">یک سوره، آیه، ریشه یا مفهوم انتخاب کنید</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative bg-card border rounded-lg overflow-hidden", className)}>
      <svg
        ref={svgRef}
        className="w-full h-full"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
        style={{ cursor: isPanning ? "grabbing" : "grab" }}
      >
        <g transform={`translate(${transform.x},${transform.y}) scale(${transform.scale})`}>
          {/* Edges */}
          {data.edges.map((edge) => {
            const s = positions.get(edge.source);
            const t = positions.get(edge.target);
            if (!s || !t) return null;
            return (
              <g key={edge.id}>
                <line
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke="rgba(128,128,128,0.3)"
                  strokeWidth={1.5}
                />
                {edge.evidence && (
                  <text
                    x={(s.x + t.x) / 2}
                    y={(s.y + t.y) / 2}
                    textAnchor="middle"
                    className="fill-muted-foreground"
                    style={{ fontSize: 9 }}
                  >
                    {edge.evidence.length > 15 ? edge.evidence.slice(0, 15) + "…" : edge.evidence}
                  </text>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {data.nodes.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            const colors = NODE_COLORS[node.type] ?? NODE_COLORS.ayah;
            const radius = NODE_RADIUS[node.type] ?? 20;
            const isSelected = selectedNodeIds?.has(node.id);
            const isHovered = hoveredNode === node.id;
            const displayLabel = node.type === "ayah" ? node.data?.ayahNumber ?? node.label : node.label;

            return (
              <g
                key={node.id}
                transform={`translate(${pos.x},${pos.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectNode?.(node);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onExpandNode?.(node);
                }}
                onMouseEnter={() => setHoveredNode(node.id)}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ cursor: "pointer" }}
              >
                <circle
                  r={radius}
                  fill={colors.bg}
                  stroke={isSelected ? "#000" : colors.border}
                  strokeWidth={isSelected ? 3 : isHovered ? 2 : 1.5}
                  opacity={isSelected ? 1 : isHovered ? 0.95 : 0.85}
                />
                <text
                  textAnchor="middle"
                  dy="0.3em"
                  className="font-medium"
                  style={{ fontSize: 11, fill: colors.text, pointerEvents: "none" }}
                >
                  {displayLabel.length > 12 ? displayLabel.slice(0, 12) + "…" : displayLabel}
                </text>
                {node.type === "root" && node.data?.meaning && isHovered && (
                  <text
                    textAnchor="middle"
                    dy={radius + 14}
                    className="fill-muted-foreground"
                    style={{ fontSize: 9 }}
                  >
                    {node.data.meaning}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Zoom controls */}
      <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-card/90 backdrop-blur border rounded-lg p-1 shadow-sm">
        <button onClick={zoomOut} className="w-7 h-7 rounded hover:bg-secondary flex items-center justify-center text-sm">−</button>
        <span className="text-xs text-muted-foreground px-1 tabular-nums">{Math.round(transform.scale * 100)}٪</span>
        <button onClick={zoomIn} className="w-7 h-7 rounded hover:bg-secondary flex items-center justify-center text-sm">+</button>
        <div className="w-px h-4 bg-border mx-0.5" />
        <button onClick={reset} className="w-7 h-7 rounded hover:bg-secondary flex items-center justify-center text-xs">↺</button>
      </div>

      {/* Legend */}
      <div className="absolute top-3 left-3 bg-card/90 backdrop-blur border rounded-lg p-2 text-[10px] space-y-1">
        {Object.entries(NODE_COLORS).map(([type, c]) => (
          <div key={type} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: c.bg, border: `1.5px solid ${c.border}` }} />
            <span className="text-muted-foreground">{typeLabel(type)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function typeLabel(type: string): string {
  const labels: Record<string, string> = {
    surah: "سوره",
    ayah: "آیه",
    word: "کلمه",
    root: "ریشه",
    concept: "مفهوم",
    topic: "موضوع",
  };
  return labels[type] ?? type;
}
