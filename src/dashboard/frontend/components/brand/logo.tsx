import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("size-8", className)}>
      <rect
        x="5"
        y="5"
        width="22"
        height="22"
        rx="5"
        transform="rotate(45 16 16)"
        className="fill-neon-subtle stroke-primary"
        strokeWidth="1.6"
      />
      <path d="M16 9v4M16 19v4M9 16h4M19 16h4" className="stroke-primary" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.6" className="fill-primary" />
    </svg>
  );
}
