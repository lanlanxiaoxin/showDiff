import type { HunkAnalysisState } from "../types";
import { parseAnalysisJson } from "../api";

interface Props {
  state: HunkAnalysisState;
  onExpand: () => void;
}

export function HunkBubble({ state, onExpand }: Props) {
  if (state.error) {
    return (
      <div
        className="max-w-xs rounded-lg border border-[#f85149] bg-[#3d1a1a] px-3 py-2 text-xs text-[#ffa198]"
        title={state.error}
      >
        分析失败
      </div>
    );
  }

  const parsed = state.parsed ?? parseAnalysisJson(state.content);
  const summary =
    parsed?.summary ?? state.content.slice(0, 120) + (state.streaming ? "…" : "");

  return (
    <button
      type="button"
      onClick={onExpand}
      className="max-w-xs rounded-lg border border-[#388bfd] bg-[#1f2d3d] px-3 py-2 text-left text-xs shadow-lg hover:border-[#58a6ff]"
    >
      <div className="mb-1 flex items-center gap-1">
        <span className="text-[#58a6ff]">AI</span>
        {parsed?.change_type && (
          <span className="rounded bg-[#30363d] px-1 text-[#f0c674]">
            {parsed.change_type}
          </span>
        )}
        {state.streaming && (
          <span className="animate-pulse text-[#8b949e]">流式输出中</span>
        )}
      </div>
      <p className="line-clamp-3 text-[#e6edf3]">{summary}</p>
      <p className="mt-1 text-[#8b949e]">点击展开追问 →</p>
      <p className="mt-1 text-[10px] text-[#6e7681]">AI 建议，需人工确认</p>
    </button>
  );
}
