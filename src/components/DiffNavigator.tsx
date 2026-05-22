interface Props {
  current: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  disabled?: boolean;
}

export function DiffNavigator({ current, total, onPrev, onNext, disabled }: Props) {
  const label = total === 0 ? "无差异" : `${current + 1} / ${total}`;

  return (
    <div
      className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--surface-2)] p-0.5"
      role="group"
      aria-label="差异导航"
    >
      <button
        type="button"
        className="btn-ghost h-7 w-7 p-0"
        onClick={onPrev}
        disabled={disabled || total === 0}
        aria-label="上一处差异"
        title="上一处差异 (F8 / Alt+↑)"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <path d="M8 3L3 8h3v5h4V8h3L8 3z" />
        </svg>
      </button>
      <span className="min-w-[4.5rem] text-center text-xs tabular-nums text-[var(--text-muted)]">
        {label}
      </span>
      <button
        type="button"
        className="btn-ghost h-7 w-7 p-0"
        onClick={onNext}
        disabled={disabled || total === 0}
        aria-label="下一处差异"
        title="下一处差异 (F7 / Alt+↓)"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
          <path d="M8 13l5-5H10V3H6v5H3l5 5z" />
        </svg>
      </button>
    </div>
  );
}
