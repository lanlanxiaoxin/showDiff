import { useEffect, useRef } from "react";
import type { DiffHunk, HunkAnalysisState } from "../types";

const KIND_LABEL: Record<string, string> = {
  modify: "修改",
  insert: "新增",
  delete: "删除",
};

const KIND_CLASS: Record<string, string> = {
  modify: "bg-diff-mod text-diff-modFg",
  insert: "bg-diff-add text-diff-addFg",
  delete: "bg-diff-del text-diff-delFg",
};

interface Props {
  hunks: DiffHunk[];
  activeIndex: number;
  selectedHunkId: string | null;
  analyses: Record<string, HunkAnalysisState>;
  onSelect: (hunkId: string, index: number) => void;
  onAnalyze: (hunkId: string) => void;
}

export function ChangeList({
  hunks,
  activeIndex,
  selectedHunkId,
  analyses,
  onSelect,
  onAnalyze,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const activeId = hunks[activeIndex]?.id;

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-hunk-id="${activeId}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeId]);

  if (hunks.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center text-sm text-[var(--text-subtle)]">
        两个文件内容相同
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--border-subtle)] px-3 py-2">
        <h2 className="text-xs font-medium text-[var(--text-muted)]">
          差异列表
        </h2>
        <p className="mt-0.5 text-[10px] text-[var(--text-subtle)]">
          点击条目或使用 ↑↓ 快速定位
        </p>
      </div>
      <div ref={listRef} className="flex-1 overflow-y-auto">
        {hunks.map((hunk, index) => {
          const isActive = index === activeIndex;
          const isSelected = hunk.id === selectedHunkId;
          const analysis = analyses[hunk.id];

          return (
            <div
              key={hunk.id}
              data-hunk-id={hunk.id}
              className={`border-b border-[var(--border-subtle)] px-3 py-2 transition-colors ${
                isActive
                  ? "bg-[var(--accent)]/10 ring-1 ring-inset ring-[var(--accent)]/30"
                  : "hover:bg-[var(--surface-2)]"
              } ${isSelected ? "bg-[var(--surface-2)]" : ""}`}
            >
              <button
                type="button"
                className="w-full text-left"
                onClick={() => onSelect(hunk.id, index)}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${KIND_CLASS[hunk.kind] ?? ""}`}
                  >
                    {KIND_LABEL[hunk.kind] ?? hunk.kind}
                  </span>
                  <span className="font-mono text-[10px] text-[var(--text-subtle)]">
                    L{hunk.left_start}-{hunk.left_end} · R{hunk.right_start}-
                    {hunk.right_end}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 font-mono text-xs text-[var(--text-muted)]">
                  {hunk.preview || "(空)"}
                </p>
              </button>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  className="btn-primary h-7 px-2 text-xs"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(hunk.id, index);
                    onAnalyze(hunk.id);
                  }}
                  disabled={analysis?.streaming}
                >
                  {analysis?.streaming
                    ? "分析中…"
                    : analysis?.content
                      ? "重新分析"
                      : "AI 分析"}
                </button>
                {analysis?.error && (
                  <span className="text-[10px] text-diff-delFg">失败</span>
                )}
                {analysis?.parsed?.summary && !analysis.streaming && (
                  <span className="line-clamp-1 flex-1 text-[10px] text-[var(--text-subtle)]">
                    {analysis.parsed.summary}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
