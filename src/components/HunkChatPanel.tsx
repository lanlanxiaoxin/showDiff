import { useState } from "react";
import type { HunkAnalysisState } from "../types";
import { previewHunkContext } from "../api";

interface Props {
  hunkId: string;
  state: HunkAnalysisState;
  onClose: () => void;
  onChat: (hunkId: string, message: string) => void;
}

export function HunkChatPanel({ hunkId, state, onClose, onChat }: Props) {
  const [input, setInput] = useState("");
  const [showPrompt, setShowPrompt] = useState(false);
  const [promptPreview, setPromptPreview] = useState<string | null>(null);

  const loadPromptPreview = async () => {
    try {
      const ctx = await previewHunkContext(hunkId);
      setPromptPreview(
        `=== System ===\n${ctx.system_prompt}\n\n=== User ===\n${ctx.user_prompt}`,
      );
      setShowPrompt(true);
    } catch (e) {
      setPromptPreview(`Error: ${e}`);
      setShowPrompt(true);
    }
  };

  const submit = () => {
    if (!input.trim() || state.streaming) return;
    onChat(hunkId, input.trim());
    setInput("");
  };

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--surface-1)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2.5">
        <div>
          <h2 className="text-sm font-medium">语义分析</h2>
          <p className="text-[10px] text-[var(--text-subtle)]">仅限当前差异块</p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            className="btn-ghost h-7 px-2 text-xs"
            onClick={loadPromptPreview}
          >
            Prompt
          </button>
          <button
            type="button"
            className="btn-ghost h-7 px-2 text-xs"
            onClick={onClose}
          >
            关闭
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 text-sm">
        {state.parsed && (
          <div className="mb-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <p className="font-medium text-[var(--accent-hover)]">
              {state.parsed.summary}
            </p>
            {state.parsed.risks?.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-diff-delFg">
                {state.parsed.risks.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
        <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[var(--text-muted)]">
          {state.content}
        </pre>
        {state.error && (
          <p className="mt-2 text-xs text-diff-delFg">{state.error}</p>
        )}
        <p className="mt-3 text-[10px] text-[var(--text-subtle)]">
          AI 建议仅供参考，请人工确认
        </p>
      </div>

      {showPrompt && promptPreview && (
        <div className="max-h-36 overflow-y-auto border-t border-[var(--border-subtle)] bg-[var(--surface-0)] p-2">
          <pre className="text-[10px] text-[var(--text-subtle)]">{promptPreview}</pre>
          <button
            type="button"
            className="btn-ghost mt-1 h-6 text-xs"
            onClick={() => setShowPrompt(false)}
          >
            隐藏
          </button>
        </div>
      )}

      <div className="border-t border-[var(--border-subtle)] p-3">
        <textarea
          className="w-full resize-none rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] p-2 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
          rows={2}
          placeholder="追问此差异…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          disabled={state.streaming}
        />
        <button
          type="button"
          className="btn-primary mt-2 w-full"
          onClick={submit}
          disabled={state.streaming || !input.trim()}
        >
          {state.streaming ? "等待回复…" : "发送"}
        </button>
      </div>
    </aside>
  );
}
