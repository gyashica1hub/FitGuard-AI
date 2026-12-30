"use client";

import { Settings, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { getApiBaseUrl } from "@/lib/api";

export default function SettingsPage() {
  const [roles, setRoles] = useState<Record<string, string[]>>({});

  useEffect(() => {
    fetch(`${getApiBaseUrl()}/auth/roles`)
      .then((r) => (r.ok ? r.json() : {}))
      .then(setRoles)
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <Badge variant="sunset">
          <Settings className="h-3.5 w-3.5" />
          Workspace Configuration
        </Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Settings &amp; <span className="text-sunset-gradient">RBAC Matrix</span>
        </h1>
      </div>

      <section className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div className="space-y-1">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Appearance &amp; API Target
          </h2>
          <p className="font-mono text-xs text-[var(--text-secondary)]">
            Palette: Obsidian &amp; Pink-Orange Sunset (Zero Blue) · API: {getApiBaseUrl()}
          </p>
        </div>
        <ThemeToggle />
      </section>

      <section className="glass-panel space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-semantic-emerald" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            6-Role RBAC Permissions (Live from API)
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(roles).map(([role, perms]) => (
            <div
              key={role}
              className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4"
            >
              <p className="font-mono text-xs font-semibold capitalize text-[var(--accent-primary)]">
                {role.replaceAll("_", " ")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {perms.map((p) => (
                  <Badge key={p} variant="neutral">
                    {p}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
