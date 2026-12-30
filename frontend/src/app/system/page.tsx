import { ShieldCheck } from "lucide-react";

import { PublicFooter } from "@/components/public-footer";
import { PublicNavbar } from "@/components/public-navbar";
import { SystemStatusCard } from "@/components/system-status-card";
import { Badge } from "@/components/ui/badge";

export default function SystemStatusPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-14">
        <div className="space-y-3">
          <Badge variant="sunset">
            <ShieldCheck className="h-3.5 w-3.5" />
            Live Diagnostics
          </Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            System &amp; API Connectivity
          </h1>
          <p className="max-w-2xl text-sm text-[var(--text-secondary)]">
            Real-time health probe against the FastAPI backend (`/api/v1/health`) and live module
            readiness registry (`/api/v1/meta`).
          </p>
        </div>

        <SystemStatusCard />
      </main>
      <PublicFooter />
    </div>
  );
}
