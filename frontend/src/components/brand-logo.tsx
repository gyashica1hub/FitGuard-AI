import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  showWordmark?: boolean;
}

export function BrandLogo({ className, showWordmark = true }: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id="fitguardSunset"
            x1="4"
            y1="3"
            x2="28"
            y2="29"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="48%" stopColor="#F43F8C" />
            <stop offset="100%" stopColor="#F97316" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="28"
          height="28"
          rx="8"
          fill="url(#fitguardSunset)"
          fillOpacity="0.16"
          stroke="url(#fitguardSunset)"
          strokeWidth="1.5"
        />
        <path
          d="M16 7.5L23.5 11.75V20.25L16 24.5L8.5 20.25V11.75L16 7.5Z"
          stroke="url(#fitguardSunset)"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M8.5 11.75L16 16L23.5 11.75M16 16V24.5"
          stroke="url(#fitguardSunset)"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="font-display text-base font-bold tracking-tight text-[var(--text-primary)]">
          FitGuard <span className="text-sunset-gradient">AI</span>
        </span>
      )}
    </span>
  );
}
