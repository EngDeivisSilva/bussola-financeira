import { cn } from "@/lib/utils";

interface CompassMonogramProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-10 w-10 rounded-xl",
  lg: "h-14 w-14 rounded-2xl",
} as const;

export function CompassMonogram({ size = "md", className }: CompassMonogramProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center bg-primary text-primary-foreground shadow-xs",
        SIZE_CLASSES[size],
        className,
      )}
    >
      <svg viewBox="0 0 40 40" className="h-[72%] w-[72%]" fill="none">
        <circle cx="20" cy="20" r="16.5" stroke="currentColor" strokeOpacity="0.24" strokeWidth="1.25" />
        <path
          d="M20 4.5V7.5M20 32.5V35.5M4.5 20H7.5M32.5 20H35.5"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <text
          x="19.5"
          y="26.5"
          textAnchor="middle"
          fill="currentColor"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "20px",
            fontWeight: 700,
          }}
        >
          B
        </text>
        <polygon points="29.5,9.5 26.8,14.8 31.8,12.5" fill="var(--compass-amber)" />
      </svg>
    </span>
  );
}