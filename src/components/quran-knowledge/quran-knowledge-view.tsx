"use client";

import * as React from "react";
import {
  Network, Search, Sparkles, X, Plus, Hash, BookOpen,
  ChevronLeft, Loader2, ArrowLeft, Brain, Lightbulb,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toFa } from "@/lib/quran-data";
import { useHashRoute } from "@/hooks/use-hash-route";
import { KnowledgeGraph, type GraphNode, type GraphEdge } from "./knowledge-graph";

// ── Types ────────────────────────────────────────────────────

type SearchResult = {
  surahId: number;
  surahName: string;
  surahArabicName: string;
  ayahNumber: number;
  text: string;
  translationFa: string;
  relationType?: string;
  root?: string;
  concept?: string;
  topic?: string;
};

type Concept = {
  id: string;
  arabicLabel: string;
  persianLabel: string;
  description?: string;
  color?: string;
};

type Topic = {
  id: string;
  arabicLabel: string;
  persianLabel: string;
  description?: string;
};

type RootInfo = {
  id: string;
  root: string;
  arabicLabel: string;
  persianMeaning?: string;
  occurrenceCount: number;
};

type SearchResponse = {
  query: string;
  normalizedQuery: string;
  detectedRoot: string | null;
  exactMatches: SearchResult[];
  rootMatches: SearchResult[];
  semanticMatches: SearchResult[];
  thematicMatches: SearchResult[];
  concepts: Concept[];
  topics: Topic[];
  roots: RootInfo[];
};

type SelectedItem =
  | { type: "ayah"; surahId: number; ayah: number; text: string; translation: string }
  | { type: "word"; text: string }
  | { type: "root"; root: string; meaning?: string }
  | { type: "concept"; id: string; label: string }
  | { type: "topic"; id: string; label: string };

// ── Main Component ───────────────────────────────────────────

export function QuranKnowledgeView() {
  const { params, navigate } = useHashRoute();
  const initialQuery = params.get("q") || params.get("word") || "";
  const initialSurah = params.get("surahId");
  const initialAyah = params.get("ayah");

  const [query, setQuery] = React.useState(initialQuery);
  const [searching, setSearching] = React.useState(false);
  const [results, setResults] = React.useState<SearchResponse | null>(null);

  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [selectedItems, setSelectedItems] = React.useState<SelectedItem[]>([]);

  const [graphData, setGraphData] = React.useState<{ nodes: GraphNode[]; edges: GraphEdge[] }>({
    nodes: [],
    edges: [],
  });
  const [graphLoading, setGraphLoading] = React.useState(false);

  const [activeTab, setActiveTab] = React.useState<"graph" | "results" | "related">("graph");

  // ── Initial search from URL params ──────────────────────
  React.useEffect(() => {
    if (initialSurah && initialAyah) {
      // Load graph for this ayah
      loadGraph(`surahId=${initialSurah}&ayah=${initialAyah}`);
    }
    if (initialQuery) {
      doSearch(initialQuery);
    }
  }, []);

  const doSearch = async (q: string) => {
    setSearching(true);
    try {
      const res = await fetch(`/api/quran-knowledge/search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data);
        // Auto-load graph for first root or concept
        if (data.roots?.length > 0) {
          loadGraph(`root=${encodeURIComponent(data.roots[0].root)}`);
        } else if (data.concepts?.length > 0) {
          loadGraph(`conceptId=${data.concepts[0].id}`);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSearching(false);
    }
  };

  const loadGraph = async (queryString: string) => {
    setGraphLoading(true);
    try {
      const res = await fetch(`/api/quran-knowledge/graph?${queryString}`);
      if (res.ok) {
        const data = await res.json();
        setGraphData({ nodes: data.nodes, edges: data.edges });
        setActiveTab("graph");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setGraphLoading(false);
    }
  };

  const toggleSelect = (item: SelectedItem) => {
    const id = `${item.type}:${JSON.stringify(item).slice(0, 50)}`;
    setSelectedItems((prev) => {
      const exists = prev.some((p) => `${p.type}:${JSON.stringify(p).slice(0, 50)}` === id);
      if (exists) {
        return prev.filter((p) => `${p.type}:${JSON.stringify(p).slice(0, 50)}` !== id);
      }
      return [...prev, item];
    });
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleGraphNodeClick = (node: GraphNode) => {
    if (node.type === "ayah") {
      loadGraph(`surahId=${node.data?.surahId}&ayah=${node.data?.ayahNumber}`);
      toggleSelect({
        type: "ayah",
        surahId: node.data?.surahId,
        ayah: node.data?.ayahNumber,
        text: node.data?.text,
        translation: node.data?.translation,
      });
    } else if (node.type === "root") {
      loadGraph(`root=${encodeURIComponent(node.data?.root)}`);
      toggleSelect({ type: "root", root: node.data?.root, meaning: node.data?.meaning });
    } else if (node.type === "concept") {
      loadGraph(`conceptId=${node.id}`);
      toggleSelect({ type: "concept", id: node.id, label: node.labelFa ?? node.label });
    } else if (node.type === "topic") {
      loadGraph(`topicId=${node.id}`);
      toggleSelect({ type: "topic", id: node.id, label: node.labelFa ?? node.label });
    } else if (node.type === "word") {
      toggleSelect({ type: "word", text: node.label });
    }
  };

  const startAIChat = () => {
    // Store context in sessionStorage for the chat to pick up
    sessionStorage.setItem("quran-knowledge-context", JSON.stringify(selectedItems));
    navigate("ai", undefined, "context=quran-knowledge");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3rem-2.5rem)]">
      {/* ── Header + Search ── */}
      <div className="border-b bg-card/40 p-3 space-y-2">
        <div className="flex items-center gap-2">
          <Network className="size-5 text-amber-600" />
          <h1 className="text-lg font-bold">دانش قرآن</h1>
          <Badge variant="secondary" className="text-[10px]">پایگاه دانش</Badge>
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); doSearch(query); }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در قرآن (عربی یا فارسی)… مثلاً: صبر، رحمة، الصابرین"
              className="pr-8"
            />
          </div>
          <Button type="submit" disabled={searching}>
            {searching ? <Loader2 className="size-4 animate-spin" /> : "جستجو"}
          </Button>
        </form>
      </div>

      {/* ── Selected Context Bar ── */}
      {selectedItems.length > 0 && (
        <div className="border-b bg-amber-500/5 p-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] text-muted-foreground shrink-0">زمینه انتخاب‌شده:</span>
            {selectedItems.map((item, i) => (
              <Badge key={i} variant="secondary" className="text-[10px] gap-1">
                {item.type === "ayah" && `${item.surahId}:${item.ayah}`}
                {item.type === "word" && item.text}
                {item.type === "root" && `ریشه ${item.root}`}
                {item.type === "concept" && item.label}
                {item.type === "topic" && item.label}
                <button onClick={() => toggleSelect(item)} className="opacity-60 hover:opacity-100">
                  <X className="size-2.5" />
                </button>
              </Badge>
            ))}
            <Button size="sm" variant="default" className="h-6 text-[10px] gap-1 mr-auto" onClick={startAIChat}>
              <Sparkles className="size-3" />
              گفتگو با هوش مصنوعی
            </Button>
          </div>
        </div>
      )}

      {/* ── Main Content ── */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 overflow-hidden">
        {/* ── Left: Filters + Results ── */}
        <div className="border-l overflow-y-auto scroll-rouyesh p-3 space-y-3 order-2 lg:order-1">
          {results && (
            <>
              {results.exactMatches.length > 0 && (
                <ResultSection title="تطابق دقیق" items={results.exactMatches} onSelect={toggleSelect} selected={selected} onExplore={(r) => loadGraph(`surahId=${r.surahId}&ayah=${r.ayahNumber}`)} />
              )}
              {results.rootMatches.length > 0 && (
                <ResultSection title={`تطابق ریشه${results.detectedRoot ? ` (${results.detectedRoot})` : ""}`} items={results.rootMatches} onSelect={toggleSelect} selected={selected} onExplore={(r) => loadGraph(`surahId=${r.surahId}&ayah=${r.ayahNumber}`)} />
              )}
              {results.semanticMatches.length > 0 && (
                <ResultSection title="تطابق معنایی (مفاهیم)" items={results.semanticMatches} onSelect={toggleSelect} selected={selected} onExplore={(r) => loadGraph(`surahId=${r.surahId}&ayah=${r.ayahNumber}`)} />
              )}
              {results.thematicMatches.length > 0 && (
                <ResultSection title="تطابق موضوعی" items={results.thematicMatches} onSelect={toggleSelect} selected={selected} onExplore={(r) => loadGraph(`surahId=${r.surahId}&ayah=${r.ayahNumber}`)} />
              )}
              {results.concepts.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground mb-1.5">مفاهیم</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {results.concepts.map((c) => (
                      <button key={c.id} onClick={() => loadGraph(`conceptId=${c.id}`)} className="text-xs px-2 py-1 rounded-md border hover:bg-secondary transition-colors">
                        {c.persianLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {results.topics.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground mb-1.5">موضوعات</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {results.topics.map((t) => (
                      <button key={t.id} onClick={() => loadGraph(`topicId=${t.id}`)} className="text-xs px-2 py-1 rounded-md border hover:bg-secondary transition-colors">
                        {t.persianLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {results.roots.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground mb-1.5">ریشه‌ها</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {results.roots.map((r) => (
                      <button key={r.id} onClick={() => loadGraph(`root=${encodeURIComponent(r.root)}`)} className="text-xs px-2 py-1 rounded-md border hover:bg-secondary transition-colors flex items-center gap-1">
                        <span className="ayah-text text-sm">{r.arabicLabel}</span>
                        <span className="text-muted-foreground">{r.persianMeaning}</span>
                        <Badge variant="outline" className="text-[9px]">{toFa(r.occurrenceCount)}</Badge>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {!results && !searching && (
            <div className="text-center py-8">
              <Network className="size-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">جستجو کنید یا یک گره از گراف انتخاب کنید</p>
            </div>
          )}
        </div>

        {/* ── Center: Knowledge Graph ── */}
        <div className="lg:col-span-2 p-3 flex flex-col order-1 lg:order-2">
          {graphLoading ? (
            <Skeleton className="flex-1 rounded-lg" />
          ) : (
            <KnowledgeGraph
              data={graphData}
              selectedNodeIds={selected}
              onSelectNode={handleGraphNodeClick}
              className="flex-1 min-h-[300px]"
            />
          )}
          {graphData.nodes.length > 0 && (
            <p className="text-[10px] text-muted-foreground text-center mt-2">
              {toFa(graphData.nodes.length)} گره • {toFa(graphData.edges.length)} رابطه • کلیک برای انتخاب، دابل‌کلیک برای گسترش
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Result Section ───────────────────────────────────────────

function ResultSection({
  title, items, onSelect, selected, onExplore,
}: {
  title: string;
  items: SearchResult[];
  onSelect: (item: SelectedItem) => void;
  selected: Set<string>;
  onExplore: (r: SearchResult) => void;
}) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-muted-foreground mb-1.5 flex items-center gap-1.5">
        {title}
        <Badge variant="outline" className="text-[9px]">{toFa(items.length)}</Badge>
      </h3>
      <div className="space-y-1.5">
        {items.map((r, i) => {
          const id = `ayah:${r.surahId}:${r.ayahNumber}`;
          const isSelected = selected.has(id);
          return (
            <Card
              key={`${r.surahId}-${r.ayahNumber}-${i}`}
              className={cn(
                "p-2.5 cursor-pointer transition-all",
                isSelected ? "ring-1 ring-amber-500/30 bg-amber-500/5" : "hover:bg-secondary/40"
              )}
              onClick={() => {
                onSelect({ type: "ayah", surahId: r.surahId, ayah: r.ayahNumber, text: r.text, translation: r.translationFa });
                onExplore(r);
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground">
                  {r.surahName} • آیهٔ {toFa(r.ayahNumber)}
                </span>
                {r.relationType && (
                  <Badge variant="secondary" className="text-[8px] px-1 py-0">
                    {r.root ? `ریشه ${r.root}` : r.concept ?? r.topic ?? ""}
                  </Badge>
                )}
              </div>
              <div dir="rtl" className="ayah-text text-sm text-right leading-loose line-clamp-1">
                {r.text}
              </div>
              <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">{r.translationFa}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
