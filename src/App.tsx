import { useCallback, useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { onAiStream } from "./api";
import type {
  AiSettingsView,
  ContextSettings,
  DiffResult,
  FolderPairEntry,
  HunkAnalysisState,
  StreamChunkEvent,
  ViewMode,
} from "./types";
import { DiffView } from "./views/DiffView";
import { ProviderSettings } from "./settings/ProviderSettings";
import { FolderComparePanel } from "./components/FolderComparePanel";
import { FilePathBar } from "./components/FilePathBar";
import { FileDropOverlay } from "./components/FileDropOverlay";
import { useFileDrop } from "./hooks/useFileDrop";

type Tab = "diff" | "settings" | "folder";

export default function App() {
  const [tab, setTab] = useState<Tab>("diff");
  const [diff, setDiff] = useState<DiffResult | null>(null);
  const [leftPath, setLeftPath] = useState("");
  const [rightPath, setRightPath] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [selectedHunkId, setSelectedHunkId] = useState<string | null>(null);
  const [analyses, setAnalyses] = useState<Record<string, HunkAnalysisState>>({});
  const [, setAiSettings] = useState<AiSettingsView | null>(null);
  const [, setContextSettings] = useState<ContextSettings>({
    context_lines: 20,
  });
  const [folderPairs, setFolderPairs] = useState<FolderPairEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    onAiStream((event: StreamChunkEvent) => {
      setAnalyses((prev) => {
        const cur = prev[event.hunk_id] ?? { streaming: true, content: "" };
        if (event.error) {
          return {
            ...prev,
            [event.hunk_id]: { ...cur, streaming: false, error: event.error },
          };
        }
        if (event.done) {
          return { ...prev, [event.hunk_id]: { ...cur, streaming: false } };
        }
        return {
          ...prev,
          [event.hunk_id]: {
            ...cur,
            streaming: true,
            content: cur.content + event.chunk,
          },
        };
      });
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  const pickFile = async (side: "left" | "right") => {
    const selected = await open({
      multiple: false,
      title: side === "left" ? "选择左侧文件" : "选择右侧文件",
    });
    if (!selected || typeof selected !== "string") return;
    if (side === "left") setLeftPath(selected);
    else setRightPath(selected);
  };

  const runDiffWithPaths = useCallback(async (left: string, right: string) => {
    if (!left || !right) {
      setError("请先选择左右两个文件");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { computeDiff } = await import("./api");
      const result = await computeDiff(left, right);
      setDiff(result);
      setAnalyses({});
      setSelectedHunkId(null);
      setTab("diff");
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const runDiff = useCallback(() => {
    return runDiffWithPaths(leftPath, rightPath);
  }, [leftPath, rightPath, runDiffWithPaths]);

  const handleFileDrop = useCallback(
    (result: { leftPath: string; rightPath: string }) => {
      setError(null);
      setTab("diff");
      if (result.leftPath) setLeftPath(result.leftPath);
      if (result.rightPath) setRightPath(result.rightPath);
      if (result.leftPath && result.rightPath) {
        void runDiffWithPaths(result.leftPath, result.rightPath);
      }
    },
    [runDiffWithPaths],
  );

  const dropState = useFileDrop({
    leftPath,
    rightPath,
    onDrop: handleFileDrop,
    onError: setError,
  });

  const handleAnalyze = async (hunkId: string) => {
    setSelectedHunkId(hunkId);
    setAnalyses((prev) => ({
      ...prev,
      [hunkId]: { streaming: true, content: prev[hunkId]?.content ?? "" },
    }));
    try {
      const { analyzeHunk, parseAnalysisJson } = await import("./api");
      const full = await analyzeHunk(hunkId);
      const parsed = parseAnalysisJson(full);
      setAnalyses((prev) => ({
        ...prev,
        [hunkId]: { streaming: false, content: full, parsed },
      }));
    } catch (e) {
      setAnalyses((prev) => ({
        ...prev,
        [hunkId]: { streaming: false, content: "", error: String(e) },
      }));
    }
  };

  const handleChat = async (hunkId: string, message: string) => {
    setAnalyses((prev) => ({
      ...prev,
      [hunkId]: {
        ...(prev[hunkId] ?? { content: "" }),
        streaming: true,
        content: (prev[hunkId]?.content ?? "") + "\n\n---\n\n",
      },
    }));
    try {
      const { chatHunk } = await import("./api");
      const full = await chatHunk(hunkId, message);
      setAnalyses((prev) => ({
        ...prev,
        [hunkId]: {
          streaming: false,
          content: (prev[hunkId]?.content ?? "") + full,
        },
      }));
    } catch (e) {
      setAnalyses((prev) => ({
        ...prev,
        [hunkId]: {
          ...(prev[hunkId] ?? { content: "" }),
          streaming: false,
          error: String(e),
        },
      }));
    }
  };

  return (
    <div className="relative flex h-screen flex-col bg-[var(--surface-0)]">
      <FileDropOverlay
        visible={dropState.active}
        hoverSide={dropState.hoverSide}
      />
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-1)] px-3">
        <div className="flex items-center gap-2 pr-2">
          <span className="text-base font-semibold tracking-tight text-[var(--text)]">
            showDiff
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" className="btn-secondary" onClick={() => pickFile("left")}>
            左文件
          </button>
          <button type="button" className="btn-secondary" onClick={() => pickFile("right")}>
            右文件
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={runDiff}
            disabled={loading}
          >
            {loading ? "对比中…" : "开始对比"}
          </button>
        </div>

        <div className="mx-1 h-6 w-px bg-[var(--border-subtle)]" />

        <div
          className="flex rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] p-0.5"
          role="tablist"
          aria-label="视图模式"
        >
          {(
            [
              ["split", "分屏"],
              ["unified", "内联"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={viewMode === mode}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === mode
                  ? "bg-[var(--surface-3)] text-[var(--text)]"
                  : "text-[var(--text-subtle)] hover:text-[var(--text-muted)]"
              }`}
              onClick={() => setViewMode(mode)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1" />

        <nav className="flex items-center gap-1">
          {(
            [
              ["diff", "对比"],
              ["folder", "目录"],
              ["settings", "设置"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`btn-ghost text-xs ${tab === id ? "bg-[var(--surface-3)] text-[var(--text)]" : ""}`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {tab === "diff" && (leftPath || rightPath || diff) && (
        <FilePathBar
          leftPath={leftPath}
          rightPath={rightPath}
          stats={
            diff
              ? {
                  total_changes: diff.stats.total_changes,
                  left_line_count: diff.left_line_count,
                  right_line_count: diff.right_line_count,
                }
              : undefined
          }
        />
      )}

      {error && (
        <div
          className="flex items-center justify-between gap-2 border-b border-[var(--danger)]/30 bg-[var(--danger)]/10 px-4 py-2 text-sm text-[#fca5a5]"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            className="btn-ghost h-7 text-xs"
            onClick={() => setError(null)}
          >
            关闭
          </button>
        </div>
      )}

      <main className="flex min-h-0 flex-1 overflow-hidden">
        {tab === "settings" && (
          <ProviderSettings
            onSaved={(ai, ctx) => {
              setAiSettings(ai);
              setContextSettings(ctx);
              setTab("diff");
            }}
          />
        )}
        {tab === "folder" && (
          <FolderComparePanel
            pairs={folderPairs}
            onPairsChange={setFolderPairs}
            onSelectPair={async (pair) => {
              if (pair.left_path) setLeftPath(pair.left_path);
              if (pair.right_path) setRightPath(pair.right_path);
              setLoading(true);
              setError(null);
              try {
                const { computeFolderDiff } = await import("./api");
                const result = await computeFolderDiff(pair.relative_path);
                setDiff(result);
                setAnalyses({});
                setTab("diff");
              } catch (e) {
                setError(String(e));
              } finally {
                setLoading(false);
              }
            }}
          />
        )}
        {tab === "diff" && (
          <DiffView
            diff={diff}
            viewMode={viewMode}
            loading={loading}
            selectedHunkId={selectedHunkId}
            analyses={analyses}
            onSelectHunk={setSelectedHunkId}
            onAnalyze={handleAnalyze}
            onChat={handleChat}
          />
        )}
      </main>
    </div>
  );
}
