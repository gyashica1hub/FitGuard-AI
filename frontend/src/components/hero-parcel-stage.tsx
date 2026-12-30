"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";

import { HeroParcelFallback } from "@/components/hero-parcel-fallback";

const HeroParcel3D = dynamic(() => import("@/components/hero-parcel-3d"), {
  ssr: false,
  loading: () => <HeroParcelFallback protectedMode={false} />,
});

class WebGLErrorBoundary extends Component<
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
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function HeroParcelStage({ protectedMode }: { protectedMode: boolean }) {
  const [canUseWebGL, setCanUseWebGL] = useState(false);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setCanUseWebGL(false);
      return;
    }
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      setCanUseWebGL(Boolean(gl));
    } catch {
      setCanUseWebGL(false);
    }
  }, []);

  if (!canUseWebGL) {
    return <HeroParcelFallback protectedMode={protectedMode} />;
  }

  return (
    <WebGLErrorBoundary fallback={<HeroParcelFallback protectedMode={protectedMode} />}>
      <HeroParcel3D protectedMode={protectedMode} />
    </WebGLErrorBoundary>
  );
}
