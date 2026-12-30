"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
}

/**
 * Zero-blue, theme-aware dropdown menu replacing native HTML <select> controls
 * so Windows/Chrome OS blue highlight never leaks into FitGuard AI.
 */
export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Select…",
  ariaLabel,
  disabled = false,
  className,
  triggerClassName,
  menuClassName,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-left text-xs text-[var(--text-primary)] transition",
          "hover:border-[var(--accent-primary)]/60 focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/20",
          "disabled:cursor-not-allowed disabled:opacity-50",
          open && "border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/20",
          triggerClassName
        )}
      >
        <span className={cn("truncate", !selected && "text-[var(--text-secondary)]")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-150",
            open && "rotate-180 text-[var(--accent-primary)]"
          )}
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={cn(
            "absolute left-0 right-0 z-50 mt-1.5 max-h-60 min-w-[160px] overflow-y-auto rounded-xl border border-[var(--border-glass)] bg-[var(--surface-elevated)] p-1 shadow-[0_18px_45px_rgba(0,0,0,0.28)] backdrop-blur-xl",
            menuClassName
          )}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li
                key={opt.value === "" ? "__empty__" : opt.value}
                role="option"
                aria-selected={isSelected}
              >
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition",
                    isSelected
                      ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent-primary)]"
                      : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]/60 hover:text-[var(--accent-primary)]"
                  )}
                >
                  <span className="truncate">{opt.label}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
