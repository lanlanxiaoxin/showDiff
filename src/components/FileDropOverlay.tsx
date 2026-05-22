import type { DropSide } from "../hooks/useFileDrop";

interface Props {
  visible: boolean;
  hoverSide: DropSide | null;
}

function DropZone({
  side,
  active,
  label,
}: {
  side: DropSide;
  active: boolean;
  label: string;
}) {
  const isLeft = side === "left";
  return (
    <div
      className={`flex flex-1 flex-col items-center justify-center gap-2 border-2 border-dashed transition-colors ${
        active
          ? isLeft
            ? "border-diff-delFg bg-diff-del/20"
            : "border-diff-addFg bg-diff-add/20"
          : "border-[var(--border)] bg-[var(--surface-1)]/80"
      }`}
    >
      <span
        className={`text-3xl ${active ? (isLeft ? "text-diff-delFg" : "text-diff-addFg") : "text-[var(--text-subtle)]"}`}
        aria-hidden
      >
        {isLeft ? "←" : "→"}
      </span>
      <p className="text-sm font-medium text-[var(--text)]">{label}</p>
      <p className="text-xs text-[var(--text-subtle)]">松开以放入</p>
    </div>
  );
}

export function FileDropOverlay({ visible, hoverSide }: Props) {
  if (!visible) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-50 flex bg-[var(--surface-0)]/85 backdrop-blur-sm"
      role="presentation"
      aria-hidden
    >
      <DropZone
        side="left"
        active={hoverSide === "left"}
        label="左侧文件"
      />
      <div className="w-px shrink-0 bg-[var(--border)]" />
      <DropZone
        side="right"
        active={hoverSide === "right"}
        label="右侧文件"
      />
      <div className="absolute bottom-6 left-0 right-0 text-center text-xs text-[var(--text-muted)]">
        可同时拖入两个文件 · 按左右半区分别放入单侧
      </div>
    </div>
  );
}
