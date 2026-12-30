export function HeroParcelFallback({ protectedMode }: { protectedMode: boolean }) {
  const accentA = protectedMode ? "#10B981" : "#F43F8C";
  const accentB = protectedMode ? "#34D399" : "#F97316";

  return (
    <div className="relative flex h-[310px] w-full items-center justify-center sm:h-[360px]">
      <div
        className="pointer-events-none absolute h-60 w-60 rounded-full blur-3xl transition-colors duration-500"
        style={{
          background: protectedMode
            ? "radial-gradient(circle, rgba(16,185,129,0.28) 0%, transparent 70%)"
            : "radial-gradient(circle, rgba(244,63,140,0.3) 0%, rgba(249,115,22,0.18) 52%, transparent 74%)",
        }}
      />
      <svg
        viewBox="0 0 320 280"
        className="relative h-64 w-72 sm:h-72 sm:w-80"
        aria-label="3D stylized parcel protection illustration"
      >
        <defs>
          <linearGradient
            id="parcelGrad"
            x1="60"
            y1="30"
            x2="260"
            y2="250"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={accentA} />
            <stop offset="100%" stopColor={accentB} />
          </linearGradient>
          <linearGradient
            id="faceDark"
            x1="80"
            y1="70"
            x2="240"
            y2="220"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#1f1519" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#0c0709" stopOpacity="0.96" />
          </linearGradient>
        </defs>

        {/* Outer glass prism */}
        <polygon
          points="160,18 272,82 272,198 160,262 48,198 48,82"
          fill="url(#parcelGrad)"
          fillOpacity="0.06"
          stroke="url(#parcelGrad)"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <line x1="160" y1="18" x2="160" y2="262" stroke="url(#parcelGrad)" strokeOpacity="0.18" />
        <line x1="48" y1="82" x2="272" y2="198" stroke="url(#parcelGrad)" strokeOpacity="0.14" />

        {/* Orbital telemetry rings */}
        <ellipse
          cx="160"
          cy="145"
          rx="116"
          ry="34"
          transform="rotate(-14 160 145)"
          fill="none"
          stroke="url(#parcelGrad)"
          strokeOpacity="0.7"
          strokeWidth="1.6"
          strokeDasharray="6 6"
        />
        <ellipse
          cx="160"
          cy="145"
          rx="94"
          ry="24"
          transform="rotate(20 160 145)"
          fill="none"
          stroke={accentB}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />

        {/* Inner parcel cube */}
        <polygon
          points="160,78 218,111 160,144 102,111"
          fill="#26191f"
          stroke="url(#parcelGrad)"
          strokeWidth="1.5"
        />
        <polygon
          points="102,111 160,144 160,206 102,173"
          fill="url(#faceDark)"
          stroke="url(#parcelGrad)"
          strokeOpacity="0.6"
          strokeWidth="1.3"
        />
        <polygon
          points="218,111 160,144 160,206 218,173"
          fill="#130c10"
          stroke="url(#parcelGrad)"
          strokeOpacity="0.6"
          strokeWidth="1.3"
        />

        {/* Sealing ribbon */}
        <polygon
          points="148,85 172,98 114,132 102,125"
          fill="url(#parcelGrad)"
          fillOpacity="0.75"
        />
        <circle cx="160" cy="144" r="5" fill={accentB} />
      </svg>
    </div>
  );
}
