function basename(path: string): string {
  const parts = path.replace(/\\/g, "/").split("/");
  return parts[parts.length - 1] || path;
}

interface FileChipProps {
  label: string;
  path: string;
  tone: "left" | "right";
}

function FileChip({ label, path, tone }: FileChipProps) {
  const color =
    tone === "left" ? "text-diff-delFg" : "text-diff-addFg";
  return (
    <div className="min-w-0 flex-1" title={path || undefined}>
      <span className="text-[10px] uppercase tracking-wide text-[var(--text-subtle)]">
        {label}
      </span>
      <p className={`truncate font-mono text-xs ${color}`}>
        {path ? basename(path) : "未选择"}
      </p>
    </div>
  );
}

interface Props {
  leftPath: string;
  rightPath: string;
  stats?: { total_changes: number; left_line_count: number; right_line_count: number };
}

export function FilePathBar({ leftPath, rightPath, stats }: Props) {
  return (
    <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-1)] px-4 py-2">
      <FileChip label="左侧" path={leftPath} tone="left" />
      <span className="shrink-0 text-[var(--text-subtle)]" aria-hidden>
        ↔
      </span>
      <FileChip label="右侧" path={rightPath} tone="right" />
      {stats && (
        <div className="ml-auto flex shrink-0 items-center gap-3 text-xs text-[var(--text-subtle)]">
          <span>{stats.left_line_count} 行</span>
          <span>·</span>
          <span>{stats.right_line_count} 行</span>
          <span>·</span>
          <span className="text-[var(--text-muted)]">
            {stats.total_changes} 处差异
          </span>
        </div>
      )}
    </div>
  );
}
