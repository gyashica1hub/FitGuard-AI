import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type BadgeVariant = "sunset" | "emerald" | "amber" | "rose" | "neutral";

const STYLES: Record<BadgeVariant, string> = {
  sunset: "border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] text-[var(--accent-primary)]",
  emerald: "border-semantic-emerald/30 bg-semantic-emerald/10 text-semantic-emerald",
  amber: "border-semantic-amber/30 bg-semantic-amber/10 text-semantic-amber",
  rose: "border-semantic-rose/30 bg-semantic-rose/10 text-semantic-rose",
  neutral: "border-[var(--border-glass)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]",
};

export function Badge({
  children,
  variant = "neutral",
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
        STYLES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
