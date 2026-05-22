import { useState } from "react";
import { DiffEditor, loader } from "@monaco-editor/react";
import type { DiffResult, HunkAnalysisState, ViewMode } from "../types";
import { useDiffNavigation } from "../hooks/useDiffNavigation";
import { DiffNavigator } from "../components/DiffNavigator";
import { ChangeList } from "../components/ChangeList";
import { HunkChatPanel } from "../components/HunkChatPanel";

loader.init().then((monaco) => {
  monaco.editor.defineTheme("showdiff", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#111113",
      "editorGutter.background": "#111113",
      "diffEditor.insertedTextBackground": "#22c55e18",
      "diffEditor.removedTextBackground": "#ef444418",
      "diffEditor.modifiedTextBackground": "#eab30814",
    },
  });
});

interface Props {
  diff: DiffResult | null;
  viewMode: ViewMode;
  loading?: boolean;
  selectedHunkId: string | null;
  analyses: Record<string, HunkAnalysisState>;
  onSelectHunk: (id: string | null) => void;
  onAnalyze: (hunkId: string) => void;
  onChat: (hunkId: string, message: string) => void;
}

const editorOptions = {
  readOnly: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  fontSize: 13,
  fontFamily: "Cascadia Code, Consolas, monospace",
  renderSideBySide: true,
  ignoreTrimWhitespace: false,
  renderOverviewRuler: true,
  smoothScrolling: true,
  automaticLayout: true,
};

export function DiffView({
  diff,
  viewMode,
  loading,
  selectedHunkId,
  analyses,
  onSelectHunk,
  onAnalyze,
  onChat,
}: Props) {
  const [listOpen, setListOpen] = useState(true);
  const nav = useDiffNavigation(diff);

  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[var(--surface-0)]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--accent)]" />
        <p className="text-sm text-[var(--text-muted)]">正在对比文件…</p>
      </div>
    );
  }

  if (!diff) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[var(--surface-0)] p-8">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-[var(--surface-2)] text-2xl">
            ⇄
          </div>
          <h2 className="text-lg font-semibold text-[var(--text)]">
            开始对比两个文件
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
            拖拽文件到窗口（左半区 / 右半区），或点击顶部按钮选择文件后开始对比。
          </p>
          <p className="mt-1 text-xs text-[var(--text-subtle)]">
            可同时拖入两个文件；放入两侧后将自动开始对比。
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2 text-[var(--text-subtle)]">
            <span className="kbd">F7</span>
            <span className="text-xs">下一处差异</span>
            <span className="kbd">F8</span>
            <span className="text-xs">上一处差异</span>
          </div>
        </div>
      </div>
    );
  }

  const showChat = selectedHunkId && analyses[selectedHunkId];

  return (
    <div className="flex flex-1 overflow-hidden bg-[var(--surface-0)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-1.5">
          <DiffNavigator
            current={nav.activeIndex}
            total={nav.changes.length}
            onPrev={nav.goToPrev}
            onNext={nav.goToNext}
          />
          <button
            type="button"
            className={`btn-ghost text-xs ${listOpen ? "text-[var(--accent-hover)]" : ""}`}
            onClick={() => setListOpen((v) => !v)}
          >
            {listOpen ? "隐藏列表" : "差异列表"}
          </button>
        </div>

        <div className="relative min-h-0 flex-1">
          <DiffEditor
            height="100%"
            language={diff.language}
            original={diff.left_content}
            modified={diff.right_content}
            theme="showdiff"
            options={{
              ...editorOptions,
              renderSideBySide: viewMode === "split",
            }}
            loading={
              <div className="flex h-full items-center justify-center text-sm text-[var(--text-muted)]">
                加载编辑器…
              </div>
            }
            onMount={(editor) => {
              nav.setEditors({
                original: editor.getOriginalEditor(),
                modified: editor.getModifiedEditor(),
              });
            }}
          />
        </div>
      </div>

      {listOpen && (
        <aside className="panel w-72 shrink-0 border-l border-[var(--border-subtle)]">
          <ChangeList
            hunks={nav.changes}
            activeIndex={nav.activeIndex}
            selectedHunkId={selectedHunkId}
            analyses={analyses}
            onSelect={(id, index) => {
              nav.goToIndex(index);
              onSelectHunk(id);
            }}
            onAnalyze={onAnalyze}
          />
        </aside>
      )}

      {showChat && (
        <HunkChatPanel
          hunkId={selectedHunkId}
          state={analyses[selectedHunkId]}
          onClose={() => onSelectHunk(null)}
          onChat={onChat}
        />
      )}
    </div>
  );
}
