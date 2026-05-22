import type { ButtonHTMLAttributes, ReactNode } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  active?: boolean;
}

export function IconButton({
  label,
  children,
  active,
  className = "",
  ...props
}: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`btn-ghost h-8 w-8 p-0 ${active ? "bg-[var(--accent)]/20 text-[var(--accent-hover)]" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
