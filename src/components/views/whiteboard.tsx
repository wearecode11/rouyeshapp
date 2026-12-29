"use client";

import * as React from "react";
import {
  Pen, Eraser, Type, Square, Circle as CircleIcon, Minus, Hand,
  MousePointer2, Undo2, Redo2, Trash2, Download, Save, Sparkles,
  ZoomIn, ZoomOut, Maximize, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import type { SessionUser } from "@/hooks/use-session";
import { cn } from "@/lib/utils";

type Tool = "select" | "hand" | "pen" | "eraser" | "text" | "rectangle" | "circle" | "line";

type WBObject = {
  id: string;
  type: "path" | "rectangle" | "circle" | "line" | "text";
  points?: number[]; // for path: [x1,y1, x2,y2, ...]
  x?: number; // for shapes
  y?: number;
  w?: number;
  h?: number;
  text?: string;
  color: string;
  strokeWidth: number;
};

const COLORS = ["#0a0a0a", "#525252", "#a3a3a3", "#dc2626", "#16a34a", "#2563eb", "#ca8a04"];

export function WhiteboardView({ user }: { user: SessionUser }) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const objectsRef = React.useRef<WBObject[]>([]);
  const [objects, setObjects] = React.useState<WBObject[]>([]);
  const [tool, setTool] = React.useState<Tool>("pen");
  const [color, setColor] = React.useState("#0a0a0a");
  const [strokeWidth, setStrokeWidth] = React.useState(3);
  const [zoom, setZoom] = React.useState(1);
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [isDrawing, setIsDrawing] = React.useState(false);
  const [isPanning, setIsPanning] = React.useState(false);
  const [spacePressed, setSpacePressed] = React.useState(false);
  const [currentPath, setCurrentPath] = React.useState<number[]>([]);
  const [history, setHistory] = React.useState<WBObject[][]>([]);
  const [historyIdx, setHistoryIdx] = React.useState(-1);
  const [savedBoards, setSavedBoards] = React.useState<any[]>([]);
  const [currentBoardId, setCurrentBoardId] = React.useState<string | null>(null);
  const [currentTitle, setCurrentTitle] = React.useState("تخته بدون عنوان");
  const [analyzing, setAnalyzing] = React.useState(false);
  const [analysisResult, setAnalysisResult] = React.useState<string | null>(null);
  const [showAnalyze, setShowAnalyze] = React.useState(false);
  const [titleDialog, setTitleDialog] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const panStartRef = React.useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const drawStartRef = React.useRef({ x: 0, y: 0 });

  // Load saved boards
  React.useEffect(() => {
    fetch("/api/whiteboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSavedBoards(d.whiteboards ?? []))
      .catch(() => {});
  }, []);

  // Sync objectsRef with objects
  React.useEffect(() => { objectsRef.current = objects; }, [objects]);

  // Redraw on changes
  const redraw = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size to container size * dpr
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    // Apply zoom + pan
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    // Draw grid background
    const gridSize = 28;
    ctx.strokeStyle = "rgba(128,128,128,0.15)";
    ctx.lineWidth = 1 / zoom;
    const startX = Math.floor((-pan.x / zoom) / gridSize) * gridSize;
    const startY = Math.floor((-pan.y / zoom) / gridSize) * gridSize;
    const endX = startX + (rect.width / zoom) + gridSize * 2;
    const endY = startY + (rect.height / zoom) + gridSize * 2;
    for (let x = startX; x < endX; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
      ctx.stroke();
    }
    for (let y = startY; y < endY; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
      ctx.stroke();
    }

    // Draw objects
    for (const obj of objectsRef.current) {
      ctx.strokeStyle = obj.color;
      ctx.fillStyle = obj.color;
      ctx.lineWidth = obj.strokeWidth / zoom;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (obj.type === "path" && obj.points && obj.points.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(obj.points[0], obj.points[1]);
        for (let i = 2; i < obj.points.length; i += 2) {
          ctx.lineTo(obj.points[i], obj.points[i + 1]);
        }
        ctx.stroke();
      } else if (obj.type === "rectangle") {
        ctx.strokeRect(obj.x!, obj.y!, obj.w!, obj.h!);
      } else if (obj.type === "circle") {
        const rx = Math.abs(obj.w!) / 2;
        const ry = Math.abs(obj.h!) / 2;
        ctx.beginPath();
        ctx.ellipse(obj.x! + obj.w! / 2, obj.y! + obj.h! / 2, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (obj.type === "line" && obj.points && obj.points.length === 4) {
        ctx.beginPath();
        ctx.moveTo(obj.points[0], obj.points[1]);
        ctx.lineTo(obj.points[2], obj.points[3]);
        ctx.stroke();
      } else if (obj.type === "text" && obj.text) {
        ctx.font = `${16 / zoom}px var(--font-vazir)`;
        ctx.fillText(obj.text, obj.x!, obj.y! + 16 / zoom);
      }
    }

    // Draw current path being drawn
    if (currentPath.length >= 2 && isDrawing) {
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeWidth / zoom;
      ctx.beginPath();
      ctx.moveTo(currentPath[0], currentPath[1]);
      for (let i = 2; i < currentPath.length; i += 2) {
        ctx.lineTo(currentPath[i], currentPath[i + 1]);
      }
      ctx.stroke();
    }
  }, [pan, zoom, currentPath, isDrawing, color, strokeWidth]);

  React.useEffect(() => { redraw(); }, [redraw]);

  // Resize observer
  React.useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [redraw]);

  // Space-to-pan
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        setSpacePressed(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.shiftKey && e.key === "z"))) {
        e.preventDefault();
        redo();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpacePressed(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  const getCanvasPos = (e: React.PointerEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - pan.x) / zoom;
    const y = (e.clientY - rect.top - pan.y) / zoom;
    return { x, y };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (spacePressed || tool === "hand" || e.button === 1) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "pen" || tool === "eraser") {
      const { x, y } = getCanvasPos(e);
      setCurrentPath([x, y]);
      setIsDrawing(true);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } else if (tool === "text") {
      const { x, y } = getCanvasPos(e);
      const text = prompt("متن را وارد کنید:");
      if (text) {
        pushHistory();
        setObjects((prev) => [...prev, {
          id: `o-${Date.now()}`, type: "text", x, y, text,
          color, strokeWidth,
        }]);
      }
    } else if (["rectangle", "circle", "line"].includes(tool)) {
      const { x, y } = getCanvasPos(e);
      drawStartRef.current = { x, y };
      setIsDrawing(true);
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (isPanning) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({ x: panStartRef.current.panX + dx, y: panStartRef.current.panY + dy });
      return;
    }
    if (!isDrawing) return;
    const { x, y } = getCanvasPos(e);
    if (tool === "pen" || tool === "eraser") {
      setCurrentPath((prev) => [...prev, x, y]);
    } else {
      const sx = drawStartRef.current.x;
      const sy = drawStartRef.current.y;
      setCurrentPath([sx, sy, x, y]);
    }
  };

  const onPointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      return;
    }
    if (!isDrawing) return;
    setIsDrawing(false);

    if (tool === "pen") {
      if (currentPath.length >= 4) {
        pushHistory();
        setObjects((prev) => [...prev, {
          id: `o-${Date.now()}`, type: "path", points: currentPath,
          color, strokeWidth,
        }]);
      }
    } else if (tool === "eraser") {
      // Simple eraser: remove objects near the path
      if (currentPath.length >= 2) {
        pushHistory();
        const eraserRadius = 15;
        setObjects((prev) => prev.filter((obj) => {
          const ox = obj.x ?? (obj.points && obj.points[0]) ?? 0;
          const oy = obj.y ?? (obj.points && obj.points[1]) ?? 0;
          for (let i = 0; i < currentPath.length; i += 2) {
            const dx = currentPath[i] - ox;
            const dy = currentPath[i + 1] - oy;
            if (Math.sqrt(dx * dx + dy * dy) < eraserRadius * 2) return false;
          }
          return true;
        }));
      }
    } else if (tool === "rectangle") {
      if (currentPath.length === 4) {
        const [x1, y1, x2, y2] = currentPath;
        pushHistory();
        setObjects((prev) => [...prev, {
          id: `o-${Date.now()}`, type: "rectangle",
          x: Math.min(x1, x2), y: Math.min(y1, y2),
          w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
          color, strokeWidth,
        }]);
      }
    } else if (tool === "circle") {
      if (currentPath.length === 4) {
        const [x1, y1, x2, y2] = currentPath;
        pushHistory();
        setObjects((prev) => [...prev, {
          id: `o-${Date.now()}`, type: "circle",
          x: Math.min(x1, x2), y: Math.min(y1, y2),
          w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
          color, strokeWidth,
        }]);
      }
    } else if (tool === "line") {
      if (currentPath.length === 4) {
        pushHistory();
        setObjects((prev) => [...prev, {
          id: `o-${Date.now()}`, type: "line", points: currentPath,
          color, strokeWidth,
        }]);
      }
    }
    setCurrentPath([]);
  };

  const onWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = -e.deltaY * 0.001;
      const newZoom = Math.max(0.2, Math.min(5, zoom + delta));
      // Zoom toward cursor
      const canvas = canvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const newX = mx - (mx - pan.x) * (newZoom / zoom);
      const newY = my - (my - pan.y) * (newZoom / zoom);
      setZoom(newZoom);
      setPan({ x: newX, y: newY });
    } else {
      setPan({ x: pan.x - e.deltaX, y: pan.y - e.deltaY });
    }
  };

  const pushHistory = () => {
    setHistory((prev) => {
      const newHist = prev.slice(0, historyIdx + 1);
      newHist.push([...objectsRef.current]);
      return newHist.slice(-50);
    });
    setHistoryIdx((prev) => Math.min(prev + 1, 49));
  };

  const undo = () => {
    if (historyIdx < 0) return;
    const prev = history[historyIdx];
    setObjects(prev);
    setHistoryIdx(historyIdx - 1);
  };

  const redo = () => {
    if (historyIdx >= history.length - 1) return;
    const next = history[historyIdx + 1];
    setObjects(next);
    setHistoryIdx(historyIdx + 1);
  };

  const clearAll = () => {
    if (objects.length === 0) return;
    pushHistory();
    setObjects([]);
    toast.success("تخته پاک شد");
  };

  const save = async () => {
    setNewTitle(currentTitle);
    setTitleDialog(true);
  };

  const confirmSave = async () => {
    setTitleDialog(false);
    try {
      const data = JSON.stringify({ objects, zoom, pan });
      const res = await fetch("/api/whiteboard", {
        method: currentBoardId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(currentBoardId ? { id: currentBoardId, title: newTitle, data } : { title: newTitle, data }),
      });
      if (!res.ok) throw new Error();
      const r = await res.json();
      setCurrentBoardId(r.whiteboard?.id ?? r.id);
      setCurrentTitle(newTitle);
      // Refresh list
      const lr = await fetch("/api/whiteboard", { cache: "no-store" });
      if (lr.ok) {
        const d = await lr.json();
        setSavedBoards(d.whiteboards ?? []);
      }
      toast.success("تخته ذخیره شد");
    } catch {
      toast.error("خطا در ذخیره");
    }
  };

  const loadBoard = async (id: string) => {
    const board = savedBoards.find((b) => b.id === id);
    if (!board) return;
    try {
      const data = JSON.parse(board.data);
      setObjects(data.objects ?? []);
      setZoom(data.zoom ?? 1);
      setPan(data.pan ?? { x: 0, y: 0 });
      setCurrentBoardId(board.id);
      setCurrentTitle(board.title);
      setHistory([]);
      setHistoryIdx(-1);
      toast.success(`تخته «${board.title}» بارگذاری شد`);
    } catch {
      toast.error("خطا در بارگذاری");
    }
  };

  const exportPNG = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Create a temporary canvas without the grid
    const temp = document.createElement("canvas");
    temp.width = canvas.width;
    temp.height = canvas.height;
    const tctx = temp.getContext("2d")!;
    tctx.fillStyle = "#ffffff";
    tctx.fillRect(0, 0, temp.width, temp.height);

    const dpr = window.devicePixelRatio || 1;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.scale(dpr, dpr);
    tctx.translate(pan.x, pan.y);
    tctx.scale(zoom, zoom);

    for (const obj of objects) {
      tctx.strokeStyle = obj.color;
      tctx.fillStyle = obj.color;
      tctx.lineWidth = obj.strokeWidth / zoom;
      tctx.lineCap = "round";
      tctx.lineJoin = "round";
      if (obj.type === "path" && obj.points) {
        tctx.beginPath();
        tctx.moveTo(obj.points[0], obj.points[1]);
        for (let i = 2; i < obj.points.length; i += 2) tctx.lineTo(obj.points[i], obj.points[i + 1]);
        tctx.stroke();
      } else if (obj.type === "rectangle") {
        tctx.strokeRect(obj.x!, obj.y!, obj.w!, obj.h!);
      } else if (obj.type === "circle") {
        tctx.beginPath();
        tctx.ellipse(obj.x! + obj.w! / 2, obj.y! + obj.h! / 2, Math.abs(obj.w!) / 2, Math.abs(obj.h!) / 2, 0, 0, Math.PI * 2);
        tctx.stroke();
      } else if (obj.type === "line" && obj.points) {
        tctx.beginPath();
        tctx.moveTo(obj.points[0], obj.points[1]);
        tctx.lineTo(obj.points[2], obj.points[3]);
        tctx.stroke();
      } else if (obj.type === "text" && obj.text) {
        tctx.font = `${16 / zoom}px sans-serif`;
        tctx.fillText(obj.text, obj.x!, obj.y! + 16 / zoom);
      }
    }

    const url = temp.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentTitle || "whiteboard"}.png`;
    a.click();
    toast.success("PNG ذخیره شد");
  };

  const analyze = async () => {
    if (objects.length === 0) {
      toast.error("تخته خالی است");
      return;
    }
    setAnalyzing(true);
    setShowAnalyze(true);
    try {
      const canvas = canvasRef.current!;
      const dataUrl = canvas.toDataURL("image/png");
      const res = await fetch("/api/whiteboard/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ imageUrl: dataUrl }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setAnalysisResult(data.analysis ?? "تحلیلی دریافت نشد.");
    } catch {
      setAnalysisResult("خطا در تحلیل. لطفاً دوباره تلاش کنید.");
    } finally {
      setAnalyzing(false);
    }
  };

  const zoomIn = () => setZoom((z) => Math.min(5, z + 0.2));
  const zoomOut = () => setZoom((z) => Math.max(0.2, z - 0.2));
  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  const tools: { id: Tool; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
    { id: "select", icon: MousePointer2, label: "انتخاب" },
    { id: "hand", icon: Hand, label: "جابجایی" },
    { id: "pen", icon: Pen, label: "قلم" },
    { id: "eraser", icon: Eraser, label: "پاک‌کن" },
    { id: "text", icon: Type, label: "متن" },
    { id: "rectangle", icon: Square, label: "مستطیل" },
    { id: "circle", icon: CircleIcon, label: "دایره" },
    { id: "line", icon: Minus, label: "خط" },
  ];

  return (
    <div className="flex h-[calc(100vh-3rem-2.5rem)]">
      {/* Sidebar with saved boards */}
      <aside className="hidden lg:flex w-56 flex-col border-l border-border bg-secondary/30">
        <div className="p-3 border-b">
          <h3 className="text-xs font-medium text-muted-foreground">تخته‌های ذخیره‌شده</h3>
        </div>
        <div className="flex-1 overflow-y-auto scroll-rouyesh p-2 space-y-0.5">
          {savedBoards.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">هنوز تخته‌ای ذخیره نکرده‌ای.</p>
          ) : (
            savedBoards.map((b) => (
              <button
                key={b.id}
                onClick={() => loadBoard(b.id)}
                className={cn(
                  "w-full text-right rounded-md p-2 transition-colors",
                  currentBoardId === b.id ? "bg-secondary" : "hover:bg-secondary/60"
                )}
              >
                <div className="text-xs truncate">{b.title}</div>
                <div className="text-[10px] text-muted-foreground mt-0.5">
                  {new Date(b.updatedAt).toLocaleDateString("fa-IR")}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main canvas area */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Top toolbar — floating, minimal */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-card border rounded-full px-1.5 py-1 shadow-sm">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTool(t.id)}
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center transition-colors",
                  tool === t.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
                title={t.label}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
          <div className="w-px h-5 bg-border mx-0.5" />
          <button onClick={undo} disabled={historyIdx < 0} className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30" title="بازگشت (Ctrl+Z)">
            <Undo2 className="h-4 w-4" />
          </button>
          <button onClick={redo} disabled={historyIdx >= history.length - 1} className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30" title="جلو (Ctrl+Y)">
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {/* Right toolbar — colors, actions */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1 bg-card border rounded-full px-1.5 py-1 shadow-sm">
          <div className="flex flex-col gap-1 py-1">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                className={cn(
                  "w-5 h-5 rounded-full border-2 transition-all",
                  color === c ? "border-foreground scale-110" : "border-transparent"
                )}
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="w-5 h-px bg-border mx-auto" />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:bg-secondary hover:text-foreground" title="ضخامت">
                <div className="rounded-full bg-foreground" style={{ width: `${strokeWidth}px`, height: `${strokeWidth}px` }} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {[2, 3, 5, 8, 12].map((w) => (
                <DropdownMenuItem key={w} onClick={() => setStrokeWidth(w)} className="gap-2">
                  <div className="rounded-full bg-foreground" style={{ width: `${w}px`, height: `${w}px` }} />
                  <span>{w}px</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Bottom-left actions */}
        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1">
          <Button onClick={save} size="sm" variant="outline" className="bg-card gap-1.5 h-8">
            <Save className="h-3.5 w-3.5" />
            ذخیره
          </Button>
          <Button onClick={analyze} size="sm" variant="outline" className="bg-card gap-1.5 h-8" disabled={analyzing}>
            <Sparkles className="h-3.5 w-3.5" />
            تحلیل AI
          </Button>
          <Button onClick={exportPNG} size="sm" variant="outline" className="bg-card h-8 w-8 p-0" title="خروجی PNG">
            <Download className="h-3.5 w-3.5" />
          </Button>
          <Button onClick={clearAll} size="sm" variant="outline" className="bg-card h-8 w-8 p-0" title="پاک کردن">
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Bottom-left zoom controls */}
        <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1 bg-card border rounded-full px-1 py-0.5 shadow-sm">
          <button onClick={zoomOut} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-secondary" title="کوچک‌نمایی">
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="text-xs text-muted-foreground px-2 tabular-nums">{Math.round(zoom * 100)}٪</span>
          <button onClick={zoomIn} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-secondary" title="بزرگ‌نمایی">
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <div className="w-px h-4 bg-border mx-0.5" />
          <button onClick={resetView} className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-secondary" title="نمای پیش‌فرض">
            <Maximize className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Current title */}
        <div className="absolute top-3 left-3 z-10 bg-card border rounded-full px-3 py-1.5 shadow-sm">
          <span className="text-xs font-medium">{currentTitle}</span>
        </div>

        {/* Hint */}
        {spacePressed && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-10 bg-foreground text-background text-xs px-2 py-1 rounded-full">
            حالت جابجایی — بکش تا تخته جابجا شود
          </div>
        )}

        {/* Canvas */}
        <div ref={containerRef} className="flex-1 relative bg-background overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onWheel={onWheel}
            className={cn(
              "absolute inset-0 w-full h-full touch-none",
              spacePressed || tool === "hand" ? "cursor-grab" : "",
              isPanning ? "cursor-grabbing" : "",
              tool === "pen" && "cursor-crosshair",
              tool === "eraser" && "cursor-cell",
              tool === "text" && "cursor-text"
            )}
            style={{
              cursor: (spacePressed || tool === "hand") ? (isPanning ? "grabbing" : "grab") : undefined,
            }}
          />
          {objects.length === 0 && !isDrawing && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center">
                <div className="inline-flex w-12 h-12 rounded-lg bg-secondary items-center justify-center mb-2 text-muted-foreground">
                  <Pen className="h-5 w-5" />
                </div>
                <p className="text-sm text-muted-foreground">تخته خالی است — شروع به کشیدن کن.</p>
                <p className="text-[11px] text-muted-foreground mt-1">با فشردن کلید Space می‌توانی تخته را جابجا کنی.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Save dialog */}
      <Dialog open={titleDialog} onOpenChange={setTitleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>ذخیره تخته</DialogTitle>
          </DialogHeader>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="عنوان تخته"
            className="w-full px-3 py-2 rounded-md border bg-transparent text-sm outline-none focus:border-foreground/30"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setTitleDialog(false)}>انصراف</Button>
            <Button onClick={confirmSave}>ذخیره</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Analyze dialog */}
      <Dialog open={showAnalyze} onOpenChange={setShowAnalyze}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto scroll-rouyesh">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              تحلیل هوش مصنوعی تخته
            </DialogTitle>
          </DialogHeader>
          {analyzing ? (
            <div className="space-y-2 py-8">
              <div className="flex items-center justify-center gap-1 mb-3">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </div>
              <p className="text-center text-sm text-muted-foreground">در حال تحلیل…</p>
            </div>
          ) : (
            <div className="ai-message text-sm">
              <ReactMarkdown>{analysisResult ?? "نتیجه‌ای دریافت نشد."}</ReactMarkdown>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
