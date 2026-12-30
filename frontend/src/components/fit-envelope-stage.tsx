"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";

import type { FitZoneItem } from "@/lib/fit-api";

function zoneStroke(zone: FitZoneItem["zone"]): string {
  if (zone === "ideal") return "#10B981";
  if (zone === "tight") return "#F43F8C";
  if (zone === "relaxed") return "#F97316";
  return "#8A7B78";
}

function FitEnvelopeFallback({ fitZones }: { fitZones: FitZoneItem[] }) {
  return (
    <div className="flex h-[250px] w-full items-center justify-center">
      <svg viewBox="0 0 260 220" className="h-52 w-60" aria-label="Garment fit zone comparison">
        {fitZones.map((fz, i) => {
          const y = 50 + i * 60;
          const rxGarment = Math.max(48, Math.min(96, fz.garment_mid_cm * 0.85));
          const rxUser =
            fz.user_cm !== null ? Math.max(42, Math.min(104, fz.user_cm * 0.85)) : rxGarment * 0.94;
          return (
            <g key={fz.dimension}>
              <ellipse
                cx="130"
                cy={y}
                rx={rxGarment}
                ry="16"
                fill="none"
                stroke="#FB7185"
                strokeOpacity="0.45"
                strokeWidth="4"
              />
              <ellipse
                cx="130"
                cy={y}
                rx={rxUser}
                ry="12"
                fill="none"
                stroke={zoneStroke(fz.zone)}
                strokeWidth="2.2"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const FitEnvelope3D = dynamic(() => import("@/components/fit-envelope-3d"), {
  ssr: false,
  loading: () => <div className="h-[250px] w-full animate-pulse rounded-2xl bg-white/5" />,
});

class FitWebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export function FitEnvelopeStage({ fitZones }: { fitZones: FitZoneItem[] }) {
  const [canUseWebGL, setCanUseWebGL] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setCanUseWebGL(false);
      return;
    }
    try {
      const canvas = document.createElement("canvas");
      setCanUseWebGL(Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl")));
    } catch {
      setCanUseWebGL(false);
    }
  }, []);

  if (!canUseWebGL) return <FitEnvelopeFallback fitZones={fitZones} />;

  return (
    <FitWebGLErrorBoundary fallback={<FitEnvelopeFallback fitZones={fitZones} />}>
      <FitEnvelope3D fitZones={fitZones} />
    </FitWebGLErrorBoundary>
  );
}
